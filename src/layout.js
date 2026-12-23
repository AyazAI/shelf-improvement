// Turns a hazard into the actual books standing on the shelf.
import { D, STAIRS, RUNWAY, hazardWidth, landing, bookTop } from './sim.js';
import { random } from './mind.js';
import { styleOf, CLOTH } from './spines.js';
import { CLASSICS, titleOf } from './words.js';

const made = new Map();
let nth = 0; // titles and colours go round in turn, so neighbours differ
function plain(seed, key) {
  const k = seed + key;
  if (!made.has(k)) {
    let h = 7; for (const ch of k) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const r = random(h);
    made.set(k, { ...styleOf(r), cloth: CLOTH[(nth * 3 + (nth / 10 | 0)) % CLOTH.length], title: CLASSICS[nth++ * 11 % CLASSICS.length], w: 0.52 + r() * 0.42, jut: r() * 0.05, set: r() * 0.12 });
  }
  return made.get(k);
}
// books from a to b, laid from the right so the ones far from the hazard never move
function fill(seed, key, a, b, top, first = []) {
  const out = [];
  let i = 0;
  while (b - a > 0.01) {
    const s = plain(seed, key + i);
    let w = s.w;
    if (b - a - w < 0.4) w = b - a > 1.15 ? (b - a) / 2 : b - a;
    b -= w;
    out.push({ ...s, key: key + i++, x: b, w, top });
  }
  return out;
}
export function books(seed, c, D_ = D) {
  const k = `${c.i}:`, from = hazardWidth(c), top = landing(c), out = [];
  let x = from;
  // the books you wrote by dying stand where you died
  for (const d of c.deaths.slice(-7).reverse()) {
    if (x + 0.6 > STAIRS - 0.4) break;
    out.push({ key: `${k}d${d.n}`, x, w: 0.6, top, death: d, title: titleOf(d), jut: 0, set: 0 });
    x += 0.6;
  }
  out.push(...fill(seed, k + 'l', x, STAIRS, top));
  const w = (RUNWAY - STAIRS) / 4;
  for (let i = 0; i < 4; i++) out.push({ ...plain(seed, k + 's' + i), key: k + 's' + i, x: STAIRS + i * w, w, top: bookTop(c, STAIRS + (i + 0.5) * w) });
  out.push(...fill(seed, k + 'r', RUNWAY, D_, c.next));
  for (const b of out) b.x += c.edge;
  return out;
}
export const opening = (seed, c) => fill(seed, 'open', -14, c.edge, c.H);
