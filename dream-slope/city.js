// The lattice's building blocks: 80 m lengths of beam with a town on all four sides. Roofs grow off the top and hang off
// the underside; the flanks are stacked street over street. Three towns, each at four levels of detail.
import * as THREE from './three.module.min.js';
import { Builder, rng, clamp } from './util.js';
import { L } from './textures.js';

const H = 40; // half a beam
const hex = s => [parseInt(s.slice(0, 2), 16) / 255, parseInt(s.slice(2, 4), 16) / 255, parseInt(s.slice(4, 6), 16) / 255];
const pal = s => s.split(' ').map(hex);
const TOWNS = [
  { walls: [L.shutters, L.shutters, L.timber, L.stone, L.grand, L.grand, L.brick, L.baroque], ground: L.arcade, base: L.masonry, roof: [L.roofTile, L.roofTile, L.roofTile, L.slate],
    tint: pal('fff6e4 f6d9a8 eec0a0 e3e6e6 d9a78c f7efd8 c7d3dc efe0c2 f3c98b dcb8a8 ffffff b9c8b4'), roofTint: pal('c4452f a8382a d05c3c 8f3328 b84a34 5c6470 4b5563'), trim: hex('f3eee0'), street: L.masonry },
  { walls: [L.danchi, L.danchi, L.danchi, L.office, L.tiled, L.tiled, L.corrugated, L.machiya], ground: L.shops, base: L.concrete, roof: [L.slate, L.concrete],
    tint: pal('eef0ea dfe3e0 d8d2c6 c8d2d6 e9dcc8 cdbfb6 b9c4c9 f0e6da'), roofTint: pal('4a5a70 39485c 5d6470 44606a'), trim: hex('c9cbc6'), street: L.concrete },
  { walls: [L.whiteArch, L.whiteArch, L.round, L.doors, L.columns, L.whiteArch], ground: L.arcade, base: L.pool, roof: [L.pool, L.concrete],
    tint: pal('ffffff fff4ee ffe6df f4efff fffaf0 ffeed8'), roofTint: pal('9fe4e4 f6b8b0 ffd9c8 c8c4f0 fff2ea'), trim: hex('fffaf4'), street: L.pool },
];
const DARK = [.16, .17, .19], WOOD = [.55, .4, .3], GREEN = [.2, .33, .2];

function roof(b, x0, x1, z0, z1, y, rh, layer, tint, kind, wall, wt, lod) {
  const o = lod ? .15 : .7, X0 = x0 - o, X1 = x1 + o, Z0 = z0 - o, Z1 = z1 + o, alongX = x1 - x0 >= z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (kind === 'gable') {
    if (alongX) { b.quad([X0, y, Z1], [X1, y, Z1], [X1, y + rh, cz], [X0, y + rh, cz], layer, tint); b.quad([X1, y, Z0], [X0, y, Z0], [X0, y + rh, cz], [X1, y + rh, cz], layer, tint); b.tri([x1, y, z1], [x1, y, z0], [x1, y + rh, cz], wall, wt); b.tri([x0, y, z0], [x0, y, z1], [x0, y + rh, cz], wall, wt); }
    else { b.quad([X1, y, Z1], [X1, y, Z0], [cx, y + rh, Z0], [cx, y + rh, Z1], layer, tint); b.quad([X0, y, Z0], [X0, y, Z1], [cx, y + rh, Z1], [cx, y + rh, Z0], layer, tint); b.tri([x0, y, z1], [x1, y, z1], [cx, y + rh, z1], wall, wt); b.tri([x1, y, z0], [x0, y, z0], [cx, y + rh, z0], wall, wt); }
  } else { // hip: a ridge, or a point if square
    const k = alongX ? Math.max(0, (x1 - x0 - (z1 - z0)) / 2) : 0, q = alongX ? 0 : Math.max(0, (z1 - z0 - (x1 - x0)) / 2), Y = y + rh, A = [cx - k, Y, cz + q], B = [cx + k, Y, cz + q], C = [cx + k, Y, cz - q], D = [cx - k, Y, cz - q];
    b.quad([X0, y, Z1], [X1, y, Z1], B, A, layer, tint); b.quad([X1, y, Z0], [X0, y, Z0], D, C, layer, tint); b.quad([X1, y, Z1], [X1, y, Z0], C, B, layer, tint); b.quad([X0, y, Z0], [X0, y, Z1], A, D, layer, tint);
  }
}

