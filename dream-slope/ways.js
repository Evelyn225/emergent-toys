// Water slides that go somewhere. Each starts at a water park or a windmill, comes over to the mountain and runs along above the
// path, where you can jump up on to it. Stay on to the end of the pipe and it lets you down into an open chute that swings out
// over the drop, goes through the place it came from, and brings you back to the run further down.
// Everything here is plain numbers, like the mountain, so it can be ridden without a screen
import { plazaAt, MALL_X, tram, siding, crossing, streetAt, base, centre, heading, height, railTop, lead, CELL, GAP, PIPE, nave, seed } from './path.js';
import { clamp, smooth, hash2 } from './util.js';
import { byway } from './byways.js';
import { drift, formAt } from './forms.js';

export const CUP = 3.6, STEP = 2; // how big round the chute is, from the middle; how far apart the points along it are
export const WATER = .07, WET = .44; // depth at the bottom and angular half-width of the stream
export const ARC = .80, BEAD = .15; // how far round the chute goes, up each side, as an angle; and how thick the round lip along both edges of it is
export const RIM = Math.sin(ARC) * (CUP + .1), RIMTOP = CUP - Math.cos(ARC) * (CUP + .1) + BEAD, EDGE = Math.asin(RIM / CUP); // the top of that lip, for grinding along: how far out, how far up, and the angle that is
export const rimAt = q => RIMTOP / Math.sqrt(1 - Math.min(.8, q.g * q.g)); // straight up from the bottom of it, where it slopes. q: from at()
export const WAVE = 52, HIGH = 3.0; // a switchback: how far it is from one top to the next, and how high they are
export const LEVEL = 36, FALL = 1.7; // a mill race: how long each length of it is, and how far down it is to the next
export const SLIDES = .98; // of the places a slide could go, how many get one
const TUBE = 70, lerp = (a, b, k) => a + (b - a) * k;

// a smooth line through points, however they are spaced, as points STEP apart
function curve(P) {
  const fine = [], n = P.length, get = i => P[clamp(i, 0, n - 1)], gap = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])));
  for (let i = 0; i < n - 1; i++) { const p1 = get(i), p2 = get(i + 1), p0 = i ? get(i - 1) : p1.map((v, a) => v * 2 - p2[a]), p3 = i < n - 2 ? get(i + 2) : p2.map((v, a) => v * 2 - p1[a]), a = gap(p0, p1), b = gap(p1, p2), c = gap(p2, p3), N = Math.ceil(b * b);
    const m1 = p1.map((v, e) => b * ((v - p0[e]) / a - (p2[e] - p0[e]) / (a + b) + (p2[e] - v) / b)), m2 = p2.map((v, e) => b * ((v - p1[e]) / b - (p3[e] - p1[e]) / (b + c) + (p3[e] - v) / c));
    for (let j = 0; j < N; j++) { const u = j / N, w = u * u, q = w * u; fine.push(p1.map((v, e) => (2 * q - 3 * w + 1) * v + (q - 2 * w + u) * m1[e] + (3 * w - 2 * q) * p2[e] + (q - w) * m2[e])); } }
  fine.push([...get(n - 1)]); const out = [fine[0]]; let left = STEP; for (let i = 1; i < fine.length; i++) { let a = fine[i - 1]; const b = fine[i]; let d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); while (d >= left) { a = a.map((v, e) => lerp(v, b[e], left / d)); out.push(a); d -= left; left = STEP; } left -= d; }
  return out;
}

