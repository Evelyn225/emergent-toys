// The mountain, as plain functions of position, shared by the mesh and the physics. t is metres travelled (world z = -t).
// The lattice has CELL-sized openings and the run drops a quarter of a cell per cell, so it threads between the beams:
// it crosses each row of them at .10, .85, .60 and .35 of the way up, and never through one.
import { clamp, smooth, noise as noise_, fbm as fbm_, hash2 } from './util.js';
import { byway, cut, wayAt, slab, trodden } from './byways.js';
import { bend, dip, quiet, room, wide, shape, packed, formAt, drift, formRail } from './forms.js';

// every visit is a different mountain; 0 is the one the tests and pictures use
export let seed = 0; let sx = 0, sy = 0;
export function reseed(n) { seed = n | 0; sx = seed * 173 % 9973; sy = seed * 311 % 9967; }
const noise = (x, y) => noise_(x + sx, y + sy), fbm = (x, y, o) => fbm_(x + sx, y + sy, o);

export const CELL = 720, BEAM = 80, SLOPE = .25, ZONE = CELL * 4;
// Six places, in the order of a day. Each is a different fractal (form) built out of one of three kinds of town.
export const BIOMES = [{ form: 'frame', town: 0 }, { form: 'tree', town: 0 }, { form: 'ring', town: 2 }, { form: 'peak', town: 1 }, { form: 'frame', town: 1 }, { form: 'coil', town: 2 }];
export const zoneOf = n => (((n + seed) % 6) + 6) % 6; // which place the nth stretch belongs to
// They run into each other: over the last part of each stretch more and more of what you see belongs to the next.
// h, from 0 to 1, is one piece's place in the queue to change
export const becoming = t => { const p = t / ZONE; return smooth(.64, 1, p - Math.floor(p)); };
export const placeAt = (t, h) => zoneOf(Math.floor(t / ZONE) + (h < becoming(t) ? 1 : 0));
export const LINE = 290; // how far the run keeps from the line of columns on its left
export const wander = t => LINE + 48 * Math.sin(t * .0045 + 1) + 20 * Math.sin(t * .0127 + .4) + 5 * Math.sin(t * .031);
// What is asked about the same few places over and over, a whole row of snow at a time, is worked out once
const once = f => { const K = new Float64Array(512).fill(NaN), V = new Float64Array(512); let of = null; return t => { if (of !== seed) { of = seed; K.fill(NaN); } const i = t * 8 & 511; if (K[i] !== t) { V[i] = f(t); K[i] = t; } return V[i]; }; };
const open = once(t => wide(t)), back = once(t => room(t)); // how much of it is out in the open, and how far back the cliffs are
export const trunk = t => wander(t) + bend(t), centre = once(t => trunk(t) + straight(t)); // trunk: what another way down goes by (byways.js), so that it stays where it is when the run beside it is pulled straight
export const heading = t => Math.atan((centre(t + 1) - centre(t - 1)) / 2);
// Every second or third border between two places there is a cathedral across the ridge, 480 m long, and the run goes in at
// one end, in one place, and comes out of the other in the next, over a jump. WALL is how far each side is from the middle
export const WALL = 8.6, LONG = 480, BAY = 8, SPLAY = 9; // SPLAY: how far the doorways reach out in front, opening as they go
let last = -1, lastSeed = 0, found = null;
export function nave(t) { // the one at the border nearest to t, if it has one
  const n = Math.floor((t + 1500) / ZONE); if (n === last && seed === lastSeed) return found; last = n; lastSeed = seed; if (n < 1) return found = null;
  const u = (n - 1) % 5, first = hash2(Math.floor((n - 1) / 5) + seed * 101, 71) < .5 ? 0 : 1; const to = n * ZONE + 120; const alley = u === 1 - first; return found = u === first || u === 3 || alley ? { n, from: to - LONG, to, alley } : null;
}
export const indoors = t => { const n = nave(t); return !!n && t > n.from && t < n.to; };
const flat = t => { const n = nave(t); return n && t > n.from - 70 && t < n.to + 50 ? smooth(n.from - 70, n.from - 14, t) * (1 - smooth(n.to + 10, n.to + 50, t)) : 0; }; // how level the ground is made for it
const drop = t => { const n = nave(t); return n && t > n.to ? 7 * smooth(n.to + 2, n.to + 42, t) * (1 - smooth(n.to + 100, n.to + 330, t)) : 0; }; // and it falls away outside, for the jump
const fall = t => 72 - SLOPE * t + 5 * Math.sin(t * .017) + 2.5 * Math.sin(t * .043) - drop(t);
export const base = once(t => { const c = crossing(t, 22); if (!c) return fall(t) - dip(t); const q = t - c.t; return fall(t) - c.g * q * smooth(22, 2.2, Math.abs(q)); }); // level where the railway goes over it, and a little steeper to either side to make up for that
const round_ = t => { const n = nave(t); return n && t > n.from - 170 && t < n.to + 110 ? smooth(n.from - 170, n.from - 70, t) * (1 - smooth(n.to + 30, n.to + 110, t)) : 0; }; // and there is a way round it on both sides: a broad shelf, no cliff
// In some stretches a little train comes out of a tunnel on the uphill side, runs along beside you, and goes into another one (tramway.js).
// from, to: the mouths it uses; near, far: the part between them where it is close beside the run, TRAM metres to the left of the middle.
// You can ride through both, BORE metres of each: in at `up` and out at `from`, and further down in at `to` and out at `down`. They are WIDE
// to each side, with an arch on walls SPRING high, which is room to jump about on the roof of it in there. Most of the way it goes with you.
// FORK metres in from its own mouth its line bends off to the left, and by HOOD metres it is far out of sight
export const TRAINS = .27; // the share of stretches that have one
export const TRAM = 8.7, ASIDE = 22, HOOD = 246, BORE = 240, WIDE = 4.4, SPRING = 6.4, FORK = 144, BEND = 110, BY = 24; // BEND: how sharply it goes, as the size of the circle; BY: how far from the middle of the run your own ends of them are
const TRAIL = 130; // how long the way over to them from the run is, and the way back
let lines = new Map(), linesFor = -1; const line = n => { if (linesFor !== seed) { linesFor = seed; lines.clear(); } let l = lines.get(n); if (l === undefined) { if (lines.size > 60) lines.clear(); const c = n * ZONE + CELL, from = c + 130, to = c + 1200; lines.set(n, l = n >= 0 && hash2(n + seed * 101, 83) < TRAINS ? { n, from, near: c + 290, far: c + 1040, to, up: from - BORE, down: to + BORE, alone: !streetKind(n) } : null); } return l; }; // alone: no street of yarn beside the lower one
export const tram = t => { const l = line(Math.floor(t / ZONE)); return l && t > l.up - 190 && t < l.down + 190 ? l : null; };
// And before it gets there the same train has gone across in front of you, from right to left: OVER metres into the stretch its line comes out of the
// hill on one side of the run, over it on the level and into the hill on the other (crossing.js). MOUTH: how far from the middle of the run it does that
export const OVER = 296, MOUTH = 44;
let overs = new Map(), oversFor = -1;
export function crossing(t, by = 0) { // the one there, if there is one within `by` metres of t
  const n = Math.round((t - OVER) / ZONE), at = n * ZONE + OVER; if (n < 1 || Math.abs(t - at) > by) return null; if (oversFor !== seed) { oversFor = seed; overs.clear(); }
  let c = overs.get(n); if (c === undefined) { if (overs.size > 60) overs.clear(); overs.set(n, c = line(n) ? { n, t: at, g: (fall(at + 1) - fall(at - 1)) / 2 } : null); } return c;
}
const apron = t => { const c = crossing(t, 95); return c ? 1 - smooth(34, 95, Math.abs(t - c.t)) : 0; }; // a broad shelf there too
const strip = (x, t) => { const c = crossing(t, 12); return c ? (1 - smooth(5, 12, Math.abs(t - c.t))) * (1 - smooth(MOUTH + 6, MOUTH + 14, Math.abs(x - centre(c.t)))) : 0; }; // the snow along the line, trodden flat
const knoll = (x, t, y) => { const c = crossing(t, 13); if (!c) return 0; const e = Math.abs(x - centre(c.t)) - MOUTH; return e < 1 || e > 38 ? 0 : Math.max(0, base(c.t) + 7.6 - y) * smooth(1.4, 3.2, e) * (1 - smooth(22, 38, e)) * (1 - smooth(3.4, 13, Math.abs(t - c.t))); }; // what it comes out of, and goes into
const deep = (n, t) => Math.max(0, n.from - t, t - n.to); // how far in from the mouth the train uses
export const fork = e => { const q = e - FORK; return q <= 0 ? 0 : q < 96 ? q * q / (2 * BEND) : (96 * 96 + 192 * (q - 96)) / (2 * BEND); }; // how far to the left of where it would have gone straight on
export const siding = (n, t) => TRAM + ASIDE * Math.max(1 - smooth(n.from + 4, n.near, t), smooth(n.far, n.to - 4, t)) + fork(deep(n, t)); // how far to the left of the middle its line is
export const aside = (n, t) => TRAM + ASIDE + (BY - TRAM - ASIDE) * (t < n.from ? smooth(n.from - 110, n.up + 6, t) : n.alone && t > n.to ? smooth(n.to + 110, n.down - 6, t) : 0); // and how far yours is, in the tunnels and in front of them
export const vault = l => SPRING + Math.sqrt(Math.max(0, WIDE * WIDE - l * l)); // how high the roof of one is, this far from the middle of it
const bed = t => { const n = tram(t); return n ? smooth(n.up - 190, n.up - 100, t) * (1 - smooth(n.down + 100, n.down + 190, t)) : 0; }; // it has a shelf cut for it, as the way round a cathedral has
const heap = l => 1 - smooth(5.6, 17, l);
export function mound(x, t) { const n = tram(t); if (!n || t > n.from && t < n.to) return 0; const e = deep(n, t); if (e > HOOD + 26) return 0; const d = centre(t) - x, a = Math.abs(d - aside(n, t)), b = Math.abs(d - siding(n, t)); if (a > 17 && b > 17) return 0; return smooth(3, 6, e) * Math.max(12.6 * heap(a) * smooth(3, 6, BORE - e), (12.6 + 2.4 * smooth(FORK, FORK + 24, e)) * heap(b) * (1 - smooth(HOOD + 2, HOOD + 26, e))); }
// The way over to one of them from the run, and back to it at the other end, groomed so that you can see it goes somewhere: how far to the left it is
export const trail = t => { const n = tram(t); return !n || t < n.up - TRAIL || t > n.down + (n.alone ? TRAIL : 190) ? 0 : t < n.up ? 6 + (BY - 6) * smooth(n.up - TRAIL, n.up - 16, t) : t > n.down ? 6 + (aside(n, n.down) - 6) * (1 - (n.alone ? smooth(n.down + 16, n.down + TRAIL, t) : smooth(n.down + 106, n.down + 190, t))) : t >= n.from && t < n.near || t > n.far && t <= n.to ? siding(n, t) : 0; };
// the floor of them, and the way there and back: level from side to side, and as smooth as the run
const floor = (x, t, y) => { const n = tram(t); if (!n) return y; const e = deep(n, t), in_ = e > 0 && e < BORE, o = in_ ? aside(n, t) : trail(t); if (!o) return y; const c = centre(t) - x, l = in_ ? Math.min(Math.abs(c - o), Math.abs(c - siding(n, t))) : Math.abs(c - o) /* the train's own way too, where it leaves yours, or there is a step between the two floors and nothing under it */, w = in_ ? 5.6 : 4.2; return l > 12 ? y : y + (base(t) - y) * (1 - smooth(w, 12, l)) * (in_ ? 1 : t < n.up ? smooth(n.up - TRAIL, n.up - 80, t) : t < n.near ? 1 - smooth(n.from + 60, n.near, t) : t < n.to ? smooth(n.far, n.far + 60, t) : 1 - smooth(n.down + 60, n.down + TRAIL, t)); };
const onTrail = (x, t) => { const o = trail(t); if (!o) return 0; const u = Math.abs(centre(t) - x - o); return u > 6 ? 0 : 1 - smooth(3.4, 6, u); };
// And in some there is a street, with a roof of yarn (yarn.js): YARN metres of it, the houses' fronts and backs this far to each side of the middle
export const YARN = 256, YARN_PERIOD = 5, FRONT = 10, BACK = 18;
// One street per five zones. Leave the edges empty so consecutive draws
// always have at least two whole zones between them, even across a boundary.
const hasYarn = n => n >= 0 && n % YARN_PERIOD === 1 + Math.floor(
  hash2(Math.floor(n / YARN_PERIOD) + seed * 101, 97) * (YARN_PERIOD - 2));
