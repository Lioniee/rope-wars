import { realtime, redis } from '@devvit/web/server';
import {
  PULLS_PER_DAY,
  type Me,
  type RopeMessage,
  type RopeState,
  type RoundFinishRequest,
  type TeamSide,
  type TodayResponse,
} from '../../shared/api';
import {
  DEFAULT_CHARACTER,
  POWER_BONUS,
  POWER_STREAK,
  isCharacterId,
  type CharacterId,
} from '../../shared/characters';
import { pullPower } from '../../shared/scoring';
import { getMatchup, todayKey } from './matchup';

/**
 * Early in the day a single pull shouldn't fling the rope to the end, so the
 * rope compares the gap against at least this much total power.
 */
const ROPE_MIN_TOTAL = 600;

/** A round is 4 count-in beats + 20 s; reject finishes faster than this. */
const MIN_ROUND_MS = 19_000;
const MAX_ROUND_MS = 10 * 60_000;

const keys = {
  teams: (date: string) => `rw:${date}:teams`, // hash username -> A|B
  players: (date: string) => `rw:${date}:players`, // hash A|B -> count
  power: (date: string) => `rw:${date}:power`, // hash A|B -> total power
  pulls: (date: string) => `rw:${date}:pulls`, // hash username -> pulls used
  userPower: (date: string) => `rw:${date}:userpower`, // hash username -> power today
  round: (username: string) => `rw:round:${username}`, // in-progress round
  characters: () => 'rw:characters', // hash username -> character id (all days)
};

const toInt = (v: string | undefined) => {
  const n = v ? parseInt(v, 10) : 0;
  return Number.isFinite(n) ? n : 0;
};

const isSide = (v: unknown): v is TeamSide => v === 'A' || v === 'B';

export const channelFor = (date: string) => `rope_${date.replaceAll('-', '_')}`;

export const ropePosition = (a: number, b: number) =>
  Math.max(-100, Math.min(100, Math.round((100 * (b - a)) / Math.max(a + b, ROPE_MIN_TOTAL))));

const getRope = async (date: string): Promise<RopeState> => {
  const [power, players] = await Promise.all([
    redis.hGetAll(keys.power(date)),
    redis.hGetAll(keys.players(date)),
  ]);
  const totals = { A: toInt(power.A), B: toInt(power.B) };
  return {
    ropePos: ropePosition(totals.A, totals.B),
    totals,
    players: { A: toInt(players.A), B: toInt(players.B) },
  };
};

const getMe = async (date: string, username: string): Promise<Me> => {
  const [side, pulls, power, character] = await Promise.all([
    redis.hGet(keys.teams(date), username),
    redis.hGet(keys.pulls(date), username),
    redis.hGet(keys.userPower(date), username),
    redis.hGet(keys.characters(), username),
  ]);
  const pullsUsed = toInt(pulls);
  return {
    username,
    side: isSide(side) ? side : null,
    pullsUsed,
    pullsLeft: Math.max(0, PULLS_PER_DAY - pullsUsed),
    powerToday: toInt(power),
    character: isCharacterId(character) ? character : DEFAULT_CHARACTER,
  };
};

export const setCharacter = async (username: string, character: CharacterId) => {
  await redis.hSet(keys.characters(), { [username]: character });
};

export const getToday = async (username: string | null): Promise<TodayResponse> => {
  const date = todayKey();
  const [matchup, rope, me] = await Promise.all([
    getMatchup(date),
    getRope(date),
    username ? getMe(date, username) : Promise.resolve(null),
  ]);
  return { date, matchup, channel: channelFor(date), ...rope, me };
};

const broadcast = async (date: string) => {
  const rope = await getRope(date);
  const msg: RopeMessage = { type: 'rope', date, ...rope };
  try {
    await realtime.send(channelFor(date), msg);
  } catch (error) {
    // Live updates are a bonus; clients also poll.
    console.error('realtime send failed', error);
  }
};

/** Locks the player onto a side for today. Returns false if they already picked the other side. */
export const joinTeam = async (username: string, side: TeamSide): Promise<boolean> => {
  const date = todayKey();
  const added = await redis.hSetNX(keys.teams(date), username, side);
  if (added) {
    await redis.hIncrBy(keys.players(date), side, 1);
    await broadcast(date);
    return true;
  }
  return (await redis.hGet(keys.teams(date), username)) === side;
};

