// Things made of wool: a cloth you can see every stitch of, balls of it, pom-poms, and what people knit. All of it is plain coloured triangles for the
// material the yarn overhead already has (solidMaterial), so there is no new shader to wait for. y is up and z is towards you unless it says otherwise
import * as THREE from './three.module.min.js';
import { sd, mesh, rng } from './util.js';

const TAU = Math.PI * 2, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const INK = { pink: [.95, .34, .56], rose: [.84, .09, .24], cream: [.95, .88, .74], lilac: [.55, .38, .84], mint: [.30, .78, .62], butter: [.98, .76, .24], sky: [.26, .58, .92], plum: [.27, .08, .30], orange: [.96, .42, .10], night: [.07, .09, .22], snow: [.90, .92, .97] };
export const LIT = [1, .72, .36], OAK = [.40, .23, .12], CANE = [.66, .44, .22], IRON = [.09, .09, .12], BRASS = [.80, .55, .18];
const ROUGH = .96;

export class Kit {
  constructor() { this.P = []; this.N = []; this.C = []; this.I = []; this.m = null; this.stack = []; }
  in(m, f) { this.stack.push(this.m); this.m = this.m ? this.m.clone().multiply(m) : m; f(); this.m = this.stack.pop(); return this; }
  at(x, y, z, ry, f, s = 1, rx = 0, rz = 0) { return this.in(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)), f); }
  v(p, n, c, a = ROUGH) { const e = this.m?.elements; if (!e) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); } else { const [x, y, z] = p, [u, v, w] = n; this.P.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); const q = unit([e[0] * u + e[4] * v + e[8] * w, e[1] * u + e[5] * v + e[9] * w, e[2] * u + e[6] * v + e[10] * w]); this.N.push(q[0], q[1], q[2]); } this.C.push(c[0], c[1], c[2], c[3] ?? a); return this.P.length / 3 - 1; }
  quad(a, b, c, d, col, r, n = unit(cross(sub(b, a), sub(d, a)))) { const i = this.v(a, n, col, r); this.v(b, n, col, r); this.v(c, n, col, r); this.v(d, n, col, r); this.I.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  tri(a, b, c, col, r) { const n = unit(cross(sub(b, a), sub(c, a))), i = this.v(a, n, col, r); this.v(b, n, col, r); this.v(c, n, col, r); this.I.push(i, i + 1, i + 2); }
  box(x, y, z, w, h, d, c, r = .8) { const X = [x - w / 2, x + w / 2], Y = [y - h / 2, y + h / 2], Z = [z - d / 2, z + d / 2], p = (i, j, k) => [X[i], Y[j], Z[k]]; this.quad(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1), c, r); this.quad(p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0), c, r); this.quad(p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), c, r); this.quad(p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0), c, r); this.quad(p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0), c, r); this.quad(p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1), c, r); }
  // turned on a lathe: [how wide, how high] from the bottom. a0 to a1 is how much of the way round
  turned(x, y, z, prof, n, c, r = .7, a0 = 0, a1 = TAU) { for (let k = 0; k < prof.length - 1; k++) { const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, ny = (r0 - r1) / l, nr = (y1 - y0) / l, o = this.P.length / 3; for (let j = 0; j <= n; j++) { const a = a0 + (a1 - a0) * j / n, s = Math.sin(a), q = Math.cos(a), col = typeof c === 'function' ? c(k, j) : c; this.v([x + s * r0, y + y0, z + q * r0], [s * nr, ny, q * nr], col, r); this.v([x + s * r1, y + y1, z + q * r1], [s * nr, ny, q * nr], col, r); if (j < n) { const i = o + j * 2; this.I.push(i, i + 2, i + 3, i, i + 3, i + 1); } } } }
  blob(x, y, z, a, b, c, col, r = ROUGH, n = 8, m = 6) { const o = this.P.length / 3; for (let i = 0; i <= m; i++) { const v = i / m * Math.PI, s = Math.sin(v), h = -Math.cos(v); for (let j = 0; j <= n; j++) { const u = j / n * TAU, X = s * Math.sin(u), Z = s * Math.cos(u); this.v([x + X * a, y + h * b, z + Z * c], unit([X / a, h / b, Z / c]), typeof col === 'function' ? col(X, h, Z) : col, r); if (i < m && j < n) { const q = o + i * (n + 1) + j; this.I.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); } } } }
  // a round bar through these places. col may be a function of how far along, 0 to 1
  rope(pts, w, col, r = ROUGH, n = 5, closed = false) { const N = pts.length, o = this.P.length / 3; let X = null; for (let i = 0; i < N; i++) { const T = unit(sub(pts[closed ? (i + 1) % N : Math.min(N - 1, i + 1)], pts[closed ? (i + N - 1) % N : Math.max(0, i - 1)])); if (!X) X = Math.abs(T[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; const d = X[0] * T[0] + X[1] * T[1] + X[2] * T[2]; X = unit([X[0] - T[0] * d, X[1] - T[1] * d, X[2] - T[2] * d]); const Y = cross(T, X), R = typeof w === 'function' ? w(i / (N - 1)) : w, c = typeof col === 'function' ? col(i / (N - 1), i) : col; for (let j = 0; j < n; j++) { const a = j / n * TAU, e = Math.cos(a), s = Math.sin(a), q = [X[0] * e + Y[0] * s, X[1] * e + Y[1] * s, X[2] * e + Y[2] * s]; this.v([pts[i][0] + q[0] * R, pts[i][1] + q[1] * R, pts[i][2] + q[2] * R], q, c, r); } if (i < N - 1 || closed) for (let j = 0; j < n; j++) { const a = o + i * n + j, b = o + i * n + (j + 1) % n, k = ((i + 1) % N - i) * n; this.I.push(a, b, b + k, a, b + k, a + k); } } }
  // Knitting. at(u, v) is where that place on the cloth is, u across and v up, 0 to 1. Each stitch is a V, its two legs standing out a little and rounded by their normals
  knit(nu, nv, at, col, puff = .02, back = true) { if (back) { const a = Math.ceil(nu / 2), b = Math.ceil(nv / 2), E = .006; for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const I = i * 2, J = j * 2, c = col(I, J), q = [[I, J], [Math.min(nu, I + 2), J], [Math.min(nu, I + 2), Math.min(nv, J + 2)], [I, Math.min(nv, J + 2)]]; if (!c || !col(Math.min(nu - 1, I + 1), Math.min(nv - 1, J + 1))) continue; const p = q.map(([u, v]) => at(u / nu, v / nv)), n = unit(cross(sub(p[1], p[0]), sub(p[3], p[0]))); this.quad(...p.map(v => [v[0] - n[0] * E, v[1] - n[1] * E, v[2] - n[2] * E]), c.map(v => v * .5), ROUGH, n); } } // something behind the stitches
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const c = col(i, j); if (!c) continue; const P = (a, b) => at((i + a) / nu, (j + b) / nv), m = P(.5, .5), U = sub(P(1, .5), P(0, .5)), N = unit(cross(U, sub(P(.5, 1), P(.5, 0)))), w = unit(U), L = (p, k) => [p[0] + N[0] * k, p[1] + N[1] * k, p[2] + N[2] * k]; for (const s of [-1, 1]) { const q = (a, b) => P(.5 + s * a, b), out = unit([N[0] + w[0] * s * .8, N[1] + w[1] * s * .8, N[2] + w[2] * s * .8]), in_ = unit([N[0] - w[0] * s * .8, N[1] - w[1] * s * .8, N[2] - w[2] * s * .8]), k = .92 + .16 * ((i * 7 + j * 13 + (s > 0 ? 3 : 0)) % 5) / 5, C = [c[0] * k, c[1] * k, c[2] * k], D = [C[0] * .5, C[1] * .5, C[2] * .5], o = this.v(L(q(.52, 1.18), 0), out, D); this.v(L(q(.50, .62), puff), out, C); this.v(L(q(.0, -.10), 0), in_, D); this.v(L(q(.0, .48), puff), in_, C); s > 0 ? this.I.push(o, o + 3, o + 2, o, o + 2, o + 1) : this.I.push(o, o + 2, o + 3, o, o + 1, o + 2); } } }
  add(g, m) { const o = this.P.length / 3, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color; this.in(m || new THREE.Matrix4(), () => { for (let i = 0; i < p.count; i++) this.v([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], [c.getX(i), c.getY(i), c.getZ(i)], c.getW(i)); }); for (const i of g.index.array) this.I.push(i + o); }
  bend(from, f) { for (let i = from * 3; i < this.P.length; i += 3) { const q = f(this.P[i], this.P[i + 1], this.P[i + 2]); this.P[i] = q[0]; this.P[i + 1] = q[1]; this.P[i + 2] = q[2]; } }
  get n() { return this.P.length / 3; }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 4)); g.setIndex(this.I); return g; }
}

