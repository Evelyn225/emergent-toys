// The railway crossing, to look at: the line over the run, a striped bar on each side that comes down, two red lamps on each post, and the little train
// going across. crossing.js says what it is doing; the train and its steam are the ones that run beside you further on (tram.js)
import * as THREE from './three.module.min.js';
import { merge, paint, clamp, smooth } from './util.js';
import { crossing, centre, base, MOUTH } from './path.js';
import { ARM, BAR, RAIL, AHEAD } from './crossing.js';
import { LONG_, CARS } from './tramway.js';
import { box, pipe } from './train.js';
import { track, crossingDepths } from './coaches.js';
import { Glow, ROUND } from './haze.js';
import { U, solidMaterial } from './shaders.js';

const PI = Math.PI, Q = PI / 2, YELLOW = [.95, .62, .03], BLACK = [.03, .03, .035], IRON = [.30, .31, .34], RED = [1, .06, .035], OAK = [.40, .27, .17], NEAR = 64, SMALL = .55; // SMALL: its own mouths, against the big tunnels'
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), LAMPS = [[-.50, 2.35], [.50, 2.35]];
export function mast() { // it stands beside the run and faces back up the hill
  const l = []; for (let i = 0; i < 9; i++) l.push(pipe(.09, .09, .42, 0, .11 + i * .42, 0, i & 1 ? BLACK : YELLOW, i & 1 ? .5 : 1.04, 10)); l.push(box(.5, .5, .42, 0, .05, 0, IRON), box(.34, .46, .30, 0, BAR, 0, IRON, .4), pipe(.13, .13, .40, 0, BAR, 0, BLACK, .4, 12, Q));
  for (const s of [-1, 1]) for (const [d, w, c] of [[0, .92, YELLOW], [.62, .34, BLACK], [-.62, .34, BLACK], [.86, .16, YELLOW], [-.86, .16, YELLOW]]) l.push(paint(new THREE.BoxGeometry(w, .24, .04), c, c === BLACK ? .5 : 1.04, at(d * Math.cos(.72), 3.25 + s * d * Math.sin(.72), .11 + s * .022, 0, 0, s * .72))); // a cross, in stripes
  l.push(box(1.2, .08, .08, 0, LAMPS[0][1], .04, IRON)); for (const [x, y] of LAMPS) l.push(pipe(.33, .33, .05, x, y, .08, BLACK, .6, 18, Q), pipe(.20, .22, .12, x, y, .14, BLACK, .5, 16, Q), box(.44, .03, .22, x, y + .22, .20, BLACK), pipe(.165, .165, .04, x, y, .19, [.30, .025, .02], .25, 16, Q));
  l.push(pipe(.02, .20, .12, 0, 3.98, 0, IRON, .3, 14), pipe(.20, .20, .05, 0, 3.89, 0, [.62, .50, .22], .3, 14)); return merge(l); // the bell
}
export const lit = () => merge([pipe(.17, .17, .03, 0, 0, 0, RED, 6, 16, Q)]);
export function arm() { // from what it turns on, out along x
  const l = [], n = 9, w = (ARM + .32) / n; for (let i = 0; i < n; i++) l.push(box(w, .20 - .07 * i / n, .07, (i + .5) * w - .05, 0, 0, i & 1 ? BLACK : YELLOW, i & 1 ? .6 : 1.06)); l.push(box(.8, .12, .12, -.45, 0, 0, IRON), box(.36, .44, .24, -.84, 0, 0, BLACK, .5));
  for (const x of [ARM * .36, ARM * .68, ARM - .14]) l.push(pipe(.075, .075, .10, x, .13, 0, RED, 5, 10)); return merge(l);
}
export function deck() { const l = []; for (const [z, w] of [[0, 1.24], [1.24, .85], [-1.24, .85]]) for (let i = 0; i < 9; i++) l.push(box(1.03, .10, w, -4.4 + i * 1.1, -.045 + (i * 5 % 3) * .006, z, OAK.map(v => v * (.8 + (i * 7 % 5) * .09)), .9)); return merge(l); } // boards between the rails, to ride over

