// Is there room for it? What everything asks before it is put down, so that nothing stands in, or goes through, anything else.
// The shapes are as plain as they can be: a street is a box, whatever hangs over the drop is some balls, and what stands on the
// snow is a circle. Nothing here is random and nothing is remembered for longer than it is true, so the same mountain always comes out the same
import { hash2 } from './util.js';
import { CELL, base, centre, rooms, seed } from './path.js';
import { peakAt, nearRock } from './peak.js';
import { HALL } from './halls.js';

export const STREET = [40, 54, 48], COLUMN = [47, 40, 47]; // half a length of street, lying down and standing up

// ---- streets, as they come out of the lattice: x, y, z is the middle, e the matrix, s the size. half: how far one goes each way
export const half = b => b.kind === 'v' ? COLUMN : STREET, girth = b => 82.7 * b.s;
// do two of them overlap, by more than a little? dx, dy, dz: how far the second one's opening is from the first one's
const R = new Float64Array(9), A = new Float64Array(9), T = new Float64Array(3);
export function meet(a, b, dx = 0, dy = 0, dz = 0) {
  const X = b.x + dx - a.x, Y = b.y + dy - a.y, Z = b.z + dz - a.z, far = girth(a) + girth(b); if (X * X + Y * Y + Z * Z > far * far) return false;
  const u = a.e, v = b.e, p = a.s, q = b.s, g = half(a), h = half(b), give = Math.min(2, 5 * Math.min(p, q)), k = 1 / (p * q);
  for (let i = 0; i < 3; i++) { const o = i * 4; T[i] = (X * u[o] + Y * u[o + 1] + Z * u[o + 2]) / p; for (let j = 0; j < 3; j++) { const w = j * 4; A[i * 3 + j] = Math.abs(R[i * 3 + j] = (u[o] * v[w] + u[o + 1] * v[w + 1] + u[o + 2] * v[w + 2]) * k) + 1e-6; } }
  for (let i = 0; i < 3; i++) { const o = i * 3; if (Math.abs(T[i]) > g[i] * p + (h[0] * A[o] + h[1] * A[o + 1] + h[2] * A[o + 2]) * q - give) return false; }
  for (let j = 0; j < 3; j++) if (Math.abs(T[0] * R[j] + T[1] * R[3 + j] + T[2] * R[6 + j]) > h[j] * q + (g[0] * A[j] + g[1] * A[3 + j] + g[2] * A[6 + j]) * p - give) return false;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { // and edge to edge
    const l = Math.sqrt(Math.max(0, 1 - R[i * 3 + j] ** 2)); if (l < .01) continue; const c = (i + 1) % 3, d = (i + 2) % 3, m = (j + 1) % 3, n = (j + 2) % 3;
    if (Math.abs(T[d] * R[c * 3 + j] - T[c] * R[d * 3 + j]) > (g[c] * A[d * 3 + j] + g[d] * A[c * 3 + j]) * p + (h[m] * A[i * 3 + n] + h[n] * A[i * 3 + m]) * q - give * l) return false; }
  return true;
}
// is a ball anywhere in one? Relative to its own opening
export function within(b, x, y, z, r = 0) { const X = x - b.x, Y = y - b.y, Z = z - b.z, e = b.e, h = half(b); let d = 0; for (let a = 0; a < 3; a++) { const o = Math.abs(X * e[a * 4] + Y * e[a * 4 + 1] + Z * e[a * 4 + 2]) / b.s - h[a] * b.s; if (o > 0) d += o * o; } return d <= r * r; }

// where the balls of a shape are, once it is put down somewhere: [x, y, t, how big]
export const put = (shape, o) => { const s = o.s || 1, c = Math.cos(o.turn || 0), n = Math.sin(o.turn || 0); return shape.map(([a, h, d, r]) => [o.x + (a * c + d * n) * s, o.y + h * s, o.t - (d * c - a * n) * s, r * s]); };

