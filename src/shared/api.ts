import type { CharacterId } from './characters';

export type Team = {
  name: string;
  /** Hex colour used for this team's buttons and rope side. */
  color: string;
};

export type Matchup = {
  id: string;
  teamA: Team;
  teamB: Team;
  /** Path to the matchup card, served from /public (null: show a VS card instead). */
  image: string | null;
};

export type TeamSide = 'A' | 'B';

export type TeamNumbers = { A: number; B: number };

export type RopeState = {
  /** Shared rope position: -100 (team A wins) .. 0 (centre) .. 100 (team B wins). */
  ropePos: number;
  /** Total pull power each team has added today. */
  totals: TeamNumbers;
  /** How many players joined each team today. */
  players: TeamNumbers;
};

export type Me = {
  username: string;
  side: TeamSide | null;
  pullsUsed: number;
  pullsLeft: number;
  /** Pull power this player added today. */
  powerToday: number;
  /** The puller this player chose (kept across days). */
  character: CharacterId;
};

export type TodayResponse = RopeState & {
  /** Day the matchup belongs to, as YYYY-MM-DD (UTC). */
  date: string;
  matchup: Matchup;
  /** Realtime channel that broadcasts rope updates for today. */
  channel: string;
  /** null when the viewer is logged out. */
  me: Me | null;
};

export type JoinRequest = { side: TeamSide };

export type CharacterRequest = { character: CharacterId };

export type RoundStartResponse = { roundId: string };

export type RoundFinishRequest = {
  roundId: string;
  perfect: number;
  good: number;
  miss: number;
  bestCombo: number;
  totalBeats: number;
  /** True if the player used their puller's power-up this round. */
  powerUp?: boolean;
};

export type RoundFinishResponse = {
  power: number;
  /** Extra power from the power-up (already included in `power`). */
  bonus: number;
  ropeBefore: number;
  ropeAfter: number;
  today: TodayResponse;
};

export type RopeMessage = RopeState & { type: 'rope'; date: string };

export type ErrorResponse = {
  status: 'error';
  message: string;
};

export const PULLS_PER_DAY = 3;

export const COLORS = {
  orange: '#F28C28',
  teal: '#1F9E9A',
  cream: '#FFF4DC',
  navy: '#1B2A49',
} as const;
