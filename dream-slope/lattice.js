// Where the streets go. Space is cut into openings of CELL metres and each is filled by whichever place it belongs to:
// a cubic frame, forking columns, touching circles, triangles or springs, all of them made of smaller ones.
import * as THREE from './three.module.min.js';
import { segment, fractalPart, VARIANTS as VAR } from './city.js';
import { grow, piece, KINDS, PIECES } from './fractals.js';
import { CELL, BEAM, SLOPE, LINE, ZONE, BIOMES, base, centre, seed, zoneOf, placeAt, becoming } from './path.js';
import { hash2, clamp } from './util.js';
import { girth, meet, standing } from './room.js';

const N = 8, LODS = 6, MAX = [70, 260, 900, 2000, 5000, 9000];
const h3 = (i, j, k, s) => hash2(i * 31 + k * 57 + s * 7 + seed * 1009, j * 17 + s * 131 + k);

// Circles inside a circle of radius 1, each touching its neighbours: [x, y, radius], biggest first. Four that touch give a fifth
const GASKET = (() => {
  const out = [[0, 0, 1], [-.5, 0, .5], [.5, 0, .5]], C = ([x, y, r], k = 1 / r) => [k, x * k, y * k], go = (a, b, c, d) => { // the other circle touching a, b and c, given that d does
    const e = a.map((v, i) => 2 * (v + b[i] + c[i]) - d[i]), r = 1 / e[0]; if (r < .042) return; out.push([e[1] * r, e[2] * r, r]); go(a, b, e, c); go(a, c, e, b); go(b, c, e, a); };
  const o = [-1, 0, 0], l = C(out[1]), r = C(out[2]); for (const s of [1, -1]) { const m = C([0, s * 2 / 3, 1 / 3]); out.push([0, s * 2 / 3, 1 / 3]); go(o, l, m, r); go(o, r, m, l); go(l, r, m, o); } return out.sort((a, b) => b[2] - a[2]);
})();

// other places for what hangs in the middle of an opening: how big, and how far over. It has to stay inside the opening
const TRIES = [1, .72, .5].flatMap(f => [[0, 0, 0], ...[60, 120, 180].flatMap(d => [[0, 0, d], [0, 0, -d], [0, d, 0], [0, -d, 0], [d, 0, 0], [-d, 0, 0], [0, d, d], [0, d, -d], [0, -d, d], [0, -d, -d]])].map(m => [f, ...m]));
function moved(p, [f, x, y, z]) {
  if (f === 1 && !x && !y && !z) return p; const c = CELL / 2, r = p.r * f, X = c + (p.x - c) * f + x, Y = c + (p.y - c) * f + y, Z = -c + (p.z + c) * f + z; if (Math.max(Math.abs(X - c), Math.abs(Y - c), Math.abs(Z + c)) + r > c) return null;
  return { ...p, x: X, y: Y, z: Z, r, list: p.list.map(b => { const e = b.e.map((v, i) => i % 4 < 3 && i < 11 ? v * f : v), q = { ...b, x: c + (b.x - c) * f + x, y: c + (b.y - c) * f + y, z: -c + (b.z + c) * f + z, s: b.s * f, e }; e[12] = q.x; e[13] = q.y; e[14] = q.z; return q; }) };
}

