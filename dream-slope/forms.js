// The shape of the snow itself. Wherever nothing else has the run (a cathedral, a street, the railway, the mall, another way down) the mountain makes
// something of it that is good to ride: long bends banked up on the outside, a half pipe the wind cut, snow lying in swells, a shoulder that goes down in
// steps, and now and then a steep drop that lets you out into a wide field with nothing in it. Plain functions of position, like the rest of the mountain
// (path.js), which asks here how the run bends, how far it drops and what lies on either side of it
import { rail, nave, tram, plazaAt, streetAt, crossing, forkSnow, extra, next, NEXT, KICK, centre, wander, base, seed, ZONE } from './path.js';
import { gorgeAt, ledgeAt } from './byways.js';
import { clamp, smooth, noise, hash2 } from './util.js';

// how long each of them can be, and how likely, where there is room for it
export const FORMS = {
  sweep: { least: 275, most: 680, share: .30 },
  pipe: { least: 255, most: 350, share: .23 },
  swell: { least: 260, most: 380, share: .11 },
  steps: { least: 470, most: 470, share: .22 },
  line: { least: 280, most: 445, share: .27 },
  field: { least: 640, most: 980, share: .85 }, // of the places that are long enough for one
};
export const SWING = 176; // from one side of a bend to the other, or near it
export const PIPE = { floor: 5, lip: 15, high: 5.4 }, BROW = 62, STEEP = 134, OPEN = 150; // OPEN: how far out to each side a field is field
// the steps, metres in: where each begins and ends, and how high it stands over the run. It takes more speed to get from each to the next
export const STEPS = [[88, 172, 3.6], [216, 300, 4.4], [354, 420, 4.4]], UP = 28, RAMP = [24, 56, 2.9], STEP_RAIL = [[100, 132], [228, 260]]; // UP: how long the slope up on to one is, if you come down short of it

const open = t => { const q = nave(t); return !(q && t > q.from - 175 && t < q.to + 180 || streetAt(t, 90) || crossing(t, 100) || tram(t) || plazaAt(t, 300) || gorgeAt(t, 40) || ledgeAt(t, 40)); };
let known = new Map(), knownFor = -1;
export function formsOf(n) { // what there is in the nth stretch, in order
  if (knownFor !== seed) { knownFor = seed; known.clear(); } let l = known.get(n);
  if (l === undefined) { if (known.size > 60) known.clear(); known.set(n, l = []); if (n >= 0) { let from = null; for (let z = n ? 0 : 570; z <= ZONE; z += 10) { const ok = z < ZONE && open(n * ZONE + z); if (ok) from ??= z; else if (from !== null) { fill(l, n, from, z - 10); from = null; } } } }
  return l;
}
function fill(l, n, a, b, one = false) { // one: there is a field in this stretch already
  const key = n + seed * 101, h = q => hash2(key * 7 + l.length, 611 + q), put = (kind, from, long) => { l.push({ n, kind, from: n * ZONE + from, to: n * ZONE + from + long, long, sg: h(9) < .5 ? -1 : 1, phase: h(8) * 6.2832, h: h(7) }); }, F = FORMS.field;
  if (b - a >= F.least && h(0) < F.share && !one && !l.some(o => o.kind === 'field')) { // the field first, or last, and something else before or after it if there is room
    const long = Math.min(b - a, F.least + (F.most - F.least) * h(1)), rest = b - a - long, late = rest > FORMS.pipe.least + 20 && h(2) < .6; if (late) { fill(l, n, a, b - long - 15, true); put('field', b - long, long); } else { put('field', a, long); fill(l, n, a + long + 15, b, true); } return;
  }
  const room = b - a, last = l.at(-1)?.kind, can = ['sweep', 'pipe', 'swell', 'steps', 'line'].filter(k => FORMS[k].least <= room && k !== last); if (!can.length) return;
  let pick = h(3) * can.reduce((s, k) => s + FORMS[k].share, 0), kind = can[0]; for (const k of can) { kind = k; if ((pick -= FORMS[k].share) < 0) break; }
  const f = FORMS[kind], long = Math.min(room, f.least + (f.most - f.least) * h(4)), left = room - long; if (left < FORMS.pipe.least + 20) { const long_ = Math.min(room, f.most); put(kind, a + (room - long_) / 2, long_); return; } put(kind, a, long); fill(l, n, a + long + 18, b, true);
}
export function formAt(t, by = 0) { const l = formsOf(Math.floor(t / ZONE)); for (let i = 0; i < l.length; i++) if (t >= l[i].from - by && t <= l[i].to + by) return l[i]; return null; }
const ends = (f, q, m) => smooth(0, m, Math.min(q, f.long - q)); // in and out again

