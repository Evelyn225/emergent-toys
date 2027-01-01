// Paradise Plaza, on paper: how wide it is, what is over your head and under it, which shops there were, and every light that is still on.
// x is across from the middle of the mall, y up from the floor and q metres in from the doors. The floor goes down with the mountain and
// everything stands on it, so y is measured from wherever the floor is. Nothing here draws anything: what does is plaza-parts.js, and what
// works the light out is plaza-light.js, and both of them go by this.
import { PLAZA } from './path.js';
import { hash2, clamp } from './util.js';

export const BAY = 32, BAYS = PLAZA / BAY, WALL = 21.4; // the shops are behind this
export const ATRIUM = [224, 448], GARAGE = [448, 576], TANKS = [576, 672], OPEN = 672, TERRACE = [672, 736];
// how high the building is over the middle and the sides, and how far out the glass in the roof goes. None: the roof is solid, or there isn't one
export function roofAt(q) {
  if (q < ATRIUM[0]) return { side: 20, ridge: 25, glass: 11 };
  if (q < ATRIUM[1]) return { side: 41, ridge: 46, glass: 11 };
  if (q < GARAGE[0] + BAY) return { side: 15.5, ridge: 15.5, glass: 0 }; // room to come off the floor above and jump
  if (q < GARAGE[1]) return { side: 11.5, ridge: 11.5, glass: 0 };
  if (q < TANKS[1]) return { side: 19.6, ridge: 19.6, glass: 0 };
  return null;
}
// the floors over the shops: how high each is, and how far in from the middle its edge comes
export function galleries(q) {
  const n = q < ATRIUM[0] ? 2 : q < ATRIUM[1] ? 5 : q < GARAGE[1] ? 0 : q < TANKS[1] ? 0 : 0;
  return Array.from({ length: n }, (_, i) => ({ y: 7 * (i + 1), edge: n === 5 ? 14.5 - .8 * i : 16 }));
}
// what you can ride on over the floor. Each goes evenly from y0 at q0 to y1 at q1
export const DECKS = [
  { x0: -14.5, x1: -4, q0: 160, q1: 224, y0: -.2, y1: 7, ramp: 1, c: 0 },
  { x0: -14.5, x1: -4, q0: 224, q1: 448, y0: 7, y1: 7, c: 0 },
  { x0: -14.5, x1: -4, q0: 448, q1: 512, y0: 7, y1: -.2, ramp: 1, c: 0 },
  { x0: 4, x1: 14.5, q0: 576, q1: 672, y0: -.2, y1: 8.8, ramp: 1, c: 1 },
  { x0: 4, x1: 14.5, q0: 672, q1: 736, y0: 8.8, y1: 8.8, c: 1 },
];
export const deckY = (d, q) => d.y0 + (d.y1 - d.y0) * (q - d.q0) / (d.q1 - d.q0);
// the highest thing to stand on at x, q that isn't over y
export function floorAt(x, q, y) {
  let best = 0;
  for (const d of DECKS) if (x > d.x0 && x < d.x1 && q > d.q0 && q < d.q1) { const h = deckY(d, q); if (h > best && h < y) best = h; }
  if (Math.abs(x) < 22 && q > 0 && q < OPEN) for (const g of galleries(q)) if (Math.abs(x) > g.edge && g.y < y) best = Math.max(best, g.y);
  return best;
}

export const PINK = [1, .16, .50], AQUA = [.16, .92, .92], PEACH = [1, .46, .20], LILAC = [.58, .34, 1], TUBE = [.80, .94, 1], LIME = [.50, 1, .42], GOLD = [1, .76, .30];
const HUES = [PINK, AQUA, PEACH, LILAC, PINK, GOLD, AQUA, LIME];
const NAMES = ['LUNA SHOES', 'VIDEO DREAM', 'BIJOU', 'CLOUD NINE', 'STARDUST', 'MOON PETS', 'FLORA', 'TEENY TOYS', 'PIXEL', 'ANGEL HAIR', 'KISS PHOTO', 'SOFT SERVE', 'NIGHT SWIM', 'PEARL', 'HONEY', 'ORBIT',
  'VELVET', 'SATELLITE', 'DOLLY', 'MIRAGE', 'LAGOON', 'ECHO', 'PAPER MOON', 'TWINKLE', 'SUGAR', 'COMET', 'DAYDREAM', 'OASIS'];