// ---- charts to knit from, top row first
const chart = s => s.trim().split('\n').map(l => l.trim());
export const HEART = chart(`
  ...........
  ..##...##..
  .####.####.
  .#########.
  .#########.
  ..#######..
  ...#####...
  ....###....
  .....#.....
  ...........`), STAR = chart(`
  ...........
  .....#.....
  .#...#...#.
  ..#.###.#..
  ...#.#.#...
  .####.####.
  ...#.#.#...
  ..#.###.#..
  .#...#...#.
  .....#.....
  ...........`), CAT = chart(`
  ...........
  ..#.....#..
  ..##...##..
  ..#######..
  ..#.###.#..
  ..#######..
  ..###.###..
  ...#####...
  ...........`);
const on = (l, i, j) => l[l.length - 1 - j]?.[i] === '#';
// what colour a stitch is. style goes round through the patterns
export function pattern(style, [a, b, c], nu, nv) {
  if (style === 0) return (i, j) => { const q = j % 16; return q < 2 ? b : q < 3 ? c : q < 13 ? on(HEART, (i + 5 - (nu >> 1) % 11 + 11) % 11, q - 3) ? c : a : q < 14 ? c : b; };
  if (style === 1) return (i, j) => { const q = Math.floor(j / 4) % 3; return q === 0 ? a : q === 1 ? b : c; };
  if (style === 2) return (i, j) => { const q = (j + Math.abs(i % 6 - 3)) % 9; return q < 4 ? a : q < 6 ? c : b; };
  if (style === 3) return (i, j) => { const q = j % 15; return q < 11 ? on(STAR, (i + 5 - (nu >> 1) % 11 + 11) % 11, q) ? c : a : q === 12 ? c : b; };
  if (style === 4) return (i, j) => { const q = j % 13; return q < 9 ? on(CAT, (i + 5 - (nu >> 1) % 11 + 11) % 11, q) ? c : a : q === 10 ? (i & 1 ? b : a) : b; };
  return (i, j) => ((i >> 1) + (j >> 1)) & 1 ? a : b;
}

