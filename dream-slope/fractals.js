// The big shapes that hang in the lattice's openings. Each is one small building, repeated by a rule.
import * as THREE from './three.module.min.js';
import { Builder } from './util.js';
import { L } from './textures.js';
import { spike, spire, pinnacle } from './gothic.js';

const WALLS = [L.lancet, L.danchi, L.whiteArch], TINT = [[.95, .87, .74], [.95, .97, .95], [1, .97, .95]], ROOF = [[.70, .24, .16], [.27, .34, .46], [.98, .72, .68]];

// pieces, each about 1 unit across: p a pyramid house, g a gothic tower, t a length of arcaded trunk, o an eight-sided crystal
export function piece(w, kind, lod) {
  const b = new Builder(), c = TINT[w], put = s => b.mat.makeScale(s, s, s);
  if (kind === 'p') { put(1 / 24); b.seed = 30; b.box(-12, 12, 0, 6, -12, 12, WALLS[w], c, { faces: lod ? 'lrkf' : 'lrkfb', glow: w === 1 ? .5 : .2 });
    spike(b, 0, 0, 17.6, 6, 19.4, 4, w === 1 ? L.danchi : w === 0 ? L.roofTile : L.pool, ROOF[w], 0, .5);
    if (!lod) { b.box(-12.5, 12.5, 5.6, 6.3, -12.5, 12.5, L.concrete, c, { raw: 1 }); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pinnacle(b, i * 11.4, j * 11.4, .8, 6, 14, w, 1); b.box(-.1, .1, 19, 22, -.1, .1, L.concrete, [.8, .65, .3], { raw: 1 }); } }
  if (kind === 'g') { put(1 / 60); b.seed = 60; const q = 5; b.box(-q, q, 0, 34, -q, q, L.lancet, c, { faces: 'lrkf', glow: w === 1 ? .8 : .3 }); spire(b, 0, 0, lod ? 6.6 : 5, 34, 60, w, lod ? 3 : 1);
    if (!lod) { for (const y of [11, 22, 34]) b.box(-q - .5, q + .5, y - .5, y + .4, -q - .5, q + .5, L.concrete, c, { raw: 1 }); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { pinnacle(b, i * q, j * q, .8, 0, 43, w, 1); } } }
  if (kind === 't') { put(1 / 40); b.seed = 20; const n = lod ? 5 : 10; b.lathe(0, 0, [[5.2, 0], [3.9, 40]], n, w === 0 ? L.arcade : WALLS[w], c, { snow: 0 }); b.lathe(0, 0, [[4.6, 38], [4.6, 41], [0, 43]], n, w === 0 ? L.roofTile : L.concrete, ROOF[w]);
    if (!lod) for (const y of [10, 20, 30]) b.lathe(0, 0, [[4.3, y - .9], [6, y], [6, y + .5], [4.3, y + .6]], n, L.concrete, c); }
  if (kind === 'o') { put(1 / 40); b.seed = 12; for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const p = k => { const a = k * Math.PI / 2; return [Math.cos(a) * 20, 0, Math.sin(a) * 20]; }, A = p(i), B = p(i + 1), t = [0, s * 20, 0], [u, v] = s > 0 ? [B, A] : [A, B]; b.tri(u, v, t, i & 1 ? L.doors : L.whiteArch, i & 1 ? [1, .93, .92] : c, { snow: s > 0 ? .55 : 0 }); }
    if (!lod) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; spike(b, Math.cos(a) * 19.4, Math.sin(a) * 19.4, 1.3, -2, 3.4, 4, L.concrete, [1, .84, .8]); } }
  return b.geometry();
}

