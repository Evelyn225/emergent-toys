// Cathedrals. One stands on some lengths of beam and hangs from others; its spire is also the seed of a fractal.
import * as THREE from './three.module.min.js';
import { rng } from './util.js';
import { L } from './textures.js';

const STONE = [[.95, .87, .74], [.36, .37, .46], [1, .97, .95]], LEAD = [[.36, .56, .52], [.24, .25, .36], [.62, .88, .88]], WALL = [L.masonry, L.masonry, L.concrete];

// a flat-sided spike, with its faces square to the walls below
export function spike(b, x, z, r, y0, y1, n, layer, tint, r1 = 0, snow = .16) {
  const at = (i, q, y) => { const a = (i + .5) / n * 6.28318; return [x + Math.cos(a) * q, y, z + Math.sin(a) * q]; };
  for (let i = 0; i < n; i++) r1 ? b.quad(at(i + 1, r, y0), at(i, r, y0), at(i, r1, y1), at(i + 1, r1, y1), layer, tint, { snow }) : b.tri(at(i + 1, r, y0), at(i, r, y0), [x, y1, z], layer, tint, { snow });
}
export function pinnacle(b, x, z, s, y0, y1, w, lod) {
  const m = y0 + (y1 - y0) * .42; b.box(x - s, x + s, y0, m, z - s, z + s, WALL[w], STONE[w], { faces: 'lrkf', raw: 1 });
  if (lod < 1) b.box(x - s * 1.35, x + s * 1.35, m - s * .3, m + s * .15, z - s * 1.35, z + s * 1.35, L.concrete, STONE[w], { faces: 'lrkftb', raw: 1 });
  spike(b, x, z, s * 1.5, m, y1, 4, L.concrete, STONE[w]);
}
// an eight-sided spire with leaves climbing its edges
export function spire(b, x, z, r, y0, y1, w, lod) {
  spike(b, x, z, r, y0, y1, lod > 2 ? 4 : 8, L.slate, LEAD[w]);
  if (lod < 1) for (let i = 0; i < 8; i += 1) for (let k = 1; k < 9; k++) { const f = k / 10, a = (i + .5) / 8 * 6.28318, q = r * (1 - f) + .12, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, y = y0 + (y1 - y0) * f, s = .26 * (1 - f * .5); spike(b, X, Z, s, y, y + s * 2.4, 4, L.concrete, STONE[w]); }
  if (lod < 2) { b.box(x - .09, x + .09, y1 - .5, y1 + 2.4, z - .09, z + .09, L.concrete, [.8, .65, .3], { raw: 1 }); b.box(x - .7, x + .7, y1 + 1.2, y1 + 1.4, z - .09, z + .09, L.concrete, [.8, .65, .3], { raw: 1 }); }
}

