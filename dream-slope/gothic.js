// Cathedrals. One stands on some lengths of beam and hangs from others; its spire is also the seed of a fractal.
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