const way = (p, q) => { const d = q.map((v, i) => v - p[i]), l = Math.hypot(...d); return d.map(v => v / l); };
// from p, going u, to q, going v, bending as little as it can: points about 12 m apart
function join(p, u, q, v) {
  const far = Math.hypot(...q.map((v, i) => v - p[i])), n = Math.max(3, Math.round(far / 12)); let best = null, least = 1e9;
  for (const f of [.6, .9, 1.25, 1.7]) for (const g of [.6, .9, 1.25, 1.7]) { const P = []; for (let i = 0; i <= n; i++) { const x = i / n, w = x * x, c = w * x; P.push(p.map((_, a) => (2 * c - 3 * w + 1) * p[a] + (c - 2 * w + x) * u[a] * far * f + (3 * w - 2 * c) * q[a] + (c - w) * v[a] * far * g)); } let bad = 0; for (let i = 1; i < n; i++) { const a = way(P[i - 1], P[i]), b = way(P[i], P[i + 1]); bad = Math.max(bad, Math.hypot(...a.map((v, e) => v - b[e])) / Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][2] - P[i][2]) + Math.max(0, Math.abs(b[1]) - .55) * .1); } if (bad < least) { least = bad; best = P; } }
  return best;
}
// lifted clear of the hill wherever it would run into it, a good way before and after, so that it rises to it and doesn't jump. Not the first or the last few metres
function over(P, first, last) {
  const n = P.length, at = [0]; for (let i = 1; i < n; i++) at.push(at[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); const len = at[n - 1], up = P.map(([x, y, t], i) => at[i] < first || at[i] > len - last ? 0 : Math.max(0, Math.max(height(x, t), height(x + 5, t), height(x - 5, t), height(x, t + 5), height(x, t - 5)) + 3.4 - y));
  return P.map((p, i) => { let y = 0; for (let j = 0; j < n; j++) if (up[j]) { const d = Math.abs(at[i] - at[j]) / 64; if (d < 1) y = Math.max(y, up[j] * (1 - d * d) ** 2); } return [p[0], p[1] + y * smooth(0, 24, at[i]) * smooth(0, 24, len - at[i]), p[2]]; });
}

class Way {
  constructor(kind, k, c, knots, end, feed) { // knots: [x, y, t] of the bottom of the chute, between where the pipe ends and where it lets you go
    this.kind = kind; this.k = k; this.c = c; this.slot = Math.round(c / 240 - .5); this.from = c + GAP; this.until = this.from + TUBE; this.to = end; this.source = feed;
    const a = this.until, b = end, top = t => railTop(t, { tube: true, from: this.from }) - PIPE * 2 - .42, h = heading(a), e = heading(b) - .12, on = [centre(a), top(a), a], off = [centre(b) + 3.6, base(b) + 3, b];
    const mid = curve(knots), go = join(on, [Math.sin(h), -.12, Math.cos(h)], mid[0], way(mid[0], mid[2])), back = join(mid.at(-1), way(mid.at(-3), mid.at(-1)), off, [Math.sin(e), -.22, Math.cos(e)]); this.P = curve([...over(go, 14, 0), ...mid.slice(1, -1).filter((_, i) => i % 3 === 1), ...over(back, 0, 46)]);
    const P = this.P, n = P.length, A = this.A = new Float32Array(n); for (let i = 0; i < n; i++) { const p = P[Math.max(0, i - 1)], q = P[Math.min(n - 1, i + 1)]; A[i] = Math.atan2(q[0] - p[0], q[2] - p[2]); if (i) A[i] = A[i - 1] + Math.atan2(Math.sin(A[i] - A[i - 1]), Math.cos(A[i] - A[i - 1])); } this.len = (n - 1) * STEP; if (kind === 'fair') { const [x, , t] = knots[1]; let in_ = 0, m = 1e9; P.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[2] - t) ** 2; if (d < m) { m = d; in_ = i * STEP; } }); const from = 50 + ((in_ - 50) % WAVE + WAVE) % WAVE; this.hills = { from, to: from + WAVE * Math.floor((this.len - 80 - from) / WAVE) }; } /* at the bottom of one of them where it goes in under the sunburst, or it would go through it */ if (kind === 'mill') { const from = 46, N = Math.floor((this.len - 70 - from) / LEVEL); this.steps = { from, to: from + N * LEVEL, n: N }; }
  }
  // where the bottom of it is s metres along: which way it points (a), how it climbs (g) and how it bends (k)
  at(s, to = {}) { const P = this.P, A = this.A, n = P.length, f = clamp(s / STEP, 0, n - 1.001), i = Math.floor(f), u = f - i, p = P[i], q = P[i + 1], i0 = Math.max(0, i - 2), i1 = Math.min(n - 1, i + 3), h = i => (P[Math.min(n - 1, i + 1)][1] - P[Math.max(0, i - 1)][1]) / ((Math.min(n - 1, i + 1) - Math.max(0, i - 1)) * STEP); to.x = lerp(p[0], q[0], u); to.y = lerp(p[1], q[1], u); to.t = lerp(p[2], q[2], u); to.a = lerp(A[i], A[i + 1], u); to.g = lerp(h(i), h(i + 1), u); if (this.steps) { to.y += this.ledge(s); if (s > this.steps.from && s < this.steps.to) to.g += FALL / LEVEL; } if (this.hills) { to.y += this.hill(s); to.g += this.climb(s); } to.k = (A[i1] - A[i0]) / ((i1 - i0) * STEP); return to; }
  // the one from a mill is not a slide but a mill race: level lengths with a drop between them. How far the floor is over the even
  // slope there: it gains on it all along a length, and then loses the lot at once
  ledge(s) { const e = this.steps; if (!e || s <= e.from || s >= e.to) return 0; const q = (s - e.from) / LEVEL; return (q - Math.floor(q)) * FALL; }
  hill(s) { const e = this.hills; return !e || s <= e.from || s >= e.to ? 0 : HIGH * (.5 - .5 * Math.cos((s - e.from) / WAVE * 2 * Math.PI)); } // the one from the fair goes up and down
  climb(s) { const e = this.hills; return !e || s <= e.from || s >= e.to ? 0 : HIGH * Math.PI / WAVE * Math.sin((s - e.from) / WAVE * 2 * Math.PI); }
  drops(a, b) { const e = this.steps; if (!e) return 0; const n = s => Math.floor((clamp(s, e.from, e.to) - e.from) / LEVEL); return n(b) - n(a); } // how many of them there are between two places
  pipe() { // the closed part, from where the water comes from, round and on to the front of the bit over the path
    const t0 = this.from, x0 = centre(t0), h = heading(t0), c = Math.cos(h), n = Math.sin(h), y0 = railTop(t0, { tube: true, from: t0 }) - PIPE - .05, [sx, sy, st] = this.source, sg = Math.sign(sx - x0), R = 24, P = [];
    for (let i = 0; i <= 5; i++) { const a = i / 5 * 1.25, u = sg * R * (1 - Math.cos(a)), v = -R * Math.sin(a); P.push([x0 + u * c + v * n, y0 + i * i * .16, t0 - u * n + v * c]); }
    const [ax, ay, at] = P[5], far = Math.hypot(sx - ax, st - at); for (let i = 1; i <= 7; i++) { const u = i / 7; P.push([lerp(ax, sx, u), lerp(ay, sy, u * u * (1.6 - .6 * u)) + (u < 1 ? .35 * i : 0), lerp(at, st, u) - Math.sin(u * 3.14159) * Math.min(46, far * .16)]); }
    const Q = curve(P); return curve([...Q.slice(0, 10), ...over(Q.slice(10).filter((_, i, l) => i % 5 === 0 || i === l.length - 1), 0, 6)].reverse());
  }
}