export type StartResult = { ok: true; roundId: string } | { ok: false; reason: 'no-team' | 'no-pulls' };

export const startRound = async (username: string): Promise<StartResult> => {
  const date = todayKey();
  const me = await getMe(date, username);
  if (!me.side) return { ok: false, reason: 'no-team' };
  if (me.pullsLeft <= 0) return { ok: false, reason: 'no-pulls' };
  const roundId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  await redis.set(keys.round(username), JSON.stringify({ roundId, date, startedAt: Date.now() }));
  await redis.expire(keys.round(username), Math.ceil(MAX_ROUND_MS / 1000));
  return { ok: true, roundId };
};

export type FinishResult =
  | { ok: true; power: number; bonus: number; ropeBefore: number; ropeAfter: number }
  | { ok: false; reason: 'no-round' | 'too-fast' | 'bad-stats' | 'no-pulls' };

const isCount = (v: unknown, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;

export const finishRound = async (
  username: string,
  body: Partial<RoundFinishRequest>
): Promise<FinishResult> => {
  const raw = await redis.get(keys.round(username));
  if (!raw) return { ok: false, reason: 'no-round' };
  const round: unknown = JSON.parse(raw);
  if (
    typeof round !== 'object' ||
    round === null ||
    !('roundId' in round) ||
    !('date' in round) ||
    !('startedAt' in round) ||
    round.roundId !== body.roundId ||
    typeof round.date !== 'string' ||
    typeof round.startedAt !== 'number'
  ) {
    return { ok: false, reason: 'no-round' };
  }
  // One finish per round, even if the request is sent twice.
  await redis.del(keys.round(username));

  const elapsed = Date.now() - round.startedAt;
  if (elapsed < MIN_ROUND_MS || elapsed > MAX_ROUND_MS) return { ok: false, reason: 'too-fast' };

  // 20 s at 80–140 BPM is 26–46 beats; reject impossible numbers.
  const { perfect, good, miss, bestCombo, totalBeats } = body;
  if (
    !isCount(totalBeats, 48) ||
    totalBeats < 24 ||
    !isCount(perfect, totalBeats) ||
    !isCount(good, totalBeats) ||
    perfect + good > totalBeats ||
    !isCount(miss, 1000) ||
    !isCount(bestCombo, perfect + good)
  ) {
    return { ok: false, reason: 'bad-stats' };
  }

  const date = round.date;
  const side = await redis.hGet(keys.teams(date), username);
  if (!isSide(side)) return { ok: false, reason: 'bad-stats' };

  const used = await redis.hIncrBy(keys.pulls(date), username, 1);
  if (used > PULLS_PER_DAY) {
    await redis.hIncrBy(keys.pulls(date), username, -1);
    return { ok: false, reason: 'no-pulls' };
  }

  // The power-up only unlocks after a POWER_STREAK hit streak, so it needs a combo that long.
  const bonus = body.powerUp === true && bestCombo >= POWER_STREAK ? POWER_BONUS : 0;
  const power = Math.min(100, pullPower({ perfect, good, miss, bestCombo }, totalBeats) + bonus);
  const before = await getRope(date);
  if (power > 0) {
    await Promise.all([
      redis.hIncrBy(keys.power(date), side, power),
      redis.hIncrBy(keys.userPower(date), username, power),
    ]);
  }
  await broadcast(date);
  const after = await getRope(date);
  return { ok: true, power, bonus, ropeBefore: before.ropePos, ropeAfter: after.ropePos };
};

/**
 * Moderator testing tool: give one user a fresh day (3 pulls back, can pick a side again).
 * Power they already added stays in the team totals.
 */
export const resetMyDay = async (username: string): Promise<void> => {
  const date = todayKey();
  const side = await redis.hGet(keys.teams(date), username);
  if (isSide(side)) {
    await redis.hDel(keys.teams(date), [username]);
    await redis.hIncrBy(keys.players(date), side, -1);
  }
  await redis.hDel(keys.pulls(date), [username]);
  await redis.del(keys.round(username));
  await broadcast(date);
};
