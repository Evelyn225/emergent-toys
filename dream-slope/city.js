// The lattice's building blocks: 80 m lengths of beam with a town on all four sides. Roofs grow off the top and hang off
// the underside; the flanks are stacked street over street. Three towns, each at four levels of detail.
import * as THREE from './three.module.min.js';
import { Builder, rng, clamp } from './util.js';
import { L } from './textures.js';
import { cathedral, clockHall, clockTower, library, oldHouse, pinnacle, FOOT } from './gothic.js';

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
// Every length of street is a district of its own, with its own idea of what a wall should be. moss is how overgrown, arch and turret how many
// of the big things there are on a side, run how often a house is one of a row all alike
const D_ = [
  [{ walls: [L.grand, L.grand, L.arcade, L.stone, L.baroque], tint: pal('ffffff fffaf0 f4f4f0 f7efd8 e8eef0 fff4e0'), roof: [L.slate, L.slate, L.roofTile], roofTint: pal('5c6470 4b5563 6c7078 8f3328'), run: .7, moss: .7, arch: 0, turret: .5 },
   { walls: [L.shutters, L.timber, L.shutters, L.brick, L.grand], tint: pal('e2674a f0b45c fff0d8 c9543c f6d9a8 86a9bd e9a08c ffffff b9c8a0'), roof: [L.roofTile], roofTint: pal('d8432c c93a26 e05a38 b8341f a83a24'), run: .35, moss: .35, arch: .2, turret: .5, thaw: .42 },
   { walls: [L.stone, L.lancet, L.masonry, L.arcade, L.baroque], ground: L.lancet, tint: pal('8d8578 a39a88 7a766e b8ac94 6d6f72'), roof: [L.slate], roofTint: pal('3c4a4a 47615a 3a3f48 56756a'), run: .5, moss: .8, arch: .7, turret: .9 },
   { walls: [L.arcade, L.shutters, L.stone, L.grand], tint: pal('d9d8b4 c4c79c e8dfc0 f2ead0 a9b48c d8c49a'), roof: [L.roofTile, L.slate], roofTint: pal('6a7a44 7d8650 94553a 56684a'), run: .5, moss: 1.5, arch: .5, turret: .6, thaw: .6 }],
  [{ run: .6, moss: .3 }, { walls: [L.tiled, L.office, L.tiled, L.shops], tint: pal('f2f4f2 9fc0cc e8b8a8 f0e2b0 c8dcd0'), run: .3, moss: .15 }, { walls: [L.corrugated, L.machiya, L.corrugated, L.timber], tint: pal('b06a48 7c8a80 c49a6a 8a8f94 a4563c d8cbb0'), roof: [L.corrugated, L.slate], run: .2, moss: .6 }, { walls: [L.danchi], tint: pal('c8ccb8 b4bca4 dcdccc a8b09c'), run: .8, moss: 1.3 }],
  [{ run: .5, moss: .3, turret: .4 }, { walls: [L.doors, L.round, L.whiteArch], tint: pal('ffd8cc ffc8c0 ffe9d4 fff4ee'), run: .4, moss: .3, turret: .5 }, { walls: [L.columns, L.whiteArch], tint: pal('ffffff f4f8ff e4ecf8'), run: .7, moss: .5, arch: .8, turret: .5 }, { walls: [L.whiteArch, L.round], tint: pal('f4fff0 e6f4e0 fffdf0 dceee0'), roofTint: pal('9fe4c4 c4e0a8 fff2ea'), run: .5, moss: 1.3, arch: .5, turret: .7 }],
];
export const DISTRICTS = D_.map((d, w) => d.map(o => ({ arch: 0, turret: 0, ...TOWNS[w], ...o })));
const DARK = [.16, .17, .19], WOOD = [.55, .4, .3], GREEN = [.2, .33, .2];

let thaw = 1; // how much of the snow is still on the roofs of the district being built
function roof(b, x0, x1, z0, z1, y, rh, layer, tint, kind, wall, wt, lod) {
  const cold = { snow: clamp(1.25 * Math.min(1, Math.abs(kind === 'gable' ? Math.cos(Math.atan2(rh, Math.min(x1 - x0, z1 - z0) / 2)) : .8))) * thaw };
  const o = lod ? .15 : .7, X0 = x0 - o, X1 = x1 + o, Z0 = z0 - o, Z1 = z1 + o, alongX = x1 - x0 >= z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (kind === 'gable') {
    if (alongX) { b.quad([X0, y, Z1], [X1, y, Z1], [X1, y + rh, cz], [X0, y + rh, cz], layer, tint, cold); b.quad([X1, y, Z0], [X0, y, Z0], [X0, y + rh, cz], [X1, y + rh, cz], layer, tint, cold); b.tri([x1, y, z1], [x1, y, z0], [x1, y + rh, cz], wall, wt); b.tri([x0, y, z0], [x0, y, z1], [x0, y + rh, cz], wall, wt); }
    else { b.quad([X1, y, Z1], [X1, y, Z0], [cx, y + rh, Z0], [cx, y + rh, Z1], layer, tint, cold); b.quad([X0, y, Z0], [X0, y, Z1], [cx, y + rh, Z1], [cx, y + rh, Z0], layer, tint, cold); b.tri([x0, y, z1], [x1, y, z1], [cx, y + rh, z1], wall, wt); b.tri([x1, y, z0], [x0, y, z0], [cx, y + rh, z0], wall, wt); }
  } else { // hip: a ridge, or a point if square
    const k = alongX ? Math.max(0, (x1 - x0 - (z1 - z0)) / 2) : 0, q = alongX ? 0 : Math.max(0, (z1 - z0 - (x1 - x0)) / 2), Y = y + rh, A = [cx - k, Y, cz + q], B = [cx + k, Y, cz + q], C = [cx + k, Y, cz - q], D = [cx - k, Y, cz - q];
    b.quad([X0, y, Z1], [X1, y, Z1], B, A, layer, tint, cold); b.quad([X1, y, Z0], [X0, y, Z0], D, C, layer, tint, cold); b.quad([X1, y, Z1], [X1, y, Z0], C, B, layer, tint, cold); b.quad([X0, y, Z0], [X0, y, Z1], A, D, layer, tint, cold);
  }
}

