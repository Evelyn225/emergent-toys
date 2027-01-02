// What hangs out over the drop is solid: the water park, the fair, the windmill, the great mossy building, the halls, the slides that got loose and
// whatever goes by. There is no second, simpler copy of any of it to keep in step. What you come down on is the thing itself, triangle by triangle, where
// it is drawn, turning if it turns. How you ride on it is in ride.js; this only says what is there. Plain numbers, tested without a screen
import { clamp } from './util.js';

const THIN = .35, SMALL = .7; // metres: what is thinner than this, a rail, a rope, the edge of a step, or smaller than this all over, a bulb, is not in your way
const FLAT = .5; // how level something has to be to stand on it: this much of its face looks up. The rest of it is wall
const SEEN = 900, NEAR = 70, PATIENCE = .8; // metres: how far off its triangles are sorted, and how far off it is watched. Milliseconds of a frame for sorting

// The triangles of one shape in squares, so that only a few have to be looked at. Made a bit at a time
export class Shape {
  constructor(geometry, scale = 1) { this.g = geometry; this.k = scale; /* how big it will be */ this.ready = false; this.go = this.sort(); }
  *sort() {
    const P = this.P = this.g.attributes.position.array, at = this.g.index?.array, N = (at ? at.length : P.length / 3) / 3 | 0, I = i => at ? at[i] : i, B = 1200, n = P.length / 3; let i;
    // which triangles belong together: a pipe, a board, one side of a box. How thick is each of those?
    const up = new Int32Array(n), top = v => { while (up[v] !== v) v = up[v] = up[up[v]]; return v; }; for (i = 0; i < n; i++) up[i] = i; yield; for (i = 0; i < N; i++) { const a = top(I(i * 3)); up[top(I(i * 3 + 1))] = a; up[top(I(i * 3 + 2))] = a; if (i % B === B - 1) yield; }
    const part = new Int32Array(n).fill(-1); let parts = 0; for (i = 0; i < N; i++) { const r = top(I(i * 3)); if (part[r] < 0) part[r] = parts++; if (i % B === B - 1) yield; }
    const L = new Float32Array(parts * 10); for (i = 0; i < parts; i++) for (let q = 0; q < 6; q++) L[i * 10 + q] = q < 3 ? 1e9 : -1e9; yield; // the box round each, how much skin it has, and which way that faces taken together
    for (i = 0; i < N; i++) { const a = I(i * 3) * 3, b = I(i * 3 + 1) * 3, c = I(i * 3 + 2) * 3, l = part[top(a / 3)] * 10; for (let q = 0; q < 3; q++) { const lo = Math.min(P[a + q], P[b + q], P[c + q]), hi = Math.max(P[a + q], P[b + q], P[c + q]); if (lo < L[l + q]) L[l + q] = lo; if (hi > L[l + q + 3]) L[l + q + 3] = hi; }
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; L[l + 6] += Math.sqrt(nx * nx + ny * ny + nz * nz) / 2; L[l + 7] += nx / 2; L[l + 8] += ny / 2; L[l + 9] += nz / 2; if (i % B === B - 1) yield; }
    const keep = new Uint8Array(parts), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], K = this.k; for (i = 0; i < parts; i++) { const l = i * 10, long = Math.hypot(L[l + 3] - L[l], L[l + 4] - L[l + 1], L[l + 5] - L[l + 2]), sheet = Math.hypot(L[l + 7], L[l + 8], L[l + 9]) > .9 * L[l + 6]; keep[i] = +(long * K > SMALL && L[l + 6] / long / (sheet ? 1 : Math.PI) * K > THIN); if (keep[i]) for (let q = 0; q < 3; q++) { lo[q] = Math.min(lo[q], L[l + q]); hi[q] = Math.max(hi[q], L[l + q + 3]); } if (i % B === B - 1) yield; }
    const T = []; for (i = 0; i < N; i++) { if (keep[part[top(I(i * 3))]]) T.push(I(i * 3) * 3, I(i * 3 + 1) * 3, I(i * 3 + 2) * 3); if (i % B === B - 1) yield; }
    const M = T.length / 3; this.T = Int32Array.from(T); this.n = M; if (!M) { this.ready = true; return; }
    const size = Math.max(...hi.map((v, q) => v - lo[q])), s = this.s = Math.max(size / 90, Math.min(4, size / 8)), D = this.D = hi.map((v, q) => Math.floor((v - lo[q]) / s) + 1); this.lo = lo; this.hi = hi; const cells = D[0] * D[1] * D[2], count = new Int32Array(cells + 1);
    const box = (j, f) => { const a = T[j * 3], b = T[j * 3 + 1], c = T[j * 3 + 2], r = [0, 0, 0, 0, 0, 0]; for (let q = 0; q < 3; q++) { r[q] = Math.floor((Math.min(P[a + q], P[b + q], P[c + q]) - lo[q]) / s); r[q + 3] = Math.min(D[q] - 1, Math.floor((Math.max(P[a + q], P[b + q], P[c + q]) - lo[q]) / s)); } for (let z = r[2]; z <= r[5]; z++) for (let y = r[1]; y <= r[4]; y++) for (let x = r[0]; x <= r[3]; x++) f((z * D[1] + y) * D[0] + x); };
    for (i = 0; i < M; i++) { box(i, c => count[c + 1]++); if (i % B === B - 1) yield; } for (i = 0; i < cells; i++) count[i + 1] += count[i]; yield; const fill = count.slice(), all = new Int32Array(count[cells]); for (i = 0; i < M; i++) { box(i, c => { all[fill[c]++] = i; }); if (i % B === B - 1) yield; }
    this.first = count; this.L = all; this.mark = new Int32Array(M); this.now = 0; this.ready = true;
  }
  finish() { while (!this.ready && !this.go.next().done); return this; }
  near(x, y, z, r, f) { // everything that may be within r of there, each once
    if (!this.n) return; const { lo, D, s, first, L, mark } = this, a = [x, y, z].map((v, q) => Math.max(0, Math.floor((v - r - lo[q]) / s))), b = [x, y, z].map((v, q) => Math.min(D[q] - 1, Math.floor((v + r - lo[q]) / s))), now = ++this.now;
    for (let k = a[2]; k <= b[2]; k++) for (let j = a[1]; j <= b[1]; j++) for (let i = a[0]; i <= b[0]; i++) { const c = (k * D[1] + j) * D[0] + i; for (let q = first[c]; q < first[c + 1]; q++) { const t = L[q]; if (mark[t] !== now) { mark[t] = now; f(t * 3); } } }
  }
}

