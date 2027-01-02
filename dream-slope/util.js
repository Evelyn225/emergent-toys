// Small shared pieces: seeded random, noise, a mesh builder and an SDF mesher.
import * as THREE from './three.module.min.js';

export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// (one target that isn't a number is ignored, and a value that isn't one starts again from the next that is: otherwise one bad moment would last for ever)
export const damp = (a, b, k, dt) => { const v = lerp(a, b, 1 - Math.exp(-k * dt)); return Number.isFinite(v) ? v : Number.isFinite(b) ? b : Number.isFinite(a) ? a : 0; };

export function rng(seed) {
  let s = (seed * 2654435761) >>> 0;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = a => a[Math.floor(r() * a.length)];
  r.chance = p => r() < p;
  return r;
}

export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// value noise, -1..1
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export function fbm(x, y, o) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= .5; } return s; }

// Vertices carry what the city shader needs: a texture layer, a seed, how much snow settles there and a tint with
// baked occlusion in its alpha.
export class Builder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.m = []; this.c = []; this.i = []; this.mat = new THREE.Matrix4(); this.stack = []; this.v = new THREE.Vector3(); this.seed = 0; this.ao = null; }
  push(m) { this.stack.push(this.mat.clone()); this.mat.multiply(m); }
  pop() { this.mat = this.stack.pop(); }
  vert(x, y, z, nx, ny, nz, u, v, layer, tint, snow, glow) {
    // occlusion: the bottom of a street is darker than the rooftops
    const ao = this.ao ? this.ao(x, y, z) : 1;
    const q = this.v.set(x, y, z).applyMatrix4(this.mat); this.p.push(q.x, q.y, q.z);
    q.set(nx, ny, nz).transformDirection(this.mat); this.n.push(q.x * 127, q.y * 127, q.z * 127);
    this.uv.push(u, v); this.m.push(layer, this.seed, snow * 255, glow * 255);
    this.c.push(tint[0] * 255, tint[1] * 255, tint[2] * 255, clamp(ao) * 255);
    return this.p.length / 3 - 1;
  }
  // corners go round the face, uv runs along the first edge and up the second
  quad(a, b, c, d, layer, tint, o = {}) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const U = o.u ?? Math.hypot(ux, uy, uz) / 12, V = o.v ?? Math.hypot(vx, vy, vz) / 12.8, u0 = o.u0 || 0, v0 = o.v0 || 0, s = o.snow ?? clamp(ny * 1.25), g = o.glow || 0;
    const i = this.vert(...a, nx, ny, nz, u0, v0, layer, tint, s, g);
    this.vert(...b, nx, ny, nz, u0 + U, v0, layer, tint, s, g); this.vert(...c, nx, ny, nz, u0 + U, v0 + V, layer, tint, s, g); this.vert(...d, nx, ny, nz, u0, v0 + V, layer, tint, s, g);
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(a, b, c, layer, tint, o = {}) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const w = Math.hypot(ux, uy, uz), s = o.snow ?? clamp(ny * 1.25), v0 = o.v0 || 0, h = Math.hypot(vx - ux / 2, vy - uy / 2, vz - uz / 2) / 12.8;
    const i = this.vert(...a, nx, ny, nz, 0, v0, layer, tint, s, 0); this.vert(...b, nx, ny, nz, w / 12, v0, layer, tint, s, 0); this.vert(...c, nx, ny, nz, w / 24, v0 + h, layer, tint, s, 0);
    this.i.push(i, i + 1, i + 2);
  }
  // faces: any of l r (x) b t (y) k f (z); each side's facade gets a whole number of 3 m bays and 3.2 m floors
  box(x0, x1, y0, y1, z0, z1, layer, tint, o = {}) {
    const f = o.faces || 'lrtkf', snap = (w, s) => o.raw ? w / (s * 4) : Math.max(1, Math.round(w / s)) / 4, top = o.top ?? layer, tt = o.topTint || tint;
    const H = snap(y1 - y0, 3.2), W = snap(x1 - x0, 3), D = snap(z1 - z0, 3), g = o.glow, u0 = o.u0 || 0, v0 = o.v0 || 0, side = { u: W, v: H, snow: o.snow ?? 0, glow: g, u0, v0 }, sd = { ...side, u: D };
    if (f.includes('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], layer, tint, side);
    if (f.includes('k')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], layer, tint, side);
    if (f.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], layer, tint, sd);
    if (f.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], layer, tint, sd);
    if (f.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, tt, { snow: o.topSnow ?? 1, glow: g });
    if (f.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], top, tt, { snow: 0, glow: g });
  }
  // a surface of revolution about y; prof is [[radius, height], ...]
  lathe(cx, cz, prof, n, layer, tint, o = {}) {
    const rep = o.rep ?? Math.max(1, Math.round(prof[0][0] * 6.283 / 3)) / 4;
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], sl = Math.hypot(r1 - r0, y1 - y0) || 1, ny = (r0 - r1) / sl, nr = (y1 - y0) / sl, snow = o.snow ?? clamp(ny * 1.1), base = this.p.length / 3;
      for (let j = 0; j <= n; j++) {
        const a = j / n * 6.28318, c = Math.cos(a), s = Math.sin(a);
        this.vert(cx + c * r0, y0, cz + s * r0, c * nr, ny, s * nr, -j / n * rep, y0 / 12.8, layer, tint, snow, o.glow || 0);
        this.vert(cx + c * r1, y1, cz + s * r1, c * nr, ny, s * nr, -j / n * rep, y0 / 12.8 + sl / 12.8, layer, tint, snow, o.glow || 0);
      }
      for (let j = 0; j < n; j++) { const q = base + j * 2; this.i.push(q, q + 1, q + 3, q, q + 3, q + 2); }
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    const nn = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nn[i * 4 + k] = Math.round(this.n[i * 3 + k]);
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('misc', new THREE.BufferAttribute(new Uint8Array(this.m), 4));
    g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true));
    g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    return g;
  }
}

