// The little train that runs along beside you. Where its line goes and what shape its roofs are, as plain numbers, so that it
// can be ridden without a screen. The last wagon is a ramp trailing in the snow: you come up behind it, and up on to the roofs,
// and along them as far as the tender, where there is another ramp and then nothing. tram.js draws it
import { clamp, smooth, damp } from './util.js';
import { base, centre, hill, tram, siding, HOOD, FORK, BORE, seed } from './path.js';

export const HALF = 1.42, LIFT = .20, SET = .10; // half its width; how far the rails hang over the snow, and over the floor of a tunnel
const BACK_ = 100, START = BORE + 90, IN = FORK + 46; // how much further than you can see into the hill the line goes; where you are when the train sets off, in metres short of where it comes out, and how far in the front of it is then
// from the back: what it is, where along the train it begins and ends, and how high the top of it is at each of those
const kinds = [['ramp', 12], ['coach', 13], ['coach', 13], ['flat', 14], ['coach', 13], ['lamps', 13], ['flat', 14], ['coach', 13], ['tender', 7], ['engine', 10]], GAP_ = .9;
export const ROOF = 3.35, FLOOR = 1.15;
export const CARS = []; { let u = 0; for (const [kind, l] of kinds) { CARS.push({ kind, a: u, b: u + l }); u += l + GAP_; } }
export const LONG_ = CARS.at(-1).b;
// how high the top of it is above the rails, u metres from the back
export function top(u) {
  for (const { kind, a, b } of CARS) { if (u > b + GAP_ * .5) continue; const q = u - a;
    if (kind === 'ramp') return Math.min(-LIFT + .12 + (ROOF + LIFT - .12) * smooth(-2, 12.5, q) , ROOF); if (kind === 'flat') return q < 7 ? FLOOR : FLOOR + (ROOF + .25 - FLOOR) * ((q - 7) / 7) ** 1.5;
    if (kind === 'tender') return ROOF - .75 + 2.1 * Math.max(0, q / 7) ** 1.6; if (kind === 'engine') return 2.75; return ROOF; } return 2.75; }

export class Tramway {
  constructor(on = () => {}) { this.on = on; this.line = null; this.tail = 0; this.v = 0; this.known = new Map(); this.was = seed; }
  // the way the line goes: evenly over the lumps, never into the snow, and down into the hill at both ends
  lay(n) {
    const key = `${seed} ${n.n}`; if (this.known.has(key)) return this.known.get(key); if (this.known.size > 6) this.known.clear();
    const S = 4, start = n.from - HOOD - BACK_, N = Math.ceil((n.to + HOOD + BACK_ - start) / S) + 1, raw = [], hi = [], Y = new Float32Array(N); for (let i = 0; i < N; i++) { const t = start + i * S, x = this.across(n, t); raw.push(Math.max(hill(x - 1.3, t), hill(x, t), hill(x + 1.3, t)) - base(t)); }
    for (let i = 0; i < N; i++) hi.push(Math.max(...raw.slice(Math.max(0, i - 2), i + 3))); for (let i = 0; i < N; i++) { let y = 0, w = 0; for (let j = -4; j <= 4; j++) { const k = clamp(i + j, 0, N - 1), h = 5 - Math.abs(j); y += hi[k] * h; w += h; } const t = start + i * S, in_ = Math.max(0, n.from - t, t - n.to), q = Math.max(0, in_ - FORK - 54); Y[i] = y / w + LIFT + (SET - LIFT) * smooth(0, 12, in_) - .13 * q * q / (q + 8); } // over and above the fall of the hill, or the highest would always be the one behind
    const U = [0]; for (let i = 1; i < N; i++) { const t = start + i * S; U.push(U[i - 1] + Math.hypot(S, this.across(n, t) - this.across(n, t - S))); } // how far along the line that is, bends and all
    const l = { ...n, Y, U, S, start }; this.known.set(key, l); return l;
  }
  across(n, t) { return centre(t) - siding(n, t); }
  at(t, to = {}, l = this.line) { const y = u => { const f = clamp((u - l.start) / l.S, 0, l.Y.length - 1.001), i = Math.floor(f); return l.Y[i] + (l.Y[i + 1] - l.Y[i]) * (f - i) + base(u); }; to.x = this.across(l, t); to.y = y(t); to.a = Math.atan((this.across(l, t + 1) - this.across(l, t - 1)) / 2); to.g = (y(t + 1.5) - y(t - 1.5)) / 3; return to; }
  // Along the line is longer than along the hill, by as much as it bends. along: how far down the line t is. place: where on the hill something u metres
  // from the back of the train is. What is drawn and what you stand on both go by these, or the roof you see is not the one that holds you
  along(t, l = this.line) { const f = (t - l.start) / l.S, i = clamp(Math.floor(f), 0, l.U.length - 2); return l.U[i] + (l.U[i + 1] - l.U[i]) * (f - i); }
  place(u, l = this.line) { const d = this.along(this.tail, l) + u; let a = 0, b = l.U.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (l.U[m] <= d) a = m; else b = m; } return l.start + l.S * (a + (d - l.U[a]) / (l.U[b] - l.U[a])); }
  // where you are on it: how far from the back, and how far to the right of the middle
  find(S, q = this.at(S.t, this.q ||= {})) { return { u: this.along(S.t) - this.along(this.tail), l: (S.x - q.x) * Math.cos(q.a), q }; }
  // it keeps by you until you are on it: just ahead, so that you catch it up; past you a little faster if you are alongside; and quickly by if you have got in front
  // It starts and stops where its line has left the way you can go, round the bend and in the dark, all of it, wherever you are and whichever way you are looking: nobody ever sees it begin or end
  update(dt, S) {
    if (this.was !== seed) { this.was = seed; this.line = null; } const l = this.line;
    if (!l) { const n = S.dream ? null : tram(S.t + START); if (n && S.t > n.from - START && S.t < n.near - 60 && this.done !== `${seed} ${n.n}`) { this.line = this.lay(n); this.tail = n.from - IN; this.tail = this.place(-LONG_); this.v = S.v + 3; this.on('tram'); } return; }
    if (S.t > l.to + 900 || S.t < l.from - 900 || this.tail > l.to + HOOD) { this.line = null; this.done = `${seed} ${l.n}`; S.roof = null; return; }
    const gap = this.tail - S.t, at = this.find(S), foot = at.u > -40 && at.u < 13 && Math.abs(at.l) < 3.5, want = S.roof || S.rode ? 23 : S.t < l.near - 10 ? S.v + clamp((34 - gap) * .5, -4, 14) : this.tail > l.far - 60 || S.t > l.far ? Math.max(27, S.t < l.to + BORE ? S.v + 5 : 0) : foot ? S.v - 5.5 : gap > 45 ? S.v - 9 : gap > 0 ? S.v - 5.5 : gap > -LONG_ ? S.v + 3 : S.v + 9;
    this.v = damp(this.v, clamp(want, 9, 46), S.roof || S.rode ? 1.2 : 2.5, dt); this.tail += this.v * Math.cos(this.at(this.tail).a) * dt;
  }
}
