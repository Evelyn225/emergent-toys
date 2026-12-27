// The mountain's mesh in strips along the run, and everything that stands on it.
import * as THREE from './three.module.min.js';
import { height, centre, heading, halfWidth, side, cliff, rail, railTop, kicker, seed, zoneOf, BIOMES, CELL, KICK, RAMP, ZONE } from './path.js';
import { rng, clamp, smooth, noise, fbm, merge, paint, hash2 } from './util.js';
import { U, terrainMaterial, solidMaterial, depthMaterial } from './shaders.js';
import { standing } from './people.js';

export const LEN = 48, WRAP = 2880;
const COLS = []; { let a = 0; const q = [0]; while (a < 470) { a += a > 14 && a < 48 ? .85 : .62 + a * .047; q.push(a); } for (let i = q.length - 1; i > 0; i--) COLS.push(-q[i]); COLS.push(...q); }
const FINE = []; { const q = [0]; let a = 0; while (a < 470) { a += a > 14 && a < 48 ? .85 : a < 150 ? Math.min(.62 + a * .047, 2.6) : .62 + a * .06; q.push(a); } for (let i = q.length - 1; i > 0; i--) FINE.push(-q[i]); FINE.push(...q); } // what you are riding on, out to the sides too
const M4 = (x, y, z, rx, ry, rz, s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : s);

const INDEX = [];
function* strip(k, lod) { // positions are relative to (0, 0, -k*LEN)
  const rows = [40, 16, 6][lod], cols = lod === 2 ? COLS.filter((_, i) => i % 2 === 0) : lod ? COLS : FINE, C = cols.length, st = LEN / rows, X = new Float32Array((rows + 3) * C), Y = new Float32Array((rows + 3) * C), t0 = k * LEN;
  for (let r = -1; r <= rows + 1; r++) { const t = t0 + r * st, cx = centre(t); for (let c = 0; c < C; c++) { const o = (r + 1) * C + c; X[o] = cx + cols[c]; Y[o] = height(X[o], t); } if (r % 2) yield; }
  const R = rows + 3, P = new Float32Array(R * C * 3), N = new Float32Array(R * C * 3), T = new Float32Array(R * C * 4), I = INDEX[lod] ? null : [], wrap = ((t0 % WRAP) + WRAP) % WRAP;
  for (let r = 0; r < R; r++) { // first and last rows are skirts that hide the joins
    const rr = clamp(r - 1, 0, rows), skirt = r === 0 || r === R - 1 ? [.25, 1, 3][lod] : 0, t = rr * st, hw = halfWidth(t0 + t);
    for (let c = 0; c < C; c++) {
      const o = r * C + c, g = (rr + 1) * C + c, a = c ? g - 1 : g, b = c < C - 1 ? g + 1 : g, u = g - C, v = g + C; P[o * 3] = X[g]; P[o * 3 + 1] = Y[g] - skirt * (1 + Math.abs(cols[c]) / 60); P[o * 3 + 2] = -t;
      const ax = X[b] - X[a], ay = Y[b] - Y[a], bx = X[v] - X[u], by = Y[v] - Y[u], bz = -2 * st; let nx = -(ay * bz), ny = ax * bz, nz = ay * bx - ax * by; nx = -nx; ny = -ny; const l = Math.hypot(nx, ny, nz) || 1, s = 1 / l; // cross(along, across)
      N[o * 3] = -nx * s; N[o * 3 + 1] = ny * s; N[o * 3 + 2] = nz * s; T[o * 4] = cols[c]; T[o * 4 + 1] = wrap + t; T[o * 4 + 2] = hw;
      if (I && r < R - 1 && c < C - 1) I.push(o, o + 1, o + C, o + 1, o + C + 1, o + C);
    }
  }
  yield; // the sign of a sheared cross product is easy to get wrong, so take it from the slope instead
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const o = (r * C + c) * 3, rr = clamp(r - 1, 0, rows), g = (rr + 1) * C + c, a = c ? g - 1 : g, b = c < C - 1 ? g + 1 : g, dx = (Y[b] - Y[a]) / (X[b] - X[a]), dt = (Y[g + C] - Y[g - C]) / (2 * st) - dx * (X[g + C] - X[g - C]) / (2 * st), l = Math.hypot(dx, 1, dt); N[o] = -dx / l; N[o + 1] = 1 / l; N[o + 2] = dt / l; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('trail', new THREE.BufferAttribute(T, 4)); g.setIndex(new THREE.BufferAttribute(INDEX[lod] ??= new Uint16Array(I), 1)); return g;
}

