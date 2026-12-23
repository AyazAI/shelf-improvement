// Every sound is made here, from oscillators and noise. No files.
let ctx = null, out = null, on = true;
export const heard = []; // [time, name, value], kept only while filming

function noise(c) {
  const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
  let s = 1;
  for (let i = 0; i < d.length; i++) { s = s * 16807 % 2147483647; d[i] = s / 1073741824 - 1; }
  return b;
}
function tone(c, to, t, f0, f1, len, vol, type = 'sine') {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(to); o.start(t); o.stop(t + len + 0.02);
}
function hiss(c, to, t, f, q, len, vol, buf) {
  const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
  s.buffer = buf; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(b).connect(g).connect(to); s.start(t, (t * 7.3) % 0.4); s.stop(t + len);
}
const note = n => 220 * 2 ** (n / 12);
function play(c, to, buf, t, name, v = 0) {
  if (name === 'hop') tone(c, to, t, 330, 640, 0.13, 0.13, 'triangle');
  if (name === 'land') { tone(c, to, t, 150, 70, 0.08, 0.22); hiss(c, to, t, 900, 1, 0.05, 0.1, buf); }
  if (name === 'die') { tone(c, to, t, 420, 90, 0.38, 0.22, 'triangle'); hiss(c, to, t, 500, 0.7, 0.2, 0.2, buf); }
  if (name === 'thud') { tone(c, to, t, 120, 45, 0.2, 0.5); hiss(c, to, t, 350, 0.8, 0.12, 0.4, buf); }
  if (name === 'slide') hiss(c, to, t, 700, 0.6, 0.35, 0.13, buf);
  if (name === 'patter') { tone(c, to, t, 700 + v * 9, 900 + v * 9, 0.04, 0.022, 'triangle'); }
  if (name === 'lost') tone(c, to, t, 300, 160, 0.06, 0.02, 'triangle');
  if (name === 'made') { const n = [0, 2, 4, 7, 9][v % 5] + 12 + 12 * (v % 2); tone(c, to, t, note(n), note(n), 0.12, 0.03, 'sine'); }
  if (name === 'pop') tone(c, to, t, 240, 720, 0.09, 0.16, 'sine');
  if (name === 'meow') { tone(c, to, t, 620, 880, 0.12, 0.07, 'sawtooth'); tone(c, to, t + 0.1, 880, 430, 0.3, 0.07, 'sawtooth'); }
  if (name === 'end') [0, 4, 7, 12, 16].forEach((n, i) => tone(c, to, t + i * 0.09, note(n + 3), note(n + 3), 0.9, 0.1, 'triangle'));
  if (name === 'bass') tone(c, to, t, note(v), note(v), 0.32, 0.16, 'triangle');
  if (name === 'pluck') tone(c, to, t, note(v), note(v), 0.2, 0.045, 'triangle');
  if (name === 'brush') hiss(c, to, t, 5200, 0.8, 0.05, 0.035, buf);
}
let buf = null;
export function wake() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ctx = new A(); out = ctx.createGain(); out.gain.value = on ? 1.6 : 0; out.connect(ctx.destination); buf = noise(ctx);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function mute(m) { on = !m; if (out) out.gain.value = on ? 1.6 : 0; }
let filming = false, now = () => 0;
export function film(clock) { filming = true; now = clock; }
export function sound(name, v) {
  if (filming) heard.push([now(), name, v]);
  else if (ctx && on && ctx.state === 'running') play(ctx, out, buf, ctx.currentTime + 0.001, name, v);
}
// A small walking tune. beat(n) is called on every eighth note.
const ROOTS = [-17, -17, -20, -20, -15, -15, -22, -10], TUNE = [0, 4, 7, 4, 9, 7, 4, 2];
export function beat(n) {
  const bar = Math.floor(n / 8) % 8, i = n % 8, root = ROOTS[bar];
  if (i % 4 === 0) sound('bass', root + (i ? 7 : 0));
  if (i % 2) sound('brush');
  if ((i * 5 + bar * 3) % 8 < 4) sound('pluck', root + 24 + TUNE[(i + bar) % 8]);
}
// Renders what was heard while filming to a WAV, base64.
export async function wav(seconds) {
  const c = new OfflineAudioContext(1, seconds * 44100, 44100), g = c.createGain(), b = noise(c);
  g.gain.value = 1.6; g.connect(c.destination);
  for (const [t, n, v] of heard) if (t < seconds) play(c, g, b, t, n, v);
  const d = (await c.startRendering()).getChannelData(0), o = new Int16Array(d.length + 22), v = new DataView(o.buffer);
  const s = (p, x) => [...x].forEach((ch, i) => v.setUint8(p + i, ch.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 44100, true); v.setUint32(28, 88200, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) o[i + 22] = Math.max(-1, Math.min(1, d[i])) * 32767;
  let str = ''; const u = new Uint8Array(o.buffer);
  for (let i = 0; i < u.length; i += 8192) str += String.fromCharCode(...u.subarray(i, i + 8192));
  return btoa(str);
}
