import { DT, V, newWorm, step, hazardWidth, attempt, bookTop } from './sim.js';
import { newMind, ghost, survivors, ideal, GHOSTS, random } from './mind.js';
import { newShelf, died, passed, pack, unpack, LENGTH } from './shelf.js';
import { reason, fixText, noteText, reading, titleOf } from './words.js';
import { drawSpine } from './spines.js';
import { makeScene } from './scene.js';
import * as audio from './audio.js';

const $ = id => document.getElementById(id), body = document.body;
const still = new URLSearchParams(location.search).has('film');
const stage = makeScene($('stage'), still);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let mind = newMind(), mood = 'fair', shelf, worm, mode = 'title', adapt = true, guest = null;
let held = false, press = false, tries = null, ridges = [], cam = 0, clock = 0, beatAt = 0, beats = 0, scene_ = null, sinceDeath = 0, best = null;
const say = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
const count = n => { say('count', String(n)); say('unit', n === 1 ? 'death' : 'deaths'); };
const show = name => { mode = name; body.dataset.mode = name; };

function begin(s) {
  shelf = s; stage.reset(s); stage.unnote();
  worm = newWorm(1.2, s.list[0].H); worm.still = true; ridges = []; tries = null; scene_ = null;
  cam = camGoal(); stage.frame(0, cam); stage.sync(0, true);
  count(guest ? 0 : s.deaths.length);
}
const camGoal = () => worm.x + stage.wide * (stage.wide < 12 ? 0.27 : 0.24);
// where the worm was d tiles ago along its own track, so the body follows the head
const back = d => {
  if (!d) return [worm.x, worm.y];
  let x = worm.x, y = worm.y;
  for (let i = ridges.length - 2; i >= 0; i -= 2) {
    const l = Math.hypot(x - ridges[i], y - ridges[i + 1]);
    if (l >= d) return [x + (ridges[i] - x) * d / l, y + (ridges[i + 1] - y) * d / l];
    d -= l; x = ridges[i]; y = ridges[i + 1];
  }
  return [x - d, y];
};

// ---- controls ----
function down() {
  audio.wake();
  if (mode === 'dying') { if (scene_.t > 0.35) scene_.skip = true; return; }
  if (mode === 'run') { press = true; held = true; }
}
function up() { held = false; if (tries && tries.hold === null) tries.hold = worm.t - tries.at; }
addEventListener('keydown', e => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.closest?.('button,input,a') && mode !== 'run' && mode !== 'dying') return;
  if ([' ', 'ArrowUp', 'w', 'W', 'Enter'].includes(e.key)) { e.preventDefault(); if (mode === 'title') return start(); down(); }
});
addEventListener('keyup', e => { if ([' ', 'ArrowUp', 'w', 'W', 'Enter'].includes(e.key)) up(); });
$('stage').addEventListener('pointerdown', e => { e.preventDefault(); down(); });
addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', up);
$('stage').addEventListener('contextmenu', e => e.preventDefault());
$('mute').onclick = () => { const m = $('mute').getAttribute('aria-pressed') !== 'true'; $('mute').setAttribute('aria-pressed', m); say('mute', m ? 'Sound off' : 'Sound on'); audio.wake(); audio.mute(m); $('mute').blur(); };
for (const b of document.querySelectorAll('[data-mood]')) b.onclick = () => {
  mood = b.dataset.mood;
  for (const o of document.querySelectorAll('[data-mood]')) o.setAttribute('aria-pressed', o === b);
  if (mode === 'title' && !guest) begin(newShelf(shelf.seed, newMind(), mood));
};
function start() { audio.wake(); worm.still = false; sinceDeath = 0; show('run'); document.activeElement?.blur(); }
$('start').onclick = start;
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
$('again').onclick = () => { guest = null; adapt = true; history.replaceState(null, '', location.pathname + location.search); begin(newShelf(seed(), mind, mood)); start(); };
$('copy').onclick = async () => {
  const link = location.href.split('#')[0] + '#' + pack(guest || shelf);
  try { await navigator.clipboard.writeText(link); say('copy', 'Link copied'); } catch { history.replaceState(null, '', link); say('copy', 'Link is in the address bar'); }
  setTimeout(() => say('copy', 'Copy a link to this shelf'), 2500);
};
$('save').onclick = () => { const a = document.createElement('a'); a.download = 'my-collected-works.png'; a.href = works(1600, 900).toDataURL('image/png'); a.click(); };