// A common footprint keeps the side route, train tunnel and camera in agreement.
// The two rare streets alternate every five zones, beginning after the
// first five. Wool never uses the boundary zone, so its draw is unchanged.
function streetKind(n) {
  if (n > 0 && n % YARN_PERIOD === 0) {
    const first = hash2(seed, 417) < .5 ? 0 : 1;
    return (n / YARN_PERIOD) % 2 === first ? 'sugar' : 'tide';
  }
  return hasYarn(n) ? 'yarn' : null;
}
export function streetAt(t, by = 0) {
  const n = Math.floor((t + by) / ZONE), from = n * ZONE + 1996;
  if (t <= from - by || t >= from + YARN + by) return null;
  const kind = streetKind(n);
  return kind && { n, from, to: from + YARN, kind };
}
export const yarn = (t, by = 0) => { const n = Math.floor((t + by) / ZONE), from = n * ZONE + 1996; return hasYarn(n) && t > from - by && t < from + YARN + by ? { n, from, to: from + YARN } : null; };
const level = t => { const n = streetAt(t, 80); return n ? smooth(n.from - 80, n.from - 14, t) * (1 - smooth(n.to + 14, n.to + 80, t)) : 0; };
const ease_ = t => Math.max(round_(t), bed(t), level(t), apron(t)), ease = once(t => Math.max(ease_(t), quiet(t)));
export const side = once(t => clamp(1.7 * noise(t / 210, 7.3), -1, 1) * (1 - .9 * ease(t))); // which way the ridge leans
export const lean = t => clamp(1.7 * noise(t / 210, 7.3), -1, 1) * (1 - .9 * ease_(t)); // and which way it would, whatever is made of the snow on it (forms.js): for what has to be settled before that is
export const halfWidth = t => (3.6 + 1.1 * noise(t / 37, 3.1)) * (1 - 1.25 * open(t)); // and out in a wide field there is no track at all but yours

