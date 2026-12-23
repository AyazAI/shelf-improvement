// Makes card.png, the picture shown when someone shares the link.
import { open } from './look.mjs';
import { readFileSync } from 'node:fs';
const { b, p } = await open(1200, 630);
await p.evaluate(readFileSync(new URL('./pilot.js', import.meta.url), 'utf8'));
await p.evaluate(() => {
  const s = shelfImprovement; s.load(21); s.start();
  const go = pilot(21 * 31 + 7, { bias: 0.03, shake: 0.07, pencils: 0.12 });
  for (let i = 0; i < 4000; i++) { go(); s.tick(1 / 60); if (i % 6 === 0) s.draw(0.1, false); const c = s.state.scene; if (c && c.c.kind === 'gap' && c.stage === 2 && c.at > 1.42) break; }
  s.draw(0.5, false); s.draw(0.5);
  document.body.insertAdjacentHTML('beforeend', '<style>#slip,#top{display:none!important}</style><div style="position:fixed;left:40px;top:70px;width:560px"><h1 style="font-size:70px">Shelf<br>Improvement</h1><p style="font-size:26px;margin-top:14px;line-height:1.2">A level that rearranges itself<br>where you die</p></div>');
});
await p.screenshot({ path: 'card.png' });
await b.close();
