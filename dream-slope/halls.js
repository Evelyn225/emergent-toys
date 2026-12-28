// Out over the drop, with nothing under them: a library, a warehouse and a set of white rooms, each of them grown rather than built.
// Every hall has smaller halls on its roof, its sides and underneath, standing on whatever they touch, and those have smaller
// ones. Inside, each is a passage that turns as it goes away from you and gets smaller, with a light at the end.
import * as THREE from './three.module.min.js';
import { rng, clamp } from './util.js';

const W = 10, H = 16, STEP = .85, LONG = 4.8, TAU = 6.28318;
export class Kit { // boxes, and things made of boxes, straight into arrays: there are thousands
  constructor() { this.P = []; this.N = []; this.C = []; this.I = []; this.m = new THREE.Matrix4(); this.stack = []; this.dim = 1; this.q = new THREE.Matrix4(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); }
  in(m, f) { this.stack.push(this.m.clone(), this.dim); this.m.multiply(m); f(); this.dim = this.stack.pop(); this.m.copy(this.stack.pop()); }
  // middle, size, colour. a: below 1 how rough, above 1 how bright. foot darkens the bottom of it
  box(x, y, z, w, h, d, c, a = .75, rx = 0, ry = 0, rz = 0, foot = 1) {
    const q = this.q.makeRotationFromEuler(this.e.set(rx, ry, rz)).setPosition(x, y, z).premultiply(this.m).elements, k = a > 1 ? 1 : this.dim, n0 = Math.hypot(q[0], q[1], q[2]);
    for (let f = 0; f < 6; f++) { const ax = f >> 1, s = f & 1 ? 1 : -1, u = (ax + 1) % 3, v = (ax + 2) % 3, o = this.P.length / 3, S = [w / 2, h / 2, d / 2], nx = q[ax * 4] * s / n0, ny = q[ax * 4 + 1] * s / n0, nz = q[ax * 4 + 2] * s / n0;
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[ax] = s * S[ax]; p[u] = i * S[u]; p[v] = j * S[v]; const g = k * (p[1] < 0 ? foot : 1); this.P.push(q[0] * p[0] + q[4] * p[1] + q[8] * p[2] + q[12], q[1] * p[0] + q[5] * p[1] + q[9] * p[2] + q[13], q[2] * p[0] + q[6] * p[1] + q[10] * p[2] + q[14]); this.N.push(nx, ny, nz); this.C.push(c[0] * g, c[1] * g, c[2] * g, a); }
      s > 0 ? this.I.push(o, o + 1, o + 2, o, o + 2, o + 3) : this.I.push(o, o + 2, o + 1, o, o + 3, o + 2); }
  }
  // a post or a cone with n sides, y its foot. r0 across the bottom, r1 across the top
  cone(x, y, z, r0, r1, h, c, a = .75, n = 6) {
    const q = this.m.elements, k = a > 1 ? 1 : this.dim, s = Math.hypot(q[0], q[1], q[2]), at = (X, Y, Z) => this.P.push(q[0] * X + q[4] * Y + q[8] * Z + q[12], q[1] * X + q[5] * Y + q[9] * Z + q[13], q[2] * X + q[6] * Y + q[10] * Z + q[14]);
    for (let i = 0; i < n; i++) { const o = this.P.length / 3, A = i / n * TAU, B = (i + 1) / n * TAU, m = (A + B) / 2, up = (r0 - r1) / h, l = Math.hypot(1, up), X = Math.sin(m) / l, Y = up / l, Z = Math.cos(m) / l; at(x + Math.sin(A) * r0, y, z + Math.cos(A) * r0); at(x + Math.sin(B) * r0, y, z + Math.cos(B) * r0); at(x + Math.sin(B) * r1, y + h, z + Math.cos(B) * r1); at(x + Math.sin(A) * r1, y + h, z + Math.cos(A) * r1);
      for (let j = 0; j < 4; j++) { this.N.push((q[0] * X + q[4] * Y + q[8] * Z) / s, (q[1] * X + q[5] * Y + q[9] * Z) / s, (q[2] * X + q[6] * Y + q[10] * Z) / s); this.C.push(c[0] * k, c[1] * k, c[2] * k, a); } this.I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  }
  bar(a, b, t, c, l = .7) { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], n = Math.hypot(x, y, z) || 1; this.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, t, n, t, c, l, Math.acos(clamp(y / n, -1, 1)) , Math.atan2(x, z), 0); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Int8BufferAttribute(this.N.map(v => Math.round(v * 127)), 3, true)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 4)); g.setIndex(this.I); return g; }
}
const T = (x, y, z, s = 1) => new THREE.Matrix4().makeScale(s, s, s).setPosition(x, y, z), RZ = a => new THREE.Matrix4().makeRotationZ(a), RY = a => new THREE.Matrix4().makeRotationY(a), RX = a => new THREE.Matrix4().makeRotationX(a);