// One shopping centre every ten zones. Reserve the right shoulder, opposite
// the railway. Even at full width there is open snow between it and the run.
export const PLAZA = 768, MALL_X = 50, APPROACH = 192;
export const plazaStart = () => (2 + ((seed % 3 + 3) % 3)) * ZONE + 912;
export function plazaAt(t, margin = 0) {
  const n = Math.floor(t / ZONE);
  if (n < 0) return null;
  const from = Math.floor(n / 10) * 10 * ZONE + plazaStart(), q = t - from;
  return q < -margin || q > PLAZA + margin ? null : { from, q };
}
export const plazaLine = q => MALL_X * smooth(0, APPROACH, Math.min(q, PLAZA - q) + APPROACH);
export const plazaFloor = t => 72 - SLOPE * t;
// Two ways up from the run into it that aren't the doors: the old car park ramp on to the roof, and the footbridge (WAYS in plaza-plan.js). How far to the right
// of the run each of them starts, and the track that leads over to it: where it leaves the run, and where the ramp begins
export const PLAZA_TRACKS = [{ a: -150, b: -62, off: 14.5 }, { a: 122, b: 219, off: 14 }];
export const plazaSides = q => q > -112 && q < 124 || q > 168 && q < 350; // nothing else stands on that side there
export function plazaTrack(t) {
  const p = plazaAt(t, APPROACH); if (!p) return 0;
  for (const { a, b, off } of PLAZA_TRACKS) if (p.q > a && p.q < b + 12) return a < 0 ? off : 3 + (off - 3) * smooth(a, b - 22, p.q);
  return 0;
}
// The edges of its upper floors, and of the escalators, all have a metal lip that you can grind: where each is, from the middle, how high, and from where to where
const LIP = .17, PLAZA_EDGES = [];
{ const add = (x, q0, q1, y0, y1 = y0, over = 0) => PLAZA_EDGES.push({ x, q0, q1, y0, y1, over }); // over: which way you come off the end of it, if there is a wall ahead
  for (const a of [-1, 1]) { for (const y of [7, 14]) add(a * 16, 2, 224, y); add(a * 13.7, 224, 420, 14, 14, -a); } add(14.5, 224, 448, 7);
  for (const x of [-14.5, -4]) { add(x, 160, 224, -.2, 7); add(x, 448, 512, 7, -.2); } add(-4, 224, 448, 7);
  for (const x of [4, 14.5]) { add(x, 576, 672, -.2, 8.8); add(x, 672, 736, 8.8); } }
