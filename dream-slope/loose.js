// Things left standing about that go flying when you ride into them: wool in its street (yarn.js), and what is lying around in the railway's tunnels and
// at the fair. Each goes off in one piece, tumbling, and some of them spill. A ball of wool rolls on ahead of you down the hill with its thread coming off it.
// A site says what is where, what the ground under it is, and how far it can go to either side. Places are x, y and t, as in ride.js
import * as THREE from './three.module.min.js';
import { clamp } from './util.js';

const G = 9.8, LASTS = 11, rnd = (a, b) => a + (b - a) * Math.random(), SEE = 150, UP = new THREE.Vector3(0, 1, 0), THREAD = 90, NEAR = 30, STEP = .7;
export class Loose {
  // kinds: name to { make, shape: [half as wide, half as deep, how round, how tall], gives, sound, round, far: a simpler one for when it is a way off, spills: [what, how many, how big], thread: which colour }
  constructor(scene, material, kinds, most = 20) {
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); this.kinds = kinds; this.list = []; this.hits = []; this.site = null; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.one = new THREE.Vector3(1, 1, 1);
    this.all = []; for (const k of Object.values(kinds)) { const o = k.mesh = new THREE.InstancedMesh(k.make(), material, k.most || most); o.frustumCulled = false; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); this.all.push(o); if (k.far) { const f = k.off = new THREE.InstancedMesh(k.far(), material, k.most || most); f.frustumCulled = false; f.count = 0; f.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(f); this.all.push(f); } if (k.thread) { const t = k.line = new THREE.InstancedMesh(k.thread(), material, THREAD); t.frustumCulled = false; t.count = 0; k.laid = []; this.group.add(t); this.all.push(t); } }
  }
  // put a new lot out, or none
  set(site) { if (site?.key === this.site?.key) return; this.site = site; for (const k of Object.values(this.kinds)) if (k.laid) k.laid.length = 0; this.list = site ? site.list.map(o => this.make(o)) : []; this.hits = []; }
  make({ kind, x, y, t, ry = 0, s = 1 }) { const k = this.kinds[kind]; return { kind: 'loose', by: this, what: kind, x, y, t, ry, s, shape: k.shape, gives: k.gives, light: k.light !== false, sound: k.sound, gone: false, v: null, age: 0 }; }
  // ridden into, going v
  knock(o, S, v) {
    const k = this.kinds[o.what], ux = Math.sin(S.dir), ut = Math.cos(S.dir), off = (o.x - S.x) * ut - (o.t - S.t) * ux, side = Math.abs(off) > .05 ? Math.sign(off) : Math.random() < .5 ? -1 : 1, big = clamp(1.35 - .28 * o.s * (k.round ? 1 : .6), .7, 1.2), go = v * (k.round ? 1.05 : .95) * big + 3, a = side * (1.2 + .07 * v) * rnd(.5, 1.2);
    o.gone = true; o.age = 0; o.v = [ux * go + ut * a, (1.4 + .11 * v) * big, ut * go - ux * a]; o.q ??= new THREE.Quaternion().setFromAxisAngle(UP, o.ry); o.h = k.round ? o.s : o.shape[3] * o.s * .5; o.c = [o.x, o.y + o.h, o.t]; o.w = k.round ? [0, 0, 0] : [rnd(-4, 4) - ut * v * .35, rnd(-4, 4), rnd(-4, 4) + ux * v * .35]; o.back = k.round ? .45 : 1e9; o.last ??= k.laid ? [o.x, o.y + .03, o.t] : null;
    if (k.spills) { const [what, n, size] = k.spills; for (let i = 0; i < n; i++) { const e = this.make({ kind: Array.isArray(what) ? what[i % what.length] : what, x: o.x + rnd(-.3, .3), y: o.y + o.h * rnd(.6, 1.4), t: o.t + rnd(-.3, .3), s: size * rnd(.8, 1.25) }); e.bit = true; this.knock(e, S, v * rnd(.35, 1)); e.v[0] += rnd(-3, 3); e.v[1] += rnd(0, 3.5); e.v[2] += rnd(-2, 2); e.back = 1e9; this.list.push(e); } }
    for (const q of k.round ? [] : this.hits) if (q !== o && !q.gone && Math.hypot(q.x - o.x, q.t - o.t) < 1.3 && v > 4) this.knock(q, S, v * .55); // and whatever stood right by it
  }
  update(dt, S, off) {
    this.group.visible = !!this.site; if (!this.site) return; const { floor, walls, see = SEE } = this.site, M = this.m, e = M.elements; for (const o of this.all) o.count = 0; this.hits = []; const n = Math.max(1, Math.ceil(dt / (1 / 60))), h = dt / n;
    if (this.list.some(o => o.v)) this.list = this.list.filter(o => !o.v || o.age < (o.bit || !this.kinds[o.what].round ? LASTS : LASTS * 3) && o.t > S.t - 60 && o.c[1] > S.y - 300);
    for (const o of this.list) {
      const k = this.kinds[o.what]; if (Math.abs(o.t - S.t) > see + 20) continue;
      if (o.v) { o.age += dt; const c = o.c, v = o.v, r = k.round ? o.s : Math.min(.3, Math.max(.08, o.h * .35)), still = Math.hypot(...v) < .25 && o.age > 2;
        if (!still) { const y0 = floor(c[0], c[2]), gx = floor(c[0] + .5, c[2]) - y0, gt = floor(c[0], c[2] + .5) - y0, nx = -gx * 2, nt = -gt * 2, l = Math.hypot(nx, 1, nt); for (let i = 0; i < n; i++) { v[1] -= G * h; c[0] += v[0] * h; c[1] += v[1] * h; c[2] += v[2] * h; const d = (c[1] - floor(c[0], c[2])) / l - r; if (d < 0) { c[1] -= d * l; const vn = (nx * v[0] + v[1] + nt * v[2]) / l; if (vn < 0) { const j = -vn * (1 + (vn < -1.5 ? k.round ? .42 : .25 : 0)) / l; v[0] += nx * j; v[1] += j; v[2] += nt * j; } const f = Math.exp(-(k.round ? o.bit ? .9 : .32 : 1.9) * h); v[0] *= f; v[1] *= f; v[2] *= f; const R = Math.max(.12, r); o.w[0] += (-v[2] / R - o.w[0]) * .3; o.w[1] *= .96; o.w[2] += (-v[0] / R - o.w[2]) * .3; } } walls?.(c, v, r); // it is turned by the ground going by under it
          const w = Math.hypot(...o.w); if (w > .01) o.q.premultiply(this.q.setFromAxisAngle(this.a.set(o.w[0] / w, o.w[1] / w, o.w[2] / w), w * dt)); }
        o.x = c[0]; o.t = c[2]; o.y = c[1] - o.h; if (o.age > o.back) { o.gone = false; o.back = 1e9; }
        if (o.last && !o.bit) { const p = o.last, d = Math.hypot(c[0] - p[0], c[2] - p[2]); if (d > STEP) { const q = [c[0] + .1 * Math.sin(o.age * 9), floor(c[0], c[2]) + .035, c[2]]; k.laid.push([p, q]); if (k.laid.length > THREAD - 1) k.laid.shift(); o.last = q; } }
      }
      if (!o.gone && Math.abs(o.t - S.t) < 12) this.hits.push(o); const mesh = k.off && Math.abs(o.t - S.t) > NEAR ? k.off : k.mesh; if (mesh.count >= mesh.instanceMatrix.count) continue;
      if (o.q) { this.a.set(0, -o.h, 0).applyQuaternion(o.q); if (k.round) this.a.set(0, 0, 0); M.compose(this.b.set(o.c[0] - off.x + this.a.x, o.c[1] - off.y + this.a.y, -o.c[2] - off.z + this.a.z), o.q, this.one.set(o.s, o.s, o.s)); } else M.compose(this.b.set(o.x - off.x, o.y - off.y + (k.round ? o.s * .94 : 0), -o.t - off.z), this.q.setFromAxisAngle(UP, o.ry), this.one.set(o.s, o.s, o.s));
      const last = o.bit || !k.round ? LASTS : LASTS * 3, far = Math.hypot(o.x - S.x, o.t - S.t) + 4; e[3] = 0; e[7] = o.v && o.age > last - 1.4 ? far / (.86 + .14 * clamp((last - o.age) / 1.4)) : see; mesh.setMatrixAt(mesh.count++, M);
    }
    for (const k of Object.values(this.kinds)) if (k.laid) for (const [p, q] of k.laid) { const x = q[0] - p[0], y = q[1] - p[1], z = p[2] - q[2], l = Math.hypot(x, y, z) || 1; M.compose(this.b.set(p[0] - off.x, p[1] - off.y, -p[2] - off.z), this.q.setFromUnitVectors(UP, this.a.set(x / l, y / l, z / l)), this.one.set(1, l * 1.06, 1)); e[3] = 0; e[7] = SEE; k.line.setMatrixAt(k.line.count++, M); }
    for (const o of this.all) { o.visible = o.count > 0; if (o.count) { o.instanceMatrix.clearUpdateRanges(); o.instanceMatrix.addUpdateRange(0, o.count * 16); o.instanceMatrix.needsUpdate = true; } }
  }
  warm(on) { this.group.visible = on; for (const o of this.all) { o.count = on ? 1 : 0; o.visible = on; if (on) { o.instanceMatrix.array[3] = 0; o.instanceMatrix.array[7] = 1e5; } } }
}