const INK = [[.52, .09, .08], [.10, .24, .42], [.12, .34, .20], [.66, .46, .16], [.38, .15, .38], [.80, .70, .50], [.17, .16, .20], [.62, .27, .10]], PASTEL = [[.45, .78, .92], [.95, .66, .78], [.98, .84, .50], [.70, .90, .72], [.80, .72, .95]];
const STYLE = {
  library: { wall: [.30, .17, .10], beam: [.44, .27, .15], rib: [.70, .64, .54], floor: [.36, .22, .14], roof: [.20, .34, .32], gold: [.80, .58, .22], lamp: [1, .80, .46], end: [1, .82, .50], pane: [1, .74, .36] },
  store: { wall: [.21, .145, .125], beam: [.36, .20, .13], rib: [.46, .17, .11], floor: [.28, .20, .15], roof: [.42, .13, .09], gold: [.62, .44, .24], lamp: [1, .66, .28], end: [1, .54, .20], pane: [1, .62, .24] },
  room: { wall: [.88, .88, .94], beam: [.93, .92, .97], rib: [.96, .95, .98], floor: [.66, .80, .90], roof: [.94, .68, .76], gold: [.98, .80, .36], lamp: [.80, .93, 1], end: [.70, .92, 1], pane: [.66, .88, 1] },
};
// what is on the shelves. s: which wall; z0 to z1 along it, y the shelf, h the room above it
const SHELF = {
  library(k, r, C, s, y, h, z0, z1, n) { const t = (z1 - z0) / n; for (let i = 0; i < n; i++) { if (r() < .06) continue; const H_ = h * r.range(.55, .92); k.box(s * (W - .75), y + H_ / 2, z0 + (i + .5) * t, r.range(.7, 1.1), H_, t * .86, r.pick(INK), .6, r() < .1 ? .2 : 0); } },
  store(k, r, C, s, y, h, z0, z1, n) { n = Math.max(1, Math.round(n * .45)); const t = (z1 - z0) / n; for (let i = 0; i < n; i++) { const q = Math.min(t * .82, h * r.range(.55, .9)), z = z0 + (i + .5) * t, hot = r() < .42, x = s * (W - .9); if (r() < .1) continue; k.box(x, y + q / 2, z, q, q, q, hot ? [1, .47, .15] : r.pick([[.62, .44, .27], [.50, .32, .18], [.30, .42, .36], [.66, .20, .12]]), hot ? 1.7 : .8, 0, r.range(-.15, .15)); k.box(x, y + q / 2, z, q * 1.04, q * .12, q * 1.04, C.beam); k.box(x, y + q / 2, z, q * 1.04, q * 1.02, q * .14, C.beam); } },
  room(k, r, C, s, y, h, z0, z1, n) { n = Math.max(1, Math.round(n * .4)); const t = (z1 - z0) / n; for (let i = 0; i < n; i++) { const z = z0 + (i + .5) * t, q = Math.min(t, h) * .74, x = s * (W - .3), u = r(); k.box(x, y + h * .46, z, .3, q, q, r.pick(PASTEL), u < .3 ? 1.9 : .5); if (n > 1 && u >= .3) { for (const e of [-1, 1]) k.box(x - s * .2, y + h * .46 + q * .16, z + e * q * .18, .12, q * .2, q * .1, C.beam.map(v => v * .28)); for (const [a, b] of [[-.26, -.08], [-.13, -.17], [0, -.2], [.13, -.17], [.26, -.08]]) k.box(x - s * .2, y + h * .46 + q * b, z + q * a, .12, q * .1, q * .13, C.beam.map(v => v * .28)); } } },
};
// a pointed arch in the plane of the front, from the tops of the walls. n pieces a side
function arch(k, w, y, up, t, d, c, n, z = 0) { for (const s of [-1, 1]) { let p = null; for (let i = 0; i <= n; i++) { const u = i / n, x = s * w * (1 - Math.pow(u, 1.55)), Y = y + up * Math.pow(u, .72); if (p) { const dx = x - p[0], dy = Y - p[1]; k.box((x + p[0]) / 2, (Y + p[1]) / 2, z, t, Math.hypot(dx, dy) + t * .4, d, c, .85, 0, 0, -Math.atan2(dx, dy)); } p = [x, Y]; } } }
// a lamp on a chain, or a string of them
function lantern(k, r, C, x, y, z, l, n = 1) { k.box(x, y - l / 2, z, .10, l, .10, [.12, .11, .11]); for (let i = 0; i < n; i++) { const Y = y - l * (n > 1 ? (i + 1) / n : 1), s = r.range(.8, 1.3); k.cone(x, Y - .75 * s, z, .34 * s, .66 * s, .75 * s, C.lamp, 3.2); k.cone(x, Y, z, .66 * s, .34 * s, .75 * s, C.lamp, 2.4); k.cone(x, Y + .7 * s, z, .7 * s, .06, .5 * s, C.roof); k.box(x, Y - 1.1 * s, z, .1, .8 * s, .1, C.gold); } }
// stairs going round and round, up from where you put them
function spiral(k, C, x, y, z, R, h, n) { k.box(x, y + h / 2, z, .4, h + 2, .4, C.gold); for (let i = 0; i < n; i++) { const a = i * .42, Y = y + i / n * h; k.box(x + Math.sin(a) * R * .55, Y, z + Math.cos(a) * R * .55, R * .52, .16, R, C.beam, .75, 0, a); k.box(x + Math.sin(a) * R, Y + .7, z + Math.cos(a) * R, .1, 1.5, .1, C.gold); } }
function roof(k, r, C, lvl) { // tiled gable, a lantern on the ridge, a chimney that leans
  const e = 11, rh = 6; for (const s of [-1, 1]) { const n = lvl > 2 ? 1 : 3; for (let i = 0; i < n; i++) { const u = (i + .5) / n; k.box(s * (W + .8) * (1 - u), H + .4 + rh * u + (i & 1 ? .12 : 0), -e / 2, (W + 1.2) / n * 1.28, .45, e + 1.2 - i * .2, C.roof.map(v => v * (i & 1 ? .82 : 1)), .8, 0, 0, -s * Math.atan2(rh, W + .8)); } }
  k.box(0, H + rh + .5, -e / 2, .8, .7, e + 2, C.gold); if (lvl > 2) return; k.box(0, H + rh + 2.2, -e / 2, 3, 3.4, 3, C.pane, 2.2); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box(i * 1.6, H + rh + 2.2, -e / 2 + j * 1.6, .35, 3.8, .35, C.rib); k.box(0, H + rh + 4.4, -e / 2, 4.2, .5, 4.2, C.roof); k.cone(0, H + rh + 4.6, -e / 2, 2.5, .05, 7.5, C.roof, .8, 8); k.box(W * .55, H + rh * .8, -e + 2, 1.5, 6, 1.5, C.rib, .85, .05, 0, .08);
}
const N_ = [8, 5, 3, 2], ROWS = [8, 5, 3, 2], EACH = [13, 6, 3, 1], KID = .57;
function hall(k, r, kind, lvl, sides = 'tlrb') {
  const C = STYLE[kind], n = N_[lvl], twist = (r() < .5 ? -1 : 1) * r.range(.05, .10) * (lvl > 1 ? .5 : 1), up = 6.4, y1 = H - up + 1; let z = 0;
  for (let i = 0; i < n; i++) { const q = Math.pow(STEP, i), e = LONG, m = T(0, 0, z).multiply(T(0, H / 2, 0)).multiply(RZ(i * twist)).multiply(T(0, -H / 2 * q, 0, q)); z -= e * q;
    k.in(m, () => { k.dim = Math.pow(.90, i); const rows = Math.max(2, ROWS[lvl] - (i > 3 ? 3 : 0)), each = Math.max(lvl > 2 ? 1 : 2, EACH[lvl] - i), h = (H - 1.6) / rows;
      k.box(0, -.25, -e / 2, W * 2 + 1.4, .5, e, C.floor); if (lvl < 2) for (let q = 0; q < 6; q++) k.box((q - 2.5) * 2.6, .06, -e / 2, 2.3, .16, e * .96, C.floor.map(v => v * r.range(.8, 1.25)));
      for (const s of [-1, 1]) { k.box(s * (W + .15), H / 2, -e / 2, .5, H, e, C.wall, .8); k.box(s * (W - .4), H / 2, -.3, 1.4, H, .6, C.beam); for (let j = 0; j <= rows; j++) k.box(s * (W - .7), .3 + j * h, -e / 2, 1.5, .2, e, C.beam, .75); for (let j = 0; j < rows; j++) SHELF[kind](k, r, C, s, .4 + j * h, h - .25, -e + .3, -.65, each); }
      arch(k, W, y1, up, .95, 1.0, C.rib, [8, 6, 4, 3][lvl]); if (lvl < 2) arch(k, W - 1.1, y1 - .6, up - .6, .35, 1.3, C.gold, 6); for (const s of [-1, 1]) if (lvl < 3) k.bar([s * W, H, 0], [0, H + .2, -e], .4, C.beam);
      k.box(0, H + .1, -e / 2, .8, .7, e, C.beam); if (i % 2 === 0 && lvl < 3) lantern(k, r, C, 0, H, -e / 2, r.range(3, 5.5)); });
  }
  { const q = Math.pow(STEP, n); k.in(T(0, H / 2, z).multiply(RZ(n * twist)).multiply(T(0, 0, 0, q)), () => { const u = r(), glow = r.range(1.5, 2.8); k.box(0, 0, -.3, W * 2, H, .3, C.wall, .8);
      if (lvl < 2 || u < .4) { const w = W * (lvl < 2 ? .62 : r.range(.35, .7)); for (let i = 0; i < 7; i++) { const f = i / 7; k.box(0, -H * .5 + H * .9 * (f + 1 / 14), -.05, w * 2 * Math.sqrt(1 - f * f), H * .9 / 7, .2, C.end.map((v, q) => v * (1 - f * [.1, .45, .5][q])), glow); } k.box(0, -H * .06, .15, .35, H * .86, .3, C.beam); for (const y of [-.26, .02, .24]) k.box(0, H * y, .15, w * 2, .3, .3, C.beam); } // a tall window, redder towards the top
      else if (u < .7) { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (r() < .72) k.box((i - 1) * W * .58, (j - 1) * H * .3, 0, W * .36, H * .2, .3, r() < .7 ? C.pane : C.end, r.range(1.3, 2.8)); }
      else { k.box(0, -H * .16, 0, W * .5, H * .64, .3, C.end, glow); k.box(-W * .3, -H * .16, W * .16, .3, H * .64, W * .42, C.roof, .7, 0, .4); lantern(k, r, C, W * .5, H * .45, 1, H * .35); } // a door left open
      if (lvl < 2) { k.box(1.4, -H / 2 + 2.4, .5, 1.3, 4.8, .5, [.02, .02, .03], .9); k.box(1.4, -H / 2 + 5.4, .5, .95, 1.0, .5, [.02, .02, .03], .9); } }); } // somebody is standing at the end of it
  // the outside: lit windows down both flanks, buttresses, a balcony along the front with people's things on it
  if (lvl < 3) for (const s of [-1, 1]) for (let i = 0; i < (lvl ? 3 : 5); i++) { const Z = -1.8 - i * 3.2; k.box(s * (W + .8), H * .45, Z - 1.6, 1.2, H * .95, .7, C.rib, .85); for (let j = 0; j < (lvl > 1 ? 2 : 4); j++) if (r() < .8) { const h = H * .8 / (lvl > 1 ? 2 : 4); k.box(s * (W + .5), 1.4 + (j + .5) * h, Z, .3, h * .66, 1.5, r() < .6 ? C.pane : C.wall.map(v => v * .4), r() < .7 ? 2.0 : .4); k.box(s * (W + .7), 1.4 + (j + .5) * h, Z, .2, h * .7, .16, C.beam); k.box(s * (W + .85), 1.3 + j * h, Z, .9, .2, 2, C.rib); } }
  k.box(0, -.7, 1.1, W * 2 + 3, .5, 3.4, C.rib); if (lvl < 2) for (let i = 0; i <= 16; i++) k.box(-W - 1.2 + i * (W * 2 + 2.4) / 16, .3, 2.6, .16, 1.6, .16, C.gold); if (lvl < 3) k.box(0, 1.1, 2.6, W * 2 + 2.6, .18, .22, C.gold);
  if (!sides.includes('t')) roof(k, r, C, lvl); else { k.box(0, H + .5, -5, W * 2 + 2, .5, 11, C.rib); }
  if (lvl < 2) { for (let i = 0; i < 5; i++) lantern(k, r, C, r.range(-W, W), -.9, r.range(-1, 2.4), r.range(3, 12), r.int(1, 3)); const s = r() < .5 ? -1 : 1; spiral(k, C, s * (W + 2.6), -.4, 3.4, 2.1, H + 2, 34); }
  if (lvl > 2) return;
  if (lvl === 1 || lvl === 2) for (let i = 0; i < (lvl === 1 ? 2 : 1); i++) { const s = i ? -1 : 1; tower(k, r, C, s * (W - 1), H - 2, -4 - i, r.range(2, 2.9), r.range(11, 24), lvl); }
  const kid = (m, at) => k.in(m, () => { k.dim = 1; hall(k, r, kind, lvl + 1, lvl === 2 ? '' : lvl === 1 && r() < .3 ? at.replace(r.pick(['l', 'r']), '') : at); }), f = lvl & 1 ? .8 : -.8, turn = () => RY(r.range(-.22, .22));
  if (sides.includes('t')) kid(T(r.range(-2, 2), H + .8, f, KID * r.range(.78, 1.16)).multiply(turn()), 'tlr');
  if (sides.includes('l')) kid(T(-W - 1.6, H * .5 + r.range(-1.5, 1.5), f + 1.2, KID * r.range(.78, 1.16)).multiply(RZ(Math.PI / 2)).multiply(turn()), 'tlr');
  if (sides.includes('r')) kid(T(W + 1.6, H * .5 + r.range(-1.5, 1.5), f + 1.2, KID * r.range(.78, 1.16)).multiply(RZ(-Math.PI / 2)).multiply(turn()), 'tlr');
  if (sides.includes('b')) kid(T(r.range(-2, 2), -1.2, f, KID * r.range(.78, 1.16)).multiply(RZ(Math.PI)).multiply(turn()), 'tlr');
}
// behind it all, a wheel: teeth, spokes, windows round the rim, smaller ones running on it
// a clocktower
function tower(k, r, C, x, y, z, w, h, lvl) { k.box(x, y + h / 2, z, w * 2, h, w * 2, C.rib, .85); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { k.box(x + i * w, y + h / 2, z + j * w, .6, h + 1, .6, C.beam); k.cone(x + i * w, y + h + .4, z + j * w, .55, .03, 3.2, C.roof, .8, 4); }
  for (let i = 0; i < 5; i++) { const Y = y + h * (i + .5) / 6.4; if (r() < .8) k.box(x + (i & 1 ? .4 : -.4) * w, Y, z + w, .5 * w, h * .08, .2, C.pane, 2.2); k.box(x, y + h * i / 6.4, z, w * 2.3, .3, w * 2.3, C.gold); }
  const Y = y + h - w * 1.05; for (const [q, a, c, e] of [[1.0, 0, C.gold, .5], [.84, .12, [1, .93, .74], 2.1]]) k.in(T(x, Y, z + w + .1 + a).multiply(RX(Math.PI / 2)), () => { k.cone(0, 0, 0, q * w, q * w, .2, c, e, 12); k.cone(0, .2, 0, q * w, .001, .001, c, e, 12); }); const a = r() * 6; k.box(x + Math.sin(a) * w * .25, Y + Math.cos(a) * w * .25, z + w + .5, w * .10, w * .6, .1, [.03, .03, .04], .6, 0, 0, -a); k.box(x + Math.sin(a * 2.3) * w * .18, Y + Math.cos(a * 2.3) * w * .18, z + w + .5, w * .14, w * .42, .1, [.03, .03, .04], .6, 0, 0, -a * 2.3);
  k.box(x, y + h + .2, z, w * 2.5, .5, w * 2.5, C.gold); k.cone(x, y + h + .4, z, w * 1.35, .04, w * 4.6, C.roof, .8, lvl > 1 ? 4 : 8); }
