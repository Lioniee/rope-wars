// Pure scoring rules for the 20-second tap-on-the-beat round.
export { pullPower, powerLabel } from '../../shared/scoring';

export type Judgement = 'perfect' | 'good' | 'miss';

export const PERFECT_WINDOW = 0.07; // ±70 ms
export const GOOD_WINDOW = 0.14; // ±140 ms
export const ROUND_SECONDS = 20;
export const COUNT_IN_BEATS = 4;

export type RoundStats = {
  perfect: number;
  good: number;
  miss: number;
  combo: number;
  bestCombo: number;
  score: number;
  /** Beat indexes already hit, so mashing can't score one beat twice. */
  usedBeats: Set<number>;
};

export const newStats = (): RoundStats => ({
  perfect: 0,
  good: 0,
  miss: 0,
  combo: 0,
  bestCombo: 0,
  score: 0,
  usedBeats: new Set(),
});

/** Combo multiplier: x1, then +0.5 every 8 hits in a row, up to x3. */
export const multiplier = (combo: number) => Math.min(3, 1 + Math.floor(combo / 8) * 0.5);

export type TapResult = { judgement: Judgement; offsetMs: number; points: number };

/**
 * Judge a tap. `songTime` is seconds since the first beat of the round's grid,
 * `period` is seconds per beat. Beat 0 is the first scoring beat.
 */
export const judgeTap = (
  stats: RoundStats,
  songTime: number,
  period: number,
  totalBeats: number,
  /** >1 widens the timing windows (Whiskers' Cat Reflexes power-up). */
  windowScale = 1
): TapResult => {
  const nearest = Math.round(songTime / period);
  const delta = songTime - nearest * period;
  const abs = Math.abs(delta);
  const valid = nearest >= 0 && nearest < totalBeats && !stats.usedBeats.has(nearest);

  let judgement: Judgement = 'miss';
  if (valid && abs <= PERFECT_WINDOW * windowScale) judgement = 'perfect';
  else if (valid && abs <= GOOD_WINDOW * windowScale) judgement = 'good';

  let points = 0;
  if (judgement === 'miss') {
    stats.miss++;
    stats.combo = 0;
  } else {
    stats.usedBeats.add(nearest);
    stats.combo++;
    stats.bestCombo = Math.max(stats.bestCombo, stats.combo);
    if (judgement === 'perfect') stats.perfect++;
    else stats.good++;
    points = Math.round((judgement === 'perfect' ? 100 : 50) * multiplier(stats.combo));
    stats.score += points;
  }
  return { judgement, offsetMs: Math.round(delta * 1000), points };
};

