// The mountain's mesh in strips along the run, and everything that stands on it.
import * as THREE from './three.module.min.js';
import { chooseDoor } from './doors.js';
import { afloat, floors, plazaAt, plazaLine, plazaSides, APPROACH, PLAZA, MALL_X, tram, crossing, MOUTH, siding, aside, hill, streetAt, yarn, flume, PIPE, nave, indoors, height, base, centre, heading, halfWidth, side, cliff, rail, rails, railTop, extra, forkSnow, lane, LANE, kicker, seed, zoneOf, BIOMES, CELL, KICK, RAMP, ZONE, rooms, slides } from './path.js';
import { byway, drifted, foot, wayTurn, wayX, gorgeAt, ledgeAt, wayAt, within as within_, stones, brink, DROP, LEDGE, FLOOR, GATE } from './byways.js';
import { clear as open_, formAt, wide } from './forms.js';
import { rng, clamp, smooth, noise, fbm, merge, paint, hash2 } from './util.js';
import { U, terrainMaterial, solidMaterial, beamMaterial, depthMaterial } from './shaders.js';
import { standing } from './people.js';
import { Debris } from './debris.js';
import { portal } from './coaches.js';
import { grown, cog, HALL, TURN } from './halls.js';
import { Plot, within, hallAt } from './room.js';
import { onScarf } from './woolwork.js';
import { Tramway } from './tramway.js';
import { KINDS, SHAPES, piece, face, dress, wears, TOPS } from './cliffs.js';
import { floods, mast, Floods, COLD as WHITE_ } from './flood.js';

// The centre of a boulder can be off the groomed snow while its face
// still blocks the turn. Allow for its footprint and the rider's shoulders.
function blocksFork(o, x = o.x, t = o.t) {
  const f = forkSnow(t);
  if (!f || o.far) return false;
  const radius = o.kind === 'crag' ? 5.3 : o.kind === 'rock' ? .8 : o.rad || 0;
  return Math.abs(x - f.x) < 4.2 + radius * o.s * 1.25;
}
function inMall(x, t) {
  const p = plazaAt(t, APPROACH);
  if (!p) return false;
  const d = x - centre(t);
  if (d > 7.5 && d < 30 && plazaSides(p.q)) return true; // the ramps up into it
  return d > 5 && Math.abs(d - plazaLine(p.q)) < (p.q < -45 || p.q > PLAZA + 45 ? 14 : 34);
}

export const LEN = 48, WRAP = 2880;
const COLS = []; { let a = 0; const q = [0]; while (a < 470) { a += a > 14 && a < 48 ? .85 : .62 + a * .047; q.push(a); } for (let i = q.length - 1; i > 0; i--) COLS.push(-q[i]); COLS.push(...q); }
export const FINE = []; { const q = [0]; let a = 0; while (a < 470) { a += a > 14 && a < 48 ? .85 : a < 150 ? Math.min(.62 + a * .047, 2.6) : .62 + a * .06; q.push(a); } for (let i = q.length - 1; i > 0; i--) FINE.push(-q[i]); FINE.push(...q); } // what you are riding on, out to the sides too
const M4 = (x, y, z, rx, ry, rz, s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : s);

// Where there is another way down, the mesh is as fine along that as it is along the run
const BOTH = new Map(); function columns(k, lod) {
  const t0 = k * LEN, g = lod < 2 && (wayAt(t0) || wayAt(t0 + LEN)), cols = lod === 2 ? COLS.filter((_, i) => i % 2 === 0) : lod ? COLS : FINE; if (!g) return [cols, lod];
  const id = lod * 2 + (g.sg > 0 ? 1 : 0) + (g.high ? 4 : 0), [a, b] = g.high ? [14, 64] : [38, 102]; let l = BOTH.get(id); if (!l) { const step = lod ? 1.5 : .8, n = Math.round((b - a) / step); l = cols.filter(c => c * g.sg < a || c * g.sg > b); for (let i = 0; i <= n; i++) l.push(g.sg * (a + (b - a) * i / n)); l.sort((a, b) => a - b); BOTH.set(id, l); } return [l, 3 + lod + (g.high ? 2 : 0)];
}
const INDEX = [];
function* strip(k, lod) { // positions are relative to (0, 0, -k*LEN)
  const rows = [40, 16, 6][lod], [cols, kind] = columns(k, lod), C = cols.length, st = LEN / rows, X = new Float32Array((rows + 3) * C), Y = new Float32Array((rows + 3) * C), t0 = k * LEN;
  for (let r = -1; r <= rows + 1; r++) { const t = t0 + r * st, cx = centre(t); for (let c = 0; c < C; c++) { const o = (r + 1) * C + c; X[o] = cx + cols[c]; Y[o] = height(X[o], t); } if (r % 2) yield; }
  const R = rows + 3, P = new Float32Array(R * C * 3), N = new Float32Array(R * C * 3), T = new Float32Array(R * C * 4), I = INDEX[kind] ? null : [], wrap = ((t0 % WRAP) + WRAP) % WRAP;
  for (let r = 0; r < R; r++) { // first and last rows are skirts that hide the joins
    const rr = clamp(r - 1, 0, rows), skirt = r === 0 || r === R - 1 ? [.25, 1, 3][lod] : 0, t = rr * st, hw = halfWidth(t0 + t);
    for (let c = 0; c < C; c++) {
      const o = r * C + c, g = (rr + 1) * C + c, a = c ? g - 1 : g, b = c < C - 1 ? g + 1 : g, u = g - C, v = g + C; P[o * 3] = X[g]; P[o * 3 + 1] = Y[g] - skirt * (1 + Math.abs(cols[c]) / 60); P[o * 3 + 2] = -t;
      const ax = X[b] - X[a], ay = Y[b] - Y[a], bx = X[v] - X[u], by = Y[v] - Y[u], bz = -2 * st; let nx = -(ay * bz), ny = ax * bz, nz = ay * bx - ax * by; nx = -nx; ny = -ny; const l = Math.hypot(nx, ny, nz) || 1, s = 1 / l; // cross(along, across)
      N[o * 3] = -nx * s; N[o * 3 + 1] = ny * s; N[o * 3 + 2] = nz * s; T[o * 4] = cols[c]; T[o * 4 + 1] = wrap + t; T[o * 4 + 2] = hw; if (Math.abs(cols[c]) < 38 || Math.abs(cols[c]) < 84 && byway(t0 + t) || Math.abs(cols[c]) < 156 && formAt(t0 + t)?.kind === 'field' || (cols[c] > 0 && cols[c] < 60 && plazaAt(t0 + t, APPROACH))) T[o * 4 + 3] = Math.max(lane(X[g], t0 + t), .28 * drifted(X[g], t0 + t));
      if (I && r < R - 1 && c < C - 1) I.push(o, o + 1, o + C, o + 1, o + C + 1, o + C);
    }
  }
  yield; // the sign of a sheared cross product is easy to get wrong, so take it from the slope instead
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const o = (r * C + c) * 3, rr = clamp(r - 1, 0, rows), g = (rr + 1) * C + c, a = c ? g - 1 : g, b = c < C - 1 ? g + 1 : g, dx = (Y[b] - Y[a]) / (X[b] - X[a]), dt = (Y[g + C] - Y[g - C]) / (2 * st) - dx * (X[g + C] - X[g - C]) / (2 * st), l = Math.hypot(dx, 1, dt); N[o] = -dx / l; N[o + 1] = 1 / l; N[o + 2] = dt / l; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('trail', new THREE.BufferAttribute(T, 4)); g.setIndex(new THREE.BufferAttribute(INDEX[kind] ??= new Uint16Array(I), 1)); return g;
}