function wheel(k, r, C, R, lvl) { const n = lvl ? 20 : 64; for (let i = 0; i < n; i++) { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), t = TAU * R / n; k.box(c * R, s * R, 0, R * .055, t * 1.04, R * .07, i & 1 ? C.rib : C.beam, .7, 0, 0, a); k.box(c * R * .9, s * R * .9, 0, R * .03, t * .95, R * .05, C.gold, .5, 0, 0, a); if (i % 2 === 0) { k.box(c * R * 1.055, s * R * 1.055, 0, R * .06, t * .8, R * .05, C.beam, .7, 0, 0, a); k.box(c * R * .95, s * R * .95, R * .012, R * .036, t * .5, R * .06, C.pane, 2.4, 0, 0, a); } }
  const m = lvl ? 6 : 12; for (let i = 0; i < m; i++) { const a = i / m * TAU, c = Math.cos(a), s = Math.sin(a); k.box(c * R * .5, s * R * .5, 0, R * .84, R * .022, R * .03, C.rib, .7, 0, 0, a); if (!lvl) k.box(c * R * .62, s * R * .62, 0, R * .05, R * .32, R * .02, C.gold, .5, 0, 0, a + .7); } k.box(0, 0, 0, R * .16, R * .16, R * .14, C.gold, .5); k.box(0, 0, 0, R * .16, R * .16, R * .14, C.gold, .5, 0, 0, .785); }
