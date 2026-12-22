// ===== the tow truck job (DRIVING_PLAN.md tier 5). On foot at any AUTO REPAIR's door, E takes the garage's tow truck
// out (a yellow pickup with a boom and a light bar), parked at the kerb out front: that's the yard. Calls come in: a
// car broken down somewhere 120-400 m off (hazards on, smoking), a burnt-out wreck left in the street, or your own
// wrecked car. Back up to either end of it and stop, and E hooks it: that end's lifted onto the hitch and it swings
// along behind on its other wheels, as a trailer does (it's stopped by walls and cars, and so are you). Back at the
// yard, stop and E drops it off: $60 and $3 a unit (10 m) it was towed, and your own car's put right for nothing
// (the garage's fee, TOW_FEE, is for fetching it). Out of the truck, the shift's over.
const TOW = {
  pay: 60, perUnit: 3,   // the pay: this, and this a unit as the crow flies from where you hooked it to the yard
  hitch: 0.3,            // the hitch: this far behind the truck's middle (its back bumper is at 0.24)
  hookR: 0.3,            // a bumper within this of the hitch to hook it
  lead: 0.39,            // from a towed car's lifted end to its axle at the other end, still on the road
  dropR: 1.5, stopV: 0.3,
  call: [12, 40],        // a call this far from where you are
  every: [4, 9],         // seconds between a drop-off and the next call
  slow: 1.6,             // with a car on the hook, no faster than this (58 km/h)
  drag: 0.3,             // and it pulls this much harder (units/s^2)
};
let tow = null; // the shift: { truck, yard: [x, y], calls, earned, call: { car, kind, x, y }, hooked: { car, end, from, axle }, next, last }

const towBusy = () => (typeof job !== 'undefined' && job) || (typeof emergencyJob !== 'undefined' && emergencyJob) || (typeof race !== 'undefined' && race && !race.over);
// where to put the truck: on the road beside the garage's door, along the street, clear
function towYardSpot(d) {
  for (let r = 0.5; r < 3; r += 0.1) for (let k = 0; k < 24; k++) {
    const t = k / 24 * Math.PI * 2, x = worldCoord(d.x + Math.cos(t) * r), y = worldCoord(d.y + Math.sin(t) * r);
    const nearH = Math.abs(rel(y - (Math.round((y - 1) / 8) * 8 + 1))), nearV = Math.abs(rel(x - (Math.round((x - 1) / 8) * 8 + 1)));
    const horiz = nearH <= nearV, off = horiz ? nearH : nearV;
    if (off < 0.3 || off > 0.85 || !streetName(x, y)) continue; // (in the near lane, not the middle of the road)
    const hx = horiz ? 1 : 0, hy = horiz ? 0 : 1;
    if (carBodyClear(x, y, hx, hy) && !isWater(x, y) && !cars.some(o => Math.hypot(rel(o.ex - x), rel(o.ey - y)) < 0.6)) return { x, y, hx, hy };
  }
  return null;
}
function towStart(d) {
  if (tow) return false;
  if (towBusy()) return say('Finish what you\'re doing first.', 3), true;
  const s = towYardSpot(d);
  if (!s) return say('"Truck\'s boxed in out front. Try later."', 3), true;
  const truck = addCar({ type: 'pickup', x: s.x, y: s.y, hx: s.hx, hy: s.hy, body: YEL, towTruck: true, mine: true, parked: false });
  me = truck; truck.player = true; mode = 'drive'; truck.v = 0; a = Math.atan2(s.hy, s.hx); truck.travelA = a; px = truck.x; py = truck.y;
  tow = { truck, yard: [s.x, s.y], calls: 0, earned: 0, call: null, hooked: null, next: 2, last: null };
  say('You take the tow truck out. Calls will come over the radio.', 4);
  return true;
}
// out of the truck: the shift's over. Whatever's on the hook stays where it is.
function towEnd() {
  if (!tow) return;
  if (tow.hooked) towUnhook();
  if (tow.call && tow.call.kind === 'breakdown' && tow.call.car && !tow.call.car.owned) tow.call.car.towCall = false; // (the traffic can have it back)
  say(`Tow shift over: ${tow.calls} call${tow.calls === 1 ? '' : 's'}, ${fmt$(tow.earned)}.`, 4);
  tow = null;
}

