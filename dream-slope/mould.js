// What metro.js is moulded with: a smooth body given by what it is like cut across, things laid on to it that follow the curve, and plain bars and tubes
import * as THREE from './three.module.min.js';
import { merge, paint } from './util.js';

const PI = Math.PI;
export const val = (f, ...a) => typeof f === 'function' ? f(...a) : f;
export const geo = (P, N, I, c, k) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return paint(g, c, k); };
const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(...s));

// A body: how wide (W), where its middle is (Y), how far up and down from there (H) and how square (n) it is, each at any z
export class Body {
  constructor(o) { Object.assign(this, { W: 1.42, Y: 1.8, H: 1.5, n: 4.5 }, o); }
  get(z) { return [val(this.W, z), val(this.Y, z), val(this.H, z), val(this.n, z)]; }
  F(x, y, z) { const [W, Y, H, n] = this.get(z); return Math.abs(x / W) ** n + Math.abs((y - Y) / H) ** n; }
  normal(x, y, z) { const e = 1e-3, a = this.F(x + e, y, z) - this.F(x - e, y, z), b = this.F(x, y + e, z) - this.F(x, y - e, z), c = this.F(x, y, z + e) - this.F(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }
  side(s, y, z) { const [W, Y, H, n] = this.get(z), e = Math.min(.9995, Math.abs(y - Y) / H); return [s * W * (1 - e ** n) ** (1 / n), y, z]; }
  top(x, z, s = 1) { const [W, Y, H, n] = this.get(z), e = Math.min(.9995, Math.abs(x) / W); return [x, Y + s * H * (1 - e ** n) ** (1 / n), z]; }
  shoulder(z, s = 1) { const [W, Y, H, n] = this.get(z), k = 2 ** (-1 / n); return [W * k, Y + s * H * k]; }
  on(k, a, z) { return k === 't' ? this.top(a, z) : k === 'b' ? this.top(a, z, -1) : this.side(k, a, z); }
}
const sheet = (rows, c, k) => { // rows of [p, n] into a skin, facing the way the normals do
  const P = [], N = [], I = [], m = rows[0].length; for (const r of rows) for (const [p, n] of r) { P.push(...p); N.push(...n); }
  const tri = (a, b, d) => { const v = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], A = v(a), B = v(b), D = v(d), u = B.map((q, i) => q - A[i]), w = D.map((q, i) => q - A[i]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (Math.hypot(...x) < 1e-7) return; const s = x[0] * (N[a * 3] + N[b * 3] + N[d * 3]) + x[1] * (N[a * 3 + 1] + N[b * 3 + 1] + N[d * 3 + 1]) + x[2] * (N[a * 3 + 2] + N[b * 3 + 2] + N[d * 3 + 2]); s > 0 ? I.push(a, b, d) : I.push(a, d, b); };
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; tri(a, a + 1, a + m + 1); tri(a, a + m + 1, a + m); } return geo(P, N, I, c, k);
};
const raise = (B, p, lift) => { const n = B.normal(...p); return [[p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift], n]; };
// a piece of the body from a0 to a1 (heights on a side, or across the top) and z0 to z1. Any of them can change along the other
export const patch = (l, B, k, a0, a1, z0, z1, na, nz, c, r = .3, lift = 0) => { const rows = []; for (let i = 0; i <= nz; i++) { const z = z0 + (z1 - z0) * i / nz, A = val(a0, z), D = val(a1, z), row = []; for (let j = 0; j <= na; j++) row.push(raise(B, B.on(k, A + (D - A) * j / na, z), lift)); rows.push(row); } l.push(sheet(rows, c, r)); };
// a rounded panel lying on it: a window, a door, a lamp. lean: how much it slants, along for every metre up
export const panel = (l, B, k, a, z, ha, hz, rad, c, r = .3, lift = .012, { lean = 0, nz = 6, na = 3, cut = 4 } = {}) => {
  const hs = []; for (let i = 0; i <= cut; i++) hs.push(-ha + rad * (1 - Math.cos(i / cut * PI / 2))); for (let i = 1; i < na; i++) hs.push(-ha + rad + (2 * ha - 2 * rad) * i / na); for (let i = cut; i >= 0; i--) hs.push(ha - rad * (1 - Math.cos(i / cut * PI / 2)));
  const rows = hs.map(h => { const q = Math.max(0, Math.abs(h) - (ha - rad)), w = hz - rad + Math.sqrt(Math.max(0, rad * rad - q * q)), row = []; for (let j = 0; j <= nz; j++) { const d = -w + 2 * w * j / nz; row.push(k === 't' ? raise(B, B.on(k, a + h, z + d + h * lean), lift) : raise(B, B.on(k, a + h, z + d + h * lean), lift)); } return row; }); l.push(sheet(rows, c, r)); };
// the outline of such a panel
export const edging = (l, B, k, a, z, ha, hz, rad, t, c, r = .3, lift = .016, lean = 0, cut = 4) => {
  const loop = (ha, hz, rad) => { const q = []; for (let i = 0; i < 4 * (cut + 1); i++) { const f = Math.floor(i / (cut + 1)), g = (f + (i % (cut + 1)) / cut) * PI / 2, sa = f === 0 || f === 3 ? 1 : -1, sz = f < 2 ? 1 : -1; q.push([sa * (ha - rad) + Math.cos(g) * rad, sz * (hz - rad) + Math.sin(g) * rad]); } q.push(q[0]); return q; };
  const A = loop(ha, hz, rad), D = loop(ha - t, hz - t, Math.max(.005, rad - t)), n = []; for (let i = 0; i < A.length - 1; i++) { const d = Math.hypot(A[i + 1][0] - A[i][0], A[i + 1][1] - A[i][1]), m = Math.max(1, Math.ceil(d / .4)); for (let j = 0; j < m; j++) n.push([0, 1].flatMap(e => [A, D].map(L => L[i][e] + (L[i + 1][e] - L[i][e]) * j / m))); } n.push(n[0]);
  l.push(sheet([0, 1].map(w => n.map(q => raise(B, B.on(k, a + q[w], z + q[2 + w] + q[w] * lean), lift))), c, r)); };
