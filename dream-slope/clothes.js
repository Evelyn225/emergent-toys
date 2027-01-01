// Sewing. Clothes made the way they are made: flat pieces wrapped round a body, with a printed picture for the cloth, its seams and its stitches.
// Every piece is a tube of rings (loft), so a hem is a hem and an edge is sharp. All of one outfit's cloth is on one sheet, 1024 by 2048: the
// colour of it, and how far it stands up (seams go in, quilting and knitting come out), which is what the light goes by.
// Spaces are the bones' own, as in rider.js: x to the front, y up, z to the right. Round a body, u runs from the left side by way of the front.
import * as THREE from './three.module.min.js';
import { clamp, smooth, noise, lerp } from './util.js';

const PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const SHEET = [1024, 2048], AT = { // where on the sheet, in its own pixels: x, y, w, h
  torso: [0, 0, 1024, 416], sleeve: [0, 416, 512, 416], hat: [512, 416, 512, 256], under: [512, 672, 512, 160], leg: [0, 832, 512, 704], boot: [512, 832, 512, 256], hips: [512, 1088, 512, 192], face: [512, 1280, 256, 256], collar: [768, 1280, 256, 256], skirt: [0, 1536, 1024, 256], hair: [0, 1792, 512, 256], knit: [512, 1792, 256, 256], plain: [768, 1792, 128, 128], strap: [896, 1792, 128, 256], coat: [0, 0, 1024, 640], arm: [512, 832, 512, 448], warm: [0, 1536, 1024, 256], hood: [0, 640, 1024, 192], // these lie over torso to under, and over boot and hips: an outfit has one lot or the other
};
export const FUR = 8; // layers of it