// ---- the calls
function towSpot(near, [d0, d1]) { // a stretch of street a way off, a car's width into the near lane
  for (let k = 0; k < 300; k++) {
    const bx = worldBlock(Math.floor(near[0] / 8) + (Math.random() * 11 | 0) - 5), by = clamp(Math.floor(near[1] / 8) + (Math.random() * 11 | 0) - 5, 1, SHORE_S - 1);
    const vert = Math.random() < 0.5; if (!(vert ? vseg(bx, by) : hseg(bx, by))) continue;
    const along = 3 + Math.random() * 3, side = Math.random() < 0.5 ? -1 : 1;
    const x = worldCoord(vert ? bx * 8 + 1 + 0.4 * side : bx * 8 + along), y = vert ? by * 8 + along : by * 8 + 1 + 0.4 * side;
    const hx = vert ? 0 : -side, hy = vert ? side : 0, d = Math.hypot(rel(x - near[0]), rel(y - near[1]));
    if (d < d0 || d > d1 || !streetName(x, y) || !carBodyClear(x, y, hx, hy) || cars.some(o => Math.hypot(rel(o.ex - x), rel(o.ey - y)) < 0.7)) continue;
    return { x, y, hx, hy };
  }
  return null;
}
function towNewCall() {
  const t = tow.truck, d = o => Math.hypot(rel(o.x - t.x), rel(o.y - t.y));
  // your own car, wrecked out there; else a wreck left in the street; else someone's broken down
  let car = owned.cars.find(c => c.wrecked && cars.includes(c) && !c.towed && d(c) > 4 && d(c) < 80), kind = 'yours';
  if (!car) { car = cars.find(c => c.wrecked && !c.owned && !c.towed && !c.remote && c.fireT == null && d(c) > TOW.call[0] && d(c) < TOW.call[1]); kind = 'wreck'; }
  if (!car) {
    const s = towSpot([t.x, t.y], TOW.call); if (!s) return null;
    car = addCar({ type: pickCarType(), x: s.x, y: s.y, hx: s.hx, hy: s.hy, body: pick(BODIES), parked: true });
    car.dmg = 55 + Math.random() * 15; kind = 'breakdown';
  }
  car.towCall = true;
  tow.call = { car, kind, x: car.x, y: car.y, street: streetName(car.x, car.y) || 'a side street' };
  say(kind === 'yours' ? 'Radio: "Your own car\'s a wreck out there. Bring it in, we\'ll fix it for nothing."'
    : kind === 'wreck' ? `Radio: "Burnt-out car on ${tow.call.street}. Get it off the street."` : `Radio: "Breakdown on ${tow.call.street}. Bring it in."`, 5);
  return tow.call;
}

