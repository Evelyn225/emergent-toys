// ===== the ambulance, fire engine or police car parked outside its station, as something you can hit. Standing there it
// costs nothing: it's only drawn, and solid to walk into (traffic.js parkedCarAt). Anything on wheels near enough to run
// into it and it's put in among the cars, parked, so it takes a knock like any other: shoved, dented, its alarm off.
// Untouched, it goes back to being scenery once there's nothing near. Knocked away, it stays where it ended up until
// you're well out of sight, and then a sound one is parked out front again. (Taking one: emergency-theft.js)
// b.parked: the vehicle; b.real: the same one while it's among the cars, with c.bay = b, and b.out set
const BAY = { near: 3.5, go: 5, gone: 45 }; // how close a vehicle has to be; how far off before it's scenery again; and before a knocked one's put back
const bayCar = b => b.parked ||= { id: carId++, kind: b.kind, body: EV_BODY[b.kind], ev: true, state: 'home', v: 0, off: 0, cruise: 1, parked: true, brake: false, hx: -1, hy: 0 };
// still standing where it was put, and sound
const bayStill = b => { const c = b.real; return !c.loose && !c.wrecked && c.fireT == null && !(c.dmg > 0) && !c.wounds && Math.hypot(rel(c.x - b.x), rel(c.y - b.y)) < .01 && c.hx < -.999; };
const bayReady = b => !!b.real && bayStill(b);
function bayAdd(b) {
  const c = bayCar(b);
  Object.assign(c, { x: b.x, y: b.y, ex: b.x, ey: b.y, hx: -1, hy: 0, v: 0, bay: b }); plan(c); c.parked = true;
  cars.push(c); b.real = c; b.out = true;
  return c;
}
function bayRemove(b, fresh = false) {
  const k = cars.indexOf(b.real); if (k >= 0) cars.splice(k, 1);
  b.real.bay = null; b.real = null; b.out = false;
  if (fresh) b.parked = null;
}
// it's leaving on a call: the bay's empty
function bayTake(b) { if (b.real) bayRemove(b); b.out = true; }
// what could run into it: you at the wheel, and anything else driving on its tyres rather than along its lane
const bayThreat = c => c === me && mode === 'drive' || c.loose || c.pursuit || c.racer || c.merging;
function stepStationBays() {
  let threats = null;
  for (const b of SERVICES) {
    if (b.out && !b.real) continue;
    if (b.real && !cars.includes(b.real)) { b.real = b.parked = null; b.out = false; } // (taken off the road some other way: towed off, a new game)
    const at = b.real || b, d = Math.hypot(rel(at.x - px), rel(at.y - py));
    if (b.real && d > goneAt(BAY.gone)) { bayRemove(b, !bayStill(b)); continue; }
    if (!b.real && d > simR()) continue;
    if (b.real && !bayStill(b)) continue;
    threats ||= cars.filter(c => !c.bay && bayThreat(c));
    const close = r => threats.some(c => Math.abs(rel(c.x - b.x)) < r && Math.abs(rel(c.y - b.y)) < r);
    if (!b.real) { if (close(BAY.near)) bayAdd(b); } else if (!close(BAY.go)) bayRemove(b);
  }
}