function plazaEdge(p, t, x, y) { // the nearest one that you are on, or coming down on
  let best = null, d = 1.6; for (const e of PLAZA_EDGES) { if (p.q < e.q0 || p.q > e.q1) continue; const dx = Math.abs(x - centre(t) - MALL_X - e.x), up = y - plazaFloor(t) - e.y0 - (e.y1 - e.y0) * (p.q - e.q0) / (e.q1 - e.q0); if (dx < d && up > -1.2 && up < 4) { d = dx; best = e; } }
  return best && { from: p.from + best.q0, to: p.from + best.q1, off: MALL_X + best.x, plaza: true, edge: best };
}
export function plazaRail(t, x, y) { // y: how high you are. Left out, it is only what stands on the floor
  const p = plazaAt(t); if (p && y > plazaFloor(t) - .6) { const e = plazaEdge(p, t, x, y); if (e) return e; if (y > plazaFloor(t) + 4.5) return null; }
  if (!p || p.q < 336 || p.q > 432 || x < centre(t) + 24) return null;
  return { from: p.from + 336, to: p.from + 432, off: MALL_X - 3, plaza: true };
}
function plazaSnow(y, t, d, q) {
  const end = Math.min(q, PLAZA - q);
  const spread = smooth(-APPROACH, -28, end), u = d - plazaLine(q);
  const w = 11 + 24 * spread;
  const blend = smooth(-APPROACH, -120, end) * smooth(4, 14, d) * (1 - smooth(w, w + 16, Math.abs(u)));
  if (!blend) return y;
  const lip = .4 * smooth(16, 21, Math.abs(u)) * smooth(-36, 0, end);
  const level = plazaFloor(t) + (base(t) - plazaFloor(t)) * (1 - smooth(-152, -62, end));
  return y + blend * (level + lip - y);
}

// every so often there is either a jump, a smooth ramp with a sharp lip, or a rail beside the run. Never a jump that would
// throw you up into the roofs hanging from a beam.
export const KICK = 240, RAMP = 20;
const slot = t => { const k = Math.floor(t / KICK), c = (k + .5) * KICK, h = hash2(k + seed * 101, 91), q = c % CELL, low = q > CELL - 170 || q < 40, n = nave(c); if (n && c >= n.from - 1 && c <= n.to + 1) return { k, c, h: .8, jump: c > n.to - 1, rail: c > n.from + 1 && c < n.to - 1 }; /* nothing in the doorway, a rail halfway, a jump at the end */ const w = k > 0 && way(k, c); if (w) return { k, c, h, jump: w.slot === k, rail: false }; /* the start of a slide, or where one lets you off */ if (formAt(c, 36)) return { k, c, h, jump: false, rail: false }; /* the snow itself is what there is to ride there */ return { k, c, h, jump: k > 0 && !low && h > .2, rail: k > 0 && (low ? h > .12 : h < .2) }; };
// After a jump, wherever there is room for it, there is a rail where you come down, and a lip in the snow (forms.js) just past the end of it, so that one thing leads to the next as far as the
// next jump. You come off a jump going straight, so the run goes straight there as well, and the rail is where you are going to be. Worked out without asking about the slides, which ask how high the hill is. Not across the way into another way down, or out of it
export const NEXT = { from: 50, to: 118, lip: 170, share: .95, a: -25, b: 125 }; let nexts = new Map(), nextsFor = -1;
const chord = (c, q) => Math.abs(line_(c, q) - wander(c + q)), line_ = (c, q) => { const { a, b } = NEXT, A = wander(c + a); return A + (wander(c + b) - A) * (q - a) / (b - a); };
const straight = t => { const k = Math.floor((t + 45) / KICK), q = t - (k + .5) * KICK; let y = 0; for (const [j, d] of q > 0 ? [[k, q]] : [[k, q], [k - 1, q + KICK]]) if (d > -45 && d < 158 && next(j)) y += (line_(t - d, d) - wander(t)) * smooth(-45, -12, d) * (1 - smooth(112, 158, d)); return y; };
export function next(k) { if (nextsFor !== seed) { nextsFor = seed; nexts.clear(); } let o = nexts.get(k); if (o !== undefined) return o; if (nexts.size > 200) nexts.clear(); const c = (k + .5) * KICK, h = hash2(k + seed * 101, 91), q = c % CELL, n = nave(c); o = k > 1 && h > .2 && !(q > CELL - 170 || q < 40) && hash2(k + seed * 101, 93) < NEXT.share && !(n && c > n.from - 260 && c < n.to + 20) && !formAt(c, 24) && !streetAt(c + 110, 90) && !crossing(c + 110, 100) && !plazaAt(c + 110, 90) && !tram(c) && !tram(c + 190) && chord(c, 50) < 15 && chord(c, 85) < 15 ? { c, off: (hash2(k + seed * 101, 18) < .5 ? -1 : 1) * 1.1 } : null;
  if (o) for (const d of [-44, 0, 50, 100, 150, 190]) { const g = wayAt(c + d); if (formAt(c + d, 8) || g && (c + d - g.from < 200 || g.to - c - d < 110 || (line_(c, 65) - wander(c + 65)) * g.sg > 8)) { o = null; break; } } nexts.set(k, o); return o; }
