import './index.css';

import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { TeamSide, TodayResponse } from '../shared/api';
import { POWER_BONUS, POWER_STREAK, POWER_WINDOW_S, characterInfo, type CharacterId } from '../shared/characters';
import { api, isRoundFinish, isRoundStart, isToday } from './api';
import { Character } from './components/Character';
import { CharacterPicker } from './components/CharacterPicker';
import { Rope } from './components/Rope';
import { useToday } from './hooks/useToday';
import { formatDate } from './lib';
import { getEngine } from './round/audio';
import { detectBeatGrid, type BeatGrid } from './round/beat';
import { Round } from './round/Round';
import { powerLabel, pullPower, type RoundStats } from './round/scoring';

type Screen =
  | { name: 'intro' }
  | { name: 'loading' }
  | { name: 'round'; grid: BeatGrid; roundId: string; attempt: number }
  | { name: 'saving' }
  | {
      name: 'results';
      stats: RoundStats;
      totalBeats: number;
      power: number;
      bonus: number;
      counted: boolean;
      note: string | null;
      ropeBefore: number;
      ropeAfter: number;
    };

let cachedGrid: BeatGrid | null = null;
let attempts = 0;

const mixdown = (buffer: AudioBuffer): Float32Array => {
  const out = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) out[i] = (out[i] ?? 0) + (data[i] ?? 0) / buffer.numberOfChannels;
  }
  return out;
};

const teamOf = (today: TodayResponse, side: TeamSide) =>
  side === 'B' ? today.matchup.teamB : today.matchup.teamA;

const PullsLeft = ({ left }: { left: number }) => (
  <div className="flex items-center gap-1">
    {[0, 1, 2].map((i) => (
      <span
        key={i}
        className={`h-4 w-4 rounded-full border-[3px] border-navy ${i < left ? 'bg-orange' : 'bg-white'}`}
      />
    ))}
    <span className="ml-1 font-sans text-sm font-bold">
      {left > 0 ? `${left} pull${left === 1 ? '' : 's'} left today` : 'No pulls left today'}
    </span>
  </div>
);

type IntroProps = {
  today: TodayResponse;
  busy: boolean;
  message: string | null;
  onPick: (side: TeamSide) => void;
  onChoosePuller: () => void;
  onStart: () => void;
};

const Intro = ({ today, busy, message, onPick, onChoosePuller, onStart }: IntroProps) => {
  const { teamA, teamB } = today.matchup;
  const me = today.me;
  const team = me?.side ? teamOf(today, me.side) : null;
  const left = me?.pullsLeft ?? 0;

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col items-center gap-3 px-4 py-4">
      <p className="text-lg leading-none">{formatDate(today.date)}</p>
      {today.matchup.image ? (
        <img
          src={today.matchup.image}
          alt={`${teamA.name} vs ${teamB.name}`}
          className="w-full max-w-[220px] rounded-2xl border-4 border-navy"
        />
      ) : (
        <div className="flex w-full max-w-[300px] items-stretch overflow-hidden rounded-2xl border-4 border-navy text-center">
          <span className="flex flex-1 items-center justify-center px-2 py-5 text-2xl leading-none text-white outlined" style={{ background: teamA.color }}>
            {teamA.name}
          </span>
          <span className="flex items-center bg-navy px-2 text-2xl text-cream">VS</span>
          <span className="flex flex-1 items-center justify-center px-2 py-5 text-2xl leading-none text-white outlined" style={{ background: teamB.color }}>
            {teamB.name}
          </span>
        </div>
      )}
      <Rope matchup={today.matchup} ropePos={today.ropePos} totals={today.totals} players={today.players} />

      {!me ? (
        <p className="text-xl">Log in to Reddit to play!</p>
      ) : team ? (
        <>
          <p className="text-2xl leading-none">
            You pull for{' '}
            <span className="outlined" style={{ color: team.color }}>
              Team {team.name}
            </span>
          </p>
          <button
            onClick={onChoosePuller}
            className="chunky flex w-full items-center gap-3 bg-white px-3 py-2 text-left ![box-shadow:0_4px_0_#1B2A49]"
          >
            <span key={me.character} className="power-pop shrink-0">
              <Character id={me.character} shirt={team.color} className="h-20 w-auto" />
            </span>
            <span className="flex-1">
              <span className="block font-sans text-xs font-bold text-navy/60">Your puller</span>
              <span className="block text-2xl leading-none">{characterInfo(me.character).name}</span>
              <span className="block font-sans text-xs font-bold text-navy/70">{characterInfo(me.character).tagline}</span>
            </span>
            <span className="rounded-full bg-orange px-3 py-1 text-base text-white outlined [-webkit-text-stroke:1px_#1B2A49]">
              Change
            </span>
          </button>
          <PullsLeft left={left} />
          {me.powerToday > 0 && (
            <p className="font-sans text-sm font-bold text-navy/70">
              You've added {me.powerToday} power today
            </p>
          )}
        </>
      ) : (
        <div className="flex w-full gap-2">
          {(['A', 'B'] as const).map((s) => (
            <button
              key={s}
              disabled={busy}
              onClick={() => onPick(s)}
              className="chunky flex-1 py-3 text-2xl text-white outlined"
              style={{ background: teamOf(today, s).color }}
            >
              {teamOf(today, s).name}
            </button>
          ))}
        </div>
      )}

      {team && left > 0 && (
        <div className="chunky w-full cursor-default bg-white px-4 py-2 text-center ![box-shadow:0_4px_0_#1B2A49]">
          <p className="text-lg leading-tight">How to pull</p>
          <p className="mt-1 font-sans text-sm font-bold leading-snug text-navy/80">
            Sound on! After the 3-2-1, tap anywhere when the ring hits the circle. 20 seconds.
            Your pull power moves the rope for your whole team.
          </p>
          <p className="mt-2 text-lg leading-none">⚡ Power-ups</p>
          <p className="mt-1 font-sans text-sm font-bold leading-snug text-navy/80">
            Hit {POWER_STREAK} beats in a row and your puller’s power-up drops. Tap it within {POWER_WINDOW_S} seconds
            or it’s gone! One power-up per round, and it adds +{POWER_BONUS} pull power.
            {me && (
              <>
                {' '}
                Yours: <b>{characterInfo(me.character).power.emoji} {characterInfo(me.character).power.name}</b>:{' '}
                {characterInfo(me.character).power.desc}
              </>
            )}
          </p>
        </div>
      )}

      {message && <p className="text-center font-sans text-sm font-bold text-red-700">{message}</p>}

      {team && (
        <button
          disabled={left <= 0 || busy}
          onClick={onStart}
          className="chunky w-full bg-navy py-4 text-4xl text-cream [box-shadow:0_6px_0_#0d1526]"
        >
          {left > 0 ? 'START' : 'Back tomorrow!'}
        </button>
      )}
    </div>
  );
};

