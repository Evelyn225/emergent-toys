// What there is up on the ledge, and what shows you the way up. Where it goes and what shape it is are in byways.js, and the cliff it stands on is
// the hill's own (terrain.js). Strings of pennants up the ramp; what is left of a cloister, with the sun coming through the glass it still has; an
// old light that goes round and round, so that you can see from a long way off where it is; a rail along the very edge; and a way off the end
import * as THREE from './three.module.min.js';
import { merge, paint, rng, noise, smooth, clamp, hash2 } from './util.js';
import { height, centre, railTop, seed } from './path.js';
import { ledgeAt, byway, wayX, wayTurn, within, slab, LEDGE } from './byways.js';
import { U, solidMaterial, beamMaterial } from './shaders.js';
import { post_, arrow, beam } from './coaches.js';
import { box, pipe } from './train.js';
import { Glow, ROUND, LOW } from './haze.js';

const PI = Math.PI, STONE = [.66, .61, .54], PALE = [.80, .76, .69], IRON = [.10, .11, .13], WARM = [1, .66, .30], lit = (c, k) => [...c, 1 + k];
export const GLASS = [[1, .30, .46], [1, .70, .22], [.24, .62, 1], [.58, .34, 1], [.22, .86, .62]], FLAGS = [[.98, .36, .58], [.28, .74, .96], [1, .76, .24], [.60, .44, .96], [.96, .95, .90]];
const solid = g => { const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute('uv'); o.computeVertexNormals(); o.setIndex([...Array(o.attributes.position.count).keys()]); return o; };
const flatly = (l, pts, c, z = 0) => { const P = []; for (let i = 1; i + 1 < pts.length; i++) P.push(...pts[0], z, ...pts[i], z, ...pts[i + 1], z); for (const s of [1, -1]) { const Q = s > 0 ? P : P.flatMap((_, i) => i % 9 ? [] : [...P.slice(i, i + 3), ...P.slice(i + 6, i + 9), ...P.slice(i + 3, i + 6)]), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); l.push(paint(solid(g), c)); } }; // seen from both sides
// half as wide as a pointed arch is at this height over where it springs, R being half its width there
const point = (R, y) => y <= 0 ? R : Math.max(0, Math.sqrt(Math.max(0, 4 * R * R - y * y)) - R);

