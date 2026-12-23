export const CLASSICS = ['Moby Duck', 'Pride and Precipice', 'The Old Man and the Shelf', 'A Tale of Two Ledges', 'The Great Gapsby',
  'Little Wormen', 'Of Mice and Margins', 'Wuthering Widths', 'Jane Airborne', 'The Grapes of Graph', 'Lord of the Springs', 'Great Exertations',
  'The Leaping Beauty', 'Mind the Gap', 'Bound for Glory', 'Jump Street', 'The Catcher in the Pie', 'Dr. Wriggle and Mr. Hide', 'Worm Peace',
  'Spine Chillers', 'The Hopbit', 'Paper Frowns', 'Around the Shelf in 80 Hops', 'Love in the Time of Climbing', 'Gone with the Bend',
  'The Pencil Case', 'Cats: A Warning', 'One Flew Over', 'Brave New Worm', 'Far from the Landing Crowd', 'Middlemarch, Abridged', 'The Bell Jump', 'Atlas Hopped', 'East of Edge', 'Leaf Me Alone', 'Dust'];

const TITLES = {
  gap: {
    early: ['Too Soon: A Memoir', 'Leapt Before Looking', 'Premature Elevation', 'Jumping the Gun'],
    late: ['Fashionably Late', 'One Step Beyond', 'The Edge Was There', 'Better Late Than Falling'],
    low: ['A Half-Hearted Hop', 'Almost: A Tragedy', 'So Close, So Low', 'Give It Some Leg'],
    high: ['Too Much of a Good Thing', 'Overshot', 'Up, Up and Oh No'],
    still: ['I Forgot to Jump', 'Walking on Air', 'What Gap?', 'Gravity for Beginners'],
  },
  pencils: {
    early: ['Down to a Point', 'Landed on My Notes', 'Early Drafts', 'Hop, Skip and Ouch'],
    late: ['Late to the Point', 'I See Your Point', 'Missing the Point', 'A Pointed Remark'],
    low: ['Aim Higher', 'Nearly Sharp Enough', 'Under-lined', 'The Low Point'],
    high: ['An Overlong Paragraph', 'Pencilled In'],
    still: ['Straight to the Point', 'I Ran at Pencils', 'Write Me Off', 'Sharp Learning Curve'],
  },
  step: {
    early: ['Face, Meet Book', 'Up Too Early', 'I Peaked Too Soon'],
    late: ['Judged by the Cover', 'Hard Cover', 'A Blunt Review', 'Hit the Books'],
    low: ['Not a Tall Tale', 'Short Story', 'Raise the Bar, Not Me'],
    high: ['A Tall Order'],
    still: ['Hitting the Books', 'It Was a Wall', 'Writer’s Block', 'Reader’s Block'],
  },
  paw: {
    early: ['Cat Got My Timing', 'A Swift Swat', 'Paws for Thought'],
    late: ['Paws and Effect', 'Nine Lives, Minus One', 'Claws and Effect'],
    low: ['Hop Harder', 'Beneath the Cat', 'A Small Leap for Worm'],
    high: ['Too High for Cats', 'I Touched the Cat', 'Swatted: My Story', 'Curiosity Killed the Worm'],
    still: ['Distracted by a Cat', 'I Looked at the Cat', 'Look Down'],
  },
};
export const titleOf = d => { const l = TITLES[d.kind][d.why]; return l[d.turn % l.length]; };

const secs = n => Math.max(0.01, n).toFixed(2) + ' s';
export function reason({ why, by }) {
  return {
    early: `You jumped ${secs(by)} too early.`,
    late: `You jumped ${secs(by)} too late.`,
    low: `You let go ${secs(by)} too soon.`,
    high: `You held on ${secs(by)} too long.`,
    still: 'You didn’t jump.',
  }[why];
}
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export function fixText(kind, a, b, flat) {
  if (flat) return 'The shelf gives up. Just walk.';
  const out = [];
  if (kind === 'gap') {
    if (b.w < a.w) out.push('narrower gap');
    if (b.dh < a.dh) out.push('lower landing');
  } else if (kind === 'pencils') {
    if (b.n < a.n) out.push(plural(a.n - b.n, 'pencil') + ' fewer');
    if (b.ph < a.ph) out.push('shorter pencils');
  } else if (kind === 'step') out.push('lower climb');
  else {
    if (b.c > a.c) out.push('higher paw');
    if (b.w < a.w) out.push('narrower gap');
  }
  const s = out.join(', ');
  return s[0].toUpperCase() + s.slice(1) + '.';
}
// the note stuck on a hazard that was changed before you got there
export function noteText(kind, a, b) {
  const sum = p => ({ gap: p.w / 3.5 + p.dh / 2.1, pencils: p.n / 8 + p.ph / 1.2, step: p.h, paw: p.w / 1.8 - p.c / 1.05 })[kind];
  const up = sum(b) > sum(a);
  if (kind === 'gap') return Math.abs(b.w - a.w) > 0.1 ? (b.w > a.w ? 'wider' : 'narrower') : b.dh > a.dh ? 'higher' : 'lower';
  if (kind === 'pencils') return b.n !== a.n ? `${b.n > a.n ? '+' : '−'}${plural(Math.abs(b.n - a.n), 'pencil')}` : b.ph > a.ph ? 'taller' : 'shorter';
  if (kind === 'step') return up ? 'taller' : 'shorter';
  return Math.abs(b.c - a.c) > 0.1 ? (b.c < a.c ? 'lower paw' : 'higher paw') : b.w > a.w ? 'wider' : 'narrower';
}
const NAMES = { gap: 'gaps', pencils: 'pencils', step: 'climbs', paw: 'the cat' };
// what the model of you says at the end, in words
export function reading(mind) {
  const out = [];
  for (const [kind, m] of Object.entries(mind)) {
    if (m.seen < 2) continue;
    const o = m.off.m, h = m.hold.m;
    if (Math.abs(o) >= 0.03) out.push([Math.abs(o) * 1.3, `You jump about ${secs(Math.abs(o))} ${o > 0 ? 'early' : 'late'} at ${NAMES[kind]}.`]);
    if (Math.abs(h) >= 0.05) out.push([Math.abs(h), `You hold about ${secs(Math.abs(h))} too ${h > 0 ? 'long' : 'short'} at ${NAMES[kind]}.`]);
  }
  out.sort((a, b) => b[0] - a[0]);
  return out.slice(0, 2).map(x => x[1]);
}
