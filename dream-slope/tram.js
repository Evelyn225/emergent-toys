// The little train beside the run, to look at: where each piece of it is drawn, and how much of it. metro.js is what it is
// made of, and tramway.js says where it is
import * as THREE from './three.module.min.js';
import { Tramway, CARS } from './tramway.js';
import { tram, HOOD } from './path.js';
import { solidMaterial } from './shaders.js';
import { track } from './coaches.js';
import { coach, flat, ramp, front } from './metro.js';

const NEAR = 64; // metres within which you are shown all of it

export class Tram {
  over = null; // the same train, a bit earlier, going across in front of you (crossing.js)
  constructor(group, on) {
    this.way = new Tramway(on); this.group = new THREE.Group(); this.group.visible = false; group.add(this.group); const mat = solidMaterial({ carriage: true }), bare = solidMaterial({ cap: .5 }), inst = (g, n, m = mat) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.count = 0; this.group.add(o); return o; };
    for (const m of [mat, bare]) m.uniforms.uClear = { value: 0 }; // other things melt away in front of the camera. This is what you are standing on
    const both = (make, n) => { const o = inst(make(false), n); o.fine = inst(make(true), n); let k = 0; o.fine.onBeforeRender = (r, s, cam) => { k = o.fine.count; if (cam.isOrthographicCamera) o.fine.count = 0; }; o.fine.onAfterRender = () => { o.fine.count = k; }; return o; }; // the plainer one is enough to throw a shadow
    this.rails = inst(track(), 290, bare); this.cars = { ramp: both(ramp, 1), coach: both(f => coach(0, f), 4), other: both(f => coach(1, f), 4), flat: both(flat, 2), front: both(front, 1) };
    this.all = [this.rails, ...Object.values(this.cars).flatMap(o => [o, o.fine])]; this.m = new THREE.Matrix4(); this.X = new THREE.Vector3(); this.Y = new THREE.Vector3(); this.Z = new THREE.Vector3(); this.q = {};
  }
  // it is there from lo to hi metres away, and comes and goes a grain at a time around those
  put(o, t, off, lo, hi, line = this.way.line, by = 0) { if (o.count >= o.instanceMatrix.count) return; const q = this.way.at(t, this.q, line); const c = Math.cos(q.a), s = Math.sin(q.a); this.Z.set(-s, -q.g * c, c); this.X.set(c, 0, s); this.Y.crossVectors(this.Z, this.X).normalize(); if (by) this.Z.divideScalar(c); /* on a slope there is more line to a metre of map: a car is that much longer, and meets the next one, and so do the rails, that are laid out by the map */ this.m.makeBasis(this.X, this.Y, this.Z).setPosition(q.x - off.x, q.y - off.y, -t - off.z); this.m.elements[3] = lo; this.m.elements[7] = hi; o.setMatrixAt(o.count++, this.m); }
  update(dt, S, off, eye) {
    const T = this.way, l = T.line; for (const o of this.all) o.count = 0; const near = l || tram(S.t) || tram(S.t + 1000); this.group.visible = !!near; if (!near) return; const n = l || T.lay(near); // the line is there whether or not there is anything on it
    for (let t = Math.max(n.from - HOOD + 10, Math.ceil((S.t - 80) / 4) * 4) + 2; t < Math.min(n.to + HOOD - 10, S.t + 1000); t += 4) this.put(this.rails, t, off, 0, 1000, n, 1);
    if (l) { let k = 0; for (const c of CARS) { const t = T.place((c.a + c.b) / 2), o = c.kind === 'coach' ? k++ % 2 ? this.cars.other : this.cars.coach : this.cars[c.kind]; if (t < l.from - HOOD + 8 || t > l.to + HOOD - 8) continue; /* deep in the hill */ this.put(o, t, off, NEAR, 1400); if (Math.hypot(this.q.x - off.x - eye.x, this.q.y - off.y - eye.y, -t - off.z - eye.z) < NEAR + 2) this.put(o.fine, t, off, 0, NEAR); } }
    for (const o of this.all) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; }
  }
  warm(on) { this.group.visible = on; for (const o of this.all) { o.count = on ? 1 : 0; o.visible = on; } }
}
