// Where a door lets you out. Always beside the path, facing down it, with nothing in the way for as long as it takes to look
// round, and with something worth arriving at coming up: a slide, a cathedral, a mill, a mossy building. Never the same thing twice running
import { base, centre, heading, height, kicker, rail, flume, nave, CELL, ZONE } from './path.js';

const OFF = 3.4, AHEAD = 48; // how far from the middle of the path it stands; how much clear road there is after it
const NEED = { pine: 2.2, rock: 2.6, crag: 7, lamp: 1.2, vending: 1.8, phone: 1.6, torii: 0, gate: 0, twig: 0, rail: 0 };
// the way out of a door at x, t: down to the middle of the path
export const outOf = o => Math.atan((centre(o.t + 34) - o.x) / 34);
export function clearAt(x, t, things) {
  const n = nave(t); if (t < 200 || n && t > n.from - 170 && t < n.to + 90) return false; const q = ((t % ZONE) + ZONE) % ZONE; if (q > ZONE - 60) return false; // not across a border, where everything is changing
  for (let u = -4; u <= AHEAD; u += 4) if (kicker(t + u) > 0 || rail(t + u) || flume(t + u)) return false;
  const line = u => u < 34 ? x + (centre(t + 34) - x) * u / 34 : centre(t + u), y0 = height(x, t); if (Math.abs(height(x + 1.2, t) - height(x - 1.2, t)) > .7) return false; let was = y0; for (let u = 3; u <= AHEAD; u += 3) { const y = height(line(u), t + u); if (y - was > .35 || was - y > 2.6) return false; was = y; } if (Math.abs(y0 - base(t)) > 2.5) return false;
  for (const o of things(t - 6, t + AHEAD)) { if (o.far) continue; const need = NEED[o.kind.replace(/\d+$/, '')] ?? 1.6, u = o.t - t; if (need && u > -3 && u < AHEAD && Math.abs(o.x - line(Math.max(0, u))) < need * Math.max(.6, o.s) + .5) return false; } return true;
}
// sights: a list of [what, t] you could come out just before. things(a, b): whatever stands between a and b
export function chooseDoor(t, sights, things, last = {}, rnd = Math.random) {
  const list = sights.map(([kind, at, lead]) => ({ kind, at, lead, w: rnd() + (kind === last.kind ? -.8 : 0) + (Math.abs(at - (last.at ?? -1e9)) < 1500 ? -2 : 0) })).sort((a, b) => b.w - a.w); list.push({ at: t + 3000, lead: 0 }, { at: t + 5200, lead: 0 });
  for (const s of list) for (let i = 0; i < 26; i++) { const at = s.at - s.lead - (i + 1 >> 1) * 11 * (i & 1 ? 1 : -.45); if (Math.abs(at - t) < 400 || at > s.at - 40 && s.lead) continue; for (const sg of rnd() < .5 ? [1, -1] : [-1, 1]) { const x = centre(at) + sg * OFF; if (clearAt(x, at, things)) { last.kind = s.kind; last.at = s.at; return { kind: 'door', x, y: height(x, at) - .05, t: at, s: 1.55, ry: -heading(at), rad: 0, lean: 0, sy: 1.55, to: s.kind || 'path' }; } } }
  return null;
}
