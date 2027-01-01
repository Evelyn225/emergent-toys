// How your head travels: what makes it feel smooth. Your knees take the bumps, so your eyes follow the shape of the hill
// and not every lump on it, and nothing you see ever starts or stops moving at once. Plain numbers, tested without a screen.
import { ground as height } from './path.js';
import { clamp, damp } from './util.js';

// a spring that arrives without going past. x is where it is, v how fast it is going; w is how stiff
export function spring(o, to, w, dt) { const d = o.x - to, q = (o.v + w * d) * dt, e = Math.exp(-w * dt); o.v = (o.v - w * q) * e; o.x = to + (d + q) * e; return o.x; }
const give = (x, low, high) => { const m = x < 0 ? low : high, a = Math.abs(x) / m; return Math.sign(x) * m * a / Math.pow(1 + a * a * a, 1 / 3); };
const of = (x = 0) => ({ x, v: 0 });

// the ground under your path, evened out over a few metres before and after you. Being even on both sides it never lags behind
const WAY = [-2, -1.5, -1, -.5, 0, .5, 1, 1.5, 2], HEFT = WAY.map(u => Math.exp(-u * u / 1.6)), SUM = HEFT.reduce((a, b) => a + b);
export function even(x, t, dir, reach) { const s = Math.sin(dir) * reach, c = Math.cos(dir) * reach; let y = 0; for (let i = 0; i < 9; i++) y += HEFT[i] * height(x + s * WAY[i], t + c * WAY[i]); return y / SUM; }

export class Glide {
  constructor() { this.off = of(); this.lean = of(); this.pitch = of(); this.yaw = of(); this.tall = of(1.44); this.fov = of(0); this.side = of(); this.jar = 0; this.dip = 0; this.px_ = of(); this.pt_ = of(); this.way = null; this.wide = 1.5; this.y = this.free = this.speed = 0; this.new = true; }
  reset() { this.new = true; }
  // S: the ride. to: where the pitch, yaw, roll, height, field of view and sideways shift want to be
  update(dt, S, to) {
    const way = S.way && !S.air ? 'chute' : S.grind || S.roof && !S.air ? 'rail' : S.air ? 'air' : 'snow', jumped = this.new || Math.hypot(S.x - this.px, S.t - this.pt) > 4 + S.v * dt * 3; this.px = S.x; this.pt = S.t;
    this.wide = damp(this.wide, clamp(S.v * .085, .5, 2.6), 2, dt);
    const vx = Math.sin(S.dir) * S.v, vt = Math.cos(S.dir) * S.v; if (!jumped && Math.hypot(vx - this.vx, vt - this.vt) > 2) { this.px_.v = clamp(this.px_.v + this.vx - vx, -8, 8); this.pt_.v = clamp(this.pt_.v + this.vt - vt, -8, 8); } this.vx = vx; this.vt = vt; if (jumped) this.px_ = of(), this.pt_ = of(); spring(this.px_, 0, 12, dt); spring(this.pt_, 0, 12, dt); // stopped dead, your head goes on a little way
    this.jar = damp(this.jar, S.shake || 0, 16, dt); this.dip = damp(this.dip, S.hit || 0, 14, dt);
    const line = way === 'snow' ? even(S.x, S.t, S.dir - (S.jolt || 0), this.wide) - (S.sink || 0) * .6 : S.y;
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
    this.y = S.y + give(free - S.y, .62, .45); // knees only bend so far, and they get stiffer towards the end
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