// about 30 m across, 52 long and 75 to the tips; the front looks along +z
export const FOOT = [17, 28];
export function cathedral(b, seed, w, lod) {
  const r = rng(seed), M = WALL[w], c = STONE[w], lead = LEAD[w], glow = w === 1 ? .8 : .25, tall = r.range(.94, 1.06); b.seed = seed % 255;
  const wall = (s, x, y0, y1, z0, z1, layer, u, v = 1) => { const o = { u, v, snow: 0, glow: layer > 23 ? glow : 0 }; s > 0 ? b.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], layer, c, o) : b.quad([-x, y0, z0], [-x, y0, z1], [-x, y1, z1], [-x, y1, z0], layer, c, o); };
  const front = (d, x0, x1, y0, y1, z, layer, u, v = 1) => { const o = { u, v, snow: 0, glow: layer > 23 ? glow : 0 }; d > 0 ? b.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], layer, c, o) : b.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], layer, c, o); };
  const roof = (s, x0, y0, x1, y1, z0, z1, t = lead) => s > 0 ? b.quad([x0, y0, z1], [x0, y0, z0], [x1, y1, z0], [x1, y1, z1], L.slate, t) : b.quad([-x0, y0, z0], [-x0, y0, z1], [-x1, y1, z1], [-x1, y1, z0], L.slate, t);
  const top = 72 * tall;
  // nave, aisles, transept
  for (const s of [-1, 1]) {
    wall(s, 5.2, lod > 3 ? 0 : 13, 26, -18, 18, L.lancet, 3); roof(s, 5.8, 25.6, 0, 37, -18.4, 18);
    if (lod < 4) { wall(s, 10.5, 0, 11, -18, 16, L.lancet, 3); roof(s, 11, 10.8, 5.2, 14, -18, 16); }
    front(s, -15, 15, 0, 25, s > 0 ? 0 : -8, L.lancet, 2.5); wall(s, 15, 0, 25, -8, 0, lod > 2 ? L.lancet : L.portal, lod > 2 ? .5 : 1);
    if (lod < 3) wall(s, 15.08, 13.5, 20.5, -7.5, -.5, L.rose, 1);
    const g = [[s * 15, 25, s > 0 ? 0 : -8], [s * 15, 25, s > 0 ? -8 : 0], [s * 15, 34, -4]]; b.tri(...g, M, c, { snow: 0 });
  }
  b.quad([-15.4, 24.7, .4], [15.4, 24.7, .4], [15.4, 34, -4], [-15.4, 34, -4], L.slate, lead); b.quad([15.4, 24.7, -8.4], [-15.4, 24.7, -8.4], [-15.4, 34, -4], [15.4, 34, -4], L.slate, lead);
  // the rounded east end
  const n = lod > 2 ? 5 : lod ? 8 : 14; b.lathe(0, -18, [[5.2, 0], [5.2, 23]], n, L.lancet, c, { rep: 2.5, snow: 0, glow }); b.lathe(0, -18, [[5.8, 23], [0, 32]], n, L.slate, lead);
  if (lod < 3) { b.lathe(0, -18, [[10.5, 0], [10.5, 10]], n, L.lancet, c, { rep: 5, snow: 0, glow }); b.lathe(0, -18, [[11, 10], [5.2, 13.4]], n, L.slate, lead); }
  // two towers and what is between them
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 3.8 : -12.2, x1 = x0 + 8.4, X = s * 8, h = 40;
    if (lod > 2) b.box(x0, x1, 0, h, 15.6, 24, L.lancet, c, { faces: 'lrkf' });
    else for (const [y0, y1] of [[0, 13], [13, 26], [26, h]]) {
      front(1, x0, x1, y0, y1, 24, y0 ? L.lancet : L.portal, y0 ? .5 : 1); front(-1, x0, x1, y0, y1, 15.6, L.lancet, .5);
      b.quad([x1, y0, 24], [x1, y0, 15.6], [x1, y1, 15.6], [x1, y1, 24], L.lancet, c, { u: .5, v: 1, snow: 0, glow }); b.quad([x0, y0, 15.6], [x0, y0, 24], [x0, y1, 24], [x0, y1, 15.6], L.lancet, c, { u: .5, v: 1, snow: 0, glow });
      if (lod < 2) b.box(x0 - .45, x1 + .45, y1 - .5, y1 + .35, 15.15, 24.45, L.concrete, c, { raw: 1, faces: 'lrtkfb' });
      if (lod < 2) for (const i of [x0, x1]) for (const j of [15.6, 24]) b.box(i - .8, i + .8, y0, y1 - y0 * .02, j - .8, j + .8, M, c, { raw: 1, faces: 'lrkf' });
    }
    if (lod < 3) for (const i of [x0 + .4, x1 - .4]) for (const j of [16, 23.6]) pinnacle(b, i, j, .75, h, h + 10, w, lod);
    if (lod < 3) spike(b, X, 19.8, 3.7, h, h + 7.5, 8, L.lancet, c, 3.5, 0);
    spire(b, X, 19.8, lod > 2 ? 5 : 3.9, lod > 2 ? h : h + 7.4, top - (s > 0 ? 0 : 3.5), w, lod);
  }
  front(1, -3.8, 3.8, 0, 12, 23, lod > 2 ? L.lancet : L.portal, lod > 2 ? .5 : 1); front(1, -3.8, 3.8, 12, 19.8, 23, L.rose, 1); front(1, -3.8, 3.8, 19.8, 28, 23, L.lancet, 1); b.tri([-4.4, 28, 23], [4.4, 28, 23], [0, 37, 23], M, c, { snow: 0 });
  if (lod < 2) { b.box(-3.8, 3.8, 11.6, 12.3, 22.6, 23.8, L.concrete, c, { raw: 1, faces: 'tfb' }); b.box(-3.8, 3.8, 19.6, 20.2, 22.6, 23.6, L.concrete, c, { raw: 1, faces: 'tfb' }); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) spike(b, s * (4.4 - i * .63), 23.1, .32, 28 + i * 1.29, 29.5 + i * 1.29, 4, L.concrete, c); }
  spire(b, 0, -4, lod > 2 ? 2 : 1.7, 33, 60 * tall, w, lod ? Math.max(lod, 1) : 0);
  // the legs: a pier for each bay, and a bridge of stone from it to the wall
  if (lod < 3) for (const s of [-1, 1]) for (const z of [-16, -11.5, 4, 8.2, 12.4]) {
    pinnacle(b, s * 13.6, z, .7, 0, 23, w, lod); const k = lod ? 1 : 5;
    for (const [ya, yb] of lod < 2 ? [[11.5, 17], [15.5, 22.5]] : [[14, 21]]) for (let i = 0; i < k; i++) {
      const at = u => [s * (13.3 - 8.1 * u), ya + (yb - ya) * u], lo = u => ya - 1 + (yb - ya) * (1 - Math.pow(1 - u, 2.2)) * .92, u = i / k, v = (i + 1) / k, [xa, y0] = at(u), [xb, y1] = at(v);
      b.quad([xa, y0, z + .4], [xb, y1, z + .4], [xb, y1, z - .4], [xa, y0, z - .4], L.concrete, c, { snow: .8 });
      for (const d of [.4, -.4]) b.quad([xa, Math.min(lo(u), y0 - .5), z + d], [xb, Math.min(lo(v), y1 - .5), z + d], [xb, y1, z + d], [xa, y0, z + d], M, c, { snow: 0 });
    }
  }
  if (lod < 1) for (const s of [-1, 1]) { for (let z = -17; z < 17; z += 1.5) if (z > .5 || z < -8.6) spike(b, s * 5.7, z, .24, 25.8, 27.2, 4, L.concrete, c); for (let z = -17.5; z < 18; z += 1.2) spike(b, 0, z, .2, 36.8, 38, 4, L.concrete, c); }
}