// what people hang on the front of a house, and up the sides: downpipes, flues, boxes, ledges, awnings, little balconies, brackets
const HANG = [[.62, .60, .56], [.40, .42, .43], [.80, .77, .70], [.34, .28, .24], [.46, .52, .52]];
function trinkets(b, r, w, x0, x1, z0, z1, h, lod) {
  const W = x1 - x0, D = z1 - z0, bit = (X0, X1, Y0, Y1, Z0, Z1, c, f = 'lrtfb') => b.box(X0, X1, Y0, Y1, Z0, Z1, L.concrete, c, { raw: 1, topSnow: .9, faces: f });
  if (W < 3 || h < 6) return; const col = () => r.pick(HANG).map(v => v * r.range(.75, 1.15));
  { const x = r() < .5 ? x0 + .25 : x1 - .55, c = col(); bit(x, x + .3, .4, h - .3, z1, z1 + .34, c, 'lrf'); if (lod < 1) for (let y = 3; y < h - 1; y += 6.4) bit(x - .1, x + .4, y, y + .22, z1, z1 + .42, c); }
  for (let i = 0, n = lod ? 3 : 2 + Math.floor(W * h / 42); i < n; i++) { const c = col(), y = r.range(4.4, h - 2.2), x = r.range(x0 + .3, x1 - 1.6), q = r();
    if (q < .40) { bit(x, x + 1.15, y, y + .8, z1, z1 + .62, c); if (lod < 1) { bit(x + .14, x + .74, y + .12, y + .68, z1 + .62, z1 + .68, c.map(v => v * .4), 'f'); bit(x + .1, x + .22, y - .5, y, z1, z1 + .4, HANG[1]); } }
    else if (q < .60) { const d = r.range(.7, 1.3), X = Math.min(x + r.range(1.8, 3), x1 - .1); bit(x, X, y, y + .18, z1, z1 + d, c); if (lod < 1) { bit(x, X, y + .9, y + 1, z1 + d - .1, z1 + d, HANG[1]); for (let u = x; u < X; u += .7) bit(u, u + .09, y + .18, y + .9, z1 + d - .1, z1 + d - .02, HANG[1], 'lf'); } }
    else if (q < .78) { const X = Math.min(x + r.range(1.4, 3.4), x1); b.quad([x, y, z1 + 1.1], [X, y, z1 + 1.1], [X, y + .7, z1], [x, y + .7, z1], L.concrete, w === 1 ? [.34, .48, .46] : [.56, .24, .20], { snow: .6 }); bit(x, X, y - .06, y, z1, z1 + 1.1, HANG[3], 'fb'); }
    else if (q < .92) { bit(x, x + .42, y, Math.min(y + r.range(2, 6), h + 1.6), z1, z1 + .46, c); bit(x - .1, x + .52, y - .2, y + .2, z1, z1 + .6, c); }
    else { bit(x, x + .1, y, y + .1, z1, z1 + 1.7, HANG[1]); bit(x - .28, x + .38, y - .9, y - .02, z1 + 1.2, z1 + 1.66, c); } }
  if (lod < 1) for (const [X, f] of [[x0, -1], [x1, 1]]) for (let i = 0; i < 1; i++) { const z = r.range(z0 + .4, Math.max(z0 + .5, z1 - 1.4)), y = r.range(4.5, h - 2), c = col(); f < 0 ? bit(X - .5, X, y, y + .8, z, z + 1, c) : bit(X, X + .5, y, y + .8, z, z + 1, c); }
  if (lod < 1) { const y = r.range(4.4, h - 1.5); bit(x0, x1, y, y + .16, z1, z1 + .22, col()); }
}