// through the water park: over the rim, down across the long pool close enough to touch it, between the slides and off the end with the water. Its own x, height, and z (which runs back up the hill)
export const POOL = [[-146, 16.6, 28.8], [-110.3, 14.3, 6.7], [-56.6, 7.7, -45.7], [-41.3, 4.2, -68.4], [-18.6, .4, -110.3], [1, -2.1, -158.7], [-1.3, -19.1, -190.3], [-19.7, -22.9, -226.5], [-106.2, -22.3, -275.5]];
// through the windmill: in under the sails, round the side of the wheel, between the streets, and out behind
export const MILL = [[29.5, 23.7, 46.8], [7.3, 20.5, 32.7], [-23, 20.9, 3.8], [-24, 21.6, -30.1], [8, 21.2, -58.3]];

// through the fair: in under the sunburst, between the carousel and the chairs, under the wheel and out over the back rail
export const FAIR = [[-5, 17, 78], [0, 9.5, 50], [1.5, 4.6, 22], [0, 3.6, -8], [-2, 4.4, -34], [3, 7, -62]];

// the place along a line of points nearest to x, t, looking straight down: how far along (s), and how far to the right of it (l), or null if it is nowhere near
export function along(P, x, t) {
  let m = 64, i = -1; for (let j = 0; j < P.length; j++) { const p = P[j], d = (p[0] - x) ** 2 + (p[2] - t) ** 2; if (d < m) { m = d; i = j; } } if (i < 0) return null;
  let best = null; for (const j of [i - 1, i]) { const a = P[j], b = P[j + 1]; if (!a || !b) continue; const ex = b[0] - a[0], et = b[2] - a[2], n = ex * ex + et * et || 1, u = clamp(((x - a[0]) * ex + (t - a[2]) * et) / n), dx = x - a[0] - ex * u, dt = t - a[2] - et * u, d = Math.hypot(dx, dt); if (!best || d < best.d) best = { d, s: (j + u) * STEP, l: d * (Math.sign(dx * et - dt * ex) || 1), y: a[1] + (b[1] - a[1]) * u, a: Math.atan2(ex, et), g: (b[1] - a[1]) / Math.sqrt(n) }; } return best;
}