// ---- dying ----
function makeWave(c, p) {
  const v = { ...c, ...p, H: 0, next: c.next - c.H, edge: 0 }, r = random(31), out = [];
  for (let i = 0; i < GHOSTS; i++) {
    const g = ghost(mind, v, i), path = [], off = g ? g.off : -0.3;
    const dead = attempt(v, off, g ? g.hold : 0.02, path, 0.75 - Math.max(off, 0));
    out.push({ path, dead, z: -1.35 + r() * 1.4, wait: r() * 0.75 });
  }
  return out;
}
function die() {
  const c = shelf.find(worm.x + 0.35), t = tries && tries.c === c && tries.off < 0.9 ? { off: tries.off, hold: tries.hold ?? Math.max(worm.t - tries.at, 0.02) } : null;
  audio.sound('die'); if (worm.dead === 'paw') { audio.sound('meow'); stage.swat(c.i); }
  stage.burst(worm.x, worm.y + 0.3, 14);
  const was = { p: { ...c.p }, flat: c.flat }, dead = worm.dead;
  // the level changes only when the ghosts show it, so work it out on a copy
  const copy = { ...c, deaths: [...c.deaths] }, list = shelf.list.slice();
  const fake = { ...shelf, list, deaths: shelf.deaths };
  const res = died(fake, mind, copy, t, adapt);
  const before = adapt ? survivors(mind, { ...c }) : 0;
  const full = adapt && shelf.deaths.length <= 2;
  scene_ = { t: 0, c, next: { p: copy.p, flat: copy.flat, deaths: copy.deaths }, was, res, before, full,
    waveA: full ? makeWave(c, was) : null, waveB: null, stage: 0, at: 0, n: 0, m: 0,
    vx: dead === 'wall' ? -3 : dead === 'paw' ? -5 : 1, vy: dead === 'fall' ? -4 : 8 };
  worm.fling = { a: 0, z: 0 };
  tries = null; held = false; press = false;
  count(guest ? ++guest.mine : shelf.deaths.length);
  say('why', reason(res.book)); say('fix', ''); say('from', ''); say('to', ''); say('of', '');
  $('slip').dataset.step = '0';
  show('dying');
}
function change() {
  const s = scene_, c = s.c;
  if (s.changed) return; s.changed = true;
  c.p = s.next.p; c.flat = s.next.flat; c.deaths = s.next.deaths;
  stage.unnote(c.i);
  audio.sound('slide');
  say('fix', adapt ? fixText(c.kind, s.was.p, c.p, c.flat) : '');
  $('slip').dataset.step = '2';
}
function playWave(s, wave, dt) {
  const r = stage.ghosts(s.c, wave, s.at);
  while (s.n < r.made + r.out) { s.n++; if (s.n % 3 === 0) audio.sound('patter', s.n % 40); }
  while (s.m < r.made) { s.m++; if (s.m % 4 === 0) audio.sound('made', s.m / 4 | 0); }
  s.at += dt * 1.45;
  return r;
}
function tickDying(dt) {
  const s = scene_, c = s.c;
  s.t += dt;
  worm.fling.a += dt * 11; s.vy -= 30 * dt; worm.x += s.vx * dt; worm.y += s.vy * dt; worm.fling.z += dt * 2.2;
  if (worm.y < -7) worm.gone = true;
  const w = hazardWidth({ ...c, p: s.was.p });
  const goal = c.edge + w / 2 + (stage.wide < 12 ? -0.4 : 0);
  cam += (goal - cam) * (1 - Math.exp(-dt * 5));
  if (s.skip) { change(); stage.ghosts(c, null); return respawn(c); }
  if (!adapt) { if (s.t > 0.75) { change(); respawn(c); } return; }
  if (s.stage === 0 && s.t > 0.45) {
    s.stage = s.full ? 1 : 2; s.at = 0;
    if (s.full) { $('slip').dataset.step = '1'; say('of', `of ${GHOSTS} copies of you make it`); }
  }
  if (s.stage === 1) {
    const r = playWave(s, s.waveA, dt);
    say('from', String(r.made));
    if (r.made + r.out === GHOSTS) { s.stage = 2; s.at = 0; s.t = 0.45; }
  }
  if (s.stage === 2) {
    if (!s.changed) { change(); say('from', String(s.before)); say('to', ''); say('of', `of ${GHOSTS} copies of you make it`); s.waveB = makeWave(c, { p: c.p, flat: c.flat }); s.n = s.m = 0; s.wait = 0; }
    s.wait += dt;
    if (s.wait > (s.full ? 0.45 : 0.3)) {
      const r = playWave(s, s.waveB, dt); say('to', String(r.made));
      if (r.made + r.out === GHOSTS && s.wait > 1.2) { s.stage = 3; s.rest = 0; }
    } else stage.ghosts(c, null);
  }
  if (s.stage === 3) { playWave(s, s.waveB, dt); s.rest += dt; if (s.rest > 0.35) { stage.ghosts(c, null); respawn(c); } }
}
function respawn(c) {
  const x = c.edge - 6.4, prev = shelf.list[c.i - 1];
  worm = newWorm(x, prev ? bookTop(prev, x - prev.edge) : c.H);
  worm.still = true; worm.rise = 0; ridges = []; tries = null; held = press = false;
  audio.sound('pop'); show('run');
}

