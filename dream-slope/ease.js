// Nothing that you see changes how fast it is moving, or turning, from one frame to the next by more than it could. Most of the time these only pass on
// what they are given, at once, so your hands feel nothing of them. But when something jolts, because you have landed, or taken off, or hit something,
// they let go of it and come after it with a spring, carrying on the way they were going. It is only ever about the picture: where you are and what
// counts is up to ride.js, and is the same with or without them. Plain numbers, tested without a screen.
import { clamp } from './util.js';


// a spring that arrives without going past. x is where it is, v how fast it is going; w is how stiff
export function spring(o, to, w, dt) { const d = o.x - to, q = (o.v + w * d) * dt, e = Math.exp(-w * dt); o.v = (o.v - w * q) * e; o.x = to + (d + q) * e; return o.x; }
const fair = dt => clamp(dt * 60, .5, 2); // what a smooth movement can change by in a frame goes with how long the frame is

// a place, or any list of numbers. most: how much its speed may change in a sixtieth of a second. w: how stiff the spring is. far: the furthest it may be left behind.
// gone: what it has moved by between two frames, over and above its own speed, if it has been put somewhere else entirely
export class Carry {
  constructor(n, { most, w, far = 1e9, gone = 1e9 }) { Object.assign(this, { n, most, w, far, gone }); this.off = Array.from({ length: n }, () => ({ x: 0, v: 0 })); this.was = new Array(n).fill(0); this.rate = new Array(n).fill(0); this.out = new Array(n).fill(0); this.pace = new Array(n).fill(0); this.new = true; }
  reset() { this.new = true; }
  // to: where it is. Gives back where to show it
  step(to, dt) {
    dt = Math.max(dt, 1e-4); const { n, off, was, rate, out, pace } = this, lim = this.most * fair(dt); let jolt = 0; if (!this.new) for (let i = 0; i < n; i++) jolt += ((to[i] - was[i]) / dt - rate[i]) ** 2; jolt = Math.sqrt(jolt);
    if (this.new || !(jolt * dt < this.gone)) { for (let i = 0; i < n; i++) { out[i] = was[i] = to[i]; off[i].x = off[i].v = 0; if (this.new) rate[i] = pace[i] = 0; } this.hold = this.new ? 1 : 0; this.new = false; return out; }
    if (this.hold) { this.hold = 0; for (let i = 0; i < n; i++) { rate[i] = pace[i] = (to[i] - was[i]) / dt; out[i] = was[i] = to[i]; } return out; } // the first step says how fast it goes
    const k = jolt > lim ? lim / jolt : 1; let d = 0, s = 0;
    for (let i = 0; i < n; i++) {
      const v = (to[i] - was[i]) / dt, o = off[i], p = out[i];
      if (k < 1) { const go = pace[i] + (v - rate[i]) * k; o.x = p + go * dt - to[i]; o.v = go - v; s += o.v * o.v; } else spring(o, 0, this.w, dt); // on as it was going, or a little nearer
      d += o.x * o.x; was[i] = to[i]; rate[i] = v;
    }
    { const most = this.far * this.w * Math.E; s = Math.sqrt(s); if (s > most) for (const o of off) o.v *= most / s; } // no more of it than would take you as far as you may go: then you never come up against the end of it
    d = Math.sqrt(d); const cut = d > this.far ? this.far / d : 1; for (let i = 0; i < n; i++) { const o = off[i], p = out[i]; if (cut < 1) { o.x *= cut; o.v *= .5; } out[i] = to[i] + o.x; pace[i] = (out[i] - p) / dt; }
    return out;
  }
}

// which way something is turned, as a quaternion. The same, but what is left over is a turn: an axis, as long as the angle is big
const mul = (a, b, o) => { const [x, y, z, w] = a, [X, Y, Z, W] = b; o[0] = w * X + x * W + y * Z - z * Y; o[1] = w * Y - x * Z + y * W + z * X; o[2] = w * Z + x * Y - y * X + z * W; o[3] = w * W - x * X - y * Y - z * Z; return o; };
const turn = (v, o) => { const a = Math.hypot(v[0], v[1], v[2]), s = a > 1e-9 ? Math.sin(a / 2) / a : .5; o[0] = v[0] * s; o[1] = v[1] * s; o[2] = v[2] * s; o[3] = Math.cos(a / 2); return o; };
const T1 = [0, 0, 0, 1], T2 = [0, 0, 0, 1], T3 = [0, 0, 0, 1], T4 = [0, 0, 0, 1], between = (a, b, o) => { T1[0] = -a[0]; T1[1] = -a[1]; T1[2] = -a[2]; T1[3] = a[3]; mul(b, T1, T2); const sg = T2[3] < 0 ? -1 : 1, s = Math.hypot(T2[0], T2[1], T2[2]), k = s > 1e-9 ? 2 * Math.atan2(s, T2[3] * sg) / s * sg : 2 * sg; o[0] = T2[0] * k; o[1] = T2[1] * k; o[2] = T2[2] * k; return o; }; // the turn that takes a to b

