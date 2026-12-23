// Puts the game, three.js and the fonts into one file, index.html.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const js = (await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, legalComments: 'none' })).outputFiles[0].text;
const font = (name, weight, file) => `@font-face{font-family:"${name}";font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync('font/' + file, 'base64')}) format("woff2")}`;
const fonts = [font('Abril Fatface', 400, 'abril-fatface-latin-400-normal.woff2'), font('Antonio', 600, 'antonio-latin-600-normal.woff2'),
  font('Alegreya Sans', 500, 'alegreya-sans-latin-500-normal.woff2'), font('Alegreya Sans', 800, 'alegreya-sans-latin-800-normal.woff2')].join('\n');
const html = readFileSync('src/page.html', 'utf8').replace('/*FONTS*/', () => fonts).replace('/*GAME*/', () => '/* three.js r170, MIT license, threejs.org */' + js.replace(/<\/script/g, '<\\/script'));
writeFileSync('index.html', html);
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB`);
