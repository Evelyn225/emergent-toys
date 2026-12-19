// ===== car damage (any car: yours, a stolen one, the traffic, a cruiser). Every crash harder than a bump takes
// something out of a car, both of them when it's two: at a quarter it's dented and scraped, at half the windscreen
// cracks and the engine smokes, at three quarters it's black smoke and down on power, and at the top it catches fire.
// Get out: a few seconds later it goes up, and what's left is a burnt-out shell that goes nowhere. The city tows the
// traffic's wrecks once you're well away; yours waits for the garage (the key fob, property.js). A respray at an
// AUTO REPAIR (crime.js) puts any car right. On screen: city-sprites.js (dents, cracks, flames, the shell) and
// damage-fx.js (smoke, the bang, the dashboard).
const DMG_DENTS = 25, DMG_SMOKE = 50, DMG_BAD = 75, DMG_FIRE = 100, BURN_T = 6, TOW_FEE = 200;
const CRASH_V = 1; // 36 km/h (1 unit/s = 10 m/s): slower than this and you've only bumped into something
const crashDamage = speed => Math.max(0, (speed - 0.6) * 16); // 1 (36 km/h): 6; flat out (79): 26; boosting: 41 (four or so big hits to burn)
// a car left parked with nobody in it (not a police car) that's shot or knocked sets its alarm off: CAR_ALARM_T
// seconds of whooping (audio.js) and flashing lights (city-sprites.js)
const CAR_ALARM_T = 20;
const carAlarming = c => c.alarmT !== undefined && T - c.alarmT < CAR_ALARM_T && !playerCar(c) && !c.wrecked && c.fireT == null; // (getting in turns it off)
function damageCar(c, n) {
  if (!c || c.wrecked || !(n > 0)) return;
  if (c.remote) return typeof netHurtCar === 'function' && netHurtCar(c, n); // (another player's: it's theirs to dent, net.js)
  if (c.parked && !playerCar(c) && !c.patrol) c.alarmT = T;
  c.dmg = Math.min(DMG_FIRE, (c.dmg || 0) + n / vehicleStats(c).strength); // (a van shrugs off what crumples a hatchback)
  if (c.dmg >= DMG_FIRE && c.fireT == null) c.fireT = 0; // alight
  if (c.fireT != null && !playerCar(c) && !c.parked) { c.parked = true; c.v = 0; c.ex = c.x; c.ey = c.y; c.pursuit = false; c.bail = true; } // (whoever's driving it stops and gets out)
}
const carPower = c => (!c || !c.dmg ? 1 : c.dmg >= DMG_BAD ? 0.7 : c.dmg >= DMG_SMOKE ? 0.9 : 1) * woundPower(c); // the share of its top speed it can still make (a holed radiator: less again)
const burning = c => c.fireT != null && !c.wrecked;
// every frame: fires burn down to the bang; returns the cars that have just gone up
function stepCarFires(dt) {
  const out = [];
  for (const c of cars) if (burning(c) && !c.remote && (!fireActive(c.fireIncident)||c.fireIncident.volatile&&!(c.fireIncident.wetUntil>T)) && (c.fireT += dt) >= BURN_T) { c.wrecked = true; c.v = 0; c.boomT = T; out.push(c); }
  return out;
}
function repairCar(c) { c.dmg = 0; c.fireT = null; c.wrecked = false; c.boomT = undefined; c.wounds = null; c.tyres = null; }