export class Ways {
  constructor(park, mills, fairs = null) { this.park = park; this.mills = mills; this.fairs = fairs; this.known = new Map(); this.busy = false; lead((k, t) => this.ramp(k, t), t => this.near(t, 60)); }
  *free(w) { // a bit at a time: room for it, and for you standing in it, all the way: no streets, and no mountain
    for (const q of [nave(w.c), nave(w.to)]) if (q && w.c - 60 < q.to + 60 && w.to + 90 > q.from) return 'nave';
    const rails = (l, far) => l.some(([x, y, t]) => { const q = tram(t); return q && t > q.from - 75 && t < q.to + 75 && Math.abs(centre(t) - siding(q, t) - x) < far && y < height(x, t) + 8; }); if (rails(w.P, 5.2)) return 'tram'; // not through the little train
    { const over = (l, more) => l.some(([x, y, t]) => { const q = crossing(t, more); return q && Math.abs(x - centre(q.t)) < 88 && y < height(x, t) + 14; }); if (crossing((w.from + w.until) / 2, (w.until - w.from) / 2 + 30) || crossing(w.to, 70) || over(w.P, 16)) return 'crossing'; } // or over where it goes across, or down on to it
    if (w.P.some(([x, , t]) => plazaAt(t, 40) && Math.abs(x - centre(t) - MALL_X) < 40)) return 'plaza';
    const gorge = l => l.some(([x, y, t]) => { const r = byway(t); return r && r.high ? r.o > 14 && (x - r.x) * r.sg > -11 && (x - r.x) * r.sg < 15 && y < base(t) - r.v + 7.5 : r && r.o > 12 && Math.abs(x - r.x) < Math.min(34, r.o * .62) && y < base(t) + 32; }); if (gorge(w.P)) return 'gorge'; // nor down between the walls of the gorge, or through one of its bridges, nor low over the ledge
    if (streetAt(w.to, 30) || streetAt(w.c, 24)) return 'street'; for (const [x, , t] of w.P) if (Math.abs(x - centre(t)) < 26 && streetAt(t, 8)) return 'street';
    for (let t = w.c - 40; t < w.until + 10; t += 15) if (formAt(t)?.kind === 'field') return 'field'; // nor does it start out in a wide, quiet field
    for (let t = w.from; t < w.until; t += 4) if (drift(centre(t), t) > .6) return 'lip'; if (Math.abs(centre(w.c + 38) - centre(w.c) - 9.5 * (centre(w.c) - centre(w.c - 4))) > 4.6) return 'bend'; // nor where the run bends away from it while you are in the air. And you ride along under the start of it, so nothing there may throw you up into it
    const P = w.P, pts = []; for (let i = 0; i < P.length; i += 3) { const [x, y, t] = P[i], s = i * STEP, q = w.at(s); if (s > 16 && s < w.len - 60 && y < height(x, t) + 2 || s > 10 && y < height(x, t) + .9) return 'hill' + (s < 150 ? 'a' : s > w.len - 150 ? 'z' : ''); if (Math.abs(q.k) > 1 / 17 || Math.abs(q.g) > 1.1) return (Math.abs(q.g) > 1.1 ? 'steep' : 'bend') + (s < 160 ? 'a' : s > w.len - 160 ? 'z' : ''); if (Math.abs(q.a) > 2) return 'back'; if (i % 6 === 0 && Math.abs(x - centre(t)) > 14) pts.push([x, y + 2, t, 6]); }
    yield; w.feed = w.pipe(); yield; if (rails(w.feed, 3)) return 'tram'; if (gorge(w.feed)) return 'gorge'; if (w.feed.some(([x, y, t]) => { const q = crossing(t, 12); return q && Math.abs(x - centre(q.t)) < 84 && y < height(x, t) + 9; })) return 'crossing'; for (let i = 0; i < w.feed.length - 8; i += 7) { const [x, y, t] = w.feed[i]; const a = Math.abs(x - centre(t)); if (a < 8 && y < height(x, t) + 2) return 'feed'; /* further out it can come through the mountain if it likes */ pts.push([x, y, t, 4]); }
    for (let i = 0; i < pts.length; i += 6) { if (i % 12 === 0) yield; const q = pts.slice(i, i + 6); if (!this.park.clear(q, Math.floor(q[q.length >> 1][2] / CELL))) return 'streets'; } return '';
  }
  *make(k, why = {}) {
    if (k < 1 || hash2(k + seed * 101, 59) > SLIDES) return null; yield* this.park.ask(k); for (const l of [this.mills.others, this.mills, this.fairs]) if (l && !l.known.has(k)) { const g = l.tries(k); let r; while (!(r = g.next()).done) yield; l.known.set(k, r.value); }
    const T = (k + .5) * CELL, o = this.park.find('pool', k), ways = this, no = function* (w) { const r = ways.clash(w) ? 'clash' : yield* ways.free(w); if (r) why[r] = (why[r] || 0) + 1; return r; }; yield;
    if (o) { for (const [c, out] of [[T - 240, 470], [T - 240, 530], [T - 240, 420], [T - 480, 470], [T - 480, 530]]) { const w = new Way('park', k, c, POOL.map(([x, y, z]) => [o.x + x, o.y + y, o.t - z]), o.t + out, [o.x + 44, o.y + 63, o.t - 160]); yield; if (!(yield* no(w))) return w; yield; } return null; }
    const mill = this.mills.find(k), m = mill || this.fairs?.find(k), kind = mill ? 'mill' : 'fair'; yield; if (!m) return null; const s = m.s, C = Math.cos(m.turn), S = Math.sin(m.turn), at = ([x, y, z]) => [m.x + (x * C + z * S) * s, m.y + y * s, m.t - (z * C - x * S) * s];
    for (let c = Math.floor((m.t - 215) / 240) * 240 + 120; c > m.t - 760; c -= 240) { const q = (c % CELL + CELL) % CELL; if (q !== 120 && q !== 360) continue; for (const out of [330, 400, 480, 550, 630]) { const w = new Way(kind, k, c, (mill ? MILL : FAIR).map(at), m.t + out, at(mill ? [-4, 34, 14] : [-28, 30, -9])); w.by = m; yield; if (!(yield* no(w))) return w; yield; } }
    return null;
  }
  clash(w) { for (const q of [1, 2]) { const o = this.find(w.k - q); if (o && o.to + 80 > w.c) return true; } return false; } // one at a time
  fresh() { if (this.was === seed) return; this.was = seed; this.known.clear(); this.go = null; for (const l of [this.park, this.mills.others, this.mills, this.fairs]) if (l && l.was !== seed) { l.was = seed; l.known.clear(); } }
  find(k) { this.fresh(); if (!this.known.has(k)) { const g = this.make(k); let r; while (!(r = g.next()).done); this.known.set(k, r.value); } return this.known.get(k); }
  // asked by the mountain itself, which has to have a ramp for it: the way that starts from this place for a jump, or one that comes
  // down near it. Finding out where a way can go looks at the mountain too, and while that is going on the answer is no
  ramp(slot, t) {
    if (this.busy) return null; this.busy = true; let hit = null; const a = Math.floor(t / CELL); try { for (const k of [a, a + 1, a - 1]) { const w = this.find(k); if (w && (w.slot === slot || t > w.to - 80 && t < w.to + 60)) { hit = w; break; } } } finally { this.busy = false; } return hit;
  }
  look(k) { if (this.busy) return null; this.busy = true; try { return this.find(k); } finally { this.busy = false; } }
  near(t, far = 1500) { const out = []; for (let k = Math.floor((t - far) / CELL) - 1; k <= Math.floor((t + far) / CELL) + 1; k++) { const w = this.known.get(k); if (w && w.c < t + far && w.to > t - 300) out.push(w); } return out; }
  // a question or two each frame, well ahead of where the mountain is being made
  ahead(t) { this.fresh(); if (this.busy) return; this.busy = true; try { const a = Math.floor(t / CELL); for (let k = a - 1; k <= a + 7; k++) if (!this.known.has(k)) { if (this.at !== k || !this.go) { this.at = k; this.go = this.make(k); } const r = this.go.next(); if (r.done) { this.known.set(k, r.value); this.go = null; } break; } if (this.known.size > 80) for (const k of this.known.keys()) if (k < a - 6) this.known.delete(k); } finally { this.busy = false; } }
  first(kind, from = 1) { for (let k = from; k < from + 140; k++) { this.busy = true; let w; try { w = this.find(k); } finally { this.busy = false; } if (w && (!kind || w.kind === kind)) return w; } return null; }
}
