// Gentle generated sounds (no audio files) and short vibrations. One switch controls both.
let ctx = null;
let muted = false;
try { muted = localStorage.getItem('uftbSound') === 'off'; } catch { /* ignore */ }

export const isMuted = () => muted;
export function setMuted(m) { muted = !!m; try { localStorage.setItem('uftbSound', muted ? 'off' : 'on'); } catch { /* ignore */ } }
export function unlockAudio() {
  try {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* audio unavailable */ }
}
function tone(freq, at, dur, gain, slideTo) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(freq, at); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + dur + 0.05);
}
export function play(name) {
  if (muted || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  if (name === 'match') { tone(659.25, t, 0.24, 0.05); tone(880, t + 0.13, 0.34, 0.05); }
  else if (name === 'message') tone(760, t, 0.11, 0.045, 520);
  else if (name === 'ice') { tone(987.77, t, 0.14, 0.035); tone(1318.5, t + 0.07, 0.2, 0.03); }
}
const PATTERNS = { tap: 8, send: 10, message: 14, match: [18, 50, 18], ice: [12, 30, 12], error: [30, 40, 30], confirm: 22 };
export function haptic(kind) {
  if (muted || !navigator.vibrate || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  try { navigator.vibrate(PATTERNS[kind] || 8); } catch { /* unsupported */ }
}
