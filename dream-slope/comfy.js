// Comfy tricks: what is done so that flipping over in first person is easier on your stomach. While the view turns, the edges of the picture go
// dark, as if you were looking out through goggles, because it is what moves at the edges that turns stomachs. And the view does nothing but turn:
// no sway, no shake, no change of lens on top of it. Plain numbers, tested without a screen.
import { smooth, damp } from './util.js';
import { spring } from './glide.js';

// dark: how much of the light goes, at most. from: how far out from the middle it begins; 1 is halfway along a side, 1.41 a corner
export const COMFY = { off: null, light: { dark: .42, from: .72 }, strong: { dark: .9, from: .38 } }, WIDE = .85; // WIDE: and how far on from there it is as dark as it gets

export class Comfy {
  constructor() { this.level = 'light'; this.on = { x: 0, v: 0 }; this.round = 0; }
  // mine: whether you are looking out of your own eyes
  update(dt, S, mine) {
    const fast = S.air ? Math.hypot(S.spinV, S.flipV) : 0; this.round = damp(this.round, S.air ? smooth(.8, 2, Math.abs(S.spinV)) : 0, 10, dt); // round: turning on the spot, whichever level it is
    if (!mine || !COMFY[this.level]) this.on.x = this.on.v = 0; else spring(this.on, smooth(1.5, 5.5, fast), 7, dt);
  }
  get still() { return this.on.x; } // how much of the rest to leave out, 0 to 1
  get dark() { return this.on.x * (COMFY[this.level]?.dark || 0); }
  get from() { return COMFY[this.level]?.from ?? 1; }
}
