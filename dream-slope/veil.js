// What the walls of a street hide. From inside High Tide or Sugar Station (annex.js) most of what stands outside is behind them, and the graphics card would still have
// to go through every corner of it. So the view is cut into tiles, and for each of them it is worked out where looking that way takes you: into a wall, or out
import { Vector4 } from './three.module.min.js';
import { base, centre } from './path.js';

const W = 30, H = 18, STEP = 4, FURTHEST = 64;
export class Veil {
  constructor() { this.sum = new Uint16Array((W + 1) * (H + 1)); this.v = new Vector4(); this.xs = []; this.ys = []; this.from = null; }
  // out(x, y, slack): from inside, 0 for still in there, 1 for a wall, 2 for outside. has: whether that stretch of it is there yet
  look(from, long, out, has, vp, inv, eye, off) {
    if (this.from !== from) { this.from = from; for (let i = 0; i <= long / STEP + 1; i++) { this.xs[i] = centre(from + i * STEP); this.ys[i] = base(from + i * STEP); } }
    const v = this.v, X = eye.x + off.x, Y = eye.y + off.y, Q = -(eye.z + off.z) - from, at = (l, q) => { const i = Math.min(Math.max(q / STEP, 0), l.length - 1.001), k = Math.floor(i); return l[k] + (l[k + 1] - l[k]) * (i - k); }; this.vp = vp; this.eye = eye;
    if (Q < 0 || Q > long || out(X - at(this.xs, Q), Y - at(this.ys, Q), 0)) return this.on = false;
    const see = (x, y) => {
      v.set(x, y, .5, 1).applyMatrix4(inv); let dx = v.x / v.w - eye.x, dy = v.y / v.w - eye.y, dq = -(v.z / v.w - eye.z); const l = Math.hypot(dx, dy, dq); dx /= l; dy /= l; dq /= l; const s = Math.min(6 / Math.max(.02, Math.abs(dq)), 1.6 / Math.max(.004, Math.hypot(dx, dy)));
      for (let n = 1; n < 400; n++) { const d = s * n, q = Q + dq * d; if (q < 0 || q > long) return 1; const o = out(X + dx * d - at(this.xs, q), Y + dy * d - at(this.ys, q), d * .05); if (o) return o === 2 || !has(q) ? 1 : 0; } return 1; };
    const raw = this.raw ??= new Uint8Array((W + 2) * (H + 2)); for (let j = -1; j <= H; j++) for (let i = -1; i <= W; i++) raw[(j + 1) * (W + 2) + i + 1] = see((i + .5) / W * 2 - 1, (j + .5) / H * 2 - 1);
    const S = this.sum; for (let j = 0; j < H; j++) { let row = 0; for (let i = 0; i < W; i++) { let o = 0; for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) o |= raw[(j + b) * (W + 2) + i + a]; /* and one tile round it, to be on the safe side */ row += o; S[(j + 1) * (W + 1) + i + 1] = S[j * (W + 1) + i + 1] + row; } }
    return this.on = true;
  }
  // whether any of this could be seen from here
  shows(ball) {
    if (!this.on) return true; const c = ball.center, r = ball.radius, d = c.distanceTo(this.eye); if (d - r < FURTHEST) return true; const v = this.v.set(c.x, c.y, c.z, 1).applyMatrix4(this.vp); if (v.w <= r * 1.05) return true;
    const P = this.vp.elements, near = v.w - r, sx = Math.hypot(P[0], P[4], P[8]) * r / near * 1.1, sy = Math.hypot(P[1], P[5], P[9]) * r / near * 1.1, x = v.x / v.w, y = v.y / v.w, kx = Math.abs(x) * r / near, ky = Math.abs(y) * r / near;
    const a = Math.max(0, Math.floor((x - sx - kx + 1) / 2 * W)), b = Math.max(0, Math.floor((y - sy - ky + 1) / 2 * H)), e = Math.min(W, Math.ceil((x + sx + kx + 1) / 2 * W)), f = Math.min(H, Math.ceil((y + sy + ky + 1) / 2 * H)); if (a >= e || b >= f) return false;
    const S = this.sum, w = W + 1; return S[f * w + e] - S[b * w + e] - S[f * w + a] + S[b * w + a] > 0;
  }
}