const LANDMARK = [cathedral, clockHall, library];
export function house(b, seed, T, w, x0, x1, z0, z1, h, lod) {
  if (lod < 2) trinkets(b, rng(seed + 11), w, x0, x1, z0, z1, h, lod);
  if (x1 - x0 > 5.5 && z1 - z0 > 4.5 && rng(seed + 5)() < (w === 1 ? .30 : .44)) return oldHouse(b, seed, T, w, x0, x1, z0, z1, h, lod);
  const r = rng(seed), rd = rng(seed + 1), rs = rng(seed + 2);
  const W = x1 - x0, D = z1 - z0, wall = r.pick(T.walls), tint = r.pick(T.tint), rl = r.pick(T.roof), rt = r.pick(T.roofTint), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.seed = r.int(0, 255);
  const gf = lod < 2 ? 4.2 : 0; if (gf) b.box(x0, x1, 0, gf, z0, z1, T.ground, w === 1 ? [1, 1, 1] : tint, { faces: 'lrkf', glow: w === 1 ? .6 : 0 });
  if (lod < 1) { b.box(x0 - .25, x1 + .25, gf - .25, gf + .15, z0 - .25, z1 + .25, L.concrete, T.trim, { faces: 'lrtkfb', raw: 1 }); }
  if (lod === 0 && T.ground === L.shops && W > 5 && D > 4) {
    // A sheltered shop bay: the fascia stands forward of the entrance, with cool snow light underneath.
    const left = x0 + .45, right = Math.min(x1 - .45, left + 5.4);
    b.box(left, right, 2.85, 3.14, z1, z1 + 1.1, L.concrete, T.trim, { faces: 'lrft', raw: 1, topSnow: .8 });
    b.box(left, right, 2.81, 2.85, z1, z1 + 1.1, L.concrete, [.44, .53, .60], { faces: 'bf', raw: 1 });
    for (const x of [left, right - .22]) b.box(x, x + .22, 0, 2.82, z1, z1 + .56, L.concrete, T.trim, { faces: 'lrf', raw: 1 });
    b.box(left + .22, right - .22, 2.52, 2.81, z1, z1 + .035, L.concrete, [.31, .35, .39], { faces: 'f', raw: 1 });
  }
  // they come in clusters, a few streets together, with dark between
  const e = b.mat.elements, patch = rng(Math.floor((x0 + 40) / 27) * 131 + Math.floor((e[13] + 99) / 31) * 17 + Math.floor((e[14] + 99) / 60) * 7 + w * 5 + b.town * 1013), hot = patch() < (w === 1 ? .34 : .17), rn = rng(seed + 7), hue = patch.int(0, 5), wears = lod < 3 && h > 7 && W > 5 && rn() < (hot ? .72 : w === 1 ? .05 : .015), own = rn() < .6 ? hue : rn.int(0, 5);
  b.box(x0, x1, gf, h, z0, z1, wall, tint, { faces: 'lrk' }); b.box(x0, x1, gf, h, z0, z1, wall, tint, { faces: 'f', glow: wears ? (own + 2.2) / 255 : 0 }); if (wears) neon(b, rn, w, x0, x1, z1, h, lod, own);
  if (lod < 2) b.box(x0 - .45, x1 + .45, h - .5, h + .1, z0 - .45, z1 + .45, L.concrete, T.trim, { faces: 'lrkfb', raw: 1 });
  const pitched = w === 0 ? r() < .92 : w === 1 ? r() < .22 : r() < .12;
  if (pitched) {
    const rh = Math.min(W, D) * r.range(.42, .75), kind = r() < .6 ? 'gable' : 'hip'; roof(b, x0, x1, z0, z1, h, rh, rl === L.pool || rl === L.concrete ? L.roofTile : rl, rt, kind, wall, tint, lod);
    if (lod < 2) {
      const n = rd.int(1, 3); for (let i = 0; i < n; i++) { const x = rd.range(x0 + 1, x1 - 1.5), z = cz + rd.range(-1, 1) * D * .22, y = h + rh * .3, t = h + rh + rd.range(.5, 1.8); b.box(x, x + 1.1, y, t, z, z + .8, L.brick, [.85, .7, .6], { raw: 1, topSnow: 1 }); if (lod < 1) for (const q of [.2, .65]) b.box(x + q, x + q + .25, t, t + .5, z + .25, z + .55, L.concrete, [.7, .4, .3], { raw: 1 }); }
      if (lod < 1 && W >= D && kind === 'gable') for (let i = 0, m = Math.floor(W / 4); i < m; i++) { const x = x0 + (i + .5) * W / m - .8, zz = z1 - D * .16, y = h + rh * .12; b.box(x, x + 1.6, y, y + 1.7, zz - 2, zz, L.shutters, tint, { faces: 'lrf' }); b.quad([x - .2, y + 1.7, zz + .15], [x + .8, y + 2.6, zz + .15], [x + .8, y + 2.6, zz - 2.6], [x - .2, y + 1.7, zz - 2.6], rl, rt, { snow: .8 }); b.quad([x + .8, y + 2.6, zz + .15], [x + 1.8, y + 1.7, zz + .15], [x + 1.8, y + 1.7, zz - 2.6], [x + .8, y + 2.6, zz - 2.6], rl, rt, { snow: .8 }); }
    }
  } else {
    const pool = w === 2 && r() < .6; b.box(x0, x1, h - .1, h, z0, z1, pool ? L.pool : L.concrete, pool ? [.7, 1, 1] : [.8, .82, .84], { faces: 't', topSnow: pool ? 0 : 1 });
    if (lod < 2) { // parapet, then what a flat roof collects
      for (const [a, c, d, e] of [[x0, x1, z1 - .3, z1], [x0, x1, z0, z0 + .3], [x0, x0 + .3, z0, z1], [x1 - .3, x1, z0, z1]]) b.box(a, c, h, h + 1, d, e, L.concrete, T.trim, { raw: 1 });
      if (w === 1) { const q = rd.range(2, 3.4); b.box(cx - q, cx + 1, h, h + 2.8, cz - q, cz + 1, L.concrete, [.8, .8, .8], {}); if (rd() < .5) b.lathe(cx + 2.4, cz + 1.6, [[1.3, h + 1.4], [1.3, h + 3.6], [0, h + 4]], 8, L.corrugated, [.75, .85, .9]); if (lod < 1) for (let i = 0; i < 4; i++) { const x = rd.range(x0 + 1, x1 - 2), z = rd.range(z0 + 1, z1 - 2); b.box(x, x + 1.1, h, h + 1, z, z + .7, L.concrete, [.7, .72, .72], { raw: 1 }); }
        if (lod < 1) { b.box(cx, cx + .1, h, h + 6, cz, cz + .1, L.concrete, DARK, { raw: 1 }); for (let i = 0; i < 4; i++) b.box(cx - 1.2, cx + 1.3, h + 4 + i * .45, h + 4.06 + i * .45, cz, cz + .06, L.concrete, DARK, { raw: 1, topSnow: 0 }); } }
    }
    if (w === 2 && r() < .4) b.lathe(cx, cz, [[Math.min(W, D) * .36, h], [Math.min(W, D) * .36, h + 3], [Math.min(W, D) * .33, h + 5], [Math.min(W, D) * .22, h + 7], [0, h + 8]], lod ? 8 : 16, L.concrete, rd.pick(T.roofTint));
  }
  if (w === 1 && lod < 3) { // signs: stacked blades off the front, a billboard on top now and then
    const cell = q => ({ u0: (q % 4) / 4 + .004, v0: 1 - (Math.floor(q / 4) + 1) / 4 + .004, u: .242, v: .242, snow: 0, glow: 1 });
    if (rs() < .75) { const x = rs() < .5 ? x0 + .4 : x1 - 1.9, z = z1, top = h - 1, n = Math.min(lod > 1 ? 2 : 5, Math.floor((h - 6) / 2.1)); for (let i = 0; i < n; i++) { const y = top - i * 2.1 - 2, q = rs.int(0, 15); b.quad([x, y, z + .3], [x, y, z + .3 + 1.9], [x, y + 1.9, z + 2.2], [x, y + 1.9, z + .3], L.signs, [1, 1, 1], cell(q)); b.quad([x + .3, y, z + 2.2], [x + .3, y, z + .3], [x + .3, y + 1.9, z + .3], [x + .3, y + 1.9, z + 2.2], L.signs, [1, 1, 1], cell(q)); } }
    if (rs() < .28) { const s = Math.min(W, 8), y = h + 1.4; b.quad([cx - s / 2, y, z1 - .5], [cx + s / 2, y, z1 - .5], [cx + s / 2, y + s * .8, z1 - .5], [cx - s / 2, y + s * .8, z1 - .5], L.signs, [1, 1, 1], cell(rs.int(0, 15))); if (lod < 1) for (let i = 0; i < 4; i++) { const x = cx - s / 2 + i * s / 3; b.box(x - .08, x + .08, h, y + s * .8, z1 - .8, z1 - .65, L.concrete, DARK, { raw: 1 }); } }
  }
}