// A ball of it: a round thing with the thread wound over it, this way and that. lay: how many turns
export function ball(k, x, y, z, R, c, { lay = 34, steps = 16, seed = 1, n = 12 } = {}) {
  const r = rng(seed * 31 + 7), deep = c.map(v => v * .42); k.blob(x, y, z, R * .95, R * .95, R * .95, deep, ROUGH, n, Math.ceil(n * .6)); const sets = Math.max(2, Math.round(lay / 9));
  for (let q = 0; q < sets; q++) { const ax = unit([r() - .5, r() - .5, r() - .5]), X = unit(cross(ax, Math.abs(ax[1]) < .8 ? [0, 1, 0] : [1, 0, 0])), Y = cross(ax, X), m = Math.round(lay / sets), wide = .62 + .2 * r(); // a good many side by side, before it is turned
    for (let i = 0; i < m; i++) { const u = (i + .5) / m * 2 - 1, h = u * wide, e = Math.sqrt(1 - h * h), tint = .86 + .3 * r(), C = c.map(v => Math.min(1, v * tint)), D = c.map(v => v * .5), w = wide / m * 1.12, o = k.n, R1 = R * (1 + .03 * q / sets), lean = (r() - .5) * .10; for (let j = 0; j <= steps; j++) { const a = j / steps * TAU, s = Math.sin(a), t = Math.cos(a); for (const g of [-1, 0, 1]) { const H = h + g * w + lean * s, E = Math.sqrt(Math.max(.02, 1 - H * H)), d = [ax[0] * H + (X[0] * t + Y[0] * s) * E, ax[1] * H + (X[1] * t + Y[1] * s) * E, ax[2] * H + (X[2] * t + Y[2] * s) * E], f = R1 * (g ? .965 : 1.035); k.v([x + d[0] * f, y + d[1] * f, z + d[2] * f], unit([d[0] + ax[0] * g * .9, d[1] + ax[1] * g * .9, d[2] + ax[2] * g * .9]), g ? D : C); } if (j < steps) { const b = o + j * 3; for (const g of [0, 1]) k.I.push(b + g, b + 3 + g, b + 4 + g, b + g, b + 4 + g, b + 1 + g); } } } }
}
// a pom-pom: tufts, every one its own way
export function pom(k, x, y, z, R, c, n = 34) { k.blob(x, y, z, R * .78, R * .78, R * .78, c.map(v => v * .7), ROUGH, 5, 4); for (let i = 0; i < n; i++) { const h = 1 - 2 * (i + .5) / n, a = i * 2.39996, e = Math.sqrt(1 - h * h), d = [Math.sin(a) * e, h, Math.cos(a) * e], X = unit(cross(d, [.3, .9, .2])), Y = cross(d, X), w = R * 2.1 / Math.sqrt(n), g = .84 + .3 * ((i * 7) % 5) / 5, C = c.map(v => Math.min(1, v * g)), at = (u, f) => [x + (d[0] * f + X[0] * Math.cos(u) * w / R * .6 + Y[0] * Math.sin(u) * w / R * .6) * R, y + (d[1] * f + X[1] * Math.cos(u) * w / R * .6 + Y[1] * Math.sin(u) * w / R * .6) * R, z + (d[2] * f + X[2] * Math.cos(u) * w / R * .6 + Y[2] * Math.sin(u) * w / R * .6) * R], t = k.v([x + d[0] * R * 1.06, y + d[1] * R * 1.06, z + d[2] * R * 1.06], d, C), q = [0, 1, 2, 3].map(j => { const u = j / 4 * TAU; return k.v(at(u, .78), unit([d[0] + (X[0] * Math.cos(u) + Y[0] * Math.sin(u)) * .9, d[1] + (X[1] * Math.cos(u) + Y[1] * Math.sin(u)) * .9, d[2] + (X[2] * Math.cos(u) + Y[2] * Math.sin(u)) * .9]), C.map(v => v * .7)); }); for (let j = 0; j < 4; j++) k.I.push(t, q[j], q[(j + 1) % 4]); } }
// a hank of it, twisted round on itself, lying along x
export function skein(k, x, y, z, L, R, c) { for (const s of [0, 1]) { const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14, a = u * TAU * 1.5 + s * Math.PI; pts.push([x + (u - .5) * L, y + Math.sin(a) * R * .5, z + Math.cos(a) * R * .5]); } k.rope(pts, u => R * .62 * (.55 + .45 * Math.sin(Math.PI * Math.min(1, Math.max(0, u)))), (u, i) => c.map(v => v * (i & 1 ? .82 : 1.05)), ROUGH, 6); } k.turned(x, y, z, [[R * 1.12, -.05 * L], [R * 1.12, .05 * L]], 8, INK.cream, .7); }

