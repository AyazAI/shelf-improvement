// Films the demo: node tools/film.mjs <part> <parts> <folder>. Frames are stepped, not live.
import { open } from './look.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const [part, parts, dir] = [+process.argv[2], +process.argv[3], process.argv[4]];
const FPS = 30, CUT = 27.2, LAST = 4, total = Math.round((CUT + LAST) * FPS);
mkdirSync(dir, { recursive: true });
const { b, p } = await open(1920, 1080);
await p.evaluate(readFileSync(new URL('./pilot.js', import.meta.url), 'utf8'));
await p.evaluate(([CUT, FPS]) => {
  const s = shelfImprovement; let t = 0, cut = false;
  s.audio.film(() => t);
  s.load(21); s.start();
  const go = pilot(21 * 31 + 7, { bias: 0.03, shake: 0.07, pencils: 0.12 });
  window.frame = look => {
    if (!cut && t >= CUT) { // skip to the finish
      cut = true; const keep = s.audio.heard.length;
      for (let i = 0; i < 60 * 120 && s.state.mode !== 'end'; i++) { go(); s.tick(1 / 60); if (i % 20 === 0) s.draw(1 / 3, false); }
      s.audio.heard.length = keep; s.audio.sound('end');
    }
    for (let i = 0; i < 2; i++) { go(); s.tick(1 / 60); t += 1 / 60; }
    s.draw(1 / FPS, look);
    if (look) { const c = document.getElementById('stage').getContext('webgl2'); c.readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4)); }
  };
}, [CUT, FPS]);
const a = Math.floor(total * part / parts), z = Math.floor(total * (part + 1) / parts);
await p.evaluate(n => { for (let i = 0; i < n; i++) frame(false); }, a);
for (let i = a; i < z; i++) {
  await p.evaluate(() => frame(true));
  await p.screenshot({ path: `${dir}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 93 });
}
if (part === parts - 1) writeFileSync(`${dir}/sound.wav`, Buffer.from(await p.evaluate(s => shelfImprovement.audio.wav(s), CUT + LAST), 'base64'));
await b.close();
