// ===== on foot, a car that runs into you. Every car is solid to walk into (traffic.js parkedCarAt). One that's moving
// shoves you out of its way at a crawl; faster than CAR_HITS.v it hurts, by how fast it was going, and knocks you along
// the road. The ordinary traffic stops for you, so mostly it's a cruiser, a racer, or a car sliding out of control.
// (Another player's car: their game tells yours, net.js)
const CAR_HITS = { v: .35, base: 6, k: 13, most: 45, again: 1.2, pad: .045 }; // from 13 km/h; health lost: at least this, this much per 36 km/h, no more than this; seconds before another can hurt; how near counts as touching (cells)
const carHit = { t: -9, vx: 0, vy: 0, car: null };
const carHitHurt = sp => Math.round(clamp(CAR_HITS.base + (sp - CAR_HITS.v) * CAR_HITS.k, CAR_HITS.base, CAR_HITS.most));
// c against you: how far it overlaps you and the way out, or null
function carOnYou(c) {
  const [hl, hw] = vehicleDims(c), rx = rel(px - c.ex), ry = rel(py - c.ey), u = rx * c.hx + ry * c.hy, v = -rx * c.hy + ry * c.hx;
  const du = hl + CAR_HITS.pad - Math.abs(u), dv = hw + CAR_HITS.pad - Math.abs(v);
  if (du <= 0 || dv <= 0) return null;
  const su = Math.sign(u) || 1, sv = Math.sign(v) || 1;
  const outs = [[du, c.hx * su, c.hy * su], [dv, -c.hy * sv, c.hx * sv], [2 * hw + 2 * CAR_HITS.pad - dv, c.hy * sv, -c.hx * sv], [2 * hl + 2 * CAR_HITS.pad - du, -c.hx * su, -c.hy * su]];
  return outs.sort((p, q) => p[0] - q[0]);
}
function stepCarHitsYou(dt) {
  if (mode !== 'walk' || dream || sleep || wakeT > 0) { carHit.vx = carHit.vy = 0; return; }
  if (carHit.vx || carHit.vy) { // thrown along the road, slowing
    const k = Math.exp(-5 * dt), nx = worldCoord(px + carHit.vx * dt), ny = worldCoord(py + carHit.vy * dt);
    if (free(nx, ny)) { px = nx; py = ny; carHit.vx *= k; carHit.vy *= k; if (Math.hypot(carHit.vx, carHit.vy) < .05) carHit.vx = carHit.vy = 0; } else carHit.vx = carHit.vy = 0;
  }
  const feet = walkGround(px, py) + body.z / 10;
  for (const c of cars) {
    if (c.player || c.remote || c.hidden || Math.abs(rel(c.ex - px)) > .6 || Math.abs(rel(c.ey - py)) > .6) continue;
    const g0 = c.air ? c.z : terrainHeight(c.ex, c.ey); if (feet > g0 + (vehicleDims(c)[2] || .15) - .02 || feet + .17 < g0) continue; // (over it, or it's over you)
    const outs = carOnYou(c); if (!outs) continue;
    const [vx, vy] = carVelocity(c), rx = rel(px - c.ex), ry = rel(py - c.ey), at = Math.hypot(rx, ry) || 1;
    const sp = Math.max(0, vx * outs[0][1] + vy * outs[0][2], (vx * rx + vy * ry) / at);
    const same = carHit.car === c && T - carHit.t < 3, thrown = same || sp >= CAR_HITS.v; // (it's hit you: off to the side of it, not carried along on the bonnet)
    if (thrown) outs.sort((p, q) => Math.abs(p[1] * c.hx + p[2] * c.hy) - Math.abs(q[1] * c.hx + q[2] * c.hy) || p[0] - q[0]);
    for (const [d, ox, oy] of outs) { // out of its way, the shortest way that's open
      const nx = worldCoord(px + ox * (d + .003)), ny = worldCoord(py + oy * (d + .003));
      if (free(nx, ny)) { px = nx; py = ny; break; }
    }
    if (sp < CAR_HITS.v || same || T - carHit.t < CAR_HITS.again || (c.bailedAt ?? -9) > T - 1) continue; // (not the one you've just jumped out of)
    carHit.t = T; carHit.car = c; const v = Math.hypot(vx, vy) || 1, throwV = Math.min(2.2, .5 + sp * .7);
    carHit.vx = vx / v * throwV; carHit.vy = vy / v * throwV; c.v *= .75;
    body.seat = null; gun.hurtT = T;
    if (actx && !carShotPlay('body', .5)) playClip('crash', .4);
    if (skatingNow()) skateBail('Hit by a car.');
    if (hurt(carHitHurt(sp))) { carHit.vx = carHit.vy = 0; return passOut('You were hit by a car.'); }
    say(sp > 1.2 ? 'A car throws you down the road.' : 'A car knocks into you.', 2.5);
    return;
  }
}