// Neon: a tall strip of lettering on the front of a house, one sticking out over the street, a sign in bent tube on top. Its colour goes in
// the tint, and the wall it hangs on is told which colour to be washed with (glow, 2 to 7: see the city shader)
export const NEON = [[1, .10, .36], [.06, .78, 1], [1, .50, .08], [1, .07, .05], [.12, 1, .46], [.58, .22, 1]];
function neon(b, r, w, x0, x1, z1, h, lod, hue) {
  const S = b.seed, strip = n => ({ u0: n % 8 / 8 + .004, u: .117, v0: 1 - ((n >> 3) + 1) / 2 + .004, v: .492, snow: 0 }), tile = n => ({ u0: n % 4 / 4 + .004, u: .242, v0: 1 - ((n >> 2) + 1) / 4 + .004, v: .242, snow: 0 });
  const H = Math.min(h - 3.5, 11), W = H / 4, y = h - H - .7, x = x0 + 2.2, c = NEON[hue], n = r.int(0, 15); b.seed = r.int(0, 255);
  b.quad([x - W / 2, y, z1 + .35], [x + W / 2, y, z1 + .35], [x + W / 2, y + H, z1 + .35], [x - W / 2, y + H, z1 + .35], L.neon, c, strip(n)); if (lod < 1) b.box(x - W / 2 - .1, x + W / 2 + .1, y - .1, y + H + .1, z1, z1 + .32, L.concrete, DARK, { raw: 1, topSnow: 1 });
  if (r() < .6) { const X = Math.min(x + W / 2 + 1, x1 - .5), G = H * .8, V = G / 4, d = NEON[(hue + r.int(1, 2)) % 6], k = strip(r.int(0, 15)); b.seed = r.int(0, 255); b.quad([X, y + 1, z1 + .4], [X, y + 1, z1 + .4 + V], [X, y + 1 + G, z1 + .4 + V], [X, y + 1 + G, z1 + .4], L.neon, d, k); b.quad([X + .2, y + 1, z1 + .4 + V], [X + .2, y + 1, z1 + .4], [X + .2, y + 1 + G, z1 + .4], [X + .2, y + 1 + G, z1 + .4 + V], L.neon, d, k); }
  if (r() < .5) { const s = Math.min(x1 - x0, 6.5), X = (x0 + x1) / 2, Y = h + 1; b.seed = r.int(0, 255); b.quad([X - s / 2, Y, z1 - .3], [X + s / 2, Y, z1 - .3], [X + s / 2, Y + s, z1 - .3], [X - s / 2, Y + s, z1 - .3], L.tubes, NEON[(hue + r.int(0, 3)) % 6], tile(r.int(0, 15))); }
  b.seed = S;
}