export const h = (n, k) => hash2(n * 7 + 1937, 5300 + k);
// The shops: sixteen metres each, both sides. What became of each one: still lit, dark with its things in the window, shuttered or boarded up
export function shop(index, side, i) {
  const id = index * 4 + (side > 0 ? 2 : 0) + i, a = h(id, 1);
  const was = a < .30 ? 'lit' : a < .62 ? 'dark' : a < .84 ? 'shut' : 'board', hue = HUES[Math.floor(h(id, 2) * HUES.length)];
  return { id, q: index * BAY + 8 + i * 16, side, was, hue, name: NAMES[id % NAMES.length], on: was === 'lit' || h(id, 3) < .42, dead: Math.floor(h(id, 4) * 12), flip: h(id, 5) < .5 };
}
export const shops = index => index * BAY >= GARAGE[0] && index * BAY < TANKS[1] || index >= BAYS - 1 ? [] : [-1, 1].flatMap(s => [0, 1].map(i => shop(index, s, i)));

// The big signs. size is how tall the letters are; dead ones have gone out. face: 1 looks back up at you, which is the way you come from
export const SIGNS = [
  { text: 'PARADISE PLAZA', x: 0, y: 13.9, q: -3.1, size: 3.3, c: PINK, dead: [3, 11] },
  { text: 'FOOD COURT', x: 0, y: 11.4, q: 74, size: 2.0, c: GOLD, dead: [2, 7], hang: 19.5 },
  { text: 'PARADISE', x: 0, y: 19.5, q: 236, size: 3.0, c: PEACH, dead: [5], hang: 41 },
  { text: 'PARKING', x: 6, y: 10.6, q: 453, size: 1.7, c: PEACH, dead: [2], hang: 15.5 },
  { text: 'AQUARIUM', x: -4, y: 13.2, q: 581, size: 2.1, c: AQUA, dead: [3], hang: 19.5 },
  { text: 'THANK YOU', x: -15.5, y: 12.6, q: 716, size: 1.9, c: PINK, dead: [1, 6], legs: 1 },
  { text: 'EXIT', x: -17, y: 11, q: PLAZA - 3, size: 2.6, c: PEACH, dead: [1] },
];
export const letters = .78; // how wide a letter is, for each metre it is tall
// Everything that gives light: a length of it lx across and lq along, what colour, and how strong
export function lamps() {
  const l = [], add = (x, y, q, c, k, lx = 0, lq = 0) => l.push({ x, y, q, c, k, lx, lq });
  for (const s of SIGNS) add(s.x, s.y, s.q - .6, s.c, 1.5 * s.size, s.text.length * s.size * letters * .8, 0);
  for (let n = 0; n < BAYS; n++) {
    for (const s of shops(n)) {
      if (s.on) add(s.side * 19.9, 5.55, s.q, s.hue, 1.5, 0, 6);
      if (s.was === 'lit') add(s.side * 20, 2.3, s.q, s.hue.map((v, i) => v * .5 + [.5, .42, .36][i]), 2.5, 0, 9);
      if (s.was === 'dark' && h(s.id, 6) < .5) add(s.side * 20.6, 2.6, s.q, TUBE, .5, 0, 5);
    }
    const q = n * BAY + 16;
    for (const g of galleries(q)) for (const a of [-1, 1]) for (let k = 0; k < 2; k++) if (h(n * 20 + g.y + k + (a > 0 ? 9 : 0), 7) < .5) add(a * (g.edge + .1), g.y - .5, q - 8 + 16 * k, strip(n, g.y, a, k), .9, 0, 13);
    if (q > ATRIUM[0] && q < ATRIUM[1]) for (const y of [5.9, 12.9]) for (let k = 0; k < 2; k++) for (const a of [-1, 1]) if (h(n * 13 + y * 3 + k + a, 10) < .7) add(a * 15.5, y, n * BAY + 8 + 16 * k, [1, .93, .84], 1.05, 5, 0); // what is left of the ceiling lights
    if (q > GARAGE[0] && q < GARAGE[1]) for (const a of [-1, 1]) for (let k = 0; k < 4; k++) if (tube(n, a, k)) add(a * 6.5, roofAt(q).side - .9, n * BAY + 4 + 8 * k, [.86, 1, .78], 2.7, 6, 0);
    if (q > TANKS[0] && q < TANKS[1]) for (const a of [-1, 1]) for (let k = 0; k < 2; k++) add(a * 17.6, 5.4, n * BAY + 8 + 16 * k, [.07, .58, .74], 1.5, 0, 13);
  }
  for (const d of DECKS) if (d.ramp) for (let q = d.q0 + 8; q < d.q1; q += 16) for (const x of [d.x0, d.x1]) add(x, deckY(d, q) + .5, q, d.c ? AQUA : PINK, .55, 0, 14);
  for (const o of [[8, 2.6, 336, AQUA, 3.2], [10, 5.4, 272, PEACH, 3.4], [0, 27, 336, PINK, 9], [0, 14, 336, PINK, 4], [0, 16, 436, PEACH, 2.4], [0, 20, 48, PINK, 2], [0, 15, 112, PINK, 2], [0, 14, 176, PINK, 2.4]]) add(...o);
  for (const a of [-1, 1]) add(a * 16, 4.6, -1.6, AQUA, 3, 2, 0);
  return l;
}
// under the edge of each floor there runs a tube, and about half of them still work
export const strip = (n, y, a, k) => h(n * 31 + y + k + (a > 0 ? 3 : 0), 8) < .55 ? PINK : AQUA;
export const stripOn = (n, y, a, k) => h(n * 20 + y + k + (a > 0 ? 9 : 0), 7) < .5;
export const tube = (n, a, k) => h(n * 9 + k + (a > 0 ? 4 : 0), 9) < .62 && !(n === 14 && a < 0);