// And some of the jumps are for getting up on to a water slide, which comes over from a water park or a windmill, runs along
// above the path for a bit, high enough to ride about underneath if you miss it, and goes back there with you on it (ways.js)
export const PIPE = 1.05, GAP = 13, RISE = 3.3;
let way = () => null, all = () => []; export function lead(f, g) { way = f; all = g; } export const slides = t => all(t); // slides: the ones near there, the whole way along, for falling on to
const piped = o => { const w = way(o.k, o.c); return w && w.slot === o.k ? w : null; };
export function flume(t) { const o = slot(t - GAP), w = t >= o.c + GAP && o.jump && piped(o); return w && t <= w.until ? { from: w.from, to: w.until, off: 0, tube: true, k: o.k, way: w } : null; }
// out over the drop there is room for one thing in each opening: rooms without a roof (terrain.js) in these, and in the others a water park or a great mossy building
export const rooms = cell => cell > 0 && hash2(cell, 57 + seed) < .24;
// At some of the other borders there is an alley instead, through the middle of a city with no room left in it (alley.js): the same
// length and width, open to a strip of sky, with ducts slung down the middle to get up on and rails between the shops. Metres in from the start of it
export const DUCTS = [{ from: 80, to: 144, off: 0, high: 3.1 }, { from: 168, to: 232, off: 3.5 }, { from: 304, to: 368, off: 0, high: 3.1 }, { from: 392, to: 448, off: -3.5 }], JUMPS = [66, 290];
const alley = t => { const n = nave(t); return n && n.alley && t > n.from && t < n.to - RAMP ? n : null; };
// The station has a jump onto a long centre rail and a second jump out.
// In the pool the rails swap sides, leaving the middle open to carve.
const runs = {
  sugar: [[64, 132, 0], [156, 204, 3.5]],
  tide: [[24, 84, -3.5], [144, 224, 3.5]]
};
const lips = { sugar: [48, 234], tide: [112] };
export function kicker(t) {
  const street = streetAt(t);
  if (street && street.kind !== 'yarn') {
    for (const lip of lips[street.kind]) {
      const d = t - street.from - lip;
      if (d > -RAMP && d < 1.2) return (lip === 48 ? 1.65 : 2.35) * (d < 0 ? (1 + d / RAMP) ** 2 : 1 - d / 1.2);
    }
    return 0;
  }
  { const n = alley(t); if (n) { for (const j of JUMPS) { const x = t - n.from - j, H = 2.5; if (x > -RAMP && x < 1.2) return x < 0 ? H * ((x + RAMP) / RAMP) ** 2 : H * (1 - x / 1.2); } return 0; } }
  const o = slot(t), { c, h, jump } = o; if (!jump) return 0; const x = t - c, H = piped(o) ? RISE : 1.9 + h * 1.9;
  return x < 0 && x > -RAMP ? H * Math.pow((x + RAMP) / RAMP, 2) : x >= 0 && x < 1.2 ? H * (1 - x / 1.2) : 0;
}
export function rail(t) {
  const street = streetAt(t);
  if (street && runs[street.kind]) {
    const d = t - street.from;
    for (const [start, end, off] of runs[street.kind]) {
      if (d >= start && d <= end) return { from: street.from + start, to: street.from + end, off };
    }
    return null;
  }
  { const n = alley(t); if (n) { const e = t - n.from; for (const d of DUCTS) if (e >= d.from && e <= d.to) return { from: n.from + d.from, to: n.from + d.to, off: d.off, high: d.high, wide: !!d.high }; return null; } } const f = flume(t); if (f) return f; const o = slot(t); if (o.rail && Math.abs(t - o.c) < 34) return { from: o.c - 34, to: o.c + 34, off: (hash2(o.k + seed * 101, 17) < .5 ? -1 : 1) * 3.5 }; { const k = Math.floor(t / KICK), d = t - (k + .5) * KICK, a = d > 0 ? k : k - 1, e = d > 0 ? d : d + KICK, n = e >= NEXT.from && e <= NEXT.to && next(a); if (n && !way(a, n.c)) return { from: n.c + NEXT.from, to: n.c + NEXT.to, off: n.off }; } { const r = formRail(t); if (r && Math.abs(r.off) < 5) return r; } return boxed(t); }
