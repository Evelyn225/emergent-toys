// Visual contact only. Ride uses the continuous snow and trough for its launch and landing rules.
import { base, centre, crossing, HOOD, MOUTH, flume, tram } from './path.js';
import { RAIL } from './crossing.js';
import { CUP, ARC, WATER, WET } from './ways.js';
import { smooth } from './util.js';

export function support(S) {
  if (S.roof || S.dream) return null;
  if (S.way) {
    if (S.rim || S.air) return null;
    const { x, y, t, a, g } = S.q, c = Math.cos(a), s = Math.sin(a);
    const wet = S.way.kind !== 'fair';
    return (X, T) => {
      const across = Math.abs((X - x) * c - (T - t) * s);
      const depth = wet ? WATER * (1 - smooth(WET - .02, WET + .05, across / CUP)) : 0;
      // The rendered section is normal to the slope. Translate its rise back to world Y.
      const rise = CUP - Math.sqrt((CUP - depth) ** 2 - Math.min(across, CUP * Math.sin(ARC)) ** 2);
      return y + ((X - x) * s + (T - t) * c) * g + rise * Math.hypot(1, g);
    };
  }
  if (S.grind) {
    const f = flume(S.t);
    if (!f) return null;
    const end = Math.min(S.t - f.from, f.to - S.t);
    return () => S.y + .04 + .09 * (1 - smooth(.3, 1, end));
  }
  const cross = crossing(S.t, 4);
  if (cross && Math.abs(S.x - centre(cross.t)) < MOUTH + 2) {
    const y = base(cross.t);
    return (_, t) => y + RAIL - smooth(1.7, 3, Math.abs(t - cross.t));
  }
  // The track remains after the last car is gone (same fallback as Tram.update).
  const near = S.tram && (S.tram.line || tram(S.t));
  const line = near && (S.tram.line || S.tram.lay(near));
  if (!line || S.t < line.from - HOOD + 10 || S.t > line.to + HOOD - 10) return null;
  const { x, y, a, g } = S.tram.at(S.t, {}, line), c = Math.cos(a), s = Math.sin(a);
  if (Math.abs((S.x - x) * c) > 2.5 || Math.abs(S.y - y) > 1.2) return null;
  return (X, T) => {
    const side = Math.abs((X - x) * c - (T - S.t) * s);
    const rail = y + ((X - x) * s + (T - S.t) * c) * g * c;
    return rail - .13 * smooth(.8, 1, side) - 1.2 * smooth(1.16, 1.65, side);
  };
}

// Sample both edges of the flat running surface after the actual spin, pitch and carve.
export function clearBoard(body, off, floor) {
  if (!floor) return;
  body.updateMatrix();
  const m = body.matrix.elements;
  let lift = 0;
  for (const z of [-.60, 0, .60]) for (const x of [-.14, .14]) {
    const X = off.x + m[12] + x * m[0] + z * m[8], T = -off.z - m[14] - x * m[2] - z * m[10];
    lift = Math.max(lift, floor(X, T) - (off.y + m[13] + x * m[1] + z * m[9]));
  }
  body.position.y += lift;
}
