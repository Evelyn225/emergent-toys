// Light you can see hanging in the air at night: round every lamp and sign beside the run, out of the windows along a street, and over the towns.
// All of it is one small square, drawn wherever it is wanted, adding a little light to what is behind it (glowMaterial in shaders.js)
import * as THREE from './three.module.min.js';
import { hash2, smooth } from './util.js';
import { centre, base, yarn, YARN, FRONT, ZONE, seed } from './path.js';
import { U, glowMaterial } from './shaders.js';

const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
export const SLICE = 0, ROUND = 1, WINDOW = 2, LOW = 3; // a slice of a tunnel; round something; out of a window, down on to the street; lying along the ground
export class Glow {
  constructor(group, n) { this.mesh = new THREE.InstancedMesh(quad(), glowMaterial(), n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.count = 0; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m = new THREE.Matrix4(); group.add(this.mesh); }
  // how far across and up it reaches, how far off you can see it, what colour, and how much of it. side: for a window, which way it faces
  add(sort, x, y, z, w, h, far, c, k, side = 0) { const o = this.mesh, e = this.m.elements; if (o.count >= o.instanceMatrix.count) return; e.fill(0); e[0] = w; e[1] = h; e[2] = sort; e[3] = far; e[4] = c[0] * k; e[5] = c[1] * k; e[6] = c[2] * k; e[7] = side; e[12] = x; e[13] = y; e[14] = z; e[15] = 1; o.setMatrixAt(o.count++, this.m); }
  done() { const o = this.mesh; o.visible = o.count > 0; if (!o.count) return; o.instanceMatrix.clearUpdateRanges(); o.instanceMatrix.addUpdateRange(0, o.count * 16); o.instanceMatrix.needsUpdate = true; }
}

const CELL_ = 8, CELLS = YARN / CELL_, TONES = [[1, .60, .24], [1, .60, .24], [1, .74, .42], [1, .36, .46], [.42, .78, 1]], OVER = [[1, .56, .22], [1, .62, .30], [1, .34, .44], [.30, .80, .85]];
// which of the windows along a street throw their light out on to the snow: a colour, or nothing, for every 8 m of each side. The snow reads the same list (uStreetMap)
export function windows(n) { const l = []; for (let i = 0; i < CELLS; i++) for (const s of [0, 1]) { const h = q => hash2(n.n * 131 + i * 2 + s + seed * 101, 300 + q); l.push(h(0) < .62 ? { i, s, c: TONES[Math.floor(h(1) * TONES.length)], k: .6 + .6 * h(2), at: (i + .5) * CELL_ + (h(3) - .5) * 4 } : null); } return l; }

export class Haze {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group); this.glow = new Glow(this.group, 190); this.data = new Uint8Array(CELLS * 2 * 4); const x = U.uStreetMap.value = this.map = new THREE.DataTexture(this.data, CELLS, 2); x.minFilter = x.magFilter = THREE.NearestFilter; x.needsUpdate = true;
  }
  update(S, off, level, terrain, lattice) {
    const g = this.glow, night = U.uNight.value, st = U.uStreet.value; g.mesh.count = 0; st.z = 0; const n = yarn(S.t, 260), dusk = Math.max(night, .42); /* there is not much day under a roof like that, so the windows are lit there all the time */ if (night < .02 && !n) { g.done(); return; }
    // over the towns, the nearest of the streets that hang about you
    if (level > 0 && night > .02) { const a = this.at; if (!a || this.lat !== lattice.cache || Math.hypot(a[0] - S.x, a[1] - S.y, a[2] - S.t) > 70) { this.at = [S.x, S.y, S.t]; this.lat = lattice.cache; this.towns = lattice.around(S.x, S.y, S.t + 260, 330).filter(b => b.t > S.t - 60 && Math.hypot(b.x - S.x, b.y - S.y) > 62 * b.s + 20).map(b => ({ b, h: hash2(Math.round(b.x) * 7 + Math.round(b.y), Math.round(b.t)) })).filter(o => o.h < .5).sort((p, q) => Math.hypot(p.b.t - S.t, p.b.x - S.x) - Math.hypot(q.b.t - S.t, q.b.x - S.x)).slice(0, [0, 8, 14, 22][level]); }
      for (const { b, h } of this.towns) { const d = Math.hypot(b.x - S.x, b.y - S.y, b.t - S.t); g.add(ROUND, b.x - off.x, b.y - off.y, -b.t - off.z, 74 * b.s, 52 * b.s, 700, OVER[Math.floor(h * 8) % 4], .15 * night * smooth(20, 120, d) * (1 - smooth(480, 640, d))); } }
    // round the lamps beside the run, and on the ground under them
    if (night > .02) for (const o of terrain.lit) { const d = o.t - S.t; if (d < -12 || d > [160, 260, 360, 420][level]) continue; const X = o.x - off.x, Y = o.y - off.y, Z = -o.t - off.z, c = [o.c.r, o.c.g, o.c.b], k = o.w * night; g.add(ROUND, X, Y, Z, 4.6, 4.2, 440, c, .34 * k); if (level > 0) g.add(LOW, X, o.y0 + 1.3 - off.y, Z, 9, 1.7, 300, c, .20 * k); }
    // and along a street of yarn, if there is one here
    if (n) { const key = `${seed} ${n.n}`; if (this.key !== key) { this.key = key; this.list = windows(n); this.data.fill(0); this.list.forEach((w, q) => { if (w) this.data.set([...w.c.map(v => Math.round(v * 255 * w.k / 1.2)), Math.round((w.at / CELL_ - w.i) * 255)], ((q & 1) * CELLS + (q >> 1)) * 4); }); this.map.needsUpdate = true; }
      st.set(-n.from - off.z, YARN, dusk, 1); const many = level > 1 ? [-.75, 0, .75] : [0]; for (const w of this.list) { if (!w) continue; const t = n.from + w.at; if (t < S.t - 6 || t > S.t + 130) continue; const x = centre(t) + (w.s ? 1 : -1) * (FRONT - .6) - off.x, y = base(t) - off.y; for (const d of many) g.add(WINDOW, x, y, -t - d - off.z, 6.4, 3.5, 135, w.c, .42 * w.k * dusk / many.length ** .6, w.s ? -1 : 1); }
      for (let i = 0; i < 9; i++) { const t = n.from + 16 + i * 28; if (t > S.t - 10) g.add(ROUND, centre(t) - off.x, base(t) + 3.4 - off.y, -t - off.z, 11, 5.5, 260, [1, .58, .30], .11 * dusk); } }
    g.done();
  }
  warm(on) { this.glow.mesh.count = on ? 1 : 0; this.glow.mesh.visible = on; }
}
