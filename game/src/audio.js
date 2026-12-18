// audio.js — tiny procedural WebAudio: card snaps, clashes, lantern chimes.
// No files, no network; created lazily on the first click (autoplay rules).

let ctx = null;
let muted = false;

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  play:   () => { tone(220, 0.12, 'triangle', 0.09, 180); tone(880, 0.09, 'sine', 0.04); },
  clash:  () => { tone(140, 0.22, 'sawtooth', 0.07, -70); tone(520, 0.14, 'square', 0.03, -260); },
  burn:   () => tone(980, 0.16, 'sawtooth', 0.04, -520),
  heal:   () => { tone(784, 0.16, 'sine', 0.06); setTimeout(() => tone(1046, 0.2, 'sine', 0.06), 90); },
  draw:   () => tone(440, 0.08, 'triangle', 0.04, 220),
  win:    () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.08), i * 130)),
  lose:   () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.08), i * 150)),
};
