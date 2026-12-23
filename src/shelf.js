// A whole level: twenty hazards on one shelf.
import { D, V, KINDS, hazardWidth } from './sim.js';
import { random, newMind, pick, tune, mend, learn, autopsy } from './mind.js';

export const LENGTH = 20, FIRST = 13;
export const MOODS = { kind: 82, fair: 66, mean: 46 }; // how many ghosts in 100 it wants to get across
export const GIVE_UP = 6;

export function newShelf(seed, mind = newMind(), mood = 'fair') {
  const r = random(seed), list = [];
  const kinds = [], bag = () => {
    const b = ['gap', 'pencils', 'step', 'gap', 'paw'];
    for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
    return b;
  };
  while (kinds.length < LENGTH) kinds.push(...bag());
  // start with the easiest one to read
  kinds.splice(kinds.indexOf('gap'), 1); kinds.unshift('gap');
  const heights = kinds.map(k => +((k === 'step' ? -0.8 + r() * 0.2 : -0.8 + r() * 0.9)).toFixed(2));
  for (let i = 0; i < LENGTH; i++) {
    const c = { i, kind: kinds[i], p: pick(kinds[i], r), H: heights[i], next: heights[i + 1] ?? -0.4, edge: FIRST + i * D, deaths: [], flat: false };
    c.p = tune(mind, c, Math.max(MOODS[mood], 88 - i * 6), 0.8) || c.p;
    list.push(c);
  }
  const shelf = { seed, mood, list, deaths: [], end: FIRST + LENGTH * D };
  shelf.find = x => list[Math.min(LENGTH - 1, Math.max(0, Math.floor((x - FIRST) / D)))];
  // the hazard you are heading for, or on
  shelf.ahead = x => list.find(c => x < c.edge + hazardWidth(c) + 0.6) || null;
  return shelf;
}

// which title of its sort a death gets: the next one along, so they don't repeat too soon
const turn = (shelf, kind, why) => shelf.seed % 7 + shelf.deaths.filter(d => d.kind === kind && d.why === why).length;

// You died at c. The shelf works out why, learns, and changes that spot.
export function died(shelf, mind, c, try_, adapt = true) {
  const { why, by } = autopsy(c, try_);
  const book = { at: c.i, kind: c.kind, why, by, n: shelf.deaths.length + 1, turn: turn(shelf, c.kind, why) };
  if (!adapt) return { book };
  shelf.deaths.push(book);
  c.deaths.push(book);
  learn(mind, c, try_);
  const fix = c.deaths.length >= GIVE_UP ? null : mend(mind, c, MOODS[shelf.mood]);
  if (fix) c.p = fix.p; else c.flat = true;
  return { book, gaveUp: !fix };
}

// You got past c. Later hazards of the same kind are changed, never one you can nearly touch.
export function passed(shelf, mind, c, try_, x) {
  learn(mind, c, try_);
  const c2 = shelf.list.find(o => o.kind === c.kind && !o.flat && !o.deaths.length && o.edge - x > V * 1.45);
  if (!c2) return null;
  const p = tune(mind, c2, MOODS[shelf.mood]);
  if (!p) return null;
  const was = c2.p;
  c2.p = p;
  return { c: c2, was };
}

// ---- Sharing: the shelf as you left it, in a link ----
const B = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const WHY = ['early', 'late', 'low', 'high', 'still'];
export function pack(shelf) {
  let s = '1' + shelf.seed.toString(36).padStart(7, '0');
  for (const c of shelf.list) {
    s += B[c.flat ? 1 : 0];
    for (const [n, [from, , by]] of Object.entries(KINDS[c.kind])) s += B[Math.round((c.p[n] - from) / by)];
  }
  for (const d of shelf.deaths.slice(0, 200)) s += B[d.at] + B[WHY.indexOf(d.why)];
  return s;
}
export function unpack(s) {
  try {
    if (!/^1[0-9a-z]{7}[\w-]*$/.test(s) || s.length > 600) return null;
    const shelf = newShelf(parseInt(s.slice(1, 8), 36));
    let at = 8;
    const take = max => { const v = B.indexOf(s[at++]); if (!(v >= 0 && v <= max)) throw 0; return v; };
    for (const c of shelf.list) {
      c.flat = take(1) === 1;
      c.p = {};
      for (const [n, [from, to, by]] of Object.entries(KINDS[c.kind])) c.p[n] = +(from + take(Math.round((to - from) / by)) * by).toFixed(3);
    }
    while (at < s.length) {
      const c = shelf.list[take(LENGTH - 1)];
      const why = WHY[take(4)];
      const d = { at: c.i, kind: c.kind, why, by: 0, n: shelf.deaths.length + 1, turn: turn(shelf, c.kind, why) };
      shelf.deaths.push(d); c.deaths.push(d);
    }
    return shelf;
  } catch { return null; }
}