function house(b, r, T, w, x0, x1, z0, z1, h, lod) {
  const W = x1 - x0, D = z1 - z0, wall = r.pick(T.walls), tint = r.pick(T.tint), rl = r.pick(T.roof), rt = r.pick(T.roofTint), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.seed = r.int(0, 255);
  const gf = lod < 2 ? 4.2 : 0; if (gf) b.box(x0, x1, 0, gf, z0, z1, T.ground, w === 1 ? [1, 1, 1] : tint, { faces: 'lrkf', glow: w === 1 ? .6 : 0 });
  if (lod < 1) { b.box(x0 - .25, x1 + .25, gf - .25, gf + .15, z0 - .25, z1 + .25, L.concrete, T.trim, { faces: 'lrtkfb', raw: 1 }); }
  b.box(x0, x1, gf, h, z0, z1, wall, tint, { faces: 'lrkf' });
  if (lod < 2) b.box(x0 - .45, x1 + .45, h - .5, h + .1, z0 - .45, z1 + .45, L.concrete, T.trim, { faces: 'lrkfb', raw: 1 });
  const pitched = w === 0 ? r() < .92 : w === 1 ? r() < .22 : r() < .12;
  if (pitched) {
    const rh = Math.min(W, D) * r.range(.42, .75), kind = r() < .6 ? 'gable' : 'hip'; roof(b, x0, x1, z0, z1, h, rh, rl === L.pool || rl === L.concrete ? L.roofTile : rl, rt, kind, wall, tint, lod);
    if (lod < 2) {
      const n = r.int(1, 3); for (let i = 0; i < n; i++) { const x = r.range(x0 + 1, x1 - 1.5), z = cz + r.range(-1, 1) * D * .22, y = h + rh * .3, t = h + rh + r.range(.5, 1.8); b.box(x, x + 1.1, y, t, z, z + .8, L.brick, [.85, .7, .6], { raw: 1, topSnow: 1 }); if (lod < 1) for (const q of [.2, .65]) b.box(x + q, x + q + .25, t, t + .5, z + .25, z + .55, L.concrete, [.7, .4, .3], { raw: 1 }); }
      if (lod < 1 && W >= D && kind === 'gable') for (let i = 0, m = Math.floor(W / 4); i < m; i++) { const x = x0 + (i + .5) * W / m - .8, zz = z1 - D * .16, y = h + rh * .12; b.box(x, x + 1.6, y, y + 1.7, zz - 2, zz, L.shutters, tint, { faces: 'lrf' }); b.quad([x - .2, y + 1.7, zz + .15], [x + .8, y + 2.6, zz + .15], [x + .8, y + 2.6, zz - 2.6], [x - .2, y + 1.7, zz - 2.6], rl, rt, { snow: .8 }); b.quad([x + .8, y + 2.6, zz + .15], [x + 1.8, y + 1.7, zz + .15], [x + 1.8, y + 1.7, zz - 2.6], [x + .8, y + 2.6, zz - 2.6], rl, rt, { snow: .8 }); }
    }
  } else {
    const pool = w === 2 && r() < .6; b.box(x0, x1, h - .1, h, z0, z1, pool ? L.pool : L.concrete, pool ? [.7, 1, 1] : [.8, .82, .84], { faces: 't', topSnow: pool ? 0 : 1 });
    if (lod < 2) { // parapet, then what a flat roof collects
      for (const [a, c, d, e] of [[x0, x1, z1 - .3, z1], [x0, x1, z0, z0 + .3], [x0, x0 + .3, z0, z1], [x1 - .3, x1, z0, z1]]) b.box(a, c, h, h + 1, d, e, L.concrete, T.trim, { raw: 1 });
      if (w === 1) { const q = r.range(2, 3.4); b.box(cx - q, cx + 1, h, h + 2.8, cz - q, cz + 1, L.concrete, [.8, .8, .8], {}); if (r() < .5) b.lathe(cx + 2.4, cz + 1.6, [[1.3, h + 1.4], [1.3, h + 3.6], [0, h + 4]], 8, L.corrugated, [.75, .85, .9]); if (lod < 1) for (let i = 0; i < 4; i++) { const x = r.range(x0 + 1, x1 - 2), z = r.range(z0 + 1, z1 - 2); b.box(x, x + 1.1, h, h + 1, z, z + .7, L.concrete, [.7, .72, .72], { raw: 1 }); }
        if (lod < 1) { b.box(cx, cx + .1, h, h + 6, cz, cz + .1, L.concrete, DARK, { raw: 1 }); for (let i = 0; i < 4; i++) b.box(cx - 1.2, cx + 1.3, h + 4 + i * .45, h + 4.06 + i * .45, cz, cz + .06, L.concrete, DARK, { raw: 1, topSnow: 0 }); } }
    }
    if (w === 2 && r() < .4) b.lathe(cx, cz, [[Math.min(W, D) * .36, h], [Math.min(W, D) * .36, h + 3], [Math.min(W, D) * .33, h + 5], [Math.min(W, D) * .22, h + 7], [0, h + 8]], lod ? 8 : 16, L.concrete, r.pick(T.roofTint));
  }
  if (w === 1 && lod < 3) { // signs: stacked blades off the front, a billboard on top now and then
    const cell = q => ({ u0: (q % 4) / 4 + .004, v0: 1 - (Math.floor(q / 4) + 1) / 4 + .004, u: .242, v: .242, snow: 0, glow: 1 });
    if (r() < .75) { const x = r() < .5 ? x0 + .4 : x1 - 1.9, z = z1, top = h - 1, n = Math.min(lod > 1 ? 2 : 5, Math.floor((h - 6) / 2.1)); for (let i = 0; i < n; i++) { const y = top - i * 2.1 - 2, q = r.int(0, 15); b.quad([x, y, z + .3], [x, y, z + .3 + 1.9], [x, y + 1.9, z + 2.2], [x, y + 1.9, z + .3], L.signs, [1, 1, 1], cell(q)); b.quad([x + .3, y, z + 2.2], [x + .3, y, z + .3], [x + .3, y + 1.9, z + .3], [x + .3, y + 1.9, z + 2.2], L.signs, [1, 1, 1], cell(q)); } }
    if (r() < .28) { const s = Math.min(W, 8), y = h + 1.4; b.quad([cx - s / 2, y, z1 - .5], [cx + s / 2, y, z1 - .5], [cx + s / 2, y + s * .8, z1 - .5], [cx - s / 2, y + s * .8, z1 - .5], L.signs, [1, 1, 1], cell(r.int(0, 15))); if (lod < 1) for (let i = 0; i < 4; i++) { const x = cx - s / 2 + i * s / 3; b.box(x - .08, x + .08, h, y + s * .8, z1 - .8, z1 - .65, L.concrete, DARK, { raw: 1 }); } }
  }
}