// how far to the side the run swings, over and above the way it winds in any case
export function bend(t) {
  const f = formAt(t); if (f?.kind === 'line') { const A = f.a ??= wander(f.from), B = f.b ??= wander(f.to), q = t - f.from; return (A + (B - A) * q / f.long - wander(t)) * smooth(0, 42, Math.min(q, f.long - q)); } // one thing after another, straight down
  if (!f || f.kind !== 'sweep') return 0; const q = t - f.from, n = Math.max(2, Math.round(f.long / SWING)), half = f.long / n; return ends(f, q, half * .9) * (f.sg * .0098 * (half / Math.PI) ** 2 * Math.sin(q / half * Math.PI) - 5 * Math.sin(t * .031)); // and none of the small wriggles that it has elsewhere
}
// and how much lower it is than it would be: over a brow, down, and all of it given back little by little across the field
export function dip(t) {
  const f = formAt(t); if (!f || f.kind !== 'field') return 0; const q = t - f.from, D = deep(f), up = 4.5;
  return -up * smooth(0, BROW, q) + (up + D) * smooth(BROW - 14, BROW + STEEP, q) - D * smooth(BROW + STEEP - 10, f.long, q);
}
const deep = f => clamp((f.long - BROW - STEEP) * .047, 20, 28);
// how much the hill is made quiet for it, which for a field is altogether: no cliffs, and broad. And how much further off than usual the cliffs are beside the others
const about = (t, field) => { const n = Math.floor(t / ZONE), m = Math.floor((t - 45) / ZONE), p = Math.floor((t + 45) / ZONE), l = m < n ? [...formsOf(m), ...formsOf(n)] : p > n ? [...formsOf(n), ...formsOf(p)] : formsOf(n) /* one stretch doesn't end all at once where the next begins */; let k = 0; for (const f of l) if (t > f.from - 45 && t < f.to + 45 && (f.kind === 'field') === field) k = Math.max(k, smooth(-45, 15, Math.min(t - f.from, f.to - t))); return k; };
export const quiet = t => Math.max(about(t, true), .3 * about(t, false)), room = t => 15 * about(t, false);
export function wide(t) { const f = formAt(t); if (!f || f.kind !== 'field') return 0; const q = t - f.from; return smooth(BROW, BROW + STEEP, q) * (1 - smooth(f.long - 110, f.long, q)); } // how much of a field it is just here