// a place on something, seen from it, and back again. m: twelve numbers, three columns and where it is
const into = (m, x, y, z, out) => { const k = 1 / (m[0] * m[0] + m[1] * m[1] + m[2] * m[2]); x -= m[9]; y -= m[10]; z -= m[11]; out[0] = (x * m[0] + y * m[1] + z * m[2]) * k; out[1] = (x * m[3] + y * m[4] + z * m[5]) * k; out[2] = (x * m[6] + y * m[7] + z * m[8]) * k; return out; };
const from = (m, p, out) => { const [x, y, z] = p; out[0] = m[0] * x + m[3] * y + m[6] * z + m[9]; out[1] = m[1] * x + m[4] * y + m[7] * z + m[10]; out[2] = m[2] * x + m[5] * y + m[8] * z + m[11]; return out; };

export class Solid {
  constructor() { this.all = []; this.shapes = new Map(); this.list = []; this.q = []; this.n = 0; this.F = new Float64Array(12 * 512); this.of = []; this.a = [0, 0, 0]; this.b = [0, 0, 0]; this.off = { x: 0, y: 0, z: 0 }; }
  // mesh: what is drawn. wet: it is water. floor: only for standing on. made: what of, for the sound of it (footing.js). as: another shape to use for it, moving as it does. And for what the shader moves
  // (shaders.js), so that it is not in the matrix: spin, how far round its own z it has turned, and wave, how much higher a place on it is, by up to `by`
  add(mesh, { wet = false, floor = false, as = mesh.geometry, spin = null, wave = null, by = 0, made } = {}) { if (!as.boundingSphere) as.computeBoundingSphere(); this.all.push({ mesh, wet, floor, g: as, spin, wave, by, made, on: [] }); return this; }
  shape(g, k) { let s = this.shapes.get(g); if (!s) this.shapes.set(g, s = new Shape(g, k)); return s; }
  // once a frame, when everything is where it is going to be. Whatever you are standing on takes you along
  update(dt, S, off) {
    const near = this.list; near.length = 0; let next = null, best = SEEN; const X = S.x, Y = S.y, Z = -S.t, C = this.a;
    for (const o of this.all) { const { mesh, g } = o, many = mesh.isInstancedMesh ? mesh.count : 1; let seen = mesh.visible; for (let p = mesh.parent; seen && p; p = p.parent) seen = p.visible; if (!seen) { o.on.length = 0; continue; } const { center: c, radius: r } = g.boundingSphere, W = this.whole(mesh), A = mesh.isInstancedMesh && mesh.instanceMatrix.array;
      for (let i = 0; i < many; i++) { const m = this.at(W, A, i * 16, off, o.spin?.()), k = Math.hypot(m[0], m[1], m[2]); from(m, [c.x, c.y, c.z], C); const d = Math.hypot(C[0] - X, C[1] - Y, C[2] - Z) - r * k; if (k < .01 || !(d < SEEN)) { o.on[i] = null; continue; } const s = this.shape(g, k); if (!s.ready && d < best) { best = d; next = s; } if (d > NEAR || !s.ready && d > 20) { o.on[i] = null; continue; } s.finish(); let it = o.on[i]; if (!it) it = o.on[i] = { o, s, m: new Float64Array(12), was: new Float64Array(12), age: 0 }; const jump = Math.abs(it.m[9] - m[9]) + Math.abs(it.m[10] - m[10]) + Math.abs(it.m[11] - m[11]) > 12; /* that is another one, not the same one moved */ it.was.set(it.age && !jump ? it.m : m); it.m.set(m); it.k = k; it.age++; it.dt = dt; near.push(it); } }
    if (next) { const end = performance.now() + PATIENCE; while (!next.ready && performance.now() < end) next.go.next(); }
    const on = S.roof?.it; if (on) { if (!near.includes(on)) return; const p = into(on.was, X, Y, Z, this.b); from(on.m, p, C); S.x = C[0]; S.y = C[1]; S.t = -C[2]; const w = on.was, m = on.m, turn = Math.atan2(m[2] * w[0] - m[0] * w[2], m[0] * w[0] + m[2] * w[2]); if (Math.abs(turn) < .2 && Math.abs(m[1]) < .5 * on.k) S.th = clamp(S.th + turn, -1.45, 1.45); }
  }
  whole(mesh) { const l = []; for (let p = mesh; p; p = p.parent) l.push(p); for (let i = l.length - 1; i >= 0; i--) { const p = l[i]; if (p.matrixAutoUpdate) p.updateMatrix(); if (p.parent) p.matrixWorld.multiplyMatrices(p.parent.matrixWorld, p.matrix); else p.matrixWorld.copy(p.matrix); } return mesh.matrixWorld.elements; }
  at(W, A, i, off, turn) { const m = this.m_ ??= new Float64Array(12); if (!A) { for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) m[c * 3 + r] = W[c * 4 + r]; } else for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) m[c * 3 + r] = W[r] * A[i + c * 4] + W[4 + r] * A[i + c * 4 + 1] + W[8 + r] * A[i + c * 4 + 2] + (c === 3 ? W[12 + r] : 0); /* the bottom row of theirs is not part of it (shaders.js) */ m[9] += off.x; m[10] += off.y; m[11] += off.z; if (turn) { const c = Math.cos(turn), n = Math.sin(turn); for (let r = 0; r < 3; r++) { const a = m[r], b = m[r + 3]; m[r] = a * c + b * n; m[r + 3] = b * c - a * n; } } return m; }
  // everything within r of there, x across, y up, z back up the hill, ready to be asked about
  gather(x, y, z, r) {
    this.n = 0; for (const it of this.list) { const { s, m, k, o: { wave, by } } = it; if (!s.n) continue; const p = into(m, x, y, z, this.a), R = r / k + by; if (p[0] + R < s.lo[0] || p[1] + R < s.lo[1] || p[2] + R < s.lo[2] || p[0] - R > s.hi[0] || p[1] - R > s.hi[1] || p[2] - R > s.hi[2]) continue;
      s.near(p[0], p[1], p[2], R, t => { if (this.n * 12 + 12 > this.F.length) { const f = new Float64Array(this.F.length * 2); f.set(this.F); this.F = f; } const F = this.F, o = this.n * 12, P = s.P, T = s.T; for (let v = 0; v < 3; v++) { const i = T[t + v], a = P[i], c = P[i + 2], b = P[i + 1] + (wave ? wave(a, P[i + 1], c) : 0); F[o + v * 3] = m[0] * a + m[3] * b + m[6] * c + m[9]; F[o + v * 3 + 1] = m[1] * a + m[4] * b + m[7] * c + m[10]; F[o + v * 3 + 2] = m[2] * a + m[5] * b + m[8] * c + m[11]; }
        if (Math.min(F[o], F[o + 3], F[o + 6]) > x + r || Math.max(F[o], F[o + 3], F[o + 6]) < x - r || Math.min(F[o + 1], F[o + 4], F[o + 7]) > y + r || Math.max(F[o + 1], F[o + 4], F[o + 7]) < y - r || Math.min(F[o + 2], F[o + 5], F[o + 8]) > z + r || Math.max(F[o + 2], F[o + 5], F[o + 8]) < z - r) return;
        const ux = F[o + 3] - F[o], uy = F[o + 4] - F[o + 1], uz = F[o + 5] - F[o + 2], vx = F[o + 6] - F[o], vy = F[o + 7] - F[o + 1], vz = F[o + 8] - F[o + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; F[o + 9] = nx / l; F[o + 10] = ny / l; F[o + 11] = nz / l; this.of[this.n++] = it; }); }
    return this.n;
  }
  // straight up and down from there: the highest thing to stand on between lo and hi, or null. g: how it climbs, across and along (t runs on down the hill)
  floor(x, z, lo, hi, out = {}) {
    const F = this.F; let y = -1e9, k = -1; for (let i = 0, o = 0; i < this.n; i++, o += 12) { const ny = F[o + 10]; if (Math.abs(ny) < FLAT) continue; const h = F[o + 1] - (F[o + 9] * (x - F[o]) + F[o + 11] * (z - F[o + 2])) / ny; if (h > hi || h < lo || h <= y || !within(F, o, x, z)) continue; y = h; k = o; }
    if (k < 0) return null; out.y = y; out.gx = -F[k + 9] / F[k + 10]; out.gt = F[k + 11] / F[k + 10]; out.it = this.of[k / 12]; return out;
  }
  // the underneath of something, over your head
  roof(x, z, lo, hi) { const F = this.F; let y = 1e9; for (let i = 0, o = 0; i < this.n; i++, o += 12) { const ny = F[o + 10]; if (Math.abs(ny) < FLAT || this.of[i].o.wet) continue; const h = F[o + 1] - (F[o + 9] * (x - F[o]) + F[o + 11] * (z - F[o + 2])) / ny; if (h < lo || h > hi || h >= y || !within(F, o, x, z)) continue; y = h; } return y < 1e9 ? y : null; }
  // Something upright, r round, from X, Z to x, z, asked about at each of these heights: how far it has to be moved, and which way, to be out of whatever wall it is in or has gone through
  wall(X, Z, x, z, heights, r, out = {}) {
    const F = this.F, c = this.b; let deep = 0; for (let i = 0, o = 0; i < this.n; i++, o += 12) { const ny = F[o + 10], h = Math.hypot(F[o + 9], F[o + 11]); if (Math.abs(ny) > .87 || this.of[i].o.wet || this.of[i].o.floor) continue; const lo = Math.min(F[o + 1], F[o + 4], F[o + 7]), hi = Math.max(F[o + 1], F[o + 4], F[o + 7]);
      for (const y of heights) { if (y < lo - r || y > hi + r) continue; const side = (F[o + 9] * (X - F[o]) + ny * (y - F[o + 1]) + F[o + 11] * (Z - F[o + 2])), now = (F[o + 9] * (x - F[o]) + ny * (y - F[o + 1]) + F[o + 11] * (z - F[o + 2])), sg = Math.sign(side) || 1; let d = 0, nx = 0, nz = 0;
        if (now * sg <= 0 && side !== now) { const u = side / (side - now), px = X + (x - X) * u, pz = Z + (z - Z) * u; closest(F, o, px, y, pz, c); if ((c[0] - px) ** 2 + (c[1] - y) ** 2 + (c[2] - pz) ** 2 < 1e-4) { d = (r - now * sg) / h; nx = sg * F[o + 9] / h; nz = sg * F[o + 11] / h; } } // straight through it since the last look
        if (!d) { closest(F, o, x, y, z, c); const ex = x - c[0], ey = y - c[1], ez = z - c[2], e = Math.hypot(ex, ez), l = Math.hypot(e, ey); if (l < r && e > 1e-6 && now * sg > 0) { d = Math.sqrt(r * r - ey * ey) - e; nx = ex / e; nz = ez / e; } }
        if (d > deep) { deep = d; out.nx = nx; out.nt = -nz; out.it = this.of[i]; } } }
    if (!deep) return null; out.depth = Math.min(deep, 1.5); return out;
  }
  // for the camera, which asks about many places and each only once: is there anything at all within r of there?
  around(x, y, z, r) { this.few = this.list.filter(({ s, m, k, o }) => { if (!s.n || o.wet) return false; const p = into(m, x, y, z, this.a), R = r / k + o.by; return p.every((v, q) => v + R > s.lo[q] && v - R < s.hi[q]); }); return this.few.length; }
  hit(x, y, z, r) { const c = this.b, F = this.one ??= new Float64Array(9); for (const { s, m, k, o: { wave, by } } of this.few) { const p = into(m, x, y, z, this.a), [px, py, pz] = p, R = r / k; let got = false; s.near(px, py, pz, R + by, t => { if (got) return; const { P, T } = s; for (let v = 0; v < 3; v++) { const i = T[t + v]; F[v * 3] = P[i]; F[v * 3 + 1] = P[i + 1] + (wave ? wave(P[i], P[i + 1], P[i + 2]) : 0); F[v * 3 + 2] = P[i + 2]; } closest(F, 0, px, py, pz, c); got = (c[0] - px) ** 2 + (c[1] - py) ** 2 + (c[2] - pz) ** 2 < R * R; }); if (got) return true; } return false; }
  // how fast the place at x, y, z on it is moving: across, up, along
  speed(it, x, y, z, out = [0, 0, 0]) { if (!it.dt) return out.fill(0); const p = into(it.m, x, y, z, this.a); from(it.was, p, this.b); out[0] = (x - this.b[0]) / it.dt; out[1] = (y - this.b[1]) / it.dt; out[2] = -(z - this.b[2]) / it.dt; if (Math.hypot(...out) > 60) out.fill(0); return out; }
}