function pine(seed) { // tiers of drooping, ragged branches; one unit is a metre and it stands 9 tall
  const r = rng(seed), P = [], N = [], C = [], I = [], v = (x, y, z, nx, ny, nz, c) => { P.push(x, y, z); N.push(nx, ny, nz); C.push(...c, .95); return P.length / 3 - 1; }, H = 9, tiers = 13;
  for (let j = 0; j <= 6; j++) { const a = j / 6 * 6.283, c = Math.cos(a), s = Math.sin(a); v(c * .19, -1, s * .19, c, 0, s, [.17, .11, .08]); v(c * .03, H * .95, s * .03, c, 0, s, [.2, .13, .09]); if (j) { const q = P.length / 3; I.push(q - 4, q - 3, q - 1, q - 4, q - 1, q - 2); } }
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1), y0 = .95 + f * (H - 1.5), R = (2.15 * Math.pow(1 - f, .85) + .22) * r.range(.88, 1.1), n = Math.round(11 - f * 5);
    for (let q = 0; q < n; q++) {
      const a = (q + r() * .55 + (i & 1) * .5) / n * 6.283, l = R * r.range(.76, 1.12), ca = Math.cos(a), sa = Math.sin(a), wide = l * .34 + .1, seg = 3, dr = r.range(.32, .52), pts = [];
      for (let e = 0; e <= seg; e++) { const u = e / seg, d = l * u, y = y0 + .30 * (1 - f) + .10 * l * Math.sin(u * 2.2) - dr * l * u * u, w = wide * (e === seg ? .12 : Math.sin((.16 + u * .84) * 2.7) * (e & 1 ? 1.12 : .82)), g = [.030 + .045 * u, .075 + .075 * u, .062 + .035 * u]; const m = v(ca * d, y + w * .18, sa * d, ca * .25, .94, sa * .25, g), L = v(ca * d - sa * w, y - w * .34, sa * d + ca * w, ca * .3 - sa * .6, .7, sa * .3 + ca * .6, g), Rr = v(ca * d + sa * w, y - w * .34, sa * d - ca * w, ca * .3 + sa * .6, .7, sa * .3 - ca * .6, g); pts.push([L, m, Rr]); }
      for (let e = 0; e < seg; e++) for (const k of [0, 1]) I.push(pts[e][k], pts[e + 1][k], pts[e][k + 1], pts[e][k + 1], pts[e + 1][k], pts[e + 1][k + 1]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); return g;
}
const farPine = () => { const g = merge([[2.1, 3.6, 2.4], [1.55, 3.4, 4.6], [.95, 3.1, 7.2]].map(([r, h, y]) => paint(new THREE.ConeGeometry(r, h, 7, 1, true), [.045, .105, .080], .95, M4(0, y, 0, 0, y, 0, 1)))), n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const y = n.getY(i) + .40, l = Math.hypot(n.getX(i), y, n.getZ(i)); n.setXYZ(i, n.getX(i) / l, y / l, n.getZ(i) / l); } return g; }; // the tops of the branches, which is where the snow is
// corners that share a place share a normal, so that a round thing looks round
function soften(g) { const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`; for (let i = 0; i < p.count; i++) { const k = key(i), a = m.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); m.set(k, a); } for (let i = 0; i < p.count; i++) { const a = m.get(key(i)), l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } }
function boulder(seed) { const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = .74 + .34 * noise(x * 1.5 + seed * 7, y * 1.5 + z * 1.9) + .16 * Math.abs(noise(x * 4 + seed, z * 4 - y * 3)); p.setXYZ(i, x * d * 1.15, y * d * .85, z * d); } g.computeVertexNormals(); soften(g); return paint(g, [.5, .47, .43], .95); }
// A crag of bedded rock: a few buttresses leaning together, each a pile of beds that step back as they go up, so there are
// ledges for the snow. The corners run up through the beds, the way joints do. It faces +z, stands about 20 m tall and 11
// wide. The colour is how open each corner is to the sky.
function crag(seed, far) {
  const r = rng(seed * 31 + 2), P = [], N = [], C = [], masses = [], S = far ? 11 : 26;
  const spots = [[r.range(-.8, .8), -2.2, 4.3, 1], [-3.3 + r.range(-.5, .4), -1.0, 3.1, r.range(.66, .86)], [3.2 + r.range(-.4, .5), -1.2, 3.2, r.range(.58, .82)], [r.range(-1.8, 1.8), .5, 2.8, r.range(.28, .46)]];
  for (const [x, z, w, tall] of spots) masses.push({ x, z, w, h: 18.5 * tall, turn: r() * 6, lean: r.range(-.05, .05), key: r() * 90, shade: r.range(.88, 1.06) });
  const open = (x, y, z, me) => { let o = 1; for (const b of masses) if (b !== me) { const d = Math.hypot(x - b.x, z - b.z) - b.w; if (y < b.h && d < 1.6) o -= (1.6 - Math.max(d, -.3)) * (b.z > z - .3 ? .20 : .10); } return clamp(o * (.70 + .30 * clamp(y / 5)), .30, 1); };
  const tri = (a, b, c, me, dim = 1) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1; for (const p of [a, b, c]) { P.push(...p); N.push(m[0] / l, m[1] / l, m[2] / l); const o = open(p[0] + m[0] / l * .3, p[1], p[2] + m[2] / l * .3, me) * dim; C.push(o * me.shade, o, o, .95); } };
  for (const b of masses) {
    // the outline seen from above: blocks that stand forward and notches between them, the same all the way up
    const plan = Array.from({ length: S }, (_, i) => { const a = i / S * 6.28318 + b.turn, q = Math.floor(i / (far ? 1.6 : 3.2)); return { a: a + r.range(-.06, .06), k: .89 + .13 * noise(q * 1.7 + b.key, seed) + .08 * noise(i * .9 + b.key, 4) }; });
    const beds = far ? 5 : Math.max(5, Math.round(b.h / 1.55)), ring = (y, k, chip) => plan.map((p, i) => { const g = b.w * k * (p.k + .13 * noise(i * .55 + b.key, y * .5) - chip * Math.max(0, noise(i * .8 + 9, y * 1.3 + b.key))); return [b.x + Math.cos(p.a) * g + b.lean * y, y + .28 * noise(i * .3 + b.key, y * .4), b.z + Math.sin(p.a) * g * .85 - y * .10]; });
    let y = -3, k = 1.16, last = null;
    for (let j = 0; j < beds; j++) {
      const f = (j + 1) / beds, top = -3 + (b.h + 3) * f + (j < beds - 1 ? r.range(-.35, .35) : 0), k1 = k * r.range(.965, 1.02), foot = ring(y, k, .30), head = ring(top, k1, .30);
      const band = (A, B, dim) => { for (let i = 0; i < S; i++) { const q = (i + 1) % S; if ((i + j) & 1) { tri(A[q], A[i], B[i], b, dim); tri(A[q], B[i], B[q], b, dim); } else { tri(A[q], A[i], B[q], b, dim); tri(A[i], B[i], B[q], b, dim); } } };
      if (last) band(last, foot, 1); band(foot, head, 1); last = head; y = top; k = k1 * (j === beds - 2 ? r.range(.70, .86) : r() < .45 ? r.range(.80, .90) : r.range(.97, 1.05));
    }
    const m = [0, 1, 2].map(q => last.reduce((s, p) => s + p[q], 0) / S); m[1] += .25; for (let i = 0; i < S; i++) tri(last[(i + 1) % S], last[i], m, b);
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return o;
}
function twigs() { const r = rng(8), l = []; for (let i = 0; i < 16; i++) { const h = r.range(.16, .5), g = new THREE.ConeGeometry(.007, h, 3, 1, true); g.translate(0, h / 2, 0); l.push(paint(g, r.pick([[.52, .40, .22], [.40, .28, .16], [.62, .52, .30]]), .9, M4(r.range(-.22, .22), -.03, r.range(-.22, .22), r.range(-.4, .4), r() * 6, r.range(-.4, .4), 1))); } return merge(l); }

const bx = (w, h, d, c, x, y, z, a = .7) => paint(new THREE.BoxGeometry(w, h, d), c, a, M4(x, y, z, 0, 0, 0, 1)), cy = (a, b, h, c, x, y, z, q = .7, n = 12) => paint(new THREE.CylinderGeometry(a, b, h, n), c, q, M4(x, y, z, 0, 0, 0, 1));
const RED = [.74, .11, .06], BLK = [.05, .05, .06];
// things that have no business being on a mountain
const PROPS = {
  torii: () => merge([cy(.19, .23, 9, RED, -2.9, 1.4, 0), cy(.19, .23, 9, RED, 2.9, 1.4, 0), cy(.27, .3, .8, BLK, -2.9, .1, 0), cy(.27, .3, .8, BLK, 2.9, .1, 0), bx(6.9, .3, .26, RED, 0, 4.75, 0), bx(8.1, .32, .42, RED, 0, 5.85, 0), bx(8.7, .2, .6, BLK, 0, 6.1, 0), bx(.5, .8, .2, RED, 0, 5.3, 0), ...[-1.9, -.7, .7, 1.9].map(x => bx(.22, .55, .02, [.95, .94, .9], x, 4.4, .12))]),
  gate: () => { // what is left of a church: pointed arches one inside another, and nothing behind them
    const l = [], ST = [[.70, .64, .55], [.60, .55, .47], [.50, .46, .41]], seg = 11;
    for (let q = 0; q < 3; q++) { const W = 3.5 + q * .42, d = 1.25 - q * .34, y0 = 3.6; for (const s of [-1, 1]) { l.push(bx(.44, y0 + 5, d - .03, ST[q], s * (W + .2), y0 / 2 - 2.5, 0, .9), bx(.62, .22, d + .16, ST[0], s * (W + .2), y0, 0, .9)); let p = null; const R = W * 1.9 + .2; // each side is an arc about a point past the other side
      for (let i = 0; i <= seg; i++) { const a = i / seg * Math.acos((R - W - .2) / R), X = s * (Math.cos(a) * R - (R - W - .2)), Y = y0 + Math.sin(a) * R; if (p) { const dx = X - p[0], dy = Y - p[1]; l.push(paint(new THREE.BoxGeometry(.46, Math.hypot(dx, dy) + .12, d + (i & 1) * .07 + (s > 0 ? .02 : 0)), ST[(q + (i & 1)) % 3], .9, M4((X + p[0]) / 2, (Y + p[1]) / 2, 0, 0, 0, -Math.atan2(dx, dy), 1))); } p = [X, Y]; } } }
    for (const s of [-1, 1]) { l.push(bx(1.1, 13.2, 1.5, ST[1], s * 5.2, 1.6, 0, .9), bx(1.5, .3, 1.9, ST[0], s * 5.2, 4, 0, .9), bx(1.4, .3, 1.8, ST[0], s * 5.2, 8.3, 0, .9), paint(new THREE.ConeGeometry(.95, 4.4, 4, 1).toNonIndexed(), ST[0], .9, M4(s * 5.2, 10.6, 0, 0, Math.PI / 4, 0, 1)), bx(.7, 10, 1.1, ST[2], s * 6.3, 0, 0, .9), paint(new THREE.BoxGeometry(.6, 4.4, .8), ST[1], .9, M4(s * 5.9, 5.6, 0, 0, 0, s * .32, 1)));
      for (let i = 0; i < 4; i++) l.push(paint(new THREE.ConeGeometry(.16, .7, 4), ST[0], .9, M4(s * (3.5 - i * .85), 9.6 + i * .72, 0, 0, 0, 0, 1))); }
    l.push(paint(new THREE.TorusGeometry(.62, .13, 6, 18), ST[0], .9, M4(0, 11.9, 0, 0, 0, 0, 1)), bx(.16, 1.5, .16, ST[0], 0, 13.1, 0, .9), bx(.8, .16, .16, ST[0], 0, 13.3, 0, .9)); const u = l.map(g => g.index ? g : (g.setIndex([...Array(g.attributes.position.count).keys()]), g)); return merge(u); },
  rail: () => merge([paint(new THREE.CylinderGeometry(.075, .075, 4.1, 10), [.80, .13, .08], .25, M4(0, -.07, 0, Math.PI / 2, 0, 0, 1)), bx(.05, .02, 4.1, [1, .72, .42], 0, .005, 0, 1.7), cy(.045, .06, 2.4, BLK, 0, -1.3, 0, .4, 8), bx(.5, .05, .05, BLK, 0, -.5, 0, .4)]),
  lamp: () => merge([cy(.05, .09, 5, BLK, 0, 2.3, 0, .5), cy(.12, .14, .5, BLK, 0, .2, 0, .5), bx(.9, .05, .05, BLK, .4, 4.75, 0), cy(.05, .2, .22, BLK, .8, 4.62, 0, .5), paint(new THREE.SphereGeometry(.15, 12, 8), [1, .82, .5], 5, M4(.8, 4.46, 0, 0, 0, 0, 1))]),
  vending: () => { const l = [bx(1.05, 1.9, .75, [.85, .87, .88], 0, .9, 0, .35), bx(.96, .22, .03, [.8, .08, .1], 0, 1.72, .375, 2.2), bx(.9, .82, .02, [.75, .9, 1], 0, 1.2, .372, 2.6), bx(.9, .5, .03, [.8, .1, .1], 0, .52, .376, .4), bx(.55, .17, .04, BLK, 0, .26, .38)], r = rng(4); for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) l.push(cy(.035, .035, .16, r.pick([[.9, .15, .1], [.1, .5, .8], [.95, .8, .1], [.1, .6, .3], [.95, .95, .95], [.4, .2, .1]]), -.38 + i * .109, .93 + j * .26, .4, 1.5, 8)); return merge(l); },
  door: () => merge([bx(.14, 3.2, .2, [.93, .90, .84], -.55, .6, 0), bx(.14, 3.2, .2, [.93, .90, .84], .55, .6, 0), bx(1.24, .14, .2, [.93, .90, .84], 0, 2.2, 0), bx(1.4, .1, .3, [.93, .90, .84], 0, 2.32, 0), bx(.96, 2.12, .02, [1, .86, .58], 0, 1.06, -.05, 3.2), paint(new THREE.BoxGeometry(.96, 2.1, .06), [.62, .20, .18], .5, new THREE.Matrix4().makeTranslation(-.48, 1.06, .06).multiply(new THREE.Matrix4().makeRotationY(-1.0)).multiply(new THREE.Matrix4().makeTranslation(.48, 0, 0)))]),
  phone: () => { const l = [bx(1, .12, 1, [.7, .72, .72], 0, 0, 0), bx(1.06, .2, 1.06, [.12, .45, .42], 0, 2.3, 0), bx(.8, .1, .8, [1, .97, .85], 0, 2.15, 0, 4), bx(.42, .55, .22, [.18, .62, .32], 0, 1.2, -.34, .4), bx(.6, .04, .3, [.75, .75, .75], 0, .88, -.3)]; for (const [x, z] of [[-.49, -.49], [.49, -.49], [-.49, .49], [.49, .49]]) l.push(bx(.06, 2.3, .06, [.78, .8, .8], x, 1.1, z, .3)); for (const y of [.75, 1.5]) l.push(bx(.98, .04, .04, [.78, .8, .8], 0, y, -.49, .3), bx(.04, .04, .98, [.78, .8, .8], -.49, y, 0, .3), bx(.04, .04, .98, [.78, .8, .8], .49, y, 0, .3)); return merge(l); },
  chair: () => merge([bx(.46, .05, .46, [.62, .40, .24], 0, .46, 0), ...[[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].map(([x, z]) => bx(.045, .6, .045, [.5, .32, .2], x, .18, z)), bx(.045, .55, .045, [.5, .32, .2], -.2, .72, -.2), bx(.045, .55, .045, [.5, .32, .2], .2, .72, -.2), bx(.44, .12, .03, [.62, .40, .24], 0, .92, -.2), bx(.44, .07, .03, [.62, .40, .24], 0, .7, -.2)]),
};
export const LINES = ['待ってますね', '起きてください', 'ここにいます', '静かに待っています', 'もう一度言ってください', '周りの会話みたいですね', '用があれば声をかけてください', '出口→', '次は 夢', '止まれ'];
function signTexture() { const c = document.createElement('canvas'); c.width = 1024; c.height = 1280; const x = c.getContext('2d'); LINES.forEach((s, i) => { const y = i * 128, bg = ['#f3efe2', '#1c4f9c', '#f3efe2', '#0f7a55', '#f0c22c', '#f3efe2', '#1c4f9c', '#0f7a55', '#f3efe2', '#c62a28'][i], dark = bg === '#f3efe2' || bg === '#f0c22c'; x.fillStyle = bg; x.fillRect(0, y, 1024, 128); x.strokeStyle = dark ? '#20222a' : '#fff'; x.lineWidth = 5; x.strokeRect(8, y + 8, 1008, 112); x.fillStyle = dark ? '#20222a' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '70px DreamSign'; x.fillText(s, 512, y + 68, 960); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// how bare the hill is here, 0 snow to 1 none: the same sum as the ground's shader, read out of the same noise
export function bareness(x, t) {
  const im = U.uNoise.value?.image; if (!im) return 0; const N = im.width, at = (q, ch) => { const X = Math.floor(((x / q % 1) + 1) % 1 * N), Z = Math.floor(((-t / q % 1) + 1) % 1 * N); return im.data[(Z * N + X) * 4 + ch] / 255; };
  const dx = height(x + .7, t) - height(x - .7, t), dt = height(x, t + .7) - height(x, t - .7), up = 1.4 / Math.hypot(dx, 1.4, dt), hw = halfWidth(t);
  return smooth(.86, 1.02, at(180, 1) * .50 + at(40, 0) * .55 + at(6, 0) * .28 + .26 * smooth(.07, .24, 1 - up)) * smooth(hw + 1.4, hw + 5, Math.abs(x - centre(t)));
}

// the neon beside the run: a dark board on a post, a line of tube round it and a word down the middle, dark by day
const NEON = [['夢', 'の', '湯'], ['出', '口'], ['ラ', '|', 'メ', 'ン'], ['喫', '茶']], TUBE = [['#ff3d7a', '#ffd0e0'], ['#2ef0b0', '#d8fff2'], ['#35c8ff', '#dcf6ff'], ['#ffb02e', '#fff0cc']];
const LAMP = new THREE.Color(1, .72, .38), COLD = new THREE.Color(.7, .88, 1);
function neonTexture() { const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#05060a'; x.fillRect(0, 0, 1024, 1024); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; NEON.forEach((w, i) => { const X = i * 256, [a, b] = TUBE[i], line = f => { x.strokeStyle = a; x.lineWidth = 13; f(); x.strokeStyle = b; x.lineWidth = 5; f(); }; line(() => x.strokeRect(X + 24, 24, 208, 976)); const H = 900 / w.length; w.forEach((s, j) => { const y = 62 + H * (j + .5); if (s === '|') return line(() => { x.beginPath(); x.moveTo(X + 128, y - 70); x.lineTo(X + 128, y + 70); x.stroke(); }); x.font = `${Math.min(158, H * .8)}px DreamSign, sans-serif`; line(() => x.strokeText(s, X + 128, y)); }); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return t; }

export class Terrain {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group); this.mat = terrainMaterial(); this.chunks = new Map(); this.hit = []; this.arches = [];
    this.pineMat = solidMaterial({ cap: .62, double: true, sway: true }); const solid = solidMaterial({ cap: .9 }), bare = solidMaterial({ cap: .45 }), twig = solidMaterial({ double: true, sway: true });
    const inst = (g, m, n, near) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.count = 0; q.near = near; this.group.add(q); return q; };
    this.sets = { pine0: inst(pine(1), this.pineMat, 500, 1), pine1: inst(pine(2), this.pineMat, 500, 1), pineFar: inst(farPine(), this.pineMat, 9000), rock0: inst(boulder(1), solidMaterial({ cap: 1, rock: true }), 700, 1), rock1: inst(boulder(2), solidMaterial({ cap: 1, rock: true }), 700, 1), twig: inst(twigs(), twig, 2400, 1) };
    const stone = solidMaterial({ cap: 1, crag: true }); for (let i = 0; i < 3; i++) { this.sets['crag' + i] = inst(crag(i + 1), stone, 260, 1); this.sets['cragFar' + i] = inst(crag(i + 1, true), stone, 900); }
    for (let i = 0; i < 4; i++) this.sets['who' + i] = inst(standing(i + 1), bare, 60, 1); for (const k in PROPS) this.sets[k] = inst(PROPS[k](), solid, k === 'rail' ? 240 : 60, 1);
    this.neonMat = solidMaterial({ map: neonTexture(), double: true }); this.glows = []; this.glowC = TUBE.map(t => new THREE.Color(t[0])); for (let i = 0; i < 4; i++) { this.sets['neon' + i] = inst(merge([bx(.10, 4.6, .10, [.12, .12, .14], -.62, 1.9, -.06), bx(1.02, 3.42, .12, [.03, .03, .04], 0, 2.7, -.07), bx(.7, .06, .06, [.12, .12, .14], -.32, 3.9, -.06), bx(.7, .06, .06, [.12, .12, .14], -.32, 1.5, -.06)]), solid, 40, 1); const g = new THREE.PlaneGeometry(.98, 3.38); g.translate(0, 2.7, 0); const uv = g.attributes.uv; for (let q = 0; q < 4; q++) uv.setX(q, (i + uv.getX(q)) / 4); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(16).fill(3.6), 4)); for (let q = 0; q < 4; q++) for (let j = 0; j < 3; j++) g.attributes.color.setComponent(q, j, 1); this.sets['tube' + i] = inst(g, this.neonMat, 40, 0); }
    this.signMat = solidMaterial({ map: signTexture(), double: true }); this.sets.post = inst(merge([bx(.08, 2.6, .08, [.35, .36, .38], -.8, .9, -.03), bx(.08, 2.6, .08, [.35, .36, .38], .8, .9, -.03), bx(2.3, .06, .1, [.35, .36, .38], 0, 2.12, -.03)]), solid, 60, 1);
    this.boards = LINES.map((_, i) => { const g = new THREE.PlaneGeometry(2.4, .5); g.translate(0, 1.82, .03); const uv = g.attributes.uv; for (let q = 0; q < 4; q++) uv.setY(q, 1 - (i + 1 - uv.getY(q)) / LINES.length); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(16).fill(1.12), 4)); return inst(g, this.signMat, 12, 1); });
  }
  things(k) { // what stands on this strip, the same every time it is asked
    const r = rng(k * 13 + 5 + seed * 7919), l = [], put = (kind, x, t, s, ry, sink = 0, rad = 0, lean = 0, sy = s) => { const y = height(x, t) - sink; l.push({ kind, x, y, t, s, ry, rad, lean, sy }); }, t0 = k * LEN;
    const steep = (x, t) => Math.hypot(height(x + 1, t) - height(x - 1, t), height(x, t + 1) - height(x, t - 1)) / 2;
    for (let i = 0; i < 210; i++) { const a = 11 + Math.pow(r(), 1.1) * 165, sg = r() < .5 ? -1 : 1, t = t0 + r() * LEN, x = centre(t) + sg * a, d = fbm(x / 70 + 9, t / 70, 2) + (a > 34 ? .24 : -.14) + (side(t) * sg < -.1 && a > 24 ? .12 : 0); if (d < .24 + r() * .26 || steep(x, t) > 1.1 || Math.abs(x - Math.round(x / CELL) * CELL) < 56) { r(); continue; } put('pine', x, t, r.range(.55, 1.35) * (a < 18 ? .75 : 1), r() * 6.28, .25, .45, r.range(-.05, .05)); }
    if (k > 1) { const w = rng(k * 17 + 3 + seed * 7919); if (w() < .25) { const a = 20 + w() * 50, t = t0 + w() * LEN, x = centre(t) + (w() < .5 ? -a : a); if (steep(x, t) < .7) put('door', x, t, 1.55, w.range(-.4, .4), .08); } }
    for (let i = 0; i < 15; i++) { const a = 7.5 + r() * r() * 75, t = t0 + r() * LEN, x = centre(t) + (r() < .5 ? -a : a), s = r() < .16 ? r.range(1.4, 3.2) : r.range(.18, .8); if (a - s * 1.3 > 6.5) put('rock', x, t, s, r() * 6.28, s * .32, s * .95); }
    for (let i = 0; i < 46; i++) { const a = 5 + r() * r() * 32, t = t0 + r() * LEN, x = centre(t) + (r() < .5 ? -a : a); if (noise(x / 9, t / 9) > -.15) put('twig', x, t, r.range(.7, 1.5), r() * 6.28); }
    const rc = rng(k * 29 + 11 + seed * 7919); // the cliffs, and now and then an outcrop on the edge of things
    for (const sg of [-1, 1]) for (let i = 0; i < 9; i++) { const t = t0 + (i + rc()) * LEN / 9, c = cliff(t, sg), sy = c.tall / 17 * rc.range(.85, 1.2), s = clamp(c.tall / 19, .5, 1.05) * rc.range(.8, 1.15), lean = rc.range(-.05, .03); if (c.tall < 4) continue; put('crag', centre(t) + sg * (c.a + .6), t, s, -heading(t) - sg * (Math.PI / 2 + rc.range(-.35, .35)), .8, 3.4, lean, sy); if (i % 2) put('crag', centre(t) + sg * (c.a + 7), t, s * .8, -heading(t) - sg * (Math.PI / 2 + rc.range(-.5, .5)), 1.5, 0, lean, sy * .62); }
    if (rc() < .5) { const sg = side(t0) > 0 ? -1 : 1, t = t0 + rc() * LEN, a = rc.range(15, 27), m = rc.int(2, 5); for (let i = 0; i < m; i++) { const s = rc.range(.28, .62); put('crag', centre(t) + sg * (a + rc.range(0, 7)), t + rc.range(-6, 6), s, rc() * 6.28, 1.2, 3.6, rc.range(-.12, .12), s * rc.range(.7, 1.15)); } }
    if (k > 1) {
      const face = t => -heading(t), q = r(), t = t0 + r() * LEN * .5 + 8, sg = r() < .5 ? -1 : 1, near = a => centre(t) + sg * a;
      const kick = [-30, -15, -1, 20, 40, 60].some(d => kicker(t + d) > 0 || rail(t + d)) || kicker(Math.floor(t / KICK) * KICK + KICK / 2 - 1) > 0 && Math.abs(t % KICK - KICK / 2 - 45) < 75; // leave ramps, rails and landings clear
      const church = BIOMES[zoneOf(Math.floor(t0 / ZONE))].town !== 1 && r.chance(.6);
      if (q < .13 && !kick && church) { const n = r.chance(.5) ? r.int(3, 6) : 1; for (let i = 0; i < n; i++) { const tt = t + i * 6.5; put('gate', centre(tt), tt, 1.5, face(tt), .5); } }
      else if (q < .11 && !kick) { const n = r.chance(.4) ? r.int(3, 7) : 1; for (let i = 0; i < n; i++) { const tt = t + i * 3.4; put('torii', centre(tt), tt, 1.55, face(tt), .4); } }
      else if (q < .26) { const n = r.int(1, 5); for (let i = 0; i < n; i++) { const tt = t + r() * 14, x = centre(tt) + sg * r.range(8, 26); if (steep(x, tt) < .9) put('who' + r.int(0, 3), x, tt, r.range(.92, 1.06), r.chance(.6) ? r() * 6.28 : face(tt), .1, .35); } }
      else if (q < .36) put('vending', near(7.4), t, 1.1, face(t) - sg * .7, .08, .7); else if (q < .50) for (let i = 0; i < 4; i++) { const tt = t + i * 11; put('lamp', centre(tt) + sg * 6.6, tt, 1, face(tt) + (sg > 0 ? Math.PI : 0), .1, .15); }
      else if (q < .60) put('door', near(r.range(6, 11)), t, 1.55, face(t) + r.range(-.3, .3), .05); else if (q < .66) put('phone', near(8.2), t, 1.1, face(t) - sg * .5, .05, .7); else if (q < .71) { const n = r.int(3, 9); for (let i = 0; i < n; i++) put('chair', near(9 + (i % 3) * 1.1), t + (i / 3 | 0) * 1.2, 1, face(t) + Math.PI, .08, .3); }
      if (r() < .30) { const s = r() < .5 ? -1 : 1, tt = t0 + LEN * .8; put('post', centre(tt) + s * 7.2, tt, 1.25, face(tt) - s * .3, .05, .3); l[l.length - 1].line = r.int(0, LINES.length - 1); }
    }
    if (k > 1) { const w = rng(k * 41 + 7 + seed * 7919); if (w() < .62) { const n = w.int(1, 3), sg = w() < .5 ? -1 : 1, a = w.range(8.2, 11), t = t0 + w() * LEN * .7; for (let i = 0; i < n; i++) { const tt = t + i * 9, x = centre(tt) + sg * (a + i * .8); if (steep(x, tt) < .8 && !l.some(o => o.kind !== 'twig' && Math.abs(o.t - tt) < 2.5 && Math.abs(o.x - x) < 2.5)) put('neon' + w.int(0, 3), x, tt, w.range(1, 1.35), -heading(tt) - sg * .35, .1, .2); } } }
    for (let t = Math.ceil(t0 / 4) * 4; t < t0 + LEN; t += 4) { const q = rail(t); if (q) { const y = railTop(t, q); l.push({ kind: 'rail', x: centre(t) + q.off, y, t, s: 1, ry: -heading(t), rad: 0, lean: Math.atan((railTop(t + 1, q) - railTop(t - 1, q)) / 2) }); } }
    return l;
  }
  // every door leads to some other door
  door(t) { for (let k = Math.floor(t / LEN) + 40 + Math.floor(Math.random() * 500), i = 0; i < 80; i++, k++) { const o = this.things(k).find(o => o.kind === 'door'); if (o) return o; } return null; }
  // made a little at a time: a millisecond or so of the next strip each frame, so no single frame has to wait for it
  *make(k, lod) { let c = this.chunks.get(k); const things = c ? c.things : this.things(k); yield; const g = yield* strip(k, lod); yield; g.computeBoundingSphere(); if (!c) { c = { mesh: new THREE.Mesh(undefined, this.mat), things }; this.chunks.set(k, c); this.group.add(c.mesh); this.laid = -1e9; } else c.mesh.geometry.dispose(); c.lod = lod; c.mesh.geometry = g; }
  // one call a frame. A budget of 1 is that slow drip; more than 1 makes that many strips on the spot
  update(tt, off, budget, reach) {
    const k0 = Math.floor(tt / LEN), want = []; for (let k = k0 - 3; k <= k0 + Math.ceil(reach / LEN); k++) { const d = Math.max(0, k * LEN - tt), lod = d < 130 ? 0 : d < 430 ? 1 : 2, c = this.chunks.get(k); if (!c || c.lod > lod) want.push([c ? d + 150 : d, k, lod]); }
    want.sort((a, b) => a[0] - b[0]); const spot = budget !== 1; if (spot) this.job = null;
    if (spot) for (const [, k, lod] of want.slice(0, budget)) for (const _ of this.make(k, lod));
    let gone = null; for (const [k, c] of this.chunks) { if (k < k0 - 4 || k > k0 + 60) gone = k; else c.mesh.position.set(-off.x, -off.y, -k * LEN - off.z); } if (gone !== null) { const c = this.chunks.get(gone); this.group.remove(c.mesh); c.mesh.geometry.dispose(); this.chunks.delete(gone); }
    if (Math.abs(tt - (this.laid ?? -1e9)) > 12 || this.offz !== off.z || this.offy !== off.y) { this.laid = tt; this.offz = off.z; this.offy = off.y; this.lay(tt, off); }
    else if (!spot && want.length) { if (!this.job || !want.some(w => w[1] === this.job.k && w[2] === this.job.lod)) this.job = { k: want[0][1], lod: want[0][2], it: this.make(want[0][1], want[0][2]) }; const end = performance.now() + (want[0][0] < 260 ? 4 : 1.2); do { if (this.job.it.next().done) { this.job = null; break; } } while (performance.now() < end); }
    if (U.uNight.value > .01) this.shine(tt, off);
    return want.length;
  }
  shine(tt, off) { // the four nearest lights, coming up as you get near them so that none ever switches on in front of you
    const l = this.glows.map(g => [g, Math.min(1, Math.max(0, (95 - (g.t - tt)) / 35)) * Math.min(1, Math.max(0, (g.t - tt + 28) / 14))]).filter(g => g[1] > 0).sort((a, b) => Math.abs(a[0].t - tt - 8) - Math.abs(b[0].t - tt - 8)), edge = l[4] ? Math.abs(l[4][0].t - tt - 8) : 1e9;
    for (let i = 0; i < 4; i++) { const g = l[i]; if (!g) { U.uGlowP.value[i].w = 0; continue; } U.uGlowP.value[i].set(g[0].x - off.x, g[0].y - off.y, -g[0].t - off.z, g[1] * g[0].w * U.uNight.value * Math.min(1, (edge - Math.abs(g[0].t - tt - 8)) / 6) * 1.6); U.uGlowC.value[i].copy(g[0].c); }
  }
  lay(tt, off) {
    const n = {}, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), put = (set, o) => { const i = set.fill_ || 0; if (i >= set.instanceMatrix.count) return; m.compose(p.set(o.x - off.x, o.y - off.y, -o.t - off.z), q.setFromEuler(e.set(o.lean || 0, o.ry, 0)), s.set(o.s, o.sy ?? o.s, o.s)); set.setMatrixAt(i, m); set.fill_ = i + 1; };
    const all = this.all ??= [...Object.values(this.sets), ...this.boards]; for (const a of all) a.fill_ = 0; this.hit.length = this.arches.length = this.glows.length = 0;
    for (const c of this.chunks.values()) for (const o of c.things) {
      const d = o.t - tt, far = d > 105 || d < -30;
      if (o.kind === 'pine') put(far ? this.sets.pineFar : this.sets[o.ry > 3 ? 'pine0' : 'pine1'], o); else if (o.kind === 'rock') { if (d < 420 || o.s > 1.3) put(this.sets[o.ry > 3 ? 'rock0' : 'rock1'], o); } else if (o.kind === 'crag') put(this.sets[(d > 170 || d < -60 ? 'cragFar' : 'crag') + (o.ry * 50 & 0xffff) % 3], o); else if (o.kind === 'twig') { if (d < 110) put(this.sets.twig, o); } else if (d < 700) { put(this.sets[o.kind], o); if (o.kind === 'post') put(this.boards[o.line], o); const neon = /^neon/.test(o.kind); if (neon) put(this.sets['tube' + o.kind[4]], o); if (d < 140 && (neon || o.kind === 'lamp' || o.kind === 'vending')) this.glows.push({ x: o.x + (o.kind === 'lamp' ? Math.cos(o.ry) * .8 : 0), y: o.y + (neon ? 2.4 : o.kind === 'lamp' ? 4 : 1.3), t: o.t, c: neon ? this.glowC[o.kind[4]] : o.kind === 'lamp' ? LAMP : COLD, w: o.kind === 'vending' ? .5 : 1 }); }
      if (o.kind === 'post') { if (d > -20 && d < 90) { this.arches.push(o); for (const x of [-1, 1]) this.hit.push({ x: o.x + Math.cos(o.ry) * o.s * .8 * x, t: o.t + Math.sin(o.ry) * o.s * .8 * x, y: o.y, s: o.s, ry: o.ry, rad: .1, kind: 'stake' }); this.hit.push({ x: o.x, t: o.t, y: o.y + 1.56 * o.s, s: o.s, ry: o.ry, rad: 1, kind: 'plank' }); } } else if (o.rad && d > -20 && d < 90) this.hit.push(o);
      if ((o.kind === 'gate' || o.kind === 'torii' || o.kind === 'door') && d > -20 && d < 90) this.arches.push(o);
      if (o.kind === 'gate' && d > -20 && d < 90) for (const x of [-1, 1]) this.hit.push({ x: o.x + Math.cos(o.ry) * 7.5 * x, t: o.t + Math.sin(o.ry) * 7.5 * x, y: o.y, s: 1, ry: o.ry, rad: 1.5, kind: 'gate' });
      if (o.kind === 'torii' && d > -20 && d < 90) for (const x of [-1, 1]) this.hit.push({ x: o.x + Math.cos(o.ry) * 4.5 * x, t: o.t + Math.sin(o.ry) * 4.5 * x, y: o.y, s: 1, rad: .3, kind: 'torii' });
    }
    for (const a of all) { a.count = a.fill_; a.visible = a.count > 0; if (a.count) { a.instanceMatrix.clearUpdateRanges(); a.instanceMatrix.addUpdateRange(0, a.count * 16); a.instanceMatrix.needsUpdate = true; } }
  }
}