// ---- soft shapes, from distances. All hang by the middle of the top, at nought, nought, nought
const hung = new Map(), once = (key, f) => { if (!hung.has(key)) hung.set(key, f()); return hung.get(key); };
const bands = (y, l, wide) => l[((Math.floor(y / wide) % l.length) + l.length) % l.length];
export const mitten = (a, b, c) => once(`mitten${a}${b}`, () => mesh(p => { const q = [p[0], p[1], p[2] * 1.7]; return sd.mix(sd.mix(sd.cap(q, [0, -.42, 0], [0, -.72, 0], .215, .225), sd.cap(q, [.12, -.50, 0], [.30, -.64, 0], .085, .095), .05), sd.cap([p[0], p[1], p[2] * 1.5], [0, -.06, 0], [0, -.24, 0], .185, .165), .03); }, [-.3, -1, -.2], [.46, .08, .2], .052, p => p[1] > -.27 ? [...(Math.floor(p[0] * 24) & 1 ? b : b.map(v => v * .7)), ROUGH] : [...(Math.hypot(p[0], p[1] + .62) < .11 ? c : bands(p[1], [a, a, b], .09)), ROUGH]));
export const stocking = (a, b, c) => once(`sock${a}${b}`, () => mesh(p => sd.mix(sd.mix(sd.cap(p, [0, -.10, 0], [0, -.78, 0], .165, .145), sd.cap(p, [0, -.86, 0], [.28, -.95, 0], .155, .135), .07), sd.cap(p, [0, -.03, 0], [0, -.15, 0], .20, .19), .02), [-.3, -1.16, -.28], [.5, .22, .28], .058, p => p[1] > -.2 ? [...c, ROUGH] : [...(p[0] > .24 || p[0] < -.02 && p[1] < -.84 ? c : bands(p[1], [a, b], .115)), ROUGH]));
export const beanie = (a, b, c) => once(`hat${a}${b}`, () => mesh(p => Math.max(sd.mix(sd.ell(p, [0, -.52, 0], [.36, .44, .36]), sd.cap(p, [0, -.10, 0], [0, -.05, 0], .12, .11), .03), -.60 - p[1]), [-.46, -.70, -.46], [.46, .12, .46], .066, p => p[1] > -.10 ? [...c, ROUGH] : p[1] < -.46 ? [...(Math.floor(Math.atan2(p[0], p[2]) * 5) & 1 ? b : b.map(v => v * .7)), ROUGH] : [...bands(p[1], [a, a, c], .08), ROUGH]));
export const heart = (a, b) => once(`heart${a}`, () => mesh(p => { const x = Math.abs(p[0]), q = [x, p[1], p[2] * 1.55]; return sd.mix(sd.cap(q, [.20, -.22, 0], [.02, -.62, 0], .215, .07), sd.cap(q, [.16, -.2, 0], [.05, -.34, 0], .2, .2), .05); }, [-.5, -.8, -.24], [.5, .06, .24], .058, p => [...bands(p[1] + p[0] * .0, [a, a, b], .085), ROUGH]));