// one cross section: the rows of the mesh and the board's own questions share the same t
let lastT, lastSeed, last = null;
function section(t) {
  if (t === lastT && seed === lastSeed) return last; lastT = t; lastSeed = seed; last = null; const f = formAt(t); if (!f) return null; const q = t - f.from, s = { f, kind: f.kind, q, w: ends(f, q, 48), b: base(t) };
  if (f.kind === 'sweep') { s.K = clamp((centre(t + 9) + centre(t - 9) - 2 * centre(t)) / 81 / .0115, -1.15, 1.15) * ends(f, q, 40); s.high = 5.6 + .7 * noise(t / 41, 210); }
  else if (f.kind === 'pipe') { s.w = ends(f, q, 52); s.side = [-1, 1].map(sg => ({ lip: PIPE.lip + 1.1 * noise(t / 37, 220 + sg), high: PIPE.high + 1.0 * noise(t / 46, 224 + sg) })); }
  else if (f.kind === 'steps') { s.o = f.sg * (8 + 7 * smooth(0, 62, q)) ; s.y = tread(q); s.edge = [-1, 1].map(sg => 4.3 + .9 * noise(t / 13, 240 + sg) + .5 * noise(t / 4.7, 244 + sg)); }
  else if (f.kind === 'field') { s.wide = wide(t); s.neck = smooth(8, BROW, q) * (1 - smooth(BROW + STEEP * .55, BROW + STEEP + 20, q)); }
  return last = s;
}
// how high the line down the steps is, q metres in: up a ramp and off it, and then from each to the next. Each tips down a little, and up again at the end
function tread(q) {
  const [a, b, H] = RAMP; if (q < b) return q < a ? 0 : H * ((q - a) / (b - a)) ** 2; if (q < b + 1.5) return H * (1 - (q - b) / 1.5);
  for (const [from, to, high] of STEPS) { if (q < from - UP) return 0; if (q <= to) return high * smooth(from - UP, from, q) - 1.5 * smooth(from, to - 22, q) + 2.4 * Math.max(0, (q - to + 22) / 22) ** 2; if (q < to + 1.5) return (high + .9) * (1 - (q - to) / 1.5); } return 0;
}
const roll = p => { p -= Math.floor(p); return p < .66 ? (p / .66) ** 2 : 1 - smooth(0, 1, .12 + .88 * (p - .66) / .34) + .04 * (1 - p) / .34; }; // up the back of a swell, a crest, and down the steeper side of it
const LONG = 78; // from one swell to the next
// the hill with it made into that. d: how far x is to the right of the middle of the run
export function shape(y, x, t, d) {
  const s = section(t); if (!s || !s.w) return y; const a = Math.abs(d), sg = Math.sign(d) || 1, b = s.b;
  if (s.kind === 'sweep') { if (a > 40) return y; const k = Math.abs(s.K), o = -d * Math.sign(s.K) /* towards the outside of the bend */, up = Math.max(0, Math.min(o, 16.2) - 4.5) / 11.7;
    const bank = -.2 + k * (.15 * clamp(o, -8, 8) + s.high * up * up * .86 - .05 * Math.max(0, o - 19)), out = smooth(-.3, .3, -s.K * sg), e = 1 - smooth(12 + 8 * out, 24 + 7 * out, a); return y + (b + bank - y) * s.w * e; }
  if (s.kind === 'pipe') { if (a > 46) return y; const { lip, high } = s.side[sg < 0 ? 0 : 1], u = clamp((a - PIPE.floor) / (lip - PIPE.floor)), over = Math.max(0, a - lip), wall = high * (u * u) + Math.min(over, 2) * .25 + Math.max(0, over - 2) * .04; return y + (b - .55 + wall - y) * s.w * (1 - smooth(21, 32, a)); }
  if (s.kind === 'line') { if (a > 30) return y; return y + (b - .25 + .012 * a * a - y) * s.w * smooth(3, 8, a) * (1 - smooth(16, 29, a)); }
  if (s.kind === 'swell') { if (a > 62) return y; const p = (t + s.f.sg * d * .42 + 7 * noise(x / 24, t / 60 + 30)) / LONG, k = .42 + .58 * smooth(3, 9, a), A = (1.2 + 1.5 * smooth(4, 12, a) + .5 * noise(x / 21, t / 90 + 12)) * s.w * (1 - smooth(20, 33, a)); return y + (b - .1 - y) * s.w * k * (1 - smooth(18, 33, a)) + A * (roll(p) - .33); }
  if (s.kind === 'steps') { const u = d - s.o, r = Math.abs(u), e = s.w * (1 - smooth(9, 19, r)); let g = y; if (d * s.f.sg > 2 && a < 40) g = y + (b - .1 - y) * e; const k = s.edge[u < 0 ? 0 : 1], out = Math.max(0, r - k) / (1.7 * Math.max(1.5, s.y)); return g + s.y * (1 - .035 * Math.min(r, k) ** 2 / 9) * (out >= 1 ? 0 : (1 - out * out) * (1 - .55 * out)) + .25 * s.w * noise(x / 3.3, t / 5.1) * smooth(2.6, 5, r) * (1 - smooth(9, 14, r)) * Math.min(1, s.y); }
  // the field: shoulders close on both sides of you over the brow and half way down, and then nothing on either side at all
  const soft = b + dune(x, t) * smooth(6, 30, a) + 9 * smooth(60, 150, a) * (1 - smooth(150, 190, a)); y += (soft - y) * s.w * smooth(4, 12, a) * (.35 + .65 * s.wide) * (1 - smooth(OPEN - 20, OPEN + 30, a));
  return y + s.neck * (7.5 + 1.6 * noise(t / 33, 230 + sg)) * smooth(9, 25, a) * (1 - smooth(34, 62, a)) + brow(s, d);
}
// long low drifts lying across the wind, far apart, steeper on one side than the other: what shows you how far it is to the other end of a field
const dune = (x, t) => { const p = (t * .94 + x * .34 + 16 * noise(x / 70, t / 90 + 70)) / 62, q = p - Math.floor(p), k = .55 + .45 * noise(x / 52 + 9, t / 75); return 2.1 * k * (q < .7 ? smooth(0, 1, q / .7) : 1 - smooth(0, 1, (q - .7) / .3)) - .8 * k + 1.5 * noise(x / 130, t / 150 + 90); };
const brow = (s, d) => { const z = s.q - BROW, u = d * s.f.sg - 7; return z < -15 || z > 1.4 || Math.abs(u) > 5.4 ? 0 : 1.15 * (z < 0 ? (1 + z / 15) ** 2 : 1 - z / 1.4) * (1 - smooth(3.4, 5.4, Math.abs(u))); }; // a lip on one side of it, to go off. On the other you ride over

