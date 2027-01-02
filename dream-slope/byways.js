// Other ways down. Each leaves the run, goes somewhere the run doesn't, and comes back to it further on. Plain functions of position,
// like the rest of the mountain (path.js), which asks here what to cut out of itself. gorge.js and ledge.js draw what stands in them
import { centre, trunk, base, lean, nave, tram, plazaAt, streetAt, crossing, seed, ZONE, CELL } from './path.js';
import { clamp, smooth, noise, fbm, hash2 } from './util.js';
import { snowed } from './forms.js';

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
// The ledge: up along the top of a cliff, with the run at the foot of it, and then off the end of it and back down. UP: how high; EDGE: how far from the
// middle of it the drop is; AT: the two places in a stretch where there is room for one. KICKS: the jumps, and how high; PIT: what the first is over;
// RUIN: what is left of a cloister, how far along it every window of it is; TOWER: the old light; BRINK: the rail along the very edge
export const LEDGE = { LONG: 770, OUT: 40, UP: 20, EDGE: 6.8, AT: [620, 1580], SHARE: [.34, .84], KICKS: [[378, 1.6], [588, 2.5]], PIT: 379, RUIN: [214, 232, 250, 268, 286, 304, 322], TOWER: 434, BRINK: { from: 456, to: 540, off: -5.5 } };
let shelves = new Map(), shelvesFor = -1;
export function ledgeAt(t, by = 0) {
  const n = Math.floor((t + by) / ZONE); if (n < 0) return null; if (shelvesFor !== seed) { shelvesFor = seed; shelves.clear(); }
  let g = shelves.get(n); if (g === undefined) { if (shelves.size > 60) shelves.clear(); shelves.set(n, g = shelf(n)); } return g && t >= g.from - by && t <= g.to + by ? g : null;
}
function shelf(n) { // never straight after a gorge as often as not
  const key = n + seed * 101, gorge = gorgeAt(n * ZONE + AT + 300); if (n < 1 && !gorge && hash2(key, 351) < .5 || hash2(key, 352) > LEDGE.SHARE[gorge ? 0 : 1]) return null;
  for (const at of hash2(key, 353) < .5 ? LEDGE.AT : [...LEDGE.AT].reverse()) { const from = n * ZONE + at, to = from + LEDGE.LONG; if (gorge && from < gorge.to + 40) continue;
    const train = tram(from) || tram(from + 385) || tram(to), mall = plazaAt(from + 385, 560); if (train && mall) continue; let bad = false;
    for (let t = from - 40; t <= to && !bad; t += 15) { const q = nave(t); bad = !!(q && t > q.from - 165 && t < q.to + 180 || streetAt(t, 70) || crossing(t, 95)); } if (bad) continue;
    return { n, from, to, sg: train ? 1 : mall ? -1 : [200, 260, 320, 380, 440, 500, 560].reduce((n, q) => n + lean(from + q), -5) > 0 ? 1 : -1 /* on the left, as the gorge is, unless the hill is a good deal higher on the right */, phase: hash2(key, 355) * 6.2832, high: true }; } return null;
}
export const wayAt = (t, by = 0) => gorgeAt(t, by) || ledgeAt(t, by);
// dead straight where you are in the air over the jump, though the run bends
const over = (g, q) => { if (q < 300 || q > 470) return 0; const a = trunk(g.from + 340), b = trunk(g.from + 430); return g.sg * (a + (b - a) * (q - 340) / 90 - trunk(g.from + q)) * smooth(300, 345, q) * (1 - smooth(425, 470, q)); };
const beside = (g, q) => LEDGE.OUT * smooth(0, 135, q) * (1 - smooth(628, LEDGE.LONG, q)) + 3.5 * Math.sin(q / 41 + g.phase) * smooth(110, 200, q) * (1 - smooth(500, 575, q)) * (1 - .9 * smooth(270, 340, q) * (1 - smooth(440, 500, q))) + over(g, q)
const above = q => LEDGE.UP * smooth(36, 400, q) * (1 - smooth(594, 704, q));
const away = (g, q) => { const s = smooth(0, 240, Math.min(q, LONG - q)); return s * (OUT + 9 * Math.sin(q / TURN + g.phase)); };
const down = q => DEEP * smooth(90, 360, q) * (1 - smooth(470, 860, q));
// What it is like at t: q, how far in; o, how far from the middle of the run; x; v, how far below; open, from 0 where it is only a way through the
// trees to 1 where it has walls; bank, how it leans into its bends. Rows of the mesh and the board's own questions share the same t, so the last answer is kept
let lastT, lastSeed, last = null;
export function byway(t) {
  if (t === lastT && seed === lastSeed) return last; lastT = t; lastSeed = seed; last = null;
  const g = wayAt(t); if (!g) return null; const out = g.high ? beside : away, q = t - g.from, k = out(g, q), o = k - g.sg * (centre(t) - trunk(t)), c = (t + 12 < g.to && t - 12 > g.from ? (out(g, q + 12) + out(g, q - 12) - 2 * k) / 144 : 0) * g.sg + (trunk(t + 12) + trunk(t - 12) - 2 * trunk(t)) / 144;
  return last = { g, q, sg: g.sg, o, x: centre(t) + g.sg * o, high: !!g.high, v: g.high ? -above(q) : down(q), open: g.high ? 0 : smooth(26, 54, o), bank: clamp(-c * 20, -.14, .14) };
}
export const wayX = t => byway(t)?.x ?? centre(t);
export const wayTurn = t => Math.atan((wayX(t + 1) - wayX(t - 1)) / 2);
// which of the two you are on. Under the ledge, against the cliff, you are on the run
export const within = (x, t) => { const r = byway(t); if (!r || r.o <= 16) return false; const u = (x - r.x) * r.sg; return r.high ? u > -LEDGE.EDGE - 1.4 && u < 26 : Math.abs(u) < FLOOR + 8 && Math.abs(u) < Math.abs(x - centre(t)); };
export const mid = (x, t) => { const r = byway(t); return r && r.o > 16 && (r.high ? within(x, t) : Math.abs(x - r.x) < Math.abs(x - centre(t))) ? r.x : centre(t); };
// how the middle of it is trodden: 1 on it, 0 off it
export const trodden = (x, t) => { const r = byway(t); return r && r.o > 3 ? (1 - smooth(4.6, 7.4, Math.abs(x - r.x))) * smooth(3, 9, r.o) : 0; };
// and how deep the snow lies on its banks, where no wind gets at it: no bare ground in there, nor along the ledge
export const drifted = (x, t) => { const r = byway(t); return !r ? snowed(x, t) : r ? r.high ? smooth(2, 10, r.o) * (1 - smooth(8, 11, Math.abs(x - r.x))) : r.open * (1 - smooth(FLOOR + 3, FLOOR + 8, Math.abs(x - r.x))) : 0; };
// a jump across the whole of the floor, and no wall within reach of where it lets you down
export const leap = (x, t) => { const r = byway(t); if (!r) return 0; if (r.high) { for (const [at, H] of LEDGE.KICKS) { const d = r.q - at; if (d > -18 && d < 1.2) return H * (d < 0 ? (1 + d / 18) ** 2 : 1 - d / 1.2) * (1 - smooth(5, 7, Math.abs(x - r.x))); } return 0; } const d = r.q - LEAP; return d < -18 || d > 1.2 ? 0 : 2.3 * (d < 0 ? (1 + d / 18) ** 2 : 1 - d / 1.2) * (1 - smooth(5, 7.5, Math.abs(x - r.x))); };
// The walls, u metres from the middle of it: how much rock there is over the banks, and where its foot is
export const foot = (t, s) => 20.5 + 1.8 * noise(t / 23, 140 + s) + 1.1 * noise(t / 6.1, 150 + s);
export const rim = (t, s, r) => (s * r.sg < 0 ? 8.5 : 13) + 5 * noise(t / 47, 160 + s); // the one on the side of the run is lower, and still hides you
// the hill, with it cut out. d: how far x is to the right of the middle of the run
export function cut(y, x, t, d) {
  const r = byway(t); if (!r || d * r.sg < 3) return y; if (r.high) return raise(y, x, t, d, r); const u = x - r.x, a = Math.abs(u), e = smooth(0, 24, r.o), far = 24 + 54 * r.open; if (!e || a > far) return y;
  const s = Math.sign(u) || 1, b = base(t), rough = fbm(x / 9, t / 14, 3) * smooth(FLOOR - 4, FLOOR + 6, a);
  // the floor is a wide pipe: flat enough to rest on, and round enough to carve up either side of it
  const floor = b - r.v - .25 + 1.0 * smooth(1, 7, a) + clamp(u, -8, 8) * r.bank + .052 * Math.max(0, Math.min(a, FLOOR + 1) - 7) ** 2 * (.12 + .88 * r.open);
  let g = floor + rough * 1.2;
  if (r.open > 0 && a > FLOOR) { const f = foot(t, s) + .8 * Math.abs(noise(t / 2.4, 17)), tall = Math.max(0, b + rim(t, s, r) - floor) * r.open; g += tall * (.46 * smooth(f, f + 2.4, a) + .30 * smooth(f + 3.2, f + 5.2, a) + .24 * smooth(f + 7.5, f + 9.5, a)) - Math.max(0, a - 33) * .42 + rough * 2; }
  const wide = 9 + 31 * r.open; return y + (g - y) * smooth(3.5, 11, d * r.sg) * e * (1 - smooth(wide, far, a)) + leap(x, t);
}
// and the ledge. u is how far you are from the middle of it, away from the run. On the one side a lip and then the drop, straight down to where
// the crags stand; on the other a bank, high enough to keep you, and behind that whatever there is
export const brink = t => LEDGE.EDGE + .5 * noise(t / 9, 171), DROP = 3.6;
export const crest = (r, t) => 2.5 + 7 * smooth(-.5, .8, noise(t / 52, 172)) * (1 - smooth(186, 204, r.q) * (1 - smooth(340, 372, r.q)));
function raise(y, x, t, d, r) {
  const u = (x - r.x) * r.sg, e = smooth(0, 24, r.o), b = base(t), a = d * r.sg, v = -r.v, up = smooth(0, LEDGE.UP, v); if (!e || u > 56) return y;
  const low = Math.min(y, b + .16 * Math.max(0, a - 4) + .9 * noise(x / 11, t / 13)); y += (low - y) * e * smooth(6, 12, a) * (1 - smooth(-4, 10, u)); // the cliff there was is not there now
  const k = -brink(t) - u, rail = smooth(LEDGE.BRINK.from - 12, LEDGE.BRINK.from, r.q) * (1 - smooth(LEDGE.BRINK.to, LEDGE.BRINK.to + 12, r.q));
  const top = b + v - .25 + .45 * smooth(1, 6, Math.abs(u)) + clamp(x - r.x, -7, 7) * r.bank + (.75 - .6 * rail) * up * smooth(3.4, 6.2, -u) + crest(r, t) * (.25 + .75 * up) * smooth(7, 19, u) + fbm(x / 9, t / 14, 3) * 1.1 * smooth(8, 20, u) - pit(r.q);
  const at = k <= 0 ? 1 : 1 - smooth(0, DROP, k), g = k > 0 ? y + Math.max(0, top - y) * at + Math.min(0, top - y) * at : y + (top - y) * (1 - smooth(21, 50, u));
  return y + (g - y) * smooth(3.5, 11, a) * e + leap(x, t);
}
const pit = q => { const z = q - LEDGE.PIT; return z < 0 || z > 40 ? 0 : 4.6 * smooth(0, 3, z) * (1 - smooth(11, 38, z)); };
// what there is to run into up there, as [how far along, how far out, half its width, half its depth, height]
export const stones = () => [...LEDGE.RUIN.flatMap((q, i) => [[q, 9.6, 4.5, .55, i % 3 === 2 ? 4.5 : 10], ...(i % 2 ? [] : [[q - 9, -7.5, .7, .7, 8]])]), [LEDGE.TOWER, 20, 4, 4, 22]];
// the ice along the floor: off to one side, so that you can leave it alone
export function slab(t, x) { const r = byway(t); if (r?.high) { const B = LEDGE.BRINK; if (r.q < B.from || r.q > B.to) return null; const o = r.sg * (r.o + B.off); return x !== undefined && Math.abs(x - centre(t) - o) > 9 ? null : { from: r.g.from + B.from, to: r.g.from + B.to, off: o, ice: true }; } if (!r || r.q < ICE.from || r.q > ICE.to) return null; const o = r.sg * r.o + ICE.off * r.sg; if (x !== undefined && Math.abs(x - centre(t) - o) > 12) return null; return { from: r.g.from + ICE.from, to: r.g.from + ICE.to, off: o, ice: true }; }
