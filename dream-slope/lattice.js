// Where the beams go. A cubic frame that repeats for ever, with smaller copies of the same thing hung in its openings.
import * as THREE from './three.module.min.js';
import { segment, fractalPart, VARIANTS as VAR } from './city.js';
import { CELL, BEAM, LINE } from './path.js';
import { hash2 } from './util.js';

const N = 8, LODS = 5, MAX = [70, 260, 900, 2000, 6000];
const h3 = (i, j, k, s) => hash2(i * 31 + k * 57 + s * 7, j * 17 + s * 131 + k);
export const zoneOfCell = k => ((Math.floor(k / 4) % 3) + 3) % 3;

export class Lattice {
  constructor(material) { this.mat = material; this.geo = {}; this.scene = this.make(true); this.shadow = this.make(false); this.sphere = new THREE.Sphere(); this.p = new THREE.Vector3(); this.cache = new Map(); }
  *build() { let i = 0; for (let w = 0; w < 3; w++) { for (const k of ['h', 'v']) for (let v = 0; v < VAR; v++) { for (let l = 0; l < LODS; l++) this.geo[`${w}${k}${v}${l}`] = segment(w, k, v, l); yield ++i / 24; } } for (const w of [1, 2]) for (let l = 0; l < 2; l++) this.geo[`${w}f0${l}`] = fractalPart(w, l); }
  make() { return { group: new THREE.Group(), sets: {} }; }
  set(T, key, cap) {
    let s = T.sets[key]; if (!s) { const m = new THREE.InstancedMesh(this.geo[key], this.mat, cap); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); T.group.add(m); s = T.sets[key] = { m, n: 0, cap }; }
    return s;
  }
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
    const frame = (cx, cy, cz, s, seed) => { const a = 4.5 * BEAM * s; for (let q = 0; q < 4; q++) { const u = q & 1 ? a : -a, v = q & 2 ? a : -a; beam(cx - a, cy + u, cz - v, s, 0, seed + q); beam(cx + u, cy - a, cz - v, s, 1, seed + 4 + q); beam(cx + u, cy + v, cz + a, s, 2, seed + 8 + q); } };
    if (i !== 0) {
      const c0 = CELL / 2, r = h3(i, j, k, 77), at = [c0, c0, -c0];
      const part = (x, y, z, s) => { M.makeScale(s, s, s).setPosition(x, y, z); list.push({ x, y, z, s: s / 60, kind: 'f', v: 0, w, e: M.elements.slice() }); };
      if (r > .55) { /* mostly open air: the big frame has to read */ } else if (w === 0) { frame(...at, .25, 140); frame(...at, .125, 180); }
      else if (w === 1) { // a Menger sponge, two levels down
        const s = 270, u = s / 9; for (let a = 0; a < 9; a++) for (let b = 0; b < 9; b++) for (let d = 0; d < 9; d++) { const hole = (p, q, o) => (p === 1) + (q === 1) + (o === 1) >= 2; if (hole(a % 3, b % 3, d % 3) || hole(a / 3 | 0, b / 3 | 0, d / 3 | 0)) continue; part(c0 + (a - 4) * u, c0 + (b - 4) * u, -c0 + (d - 4) * u, u * .985); }
      } else { // a cube with half-size cubes on its faces, and so on
        const go = (x, y, z, s, from, n) => { part(x, y, z, s); if (!n) return; const D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; for (let q = 0; q < 6; q++) if (q !== from) { const [a, b, d] = D[q]; go(x + a * s * .75, y + b * s * .75, z + d * s * .75, s / 2, q ^ 1, n - 1); } };
        go(...at, 170 + 40 * r, -1, 3);
      }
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
        if (d > reach) continue; if (frustum) { this.sphere.center.set(x, y, z); this.sphere.radius = b.kind === 'f' ? b.s * 60 : 95 * b.s; if (!frustum.intersectsSphere(this.sphere)) continue; }
        const q = d / b.s / scale; if (b.kind !== 'f' && b.s < 1 && q > 11000) continue;
        const l = b.kind === 'f' ? (d < 420 * scale ? 0 : 1) : q < lods[0] ? 0 : q < lods[1] ? 1 : q < lods[2] ? 2 : q < lods[2] * 2.4 ? 3 : 4;
        e.set(b.e); e[12] = x; e[13] = y; e[14] = z; this.put(T, b.kind === 'f' ? `${b.w}f0${l}` : `${b.w}${b.kind}${b.v}${l}`, b.kind === 'f' ? 9000 : MAX[l], e);
      }
    }
    for (const k in T.sets) { const s = T.sets[k]; s.m.count = s.n; s.m.visible = s.n > 0; if (s.n) { s.m.instanceMatrix.clearUpdateRanges(); s.m.instanceMatrix.addUpdateRange(0, s.n * 16); s.m.instanceMatrix.needsUpdate = true; } }
    if (this.cache.size > 1200) for (const [k, c] of this.cache) if (this.tick - c.used > 400) this.cache.delete(k);
  }
}
