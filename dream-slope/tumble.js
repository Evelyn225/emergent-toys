// Coming down badly. What counts as that, how you go over, and how you get up again. Plain numbers, tested without a screen.
// It is over quickly: once or so round in the snow, you sit up with the board across the hill, and you are riding again.
import { clamp, damp, smooth } from './util.js';

const PI = Math.PI;
// over: how far over you can still be, in radians, and ride it out. side: how far across the hill the board can be. turned: and how far round you
// have to have gone for that to be a trick gone wrong. Less than that it only skids, however you come down
export const BAIL = { over: 1.1, side: 1.15, turned: PI * .75 };
// A turn or a flip that has come no further than this was only a wobble, and comes back by itself whether or not you have help with landings
export const SLIGHT = { spin: PI / 2, flip: 1.05 };
const UP = .5; // seconds to get up in. You can steer again from the start of it

// out: pitched over this far. off: how far the board is from lying along the hill, one way round or the other. spun: how far you went round
export const spills = (out, off, spun) => Math.abs(out) > BAIL.over || Math.abs(off) > BAIL.side && Math.abs(spun) > BAIL.turned;

export class Spill {
  // v: how fast you came in. flip: how far over you were, less than half a turn either way. rate: how fast that was going
  constructor({ v = 20, flip = 0, rate = 0, side = 1 } = {}) {
    const way = Math.abs(rate) > 1.5 ? Math.sign(rate) : Math.abs(flip) > .6 ? -Math.sign(flip) : -1; let far = way * -flip; if (far < 0) far += 2 * PI; if (far < 2.6) far += 2 * PI; // on round the way you were going, or else over forwards, until you are the right way up
    Object.assign(this, { t: 0, flip, way, far, side, going: clamp(.55 + .055 * far, .7, 1.05), pace: v * .9, least: Math.max(7, v * .42), knocks: 0 });
  }
  get over() { return this.t >= this.going + UP; }
  get braced() { return this.t > this.going * .5 && !this.rising; } // the board comes round across the hill, as it does on the brakes, and that is how you end up sitting
  get rising() { return this.t >= this.going; }
  // returns how hard you hit the snow just now, going round, or 0
  step(dt) {
    this.t += dt; if (!this.rising) this.pace = damp(this.pace, this.least, 2.8, dt);
    const n = Math.floor((Math.abs(this.angle - this.flip) + 1.2) / PI), hit = n > this.knocks; this.knocks = n; return hit && !this.rising ? .8 - .5 * this.t / this.going : 0;
  }
  get angle() { const u = clamp(this.t / this.going); return this.flip + this.way * this.far * (1 - (1 - u) ** 1.4); } // ends a whole number of turns from upright
  get limp() { return smooth(0, .12, this.t) * (1 - smooth(this.going - .22, this.going + .05, this.t)); } // how much of you is being thrown about
  get sat() { return smooth(this.going * .55, this.going - .02, this.t) * (1 - smooth(this.going + .06, this.going + UP - .02, this.t)); } // and how much of you is sitting in the snow
  get down() { return smooth(0, .10, this.t) * (1 - smooth(this.going + .05, this.going + UP, this.t)); }
  get roll() { return this.side * .55 * Math.sin(clamp(this.t / this.going) * PI); }
}

// How far to lift somebody so that the lowest of them just lies on the snow. sticks: them, as rounded sticks (Rider.body). m: where they are, as a
// matrix's sixteen numbers. floor: how high the snow is under a place on the screen
export function rest(sticks, m, floor) {
  let lift = -9; const at = (x, y, z, r) => { const X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14]; lift = Math.max(lift, floor(X, Z) - Y + r); };
  for (const c of sticks) for (const p of [c.a, c.b]) at(p.x, p.y, p.z, c.r * .8); // clothes give
  for (const z of [-.72, 0, .72]) for (const x of [-.13, .13]) at(x, .01 + Math.abs(z) * .05, z, 0); return lift;
}
