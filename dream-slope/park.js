// Out over the drop, a water park with nobody in it and everything still running. Its slides go down into the mist, and now
// and then one has got loose and winds down round a column on its own.
import * as THREE from './three.module.min.js';
import { merge, paint, clamp, smooth, rng, hash2 } from './util.js';
import { base, side, height, CELL, nave, rooms, seed } from './path.js';
import { solidMaterial, waterMaterial } from './shaders.js';
import { standing, within } from './room.js';

export const SEE = 1480; // metres; past this there is nothing left of it
const CREAM = [.80, .76, .58], SAGE = [.30, .56, .47], CORAL = [.82, .27, .20], PINK = [.86, .50, .50], WHITE = [.80, .82, .78], STEEL = [.50, .54, .53], DARK = [.10, .13, .13], TILE = [.42, .66, .62], RED = [1, .06, .04], WARM = [1, .72, .36], V3 = THREE.Vector3;
const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), box = (l, w, h, d, x, y, z, c, a = .7, ry = 0) => l.push(paint(new THREE.BoxGeometry(w, h, d), c, a, at(x, y, z, ry)));
const A = new V3(), B = new V3(), UP = new V3(0, 1, 0), bar = (l, p, q, r, c, a = .55, n = 5) => { A.set(...p); B.set(...q).sub(A); const h = B.length(), m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, B.divideScalar(h))).setPosition(A.addScaledVector(B, h / 2)); l.push(paint(new THREE.CylinderGeometry(r, r, h, n, 1, true), c, a, m)); };
const curve = p => new THREE.CatmullRomCurve3(p.map(q => new V3(...q)), false, 'centripetal');

// something swept along a line. ring: [across, up] pairs, closed or not. It stays upright, as far as it can
function sweep(c, ring, n, col, a, closed = true) {
  const P = [], N = [], C = [], I = [], p = new V3(), t = new V3(), s = new V3(), u = new V3(), m = ring.length, was = new V3(1, 0, 0), K = closed ? m : m - 1;
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, p); c.getTangentAt(i / n, t); s.crossVectors(t, UP); if (s.lengthSq() < .02) s.copy(was); s.normalize(); was.copy(s); u.crossVectors(s, t); for (let j = 0; j < m; j++) { const [x, y] = ring[j], [x0, y0] = ring[(j + m - 1) % m], [x1, y1] = ring[(j + 1) % m], nx = closed ? y1 - y0 : x, ny = closed ? x0 - x1 : y, l = Math.hypot(nx, ny) || 1; P.push(p.x + s.x * x + u.x * y, p.y + s.y * x + u.y * y, p.z + s.z * x + u.z * y); N.push((s.x * nx + u.x * ny) / l, (s.y * nx + u.y * ny) / l, (s.z * nx + u.z * ny) / l); const k = typeof col === 'function' ? col(i, y) : col; C.push(...k, a); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < K; j++) { const o = i * m + j, q = i * m + (j + 1) % m; I.push(o, q, q + m, o, q + m, o + m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); return g;
}
const circle = (r, n) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.2832) * r, Math.sin(i / n * 6.2832) * r]);

