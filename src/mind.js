// What the shelf knows about you, and what it does with it.
import { KINDS, HOLD_MAX, attempt, hazardWidth } from './sim.js';

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function bell(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2831853 * r()); }

// ---- The best way over a hazard, found by trying a grid of jumps ----
const HOLDS = [0.03, 0.09, 0.16, 0.24, 0.32, 0.4], idealCache = new Map();
const id = c => c.kind + (c.flat ? 'flat' : JSON.stringify(c.p));
const alone = c => ({ kind: c.kind, p: c.p, flat: c.flat, H: 0, next: 0, edge: 0 });

export function ideal(c) {
  const k = id(c);
  if (idealCache.has(k)) return idealCache.get(k);
  const a = alone(c), rows = HOLDS.map(h => {
    let best = [0, 0], from = null;
    for (let off = -0.05; off <= 0.8; off += 0.015) {
      const ok = off < 0.79 && !attempt(a, off, h, null, 0.02);
      if (ok && from === null) from = off;
      if (!ok && from !== null) { if (off - from > best[1] - best[0]) best = [from, off - 0.015]; from = null; }
    }
    return best;
  });
  const width = r => r ? r[1] - r[0] : null;
  let top = -1, out = null;
  rows.forEach((r, i) => {
    const w = width(r), l = width(rows[i - 1]) ?? w, n = width(rows[i + 1]) ?? w;
    const score = w + 0.4 * Math.min(l, n);
    if (score > top) { top = score; out = { off: (r[0] + r[1]) / 2, hold: HOLDS[i], room: w }; }
  });
  idealCache.set(k, out);
  return out;
}

// ---- The model of you ----
// For each kind of hazard: how far from ideal you press, how far from ideal you hold, and how
// often you don't jump at all. Each error is a normal distribution with an unknown mean and
// spread, updated by Bayes' rule. Old habits fade, so it keeps up if you improve.
const PRIOR = { off: { m: 0, k: 1.5, a: 2, b: 2 * 0.07 ** 2 }, hold: { m: 0, k: 1.5, a: 2, b: 2 * 0.09 ** 2 } };
const FADE = 0.93;
export function newMind() {
  const m = {};
  for (const kind in KINDS) m[kind] = { off: { ...PRIOR.off }, hold: { ...PRIOR.hold }, miss: 0.3, jump: 7, seen: 0 };
  return m;
}
function see(d, prior, x) {
  d.k = prior.k + (d.k - prior.k) * FADE;
  const a = prior.a + (d.a - prior.a) * FADE; d.b *= a / d.a; d.a = a;
  const m = (d.k * d.m + x) / (d.k + 1);
  d.b += d.k * (x - d.m) ** 2 / (2 * (d.k + 1));
  d.a += 0.5; d.k += 1; d.m = m;
}
const clip = (x, a, b) => Math.min(b, Math.max(a, x));
export const spread = d => Math.sqrt(d.b / d.a * (1 + 1 / d.k));

// try_ is {off, hold}, or null if you never jumped
export function learn(mind, c, try_) {
  const m = mind[c.kind];
  m.seen++;
  m.miss *= FADE; m.jump *= FADE;
  if (!try_) { m.miss++; return; }
  m.jump++;
  const best = ideal(c);
  see(m.off, PRIOR.off, clip(try_.off - best.off, -0.35, 0.45));
  // any hold past the top of the jump is the same hold
  see(m.hold, PRIOR.hold, clip(Math.min(try_.hold, HOLD_MAX) - best.hold, -0.4, 0.4));
}

// ---- The ghosts ----
// A hundred copies of you. Their luck is fixed, so two versions of a hazard get a fair comparison.
export const GHOSTS = 100;
const luck = (() => {
  const r = random(280), out = [];
  for (let i = 0; i < GHOSTS / 2; i++) {
    const a = bell(r), b = bell(r), q = (i + 0.5) / (GHOSTS / 2);
    out.push([a, b, q], [-a, -b, q]);
  }
  return out;
})();
export function ghost(mind, c, i) {
  const m = mind[c.kind], best = ideal(c), [a, b, q] = luck[i];
  if (q < m.miss / (m.miss + m.jump)) return null;
  // rounded to 1/200 and 1/100 of a second, so that results can be remembered
  return {
    off: Math.round(clip(best.off + m.off.m + a * spread(m.off), -0.2, 0.9) * 200) / 200,
    hold: Math.round(clip(best.hold + m.hold.m + b * spread(m.hold), 0.02, HOLD_MAX) * 100) / 100,
  };
}
const tried = new Map(); // hazard -> what happened to every jump tried on it so far
function makesIt(k, a, g) {
  let t = tried.get(k);
  if (!t) tried.set(k, t = new Uint8Array(221 * 41));
  const at = Math.round(g.off * 200 + 40) * 41 + Math.round(g.hold * 100);
  return (t[at] ||= attempt(a, g.off, g.hold, null, 0.02) ? 1 : 2) === 2;
}
export function survivors(mind, c) {
  if (c.flat) return GHOSTS;
  const a = alone(c), k = id(c);
  let n = 0;
  for (let i = 0; i < GHOSTS; i++) {
    const g = ghost(mind, c, i);
    if (g && makesIt(k, a, g)) n++;
  }
  return n;
}