// ---- where it was hit (DRIVING_PLAN.md #5). A knock lands on one part of the car, and what breaks depends on which:
// the front (enough of it and the radiator goes: steam, and the engine's down on power), a wheel (knocked out of line,
// so the car pulls that way; and its hubcap's off down the road), a wing mirror (snapped off by anything along the
// side), a bumper (a hard knock leaves it hanging and dragging sparks; another, or a few hundred metres of that, tears it
// off into the road). c.wounds holds it all; a respray (repairCar) puts it right. On screen: damage-fx.js.
// n: the knock's damage (crashDamage's scale, before the car's strength); speed: how fast the two met, units/s
const WOUND = {
  radiator: 10,  // this much damage to the front, all told, and the radiator's holed
  hang: 7,       // a knock this hard on either end leaves its bumper hanging
  tear: 3,       // and one this hard on a hanging bumper tears it off
  drag: 30,      // or after dragging it this far (cells: 300 m)
  wheel: 3,      // this hard near a wheel bends it out of line
  hubcap: 4,     // and this hard knocks its hubcap off
  toe: 0.004,    // radians of steering a bent wheel adds (a knock of 8), up to toeMax: a pull you can feel but hold
  toeMax: 0.011,
  mirror: 0.5,   // a mirror snaps off at anything along that side faster than this (18 km/h)
  power: 0.88,   // a holed radiator: the share of its top speed it still makes, and of its pull
};
const carWounds = c => c.wounds ??= { front: 0, radiator: false, toe: 0, mirrors: 0, hang: 0, bumpers: 0, hubs: 0, drag: 0 };
// what's broken or come off since damage-fx.js last looked: { c, what: 'radiator' | 'wheel' | 'hubcap' | 'mirror' |
// 'hang' | 'bumper', u, v (where on the car: along it, across it, world units), side, speed (of the knock) }
const WOUND_EVENTS = [];
function woundEvent(c, what, u, v, side = 0, speed = 0) { WOUND_EVENTS.push({ c, what, u, v, side, speed }); if (WOUND_EVENTS.length > 32) WOUND_EVENTS.shift(); }
// c hit at (u, v) in its own frame: u along it (+ forward), v across (+ to its right: the side drawMirrors puts at +)
function carWound(c, u, v, n, speed) {
  if (!c || c.wrecked || c.remote || !(n > 0 || speed > WOUND.mirror)) return;
  const [hl, hw] = carFootprint(c), fu = clamp(u / hl, -1, 1), fv = clamp(v / hw, -1, 1), W = carWounds(c);
  const end = Math.abs(fu) > 0.7 && Math.abs(fu) >= Math.abs(fv) * 0.9 ? Math.sign(fu) : 0; // (a corner is both)
  const side = Math.abs(fv) > 0.6 && Math.abs(fv) >= Math.abs(fu) * 0.9 - 0.1 ? Math.sign(fv) : 0;
  if (end > 0 && n > 0 && (W.front += n) >= WOUND.radiator && !W.radiator) { W.radiator = true; woundEvent(c, 'radiator', hl, 0); }
  if (end) {
    const bit = end > 0 ? 1 : 2;
    if (!(W.bumpers & bit)) {
      if (W.hang & bit && n >= WOUND.tear) { W.hang &= ~bit; W.bumpers |= bit; woundEvent(c, 'bumper', end * hl, 0); }
      else if (!(W.hang & bit) && n >= WOUND.hang) { W.hang |= bit; W.drag = 0; woundEvent(c, 'hang', end * hl, 0); }
    }
  }
  if (Math.abs(fv) > 0.55 && Math.abs(fu) > 0.32 && n >= WOUND.wheel) { // near a wheel: side on, or the corner
    const front = fu > 0, sd = Math.sign(fv) || 1, was = W.toe;
    W.toe = clamp(W.toe + sd * WOUND.toe * Math.min(1.5, n / 8) * (front ? 1 : 0.5), -WOUND.toeMax, WOUND.toeMax); // (it pulls toward the side it was hit; a bent back wheel, less)
    if (Math.abs(W.toe) > Math.abs(was) + 1e-6) woundEvent(c, 'wheel', fu * hl, sd * hw, sd);
    const bit = 1 << ((front ? 0 : 2) + (sd > 0 ? 1 : 0));
    if (n >= WOUND.hubcap && !(W.hubs & bit)) { W.hubs |= bit; woundEvent(c, 'hubcap', (front ? 1 : -1) * hl * 0.62, sd * hw, sd, speed); }
  }
  if (side && fu > -0.45 && speed > WOUND.mirror) { // (the mirrors stand off the front of the doors)
    const bit = side > 0 ? 2 : 1;
    if (!(W.mirrors & bit)) { W.mirrors |= bit; woundEvent(c, 'mirror', hl * 0.35, side * hw, side, speed); }
  }
}
// hit at a world point (x, y): the car at (cx, cy), facing (hx, hy)
function carWoundAt(c, x, y, n, speed, cx = c.x, cy = c.y, hx = c.hx, hy = c.hy) {
  const rx = rel(x - cx), ry = rel(y - cy);
  carWound(c, rx * hx + ry * hy, -rx * hy + ry * hx, n, speed);
}
// into a wall along (nx, ny) (a unit vector): the part of it furthest that way takes it
function carWoundToward(c, nx, ny, n, speed, hx = c.hx, hy = c.hy) {
  const [hl, hw] = carFootprint(c), du = nx * hx + ny * hy, dv = -nx * hy + ny * hx;
  carWound(c, hl * clamp(du * 3, -1, 1), hw * clamp(dv * 3, -1, 1), n, speed);
}
// every frame: a hanging bumper drags along under any car that's moving, till it's torn off; punctures go down
function stepWounds(dt) {
  for (const c of cars) {
    tyreLeaks(c, dt); // (a punctured tyre going down: vehicle-physics.js)
    const W = c.wounds;
    if (!W || !W.hang || c.wrecked) continue;
    if ((W.drag += Math.abs(c.v || 0) * dt) < WOUND.drag) continue;
    const bit = W.hang & 1 ? 1 : 2, [hl] = carFootprint(c);
    W.hang &= ~bit; W.bumpers |= bit; W.drag = 0; woundEvent(c, 'bumper', bit === 1 ? hl : -hl, 0);
  }
}
const woundPower = c => c?.wounds?.radiator ? WOUND.power : 1;
// saved with an owned car (save.js): what's broken stays broken till the respray. (A hanging bumper's saved hanging.)
const savedWounds = W => ({ front: W.front, radiator: W.radiator, toe: W.toe, mirrors: W.mirrors, hang: W.hang, bumpers: W.bumpers, hubs: W.hubs });
function loadWounds(o) {
  const num = (x, lo, hi) => clamp(Number(x) || 0, lo, hi), bits = (x, max) => (Number(x) | 0) & max;
  return { front: num(o.front, 0, 1e3), radiator: !!o.radiator, toe: num(o.toe, -WOUND.toeMax, WOUND.toeMax), mirrors: bits(o.mirrors, 3),
    hang: bits(o.hang, 3), bumpers: bits(o.bumpers, 3), hubs: bits(o.hubs, 15), drag: 0 };
}
