// Other ways down. Each leaves the run, goes somewhere the run doesn't, and comes back to it further on. Plain functions of position,
// like the rest of the mountain (path.js), which asks here what to cut out of itself. gorge.js draws what stands in this one
import { centre, base, nave, tram, plazaAt, streetAt, crossing, seed, ZONE, CELL } from './path.js';
import { clamp, smooth, noise, fbm, hash2 } from './util.js';

// The gorge: out of sight of the run, between two walls of rock, and 20 m further down. LONG: how far it is from where it leaves the run to where it
// joins it again; OUT: how far from the middle of the run it gets, give or take; DEEP: how far below it; FLOOR: how far to each side you can
// ride, up the banks and all; AT: where in a stretch it starts, just after one jump and with the next one well past the turning
export const LONG = 900, OUT = 64, DEEP = 20, FLOOR = 18, AT = 620, SHARE = .62;
// the gateway; a ledge to jump off, with a landing; and the ice that you can slide along, metres in from the start
export const GATE = 122, LEAP = 500, ICE = { from: 606, to: 662, off: 5.5 }, BRIDGES = [238, 322, 566, 648], FALLS = [352, 452], MOUTH = 724;
const TURN = 58; // how quickly it winds

let known = new Map(), knownFor = -1;
export function gorgeAt(t, by = 0) { // the one there, if there is one within `by` metres of t
  const n = Math.floor(t / ZONE), from = n * ZONE + AT; if (n < 0 || t < from - by || t > from + LONG + by) return null;
  if (knownFor !== seed) { knownFor = seed; known.clear(); }
  let g = known.get(n); if (g === undefined) { if (known.size > 60) known.clear(); known.set(n, g = place(n, from)); } return g;
}
// The railway has the left side wherever there is one, and the shopping centre the right
function place(n, from) {
  const key = n + seed * 101, to = from + LONG; if (hash2(key, 331) > SHARE) return null;
  const train = tram(n * ZONE + CELL + 300), mall = plazaAt(from + LONG / 2, 420); if (train && mall) return null;
  for (let t = from - 40; t <= to + 60; t += 20) { const q = nave(t); if (q && t > q.from - 170 && t < q.to + 180 || streetAt(t, 80) || crossing(t, 95)) return null; }
  const sg = train ? 1 : mall ? -1 : hash2(key, 332) < .25 ? 1 : -1; // mostly on the left: the water parks are on the right, and their slides come over on that side
  return { n, from, to, sg, phase: hash2(key, 333) * 6.2832 };
}
const away = (g, q) => { const s = smooth(0, 240, Math.min(q, LONG - q)); return s * (OUT + 9 * Math.sin(q / TURN + g.phase)); };
const down = q => DEEP * smooth(90, 360, q) * (1 - smooth(470, 860, q));
// What it is like at t: q, how far in; o, how far from the middle of the run; x; v, how far below; open, from 0 where it is only a way through the
// trees to 1 where it has walls; bank, how it leans into its bends. Rows of the mesh and the board's own questions share the same t, so the last answer is kept
let lastT, lastSeed, last = null;
export function byway(t) {
  if (t === lastT && seed === lastSeed) return last; lastT = t; lastSeed = seed; last = null;
  const g = gorgeAt(t); if (!g) return null; const q = t - g.from, o = away(g, q), c = (t + 12 < g.to && t - 12 > g.from ? (away(g, q + 12) + away(g, q - 12) - 2 * o) / 144 : 0) * g.sg + (centre(t + 12) + centre(t - 12) - 2 * centre(t)) / 144;
  return last = { g, q, sg: g.sg, o, x: centre(t) + g.sg * o, v: down(q), open: smooth(26, 54, o), bank: clamp(-c * 20, -.14, .14) };
}
export const wayX = t => byway(t)?.x ?? centre(t);
export const wayTurn = t => Math.atan((wayX(t + 1) - wayX(t - 1)) / 2);
// whichever middle you are nearer to: of the run, or of the other way down
export const mid = (x, t) => { const r = byway(t); return r && r.o > 16 && Math.abs(x - r.x) < Math.abs(x - centre(t)) ? r.x : centre(t); };
export const within = (x, t) => { const r = byway(t); return !!r && r.o > 16 && Math.abs(x - r.x) < FLOOR + 8 && Math.abs(x - r.x) < Math.abs(x - centre(t)); };
// how the middle of it is trodden: 1 on it, 0 off it
export const trodden = (x, t) => { const r = byway(t); return r && r.o > 3 ? (1 - smooth(4.6, 7.4, Math.abs(x - r.x))) * smooth(3, 9, r.o) : 0; };
// and how deep the snow lies on its banks, where no wind gets at it: no bare ground in there
export const drifted = (x, t) => { const r = byway(t); return r ? r.open * (1 - smooth(FLOOR + 3, FLOOR + 8, Math.abs(x - r.x))) : 0; };
// a jump across the whole of the floor, and no wall within reach of where it lets you down
export const leap = (x, t) => { const r = byway(t); if (!r) return 0; const d = r.q - LEAP; return d < -18 || d > 1.2 ? 0 : 2.3 * (d < 0 ? (1 + d / 18) ** 2 : 1 - d / 1.2) * (1 - smooth(5, 7.5, Math.abs(x - r.x))); };
// The walls, u metres from the middle of it: how much rock there is over the banks, and where its foot is
export const foot = (t, s) => 20.5 + 1.8 * noise(t / 23, 140 + s) + 1.1 * noise(t / 6.1, 150 + s);
export const rim = (t, s, r) => (s * r.sg < 0 ? 8.5 : 13) + 5 * noise(t / 47, 160 + s); // the one on the side of the run is lower, and still hides you
// the hill, with it cut out. d: how far x is to the right of the middle of the run
export function cut(y, x, t, d) {
  const r = byway(t); if (!r || d * r.sg < 3) return y; const u = x - r.x, a = Math.abs(u), e = smooth(0, 24, r.o), far = 24 + 54 * r.open; if (!e || a > far) return y;
  const s = Math.sign(u) || 1, b = base(t), rough = fbm(x / 9, t / 14, 3) * smooth(FLOOR - 4, FLOOR + 6, a);
  // the floor is a wide pipe: flat enough to rest on, and round enough to carve up either side of it
  const floor = b - r.v - .25 + 1.0 * smooth(1, 7, a) + clamp(u, -8, 8) * r.bank + .052 * Math.max(0, Math.min(a, FLOOR + 1) - 7) ** 2 * (.12 + .88 * r.open);
  let g = floor + rough * 1.2;
  if (r.open > 0 && a > FLOOR) { const f = foot(t, s) + .8 * Math.abs(noise(t / 2.4, 17)), tall = Math.max(0, b + rim(t, s, r) - floor) * r.open; g += tall * (.46 * smooth(f, f + 2.4, a) + .30 * smooth(f + 3.2, f + 5.2, a) + .24 * smooth(f + 7.5, f + 9.5, a)) - Math.max(0, a - 33) * .42 + rough * 2; }
  const wide = 9 + 31 * r.open; return y + (g - y) * smooth(3.5, 11, d * r.sg) * e * (1 - smooth(wide, far, a)) + leap(x, t);
}
// the ice along the floor: off to one side, so that you can leave it alone
export function slab(t, x) { const r = byway(t); if (!r || r.q < ICE.from || r.q > ICE.to) return null; const o = r.sg * r.o + ICE.off * r.sg; if (x !== undefined && Math.abs(x - centre(t) - o) > 12) return null; return { from: r.g.from + ICE.from, to: r.g.from + ICE.to, off: o, ice: true }; }