// One window of the cloister, 9 m of wall with its sill at 1.3 and its middle at 0, facing +z. n: which. 0 has its gable still, 1 has lost a shoulder, 2 most of itself
export function window_(n) {
  const l = [], r = rng(n * 41 + 7), R = 2.15, sill = 1.3, spring = 4.7, D = 1.0, top = [[[-4.5, 8.0], [-3.1, 8.5], [-2.4, 9.5], [0, 11.9], [2.4, 9.5], [3.1, 8.5], [4.5, 8.0]], [[-4.5, 8.1], [-3, 8.5], [-2.2, 9.6], [-.4, 11.2], [.3, 10.1], [1.2, 10.0], [1.9, 8.5], [2.9, 7.9], [3.3, 6.4], [4.1, 5.9], [4.5, 4.6]], [[-4.5, 5.6], [-3.7, 6.2], [-3.1, 7.3], [-2.5, 6.1], [-2.2, 4.6], [2.2, 3.5], [2.7, 4.3], [3.6, 3.9], [4.5, 2.9]]][n];
  const S = new THREE.Shape(); S.moveTo(-4.5, -2.4); S.lineTo(4.5, -2.4); for (const [x, y] of [...top].reverse()) S.lineTo(x, y); S.closePath();
  const open = []; const high = n === 2 ? [] : [0, .2, .4, .6, .78, .9, .97, 1].map(k => k * R * Math.sqrt(3)); if (n === 2) { S.curves.length = 0; S.moveTo(-4.5, -2.4); S.lineTo(4.5, -2.4); S.lineTo(4.5, 2.9); S.lineTo(3.6, 3.9); S.lineTo(2.7, 4.3); S.lineTo(R, 3.6); S.lineTo(R, sill); S.lineTo(-R, sill); S.lineTo(-R, 5.2); S.lineTo(-2.5, 6.1); S.lineTo(-3.1, 7.3); S.lineTo(-3.7, 6.2); S.lineTo(-4.5, 5.6); S.closePath(); }
  else { open.push([-R, sill], [R, sill]); for (const y of high) open.push([point(R, y), spring + y]); for (const y of [...high].reverse().slice(1)) open.push([-point(R, y), spring + y]); const H = new THREE.Path(); H.moveTo(...open[0]); for (const p of open.slice(1)) H.lineTo(...p); H.closePath(); S.holes.push(H); }
  const wall = new THREE.ExtrudeGeometry(S, { depth: D, bevelEnabled: false, curveSegments: 1 }); wall.translate(0, 0, -D / 2); l.push(paint(solid(wall), (x, y) => { const k = .80 + .22 * noise(x * .8 + n * 9, Math.floor(y / .55) * 3.1) + .10 * noise(x * 3, y * 3); return STONE.map(v => v * k); }, .95));
  // courses, a sill, a moulding round the opening, and a buttress at each end
  for (const s of [-1, 1]) { const H = n === 2 ? (s < 0 ? 4.6 : 2.4) : n === 1 && s > 0 ? 4.0 : 7.2; l.push(box(.9, H + 2.4, .9, s * 4.1, (H - 2.4) / 2, .75, PALE, .95), box(1.1, .3, 1.1, s * 4.1, H * .55, .8, PALE, .95)); { const g = new THREE.ConeGeometry(.64, 1.5, 4); g.rotateY(PI / 4); g.translate(s * 4.1, H + .75, .75); l.push(paint(g, PALE, .95)); } }
  l.push(box(R * 2 + 1, .30, D + .5, 0, sill - .1, .1, PALE, .95)); const rim = n === 2 ? [[-R, 4.9], [-R, sill], [R, sill], [R, 3.4]] : [...open.slice(1), open[0]]; for (let i = 0; i + 1 < rim.length; i++) if (!(n === 2 && i === 1)) for (const z of [-.52, .52]) beam(l, [...rim[i].map((v, j) => j ? v : v * 1.07), z], [...rim[i + 1].map((v, j) => j ? v : v * 1.07), z], .30, .26, PALE, .95);
  // the tracery, as much of it as there is, and the glass that is left in it
  const up = n === 2 ? 3.3 : spring + .1; for (const x of [-.72, .72]) l.push(box(.16, up - sill, .22, x, (up + sill) / 2, 0, PALE, .9)); if (n < 2) { const g = new THREE.TorusGeometry(1.08, .11, 6, 22, n ? 4.4 : PI * 2); g.translate(0, spring + 1.35, 0); l.push(paint(g, PALE, .9)); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI + .3; if (n && a > 4.3) continue; beam(l, [0, spring + 1.35, 0], [Math.cos(a) * 1.05, spring + 1.35 + Math.sin(a) * 1.05, 0], .07, .09, PALE, .9); const q = (d, b) => [Math.cos(b) * d, spring + 1.35 + Math.sin(b) * d]; if (r() < .86) flatly(l, [q(.14, a + .1), q(.98, a + .08), q(.98, a + .52), q(.98, a + .96), q(.14, a + .9)], lit(GLASS[(i * 2 + n) % 5], .34 + .2 * r())); } }
  const W = [[-R, -.80], [-.64, .64], [.80, R]], tall = .58; for (const [i, [a, b]] of W.entries()) for (let j = 0; ; j++) { const y = sill + .12 + j * tall, t = y + tall - .05; if (t > (n === 2 ? 3.2 : spring + 2.6)) break; const x0 = Math.max(a + .05, -point(R, t - spring) + .05), x1 = Math.min(b - .05, point(R, t - spring) - .05); if (x1 - x0 < .2 || n < 2 && y > spring - .1 && Math.hypot((x0 + x1) / 2, (y + t) / 2 - spring - 1.35) < 1.25) continue; const m = (x0 + x1) / 2; for (const s of [0, 1]) { if (r() < (n === 2 ? .55 : .14 + .05 * j)) continue; const c = GLASS[(i * 2 + j + s * 3 + n) % 5], p = s ? [[m + .02, y], [x1, y], [x1, t], [m + .02, t]] : [[x0, y], [m - .02, y], [m - .02, t], [x0, t]]; if (r() < .18) p.splice(s ? 2 : 3, 1); flatly(l, p, lit(c, .24 + .26 * r())); } }
  return merge(l);
}
// a pier, 7.4 m high, and the rib that goes over from one to another 17.1 m away, its two feet at (-8.55, 7.4) and (8.55, 7.4). n 1: it has come down, all but the ends
export const pier = () => { const l = [pipe(.56, .62, 9.2, 0, 2.3, 0, STONE, .95, 8), pipe(.85, .95, .7, 0, .1, 0, PALE, .95, 8), pipe(.92, .58, .6, 0, 6.9, 0, PALE, .95, 8), box(1.7, .3, 1.7, 0, 7.3, 0, PALE, .95)]; for (let i = 0; i < 4; i++) { const a = i / 4 * 2 * PI; l.push(pipe(.17, .17, 6.4, Math.cos(a) * .62, 3.5, Math.sin(a) * .62, PALE, .9, 6)); } return merge(l); };
export function rib(n) { const l = [], R = 8.55, N = 11, Q = 1.6 * R, end = Math.acos(.6 / 1.6), at = (s, i) => { const a = end * i / N; return [s * (Q * Math.cos(a) - .6 * R), 7.4 + Q * Math.sin(a) * .56, 0]; }; for (const s of [-1, 1]) for (let i = 0; i < (n ? s > 0 ? 6 : 4 : N); i++) { const k = .9 + .1 * (i % 2); beam(l, at(s, i), at(s, i + 1), .62, .95, STONE.map(v => v * k), .95); beam(l, at(s, i).map((v, j) => j === 1 ? v - .5 : v), at(s, i + 1).map((v, j) => j === 1 ? v - .5 : v), .34, .30, PALE, .95); } if (!n) { l.push(pipe(.7, .5, 1.1, 0, 14.5, 0, PALE, .95, 8)); const g = new THREE.OctahedronGeometry(.5); g.translate(0, 13.3, 0); l.push(paint(solid(g), lit(GLASS[1], 1.0))); } return merge(l); }
// The light, 24 m to the top, its foot at 0 and a lot of it under that. Nobody has painted it for years
export function tower() {
  const l = [], w = y => 3.1 - .060 * y; for (const [a, b, c] of [[-14, 3, STONE], [3, 7.2, PALE], [7.2, 11.4, [.66, .17, .14]], [11.4, 15.6, PALE], [15.6, 18.4, [.66, .17, .14]]]) { const g = new THREE.CylinderGeometry(w(b), w(a), b - a, 20, 3); g.translate(0, (a + b) / 2, 0); l.push(paint(g, (x, y, z) => { const k = .84 + .2 * noise(Math.atan2(z, x) * 3, y * .9) + .1 * noise(x * 2.2, y * 2.7); return c.map(v => v * k); }, .8)); }
  l.push(pipe(3.0, 2.2, .7, 0, 18.5, 0, PALE, .8, 20), pipe(3.05, 3.05, .16, 0, 18.95, 0, IRON, .5, 20)); for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI, b = (i + 1) / 20 * 2 * PI, p = (q, y) => [Math.cos(q) * 2.9, y, Math.sin(q) * 2.9]; l.push(pipe(.035, .035, 1.1, ...p(a, 19.5), IRON, .4, 5)); for (const y of [19.55, 20.05]) beam(l, p(a, y), p(b, y), .05, .05, IRON, .4); }
  l.push(pipe(1.55, 1.6, .9, 0, 19.4, 0, [.16, .30, .30], .5, 12), pipe(1.0, 1.0, 1.9, 0, 20.8, 0, lit(WARM, 2.2), 0, 12)); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; l.push(pipe(.045, .045, 2.1, Math.cos(a) * 1.5, 20.85, Math.sin(a) * 1.5, [.16, .30, .30], .4, 5)); }
  { const g = new THREE.SphereGeometry(1.75, 16, 7, 0, PI * 2, 0, PI / 2); g.scale(1, .85, 1); g.translate(0, 21.9, 0); l.push(paint(g, [.24, .46, .42], .5)); } l.push(pipe(1.8, 1.8, .18, 0, 21.9, 0, IRON, .5, 16), pipe(.16, .22, .5, 0, 23.5, 0, IRON, .4, 8), pipe(.03, .05, 1.6, 0, 24.4, 0, IRON, .4, 5)); // no door that you can get to
  for (const [y, a] of [[4.5, .2], [8.8, .9], [13, 1.6], [4.6, 3.3], [9.6, 4.0], [14, 4.7]]) { const c = Math.cos(a), s = Math.sin(a), d = w(y) + .02, g = new THREE.BoxGeometry(.72, 1.25, .16); g.rotateY(-a + PI / 2); g.translate(c * d, y, s * d); l.push(paint(g, IRON, .6)); const q = new THREE.BoxGeometry(.5, 1.0, .18); q.rotateY(-a + PI / 2); q.translate(c * (d + .02), y, s * (d + .02)); l.push(paint(q, lit(WARM, 1.1))); } return merge(l);
}
// 16 m of cord along x with a sag in it and pennants on it, and the pole it goes from
export function pennants() { const l = [], n = 13, y = u => -1.15 * (1 - u * u), at = i => i / n * 2 - 1; for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), m = (a + b) / 2; beam(l, [a * 8, y(a), 0], [b * 8, y(b), 0], .035, .035, [.85, .84, .80], .8); flatly(l, [[a * 8 + .10, y(a) - .02], [b * 8 - .10, y(b) - .02], [m * 8 + .08, y(m) - 1.18]].reverse(), [...FLAGS[i % 5], .9], i % 2 * .03); } return merge(l); }
export const pole = () => { const l = []; for (let i = 0; i < 8; i++) l.push(pipe(.065, .07, .6, 0, .1 + i * .6, 0, i & 1 ? [.94, .92, .86] : [.20, .44, .72], .6, 8)); const g = new THREE.SphereGeometry(.17, 10, 8); g.translate(0, 4.72, 0); l.push(paint(g, [1, .72, .18, 1.25])); return merge(l); };
// 4 m of the rail at the edge, z along it, its top at 0
export function brink_() { const l = [], g = new THREE.CylinderGeometry(.09, .09, 4.03, 8); g.rotateX(PI / 2); g.translate(0, -.09, 0); l.push(paint(g, [.96, .78, .36], .22)); for (const z of [-1.33, 0, 1.33]) { l.push(pipe(.045, .055, 1.7, 0, -.95, z, IRON, .4, 6)); } for (const y of [-.42, -.72]) beam(l, [0, y, -2.01], [0, y, 2.01], .03, .03, IRON, .4); const o = new THREE.SphereGeometry(.15, 10, 8); o.translate(-.0, -.40, 0); l.push(paint(o, lit([1, .80, .48], 1.5))); return merge(l); }
// the board at the turning: a peak with a flag on top, and an arrow that goes up to it. way: 1 if it is off to the right
export function sign(way) {
  const l = [], W = [.94, .95, .92], tri = (p, c, z) => { const a = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute((a > 0 ? p : [p[0], p[2], p[1]]).flatMap(q => [...q, z]), 3)); l.push(paint(solid(g), c)); };
  for (const s of [-1, 1]) l.push(box(.16, 5.2, .16, s * 1.9, 1.6, -.06, [.34, .20, .11], .8)); l.push(box(5.0, 2.5, .10, 0, 3.55, 0, W, 1.25), box(4.8, 2.3, .03, 0, 3.55, .05, [.26, .07, .30], 1.1), box(5.6, .14, .5, 0, 4.95, 0, [.20, .44, .72], .5));
  const o = way * 1.0; tri([[o - 1.15, 2.6], [o + 1.15, 2.6], [o + .1, 4.1]], [...W, 1.7], .08); tri([[o - .25, 3.62], [o + .43, 3.62], [o + .1, 4.1]], lit(GLASS[2], 1.3), .085); l.push(box(.05, .6, .03, o + .1, 4.3, .08, W, 1.7)); tri([[o + .1, 4.55], [o + .1, 4.2], [o + .55, 4.38]], lit(FLAGS[0], 1.5), .09);
  const A = [-way * 1.9, 2.85], B = [-way * .35, 3.95], a = Math.atan2(B[1] - A[1], B[0] - A[0]), L = Math.hypot(B[0] - A[0], B[1] - A[1]), put = (w, x, y, q) => { const g = new THREE.BoxGeometry(w, .28, .03); g.applyMatrix4(new THREE.Matrix4().makeRotationZ(q).setPosition(x, y, .078)); l.push(paint(g, lit([1, .74, .30], 1.4))); }; put(L, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, a); for (const s of [-1, 1]) { const q = a + s * 2.45; put(.95, B[0] + Math.cos(q) * .40, B[1] + Math.sin(q) * .40, q); } return merge(l);
}
const ray = () => { const g = new THREE.CylinderGeometry(.10, 1, 1, 20, 1, true); g.translate(0, -.5, 0); return g; };

