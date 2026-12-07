/**
 * Small game sounds, synthesised with Web Audio (no audio files to download or license).
 * Muted when the student turns sound off in Settings; nothing plays before the first tap.
 */
let enabled = true;
let ctx: AudioContext | null = null;

export const setSoundEnabled = (on: boolean) => {
  enabled = on;
};

function audio() {
  if (!enabled || typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** One soft note: frequency (Hz), start offset and length (s), waveform and peak volume. */
function note(a: AudioContext, freq: number, at: number, len: number, type: OscillatorType = 'sine', vol = 0.18) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = a.currentTime + at;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + len + 0.05);
}

export const sounds = {
  /** Two rising notes; a combo raises the pitch a little each time. */
  correct(combo = 0) {
    const a = audio();
    if (!a) return;
    const lift = Math.min(combo, 6) * 0.04 + 1;
    note(a, 659 * lift, 0, 0.16, 'triangle');
    note(a, 988 * lift, 0.09, 0.22, 'triangle');
  },
  wrong() {
    const a = audio();
    if (!a) return;
    note(a, 220, 0, 0.18, 'square', 0.07);
    note(a, 165, 0.12, 0.26, 'square', 0.07);
  },
  tap() {
    const a = audio();
    if (a) note(a, 880, 0, 0.05, 'sine', 0.06);
  },
  /** Lesson complete: a short major arpeggio. */
  complete() {
    const a = audio();
    if (!a) return;
    [523, 659, 784, 1047].forEach((f, i) => note(a, f, i * 0.1, 0.35, 'triangle', 0.16));
  },
  levelUp() {
    const a = audio();
    if (!a) return;
    [523, 784, 1047, 1319, 1568].forEach((f, i) => note(a, f, i * 0.08, 0.4, 'sine', 0.14));
  },
};

/** A short buzz on Android for a wrong answer (ignored where unsupported). */
export const buzz = (ms = 60) => {
  if (enabled) navigator.vibrate?.(ms);
};
