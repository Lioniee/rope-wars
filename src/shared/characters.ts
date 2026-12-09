// The pullers a player can choose from. Drawn in code (components/Character.tsx).

export type CharacterId = 'spark' | 'chef' | 'gele' | 'muscles' | 'bolt' | 'kitty';

export type PowerUp = {
  name: string;
  emoji: string;
  /** What it does, shown in the rules and the character picker. */
  desc: string;
};

export type CharacterInfo = {
  id: CharacterId;
  name: string;
  tagline: string;
  power: PowerUp;
};

// Power-ups: hit POWER_STREAK beats in a row and your puller's power-up drops.
// Tap it within POWER_WINDOW_S seconds or it's gone. Using it also adds
// POWER_BONUS pull power (checked by the server).
export const POWER_STREAK = 15;
export const POWER_WINDOW_S = 2;
export const POWER_SECONDS = 6;
export const POWER_BONUS = 8;

export const CHARACTERS: readonly CharacterInfo[] = [
  {
    id: 'spark',
    name: 'Spark',
    tagline: 'Fast hands, faster grin',
    power: { name: 'Static Shock', emoji: '⚡', desc: 'Zaps the other team: they freeze and stop pulling for 6 seconds.' },
  },
  {
    id: 'chef',
    name: 'Chef Ladle',
    tagline: 'Stirs up trouble',
    power: { name: 'Pepper Soup', emoji: '🌶️', desc: 'Spicy fuel! Every hit scores double points for 6 seconds.' },
  },
  {
    id: 'gele',
    name: 'Auntie Gele',
    tagline: 'Never loses a party',
    power: { name: 'Waist Wiggle', emoji: '💃', desc: 'She wiggles her waist and every hit pulls the rope twice as hard for 6 seconds.' },
  },
  {
    id: 'muscles',
    name: 'Big Biceps',
    tagline: 'Skipped leg day, not arm day',
    power: { name: 'Mega Heave', emoji: '💪', desc: 'One giant heave that yanks the rope your way instantly, plus 500 points.' },
  },
  {
    id: 'bolt',
    name: 'Bolt-9000',
    tagline: 'Beeps on every beat',
    power: { name: 'Overdrive Shield', emoji: '🛡️', desc: 'Misses can’t break your combo for 6 seconds.' },
  },
  {
    id: 'kitty',
    name: 'Whiskers',
    tagline: 'Nine lives, one rope',
    power: { name: 'Cat Reflexes', emoji: '🐾', desc: 'Lightning reflexes: the timing window is twice as wide for 6 seconds.' },
  },
];

export const DEFAULT_CHARACTER: CharacterId = 'spark';

export const isCharacterId = (v: unknown): v is CharacterId =>
  typeof v === 'string' && CHARACTERS.some((c) => c.id === v);

export const characterInfo = (id: CharacterId): CharacterInfo =>
  CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0]!;
