import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Team, TeamSide } from '../shared/api';
import { api, isToday } from './api';
import { Rope } from './components/Rope';
import { useToday } from './hooks/useToday';
import { formatDate } from './lib';

type TeamButtonProps = {
  team: Team;
  selected: boolean;
  dimmed: boolean;
  disabled: boolean;
  onClick: () => void;
};

const TeamButton = ({ team, selected, dimmed, disabled, onClick }: TeamButtonProps) => (
  <button
    onClick={onClick}
    disabled={disabled}
    aria-pressed={selected}
    className={`chunky flex-1 min-w-0 px-2 py-3 text-2xl leading-none text-white outlined disabled:!opacity-100 disabled:!cursor-default ${
      selected ? 'scale-105 ring-4 ring-navy ring-offset-2 ring-offset-cream' : ''
    } ${dimmed ? '!opacity-50' : ''}`}
    style={{ background: team.color }}
  >
    {team.name}
    {selected && <span className="mt-1 block text-sm [-webkit-text-stroke:0]">✓ your side</span>}
  </button>
);

export const Splash = () => {
  const { today, setToday, error } = useToday();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const side = today?.me?.side ?? null;
  const loggedOut = today !== null && today.me === null;

  const join = async (s: TeamSide) => {
    if (loggedOut) {
      setMessage('Log in to Reddit to pick a side!');
      return;
    }
    setBusy(true);
    const res = await api('/api/join', isToday, { side: s });
    setBusy(false);
    if (res.ok) {
      setToday(res.data);
      setMessage(null);
    } else {
      setMessage(res.message);
    }
  };

  const pullsLeft = today?.me?.pullsLeft ?? 0;
  const playLabel = !side ? 'Pick a side to play' : pullsLeft > 0 ? `PLAY · ${pullsLeft} pull${pullsLeft === 1 ? '' : 's'} left` : 'SEE THE ROPE';

  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-2 px-4 py-3">
      <img
        src="/art/rope_wars_logo_v2.jpg"
        alt=""
        className="h-auto max-h-[20vh] w-auto max-w-full rounded-2xl border-4 border-navy"
      />
      <h1 className="text-4xl leading-none tracking-wide text-orange outlined">ROPE WARS</h1>
      <p className="text-base leading-none">{today ? formatDate(today.date) : ' '}</p>
      <p className="text-center font-sans text-sm font-bold leading-tight text-navy/80">
        Pick a side. Pull together. Win the day.
      </p>

      {today ? (
        <>
          <div className="w-full max-w-md">
            <Rope matchup={today.matchup} ropePos={today.ropePos} totals={today.totals} compact />
          </div>
          <div className="mt-1 flex w-full max-w-md items-center gap-2">
            <TeamButton
              team={today.matchup.teamA}
              selected={side === 'A'}
              dimmed={side === 'B'}
              disabled={busy || side !== null}
              onClick={() => void join('A')}
            />
            <span className="text-xl">VS</span>
            <TeamButton
              team={today.matchup.teamB}
              selected={side === 'B'}
              dimmed={side === 'A'}
              disabled={busy || side !== null}
              onClick={() => void join('B')}
            />
          </div>
          {!side && !message && (
            <p className="font-sans text-xs font-bold text-navy/60">Choose wisely. No switching today!</p>
          )}
        </>
      ) : (
        <p className="text-lg">{error ?? 'Loading matchup…'}</p>
      )}
      {message && <p className="text-center font-sans text-sm font-bold text-red-700">{message}</p>}

      <button
        disabled={!side}
        onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
        className="chunky mt-1 w-full max-w-md bg-navy py-3 text-2xl text-cream [box-shadow:0_6px_0_#0d1526]"
      >
        {playLabel}
      </button>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
