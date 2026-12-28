// What the water slides look like (where they go is in ways.js): a closed pipe from the park or the mill as far as the run, and
// after it an open chute with water in the bottom, made in lengths, a bit each frame, long before you get there
import * as THREE from './three.module.min.js';
import { merge, paint, rng } from './util.js';
import { seed, PIPE } from './path.js';
import { CUP, STEP } from './ways.js';
import { solidMaterial, waterMaterial } from './shaders.js';

const SEE = 1480, RUN = 48, CREAM = [.86, .80, .60], SAGE = [.26, .62, .52], CORAL = [.88, .30, .22], PINK = [.88, .50, .54], WHITE = [.84, .86, .82], STEEL = [.50, .54, .53], WARM = [1, .72, .36], MINT = [.35, 1, .72], BLUE = [.22, .50, .74], YELLOW = [.94, .72, .22];
const OAK = [.50, .31, .18], PALE = [.80, .61, .40], IRON = [.17, .17, .19], TEAL = [.13, .40, .40]; // the ones from the mill are boards and iron, like the rest of it
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), plain = g => { g.deleteAttribute('uv'); return g; };
const bar = (l, a, b, r, c, e = .5, n = 5) => { const d = b.clone().sub(a), h = d.length(); l.push(plain(paint(new THREE.CylinderGeometry(r, r, h, n, 1, true), c, e, new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.divideScalar(h))).setPosition(a.clone().addScaledVector(d, h / 2))))); };

// frames along it: p the place, X to the right of it, U up out of it, T the way it runs
const frame = (P, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], T = V(b[0] - a[0], b[1] - a[1], -(b[2] - a[2])).normalize(), X = V().crossVectors(T, UP).normalize(); return { p: V(P[i][0], P[i][1], -P[i][2]), T, X, U: V().crossVectors(X, T) }; };
function skin(F, ring, col, way = 1) { // ring: [across, up, roughness or glow], drawn along the frames. way: which side of it is out
  const P = [], N = [], C = [], I = [], m = ring.length; F.forEach((f, i) => ring.forEach(([x, y, e], j) => { const a = ring[Math.max(0, j - 1)], b = ring[Math.min(m - 1, j + 1)], nx = (a[1] - b[1]) * way, ny = (b[0] - a[0]) * way, l = Math.hypot(nx, ny) || 1; P.push(f.p.x + f.X.x * x + f.U.x * y, f.p.y + f.X.y * x + f.U.y * y, f.p.z + f.X.z * x + f.U.z * y); N.push((f.X.x * nx + f.U.x * ny) / l, (f.X.y * nx + f.U.y * ny) / l, (f.X.z * nx + f.U.z * ny) / l); C.push(...col(i, j), e); }));
  for (let i = 0; i < F.length - 1; i++) for (let j = 0; j < m - 1; j++) { const o = i * m + j; way > 0 ? I.push(o, o + 1, o + m + 1, o, o + m + 1, o + m) : I.push(o, o + m + 1, o + 1, o, o + m, o + m + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); return g;
}
const arc = (r, a0, a1, n, e, lift) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.sin(a) * r, lift - Math.cos(a) * r, e]; });

