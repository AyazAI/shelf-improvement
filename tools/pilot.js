// Runs inside the page. Plays the game with a person's kind of mistakes, for tests and the demo video.
window.pilot = (seed, who) => {
  const g = window.shelfImprovement;
  let a = seed; const r = () => (a = a * 16807 % 2147483647) / 2147483647, bell = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283 * r());
  let plan = null, key = null, release = 0;
  return () => {
    const s = g.state, w = s.worm;
    if (s.mode !== 'run' || w.still) { plan = null; key = null; return; }
    if (release && w.t >= release) { g.up(); release = 0; }
    const c = s.shelf.list.find(c => w.x < c.edge + 0.3);
    if (!c || c.flat) return;
    const k = c.i + ':' + c.deaths.length;
    if (k !== key) { key = k; const b = g.ideal(c), calm = 1 / (1 + c.deaths.length * 0.15); plan = { off: b.off + ((who[c.kind] ?? who.bias) + bell() * who.shake) * calm, hold: Math.max(0.03, b.hold + bell() * who.shake) }; }
    if (plan && w.grounded && (c.edge - w.x) / g.V <= plan.off) { g.down(); release = w.t + plan.hold; plan = null; }
  };
};