export class Piece {
  constructor() { this.P = []; this.N = []; this.C = []; this.U = []; this.S = []; this.I = []; }
  get n() { return this.P.length / 3; }
  point(p, n, c, u, s) { this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.C.push(...c); this.U.push(...u); this.S.push(s[0], s[1], s[2] || 0, 0); }
  // rings of points. at(t, a): where, for t down the length and a round it (0 to 1). on: where on the sheet. bone(p, t, a): which two move it, and how much the second does
  loft({ at, n = 16, m = 24, on = 'plain', size, bone, tint = [1, 1, 1], rough = .8, flip = false, mirror = 1, shade, part = [0, 0, 1, 1], ts }) {
    const [x, y, w, h] = AT[on], o = this.n, turned = flip !== (mirror < 0), e = 1e-3, row = m + 1, rows = ts || Array.from({ length: n + 1 }, (_, i) => i / n), D = V(), E = V(), N = V();
    for (const t of rows) for (let j = 0; j <= m; j++) {
      const a = j / m, p = at(t, a), t1 = Math.min(1, t + e), t0 = Math.max(0, t - e); D.subVectors(at(t1, a), at(t0, a)); E.subVectors(at(t, a + e), at(t, a - e)); N.crossVectors(E, D); if (N.lengthSq() < 1e-16) N.copy(t < .5 ? D.negate() : D); N.normalize(); if (flip) N.negate(); if (mirror < 0) { p.z *= -1; N.z *= -1; }
      const k = shade ? shade(t, a, p) : 1, u = part[0] + (part[2] - part[0]) * a, v = part[1] + (part[3] - part[1]) * t;
      this.point(p, N, [tint[0] * k, tint[1] * k, tint[2] * k, rough], size ? [4 + a * size[0], t * size[1]] : [2 + (x + 1 + u * (w - 2)) / SHEET[0], 1 - (y + 1 + v * (h - 2)) / SHEET[1]], bone(p, t, a)); }
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m; j++) { const a = o + i * row + j, b = a + row; turned ? this.I.push(a, b, a + 1, a + 1, b, b + 1) : this.I.push(a, a + 1, b, a + 1, b + 1, b); } return this;
  }
  // a tube along a line: path(t) and how thick. flat: how much thinner it is one way than the other
  tube({ path, r, up = V(0, 1, 0), flat = 1, m = 8, ...o }) {
    const X = V(), Y = V(), Z = V(), frame = new Map(), fr = t => { let f = frame.get(t); if (!f) { const e = 2e-3, a = path(Math.max(0, t - e)), b = path(Math.min(1, t + e)); Y.subVectors(b, a).normalize(); X.copy(up).addScaledVector(Y, -up.dot(Y)).normalize(); Z.crossVectors(X, Y); frame.set(t, f = [path(t), X.clone(), Z.clone()]); } return f; };
    return this.loft({ m, ...o, at: (t, a) => { const [c, x, z] = fr(t), q = a * TAU, R = r(t, a); return V().copy(c).addScaledVector(x, Math.cos(q) * R * flat).addScaledVector(z, -Math.sin(q) * R); } });
  }
  // the same again but fur: layer on layer, each with less of it left (see shaders.js)
  fur(kind, o, long = .024) { // size: how far round and how long it is, for the hairs to be the size of hairs
    for (let k = 0; k < FUR; k++) { const up = long * (k + .35) / FUR, q = { ...o, rough: .98 + .018 * k / FUR, tint: (o.tint || [1, 1, 1]).map(v => v * (.62 + .42 * k / (FUR - 1))) }; if (kind === 'tube') this.tube({ ...q, r: (t, a) => o.r(t, a) + up }); else { const n = V(); this.loft({ ...q, at: (t, a) => { const p = o.at(t, a), c = o.middle ? o.middle(t) : V(0, p.y, 0); n.subVectors(p, c).normalize(); return p.addScaledVector(n, up); } }); } } return this; }
  // a shape out of util's mesh. paint(p, n): colour and roughness, and where on the sheet if it is anywhere
  shape(g, bone, paint) { const p = g.attributes.position, q = g.attributes.normal, o = this.n; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), n = V().fromBufferAttribute(q, i), [c, on, u, w] = paint(v, n, g.attributes.color.array[i * 4]); let uv = [0, 0]; if (on) { const [x, y, W, H] = AT[on]; uv = [2 + (x + 1 + clamp(u) * (W - 2)) / SHEET[0], 1 - (y + 1 + clamp(w) * (H - 2)) / SHEET[1]]; } this.point(v, n, c, uv, typeof bone === 'function' ? bone(v) : [bone, bone, 0]); } for (const i of g.index.array) this.I.push(o + i); return this; }
  // something already made, all in one colour
  put(g, c, bone) { const G = g.index ? g.toNonIndexed() : g, p = G.attributes.position, q = G.attributes.normal, o = this.n, b = typeof bone === 'function' ? bone : () => bone; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i); this.point(v, V().fromBufferAttribute(q, i), c, [0, 0], b(v)); this.I.push(o + i); } return this; }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', this.P, 3], ['normal', this.N, 3], ['color', this.C, 4], ['uv', this.U, 2], ['skin', this.S, 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), w)); g.setIndex(this.I); return g; }
}
// a smooth line through [y, a, b, c...] with y falling
export const through = K => y => { let i = 0; while (i < K.length - 2 && y < K[i + 1][0]) i++; const A = K[i], B = K[i + 1], u = clamp((A[0] - y) / (A[0] - B[0])), P = K[i - 1] || A, Q = K[i + 2] || B; return A.slice(1).map((a, j) => { const b = B[j + 1], h = A[0] - B[0], m0 = i ? (b - P[j + 1]) / (P[0] - B[0]) * h : b - a, m1 = K[i + 2] ? (Q[j + 1] - a) / (A[0] - Q[0]) * h : b - a, u2 = u * u, u3 = u2 * u; return a * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + m1 * (u3 - u2); }); };
const pw = (v, p) => Math.sign(v) * Math.abs(v) ** p;
// a cross-section: how far to the front, to the back and to the side, and how square. a: 0 left side, .25 front, .5 right side, .75 back
export const section = (y, [f, b, s, x = 0], a, sq = .86, out = 0) => { const q = (a - .25) * TAU, c = Math.cos(q), d = Math.sin(q), nx = pw(c, sq), nz = pw(d, sq); return V(x + nx * ((c > 0 ? f : b) + out), y, nz * (s + out)); };

