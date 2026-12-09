// Web Audio engine: low-latency sound effects, the music loop, and a clock that
// tells us when sound is actually *heard* (so speaker/Bluetooth delay doesn't
// make every tap look late).

export const SOUNDS = {
  music: '/audio/bg_loop_afrobeat.mp3',
  creak: '/audio/rope_creak_pull.mp3',
  cheer: '/audio/crowd_cheer.mp3',
  horn: '/audio/win_horn.mp3',
} as const;

export type SoundName = keyof typeof SOUNDS;

export class AudioEngine {
  readonly ctx: AudioContext;
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private music: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
  }

  /** Must be called from a tap/click so mobile browsers allow sound. */
  async unlock() {
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  async loadAll() {
    await Promise.all(
      (Object.keys(SOUNDS) as SoundName[]).map(async (name) => {
        if (this.buffers.has(name)) return;
        try {
          const res = await fetch(SOUNDS[name]);
          const data = await res.arrayBuffer();
          this.buffers.set(name, await this.ctx.decodeAudioData(data));
        } catch (error) {
          // A missing sound effect shouldn't break the game.
          console.warn(`Could not load ${name}`, error);
        }
      })
    );
  }

  buffer(name: SoundName): AudioBuffer | null {
    return this.buffers.get(name) ?? null;
  }

  play(name: SoundName, volume = 1, when = 0) {
    const buffer = this.buffers.get(name);
    if (!buffer) return;
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(gain).connect(this.ctx.destination);
    source.start(when);
  }

  /** Power-up "charge" sound: a rising sweep with a sparkle on top. */
  powerUp(when: number, volume = 0.25) {
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, when);
    out.gain.linearRampToValueAtTime(volume, when + 0.08);
    out.gain.setValueAtTime(volume, when + 0.75);
    out.gain.linearRampToValueAtTime(0, when + 1.0);
    out.connect(ctx.destination);
    for (const [type, from, to] of [
      ['sawtooth', 110, 880],
      ['sine', 440, 1760],
    ] as const) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc.type = type;
      osc.frequency.setValueAtTime(from, when);
      osc.frequency.exponentialRampToValueAtTime(to, when + 0.9);
      filter.type = 'lowpass';
      filter.frequency.value = 2400;
      osc.connect(filter).connect(out);
      osc.start(when);
      osc.stop(when + 1.05);
    }
  }

  /** Stadium light "buzz": a low electric hum that throbs, for the light show. */
  buzz(when: number, length = 1.8, volume = 0.12) {
    const ctx = this.ctx;
    const hum = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const throb = ctx.createOscillator();
    const throbDepth = ctx.createGain();
    hum.type = 'sawtooth';
    hum.frequency.value = 98;
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 2;
    throb.type = 'square';
    throb.frequency.value = 7;
    throbDepth.gain.value = volume * 0.6;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.05);
    gain.gain.setValueAtTime(volume, when + length - 0.3);
    gain.gain.linearRampToValueAtTime(0, when + length);
    throb.connect(throbDepth).connect(gain.gain);
    hum.connect(filter).connect(gain).connect(ctx.destination);
    hum.start(when);
    throb.start(when);
    hum.stop(when + length + 0.05);
    throb.stop(when + length + 0.05);
  }

  /** A referee's pea whistle, synthesized (no file needed): a shrill tone with a fast trill. */
  whistle(when: number, length = 0.45, volume = 0.35) {
    const ctx = this.ctx;
    const tone = ctx.createOscillator();
    const trill = ctx.createOscillator();
    const trillDepth = ctx.createGain();
    const gain = ctx.createGain();
    tone.type = 'sine';
    tone.frequency.value = 2900;
    trill.type = 'square';
    trill.frequency.value = 28;
    trillDepth.gain.value = 160;
    trill.connect(trillDepth).connect(tone.frequency);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.02);
    gain.gain.setValueAtTime(volume, when + length - 0.05);
    gain.gain.linearRampToValueAtTime(0, when + length);
    tone.connect(gain).connect(ctx.destination);
    tone.start(when);
    trill.start(when);
    tone.stop(when + length + 0.02);
    trill.stop(when + length + 0.02);
  }

  /** Starts the music at an exact context time. */
  startMusic(when: number, volume = 0.8) {
    this.stopMusic(0);
    const buffer = this.buffers.get('music');
    if (!buffer) return;
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = volume;
    source.connect(gain).connect(this.ctx.destination);
    source.start(when);
    this.music = { source, gain };
  }

  stopMusic(fadeSeconds = 0.6) {
    if (!this.music) return;
    const { source, gain } = this.music;
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + fadeSeconds);
    source.stop(now + fadeSeconds + 0.05);
    this.music = null;
  }

  /**
   * The audio-clock time that was coming out of the speakers at a given
   * performance.now()/event.timeStamp moment.
   */
  heardTime(perfNow: number = performance.now()): number {
    const ts = this.ctx.getOutputTimestamp?.();
    if (ts && ts.contextTime !== undefined && ts.performanceTime !== undefined && ts.performanceTime > 0) {
      return ts.contextTime + (perfNow - ts.performanceTime) / 1000;
    }
    const latency = (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0);
    return this.ctx.currentTime - latency - (performance.now() - perfNow) / 1000;
  }
}

let engine: AudioEngine | null = null;

/** One shared engine per page (React StrictMode mounts twice in dev). */
export const getEngine = (): AudioEngine => {
  engine ??= new AudioEngine();
  return engine;
};
