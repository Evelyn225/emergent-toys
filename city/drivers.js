// ===== the people driving the traffic: how fast each likes to go, how much room they leave, and how they work the pedals.
// stepTraffic (traffic.js) works out what's in a car's way and hands it over as it finds it: a place to be stopped by
// (driveStop), somebody in front and how fast they're going (driveBehind), a speed not to go over (driveCap). Out of all
// of those drivePedals picks the slowest and gets there as a foot does: on the brakes in good time, harder only if it has
// to, off them gently as it stops, and away again a moment after there's room, not the same instant.
// Every driver's worked out from the car's number, so it's the same person each time you see them. Cells and seconds.
const DRIVER = {
  gap: [1.15, .6],      // how far behind they sit, in seconds: somebody in no hurry, somebody in one
  brake: [.36, .6],     // how hard they like to brake (.36: 3.6 m/s^2), and
  accel: [.42, .68],    // pull away
  react: [.38, .12],    // from there being room to moving off
  room: [.1, 0],        // more left in front when stopped than there has to be
  amber: [.55, .85],    // they'd sooner go through than brake harder than this for a light that's changing
  turnGap: [2.3, 1.5],  // turning across the traffic: how long till the next one's there before they'll go
  lane: .02,            // how far off the middle of the lane they sit, at most
  hard: 1.05,           // stamped on
  jerk: [1.6, 3.4],     // how quickly a foot goes down on the gas, and the brake
  sight: 4.6,           // how far on they look
};
const DRIVER_KIND = { taxi: .25, sports: .3, hatch: .05, van: -.12, suv: 0, pickup: 0 };
function driverOf(c) {
  if (c.driver && c.driver.id === c.id) return c.driver;
  const h = clamp(hash(c.id ?? 0, 3, 8101) * .9 + (DRIVER_KIND[c.kind === 'taxi' ? 'taxi' : c.type] || 0), 0, 1), D = DRIVER, m = ([p, q]) => p + (q - p) * h; // (h: how much of a hurry they're in)
  return c.driver = { id: c.id, hurry: h, gap: m(D.gap), brake: m(D.brake), accel: m(D.accel), react: m(D.react), room: m(D.room) * hash(c.id ?? 0, 4, 8101), amber: m(D.amber), turnGap: m(D.turnGap), lane: (hash(c.id ?? 0, 5, 8101) * 2 - 1) * D.lane, beat: hash(c.id ?? 0, 6, 8101) * TAU };
}
// the weather, on everybody: slower, and more room (worked out once a step)
const roadMood = { pace: 1, gap: 1 };
function stepRoadMood() {
  const w = typeof wet === 'number' ? wet : 0, s = typeof snowCover === 'number' ? snowCover : 0, r = typeof rain === 'number' ? rain : 0, f = typeof fogAmt === 'number' ? fogAmt : 0;
  roadMood.pace = 1 - Math.min(.42, .08 * w + .1 * r + .3 * s + .14 * f); roadMood.gap = 1 + Math.min(.8, .2 * w + .2 * r + .6 * s + .15 * f);
}
// what they'd go at with nothing in the way: nobody holds a speed exactly
const paceOf = c => c.cruise * roadMood.pace * (1 + .045 * Math.sin(T * .21 + driverOf(c).beat));

