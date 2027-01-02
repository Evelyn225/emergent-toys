// Where the camera may be when it rides behind you. Anywhere with a wall on both sides it is kept in there with you, however far round you look: it
// slides along the wall in place of going through it. And whatever solid thing comes between it and you anywhere else, it comes in closer until it can
// see you, and goes back out in its own time. Plain numbers, tested without a screen.
import { plazaAt, plazaFloor, MALL_X, hill, height, ground, built, base, centre, tram, aside, nave, streetAt, vault, WIDE, WALL, BORE, FRONT, BACK } from './path.js';
import { clamp, smooth } from './util.js';
import { inside, touching, GRAVITY } from './ride.js';
import { spring } from './glide.js';
import { HALF, LONG_, half, top } from './tramway.js';
import { WAYS } from './plaza-plan.js';

const EASE = 9, WIDER = .85; // metres in front of an end, and beyond it, where the walls open out to nothing, so that nothing jumps on the way in or out
// the passage you are in, or about to be in, or have only just left: from, to: its ends; mid: where the middle of it is; wide: how far from there the
// camera can go; top: how high it can go over the floor, that far out
export function passage(S, was) {
  const n = tram(S.t); if (n) { const low = S.t > n.near, from = low ? n.to : n.up, l = centre(S.t) - aside(n, S.t) - S.x; if (S.under || S.t > from - 40 && S.t <= from && Math.abs(l) < WIDE + 2 + (from - S.t) * .3 && S.y < hill(S.x, S.t) + 13) return { kind: 'tunnel', from, to: from + BORE, mid: t => centre(t) - aside(n, t), wide: WIDE - .7, top: l => vault(l) - .6, floor: hill }; }
  const c = nave(S.t), d = Math.abs(S.x - centre(S.t)); if (c && S.t > c.from - 12 && S.t < c.to && d < WALL) return { kind: 'nave', from: c.from, to: c.to, mid: centre, wide: WALL - .8, top: () => c.alley ? 15 : 22, floor: height };
  const y = streetAt(S.t, 12); if (y && S.t < y.to && d < FRONT) return { kind: 'street', from: y.from, to: y.to, mid: centre, wide: FRONT - 2.4, top: () => 9.5, floor: height };
  const m = plazaAt(S.t, 12), across = S.x - centre(S.t) - MALL_X, up = S.y - plazaFloor(S.t); if (m) { const b = over(m, across, up, was); if (b) return b; }
  if (m && m.q < 690 && (m.q < 24 || was?.kind === 'mall' || S.bail != null && m.q < 290 && up < 16) && Math.abs(across) < 21.4 && up < (m.q < 224 ? 20 : 40)) /* in by the doors, or down through the roof */ return { kind: 'mall', from: m.from, to: m.from + 672, mid: t => centre(t) + MALL_X, wide: 18.6, top: () => m.q < 224 ? 19 : m.q < 440 ? 38 : m.q < 490 ? 13 : m.q < 584 ? 10 : 17.5, floor: height };
  return was && S.t > was.to - 1 && S.t < was.to + 16 ? was : null;
}
// over the footbridge into the mall, and out into the hall from the end of it, where there is more and more room
const over = ({ from: f, q }, x, up, was) => {
  const B = WAYS.bridge; if (!(q >= B.shut && q < B.to && up > 6 && Math.abs(x - B.x(q)) < B.half + .6) && !(was?.bridge && q > B.to - 20 && q < B.to + 60)) return null; const open = t => smooth(B.to - 6, B.to + 40, t - f);
  return { kind: 'mall', bridge: true, from: f + B.shut, to: f + 672, mid: t => centre(t) + MALL_X + B.x(Math.min(t - f, B.to)) * (1 - open(t)), wide: 18.6, room: t => 3.1 + 15.5 * open(t), top: (l, t) => t - f < B.to ? 3.7 : q < 440 ? 38 : 13, floor: (x, t) => t - f < B.to ? plazaFloor(t) + 7 : height(x, t) };
};
// x, t, y: where it would like to be. p: the passage, if there is one
export function keep(p, x, t, y, out = {}) {
  out.x = x; out.y = Math.max(y, height(x, t) + .9); if (!p) return out; const past = Math.max(0, p.from - t, t - p.to), more = past * WIDER; if (past >= EASE) return out;
  const m = p.mid(t), wide = p.room ? p.room(t) : p.wide, l = clamp(x - m, -wide - more, wide + more); out.x = m + l; const f = past > 0 && !(p.bridge && t < p.from) ? height(out.x, t) : p.floor(out.x, t); out.y = clamp(y, f + .9, f + Math.max(1.2, p.top(Math.min(Math.abs(l), wide), t) + more)); return out;
}

