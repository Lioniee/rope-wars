// Finds the beat grid (tempo + where the first beat lands) in a music track,
// so taps are judged against the real song even if it isn't exactly 100 BPM.

export type BeatGrid = {
  bpm: number;
  /** Seconds between beats. */
  period: number;
  /** Time (seconds from track start) of the first beat. */
  offset: number;
};

export const FALLBACK_BPM = 100;

const HOP_SECONDS = 0.01; // 10 ms analysis frames
const MIN_BPM = 80;
const MAX_BPM = 140;

/** Onset strength per 10 ms frame: how sharply loudness rises (kicks, claps). */
const onsetEnvelope = (samples: Float32Array, sampleRate: number): Float32Array => {
  const hop = Math.max(1, Math.round(sampleRate * HOP_SECONDS));
  const frames = Math.floor(samples.length / hop);
  const energy = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    const start = f * hop;
    for (let i = start; i < start + hop; i++) {
      const s = samples[i] ?? 0;
      sum += s * s;
    }
    energy[f] = Math.log1p(1000 * (sum / hop));
  }
  const onset = new Float32Array(frames);
  for (let f = 1; f < frames; f++) {
    onset[f] = Math.max(0, (energy[f] ?? 0) - (energy[f - 1] ?? 0));
  }
  return onset;
};

/** Sum of onset strength sampled on a grid with the given period/phase (in frames). */
const gridScore = (onset: Float32Array, periodFrames: number, phaseFrames: number) => {
  let total = 0;
  let count = 0;
  for (let t = phaseFrames; t < onset.length; t += periodFrames) {
    const i = Math.round(t);
    // Small window so slight timing wobble in the music still counts.
    total += Math.max(onset[i - 1] ?? 0, onset[i] ?? 0, onset[i + 1] ?? 0);
    count++;
  }
  return count > 0 ? total / count : 0;
};

export const detectBeatGrid = (samples: Float32Array, sampleRate: number): BeatGrid => {
  const fallback: BeatGrid = { bpm: FALLBACK_BPM, period: 60 / FALLBACK_BPM, offset: 0 };
  const onset = onsetEnvelope(samples, sampleRate);
  if (onset.length < 400) return fallback; // under ~4 s of audio: not enough to judge

  // 1) Tempo: try every BPM in range (0.25 steps) with its best phase.
  let best = { bpm: FALLBACK_BPM, phase: 0, score: -1 };
  for (let bpm = MIN_BPM; bpm <= MAX_BPM; bpm += 0.25) {
    const periodFrames = 60 / bpm / HOP_SECONDS;
    const phaseSteps = Math.ceil(periodFrames);
    for (let phase = 0; phase < phaseSteps; phase++) {
      // Slight preference for tempos near 100 BPM, so half/double tempo don't win on ties.
      const prior = 1 - Math.abs(bpm - FALLBACK_BPM) / 400;
      const score = gridScore(onset, periodFrames, phase) * prior;
      if (score > best.score) best = { bpm, phase, score };
    }
  }

  // Silent or beatless audio: keep the fallback.
  if (best.score <= 1e-6) return fallback;

  const period = 60 / best.bpm;
  return { bpm: best.bpm, period, offset: (best.phase * HOP_SECONDS) % period };
};