// the fastest you can go now and still, `gap` seconds from now, start braking at b and end up `room` behind something doing `v`
const leadSpeed = (room, v, b, gap) => Math.max(0, -b * gap + Math.sqrt(Math.max(0, b * b * gap * gap + v * v + 2 * b * room)));
const pedals = { want: Infinity, need: 0, must: Infinity }; // want: the speed to be at; need: the braking that takes, from here; must: any faster and it'd touch
function drivePedalsReset() { pedals.want = pedals.must = Infinity; pedals.need = 0; }
function driveNote(want, must, need) { if (want < pedals.want) { pedals.want = want; pedals.need = need; } if (must < pedals.must) pedals.must = must; }
const speedOf = o => o.asleep ? 0 : Math.max(0, o.v || 0);
function driveStop(c, room, b = Math.max(.5, driverOf(c).brake)) { // stopped by there
  if (room === Infinity) return; room = Math.max(0, room);
  driveNote(leadSpeed(room, 0, b, .3), Math.min(room * 8, Math.sqrt(2 * DRIVER.hard * 1.25 * room)), c.v * c.v / (2 * Math.max(room, .02)));
}
function driveBehind(c, room, v) { // somebody ahead, going the same way at v (closing right up on one that's stopping, as you do in a queue)
  const d = driverOf(c), b = d.brake; v = Math.max(0, v);
  driveNote(leadSpeed(room - d.room, v, b, d.gap * roadMood.gap * (c.rush ? .5 : 1) * (.4 + .6 * Math.min(1, v))), room > 0 ? Math.sqrt(v * v + 2 * DRIVER.hard * 1.25 * room) : v * .8, c.v > v ? (c.v * c.v - v * v) / (2 * Math.max(room, .05)) : 0);
}
// something it's already steering out round: only brakes if it won't be clear of it in time
const driveRound = room => driveNote(Math.max(0, room) * 2.5, Math.max(0, room) * 8, 0);
function driveSlow(c, room, v) { // down to v by there (a corner)
  const b = c.rush || code(c) ? 1 : driverOf(c).brake * 1.15; room = Math.max(0, room);
  driveNote(Math.sqrt(v * v + 2 * b * room), Infinity, c.v > v ? (c.v * c.v - v * v) / (2 * Math.max(room, .05)) : 0);
}
const driveCap = v => driveNote(v, Infinity, 0);
// the pedals, for one step: c.v, c.acc (what it's pulling, or braking at) and c.brake
function drivePedals(c, dt, accel) {
  const v = c.v, { want, need, must } = pedals, d = driverOf(c), quick = code(c) || c.rush || c.pursuit;
  if (v < .02 && !quick) { // stopped: a moment to notice there's room
    const roll = Math.max(0, v - .2 * dt); // (the last of it)
    if (want < .06) { c.goT = null; c.v = Math.min(roll, must); c.acc = 0; c.brake = true; return; }
    if (T < (c.goT ??= T + d.react)) { c.v = Math.min(roll, must); c.acc = 0; c.brake = true; return; }
  } else c.goT = null;
  let a_ = (want - v) / (quick ? .1 : .3); if (v > want) a_ -= Math.min(need, DRIVER.hard);
  a_ = clamp(a_, -DRIVER.hard, quick ? accel : accel * (1.12 - .5 * Math.min(1, v / 1.5))); // (less pull the faster it's going; on a call, flat out)
  const was = c.acc || 0, [up, down] = DRIVER.jerk, k = quick ? 3 : a_ < -.75 ? 4 : 1; // (a fright: straight on them)
  c.acc = was + clamp(a_ - was, -down * k * dt, (was < 0 ? down : up) * (quick ? 3 : 1) * dt);
  let next = Math.max(0, v + c.acc * dt); if (next > must) { next = must; c.acc = Math.max(-DRIVER.hard, (next - v) / Math.max(dt, 1e-3)); }
  c.v = next; c.brake = c.acc < -.1;
}
// ---- looking further on than what's right in front: along the lane, and round the corner they're about to take
// the way on from the crossing it turns at: how far along its route (x, y) is, or Infinity if it isn't on it
function exitAhead(c, x, y, band) {
  const gx = c.x + c.hx * c.left, gy = c.y + c.hy * c.left, rx = rel(x - gx), ry = rel(y - gy), al = rx * c.nh[0] + ry * c.nh[1];
  return al > -.05 && al < 2.4 && Math.abs(rx * c.nh[1] - ry * c.nh[0]) < band ? c.left + al : Infinity;
}
const turning = c => !!c.nh && (c.nh[0] !== c.hx || c.nh[1] !== c.hy);
const farCars = [];
function driveLookOn(c) {
  const [chl] = carFootprint(c), turn = turning(c);
  if (c.v > .45) { // cars going our way, past what `near` reaches
    for (const o of nearby(carGrid, c.ex + c.hx * 3, c.ey + c.hy * 3, farCars)) {
      if (o === c || o.hx !== c.hx || o.hy !== c.hy || o.parked || o.loose || o.hidden) continue;
      const [qx, qy] = queuePoint(o), rx = rel(qx - c.x), ry = rel(qy - c.y), al = rx * c.hx + ry * c.hy;
      if (al < 1.95 || al > DRIVER.sight || Math.abs(rx * c.hy - ry * c.hx) > .3 || turn && al > c.left + .2) continue;
      driveBehind(c, al - Math.max(.55, chl + carFootprint(o)[0] + .03), speedOf(o));
    }
  }
  if (turn && c.left < 2.2) for (const o of nearby(carGrid, c.x + c.hx * c.left + c.nh[0], c.y + c.hy * c.left + c.nh[1], farCars)) { // round the corner
    if (o === c || o.hx !== c.nh[0] || o.hy !== c.nh[1] || o.parked || o.loose || o.hidden) continue;
    const [qx, qy] = queuePoint(o), al = exitAhead(c, qx, qy, .3);
    if (al < Infinity) driveBehind(c, al - Math.max(.55, chl + carFootprint(o)[0] + .03), speedOf(o));
  }
}
// somebody on foot: in front of it, or crossing the street it's turning into, or stepping out toward it
function driveForPeople(c, m) {
  if (m.hidden) return; const rx = rel(m.x - c.ex), ry = rel(m.y - c.ey), al = rx * c.hx + ry * c.hy;
  if (turning(c) && c.left < 1.4) { const on = exitAhead(c, m.x, m.y, .16); if (on < c.left + 1) { driveStop(c, Math.max(c.left < .8 ? 0 : c.left - .85, on - .4), .7); return; } }
  if (al < .3 || al > 1.9 || turning(c) && al > c.left + .3) return;
  const side = rx * c.hy - ry * c.hx, off = side - c.off, w = Math.abs(off);
  if (w > .42 || w < .12 || !m.last || ROAD[idx(Math.floor(m.x), Math.floor(m.y))] === undefined) return;
  const to = -(m.last[0] * c.hy - m.last[1] * c.hx) * Math.sign(off); // (1: walking straight across in front of it)
  if (to > .6 && ROAD[idx(Math.floor(m.x), Math.floor(m.y))]) driveCap(.55 + al * .35);
}
// a light that's changing: is it too late to stop for it, for this driver? (Then it's too late till they're through)
function lightTooLate(c, s, room) {
  if (c.commit === c.B && c.v > .25) return true;
  c.commit = null; if (s !== 'Y' || c.v * c.v / (2 * Math.max(room, .01)) < driverOf(c).amber) return false;
  c.commit = c.B; return true;
}
// who we're holding back for, so they know (c.giveWay: they don't wait for us in turn, traffic.js `stuck`)
function waitFor(c, test, from = cars) { const all = from.filter(test); if (all.length) c.giveWay = [...c.giveWay || [], ...all]; return !!all.length; }
// how far till we'd touch it, going straight on, where it's sat now
function bodyRoom(c, o, pad = .02) {
  const rx = rel(o.ex - c.ex), ry = rel(o.ey - c.ey), al = rx * c.hx + ry * c.hy, [hl, hw] = carFootprint(c), [ol, ow] = carFootprint(o), [bx, by] = bodyWay(o);
  const cos = Math.abs(bx * c.hx + by * c.hy), sin = Math.abs(bx * c.hy - by * c.hx);
  return al > 0 && Math.abs(rx * c.hy - ry * c.hx) < hw + ol * sin + ow * cos + pad ? al - hl - ol * cos - ow * sin : Infinity;
}
// turning across the traffic: is somebody coming the other way going to be there before we're through? It takes as long as
// it takes (the wide bend, at a turning pace), and a bit over: more for a careful driver
function oncomingSoon(c) {
  const mine = (c.left + 1.15) / Math.max(.68, c.v * .8), over = (driverOf(c).turnGap - 1.5) * .5;
  return waitFor(c, o => {
    if (o.hx !== -c.hx || o.hy !== -c.hy || o.parked) return false;
    const rx = rel(o.ex - c.ex), ry = rel(o.ey - c.ey), al = rx * c.hx + ry * c.hy; if (al < 0 || al > 8 || Math.abs(rx * c.hy - ry * c.hx) > 1.2) return false;
    if (o.nh && turnSide(o.hx, o.hy, o.nh[0], o.nh[1]) > 0 && o.crossing) return false; // (turning across as well: crossingFirst)
    const to = al - c.left; if (!(speedOf(o) > .1)) return to > -.7 && to < .65 && !(o.nh && turnSide(o.hx, o.hy, o.nh[0], o.nh[1]) > 0); // (stopped at the line, no; stopped out in the middle, in the way: yes)
    return to > -.7 && to < Math.max(1.1, .4 + o.v * (mine + over));
  });
}
// the street it was going to take is full, and has been for a while: another way, if there's one that isn't
function anotherWay(c, nx, ny) {
  if (c.dest || c.rider || c.hail || c.gas) return false; const was = c.nh, bx = Math.round(nx / 8), by = Math.round(ny / 8);
  for (const o of [[c.hx, c.hy], [c.hy, -c.hx], [-c.hy, c.hx]]) {
    if (o[0] === was[0] && o[1] === was[1] || !exitOK(bx, by, o[0], o[1])) continue;
    c.nh = o; if (!junctionFull(c, nx, ny)) { planTurn(c); return true; }
  }
  c.nh = was; return false;
}
// which way at the next one, for somebody going nowhere in particular: straight on more often than not, and not round and
// round the same block (anotherWay, if the street turns out to be full)
function wanderWeight(c, o) {
  const side = Math.sign(c.hx * o[1] - c.hy * o[0]); if (!side) return 3;
  return side === c.lastTurn ? (c.turnRun || 0) > 1 ? .05 : .5 : 1;
}
// how far on somebody else on a call is pulled in already
function sceneAhead(c) {
  let best = Infinity;
  for (const o of c.near) if (o !== c && o.state === 'scene' && o.hx === c.hx && o.hy === c.hy) {
    const rx = rel(o.x - c.x), ry = rel(o.y - c.y), al = rx * c.hx + ry * c.hy; if (al > 0 && al < best && Math.abs(rx * c.hy - ry * c.hx) < .3) best = al;
  }
  return best;
}
// room at the kerb to pull in here: nobody pulled over alongside, or just ahead or behind
const kerbFree = c => !c.near.some(o => {
  if (o === c || o.hx !== c.hx || o.hy !== c.hy || o.off <= Math.max(.05, c.off)) return false;
  const rx = rel(o.x - c.x), ry = rel(o.y - c.y), al = rx * c.hx + ry * c.hy; return al > -.7 && al < 1.1 && Math.abs(rx * c.hy - ry * c.hx) < .3;
});
// at a scene with no room at the kerb, so it's stopped out in the lane: traffic goes round it
const doubleParked = o => o.state === 'scene' && o.off < .15 && Math.abs(o.v || 0) < .05;
// turning across the traffic at a junction, two coming opposite ways would cut through each other: whoever sets off first
// goes, and the other waits till they're through. (wait: how far short of the crossing it waits; go: past here it's off)
const CROSSING = { wait: 1.18, go: 1.12 };
const crossLong = c => Math.max(0, carFootprint(c)[0] - .24); // (a longer one waits that much further back)
const crossingAt = (c, o, bx, by) => o !== c && o.crossing && o.crossing[0] === -c.hx && o.crossing[1] === -c.hy && Math.abs(rel(o.crossing[2] - bx)) < .1 && Math.abs(rel(o.crossing[3] - by)) < .1
  && Math.hypot(rel(o.x - bx - 1), rel(o.y - by - 1)) < 1.9 && !o.parked && !o.loose && !(o.turned === null && o.hx !== o.crossing[0]);