// ---- what is always in the same place, and so comes before any street: the halls, the mountain with houses in it, and the line across the sky
const LIBRARY = [[-11, -9, 9, 14], [11, -9, 9, 14], [-13, 12, 2, 18], [13, 12, 2, 18], [0, 6, -10, 23], [28, 64, -20, 6], [-28, 10, 6, 8], [28, 10, 6, 8], [0, 34, -5, 24], [0, 55, -5, 15], [-27, 18, -5, 13], [25, 20, -5, 13], [0, -15, -6, 13], [-36.4, 31, -17, 13], ...[[9, 19, 37], [39, -14.5, 31]].flatMap(([x, y, R]) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [x + Math.cos(i * .7854) * (R - 9), y + Math.sin(i * .7854) * (R - 9), -17, 11]))];
export const hallAt = cell => { const t = cell * CELL + 400, x = centre(t) + 182; return { x, y: base(t) + 34, t, s: HALL.s, turn: Math.atan2(centre(t - 130) - x, 130) }; };
// The line the big train takes. One opening in three has it, across the middle, higher than the roofs that hang over the run, and what
// hangs in those openings keeps off it. It bends a little, and dips
export function skyline(k) { if (k < 2 || (k + seed) % 3 || peakAt(Math.floor(k / 4))?.t === (k + .5) * CELL) return null; const T = (k + .5) * CELL, h = q => hash2(k + seed * 101, 500 + q); return { T, y: base(T) + 300, x: centre(T), bend: 40 + 60 * h(0), ph: 6 * h(1) }; }
export const onLine = (w, u) => [w.x + u, w.y + 9 * Math.sin(u / 310 + w.ph), w.T + w.bend * Math.sin(u / 520 + w.ph)]; // u metres along it: x, y, t
const KEEP = 34; // how much sky it wants round it

let known = new Map(), was = -1;
export function standing(k) { // in the kth row of openings: { box, ball }, each of which says whether that would be in the way
  if (was !== seed || known.size > 400) { was = seed; known = new Map(); } let l = known.get(k); if (l) return l; known.set(k, l = []);
  for (const q of [k - 1, k, k + 1]) {
    if (q > 0 && rooms(q)) { const o = hallAt(q), B = put(LIBRARY, o); l.push({ box: (b, x, y, z) => (b.x + x - o.x) ** 2 + (b.y + y - o.y - 40) ** 2 + (b.z + z + o.t) ** 2 < (230 + girth(b)) ** 2 && B.some(([X, Y, t, r]) => within(b, X - x, Y - y, -t - z, r)), ball: (x, y, t, r) => B.some(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - t) ** 2 < (p[3] + r) ** 2) }); }
    const w = skyline(q); if (w) l.push({ box: (b, x, y, z) => { const X = b.x + x, Y = b.y + y, t = -b.z - z, e = b.e, H = half(b), [, ly, lt] = onLine(w, X - w.x), a = i => Math.abs(e[i]) * H[0] + Math.abs(e[4 + i]) * H[1] + Math.abs(e[8 + i]) * H[2]; return Math.abs(Y - ly) < a(1) + KEEP && Math.abs(t - lt) < a(2) + KEEP * .6; }, ball: (x, y, t, r) => { const [, ly, lt] = onLine(w, x - w.x); return (y - ly) ** 2 + (t - lt) ** 2 < (r + KEEP) ** 2; } });
  }
  for (const n of [Math.floor((k - 1) / 4), Math.floor((k + 1) / 4)]) { const o = peakAt(n); if (!o || l.some(q => q.of === o.t) || Math.abs(o.t - (k + .5) * CELL) > CELL * 1.6) continue; const c = Math.cos(o.turn), s = Math.sin(o.turn);
    const in_ = (x, y, t, r) => { const X = x - o.x, Z = o.t - t; return nearRock(X * c - Z * s, y - o.y, X * s + Z * c, r); };
    l.push({ of: o.t, ball: in_, box: (b, x, y, z) => { const X = b.x + x, Y = b.y + y, Z = b.z + z, e = b.e, h = half(b); if ((X - o.x) ** 2 + (Z + o.t) ** 2 > (500 + girth(b)) ** 2) return false; for (let i = 0; i < 27; i++) { const p = (i % 3 - 1) * h[0], q = ((i / 3 | 0) % 3 - 1) * h[1], r = ((i / 9 | 0) - 1) * h[2]; if (in_(X + e[0] * p + e[4] * q + e[8] * r, Y + e[1] * p + e[5] * q + e[9] * r, -Z - e[2] * p - e[6] * q - e[10] * r, 0)) return true; } return false; } }); }
  return l;
}

// ---- the snow: circles, each from its foot to its top, in squares a few metres across so that only the near ones are looked at
const SQ = 8;
export class Plot {
  constructor() { this.m = new Map(); }
  free(x, t, r, lo, hi) { const n = Math.ceil((r + 5) / SQ), a = Math.floor(x / SQ), b = Math.floor(t / SQ); for (let i = a - n; i <= a + n; i++) for (let j = b - n; j <= b + n; j++) for (const q of this.m.get(i * 65536 + j) || []) if (hi > q[3] && lo < q[4] && (q[0] - x) ** 2 + (q[1] - t) ** 2 < (q[2] + r) ** 2) return false; return true; }
  claim(x, t, r, lo, hi) { const k = Math.floor(x / SQ) * 65536 + Math.floor(t / SQ), l = this.m.get(k), q = [x, t, r, lo, hi]; l ? l.push(q) : this.m.set(k, [q]); } // r no more than 5, or it could be missed: use several
}