type ResultsProps = {
  today: TodayResponse;
  screen: Extract<Screen, { name: 'results' }>;
  onAgain: () => void;
  onHome: () => void;
};

const Results = ({ today, screen, onAgain, onHome }: ResultsProps) => {
  const side = today.me?.side ?? 'A';
  const team = teamOf(today, side);
  const left = today.me?.pullsLeft ?? 0;
  const { stats, totalBeats, power, bonus, counted, note, ropeBefore, ropeAfter } = screen;

  // Show the rope sliding from where it was to where your pull left it.
  const [shownPos, setShownPos] = useState(ropeBefore);
  useEffect(() => {
    const t = setTimeout(() => setShownPos(ropeAfter), 700);
    return () => clearTimeout(t);
  }, [ropeAfter]);
  const [live, setLive] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLive(true), 2000);
    return () => clearTimeout(t);
  }, []);
  // After the slide, follow live updates from other players.
  const pos = live ? today.ropePos : shownPos;

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-3 px-4 py-5 text-center">
      <div className="flex items-end gap-2">
        <Character id={today.me?.character ?? 'spark'} shirt={team.color} className="h-20 w-auto" />
        <p className="pb-2 text-2xl leading-none">Team {team.name}</p>
      </div>
      <div
        className="chunky power-in flex h-40 w-40 cursor-default flex-col items-center justify-center !rounded-full text-white"
        style={{ background: team.color }}
      >
        <span className="text-7xl leading-none outlined">{power}</span>
        <span className="text-base outlined">PULL POWER</span>
      </div>
      <p className="text-3xl text-orange outlined">{powerLabel(power)}</p>
      {bonus > 0 && (
        <p className="rounded-full bg-navy px-3 py-1 text-base text-yellow-300">
          {characterInfo(today.me?.character ?? 'spark').power.emoji} Power-up bonus +{bonus}
        </p>
      )}

      <Rope matchup={today.matchup} ropePos={pos} totals={today.totals} players={today.players} />
      <p className="font-sans text-sm font-bold">
        {counted
          ? power > 0
            ? `+${power} power for Team ${team.name}! The rope moved toward ${team.name}.`
            : 'No power this time. Hit the beat to pull!'
          : note}
      </p>

      <div className="grid w-full grid-cols-4 gap-2">
        {[
          ['Perfect', stats.perfect],
          ['Good', stats.good],
          ['Miss', stats.miss],
          ['Best combo', stats.bestCombo],
        ].map(([label, value]) => (
          <div key={label} className="chunky cursor-default bg-white py-2 ![box-shadow:0_3px_0_#1B2A49]">
            <p className="text-2xl leading-none">{value}</p>
            <p className="font-sans text-[11px] font-bold">{label}</p>
          </div>
        ))}
      </div>
      <p className="font-sans text-xs font-bold text-navy/70">
        {stats.perfect + stats.good} of {totalBeats} beats hit
      </p>
      <PullsLeft left={left} />
      <button
        disabled={left <= 0}
        onClick={onAgain}
        className="chunky w-full bg-navy py-3 text-3xl text-cream [box-shadow:0_6px_0_#0d1526]"
      >
        {left > 0 ? 'PULL AGAIN' : 'Back tomorrow for 3 more!'}
      </button>
      <button
        onClick={onHome}
        className="chunky w-full bg-white py-2 text-2xl text-navy [box-shadow:0_5px_0_#1B2A49]"
      >
        🏠 HOME
      </button>
    </div>
  );
};