// a slide you go down inside: lengths of pipe bolted end to end, on posts. floor(x, z): where a post can stand, or nothing
function slide(l, points, r, col, { floor = () => null, open = false, lamps = 0, second = col } = {}) {
  const c = curve(points), L = c.getLength(), n = Math.round(L / 4), step = r * 3.1, J = Math.max(2, Math.round(L / step)), p = new V3(), t = new V3(), q = new THREE.Quaternion(), Z = new V3(0, 0, 1), dirt = (i, y) => { const k = ((i * 4 / step) | 0) % 5 === 2 ? second : col, v = (.94 + .06 * Math.sin(i * 7.3)) * (y < 0 ? .84 : 1); return k.map(x => x * v); };
  if (open) { const arc = Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (1 + i / 10) * 1 - .12 + i * .024; return [Math.cos(a) * r, Math.sin(a) * r + r * .4]; }); l.push(sweep(c, arc, n, dirt, .30, false), sweep(c, arc.slice(2, 9).map(([x, y]) => [x * .93, y + .55]), n, [.42, .80, .72], .12, false)); for (const s of [-1, 1]) l.push(sweep(c, circle(.42, 5).map(([x, y]) => [x + s * r, y + r * .4]), n, WHITE, .4)); }
  else l.push(sweep(c, circle(r, 18), n, dirt, .16));
  for (let i = 0; i <= J; i++) { c.getPointAt(i / J, p); c.getTangentAt(i / J, t); q.setFromUnitVectors(Z, t); const m = new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition(p);
    if (!open) { l.push(paint(new THREE.TorusGeometry(r + .28, .52, 5, 20), WHITE, .35, m)); if (lamps && i % lamps === 0) for (const s of [-1, 1]) l.push(paint(new THREE.SphereGeometry(.75, 6, 5), i % (lamps * 2) ? [.35, 1, .72] : WARM, 5, at(p.x - t.z * s * (r + 1.1), p.y + .6, p.z + t.x * s * (r + 1.1)))); }
    const f = floor(p.x, p.z); if (i % 2 || f === null || p.y - r < f + 3) continue; const top = p.y - r * 1.25; bar(l, [p.x, f, p.z], [p.x, top - 2, p.z], .75, STEEL, .5, 7); l.push(paint(new THREE.CylinderGeometry(1.7, 1.7, .5, 8), STEEL, .6, at(p.x, f + .3, p.z))); for (const s of [-1, 1]) bar(l, [p.x, top - 4, p.z], [p.x - t.z * s * r * .9, p.y - r * .5, p.z + t.x * s * r * .9], .4, STEEL); }
  return c;
}
function rails(l, pts, y, gap = 3.2) { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], L = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(L / gap)); for (const h of [1.1, 2.3]) bar(l, [a, y + h, b], [c, y + h, d], h > 2 ? .17 : .10, WHITE, .35, 4); for (let j = 0; j < n; j++) { const u = j / n; bar(l, [a + (c - a) * u, y, b + (d - b) * u], [a + (c - a) * u, y + 2.3, b + (d - b) * u], .11, WHITE, .4, 4); } } }
const lit = []; // where the red lamps are: they are a mesh of their own, so that they can blink
function tower(l, x, z, y0, h, w, roof = CORAL) { // legs, braces, a stair going up inside, a hut on top
  const q = w / 2, n = Math.max(2, Math.round((h - y0) / 11)), s = (h - y0) / n; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bar(l, [x + i * q, y0, z + j * q], [x + i * q, h, z + j * q], .62, WHITE, .45, 6);
  for (let k = 0; k < n; k++) { const y = y0 + k * s, Y = y + s; for (const [a, b] of [[[-q, -q], [q, -q]], [[q, -q], [q, q]], [[q, q], [-q, q]], [[-q, q], [-q, -q]]]) { bar(l, [x + a[0], Y, z + a[1]], [x + b[0], Y, z + b[1]], .34, WHITE); bar(l, [x + a[0], y, z + a[1]], [x + b[0], Y, z + b[1]], .22, STEEL, .5, 4); bar(l, [x + b[0], y, z + b[1]], [x + a[0], Y, z + a[1]], .22, STEEL, .5, 4); }
    const e = k % 2 ? 1 : -1; for (let i = 0; i < 9; i++) box(l, 1.0, .16, 2.6, x + e * (-q * .7 + i / 8 * q * 1.4), y + (i + .5) / 9 * s, z + e * 1.8, STEEL); bar(l, [x - e * q * .7, y + 2, z + e * 3.2], [x + e * q * .7, Y + 2, z + e * 3.2], .1, WHITE, .4, 4); box(l, 2.6, .2, w * .7, x + e * q * .8, Y, z, STEEL); if (k % 2) l.push(paint(new THREE.SphereGeometry(.55, 6, 5), WARM, 6, at(x + q, Y - 1, z + q))); }
  const o = q + 3.2; box(l, o * 2, .7, o * 2, x, h, z, WHITE, .6); rails(l, [[x - o, z - o], [x + o, z - o], [x + o, z + o], [x - o, z + o], [x - o, z - o]], h + .3); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bar(l, [x + i * q * .85, h, z + j * q * .85], [x + i * q * .85, h + 7, z + j * q * .85], .3, WHITE);
  l.push(paint(new THREE.ConeGeometry(q * 1.75, 5, 4), roof, .5, at(x, h + 9.4, z, Math.PI / 4))); box(l, q * 2.42, .5, q * 2.42, x, h + 6.9, z, WHITE); l.push(paint(new THREE.CylinderGeometry(1.0, 1.0, .5, 10), WARM, 7, at(x, h + 6.5, z))); bar(l, [x, h + 11, z], [x, h + 19, z], .18, STEEL); lit.push([x, h + 19.4, z], [x - o, h + 3, z - o], [x + o, h + 3, z + o]);
}
function hut(l, x, z, y, s = 1, ry = 0) { l.push(paint(new THREE.CylinderGeometry(4.2 * s, 4.4 * s, 5 * s, 8), WHITE, .6, at(x, y + 2.5 * s, z, ry)), paint(new THREE.ConeGeometry(6 * s, 3.6 * s, 8), CORAL, .5, at(x, y + 6.8 * s, z, ry)), paint(new THREE.CylinderGeometry(4.5 * s, 4.5 * s, .5 * s, 8), CORAL, .5, at(x, y + 4.6 * s, z, ry)), paint(new THREE.SphereGeometry(.6 * s, 8, 6), WARM, 5, at(x, y + 9 * s, z))); for (let i = 0; i < 8; i += 2) box(l, 1.7 * s, 2.7 * s, .3, x + Math.sin(ry + i * .785 + .39) * 4.1 * s, y + 2.4 * s, z + Math.cos(ry + i * .785 + .39) * 4.1 * s, DARK, .6, ry + i * .785 + .39); }

