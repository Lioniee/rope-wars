import { Hono } from 'hono';
import type { Context } from 'hono';
import { reddit } from '@devvit/web/server';
import { isCharacterId } from '../../shared/characters';
import type {
  CharacterRequest,
  ErrorResponse,
  JoinRequest,
  RoundFinishRequest,
  RoundFinishResponse,
  RoundStartResponse,
  TodayResponse,
} from '../../shared/api';
import { finishRound, getToday, joinTeam, setCharacter, startRound } from '../core/game';

export const api = new Hono();

const fail = (c: Context, status: 400 | 401 | 409 | 429 | 500, message: string) =>
  c.json<ErrorResponse>({ status: 'error', message }, status);

const currentUser = async (): Promise<string | null> => (await reddit.getCurrentUsername()) ?? null;

api.get('/today', async (c) => {
  try {
    return c.json<TodayResponse>(await getToday(await currentUser()));
  } catch (error) {
    console.error('GET /api/today failed:', error);
    return fail(c, 500, "Could not load today's matchup");
  }
});

api.post('/join', async (c) => {
  const username = await currentUser();
  if (!username) return fail(c, 401, 'Log in to Reddit to pick a side');
  const body = await c.req.json<Partial<JoinRequest>>();
  if (body.side !== 'A' && body.side !== 'B') return fail(c, 400, 'Pick team A or B');
  const ok = await joinTeam(username, body.side);
  if (!ok) return fail(c, 409, "You already picked the other side today. No switching!");
  return c.json<TodayResponse>(await getToday(username));
});

api.post('/character', async (c) => {
  const username = await currentUser();
  if (!username) return fail(c, 401, 'Log in to Reddit to choose a puller');
  const body = await c.req.json<Partial<CharacterRequest>>();
  if (!isCharacterId(body.character)) return fail(c, 400, 'Unknown puller');
  await setCharacter(username, body.character);
  return c.json<TodayResponse>(await getToday(username));
});

api.post('/round/start', async (c) => {
  const username = await currentUser();
  if (!username) return fail(c, 401, 'Log in to Reddit to play');
  const result = await startRound(username);
  if (!result.ok) {
    return result.reason === 'no-team'
      ? fail(c, 409, 'Pick a side first')
      : fail(c, 429, "You've used all your pulls today. Come back tomorrow!");
  }
  return c.json<RoundStartResponse>({ roundId: result.roundId });
});

api.post('/round/finish', async (c) => {
  const username = await currentUser();
  if (!username) return fail(c, 401, 'Log in to Reddit to play');
  const body = await c.req.json<Partial<RoundFinishRequest>>();
  const result = await finishRound(username, body);
  if (!result.ok) {
    const messages = {
      'no-round': "That round wasn't found. Start a new one!",
      'too-fast': "That round didn't count. Play the full 20 seconds!",
      'bad-stats': "That round didn't add up, so it didn't count.",
      'no-pulls': "You've used all your pulls today. Come back tomorrow!",
    } as const;
    return fail(c, result.reason === 'no-pulls' ? 429 : 400, messages[result.reason]);
  }
  return c.json<RoundFinishResponse>({
    power: result.power,
    bonus: result.bonus,
    ropeBefore: result.ropeBefore,
    ropeAfter: result.ropeAfter,
    today: await getToday(username),
  });
});