// where it all stands, the same every time: [which, x, y, t, turn, stretched across, up, through, tip, lean]
export function dressed(g) {
  const l = [], at = q => g.from + q, h = (i, j) => hash2(g.n * 97 + i + seed * 101, 800 + j), spot = (q, u) => { const t = at(q), a = wayTurn(t); return [wayX(t) + g.sg * u * Math.cos(a), t - g.sg * u * Math.sin(a)]; }, stood = (q, u, sink = .15) => { const [x, t] = spot(q, u); return [x, height(x, t) - sink, t]; };
  const string = (a, b, n = 1) => { const dx = b[0] - a[0], dt = b[2] - a[2], far = Math.hypot(dx, dt); l.push(['pennants', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(dt, dx), Math.hypot(far, b[1] - a[1]) / 16, n, 1, 0, Math.atan2(b[1] - a[1], far)]); };
  const mast = (q, u, k = 1) => { const [x, y, t] = stood(q, u); l.push(['pole', x, y, t, 0, k > 1 ? 1.5 : 1, k, k > 1 ? 1.5 : 1]); return [x, y + 4.55 * k, t]; };
  { let was = null; for (let q = 78; q <= 206; q += 16) { const p = mast(q, -5.9); if (was) string(was, p); was = p; } } // up the ramp, on the side you see from the run
  { let was = null; for (const q of [40, 56, 72]) { const p = mast(q, 7.6); if (was) string(was, p); was = p; } } // and before that on the other, where you see it from in front
  for (const q of [76, LEDGE.KICKS[1][0] - 3]) { const a = mast(q, -7.2, 2.3), b = mast(q, 8.2, 2.3); for (const [y, k] of [[0, 1.3], [1.8, 1.15], [3.5, 1]]) string([a[0], a[1] - y, a[2]], [b[0], b[1] - y, b[2]], k); } // and over the way in, and over the way off
  for (let q = 44; q <= 200; q += 16) { const [x, y, t] = stood(q, 6.6, .1); if (Math.abs(x - centre(t)) > 7.4) l.push(['post', x, y, t, g.sg > 0 ? PI : 0, 1, 1, 1]); } for (let q = 604; q <= 716; q += 16) for (const u of [-6.8, 6.8]) { const [x, y, t] = stood(q, u, .1); if (Math.abs(x - centre(t)) > 7.4) l.push(['post', x, y, t, g.sg * u > 0 ? PI : 0, 1, 1, 1]); }
  for (const q of [34, 52, 70, 88, 106, 124]) { const t = at(q), x = wayX(t); l.push(['arrow', x, height(x, t) + .2, t, -wayTurn(t), 1, 1, 1, Math.atan((height(wayX(t + 1.5), t + 1.5) - height(wayX(t - 1.5), t - 1.5)) / 3)]); }
  { const t = at(-26), x = centre(t) + g.sg * 9.4; l.push([g.sg > 0 ? 'signR' : 'signL', x, height(x, t) - .2, t, -g.sg * .2, 1, 1, 1]); }
  for (const [i, q] of LEDGE.RUIN.entries()) { const t = at(q), [x, T] = spot(q, 9.6); l.push(['window' + i % 3, x, height(wayX(t), t), T, -wayTurn(t) - g.sg * PI / 2, 1, 1, 1]); if (i % 2) continue; const y = height(wayX(at(q - 9)), at(q - 9)), a = -wayTurn(at(q - 9)); for (const u of [-7.5, 9.6]) { const [X, S] = spot(q - 9, u); l.push(['pier', X, y, S, a, 1, 1, 1]); } const [X, S] = spot(q - 9, 1.05); l.push(['rib' + (i === 2 ? 1 : 0), X, y, S, a, g.sg, 1, 1]); }
  { const [x, y, t] = stood(LEDGE.TOWER, 20, .5); l.push(['tower', x, y, t, h(0, 1) * 6, 1.3, 1.35, 1.3]); }
  for (let t = at(LEDGE.BRINK.from) + 2; t < at(LEDGE.BRINK.to); t += 4) { const r = slab(t); l.push(['brink', centre(t) + r.off, railTop(t, r), t, -wayTurn(t), 1, 1, 1, Math.atan((railTop(t + 1, r) - railTop(t - 1, r)) / 2)]); } return l;
}
// the light through the windows, for beams.js: where each shaft comes down, and the one way that all of them lean, which is out through the glass
const SLANT = .66; export function shafts(g) {
  const a = wayTurn(g.from + 268), out = [g.sg * Math.cos(a) * Math.cos(SLANT), Math.sin(SLANT), g.sg * Math.sin(a) * Math.cos(SLANT)], l = [], tint = [[1.25, .62, .66], [1.15, .88, .52], [.60, .86, 1.25], [.86, .66, 1.28]];
  const put = (q, u, r, k, col) => { const t = g.from + q, T = wayTurn(t), x = wayX(t) + g.sg * u * Math.cos(T), s = t - g.sg * u * Math.sin(T); l.push({ x, t: s, y: height(x, s), r, k, col, spin: hash2(g.n + q, 821) * 6.28, own: 1, n: g.n * 100 + q }); };
  for (const [i, q] of LEDGE.RUIN.entries()) put(q, 9.6 - 5.4 / Math.tan(SLANT), i % 3 === 2 ? 3.2 : 2.5, 1.25, tint[i % 4]); for (const [q, u, r] of [[150, 2, 5], [408, -1, 6], [500, 3, 5.5], [556, -2, 5]]) put(q, u, r, .8, [1.1, .92, .66]); l.out = out; return l;
}