function trough(w, i0, i1) { // an open length of it. Everything is measured from its first point
  const P = w.P.slice(i0, i1 + 1), F = []; for (let i = i0; i <= i1; i++) F.push(frame(w.P, i)); const o = F[0].p.clone(); for (const f of F) f.p.sub(o); const l = [], mill = w.kind === 'mill', r = rng(w.k * 31 + i0 + seed * 101), A = .80, LIP = CUP * (1 - Math.cos(A)), OUT = CUP * Math.sin(A), tone = mill ? [PALE, OAK, PALE, [.66, .46, .28]] : [[CREAM, SAGE, CREAM, CORAL], [CREAM, BLUE, WHITE, YELLOW], [CREAM, PINK, WHITE, SAGE]][w.k % 3];
  const piece = i => tone[Math.floor((i + i0) / 6) % 4], shade = Array.from({ length: 64 }, () => .82 + .3 * r()), inner = arc(CUP + .02, -A, A, 16, .14, CUP), outer = arc(CUP + .17, -A, A, 12, .5, CUP);
  l.push(skin(F, inner, (i, j) => piece(i).map(v => v * (mill ? shade[j * 3 % 64] : j === 3 || j === 13 ? .62 : 1)), 1), skin(F, outer, i => piece(i).map(v => v * .66), -1));
  for (const s of [-1, 1]) { const x = Math.sin(A) * (CUP + .1) * s, y = CUP - Math.cos(A) * (CUP + .1), lip = Array.from({ length: 7 }, (_, j) => { const a = j / 6 * 6.2832; return [x + Math.cos(a) * .15, y + Math.sin(a) * .15, .4]; }); l.push(skin(F, lip, () => mill ? IRON : WHITE, -1)); }
  F.forEach((f, i) => { const k = i + i0, on = (x, y) => f.p.clone().addScaledVector(f.X, x).addScaledVector(f.U, y), glow = [WARM, MINT, [1, .42, .52]][Math.floor(k / 4) % 3]; if (i === F.length - 1 && i1 < w.P.length - 1) return;
    if (k % 6 === 0) { const hoop = arc(CUP + .30, -A - .06, A + .06, 12, .45, CUP); for (let j = 0; j < 12; j++) bar(l, on(hoop[j][0], hoop[j][1]), on(hoop[j + 1][0], hoop[j + 1][1]), .11, mill ? IRON : STEEL, .4, 5); } // where one piece is bolted to the next
    if (k % 2 === 0) for (const s of [-1, 1]) { const x = Math.sin(A) * (CUP + .28) * s, y = LIP; bar(l, on(x, y - .1), on(x + s * .12, y + .42), .05, WHITE, .4, 4); if (k % 4 === (s > 0 ? 0 : 2)) l.push(plain(paint(new THREE.IcosahedronGeometry(.13, 1), glow, 3.4, new THREE.Matrix4().setPosition(on(x + s * .12, y + .50))))); }
    if (k % 24 === 12) { const a = n => { const q = (n / 10 * 2 - 1) * Math.PI / 2; return on(Math.sin(q) * (OUT + .3), LIP - .2 + Math.cos(q) * 4.3); }; for (let j = 0; j < 10; j++) { bar(l, a(j), a(j + 1), .13, mill ? OAK : tone[3], .45, 6); if (j) { const p = a(j).add(V(0, -.24, 0)); l.push(plain(paint(new THREE.IcosahedronGeometry(.15, 1), j % 2 ? WARM : glow, 3.6, new THREE.Matrix4().setPosition(p)))); } } } // an arch of lights to go under
    if (k % 24 === 0) { const c = on(0, 4.8), n = 9; for (const s of [-1, 1]) bar(l, on(s * 3.05, LIP - .4), on(s * 3.05, 5.2), .09, mill ? OAK : WHITE, .4, 5); for (let j = 0; j < n; j++) { const u = j / (n - 1) * 2 - 1, y = 5.1 - .5 * (1 - u * u), p = on(u * 3.05, y - .26); if (j) bar(l, on((u - 2 / (n - 1)) * 3.05, 5.1 - .5 * (1 - (u - 2 / (n - 1)) ** 2)), on(u * 3.05, y), .025, IRON, .4, 3); l.push(plain(paint(new THREE.BoxGeometry(.42, .5, .02), [CORAL, YELLOW, SAGE, WHITE, TEAL][(j + k) % 5], .8, new THREE.Matrix4().makeRotationZ(r() * .3 - .15).setPosition(p)))); } } // and a string of flags
  });
  const wet = skin(F, arc(CUP - .07, -.44, .44, 8, 1, CUP), () => [0, 0, 0], 1), C = wet.attributes.color; for (let i = 0; i < F.length; i++) for (let j = 0; j < 9; j++) { const u = j / 4 - 1; C.setXYZW(i * 9 + j, u * 1.7 + w.k, (i0 + i) * STEP / 11, .34 + .2 * u * u, 1 - .8 * u ** 4); }
  return { o, solid: merge(l), wet };
}
function closed(P, i0, i1, k) { // and of the pipe
  const F = []; for (let i = i0; i <= i1; i++) F.push(frame(P, i)); const o = F[0].p.clone(); for (const f of F) f.p.sub(o); const l = [], tone = [[CREAM, SAGE], [CREAM, CORAL], [WHITE, BLUE]][k % 3], ring = R => Array.from({ length: 19 }, (_, j) => { const a = j / 18 * 6.2832; return [Math.cos(a) * R, Math.sin(a) * R, .3]; });
  l.push(skin(F, ring(PIPE), i => tone[+(Math.floor((i + i0) / 3) % 5 === 2)], -1), skin(F, ring(PIPE - .06), () => [.5, .5, .42], 1)); F.forEach((f, i) => { if ((i + i0) % 3) return; const g = new THREE.TorusGeometry(PIPE + .06, .10, 5, 18); l.push(plain(paint(g, WHITE, .35, new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), f.T)).setPosition(f.p)))); if ((i + i0) % 6 === 0) for (const s of [-1, 1]) l.push(plain(paint(new THREE.IcosahedronGeometry(.14, 1), (i + i0) % 12 ? MINT : WARM, 3.4, new THREE.Matrix4().setPosition(f.p.clone().addScaledVector(f.X, s * (PIPE + .22)))))); });
  return { o, solid: merge(l) };
}

