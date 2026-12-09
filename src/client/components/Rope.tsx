import type { Matchup, TeamNumbers } from '../../shared/api';

type Props = {
  matchup: Matchup;
  ropePos: number;
  totals?: TeamNumbers;
  players?: TeamNumbers;
  compact?: boolean;
};

/** The shared tug-of-war rope. The red flag slides toward the team that's winning. */
export const Rope = ({ matchup, ropePos, totals, players, compact = false }: Props) => {
  const { teamA, teamB } = matchup;
  // Flag travels between 12% and 88% so it reaches each team's zone at ±100.
  const flagLeft = 50 + (ropePos / 100) * 38;
  const leader = ropePos < -2 ? teamA : ropePos > 2 ? teamB : null;

  return (
    <div className="w-full">
      <div
        className={`relative w-full overflow-hidden rounded-2xl border-4 border-navy bg-white ${compact ? 'h-12' : 'h-16'}`}
      >
        <div className="absolute inset-y-0 left-0 w-[12%] opacity-30" style={{ background: teamA.color }} />
        <div className="absolute inset-y-0 right-0 w-[12%] opacity-30" style={{ background: teamB.color }} />
        <div className="absolute inset-y-1 left-1/2 w-1 -translate-x-1/2 border-l-4 border-dashed border-navy/40" />
        <div className="rope absolute left-[4%] right-[4%] top-1/2 h-3 -translate-y-1/2 rounded-full border-2 border-navy" />
        <div
          className="absolute top-1/2 flex flex-col items-center transition-[left] duration-700 ease-out"
          style={{ left: `${flagLeft}%`, transform: 'translate(-50%, -6px)' }}
        >
          <div className="h-0 w-0 border-x-[9px] border-t-[16px] border-x-transparent border-t-red-600" />
        </div>
      </div>
      <div className="mt-1 flex justify-between text-sm leading-tight">
        <span style={{ color: teamA.color }} className="outlined [-webkit-text-stroke:1px_#1B2A49]">
          {teamA.name}
          {totals && <span className="block font-sans font-bold text-navy text-xs [-webkit-text-stroke:0]">
            {totals.A.toLocaleString()} power{players ? ` · ${players.A} 👥` : ''}
          </span>}
        </span>
        {!compact && (
          <span className="self-center font-sans text-xs font-bold text-navy/70">
            {leader ? `${leader.name} leads` : 'Dead even'}
          </span>
        )}
        <span style={{ color: teamB.color }} className="text-right outlined [-webkit-text-stroke:1px_#1B2A49]">
          {teamB.name}
          {totals && <span className="block font-sans font-bold text-navy text-xs [-webkit-text-stroke:0]">
            {totals.B.toLocaleString()} power{players ? ` · ${players.B} 👥` : ''}
          </span>}
        </span>
      </div>
    </div>
  );
};