// A cat. Nobody has told them about the wool. They look along +z and sit at nought
const FUR = [[[.93, .86, .74], [.80, .48, .22]], [[.10, .09, .11], [.06, .055, .07]], [[.90, .48, .16], [.72, .28, .08]], [[.56, .57, .62], [.34, .35, .40]], [[.96, .93, .90], [.20, .16, .15]]];
export const cat = (i, pose) => once(`cat${i}${pose}`, () => {
  const [a, b] = FUR[i % FUR.length], ink = [.02, .02, .03, .3], curl = pose === 0; const H = curl ? [.16, .17, .23] : [0, .50, .13];
  const head = p => { const q = sub(p, H); if (curl) { const c = Math.cos(.5), s = Math.sin(.5); [q[0], q[1]] = [q[0] * c + q[1] * s, q[1] * c - q[0] * s]; } return q; };
  const f = p => { const q = head(p), ax = [Math.abs(q[0]), q[1], q[2]], h = sd.mix(sd.ell(q, [0, 0, 0], [.135, .115, .115]), sd.ell(q, [0, -.03, .085], [.058, .04, .045]), .03), ears = Math.max(sd.cap(ax, [.075, .07, -.005], [.098, .155, -.005], .048, .006), Math.abs(q[2] + .005) - .026); let body;
    if (curl) body = sd.mix(sd.mix(sd.ell(p, [-.03, .125, 0], [.30, .135, .235]), sd.ell(p, [-.17, .13, .02], [.17, .145, .19]), .06), Math.max(Math.abs(Math.hypot(p[0] + .02, p[2] - .03) - .275) - .01, -p[2] - .02) > 9 ? 9 : sd.cap(p, [-.27, .05, .13], [.02, .045, .275], .05, .042), .03);
    else body = sd.mix(sd.mix(sd.ell(p, [0, .17, -.06], [.175, .185, .19]), sd.cap(p, [0, .22, .01], [0, .38, .08], .125, .085), .06), Math.min(sd.cap([Math.abs(p[0]), p[1], p[2]], [.065, .26, .10], [.062, .02, .15], .045, .04), sd.cap(p, [.13, .03, -.16], [.27, .035, .07], .034, .03)), .03);
    return Math.min(sd.mix(body, h, .02), sd.mix(h, ears, .015), Math.max(body, -p[1])); };
  return mesh(f, [-.42, -.04, -.36], [.44, curl ? .42 : .76, .40], .036, p => { const q = head(p), x = Math.abs(q[0]); if (q[2] > .06 && x > .028 && x < .085 && Math.abs(q[1] - .015 - (curl ? .03 * Math.sin((x - .028) * 55) : 0)) < (curl ? .016 : .024)) return ink; if (q[2] > .10 && x < .024 && Math.abs(q[1] + .018) < .018) return [.90, .42, .46, .6]; const stripe = Math.sin(p[0] * 19 + p[2] * 26 + 3 * Math.sin(p[1] * 9)) > .45, patch = i % FUR.length === 4 ? Math.sin(p[0] * 9 + 1) * Math.sin(p[2] * 8 + p[1] * 5) > .25 : stripe && q[2] < .07; return [...(patch ? b : a), ROUGH]; });
});