function within(F, o, x, z) { // is that inside the triangle, looking down on it?
  const ax = F[o] - x, az = F[o + 2] - z, bx = F[o + 3] - x, bz = F[o + 5] - z, cx = F[o + 6] - x, cz = F[o + 8] - z, a = ax * bz - az * bx, b = bx * cz - bz * cx, c = cx * az - cz * ax, e = 1e-7; return a >= -e && b >= -e && c >= -e || a <= e && b <= e && c <= e;
}
function closest(F, o, x, y, z, c) { // the place on a triangle nearest to another place
  const ax = F[o], ay = F[o + 1], az = F[o + 2], ux = F[o + 3] - ax, uy = F[o + 4] - ay, uz = F[o + 5] - az, vx = F[o + 6] - ax, vy = F[o + 7] - ay, vz = F[o + 8] - az, px = x - ax, py = y - ay, pz = z - az; const d1 = ux * px + uy * py + uz * pz, d2 = vx * px + vy * py + vz * pz; let a = 0, b = 0;
  const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, d3 = d1 - uu, d4 = d2 - uv, d5 = d1 - uv, d6 = d2 - vv, vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
  if (d1 <= 0 && d2 <= 0) ; else if (d3 >= 0 && d4 <= d3) a = 1; else if (vc <= 0 && d1 >= 0 && d3 <= 0) a = d1 / (d1 - d3); else if (d6 >= 0 && d5 <= d6) b = 1; else if (vb <= 0 && d2 >= 0 && d6 <= 0) b = d2 / (d2 - d6); else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { b = (d4 - d3) / (d4 - d3 + d5 - d6); a = 1 - b; } else { const k = 1 / (va + vb + vc); a = vb * k; b = vc * k; }
  c[0] = ax + ux * a + vx * b; c[1] = ay + uy * a + vy * b; c[2] = az + uz * a + vz * b; return c;
}
