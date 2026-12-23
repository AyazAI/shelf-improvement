import { attempt, newWorm, step, DT, V, hazardWidth, bookTop, RUNWAY } from '../src/sim.js';
import { random, newMind, ideal, survivors } from '../src/mind.js';
import { newShelf, died, passed, pack, unpack, MOODS } from '../src/shelf.js';
import { PLAYERS, play } from './players.js';
import assert from 'node:assert';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

if (isMainThread) {

// 1. Every hazard on many shelves can be cleared, on the real shelf, run end to end by a perfect player.
for (let seed = 1; seed <= 60; seed++) {
  const shelf = newShelf(seed), s = newWorm(0, shelf.list[0].H);
  let i = 0, from = -1;
  while (s.x < shelf.end - 5) {
    const c = shelf.list[i], b = c && ideal(c), press = c && from < 0 && s.x >= c.edge - b.off * V;
    if (press) from = s.t;
    step(s, press, c && from >= 0 && s.t < from + b.hold, shelf.find);
    assert(!s.dead, `perfect player died of ${s.dead} on shelf ${seed}, ${c?.kind} ${JSON.stringify(c?.p)}`);
    if (c && s.x > c.edge + hazardWidth(c) + 1.2) { i++; from = -1; }
  }
}
console.log('ok  60 shelves can be finished by a perfect player');

// 2. A link brings back the same shelf, and junk is refused.
{
  const shelf = newShelf(4242), mind = newMind();
  for (const i of [0, 3, 3, 9]) died(shelf, mind, shelf.list[i], { off: 0.5, hold: 0.1 });
  const back = unpack(pack(shelf));
  assert.deepEqual(back.list.map(c => [c.p, c.flat, c.H]), shelf.list.map(c => [c.p, c.flat, c.H]));
  assert.equal(back.deaths.length, 4);
  for (const junk of ['', 'x', '1zzzzzzz', pack(shelf).slice(0, 30), '1000000a' + '_'.repeat(60), '<img>']) assert.equal(unpack(junk), null);
  died(back, mind, back.list[1], null, false);
  assert.equal(back.deaths.length, 4); // a guest's deaths don't go on someone else's shelf
  console.log(`ok  links round-trip (${pack(shelf).length} characters) and junk is refused`);
}

// 3. After a death the spot is never meaner, and each change is quick enough to do in the game.
{
  const shelf = newShelf(7), mind = newMind(), r = random(1);
  let worst = 0;
  for (const c of shelf.list) for (let k = 0; k < 3 && !c.flat; k++) {
    const before = { ...c.p }, t = performance.now();
    const n0 = survivors(mind, c);
    died(shelf, mind, c, play(PLAYERS.shaky, c, r));
    worst = Math.max(worst, performance.now() - t);
    if (c.flat) continue;
    if (c.kind === 'gap') assert(c.p.w <= before.w && c.p.dh <= before.dh);
    if (c.kind === 'pencils') assert(c.p.n <= before.n && c.p.ph <= before.ph);
    if (c.kind === 'step') assert(c.p.h < before.h);
    if (c.kind === 'paw') assert(c.p.w <= before.w && c.p.c >= before.c);
  }
  console.log(`ok  a death never makes its spot meaner (slowest change ${worst.toFixed(0)} ms)`);
}

}

// 4. Does it help? The same players on the same shelves, with and without a shelf that adapts.
const runs = +process.argv[2] || 40;
function run(who, seed, adapt, mood = 'fair') {
  const shelf = newShelf(seed, newMind(), mood), mind = newMind(), r = random(seed * 77 + 5);
  let deaths = 0, first = 0, late = 0, lateN = 0, worst = 0;
  for (const c of shelf.list) {
    let t = 0;
    for (; t < 40; t++) {
      if (c.flat) break;
      const j = play(who, c, r, t);
      const dead = !j || attempt({ ...c, H: 0, next: 0, edge: 0 }, j.off, j.hold);
      if (t === 0 && c.i >= 8) { lateN++; if (!dead) late++; }
      if (!dead) { if (adapt) passed(shelf, mind, c, j, c.edge + hazardWidth(c) + 1); break; }
      deaths++;
      died(shelf, mind, c, j, adapt);
    }
    worst = Math.max(worst, t);
  }
  return { deaths, late: late / lateN, worst, gaveUp: shelf.list.filter(c => c.flat).length };
}
const avg = (a, k) => a.reduce((s, x) => s + x[k], 0) / a.length;
const pad = (s, n) => String(s).padEnd(n);

if (isMainThread) {
  const names = Object.keys(PLAYERS), lines = [];
  await Promise.all([0, 1, 2, 3].map(n => new Promise((ok, no) => {
    new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData: names.filter((_, i) => i % 4 === n) })
      .on('message', ([name, line]) => lines[names.indexOf(name)] = line).on('error', no).on('exit', ok);
  })));
  console.log(`\nAverage of ${runs} shelves per player, fair mood (it aims for ${MOODS.fair} of 100)\n`);
  console.log(pad('player', 20) + pad('deaths fixed', 14) + pad('deaths adapts', 15) + pad('worst spot f/a', 16) + pad('first-try fixed', 17) + pad('first-try adapts', 18) + 'gave up');
  console.log(lines.join('\n'));
} else for (const name of workerData) {
  const who = PLAYERS[name], a = [], b = [];
  for (let s = 1; s <= runs; s++) { a.push(run(who, s * 13, false)); b.push(run(who, s * 13, true)); }
  parentPort.postMessage([name, pad(name, 20) + pad(avg(a, 'deaths').toFixed(1), 14) + pad(avg(b, 'deaths').toFixed(1), 15) + pad(avg(a, 'worst').toFixed(1) + ' / ' + avg(b, 'worst').toFixed(1), 16)
    + pad((avg(a, 'late') * 100).toFixed(0) + '%', 17) + pad((avg(b, 'late') * 100).toFixed(0) + '%', 18) + avg(b, 'gaveUp').toFixed(1)]);
}
