// Simulated players. They don't share code with the shelf's model of a player: each one aims by
// looking at the gap between a safe early jump and a safe late one, with its own habits.
import { attempt, V, hazardWidth } from '../src/sim.js';
import { bell } from '../src/mind.js';

export const PLAYERS = {
  'steady':        { bias: 0, shake: 0.03, holdShake: 0.03, lapse: 0.01 },
  'jumps early':   { bias: 0.10, shake: 0.045, holdShake: 0.05, lapse: 0.02 },
  'jumps late':    { bias: -0.09, shake: 0.045, holdShake: 0.05, lapse: 0.03 },
  'always full jumps': { bias: 0, shake: 0.05, full: 0.7, holdShake: 0.03, lapse: 0.02 },
  'shaky':         { bias: 0, shake: 0.10, holdShake: 0.10, lapse: 0.05 },
  'beginner':      { bias: 0.05, shake: 0.13, holdShake: 0.13, lapse: 0.12 },
  'scared of pencils': { bias: 0, shake: 0.045, holdShake: 0.05, lapse: 0.02, only: 'pencils', extra: 0.13 },
};
const cache = new Map();
function aim(c) {
  const key = c.kind + JSON.stringify(c.p);
  if (cache.has(key)) return cache.get(key);
  let best = null;
  const a = { ...c, H: 0, next: 0, edge: 0 };
  for (const hold of [0.05, 0.12, 0.2, 0.3, 0.4]) {
    const ok = [];
    for (let off = -0.04; off < 0.78; off += 0.02) if (!attempt(a, off, hold)) ok.push(off);
    if (ok.length && (!best || ok.length > best.n)) best = { n: ok.length, hold, off: ok[ok.length >> 1] };
  }
  cache.set(key, best);
  return best;
}
// practice: people get a little better each time they see the same thing
export function play(who, c, r, tries = 0) {
  if (r() < who.lapse) return null;
  const a = aim(c), calm = 1 / (1 + tries * 0.12);
  const bias = (who.only === c.kind ? who.extra : who.bias) * calm;
  let hold = a.hold + bell(r) * who.holdShake * calm;
  if (who.full && r() < who.full * calm) hold = 0.4;
  return { off: a.off + bias + bell(r) * who.shake * calm, hold: Math.min(0.4, Math.max(0.03, hold)) };
}