export class Turning {
  constructor({ most, w, far = Math.PI }) { Object.assign(this, { most, w, far }); this.off = [0, 1, 2].map(() => ({ x: 0, v: 0 })); this.was = [0, 0, 0, 1]; this.out = [0, 0, 0, 1]; this.rate = [0, 0, 0]; this.pace = [0, 0, 0]; this.v = [0, 0, 0]; this.d = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.new = true; }
  reset() { this.new = true; }
  step(to, dt) {
    dt = Math.max(dt, 1e-4); const { off, was, out, rate, pace, v, d, q } = this, same = (a, b) => { for (let i = 0; i < 4; i++) a[i] = b[i]; }; if (this.new) { same(was, to); same(out, to); for (const o of off) o.x = o.v = 0; rate.fill(0); pace.fill(0); this.new = false; this.hold = 1; return out; }
    between(was, to, v); for (let i = 0; i < 3; i++) v[i] /= dt; same(was, to); if (this.hold) { this.hold = 0; same(out, to); for (let i = 0; i < 3; i++) rate[i] = pace[i] = v[i]; return out; }
    const jolt = Math.hypot(v[0] - rate[0], v[1] - rate[1], v[2] - rate[2]), lim = this.most * fair(dt); same(q, out);
    if (jolt > lim) { const k = lim / jolt; for (let i = 0; i < 3; i++) pace[i] += (v[i] - rate[i]) * k; for (let i = 0; i < 3; i++) d[i] = pace[i] * dt; mul(turn(d, T3), out, T4); between(to, T4, d); for (let i = 0; i < 3; i++) { off[i].x = d[i]; off[i].v = pace[i] - v[i]; } }
    else for (const o of off) spring(o, 0, this.w, dt);
    const far = Math.hypot(off[0].x, off[1].x, off[2].x), cut = far > this.far ? this.far / far : 1; for (let i = 0; i < 3; i++) { if (cut < 1) { off[i].x *= cut; off[i].v *= .5; } d[i] = off[i].x; rate[i] = v[i]; }
    mul(turn(d, T3), to, out); between(q, out, pace); for (let i = 0; i < 3; i++) pace[i] /= dt; return out;
  }
}

// an angle that is counted in whole turns now and then not: the same one, without the leaps
export class Round { constructor() { this.a = 0; this.was = 0; } step(a) { const d = a - this.was; this.was = a; return this.a += d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI; } }

// put up on to something, or down off it, in no time at all: you get there in a moment, and not at once. Only leaps, more than the speed you had can account for. Coming down hard is not one.
// lead: how far up you are already, if you could see it coming. vy: how fast what you are on goes up or down, where S.vy is still catching up with it
export class Hop {
  constructor() { this.off = { x: 0, v: 0 }; this.new = true; }
  reset() { this.new = true; }
  step(S, dt, lead = 0, vy = S.vy) {
    dt = Math.max(dt, 1e-4); const o = this.off; if (!(Math.hypot(S.x - this.px, S.t - this.pt) < 4 + S.v * dt * 3)) this.new = true; this.px = S.x; this.pt = S.t;
    const up = S.y - this.y, by = this.new ? 0 : [up - this.vy * dt, up - S.vy * dt, up - this.up].reduce((m, v) => m * v < 0 ? 0 : Math.abs(v) < Math.abs(m) ? v : m); this.y = S.y; this.vy = S.vy; this.up = up;
    if (this.new) { o.x = o.v = 0; lead = 0; this.new = false; this.at = S.y; this.rate = vy; } else if (Math.abs(by) > .15 * fair(dt) || !lead !== !this.lead && Math.abs(lead - this.lead) > .06) { o.x = clamp(this.at + this.rate * dt - S.y - lead, -1, 1); o.v = clamp(this.rate - vy, -9, 9); } else spring(o, 0, 18, dt); // on up, or down, the way you were seen to be going
    if (!S.air && !S.grind && !S.way && !S.roof && o.x < -.08) { o.x = -.08; o.v = Math.max(o.v, 0); } // but never down in the snow
    const at = S.y + o.x + lead; this.rate = clamp((at - this.at) / dt, -60, 30); this.at = at; this.lead = lead; return o.x + lead; }
}
