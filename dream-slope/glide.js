// How your head travels: what makes it feel smooth. Your knees take the bumps, so your eyes follow the shape of the hill
// and not every lump on it, and nothing you see ever starts or stops moving at once. Plain numbers, tested without a screen.
import { ground as height, grade, centre, railAt, sideRail, railTop } from './path.js';
import { clamp, damp, smooth } from './util.js';
import { Carry, spring } from './ease.js';

export { spring };
const give = (x, low, high) => { const m = x < 0 ? low : high, a = Math.abs(x) / m; return Math.sign(x) * m * a / Math.pow(1 + a * a * a, 1 / 3); };
const of = (x = 0) => ({ x, v: 0 });

// the ground under your path, evened out over a few metres before and after you. Being even on both sides it never lags behind
const WAY = [-2, -1.5, -1, -.5, 0, .5, 1, 1.5, 2], HEFT = WAY.map(u => Math.exp(-u * u / 1.6)), SUM = HEFT.reduce((a, b) => a + b);
// Where it drops away in front of you, off the lip of a jump, you go on the way it was going, and so does this: taken at its word, the hole beyond the lip would
// pull you down into the jump just before you leave it. OVER: how much steeper down it can get in a metre and still be part of the way
const OVER = .06;
export function even(x, t, dir, reach) {
  const s = Math.sin(dir) * reach, c = Math.cos(dir) * reach; let y = 0, was = 0, g = 0; for (let i = 0; i < 9; i++) { let h = height(x + s * WAY[i], t + c * WAY[i]); if (i > 4) h = Math.max(h, was + g - OVER * reach * reach * .25); if (i > 3) g = h - was; was = h; y += HEFT[i] * h; } return y / SUM; }
// how steep it is under your board, nose to tail, with the same care at a lip
export function lay(x, t, dir, reach = .8) { const s = Math.sin(dir) * reach, c = Math.cos(dir) * reach, h = height(x, t), a = (h - height(x - s, t - c)) / reach, b = (height(x + s, t + c) - h) / reach; const d = a - b; return d > .3 ? Math.atan(a - .15 + .10 * smooth(.3, .9, d)) : grade(x, t, dir, reach); }

// about to run from the snow on to the near end of a rail or a box. The ride puts you on top of it when you get there, and what you see is a hop up on to it over the last
// few metres: how far up you are. The same rules as Ride.rail for what you will catch
export function hopOn(S) {
  if (S.air || S.grind || S.way || S.roof || S.spill || S.safe > .3 || S.loose > 0 || S.v < 4) return 0; const go = clamp(S.v * .2, 1.5, 9), t = S.t + go * Math.cos(S.dir), x = S.x + go * Math.sin(S.dir), r = sideRail(t, x, S.y) || railAt(t, x); if (!r || r.tube || S.t >= r.from || t < r.from) return 0;
  const left = (r.from - S.t) / Math.cos(S.dir); if (Math.abs(S.x + Math.sin(S.dir) * left - centre(r.from) - r.off) > .75) return 0; const up = railTop(r.from, r) - S.y; return up > .1 && up < 1.3 ? up * smooth(0, 1, 1 - left / go) : 0; }