// ---- Changing the shelf ----
const same = (x, y) => Math.abs(x - y) < 1e-6;
function options(kind) {
  let list = [{}];
  for (const [name, [from, to, by]] of Object.entries(KINDS[kind])) {
    const next = [], n = Math.round((to - from) / by);
    for (const o of list) for (let i = 0; i <= n; i++) next.push({ ...o, [name]: +(from + i * by).toFixed(3) });
    list = next;
  }
  return list;
}
const all = Object.fromEntries(Object.keys(KINDS).map(k => [k, options(k)]));
// how far apart two versions are; 1 is the whole range of one ingredient
const change = (kind, a, b) => Object.entries(KINDS[kind]).reduce((s, [n, [from, to]]) => s + Math.abs((a[n] - b[n]) / (to - from)), 0);
const kinder = (kind, a, b) => Object.entries(KINDS[kind]).every(([n, [, , by]]) => (a[n] - b[n]) * Math.sign(by) < 1e-6);
const possible = (kind, p) => ideal({ kind, p }).room >= 0.1;

// After a death: the smallest visible change, never meaner in any way, that gets enough
// ghosts across. Returns null when nothing is kind enough, and the shelf gives up.
export function mend(mind, c, target) {
  const before = survivors(mind, c), want = Math.min(94, Math.max(target, before + 12));
  let best = null, score = 1e9;
  for (const p of all[c.kind]) {
    const d = change(c.kind, p, c.p);
    if (d < 0.2 || !kinder(c.kind, p, c.p) || !possible(c.kind, p)) continue;
    const n = survivors(mind, { kind: c.kind, p });
    if (n < before + 5) continue;
    const s = Math.abs(n - want) + d * 8;
    if (s < score) { score = s; best = { p, n }; }
  }
  // (d is at least 0.2 so that you can see it)
  return best && best.n >= Math.min(target - 25, 60) ? { ...best, before } : null;
}

// Ahead of you: move a hazard toward the target, kinder or meaner, but only so far at once.
export function tune(mind, c, target, reach = 0.35) {
  let best = null, score = 1e9;
  for (const p of all[c.kind]) {
    const d = change(c.kind, p, c.p);
    if (d > reach || !possible(c.kind, p)) continue;
    const s = Math.abs(survivors(mind, { kind: c.kind, p }) - target) + d * 12;
    if (s < score) { score = s; best = p; }
  }
  return best && !Object.keys(best).every(k => same(best[k], c.p[k])) ? best : null;
}
export const pick = (kind, r) => { const l = all[kind]; let p; do p = l[Math.floor(r() * l.length)]; while (!possible(kind, p)); return p; };

// Why you died: the smallest change to your own jump that would have saved you.
export function autopsy(c, try_) {
  if (!try_) return { why: 'still', by: 0 };
  const a = alone(c);
  for (let e = 1; e <= 40; e++) {
    const s = e * 0.01;
    if (!attempt(a, try_.off - s, try_.hold, null, 0.02)) return { why: 'early', by: s };
    if (!attempt(a, try_.off + s, try_.hold, null, 0.02)) return { why: 'late', by: s };
    if (try_.hold + s <= HOLD_MAX + 0.01 && !attempt(a, try_.off, try_.hold + s, null, 0.02)) return { why: 'low', by: s };
    if (try_.hold - s >= 0.02 && !attempt(a, try_.off, try_.hold - s, null, 0.02)) return { why: 'high', by: s };
  }
  const best = ideal(c);
  return { why: try_.off > best.off ? 'early' : 'late', by: Math.abs(try_.off - best.off) };
}