// two basins, one spilling into the other and that one into nothing. x across, z back up the hill, water at y
const POOLS = [{ y: 0, x: 0, z: 62, w: 92, d: 158 }, { y: -27, x: 8, z: -166, w: 74, d: 60 }], edge = (p, a) => { const c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), 4.4) + Math.pow(Math.abs(s), 4.4), -1 / 4.4) * (1 + .035 * Math.sin(a * 3 + p.z)); return [p.x + c * k * p.w, p.z + s * k * p.d]; };
const inside = (p, x, z) => { const u = (x - p.x) / p.w, v = (z - p.z) / p.d; return Math.pow(Math.abs(u), 4.4) + Math.pow(Math.abs(v), 4.4) < .92; };
const floor = (x, z) => { for (const p of POOLS) if (inside(p, x, z)) return p.y - 1; return null; };
const PATHS = [ // how the slides go; the first is the long pale one down the middle
  [[48, 74, 168], [20, 72, 186], [-14, 66, 170], [-22, 58, 138], [2, 50, 118], [28, 43, 136], [20, 36, 166], [-10, 30, 168], [-24, 25, 136], [-12, 21, 96], [0, 18, 56], [6, 13, 16], [-2, 9, -20], [2, 3.4, -52]],
  [[60, 72, 158], [78, 66, 128], [84, 55, 92], [66, 48, 60], [74, 42, 24], [92, 36, -14], [78, 27, -56], [48, 20, -88], [40, 8, -120], [22, -6, -146], [6, -20, -160]],
  [[-58, 54, -8], [-84, 52, 12], [-108, 46, 44], [-104, 40, 82], [-78, 34, 104], [-54, 27, 88], [-56, 20, 56], [-72, 13, 36], [-62, 5, 14], [-40, 3.2, 2]],
  [[-54, 53, -24], [-60, 50, -60], [-84, 40, -96], [-92, 24, -140], [-70, 4, -186], [-58, -30, -232], [-76, -74, -266], [-70, -128, -290], [-60, -190, -300]],
  [[34, 33, -186], [62, 30, -200], [84, 22, -180], [80, 12, -150], [54, 2, -140], [30, -8, -168], [24, -18, -190], [2, -23, -196]],
];
const STRIPS = [[-8, 132, 150, 0], [14, 128, 70, .06], [-12, 126, -8, -.05], [10, 122, -86, .04], [0, 118, -164, 0]];
export const SHAPE = (() => { const o = []; for (const p of PATHS) { const c = curve(p); for (let i = 0; i <= 24; i++) { const q = c.getPointAt(i / 24); if (q.y > -40) o.push([q.x, q.y, q.z, 7]); } } for (const p of POOLS) for (let i = -2; i <= 2; i++) for (let j = -4; j <= 4; j++) o.push([p.x + i / 2 * p.w * .9, p.y, p.z + j / 4 * p.d * .9, 6]); for (const [x, z, h] of [[54, 160, 92], [-56, -16, 74], [36, -178, 52]]) for (let y = 10; y < h; y += 12) o.push([x, y, z, 11]); for (const [x, y, z] of STRIPS) o.push([x, y, z, 14]); return o; })();

