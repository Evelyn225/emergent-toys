// Going across under a rail. Come at one from the side, on the snow, and you lie back and go under it: nothing to press, and nothing about where you
// go or how fast is any different for it. This only says how far down to be, and when. ride.js follows it, and rider.js knows how to get there
import { centre, railAt, railTop, plazaRail, ground as height } from './path.js';
import { clamp, smooth } from './util.js';

export const BAR = .15; // from the top of a rail, where your board goes, to the bottom of it
const LEAD = .42, SOON = .24, N = 12; // seconds before you get there that you start to go down. With a jump wound up you probably mean to be over it: then it waits until it is nearly too late
const HALF = .5, TAIL = .8; // how far either side of the middle of you the bar is over you, and how far behind you your head is when you lie back
export const TOP = 1.48, LESS = .62; // how high you are with your knees bent and a hat on, and how much lower lying right back: see the pose in rider.js
export const depth = room => clamp((TOP - room) / LESS, 0, 1); // how far back to lie, for this much room under it

const bar = (t, x) => { const r = plazaRail(t, x) || railAt(t, x); return r && !r.box && !r.wide && !r.tube ? r : null; };
// S: somebody on the snow. x t v, dir the way they are going, th the way the board points, lean how hard they are turning. up: how far off the snow. 0, or up to 1 for right down
export function stoop(S, ready = false, up = 0) {
  const lead = ready ? SOON : LEAD, far = Math.cos(S.dir) * S.v * lead; if (!bar(S.t, S.x) && !bar(S.t + far, S.x)) return 0;
  const turn = (S.lean || 0) * (2.15 - .95 * smooth(12, 46, S.v)), lag = (S.th ?? S.dir) - S.dir, dt = lead / N; let x = S.x, t = S.t, was = null, l0 = 0, low = 0;
  for (let i = 0; i <= N; i++) {
    const q = i * dt, dir = S.dir + lag * (1 - Math.exp(-9 * q)) + turn * Math.max(0, q - .11), sx = Math.sin(dir), ct = Math.cos(dir); if (i) { x += sx * S.v * dt; t += ct * S.v * dt; }
    const r = bar(t, x); if (!r) { was = null; continue; } const l = x - centre(t) - r.off, out = (sx - (centre(t + 1) - centre(t - 1)) / 2 * ct) * Math.sign(l);
    if (i && t < r.from + 3 && Math.abs(l) < .75) return low; // you are about to run on to the near end of it
    if (Math.abs(l) < HALF + TAIL * Math.max(0, out) || was === r.from && l * l0 < 0) low = Math.max(low, depth(railTop(t, r) - BAR - height(x, t) - up));
    was = r.from; l0 = l;
  }
  return low;
}