// How much it is made for riding just there: packed by the wind, nothing growing on it, and it holds an edge
export function packed(x, t) {
  const s = section(t); if (!s) return 0; const d = x - centre(t), a = Math.abs(d); if (s.kind === 'sweep') { const o = -d * Math.sign(s.K); return .7 * s.w * (1 - smooth(o > 0 ? 17 : 7, o > 0 ? 21 : 10, a)); } if (s.kind === 'pipe') return s.w * (.7 - .4 * smooth(5, 10, a)) * (1 - smooth(16, 19, a)); if (s.kind === 'line') return .8 * s.w * (1 - smooth(8, 12, a)); if (s.kind === 'swell') return .35 * s.w * (1 - smooth(26, 34, a)); if (s.kind === 'steps') return .75 * s.w * (1 - smooth(4.5, 7.5, Math.abs(d - s.o))); return .5 * s.neck * (1 - smooth(10, 16, a));
}
// no bare ground out in a field: how deep the snow lies all over it
export const snowed = (x, t) => { const s = section(t); return s?.kind === 'field' ? s.w * smooth(10, 50, s.q) * (1 - smooth(135, 155, Math.abs(x - centre(t)))) : 0; };
// whether something reaching `r` metres may not stand there. What is left out in a field is the point of it
export function clear(x, t, r = 0) {
  const s = section(t); if (!s || s.w < .15) return false; const d = x - centre(t), a = Math.abs(d) - r; if (s.kind === 'field') return a < (s.q < BROW ? 20 : 34 + 82 * s.wide); if (s.kind === 'pipe') return a < 19; if (s.kind === 'swell') return a < 24; if (s.kind === 'line') return a < 11; if (s.kind === 'steps') return Math.abs(d - s.o) - r < 11 || a < 6; return a < (d * s.K < 0 ? 21 : 10);
}
// How a bank carries you. 0 where it is only hill, 1 on one that is made for it
export const banked = (x, t) => { const s = section(t); if (!s || s.kind !== 'sweep' && s.kind !== 'pipe') return 0; const a = Math.abs(x - centre(t)); return s.w * (1 - smooth(20, 25, a)); };
export const lipOf = (x, t) => { const s = section(t); return s?.kind === 'pipe' && s.w > .2 ? s.side[x < centre(t) ? 0 : 1].lip : 0; };
// where whoever rides ahead goes in it, to the right of the middle
export const line = t => { const s = section(t); return !s ? 0 : s.kind === 'sweep' ? -6.5 * clamp(s.K, -1, 1) * s.w : s.kind === 'pipe' ? 10.5 * s.w * Math.sin(s.q / 46 * Math.PI / 2 + s.f.phase) * smooth(20, 80, s.q) : 0; };
// The rails in them: along the top of two of the steps, along the lip of a half pipe, and where you come down from each of the jumps of a line. [from, to, how far to the right of the middle]
function bars(f) {
  if (f.bars) return f.bars; const o = f.sg * 15; return f.bars = f.kind === 'steps' ? STEP_RAIL.map(([a, b]) => [a, b, o]) : f.kind === 'pipe' ? [[f.long * .5 - 12, f.long * .5 + 36, f.sg * 16.6]] : f.kind === 'line' ? LINE_RAILS.filter(r => r[1] < f.long - 60).map(([a, b, off]) => [a, b, off * f.sg]) : [];
}
export function formRail(t, x) { const f = formAt(t); if (!f) return null; const q = t - f.from; for (const [a, b, off] of bars(f)) if (q >= a && q <= b) return x !== undefined && Math.abs(x - centre(t) - off) > 7 ? null : { from: f.from + a, to: f.from + b, off, step: true }; return null; }
// the rail that the jump you are in the air from puts you down on, if you are going the right way for it: until you get there, pushing to one side only turns you round
export function landing(t, x) {
  const f = formAt(t), k = Math.floor(t / KICK), d = t - (k + .5) * KICK; let r = null; // [where you leave, the rail: from, to, and how far to the right of the middle]
  if (f) { const q = t - f.from, l = ONTO[f.kind], b = l && bars(f); if (l) for (const [lip, from] of l) if (q > lip - 2 && q < from + 40) { const o = b.find(o => o[0] === from); if (o) r = [o[0] + f.from, o[1] + f.from, o[2]]; } }
  else { const o = next(d > 0 ? k : k - 1), q = o ? t - o.c : 0; if (o && q > -2 && q < NEXT.to - 20 && !rail(o.c + NEXT.from + 2)?.tube /* there may be a slide there instead */) r = [o.c + NEXT.from, o.c + NEXT.to, o.off]; }
  return r && Math.abs(x - centre(t) - r[2]) < 2.6 ? { from: r[0], to: r[1], off: r[2] } : null;
}
// And the jumps in them: across from one bend to the next, out of the end of a half pipe, and down a line a jump, a rail where you come down, another jump and so on. [metres in, how high, how long]
const LINE_LIPS = [[66, 2.3, 19], [234, 1.7, 16], [392, 2.7, 20]], LINE_RAILS = [[112, 182, 1.1], [277, 342, 1.1]];
const ONTO = { line: LINE_LIPS.slice(0, 2).map((l, i) => [l[0], LINE_RAILS[i][0]]), steps: [[RAMP[1], STEP_RAIL[0][0]], [STEPS[0][1], STEP_RAIL[1][0]]] };
const hop = t => { const f = formAt(t); if (!f) return null; const q = t - f.from; if (f.kind === 'line') { for (let i = 0; i < 3; i++) { const [at, H, L] = LINE_LIPS[i]; if (q > at - 24 && q < at + 8 && at < f.long - 45) return (f.hops ??= [])[i] ??= { t: f.from + at, off: 0, H, L, W: 4.2, skew: 0 }; } return null; } if (f.kind === 'sweep') { const n = Math.max(2, Math.round(f.long / SWING)), half = f.long / n, j = Math.round((q - 4) / half); return j < 1 || j >= n ? null : (f.hops ??= [])[j] ??= { t: f.from + j * half - 4, off: 0, H: 1.75, L: 17, W: 3.4, skew: 0 }; } return f.kind === 'pipe' ? f.hop ??= { t: f.to - 24, off: 0, H: 2.0, L: 18, W: 3.6, skew: 0 } : null; };