function tower(b, seed, T, w, x, z, s, h, lod) {
  const r = rng(seed);
  const n = lod > 1 ? 6 : lod ? 8 : 14, tint = r.pick(T.tint), rt = r.pick(T.roofTint); b.seed = r.int(0, 255);
  if (rng(seed + 3)() < (w === 1 ? .55 : .45)) { clockTower(b, x, z, Math.min(s * .42, 3.4), h * .92, w, lod, w ? undefined : [.95, .87, .74].map((v, i) => v * (.6 + .4 * tint[i]))); return; }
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
// a round dark tree: a few lumps leaning on each other
export function shrub(b, x, y, z, s, r, lod) {
  const S = b.seed; b.seed = r.int(0, 255); for (let i = 0, n = lod ? 1 : 3; i < n; i++) { const q = s * (i ? r.range(.55, .8) : 1), a = i * 2.4 + r() * 2, X = x + (i ? Math.cos(a) * s * .7 : 0), Z = z + (i ? Math.sin(a) * s * .5 : 0), Y = y + (i ? r.range(0, .7) * s : s * .15), g = r.range(.7, 1.25);
    b.lathe(X, Z, [[q * .55, Y], [q * 1.02, Y + q * .55], [q * .98, Y + q * 1.05], [q * .6, Y + q * 1.6], [0, Y + q * 1.85]], lod ? 5 : 7, L.concrete, [.13 * g, .21 * g, .085 * g], { snow: .18 }); } b.seed = S;
}
// what grows over the edge of a ledge and hangs down in front of whatever is below. y is the top of the edge, z how far out it is
export function hang(b, r, x0, x1, y, z, much, lod) {
  const S = b.seed; b.seed = 9; for (let x = x0; x < x1 - .5;) { if (r() > .30 + .34 * much) { x += r.range(1.5, 7); continue; } const n = r.int(2, lod ? 4 : 9), deep = r.range(1.2, 3.4) * (.6 + .6 * much), g = r.range(.7, 1.2); let at = 0;
    for (let i = 0; i < n && x < x1; i++) { const W = r.range(.45, 1.1) * (lod ? 2 : 1), X = Math.min(x1, x + W), u = Math.sin((i + .5) / n * 3.14), d = deep * (.35 + .65 * u) * r.range(.5, 1.25), t = .09 + .05 * r(), c = [t * 1.05 * g, t * 1.65 * g, t * .55 * g], m = (x + X) / 2, k = z + r.range(0, .3); b.quad([x, y - at, k], [X, y - d * .55, k], [X, y + .12, k - .2], [x, y + .12, k - .2], L.concrete, c, { snow: 0 }); b.tri([x, y - at, k], [m, y - d, k + .05], [X, y - d * .55, k], L.concrete, c.map(v => v * .8), { snow: 0 }); at = d * .55; x = X; }
  } b.seed = S;
}
// a round tower up the outside of a wall, arcade over arcade, under a cap of green copper
function turret(b, r, x, y0, y1, R, T, lod) {
  const n = lod > 2 ? 6 : lod > 1 ? 8 : lod ? 10 : 16, z = 8.5 + R * .35, c = r.pick(T.tint).map(v => v * .92), cap = r.pick([[.26, .50, .40], [.30, .56, .46], [.22, .40, .34], [.62, .22, .15]]), S = b.seed; b.seed = r.int(0, 255);
  if (y0 > -H) b.lathe(x, z, [[.4, y0 - R * 2.4], [R * .7, y0 - R * .9], [R * 1.12, y0]], n, L.masonry, c, { snow: 0 }); b.lathe(x, z, [[R, y0], [R * .96, y1]], n, r.pick([L.arcade, L.lancet, L.arcade]), c, { snow: 0 });
  if (lod < 3) for (let y = y0 + 6.4; y <= y1; y += lod > 1 ? 25.6 : 12.8) b.lathe(x, z, [[R * .98, y - .5], [R * 1.13, y], [R * 1.13, y + .5], [R * .97, y + .9]], n, L.concrete, T.trim, {});
  b.lathe(x, z, [[R * 1.18, y1], [R * 1.18, y1 + .9], [R * 1.05, y1 + 1], [R * 1.12, y1 + R * .7], [R * .78, y1 + R * 1.5], [R * .28, y1 + R * 2.1], [R * .12, y1 + R * 2.9], [0, y1 + R * 4.2]], n, L.slate, cap, {}); b.seed = S;
}
// a gate for giants: a pointed arch the height of four houses with the dark behind it. It stands out from the wall
function giant(b, r, x, y0, W, Y, T, lod) {
  const z0 = 14.9, z1 = 21, q = W / 2, R = q * .68, sp = y0 + Y * .5, top = y0 + Y, c = r.pick(T.tint).map(v => v * .85), n = lod > 1 ? 4 : lod ? 6 : 10, dark = [.10, .10, .12], S = b.seed; b.seed = r.int(0, 255);
  const P = Array.from({ length: n + 1 }, (_, i) => { const u = i / n * 2 - 1, a = Math.acos(clamp(.5 + .5 * Math.abs(u))); return [x + u * R, sp + Math.sin(a) * 2 * R]; }); // two arcs, each struck from the other's foot
  for (const s of [-1, 1]) { const a = s < 0 ? x - q : x + R, d = s < 0 ? x - R : x + q; b.box(a, d, y0, top, 0, z1, L.lancet, c, { faces: s < 0 ? 'lf' : 'rf' }); b.quad(...(s < 0 ? [[x - R, y0, z1], [x - R, y0, z0], [x - R, sp, z0], [x - R, sp, z1]] : [[x + R, y0, z0], [x + R, y0, z1], [x + R, sp, z1], [x + R, sp, z0]]), L.masonry, c.map(v => v * .5), { snow: 0 }); }
  for (let i = 0; i < n; i++) { const [a, d] = P[i], [e, f] = P[i + 1]; b.quad([a, d, z1], [e, f, z1], [e, top, z1], [a, top, z1], L.masonry, c, { snow: 0 }); b.quad([a, d, z0], [e, f, z0], [e, f, z1], [a, d, z1], L.masonry, c.map(v => v * .4), { snow: 0 });
    if (lod < 2) for (const [k, g, h] of [[1.14, .7, 1], [1.02, .35, .7]]) { const o = ([u, v]) => [x + (u - x) * k, sp + (v - sp) * k], A = o([a, d]), B = o([e, f]), C = [x + (a - x) * (k - .11), sp + (d - sp) * (k - .11)], D = [x + (e - x) * (k - .11), sp + (f - sp) * (k - .11)]; b.quad([...C, z1 + g], [...D, z1 + g], [...B, z1 + g], [...A, z1 + g], L.concrete, T.trim.map(v => v * .8 * h), { snow: 0 }); b.quad([...A, z1 + g], [...B, z1 + g], [...B, z1], [...A, z1], L.concrete, T.trim.map(v => v * .6), {}); } }
  b.quad([x - R, y0, z0], [x + R, y0, z0], [x + R, sp + R * 1.74, z0], [x - R, sp + R * 1.74, z0], L.masonry, dark, { snow: 0 }); // the dark
  if (lod < 3) { const g = L.lancet; for (const s of [-1, 1]) b.quad([x + s * R * .45 - 1.4, y0 + 4, z0 + .1], [x + s * R * .45 + 1.4, y0 + 4, z0 + .1], [x + s * R * .45 + 1.4, sp + 2, z0 + .1], [x + s * R * .45 - 1.4, sp + 2, z0 + .1], g, dark, { u: .25, v: 1, snow: 0 }); }
  b.box(x - q - .8, x + q + .8, top, top + 1.4, 0, z1 + 1, L.concrete, T.trim, { raw: 1, faces: 'lrtfb', topSnow: 1 }); b.box(x - q - .8, x + q + .8, y0 - 1.6, y0, 0, z1 + 1.2, L.concrete, T.trim, { raw: 1, faces: 'lrtfb', topSnow: 1 });
  if (lod < 2) { hang(b, r, x - q, x + q, top + 1.3, z1 + 1.1, T.moss + .5, lod); hang(b, r, x - q, x + q, y0 - .1, z1 + 1.3, T.moss + .5, lod); for (let i = 0; i < 3; i++) shrub(b, x + r.range(-q, q), top + 1.3, z1 - 1.4, r.range(1, 2), r, lod); }
  for (const s of [-1, 1]) pinnacle(b, x + s * q, z1 - .4, .9, y0, top + 11, 0, Math.max(1, lod)); roof(b, x - q, x + q, 0, z1, top + 1.4, W * .5, r.pick(T.roof), r.pick(T.roofTint), 'gable', L.masonry, c, lod); b.seed = S;
}
// the big things on one side of a length of street
function great(b, r, T, lod) {
  const sg = r() < .5 ? -1 : 1; if (r() < T.arch) giant(b, r, sg * r.range(8, 22), r.range(-32, -14), r.range(17, 23), r.range(34, 44), T, lod);
  if (r() < T.turret) { const y0 = r() < .5 ? -H : r.range(-30, -10); turret(b, r, -sg * r.range(20, 33), y0, r.range(4, 20), r.range(3.2, 5.4), T, lod); }
}
function bush(b, x, y, z, s, lod) { b.lathe(x, z, [[s * .5, y], [s * .95, y + s * .5], [s, y + s], [s * .62, y + s * 1.6], [0, y + s * 1.9]], lod ? 5 : 8, L.concrete, GREEN, { snow: .45 }); }

// Far beams wear photographs of the near ones, taken at load (bake.js). `shot` is the picture for this face.
const PIC = 64; // layers from here up are photographs
const flat = (b, x0, x1, y0, y1, z, shot, snow = 0) => { b.seed = 0; b.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], PIC + shot, [1, 1, 1], { u0: (x0 + H) / 80, u: (x1 - x0) / 80, v0: (y0 + H) / 80, v: (y1 - y0) / 80, snow }); };

