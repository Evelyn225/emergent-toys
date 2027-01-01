// The little train beside the run, to look at: where each piece of it is drawn, how much of it, and its steam. coaches.js is what it is
// made of, and tramway.js says where it is
import * as THREE from './three.module.min.js';
import { clamp, smooth } from './util.js';
import { Tramway, CARS, LONG_ } from './tramway.js';
import { tram, HOOD } from './path.js';
import { solidMaterial, steamMaterial } from './shaders.js';
import { coach, lamps, flat, ramp, front, track } from './coaches.js';

const NEAR = 64, PUFFS = 128, LIFE = 5.4; // metres within which you are shown all of it; how much steam there can be at once, and for how many seconds
const card = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

export class Tram {
  over = null; // the same train, a bit earlier, going across in front of you (crossing.js)
  constructor(group, on) {
    this.way = new Tramway(on); this.group = new THREE.Group(); this.group.visible = false; group.add(this.group); const mat = solidMaterial({ cap: .12, firm: true }), bare = solidMaterial({ cap: .5, firm: true }), inst = (g, n, m = mat) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.count = 0; this.group.add(o); return o; };
    for (const m of [mat, bare]) m.uniforms.uClear = { value: 0 }; // other things melt away in front of the camera. This is what you are standing on
    const both = (make, n) => { const o = inst(make(false), n); o.fine = inst(make(true), n); let k = 0; o.fine.onBeforeRender = (r, s, cam) => { k = o.fine.count; if (cam.isOrthographicCamera) o.fine.count = 0; }; o.fine.onAfterRender = () => { o.fine.count = k; }; return o; }; // the plainer one is enough to throw a shadow
    this.rails = inst(track(), 290, bare); this.cars = { ramp: both(ramp, 1), coach: both(f => coach(3, f), 4), other: both(f => coach(8, f), 4), flat: both(flat, 2), lamps: both(lamps, 1), engine: both(front, 1) };
    this.steam = inst(card(), PUFFS, steamMaterial()); this.steam.renderOrder = 2; this.puffs = Array.from({ length: PUFFS }, () => ({ age: 99, life: 1 })); this.n = this.beat = this.hiss = this.count = 0;
    this.all = [this.rails, ...Object.values(this.cars).flatMap(o => [o, o.fine]), this.steam]; this.m = new THREE.Matrix4(); this.X = new THREE.Vector3(); this.Y = new THREE.Vector3(); this.Z = new THREE.Vector3(); this.q = {};
  }
  // it is there from lo to hi metres away, and comes and goes a grain at a time around those
  put(o, t, off, lo, hi, line = this.way.line, by = 0) { if (o.count >= o.instanceMatrix.count) return; const q = this.way.at(t, this.q, line); const c = Math.cos(q.a), s = Math.sin(q.a); this.Z.set(-s, -q.g * c, c); this.X.set(c, 0, s); this.Y.crossVectors(this.Z, this.X).normalize(); if (by) this.Z.divideScalar(c); /* on a slope there is more line to a metre of map: a car is that much longer, and meets the next one, and so do the rails, that are laid out by the map */ this.m.makeBasis(this.X, this.Y, this.Z).setPosition(q.x - off.x, q.y - off.y, -t - off.z); this.m.elements[3] = lo; this.m.elements[7] = hi; o.setMatrixAt(o.count++, this.m); }
  puff(o) { Object.assign(this.puffs[this.n++ % PUFFS], { age: 0, seed: Math.random(), dx: 0, dt: 0, out: 0 }, o); }
  update(dt, S, off, eye) {
    const T = this.way, l = T.line; for (const o of this.all) o.count = 0; const near = l || tram(S.t) || tram(S.t + 1000); this.group.visible = !!near; if (!near) return; const n = l || T.lay(near); // the line is there whether or not there is anything on it
    for (let t = Math.max(n.from - HOOD + 10, Math.ceil((S.t - 80) / 4) * 4) + 2; t < Math.min(n.to + HOOD - 10, S.t + 1000); t += 4) this.put(this.rails, t, off, 0, 1000, n, 1);
    if (l) { let k = 0; for (const c of CARS) { if (c.kind === 'tender') continue; const mid = c.kind === 'engine' ? LONG_ - 6.8 : (c.a + c.b) / 2, t = T.place(mid), o = c.kind === 'coach' ? k++ % 2 ? this.cars.other : this.cars.coach : this.cars[c.kind]; if (t < l.from - HOOD + 8 || t > l.to + HOOD - 8) continue; /* deep in the hill */ this.put(o, t, off, NEAR, 1400); if (Math.hypot(this.q.x - off.x - eye.x, this.q.y - off.y - eye.y, -t - off.z - eye.z) < NEAR + 2) this.put(o.fine, t, off, 0, NEAR); }
      this.breathe(dt, T, l); }
    this.drift(dt, off, eye, !!l || !!this.over?.out); for (const o of this.all) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; }
  }
  // out of the chimney with every stroke, the fourth the heaviest, and a little from the cylinders, low down, first one side and then the other
  breathe(dt, T, l) {
    const head = T.place(LONG_ - 2.25), v = T.v; if (head > l.to - 1 || head < l.from + 1) return; const q = T.at(head, this.q), s = Math.sin(q.a), c = Math.cos(q.a);
    for (this.beat += dt * clamp(v, 9, 40); this.beat > 1.1; this.beat -= 1.1) { const hard = this.count++ % 4 === 0; this.puff({ x: q.x, y: q.y + 3.85, t: head - Math.random() * .6, r: (hard ? 2.5 : 1.9) * (.85 + .3 * Math.random()), r0: .50, a: hard ? .92 : .74, soot: hard ? .55 : .30, up: 3.1 + Math.random() * .7, dx: s * v * .5, dt: c * v * .5, life: LIFE * (.8 + .3 * Math.random()), fire: 1 }); }
    if ((this.hiss -= dt * clamp(v / 20, .4, 1.6)) < 0) { this.hiss = .22; const sd = this.count & 1 ? 1 : -1, t = head + .4; this.puff({ x: q.x + c * sd * 1.45, y: q.y + .75, t: t - s * sd * 1.45, r: .95, r0: .14, a: .50, soot: 0, up: .5, dx: s * v * .8 + c * sd * 3.2, dt: c * v * .8 - s * sd * 3.2, life: 1.1, fire: 0 }); }
  }
  // it is thrown up, slows, swells, and then belongs to the wind. The furthest is drawn first
  drift(dt, off, eye, on) {
    const l = this.seen ||= []; l.length = 0; for (const p of this.puffs) { if (!on) p.age = 99; if ((p.age += dt) >= p.life) continue; const a = p.age, go = (1 - Math.exp(-2.2 * a)) / 2.2, w = p.seed * 6.283; p.X = p.x + p.dx * go + a * (.55 + .35 * Math.sin(w * 3)) + .22 * Math.sin(a * 1.7 + w) * a; p.Y = p.y + p.up * (1 - Math.exp(-1.7 * a)) + .5 * a; p.T = p.t + p.dt * go - a * .3 + .18 * Math.cos(a * 1.4 + w * 2) * a; p.D = Math.hypot(p.X - off.x - eye.x, p.Y - off.y - eye.y, -p.T - off.z - eye.z); l.push(p); }
    l.sort((a, b) => b.D - a.D); const e = this.m.elements; for (const p of l) { const u = p.age / p.life; e.fill(0); e[15] = 1; e[0] = p.r0 + p.r * (1 - Math.exp(-p.age * .80 * (p.life < 2 ? 3 : 1))); e[1] = p.seed; e[2] = u; e[4] = p.a * smooth(0, .008, u) * (1 - smooth(.55, 1, u)); e[5] = p.soot * Math.exp(-p.age * .55); e[6] = p.fire * Math.exp(-p.age * 3.2); e[12] = p.X - off.x; e[13] = p.Y - off.y; e[14] = -p.T - off.z; this.steam.setMatrixAt(this.steam.count++, this.m); }
  }
  warm(on) { this.group.visible = on; for (const o of this.all) { o.count = on ? 1 : 0; o.visible = on; } }
}