// ---- the hook
const towHitch = t => [worldCoord(t.x - t.hx * TOW.hitch), worldCoord(t.y - t.hy * TOW.hitch)];
// which end of car c is at the hitch, if either: 1 its nose, -1 its tail
function towEndNear(c) {
  const [hx, hy] = towHitch(tow.truck), [l] = carFootprint(c);
  for (const end of [1, -1]) if (Math.hypot(rel(c.x + c.hx * l * end - hx), rel(c.y + c.hy * l * end - hy)) < TOW.hookR) return end;
  return 0;
}
function towHook() {
  const c = tow.call.car, end = towEndNear(c); if (!end) return false;
  const [l] = carFootprint(c);
  c.towed = tow.truck; c.parked = true; c.loose = false; c.v = 0; c.player = false;
  tow.hooked = { car: c, end, from: [c.x, c.y], axle: [c.x - c.hx * end * (TOW.lead - l), c.y - c.hy * end * (TOW.lead - l)] };
  towFollow(); // (onto the hitch)
  say('Hooked. The boom whines and it lifts. Back to the yard.', 3);
  return true;
}
function towUnhook() {
  const h = tow.hooked; if (!h) return;
  h.car.towed = null; h.car.ex = h.car.x; h.car.ey = h.car.y; tow.hooked = null;
}
// the towed car: its lifted end on the hitch, its heading from the wheels still on the road to the hitch (they roll
// straight on, so it swings in behind on a turn, the way a trailer does). dry: where it'd go, checked: true if
// clear, false into a wall, or the car it'd swing into ({ car, hit }).
function towFollow(dry = false) {
  const h = tow.hooked, c = h.car, [qx, qy] = towHitch(tow.truck), [l] = carFootprint(c);
  let dx = rel(qx - h.axle[0]), dy = rel(qy - h.axle[1]); const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
  const x = worldCoord(qx - dx * l), y = worldCoord(qy - dy * l), chx = dx * h.end, chy = dy * h.end;
  if (dry) {
    if (!carBodyClear(x, y, chx, chy)) return false;
    for (const o of cars) { if (o === c || o === tow.truck || o.hidden) continue; const hit = carContact(c, o, x, y, chx, chy); if (hit) return { car: o, hit, x, y, hx: chx, hy: chy }; }
    return true;
  }
  h.axle = [worldCoord(qx - dx * TOW.lead), worldCoord(qy - dy * TOW.lead)];
  Object.assign(c, { x, y, ex: x, ey: y, hx: chx, hy: chy, v: 0 });
  return true;
}

// the towed car swinging into another as the truck pulls it round: it's shoved out of the way like any knock
// (carImpulse, vehicle-physics.js), the towed car moving as the truck does, and the truck loses what it gave. A car
// that won't be knocked loose (another player's, a cruiser on a chase, yours) holds you up instead: false.
function towShove({ car: o, hit, x, y, hx, hy }, dt = 1 / 30) {
  const c = tow.hooked.car, t = tow.truck;
  if (playerCar(o) || o.remote || o.pursuit || o.racer || o.towed) return false;
  const keep = { v: c.v, travelA: c.travelA, yawV: c.yawV };
  setCarVelocity(c, rel(x - c.x) / dt, rel(y - c.y) / dt); c.yawV = 0; c.shoving = true; // (as fast as it's swinging, this frame)
  const closing = carImpulse(c, o, x, y, hx, hy, hit.nx, hit.ny);
  c.shoving = false; Object.assign(c, keep, { v: 0 });
  knockLoose(o); o.shovedT = T;
  o.x = o.ex = worldCoord(o.ex + hit.nx * (hit.depth + 0.005)); o.y = o.ey = worldCoord(o.ey + hit.ny * (hit.depth + 0.005)); // (out of the way now: no overlap left)
  if (!carBodyClear(o.x, o.y, o.hx, o.hy)) { o.x = o.ex = worldCoord(o.x - hit.nx * (hit.depth + 0.005)); o.y = o.ey = worldCoord(o.y - hit.ny * (hit.depth + 0.005)); return false; } // (pinned against a wall: it won't go)
  t.v *= 1 - Math.min(0.5, closing * 0.6 + hit.depth * 4); // (the truck gives what it takes to move it)
  return true;
}