// ---- signed distances, for the soft things: people, gloves, boots, boulders
const len = (x, y, z) => Math.sqrt(x * x + y * y + z * z); // Math.hypot is many times slower, and these are asked millions of times
export const sd = {
  cap(p, a, b, r0, r1 = r0) { // a capsule whose radius changes along it
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], t = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y + (p[2] - a[2]) * z) / (x * x + y * y + z * z || 1));
    return len(p[0] - a[0] - x * t, p[1] - a[1] - y * t, p[2] - a[2] - z * t) - (r0 + (r1 - r0) * t);
  },
  ell(p, c, r) { const k = len((p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]); return (k - 1) * Math.min(r[0], r[1], r[2]); },
  box(p, c, h, r) { const x = Math.abs(p[0] - c[0]) - h[0] + r, y = Math.abs(p[1] - c[1]) - h[1] + r, z = Math.abs(p[2] - c[2]) - h[2] + r; return len(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; },
  mix(a, b, k) { const h = clamp(.5 + .5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); },
};

// Naive surface nets. f(p) is the distance, paint(p, n) gives [r, g, b, roughness].
// quick: step over blocks whose middle is nowhere near the surface
export function mesh(f, lo, hi, step, paint, quick = false) {
  const nx = Math.ceil((hi[0] - lo[0]) / step) + 1, ny = Math.ceil((hi[1] - lo[1]) / step) + 1, nz = Math.ceil((hi[2] - lo[2]) / step) + 1;
  const D = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), at = (i, j, k) => i + nx * (j + ny * k), p = [0, 0, 0];
  if (quick) { const B = 5, h = (B - 1) / 2, far = h * step * 1.7321 * 1.35 + step; for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { p[0] = lo[0] + (i + h) * step; p[1] = lo[1] + (j + h) * step; p[2] = lo[2] + (k + h) * step; const v = f(p), out = Math.abs(v) > far; for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) { if (out) { D[at(a, b, c)] = v; continue; } p[0] = lo[0] + a * step; p[1] = lo[1] + b * step; p[2] = lo[2] + c * step; D[at(a, b, c)] = f(p); } } }
  else for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { p[0] = lo[0] + i * step; p[1] = lo[1] + j * step; p[2] = lo[2] + k * step; D[at(i, j, k)] = f(p); }
  const P = [], N = [], C = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    { const o = at(i, j, k), a = D[o] < 0, z = o + nx * ny; if (a === (D[o + 1] < 0) && a === (D[o + nx] < 0) && a === (D[o + nx + 1] < 0) && a === (D[z] < 0) && a === (D[z + 1] < 0) && a === (D[z + nx] < 0) && a === (D[z + nx + 1] < 0)) continue; } // all inside or all outside
    let sx = 0, sy = 0, sz = 0, c = 0;
    const edge = (a, b, c1, d, e, g) => { const v0 = D[at(i + a, j + b, k + c1)], v1 = D[at(i + d, j + e, k + g)]; if ((v0 < 0) !== (v1 < 0)) { const t = v0 / (v0 - v1); sx += a + (d - a) * t; sy += b + (e - b) * t; sz += c1 + (g - c1) * t; c++; } };
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { edge(0, a, b, 1, a, b); edge(a, 0, b, a, 1, b); edge(a, b, 0, a, b, 1); }
    if (!c) continue;
    const q = [lo[0] + (i + sx / c) * step, lo[1] + (j + sy / c) * step, lo[2] + (k + sz / c) * step], e = step * .6;
    const n = [f([q[0] + e, q[1], q[2]]) - f([q[0] - e, q[1], q[2]]), f([q[0], q[1] + e, q[2]]) - f([q[0], q[1] - e, q[2]]), f([q[0], q[1], q[2] + e]) - f([q[0], q[1], q[2] - e])], l = Math.hypot(...n) || 1;
    id[at(i, j, k)] = P.length / 3; P.push(...q); n[0] /= l; n[1] /= l; n[2] /= l; N.push(...n); C.push(...paint(q, n));
  }
  const face = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = D[at(i, j, k)] < 0;
    if (s !== D[at(i + 1, j, k)] < 0) face(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== D[at(i, j + 1, k)] < 0) face(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== D[at(i, j, k + 1)] < 0) face(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 4)); g.setIndex(I);
  return g;
}

export function merge(list) { // same attributes everywhere, no groups
  const out = new THREE.BufferGeometry(), names = Object.keys(list[0].attributes); let n = 0;
  for (const name of names) {
    const a0 = list[0].attributes[name], arr = new a0.array.constructor(list.reduce((s, g) => s + g.attributes[name].array.length, 0)); let o = 0;
    for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, a0.itemSize, a0.normalized));
  }
  const idx = []; for (const g of list) { const c = g.index ? g.index.array : Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i); for (const v of c) idx.push(v + n); n += g.attributes.position.count; }
  out.setIndex(idx); return out;
}
// give a stock three geometry the colour attribute the people/props shader reads
export function paint(g, col, rough = .8, m) {
  if (m) g.applyMatrix4(m); const n = g.attributes.position.count, c = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const k = typeof col === 'function' ? col(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)) : col; c[i * 4] = k[0]; c[i * 4 + 1] = k[1]; c[i * 4 + 2] = k[2]; c[i * 4 + 3] = k[3] ?? rough; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 4)); g.deleteAttribute('uv'); return g;
}
