// The physics, and nothing else. The player, the ghosts and the tests all run on this.
// Lengths are in tiles, times in seconds. The worm runs by itself; the only control is jump.

export const DT = 1 / 120, V = 6.2, G = 35.5, JUMP = 13.85, CUT = 3.5;
export const D = 11.5;              // distance from one hazard to the next
export const STAIRS = 5.6, RUNWAY = 7.5; // where the books start levelling out, and where they are level
export const PENCIL = 0.3;          // one pencil's width
export const HOLD_MAX = 0.4;        // holding longer than this does nothing

// What each hazard is made of. The first value of every pair is the kindest.
export const KINDS = {
  gap: { w: [1, 4.5, 0.25], dh: [-0.9, 1.2, 0.3] },
  pencils: { n: [1, 9, 1], ph: [0.5, 1.7, 0.2] },
  step: { h: [0.5, 2.3, 0.1] },
  paw: { w: [0.8, 2.6, 0.3], c: [2.6, 1.55, -0.15] },
};

export const hazardWidth = c => c.flat ? 0 : c.kind === 'pencils' ? c.p.n * PENCIL : c.kind === 'step' ? 0 : c.p.w;
export const landing = c => c.flat ? c.H : c.H + (c.kind === 'gap' ? c.p.dh : c.kind === 'step' ? c.p.h : 0);

// Height of the books u tiles past the hazard's edge. -99 means there is nothing there.
export function bookTop(c, u) {
  if (u < 0) return c.H;
  if (u < hazardWidth(c)) return -99;
  const a = landing(c), b = c.next;
  if (u < STAIRS) return a;
  if (u >= RUNWAY) return b;
  return a + (b - a) * (Math.floor((u - STAIRS) / (RUNWAY - STAIRS) * 4) + 1) / 5;
}

export const newWorm = (x, y) => ({ x, y, vy: 0, grounded: true, air: 0, buffer: 0, jumping: false, dead: null, t: 0 });

// Advance one tick. find(x) gives the hazard whose stretch of shelf contains x.
export function step(s, press, held, find) {
  s.t += DT;
  s.jumped = false; s.landed = false;
  if (press) s.buffer = 0.1;
  if (s.buffer > 0 && (s.grounded || (s.air < 0.06 && !s.jumping))) {
    s.vy = JUMP; s.grounded = false; s.jumping = true; s.jumped = true; s.buffer = 0;
  }
  s.buffer -= DT;
  if (s.jumping && !held && s.vy > CUT) s.vy = CUT;
  s.x += V * DT;
  const c = find(s.x);
  const u = s.x - c.edge;
  const g = Math.max(bookTop(c, u - 0.15), bookTop(c, u + 0.15));
  if (s.grounded) {
    if (g > -50 && g <= s.y + 0.38 && g >= s.y - 0.6) s.y = g;
    else if (g > s.y) return void (s.dead = 'wall');
    else { s.grounded = false; s.air = 0; s.vy = 0; }
  }
  if (!s.grounded) {
    s.air += DT;
    s.vy -= G * DT;
    s.y += s.vy * DT;
    if (g > -50 && s.y <= g) {
      if (g - s.y > 0.38) return void (s.dead = hazardWidth(c) ? 'fall' : 'wall');
      if (s.vy <= 0) { s.y = g; s.vy = 0; s.grounded = true; s.jumping = false; s.landed = true; }
    }
  }
  if (c.flat) return;
  const w = hazardWidth(c);
  if (c.kind === 'pencils' && u > -0.12 && u < w + 0.12 && s.y < c.H + c.p.ph - 0.08) s.dead = 'pencil';
  if (c.kind === 'paw' && Math.abs(u - w / 2) < 0.52 && s.y + 0.6 > c.H + c.p.c) s.dead = 'paw';
  if (s.y < c.H - 1.6 && u > 0 && u < w) s.dead = 'fall';
}

// One try at one hazard: press `off` seconds before the edge, hold for `hold` seconds.
// Pass an array as `path` to keep [x past the edge, height] for drawing.
export function attempt(c, off, hold, path, run = 0.2) {
  const lead = Math.max(off, 0) + run;
  const s = newWorm(c.edge - lead * V, c.H);
  const at = lead - off, end = hazardWidth(c) + 1.3, find = () => c;
  let pressed = false;
  for (let i = 0; i < 400; i++) {
    const now = i * DT, press = !pressed && now >= at;
    if (press) pressed = true;
    step(s, press, pressed && now < at + hold, find);
    if (path) path.push(s.x - c.edge, s.y - c.H);
    if (s.dead) return s.dead;
    if (s.x - c.edge > end && s.grounded) return null;
  }
  return s.dead;
}
