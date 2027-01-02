// What is under your board, for the sound of it (grounds.js has the sounds). How you ride on any of it is ride.js's business, and how much snow lies
// where is bareness in terrain.js: this only puts a name to what shows where the snow doesn't. Plain numbers, tested without a screen
import { centre, crossing, plazaAt, plazaFloor, MALL_X, streetAt, afloat, normal, MOUTH, sideRail, railAt, built } from './path.js';
import { roofAt, DECKS, deckY, GARAGE } from './plaza-plan.js';
import { byway, leap } from './byways.js';

export const KINDS = ['snow', 'rock', 'gravel', 'tile', 'stone', 'wood', 'metal', 'plastic', 'glass', 'ice', 'wool', 'water', 'steel']; // steel: a bar to grind along. Everything else you can ride about on
const STEEP = .72; // what shows through on a slope steeper than this is rock, and on anything flatter bare earth and stones

function mall(S) { // upstairs in Paradise Plaza, or on the roof of it
  const { q } = plazaAt(S.t) || { q: 0 }, x = S.x - centre(S.t) - MALL_X, y = S.y - plazaFloor(S.t), r = roofAt(q);
  if (r && y > r.side - .8) return r.glass && Math.abs(x) < r.glass ? 'glass' : 'stone';
  if (Math.abs(x) > 22 || q > GARAGE[0] + 64 && q < GARAGE[1]) return 'stone'; // the ramp up to the roof, the footbridge, and the car park
  return DECKS.some(d => d.ramp && x > d.x0 && x < d.x1 && q > d.q0 && q < d.q1 && Math.abs(y - deckY(d, q)) < .8) ? 'metal' : 'tile'; // the escalators
}
function bar(S) { // what you are grinding along
  if (S.rim) return 'steel'; if (S.tube) return 'plastic'; const r = sideRail(S.t, S.x, S.y) || railAt(S.t, S.x);
  return !r ? 'steel' : r.tube || r.box ? 'plastic' : r.wide ? 'metal' : r.ice && !byway(S.t)?.high ? 'ice' : 'steel'; // the one up on the ledge is a bar, whatever it is called
}
function ground(S) {
  if (S.under) return 'gravel'; if (afloat(S.x, S.t)) return 'water';
  const c = crossing(S.t, 4); if (c && Math.abs(S.x - centre(c.t)) < MOUTH + 2) return 'wood';
  if (S.tram?.line && S.t > S.tram.line.from && S.t < S.tram.line.to) { const q = S.tram.at(S.t, {}); if (Math.abs(S.x - q.x) < 2.5) return 'wood'; } // the sleepers
  const a = Math.abs(S.x - centre(S.t)), m = plazaAt(S.t); if (m && Math.abs(S.x - centre(S.t) - MALL_X) < 24) return m.q > GARAGE[0] && m.q < GARAGE[1] ? 'stone' : 'tile';
  const s = a < 9.7 && streetAt(S.t); if (s) return s.kind === 'yarn' ? 'wool' : 'tile';
  if (built(S.x, S.t) > .02 || leap(S.x, S.t) > .02) return 'snow'; // the steep end of a jump is packed snow, not rock
  return normal(S.x, S.t, .7)[1] < STEEP ? 'rock' : 'gravel';
}
// of: what it is. bare: how much of it you are on, and not snow, 0 to 1. wet: how much water there is on it. soft: how much the snow there gives (main.js).
// In the air it stays what it was, since you may hardly have left it
export function footing(S, soft, out = { of: 'snow', bare: 0, wet: 0 }) {
  if (S.dream || S.air) return out; out.wet = 0; out.bare = 1;
  if (S.grind) out.of = bar(S);
  else if (S.way) { out.of = S.way.kind === 'mill' ? 'wood' : 'plastic'; out.wet = S.way.kind === 'fair' ? 0 : .45; }
  else if (S.roof?.it) { const { made, mesh, wet } = S.roof.it.o; out.of = mesh.userData.plaza ? mall(S) : wet ? 'water' : made || 'stone'; }
  else if (S.roof) out.of = 'metal';
  else { out.bare = 1 - soft; out.of = out.bare < .02 ? 'snow' : ground(S); if (out.of === 'snow') out.bare = 0; else if (out.of === 'tile' && streetAt(S.t)?.kind === 'tide') out.wet = .35; } // the floor of the baths never dries
  return out;
}