const SEE = { window0: 900, window1: 900, window2: 900, pier: 800, rib0: 900, rib1: 900, tower: 1640, pennants: 620, pole: 620, brink: 420, post: 690, arrow: 420, signL: 900, signR: 900 };
export class Ledge {
  constructor(scene) {
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.m = new THREE.Matrix4(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.X = new THREE.Vector3(); this.Z = new THREE.Vector3(); this.list = []; this.shafts = [];
    const stone = solidMaterial({ cap: .9 }), plain = solidMaterial({ cap: .45 }), inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; };
    this.sets = { window0: inst(window_(0), stone, 3), window1: inst(window_(1), stone, 3), window2: inst(window_(2), stone, 3), pier: inst(pier(), stone, 8), rib0: inst(rib(0), stone, 4), rib1: inst(rib(1), stone, 2), tower: inst(tower(), stone, 1), pennants: inst(pennants(), plain, 20), pole: inst(pole(), plain, 20), brink: inst(brink_(), plain, 22), post: inst(post_(), stone, 28), arrow: inst(arrow(), plain, 8), signL: inst(sign(-1), stone, 1), signR: inst(sign(1), stone, 1) };
    this.rays = inst(ray(), beamMaterial(), 2); this.rays.renderOrder = 2; this.glow = new Glow(this.group, 70);
  }
  update(S, off, time, level = 2) {
    const g = ledgeAt(S.t, 70) || ledgeAt(S.t + 1560) || ledgeAt(S.t + 800) || ledgeAt(S.t + 300); this.group.visible = !!g; if (!g) { this.shafts.length = 0; return; }
    const key = `${seed} ${g.n}`; if (this.key !== key) { this.key = key; this.list = dressed(g); this.shafts = shafts(g); }
    const night = U.uNight.value, up = within(S.x, S.t); for (const k in this.sets) this.sets[k].count = 0; this.glow.mesh.count = this.rays.count = 0;
    for (const [i, [k, x, y, t, turn, a, b, c, tip = 0, lean = 0]] of this.list.entries()) {
      const far = SEE[k], d = t - S.t; if (d < (k === 'tower' ? -260 : -70) || d > far || !up && k === 'brink' && d < 30) continue; const o = this.sets[k]; if (o.count >= o.instanceMatrix.count) continue; const X = x - off.x, Y = y - off.y, Z = -t - off.z, wave = k === 'pennants' ? .22 * Math.sin(time * 2.1 + i * 1.7) + .10 * Math.sin(time * 5.3 + i) + .12 : 0;
      this.m.compose(this.p.set(X, Y, Z), this.q.setFromEuler(this.e.set(tip + wave, turn, lean, 'YXZ')), this.s.set(a, b, c)); this.m.elements[3] = 0; this.m.elements[7] = far; o.setMatrixAt(o.count++, this.m);
      if (k === 'tower') { // it turns once in 16 seconds
        const on = .10 + .90 * night, hy = Y + 20.8 * b; for (const s of [0, PI]) { const w = time * .393 + s + g.phase, L = 300, B = this.s.set(Math.cos(w), .045, Math.sin(w)).normalize().multiplyScalar(-L); this.X.crossVectors(B, this.Z.set(0, 1, 0)).normalize().multiplyScalar(13); this.Z.crossVectors(this.X, B).normalize().multiplyScalar(13); this.m.makeBasis(this.X, B, this.Z).setPosition(X + Math.cos(w) * 1.5, hy, Z + Math.sin(w) * 1.5); this.m.elements[3] = 0; this.m.elements[7] = 1640; this.m.elements[11] = 0; this.rays.setMatrixAt(this.rays.count++, this.m);
          const to = Math.cos(Math.atan2(-Z, -X) - w); if (to > .9) this.glow.add(ROUND, X, hy, Z, 8 + 34 * smooth(.9, 1, to), 8 + 26 * smooth(.9, 1, to), 1640, [1, .78, .46], .8 * on * smooth(.9, 1, to)); } // and when it comes round to you, you know it
        this.glow.add(ROUND, X, hy, Z, 11, 10, 1640, [1, .74, .40], .22 + .45 * night); continue; }
      if (d > 300) continue; if (k === 'post') { if (night > .02) this.glow.add(ROUND, X + Math.cos(turn) * .42, Y + 1.98, Z, 2.3, 2.1, 260, [1, .56, .22], .34 * night); }
      else if (k.startsWith('window') && night > .02) this.glow.add(ROUND, X, Y + 4.6, Z, 8, 8, 300, GLASS[i % 5], .16 * night);
      else if (k === 'rib0') this.glow.add(ROUND, X, Y + 13.3, Z, 3.4, 3.2, 300, GLASS[1], .12 + .3 * night);
      else if (k === 'brink' && level && night > .02) this.glow.add(ROUND, X, Y - .4, Z, 1.7, 1.6, 200, [1, .78, .46], .30 * night);
      else if (k.startsWith('sign') && night > .02) this.glow.add(ROUND, X, Y + 3.6, Z, 5.5, 4.2, 260, [.9, .6, 1], .22 * night);
    }
    for (const o of [...Object.values(this.sets), this.rays]) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; } this.glow.done();
  }
  shade(on) { const l = [this.glow.mesh, this.rays]; if (on) { this.was = l.map(o => o.visible); for (const o of l) o.visible = false; } else l.forEach((o, i) => o.visible = this.was[i]); } // light in the air has no shadow
  warm(on) { this.group.visible = on; for (const o of [...Object.values(this.sets), this.rays, this.glow.mesh]) { o.count = on ? 1 : 0; o.visible = on; } }
}