// one 80x80 face with streets and roofs, y up
function rooftops(b, r, T, w, lod, plain, shot, minster, which = 0) {
  if (lod > 2) { b.push(rot(-Math.PI / 2, 0, 0)); flat(b, -H, H, -H, H, lod > 3 ? 7 : 0, shot); b.pop(); }
  else b.quad([-H, 0, H], [H, 0, H], [H, 0, -H], [-H, 0, -H], T.street, [.75, .74, .74], { snow: .8 });
  b.ao = (x, y) => .34 + .66 * clamp(y / 15);
  let z = -H + 1.5, row = 0; const spots = [], [fx, fz] = minster ? (minster & 1 ? FOOT : [FOOT[1], FOOT[0]]) : [0, 0];
  if (minster) { const ao = b.ao; b.ao = (x, y) => .5 + .5 * clamp(y / 22); b.push(rot(0, minster & 1 ? 0 : Q, 0)); LANDMARK[which](b, minster * 7 + w, w, lod); b.pop(); b.ao = ao; }
  while (z < H - 8) {
    const D = Math.min(r.range(9, 13), H - 1 - z); let x = -H + r.range(.4, 2);
    while (x < H - 5) {
      const W = Math.min(r.range(6.5, 14), H - .5 - x), q = r(), seed = r.int(1, 1e9), gap = r() < .25 ? r.range(1.5, 4) : 0, tall = r(); if (W < 5) break;
      const edge = z < -H + 9 || z + D > H - 12 || x < -H + 8 || x + W > H - 9;
      if (minster && x < fx && x + W > -fx && z < fz && z + D > -fz) { x += W + gap; continue; } // the square around it
      if (!plain && q < .09 && W > 7) spots.push([x + W / 2, z + D / 2, Math.min(W, D) * .62, seed]);
      else if (lod < 4 || (edge && q > .55)) house(b, seed, T, w, x, x + W, z, z + D, (w === 1 ? 9 + 20 * tall : 8.5 + 12.5 * tall) * (plain ? .75 : 1), lod);
      x += W + gap;
    }
    z += D + (row++ & 1 ? 4.5 : 1.2);
  }
  for (const [x, zz, s, seed] of spots) tower(b, seed, T, w, x, zz, s, 18 + seed % 90 / 10, lod);
  b.ao = null;
}
// one 80x80 face as streets stacked up a wall: x along, y up the wall, z out
function stacked(b, r, T, w, lod, shot) {
  if (lod > 3) { flat(b, -H, H, -H, H, 6, shot); return; }
  b.quad([-H, -H, 0], [H, -H, 0], [H, H, 0], [-H, H, 0], T.base, [.6, .59, .6], { snow: 0 });
  let y = -H;
  while (y < H - 5) {
    const h = Math.min(r.range(11, 18), H - y), step = r.range(1.4, 2.6), row = r.int(1, 1e9), Y0 = y; let x = -H;
    b.ao = (X, Y, Z) => (.42 + .58 * clamp((Y - Y0) / 7)) * (.55 + .45 * clamp(Z / 6));
    const ks = rng(row + 9), cuts = [-H, ks.range(-28, -14), ks.range(-8, 8), ks.range(14, 28), H]; // the street jogs in and out
    if (lod > 1) { const sd = lod > 2 ? 7.4 : 8 + step; b.quad([-H, y + .9, sd], [H, y + .9, sd], [H, y + .9, 0], [-H, y + .9, 0], T.street, [.86, .84, .82], { snow: 1 }); b.quad([-H, y, 0], [H, y, 0], [H, y, sd], [-H, y, sd], T.street, [.5, .5, .5], { snow: 0 }); flat(b, -H, H, y, y + .9, sd, shot); }
    else for (let c = 0; c < 4; c++) { const d = 9 + step - (c & 1 ? ks.range(.5, 2.2) : 0); b.box(cuts[c], cuts[c + 1], y - (c & 1 ? .8 : 0), y + .9, 0, d, T.street, [.86, .84, .82], { raw: 1, faces: 'tfblr', topSnow: 1 });
      const n = ks.int(1, 4); for (let q = 0; q < n; q++) { const X = ks.range(cuts[c] + 1, cuts[c + 1] - 1), t = ks.range(2.2, 5.2); if (w !== 1 && ks() < .35 + .4 * T.moss) { shrub(b, X, y + .9, d - 1.4, t * .52, ks, lod); continue; } for (let e = 0; e < (lod ? 1 : 3); e++) { const s = lod ? 1.4 : 1 - e * .26; b.lathe(X, d - 1.1, [[t * .27 * s, y + 1.2 + t * (lod ? 0 : e * .27)], [0, y + 1.2 + t * (lod ? 1 : .46 + e * .27)]], lod ? 5 : 7, L.concrete, [.10, .24, .16], { snow: .42 }); } } }
    if (lod < 2) for (let c = 0; c < 4; c++) hang(b, rng(row + 31 + c), cuts[c], cuts[c + 1], y - (c & 1 ? .8 : 0) + .9, 9 + step + .06, T.moss, lod);
    if (lod < 1) { for (let q = 0; q < 40; q++) b.box(-H + q * 2 + .9, -H + q * 2 + 1.02, y + .9, y + 1.9, 8.8 + step, 8.92 + step, L.concrete, DARK, { raw: 1, faces: 'lrkf' }); b.box(-H, H, y + 1.9, y + 2, 8.7 + step, 9 + step, L.concrete, DARK, { raw: 1, faces: 'ftkb', topSnow: 1 });
      const k = rng(row); if (w === 1) for (let q = 0; q < 3; q++) { const X = k.range(-36, 36); b.box(X, X + .16, y, y + 6.4, 8.4 + step, 8.6 + step, L.concrete, DARK, { raw: 1 }); b.box(X - .5, X + .7, y + 6.3, y + 6.6, 8.2 + step, 8.9 + step, L.concrete, [1, .95, .8], { raw: 1, glow: 1, topSnow: 1 }); } }
    if (lod === 3) { flat(b, -H, H, y + .9, y + h * .82, 6.6, shot); b.quad([-H, y + h * .82, 6.6], [H, y + h * .82, 6.6], [H, y + h * .82, 0], [-H, y + h * .82, 0], T.street, [.8, .8, .8], { snow: .9 }); y += h; continue; }
    let same = 0, sameW = 0, sameS = 0, sameZ = 0, sameH = 0;
    while (x < H - 3) {
      const alike = same > 0; if (alike) same--; const big = !alike && r() < .2 && x < H - 16 && y < H - 34, W = alike ? Math.min(sameW, H - x) : big ? r.range(13, 22) : Math.min(r.range(5.5, 13), H - x); let z1 = big ? r.range(12.2, 14.5) : r.range(5, 8.8), hh = big ? h + r.range(9, 17) : Math.max(5, h * r.range(.80, 1.05) - 1.6), q = big || alike ? 1 : r(), seed = alike ? sameS : r.int(1, 1e9); if (!alike && !big && q >= .12 && r() < T.run) { same = r.int(1, 4); sameW = W; sameS = seed; sameZ = z1; sameH = hh; } if (alike) { z1 = sameZ; hh = sameH; }
      b.push(new THREE.Matrix4().makeTranslation(0, y + .8, 0));
      if (q < .06) { if (lod < 2) { const k = rng(seed); for (let i = 0; i < 3; i++) bush(b, x + 1.5 + i * 2.2, 0, 4 + k() * 3, k.range(1.5, 2.6), lod); } }
      else if (q < .12 && w !== 1) tower(b, seed, T, w, x + W / 2, 5.5, Math.min(W, 8), h * (1.1 + seed % 90 / 100), lod);
      else if (lod < 2) house(b, seed, T, w, x + .1, x + W - .1, .1, z1, hh, lod);
      else { b.pop(); const y1 = y + .8 + hh, wall = rng(seed).pick(T.walls), t = [.9, .87, .82]; flat(b, x, x + W, y + .8, y1, z1, shot); b.seed = seed % 255; b.quad([x, y1, z1], [x + W, y1, z1], [x + W, y1 + 2.6, z1 * .4], [x, y1 + 2.6, z1 * .4], T.roof[0], T.roofTint[seed % T.roofTint.length]); b.box(x, x + W, y + .8, y1, 0, z1, wall, t, { faces: 'lr' }); b.push(new THREE.Matrix4()); }
      b.pop(); x += W;
    }
    const k = rng(row + 5); if (w === 2 && lod < 2 && k() < .7) { const X = k.range(-34, 20); for (let i = 0; i < 16; i++) b.box(X + i * .9, X + i * .9 + .95, y + .8, y + 1.3 + i * .72, 7, 9.4, L.concrete, [1, .93, .9], { raw: 1, topSnow: .5 }); }
    y += h;
  }
  b.ao = null;
}

