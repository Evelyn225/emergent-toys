// What Paradise Plaza is put together with. Everything is placed by where it is in the mall (x across, y up from the floor, q metres in) and bent once,
// here, on to the curve of the run and the slope of the mountain, so that what is drawn, what you ride on and what stops you all agree
import * as THREE from './three.module.min.js';
import { centre, SLOPE } from './path.js';
import { K } from './plaza-light.js';

const TAU = Math.PI * 2;
export class Kit {
  // fall: how far the floor has come down, q metres in. Without one it is as even as the mall's
  constructor(from, fall = null) { this.from = from; this.fall = fall; this.lamps = null; this.c0 = centre(from); this.p = []; this.n = []; this.m = []; this.c = []; this.k = []; this.t = []; this.i = []; this.ao = 1; this.id = 0; this.turn = this.faces = null; }
  get count() { return this.k.length / 2; }
  vert(x, y, q, nx, ny, nq, col, kind, u = 0, v = 0, w = 1, h = 1) {
    if (this.turn) { [x, y, q] = this.turn([x, y, q]); [nx, ny, nq] = this.face([nx, ny, nq]); }
    const t = this.from + q, d = centre(t + .5) - centre(t - .5), F = this.fall, steep = F ? F(q + .5) - F(q - .5) : -SLOPE; this.p.push(x + centre(t) - this.c0, y + (F ? F(q) : -SLOPE * q), -q); this.m.push(x, y, q);
    let a = nx, b = ny, c = -nq; c += d * a + steep * b; const l = Math.hypot(a, b, c) || 1; // straight up stays straight up; what was square to the run is square to it still
    this.n.push(a / l * 127, b / l * 127, c / l * 127, 0); this.c.push(Math.sqrt(Math.min(1, Math.max(0, col[0]))) * 255, Math.sqrt(Math.min(1, Math.max(0, col[1]))) * 255, Math.sqrt(Math.min(1, Math.max(0, col[2]))) * 255, Math.min(1, this.ao) * 255); this.k.push(kind, this.id); this.t.push(u, v, w, h); return this.k.length / 2 - 1;
  }
  // in a frame of its own, one inside another: where its foot is, which way round, how far over it leans, how big
  at(x, y, q, ry, f, lean = 0, s = 1) {
    const c = Math.cos(ry), n = Math.sin(ry), C = Math.cos(lean), N = Math.sin(lean), was = this.turn, faces = this.faces, turn = ([a, b, d]) => { const X = a * C - b * N, Y = a * N + b * C; return [X * c - d * n, Y, X * n + d * c]; };
    this.turn = v => { const o = turn([v[0] * s, v[1] * s, v[2] * s]); o[0] += x; o[1] += y; o[2] += q; return was ? was(o) : o; }; this.faces = [turn, ...(faces || [])]; f(); this.turn = was; this.faces = faces;
  }
  face(n) { for (const f of this.faces || []) n = f(n); return n; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d, col, kind, w = 1, h = 1) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uq = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vq = d[2] - a[2], nx = uy * vq - uq * vy, ny = uq * vx - ux * vq, nq = ux * vy - uy * vx, l = Math.hypot(nx, ny, nq) || 1, N = [nx / l, ny / l, nq / l];
    const i = this.vert(...a, ...N, col, kind, 0, 0, w, h); this.vert(...b, ...N, col, kind, 1, 0, w, h); this.vert(...c, ...N, col, kind, 1, 1, w, h); this.vert(...d, ...N, col, kind, 0, 1, w, h); this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // a box by its edges, cut every few metres along so that it can follow the bend. no: faces to leave out, of l r (x) b t (y) f k (near and far along q)
  box(x0, x1, y0, y1, q0, q1, col, kind, no = '', step = 4) {
    const n = this.turn ? 1 : Math.max(1, Math.ceil((q1 - q0) / step - .01));
    for (let j = 0; j < n; j++) { const a = q0 + (q1 - q0) * j / n, b = q0 + (q1 - q0) * (j + 1) / n;
      if (!no.includes('l')) this.quad([x0, y0, a], [x0, y0, b], [x0, y1, b], [x0, y1, a], col, kind); if (!no.includes('r')) this.quad([x1, y0, b], [x1, y0, a], [x1, y1, a], [x1, y1, b], col, kind);
      if (!no.includes('t')) this.quad([x0, y1, a], [x0, y1, b], [x1, y1, b], [x1, y1, a], col, kind); if (!no.includes('b')) this.quad([x0, y0, b], [x0, y0, a], [x1, y0, a], [x1, y0, b], col, kind); }
    if (!no.includes('f')) this.quad([x1, y0, q0], [x0, y0, q0], [x0, y1, q0], [x1, y1, q0], col, kind); if (!no.includes('k')) this.quad([x0, y0, q1], [x1, y0, q1], [x1, y1, q1], [x0, y1, q1], col, kind);
  }
  // the same by its middle and how big it is
  brick(x, y, q, w, h, d, col, kind, no = '') { this.box(x - w / 2, x + w / 2, y - h / 2, y + h / 2, q - d / 2, q + d / 2, col, kind, no); }
  // level one way and climbing the other: a ramp, or anything between two heights. y is the top of it
  slope(x0, x1, y0, y1, thick, q0, q1, col, kind, no = '') { const n = Math.ceil((q1 - q0) / 4); for (let j = 0; j < n; j++) { const a = q0 + (q1 - q0) * j / n, b = q0 + (q1 - q0) * (j + 1) / n, Y = y0 + (y1 - y0) * j / n, Z = y0 + (y1 - y0) * (j + 1) / n;
    if (!no.includes('t')) this.quad([x0, Y, a], [x0, Z, b], [x1, Z, b], [x1, Y, a], col, kind); if (!no.includes('b')) this.quad([x0, Z - thick, b], [x0, Y - thick, a], [x1, Y - thick, a], [x1, Z - thick, b], col, kind); if (!no.includes('l')) this.quad([x0, Y - thick, a], [x0, Z - thick, b], [x0, Z, b], [x0, Y, a], col, kind); if (!no.includes('r')) this.quad([x1, Z - thick, b], [x1, Y - thick, a], [x1, Y, a], [x1, Z, b], col, kind); } }
  // a window in a wall that faces across the mall (side: which wall) or back up it (side 0). What is behind it is drawn by the shader, which has to know which way is along
  pane(side, x, y0, y1, a, b, col, kind) { const h = y1 - y0, w = b - a, [c, d] = side > 0 ? [a, b] : [b, a], P = side ? (v, y) => [x, y, v] : (v, y) => [v, y, x]; this.quad(P(c, y0), P(d, y0), P(d, y1), P(c, y1), col, kind, w, h); }
  // things that come apart. Everything put in by one call is one piece of it, and keeps its own corners
  piece(f) { const v = this.count, i = this.i.length; f(this); this.bits?.push([v, this.count, i, this.i.length]); }
  // a sheet of glass, already in the pieces it will go into. P: from across and up it, nought to one, to a place
  shards(P, w, h, nx, ny, r, col = [.3, .4, .4], kind = K.glass) {
    const at = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) at.push([i && i < nx ? (i + (r() - .5) * .7) / nx : i / nx, j && j < ny ? (j + (r() - .5) * .7) / ny : j / ny]);
    const A = P(0, 0), B = P(1, 0), C = P(0, 1), N = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])], l = Math.hypot(...N) || 1; N.forEach((v, i) => { N[i] = v / l; });
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, q = [a, a + 1, a + nx + 2, a + nx + 1], t = r() < .5 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]; for (const c of t) this.piece(() => { const v = c.map(u => { const [x, y] = at[q[u]]; return this.vert(...P(x, y), ...N, col, kind, x, y, w, h); }); this.i.push(...v); }); }
  }
  rod(a, b, r, col, kind, n = 6, r1 = r, power = 0, bad = 0) { // a round bar, or a tube of light if it has any power
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 1; d.divideScalar(l); const u = Math.abs(d.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), X = new THREE.Vector3().crossVectors(u, d).normalize(), Y = new THREE.Vector3().crossVectors(d, X), cut = this.turn || Math.abs(b[2] - a[2]) < 5 ? 1 : Math.ceil(Math.abs(b[2] - a[2]) / 4); let was = -1;
    for (let c = 0; c <= cut; c++) { const o = [a[0] + (b[0] - a[0]) * c / cut, a[1] + (b[1] - a[1]) * c / cut, a[2] + (b[2] - a[2]) * c / cut], R = r + (r1 - r) * c / cut, s = this.count; for (let i = 0; i <= n; i++) { const t = i / n * TAU, e = Math.cos(t), f = Math.sin(t), N = [X.x * e + Y.x * f, X.y * e + Y.y * f, X.z * e + Y.z * f]; this.vert(o[0] + N[0] * R, o[1] + N[1] * R, o[2] + N[2] * R, ...N, col, kind, power, bad); } if (was >= 0) for (let i = 0; i < n; i++) this.i.push(was + i, s + i, s + i + 1, was + i, s + i + 1, was + i + 1); was = s; }
  }
  // turned on a lathe about a post at x, q. prof: how far out and how high, from the bottom
  turned(x, y, q, prof, n, col, kind, from = 0, to = TAU) { let was = -1; for (let j = 0; j < prof.length; j++) { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1, s = this.count; for (let i = 0; i <= n; i++) { const t = from + (to - from) * i / n, e = Math.sin(t), f = Math.cos(t); this.vert(x + e * prof[j][0], y + prof[j][1], q + f * prof[j][0], e * dy / l, -dr / l, f * dy / l, col, kind); } if (was >= 0) for (let i = 0; i < n; i++) this.i.push(was + i, was + i + 1, s + i + 1, was + i, s + i + 1, s + i); was = s; } }
  ball(x, y, q, a, b, c, col, kind, n = 8, low = -1, power = 0) { const m = Math.max(3, Math.round(n * .6)); let was = -1; for (let j = 0; j <= m; j++) { const v = -Math.PI / 2 + Math.PI * j / m, sy = Math.max(low, Math.sin(v)), r = Math.sin(v) < low ? 0 : Math.cos(v), s = this.count; for (let i = 0; i <= n; i++) { const t = i / n * TAU, X = Math.sin(t) * r, Z = Math.cos(t) * r, l = Math.hypot(X / a, sy / b, Z / c) || 1; this.vert(x + X * a, y + sy * b, q + Z * c, X / a / l, sy / b / l, Z / c / l, col, kind, power); } if (was >= 0) for (let i = 0; i < n; i++) this.i.push(was + i, was + i + 1, s + i + 1, was + i, s + i + 1, s + i); was = s; } }
  ring(x, y, q, R, r, col, kind, n = 28, power = 0, flat = true, bad = 0) { let p = null; for (let i = 0; i <= n; i++) { const t = i / n * TAU, o = flat ? [x + Math.sin(t) * R, y, q + Math.cos(t) * R] : [x + Math.sin(t) * R, y + Math.cos(t) * R, q]; if (p) this.rod(p, o, r, col, kind, 4, r, power, bad); p = o; } }
  // letters bent out of glass tube. size: how tall. dead: which of them have gone out. box: a dark board behind
  word(text, x, y, q, size, col, o = {}) { const { dead = [], power = 2.2, side = 0, r = size * .050, n = 5, bad = -1 } = o, w = size * .78, W = text.length * w; const put = (u, v, d = 0) => side ? [x - side * d, y + v, q - side * u] : [x + u, y + v, q - d];
    for (let i = 0; i < text.length; i++) { const s = LETTERS[text[i]]; if (!s) continue; const off = dead.includes(i), X = (i + .11) * w - W / 2; for (const line of s) { let p = null; for (const [a, b] of line) { const c = put(X + a * w * .78, (b - .5) * size, .06); if (p) this.rod(p, c, r, off ? [.20, .20, .22] : col, K.glow, n, r, off ? 0 : power, off ? 2 : i === bad ? 1 : 0); p = c; } } } }
  // what the lamps near there put on each corner, worked out once. lamps: where, which colour, how strong, and how far it carries
  shone() {
    const { m, n, lamps } = this, N = this.count, o = new Uint8Array(N * 3); for (let i = 0, j = 0; i < N; i++, j += 3) { let r = 0, g = 0, b = 0; const x = m[j], y = m[j + 1], q = m[j + 2], a = n[i * 4] / 127, u = n[i * 4 + 1] / 127, c = -n[i * 4 + 2] / 127;
      for (const l of lamps) { const dx = l.x - x, dy = l.y - y, dq = l.q - q, d = dx * dx + dy * dy + dq * dq; if (d > l.far * l.far) continue; const e = Math.sqrt(d) + .01, k = l.k * (.22 + .78 * Math.max(0, (dx * a + dy * u + dq * c) / e)) * (1 - d / (l.far * l.far)) ** 2 / (1 + d * .16); r += l.c[0] * k; g += l.c[1] * k; b += l.c[2] * k; }
      o[j] = Math.sqrt(Math.min(1, r / 4)) * 255; o[j + 1] = Math.sqrt(Math.min(1, g / 4)) * 255; o[j + 2] = Math.sqrt(Math.min(1, b / 4)) * 255; }
    return o;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), a = (n, v, s, norm) => g.setAttribute(n, new THREE.BufferAttribute(v, s, norm)); a('position', new Float32Array(this.p), 3); a('normal', new Int8Array(this.n), 4, true); a('mall', new Float32Array(this.m), 3); a('color', new Uint8Array(this.c), 4, true); a('info', new Float32Array(this.k), 2); a('tex', new Float32Array(this.t), 4);
    if (this.lamps) a('lamp', this.shone(), 3, true);
    g.setIndex(new THREE.BufferAttribute(this.count > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); return g;
  }
}
// Every letter as the way a bender would run the tube: lines through places on a square, x and y from nought to one
const round = (l, n = 2) => { for (; n; n--) { const o = [l[0]]; for (let i = 0; i < l.length - 1; i++) { const [a, b] = l[i], [c, d] = l[i + 1]; if (i) o.push([a * .75 + c * .25, b * .75 + d * .25]); if (i < l.length - 2) o.push([a * .25 + c * .75, b * .25 + d * .75]); } o.push(l[l.length - 1]); l = o; } return l; };
const LETTERS = {
  A: [[[0, 0], [.5, 1], [1, 0]], [[.2, .36], [.8, .36]]], B: [round([[0, 0], [0, 1], [.85, 1], [.85, .54], [0, .54]], 1), round([[0, .54], [1, .54], [1, 0], [0, 0]])], C: [round([[1, .82], [.8, 1], [.1, 1], [0, .5], [.1, 0], [.8, 0], [1, .18]])], D: [[[0, 1], [0, 0]], round([[0, 0], [.95, 0], [1, .5], [.95, 1], [0, 1]])],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, .52], [.8, .52]]], F: [[[1, 1], [0, 1], [0, 0]], [[0, .52], [.8, .52]]], G: [round([[1, .82], [.8, 1], [.1, 1], [0, .5], [.1, 0], [.9, 0], [1, .2], [1, .46]]), [[1, .46], [.58, .46]]], H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, .5], [1, .5]]], I: [[[.5, 0], [.5, 1]]],
  J: [round([[.8, 1], [.8, .1], [.5, 0], [.1, 0], [0, .3]])], K: [[[0, 0], [0, 1]], [[1, 1], [0, .42]], [[.3, .6], [1, 0]]], L: [[[0, 1], [0, 0], [.95, 0]]], M: [[[0, 0], [0, 1], [.5, .4], [1, 1], [1, 0]]], N: [[[0, 0], [0, 1], [1, 0], [1, 1]]], O: [round([[.5, 1], [0, 1], [0, 0], [1, 0], [1, 1], [.5, 1]])], P: [round([[0, 0], [0, 1], [1, 1], [1, .46], [0, .46]], 1)],
  Q: [round([[.5, 1], [0, 1], [0, 0], [1, 0], [1, 1], [.5, 1]]), [[.6, .3], [1, -.05]]], R: [round([[0, 0], [0, 1], [1, 1], [1, .48], [0, .48]], 1), [[.45, .48], [1, 0]]], S: [round([[.95, .84], [.8, 1], [.05, 1], [.05, .56], [.95, .46], [.95, 0], [.15, 0], [0, .18]])], T: [[[0, 1], [1, 1]], [[.5, 1], [.5, 0]]], U: [round([[0, 1], [0, .1], [.3, 0], [.7, 0], [1, .1], [1, 1]])], V: [[[0, 1], [.5, 0], [1, 1]]], W: [[[0, 1], [.22, 0], [.5, .7], [.78, 0], [1, 1]]],
  X: [[[0, 0], [1, 1]], [[0, 1], [1, 0]]], Y: [[[0, 1], [.5, .48], [1, 1]], [[.5, .48], [.5, 0]]], Z: [[[0, 1], [1, 1], [0, 0], [1, 0]]], 0: [round([[.5, 1], [0, 1], [0, 0], [1, 0], [1, 1], [.5, 1]])], 1: [[[.2, .8], [.55, 1], [.55, 0]]], 3: [round([[0, 1], [1, 1], [1, .54], [.35, .54]], 1), round([[.35, .54], [1, .54], [1, 0], [0, 0]], 1)], 5: [round([[1, 1], [0, 1], [0, .58], [1, .58], [1, 0], [0, 0]], 1)], 2: [round([[0, .8], [.2, 1], [.9, 1], [1, .6], [0, 0]], 1), [[0, 0], [1, 0]]], '%': [[[0, 0], [1, 1]], round([[.2, 1], [0, .8], [.2, .62], [.4, .8], [.2, 1]], 1), round([[.8, .38], [.6, .2], [.8, 0], [1, .2], [.8, .38]], 1)], '-': [[[.1, .5], [.9, .5]]], '.': [[[.45, 0], [.55, .06]]],
};