// The glass in the roof: panes this big, each its own colour. The shader has the same sum in it (paneOf in plaza-light.js), so that
// what lies on the floor is what is over it
export const PANE = [2.75, 8 / 3];
export function pane(i, j) { // 0 to 1, by whole numbers, the same on any card
  let n = Math.imul(i + 64, 374761393) + Math.imul(j + 64, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) & 65535) / 65535;
}
export const GONE = .15, UNDER = .80; // below this there is no glass left, and above this there is snow lying on it
export const clear = v => v < GONE ? 1 : v > UNDER ? .10 : .55;
// how much of the sky gets in at the roof there: the middle is glass, the sides are not
export function open(x, q) {
  const r = roofAt(clamp(q, 0, 767)); if (!r) return 1; if (Math.abs(x) > r.glass || q < 0) return q < 0 ? 1 : 0;
  return clear(pane(Math.floor(x / PANE[0]), Math.floor(q / PANE[1])));
}

// ---- the ways in that aren't the doors. Both start beside the run, climb more gently than the mountain falls, so that you never lose way on them, and come round to
// the right by themselves. One goes up on to the roof, where the glass doesn't hold you; the other is a footbridge with a window across each end of it
export const TOP = 21.1, OUTER = 25.5, EAVES = 224; // the roof of the arcade: how high, how far out, and where the tall part of the building begins
const bend = (q, a, b, k) => q <= a ? 0 : q >= b ? k * (b - a) / 2 + k * (q - b) : k * (q - a) ** 2 / (2 * (b - a)); // straight on, then turning, then straight on again
const climb = (q, a, b, y0, y1, soft = 14) => { const s = (y1 - y0) / (b - a - soft / 2), l = b - soft; return q >= b ? y1 : q <= l ? y0 + s * (q - a) : y1 - s * (b - q) ** 2 / (2 * soft); }; // evenly, and levelling out at the top
export const WAYS = {
  roof: { from: -70, to: 118, half: 4.5, clip: -OUTER, x: q => -35.5 + bend(q, 56, 86, .34), y: q => climb(q, -70, 74, -2.2, TOP), left: 117, right: 86.5 },
  bridge: { from: 211, to: 348, half: 4.2, clip: -WALL, x: q => -36 + bend(q, 277, 301, .32), y: q => climb(q, 211, 276, -2.2, 7, 12), left: 348, right: 320, shut: 277, over: 11.6 }, // shut: where it gets a roof
};
export const edges = (w, q) => { const m = w.x(q), s = w.x(q + .5) - w.x(q - .5), h_ = w.half * Math.hypot(1, s); return [Math.min(m - h_, w.clip), Math.min(m + h_, w.clip)]; }; // its two sides there
export const HOLE = { outer: [304, 340], inner: [320, 348], y0: 7, y1: 11.6 }; // what is knocked through for the bridge, in the two skins of the wall
// the roof of the arcade at x: flat at the sides, and the glass
export const glassY = x => TOP + (25 - TOP) * (1 - Math.min(11, Math.abs(x)) / 11);
// what there is to stand on out there, under y, or null
export function outAt(x, q, y) {
  let best = null; for (const w of Object.values(WAYS)) if (q > w.from && q < w.to) { const [a, b] = edges(w, q), v = w.y(q); if (x > a && x < b && v < y && (best === null || v > best)) best = v; }
  if (q > 0 && q < EAVES && Math.abs(x) < OUTER && Math.abs(x) > 11 && TOP < y) best = TOP; return best;
}