// ---- running ----
let left = 0;
function tickRun(dt) {
  if (worm.rise !== undefined) {
    worm.rise += dt / 0.42; worm.scale = Math.min(1, worm.rise) * (1 + 0.25 * Math.sin(Math.min(1, worm.rise) * 3.14));
    if (worm.rise >= 1) { worm.scale = 1; worm.still = false; delete worm.rise; }
  } else if (!worm.still) {
    left += dt;
    while (left >= DT) {
      left -= DT;
      const c = shelf.ahead(worm.x);
      // a press too late to become a jump still says something about you
      if (press && c && !worm.grounded && (!tries || tries.c !== c) && worm.x > c.edge && worm.x < c.edge + 0.2 * V) tries = { c, off: (c.edge - worm.x) / V, at: worm.t, hold: null };
      step(worm, press, held || press, shelf.find);
      press = false;
      if (worm.jumped) { audio.sound('hop'); if (c) tries = { c, off: (c.edge - worm.x) / V, at: worm.t, hold: held ? null : 0.02 }; }
      if (worm.landed) audio.sound('land');
      if (ridges.length > 400) ridges.splice(0, 200);
      ridges.push(worm.x, worm.y);
      if (worm.dead) { die(); return; }
      const over = shelf.list.find(o => !o.over && worm.x > o.edge + hazardWidth(o) + 0.55 && worm.x < o.edge + 8);
      if (over && worm.grounded) {
        over.over = true;
        if (adapt && !over.flat) {
          const t = tries && tries.c === over && tries.off < 0.9 ? { off: tries.off, hold: tries.hold ?? worm.t - tries.at } : null;
          if (t) { const ch = passed(shelf, mind, over, t, worm.x); if (ch) { stage.unnote(ch.c.i); stage.note(ch.c, noteText(ch.c.kind, ch.was, ch.c.p)); } }
        }
      }
      if (worm.x > shelf.end - 0.25) { finish(); return; }
    }
    beatAt -= dt;
    if (beatAt <= 0) { audio.beat(beats++); beatAt += 0.215; }
  }
  const g = Math.min(camGoal(), shelf.end - stage.wide * 0.16);
  cam += (g - cam) * (1 - Math.exp(-dt * (worm.rise !== undefined || worm.x < cam - stage.wide * 0.35 ? 7 : 12)));
}