// the four sides of something square, each with +z pointing out
const Y = i => new THREE.Matrix4().makeRotationY(i * Math.PI / 2);
const round4 = (b, x, z, f) => { for (let i = 0; i < 4; i++) { b.push(new THREE.Matrix4().makeTranslation(x, 0, z).multiply(Y(i))); f(i); b.pop(); } };
const face = (b, x0, x1, y0, y1, z, layer, c, u = 1, v = 1, glow = 0) => b.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], layer, c, { u, v, snow: 0, glow });
const gild = [.86, .68, .30], cone = (b, x, z, r, y0, y1, w, lod, n = 8) => { spike(b, x, z, r, y0, y1, lod > 1 ? 4 : n, L.slate, LEAD[w]); if (lod < 1) b.box(x - .07, x + .07, y1 - .3, y1 + 1.5, z - .07, z + .07, L.concrete, gild, { raw: 1 }); };
// a clock tower: a tall square shaft, a clock on every side, an open belfry and a spire like a needle. q is half its width
export function clockTower(b, x, z, q, h, w, lod, c = STONE[w]) {
  const M = WALL[w], top = h + q * 6.6, glow = w === 1 ? .8 : .3, e = q * 1.14, m = h - q * 2.5, bell = h + q * 1.5;
  round4(b, x, z, () => { if (lod < 2 && m > 10) { const n = Math.max(1, Math.round(m / 13)); for (let i = 0; i < n; i++) face(b, -q, q, m * i / n, m * (i + 1) / n, q, L.lancet, c, .5, 1, glow); } else face(b, -q, q, 0, m, q, L.lancet, c, .5, Math.max(1, m / 13), glow);
    face(b, -e, e, m, h, e, M, c); face(b, -q * .98, q * .98, m + q * .28, m + q * 2.24, e + .12, L.clock, [1, 1, 1], 1, 1, 1); face(b, -q, q, h, bell, q, L.arcade, c, .5, .25);
    b.tri([-q * 1.05, bell, q + .05], [q * 1.05, bell, q + .05], [0, bell + q * 1.7, q * .55], M, c, { snow: 0 }); });
  b.box(x - e, x + e, h - .2, h + .25, z - e, z + e, L.concrete, c, { raw: 1, faces: 'lrkft' }); if (lod < 2) for (const y of [m, m * .5]) b.box(x - e - .2, x + e + .2, y - .35, y + .3, z - e - .2, z + e + .2, L.concrete, c, { raw: 1, faces: 'lrkftb' });
  if (lod < 3) for (const i of [-1, 1]) for (const j of [-1, 1]) { if (lod < 1) b.box(x + i * q - q * .16, x + i * q + q * .16, 0, m, z + j * q - q * .16, z + j * q + q * .16, M, c, { raw: 1, faces: 'lrkf' }); pinnacle(b, x + i * e * .92, z + j * e * .92, q * .15, h, h + q * 2.7, w, Math.max(lod, 1)); }
  spike(b, x, z, q * 1.42, bell, bell + q * 1.1, 4, L.slate, LEAD[w], q * .72); spire(b, x, z, q * .74, bell + q * 1.05, top, w, lod > 2 ? 3 : Math.max(lod, q > 4 ? 0 : 1)); return top;
}
// a guildhall under a very tall clock, as big as a cathedral
export function clockHall(b, seed, w, lod) {
  const c = STONE[w], lead = LEAD[w], glow = w === 1 ? .8 : .25, M = WALL[w]; b.seed = seed % 255;
  b.box(-13, 13, 0, 17, -26, 6, L.lancet, c, { faces: 'lrkf', glow }); for (const s of [-1, 1]) { const A = [s * 13.7, 16.8], B = [0, 33]; s > 0 ? b.quad([A[0], A[1], 6], [A[0], A[1], -26], [0, B[1], -26], [0, B[1], 6], L.slate, lead) : b.quad([A[0], A[1], -26], [A[0], A[1], 6], [0, B[1], 6], [0, B[1], -26], L.slate, lead); }
  b.tri([13, 17, -26], [-13, 17, -26], [0, 33, -26], M, c, { snow: 0 }); clockTower(b, 0, 13, 6.4, 34, w, lod);
  for (const s of [-1, 1]) for (const z of [-26, 6]) { b.lathe(s * 13, z, [[2.3, 0], [2.2, 23]], lod > 1 ? 5 : 10, L.masonry, c, { snow: 0 }); cone(b, s * 13, z, 2.9, 23, 35, w, lod); }
  for (const s of [-1, 1]) { b.box(s > 0 ? 6.4 : -15, s > 0 ? 15 : -6.4, 0, 12, 7, 20, L.stone, c, { faces: 'lrkf' }); b.quad([s > 0 ? 6 : -15.5, 11.8, 20.5], [s > 0 ? 15.5 : -6, 11.8, 20.5], [s > 0 ? 15.5 : -6, 19, 13.5], [s > 0 ? 6 : -15.5, 19, 13.5], L.slate, lead); b.quad([s > 0 ? 15.5 : -6, 11.8, 6.5], [s > 0 ? 6 : -15.5, 11.8, 6.5], [s > 0 ? 6 : -15.5, 19, 13.5], [s > 0 ? 15.5 : -6, 19, 13.5], L.slate, lead); }
  if (lod < 2) for (const s of [-1, 1]) for (let z = -21; z < 4; z += 6.2) { b.box(s * 13.6 - .6, s * 13.6 + .6, 0, 15, z - .5, z + .5, M, c, { raw: 1, faces: 'lrkf' }); spike(b, s * 13.6, z, .95, 15, 19.5, 4, L.concrete, c); const x = s * 9.6; b.box(x - 1.3, x + 1.3, 19, 24, z + 1.8, z + 4.2, L.shutters, c, { faces: 'lrkf' }); spike(b, x, z + 3, 2, 24, 29, 4, L.slate, lead); }
}
// a library: a long reading room, and a round one under a dome with books all the way up
export function library(b, seed, w, lod) {
  const c = STONE[w], lead = LEAD[w], n = lod > 2 ? 6 : lod ? 12 : 24, M = WALL[w]; b.seed = seed % 255;
  b.box(-15.5, 15.5, 0, 2.2, -27, 15, L.masonry, c, { faces: 'lrkft', raw: 1 }); b.lathe(0, 13, [[14, 0], [14, 2.2], [0, 2.21]], n, L.masonry, c);
  b.box(-10.5, 10.5, 2.2, 20, -25.5, 4, L.reading, c, { faces: 'lrkf' }); for (const s of [-1, 1]) { const o = s * 11.2; s > 0 ? b.quad([o, 19.8, 4], [o, 19.8, -26], [0, 29, -26], [0, 29, 4], L.slate, lead) : b.quad([o, 19.8, -26], [o, 19.8, 4], [0, 29, 4], [0, 29, -26], L.slate, lead); } b.tri([10.5, 20, -25.5], [-10.5, 20, -25.5], [0, 29, -25.5], M, c, { snow: 0 });
  // the round room: columns below, books above, ribs over it all
  b.lathe(0, 13, [[11.2, 2.2], [11.2, 15]], n, L.reading, c, { rep: 3, snow: 0 }); if (lod < 2) for (let i = 0, m = lod ? 10 : 18; i < m; i++) { const a = (i + .5) / m * 6.28318; b.lathe(Math.cos(a) * 12.9, 13 + Math.sin(a) * 12.9, [[.62, 2.2], [.5, 14.2]], lod ? 4 : 8, L.concrete, c, { snow: 0 }); } else b.lathe(0, 13, [[12.9, 2.2], [12.9, 15]], n, L.columns, c, { rep: 4, snow: 0 });
  b.lathe(0, 13, [[13.8, 14.2], [13.8, 16], [10.2, 16.6]], n, L.concrete, c); b.lathe(0, 13, [[10, 16.4], [10, 27]], n, L.reading, c, { rep: 2.5, snow: 0 }); b.lathe(0, 13, [[10.8, 27], [10.8, 28.2], [10.2, 28.4]], n, L.concrete, c);
  b.lathe(0, 13, lod > 1 ? [[10.2, 28.2], [7.6, 36], [2.2, 41]] : [[10.2, 28.2], [9.8, 31.6], [8.4, 35], [6, 38.2], [2.2, 41]], n, L.slate, lead); if (lod < 1) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28318, P = [[10.4, 28.2], [10, 31.6], [8.6, 35], [6.2, 38.2], [2.4, 41]]; for (let k = 0; k < 4; k++) { const at = ([r, y], d) => [Math.cos(a + d / r) * r, y, 13 + Math.sin(a + d / r) * r]; b.quad(at(P[k], .3), at(P[k], -.3), at(P[k + 1], -.3), at(P[k + 1], .3), L.concrete, gild, { snow: .1 }); } }
  b.lathe(0, 13, [[2.2, 41], [2.2, 46]], lod > 1 ? 5 : 10, L.arcade, c, { snow: 0 }); cone(b, 0, 13, 2.9, 46, 58, w, lod);
  for (const s of [-1, 1]) for (const z of [-24.5, 2]) { b.lathe(s * 12.2, z, [[2.1, 0], [2, 27]], lod > 1 ? 5 : 10, L.stone, c, { snow: 0 }); if (lod < 2) b.lathe(s * 12.2, z, [[2.1, 26], [2.6, 27.2], [2.6, 28]], 10, L.concrete, c); cone(b, s * 12.2, z, 2.8, 27.6, 43, w, lod); }
  if (lod < 2) { for (const s of [-1, 1]) for (let z = -20; z < 0; z += 5) { b.box(s * 11 - .6, s * 11 + .6, 2.2, 17.5, z - .45, z + .45, M, c, { raw: 1, faces: 'lrkf' }); spike(b, s * 11, z, .85, 17.5, 23, 4, L.concrete, c); } for (let i = 0; i < 5; i++) b.box(-5, 5, 0, 2.2 - i * .42, 26 + i * .5, 27 + i * .5, L.concrete, c, { raw: 1 }); }
}