function boxed(t) { const e = extra(t); return e && e.kind === 'box' && Math.abs(t - e.t) < 14 ? { from: e.t - 14, to: e.t + 14, off: e.off, box: true } : null; }
// everything there is to grind just there: a rail can have a box further out beside it. x: which of them you are at
export function rails(t) { const r = rail(t), b = r && !r.box && !r.tube && boxed(t); const l = b ? [r, b] : r ? [r] : [], s = formRail(t); return s ? [...l, s] : l; }
export function railAt(t, x) { const r = rail(t), b = r && !r.box && boxed(t); return b && Math.abs(x - centre(t) - b.off) < 3.4 ? b : r; }
// A long fork in the snow. Keep both ends between the kickers, outside the
// stations and streets. On train stretches the left shoulder is already in use.
// Cache one cross section: mesh rows and physics probes share the same t.
let lastT, forkSeed, section;
export function forkSnow(t) {
  if (t === lastT && forkSeed === seed) return section;
  lastT = t; forkSeed = seed; section = null;
  const n = Math.floor(t / ZONE), z = t - n * ZONE;
  const first = n === 0 && z < 1200;
  const start = first ? 180 : z < 1200 ? 660 : 1380;
  const q = z - start;
  if (n < 0 || q < 0 || q > 360 || !first && [0, 90, 180, 270, 360].some(d => formAt(n * ZONE + start + d, 30)) || plazaAt(t, 300) || wayAt(n * ZONE + start, 60) || wayAt(n * ZONE + start + 360, 60)) return null;
  const key = n + seed * 101, early = start < 1200;
  if (!first && hash2(key, early ? 311 : 312) < .36) return null;
  const sg = line(n) || hash2(key, early ? 313 : 314) < .5 ? 1 : -1;
  const spread = smooth(0, 100, Math.min(q, 360 - q));
  const phase = hash2(key, early ? 315 : 316) * Math.PI * 2;
  const sweep = Math.sin(q * Math.PI / 96 + phase);
  const offset = sg * spread * (17 + 3.6 * sweep);
  // Raise the outside edge of each bend, including the bend of the ridge.
  const x = centre(t), curve = (centre(t + 12) + centre(t - 12) - 2 * x) / 144
    - sg * .00386 * sweep;
  return section = { x: x + offset, sg, q, spread,
    bank: clamp(-curve * 25, -.19, .19),
    roll: .38 * Math.sin(q * Math.PI / 32 + phase) };
}
function forkLane(x, t) {
  const f = forkSnow(t);
  return f ? (1 - smooth(3.6, 6.6, Math.abs(x - f.x))) * smooth(0, .22, f.spread) : 0;
}

// Off to one side of the run, groomed and flagged so you can tell it from a rock: a kicker, a row of rollers, a bank to ride
// up and come back off, or a box to slide along. Wherever that side is neither a cliff nor falling away
export const BESIDE = 130, LANE = 2.6; let seen = new Map(), seenFor = -1;
export function extra(t) {
  if (seenFor !== seed) { seen.clear(); seenFor = seed; } const n = Math.floor(t / BESIDE); if (seen.has(n)) return seen.get(n); if (seen.size > 400) seen.clear();
  const h = q => hash2(n + seed * 101, 200 + q), at = (n + .5) * BESIDE + (h(0) - .5) * 40, q = nave(at); let e = null;
  if (n > 1 && h(1) < .97 && !(q && at > q.from - 95 && at < q.to + 110) && !streetAt(at, 55) && !crossing(at, 62) && !formAt(at, 46)) for (const sg of h(2) < .5 ? [-1, 1] : [1, -1]) { if (wayAt(at, 60)?.sg === sg) continue; const shop = sg > 0 && plazaAt(at, APPROACH + 46); if (shop && (!plazaAt(at, -48) || plazaSides(shop.q - 46) || plazaSides(shop.q + 46))) continue; if ([-46, 0, 46].some(d => forkSnow(at + d)?.sg === sg)) continue; const l = [-26, 0, 24, 48].map(d => side(at + d) * sg); if (Math.max(...l) > .24 || Math.min(...l) < -.7 || sg < 0 && tram(at)) continue; const k = h(3); e = { t: at, sg, off: sg * (10.4 + 2 * h(4)), kind: k < .36 ? 'kick' : k < .52 ? 'rolls' : k < .68 ? 'bank' : 'box', h: h(5) }; break; }
  seen.set(n, e); return e;
}
// how much this is the way up to one of them, or where you come down after it: smooth, firm and nothing standing on it
export function lane(x, t) {
  const p = plazaAt(t, APPROACH);
  if (p && x > centre(t)) {
    const u = Math.abs(x - centre(t) - plazaLine(p.q));
    if (u < 8) return 1 - smooth(5, 8, u);
    const k = plazaTrack(t), v = Math.abs(x - centre(t) - k);
    if (k && v < 5.4) return 1 - smooth(3.4, 5.4, v);
  }
  // indoors, on the two that are buildings: nothing grows up through the tiles
  const pool = streetAt(t); if (pool && pool.kind !== 'yarn' && Math.abs(x - centre(t)) < 10) return .8 * smooth(0, 12, Math.min(t - pool.from, pool.to - t));
  const way = Math.max(onTrail(x, t), strip(x, t), forkLane(x, t), trodden(x, t), packed(x, t)), e = extra(t); if (!e) return way; const q = t - e.t, u = Math.abs(x - centre(t) - e.off); return u > LANE + 2.4 ? way : (1 - smooth(LANE, LANE + 2.4, u)) * smooth(-32, -22, q) * (1 - smooth(30, 46, q)); }