// What gathers on the outside of anything that has been added to for four hundred years: piers, pipes, ducts, machinery, oriels, gantries.
// x along the wall, y up it, z out of it. Everything goes back to the wall, so nothing hangs in the air
const STEEL = [[.44, .46, .47], [.36, .30, .27], [.52, .50, .45], [.30, .36, .38], [.50, .34, .26]], PALE = [[.93, .88, .80], [.80, .78, .74], [.70, .68, .66]], CREAM = [[1, .96, .93], [.95, .86, .84], [.84, .92, .94]];
function greeble(b, r, w, lod) {
  const C = w === 0 ? PALE : w === 1 ? STEEL : CREAM, layer = w === 0 ? L.masonry : w === 1 ? L.corrugated : L.concrete, col = () => r.pick(C), bit = (x, y, z, W, Y, Z, c, o) => b.box(x, x + W, y, y + Y, z, z + Z, L.concrete, c, { raw: 1, topSnow: .9, faces: 'lrtfb', ...o });
  // piers, all the way up, with a step in them and something pointed on top
  for (let i = 0; i < 4; i++) { const x = r.range(-H + 3, H - 3), y0 = r.range(-H, 16), y1 = Math.min(H - 5, y0 + r.range(13, 46)), c = col(), W = r.range(1.1, 2.2), Z = r.range(12.5, 15); b.box(x - W / 2, x + W / 2, y0, y1, 0, Z, layer, c, { raw: 1, faces: 'lrfb' }); b.box(x - W * .8, x + W * .8, y0, y0 + (y1 - y0) * .45, 0, Z + 1.1, layer, c, { raw: 1, faces: 'lrftb', topSnow: 1 });
    if (lod < 3) for (const q of [.45, .62, .8, 1]) bit(x - W * .75, y0 + (y1 - y0) * q - .4, 0, W * 1.5, .8, Z + .7, c); b.box(x - W * .62, x + W * .62, y1, y1 + .3, Z - W * 1.5, Z + .4, L.concrete, c, { raw: 1 }); if (w === 1) { if (lod < 2) { bit(x - .12, y1, Z - 1, .24, r.range(7, 13), .24, STEEL[3]); bit(x - 1.4, y1 + 5, Z - 1, 2.8, .18, .18, STEEL[3]); } } else pinnacle(b, x, Z - W * .55, W * .5, y1, y1 + r.range(8, 14), w, Math.max(1, lod)); }
  // pipes in bundles, up and along, with collars and brackets
  if (lod < 3) for (let i = 0, n = lod > 1 ? 1 : 3; i < n; i++) { const x = r.range(-H + 3, H - 8), y0 = r.range(-H, 0), y1 = y0 + r.range(22, 40), n = r.int(2, 4), z = r.range(10.8, 12.4); for (let q = 0; q < n; q++) { const R = r.range(.28, .62), X = x + q * 1.4, c = col(), Y1 = y1 - q * 2.2; b.box(X - R, X + R, y0, Y1, z - R, z + R, L.concrete, c, { raw: 1, faces: 'lrf' }); b.box(X - R, X + R, Y1 - R * 2, Y1, 0, z + R, L.concrete, c, { raw: 1, topSnow: 1 }); if (lod < 2) for (let y = y0 + 3; y < Y1; y += lod ? 9 : 4.5) bit(X - R * 1.4, y, z - R * 1.4, R * 2.8, .35, R * 2.8, c); } if (lod < 1) for (let y = y0 + 5; y < y1 - 8; y += 9) bit(x - .8, y, 0, n * 1.4 + .6, .25, z, C[0]); }
  if (lod < 3) for (let i = 0, n = lod > 1 ? 1 : 2; i < n; i++) { const y = r.range(-H + 4, H - 8), x0 = r.range(-H, 0), x1 = Math.min(H, x0 + r.range(24, 50)), z = r.range(11.5, 13.5), c = col(), R = r.range(.7, 1.3); b.box(x0, x1, y, y + R * 2, z - R, z + R, layer, c, { raw: 1, topSnow: 1, faces: 'lrtfbk' }); if (lod < 2) for (let x = x0 + 2; x < x1; x += lod ? 8 : 4) { bit(x, y - .2, z - R - .2, .4, R * 2 + .4, R * 2 + .4, c); if (lod < 1) bit(x + .1, y - .5, 0, .22, .3, z, STEEL[3]); } }
  // panels of machinery (or, in the old town, of carved stone): a slab, covered in smaller and smaller boxes
  for (let i = 0, n = lod > 2 ? 2 : lod > 1 ? 3 : 4; i < n; i++) { const W = r.range(7, 13), Y = r.range(6, 13), x = r.range(-H, H - W), y = r.range(-H, H - Y), z = r.range(10.5, 13.5), c = col(); b.box(x, x + W, y, y + Y, 0, z, layer, c, { raw: 1, topSnow: 1, faces: 'lrtfb' }); if (lod > 2) continue;
    const k = rng(r.int(1, 1e9)), cut = (a, d, e, f, n) => { if (n && (e - a > 1.5 || f - d > 1.5) && (n > 2 || k() < .8)) { const at = k.range(.32, .68); if (e - a > f - d) { const m = a + (e - a) * at; cut(a, d, m, f, n - 1); cut(m, d, e, f, n - 1); } else { const m = d + (f - d) * at; cut(a, d, e, m, n - 1); cut(a, m, e, f, n - 1); } return; } const t = k(), D = t < .18 ? 0 : k.range(.15, 1.5); if (!D) return; bit(a + .10, d + .10, z, e - a - .2, f - d - .2, D, c.map(v => v * k.range(.62, 1.12))); };
    cut(x + .3, y + .3, x + W - .3, y + Y - .3, [5, 4, 3][lod]); if (lod < 1) for (let q = 0; q < 3; q++) { const X = x + k.range(1, W - 1); bit(X, y - k.range(3, 8), z - .5, .16, 8, .16, STEEL[3]); } }
  // small things on the wall between: vents, meters, lamps, little roofs, a dish
  if (lod < 2) for (let i = 0, n = lod ? 16 : 34; i < n; i++) { const x = r.range(-H, H - 2), y = r.range(-H, H - 2), z = r.range(9.2, 11), W = r.range(.5, 1.7), Y = r.range(.4, 1.5), c = col(); bit(x, y, z - 1.4, W, Y, 1.9, c); if (lod < 1) { bit(x + W * .15, y + Y * .2, z + .5, W * .7, Y * .6, .12, c.map(v => v * .55)); if (i % 4 === 0) bit(x + W / 2, y + Y, z, .09, r.range(1.5, 4), .09, STEEL[3]); } }
  // and one thing that sticks right out, so that it shows against the sky
  if (lod < 4 && r() < .75) { const x = r.range(-H + 6, H - 14), y = r.range(-H + 6, H - 12), Z = r.range(19, 29), c = col(); if (w === 1) { for (const X of [0, 5.4]) for (const Y of [0, 3.6]) b.box(x + X, x + X + .5, y + Y, y + Y + .5, 6, Z, L.concrete, STEEL[1], { raw: 1, topSnow: 1, faces: 'lrtfb' }); if (lod < 3) for (let z = 10; z < Z; z += lod > 1 ? 7 : 2.6) { for (const Y of [0, 3.6]) bit(x, y + Y + .05, z, 5.8, .4, .3, STEEL[1]); for (const X of [0, 5.4]) bit(x + X + .1, y, z, .3, 4, .3, STEEL[1]); } bit(x + .6, y - 2.6, Z - 4.5, 4.6, 2.8, 4, c); if (lod < 2) bit(x + 2.7, y - 11, Z - 2.6, .2, 9, .2, STEEL[3]); }
    else { const W = 7.4; for (let q = 0; q < (lod > 2 ? 1 : 4); q++) b.box(x + q * .8, x + W - q * .8, y - (q + 1) * 1.8, y - q * 1.8, 0, Z - 6 - q * 2.6, layer, c, { raw: 1, faces: 'lrfb' }); b.box(x, x + W, y, y + 8, 0, Z - 6, w ? L.whiteArch : L.arcade, c, { faces: 'lrf' }); roof(b, x, x + W, 4, Z - 6, y + 8, 7, L.slate, w ? [.72, .86, .88] : [.34, .42, .44], 'gable', layer, c, lod); if (lod < 3) for (const X of [x, x + W]) pinnacle(b, X, Z - 6, .55, y + 6, y + 15, w, Math.max(1, lod)); } }
}