// Older houses, one of a kind, on an ordinary plot. Which town it is in decides what sort
const PLASTIC = [[1, .62, .66], [.55, .82, .96], [1, .88, .48], [.68, .90, .66], [.80, .72, .98], [1, .98, .94]];
export function oldHouse(b, seed, T, w, x0, x1, z0, z1, h, lod) {
  const r = rng(seed + 11), W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, tint = r.pick(T.tint), rt = r.pick(T.roofTint), c = STONE[w], q = r(); b.seed = r.int(0, 255);
  const gable = (y, rh, layer, wall, wt, o = .7) => { b.quad([x1 + o, y, z1 + o], [x1 + o, y, z0], [cx, y + rh, z0], [cx, y + rh, z1 + o], layer, rt); b.quad([x0 - o, y, z0], [x0 - o, y, z1 + o], [cx, y + rh, z1 + o], [cx, y + rh, z0], layer, rt); b.tri([x0, y, z1], [x1, y, z1], [cx, y + rh, z1], wall, wt, { snow: 0 }); b.tri([x1, y, z0], [x0, y, z0], [cx, y + rh, z0], wall, wt, { snow: 0 }); };
  if (w && q < (w === 1 ? .34 : .28)) { // toy bricks, stacked by somebody in a hurry
    let y = 0, a = x0, e = x1, f = z0, g = z1; const k = lod > 1 ? 1 : r.int(2, 4); for (let i = 0; i < k; i++) { const t = r.pick(PLASTIC), H = h / k; b.box(a, e, y, y + H, f, g, L.plastic, t, { faces: 'lrkft', topSnow: i === k - 1 ? .7 : .2 }); y += H; if (lod < 1) for (let X = a + 1.5; X < e - .8; X += 3) for (let Z = f + 1.5; Z < g - .8; Z += 3) b.lathe(X, Z, [[.9, y], [.9, y + .6], [0, y + .61]], 6, L.concrete, t, { snow: .35 }); const s = r.range(.4, 1.6); a += s * r(); e -= s * r(); f += s * r(); g -= s * r() * .6; } return; }
  if (w === 1) { // a keep: roofs over roofs, each a little smaller, with the corners turned up
    const k = lod > 2 ? 2 : Math.max(2, Math.min(5, Math.round(h / 5.5))), H = h * 1.12 / k; for (let i = 0; i < k; i++) { const s = 1 - i * .15, X = W / 2 * s, Z = D / 2 * s, y = i * H, o = 1.5 * s + .4, up = .7, m = y + H * .72, X2 = W / 2 * (s - .15) * (i === k - 1 ? .12 : 1), Z2 = D / 2 * (s - .15) * (i === k - 1 ? .12 : 1), Y2 = y + H * (i === k - 1 ? 1.75 : 1.04); b.box(cx - X, cx + X, y, m + .2, cz - Z, cz + Z, i ? L.machiya : L.masonry, i ? [1, .97, .92] : [.8, .8, .82], { faces: 'lrkf', glow: i ? .3 : 0 });
      const P = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; for (let j = 0; j < 4; j++) { const [a, e] = P[j], [f, g] = P[(j + 1) % 4], mid = [cx + (a + f) / 2 * (X + o), m, cz + (e + g) / 2 * (Z + o)], A = [cx + a * (X + o), m + up, cz + e * (Z + o)], B = [cx + f * (X + o), m + up, cz + g * (Z + o)], A2 = [cx + a * X2, Y2, cz + e * Z2], B2 = [cx + f * X2, Y2, cz + g * Z2], M2 = [(A2[0] + B2[0]) / 2, Y2, (A2[2] + B2[2]) / 2]; if (lod > 1) b.quad(A, B, B2, A2, L.slate, rt); else { b.quad(A, mid, M2, A2, L.slate, rt); b.quad(mid, B, B2, M2, L.slate, rt); } } }
    if (lod < 1) for (const s of [-1, 1]) b.box(cx + s * W * .06 - .15, cx + s * W * .06 + .15, h * 1.12 + H * .7, h * 1.12 + H * .7 + 1.5, cz - .15, cz + .15, L.concrete, gild, { raw: 1 }); return; }
  const kind = w === 2 ? (q < .64 ? 'turret' : 'crow') : q < .30 ? 'tudor' : q < .55 ? 'turret' : q < .78 ? 'crow' : 'mansard';
  if (kind === 'tudor') { // each floor leans out over the one below
    const k = lod > 2 ? 1 : 3; for (let i = 0; i < k; i++) { const o = i * .55, y = h * i / k; b.box(x0, x1, y, h * (i + 1) / k, z0, z1 + o, i ? L.timber : L.arcade, i ? [1, .96, .88] : tint, { faces: 'lrkfb' }); if (lod < 1 && i) for (let X = x0 + .5; X < x1; X += 1.6) b.box(X, X + .3, y - .4, y, z1, z1 + o + .1, L.planks, [.42, .30, .22], { raw: 1 }); } const f = z1; z1 += k > 1 ? 1.1 : 0; gable(h, W * 1.02, L.roofTile, L.timber, [1, .96, .88], .8); z1 = f; if (lod < 1) b.box(cx + W * .2, cx + W * .2 + 1.3, h, h + W * 1.15, cz - 1, cz + .3, L.brick, [.8, .62, .52], { raw: 1 }); }
  if (kind === 'crow') { // a front that goes up in steps
    const f = w === 2 ? L.whiteArch : r() < .6 ? L.brick : L.stone, rh = W * .95; b.box(x0, x1, 0, h, z0, z1, f, tint, { faces: 'lrkf' }); gable(h, rh, w === 2 ? L.pool : L.slate, f, tint, .1); if (lod < 3) { const k = 5; for (let i = 0; i < k; i++) { const m = W / 2 * (1 - i / k), y = h + rh * (i + 1) / k + .7; b.box(cx - m, cx + m, i ? y - rh / k : h - .2, y, z1 - .3, z1 + .35, f, tint, { faces: 'lrkft', raw: 1, topSnow: 1 }); if (lod < 1) for (const s of i < k - 1 ? [-1, 1] : [0]) spike(b, cx + s * (m - .3), z1, .4, y, y + 1.6, 4, L.concrete, c); } } if (lod < 2) face(b, cx - W * .15, cx + W * .15, h + rh * .16, h + rh * .16 + W * .3, z1 + .42, r() < .5 ? L.clock : L.rose, [1, 1, 1], 1, 1, .7); }
  if (kind === 'turret') { // a town house with a witch's hat on the corner
    const f = w === 2 ? L.round : r.pick([L.stone, L.baroque, L.lancet]), s = r() < .5 ? -1 : 1, R = Math.min(W, D) * .27, X = s > 0 ? x1 - R * .6 : x0 + R * .6, n = lod ? 7 : 12, rl = w === 2 ? L.pool : L.slate; b.box(x0, x1, 0, h, z0, z1, f, tint, { faces: 'lrkf', glow: f === L.lancet ? .2 : 0 }); gable(h, W * .85, rl, f, tint); b.lathe(X, z1 - R * .4, [[R, h * .22], [R, h * 1.18]], n, f, tint, { snow: 0 }); if (lod < 2) b.lathe(X, z1 - R * .4, [[.2, h * .08], [R, h * .22]], n, L.concrete, c, { snow: 0 }); spike(b, X, z1 - R * .4, R * 1.35, h * 1.18, h * 1.18 + R * 5.2, lod > 1 ? 5 : 10, rl, rt); if (lod < 1) b.box(X - .06, X + .06, h * 1.18 + R * 5, h * 1.18 + R * 5.2 + 1.8, z1 - R * .4 - .06, z1 - R * .4 + .06, L.concrete, gild, { raw: 1 }); }
  if (kind === 'mansard') { // steep slate with windows in it, iron along the top
    b.box(x0, x1, 0, h, z0, z1, L.grand, tint, { faces: 'lrkf' }); b.box(x0 - .5, x1 + .5, h - .5, h + .2, z0 - .5, z1 + .5, L.concrete, T.trim, { faces: 'lrkftb', raw: 1 }); const i = Math.min(W, D) * .16, H = h + 6; round4(b, cx, cz, k => { const A = (k & 1 ? D : W) / 2, B = (k & 1 ? W : D) / 2; b.quad([-A, h + .2, B], [A, h + .2, B], [A - i, H, B - i], [-A + i, H, B - i], L.slate, rt, { snow: .3 }); }); b.box(x0 + i, x1 - i, H - .1, H, z0 + i, z1 - i, L.concrete, [.8, .8, .8], { faces: 't' });
    if (lod < 2) for (let k = 0, n = Math.max(2, Math.floor(W / 3.2)); k < n; k++) { const X = x0 + (k + .5) * W / n; b.box(X - .85, X + .85, h + .4, h + 3.4, z1 - 2.2, z1 - .1, L.shutters, T.trim, { faces: 'lrf' }); b.tri([X - 1.1, h + 3.4, z1], [X + 1.1, h + 3.4, z1], [X, h + 5, z1 - .2], L.concrete, T.trim, { snow: 0 }); } if (lod < 1) for (let X = x0 + i; X < x1 - i; X += .8) spike(b, X, z1 - i, .13, H, H + 1.2, 4, L.concrete, [.15, .15, .17]); }
}
