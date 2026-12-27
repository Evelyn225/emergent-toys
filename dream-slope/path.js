// The mountain, as plain functions of position, shared by the mesh and the physics. t is metres travelled (world z = -t).
// The lattice has CELL-sized openings and the run drops a quarter of a cell per cell, so it threads between the beams:
// it crosses each row of them at .10, .85, .60 and .35 of the way up, and never through one.
import { clamp, smooth, noise, fbm, hash2 } from './util.js';

export const CELL = 720, BEAM = 80, SLOPE = .25, ZONE = CELL * 4;
export const LINE = 180; // how far the run keeps from the line of columns on its left
export const centre = t => LINE + 48 * Math.sin(t * .0045 + 1) + 20 * Math.sin(t * .0127 + .4) + 5 * Math.sin(t * .031);
export const heading = t => Math.atan((centre(t + 1) - centre(t - 1)) / 2);
export const base = t => 72 - SLOPE * t + 5 * Math.sin(t * .017) + 2.5 * Math.sin(t * .043);
export const side = t => clamp(1.7 * noise(t / 210, 7.3), -1, 1); // which way the ridge leans
export const halfWidth = t => 3.6 + 1.1 * noise(t / 37, 3.1);

// a jump every so often: a smooth ramp with a sharp lip
export const KICK = 340;
export function kicker(t) {
  const k = Math.floor(t / KICK), h = hash2(k, 91); if (k < 1 || h < .3) return 0;
  const x = t - (k + .5) * KICK, L = 15, H = 1.5 + h * 1.1;
  return x < 0 && x > -L ? H * Math.pow((x + L) / L, 2) : x >= 0 && x < 1.2 ? H * (1 - x / 1.2) : 0;
}
export function height(x, t) {
  const d = x - centre(t), a = Math.abs(d), sg = Math.sign(d), s = side(t);
  let y = base(t), e = Math.max(0, a - 3.5);
  const e2 = Math.min(e, 75);
  y += s * sg * .3 * e2 * e2 / (e2 + 12);
  const w = 62 + 22 * noise(t / 130, sg * 5 + 20), f = Math.max(0, a - w);
  y -= f * f / (f + 14) * (1.15 + .25 * noise(t / 60, sg + 40));
  y += fbm(x / 26, t / 26, 3) * 3.4 * smooth(4, 26, a) + fbm(x / 95, t / 95 + 40, 2) * 16 * smooth(16, 70, a);
  // a cliff on the high side
  const c = smooth(.28, .62, s * sg);
  if (c > 0 && a > 9) {
    const q = 25 + 9 * noise(t / 31, 60 + sg) + 2.5 * noise(t / 5.5, 11) + 1.7 * Math.abs(noise(t / 2.7, 17)) + .7 * noise(t / 1.1, 23) + .9 * noise(x / 3.1, t / 3.4), hgt = 17 + 15 * noise(t / 48, 70);
    y += c * Math.max(0, hgt) * (smooth(q, q + 2.6, a) * .5 + smooth(q + 3.4, q + 5.6, a) * .3 + smooth(q + 8, q + 10, a) * .2);
  }
  // the run itself: scooped, with a shoulder of thrown snow
  const hw = halfWidth(t);
  y += .5 * smooth(hw - 1.6, hw + .5, a) * (1 - smooth(hw + .6, hw + 4, a)) - .15 * (1 - smooth(0, hw, a));
  if (a < 7) y += kicker(t) * (1 - smooth(3.2, 6, a));
  return y;
}
export function normal(x, t, e = .5, out = [0, 1, 0]) {
  const hx = (height(x + e, t) - height(x - e, t)) / (2 * e), ht = (height(x, t + e) - height(x, t - e)) / (2 * e), l = Math.hypot(hx, 1, ht);
  out[0] = -hx / l; out[1] = 1 / l; out[2] = ht / l; return out;
}