// things that have got loose and are leaving, in a long curl
const LOOSE = { library(k, r, C, s) { const c = r.pick(INK); for (const e of [-1, 1]) { k.box(e * .62 * s, .12 * s, 0, 1.25 * s, .10 * s, 1.7 * s, c, .6, 0, 0, e * .35); k.box(e * .58 * s, .22 * s, 0, 1.1 * s, .14 * s, 1.55 * s, [.95, .91, .80], .8, 0, 0, e * .35); } }, store(k, r, C, s) { const hot = r() < .5; k.box(0, 0, 0, s * 1.5, s * 1.5, s * 1.5, hot ? [1, .47, .15] : [.60, .42, .25], hot ? 1.8 : .8); k.box(0, 0, 0, s * 1.58, s * .2, s * 1.58, C.beam); k.box(0, 0, 0, s * .2, s * 1.58, s * 1.58, C.beam); }, room(k, r, C, s) { const c = r.pick(PASTEL); for (const e of [-1, 1]) k.box(e * .75 * s, 0, 0, .2 * s, 3 * s, .3 * s, C.rib); k.box(0, 1.5 * s, 0, 1.7 * s, .2 * s, .3 * s, C.rib); k.box(0, 0, -.05 * s, 1.35 * s, 2.9 * s, .05 * s, C.end, 2.6); k.box(-.45 * s, 0, .5 * s, .12 * s, 2.8 * s, 1.2 * s, c, .5, 0, -.5); } };
// how big it stands, and the clockwork behind it: where each wheel is, how much of its full size, and the big one or a small one
export const HALL = { s: 2.35, cogs: [[9, 19, -17, 1, 0], [-36.4, 31, -17, 1, 1], [39, -14.5, -17, .82, 1]] }, TURN = [.05, -.16];
export function cog(kind, small) { const k = new Kit(); wheel(k, rng(3), STYLE[kind], small ? 11 : 35, small); return k.geometry(); }
export function grown(kind) {
  const k = new Kit(), r = rng({ library: 5, store: 12, room: 21 }[kind]), C = STYLE[kind]; k.in(T(0, 0, 10), () => hall(k, r, kind, 0));
  for (let i = 0; i < 90; i++) { const u = i / 89, a = u * 9 + 3.0, R = 25 + 16 * u; k.in(T(Math.cos(a) * R, 6 + 60 * u, Math.sin(a) * R * .6 - 4).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6))), () => LOOSE[kind](k, r, C, 1.35 * (1 - .62 * u) * r.range(.75, 1.25))); }
  for (const [x, z, R, n, y] of [[-17, 6, 3, 46, -18], [15, -7, 2.6, 60, -14]]) spiral(k, C, x, y, z, R, n * .62, n); // stairs, from nowhere much
  return k.geometry();
}
