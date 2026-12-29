// Sewing. Clothes made the way they are made: flat pieces wrapped round a body, with a printed picture for the cloth, its seams and its stitches.
// Every piece is a tube of rings (loft), so a hem is a hem and an edge is sharp. All of one outfit's cloth is on one sheet, 1024 by 2048: the
// colour of it, and how far it stands up (seams go in, folds come out), which is what the light goes by.
// Spaces are the bones' own, as in rider.js: x to the front, y up, z to the right. Round a body, u runs from the left side by way of the front.
import * as THREE from './three.module.min.js';
import { clamp, smooth, noise, lerp } from './util.js';

const PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const SHEET = [1024, 2048], AT = { // where on the sheet, in its own pixels: x, y, w, h
  torso: [0, 0, 1024, 416], leg: [0, 832, 512, 704], plain: [768, 1792, 128, 128], strap: [896, 1792, 128, 256],
};

export class Piece {
  constructor() { this.P = []; this.N = []; this.C = []; this.U = []; this.S = []; this.I = []; }
  get n() { return this.P.length / 3; }
  point(p, n, c, u, s) { this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.C.push(...c); this.U.push(...u); this.S.push(s[0], s[1], s[2] || 0, 0); }
  // rings of points. at(t, a): where, for t down the length and a round it (0 to 1). on: where on the sheet. bone(p, t, a): which two move it, and how much the second does
  loft({ at, n = 16, m = 24, on = 'plain', bone, tint = [1, 1, 1], rough = .8, flip = false, mirror = 1, shade, part = [0, 0, 1, 1], ts }) {
    const [x, y, w, h] = AT[on], o = this.n, turned = flip !== (mirror < 0), e = 1e-3, row = m + 1, rows = ts || Array.from({ length: n + 1 }, (_, i) => i / n), D = V(), E = V(), N = V();
    for (const t of rows) for (let j = 0; j <= m; j++) {
      const a = j / m, p = at(t, a), t1 = Math.min(1, t + e), t0 = Math.max(0, t - e); D.subVectors(at(t1, a), at(t0, a)); E.subVectors(at(t, a + e), at(t, a - e)); N.crossVectors(E, D); if (N.lengthSq() < 1e-16) N.copy(t < .5 ? D.negate() : D); N.normalize(); if (flip) N.negate(); if (mirror < 0) { p.z *= -1; N.z *= -1; }
      const k = shade ? shade(t, a, p) : 1, u = part[0] + (part[2] - part[0]) * a, v = part[1] + (part[3] - part[1]) * t;
      this.point(p, N, [tint[0] * k, tint[1] * k, tint[2] * k, rough], [2 + (x + 1 + u * (w - 2)) / SHEET[0], 1 - (y + 1 + v * (h - 2)) / SHEET[1]], bone(p, t, a)); }
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m; j++) { const a = o + i * row + j, b = a + row; turned ? this.I.push(a, b, a + 1, a + 1, b, b + 1) : this.I.push(a, a + 1, b, a + 1, b + 1, b); } return this;
  }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', this.P, 3], ['normal', this.N, 3], ['color', this.C, 4], ['uv', this.U, 2], ['skin', this.S, 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), w)); g.setIndex(this.I); return g; }
}
// a smooth line through [y, a, b, c...] with y falling
export const through = K => y => { let i = 0; while (i < K.length - 2 && y < K[i + 1][0]) i++; const A = K[i], B = K[i + 1], u = clamp((A[0] - y) / (A[0] - B[0])), P = K[i - 1] || A, Q = K[i + 2] || B; return A.slice(1).map((a, j) => { const b = B[j + 1], h = A[0] - B[0], m0 = i ? (b - P[j + 1]) / (P[0] - B[0]) * h : b - a, m1 = K[i + 2] ? (Q[j + 1] - a) / (A[0] - Q[0]) * h : b - a, u2 = u * u, u3 = u2 * u; return a * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + m1 * (u3 - u2); }); };
// ---- the sheet. Two pictures, painted side by side: c is the colour, h how high it stands (half is flat)
export class Cloth {
  constructor() { const mk = () => { const c = document.createElement('canvas'); [c.width, c.height] = SHEET; return c.getContext('2d', { willReadFrequently: true }); }; this.c = mk(); this.h = mk(); this.h.fillStyle = '#808080'; this.h.fillRect(0, 0, ...SHEET); this.c.fillStyle = '#ffffff'; this.c.fillRect(0, 0, ...SHEET); }
  // paint inside one piece, in units of its own width and height: f(c, h, W, H)
  on(name, f) { const [x, y, w, h] = AT[name]; for (const q of [this.c, this.h]) { q.save(); q.beginPath(); q.rect(x, y, w, h); q.clip(); q.translate(x, y); } f(this.c, this.h, w, h); this.c.restore(); this.h.restore(); return this; }
  texture() { const [w, h] = SHEET, a = this.c.getImageData(0, 0, w, h).data, b = this.h.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4; d[o] = a[i]; d[o + 1] = a[i + 1]; d[o + 2] = a[i + 2]; d[o + 3] = b[i]; }
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; }
}
const gray = v => { const q = Math.round(clamp(.5 + v * .5) * 255); return `rgb(${q},${q},${q})`; };
export const SEW = {
  fill(c, col, x, y, w, h) { c.fillStyle = col; c.fillRect(x, y, w, h); },
  path(q, pts, close) { q.beginPath(); pts.forEach((p, i) => i ? p.length > 2 ? q.quadraticCurveTo(...p) : q.lineTo(...p) : q.moveTo(...p)); if (close) q.closePath(); },
  // a seam: a groove, the cloth drawn up either side of it, and a row of stitches in a colour of its own
  seam(c, h, pts, { stitch, w = 5, both = true, dark = .22 } = {}) { h.lineJoin = c.lineJoin = 'round'; SEW.path(h, pts); h.strokeStyle = gray(.16); h.lineWidth = w * 3; h.globalAlpha = .5; h.stroke(); h.globalAlpha = 1; h.strokeStyle = gray(-.75); h.lineWidth = w * .6; h.stroke(); SEW.path(c, pts); c.strokeStyle = `rgba(40,10,40,${dark})`; c.lineWidth = w * .55; c.stroke(); if (stitch) for (const s of both ? [-1, 1] : [1]) { c.save(); c.translate(0, s * w); c.setLineDash([5, 3.5]); c.strokeStyle = stitch; c.lineWidth = 1.7; SEW.path(c, pts); c.stroke(); c.restore(); } },
  // ribbing
  rib(c, h, x, y, w, l, step = 9, k = .8) { for (let i = x; i < x + w; i += step) { const g = h.createLinearGradient(i, 0, i + step, 0); g.addColorStop(0, gray(-k)); g.addColorStop(.5, gray(k)); g.addColorStop(1, gray(-k)); h.fillStyle = g; h.fillRect(i, y, step, l); c.fillStyle = 'rgba(50,20,60,.16)'; c.fillRect(i, y, step * .22, l); } },
  // cloth that has been worn: soft folds, running where you say
  creases(h, list, k = .5) { for (const [x, y, X, Y, bend, w] of list) { for (const [W, v, o] of [[3.6, -.5, .10], [3, -.5, .12], [2.4, -.4, .14], [1.9, .3, .16], [1.5, .6, .18], [1.1, .8, .22], [.7, 1, .26]].map(q => [q[0] * w, q[1] * k, q[2] * 1.6])) { h.globalAlpha = o; h.strokeStyle = gray(v); h.lineWidth = W; h.lineCap = 'round'; h.beginPath(); h.moveTo(x, y); h.quadraticCurveTo((x + X) / 2 + bend, (y + Y) / 2 + bend * .4, X, Y); h.stroke(); } h.globalAlpha = 1; } },
  gray,
};
export { V, noise, lerp, smooth, clamp, TAU, PI };
