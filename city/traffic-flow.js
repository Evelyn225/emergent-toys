// ===== how busy the streets are. Only the traffic round you moves (traffic.js simulated), and a car that drove out of
// that stopped where it was, with nothing coming the other way: stand somewhere for ten minutes and there'd be nobody
// left. So cars come in too, from the far side of town, onto streets round you that want them: more in midtown than by
// the docks, most at eight and half past five, hardly any at four in the morning, fewer in a storm. One only ever turns
// up, or goes, where you can't see it. There are no more cars in the city than there were, only they're where you are.
const TRAFFIC = { r: 56, most: 180, every: 0.5, t: 0, at: null, want: 0, have: 0 }; // (r: how far round you, in cells; most: however busy it is. At 250 the junctions clog)
const TRAFFIC_HOURS = [[0, .3], [2, .16], [4.5, .12], [6, .4], [8, 1], [9.5, .8], [12, .85], [15, .8], [17.5, 1], [19, .8], [21, .6], [24, .3]]; // [hour, how busy]
const TRAFFIC_PLACE = { midtown: 1.4, downtown: 1.4, chinatown: 1.25, belle: 1.05, brownstones: .9, waterfront: .9, industrial: .85 }; // cars to a block of street, at its busiest
function trafficHour(t = tod) {
  let k = 1; while (k < TRAFFIC_HOURS.length - 1 && TRAFFIC_HOURS[k][0] < t) k++;
  const [a_, u] = TRAFFIC_HOURS[k - 1], [b, v] = TRAFFIC_HOURS[k]; return u + (v - u) * clamp((t - a_) / (b - a_), 0, 1);
}
const trafficPlace = (x, y) => TRAFFIC_PLACE[districtAt(x, y)] ?? .7;
// one that's just driving about, nothing to do with you, the police, a job or anybody else's game
const trafficPlain = c => (c.kind === 'car' || c.kind === 'taxi') && !playerCar(c) && !(c.rareDay != null || c.owned || c.mine || c.parked || c.ev || c.patrol || c.pursuit || c.returning || c.remote || c.netId || c.racer || c.extra || c.player
  || c.loose || c.merging || c.pit || c.gas || c.wrecked || c.fireT != null || c.bail || c.towCall || c.towed || c.stranded != null || c.dest || c.hail || c.rider || c.rush || c.returnCar || c.hidden || c.dmg > 0);
// could you see a car there? (Up on a roof or in the air, anything that isn't lost in the haze)
const trafficSeen = (x, y) => { const d = near(x, y, px, py); return d < 8 || d < viewFar() + 2 && (mode !== 'walk' && mode !== 'drive' && mode !== 'taxi' || lineOfSight(x, y, px, py)); };
function trafficMove(c, l) { Object.assign(c, l, { ex: l.x, ey: l.y, v: c.cruise * .7, off: 0, psi: 0, steer: 0, acc: 0, brake: false, laneYaw: null, pass: null, travelA: null }); plan(c); }
const trafficRoom = (x, y) => !cars.some(o => Math.abs(rel(o.ex - x)) < 1.2 && Math.abs(rel(o.ey - y)) < 1.2);
function trafficFar(c) { // off to the other side of town
  for (let k = 0; k < 12; k++) { const l = randomLane(); if (!simulated(l.x, l.y, simR() + 8) && trafficRoom(l.x, l.y)) { trafficMove(c, l); return true; } }
  return false;
}
function stepTrafficFlow(dt) {
  const F = TRAFFIC; if (!worldReady || mode === 'room' || dream || (F.t -= dt) > 0) return;
  F.t = F.every; if (streetClearCars()) return; // (on somebody else's street: net-street.js)
  const fresh = !F.at || mode !== 'air' && near(px, py, ...F.at) > 20; F.at = [px, py]; // (just got here: off a train, out of bed, or the game's only now started)
  let want = 0; const bx = Math.floor(px / 8), by = Math.floor(py / 8), n = F.r / 8;
  for (let y = Math.max(0, by - n); y <= Math.min(NB - 1, by + n); y++) for (let x = Math.max(0, bx - n); x <= Math.min(NB - 1, bx + n); x++)
    want += (vseg(x, y) ? trafficPlace(x * 8 + 1, y * 8 + 5) : 0) + (hseg(x, y) ? trafficPlace(x * 8 + 5, y * 8 + 1) : 0);
  want = F.want = Math.round(Math.min(F.most, want * trafficHour() * (1 - .25 * Math.max(storm, snow))));
  const here = [], away = [], rim = [];
  for (const c of cars) if (trafficPlain(c)) {
    c.jamT = c.v < 0.05 && simulated(c.x, c.y) ? (c.jamT || 0) + F.every : 0;
    if (!simulated(c.x, c.y)) (simulated(c.x, c.y, simR() + 3) ? rim : away).push(c);
    else if (c.jamT > 40 && !trafficSeen(c.x, c.y)) rim.push(c); // (going nowhere, round a corner from you)
    else if (simulated(c.x, c.y, F.r)) here.push(c);
  }
  // one that's just driven out of the part that moves has stopped in the road there, and would have a queue behind it
  for (const c of rim) if (!trafficSeen(c.x, c.y)) trafficFar(c);
  F.have = here.length;
  if (F.have < want) {
    away.sort((p, q) => near(q.x, q.y, px, py) - near(p.x, p.y, px, py)); // (the furthest off first)
    let left = fresh ? want - F.have : Math.min(6, want - F.have);
    for (let tries = left * 12; tries > 0 && left > 0 && away.length; tries--) {
      const l = randomLane(F.r, px, py); if (!l) return;
      if (Math.random() * 1.4 > trafficPlace(l.x, l.y) || near(l.x, l.y, px, py) < 3 || !fresh && trafficSeen(l.x, l.y) || !trafficRoom(l.x, l.y)) continue;
      trafficMove(away.shift(), l); left--;
    }
  } else if (F.have > want * 1.25 + 3) { // (late, or somewhere quiet: they've gone home)
    let left = fresh ? F.have - want : 3;
    for (const c of here) {
      if (left <= 0) break;
      if (!fresh && trafficSeen(c.x, c.y)) continue;
      if (trafficFar(c)) left--;
    }
  }
}
