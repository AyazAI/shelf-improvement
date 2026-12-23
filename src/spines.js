// Draws book spines. Used for the 3D shelf and for the picture you can save.
export const CLOTH = ['#1c5a63', '#d2432c', '#dd9a22', '#26284d', '#6d2947', '#6fa9bd', '#8c3a22', '#2f7d6d', '#a7304a', '#3c4f8f'];
const INK = { '#dd9a22': '#2a1a14', '#6fa9bd': '#17263f' };
const FOIL = '#f7dfa8';

export const styleOf = r => ({ cloth: CLOTH[Math.floor(r() * CLOTH.length)], face: Math.floor(r() * 3), band: Math.floor(r() * 5) });

function fitText(g, text, font, max, size) {
  g.font = font(size);
  const w = g.measureText(text).width;
  if (w > max) g.font = font(size = size * max / w);
  return size;
}
const FACES = [s => `${s}px "Abril Fatface",serif`, s => `600 ${s}px Antonio,sans-serif`, s => `800 ${s}px "Alegreya Sans",sans-serif`];

// width and height in pixels; only the top part, `show` pixels tall, carries the title
export function drawSpine(g, w, h, book, show = h) {
  const own = book.death;
  g.fillStyle = own ? '#fdf8ee' : book.cloth;
  g.fillRect(0, 0, w, h);
  const ink = own ? '#1d1526' : INK[book.cloth] || FOIL;
  // cloth weave
  g.globalAlpha = own ? 0.03 : 0.07; g.fillStyle = '#000';
  for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
  g.globalAlpha = 1;
  if (own) {
    g.fillStyle = '#e2331f'; g.fillRect(0, 0, w, show * 0.17);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, String(own.n), FACES[0], w * 0.74, w * 0.68);
    g.fillText(String(own.n), w / 2, show * 0.09);
    g.fillStyle = '#e2331f'; g.fillRect(0, show * 0.955, w, show * 0.02);
  } else {
    g.fillStyle = ink;
    const bar = (y, t) => g.fillRect(0, y * show, w, Math.max(1, t * show));
    if (book.band === 0) { bar(0.05, 0.012); bar(0.075, 0.004); bar(0.9, 0.012); bar(0.885, 0.004); }
    if (book.band === 1) { bar(0.07, 0.05); bar(0.88, 0.05); }
    if (book.band === 2) { for (let i = 0; i < 4; i++) bar(0.04 + i * 0.018, 0.005); }
    if (book.band === 3) { g.beginPath(); g.arc(w / 2, show * 0.09, w * 0.24, 0, 7); g.fill(); bar(0.92, 0.006); }
  }
  if (book.title) {
    const from = show * (own ? 0.2 : 0.15), to = show * (own ? 0.94 : 0.87);
    g.save();
    g.translate(w / 2, (from + to) / 2); g.rotate(Math.PI / 2);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, book.title, own ? FACES[0] : FACES[book.face], to - from, w * (own ? 0.62 : 0.56));
    g.fillText(book.title, 0, w * 0.03);
    g.restore();
  }
}