export class Barrier {
  constructor(scene, way, tram, haze) {
    this.way = way; this.tram = tram; this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); const solid = solidMaterial({ cap: .75 }), bare = solidMaterial({ cap: .3 }), clean = solidMaterial({ cap: 0 }), inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; };
    clean.uniforms.uClear = { value: 0 }; // the camera behind you goes over the bar, so it needn't melt away in front of it
    // Keep the surface under the board visible when the chase camera comes close.
    const floor = solidMaterial({ cap: .3, firm: true });
    floor.uniforms.uClear = { value: 0 };
    this.rails = inst(track(), floor, 26); this.deck = inst(deck(), floor, 1); this.masts = inst(mast(), solid, 2); this.arms = inst(arm(), clean, 2); this.lit = inst(lit(), bare, 4); this.dark = inst(crossingDepths(), bare, 2); this.all = [this.rails, this.deck, this.masts, this.arms, this.lit, this.dark]; this.glow = new Glow(haze, 8); this.m = new THREE.Matrix4(); this.s = new THREE.Matrix4(); this.beat = 0;
  }
  put(o, x, y, z, turn = 0, lo = 0, hi = 900, roll = 0, k = 1) { if (o.count >= o.instanceMatrix.count) return; this.m.makeRotationY(turn); if (roll) this.m.multiply(this.s.makeRotationZ(roll)); if (k !== 1) this.m.multiply(this.s.makeScale(k, k, k)); this.m.setPosition(x, y, z); this.m.elements[3] = lo; this.m.elements[7] = hi; o.setMatrixAt(o.count++, this.m); }
  update(dt, S, off, eye) {
    for (const o of this.all) o.count = 0; this.glow.mesh.count = 0; const c = crossing(S.t + 400, 500); this.group.visible = !!c; if (!c) { this.glow.done(); return; }
    const W = this.way, x0 = centre(c.t), X = x0 - off.x, Y = base(c.t) - off.y, Z = -c.t - off.z, live = W.c?.t === c.t ? W : null, down = live ? smooth(0, 1, live.down) : 0, bx = centre(c.t - AHEAD) - off.x, bz = Z + AHEAD, by = base(c.t - AHEAD) - off.y;
    for (let x = -MOUTH - 2; x <= MOUTH + 2; x += 4) this.put(this.rails, X + x, Y + RAIL, Z, Q); this.put(this.deck, X, Y + .03, Z); for (const s of [-1, 1]) this.put(this.dark, X + s * MOUTH, Y, Z, -s * Q, 0, 900, 0, SMALL);
    for (const s of [-1, 1]) { const x = bx + s * (ARM + .35), up = (1 - down) * 1.42 + (live ? live.swing : 0); this.put(this.masts, x, by, bz); this.put(this.arms, x - s * .05, by + BAR, bz - .14, s > 0 ? PI : 0, 0, 900, up); // the bars come up on their own sides
      if (live?.on_) { const [lx, ly] = LAMPS[live.beat & 1]; this.put(this.lit, x + lx, by + ly, bz + .22); this.glow.add(ROUND, x + lx, by + ly, bz + .3, .85, .85, 420, RED, .55); this.glow.add(ROUND, x + lx, by + ly - .3, bz + .4, 5.5, 4.2, 420, RED, .10 + .22 * U.uNight.value); } }
    if (live?.out && !this.tram.way.line) this.train(dt, live, off, eye, X, Y, Z); this.glow.done(); for (const o of this.all) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; }
  }
  train(dt, W, off, eye, X, Y, Z) { // the same coaches, in the same order
    const T = this.tram, tail = W.head - LONG_; let k = 0; T.group.visible = true;
    for (const c of CARS) { if (c.kind === 'tender') continue; const front = c.kind === 'engine', a = tail + (front ? CARS.at(-2).a : c.a), b = tail + c.b, mid = front ? W.head - 6.8 : (a + b) / 2, o = c.kind === 'coach' ? k++ % 2 ? T.cars.other : T.cars.coach : T.cars[c.kind]; if (b < -MOUTH - 1 || a > MOUTH + 1) continue; // inside the hill
      const x = X - mid; this.put(o, x, Y + RAIL, Z, Q, NEAR, 1400); if (Math.hypot(x - eye.x, Y - eye.y, Z - eye.z) < NEAR + 2) this.put(o.fine, x, Y + RAIL, Z, Q, 0, NEAR); for (const q of [o, o.fine]) { q.visible = q.count > 0; q.instanceMatrix.needsUpdate = true; } }
    const at_ = W.head - 2.25; if (Math.abs(at_) < MOUTH - 1) for (this.beat += dt * clamp(W.v, 9, 40); this.beat > 1.1; this.beat -= 1.1) { const hard = (this.n = (this.n || 0) + 1) % 4 === 0; T.puff({ x: W.x - at_, y: W.y + 3.85, t: W.c.t, r: (hard ? 2.5 : 1.9) * (.85 + .3 * Math.random()), r0: .5, a: hard ? .92 : .74, soot: hard ? .55 : .3, up: 3.1 + Math.random() * .7, dx: -W.v * .5, dt: 0, life: 5.4 * (.8 + .3 * Math.random()), fire: 1 }); }
    if (Math.abs(W.head) < MOUTH) this.glow.add(ROUND, X - W.head, Y + 2.98, Z, 3.2, 2.8, 500, [1, .86, .6], .28);
  }
  warm(on) { this.group.visible = on; for (const o of this.all) { o.count = on ? 1 : 0; o.visible = on; } this.glow.mesh.count = on ? 1 : 0; this.glow.mesh.visible = on; }
}