// And everywhere else the wind has left lips in the snow: a smooth back to ride up and an edge to come off. One here and there beside the middle of the run, never where a
// jump, a rail or a way off it already is, and never two close together
const EVERY = 92; let lips = new Map(), lipsFor = -1;
export function lipAt(t) {
  if (lipsFor !== seed) { lipsFor = seed; lips.clear(); } const n = Math.floor(t / EVERY); let o = lips.get(n); if (o !== undefined) return o; if (lips.size > 400) lips.clear(); lips.set(n, null); o = null;
  const h = q => hash2(n + seed * 101, 640 + q), at = (n + .34 + .32 * h(0)) * EVERY; if (n > 2 && h(1) < .84) { const q = nave(at), way = gorgeAt(at, 60) || ledgeAt(at, 60), near = tram(at) || tram(at + 130);
    const bad = near || q && at > q.from - 70 && at < q.to + 120 || streetAt(at, 60) || crossing(at, 60) || plazaAt(at, 200) || formAt(at, 30) || formAt(at + 30) || [-30, 0, 30].some(d => forkSnow(at + d)) || busy(at);
    if (!bad) { const sg = way ? -way.sg : h(2) < .5 ? -1 : 1, e = extra(at), off = sg * (2.2 + 4.6 * h(3)); if (!(e && e.sg === sg && Math.abs(e.t - at) < 44 && Math.abs(off) > 4)) o = { t: at, off, H: .85 + .65 * h(4), L: 10 + 4 * h(5), W: 2.4 + 1.5 * h(6), skew: (h(7) - .5) * .5 }; } }
  lips.set(n, o); return o;
}
const busy = at => { const k = Math.floor(at / KICK), d = at - (k + .5) * KICK, e = d > 0 ? d : d + KICK; return d > -96 && d < 50 || e < 190 && !!next(d > 0 ? k : k - 1); }; // near where there may be a jump or a rail, or what follows from one
// the one past the end of the rail that a jump put you on to
const after = t => { const k = Math.floor(t / KICK), d = t - (k + .5) * KICK, e = d > 0 ? d : d + KICK; if (e < NEXT.lip - 18 || e > NEXT.lip + 6) return null; const o = next(d > 0 ? k : k - 1); return o && (o.lip ??= { t: o.c + NEXT.lip, off: 0, H: 1.3, L: 14, W: 3.4, skew: 0 }); };
export function drift(x, t) {
  const o = hop(t) || after(t) || lipAt(t); if (!o) return 0; const z0 = t - o.t; if (z0 < -22 || z0 > 7) return 0; const u = x - centre(t) - o.off, r = Math.abs(u); if (r > o.W + 1.6) return 0; const z = z0 - o.skew * u + .10 * u * u - .5;
  return z < -o.L || z > 2.4 ? 0 : o.H * (z < 0 ? (1 + z / o.L) ** 2 : 1 - z / 2.4) * (1 - smooth(o.W * .55, o.W + 1.4, r));
}
// all of what there is to come off in the snow itself, for your knees to know about
export const edge = (x, t) => { const s = section(t); if (!s || s.kind === 'sweep' || s.kind === 'pipe' || s.kind === 'line') return drift(x, t); const d = x - centre(t); return s.kind === 'steps' ? Math.abs(d - s.o) < 5 ? Math.max(0, s.y) : 0 : s.kind === 'field' ? brow(s, d) : 0; };