// ---- each frame (main.js, after you've driven)
function stepTowJob(dt) {
  if (!tow) return;
  const t = tow.truck;
  if (t.wrecked) { say('The truck\'s done for.', 3); return towEnd(); }
  if (mode !== 'drive' || me !== t) return;
  if (!tow.call && !tow.hooked && (tow.next -= dt) <= 0) { if (!towNewCall()) tow.next = 3; }
  if (tow.call && !tow.hooked && (!cars.includes(tow.call.car) || tow.call.car.player)) { tow.call = null; tow.next = 3; } // (gone: taken, or towed off by the city)
  if (tow.hooked) {
    const sg = Math.sign(t.v); t.v -= sg * Math.min(Math.abs(t.v), TOW.drag * dt); if (Math.abs(t.v) > TOW.slow) t.v = sg * TOW.slow; // (the weight on the hook)
    const way = towFollow(true);
    if (way !== true && !(way && towShove(way, dt)) && tow.last) { // into a wall (or a car that won't move): you're held where you were
      Object.assign(t, tow.last); px = t.x; py = t.y; a = Math.atan2(t.hy, t.hx); t.travelA = a; t.v = 0; t.yawV = 0;
    } else towFollow();
  }
  tow.last = { x: t.x, y: t.y, ex: t.ex, ey: t.ey, hx: t.hx, hy: t.hy };
}
const towAtYard = () => !!tow && Math.hypot(rel(tow.truck.x - tow.yard[0]), rel(tow.truck.y - tow.yard[1])) < TOW.dropR;
function towDeliver() {
  const h = tow.hooked, c = h.car, kind = tow.call.kind;
  const dist = Math.hypot(rel(c.x - h.from[0]), rel(c.y - h.from[1])), pay_ = Math.round(TOW.pay + TOW.perUnit * Math.hypot(rel(tow.yard[0] - h.from[0]), rel(tow.yard[1] - h.from[1])));
  towUnhook(); c.towCall = false;
  if (kind === 'yours') { repairCar(c); c.parked = true; } // (fixed up, left at the yard for you)
  else { const k = cars.indexOf(c); if (k >= 0) cars.splice(k, 1); }
  money += pay_; tow.earned += pay_; tow.calls++; tow.call = null;
  tow.next = TOW.every[0] + Math.random() * (TOW.every[1] - TOW.every[0]);
  say(kind === 'yours' ? `Dropped off. +${fmt$(pay_)}, and they'll have your car fixed up by the time you're back.` : `Dropped off. +${fmt$(pay_)}.`, 4);
  return { pay: pay_, dist };
}
// E: on foot at a garage's door, take the truck out; in the truck, stopped, hook up or drop off. True if it was ours.
// on foot at an AUTO REPAIR's door: offered last, once nothing else round you wants E (your car, a person, something on
// the ground), and not while you're facing the door (that's E to go in)
const towLookingAtDoor = () => lookHit && lookHit.d < 0.35 && SHOP[idx(lookHit.mx, lookHit.my)] && SHOP[idx(lookHit.mx, lookHit.my)].kind !== SHOP_SHUT && !seamWall(lookHit);
const towDoorNear = () => mode === 'walk' && !tow && !towLookingAtDoor() ? sprayShopAt(px, py) : null;
function towDoorUse() { const d = towDoorNear(); return d ? towStart(d) : false; }
const towDoorPrompt = () => towDoorNear() ? 'AUTO REPAIR   E: tow truck work' : '';
function towUse() {
  if (!tow || mode !== 'drive' || me !== tow.truck || Math.abs(me.v) > TOW.stopV) return false;
  if (tow.hooked && towAtYard()) return towDeliver(), true;
  if (!tow.hooked && tow.call && towEndNear(tow.call.car)) return towHook();
  return false;
}
function towPromptText() {
  if (!tow || mode !== 'drive' || me !== tow.truck) return '';
  if (tow.hooked && towAtYard()) return Math.abs(me.v) > TOW.stopV ? 'stop to drop it off' : 'E: drop it off';
  if (!tow.hooked && tow.call && towEndNear(tow.call.car)) return Math.abs(me.v) > TOW.stopV ? 'stop to hook it' : 'E: hook it up';
  return '';
}
// where the arrow points: the call, then the yard
function towTarget() {
  if (!tow || mode !== 'drive' || me !== tow.truck) return null;
  if (tow.hooked) return { x: tow.yard[0], y: tow.yard[1], what: 'TOW YARD', radius: TOW.dropR, stop: 'DROP OFF' };
  if (tow.call) return { x: tow.call.car.x, y: tow.call.car.y, what: tow.call.kind === 'yours' ? 'YOUR CAR' : 'TOW CALL', radius: 0.6, stop: 'BACK UP TO IT' };
  return null;
}
