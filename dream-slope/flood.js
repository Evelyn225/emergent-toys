// Now and then a few stadium lights stand along the run, on tall masts, each looking down on the snow from the side. By day they are off.
// As it gets dark they come on, one after another, and you can see the light coming down through the air. Where they stand is asked by the hill (terrain.js)
import * as THREE from './three.module.min.js';
import { merge, paint, hash2, smooth } from './util.js';
import { box, pipe } from './train.js';
import { beam } from './coaches.js';
import { centre, heading, halfWidth, seed, ZONE } from './path.js';
import { beamMaterial, solidMaterial, U } from './shaders.js';
import { Glow, ROUND, LOW } from './haze.js';

export const TALL = 17.2, SHARE = .5, COLD = [.80, .92, 1]; // how high the lamps are, the share of stretches that have some, and their colour
const IRON = [.20, .22, .25], PALE = [.62, .65, .68], DARK = [.05, .055, .065], GLASS = [.50, .56, .60], ORANGE = [.85, .30, .06], LIT = [.86, .95, 1], TILT = .62;
const lamps = f => { const l = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) l.push(f((i - 1.5) * 1.02, (r - 1) * .92)); return l; };
const spot = (y, z, out, g) => g.applyMatrix4(new THREE.Matrix4().makeRotationZ(-Math.PI / 2)).applyMatrix4(new THREE.Matrix4().makeTranslation(out, z, y)).applyMatrix4(new THREE.Matrix4().makeRotationZ(-TILT)).applyMatrix4(new THREE.Matrix4().makeTranslation(.55, TALL, 0)); // on the frame, which leans out over the run
// the mast. +x is towards the run
export function mast() {
  const l = [pipe(.62, .72, .9, 0, .15, 0, PALE, .9, 10)], at = (i, y) => { const a = i / 3 * Math.PI * 2 + .5, r = .52 - .30 * y / TALL; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let i = 0; i < 3; i++) { for (let y = .4; y < 16; y += 5.2) beam(l, at(i, y), at(i, Math.min(16.2, y + 5.2)), .13, .13, y > 10 ? ORANGE : IRON, .6); for (let j = 0; j < 12; j++) { const y = .6 + j * 1.3; beam(l, at(i, y), at((i + 1) % 3, y + 1.3), .055, .055, IRON, .6); } }
  l.push(box(1.7, .10, 4.6, -.1, 15.4, 0, IRON, .7)); for (const s of [-1, 1]) for (const y of [15.95, 16.4]) l.push(box(.05, .05, 4.6, -.1 + s * .82, y, 0, ORANGE, .6)); // somewhere to stand to change a bulb
  l.push(spot(0, 0, -.12, box(3.1, .12, 4.5, 0, 0, 0, IRON, .7))); for (const s of [-1, 1]) beam(l, [-.2, 15.4, s * 1.2], [.35, TALL + .5, s * 1.2], .12, .12, IRON, .6);
  l.push(...lamps((y, z) => spot(y, z, .12, pipe(.44, .30, .42, 0, 0, 0, DARK, .6, 12))), ...lamps((y, z) => spot(y, z, .34, pipe(.38, .38, .02, 0, 0, 0, GLASS, .15, 12)))); return merge(l);
}
export const lenses = () => merge(lamps((y, z) => spot(y, z, .37, pipe(.40, .40, .02, 0, 0, 0, LIT, 5.5, 12)))); // the same glass, on
const cone = () => { const g = new THREE.CylinderGeometry(.10, 1, 1, 20, 1, true); g.translate(0, -.5, 0); return g; };

// the masts on the kth strip of the hill: none, nearly always
export function floods(k, LEN = 48) {
  const t0 = k * LEN, n = Math.floor(t0 / ZONE), h = q => hash2(n * 7 + seed * 101, 611 + q); if (n < 0 || h(0) >= SHARE) return []; const first = Math.ceil(n * ZONE / LEN) + 5 + Math.floor(h(1) * 42), i = k - first; if (i < 0 || i >= 2 + Math.floor(h(2) * 3)) return [];
  const sg = (i + (h(3) < .5 ? 1 : 0)) % 2 ? 1 : -1, t = t0 + LEN / 2 + 10 * (h(4 + i) - .5), a = halfWidth(t) + 7.5 + 2.5 * h(10 + i); return [{ kind: 'flood', x: centre(t) + sg * a, t, ry: -heading(t) + (sg > 0 ? Math.PI : 0), sg, at: .10 + .22 * h(20 + i) }]; // at: how dark it has to be before that one comes on
}
export class Floods {
  constructor(scene) { this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); const inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; }; this.on = inst(lenses(), solidMaterial({}), 12); this.rays = inst(cone(), beamMaterial(), 36); this.rays.renderOrder = 2; this.glow = new Glow(this.group, 30); this.m = new THREE.Matrix4(); this.e = new THREE.Euler(); this.X = new THREE.Vector3(); this.Y = new THREE.Vector3(); this.Z = new THREE.Vector3(); }
  static lit(o, night) { return smooth(o.at, o.at + .012, night) * (night < o.at + .05 && Math.sin(night * 4000 + o.t) < -.2 ? .25 : 1); } // it stutters once or twice as it comes on
  update(list, S, off, level) {
    const night = U.uNight.value; this.on.count = this.rays.count = this.glow.mesh.count = 0; this.group.visible = night > .05 && list.length > 0; if (!this.group.visible) return;
    for (const o of list) { const d = o.t - S.t, k = Floods.lit(o, night); if (k <= 0 || d < -140 || this.on.count >= 12) continue; const X = o.x - off.x, Y = o.y - off.y, Z = -o.t - off.z, c = Math.cos(o.ry), n = Math.sin(o.ry);
      this.m.makeRotationY(o.ry).setPosition(X, Y, Z); this.m.elements[7] = 1650; this.on.setMatrixAt(this.on.count++, this.m); const hx = X + c * 1.0, hy = Y + TALL, hz = Z - n * 1.0; // the middle of the lamps
      for (const u of level ? [-1, 0, 1] : [0]) { const far = 13.5; this.Y.set(hx - (X + c * far) - u * 9 * n, hy - (Y - 1.5), hz - (Z - n * far) - u * 9 * c); const L = this.Y.length(); this.X.crossVectors(this.Y, this.Z.set(0, 0, 1)).normalize().multiplyScalar(6.2); this.Z.crossVectors(this.X, this.Y).normalize().multiplyScalar(6.2); this.m.makeBasis(this.X, this.Y, this.Z).setPosition(hx, hy, hz); this.m.elements[7] = 620; this.m.elements[11] = (level ? .62 : 1.3) * k; this.rays.setMatrixAt(this.rays.count++, this.m); }
      this.glow.add(ROUND, hx, hy, hz, 9.5, 8, 1500, COLD, .62 * k * night); if (level) this.glow.add(LOW, X + c * 12, Y + 1.8, Z - n * 12, 17, 2.6, 420, COLD, .13 * k * night); }
    for (const o of [this.on, this.rays, this.glow.mesh]) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; }
  }
  warm(on) { this.group.visible = on; for (const o of [this.on, this.rays, this.glow.mesh]) { o.count = on ? 1 : 0; o.visible = on; } }
}