// ---- the end ----
function works(w, h, dead = shelf.deaths, c = document.createElement('canvas')) {
  c.width = w; c.height = h;
  const g = c.getContext('2d'), n = Math.max(1, dead.length), u = h / 100;
  g.fillStyle = '#f0a8a1'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(120,30,50,.12)'; for (let x = 0; x < w; x += 22 * u) g.fillRect(x, 0, u * 0.6, h);
  g.fillStyle = '#1d1526'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = `${11 * u}px "Abril Fatface",serif`; g.fillText('My collected works', 7 * u, 17 * u);
  g.font = `500 ${4.6 * u}px "Alegreya Sans",sans-serif`;
  const sub = dead.length ? `${dead.length} ${dead.length === 1 ? 'volume' : 'volumes'}, one for every time I died in Shelf Improvement` : 'No volumes. I never died in Shelf Improvement.';
  const wide = g.measureText(sub).width; if (wide > w - 14 * u) g.font = `500 ${4.6 * u * (w - 14 * u) / wide}px "Alegreya Sans",sans-serif`;
  g.fillText(sub, 7 * u, 25 * u);
  const floor = 90 * u, room = w - 14 * u, bw = Math.min(15 * u, room / n), r = random(shelf.seed);
  let x = 7 * u;
  for (const d of dead) {
    const bh = Math.min(57, 46 + r() * 12) * u;
    g.save(); g.translate(x, floor - bh); g.shadowColor = 'rgba(60,10,30,.35)'; g.shadowBlur = 3 * u; g.fillStyle = '#fff'; g.fillRect(0.5, 0, bw - 1, bh); g.shadowColor = 'transparent';
    drawSpine(g, bw - 1, bh, { death: d, title: titleOf(d) });
    const s = g.createLinearGradient(0, 0, bw, 0); s.addColorStop(0, 'rgba(60,10,30,.28)'); s.addColorStop(0.3, 'rgba(255,255,255,.12)'); s.addColorStop(1, 'rgba(60,10,30,.22)');
    g.fillStyle = s; g.fillRect(0, 0, bw, bh); g.restore();
    x += bw;
  }
  g.fillStyle = '#fbd0c6'; g.fillRect(0, floor, w, 4.5 * u); g.fillStyle = 'rgba(120,30,50,.22)'; g.fillRect(0, floor + 4.5 * u, w, 1.4 * u);
  return c;
}
function finish() {
  audio.sound('end'); stage.hole(true, worm.y + 0.36); worm.gone = true; stage.burst(shelf.end, worm.y + 0.4, 24, 0.2);
  const n = guest ? guest.mine : shelf.deaths.length;
  say('head', guest ? `You died ${n} ${n === 1 ? 'time' : 'times'}` : n ? `You wrote ${n} ${n === 1 ? 'book' : 'books'}` : 'Not one book');
  const lines = guest ? ['That shelf was shaped by someone else’s mistakes. Now get one shaped by yours.'] : reading(mind);
  const list = $('reads'); list.textContent = '';
  for (const l of lines.length ? lines : ['The shelf couldn’t find a bad habit.']) { const p = document.createElement('p'); p.textContent = l; list.append(p); }
  $('shelfpic').hidden = $('save').hidden = !!guest;
  if (!guest) { works(innerWidth < 640 ? 860 : 1280, innerWidth < 640 ? 640 : 560, shelf.deaths, $('shelfpic')); $('shelfpic').setAttribute('aria-label', 'Your books: ' + shelf.deaths.map(titleOf).join('; ')); }
  say('again', guest ? 'Play your own shelf' : 'Next shelf');
  show('end');
}

// ---- the clock ----
function tick(dt) {
  clock += dt;
  if (mode === 'run') tickRun(dt);
  else if (mode === 'dying') tickDying(dt);
  else if (mode === 'title') cam = camGoal();
  stage.look.x = worm.x;
  stage.worm(worm, back, clock);
}
function draw(dt, look = true) {
  for (const e of stage.sync(dt)) audio.sound(e);
  stage.frame(dt, cam, look);
}
function size() { stage.size(innerWidth, innerHeight, still ? 1 : Math.min(devicePixelRatio || 1, 2)); }
addEventListener('resize', size); size();

let last = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  if (!document.hidden) { tick(dt); draw(dt); }
  requestAnimationFrame(loop);
}
document.fonts.load('20px "Abril Fatface"').then(() => Promise.all([document.fonts.load('600 20px Antonio'), document.fonts.load('800 20px "Alegreya Sans"'), document.fonts.load('500 20px "Alegreya Sans"')])).catch(() => {}).then(() => {
  const shared = location.hash.length > 1 ? unpack(location.hash.slice(1)) : null;
  if (shared) { guest = shared; guest.mine = 0; adapt = false; $('moods').hidden = true; const n = shared.deaths.length; say('pitch', `Someone else died here ${n} ${n === 1 ? 'time' : 'times'}, and the shelf rearranged itself for them. It won’t change for you. Hold to jump higher.`); }
  begin(shared || newShelf(still ? 11 : seed(), mind, mood));
  show('title');
  if (still) body.dataset.film = '1';
  body.dataset.ready = '1';
  if (!still) requestAnimationFrame(loop);
});

// For tests and filming: run the page by hand.
window.shelfImprovement = {
  tick, draw, start, audio, down, up, ideal, works, V,
  load: (s, m) => { mind = newMind(); mood = m || mood; begin(newShelf(s, mind, mood)); show('title'); },
  get state() { return { mode, worm, shelf, mind, cam, scene: scene_, clock }; },
};