export class Lattice {
  constructor(material, fading) { this.mat = material; this.fading = fading; this.geo = {}; this.scene = this.make(true); this.shadow = this.make(false); this.sphere = new THREE.Sphere(); this.p = new THREE.Vector3(); this.cache = new Map(); this.plans = new Map(); }
  *build() { let i = 0; for (let w = 0; w < 3; w++) { for (const k of ['h', 'v']) for (let v = 0; v < VAR; v++) { for (let l = 0; l < LODS; l++) this.geo[`${w}${k}${v}${l}`] = segment(w, k, v, l); yield ++i / 24; } } for (let w = 0; w < 3; w++) for (const k of PIECES[w]) for (let l = 0; l < 2; l++) this.geo[`${w}${k}${l}`] = k === 'f0' ? fractalPart(w, l) : piece(w, k, l); }
  make() { return { group: new THREE.Group(), sets: {} }; }
  set(T, key, cap) {
    let s = T.sets[key]; if (!s) { const m = new THREE.InstancedMesh(this.geo[key.replace('~', '')], key.at(-1) === '~' ? this.fading : this.mat, cap); m.frustumCulled = false; m.count = 0; m.renderOrder = .1 + (/^\d[hv]\d/.test(key) ? +key.replace('~', '').at(-1) : key.at(-1) === '0' ? 2 : 4) * .1; /* after the hill, nearest first: whatever is hidden is then never painted */ m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); T.group.add(m); s = T.sets[key] = { m, n: 0, cap }; }
    return s;
  }
  // every shape in every town, once, so the graphics card has them all before you set off
  warm(on) { for (const T of [this.scene, this.shadow]) for (const key in this.geo) { const f = !/^\d[hv]\d/.test(key), s = this.set(T, key, f ? 9000 : MAX[key.at(-1)]); s.m.count = on ? 1 : 0; s.m.visible = on; if (T === this.scene && !f) { const q = this.set(T, key + '~', Math.ceil(MAX[key.at(-1)] * .4)); q.m.count = on ? 1 : 0; q.m.visible = on; } } }
  // part of one, dissolving: only the grains from a to b
  part(T, b, l, e, a, z) { if (z <= a) return; e[3] = a; e[7] = z; this.put(T, (b.soft ??= Array.from({ length: LODS }, (_, l) => `${b.w}${b.kind}${b.v}${l}~`))[l], Math.ceil(MAX[l] * .4), e); e[3] = e[7] = 0; }
  put(T, key, cap, e) { const s = this.set(T, key, cap); if (s.n >= s.cap) return; s.m.instanceMatrix.array.set(e, s.n * 16); s.n++; }

  // what would like to be in one opening, whatever else is there. It comes in parts, each with its place in the queue for room: 0 the lattice
  // itself, 1 the big shapes round the run, 2 the springs beside it, 3 limbs, each with the ones that grow from it, 4 what hangs in the middle
  fresh() { if (this.was !== seed) { this.was = seed; this.cache.clear(); this.plans.clear(); } } // another mountain
  plan(i, j, k) {
    this.fresh(); const id = `${i},${j},${k}`; let c = this.plans.get(id); if (c) { c.used = this.tick; return c; }
    const parts = []; let list; const begin = (rank, up) => { const p = { rank, up, list: list = [], kids: [] }; up ? up.kids.push(p) : parts.push(p); return p; }; const M = new THREE.Matrix4(), E = new THREE.Euler(), O = new THREE.Vector3(), Qn = new THREE.Quaternion(), S = new THREE.Vector3(), Q = Math.PI / 2, c0 = CELL / 2, t0 = k * CELL, n0 = Math.floor(k / 4); let now = 0;
    const mine = (seed, z = -c0, a = i, b = j, d = k) => placeAt(t0 - z, h3(a, b, d, seed + 900)) === now; // is it this place's turn, for this piece?
    const town = (z, r) => BIOMES[placeAt(clamp(t0 - z, n0 * ZONE, (n0 + 1) * ZONE - 1), r * 53 % 1)].town;
    const beam = (x, y, z, s, axis, seed, only0) => { // axis 0 x, 1 y, 2 z (which runs back, against travel)
      if (!mine(seed)) return; const flip = h3(i, j, k, seed) < .5 ? 0 : 2;
      for (let n = 0; n < N; n++) {
        const q = (n + 1) * BEAM * s, r = h3(i * 9 + n, j, k, seed + 3), v = only0 && Math.abs(q - LINE) < 115 ? 0 : Math.floor(r * VAR) % VAR, turn = r * 97 % 1 < .22 ? 2 : 0;
        if (axis === 1) E.set(0, Math.floor(r * 41) % 4 * Q, 0); else E.set(only0 ? 0 : (flip + turn) % 4 * Q, axis === 2 ? Q : 0, 0, 'YXZ');
        O.set(x + (axis === 0 ? q : 0), y + (axis === 1 ? q : 0), z - (axis === 2 ? q : 0)); if (only0 && s === 1) { const Y = j * CELL + O.y - base(t0 - O.z); if (Math.abs(O.x + i * CELL - centre(t0 - O.z)) < 115 && Y > -100 && Y < 0) O.y -= Y + 88; } /* the street the hill stands on: sunk, so that no roof comes up through the snow */ S.setScalar(s); M.compose(O, Qn.setFromEuler(E), S);
        list.push({ x: O.x, y: O.y, z: O.z, s, kind: axis === 1 ? 'v' : 'h', v, w: town(O.z, r), e: M.elements.slice() });
      }
    };
    // one length of street, wherever and however it lies. m is where its middle is, without a scale
    const lay = (m, s, r) => { const e = m.elements.slice(); for (let u = 0; u < 12; u++) e[u] *= s; list.push({ x: e[12], y: e[13], z: e[14], s, kind: 'h', v: Math.floor(r * VAR) % VAR, w: town(e[14], r), e }); };
    const free = (x, y, z, s) => { const t = t0 - z, X = i * CELL + x - centre(t), Y = j * CELL + y - base(t), r = 58 * s; return Math.abs(X) > 165 + r || Y > 95 + r || Y < -80 - r; }; // out of the way of the run
    const inside = (x, y, z) => x >= 0 && x < CELL && y >= 0 && y < CELL && z <= 0 && z > -CELL;
    // a street that bends: lengths of beam, each turned a little further than the last. The bend lies in the plane that B turns the xy plane into
    const B = new THREE.Matrix4(), Z = new THREE.Matrix4(), bend = (cx, cy, cz, R, s, from, sweep, seed, only) => {
      const n = Math.max(3, Math.round(Math.abs(sweep) * R / (BEAM * s * .93)));
      for (let q = 0; q < n; q++) { const a = from + sweep * (q + .5) / n; Z.makeRotationZ(a + Q).setPosition(Math.cos(a) * R, Math.sin(a) * R, 0); M.copy(B).multiply(Z); const e = M.elements; e[12] += cx; e[13] += cy; e[14] += cz; if (!only || inside(e[12], e[13], e[14])) lay(M, s, h3((only ? 0 : i) * 9 + q, only ? 0 : j, k, seed)); }
    };
    // a straight street from one point to another. only: it is one of the big shapes round the run, and each opening draws its own part
    const P = new THREE.Vector3(), X_ = new THREE.Vector3(), Y_ = new THREE.Vector3(), Z_ = new THREE.Vector3(), line = (a, b, s, seed, only) => {
      X_.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = X_.length(), n = Math.max(1, Math.round(l / (BEAM * s * .97))); X_.divideScalar(l); Y_.set(0, 1, 0); if (Math.abs(X_.y) > .94) Y_.set(0, 0, 1); Z_.crossVectors(X_, Y_).normalize(); Y_.crossVectors(Z_, X_);
      for (let q = 0; q < n; q++) { const u = (q + .5) / n; P.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u); if (only ? inside(P.x, P.y, P.z) && free(P.x, P.y, P.z, s) : true) lay(M.makeBasis(X_, Y_, Z_).setPosition(P), s, h3(q + (only ? 0 : i * 9), only ? 0 : j, k, seed)); }
    };
    const ring = (cx, cy, cz, R, s, seed, more) => { const T = E.set(h3(i, j, k, seed) * 1.2 - .6, h3(i, j, k, seed + 1) * 6.283, h3(i, j, k, seed + 2) * .8 - .4, 'YXZ'), W = new THREE.Matrix4().makeRotationFromEuler(T); B.copy(W); bend(cx, cy, cz, R, s, 0, 4 * Q, seed + 3); if (more) for (let q = 0; q < 5; q++) { const a = q * 1.25664; O.set(Math.cos(a) * R, Math.sin(a) * R, 0).applyMatrix4(W); const [x, y, z] = O.toArray(); ring(cx + x, cy + y, cz + z, R * .32, s * .42, seed + 10 + q * 4, 0); } };
    const frame = (cx, cy, cz, s, seed) => { const a = 4.5 * BEAM * s; for (let q = 0; q < 4; q++) { const u = q & 1 ? a : -a, v = q & 2 ? a : -a; beam(cx - a, cy + u, cz - v, s, 0, seed + q); beam(cx + u, cy - a, cz - v, s, 1, seed + 4 + q); beam(cx + u, cy + v, cz + a, s, 2, seed + 8 + q); } };
    const over = j > Math.floor(base(t0) / CELL) && j > 0 - Math.floor(k * SLOPE), r = h3(i, j, k, 77), share = Math.abs(i) === 1 ? .80 : .60; // above the run there is room too; below it is mountain
    const jr = Math.floor((72 - SLOPE * (t0 + c0)) / CELL), near = Math.abs(i + .25) < 1.5 && Math.abs(j - jr) < 2, apart = i > 0 || i < -1 || Math.abs(j - jr) > 1; // near: may hold part of what surrounds the run. apart: may hold something of its own
    const rx = () => LINE - i * CELL, ry = t => 72 - SLOPE * t - j * CELL;

    const FORMS = {
      frame: () => {
        beam(0, 0, 0, 1, 0, 1, i === 0); beam(0, 0, 0, 1, 1, 2); beam(0, 0, 0, 1, 2, 3);
        // under the beams, the corners are swept round into the columns, as if it had all been poured
        for (let q = 0; q < 4; q++) if (h3(i, j, k, 60 + q) < .8 && mine(2)) { const tight = i === 0 && q === 0, s = tight ? .38 : .56, R = tight ? 112 : 170 + 100 * h3(i, j, k, 64 + q), o = BEAM / 2 + R - BEAM * s * .30; B.makeRotationY(q * Q); const d = [[1, 0], [0, -1], [-1, 0], [0, 1]][q]; bend(d[0] * o, -o, d[1] * o, R, s, Q, Q, 70 + q); }
        if ((i === 0 && !over) || r >= share || !mine(77)) return; begin(4); const L = KINDS[now === 4 ? 1 : 0], kind = L[Math.floor(h3(i, j, k, 31) * L.length) % L.length], q = r / share;
        if (kind === 'frame') { frame(c0, c0, -c0, .25, 140); frame(c0, c0, -c0, .125, 180); }
        else if (kind === 'ring') { ring(c0, c0, -c0, 178, .32, 200, 1); if (q < .6) ring(c0, c0, -c0, 104, .20, 240, 0); }
        else for (const p of grow(kind, q)) { const w = BIOMES[now].town; p.e[12] += c0; p.e[13] += c0; p.e[14] -= c0; list.push({ x: p.e[12], y: p.e[13], z: p.e[14], s: p.size / 60, size: p.size, kind: 'f', piece: p.kind, v: 0, w, e: p.e }); }
      },
      // columns that fork, and fork again, curving as they go, like the ribs of a vault
      tree: () => {
        const grow_ = (m, s, n, turn, seed) => { // a limb is a few lengths, each bent a little further out
          const len = n ? 5 : 6, thin = q => n ? s : s * (1 - q * .15), a = m.clone(), part = []; for (let q = 0; q < len; q++) { const L = BEAM * thin(q) * .95; a.multiply(M.makeRotationZ(-turn)).multiply(M.makeTranslation(L / 2, 0, 0)); const e = a.elements; if (!free(e[12], e[13], e[14], s)) return null; part.push(a.clone()); a.multiply(M.makeTranslation(L / 2, 0, 0)); }
          const out = { l: part.map((p, q) => [p, thin(q), h3(i * 9 + q, j, k, seed)]), kids: [] }; if (!n) return out; const g = 3; for (let q = 0; q < g; q++) { const l = grow_(a.clone().multiply(M.makeRotationX(q / g * 4 * Q + seed)).multiply(M.makeRotationZ(-.30)), s * .60, n - 1, .13, seed * 3 + q + 1); if (l) out.kids.push(l); } return out.kids.length > 1 || n < 2 && out.kids.length ? out : null; // rather no limb than one sawn off
        }, limb = (l, up) => { const p = begin(3, up); for (const q of l.l) lay(...q); for (const q of l.kids) limb(q, p); };
        if (mine(2, 0, i, 0)) for (let q = 0; q < N + 1; q++) { const s = 1, y = q * BEAM; O.set(0, y, 0); const v = h3(i * 9 + q, j, k, 5); M.makeRotationY(Math.floor(v * 41) % 4 * Q).setPosition(O); list.push({ x: 0, y, z: 0, s, trunk: true, kind: 'v', v: Math.floor(v * VAR) % VAR, w: town(0, v), e: M.elements.slice() }); }
        const up = new THREE.Matrix4().makeRotationZ(Q); for (const [y0, g, S0, deep, sd] of [[90, 4, .62, 2, 31], [330, 3, .44, 1, 131], [500, 4, .50, 1, 171]]) { const y = y0 + 110 * h3(i, j, k, sd); for (let q = 0; q < g; q++) if (mine(sd + q)) { const a = (q + h3(i, j, k, sd + 7)) / g * 4 * Q; const l = grow_(new THREE.Matrix4().makeTranslation(Math.cos(a) * 26, y + q * 26, Math.sin(a) * 26).multiply(M.makeRotationY(-a)).multiply(up).multiply(M.makeRotationZ(-.18)), S0, deep, .17, sd + q * 7); if (l) limb(l); } }
      },
      // circles that touch, with circles in what is left between them. You ride through one of the two biggest
      ring: () => {
        begin(1); if (near) for (const [at, seed] of [[c0 * .5, 300], [c0 * 1.5, 340]]) if (mine(seed, -at, 0, 0)) {
          const t = t0 + at, R = 560, a = .9 + 1.35 * h3(0, 0, k, seed + 1), X = rx(t) + Math.cos(a) * R / 2, Y = ry(t) + 34 + Math.sin(a) * R / 2; B.identity();
          for (const [x, y, q] of GASKET) { const u = x * Math.cos(a) - y * Math.sin(a), v = x * Math.sin(a) + y * Math.cos(a), s = q > .9 ? .60 : clamp(q * .80, .055, .36); if (at > c0 && q > .9) continue; bend(X + u * R, Y + v * R, -at, q * R - BEAM * s * .5, s, 0, 4 * Q, seed + 2 + Math.round(q * 90), 1); }
        }
        if (apart && r < .78 && mine(77)) { begin(4); const A = [[0, 0, 0], [0, Q, 0], [Q, 0, 0]][(((i + j + k) % 3) + 3) % 3], T = new THREE.Matrix4().makeRotationFromEuler(E.set(A[0] + r * .5, A[1] + r * .4, 0)); B.copy(T); const R = 300; for (const [x, y, q] of GASKET) if (q > .11) { O.set(x * R, y * R, 0).applyMatrix4(T); const s = clamp(q * .52, .07, .46); bend(c0 + O.x, c0 + O.y, -c0 + O.z, q * R - BEAM * s * .5, s, 0, 4 * Q, 400 + Math.round(q * 90)); } }
      },
      // triangles made of three triangles, made of three triangles
      peak: () => {
        const tri = (a, b, c, s, n, seed, only) => { const m = (p, q) => p.map((v, u) => (v + q[u]) / 2), d = m(a, b), e = m(b, c), f = m(c, a); line(d, e, s, seed, only); line(e, f, s, seed + 1, only); line(f, d, s, seed + 2, only); if (n) { const z = s * .60; tri(a, d, f, z, n - 1, seed + 3, only); tri(d, b, e, z, n - 1, seed + 16, only); tri(f, e, c, z, n - 1, seed + 29, only); } };
        begin(1); const side_ = 1360, high = side_ * .866, gate = t => { const y = ry(t) + 34 - high * .335, x = rx(t); return [[x - side_ / 2, y, t0 - t], [x + side_ / 2, y, t0 - t], [x, y + high, t0 - t]]; };
        if (near) { if (mine(500, -c0, 0, 0)) { const [a, b, c] = gate(t0 + c0); for (const [p, q] of [[a, b], [b, c], [c, a]]) line(p, q, .56, 501, 1); tri(a, b, c, .40, 2, 510, 1); } if (mine(560, -c0, 0, 0)) { const A = gate(t0), B2 = gate(t0 + CELL), m = (p, q) => p.map((v, u) => (v + q[u]) / 2); line(A[2], B2[2], .50, 561, 1); line(m(A[0], A[2]), m(B2[0], B2[2]), .34, 562, 1); line(m(A[1], A[2]), m(B2[1], B2[2]), .34, 563, 1); } }
        if (apart && r < .74 && mine(77)) { begin(4); const R = 330, f = h3(i, j, k, 8) * 6.283, v = [[0, 1, 0], ...[0, 1, 2].map(q => [Math.cos(f + q * 2.0944) * .943, -.333, Math.sin(f + q * 2.0944) * .943])].map(p => [c0 + p[0] * R, c0 + p[1] * R * (r < .37 ? 1 : -1), -c0 + p[2] * R]), m = (p, q) => p.map((w, u) => (w + q[u]) / 2);
          for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) line(v[a], v[b], .42, 600 + a * 4 + b); const mid = [m(v[0], v[1]), m(v[0], v[2]), m(v[0], v[3]), m(v[2], v[3]), m(v[1], v[3]), m(v[1], v[2])]; for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) if (b !== a + 3) line(mid[a], mid[b], .27, 630 + a * 6 + b); }
      },
      // streets wound into springs, one of them round the run itself, and shells that wind in for ever
      coil: () => {
        const spring = (at, dir, R, s, turns, phase, seed, only) => { const T = 4 * Q * turns, n = Math.round(Math.hypot(T * R, CELL) / (BEAM * s * .95)); for (let q = 0; q < n; q++) { const u = (q + .5) / n, a = phase + u * T, C = Math.cos(a), D = Math.sin(a), p = at(u, C * R, D * R), g = at(u + 1e-3, Math.cos(a + 1e-3 * T) * R, Math.sin(a + 1e-3 * T) * R); if (only && !(inside(...p) && free(...p, s))) continue; X_.set(g[0] - p[0], g[1] - p[1], g[2] - p[2]).normalize(); Y_.set(...dir(C, D)); Z_.crossVectors(X_, Y_).normalize(); Y_.crossVectors(Z_, X_); lay(M.makeBasis(X_, Y_, Z_).setPosition(...p), s, h3(q + (only ? 0 : i * 9), only ? 0 : j, k, seed)); } };
        begin(1); if (near) for (const q of [0, 1]) if (mine(700 + q, -c0, 0, 0)) spring((u, C, D) => { const t = t0 + u * CELL; return [rx(t) + C, ry(t) + 40 + D, -u * CELL]; }, (C, D) => [C, D, 0], q ? 460 : 385, q ? .34 : .58, 1, q * 2 * Q, 702 + q, 1);
        begin(2); const X = 540, sg = i & 1 ? 1 : -1; if (mine(710, -c0, i, 0)) for (const q of [0, 1, 2]) spring((u, C, D) => [X + C, u * CELL, -c0 + D], (C, D) => [C, 0, D], q > 1 ? 62 : 158, q > 1 ? .22 : .40, sg * (q > 1 ? 2 : 1), q * 2 * Q, 712 + q);
        if (apart && r < .72 && mine(77)) { begin(4); const T = new THREE.Matrix4().makeRotationFromEuler(E.set(r * 2 - .7, h3(i, j, k, 9) * 6.283, 0)), p = new THREE.Vector3(); let a = 0, R = 250; for (let q = 0; q < 110 && R > 16; q++) { const s = clamp(R * .0021, .04, .5), L = BEAM * s * .93; p.set(Math.cos(a) * R, Math.sin(a) * R, (250 - R) * .55).applyMatrix4(T); M.copy(T).multiply(Z.makeRotationZ(a + Q + .16)).setPosition(200 + p.x, c0 + p.y, -110 + p.z); lay(M, s, h3(i * 9 + q, j, k, 730)); a += L / R; R *= Math.exp(-.16 * L / R); } }
      },
    };
    const here = zoneOf(n0), next = zoneOf(n0 + 1); for (const z of becoming(t0 + CELL - 1) > 0 || becoming(t0) > 0 ? [here, next] : [here]) { now = z; begin(0); FORMS[BIOMES[z].form](); }
    const measure = p => { let n = 0, x = 0, y = 0, z = 0; for (const b of p.list) { x += b.x; y += b.y; z += b.z; n++; } p.x = x /= n || 1; p.y = y /= n || 1; p.z = z /= n || 1; p.r = 0; for (const b of p.list) p.r = Math.max(p.r, Math.hypot(b.x - x, b.y - y, b.z - z) + girth(b)); if (p.list.length) flat.push(p); for (const q of p.kids) measure(q); }, flat = []; // a ball round it, so that most questions are short
    parts.forEach(measure); c = { parts, flat, used: this.tick }; this.plans.set(id, c); return c;
  }

  // the pieces of one opening, relative to its corner, once everything has room: whatever comes later in the queue keeps out of what came before.
  // It asks the openings all round what they would like, not what they got, so it makes no difference which is asked first
  cell(i, j, k) { this.fresh(); const c = this.cache.get(`${i},${j},${k}`); if (c) { c.used = this.tick; return c; } const g = this.settle(i, j, k); let r; while (!(r = g.next()).done); return r.value; }
  *settle(i, j, k) { // a part at a time, so that it can be spread over a few frames
    const X = i * CELL, Y = j * CELL, Z = -k * CELL, fixed = standing(k), solid = b => fixed.some(q => q.box(b, X, Y, Z)), got = [], round = [];
    for (let w = -1; w < 2; w++) for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) if (u || v || w) round.push([this.plan(i + u, j + v, k + w).flat, u * CELL, v * CELL, -w * CELL, (w || u || v) < 0]);
    // everything near a part that comes before it: [the part, and how far away its opening is]
    const before = p => { const l = [], reach = (q, x, y, z) => (q.x + x - p.x) ** 2 + (q.y + y - p.y) ** 2 + (q.z + z - p.z) ** 2 < (q.r + p.r) ** 2; for (const q of got) if ((q.rank < p.rank || p.rank > 2) && q !== p.up && reach(q, 0, 0, 0)) l.push([q, 0, 0, 0, 1]); for (const [parts, x, y, z, first] of round) for (const q of parts) if ((q.rank < p.rank || first && q.rank === p.rank && p.rank > 2) && reach(q, x, y, z)) l.push([q, x, y, z, 0]); return l; };
    // is this piece in the way of any of them? n: how far along its limb it is. Limbs may touch where they leave the trunk, and each other where they fork
    const blocked = (p, b, n, l) => { const g = girth(b); for (const [q, x, y, z, here] of l) if ((q.x + x - b.x) ** 2 + (q.y + y - b.y) ** 2 + (q.z + z - b.z) ** 2 < (q.r + g) ** 2) for (let m = 0; m < q.list.length; m++) { const e = q.list[m]; if (meet(b, e, x, y, z) && !(p.rank === 3 && (e.trunk && !x && !z || here && n < 2 && m < 2 && q.rank === 3 && q.up === p.up))) return true; } return false; };
    const fit = p => { const l = before(p); if (p.list.some((b, n) => solid(b) || blocked(p, b, n, l))) return false; got.push(p); if (!p.kids.length) return true; const n = got.length; if (p.kids.filter(fit).length) return true; got.length = n - 1; return false; };
    for (const p of [...this.plan(i, j, k).parts].sort((a, b) => a.rank - b.rank)) {
      if (p.rank < 3) { const l = p.rank ? before(p) : [], left = p.list.filter((b, n) => !solid(b) && !blocked(p, b, n, l)); if (left.length) got.push(left.length < p.list.length ? { ...p, list: left } : p); } // these go on for ever, and only stop where they have to
      else if (p.rank === 3) { if (p.list.length) fit(p); }
      else if (p.list.length) for (const m of TRIES) { const q = moved(p, m); if (q && fit(q)) break; yield; } yield; // what hangs in the middle moves over a little, or is a smaller one, before it gives up its place
    }
    const c = { list: got.flatMap(p => p.list), used: this.tick }; this.cache.set(`${i},${j},${k}`, c); return c;
  }

  // the lengths of street within reach of someone at x, y, t, for running into
  around(x, y, t, reach = 45) {
    const out = [], ci = Math.floor(x / CELL), cj = Math.floor(y / CELL), ck = Math.floor(t / CELL);
    for (let k = ck - 1; k <= ck + 1; k++) for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const b of this.cell(i, j, k).list) { const X = b.x + i * CELL, Y = b.y + j * CELL, T = k * CELL - b.z, r = reach + 84 * b.s; if (b.kind !== 'f' && (X - x) ** 2 + (Y - y) ** 2 + (T - t) ** 2 < r * r) out.push({ x: X, y: Y, t: T, s: b.s, kind: b.kind, e: b.e }); }
    return out;
  }

  // the openings that are about to be needed, one a frame, nearest first, so that none has to be made while a frame is being drawn
  ahead(eye, off, reach) {
    const R = Math.ceil(reach / CELL), ci = Math.floor((eye.x + off.x) / CELL), cj = Math.floor((eye.y + off.y) / CELL), ck = Math.floor(-(eye.z + off.z) / CELL), W = Math.min(R, 3), id = `${ci},${cj},${ck},${R}`;
    if (this.from !== id) { this.from = id; this.todo = []; for (let k = ck - 1; k <= ck + R + 4; k++) for (let i = ci - W; i <= ci + W; i++) for (let j = cj - W - 1; j <= cj + Math.min(R, 2); j++) if (!this.cache.has(`${i},${j},${k}`)) this.todo.push([i, j, k]); this.todo.reverse(); }
    let c; while ((c = this.todo.at(-1))) { if (!this.cache.has(c.join())) { const [i, j, k] = c; for (let w = -1; w < 2; w++) for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) if (!this.plans.has(`${i + u},${j + v},${k + w}`)) { this.plan(i + u, j + v, k + w); return; } if (this.going?.c !== c) this.going = { c, g: this.settle(i, j, k) }; const end = performance.now() + 1; while (!this.going.g.next().done) if (performance.now() > end) return; this.todo.pop(); return; } this.todo.pop(); }
  }

  // off is what has been subtracted from world space; frustum null means everything within reach
  fill(T, eye, off, frustum, reach, lods, scale = 1) {
    this.tick = (this.tick || 0) + 1; for (const k in T.sets) T.sets[k].n = 0;
    const wx = eye.x + off.x, wy = eye.y + off.y, wz = eye.z + off.z, ci = Math.floor(wx / CELL), cj = Math.floor(wy / CELL), ck = Math.floor(-wz / CELL), R = Math.ceil(reach / CELL), e = new Float32Array(16), soft = T === this.scene && !!this.fading, LIM = [lods[0], lods[1], lods[2], lods[2] * 2.4, lods[2] * 4.6];
    for (let k = ck - R; k <= ck + R; k++) for (let i = ci - Math.min(R, 3); i <= ci + Math.min(R, 3); i++) for (let j = cj - Math.min(R, 3); j <= cj + Math.min(R, 2); j++) {
      const ox = i * CELL - off.x, oy = j * CELL - off.y, oz = -k * CELL - off.z;
      this.sphere.center.set(ox + CELL / 2, oy + CELL / 2, oz - CELL / 2); this.sphere.radius = CELL * .93;
      if (this.sphere.center.distanceTo(eye) - this.sphere.radius > reach || (frustum && !frustum.intersectsSphere(this.sphere))) continue;
      const c = this.cell(i, j, k);
      for (const b of c.list) {
        const x = b.x + ox, y = b.y + oy, z = b.z + oz, dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (frustum) { this.sphere.center.set(x, y, z); this.sphere.radius = b.kind === 'f' ? b.size * 1.1 : 128 * b.s; if (!frustum.intersectsSphere(this.sphere)) continue; }
        const q = d / b.s / scale; if (b.kind !== 'f' && b.s < 1 && q > 11000) continue;
        const l = b.kind === 'f' ? (d < b.size * 13 * scale ? 0 : 1) : q < lods[0] ? 0 : q < lods[1] ? 1 : q < lods[2] ? 2 : q < lods[2] * 2.4 ? 3 : q < lods[2] * 4.6 ? 4 : 5;
        e.set(b.e); e[12] = x; e[13] = y; e[14] = z;
        if (soft && b.kind !== 'f') { // near where one level of detail hands over to the next, both are there, each with the grains the other hasn't
          const end = Math.max((d / reach - .90) * 10, b.s < 1 ? (q / 11000 - .92) * 12.5 : 0); if (end > 0) { this.part(T, b, l, e, 0, 1 - end); continue; }
          if (l < 5 && q > LIM[l] * .90) { const f = (q / LIM[l] - .90) * 10; this.part(T, b, l, e, f, 1); this.part(T, b, l + 1, e, 0, f); continue; }
        }
        this.put(T, (b.keys ??= Array.from({ length: LODS }, (_, l) => b.kind === 'f' ? `${b.w}${b.piece}${Math.min(l, 1)}` : `${b.w}${b.kind}${b.v}${l}`))[l], b.kind === 'f' ? 9000 : MAX[l], e);
      }
    }
    for (const k in T.sets) { const s = T.sets[k]; s.m.count = s.n; s.m.visible = s.n > 0; if (s.n) { s.m.instanceMatrix.clearUpdateRanges(); s.m.instanceMatrix.addUpdateRange(0, s.n * 16); s.m.instanceMatrix.needsUpdate = true; } }
    for (const m of [this.cache, this.plans]) if (m.size > 1200) for (const [k, c] of m) if (this.tick - c.used > 400) m.delete(k);
  }
}