export const App = () => {
  const { today, setToday, error } = useToday();
  const [screen, setScreen] = useState<Screen>({ name: 'intro' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);

  const choosePuller = async (character: CharacterId) => {
    setChoosing(false);
    // Power-up sound as the new puller bursts in (the pick is a tap, so audio may start).
    const engine = getEngine();
    void engine.unlock().then(() => engine.powerUp(engine.ctx.currentTime + 0.02));
    // Show the new puller right away, then save it.
    setToday((t) => (t && t.me ? { ...t, me: { ...t.me, character } } : t));
    const res = await api('/api/character', isToday, { character });
    if (res.ok) setToday(res.data);
    else setMessage(res.message);
  };

  const pick = async (side: TeamSide) => {
    setBusy(true);
    const res = await api('/api/join', isToday, { side });
    setBusy(false);
    if (res.ok) setToday(res.data);
    setMessage(res.ok ? null : res.message);
  };

  const start = useCallback(async () => {
    setMessage(null);
    const engine = getEngine();
    setScreen({ name: 'loading' });
    try {
      // Unlock audio first, while we're still inside the tap.
      await engine.unlock();
      const begin = await api('/api/round/start', isRoundStart, {});
      if (!begin.ok) {
        setMessage(begin.message);
        setScreen({ name: 'intro' });
        return;
      }
      await engine.loadAll();
      const music = engine.buffer('music');
      cachedGrid ??= music
        ? detectBeatGrid(mixdown(music), music.sampleRate)
        : detectBeatGrid(new Float32Array(0), 44100);
      setScreen({ name: 'round', grid: cachedGrid, roundId: begin.data.roundId, attempt: attempts++ });
    } catch (e) {
      console.error(e);
      setMessage('Could not start audio. Tap START again.');
      setScreen({ name: 'intro' });
    }
  }, []);

  const roundId = screen.name === 'round' ? screen.roundId : null;
  const finish = useCallback(
    async (stats: RoundStats, totalBeats: number, powerUsed: boolean) => {
      const engine = getEngine();
      engine.stopMusic(0.5);
      setScreen({ name: 'saving' });
      const localPower = pullPower(stats, totalBeats);
      const before = today?.ropePos ?? 0;
      const res = await api('/api/round/finish', isRoundFinish, {
        roundId,
        perfect: stats.perfect,
        good: stats.good,
        miss: stats.miss,
        bestCombo: stats.bestCombo,
        totalBeats,
        powerUp: powerUsed,
      });
      engine.play('horn', 0.8);
      if (res.ok) {
        setToday(res.data.today);
        setScreen({
          name: 'results',
          stats,
          totalBeats,
          power: res.data.power,
          bonus: res.data.bonus,
          counted: true,
          note: null,
          ropeBefore: res.data.ropeBefore,
          ropeAfter: res.data.ropeAfter,
        });
      } else {
        setScreen({
          name: 'results',
          stats,
          totalBeats,
          power: localPower,
          bonus: 0,
          counted: false,
          note: res.message,
          ropeBefore: before,
          ropeAfter: before,
        });
      }
    },
    [roundId, today?.ropePos, setToday]
  );

  if (!today) {
    return <div className="flex h-full items-center justify-center text-2xl">{error ?? 'Grabbing the rope…'}</div>;
  }

  if (screen.name === 'loading') {
    return <div className="flex h-full items-center justify-center text-3xl">Tuning the drums… 🥁</div>;
  }
  if (screen.name === 'saving') {
    return <div className="flex h-full items-center justify-center text-3xl">Pulling the rope… 🪢</div>;
  }

  const side = today.me?.side;
  if (screen.name === 'round' && side) {
    return (
      <Round
        key={screen.attempt}
        engine={getEngine()}
        grid={screen.grid}
        matchup={today.matchup}
        mySide={side}
        myCharacter={today.me?.character ?? 'spark'}
        onDone={(stats, totalBeats, powerUsed) => void finish(stats, totalBeats, powerUsed)}
      />
    );
  }
  if (screen.name === 'results') {
    return (
      <Results today={today} screen={screen} onAgain={() => void start()} onHome={() => setScreen({ name: 'intro' })} />
    );
  }

  return (
    <>
      <Intro
        today={today}
        busy={busy}
        message={message}
        onPick={(s) => void pick(s)}
        onChoosePuller={() => setChoosing(true)}
        onStart={() => void start()}
      />
      {choosing && today.me && (
        <CharacterPicker
          shirt={teamOf(today, today.me.side ?? 'A').color}
          current={today.me.character}
          onPick={(c) => void choosePuller(c)}
          onClose={() => setChoosing(false)}
        />
      )}
    </>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
