// Where the camera may be when it rides behind you. Anywhere with a wall on both sides it is kept in there with you, however far round you look: it
// slides along the wall in place of going through it. Plain numbers, tested without a screen.
import { hill, height, centre, tram, aside, nave, yarn, vault, WIDE, WALL, BORE, FRONT } from './path.js';
import { clamp } from './util.js';

const EASE = 9, WIDER = .85; // metres in front of an end, and beyond it, where the walls open out to nothing, so that nothing jumps on the way in or out
// the passage you are in, or about to be in, or have only just left: from, to: its ends; mid: where the middle of it is; wide: how far from there the
// camera can go; top: how high it can go over the floor, that far out
export function passage(S, was) {
  const n = tram(S.t); if (n) { const low = S.t > n.near, from = low ? n.to : n.up, l = centre(S.t) - aside(n, S.t) - S.x; if (S.under || S.t > from - 40 && S.t <= from && Math.abs(l) < WIDE + 2 + (from - S.t) * .3 && S.y < hill(S.x, S.t) + 13) return { kind: 'tunnel', from, to: from + BORE, mid: t => centre(t) - aside(n, t), wide: WIDE - .7, top: l => vault(l) - .6, floor: hill }; }
  const c = nave(S.t), d = Math.abs(S.x - centre(S.t)); if (c && S.t > c.from - 12 && S.t < c.to && d < WALL) return { kind: 'nave', from: c.from, to: c.to, mid: centre, wide: WALL - .8, top: () => c.alley ? 15 : 22, floor: height };
  const y = yarn(S.t, 12); if (y && S.t < y.to && d < FRONT) return { kind: 'street', from: y.from, to: y.to, mid: centre, wide: FRONT - 1.2, top: () => 9.5, floor: height };
  return was && S.t > was.to - 1 && S.t < was.to + 16 ? was : null;
}
// x, t, y: where it would like to be. p: the passage, if there is one
export function keep(p, x, t, y, out = {}) {
  out.x = x; out.y = Math.max(y, height(x, t) + .9); if (!p) return out; const past = Math.max(0, p.from - t, t - p.to), more = past * WIDER; if (past >= EASE) return out;
  const m = p.mid(t), l = clamp(x - m, -p.wide - more, p.wide + more); out.x = m + l; const f = past > 0 ? height(out.x, t) : p.floor(out.x, t); out.y = clamp(y, f + .9, f + Math.max(1.2, p.top(Math.min(Math.abs(l), p.wide)) + more)); return out;
}
