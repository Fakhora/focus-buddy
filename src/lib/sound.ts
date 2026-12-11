// Original, procedural Web Audio. No audio files, no network requests and no
// copyrighted recordings or lyrics. Music only starts after an opted-in
// completion, and every instance is stopped explicitly when the view closes.
type AudioContextCtor = typeof AudioContext;

function context(): AudioContext | null {
  try {
    const Ctx: AudioContextCtor | undefined = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
    return Ctx ? new Ctx() : null;
  } catch {
    return null;
  }
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));

function tone(ctx: AudioContext, frequency: number, start: number, duration: number, volume: number) {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

/** Soft confirmation click for interface actions. */
export function playClick() {
  const ctx = context();
  if (!ctx) return;
  tone(ctx, 660, ctx.currentTime, 0.08, 0.045);
  window.setTimeout(() => void ctx.close().catch(() => undefined), 400);
}

/** Short three-note chime for a fully completed planned session. */
export function playChime() {
  const ctx = context();
  if (!ctx) return;
  [523.25, 659.25, 783.99].forEach((frequency, i) => tone(ctx, frequency, ctx.currentTime + i * 0.13, 0.32, 0.1));
  window.setTimeout(() => void ctx.close().catch(() => undefined), 1200);
}

export interface PartyMusic {
  /** Some browsers keep the context suspended until a direct user gesture. */
  resume: () => Promise<void>;
  setMuted: (muted: boolean) => void;
  setVolume: (volume: number) => void;
  isSuspended: () => boolean;
  stop: () => void;
}

let activePartyMusic: PartyMusic | null = null;

/**
 * A short original Egyptian-flavoured party loop (Hijaz-style scale, maqsum
 * pulse). It is generated live with oscillators, so it is royalty-free, has no
 * lyrics, and stops immediately at the caller's request.
 */
export function startPartyMusic(volume = 0.55, muted = false): PartyMusic | null {
  activePartyMusic?.stop();
  const ctx = context();
  if (!ctx) return null;

  let level = clamp01(volume);
  let isMuted = muted;
  let stopped = false;
  const master = ctx.createGain();
  master.gain.value = isMuted ? 0 : level * 0.42;
  master.connect(ctx.destination);

  const sources = new Set<AudioScheduledSourceNode>();
  const track = (source: AudioScheduledSourceNode) => {
    sources.add(source);
    source.addEventListener('ended', () => {
      sources.delete(source);
      source.disconnect();
    }, { once: true });
  };

  const note = (frequency: number, at: number, duration: number, gainLevel: number, type: OscillatorType = 'triangle') => {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainLevel), at + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    oscillator.connect(gain).connect(master);
    oscillator.start(at);
    oscillator.stop(at + duration + 0.02);
    track(oscillator);
  };

  const percussion = (at: number, gainLevel: number) => {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.07), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = buffer;
    filter.type = 'highpass';
    filter.frequency.value = 1400;
    gain.gain.value = gainLevel;
    source.connect(filter).connect(gain).connect(master);
    source.start(at);
    track(source);
  };

  // D Hijaz: D, Eb, F#, G, A, Bb, C. Two seconds, eight bright beats.
  const melody: Array<[number, number, number]> = [
    [587.33, 0, 0.22], [622.25, 0.25, 0.18], [739.99, 0.5, 0.24], [783.99, 0.75, 0.3],
    [880, 1, 0.2], [739.99, 1.25, 0.18], [622.25, 1.5, 0.22], [587.33, 1.75, 0.24],
  ];
  const bass: Array<[number, number, number]> = [
    [293.66, 0, 0.42], [392, 0.5, 0.34], [349.23, 1, 0.42], [293.66, 1.5, 0.34],
  ];
  const barSeconds = 2;
  let nextBarAt = ctx.currentTime + 0.08;

  const scheduleBar = (at: number) => {
    melody.forEach(([frequency, offset, duration]) => note(frequency, at + offset, duration, 0.1, 'triangle'));
    bass.forEach(([frequency, offset, duration]) => note(frequency, at + offset, duration, 0.075, 'sine'));
    [0, 0.5, 1, 1.5].forEach((offset, index) => percussion(at + offset, index % 2 === 0 ? 0.075 : 0.04));
  };

  const tick = () => {
    if (stopped || ctx.state !== 'running') return;
    if (nextBarAt < ctx.currentTime) nextBarAt = ctx.currentTime + 0.06;
    let bars = 0;
    while (nextBarAt < ctx.currentTime + 0.45 && bars < 2) {
      scheduleBar(nextBarAt);
      nextBarAt += barSeconds;
      bars += 1;
    }
  };

  const timer = window.setInterval(tick, 200);
  void ctx.resume().then(tick).catch(() => undefined);
  tick();

  const api: PartyMusic = {
    resume: async () => {
      try { await ctx.resume(); tick(); } catch { /* browser may require another gesture */ }
    },
    setMuted: (next) => {
      isMuted = !!next;
      master.gain.setTargetAtTime(isMuted ? 0 : level * 0.42, ctx.currentTime, 0.02);
    },
    setVolume: (next) => {
      level = clamp01(next);
      master.gain.setTargetAtTime(isMuted ? 0 : level * 0.42, ctx.currentTime, 0.02);
    },
    isSuspended: () => ctx.state !== 'running',
    stop: () => {
      if (stopped) return;
      stopped = true;
      window.clearInterval(timer);
      sources.forEach((source) => { try { source.stop(); } catch { /* already finished */ } });
      sources.clear();
      try { master.disconnect(); } catch { /* already disconnected */ }
      void ctx.close().catch(() => undefined);
      if (activePartyMusic === api) activePartyMusic = null;
    },
  };
  activePartyMusic = api;
  return api;
}

/** One place to stop any celebration music (e.g. on a global sign-out). */
export function stopPartyMusic() {
  activePartyMusic?.stop();
}
