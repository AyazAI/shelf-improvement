// The room: shelf, books, pencils, cats, the worm and its ghosts. Nothing here affects the game.
import * as T from 'three';
import { PENCIL, hazardWidth, landing } from './sim.js';
import { GHOSTS } from './mind.js';
import { random } from './mind.js';
import { books, opening } from './layout.js';
import { drawSpine, CLOTH } from './spines.js';

const FLOOR = -4.4, ROOF = 4.95, BACK = -1.6, FRONT = 0.2, LANE = -0.45, EXTRA = 2.6;
const ease = k => 1 - (1 - k) ** 3;
const mix = (a, b, k) => a + (b - a) * k;

export function makeScene(canvas, still) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: still });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.localClippingEnabled = true;
  gl.toneMapping = T.NoToneMapping;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 200);
  scene.background = new T.Color('#e79d98');
  scene.add(new T.HemisphereLight('#fff4ee', '#c98f98', 1.9));
  const sun = new T.DirectionalLight('#fff1da', 2.3);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
  scene.add(sun, sun.target);
  const clip = [new T.Plane(new T.Vector3(0, 1, 0), -FLOOR)];
  const mat = (color, more) => new T.MeshStandardMaterial({ color, roughness: 0.8, ...more });
  const ball = new T.SphereGeometry(1, 24, 16);
  const add = (o, to = scene, cast = true) => { o.castShadow = cast; o.receiveShadow = true; to.add(o); return o; };

  // ---- the shelf itself ----
  const wall = document.createElement('canvas'); wall.width = 256; wall.height = 8;
  { const g = wall.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 8); g.fillStyle = 'rgba(120,30,50,.28)'; g.fillRect(0, 0, 5, 8); g.fillStyle = 'rgba(120,30,50,.1)'; g.fillRect(5, 0, 8, 8); }
  const wallMap = new T.CanvasTexture(wall); wallMap.wrapS = T.RepeatWrapping; wallMap.repeat.set(170, 1); wallMap.colorSpace = T.SRGBColorSpace;
  const back = add(new T.Mesh(new T.PlaneGeometry(340, 80), mat('#f0a8a1', { map: wallMap })), scene, false);
  back.position.set(120, 0, BACK);
  const paint = mat('#fbd0c6');
  const board = (y, front) => { const m = add(new T.Mesh(new T.BoxGeometry(340, 0.34, front - BACK), paint)); m.position.set(120, y - 0.17, (front + BACK) / 2); };
  board(FLOOR, 0.5); board(ROOF + 0.34, -0.85);
  for (const y of [ROOF + 5.2, ROOF + 10, ROOF + 15]) board(y, -0.85);
  for (const y of [-9.4, -14.4, -19.4]) board(y, 0.5);
  let spare = null; // the books on the other shelves

  // ---- books ----
  const bookGeo = (() => {
    const pos = [], nor = [], uv = [], idx = [], g = new T.BufferGeometry(), N = 8;
    const quad = (p, n, t) => { const b = pos.length / 3; p.forEach(v => pos.push(...v)); n.forEach(v => nor.push(...v)); t.forEach(v => uv.push(...v)); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    const arc = i => { const a = (i / N - 0.5) * 2; return [i / N, FRONT - 0.12 * a * a, a * 0.75]; };
    let start = 0; const group = m => { g.addGroup(start, idx.length - start, m); start = idx.length; };
    for (let i = 0; i < N; i++) {
      const [x0, z0, n0] = arc(i), [x1, z1, n1] = arc(i + 1), f = n => { const l = Math.hypot(n, 1); return [n / l, 0, 1 / l]; };
      quad([[x0, -1, z0], [x1, -1, z1], [x1, 0, z1], [x0, 0, z0]], [f(n0), f(n1), f(n1), f(n0)], [[x0, 0], [x1, 0], [x1, 1], [x0, 1]]);
    }
    group(0);
    const z = FRONT - 0.12, b = BACK + 0.05, X = [-1, 0, 0], Y = [0, 1, 0], P = [1, 0, 0], o4 = v => [v, v, v, v], e = 0.09;
    quad([[0, -1, b], [0, -1, z], [0, 0, z], [0, 0, b]], o4(X), o4([0, 0]));
    quad([[1, -1, z], [1, -1, b], [1, 0, b], [1, 0, z]], o4(P), o4([0, 0]));
    quad([[0, 0, z], [e, 0, z], [e, 0, b], [0, 0, b]], o4(Y), o4([0, 0]));
    quad([[1 - e, 0, z], [1, 0, z], [1, 0, b], [1 - e, 0, b]], o4(Y), o4([0, 0]));
    for (let i = 0; i < N; i++) { const [x0, z0] = arc(i), [x1, z1] = arc(i + 1); quad([[x0, 0, z0], [x1, 0, z1], [x1, 0, z - 0.05], [x0, 0, z - 0.05]], o4(Y), o4([0, 0])); }
    group(1);
    quad([[e, -0.006, z], [1 - e, -0.006, z], [1 - e, -0.006, b], [e, -0.006, b]], o4(Y), [[0, 0], [1, 0], [1, 1], [0, 1]]);
    group(2);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    return g;
  })();
  const leaf = document.createElement('canvas'); leaf.width = 128; leaf.height = 4;
  { const g = leaf.getContext('2d'), r = random(5); for (let x = 0; x < 128; x++) { const v = 226 + r() * 26; g.fillStyle = `rgb(${v},${v - 10},${v - 34})`; g.fillRect(x, 0, 1, 4); } }
  const leafMap = new T.CanvasTexture(leaf); leafMap.colorSpace = T.SRGBColorSpace;
  const pages = mat('#fff', { map: leafMap, clippingPlanes: clip });
  const sides = Object.fromEntries([...CLOTH, '#fdf8ee'].map(c => [c, mat(c, { clippingPlanes: clip, roughness: 0.7 })]));
  const things = new Map(); // key -> { mesh, now, goal, from, k, wait, age }

  function makeBook(b) {
    const tall = b.top - FLOOR + EXTRA, px = 150, c = document.createElement('canvas');
    c.width = Math.max(32, Math.round(b.w * px)); c.height = Math.round(tall * px);
    drawSpine(c.getContext('2d'), c.width, c.height, b, (b.top - FLOOR) * px);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const m = add(new T.Mesh(bookGeo, [mat('#fff', { map, roughness: 0.62, clippingPlanes: clip }), sides[b.death ? '#fdf8ee' : b.cloth], pages]));
    m.scale.y = tall;
    return m;
  }

  // ---- pencils ----
  const pencilGeo = (() => {
    const parts = [[new T.CylinderGeometry(0.135, 0.135, 7, 6), -3.98, '#ffc31f'], [new T.CylinderGeometry(0.045, 0.135, 0.36, 12), -0.3, '#f3c99a'], [new T.ConeGeometry(0.047, 0.13, 12), -0.06, '#2a2533']];
    const pos = [], nor = [], col = [];
    for (const [g0, y, c] of parts) {
      const g = g0.toNonIndexed(), k = new T.Color(c); g.translate(0, y, 0);
      if (y < -1) g.computeVertexNormals();
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
      for (let i = 0; i < g.attributes.position.count; i++) col.push(k.r, k.g, k.b);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    return g;
  })();
  const pencilMat = mat('#fff', { vertexColors: true, roughness: 0.45, clippingPlanes: clip });

  // ---- cats ----
  const fur = mat('#1d1a26', { roughness: 0.95 }), eye = new T.MeshBasicMaterial({ color: '#ffe14a' }), dark = new T.MeshBasicMaterial({ color: '#0c0a12' }), bean = mat('#ff8fa3');
  function makeCat() {
    const g = new T.Group(), limb = (r, l) => new T.CapsuleGeometry(r, l, 6, 14);
    const body = add(new T.Mesh(ball, fur), g); body.scale.set(1.7, 0.85, 0.5); body.position.set(-1.5, ROOF + 1.05, -1.05);
    const head = new T.Group(); head.position.set(-0.15, ROOF + 0.62, -0.45); g.add(head);
    const h = add(new T.Mesh(ball, fur), head); h.scale.set(0.72, 0.6, 0.55);
    for (const s of [-1, 1]) {
      const ear = add(new T.Mesh(new T.ConeGeometry(0.24, 0.46, 4), fur), head); ear.position.set(s * 0.44, 0.56, 0); ear.rotation.set(0, 0.6, -s * 0.28);
      const e = new T.Mesh(ball, eye); e.scale.set(0.19, 0.2, 0.08); e.position.set(s * 0.29, 0.02, 0.48); head.add(e);
      const p = new T.Mesh(ball, dark); p.scale.set(0.075, 0.15, 0.05); p.position.set(s * 0.29, 0.0, 0.55); p.name = 'pupil'; head.add(p);
    }
    const nose = new T.Mesh(ball, bean); nose.scale.set(0.07, 0.05, 0.05); nose.position.set(0, -0.17, 0.56); head.add(nose);
    const rest = add(new T.Mesh(limb(0.21, 0.5), fur), g); rest.position.set(-1.05, ROOF + 0.18, -0.5);
    const arm = new T.Group(); arm.position.set(0, ROOF + 0.4, LANE); g.add(arm);
    const up = add(new T.Mesh(new T.CylinderGeometry(0.27, 0.21, 1, 16), fur), arm);
    const paw = new T.Group(); arm.add(paw);
    const pad = add(new T.Mesh(ball, fur), paw); pad.scale.set(0.34, 0.28, 0.36); pad.position.y = 0.26;
    for (const x of [-0.17, 0, 0.17]) { const b = new T.Mesh(ball, bean); b.scale.set(0.07, 0.08, 0.05); b.position.set(x, 0.2 + Math.abs(x) * 0.3, 0.335); paw.add(b); }
    const pb = new T.Mesh(ball, bean); pb.scale.set(0.13, 0.08, 0.05); pb.position.set(0, 0.36, 0.33); paw.add(pb);
    const tail = add(new T.Mesh(new T.TorusGeometry(0.7, 0.12, 8, 20, 2.4), fur), g); tail.position.set(-3.0, ROOF + 0.5, -0.75); tail.rotation.z = 2.6;
    g.userData = { arm, up, paw, head, tail };
    return g;
  }

  // ---- notes stuck on books ----
  function makeNote(text) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.fillStyle = '#c9f25c'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, 0, 256, 44);
    g.fillStyle = '#1d1526'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const words = text.split(' '), size = Math.min(text.length < 4 ? 130 : 82, 82 * 8 / Math.max(...words.map(w => w.length), 1) * (text.length < 4 ? 2 : 1));
    g.font = `800 ${size}px "Alegreya Sans",sans-serif`;
    words.forEach((w, i) => g.fillText(w, 128, 150 + (i - (words.length - 1) / 2) * size * 0.85));
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
    const m = add(new T.Mesh(new T.PlaneGeometry(1.15, 1.15), mat('#fff', { map, side: T.DoubleSide })));
    return m;
  }

  // ---- the worm ----
  const worm = new T.Group(); scene.add(worm);
  const green = ['#c4ee2e', '#b2e023', '#c4ee2e', '#b2e023', '#c4ee2e', '#a5d21c'].map(c => mat(c, { roughness: 0.42 }));
  const parts = [0.33, 0.29, 0.28, 0.26, 0.23, 0.17].map((r, i) => { const m = add(new T.Mesh(ball, green[i]), worm); m.scale.setScalar(r); return m; });
  const face = new T.Group(); worm.add(face);
  const white = mat('#fff', { roughness: 0.3 }), red = mat('#e2331f', { roughness: 0.35 });
  for (const s of [-1, 1]) {
    const x = s > 0 ? 0.27 : -0.02, z = s > 0 ? 0.2 : 0.3;
    const w = new T.Mesh(ball, white); w.scale.setScalar(0.125); w.position.set(x, 0.1, z); face.add(w);
    const p = new T.Mesh(ball, dark); p.scale.setScalar(0.062); p.position.set(x + 0.05, 0.1, z + 0.09); face.add(p);
    const rim = add(new T.Mesh(new T.TorusGeometry(0.15, 0.032, 8, 24), red), face); rim.position.set(x + 0.015, 0.1, z + 0.05); rim.rotation.y = 0.35;
    const a = add(new T.Mesh(new T.CapsuleGeometry(0.018, 0.22, 3, 6), green[1]), face); a.position.set(x * 0.6 - 0.05, 0.4, s > 0 ? 0 : 0.12); a.rotation.z = -0.3 - s * 0.15;
    const b = add(new T.Mesh(ball, red), face); b.scale.setScalar(0.055); b.position.set(x * 0.6 + (s > 0 ? 0.02 : -0.03), 0.54, s > 0 ? 0 : 0.12);
  }

  // ---- ghosts and paper scraps ----
  const SEG = 5, gm = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), new T.MeshStandardMaterial({ color: '#fff', roughness: 0.6, transparent: true, opacity: 0.8, emissive: '#ffffff', emissiveIntensity: 0.18 }), GHOSTS * SEG);
  const ge = new T.InstancedMesh(new T.SphereGeometry(1, 6, 5), new T.MeshBasicMaterial({ color: '#1d1526' }), GHOSTS);
  gm.frustumCulled = ge.frustumCulled = false; gm.castShadow = false; gm.visible = ge.visible = false; scene.add(gm, ge);
  const tint = new T.Color(), paper = new T.Color('#ffffff'), lost = new T.Color('#ff3b22');
  const SCRAPS = 90, scraps = new T.InstancedMesh(new T.PlaneGeometry(0.15, 0.2), mat('#fffaf0', { side: T.DoubleSide }), SCRAPS), bits = [];
  scraps.frustumCulled = false; scene.add(scraps);
  const dice = random(9), o = new T.Object3D();
  function burst(x, y, n, z = LANE) {
    for (let i = 0; i < n; i++) { if (bits.length >= SCRAPS) bits.shift(); bits.push({ x: x + (dice() - 0.5) * 0.5, y, z: z + dice() * 0.5, vx: (dice() - 0.5) * 5, vy: 2 + dice() * 5, vz: dice() * 1.6, a: dice() * 6, s: 4 + dice() * 9, t: 0 }); }
  }

  // ---- the last book ----
  const end = add(new T.Mesh(bookGeo, [mat('#fff', {}), mat('#e2331f'), pages]));
  const hole = new T.Mesh(new T.CircleGeometry(0.42, 28), dark); scene.add(hole);

  const api = { shelf: null, burst, gl, scene };
  let view = { x: 4, w: 18, tall: false }, pawFor = new Map();

  function drop(key) { const t = things.get(key); if (!t) return; scene.remove(t.mesh); if (t.mesh.geometry === bookGeo) { t.mesh.material[0].map.dispose(); t.mesh.material[0].dispose(); } things.delete(key); }
  api.reset = shelf => {
    for (const k of [...things.keys()]) drop(k);
    for (const c of pawFor.values()) scene.remove(c); pawFor.clear();
    bits.length = 0; view.x = NaN;
    api.shelf = shelf;
    if (spare) scene.remove(spare);
    // other shelves
    const r = random(shelf.seed + 1), list = [], paws = shelf.list.filter(c => c.kind === 'paw').map(c => c.edge + hazardWidth(c) / 2);
    for (const [y, z, gap] of [[ROOF + 0.34, -0.9, true], [ROOF + 5.2, -0.9], [ROOF + 10, -0.9], [-9.4, FRONT], [-14.4, FRONT]])
      for (let x = -12; x < shelf.end + 14;) { const w = 0.45 + r() * 0.5, h = 2.7 + r() * 1.2; if (r() < 0.05) x += 1.2; if (!(gap && paws.some(p => x > p - 5 && x < p + 1.6))) list.push([x, y, w, h, z, Math.floor(r() * CLOTH.length)]); x += w; }
    spare = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0.5, 0.5, -0.5), mat('#fff'), list.length);
    list.forEach(([x, y, w, h, z, c], i) => { o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.set(w - 0.015, h, z - BACK - 0.05); o.updateMatrix(); spare.setMatrixAt(i, o.matrix); spare.setColorAt(i, tint.set(CLOTH[c])); });
    spare.castShadow = spare.receiveShadow = true; spare.frustumCulled = false; scene.add(spare);
    const c = document.createElement('canvas'); c.width = 420; c.height = 1100;
    { const g = c.getContext('2d'); g.fillStyle = '#e2331f'; g.fillRect(0, 0, 420, 1100); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '150px "Abril Fatface",serif'; g.fillText('The', 210, 560); g.fillText('End', 210, 710); g.fillRect(40, 60, 340, 12); g.fillRect(40, 84, 340, 4); g.fillRect(40, 850, 340, 12); }
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; end.material[0].map?.dispose(); end.material[0].map = map; end.material[0].needsUpdate = true;
    end.position.set(shelf.end, 2.2, 0); end.scale.set(2.7, 2.2 - FLOOR, 1);
    hole.position.set(shelf.end + 0.4, 0, FRONT + 0.06); hole.visible = false;
  };

  function wanted(x0, x1) {
    const list = [];
    for (const c of api.shelf.list) {
      if (c.i === 0 && x0 < c.edge) for (const b of opening(api.shelf.seed, c)) list.push(b);
      if (c.edge > x1 || c.edge + 11.5 < x0) continue;
      list.push(...books(api.shelf.seed, c));
      if (c.kind === 'pencils' && !c.flat) for (let i = 0; i < c.p.n; i++) for (let z = 0; z < 3; z++)
        list.push({ key: `${c.i}:p${i}.${z}`, pencil: true, x: c.edge + (i + 0.5) * PENCIL, w: 1, top: c.H + c.p.ph - ((i * 7 + z * 5) % 4) * 0.035, z: 0 - z * 0.52, turn: i * 1.3 + z });
    }
    return list;
  }

  // Bring the shelf in line with the level. Anything new slides in; anything gone sinks.
  api.sync = (dt, instant) => {
    const x0 = view.x - view.w * 0.62, x1 = view.x + view.w * 0.68, seen = new Set();
    const events = [];
    for (const b of wanted(x0, x1)) {
      if (b.x + b.w < x0 || b.x > x1) continue;
      seen.add(b.key);
      let t = things.get(b.key);
      if (!t) {
        const mesh = b.pencil ? add(new T.Mesh(pencilGeo, pencilMat)) : makeBook(b);
        t = { mesh, pencil: b.pencil, death: !!b.death, now: { x: b.x, w: b.w, top: b.top }, goal: b, k: 1, jut: b.jut || 0 };
        // on screen already: arrive. Your own books fall from above, the rest rise.
        if (!instant && b.x > view.x - view.w * 0.5 && b.x < view.x + view.w * 0.5) { t.now.top = b.death ? b.top + 7 : b.top - 4.5; t.from = { ...t.now }; t.k = 0; }
        things.set(b.key, t);
      } else if (Math.abs(t.goal.x - b.x) + Math.abs(t.goal.w - b.w) + Math.abs(t.goal.top - b.top) > 0.001) { t.from = { ...t.now }; t.goal = b; t.k = 0; }
    }
    for (const [key, t] of things) {
      if (!seen.has(key)) {
        if (t.now.x + t.now.w < x0 || t.now.x > x1 || instant) { drop(key); continue; }
        if (!t.going) { t.going = true; t.from = { ...t.now }; t.goal = { ...t.goal, top: FLOOR - 1 }; t.k = 0; }
      } else t.going = false;
      if (t.k < 1) {
        const was = t.k;
        t.k = instant ? 1 : Math.min(1, t.k + dt / (t.death ? 0.34 : 0.42));
        const falls = t.death && t.from.top > t.goal.top + 3, k = falls ? t.k * t.k : ease(t.k);
        for (const n of ['x', 'w', 'top']) t.now[n] = mix(t.from[n], t.goal[n], k);
        if (was < 1 && t.k === 1) { if (t.going) { drop(key); continue; } if (falls) { events.push('thud'); burst(t.now.x + 0.3, t.now.top, 10); } }
      }
      if (t.pencil) { t.mesh.position.set(t.now.x, t.now.top, t.goal.z); t.mesh.rotation.y = t.goal.turn; }
      else { t.mesh.position.set(t.now.x + 0.008, t.now.top, t.jut); t.mesh.scale.x = t.now.w - 0.016; }
    }
    // cats
    for (const c of api.shelf.list) if (c.kind === 'paw') {
      const x = c.edge + hazardWidth(c) / 2, near = x > x0 - 3 && x < x1 + 3;
      let cat = pawFor.get(c.i);
      if (near && !cat) { cat = makeCat(); cat.userData.x = x; cat.userData.tip = c.flat ? ROOF - 0.2 : c.H + c.p.c; scene.add(cat); pawFor.set(c.i, cat); }
      if (!near && cat) { scene.remove(cat); pawFor.delete(c.i); }
      if (!near || !cat) continue;
      const u = cat.userData, s = instant ? 1 : 1 - Math.exp(-dt * 9);
      u.x = mix(u.x, c.flat ? c.edge : x, s); u.tip = mix(u.tip, c.flat ? ROOF - 0.3 : c.H + c.p.c, s);
      cat.position.x = u.x;
      const len = ROOF + 0.4 - u.tip - 0.2;
      u.up.scale.y = len; u.up.position.y = -len / 2; u.paw.position.y = -len - 0.2;
      u.arm.rotation.z = Math.sin(api.clock * 2.1 + c.i) * 0.02 + (cat.swat > 0 ? Math.sin(cat.swat * 9) * 0.35 : 0);
      if (cat.swat > 0) cat.swat -= dt;
      const dx = Math.max(-1, Math.min(1, (api.look.x - u.x) / 6));
      u.head.rotation.set(0.35, dx * 0.35, dx * 0.12);
      for (const p of u.head.children) if (p.name === 'pupil') p.position.x = Math.sign(p.position.x) * 0.29 + dx * 0.06;
      u.tail.rotation.z = 2.6 + Math.sin(api.clock * 1.7 + c.i) * 0.15;
    }
    return events;
  };
  api.swat = i => { const c = pawFor.get(i); if (c) c.swat = 0.35; };
  api.clock = 0; api.look = { x: 0 };

  const notes = [];
  api.note = (c, text) => { const m = makeNote(text); m.position.set(c.edge - 0.75, c.H - 1.25, FRONT + 0.12); m.rotation.z = (c.i % 2 ? 1 : -1) * 0.07; notes.push({ m, t: 0, i: c.i }); };
  api.unnote = i => { for (const n of notes) if (i === undefined || n.i === i) n.dead = true; };

  // back(d) gives [x, y] of the spot the worm passed d tiles ago
  api.worm = (s, back, t) => {
    worm.visible = !s.gone;
    if (s.gone) return;
    const run = s.grounded && !s.still, sc = s.scale ?? 1;
    parts.forEach((m, i) => {
      const r = [0.33, 0.29, 0.28, 0.26, 0.23, 0.17][i];
      if (s.fling) {
        const a = s.fling.a + i * 0.5;
        m.position.set(s.x - Math.cos(s.fling.a) * i * 0.24, s.y + 0.3 + Math.sin(a) * 0.12 * i, LANE + s.fling.z);
      } else {
        const [x, y] = back(i * 0.25), wave = run ? Math.max(0, Math.sin(t * 17 - i * 1.25)) * 0.11 : 0;
        m.position.set(x, y + r * sc + wave, LANE);
      }
      m.scale.setScalar(r * sc);
    });
    face.position.copy(parts[0].position); face.scale.setScalar(sc);
    face.rotation.z = s.fling ? s.fling.a : Math.max(-0.5, Math.min(0.5, (s.vy || 0) * 0.035));
  };

  // wave: [{ path, dead, z, wait }], played at time t (seconds since the wave began)
  api.ghosts = (c, wave, t) => {
    let n = 0, e = 0, made = 0, out = 0;
    if (wave) for (const g of wave) {
      const at = (t - g.wait) * 120;
      if (at < 0) continue;
      const last = g.path.length / 2 - 1, i = Math.min(last, Math.floor(at)), over = (at - last) / 120;
      let size = Math.min(1, at / 12);
      if (over > 0) { if (g.dead) { out++; size = Math.max(0, 1 - over / 0.3); } else { made++; size = Math.max(0, Math.min(1, 1.7 - over * 2.2)); } }
      if (size <= 0) continue;
      const roll = !g.dead && over > 0 ? over * 6.2 : 0;
      tint.copy(paper); if (g.dead && over > -0.05) tint.lerp(lost, Math.min(1, (over + 0.05) * 8));
      for (let k = 0; k < SEG; k++) {
        const j = Math.max(0, i - k * 4), r = [0.27, 0.23, 0.21, 0.18, 0.13][k] * size;
        o.position.set(c.edge + g.path[i * 2] + roll - k * 0.21, c.H + g.path[j * 2 + 1] + r, g.z); o.rotation.set(0, 0, 0); o.scale.setScalar(r); o.updateMatrix();
        gm.setMatrixAt(n, o.matrix); gm.setColorAt(n++, tint);
        if (!k) { o.position.x += r * 0.55; o.position.y += r * 0.3; o.position.z += r * 0.72; o.scale.setScalar(r * 0.22); o.updateMatrix(); ge.setMatrixAt(e++, o.matrix); }
      }
    }
    gm.count = n; ge.count = e; gm.visible = ge.visible = n > 0;
    gm.instanceMatrix.needsUpdate = ge.instanceMatrix.needsUpdate = true; if (gm.instanceColor) gm.instanceColor.needsUpdate = true;
    return { made, out };
  };

  api.size = (w, h, dpr) => {
    gl.setPixelRatio(dpr); gl.setSize(w, h, false);
    cam.aspect = w / h; view.w = Math.max(10.4, Math.min(19.4, 10.9 * w / h)); cam.updateProjectionMatrix();
    api.wide = view.w;
  };
  api.hole = (on, y) => { hole.visible = on; hole.position.y = y; };
  api.frame = (dt, camX, look = true, camY = 0.7) => {
    api.clock += dt;
    view.x = camX;
    const vw = view.w, dist = vw / cam.aspect / 2 / Math.tan(cam.fov * Math.PI / 360);
    const cy = cam.aspect < 0.8 ? camY - 0.85 : camY;
    cam.position.set(camX, cy + dist * 0.17, dist); cam.lookAt(camX, cy, -0.4);
    sun.position.set(camX - 7, 11, 17); sun.target.position.set(camX, 0, 0);
    const s = sun.shadow.camera; s.left = -view.w * 0.62; s.right = view.w * 0.62; s.top = 9; s.bottom = -9; s.near = 1; s.far = 45; s.updateProjectionMatrix();
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; b.vy -= 14 * dt; b.vx *= 1 - dt * 1.5; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.t > 1.1) bits.splice(i, 1); }
    bits.forEach((b, i) => { o.position.set(b.x, b.y, b.z); o.rotation.set(b.a + b.t * b.s, b.a, b.t * b.s * 0.7); o.scale.setScalar(Math.min(1, (1.1 - b.t) * 4)); o.updateMatrix(); scraps.setMatrixAt(i, o.matrix); });
    scraps.count = bits.length; scraps.visible = bits.length > 0; scraps.instanceMatrix.needsUpdate = true;
    for (let i = notes.length - 1; i >= 0; i--) { const n = notes[i]; n.t += dt; const k = Math.min(1, n.t / 0.25); n.m.scale.setScalar(n.dead ? 0 : 1.6 - 0.6 * ease(k)); if (n.dead || n.m.position.x < camX - view.w) { scene.remove(n.m); n.m.material.map.dispose(); notes.splice(i, 1); } }
    if (look) gl.render(scene, cam);
  };
  return api;
}