function tower(b, r, T, w, x, z, s, h, lod) {
  const n = lod > 1 ? 6 : lod ? 8 : 14, tint = r.pick(T.tint), rt = r.pick(T.roofTint); b.seed = r.int(0, 255);
  if (w === 1) { // a steel mast with red and white bands, or a chimney
    b.lathe(x, z, [[s * .42, 0], [s * .3, h]], n, L.concrete, [.9, .88, .86], { snow: 0 }); for (let i = 1; i < 4; i++) b.lathe(x, z, [[s * .36, h * (.5 + i * .13)], [s * .35, h * (.55 + i * .13)]], n, L.concrete, [.85, .2, .16], { snow: 0 }); b.lathe(x, z, [[.5, h], [.1, h + 9]], 5, L.concrete, [.8, .2, .2], { glow: .4, snow: 0 }); return; }
  if (w === 2) { const p = []; for (let i = 0; i <= 3; i++) { const q = s * .5 * Math.pow(.72, i), y = h * (1 - Math.pow(.6, i)) / .784 * .9; p.push([q, y]); if (i < 3) p.push([q, h * (1 - Math.pow(.6, i + 1)) / .784 * .9]); } b.lathe(x, z, p, n, L.whiteArch, tint); const q = p[p.length - 1]; b.lathe(x, z, [[q[0], q[1]], [q[0] * .9, q[1] + 2.5], [q[0] * .5, q[1] + 4.4], [0, q[1] + 5]], n, L.concrete, rt); return; }
  if (r() < .5) { // round tower, with a belfry and a needle
    b.lathe(x, z, [[s * .5, 0], [s * .46, h * .8]], n, r.pick([L.stone, L.arcade, L.masonry]), tint); b.lathe(x, z, [[s * .56, h * .8], [s * .56, h * .8 + .9]], n, L.concrete, T.trim, { snow: 0 }); b.lathe(x, z, [[s * .42, h * .8], [s * .42, h]], n, L.arcade, tint); b.lathe(x, z, [[s * .6, h], [s * .34, h + s * .8], [s * .1, h + s * 2.1], [0, h + s * 2.8]], n, L.slate, r() < .5 ? [.35, .62, .56] : rt);
  } else { // a square church tower
    const q = s * .46; b.box(x - q, x + q, 0, h, z - q, z + q, L.stone, tint, { faces: 'lrkf' }); if (lod < 2) for (const y of [h * .35, h * .7, h]) b.box(x - q - .4, x + q + .4, y - .4, y + .3, z - q - .4, z + q + .4, L.concrete, T.trim, { raw: 1, faces: 'lrtkfb' });
    if (lod < 1) for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.lathe(x + i * q, z + j * q, [[.55, h], [.55, h + 1.6], [0, h + 4.4]], 6, L.slate, [.4, .5, .5]);
    b.lathe(x, z, [[q * 1.15, h], [q * .55, h + s * .7], [q * .16, h + s * 2.2], [0, h + s * 2.9]], lod > 1 ? 4 : 8, L.slate, r() < .5 ? [.33, .6, .53] : rt);
  }
}
function bush(b, x, y, z, s, lod) { b.lathe(x, z, [[s * .5, y], [s * .95, y + s * .5], [s, y + s], [s * .62, y + s * 1.6], [0, y + s * 1.9]], lod ? 5 : 8, L.concrete, GREEN, { snow: .45 }); }

