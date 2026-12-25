// ===== the traffic losing it on black ice, oil and wet roads (DRIVING_PLAN.md #9: lane traffic read only the weather). A car in
// its lane that hits a patch of black ice or a slick of oil above TRAFFIC_SLIP.v, while it's turning or braking, may
// lose the back end: it comes off its lane (knockLoose, traffic.js) with a twitch of yaw the way it was turning and
// slides on the tyre model like a knocked car (stepLooseCar), the slick under it taking its grip, its driver on the
// brakes, then rejoins once stopped. Straight on at a steady speed it mostly holds it. Only near you (where you'd see
// it) and only cars the lanes drive. In the rain or on snow (no slick needed) a car going some that stamps on its brakes
// or swings round a corner may lose it too, the more the wetter. stepTraffic (traffic.js) calls stepTrafficSlips first.
const TRAFFIC_SLIP = {
  v: 0.8,          // slower than this (29 km/h) nobody loses it
  near: 14,        // only this near you (units)
  every: 0.25,     // how often each car looks at what's under it (s)
  turn: 0.5,       // turning harder than this (rad/s) counts as turning
  brake: 0.8,      // slowing harder than this (units/s^2) counts as braking
  chance: [0.04, 0.45], // per look on a slick patch: going straight, turning or braking
  oil: 0.3,        // this much oil under it counts
  kick: [0.6, 1.4],// the twitch of yaw it goes with (rad/s)
  // a wet or snowy road (roadTraction under this): only a car going some, that stamps on its brakes or swings round a
  // corner, and the chance grows with how slippery it is (at the road's worst, 0.55, the full chance)
  wet: { traction: 0.93, v: 0.9, brake: 3, chance: [0.25, 0.6] }, // [turning, a hard stop]
};
// something slick under car c: 'ice', 'oil' or ''
function trafficSlickUnder(c) {
  if (typeof blackIceAt === 'function' && blackIceAt(c.x, c.y)) return 'ice';
  if (typeof oilAt === 'function' && OIL.length && oilAt(c.x, c.y) > TRAFFIC_SLIP.oil) return 'oil';
  return '';
}
const trafficSlipper = c => !c.street && !c.loose && !c.parked && !c.player && !c.remote && !c.racer && !c.pursuit && !c.merging && !c.wrecked && !c.hidden && !c.towed && !c.pit && !c.waitingCrew && !playerCar(c);
// how slippery the road is at (x, y) for a wet slip: 0 (dry, or grippy enough) to 1 (the worst it gets)
function trafficWetSlip(x, y) {
  if (typeof roadTraction !== 'function') return 0;
  const g = roadTraction(x, y), W = TRAFFIC_SLIP.wet;
  return g >= W.traction ? 0 : clamp((W.traction - g) / (W.traction - 0.55), 0, 1);
}
const trafficWetOut = () => typeof wet !== 'undefined' && (Math.max(wet, rain * 0.65) > 0.3 || snowCover > 0.15);
function stepTrafficSlips(dt, rand = Math.random) {
  if (!(OIL.length || (typeof frosty === 'function' && frosty()) || trafficWetOut())) return 0;
  let n = 0;
  for (const c of cars) {
    if (!trafficSlipper(c) || Math.abs(rel(c.x - px)) > TRAFFIC_SLIP.near || Math.abs(rel(c.y - py)) > TRAFFIC_SLIP.near) { c.slipLook = null; continue; }
    const ang = Math.atan2(c.hy, c.hx), was = c.slipLook;
    if (!was) { c.slipLook = { t: T, a: ang, v: c.v || 0 }; continue; }
    const el = T - was.t; if (el < TRAFFIC_SLIP.every) continue;
    const yaw = (mod(ang - was.a + Math.PI, TAU) - Math.PI) / el, decel = (was.v - (c.v || 0)) / el;
    c.slipLook = { t: T, a: ang, v: c.v || 0 };
    if (trafficSlickUnder(c)) {
      if ((c.v || 0) < TRAFFIC_SLIP.v) continue;
      const busy = Math.abs(yaw) > TRAFFIC_SLIP.turn || decel > TRAFFIC_SLIP.brake;
      if (rand() >= TRAFFIC_SLIP.chance[busy ? 1 : 0]) continue;
    } else { // the wet: a hard stop or a corner taken at speed, now and then
      const W = TRAFFIC_SLIP.wet, slip = trafficWetSlip(c.x, c.y), turning = Math.abs(yaw) > TRAFFIC_SLIP.turn;
      if (!slip || Math.max(c.v || 0, was.v) < W.v || !(turning || decel > W.brake)) continue;
      if (rand() >= W.chance[turning ? 0 : 1] * slip) continue;
      if (!turning) c.v = Math.max(c.v || 0, was.v * 0.85); // (it locked up instead of stopping: still going)
    }
    const k = TRAFFIC_SLIP.kick, way = Math.abs(yaw) > TRAFFIC_SLIP.turn ? Math.sign(yaw) : rand() < 0.5 ? -1 : 1;
    c.travelA = ang; c.slide = 0;
    knockLoose(c);
    if (!c.loose) continue;
    c.yawV = way * (k[0] + rand() * (k[1] - k[0])); c.slipped = T; c.slipLook = null; n++;
  }
  return n;
}