// across the end of it, out: which way it faces
export const cap = (l, B, z, out, c, r = .3, m = 20, shrink = 1) => { const [W, Y, H, n] = B.get(z), P = [0, Y, z], N = [0, 0, out], I = []; for (let i = 0; i <= m; i++) { const a = i / m * PI * 2, s = Math.sin(a), q = Math.cos(a), R = (Math.abs(s / W) ** n + Math.abs(q / H) ** n) ** (-1 / n) * shrink; P.push(R * s, Y + R * q, z); N.push(0, 0, out); if (i) out > 0 ? I.push(0, i + 1, i) : I.push(0, i, i + 1); } l.push(geo(P, N, I, c, r)); };
// a round bar through a list of places
export const tube = (l, pts, r, c, k = .3, n = 8, ends = true) => { const rows = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = Math.abs(d.y) < .95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), X = new THREE.Vector3().crossVectors(u, d).normalize(), Y = new THREE.Vector3().crossVectors(d, X), R = val(r, i / (pts.length - 1)), o = []; for (let j = 0; j <= n; j++) { const t = j / n * PI * 2, C = Math.cos(t), S = Math.sin(t), q = [X.x * C + Y.x * S, X.y * C + Y.y * S, X.z * C + Y.z * S]; o.push([[p[0] + q[0] * R, p[1] + q[1] * R, p[2] + q[2] * R], q]); } return o; }); l.push(sheet(rows, c, k)); if (ends) for (const i of [0, pts.length - 1]) l.push(paint(new THREE.SphereGeometry(val(r, i ? 1 : 0), n, 6), c, k, at(...pts[i]))); };
// a flat strip through a list of places, w wide, lying level across
export const strip = (l, pts, w, c, k = .3, x = 0, th = 0) => { const row = s => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dy = b[1] - a[1], dz = b[2] - a[2], q = Math.hypot(dy, dz) || 1, n = [0, Math.abs(dz) / q, dz > 0 ? -dy / q : dy / q]; return [[x + s * val(w, i / (pts.length - 1)) / 2, p[1], p[2]], n]; }); l.push(sheet([row(-1), row(1)], c, k)); if (th) for (const s of [-1, 1]) { const e = row(s); l.push(sheet([e.map(([p]) => [p, [s, 0, 0]]), e.map(([p]) => [[p[0], p[1] - th, p[2]], [s, 0, 0]])], c, k)); } };
export const box = (l, w, h, d, x, y, z, c, a = .7, rx = 0, ry = 0, rz = 0) => l.push(paint(new THREE.BoxGeometry(w, h, d), c, a, at(x, y, z, rx, ry, rz)));
export const cyl = (l, r0, r1, len, x, y, z, c, a = .5, n = 14, rx = 0, rz = 0) => l.push(paint(new THREE.CylinderGeometry(r0, r1, len, n), c, a, at(x, y, z, rx, 0, rz)));
export const ball = (l, r, x, y, z, c, a = .3, s = [1, 1, 1], n = 10) => l.push(paint(new THREE.SphereGeometry(r, n, Math.max(4, n - 3)), c, a, at(x, y, z, 0, 0, 0, s)));
export const ring = (l, R, r, x, y, z, c, a = .3, face = 'x', n = 20) => l.push(paint(new THREE.TorusGeometry(R, r, 6, n), c, a, at(x, y, z, 0, face === 'x' ? PI / 2 : 0, 0).multiply(new THREE.Matrix4().makeRotationX(face === 'y' ? PI / 2 : 0))));
// a bar from one place to another, square
export const beam = (l, a, b, w, h, c, k = .6) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); l.push(paint(new THREE.BoxGeometry(w, h, d.length()), c, k, new THREE.Matrix4().lookAt(A, B, new THREE.Vector3(0, 1, .001)).setPosition(A.add(B).multiplyScalar(.5)))); };
// letters in lamps, five by seven, on a board facing out from (x, y, z) to one side or along
const FONT = { A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01110100011000010000100001000101110', D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000', G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001', I: '01110001000010000100001000010001110', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111', M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100', W: '10001100011000110101101011101110001', X: '10001100010101000100010101000110001', Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111', 0: '01110100011001110101110011000101110', 2: '01110100010000100010001000100011111', '*': '00000010101111111111011100010000000', ' ': '0'.repeat(35), '-': '00000000000000011111000000000000000' };
export const dots = (l, text, x, y, z, pitch, face, c, a = 3) => { const P = [], N = [], I = [], w = text.length * 6 - 1, s = pitch * .40, sgn = face === 'x' ? Math.sign(x) : Math.sign(z); for (let i = 0; i < text.length; i++) for (let q = 0; q < 35; q++) if (FONT[text[i]]?.[q] === '1') { const u = (i * 6 + q % 5 - w / 2 + .5) * pitch, v = (3 - Math.floor(q / 5)) * pitch, b = P.length / 3; for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const U = u + e * s, V = v + f * s; if (face === 'x') { P.push(x, y + V, z - sgn * U); N.push(sgn, 0, 0); } else { P.push(x + sgn * U, y + V, z); N.push(0, 0, sgn); } } I.push(b, b + 1, b + 2, b, b + 2, b + 3); } l.push(geo(P, N, I, c, a)); };
export const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
export { merge, THREE };
