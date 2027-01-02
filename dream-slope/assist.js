// Ride assist. It works out where you are going to come down, and whether that is somewhere you would want to. If it is, it does nothing at all. If it isn't, and
// you aren't steering that way yourself, it brings you round by the least that is enough, spread over all the time there is. Plain numbers, tested without a screen.
import { clamp, damp } from './util.js';
import { spring } from './glide.js';

// what it takes. miss: how far it is from where you will be after T seconds to where you would want to be. room: how far off that is as good. A push that is biggest at the
// start and gone by the time you are there, no harder than most
export function needed(miss, T, room, most) { const m = Math.abs(miss) - room; return m <= 0 ? 0 : Math.sign(miss) * Math.min(most, 3 * m / Math.max(.45, T) ** 2); }

// how long until you come down on something from above: up is how high over it you are, v how fast that is growing, g what pulls you down
export const until = (up, v, g) => { const q = v * v + 2 * g * up; return q < 0 ? 0 : (v + Math.sqrt(q)) / g; };

// Where a push goes through. It comes on and goes off gently however suddenly it is asked for. Steer against it and it is gone in a moment. Keep that up, more than a tap, and it stays away until you have
// had your hands off for a bit: you know where you are going
export class Tug {
  x = 0; v = 0; trust = 1;
  reset() { this.x = this.v = 0; this.trust = 1; }
  // want: the push that is asked for. steer: which way you are steering, and how far over. there: which side of you the place is that it is for. quick: how soon it is all there
  step(want, steer, dt, there = want || this.x, quick = 11) {
    const held = Math.abs(steer) > .15, against = held && (want || this.x) * steer < 0; this.trust = held ? against && there * steer < 0 ? damp(this.trust, 0, 9, dt) : this.trust : damp(this.trust, 1, 2.2, dt);
    if (Math.abs(this.x) < 1e-5 && !want) { this.x = this.v = 0; return 0; } return spring(this, against ? 0 : want * this.trust, against ? 32 : quick, dt); }
}
