// ===== the traffic losing it on black ice and oil (DRIVING_PLAN.md #9: lane traffic read only the weather). A car in
// its lane that hits a patch of black ice or a slick of oil above TRAFFIC_SLIP.v, while it's turning or braking, may
// lose the back end: it comes off its lane (knockLoose, traffic.js) with a twitch of yaw the way it was turning and
// slides on the tyre model like a knocked car (stepLooseCar), the slick under it taking its grip, its driver on the
// brakes, then rejoins once stopped. Straight on at a steady speed it mostly holds it. Only near you (where you'd see
// it) and only cars the lanes drive. stepTraffic (traffic.js) calls stepTrafficSlips first.
const TRAFFIC_SLIP = {
  v: 0.8,          // slower than this (29 km/h) nobody loses it
  near: 14,        // only this near you (units)
  every: 0.25,     // how often each car looks at what's under it (s)
  turn: 0.5,       // turning harder than this (rad/s) counts as turning
  brake: 0.8,      // slowing harder than this (units/s^2) counts as braking
  chance: [0.04, 0.45], // per look on a slick patch: going straight, turning or braking
  oil: 0.3,        // this much oil under it counts
  kick: [0.6, 1.4],// the twitch of yaw it goes with (rad/s)
};
// something slick under car c: 'ice', 'oil' or ''
function trafficSlickUnder(c) {
  if (typeof blackIceAt === 'function' && blackIceAt(c.x, c.y)) return 'ice';
  if (typeof oilAt === 'function' && OIL.length && oilAt(c.x, c.y) > TRAFFIC_SLIP.oil) return 'oil';
  return '';
}
const trafficSlipper = c => !c.loose && !c.parked && !c.player && !c.remote && !c.racer && !c.pursuit && !c.merging && !c.wrecked && !c.hidden && !c.towed && !c.pit && !c.waitingCrew && !playerCar(c);
function stepTrafficSlips(dt, rand = Math.random) {
  if (!(OIL.length || (typeof frosty === 'function' && frosty()))) return 0;
  let n = 0;
  for (const c of cars) {
    if (!trafficSlipper(c) || Math.abs(rel(c.x - px)) > TRAFFIC_SLIP.near || Math.abs(rel(c.y - py)) > TRAFFIC_SLIP.near) { c.slipLook = null; continue; }
    const ang = Math.atan2(c.hy, c.hx), was = c.slipLook;
    if (!was) { c.slipLook = { t: T, a: ang, v: c.v || 0 }; continue; }
    const el = T - was.t; if (el < TRAFFIC_SLIP.every) continue;
    const yaw = (mod(ang - was.a + Math.PI, TAU) - Math.PI) / el, decel = (was.v - (c.v || 0)) / el;
    c.slipLook = { t: T, a: ang, v: c.v || 0 };
    if ((c.v || 0) < TRAFFIC_SLIP.v || !trafficSlickUnder(c)) continue;
    const busy = Math.abs(yaw) > TRAFFIC_SLIP.turn || decel > TRAFFIC_SLIP.brake;
    if (rand() >= TRAFFIC_SLIP.chance[busy ? 1 : 0]) continue;
    const k = TRAFFIC_SLIP.kick, way = Math.abs(yaw) > TRAFFIC_SLIP.turn ? Math.sign(yaw) : rand() < 0.5 ? -1 : 1;
    c.travelA = ang; c.slide = 0;
    knockLoose(c);
    if (!c.loose) continue;
    c.yawV = way * (k[0] + rand() * (k[1] - k[0])); c.slipped = T; c.slipLook = null; n++;
  }
  return n;
}