const HEAD = 1.5, NEAR = .02, STEPS = 12, REACH = 13, SOLID = /^crag/; // where it looks at you; the closest it comes, as a part of the way; how finely the way is looked along; how far off a thing can be and still matter
// what there is near you that it can't be in: a list of questions, each about a place, x, t, y, and how much room is wanted round it. Posts, flags and
// trees are left out: they melt away in front of it (shaders.js), and it would twitch at every one of them
export function solids(S, p, { near = [], hits = [], tram: W, solid = null } = {}) {
  const l = [(x, t, y, r) => y < (p && t > p.from && t < p.to ? p.floor(x, t) : height(x, t)) - built(x, t) + r]; // the hill, but not the jumps on it: they are low, you are over one in a moment, and it goes over them after you
  for (const b of near) if (inside(b, S.x, S.t, S.y + 1, REACH) && !inside(b, S.x, S.t, S.y + HEAD, 0)) l.push((x, t, y, r) => inside(b, x, t, y, r));
  for (const o of hits) if (SOLID.test(o.kind) && !(o.of || o).gone && Math.hypot(o.x - S.x, o.t - S.t) < REACH + 6 * o.s) { const q = { ...o, s: o.s }; l.push((x, t, y, r) => { const h = touching(q, x, t, y - .8); return !!h && h.depth > .32 - r; }); }
  if (solid?.around(S.x, S.y + HEAD, -S.t, REACH)) l.push((x, t, y, r) => solid.hit(x, y, -t, r)); // what hangs over the drop, when you have left the slide for it
  if (W?.line && S.t > W.tail - 12 && W.find(S).u < LONG_ + 12 && Math.abs(W.find(S).l) < REACH + HALF) { const q = {}; l.push((x, t, y, r) => { W.at(t, q); const u = W.along(t) - W.along(W.tail); return u > -r && u < LONG_ + r && Math.abs((x - q.x) * Math.cos(q.a)) < half(u) + r && y < q.y + top(u) + r && y > q.y - .4; }); }
  if (!p) { const d = Math.abs(S.x - centre(S.t)), n = nave(S.t), y = streetAt(S.t, 12); if (n && S.t > n.from - 20 && S.t < n.to + 10 && d > 20) l.push((x, t, h, r) => t > n.from - r && t < n.to + r && Math.abs(x - centre(t)) < 24 + r && h < base(t) + 34); if (y && d > BACK - 1) l.push((x, t, h, r) => t > y.from - r && t < y.to + r && Math.abs(x - centre(t)) < BACK + r && h < base(t) + 14); }
  return l;
}
// how much of the way from you to it is clear, with r metres to spare
export function clear(S, l, x, t, y, r, on) { // on: how far you will both have moved by then, across, down the run and up
  const [dx, dt, dy] = on || [0, 0, 0], X = S.x + dx, T = S.t + dt, Y = S.y + HEAD + dy, end = on ? Math.max(y + dy, height(x + dx, t + dt) + .9) : y, at = u => { const a = X + (x + dx - X) * u, b = T + (t + dt - T) * u, c = Y + (end - Y) * u, w = r * Math.min(1, u * 3); for (const f of l) if (f(a, b, c, w)) return true; return false; };
  for (let i = 1; i <= STEPS; i++) if (at(i / STEPS)) { let a = (i - 1) / STEPS, b = i / STEPS; for (let j = 0; j < 4; j++) { const m = (a + b) / 2; at(m) ? b = m : a = m; } return a; } return 1;
}
// where you will be s seconds from now, going on as you are: up the jump with the snow, or through the air until you meet it
const soon = (S, s) => { const dx = Math.sin(S.dir) * S.v * s, dt = Math.cos(S.dir) * S.v * s, low = ground(S.x + dx, S.t + dt), y = S.air ? Math.max(low, S.y + S.vy * s - GRAVITY * s * s / 2) : S.way || S.grind || S.roof ? S.y + S.vy * s : low; return [dx, dt, y - S.y]; };
// the whole of it: from where it would like to be to where it is. o.reach: how far out it is now, as a part of that, and how fast it is moving. Without dt, only what is in the way counts
export function behind(S, p, x, t, y, world, o = {}, dt) {
  const f = keep(p, x, t, y, o), low = Math.max(y, Math.min(f.y, y + 2.4)); if (!p) f.y = low; const l = solids(S, p, world), hard = clear(S, l, f.x, t, f.y, .28); let k = hard;
  if (dt !== undefined) { let soft = hard > NEAR ? clear(S, l, f.x, t, f.y, .85) : hard; if (!p) for (const s of [.2, .4, .6]) if (soft > NEAR) soft = Math.min(soft, Math.max(.42, clear(S, l, f.x, t, f.y, .5, soon(S, s)))); /* and what will be in the way in a moment, or it would have to jump. But that alone never takes it up over your head */ const to = Math.max(NEAR, soft); const a = o.reach ||= { x: 1, v: 0 }, from = a.x; spring(a, to, to < a.x ? 13 : 3.2, dt); a.x = Math.max(from - 16 * dt, Math.min(a.x, Math.max(NEAR, hard))); if (a.x < from - 15 * dt) a.v = 0; k = o.arm = a.x; } k = Math.max(NEAR, k);
  o.x = S.x + (f.x - S.x) * k; o.t = S.t + (t - S.t) * k; { const up = 1 - smooth(NEAR, .5, k); o.over = dt === undefined || o.over === undefined ? up : o.over + clamp(up - o.over, -6 * dt, 6 * dt); } /* you see it tip over, it doesn't snap */ const Y = S.y + HEAD + (f.y - S.y - HEAD) * k, free = [1.9, 1.2, .5].find(q => !l.some((g, i) => i && g(o.x, o.t, Y + q * o.over, .3))) || 0; o.lift = dt === undefined || o.lift === undefined ? free : o.lift + clamp(free - o.lift, -9 * dt, 2 * dt); o.y = Y + o.lift * o.over; o.y = Math.max(o.y, (p && o.t > p.from && o.t < p.to ? p.floor(o.x, o.t) : height(o.x, o.t)) + .3); /* right up against something it looks down on you from over your head */ return o;
}