// From more than a kilometre off: slabs with windows, a skyline and not much else
function distant(b, r, T, w, top) {
  if (top) { b.quad([-H, 0, H], [H, 0, H], [H, 0, -H], [-H, 0, -H], T.street, [.5, .5, .52], { snow: .7 });
    for (let i = 0; i < 9; i++) { const x = -H + (i % 3) * 26.6 + r() * 6, z = -H + Math.floor(i / 3) * 26.6 + r() * 5, W = r.range(13, 20), D = r.range(9, 18), h = r.range(9, w === 1 ? 27 : 18), t = r.pick(T.tint); b.seed = r.int(0, 255); b.box(x, x + W, 0, h, z, z + D, r.pick(T.walls), t, { faces: w === 0 ? 'lrkf' : 'lrkft', top: L.concrete }); if (w === 0) roof(b, x, x + W, z, z + D, h, D * .5, T.roof[0], r.pick(T.roofTint), 'hip', T.walls[0], t, 2); }
    const x = r.range(-28, 28), z = r.range(-28, 28), h = r.range(18, 28); if (w !== 1) { b.lathe(x, z, [[3, 0], [3, h]], 4, L.stone, r.pick(T.tint)); b.lathe(x, z, [[3.4, h], [0, h + 15]], 4, L.slate, r.pick([[.33, .6, .53], T.roofTint[0]])); }
  } else for (let i = 0, y = -H; i < 6; i++) { const h = 13.4, q = r.range(-26, 26), a = r.range(3, 7), c = r.range(3, 7); b.seed = r.int(0, 255); b.box(-H, q, y, y + h - 1.6, 0, a, r.pick(T.walls), r.pick(T.tint), { faces: 'ftr', top: L.concrete, topSnow: .9 }); b.seed = r.int(0, 255); b.box(q, H, y, y + h - 2.6, 0, c, r.pick(T.walls), r.pick(T.tint), { faces: 'ftl', top: L.concrete, topSnow: .9 }); b.quad([-H, y - 1.5, 2.4], [H, y - 1.5, 2.4], [H, y, 2.4], [-H, y, 2.4], T.base, [.4, .4, .42], { snow: 0 }); y += h; }
}
// one 80x80 face with streets and roofs, y up
function rooftops(b, r, T, w, lod, plain) {
  if (lod === 4) return distant(b, r, T, w, true);
  b.quad([-H, 0, H], [H, 0, H], [H, 0, -H], [-H, 0, -H], T.street, [.75, .74, .74], { snow: .8 });
  b.ao = (x, y) => .34 + .66 * clamp(y / 15);
  let z = -H + 1.5, row = 0; const spots = [];
  while (z < H - 8) {
    const D = Math.min(r.range(9, 13), H - 1 - z); let x = -H + r.range(.4, 2);
    while (x < H - 5) {
      const W = Math.min(r.range(6.5, 14), H - .5 - x), q = r(); if (W < 5) break;
      if (!plain && q < .09 && W > 7) spots.push([x + W / 2, z + D / 2, Math.min(W, D) * .62]);
      else if (q < .14 && lod < 2) { bush(b, x + 2.5, 0, z + D / 2, r.range(1.8, 3), lod); bush(b, x + 5, 0, z + D / 2 - 2, r.range(1.5, 2.6), lod); }
      else { const h = (w === 1 ? r.range(9, 29) : r.range(8.5, 21)) * (plain ? .75 : 1); if (lod < 3 || q > .45) house(b, r, T, w, x, x + W, z, z + D, h, lod); }
      x += W + (r() < .25 ? r.range(1.5, 4) : 0);
    }
    z += D + (row++ & 1 ? 4.5 : 1.2);
  }
  for (const [x, zz, s] of spots) tower(b, r, T, w, x, zz, s, r.range(18, 27), lod);
  b.ao = null;
}
// one 80x80 face as streets stacked up a wall: x along, y up the wall, z out
function stacked(b, r, T, w, lod) {
  if (lod === 4) return distant(b, r, T, w, false);
  b.quad([-H, -H, 0], [H, -H, 0], [H, H, 0], [-H, H, 0], lod > 1 ? T.walls[4] : T.base, [.6, .59, .6], { snow: 0 });
  let y = -H;
  while (y < H - 5) {
    const h = Math.min(r.range(11, 18), H - y), step = r.range(1.4, 2.6); let x = -H; const Y0 = y;
    b.ao = (X, Y, Z) => (.42 + .58 * clamp((Y - Y0) / 7)) * (.55 + .45 * clamp(Z / 6));
    if (lod < 3) b.box(-H, H, y, y + .9, 0, 9 + step, T.street, [.86, .84, .82], { raw: 1, faces: 'tfb', topSnow: 1 }); // the street this row stands on
    if (lod < 1) { for (let q = 0; q < 40; q++) b.box(-H + q * 2 + .9, -H + q * 2 + 1.02, y + .9, y + 1.9, 8.8 + step, 8.92 + step, L.concrete, DARK, { raw: 1, faces: 'lrkf' }); b.box(-H, H, y + 1.9, y + 2, 8.7 + step, 9 + step, L.concrete, DARK, { raw: 1, faces: 'ftkb', topSnow: 1 });
      if (w === 1) for (let q = 0; q < 3; q++) { const X = r.range(-36, 36); b.box(X, X + .16, y, y + 6.4, 8.4 + step, 8.6 + step, L.concrete, DARK, { raw: 1 }); b.box(X - .5, X + .7, y + 6.3, y + 6.6, 8.2 + step, 8.9 + step, L.concrete, [1, .95, .8], { raw: 1, glow: 1, topSnow: 1 }); } }
    while (x < H - 3) {
      const W = Math.min(r.range(6, 15), H - x), z1 = r.range(5, 8.5), hh = h * r.range(.72, .93) - 1.4, q = r();
      if (lod === 3 && q < .22) { x += W; continue; }
      b.push(new THREE.Matrix4().makeTranslation(0, y + .8, 0));
      if (q < .06 && lod < 2) { for (let i = 0; i < 3; i++) bush(b, x + 1.5 + i * 2.2, 0, 4 + r() * 3, r.range(1.5, 2.6), lod); }
      else if (q < .12 && w !== 1) tower(b, r, T, w, x + W / 2, 5.5, Math.min(W, 8), h * r.range(1, 1.7), lod);
      else house(b, r, T, w, x + .1, x + W - .1, .1, z1, Math.max(5, hh), Math.min(lod, 3));
      b.pop(); x += W;
    }
    if (w === 2 && lod < 2 && r() < .7) { const X = r.range(-34, 20); for (let i = 0; i < 16; i++) b.box(X + i * .9, X + i * .9 + .95, y + .8, y + 1.3 + i * .72, 7, 9.4, L.concrete, [1, .93, .9], { raw: 1, topSnow: .5 }); }
    y += h;
  }
  b.ao = null;
}