export function lump(x, t) { // how high it stands over the hill there
  const pool = streetAt(t);
  if (pool?.kind === 'tide') {
    const a = Math.abs(x - centre(t));
    return 2.8 * smooth(0, 25, Math.min(t - pool.from, pool.to - t)) *
      (Math.max(0, Math.min(1, (a - 5) / 4.8)) ** 2) * (1 - smooth(10, 16, a));
  }
  const e = extra(t); if (!e || e.kind === 'box') return 0; const q = t - e.t, d = (x - centre(t) - e.off) * e.sg, u = Math.abs(d);
  if (e.kind === 'bank') { if (Math.abs(q) > 21 || d < -3 || d > 7) return 0; const H = 2.7 + e.h; return H * smooth(-21, -9, q) * (1 - smooth(9, 21, q)) * (d < 3.4 ? ((d + 3) / 6.4) ** 2 : 1 - smooth(3.6, 7, d)); }
  if (u > LANE + 1.2) return 0; const in_ = 1 - smooth(LANE, LANE + 1.2, u);
  if (e.kind === 'rolls') return Math.abs(q) < 15 ? in_ * (.75 + .3 * e.h) * (.5 - .5 * Math.cos((q + 15) / 10 * 6.28318)) : 0;
  const H = 1.6 + e.h * 1.2; return in_ * (q < 0 && q > -14 ? H * ((q + 14) / 14) ** 2 : q >= 0 && q < 1.2 ? H * (1 - q / 1.2) : 0);
}
// how much of the hill there is built: a jump on the run, or what stands beside it. hill() has it in already
export const built = (x, t) => { const a = Math.abs(x - centre(t)); return (a < 7 ? kicker(t) * (1 - smooth(4.2, 6.6, a)) : 0) + (a > 5 && a < 20 ? lump(x, t) : 0) + (a < 12 ? drift(x, t) : 0); };
export const railTop = (t, r) => { if (r.edge) { const e = r.edge, u = clamp((t - r.from) / (r.to - r.from)); return plazaFloor(t) + LIP + e.y0 + (e.y1 - e.y0) * u; } if (r.plaza) return plazaFloor(t) + 1; if (r.ice) return hill(centre(t) + r.off, t) + .62 * smooth(0, 7, t - r.from); if (r.high) return base(t) + r.high; if (r.tube) return base(t) + 4.9 + 1.2 * smooth(r.from, r.from + 26, t); let y = 0; for (const d of [-9, -3, 3, 9]) y += height(centre(t + d) + r.off, t + d) - base(t + d); return base(t) + y / 4 + .75 + .5 * Math.min(1, (t - r.from) / 12); };
// off the run: in the arcade, in the gorge and up on the ledge
export const sideRail = (t, x, y) => plazaRail(t, x, y) || slab(t, x) || formRail(t, x);
const across = o => o?.high ? 1 - .72 * smooth(0, 9, -o.v) : 1; // opposite the ledge the cliffs are low, or there would be nothing to see from it
// the foot of the cliff on side sg: how far out it stands and how tall it is
export function cliff(t, sg) { const o = byway(t); if (o?.sg === sg) return { a: 25, tall: 0 }; return { a: 25 + back(t) + 9 * noise(t / 31, 60 + sg) + 2.5 * noise(t / 5.5, 11), tall: smooth(.28, .62, side(t) * sg) * Math.max(0, 17 + 15 * noise(t / 48, 70)) * across(o) }; }
export const height = (x, t) => { const y = hill(x, t); return y + mound(x, t) + knoll(x, t, y); };
// The same for somebody who may be in a tunnel, with all that is heaped up on it over their head. Whoever moves them says so first (ride.js)
let buried = false; export const below = v => { buried = !!v; }, isBelow = () => buried;
// And there may be water standing on it (wave.js): what you ride on is whichever is higher
export const floors = {}; // for a street with a floor of its own: how much more snow lies on it at x, q than elsewhere. See bareness in terrain.js
let water = null; export const tide = f => { water = f; }, afloat = (x, t) => !!water && water(x, t) > height(x, t) + .03;
export const ground = (x, t) => { const y = buried ? hill(x, t) : height(x, t); return water ? Math.max(y, water(x, t)) : y; };
export function hill(x, t) { // without what is heaped up over the tunnels
  const d = x - centre(t), a = Math.abs(d), sg = Math.sign(d), s = side(t);
  const past = ease(t); let y = base(t), e = Math.max(0, a - 3.5);
  const e2 = Math.min(e, 75);
  y += s * sg * .3 * e2 * e2 / (e2 + 12);
  y += fbm(x / 26, t / 26, 3) * 3.4 * smooth(4, 26, a) * (1 - .8 * level(t)) * (a > 5 && a < 38 ? 1 - .75 * lane(x, t) : 1) + fbm(x / 95, t / 95 + 40, 2) * 16 * (1 - .8 * past) * smooth(16, 70, a);
  { const lo = base(t) - 12 - y; if (lo > 0 && a > 20) y += lo - 5 * (1 - Math.exp(-lo / 5)); } // never so low that it meets the roofs underneath
  // it is a ridge, sometimes narrow and sometimes broad, and then there is only air and the towns below
  const w = 64 + 50 * noise(t / 240, sg * 5 + 20), f = Math.max(0, a - Math.max(40 + 50 * past + 62 * open(t), w)); y -= f * f / (f + 14) * (1.25 + .25 * noise(t / 60, sg + 40));
  // a cliff on the high side
  const c = smooth(.28, .62, s * sg);
  if (c > 0 && a > 9) {
    const q = 25 + back(t) + 9 * noise(t / 31, 60 + sg) + 2.5 * noise(t / 5.5, 11) + 1.7 * Math.abs(noise(t / 2.7, 17)) + .7 * noise(t / 1.1, 23) + .9 * noise(x / 3.1, t / 3.4), hgt = (17 + 15 * noise(t / 48, 70)) * across(byway(t));
    y += c * Math.max(0, hgt) * (smooth(q, q + 2.6, a) * .5 + smooth(q + 3.4, q + 5.6, a) * .3 + smooth(q + 8, q + 10, a) * .2);
  }
  if (d < -8) y = floor(x, t, y);
  const hw = halfWidth(t), w_ = flat(t); // indoors: level, with what has blown in lying against the walls
  if (w_ > 0 && a < 38) { const k = w_ * (1 - smooth(23, 38, a)); y += (base(t) + (.16 + .34 * noise(t / 7, sg * 9) + .22 * noise(t / 2.3, sg * 5 + 2)) * smooth(5.2, WALL, a) - y) * k; }
  // the run itself: scooped, with a shoulder of thrown snow
  y += (.30 * smooth(hw - 1.8, hw + .8, a) * (1 - smooth(hw + .8, hw + 6, a)) - .15 * (1 - smooth(0, Math.max(hw, 1), a))) * (1 - open(t));
  // Cut a shallow bowl before adding the main kickers. Both lips flatten
  // out at the merge, leaving the centre line and rail beds untouched.
  const branch = a > 4 && a < 37 && forkSnow(t);
  if (branch && sg === branch.sg) {
    const u = x - branch.x, r = Math.abs(u);
    const weight = branch.spread * smooth(4, 12, a) * (1 - smooth(6, 16, r));
    const bowl = 1.65 * smooth(1, 8, r) + clamp(u, -7, 7) * branch.bank;
    y += weight * (base(t) - .3 + branch.roll + bowl - y);
  }
  if (a > 3 && a < 150) y = cut(y, x, t, d);
  if (a < 200) y = shape(y, x, t, d);
  // Shape the snow before adding the original kickers beside the bypass.
  const mall = d > 4 && d < 102 && plazaAt(t, APPROACH);
  if (mall) y = plazaSnow(y, t, d, mall.q);
  if (a < 7) y += kicker(t) * (1 - smooth(4.2, 6.6, a)); if (a > 5 && a < 20) y += lump(x, t); if (a < 12) y += drift(x, t);
  { const k = strip(x, t); if (k) y += (base(t) - y) * k; }
  return y;
}
// loose snow, in metres: none on the groomed run, up to your knees beside it, thin where the wind gets at it or where it is steep
export function powder(x, t) {
  if (buried) return 0; const a = Math.abs(x - centre(t)), hw = halfWidth(t); if (a < hw) return 0; const gone = trodden(x, t); if (gone === 1) return 0;
  const mall = plazaAt(t, APPROACH);
  if (mall && Math.abs(x - centre(t) - plazaLine(mall.q)) < (mall.q >= 0 && mall.q <= PLAZA ? 24 : 8)) return 0;
  const steep = Math.abs(ground(x + 1.5, t) - ground(x - 1.5, t)) / 3;
  return .46 * (a < 15 ? 1 - .8 * flat(t) : 1) * smooth(hw + .3, hw + 6, a) * (.45 + .55 * smooth(-.45, .35, noise(x / 19 + 30, t / 27))) * (1 - smooth(.55, 1.05, steep)) * (a > 5 && a < 38 ? 1 - lane(x, t) : 1 - Math.max(gone, strip(x, t)));
}
// how steep the hill is under something this long either side of its middle, the way it is going: an angle, less than nothing downhill
export const grade = (x, t, dir, reach = .8) => Math.atan((ground(x + Math.sin(dir) * reach, t + Math.cos(dir) * reach) - ground(x - Math.sin(dir) * reach, t - Math.cos(dir) * reach)) / (2 * reach));
export function normal(x, t, e = .5, out = [0, 1, 0]) {
  const hx = (height(x + e, t) - height(x - e, t)) / (2 * e), ht = (height(x, t + e) - height(x, t - e)) / (2 * e), l = Math.hypot(hx, 1, ht);
  out[0] = -hx / l; out[1] = 1 / l; out[2] = ht / l; return out;
}