function park() {
  const l = [], r = rng(17), ends = [[2, -52, 0], [-40, 2, 0], [6, -160, 1], [2, -196, 1]]; lit.length = 0;
  slide(l, PATHS[0], 6.2, CREAM, { floor }); slide(l, PATHS[1], 5.4, SAGE, { floor }); slide(l, PATHS[2], 5.6, CREAM, { floor, second: PINK }); slide(l, PATHS[3], 6.0, SAGE, { floor, lamps: 3 }); slide(l, PATHS[4], 5.0, PINK, { floor, open: true });
  tower(l, 54, 160, -1, 68, 20); tower(l, -56, -16, -1, 48, 17); tower(l, 36, -178, -28, 28, 14);
  // a walkway from one tower down to the water, long and straight
  for (const s of [-1, 1]) bar(l, [70 + s * 2.4, 1.6, -40], [70 + s * 2.4, 28, 148], .3, STEEL); for (let i = 0; i < 90; i++) box(l, 5, .18, 1.5, 70, 1.8 + i / 89 * 26.2, -40 + i / 89 * 188, i % 9 ? STEEL : CORAL); for (let i = 0; i < 45; i++) for (const s of [-1, 1]) { const y = 1.8 + i / 44 * 26.2, z = -40 + i / 44 * 188; bar(l, [70 + s * 2.5, y, z], [70 + s * 2.5, y + 2.6, z], .12, WHITE, .4, 4); } for (const s of [-1, 1]) bar(l, [70 + s * 2.5, 4.4, -40], [70 + s * 2.5, 30.6, 148], .2, [.80, .60, .22], .28); for (let i = 1; i < 7; i++) bar(l, [70, -1, -40 + i * 27], [70, 1.4 + i * 3.75, -40 + i * 27], .6, STEEL, .5, 6);
  const water = [], falls = [], mist = [];
  POOLS.forEach((p, k) => {
    const n = 88, rim = Array.from({ length: n + 1 }, (_, i) => edge(p, i / n * 6.28319)), out = (i, d) => { const [a, b] = rim[(i + n - 1) % n], [c, e] = rim[(i + 1) % n], L = Math.hypot(c - a, e - b); return [rim[i % n][0] + (e - b) / L * d, rim[i % n][1] - (c - a) / L * d]; };
    const deep = 9, open = i => { const a = i / n * 6.28319, s = Math.sin(a), c = Math.cos(a); return k ? s < -.35 || c < -.93 : s < -.80 && Math.abs(c) < .56 || c < -.86 && Math.abs(s) < .44; }; // where it runs over
    for (let i = 0; i < n; i++) { const quad = (a, b, c, d, col, al) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); l.push(paint(g, col, al)); }, P = (j, d, y) => { const [x, z] = out(j, d); return [x, p.y + y, z]; }, o = open(i), h = o ? .15 : 1.3;
      quad(P(i, 0, -2), P(i + 1, 0, -2), P(i + 1, 0, h), P(i, 0, h), TILE, .3); quad(P(i, 0, h), P(i + 1, 0, h), P(i + 1, o ? 1.2 : 5, h), P(i, o ? 1.2 : 5, h), i % 2 ? WHITE : [.72, .74, .68], .6); quad(P(i + 1, o ? 1.2 : 5, h), P(i, o ? 1.2 : 5, h), P(i, 2.5, -deep), P(i + 1, 2.5, -deep), i % 8 ? TILE.map(v => v * .8) : CORAL, .5); quad(P(i, 2.5, -deep), P(i + 1, 2.5, -deep), P(i + 1, -p.w * .5, -deep - 5), P(i, -p.w * .5, -deep - 5), DARK, .8);
      if (o) falls.push([P(i, .9, .1), P(i + 1, .9, .1), (i * 7.3) % 40]); else { rails(l, [out(i, 4.4), out(i + 1, 4.4)], p.y + 1.3); if (i % 6 === 0) { const [x, z] = out(i, 3.4); bar(l, [x, p.y + 1, z], [x, p.y + 12, z], .22, STEEL); l.push(paint(new THREE.SphereGeometry(.95, 8, 6), WARM, 7, at(x, p.y + 12.6, z)), paint(new THREE.ConeGeometry(1.8, 1.1, 8), DARK, .6, at(x, p.y + 13.8, z))); } }
      if (i % 5 === 2) { const [x, z] = out(i, -.3); l.push(paint(new THREE.SphereGeometry(.8, 6, 5), [.35, 1, .62], 6, at(x, p.y - .6, z))); } }
    for (let i = 0; i < 8; i++) { const [x, z] = rim[Math.round((i + .5) * n / 8)], X = p.x + (x - p.x) * .8, Z = p.z + (z - p.z) * .86, y0 = p.y - deep - 3; for (const [a, b] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) bar(l, [X + a, y0 - 175, Z + b], [X + a, y0, Z + b], .7, STEEL, .6, 5); for (let q = 0; q < 12; q++) { const y = y0 - q * 14; for (const [a, b, c, d] of [[-3, -3, 3, -3], [3, 3, -3, 3], [3, -3, 3, 3], [-3, 3, -3, -3]]) bar(l, [X + a, y, Z + b], [X + c, y - 14, Z + d], .3, STEEL, .6, 4); } } // what it stands on goes down out of sight
    // the water: a sheet fitted to the rim. r is how far in from it, g how much it is stirred up where a slide comes out
    const R = 26, S = 96, Pp = [], C = [], I = []; for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) { const u = 1 - Math.pow(1 - i / R, 1.4), [x, z] = edge(p, j / S * 6.28319), X = p.x + (x - p.x) * u, Z = p.z + (z - p.z) * u; Pp.push(X, p.y, Z); let f = 0; for (const [a, b, w] of ends) if (w === k) f = Math.max(f, smooth(34, 3, Math.hypot(X - a, Z - b + 7))); if (k) f = Math.max(f, smooth(26, 2, Z - (p.z + p.d) + 16) * .0 + smooth(p.z + p.d * .55, p.z + p.d, Z) * .8); C.push(1 - u, f, 0, 1); if (i < R && j < S) { const o = i * (S + 1) + j; I.push(o, o + S + 1, o + S + 2, o, o + S + 2, o + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); water.push(g); for (const [y, c] of [[2.6, 0], [5.5, .33], [9.5, .66]]) { const m = g.clone(); m.translate(0, y, 0); const q = m.attributes.color; for (let i = 0; i < q.count; i++) q.setZ(i, c); mist.push(m); }
  });
  // things left in the water
  for (let i = 0; i < 14; i++) { const p = POOLS[i % 5 === 4 ? 1 : 0], x = p.x + r.range(-.7, .7) * p.w, z = p.z + r.range(-.75, .75) * p.d; l.push(paint(new THREE.TorusGeometry(2.0, .75, 7, 16), r.pick([CORAL, [.90, .78, .30], WHITE, PINK]), .3, new THREE.Matrix4().makeRotationX(Math.PI / 2 + r.range(-.08, .08)).setPosition(x, p.y + .3, z))); } hut(l, -36, 128, 0, 1.2, .4); hut(l, -30, -66, 0, .9, 1); hut(l, 34, 6, 0, 1, .2); hut(l, 44, -204, -27, .8, .7); hut(l, -46, 186, 0, 1, 0);
  for (const z of [92, 34]) for (let x = -80; x < 62; x += 3) l.push(paint(new THREE.SphereGeometry(.42, 5, 4), (x + 80) % 2 ? WHITE : CORAL, .4, at(x, .1, z + Math.sin(x * .1)))); // lane ropes
  for (const [x, z, s] of [[-52, 58, 1], [38, 66, .8]]) { bar(l, [x, -1, z], [x, 9 * s, z], .9, WHITE, .4, 8); l.push(paint(new THREE.SphereGeometry(7 * s, 18, 7, 0, 6.2832, 0, 1.45), CORAL, .3, new THREE.Matrix4().makeScale(1, .5, 1).setPosition(x, 8 * s, z))); for (let i = 0; i < 30; i++) falls.push([[x + Math.cos(i * .2094) * 7 * s, 8 * s, z + Math.sin(i * .2094) * 7 * s], [x + Math.cos((i + 1) * .2094) * 7 * s, 8 * s, z + Math.sin((i + 1) * .2094) * 7 * s], i, 8 * s, .08]); } // a mushroom that rains
  // and over it, where a ceiling would be, the lights are on
  for (const [x, y, z, q] of STRIPS) { const m = o => new THREE.Matrix4().makeRotationY(q + Math.PI / 2).setPosition(x, y + o, z); l.push(paint(new THREE.BoxGeometry(34, 1.2, 9), WHITE, .6, m(1.6)), paint(new THREE.BoxGeometry(33, 1.7, 7.4), [.92, .97, .94], 5.5, m(.2))); for (const s of [-1, 1]) { bar(l, [x + s * Math.sin(q) * 12, y + 2, z + s * 12], [x + s * Math.sin(q) * 12, y + 150, z + s * 12], .16, STEEL, .6, 4); box(l, 7.8, 2.4, .8, x + Math.sin(q) * s * 16.8, y + .4, z + s * 16.8, STEEL); } }
  const lamps = lit.map(p => paint(new THREE.SphereGeometry(.95, 8, 6), RED, 12, at(...p)));
  return { solid: merge(l.map(plain)), water: merge(water), mist: merge(mist), falls: sheet(falls), lamps: merge(lamps.map(plain)) };
}
const plain = g => { if (g.index) return g; g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
// water coming off an edge: down and a little out, in a curtain. Each: [corner, corner, where in the pattern, how far down, how far out]
function sheet(list) { const P = [], C = [], I = [], D = 14; for (const [a, b, s, down = 112, out = 1] of list) { const nx = b[2] - a[2], nz = a[0] - b[0], L = Math.hypot(nx, nz) || 1, o = P.length / 3; for (let i = 0; i <= D; i++) { const u = i / D, y = u * u * .55 + u * .45, w = out * 13 * Math.sqrt(y); [a, b].forEach((p, j) => { P.push(p[0] + nx / L * w, p[1] - y * down, p[2] + nz / L * w); C.push(s + j * L, y * down, u, down); }); if (i < D) I.push(o + i * 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2, o + i * 2 + 3, o + i * 2 + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); return g; }

// round and round a column, and off the end of it
export const COIL = { r: 78, high: 300, low: 84 };
// how long it has been left out there, for a bit of it this far from the middle of the column: as long as the houses have, where it lies against them, and hardly at all by the time it is clear of them
export const wear = d => 1 - smooth(COIL.r + 4, COIL.r + 38, d);
const winding = way => {
  const { r, high, low } = COIL, turns = 2.25, p = [[0, high + 14, 0]], N = 26; for (let i = 0; i <= N; i++) { const u = i / N, a = Math.PI / 4 - (1 - u) * turns * 6.28319 - Math.PI / 2; p.push([Math.cos(a) * r * Math.min(1, .62 + u * 4), high - (high - low) * (.86 * u + .14 * u * u), way * Math.sin(a) * r * Math.min(1, .62 + u * 4)]); }
  const last = p.at(-1), dir = [Math.SQRT1_2, way * Math.SQRT1_2]; p.push([last[0] + dir[0] * 34, low - 5, last[2] + dir[1] * 34], [last[0] + dir[0] * 70, low - 6, last[2] + dir[1] * 70]); return { p, dir };
};
// the legs it stands on, which go down out of sight. No street may come through those either
const POLES = [...[[-71, 116], [73, 123], [-32, 192], [27, 198], [71, 12], [-71, 2], [-27, -72], [34, -76]].map(p => [...p, -187, -20]), ...[[-18, -115], [-50, -147], [31, -120], [71, -142], [-50, -188], [71, -191], [-20, -220], [22, -220], [46, -215], [-2, -220]].map(p => [...p, -214, -20])].flatMap(([x, z, lo, hi]) => Array.from({ length: Math.ceil((hi - lo) / 20) + 1 }, (_, i) => [x, Math.min(hi, lo + i * 20), z, 8]));
const ROUND = [1, -1].map(w => curve(winding(w).p).getPoints(60).slice(6).map(q => q.toArray()));
function coil(way) {
  const l = [], { p, dir } = winding(way), c = slide(l, p, 7.6, CREAM, { lamps: 2, second: CORAL });
  const J = 22; for (let i = 3; i < J - 2; i++) { const q = c.getPointAt(i / J), t = Math.hypot(q.x, q.z) || 1, x = q.x / t * 34, z = q.z / t * 34; bar(l, [x, q.y - 16, z], [q.x * .97, q.y - 7, q.z * .97], .8, STEEL); bar(l, [x, q.y - 4, z], [q.x * .92, q.y - 6, q.z * .92], .7, STEEL); } // brackets, back to the wall
  const e = c.getPointAt(1), f = []; for (let i = 0; i < 12; i++) { const a = -Math.PI * i / 12, b = -Math.PI * (i + 1) / 12, q = a => [e.x - dir[1] * Math.cos(a) * 6.4, e.y + Math.sin(a) * 6.4, e.z + dir[0] * Math.cos(a) * 6.4]; f.push([q(a), q(b), i * 3, 150, 0]); } const g = sheet(f), P = g.attributes.position, C = g.attributes.color; for (let i = 0; i < P.count; i++) { const y = C.getY(i), w = 3.6 * Math.sqrt(y); P.setX(i, P.getX(i) + dir[0] * w); P.setZ(i, P.getZ(i) + dir[1] * w); } // it leaves with some speed
  const solid = merge(l.map(plain)), Q = solid.attributes.position; solid.setAttribute('wear', new THREE.BufferAttribute(Float32Array.from({ length: Q.count }, (_, i) => wear(Math.hypot(Q.getX(i), Q.getZ(i)))), 1)); return { solid, falls: g };
}

const flip = h => hash2(h * 7 + seed * 131, 53);
const SPOTS = [[572, 26], [578, 36], [574, 6], [566, 52], [580, 76], [600, 30], [590, 44], [610, 60], [620, 10], [574, 26, 90], [574, 26, -90], [578, 50, 90], [578, 50, -90], [600, 30, 150], [600, 30, -150], [574, 70, 150], [574, 70, -150], [574, 6, 90], [574, 6, -90]]; // where one could hang: how far over, how high, and how far along from the middle of the opening
export class Park {
  constructor(group, lattice) {
    this.lattice = lattice; this.group = new THREE.Group(); group.add(this.group); const solid = solidMaterial({ out: true, double: true, pool: true, far: SEE }), alone = solidMaterial({ out: true, double: true, far: SEE, rust: true }), W = waterMaterial('WATER', SEE), F = waterMaterial('FALL', SEE), S = waterMaterial('STEAM', SEE), mesh = (g, m, o = 0) => { const q = new THREE.Mesh(g, m); q.renderOrder = o; q.matrixAutoUpdate = false; return q; };
    const G = park(), C = [1, -1].map(coil), unit = list => { const g = new THREE.Group(); g.add(...list); g.visible = false; g.rotation.order = 'YXZ'; this.group.add(g); return g; };
    this.parks = [0, 1].map(() => { const g = unit([mesh(G.solid, solid), mesh(G.water, W), mesh(G.falls, F, 2), mesh(G.mist, S, 3), mesh(G.lamps, solid)]); g.lamps = g.children[4]; return g; }); this.coils = [0, 1, 2, 3].map(i => unit([mesh(C[i % 2].solid, alone), mesh(C[i % 2].falls, F, 2)])); for (const o of [G.solid, G.water, G.falls, G.mist, G.lamps, ...C.flatMap(c => [c.solid, c.falls])]) o.computeBoundingSphere();
    this.known = new Map(); this.time = 0;
  }
  // is there room for all of these points, [x, y, t, how much round it], among the streets and whatever was there before them (room.js)?
  clear(points, k, but = () => false) {
    const fixed = standing(k); if (points.some(([x, y, t, r]) => fixed.some(q => q.ball(x, y, t, r)))) return false;
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], near = []; for (const p of points) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[a] - p[3] - 83); hi[a] = Math.max(hi[a], p[a] + p[3] + 83); }
    for (let q = Math.floor(lo[2] / CELL); q <= Math.floor(hi[2] / CELL) + 1; q++) for (let i = Math.floor(lo[0] / CELL); i <= Math.floor(hi[0] / CELL); i++) for (let j = Math.floor(lo[1] / CELL); j <= Math.floor(hi[1] / CELL); j++) for (const b of this.lattice.cell(i, j, q).list) { const p = [b.x + i * CELL, b.y + j * CELL, q * CELL - b.z]; if (p.every((v, a) => v > lo[a] && v < hi[a]) && !but(p, b)) near.push([b, ...p, 83 * b.s]); }
    return points.every(([x, y, t, r]) => near.every(([b, X, Y, T, s]) => (X - x) ** 2 + (Y - y) ** 2 + (T - t) ** 2 > (s + r) ** 2 || !within(b, b.x + x - X, b.y + y - Y, b.z + T - t, r)));
  }
  // the one in the middle of the kth opening, if there is one. Always out over the drop on the right. The ridge hides
  // whatever is lower than the run, so it floats level with it: you look down on the water on the way there, and up at the edge of it as you pass
  *tries(k) { // one place at a time, so that looking for one never holds up a frame
    if (k < 1 || rooms(k) || flip(k) > .97 || (yield* this.ask(k - 1))) return null; const T = (k + .5) * CELL, n = nave(T); if (n && T > n.from - (n.alley ? 60 : 420) && T < n.to + (n.alley ? 150 : 330)) return null; let hid = 0; for (let t = T - 560; t < T - 100; t += 40) if (side(t) > .22) hid++; if (hid > 4) return null; // a cliff in the way
    for (const [x, y, d = 0] of SPOTS) { const t = T + d, o = { k, x, y: base(t) + y, t }; if (SHAPE.every(([a, b, c, r]) => o.y + b - r > height(x + a, t - c) + 1) && this.clear([...SHAPE, ...POLES].map(([a, b, c, r]) => [x + a, o.y + b, t - c, r]), k)) return o; yield; } return null;
  }
  pool(k) { const g = this.tries(k); let r; while (!(r = g.next()).done); return r.value; }
  *ask(k) { const id = 'pool' + k; if (!this.known.has(id)) this.known.set(id, yield* this.tries(k)); return this.known.get(id); } // the same as find, but in no hurry
  // the ones round the columns of the kth row, where they stand beside you and not far under your feet
  coil(k) { const T = k * CELL, y = base(T), j = Math.floor(y / CELL), u = y - j * CELL, r = flip(k + 900); if (k < 1 || u > 300) return null; const n = nave(T); if (n && T > n.from - 200 && T < n.to + 200) return null; const y0 = j * CELL; for (const x of r < .5 ? [0, CELL] : [CELL, 0]) for (const way of r * 50 % 1 < .5 ? [0, 1] : [1, 0]) { let held = 0; for (const b of this.lattice.cell(x / CELL, j, k).list) if (b.kind === 'v' && b.s === 1 && Math.abs(b.x) < 1 && Math.abs(b.z) < 1 && b.y < 420) held++; if (held < 5) continue; // the column has to be there
      if (this.clear(ROUND[way].map(([a, b, c]) => [x + a, y0 + b, T - c, 8]), k, (p, b) => b.kind === 'v' && Math.abs(p[0] - x) < 1 && Math.abs(p[2] - T) < 1)) return { k, x, y: y0, t: T, way }; }
    return null;
  }
  find(kind, k) { const id = kind + k; if (!this.known.has(id)) this.known.set(id, this[kind](k)); return this.known.get(id); }
  *ahead(t) { const a = Math.floor(t / CELL); for (let k = a - 1; k <= a + 2; k++) { for (const kind of ['pool', 'coil']) { if (!this.known.has(kind + k)) { if (kind === 'coil') this.find(kind, k); else { if (this.asked !== k || !this.go) { this.asked = k; this.go = this.ask(k); } if (this.go.next().done) this.go = null; } yield; } } } }
  first(from = 1) { for (let k = from; k < from + 60; k++) { const o = this.find('pool', k); if (o) return o; } return null; }
  warm(on) { for (const g of [...this.parks, ...this.coils]) { g.visible = on; for (const o of g.children) { o.frustumCulled = !on; o.visible = true; } } }
  update(dt, S, off) {
    this.time += dt; if (this.was !== seed) { this.was = seed; this.known.clear(); this.go = null; } this.ahead(S.t).next(); /* one question a frame */ if (this.known.size > 60) for (const [id, o] of this.known) if (!o || o.t < S.t - 2000 || o.t > S.t + 4000) this.known.delete(id);
    const a = Math.floor(S.t / CELL), show = (list, kind) => { for (const g of list) g.on = false; for (let k = a - 1; k <= a + 2; k++) { const o = this.known.get(kind + k); if (!o) continue; const g = kind === 'pool' ? list[k & 1] : list[(k & 1) * 2 + o.way]; if (g.on && Math.abs(g.t - S.t) < Math.abs(o.t - S.t)) continue; g.on = true; g.t = o.t; g.position.set(o.x - off.x, o.y - off.y, -o.t - off.z); } for (const g of list) { g.visible = g.on; if (g.on) g.updateMatrixWorld(true); } };
    show(this.parks, 'pool'); show(this.coils, 'coil'); for (const g of this.parks) g.lamps.visible = this.time % 2.6 < 1.5;
  }
}
