import { COLORS, type Matchup } from '../../shared/api';

// A new matchup every day, rotating through this list by UTC date.
// Team A is always orange (left) and Team B teal (right), matching the arena art.
// Keep these generic: no brands, no real people.
type Pair = { id: string; a: string; b: string; image: string | null };

const MATCHUPS: readonly Pair[] = [
  { id: 'jollof-vs-fried-rice', a: 'Jollof', b: 'Fried Rice', image: '/art/matchup_jollof_vs_fried_rice_v2.jpg' },
  { id: 'number-10-vs-number-7', a: 'Number 10', b: 'Number 7', image: '/art/matchup_10_vs_7_v2.jpg' },
  { id: 'phone-vs-robot', a: 'Team Phone', b: 'Team Robot', image: '/art/matchup_phone_vs_robot_v2.jpg' },
  { id: 'cats-vs-dogs', a: 'Cats', b: 'Dogs', image: null },
  { id: 'strikers-vs-goalkeepers', a: 'Strikers', b: 'Goalkeepers', image: null },
  { id: 'tea-vs-coffee', a: 'Tea', b: 'Coffee', image: null },
  { id: 'early-birds-vs-night-owls', a: 'Early Birds', b: 'Night Owls', image: null },
  { id: 'pizza-vs-burger', a: 'Pizza', b: 'Burger', image: null },
  { id: 'beach-vs-mountains', a: 'Beach', b: 'Mountains', image: null },
  { id: 'texters-vs-callers', a: 'Texters', b: 'Callers', image: null },
  { id: 'summer-vs-winter', a: 'Summer', b: 'Winter', image: null },
  { id: 'boli-vs-dodo', a: 'Boli', b: 'Dodo', image: null },
  { id: 'sneakers-vs-slides', a: 'Sneakers', b: 'Slides', image: null },
  { id: 'cereal-milk-first-vs-cereal-first', a: 'Milk First', b: 'Cereal First', image: null },
];

// The first day of the rotation (Jollof vs Fried Rice).
const START_DAY = Date.UTC(2026, 11, 8) / 86_400_000;

export const todayKey = (now: Date = new Date()): string => now.toISOString().slice(0, 10);

export const matchupFor = (date: string): Matchup => {
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  const n = MATCHUPS.length;
  const index = Number.isFinite(day) ? (((day - START_DAY) % n) + n) % n : 0;
  const pair = MATCHUPS[index] ?? MATCHUPS[0]!;
  return {
    id: pair.id,
    teamA: { name: pair.a, color: COLORS.orange },
    teamB: { name: pair.b, color: COLORS.teal },
    image: pair.image,
  };
};

export const getMatchup = async (date: string): Promise<Matchup> => matchupFor(date);
