// Scoring rules shared by the client (to show results) and the server (to
// recompute pull power from the round's counts instead of trusting the client).

export type RoundCounts = {
  perfect: number;
  good: number;
  miss: number;
  bestCombo: number;
};

/**
 * Pull power 0–100: how well you played. Hitting every beat perfectly with no
 * stray taps gives 100. Stray taps cost a little, so mashing doesn't pay.
 */
export const pullPower = (stats: RoundCounts, totalBeats: number): number => {
  if (totalBeats <= 0) return 0;
  const accuracy = (stats.perfect + 0.5 * stats.good) / totalBeats;
  const comboBonus = Math.min(0.1, stats.bestCombo / totalBeats / 10);
  // Each stray tap costs half a beat's worth, so mashing scores worse than honest timing.
  const penalty = Math.min(0.6, (stats.miss / totalBeats) * 0.5);
  return Math.max(0, Math.min(100, Math.round((accuracy + comboBonus - penalty) * 100)));
};

export const powerLabel = (power: number): string => {
  if (power >= 90) return 'UNSTOPPABLE!';
  if (power >= 75) return 'Mighty pull!';
  if (power >= 55) return 'Strong pull!';
  if (power >= 35) return 'Solid effort';
  return 'Warming up…';
};
