// Opens the page in a headless browser. Needs Playwright, which is not in package.json:
// npm install --no-save playwright
import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url)('playwright');
export async function open(w, h, q = '?film', hash = '') {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log('CON', m.text().slice(0, 400)));
  await p.goto(new URL('../index.html', import.meta.url).href + q + hash);
  await p.waitForSelector('body[data-ready]');
  return { b, p };
}