// each rule calls add(matrix, size, kind); everything stays within about 200 m of the middle
const M = () => new THREE.Matrix4(), at = (x, y, z, s) => M().makeScale(s, s, s).setPosition(x, y, z);
const RULES = {
  pyramid(add) { const go = (x, y, z, s, n, d) => { if (!n) { const m = at(x, y, z, s); if (d < 0) m.multiply(M().makeRotationX(Math.PI)); add(m, s, 'p'); return; } const q = s / 4; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) go(x + i * q, y, z + j * q, s / 2, n - 1, d); go(x, y + d * s * .404, z, s / 2, n - 1, d); }; go(0, 0, 0, 330, 4, 1); go(0, 0, 0, 230, 3, -1); },
  minster(add) { const go = (x, y, z, s, n, d) => { const m = at(x, y, z, s); if (d < 0) m.multiply(M().makeRotationX(Math.PI)); add(m, s, 'g'); if (!n) return; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { go(x + i * s * .19, y, z + j * s * .19, s * .62, n - 1, d); go(x + (i + j) * s * .115, y + d * s * .40, z + (j - i) * s * .115, s * .36, n - 1, d); } }; go(0, -20, 0, 230, 3, 1); go(0, -20, 0, 160, 2, -1); },
  tree(add, r) { const go = (m, s, n) => { add(m.clone().multiply(M().makeScale(s, s, s)), s, 't'); if (!n) return; for (let q = 0; q < 3; q++) go(m.clone().multiply(M().makeTranslation(0, s, 0)).multiply(M().makeRotationY(q * 2.0944 + n * .9)).multiply(M().makeRotationZ(.62)), s * .70, n - 1); }; for (const d of [0, Math.PI]) go(M().makeRotationX(d).multiply(M().makeRotationY(r * 9)), d ? 72 : 92, d ? 4 : 5); },
  crystal(add) { const go = (x, y, z, s, n) => { if (!n) { add(at(x, y, z, s), s, 'o'); return; } const q = s / 4; for (const [i, j, k] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) go(x + i * q, y + j * q, z + k * q, s / 2, n - 1); }; go(0, 0, 0, 360, 3); },
  shell(add, r) { const base = M().makeRotationX(.35 + r).multiply(M().makeRotationZ(r * 3)); for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 46; i++) { const f = Math.pow(.93, i), a = i * .30 + arm * 2.0944, q = 165 * f, s = 46 * f; add(base.clone().multiply(M().makeRotationY(a)).multiply(M().makeTranslation(q, (1 - f) * 70 - 20, 0)).multiply(M().makeRotationZ(i * .12)).multiply(M().makeScale(s, s, s)), s, 'f0'); } },
  menger(add) { const hole = (p, q, o) => (p === 1) + (q === 1) + (o === 1) >= 2, u = 30; for (let a = 0; a < 9; a++) for (let b = 0; b < 9; b++) for (let d = 0; d < 9; d++) if (!hole(a % 3, b % 3, d % 3) && !hole(a / 3 | 0, b / 3 | 0, d / 3 | 0)) add(at((a - 4) * u, (b - 4) * u, (d - 4) * u, u * .985), u, 'f0'); },
  cross(add) { const go = (x, y, z, s, n) => { if (!n) { add(at(x, y, z, s * .99), s, 'f0'); return; } const q = s / 3; go(x, y, z, q, n - 1); for (const [i, j, k] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) go(x + i * q, y + j * q, z + k * q, q, n - 1); }; go(0, 0, 0, 350, 3); },
  flake(add, r) { const D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], go = (x, y, z, s, from, n) => { add(at(x, y, z, s), s, 'f0'); if (n) for (let q = 0; q < 6; q++) if (q !== from) { const [a, b, d] = D[q]; go(x + a * s * .75, y + b * s * .75, z + d * s * .75, s / 2, q ^ 1, n - 1); } }; go(0, 0, 0, 170 + 30 * r, -1, 3); },
};
// 'frame' is the lattice itself, smaller, and 'ring' a street bent round on itself with smaller ones strung on it; lattice.js draws both
// Only houses for now: openings hold a smaller frame, or rings of streets. The other shapes come back by naming them here, with their pieces
// ('p', 'g', 't', 'f0' or 'o') below.
export const KINDS = [['frame', 'ring', 'frame', 'ring'], ['frame', 'ring', 'frame'], ['ring', 'frame', 'ring']];
export const PIECES = [[], [], []];
export function grow(kind, r = 0) { const l = []; RULES[kind]((m, s, k) => l.push({ e: m.elements.slice(), size: s, kind: k }), r); return l; }