function pine(seed) { // tiers of drooping, ragged branches; one unit is a metre and it stands 9 tall
  const r = rng(seed), P = [], N = [], C = [], I = [], v = (x, y, z, nx, ny, nz, c) => { P.push(x, y, z); N.push(nx, ny, nz); C.push(...c, .95); return P.length / 3 - 1; }, H = 9, tiers = 13;
  for (let j = 0; j <= 6; j++) { const a = j / 6 * 6.283, c = Math.cos(a), s = Math.sin(a); v(c * .19, -1, s * .19, c, 0, s, [.17, .11, .08]); v(c * .03, H * .95, s * .03, c, 0, s, [.2, .13, .09]); if (j) { const q = P.length / 3; I.push(q - 4, q - 3, q - 1, q - 4, q - 1, q - 2); } }
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1), y0 = .95 + f * (H - 1.5), R = (2.15 * Math.pow(1 - f, .85) + .22) * r.range(.88, 1.1), n = Math.round(11 - f * 5);
    for (let q = 0; q < n; q++) {
      const a = (q + r() * .55 + (i & 1) * .5) / n * 6.283, l = R * r.range(.76, 1.12), ca = Math.cos(a), sa = Math.sin(a), wide = l * .34 + .1, seg = 3, dr = r.range(.32, .52), pts = [];
      for (let e = 0; e <= seg; e++) { const u = e / seg, d = l * u, y = y0 + .30 * (1 - f) + .10 * l * Math.sin(u * 2.2) - dr * l * u * u, w = wide * (e === seg ? .12 : Math.sin((.16 + u * .84) * 2.7) * (e & 1 ? 1.12 : .82)), g = [.030 + .045 * u, .075 + .075 * u, .062 + .035 * u]; const m = v(ca * d, y + w * .18, sa * d, ca * .25, .94, sa * .25, g), L = v(ca * d - sa * w, y - w * .34, sa * d + ca * w, ca * .3 - sa * .6, .7, sa * .3 + ca * .6, g), Rr = v(ca * d + sa * w, y - w * .34, sa * d - ca * w, ca * .3 + sa * .6, .7, sa * .3 - ca * .6, g); pts.push([L, m, Rr]); }
      for (let e = 0; e < seg; e++) for (const k of [0, 1]) I.push(pts[e][k], pts[e + 1][k], pts[e][k + 1], pts[e][k + 1], pts[e + 1][k], pts[e + 1][k + 1]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); return g;
}
const farPine = () => { const g = merge([[2.1, 3.6, 2.4], [1.55, 3.4, 4.6], [.95, 3.1, 7.2]].map(([r, h, y]) => paint(new THREE.ConeGeometry(r, h, 7, 1, true), [.045, .105, .080], .95, M4(0, y, 0, 0, y, 0, 1)))), n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const y = n.getY(i) + .40, l = Math.hypot(n.getX(i), y, n.getZ(i)); n.setXYZ(i, n.getX(i) / l, y / l, n.getZ(i) / l); } return g; }; // the tops of the branches, which is where the snow is
// corners that share a place share a normal, so that a round thing looks round
function soften(g) { const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`; for (let i = 0; i < p.count; i++) { const k = key(i), a = m.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); m.set(k, a); } for (let i = 0; i < p.count; i++) { const a = m.get(key(i)), l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } }
// broken rock, standing up out of the snow: a few splinters leaning together, all flat faces and sharp edges, and too steep to hold
// much snow. It used to be a round lump with snow on it, and that is exactly what something to jump off looks like
function boulder(seed) {
  const r = rng(seed * 57 + 3), l = []; for (const [x, z, w, tall] of [[0, 0, .60, 1.40], [-.46, .18, .42, .92], [.44, -.12, .46, 1.02], [.12, .48, .40, .60], [-.18, -.42, .38, .74]]) {
    const cuts = Array.from({ length: 11 }, (_, i) => { const a = i * 2.4 + r() * .8, up = i < 7 ? r.range(-.12, .22) : r.range(.55, .95), c = Math.sqrt(1 - up * up); return [Math.cos(a) * c, up, Math.sin(a) * c, r.range(.62, .95)]; }), g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, lean = r.range(-.22, .22);
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); let d = 1.25; for (const [a, b, c, e] of cuts) { const k = X * a + Y * b + Z * c; if (k > .01) d = Math.min(d, e / k); } d *= 1 - .05 * noise(X * 5 + seed, Y * 5 - Z * 4); p.setXYZ(i, x + (X * d + Y * d * lean) * w, Y * d * tall * .72 + tall * .22, z + Z * d * w); }
    g.computeVertexNormals(); l.push(paint(g, [.5, .47, .43], .95)); }
  return merge(l.map(indexed));
}
// A crag of bedded rock: a few buttresses leaning together, each a pile of beds that step back as they go up, so there are
// ledges for the snow. The corners run up through the beds, the way joints do. It faces +z, stands about 20 m tall and 11
// wide. The colour is how open each corner is to the sky.
export function crag(seed, far) {
  const r = rng(seed * 31 + 2), P = [], N = [], C = [], masses = [], S = far ? 11 : 26;
  const spots = [[r.range(-.8, .8), -2.2, 4.3, 1], [-3.3 + r.range(-.5, .4), -1.0, 3.1, r.range(.66, .86)], [3.2 + r.range(-.4, .5), -1.2, 3.2, r.range(.58, .82)], [r.range(-1.8, 1.8), .5, 2.8, r.range(.28, .46)]];
  for (const [x, z, w, tall] of spots) masses.push({ x, z, w, h: 18.5 * tall, turn: r() * 6, lean: r.range(-.05, .05), key: r() * 90, shade: r.range(.88, 1.06) });
  const open = (x, y, z, me) => { let o = 1; for (const b of masses) if (b !== me) { const d = Math.hypot(x - b.x, z - b.z) - b.w; if (y < b.h && d < 1.6) o -= (1.6 - Math.max(d, -.3)) * (b.z > z - .3 ? .20 : .10); } return clamp(o * (.70 + .30 * clamp(y / 5)), .30, 1); };
  const tri = (a, b, c, me, dim = 1) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1; for (const p of [a, b, c]) { P.push(...p); N.push(m[0] / l, m[1] / l, m[2] / l); const o = open(p[0] + m[0] / l * .3, p[1], p[2] + m[2] / l * .3, me) * dim; C.push(o * me.shade, o, o, 1); } };
  for (const b of masses) {
    // the outline seen from above: blocks that stand forward and notches between them, the same all the way up
    const plan = Array.from({ length: S }, (_, i) => { const a = i / S * 6.28318 + b.turn, q = Math.floor(i / (far ? 1.6 : 3.2)); return { a: a + r.range(-.06, .06), k: .89 + .13 * noise(q * 1.7 + b.key, seed) + .08 * noise(i * .9 + b.key, 4) }; });
    const beds = far ? 5 : Math.max(5, Math.round(b.h / 1.55)), ring = (y, k, chip) => plan.map((p, i) => { const g = b.w * k * (p.k + .13 * noise(i * .55 + b.key, y * .5) - chip * Math.max(0, noise(i * .8 + 9, y * 1.3 + b.key))); return [b.x + Math.cos(p.a) * g + b.lean * y, y + .28 * noise(i * .3 + b.key, y * .4), b.z + Math.sin(p.a) * g * .85 - y * .10]; });
    let y = -3, k = 1.16, last = null;
    for (let j = 0; j < beds; j++) {
      const f = (j + 1) / beds, top = -3 + (b.h + 3) * f + (j < beds - 1 ? r.range(-.35, .35) : 0), k1 = k * r.range(.965, 1.02), foot = ring(y, k, .30), head = ring(top, k1, .30);
      const band = (A, B, dim) => { for (let i = 0; i < S; i++) { const q = (i + 1) % S; if ((i + j) & 1) { tri(A[q], A[i], B[i], b, dim); tri(A[q], B[i], B[q], b, dim); } else { tri(A[q], A[i], B[q], b, dim); tri(A[i], B[i], B[q], b, dim); } } };
      if (last) band(last, foot, 1); band(foot, head, 1); last = head; y = top; k = k1 * (j === beds - 2 ? r.range(.70, .86) : r() < .45 ? r.range(.80, .90) : r.range(.97, 1.05));
    }
    const m = [0, 1, 2].map(q => last.reduce((s, p) => s + p[q], 0) / S); m[1] += .25; for (let i = 0; i < S; i++) tri(last[(i + 1) % S], last[i], m, b);
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return o;
}
function twigs() { const r = rng(8), l = []; for (let i = 0; i < 16; i++) { const h = r.range(.16, .5), g = new THREE.ConeGeometry(.007, h, 3, 1, true); g.translate(0, h / 2, 0); l.push(paint(g, r.pick([[.52, .40, .22], [.40, .28, .16], [.62, .52, .30]]), .9, M4(r.range(-.22, .22), -.03, r.range(-.22, .22), r.range(-.4, .4), r() * 6, r.range(-.4, .4), 1))); } return merge(l); }

const bx = (w, h, d, c, x, y, z, a = .7) => paint(new THREE.BoxGeometry(w, h, d), c, a, M4(x, y, z, 0, 0, 0, 1)), cy = (a, b, h, c, x, y, z, q = .7, n = 12) => paint(new THREE.CylinderGeometry(a, b, h, n), c, q, M4(x, y, z, 0, 0, 0, 1));
const RED = [.74, .11, .06], BLK = [.05, .05, .06];
const flatten = g => g.index ? g : (g.setIndex([...Array(g.attributes.position.count).keys()]), g);
// somebody waiting: a carton of milk, in shorts and long socks
function carton() { const l = [], K = [.93, .93, .90], B = [.24, .44, .74], N = [.12, .14, .22], R_ = [.80, .16, .14]; for (const s of [-1, 1]) { l.push(cy(.055, .05, .42, [.95, .95, .93], s * .13, .30, 0, .8), bx(.15, .24, .19, N, s * .13, .58, 0, .8), bx(.13, .09, .27, [.16, .10, .08], s * .13, .05, .05, .5)); for (const y of [.42, .36]) l.push(cy(.058, .058, .025, R_, s * .13, y, 0, .8)); l.push(paint(new THREE.CylinderGeometry(.03, .026, .52, 8), [.95, .95, .93], .8, M4(s * .345, .92, 0, 0, 0, s * .18, 1)), paint(new THREE.SphereGeometry(.045, 8, 6), K, .8, M4(s * .395, .66, 0, 0, 0, 0, 1))); }
  l.push(bx(.58, .74, .54, K, 0, 1.04, 0, .5), bx(.584, .20, .544, B, 0, .80, 0, .5), bx(.584, .03, .544, R_, 0, .92, 0, .5), bx(.58, .15, .035, K, 0, 1.70, 0, .5)); for (const s of [-1, 1]) l.push(paint(new THREE.BoxGeometry(.58, .345, .02), s > 0 ? K : B, .5, M4(0, 1.52, s * .135, -s * .90, 0, 0, 1)));
  for (const s of [-1, 1]) l.push(paint(new THREE.CylinderGeometry(.085, .085, .02, 16), [.98, .97, .90], .5, M4(s * .13, 1.22, .275, Math.PI / 2, 0, 0, 1)), paint(new THREE.CylinderGeometry(.030, .030, .03, 10), BLK, .2, M4(s * .13 + .012, 1.215, .278, Math.PI / 2, 0, 0, 1)), bx(.19, .055, .03, K, s * .13, 1.285, .282)); for (const [x, y] of [[-.09, .012], [-.05, 0], [0, -.004], [.05, 0], [.09, .012]]) l.push(bx(.052, .018, .02, [.72, .24, .22], x, 1.05 + y, .272)); return merge(l.map(flatten)); }
// things that have no business being on a mountain
// a length of pipe with its top at 0, open at both ends, a collar on it, and a line of light along the top to aim for
const pipe = c => { const R = PIPE, L = 4.2, l = [], skin = (r, back, col, a) => { const g = new THREE.CylinderGeometry(r, r, L, 26, 1, true); g.rotateX(Math.PI / 2); if (back) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); } g.translate(0, -R - .05, 0); l.push(paint(g, col, a)); };
  skin(R, false, c, .16); skin(R - .06, true, [.30, .80, .62], .2); l.push(paint(new THREE.TorusGeometry(R + .02, .065, 7, 28), [.90, .90, .86], .35, M4(0, -R - .05, -2, 0, 0, 0, 1))); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + .31; l.push(bx(.07, .07, .22, [.42, .44, .44], Math.cos(a) * (R + .075), -R - .05 + Math.sin(a) * (R + .075), -2, .4)); }
  l.push(bx(.16, .05, L, [1, .72, .42], 0, -.03, 0, 1.7)); return merge(l.map(indexed)); };
const PROPS = {
  torii: () => merge([cy(.19, .23, 9, RED, -2.9, 1.4, 0), cy(.19, .23, 9, RED, 2.9, 1.4, 0), cy(.27, .3, .8, BLK, -2.9, .1, 0), cy(.27, .3, .8, BLK, 2.9, .1, 0), bx(6.9, .3, .26, RED, 0, 4.75, 0), bx(8.1, .32, .42, RED, 0, 5.85, 0), bx(8.7, .2, .6, BLK, 0, 6.1, 0), bx(.5, .8, .2, RED, 0, 5.3, 0), ...[-1.9, -.7, .7, 1.9].map(x => bx(.22, .55, .02, [.95, .94, .9], x, 4.4, .12))]),
  gate: () => { // what is left of a church: pointed arches one inside another, and nothing behind them
    const l = [], ST = [[.70, .64, .55], [.60, .55, .47], [.50, .46, .41]], seg = 11;
    for (let q = 0; q < 3; q++) { const W = 3.5 + q * .42, d = 1.25 - q * .34, y0 = 3.6; for (const s of [-1, 1]) { l.push(bx(.44, y0 + 5, d - .03, ST[q], s * (W + .2), y0 / 2 - 2.5, 0, .9), bx(.62, .22, d + .16, ST[0], s * (W + .2), y0, 0, .9)); let p = null; const R = W * 1.9 + .2; // each side is an arc about a point past the other side
      for (let i = 0; i <= seg; i++) { const a = i / seg * Math.acos((R - W - .2) / R), X = s * (Math.cos(a) * R - (R - W - .2)), Y = y0 + Math.sin(a) * R; if (p) { const dx = X - p[0], dy = Y - p[1]; l.push(paint(new THREE.BoxGeometry(.46, Math.hypot(dx, dy) + .12, d + (i & 1) * .07 + (s > 0 ? .02 : 0)), ST[(q + (i & 1)) % 3], .9, M4((X + p[0]) / 2, (Y + p[1]) / 2, 0, 0, 0, -Math.atan2(dx, dy), 1))); } p = [X, Y]; } } }
    for (const s of [-1, 1]) { l.push(bx(1.1, 13.2, 1.5, ST[1], s * 5.2, 1.6, 0, .9), bx(1.5, .3, 1.9, ST[0], s * 5.2, 4, 0, .9), bx(1.4, .3, 1.8, ST[0], s * 5.2, 8.3, 0, .9), paint(new THREE.ConeGeometry(.95, 4.4, 4, 1).toNonIndexed(), ST[0], .9, M4(s * 5.2, 10.6, 0, 0, Math.PI / 4, 0, 1)), bx(.7, 10, 1.1, ST[2], s * 6.3, 0, 0, .9), paint(new THREE.BoxGeometry(.6, 4.4, .8), ST[1], .9, M4(s * 5.9, 5.6, 0, 0, 0, s * .32, 1)));
      for (let i = 0; i < 4; i++) l.push(paint(new THREE.ConeGeometry(.16, .7, 4), ST[0], .9, M4(s * (3.5 - i * .85), 9.6 + i * .72, 0, 0, 0, 0, 1))); }
    l.push(paint(new THREE.TorusGeometry(.62, .13, 6, 18), ST[0], .9, M4(0, 11.9, 0, 0, 0, 0, 1)), bx(.16, 1.5, .16, ST[0], 0, 13.1, 0, .9), bx(.8, .16, .16, ST[0], 0, 13.3, 0, .9)); const u = l.map(g => g.index ? g : (g.setIndex([...Array(g.attributes.position.count).keys()]), g)); return merge(u); },
  rail: () => merge([paint(new THREE.CylinderGeometry(.075, .075, 4.02, 10), [.80, .13, .08], .25, M4(0, -.07, 0, Math.PI / 2, 0, 0, 1)), bx(.05, .02, 4.02, [1, .72, .42], 0, .005, 0, 1.7), cy(.045, .06, 2.4, BLK, 0, -1.3, 0, .4, 8), bx(.5, .05, .05, BLK, 0, -.5, 0, .4)]),
  // what marks something to ride: bamboo with a pennant on it, and four metres of box
  ...Object.fromEntries([[.90, .22, .14], [.08, .52, .50]].map((c, i) => ['flag' + i, () => { const g = new THREE.BufferGeometry(); const s = i ? -1 : 1; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 2.35, 0, 0, 1.75, 0, s * .85, 2.0, .10, 0, 2.35, 0, s * .85, 2.0, .10, 0, 1.75, 0], 3)); g.computeVertexNormals(); return merge([cy(.022, .03, 3.2, [.80, .66, .36], 0, .8, 0, .6, 7), cy(.034, .034, .12, c, 0, 1.2, 0, .5, 7), paint(g, c, .7)].map(indexed)); }])),
  box: () => merge([bx(.62, .10, 4.02, [.93, .92, .88], 0, -.05, 0, .25), bx(.50, 1.9, 4.02, [.10, .42, .50], 0, -1.02, 0, .5), bx(.51, .34, 4.02, [.93, .72, .20], 0, -.42, 0, .5), ...[-1, 1].map(s => bx(.05, .06, 4.02, [.72, .74, .78], s * .31, -.01, 0, .15))]),
  ...Object.fromEntries([[.86, .80, .60], [.88, .30, .22], [.32, .62, .52], [.90, .55, .58]].map((c, i) => ['flume' + i, () => pipe(c)])), // four metres of water slide each
  mouth: () => { const l = [], R = PIPE; for (const [r, a, c] of [[R + .08, .10, [.90, .90, .86]], [R + .02, .05, [.30, 1, .66]]]) l.push(paint(new THREE.TorusGeometry(r, a, 8, 28), c, a < .06 ? 3.2 : .35, M4(0, -R - (a < .06 ? .02 : .06), a < .06 ? .12 : 0, 0, 0, 0, 1))); return merge(l.map(indexed)); },
  lamp: () => merge([cy(.05, .09, 5, BLK, 0, 2.3, 0, .5), cy(.12, .14, .5, BLK, 0, .2, 0, .5), bx(.9, .05, .05, BLK, .4, 4.75, 0), cy(.05, .2, .22, BLK, .8, 4.62, 0, .5), paint(new THREE.SphereGeometry(.15, 12, 8), [1, .82, .5], 5, M4(.8, 4.46, 0, 0, 0, 0, 1))]),
  vending: () => { const l = [bx(1.05, 1.9, .75, [.85, .87, .88], 0, .9, 0, .35), bx(.96, .22, .03, [.8, .08, .1], 0, 1.72, .375, 2.2), bx(.9, .82, .02, [.75, .9, 1], 0, 1.2, .372, 2.6), bx(.9, .5, .03, [.8, .1, .1], 0, .52, .376, .4), bx(.55, .17, .04, BLK, 0, .26, .38)], r = rng(4); for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) l.push(cy(.035, .035, .16, r.pick([[.9, .15, .1], [.1, .5, .8], [.95, .8, .1], [.1, .6, .3], [.95, .95, .95], [.4, .2, .1]]), -.38 + i * .109, .93 + j * .26, .4, 1.5, 8)); return merge(l); },
  door: () => merge([bx(.14, 3.2, .2, [.93, .90, .84], -.55, .6, 0), bx(.14, 3.2, .2, [.93, .90, .84], .55, .6, 0), bx(1.24, .14, .2, [.93, .90, .84], 0, 2.2, 0), bx(1.4, .1, .3, [.93, .90, .84], 0, 2.32, 0), bx(.96, 2.12, .02, [1, .86, .58], 0, 1.06, -.05, 3.2), paint(new THREE.BoxGeometry(.96, 2.1, .06), [.62, .20, .18], .5, new THREE.Matrix4().makeTranslation(-.48, 1.06, .06).multiply(new THREE.Matrix4().makeRotationY(-1.0)).multiply(new THREE.Matrix4().makeTranslation(.48, 0, 0)))]),
  phone: () => { const l = [bx(1, .12, 1, [.7, .72, .72], 0, 0, 0), bx(1.06, .2, 1.06, [.12, .45, .42], 0, 2.3, 0), bx(.8, .1, .8, [1, .97, .85], 0, 2.15, 0, 4), bx(.42, .55, .22, [.18, .62, .32], 0, 1.2, -.34, .4), bx(.6, .04, .3, [.75, .75, .75], 0, .88, -.3)]; for (const [x, z] of [[-.49, -.49], [.49, -.49], [-.49, .49], [.49, .49]]) l.push(bx(.06, 2.3, .06, [.78, .8, .8], x, 1.1, z, .3)); for (const y of [.75, 1.5]) l.push(bx(.98, .04, .04, [.78, .8, .8], 0, y, -.49, .3), bx(.04, .04, .98, [.78, .8, .8], -.49, y, 0, .3), bx(.04, .04, .98, [.78, .8, .8], .49, y, 0, .3)); return merge(l); },
  chair: () => merge([bx(.46, .05, .46, [.62, .40, .24], 0, .46, 0), ...[[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].map(([x, z]) => bx(.045, .6, .045, [.5, .32, .2], x, .18, z)), bx(.045, .55, .045, [.5, .32, .2], -.2, .72, -.2), bx(.045, .55, .045, [.5, .32, .2], .2, .72, -.2), bx(.44, .12, .03, [.62, .40, .24], 0, .92, -.2), bx(.44, .07, .03, [.62, .40, .24], 0, .7, -.2)]),
};
const indexed = g => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
export const LINES = ['待ってますね', '起きてください', 'ここにいます', '静かに待っています', 'もう一度言ってください', '周りの会話みたいですね', '用があれば声をかけてください', '出口→', '次は 夢', '止まれ'];
function signTexture() { const c = document.createElement('canvas'); c.width = 1024; c.height = 1280; const x = c.getContext('2d'); LINES.forEach((s, i) => { const y = i * 128, bg = ['#f3efe2', '#1c4f9c', '#f3efe2', '#0f7a55', '#f0c22c', '#f3efe2', '#1c4f9c', '#0f7a55', '#f3efe2', '#c62a28'][i], dark = bg === '#f3efe2' || bg === '#f0c22c'; x.fillStyle = bg; x.fillRect(0, y, 1024, 128); x.strokeStyle = dark ? '#20222a' : '#fff'; x.lineWidth = 5; x.strokeRect(8, y + 8, 1008, 112); x.fillStyle = dark ? '#20222a' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '70px DreamSign'; x.fillText(s, 512, y + 68, 960); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// how little snow there is here, 0 all snow to 1 none: bare earth, rock too steep to hold any, the floor of the mall, and wool. The same sums as the ground's
// shader (HARD in shaders.js, mallTiled in plaza-glsl.js), read out of the same noise
export function bareness(x, t) {
  const im = U.uNoise.value?.image; if (!im) return 0; const N = im.width, d = im.data;
  const at = (u, v, ch) => { const X = u * N - .5, Y = v * N - .5, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j, p = (a, b) => d[((((b % N) + N) % N) * N + ((a % N) + N) % N) * 4 + ch]; return ((p(i, j) * (1 - f) + p(i + 1, j) * f) * (1 - g) + (p(i, j + 1) * (1 - f) + p(i + 1, j + 1) * f) * g) / 255; };
  const mall = plazaAt(t), off = x - centre(t), line = crossing(t, 2.4);
  if (line && Math.abs(x - centre(line.t)) < MOUTH) return 1; // boards between the rails, and a little short of them, so that no track is left sticking out from under
  if (mall && Math.abs(off - MALL_X) < 24) { // swept in, not grown over. Where it has blown in under the glass, along the shops and at both ends, it lies
    const u = off - MALL_X, q = mall.q, a = Math.abs(u), roof = smooth(440, 462, q); if (a > 22) return 0;
    const lane = Math.exp(-a * a / 20) * (.20 - .16 * roof) + smooth(14.5, 20, a) * (.34 - .14 * roof) + Math.exp(-q / 20) * .5 + smooth(620, 668, q) * .6;
    return (1 - smooth(664, 690, q)) * (1 - smooth(.49, .60, at(u / 13, q / 29, 0) * .50 + at(u / 5.1, q / 5.1, 1) * .28 + at(u / 1.27, q / 1.27, 0) * .12 + lane));
  }
  if (afloat(x, t)) return 1; // water: nothing leaves a mark in it
  const st = Math.abs(off) < 9.7 && streetAt(t), more = st && floors[st.kind]; if (more) { const q = t - st.from; return 1 - smooth(.49, .53, at(off / 13, q / 29, 0) * .55 + at(off / 5.1, q / 5.1, 1) * .30 + at(off / 2.3, q / 2.3, 0) * .12 + more(off, q)); } // tile, as in plaza-light.js
  const snowy = drifted(x, t) > .5; // deep in the gorge, where only rock shows
  const wool = Math.abs(off) < 5 && yarn(t, 1); if (wool && onScarf(wool, seed, off, t - wool.from)) return 1;
  const dx = height(x + .7, t) - height(x - .7, t), dt = height(x, t + .7) - height(x, t - .7), steep = 1 - 1.4 / Math.hypot(dx, 1.4, dt), hw = halfWidth(t), a0 = at(x / 40, -t / 40, 0), a1 = at(x / 40, -t / 40, 1), b0 = at(x / 6, -t / 6, 0);
  const rock = smooth(.34, .47, steep + (a1 - .5) * .22 + (b0 - .5) * .2);
  return Math.max(rock, snowy ? 0 : smooth(.95, 1.09, at(x / 180, -t / 180, 1) * .50 + a0 * .55 + b0 * .28 + .26 * smooth(.07, .24, steep)) * smooth(hw + 1.4, hw + 5, Math.abs(off)) * (indoors(t) && Math.abs(off) < 14 ? 0 : 1 - lane(x, t)));
}

// the neon beside the run: a dark board on a post, a line of tube round it and a word down the middle, dark by day
const NEON = [['夢', 'の', '湯'], ['出', '口'], ['ラ', '|', 'メ', 'ン'], ['喫', '茶']], TUBE = [['#ff3d7a', '#ffd0e0'], ['#2ef0b0', '#d8fff2'], ['#35c8ff', '#dcf6ff'], ['#ffb02e', '#fff0cc']];
const LAMP = new THREE.Color(1, .72, .38), COLD = new THREE.Color(.7, .88, 1);
function neonTexture() { const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#05060a'; x.fillRect(0, 0, 1024, 1024); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; NEON.forEach((w, i) => { const X = i * 256, [a, b] = TUBE[i], line = f => { x.strokeStyle = a; x.lineWidth = 13; f(); x.strokeStyle = b; x.lineWidth = 5; f(); }; line(() => x.strokeRect(X + 24, 24, 208, 976)); const H = 900 / w.length; w.forEach((s, j) => { const y = 62 + H * (j + .5); if (s === '|') return line(() => { x.beginPath(); x.moveTo(X + 128, y - 70); x.lineTo(X + 128, y + 70); x.stroke(); }); x.font = `${Math.min(158, H * .8)}px DreamSign, sans-serif`; line(() => x.strokeText(s, X + 128, y)); }); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return t; }

// How much of the snow each thing takes up when it is of size 1: how tall it is, its place in the queue, and circles, [across, along, how big].
// Cliffs are meant to run into each other, so one crag never minds another
const ROOM = Object.fromEntries(Object.entries({ gate: [12, 0, ...[-6, -5.2, -4, 4, 5.2, 6].map(x => [x, 0, .8])], portal: [12, 0, ...[-8.4, -7, -5.6, 5.6, 7, 8.4].map(x => [x, 0, 1])], torii: [6, 0, [-2.9, 0, .3], [2.9, 0, .3]], flood: [18.6, 2, [0, 0, .9], [1, -1.5, .8], [1, 1.5, .8]], flag: [2.4, 0, [0, 0, .1]], crag: [17, 1, [0, 0, 4.1]], boulder: [1.3, 2, [0, 0, .9]],
  post: [2.2, 3, [-.8, 0, .15], [0, 0, .15], [.8, 0, .15]], vending: [1.9, 3, [-.3, 0, .45], [.3, 0, .45]], phone: [2.4, 3, [0, 0, .6]], door: [2.4, 3, [-.5, 0, .25], [0, 0, .3], [.5, 0, .25]], lamp: [5, 3, [0, 0, .2], [.8, 0, .25]], neon: [4.4, 3, [-.5, 0, .15], [0, 0, .15], [.5, 0, .15]], who: [1.8, 3, [0, 0, .35]], chair: [1, 3, [0, 0, .3]],
  rock: [1.3, 4, [0, 0, .9]], pine: [8.5, 5, [0, 0, 1.35]], twig: [.4, 6, [0, 0, .15]] }).map(([k, [tall, rank, ...on]]) => [k, { tall, rank, on }]));
const roomOf = o => o.far ? null : ROOM[o.kind === 'rock' && o.s > 1.3 ? 'boulder' : o.kind.replace(/\d+$/, '')];
// where else to try, [away from the run, along it], before it is left out
const ELSEWHERE = [[0, 0], [0, 1.7], [0, -1.7], [1.7, 0], [2, 2], [2, -2], [0, 3.4], [0, -3.4], [3.4, 0], [3, 3], [3, -3]], LINE = new Tramway();
const DOORS = .3; // how many of the doors that could stand do: about one every five kilometres beside the run

export class Terrain {
  // later: leave the making of all that stands on it to whoever asked, a piece at a time, so that the page can breathe between them
  constructor(scene, later) { this.group = new THREE.Group(); scene.add(this.group); this.mat = terrainMaterial(); this.chunks = new Map(); this.hit = []; this.arches = []; if (!later) for (const _ of this.make_()); }
  *make_() {
    this.pineMat = solidMaterial({ out: true, cap: .62, double: true, sway: true }); const solid = solidMaterial({ cap: .9 }), bare = solidMaterial({ cap: .45 }), bore = solidMaterial({ bore: true }), rails_ = solidMaterial({ bore: true }), twig = solidMaterial({ out: true, double: true, sway: true });
    rails_.uniforms.uClear = { get value() { return Math.min(1.3, U.uClear.value); } }; // what is near the camera behind you melts away. A rail is too thin to be in your way, and with a length of it gone it looks broken
    const inst = (g, m, n, near) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.count = 0; q.near = near; this.group.add(q); return q; };
    this.sets = { pine0: inst(pine(1), this.pineMat, 500, 1), pine1: inst(pine(2), this.pineMat, 500, 1), pineFar: inst(farPine(), this.pineMat, 9000), rock0: inst(boulder(1), solidMaterial({ out: true, cap: .42, rock: true }), 700, 1), rock1: inst(boulder(2), solidMaterial({ out: true, cap: .42, rock: true }), 700, 1), twig: inst(twigs(), twig, 2400, 1) }; yield;
    const stone = solidMaterial({ out: true, cap: 1, crag: true }); stone.defines.CLIFFS = 1; for (let i = 0; i < 3; i++) { this.sets['crag' + i] = inst(crag(i + 1), stone, 260, 1); this.sets['cragFar' + i] = inst(crag(i + 1, true), stone, 900); yield; }
    for (let i = 1; i < KINDS.length; i++) for (let v = 0; v < SHAPES[i]; v++) { const k = KINDS[i]; this.sets[k + v] = inst(piece(k, v), stone, 120, 1); this.sets[k + 'Far' + v] = inst(piece(k, v, true), stone, 420); yield; } // and all the other kinds of cliff
    for (let i = 0; i < 4; i++) { this.sets['who' + i] = inst(standing(i + 1), bare, 60, 1); yield; } this.sets.who4 = inst(carton(), bare, 40, 1); for (const k in PROPS) this.sets[k] = inst(PROPS[k](), /^(rail|box)/.test(k) ? rails_ : /^(flume|mouth)/.test(k) ? bore : solid, /^(rail|flume)/.test(k) ? 240 : 120, 1); yield; { const m = solidMaterial({ cap: .30 }), cogs = TURN.map(turn => solidMaterial({ out: true, cap: .30, turn })); for (const k of ['library', 'store', 'room']) { this.sets[k] = inst(grown(k), m, 3, 0); for (const i of [0, 1]) this.sets[`cog${i}${k}`] = inst(cog(k, i), cogs[i], 6, 0); yield; } } // never near enough to throw a shadow on you
    this.sets.flood = inst(mast(), solid, 14, 1); this.floods = []; for (const i of [0, 1]) this.sets['portal' + i] = inst(portal(!!i), solid, 8, 1); this.neonMat = solidMaterial({ out: true, map: neonTexture(), double: true }); this.glows = []; this.lit = []; this.glowC = TUBE.map(t => new THREE.Color(t[0])); for (let i = 0; i < 4; i++) { this.sets['neon' + i] = inst(merge([bx(.10, 4.6, .10, [.12, .12, .14], -.62, 1.9, -.06), bx(1.02, 3.42, .12, [.03, .03, .04], 0, 2.7, -.07), bx(.7, .06, .06, [.12, .12, .14], -.32, 3.9, -.06), bx(.7, .06, .06, [.12, .12, .14], -.32, 1.5, -.06)]), solid, 40, 1); const g = new THREE.PlaneGeometry(.98, 3.38); g.translate(0, 2.7, 0); const uv = g.attributes.uv; for (let q = 0; q < 4; q++) uv.setX(q, (i + uv.getX(q)) / 4); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(16).fill(3.6), 4)); for (let q = 0; q < 4; q++) for (let j = 0; j < 3; j++) g.attributes.color.setComponent(q, j, 1); this.sets['tube' + i] = inst(g, this.neonMat, 40, 0); }
    { const g = new THREE.CylinderGeometry(.12, 1, 1, 24, 1, true); g.translate(0, -.5, 0); this.beams = this.sets.beam = inst(g, beamMaterial(), 60, 0); }
    this.signMat = solidMaterial({ out: true, map: signTexture(), double: true }); this.sets.post = inst(merge([bx(.08, 2.6, .08, [.35, .36, .38], -.8, .9, -.03), bx(.08, 2.6, .08, [.35, .36, .38], .8, .9, -.03), bx(2.3, .06, .1, [.35, .36, .38], 0, 2.12, -.03)]), solid, 60, 1);
    this.boards = LINES.map((_, i) => { const g = new THREE.PlaneGeometry(2.4, .5); g.translate(0, 1.82, .03); const uv = g.attributes.uv; for (let q = 0; q < 4; q++) uv.setY(q, 1 - (i + 1 - uv.getY(q)) / LINES.length); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(16).fill(1.12), 4)); return inst(g, this.signMat, 12, 1); });
    yield; this.debris = new Debris(this);
  }
  things(k) { const l = Terrain.prototype.settle.call(this, k), e = this.extra; if (e && e.k === k && e.seed === seed) l.push(e.o); return l; }
  // everything on this strip once it has room. It asks the strips on either side what they would like, not what they got, so that the answer is always the same
  settle(k) {
    const was = this.raw ??= new Map(), ask = q => { const id = `${seed} ${q}`; let l = was.get(id); if (!l) { if (was.size > 5) was.delete(was.keys().next().value); was.set(id, l = Terrain.prototype.stand.call(this, q)); } return l; }, before = ask(k - 1), after = ask(k + 1), mine = ask(k), t0 = k * LEN, t1 = t0 + LEN, plot = new Plot(), others = new Plot(), out = [];
    /* a circle reaches a little down the slope as well */ const circles = (o, m, f, dx = 0, dt = 0, y = o.y) => { const c = Math.cos(o.ry), n = Math.sin(o.ry), hi = y + m.tall * (o.sy ?? o.s); return m.on.every(([a, d, r]) => f(o.x + dx + (a * c + d * n) * o.s, o.t + dt - (d * c - a * n) * o.s, r * o.s, y - (m === ROOM.crag ? Math.max(9, r * o.s) : r * o.s), hi) !== false); }, claim = (p, o, m, ...at) => circles(o, m, (x, t, r, lo, hi) => { p.claim(x, t, r, lo, hi); }, ...at);
    // what passes over or through: slides, the pipe over the path and the little train's line
    for (const w of slides(t0 + LEN / 2)) { for (const [x, y, t] of w.P) if (t > t0 - 12 && t < t1 + 12) plot.claim(x, t, 3.6, y - 2.6, y + 4.5); for (const [x, y, t] of w.feed) if (t > t0 - 12 && t < t1 + 12) plot.claim(x, t, 1.5, y - 1.5, y + 1.5); }
    for (let t = t0 - 4; t < t1 + 4; t += 2) { const f = flume(t), n = tram(t); if (f) { const y = railTop(t, f); plot.claim(centre(t), t, 1.3, y - 2.3, y + 2); } if (n) { if (LINE.line?.from !== n.from || LINE.is !== seed) { LINE.line = LINE.lay(n); LINE.is = seed; } const q = LINE.at(t); if (t > n.from - 4 && t < n.to + 4) plot.claim(q.x, t, 1.8, q.y - .6, q.y + 5); } }
    const streets = []; if (this.lattice) for (let q = Math.floor((t0 - 90) / CELL); q <= Math.floor((t1 + 90) / CELL) + 1; q++) for (let i = -1; i < 2; i++) for (let j = Math.floor((base(t1) - 260) / CELL); j <= Math.floor((base(t0) + 60) / CELL); j++) for (const b of this.lattice.cell(i, j, q).list) { const t = q * CELL - b.z, x = b.x + i * CELL - centre(t0), r = 83 * b.s; if (t > t0 - r - 5 && t < t1 + r + 5 && Math.abs(x) < 200 + r) streets.push([b, i * CELL, j * CELL, q * CELL]); }
    const housed = (x, t, y, tall) => streets.some(([b, X, Y, T]) => [.2, .5, .75, 1].some(f => within(b, x - X, y + tall * f - Y, T - t, .5)));
    const queue = [[], [], [], [], [], [], []], sort = (l, side) => { for (const o of l) { const m = roomOf(o); if (m && (!side || o.t > t0 - 26 && o.t < t1 + 26)) queue[m.rank].push([o, m, side]); else if (!m && !side) out.push({ ...o }); } }; sort(before, -1); sort(mine, 0); sort(after, 1);
    for (const l of queue) for (const [o, m, side] of l) if (side) claim(others, o, m); // nothing moves over into any of these
    for (const l of queue) {
      const crags = l[0]?.[1] === ROOM.crag; for (const [o, m, side] of l) if (side < 0 && !crags) claim(plot, o, m);
      const stay = []; for (const [o, m, side] of l) if (!side) {
        const sg = Math.sign(o.x - centre(o.t)) || 1, fixed = !m.rank || crags || o.t < t0 + 7 || o.t > t1 - 7; let at = null;
        for (const [a, d] of ELSEWHERE) { const dx = a * sg, moved = a || d; if (moved && (fixed || o.t + d < t0 + 7 || o.t + d > t1 - 7)) break; const y = moved ? o.y + height(o.x + dx, o.t + d) - height(o.x, o.t) : o.y; if (moved && (inMall(o.x + dx, o.t + d) || Math.abs(y - o.y) > 3 || lane(o.x + dx, o.t + d) > .02 || blocksFork(o, o.x + dx, o.t + d))) continue;
          if (circles(o, m, (x, t, r, lo, hi) => plot.free(x, t, r, lo, hi) && (!moved || others.free(x, t, r, lo, hi)), dx, d, y) && !(streets.length && housed(o.x + dx, o.t + d, y, m.tall * (o.sy ?? o.s)))) { at = [dx, d, y]; break; } }
        if (!at) continue; if (crags) stay.push([o, m]); else claim(plot, o, m, ...at); out.push({ ...o, x: o.x + at[0], t: o.t + at[1], y: at[2] });
      }
      for (const [o, m] of stay) claim(plot, o, m); for (const [o, m, side] of l) if (side > 0 || side && crags) claim(plot, o, m);
    }
    return out.filter(o => o.kind !== 'door' || hash2(Math.round(o.t), 53 + seed) < DOORS); // last of all, so that nothing moves into where the others would have been
  }
  stand(k) { // what would like to stand on this strip, the same every time it is asked
    const r = rng(k * 13 + 5 + seed * 7919), l = [], put = (kind, x, t, s, ry, sink = 0, rad = 0, lean = 0, sy = s) => { const y = height(x, t) - sink; l.push({ kind, x, y, t, s, ry, rad, lean, sy }); }, t0 = k * LEN;
    const steep = (x, t) => Math.hypot(height(x + 1, t) - height(x - 1, t), height(x, t + 1) - height(x, t - 1)) / 2;
    for (let i = 0; i < 210; i++) { const a = 11 + Math.pow(r(), 1.1) * 165, sg = r() < .5 ? -1 : 1, t = t0 + r() * LEN, x = centre(t) + sg * a, d = fbm(x / 70 + 9, t / 70, 2) + (a > 34 ? .24 : -.14) + (side(t) * sg < -.1 && a > 24 ? .12 : 0); if (d < .24 + r() * .26 || steep(x, t) > 1.1 || Math.abs(x - Math.round(x / CELL) * CELL) < 56) { r(); continue; } put('pine', x, t, r.range(.55, 1.35) * (a < 18 ? .75 : 1), r() * 6.28, .25, .45, r.range(-.05, .05)); }
    if (k > 1) { const w = rng(k * 17 + 3 + seed * 7919); if (w() < .16) { const a = 20 + w() * 50, t = t0 + w() * LEN, x = centre(t) + (w() < .5 ? -a : a); if (steep(x, t) < .7) put('door', x, t, 1.55, w.range(-.4, .4), .08); } }
    for (let i = 0; i < 15; i++) { const a = 7.5 + r() * r() * 75, t = t0 + r() * LEN, x = centre(t) + (r() < .5 ? -a : a), s = r() < .16 ? r.range(1.4, 3.2) : r.range(.18, .8); if (a - s * 1.3 > 6.5) { const ry = r() * 6.28; if (s > 1.3 ? i % 2 : i % 3 === 0) put('rock', x, t, s, ry, s * .32, s > 1.3 ? s * .95 : 0); } } // only a rock big enough to see coming stops you; you ride over the small ones
    for (let i = 0; i < 46; i++) { const a = 5 + r() * r() * 32, t = t0 + r() * LEN, x = centre(t) + (r() < .5 ? -a : a); if (noise(x / 9, t / 9) > -.15) put('twig', x, t, r.range(.7, 1.5), r() * 6.28); }
    const rc = rng(k * 29 + 11 + seed * 7919); // the cliffs, and now and then an outcrop on the edge of things
    for (const sg of [-1, 1]) for (let i = 0; i < 9; i++) { const t = t0 + (i + rc()) * LEN / 9, c = cliff(t, sg), sy = c.tall / 17 * rc.range(.85, 1.2), s = clamp(c.tall / 19, .5, 1.05) * rc.range(.8, 1.15), lean = rc.range(-.05, .03); if (c.tall < 4) continue; put('crag', centre(t) + sg * (c.a + .6), t, s, -heading(t) - sg * (Math.PI / 2 + rc.range(-.35, .35)), .8, 3.4, lean, sy); { const o = l[l.length - 1]; o.look = face(k * 9 + i, sg, o); } if (i % 2) put('crag', centre(t) + sg * (c.a + 7), t, s * .8, -heading(t) - sg * (Math.PI / 2 + rc.range(-.5, .5)), 1.5, 0, lean, sy * .62); if (i % 2) { const o = l[l.length - 1]; o.look = dress(o, sg, true); } }
    if (rc() < .14) { const sg = side(t0) > 0 ? -1 : 1, t = t0 + rc() * LEN, a = rc.range(24, 40), m = rc.int(2, 4); for (let i = 0; i < m; i++) { const s = rc.range(.5, .8); put('crag', centre(t) + sg * (a + rc.range(0, 7)), t + rc.range(-6, 6), s, rc() * 6.28, 1.2, 3.6, rc.range(-.12, .12), s * rc.range(.7, 1.15)); const o = l[l.length - 1]; o.look = dress(o, sg); } }
    { const g = gorgeAt(t0 + LEN / 2, LEN), t = g && g.from + GATE; if (g && t >= t0 && t < t0 + LEN) for (const s of [-1, 1]) for (const [u, e, z, h] of [[12.6, .4, .58, .34], [14.2, -3.2, .42, .22], [13.4, 3.6, .46, .27]]) { put('crag', wayX(t) + s * u, t + e, z, -wayTurn(t) - s * Math.PI / 2 + e * .2, .9, 3.4, 0, h); l[l.length - 1].own = 1; } } // what the arch over the way in stands on
    if (gorgeAt(t0) || gorgeAt(t0 + LEN)) { const w = rng(k * 61 + 3 + seed * 7919); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { // the walls of the gorge, which are cliffs on both sides of you
      const t = t0 + (i + w()) * LEN / 9, o = byway(t), lean = w.range(-.05, .03), turn = w.range(-.35, .35), big = w.range(.85, 1.2), v = w(); if (!o || o.open < .25) continue; const u = s * (foot(t, s) + 2.2), low = height(o.x + s * FLOOR, t), tall = height(o.x + s * 33, t) - low; if (tall < 5) continue;
      const sz = clamp(tall / 19, .55, 1.15) * big; put('crag', o.x + u, t, sz, -wayTurn(t) - s * (Math.PI / 2 + turn), 0, 3.4, lean, tall / 17 * (.82 + .25 * v)); let q = l[l.length - 1]; q.y = low - .6; q.own = 1; if (i % 2) { put('crag', o.x + s * (foot(t, s) + 10), t, sz * .8, -wayTurn(t) - s * (Math.PI / 2 - turn), 1.5, 0, lean, tall / 34); l[l.length - 1].own = 1; } } }
    if (k > 1) {
      const face = t => -heading(t), q = r(), t = t0 + r() * LEN * .5 + 8, sg = r() < .5 ? -1 : 1, near = a => centre(t) + sg * a;
      const kick = [-30, -15, -1, 20, 40, 60].some(d => kicker(t + d) > 0 || rail(t + d)) || kicker(Math.floor(t / KICK) * KICK + KICK / 2 - 1) > 0 && Math.abs(t % KICK - KICK / 2 - 45) < 75; // leave ramps, rails and landings clear
      const church = BIOMES[zoneOf(Math.floor(t0 / ZONE))].town !== 1 && r.chance(.6);
      if (q < .13 && !kick && church) { const n = r.chance(.5) ? r.int(3, 6) : 1; for (let i = 0; i < n; i++) { const tt = t + i * 6.5; put('gate', centre(tt), tt, 1.5, face(tt), .5); } }
      else if (q < .11 && !kick) { const n = r.chance(.4) ? r.int(3, 7) : 1; for (let i = 0; i < n; i++) { const tt = t + i * 3.4; put('torii', centre(tt), tt, 1.55, face(tt), .4); } }
      else if (q < .26) { const n = r.int(1, 5); for (let i = 0; i < n; i++) { const tt = t + r() * 14, x = centre(tt) + sg * r.range(8, 26); if (steep(x, tt) < .9) put('who' + [r.int(0, 3), 4][+(hash2(k * 7 + i, 41 + seed) < .3)], x, tt, r.range(.92, 1.06), r.chance(.6) ? r() * 6.28 : face(tt), .1, .35); } }
      else if (q < .36) put('vending', near(7.4), t, 1.1, face(t) - sg * .7, .08, .7); else if (q < .50) for (let i = 0; i < 4; i++) { const tt = t + i * 11; put('lamp', centre(tt) + sg * 6.6, tt, 1, face(tt) + (sg > 0 ? Math.PI : 0), .1, .15); }
      else if (q < .60) r() < .35 || put('door', near(r.range(6, 11)), t, 1.55, face(t) + r.range(-.3, .3), .05); else if (q < .66) put('phone', near(8.2), t, 1.1, face(t) - sg * .5, .05, .7); else if (q < .71) { const n = r.int(3, 9); for (let i = 0; i < n; i++) put('chair', near(9 + (i % 3) * 1.1), t + (i / 3 | 0) * 1.2, 1, face(t) + Math.PI, .08, .3); }
      if (r() < .30) { const s = r() < .5 ? -1 : 1, tt = t0 + LEN * .8; put('post', centre(tt) + s * 7.2, tt, 1.25, face(tt) - s * .3, .05, .3); l[l.length - 1].line = r.int(0, LINES.length - 1); }
    }
    if (k > 1) { const w = rng(k * 41 + 7 + seed * 7919); if (w() < .62) { const n = w.int(1, 3), sg = w() < .5 ? -1 : 1, a = w.range(8.2, 11), t = t0 + w() * LEN * .7; for (let i = 0; i < n; i++) { const tt = t + i * 9, x = centre(tt) + sg * (a + i * .8); if (steep(x, tt) < .8 && !l.some(o => o.kind !== 'twig' && Math.abs(o.t - tt) < 2.5 && Math.abs(o.x - x) < 2.5)) put('neon' + w.int(0, 3), x, tt, w.range(1, 1.35), -heading(tt) - sg * .35, .1, .2); } } }
    if (k > 2) for (const o of floods(k)) if (steep(o.x, o.t) < 1.2) { put('flood', o.x, o.t, 1, o.ry, .25, .55); l[l.length - 1].at = o.at; } // stadium lights
    { // a long way off over the drop: a library, a warehouse or white rooms, grown out of themselves (halls.js), the open end towards you
      const w = rng(k * 53 + 19 + seed * 7919), cell = Math.floor(t0 / CELL), at = cell * CELL + 400; if (at >= t0 && at < t0 + LEN && k > 3 && rooms(cell)) { const z = zoneOf(Math.floor(t0 / ZONE)), kind = ['library', 'store', 'room'][(BIOMES[z].town + (w() < .4 ? w.int(1, 2) : 0)) % 3], { x, turn: ry } = hallAt(cell), c = Math.cos(ry), n = Math.sin(ry), S = HALL.s, put = (kind, X, Y, Z, s) => l.push({ kind, x: x + (X * c + Z * n) * S, t: at - (Z * c - X * n) * S, y: base(at) + 34 + Y * S, s: s * S, ry, rad: 0, lean: 0, far: 1 }); put(kind, 0, 0, 0, 1); for (const [X, Y, Z, s, i] of HALL.cogs) put(`cog${i}${kind}`, X, Y, Z, s); }
    }
    // rails and boxes, in lengths of about four metres. Each goes from exactly where the last one stopped: to says how far its far end is from its near one, x y t is half way
    { const seen = new Set(); for (let t = t0; t <= t0 + LEN; t += 4) for (const q of rails(t)) { const kind = q.box ? 'box' : 'rail', id = kind + q.from; if (q.tube || seen.has(id)) continue; seen.add(id); const n = Math.round((q.to - q.from) / 4), L = (q.to - q.from) / n;
      for (let i = 0; i < n; i++) { const a = q.from + i * L, b = a + L, t = (a + b) / 2; if (t < t0 || t >= t0 + LEN) continue; const ya = railTop(a, q), yb = railTop(b - 1e-6, q); l.push({ kind, x: (centre(a) + centre(b)) / 2 + q.off, y: (ya + yb) / 2, t, s: 1, ry: -heading(t), rad: 0, lean: 0, to: [centre(b) - centre(a), yb - ya, L] }); } } }
    for (let i = 0; i < LEN / 4; i++) { const t = t0 + i * 4 + 2, q = flume(t); if (!q) continue; const n = Math.floor((t - q.from) / 4), a = q.k * 7 % 3, seg = u => ({ x: centre(u) + q.off, y: railTop(u, q), t: u, s: 1, ry: -heading(u), rad: 0, lean: Math.atan((railTop(u + 1, q) - railTop(u - 1, q)) / 2) }); // a slide, over the path
      l.push({ kind: 'flume' + (n % 5 === 2 ? [1, 0, 3][a] : [0, 2, 0][a]), ...seg(t) }); if (!flume(t - 4)) l.push({ kind: 'mouth', ...seg(t - 2.1) }); if (!flume(t + 4)) l.push({ kind: 'mouth', ...seg(t + 2.1) }); }
    { // flags for what there is to ride beside the run, and nothing in the way of it
      const f = [t0, t0 + LEN - 1].map(extra).find(o => o && o.t >= t0 && o.t < t0 + LEN); for (let i = l.length - 1; i >= 0; i--) if (!/^(rail|box|flume|mouth|gate|torii)/.test(l[i].kind) && !l[i].far && (lane(l[i].x, l[i].t) > .02 || blocksFork(l[i]))) l.splice(i, 1);
      if (f) { const mark = (kind, d, q, s = 1, more = {}) => { const t = f.t + q, x = centre(t) + f.off + d; l.push({ kind, x, y: height(x, t), t, s, ry: -heading(t), rad: 0, lean: 0, ...more }); }, W = LANE + 1.55, pair = q => { mark('flag0', -W, q, 1.45, { rad: .12 }); mark('flag1', W, q, 1.45, { rad: .12 }); };
        if (f.kind === 'kick') { pair(-.4); pair(-14); } else if (f.kind === 'rolls') { pair(-16); pair(-1); pair(14); } else if (f.kind === 'box') pair(-15); else for (const q of [-15, -7.5, 0, 7.5, 15]) mark(q % 15 ? 'flag1' : 'flag0', f.sg * W, q, 1.5, { rad: .12 }); } }
    // A few pennants on just the outside of the split. Leave the
    // crossover open so you can change your mind halfway through the turn.
    for (let t = t0; t < t0 + LEN; t += 12) {
      const f = forkSnow(t);
      if (f && (f.q === 36 || f.q === 48 || f.q === 72 || f.q === 288 || f.q === 312)) {
        put(f.sg > 0 ? 'flag1' : 'flag0', f.x + f.sg * 5.8, t, 1.2, -heading(t), 0, .12);
      }
    }
    for (let i = l.length - 1; i >= 0; i--) { const o = l[i], q = tram(o.t), d = centre(o.t) - o.x; if (q && !o.far && d > 0 && (o.t > q.from - 9 && o.t < q.to + 9 && Math.abs(d - siding(q, o.t)) < 2.6 + Math.max(o.rad || 0, .3) * o.s || o.kind === 'flood' && d < 60 && o.t > q.up - 150 && o.t < q.down + 150 || (o.kind === 'post' || o.kind.startsWith('neon')) && [q.up - 122, q.far - 8].some(t => Math.abs(o.t - t) < 26) || [q.up, q.from, q.to, q.down].some(t => Math.abs(o.t - t) < 9 && Math.abs(d - aside(q, t)) < 10 + Math.max(o.rad || 0, .3) * o.s))) l.splice(i, 1); } // off the railway line, and out of the mouths of its tunnels
    for (const e of [0, LEN - .1]) { const q = tram(t0 + e); if (q) for (const [t, turn, i] of [[q.up, 0, 1], [q.from, Math.PI, 0], [q.to, 0, 0], [q.down, Math.PI, 1]]) if (t >= t0 && t < t0 + LEN && !l.some(o => /^portal/.test(o.kind) && o.t === t)) { const x = centre(t) - aside(q, t); l.push({ kind: 'portal' + i, x, y: hill(x, t), t, s: 1, ry: turn, rad: 0, lean: 0 }); } } // the mouths of the railway's tunnels (ride.js knows what is solid about them)
    { const c = crossing(t0 + LEN / 2, LEN); if (c) { const x0 = centre(c.t); for (let i = l.length - 1; i >= 0; i--) { const o = l[i], d = o.t - c.t, a = Math.abs(o.x - x0); if (!o.far && (Math.abs(d) < 14 && a < MOUTH + 24 || a < 9 && d > -30 && d < 14 && /^(gate|torii|post|neon)/.test(o.kind))) l.splice(i, 1); } // nothing on it, or on what it comes out of, and nothing to hide the bar
      if (c.t >= t0 && c.t < t0 + LEN) for (const s of [-1, 1]) l.push({ kind: 'portal0', x: x0 + s * MOUTH, y: base(c.t), t: c.t, s: .55, ry: -s * Math.PI / 2, rad: 0, lean: 0 }); } }
    { const g = ledgeAt(t0) || ledgeAt(t0 + LEN); if (g) { const w = rng(k * 67 + 5 + seed * 7919), kind = wears(g); for (let i = 0; i < 9; i++) { // what the ledge stands on: one kind of cliff from end to end, a piece to every two crags, as the others are (cliffs.js)
      const two = i >> 1 << 1, t = t0 + (i + .5) * LEN / 9, r = byway(t); if (!r || -r.v < 3.5) continue; const at = T => { const q = byway(T); return q ? q.o - brink(T) - DROP : 1e9; }, a = Math.min(at(t), at(t - 3.6), at(t + 3.6)), x = centre(t) + g.sg * (a + .6), low = Math.min(height(x - g.sg, t - 4.6), height(x - g.sg, t), height(x - g.sg, t + 4.6)) - .4, tall = height(r.x - g.sg * 5.6, t) - low; if (tall < 4) continue;
      const v = w.int(0, 2), mid = t + (i === 8 ? 0 : LEN / 18), top = Math.min(...[-7, -3.5, 0, 3.5, 7].map(d => { const q = byway(mid + d); return q ? height(q.x - g.sg * 6, mid + d) : 1e9; })); put('crag', x, t, clamp(tall / 19, .5, 1.02), -heading(t) - g.sg * Math.PI / 2, 0, 3.4, 0, tall / 17); const o = l[l.length - 1]; o.y = low; o.own = 1; { const h = heading(t); o.away = [-g.sg * Math.cos(h), g.sg * Math.sin(h)]; } o.look = i === two || i === 8 ? { kind, v, x, t: mid, y: low, s: 1.0 + .1 * w(), sy: Math.max(.15, (top - .5 - low) / TOPS[kind][v]), ry: -Math.atan((centre(t + 5) + g.sg * at(t + 5) - centre(t - 5) - g.sg * at(t - 5)) / 10 || 0) - g.sg * Math.PI / 2, lean: 0, tint: .45 * w() } : null; }
      for (const [q, u, wide, deep, h] of stones()) { const t = g.from + q, r = t >= t0 && t < t0 + LEN && byway(t); if (!r) continue; const a = -wayTurn(t); l.push({ kind: 'crag', look: null, own: 1, x: r.x + g.sg * u * Math.cos(a), y: height(r.x + g.sg * u * Math.cos(a), t) - 1, t: t + g.sg * u * Math.sin(a), s: 1, sy: 1, ry: a - Math.PI / 2, rad: 2, lean: 0, shape: [wide, deep, .1, h + 1] }); } } } // and the walls and the tower up there, which ledge.js draws
    { const g = wayAt(t0 + LEN / 2, 130); if (g) for (let i = l.length - 1; i >= 0; i--) { const o = l[i], q = o.t - g.from, a = (o.x - centre(o.t)) * g.sg; if (!o.own && !o.far && q > -80 && q < -12 && a > 4.5 && a < 16 && !/^(rail|box|flume|mouth|rock|twig|who|chair)/.test(o.kind)) l.splice(i, 1); } } // nothing in front of the board at the turning
    if (ledgeAt(t0 + LEN / 2, LEN)) for (let i = l.length - 1; i >= 0; i--) { const o = l[i], r = byway(o.t); if (r?.high && !o.own && !o.far && r.o > 8 && !/^(rail|box|flume|mouth)/.test(o.kind)) { const u = (o.x - r.x) * r.sg, up = -r.v > 2; if (u > (up ? -LEDGE.EDGE - DROP - 5 : -8) && u < (o.kind === 'twig' ? 8 : Math.abs(r.q - LEDGE.TOWER) < 14 ? 34 : 13)) l.splice(i, 1); } }
    if (gorgeAt(t0 + LEN / 2, LEN)) for (let i = l.length - 1; i >= 0; i--) { const o = l[i], r = byway(o.t); if (r && !r.high && !o.own && !o.far && r.o > 8 && !/^(rail|box|flume|mouth)/.test(o.kind)) { const a = Math.abs(o.x - r.x); if (a < (o.kind === 'twig' ? 8 : 9 + (FLOOR + 5) * r.open)) l.splice(i, 1); } } // and its floor is left clear
    if (formAt(t0) || formAt(t0 + LEN)) for (let i = l.length - 1; i >= 0; i--) { const o = l[i]; if (!o.own && !o.far && !/^(rail|box|flume|mouth|portal)/.test(o.kind) && open_(o.x, o.t, o.kind === 'twig' ? -8 : Math.max(o.rad || 0, .4) * o.s)) l.splice(i, 1); } // what the snow makes of itself is left clear (forms.js)
    for (const f of [formAt(t0), formAt(t0 + LEN - 1)]) if (f?.kind === 'field') { const w = rng(k * 71 + 9 + seed * 7919); for (let i = 0; i < 74; i++) { const t = t0 + w() * LEN, sg = i & 1 ? 1 : -1, a = 119 + 46 * w() ** 1.3, x = centre(t) + sg * a, s = w.range(.7, 1.45), ry = w() * 6.28; if (wide(t) > .25 && noise(x / 30, t / 34) > -.35 && steep(x, t) < 1.1 && Math.abs(x - Math.round(x / CELL) * CELL) > 50) put('pine', x, t, s, ry, .25, .45, w.range(-.05, .05)); } break; } // the edge of the wood, a long way off on either side
    { const f = formAt(t0 + LEN / 2, LEN), t = f?.kind === 'field' && f.from + f.long * (.58 + .2 * f.h); if (t && t >= t0 && t < t0 + LEN) { const sg = f.phase > 3.14 ? 1 : -1, one = ['lamp', 'phone', 'pine', 'lamp', 'door'][Math.floor(f.h * 997) % 5], x = centre(t) + sg * (15 + 16 * f.h); put(one, x, t, one === 'pine' ? 1.5 : one === 'door' ? 1.55 : 1.1, one === 'lamp' ? -heading(t) + (sg > 0 ? Math.PI : 0) : -heading(t) - sg * .5, .1, one === 'lamp' ? .15 : .45); } } // but one thing stands out in the middle of a field, all on its own
    if (plazaAt(t0 + LEN / 2, APPROACH + LEN)) return l.filter(o => o.far || !inMall(o.x, o.t));
    if (streetAt(t0 + LEN / 2, 60)) return l.filter(o => { const a = Math.abs(o.x - centre(o.t)), n = streetAt(o.t, 14); return !n || /^rail/.test(o.kind) || /^portal/.test(o.kind) || a > 24 + (o.far ? 40 : o.s * 2); }); // a street with nothing standing in it
    if (nave(t0 + LEN / 2)) return l.filter(o => { const n = nave(o.t), a = Math.abs(o.x - centre(o.t)); return !n || o.kind === 'rail' && !(n.alley && o.t > n.from && o.t < n.to) || a > 30 + (o.far ? 40 : o.s * 2) || o.t < n.from - (a < 9 ? 60 : 34) || o.t > n.to + (a < 9 ? 70 : 34); }); // nothing grows in a cathedral, or stands in its doorway
    return l;
  }
  // every door leads to some other door, which wasn't there until you opened the first (doors.js)
  between(a, b) { const l = []; for (let k = Math.floor(a / LEN) - 1; k <= Math.floor(b / LEN); k++) l.push(...this.things(k)); return l.filter(o => o.t > a - 2 && o.t < b + 2); }
  door(t, sights = []) { const o = chooseDoor(t, sights, (a, b) => this.between(a, b), this.last ??= {}); if (o) { const k = Math.floor(o.t / LEN); this.extra = { k, o, seed }; const c = this.chunks.get(k); if (c) c.things.push(o); } return o; }
  // made a little at a time: a millisecond or so of the next strip each frame, so no single frame has to wait for it
  *make(k, lod) { let c = this.chunks.get(k); const things = c ? c.things : this.things(k); yield; const g = yield* strip(k, lod); yield; g.computeBoundingSphere(); const fresh = !c; if (fresh) { c = { mesh: this.skin(), things }; this.chunks.set(k, c); this.laid = -1e9; } else { if (c.old) this.shed(c); if (this.quick) c.mesh.geometry.dispose(); else { c.old = c.mesh; c.mesh = this.skin(); } } c.lod = lod; c.mesh.geometry = g; c.mesh.show.set(0, 1); c.t = this.quick ? 1 : 0; }
  // the same hill, finer or coarser, takes over a few grains at a time
  skin() { const m = new THREE.Mesh(undefined, this.mat), u = this.mat.uniforms.uShow.value; m.show = new THREE.Vector2(0, 1); m.onBeforeRender = () => { if (!u.equals(m.show)) { u.copy(m.show); this.mat.uniformsNeedUpdate = true; } }; this.group.add(m); return m; }
  shed(c) { this.group.remove(c.old); c.old.geometry.dispose(); c.old = null; }
  fade(dt) { for (const c of this.chunks.values()) if (c.t < 1) { c.t = Math.min(1, c.t + dt / .7); c.mesh.show.set(0, c.t); if (c.old) { c.old.show.set(c.t, 1); if (c.t >= 1) this.shed(c); } } }
  // one call a frame. A budget of 1 is that slow drip; more than 1 makes that many strips on the spot
  update(tt, off, budget, reach) {
    const k0 = Math.floor(tt / LEN), want = []; for (let k = k0 - 3; k <= k0 + Math.ceil(reach / LEN); k++) { const d = Math.max(0, k * LEN - tt), lod = d < 130 ? 0 : d < 430 ? 1 : 2, c = this.chunks.get(k); if (!c || c.lod > lod) want.push([c ? d + 150 : d, k, lod]); }
    want.sort((a, b) => a[0] - b[0]); const spot = budget !== 1; this.quick = spot; if (spot) this.job = null;
    if (spot) for (const [, k, lod] of want.slice(0, budget)) for (const _ of this.make(k, lod));
    let gone = null; for (const [k, c] of this.chunks) { if (k < k0 - 4 || k > k0 + 60) gone = k; else { c.mesh.position.set(-off.x, -off.y, -k * LEN - off.z); c.old?.position.copy(c.mesh.position); } } if (gone !== null) { const c = this.chunks.get(gone); if (c.old) this.shed(c); this.group.remove(c.mesh); c.mesh.geometry.dispose(); this.chunks.delete(gone); }
    if (Math.abs(tt - (this.laid ?? -1e9)) > 12 || this.offz !== off.z || this.offy !== off.y) { this.laid = tt; this.offz = off.z; this.offy = off.y; this.lay(tt, off); }
    else if (!spot && want.length) { if (!this.job || !want.some(w => w[1] === this.job.k && w[2] === this.job.lod)) this.job = { k: want[0][1], lod: want[0][2], it: this.make(want[0][1], want[0][2]) }; const end = performance.now() + (want[0][0] < 260 ? 4 : 1.2); do { if (this.job.it.next().done) { this.job = null; break; } } while (performance.now() < end); }
    if (U.uNight.value > .01) this.shine(tt, off);
    return want.length;
  }
  shine(tt, off) { // the four nearest lights, coming up as you get near them so that none ever switches on in front of you
    const l = this.glows.map(g => [g, (g.of ? Floods.lit(g.of, U.uNight.value) : 1) * Math.min(1, Math.max(0, ((g.wide ? 190 : 95) - (g.t - tt)) / (g.wide ? 90 : 35))) * Math.min(1, Math.max(0, (g.t - tt + 28) / 14))]).filter(g => g[1] > 0).sort((a, b) => Math.abs(a[0].t - tt - 8) - Math.abs(b[0].t - tt - 8)), edge = l[4] ? Math.abs(l[4][0].t - tt - 8) : 1e9;
    for (let i = 0; i < 4; i++) { const g = l[i]; if (!g) { U.uGlowP.value[i].w = 0; continue; } U.uGlowP.value[i].set(g[0].x - off.x, g[0].y - off.y, -g[0].t - off.z, g[1] * g[0].w * U.uNight.value * Math.min(1, (edge - Math.abs(g[0].t - tt - 8)) / 6) * 1.6); U.uGlowC.value[i].copy(g[0].c); U.uGlowR.value[i] = g[0].wide || 1; }
  }
  lay(tt, off) {
    const n = {}, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), put = (set, o, lo = 0, hi = 1650) => { const i = set.fill_ || 0; if (i >= set.instanceMatrix.count) return; m.compose(p.set(o.x - off.x, o.y - off.y, -o.t - off.z), q.setFromEuler(e.set(o.lean || 0, o.ry, 0)), s.set(o.s, o.sy ?? o.s, o.flat ? 1 : o.s)); if (o.to) m.set(1, 0, -o.to[0] / 4, p.x, 0, 1, -o.to[1] / 4, p.y, 0, 0, o.to[2] / 4, p.z, 0, 0, 0, 1); /* cut square to the hill at both ends, so that two of them always meet */ m.elements[3] = lo; m.elements[7] = hi; m.elements[11] = o.tint || 0; set.setMatrixAt(i, m); set.fill_ = i + 1; };
    const all = this.sown ??= [...Object.values(this.sets), ...this.boards]; this.all ??= [...all, ...this.debris.all]; for (const a of all) a.fill_ = 0; this.hit.length = this.arches.length = this.glows.length = this.lit.length = this.floods.length = 0;
    const past = !!byway(tt) && !byway(tt).high && byway(tt).q > 190 && !within_(this.eyeX ?? centre(tt), tt); // going by the gorge, and not down in it: its walls are hardly to be seen from there
    const drawn = new Set(); for (const c of this.chunks.values()) for (const o of c.things) { if (o.gone) continue;
      const d = o.t - tt, D = Math.hypot(d, o.x - (this.eyeX ?? centre(tt)), o.y - (this.eyeY ?? o.y));
      const both = (near, far, at, hi) => { if (D < at + 18) put(near, o, 0, at); if (D > at * .86 - 18) put(far, o, at, hi); }; // one dissolves into the other between .86 of the way there and there
      if (o.kind === 'pine') both(this.sets[o.ry > 3 ? 'pine0' : 'pine1'], this.sets.pineFar, 112); else if (o.kind === 'rock') { if (D < 440 || o.s > 1.3) put(this.sets[o.ry > 3 ? 'rock0' : 'rock1'], o, 0, o.s > 1.3 ? 1400 : 420); } else if (o.kind === 'crag') { const L = o.look; if (L) { if (L.id !== undefined) { if (drawn.has(L.id)) continue; drawn.add(L.id); } if (D < 198) put(this.sets[L.kind + L.v], L, 0, 180); if (D > 137) put(this.sets[L.kind + 'Far' + L.v], L, 180); if (d < 190 && L.glow) this.glows.push(L.glow); } else if (L !== null) { const n = (o.ry * 50 & 0xffff) % 3; both(this.sets['crag' + n], this.sets['cragFar' + n], !o.own ? 180 : past ? 1 : 84); } } else if (o.kind === 'flood') { if (D < 1660) { put(this.sets.flood, o, 0, 1640); this.floods.push(o); const X = o.x + Math.cos(o.ry) * 13, T = o.t + Math.sin(o.ry) * 13; if (d < 300) this.glows.push({ x: X, y: height(X, T) + 5.5, t: T, c: this.white ??= new THREE.Color(...WHITE_), w: .30, wide: 22, of: o }); } } else if (o.kind === 'twig') { if (D < 122) put(this.sets.twig, o, 0, 110); } else if (o.far || /^portal/.test(o.kind)) { if (D < 1500) put(this.sets[o.kind], o, 0, 1480); } else if (D < 760) { put(this.sets[o.kind], o, 0, 740); if (o.kind === 'post') put(this.boards[o.line], o, 0, 740); const neon = /^neon/.test(o.kind); if (neon) put(this.sets['tube' + o.kind[4]], o, 0, 740); if (d < 440 && (neon || o.kind === 'lamp' || o.kind === 'vending')) { const l = { x: o.x + (o.kind === 'lamp' ? Math.cos(o.ry) * .8 : 0), y: o.y + (neon ? 2.4 : o.kind === 'lamp' ? 4 : 1.3), y0: o.y, t: o.t, c: neon ? this.glowC[o.kind[4]] : o.kind === 'lamp' ? LAMP : COLD, w: o.kind === 'vending' ? .5 : 1 }; this.lit.push(l); if (d < 140) this.glows.push(l); } }
      if (o.kind === 'lamp' && D < 280 && U.uNight.value > .05) put(this.sets.beam, { ...o, x: o.x + Math.cos(o.ry) * .8 * (o.s || 1), t: o.t + Math.sin(o.ry) * .8, y: o.y + 4 * (o.s || 1), ry: 0, s: 2.6, sy: 4.4 }, 0, 260);
      if (o.kind === 'flood' && d > -20 && d < 90) this.hit.push(o);
      if (o.kind === 'post') { if (d > -20 && d < 90) { this.arches.push(o); for (const x of [-1, 1]) this.hit.push({ x: o.x + Math.cos(o.ry) * o.s * .8 * x, t: o.t + Math.sin(o.ry) * o.s * .8 * x, y: o.y, s: o.s, ry: o.ry, rad: .1, kind: 'stake', of: o }); this.hit.push({ x: o.x, t: o.t, y: o.y + 1.56 * o.s, s: o.s, ry: o.ry, rad: 1, kind: 'plank', of: o }); } } else if (o.rad && d > -20 && d < 90) this.hit.push(o);
      if ((o.kind === 'gate' || o.kind === 'torii' || o.kind === 'door') && d > -20 && d < 90) this.arches.push(o);
      if (o.kind === 'gate' && d > -20 && d < 90) for (const x of [-1, 1]) this.hit.push({ x: o.x + Math.cos(o.ry) * 7.5 * x, t: o.t + Math.sin(o.ry) * 7.5 * x, y: o.y, s: 1, ry: o.ry, rad: 1.5, kind: 'gate', of: o });
      if (o.kind === 'torii' && d > -20 && d < 90) for (const x of [-1, 1]) this.hit.push({ x: o.x + Math.cos(o.ry) * 4.5 * x, t: o.t + Math.sin(o.ry) * 4.5 * x, y: o.y, s: 1, rad: .3, kind: 'torii', of: o });
    }
    for (const a of all) { a.count = a.fill_; a.visible = a.count > 0; if (a.count) { a.instanceMatrix.clearUpdateRanges(); a.instanceMatrix.addUpdateRange(0, a.count * 16); a.instanceMatrix.needsUpdate = true; } }
  }
}
