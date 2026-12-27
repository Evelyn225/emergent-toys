// Where the beams go. A cubic frame that repeats for ever, with smaller copies of the same thing hung in its openings.
import * as THREE from './three.module.min.js';
import { segment, fractalPart, VARIANTS as VAR } from './city.js';
import { grow, piece, KINDS, PIECES } from './fractals.js';
import { CELL, BEAM, SLOPE, LINE, base, seed, zoneOf } from './path.js';
import { hash2 } from './util.js';

const N = 8, LODS = 5, MAX = [70, 260, 900, 2000, 6000];
const h3 = (i, j, k, s) => hash2(i * 31 + k * 57 + s * 7 + seed * 1009, j * 17 + s * 131 + k);
export const zoneOfCell = k => zoneOf(Math.floor(k / 4));

export class Lattice {
  constructor(material) { this.mat = material; this.geo = {}; this.scene = this.make(true); this.shadow = this.make(false); this.sphere = new THREE.Sphere(); this.p = new THREE.Vector3(); this.cache = new Map(); }
  *build() { let i = 0; for (let w = 0; w < 3; w++) { for (const k of ['h', 'v']) for (let v = 0; v < VAR; v++) { for (let l = 0; l < LODS; l++) this.geo[`${w}${k}${v}${l}`] = segment(w, k, v, l); yield ++i / 24; } } for (let w = 0; w < 3; w++) for (const k of PIECES[w]) for (let l = 0; l < 2; l++) this.geo[`${w}${k}${l}`] = k === 'f0' ? fractalPart(w, l) : piece(w, k, l); }
  make() { return { group: new THREE.Group(), sets: {} }; }
  set(T, key, cap) {
    let s = T.sets[key]; if (!s) { const m = new THREE.InstancedMesh(this.geo[key], this.mat, cap); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); T.group.add(m); s = T.sets[key] = { m, n: 0, cap }; }
    return s;
  }
  // every shape in every town, once, so the graphics card has them all before you set off
  warm(on) { for (const T of [this.scene, this.shadow]) for (const key in this.geo) { const f = !/^\d[hv]\d/.test(key), s = this.set(T, key, f ? 9000 : MAX[key.at(-1)]); s.m.count = on ? 1 : 0; s.m.visible = on; } }
  put(T, key, cap, e) { const s = this.set(T, key, cap); if (s.n >= s.cap) return; s.m.instanceMatrix.array.set(e, s.n * 16); s.n++; }

  // the pieces of one opening, relative to its corner: [x, y, z, scale, key, matrix]
  cell(i, j, k) {
    const id = `${i},${j},${k}`; let c = this.cache.get(id); if (c) { c.used = this.tick; return c; }
    const w = zoneOfCell(k), list = [], M = new THREE.Matrix4(), E = new THREE.Euler(), O = new THREE.Vector3(), Qn = new THREE.Quaternion(), S = new THREE.Vector3(), Q = Math.PI / 2;
    const beam = (x, y, z, s, axis, seed, only0) => { // axis 0 x, 1 y, 2 z (which runs back, against travel)
      const flip = h3(i, j, k, seed) < .5 ? 0 : 2;
      for (let n = 0; n < N; n++) {
        const q = (n + 1) * BEAM * s, r = h3(i * 9 + n, j, k, seed + 3), v = only0 && Math.abs(q - LINE) < 115 ? 0 : Math.floor(r * VAR) % VAR, turn = r * 97 % 1 < .22 ? 2 : 0;
        if (axis === 1) E.set(0, Math.floor(r * 41) % 4 * Q, 0); else E.set(only0 ? 0 : (flip + turn) % 4 * Q, axis === 2 ? Q : 0, 0, 'YXZ');
        O.set(x + (axis === 0 ? q : 0), y + (axis === 1 ? q : 0), z - (axis === 2 ? q : 0)); S.setScalar(s); M.compose(O, Qn.setFromEuler(E), S);
        list.push({ x: O.x, y: O.y, z: O.z, s, kind: axis === 1 ? 'v' : 'h', v, w, e: M.elements.slice() });
      }
    };
    beam(0, 0, 0, 1, 0, 1, i === 0); beam(0, 0, 0, 1, 1, 2); beam(0, 0, 0, 1, 2, 3);
    // a street that bends: lengths of beam, each turned a little further than the last. The bend lies in the plane that B turns the xy plane into
    const B = new THREE.Matrix4(), Z = new THREE.Matrix4(), bend = (cx, cy, cz, R, s, from, sweep, seed) => {
      const n = Math.max(3, Math.round(Math.abs(sweep) * R / (BEAM * s * .93)));
      for (let q = 0; q < n; q++) { const a = from + sweep * (q + .5) / n, r = h3(i * 9 + q, j, k, seed); Z.makeRotationZ(a + Q).setPosition(Math.cos(a) * R, Math.sin(a) * R, 0); M.copy(B).multiply(Z); const e = M.elements.slice(); for (let u = 0; u < 12; u++) e[u] *= s; e[12] += cx; e[13] += cy; e[14] += cz; list.push({ x: e[12], y: e[13], z: e[14], s, kind: 'h', v: Math.floor(r * VAR) % VAR, w, e }); }
    };
    // under the beams, the corners are swept round into the columns, as if it had all been poured
    for (let q = 0; q < 4; q++) if (h3(i, j, k, 60 + q) < .8) { const tight = i === 0 && q === 0, s = tight ? .38 : .56, R = tight ? 112 : 170 + 100 * h3(i, j, k, 64 + q), o = BEAM / 2 + R - BEAM * s * .30; B.makeRotationY(q * Q); const d = [[1, 0], [0, -1], [-1, 0], [0, 1]][q]; bend(d[0] * o, -o, d[1] * o, R, s, Q, Q, 70 + q); }
    const ring = (cx, cy, cz, R, s, seed, more) => { const T = E.set(h3(i, j, k, seed) * 1.2 - .6, h3(i, j, k, seed + 1) * 6.283, h3(i, j, k, seed + 2) * .8 - .4, 'YXZ'), W = new THREE.Matrix4().makeRotationFromEuler(T); B.copy(W); bend(cx, cy, cz, R, s, 0, 4 * Q, seed + 3); if (more) for (let q = 0; q < 5; q++) { const a = q * 1.25664; O.set(Math.cos(a) * R, Math.sin(a) * R, 0).applyMatrix4(W); const [x, y, z] = O.toArray(); ring(cx + x, cy + y, cz + z, R * .32, s * .42, seed + 10 + q * 4, 0); } };
    const frame = (cx, cy, cz, s, seed) => { const a = 4.5 * BEAM * s; for (let q = 0; q < 4; q++) { const u = q & 1 ? a : -a, v = q & 2 ? a : -a; beam(cx - a, cy + u, cz - v, s, 0, seed + q); beam(cx + u, cy - a, cz - v, s, 1, seed + 4 + q); beam(cx + u, cy + v, cz + a, s, 2, seed + 8 + q); } };
    const over = j > Math.floor(base(k * CELL) / CELL) && j > 0 - Math.floor(k * SLOPE); // above the run there is room too; below it is mountain
    const c0 = CELL / 2, r = h3(i, j, k, 77), share = Math.abs(i) === 1 ? .80 : .60;
    if ((i !== 0 || over) && r < share) {
      const kind = KINDS[w][Math.floor(h3(i, j, k, 31) * KINDS[w].length) % KINDS[w].length], q = r / share;
      if (kind === 'frame') { frame(c0, c0, -c0, .25, 140); frame(c0, c0, -c0, .125, 180); }
      else if (kind === 'ring') { ring(c0, c0, -c0, 178, .32, 200, 1); if (q < .6) ring(c0, c0, -c0, 104, .20, 240, 0); }
      else for (const p of grow(kind, q)) { p.e[12] += c0; p.e[13] += c0; p.e[14] -= c0; list.push({ x: p.e[12], y: p.e[13], z: p.e[14], s: p.size / 60, size: p.size, kind: 'f', piece: p.kind, v: 0, w, e: p.e }); }
    }
    c = { list, used: this.tick }; this.cache.set(id, c); return c;
  }

  // off is what has been subtracted from world space; frustum null means everything within reach
  fill(T, eye, off, frustum, reach, lods, scale = 1) {
    this.tick = (this.tick || 0) + 1; for (const k in T.sets) T.sets[k].n = 0;
    const wx = eye.x + off.x, wy = eye.y + off.y, wz = eye.z + off.z, ci = Math.floor(wx / CELL), cj = Math.floor(wy / CELL), ck = Math.floor(-wz / CELL), R = Math.ceil(reach / CELL), e = new Float32Array(16);
    for (let k = ck - R; k <= ck + R; k++) for (let i = ci - Math.min(R, 3); i <= ci + Math.min(R, 3); i++) for (let j = cj - Math.min(R, 3); j <= cj + Math.min(R, 2); j++) {
      const ox = i * CELL - off.x, oy = j * CELL - off.y, oz = -k * CELL - off.z;
      this.sphere.center.set(ox + CELL / 2, oy + CELL / 2, oz - CELL / 2); this.sphere.radius = CELL * .93;
      if (this.sphere.center.distanceTo(eye) - this.sphere.radius > reach || (frustum && !frustum.intersectsSphere(this.sphere))) continue;
      const c = this.cell(i, j, k);
      for (const b of c.list) {
        const x = b.x + ox, y = b.y + oy, z = b.z + oz, dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > reach) continue; if (frustum) { this.sphere.center.set(x, y, z); this.sphere.radius = b.kind === 'f' ? b.size * 1.1 : 128 * b.s; if (!frustum.intersectsSphere(this.sphere)) continue; }
        const q = d / b.s / scale; if (b.kind !== 'f' && b.s < 1 && q > 11000) continue;
        const l = b.kind === 'f' ? (d < b.size * 13 * scale ? 0 : 1) : q < lods[0] ? 0 : q < lods[1] ? 1 : q < lods[2] ? 2 : q < lods[2] * 2.4 ? 3 : 4;
        e.set(b.e); e[12] = x; e[13] = y; e[14] = z; this.put(T, (b.keys ??= Array.from({ length: LODS }, (_, l) => b.kind === 'f' ? `${b.w}${b.piece}${l}` : `${b.w}${b.kind}${b.v}${l}`))[l], b.kind === 'f' ? 9000 : MAX[l], e);
      }
    }
    for (const k in T.sets) { const s = T.sets[k]; s.m.count = s.n; s.m.visible = s.n > 0; if (s.n) { s.m.instanceMatrix.clearUpdateRanges(); s.m.instanceMatrix.addUpdateRange(0, s.n * 16); s.m.instanceMatrix.needsUpdate = true; } }
    if (this.cache.size > 1200) for (const [k, c] of this.cache) if (this.tick - c.used > 400) this.cache.delete(k);
  }
}