export class Glide {
  constructor() { this.off = of(); this.lean = of(); this.pitch = of(); this.yaw = of(); this.tall = of(1.44); this.fov = of(0); this.side = of(); this.jar = 0; this.dip = 0; this.head = new Carry(2, { most: 2, w: 12, far: .36, gone: 3 }); this.low = of(); this.duck = of(); this.dug = of(); this.turned = of(); this.cut = true; this.way = null; this.wide = 1.5; this.y = this.free = this.speed = 0; this.new = true; }
  reset() { this.new = true; }
  // S: the ride. to: where the pitch, yaw, roll, height, field of view and sideways shift want to be. hop: how far off the real you the one you see is, up or down, while you are getting on to something
  update(dt, S, to, hop = 0) {
    const Y = S.y + hop; // where you are seen to be: see Hop
    const way = S.way && !S.air ? 'chute' : S.grind || S.roof && !S.air ? 'rail' : S.air ? 'air' : 'snow', moved = Math.hypot(S.x - this.px, S.t - this.pt), jumped = this.new || moved > 4 + S.v * dt * 3; this.px = S.x; this.pt = S.t;
    this.wide = damp(this.wide, clamp(S.v * .085, .5, 2.6), 2, dt);
    if (jumped || !moved && S.dream) this.head.reset(); const [hx, ht] = this.head.step([S.x, S.t], dt); this.ahead = [hx - S.x, ht - S.t]; this.cut = jumped || !moved && !!S.dream; // stopped dead, your head goes on a little way
    for (const [o, v] of [[this.low, S.stoop || 0], [this.duck, S.duck || 0]]) if (jumped) { o.x = v; o.v = 0; } else spring(o, v, v > o.x ? 34 : 16, dt); spring(this.dug, S.skid || 0, 18, dt); // you start to go down gently, and are there in time all the same
    this.jar = damp(this.jar, S.shake || 0, 16, dt); this.dip = damp(this.dip, S.hit || 0, 14, dt);
    const line = way === 'snow' ? even(S.x, S.t, S.dir - (S.jolt || 0), this.wide) - (S.sink || 0) * .6 : Y;
    if (jumped) { for (const k in to) { this[k].x = to[k]; this[k].v = 0; } this.off.x = this.off.v = 0; this.new = false; }
    else {
      if (way !== this.way || way === 'air' && Math.abs(S.vy - this.vy) > 1.5) { // from one way of moving to another: keep the height and the speed you had, and let the difference die away. This is what your knees do in a landing
        const speed = way === 'snow' ? (even(S.x + Math.sin(S.dir) * .5, S.t + Math.cos(S.dir) * .5, S.dir, this.wide) - even(S.x - Math.sin(S.dir) * .5, S.t - Math.cos(S.dir) * .5, S.dir, this.wide)) * S.v : S.vy;
        this.off.x = this.free - (line - speed * dt); this.off.v = clamp(this.speed - speed, -14, 14);
      }
      spring(this.off, 0, way === 'chute' ? 15 : way === 'air' ? 7 : 13 - 12 * Math.min(.36, S.soft || 0), dt);
      let turn = to.yaw - this.yaw.x; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
      spring(this.yaw, this.yaw.x + turn, 15, dt); spring(this.pitch, to.pitch, way === 'air' ? 6 : 8, dt); spring(this.lean, to.lean, 10, dt); spring(this.tall, to.tall, 17, dt); spring(this.fov, to.fov, 4, dt); spring(this.side, to.side, 9, dt);
    }
    const free = line + this.off.x; this.speed = jumped || this.way === null ? S.vy : (free - this.free) / Math.max(dt, .001); this.free = free; this.way = way; this.vy = S.vy;
    this.y = Y + give(free - Y, .62, .45); // knees only bend so far, and they get stiffer towards the end
  }
}

// The right stick of a controller is for a glance, not for aiming: the camera already looks where you are going. How far the stick is
// over is how far you look, up to about 55 degrees to the side and 17 up or down, with most of its travel spent on the small angles
export function glance(x, y, back = false) { const m = Math.hypot(x, y), k = m < .2 ? 0 : Math.pow(Math.min(1, (m - .2) / .76), 1.8) / m; return back ? { x: Math.PI, y: 0 } : { x: x * k * .96, y: -y * k * .30 }; }

// screens tick evenly, clocks wobble. Take the tick, and quietly pay back whatever the difference adds up to
export class Beat {
  constructor() { this.tick = 1 / 60; this.owed = 0; this.seen = []; }
  next(raw) {
    if (raw < .05) { this.seen.push(raw); if (this.seen.length > 45) this.seen.shift(); if (this.seen.length > 20) { const s = [...this.seen].sort((a, b) => a - b); const m = s[s.length >> 1], l = s.filter(v => Math.abs(v - m) < m * .3); this.tick = l.reduce((a, b) => a + b) / l.length; } }
    const n = Math.max(1, Math.round(raw / this.tick)); if (raw > .12 || Math.abs(raw - n * this.tick) > this.tick * .3) { this.owed = 0; return Math.min(raw, .05); }
    this.owed += raw - n * this.tick; const back = clamp(this.owed, -.03 * this.tick, .03 * this.tick); this.owed -= back; return Math.min(n * this.tick + back, .05);
  }
}