function crossingFirst(c) {
  const bx = c.hx ? c.B : c.x - mod(c.x, 8), by = c.hx ? c.y - mod(c.y, 8) : c.B;
  return waitFor(c, o => crossingAt(c, o, bx, by), nearby(carGrid, bx + 1, by + 1, farCars));
}
// not in the junction yet, and somebody coming the other way is partway round across it: let them finish
function crossedBy(c) {
  const bx = c.hx ? c.B : c.x - mod(c.x, 8), by = c.hx ? c.y - mod(c.y, 8) : c.B;
  return waitFor(c, o => crossingAt(c, o, bx, by) && (o.left < CROSSING.go + crossLong(o) || o.hx !== o.crossing[0]), nearby(carGrid, bx + 1, by + 1, farCars));
}
// sat in by the kerb and wanting back out: not in front of somebody going by, or about to, nor into the side of one that's stopped there
function passingUs(c) {
  return cars.some(o => {
    if (o === c || o.parked || o.hx !== c.hx || o.hy !== c.hy || o.off > .15) return false; const v = speedOf(o);
    const rx = rel(o.x - c.x), ry = rel(o.y - c.y), al = rx * c.hx + ry * c.hy;
    return al < .6 && al > -(v > .1 ? .7 + v * 1.3 : carFootprint(c)[0] + carFootprint(o)[0] - .02) && Math.abs(rx * c.hy - ry * c.hx) < .3;
  });
}
// one of the two is out on the other's side of the road, and they're stopped nose to nose
function faceOff(c, o) {
  if (o.hx !== -c.hx || o.hy !== -c.hy || o.parked || o.loose || o.hidden || c.off > -.3 && o.off > -.3) return false;
  const rx = rel(o.ex - c.ex), ry = rel(o.ey - c.ey), al = rx * c.hx + ry * c.hy;
  return al > 0 && al < 1.3 && Math.abs(rx * c.hy - ry * c.hx) < .48;
}
// how long one's been stood face to face with somebody, and then who backs up: the one that's out, or if it hasn't
// managed that (somebody's behind it), the other
function faceStuck(c, dt) {
  c.faceT = c.v < .05 && c.near.some(o => o !== c && faceOff(c, o) && speedOf(o) < .05) ? (c.faceT || 0) + dt : 0;
  if (c.faceT < (c.off < -.3 ? BLOCKED.back : 4)) return false;
  c.faceT = 0; c.backing = .7; c.backRoom = c.faceBack = true; return true;
}
// each stopped for the other: the one letting the other by, or out of its lane, backs up a touch and lets it through
function noseStuck(c, dt) {
  const o = c.v < .05 && c.near.find(o => o !== c && o.blk === c && speedOf(o) < .05 && !o.parked && !o.loose && (c.giveWay?.includes(o) || c.blk === o && c.off < -.3));
  c.noseT = o ? (c.noseT || 0) + dt : 0; if (c.noseT < 4) return false;
  c.noseT = 0; c.backing = c.off < -.3 ? .5 : .15; c.backRoom = c.faceBack = true; return true;
}
// one of them's out of its lane: any other car it could really hit, not just what's in its lane
const outOfLane = (c, o) => !o.hidden && !(o.hx === c.hx && o.hy === c.hy) && (c.off < -.3 || o.off < -.3);
// somebody coming the other way, out on our side getting by something: how far we can go and still leave them room to
// get back in
const OUT_ROOM = 1.25;
function oncomingOut(c) {
  if (c.off < -.3) return Infinity; let best = Infinity;
  for (const o of nearby(carGrid, c.ex + c.hx * 2, c.ey + c.hy * 2, farCars)) {
    if (o === c || o.off > -.3 || o.hx !== -c.hx || o.hy !== -c.hy || o.parked || o.loose || o.hidden || playerCar(o)) continue;
    const rx = rel(o.ex - c.ex), ry = rel(o.ey - c.ey), al = rx * c.hx + ry * c.hy;
    if (al > 0 && al < 4 && al < best && Math.abs(rx * c.hy - ry * c.hx) < .5) best = al;
  }
  return best - OUT_ROOM;
}
// somebody stopped partway round a junction with their tail (or nose) still across our lane: how far off that is. (The
// queues go by where cars are on their lanes: this is where the car itself is)
function standingAcross(c) {
  if (c.bending || c.turned) return Infinity; let best = Infinity;
  for (const o of c.near) {
    if (o === c || o.hidden || o.parked || o.loose || !o.bending || speedOf(o) > .3 || o.blk === c || o.hx === c.hx && o.hy === c.hy && !turning(o)) continue;
    const room = bodyRoom(c, o); if (room > -.02 && room < best) best = room;
  }
  return best - .05;
}
// at the junction and still out on the wrong side of the road: straight on, in to its own side on the way over, if it can.
// (Turning like that would take it up the wrong side of the next street)
function straightOver(c, line) {
  if (c.off > -.4 || line > .8 || line < 0 || !turning(c) || c.dest || c.gas || c.pursuit || code(c)) return;
  const v = c.hx === 0, bx = Math.round((v ? c.x - mod(c.x, 8) : c.B) / 8), by = Math.round((v ? c.B : c.y - mod(c.y, 8)) / 8);
  if (exitOK(bx, by, c.hx, c.hy)) { c.nh = [c.hx, c.hy]; planTurn(c); }
}