const rot = (x, y, z) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z)), move = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const Q = Math.PI / 2;
// kind 'h' lies along x, kind 'v' stands along y
export function segment(w, kind, variant, lod) {
  const b = new Builder(), T = TOWNS[w], on = (m, f) => { b.push(m); f(); b.pop(); }, r = k => rng(w * 1000 + variant * 100 + k + (kind === 'v' ? 50 : 0));
  if (kind === 'h') {
    on(move(0, H, 0), () => rooftops(b, r(1), T, w, lod, variant === 0));
    on(rot(Math.PI, 0, 0).multiply(move(0, H, 0)), () => rooftops(b, r(2), T, w, lod, variant === 0));
    on(move(0, 0, H), () => stacked(b, r(3), T, w, lod)); on(rot(Math.PI, 0, 0).multiply(move(0, 0, H)), () => stacked(b, r(4), T, w, lod));
  } else for (let i = 0; i < 4; i++) on(rot(0, i * Q, 0).multiply(move(0, 0, H)), () => stacked(b, r(5 + i), T, w, lod));
  return b.geometry();
}

// The big fractals that hang in the openings are made of these, each about 1 unit across.
export function fractalPart(w, lod) {
  const b = new Builder(), T = TOWNS[w];
  if (w === 1) { // a block of flats with a face on every side, for the Menger sponge; 27 m scaled down
    const s = 1 / 27; b.mat.makeScale(s, s, s); const q = 13.5;
    for (const m of [rot(0, 0, 0), rot(0, Q, 0), rot(0, 2 * Q, 0), rot(0, 3 * Q, 0), rot(-Q, 0, 0), rot(Q, 0, 0)]) { b.push(m); b.seed = 40; b.quad([-q, -q, q], [q, -q, q], [q, q, q], [-q, q, q], L.danchi, [.95, .97, .95], { u: 2.25, v: 2, snow: m.elements[6] < -.5 ? .8 : 0 }); if (!lod) { for (let i = 0; i < 8; i++) { const y = -q + (i + .06) * 3.37; b.box(-q, q, y, y + .3, q, q + 1.1, L.concrete, [.85, .86, .84], { raw: 1, faces: 'tfb' }); } for (let i = 0; i < 10; i++) b.box(-q + i * 2.96, -q + i * 2.96 + .3, -q, q, q, q + 1, L.concrete, [.8, .82, .8], { raw: 1, faces: 'lrf' }); } b.pop(); }
  } else { // an open cube of arches with a dome, for the cube flake; 40 m
    const s = 1 / 40; b.mat.makeScale(s, s, s); const q = 20, n = lod ? 6 : 14;
    for (const m of [rot(0, 0, 0), rot(0, Q, 0), rot(0, 2 * Q, 0), rot(0, 3 * Q, 0), rot(-Q, 0, 0), rot(Q, 0, 0)]) {
      b.push(m); b.seed = 9; const R = 11, cy = 0, W = L.whiteArch, c = [1, .97, .95];
      b.quad([-q, -q, q], [-R, -q, q], [-R, q, q], [-q, q, q], W, c, { u: .75, v: 3, snow: 0 }); b.quad([R, -q, q], [q, -q, q], [q, q, q], [R, q, q], W, c, { u: .75, v: 3, snow: 0 });
      for (let i = 0; i < n; i++) { const a = Math.PI - i / n * Math.PI, e = Math.PI - (i + 1) / n * Math.PI, xa = Math.cos(a) * R, ya = cy + Math.sin(a) * R, xe = Math.cos(e) * R, ye = cy + Math.sin(e) * R; b.quad([xa, ya, q], [xe, ye, q], [xe, q, q], [xa, q, q], L.concrete, c, { snow: 0 }); b.quad([xa, ya, q - 7], [xe, ye, q - 7], [xe, ye, q], [xa, ya, q], L.concrete, [1, .84, .8], { snow: 0 }); }
      b.quad([-R, -q, q - 7], [-R, cy, q - 7], [-R, cy, q], [-R, -q, q], L.concrete, [1, .84, .8], { snow: 0 }); b.quad([R, -q, q], [R, cy, q], [R, cy, q - 7], [R, -q, q - 7], L.concrete, [1, .84, .8], { snow: 0 }); b.quad([-R, -q, q], [R, -q, q], [R, -q, q - 9], [-R, -q, q - 9], L.pool, [.7, 1, 1], { snow: 0 });
      if (!lod) for (let i = 0; i < 9; i++) b.box(-7, 7, -q + i * 1.3, -q + (i + 1) * 1.3, q - 9 - i * 1.3, q - 8 - i * 1.3 + .4, L.concrete, [1, .93, .9], { raw: 1, topSnow: .3 });
      b.pop();
    }
  }
  return b.geometry();
}
