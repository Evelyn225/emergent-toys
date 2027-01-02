// Where the little train goes across in front of you. Lamps, a bell, and a striped bar comes down over the run: stay on the snow and you duck
// under it, with the train right behind you. path.js says where it is, barrier.js draws it, and this is what it does, as plain numbers, so that it can be ridden without a screen
import { clamp, damp } from './util.js';
import { base, centre, crossing, MOUTH, seed } from './path.js';
import { CARS, LONG_, half, top } from './tramway.js';

export const AHEAD = 6.5, ARM = 5.5, BAR = 1.46, RAIL = .06; // how far short of the line the bar is, how far to each side of the middle it reaches, how high it hangs; how far the rails stand out of the snow
const PACE = 11, SPARE = .55, EDGE = 5.2, IN = MOUTH + 3, SHORT = 5, PAST = 3.4; // how fast the train comes; how long after you it gets to the edge of the run; where that is; where it waits, in the hill; and how far before the line and past it you are in its way
const BODY = .32, UNDER = .35, OVER_ = 1.35; // how high off the snow you can be and still go under it, and how high to clear it

export class Crossing {
  constructor(on = () => {}) { this.on = on; this.bar = { kind: 'post', wide: ARM + .3, s: 1, ry: 0, gone: true }; this.arches = [this.bar]; this.clear(); }
  clear() { Object.assign(this, { c: null, on_: false, down: 0, swing: 0, swingV: 0, head: -IN, v: 0, out: false, go: false, late: 0, ding: 0, beat: 0 }); this.bar.gone = true; }
  // the train, as metres from its back end: where the middle of the run is (u) for somebody at x. It goes from right to left
  at(x) { return LONG_ - (x - this.x + this.head); }
  get blocked() { return this.out && this.head > -EDGE && this.head - LONG_ < EDGE; } // is any of it on the run?
  // S: you. R: whoever is in front of you, who has to be out of the way too
  update(dt, S, R) {
    const c = crossing(S.t, 290); if (!c || this.c && (this.c.t !== c.t || this.was !== seed)) { if (this.c) this.clear(); if (!c) return; }
    if (!this.c) { if (S.dream || S.t > c.t - AHEAD - 12) return; this.c = c; this.was = seed; this.x = centre(c.t); this.y = base(c.t) + RAIL; Object.assign(this.bar, { x: centre(c.t - AHEAD), t: c.t - AHEAD, y: base(c.t - AHEAD) - .8 + UNDER }); }
    const far = c.t - S.t, v = S.v * Math.max(.1, Math.cos(S.dir)), eta = far / Math.max(v, .5), done = this.head > LONG_ + IN;
    if (!this.on_ && !done && far > 0 && (eta < 7 || far < 75)) this.on_ = true;
    if (!this.on_) { this.down = damp(this.down, 0, 2, dt); this.bar.gone = true; return; }
    this.late += dt; if ((this.ding -= dt) < 0) { this.ding += .36; this.beat++; this.on('ding', clamp(1.05 - Math.abs(far) / 230)); }
    this.down = clamp(this.down + dt * (this.late > .5 ? 1 / 1.7 : 0)); this.swingV += (-this.swing * 90 - this.swingV * 7) * dt; this.swing += this.swingV * dt; this.bar.gone = this.down < .97;
    // It is timed by you: whatever speed you come at, it gets to the run just after you have gone over. If you stop for it, it goes first. And while anybody
    // is on the line, or too near it to stop, it waits
    const on = t => t > c.t - SHORT && t < c.t + PAST, gap = -this.head - EDGE, stop = Math.max(0, gap - 2) * 2.2, to = -EDGE - PACE * (Math.max(0, eta) + SPARE); // to: where it should be by now
    if (far > SHORT && v < 7 && this.late > 3) this.go = true; else if (far > 25 && v > 14 && gap > 14) this.go = false;
    if (!this.out) { if (!this.go && far > 0 && this.head > to) return; this.out = true; this.v = PACE; this.on('tram'); }
    const want = this.head > -EDGE ? 24 : on(S.t) || R && on(R.t) ? Math.min(PACE, stop) : far < 0 ? 24 : this.go ? 21 : Math.min(stop, clamp(PACE + (to - this.head) * 2, 3, 27));
    this.v = damp(this.v, want, want < this.v ? 7 : 3, dt); this.head += this.v * dt; if (this.head > LONG_ + IN) { this.on_ = this.out = false; }
  }
  // Ride at it and this is what happens. The bar gives, and costs you a little. The side of the train turns you aside, and if you are still
  // against it a moment later you are thrown clear over it (held_ in ride.js). On its roof you bounce
  meet(S, ox, ot) {
    const c = this.c; if (!c || Math.abs(S.t - c.t) > 40) return; const t = c.t - AHEAD, high = S.y - base(t), dx = S.x - this.bar.x;
    if (ot < t && S.t >= t && !this.bar.gone && Math.abs(dx) < ARM && high >= UNDER && high < OVER_) { this.swingV = 5; S.v = Math.max(8, S.v * .9); S.hit = Math.max(S.hit, .22); S.shake = Math.max(S.shake, .14); S.on('clip'); }
    for (const s of [-1, 1]) { const x = dx - s * (ARM + .35), q = S.t - t, d = Math.hypot(x, q); if (d < .16 + BODY && high < 3.2) S.strike(d ? x / d : s, d ? q / d : 0, .16 + BODY - d, 'stake'); }
    if (!this.out) return; const u = this.at(S.x), q = S.t - c.t, W = half(u) + .1 + BODY; if (u < 0 || u > LONG_ || Math.abs(q) > W) return; const roof = this.y + top(u);
    if (S.y > roof + .1 || S.lofted > .3) return;
    if (S.air && S.y > roof - 1 && S.vy < 0) { S.y = roof + .1; S.hop(clamp(-S.vy * .55, 7.5, 13)); return; }
    if (Math.abs(ot - c.t) < W - .02) { S.hop(9.5); return; } // it has come at you from the side
    const n = Math.sign(ot - c.t) || -1; S.strike(0, n, W - Math.abs(q) + .01, 'train');
  }
  // which cars are out in the open, and how far from its back each of them is
  *cars() { if (this.out) for (const c of CARS) { const a = this.head - LONG_ + c.a, b = this.head - LONG_ + c.b; if (b > -MOUTH - 1 && a < MOUTH + 1) yield [c, (a + b) / 2]; } }
  low(t, v) { const c = this.c, d = c ? c.t - AHEAD - t : 99; return !this.bar.gone && d > -1.2 && d < 2 + v * .32; } // for whoever is in front: is it time to duck?
}