// ---- the sheet. Two pictures, painted side by side: c is the colour, h how high it stands (half is flat)
export class Cloth {
  constructor() { const mk = () => { const c = typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas'); [c.width, c.height] = SHEET; return c.getContext('2d', { willReadFrequently: true }); }; this.c = mk(); this.h = mk(); this.h.fillStyle = '#808080'; this.h.fillRect(0, 0, ...SHEET); this.c.fillStyle = '#ffffff'; this.c.fillRect(0, 0, ...SHEET); }
  // paint inside one piece, in units of its own width and height: f(c, h, W, H)
  on(name, f) { const [x, y, w, h] = AT[name]; for (const q of [this.c, this.h]) { q.save(); q.beginPath(); q.rect(x, y, w, h); q.clip(); q.translate(x, y); } f(this.c, this.h, w, h); this.c.restore(); this.h.restore(); return this; }
  texture() { const [w, h] = SHEET, a = this.c.getImageData(0, 0, w, h).data, b = this.h.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4; d[o] = a[i]; d[o + 1] = a[i + 1]; d[o + 2] = a[i + 2]; d[o + 3] = b[i]; } return picture(d); }
}
// both of them as one picture for the card, which is then the only one to keep it
export function picture(d) { const t = new THREE.DataTexture(d, ...SHEET, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.onUpdate = () => { t.image.data = null; }; t.needsUpdate = true; return t; }
const gray = v => { const q = Math.round(clamp(.5 + v * .5) * 255); return `rgb(${q},${q},${q})`; };
export const SEW = {
  fill(c, col, x, y, w, h) { c.fillStyle = col; c.fillRect(x, y, w, h); },
  path(q, pts, close) { q.beginPath(); pts.forEach((p, i) => i ? p.length > 2 ? q.quadraticCurveTo(...p) : q.lineTo(...p) : q.moveTo(...p)); if (close) q.closePath(); },
  // a seam: a groove, the cloth drawn up either side of it, and a row of stitches in a colour of its own
  seam(c, h, pts, { stitch, w = 5, both = true, dark = .22 } = {}) { h.lineJoin = c.lineJoin = 'round'; SEW.path(h, pts); h.strokeStyle = gray(.16); h.lineWidth = w * 3; h.globalAlpha = .5; h.stroke(); h.globalAlpha = 1; h.strokeStyle = gray(-.75); h.lineWidth = w * .6; h.stroke(); SEW.path(c, pts); c.strokeStyle = `rgba(40,10,40,${dark})`; c.lineWidth = w * .55; c.stroke(); if (stitch) for (const s of both ? [-1, 1] : [1]) { c.save(); c.translate(0, s * w); c.setLineDash([5, 3.5]); c.strokeStyle = stitch; c.lineWidth = 1.7; SEW.path(c, pts); c.stroke(); c.restore(); } },
  // down between two seams swells, and puckers where it is sewn
  quilt(c, h, ys, W, k = .55, wave = () => 0, tuck = 1) { const r = (n => () => (n = (n * 16807) % 2147483647) / 2147483647)(77); for (let i = 0; i < ys.length - 1; i++) { const a = ys[i], b = ys[i + 1]; for (let x = 0; x < W; x += 2) { const o = wave(x), g = h.createLinearGradient(0, a + o, 0, b + o); g.addColorStop(0, gray(-.7)); g.addColorStop(.10, gray(-.1)); g.addColorStop(.42, gray(k)); g.addColorStop(.62, gray(k * .95)); g.addColorStop(.92, gray(-.1)); g.addColorStop(1, gray(-.7)); h.fillStyle = g; h.fillRect(x, a + o, 2, b - a); } }
    for (const y of ys) { for (let x = 0; x < W;) { const l = (12 + r() * 30) * tuck, s = r() < .5 ? -1 : 1, X = x + r() * 6 * tuck, wide = (2.2 + r() * 2.6) * tuck, tip = X + (r() - .5) * 18 * tuck, Y = y + wave(X); for (const [q, col] of [[h, gray(-.10)], [c, 'rgba(120,20,80,.10)']]) { const g = q.createLinearGradient(0, Y, 0, Y + s * l); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)').replace('rgb(', 'rgba(')); q.fillStyle = q === h ? col : g; q.beginPath(); q.moveTo(X - wide, Y); q.quadraticCurveTo(X - wide * .2, Y + s * l * .4, tip, Y + s * l); q.quadraticCurveTo(X + wide * .4, Y + s * l * .4, X + wide, Y); q.fill(); } x += (7 + r() * 12) * tuck; } c.strokeStyle = 'rgba(50,14,50,.30)'; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= W; x += 8) c[x ? 'lineTo' : 'moveTo'](x, y + wave(x)); c.stroke(); } },
  rib(c, h, x, y, w, l, step = 9, k = .8) { for (let i = x; i < x + w; i += step) { const g = h.createLinearGradient(i, 0, i + step, 0); g.addColorStop(0, gray(-k)); g.addColorStop(.5, gray(k)); g.addColorStop(1, gray(-k)); h.fillStyle = g; h.fillRect(i, y, step, l); c.fillStyle = 'rgba(50,20,60,.16)'; c.fillRect(i, y, step * .22, l); } },
  // knitting: little Vs in columns
  knit(c, h, x, y, w, l, s = 12) { SEW.fill(h, gray(-.7), x, y, w, l); h.lineCap = c.lineCap = 'round'; for (let j = y - s; j < y + l + s; j += s * .8) for (let i = x; i < x + w; i += s) { for (const q of [-1, 1]) { h.strokeStyle = gray(.75); h.lineWidth = s * .40; h.beginPath(); h.moveTo(i + s / 2 + q * s * .34, j); h.lineTo(i + s / 2 + q * s * .06, j + s * .72); h.stroke(); } c.fillStyle = 'rgba(50,20,60,.15)'; c.fillRect(i, j, s * .14, s); c.fillRect(i + s * .43, j + s * .5, s * .14, s * .3); } },
  // cloth that has been worn: soft folds, running where you say
  creases(h, list, k = .5) { for (const [x, y, X, Y, bend, w] of list) { for (const [W, v, o] of [[3.6, -.5, .10], [3, -.5, .12], [2.4, -.4, .14], [1.9, .3, .16], [1.5, .6, .18], [1.1, .8, .22], [.7, 1, .26]].map(q => [q[0] * w, q[1] * k, q[2] * 1.6])) { h.globalAlpha = o; h.strokeStyle = gray(v); h.lineWidth = W; h.lineCap = 'round'; h.beginPath(); h.moveTo(x, y); h.quadraticCurveTo((x + X) / 2 + bend, (y + Y) / 2 + bend * .4, X, Y); h.stroke(); } h.globalAlpha = 1; } },
  heart(q, X, Y, r) { q.beginPath(); q.moveTo(X, Y + r * .92); q.bezierCurveTo(X - r * .40, Y + r * .56, X - r * 1.06, Y + r * .20, X - r * 1.02, Y - r * .36); q.bezierCurveTo(X - r * .98, Y - r * .86, X - r * .30, Y - r * 1.02, X, Y - r * .46); q.bezierCurveTo(X + r * .30, Y - r * 1.02, X + r * .98, Y - r * .86, X + r * 1.02, Y - r * .36); q.bezierCurveTo(X + r * 1.06, Y + r * .20, X + r * .40, Y + r * .56, X, Y + r * .92); q.closePath(); },
  star(q, X, Y, r, k = .5, a = 0) { q.beginPath(); for (let i = 0; i < 10; i++) { const e = a - PI / 2 + i * PI / 5, l = i & 1 ? r * k : r; q[i ? 'lineTo' : 'moveTo'](X + Math.cos(e) * l, Y + Math.sin(e) * l); } q.closePath(); },
  gray,
};
export { V, noise, lerp, smooth, clamp, TAU, PI };