export class Chutes {
  constructor(group, ways) { this.ways = ways; this.group = new THREE.Group(); group.add(this.group); this.mat = solidMaterial({ far: SEE }); this.water = waterMaterial('STREAM', SEE); this.made = new Map(); }
  *make(w, set) {
    const mesh = (g, o, m, order = 0) => { g.computeBoundingSphere(); const q = new THREE.Mesh(g, m); q.renderOrder = order; q.matrixAutoUpdate = false; q.at = o; this.group.add(q); set.list.push(q); this.lay(q); };
    const lengths = (n, f) => { const l = []; for (let i = 0; i < n - 1; i += RUN / STEP) l.push([i, Math.min(n - 1, i + RUN / STEP)]); return l; };
    for (const [a, b] of lengths(w.P.length)) { const g = trough(w, a, b); mesh(g.solid, g.o, this.mat); mesh(g.wet, g.o, this.water, 2); yield; } for (const [a, b] of lengths(w.feed.length)) { const g = closed(w.feed, a, b, w.k); mesh(g.solid, g.o, this.mat); yield; }
  }
  lay(q) { const o = this.off || { x: 0, y: 0, z: 0 }; q.matrix.makeTranslation(q.at.x - o.x, q.at.y - o.y, q.at.z - o.z); q.matrixWorldNeedsUpdate = true; }
  update(S, off, all = false) {
    this.ways.ahead(S.t); const o = this.off ??= { x: NaN }; if (o.x !== off.x || o.y !== off.y || o.z !== off.z) { this.off = { x: off.x, y: off.y, z: off.z }; for (const s of this.made.values()) for (const q of s.list) this.lay(q); }
    const near = this.ways.near(S.t); for (const [w, s] of this.made) if (!near.includes(w) && S.way !== w) { for (const q of s.list) { this.group.remove(q); q.geometry.dispose(); } this.made.delete(w); }
    for (const w of near) { let s = this.made.get(w); if (!s) { s = { list: [] }; s.go = this.make(w, s); this.made.set(w, s); } while (s.go && !(s.done = s.go.next().done) && all); if (s.done) s.go = null; else break; }
  }
}