const rot = (x, y, z) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z)), move = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const Q = Math.PI / 2;
// kind 'h' lies along x, kind 'v' stands along y. The four faces, each with its own z pointing out:
export const FACES = { h: [rot(-Q, 0, 0), rot(Q, 0, 0), rot(0, 0, 0), rot(Math.PI, 0, 0)], v: [0, 1, 2, 3].map(i => rot(0, i * Q, 0)) };
export const VARIANTS = 4, shotOf = (w, kind, variant, face) => ((w * 2 + (kind === 'v' ? 1 : 0)) * VARIANTS + variant) * 4 + face;
export function segment(w, kind, variant, lod) {
  const b = new Builder(), T = DISTRICTS[w][variant]; thaw = T.thaw ?? 1; b.town = variant * 2 + (kind === 'v' ? 1 : 0); const on = (m, f) => { b.push(m); f(); b.pop(); }, r = k => rng(w * 1000 + variant * 100 + k + (kind === 'v' ? 50 : 0)), id = f => shotOf(w, kind, variant, f);
  if (lod > 4) { // a few pixels across: a box wearing its pictures, and just enough roofs to break the line
    FACES[kind].forEach((m, i) => on(m, () => { flat(b, -H, H, -H, H, kind === 'h' && i < 2 ? H + 4 : H + 6, id(i)); if (kind !== 'h' || i > 1) return; const q = r(20 + i); for (let x = -H; x < H - 8;) { const l = q.range(9, 19), y = q.range(-24, 12), d = q.range(9, 14), h = H + q.range(12, 30), t = T.roofTint[q.int(0, T.roofTint.length - 1)], X = Math.min(H, x + l * .8); b.quad([x, y - d, H + 4], [X, y - d, H + 4], [X, y, h], [x, y, h], T.roof[0], t); b.quad([X, y + d, H + 4], [x, y + d, H + 4], [x, y, h], [X, y, h], T.roof[0], t); x += l; } }));
    return b.geometry();
  }
  if (kind === 'h') {
    on(move(0, H, 0), () => rooftops(b, r(1), T, w, lod, variant === 0, id(0), variant ? 1 + w : 0, [0, 1, 0, 2][variant])); // a clock hall, a cathedral, a library
    on(rot(Math.PI, 0, 0).multiply(move(0, H, 0)), () => rooftops(b, r(2), T, w, lod, variant === 0, id(1), variant ? 2 + w : 0, [0, 2, 1, 0][variant]));
    on(move(0, 0, H), () => { stacked(b, r(3), T, w, lod, id(2)); if (lod < 4) { greeble(b, r(13), w, lod); great(b, r(23), T, lod); } }); on(rot(Math.PI, 0, 0).multiply(move(0, 0, H)), () => { stacked(b, r(4), T, w, lod, id(3)); if (lod < 4) { greeble(b, r(14), w, lod); great(b, r(24), T, lod); } });
  } else for (let i = 0; i < 4; i++) on(FACES.v[i].clone().multiply(move(0, 0, H)), () => { stacked(b, r(5 + i), T, w, lod, id(i)); if (lod < 4) { greeble(b, r(15 + i), w, lod); great(b, r(25 + i), T, lod); } });
  return b.geometry();
}

// The cubes some of the big fractals are made of, about 1 unit across.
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
