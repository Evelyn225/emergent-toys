'use strict';
// Damage by where a car was hit (city/damage.js carWound, DRIVING_PLAN.md #5): the front's radiator, a wheel knocked
// out of line, the wing mirrors, the bumpers, the hubcaps.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const json = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

// two cars, A driving at B: A at (x, y) facing (hx, hy) at speed v; B parked at (bx, by) facing (bhx, bhy).
// Returns both cars' wounds after the knock (through carImpulse, as every car-on-car hit is)
const knock = (ev, o) => JSON.parse(ev(`(() => {
  const o = ${JSON.stringify(o)};
  const A = { kind: 'car', type: 'car', x: o.x, y: o.y, ex: o.x, ey: o.y, hx: o.hx, hy: o.hy, v: o.v, travelA: Math.atan2(o.hy, o.hx), yawV: 0 };
  const B = { kind: 'car', type: 'car', x: o.bx, y: o.by, ex: o.bx, ey: o.by, hx: o.bhx, hy: o.bhy, v: 0, travelA: Math.atan2(o.bhy, o.bhx), yawV: 0 };
  const hit = carContact(A, B, A.x, A.y, A.hx, A.hy);
  if (!hit) return JSON.stringify({ miss: true });
  const closing = carImpulse(A, B, A.x, A.y, A.hx, A.hy, hit.nx, hit.ny);
  return JSON.stringify({ closing, a: A.wounds || null, b: B.wounds || null });
})()`));

test('nose into the back of a parked car: the striker\'s radiator and front bumper, the other\'s rear bumper; no mirrors', () => {
  const { ev } = loadCity();
  const [hl] = ev('carFootprint({ kind: "car", type: "car" })');
  const r = knock(ev, { x: 20, y: 20, hx: 1, hy: 0, v: 1.8, bx: 20 + 2 * hl - 0.01, by: 20, bhx: 1, bhy: 0 });
  assert.ok(r.closing > 1.5, JSON.stringify(r));
  assert.equal(r.a.radiator, true, 'radiator holed');
  assert.equal(r.a.hang, 1, 'front bumper hanging');
  assert.equal(r.b.radiator, false);
  assert.equal(r.b.hang, 2, 'their rear bumper hanging');
  assert.deepEqual([r.a.mirrors, r.b.mirrors, r.a.hubs, r.b.hubs, r.a.toe, r.b.toe], [0, 0, 0, 0, 0, 0], 'nothing at the sides');
});

test('a nudge at walking pace breaks nothing', () => {
  const { ev } = loadCity();
  const [hl] = ev('carFootprint({ kind: "car", type: "car" })');
  const r = knock(ev, { x: 20, y: 20, hx: 1, hy: 0, v: 0.3, bx: 20 + 2 * hl - 0.01, by: 20, bhx: 1, bhy: 0 });
  assert.ok(r.closing > 0.2, JSON.stringify(r));
  for (const w of [r.a, r.b]) assert.ok(!w || (!w.radiator && !w.hang && !w.mirrors && !w.hubs && !w.toe), JSON.stringify(r));
});

test('a T-bone into a door snaps that side\'s mirror; into the front wheel it bends it and the hubcap\'s off', () => {
  const { ev } = loadCity();
  const [hl, hw] = ev('carFootprint({ kind: "car", type: "car" })');
  // B faces east; A comes down from the north (screen y down: north is -y) into B's left side (-v: across B is
  // (-hy, hx) = (0, 1), so its north side is v < 0)
  const door = knock(ev, { x: 20, y: 20 - hw - hl + 0.01, hx: 0, hy: 1, v: 1.2, bx: 20, by: 20, bhx: 1, bhy: 0 });
  assert.equal(door.b.mirrors, 1, `the - side's mirror: ${JSON.stringify(door)}`);
  assert.equal(door.b.radiator, false);
  // into the front wheel, harder: the wheel's bent toward the side it was hit (pulls left: -) and the hubcap goes
  const wheel = knock(ev, { x: 20 + hl * 0.62, y: 20 - hw - hl + 0.01, hx: 0, hy: 1, v: 1.6, bx: 20, by: 20, bhx: 1, bhy: 0 });
  assert.ok(wheel.b.toe < 0 && wheel.b.toe >= -ev('WOUND.toeMax'), JSON.stringify(wheel));
  assert.equal(wheel.b.hubs, 1, 'the front - hubcap');
  assert.equal(wheel.a.radiator, true, 'and the striker\'s radiator');
});

test('a bent wheel pulls the car to that side, gently; a holed radiator costs power; a respray puts it all right', () => {
  const { ev } = loadCity();
  ev(`var pullRun = toe => {
    T = 100; const c = { kind: 'car', type: 'car', v: 2, travelA: 0, yawV: 0, wounds: toe == null ? null : { toe } }, H = vehicleStats(c);
    let a = 0;
    for (let t = 0; t < 3; t += .05) { T += .05; a = vehicleStep(c, a, { f: .3, s: 0, hand: false, top: 2, H, brake: H.brake, accel: H.accel, traction: 1 }, .05); }
    return a;
  }`);
  const straight = ev('pullRun(null)'), right = ev('pullRun(0.008)'), left = ev('pullRun(-0.008)');
  assert.ok(Math.abs(straight) < 1e-6, `straight: ${straight}`);
  assert.ok(right > 0.06 && right < 0.35, `pulls right, 3 s at 72 km/h: ${right} rad`);
  assert.ok(Math.abs(left + right) < 1e-6, 'and the same the other way');
  ev('var w = { kind: "car", type: "car", dmg: 0 }; carWounds(w).radiator = true');
  assert.equal(ev('carPower(w)'), ev('WOUND.power'));
  ev('w.wounds.mirrors = 3; w.wounds.toe = 0.01; repairCar(w)');
  assert.deepEqual(json(ev, '[w.wounds, carPower(w)]'), [null, 1]);
});

test('walls: head on, the front takes it; scraping along one, the mirror on that side goes', () => {
  const { ev } = loadCity();
  ev('var c = { kind: "car", type: "car", hx: 1, hy: 0 }');
  ev('carWoundToward(c, 1, 0, crashDamage(2), 2)');
  assert.deepEqual(json(ev, '[c.wounds.radiator, c.wounds.hang, c.wounds.mirrors]'), [true, 1, 0]);
  ev('var d = { kind: "car", type: "car", hx: 1, hy: 0 }');
  ev('carWoundToward(d, 0.05, 0.9987, 0, 1.4)'); // (sliding east along a wall on its + side, barely into it)
  assert.deepEqual(json(ev, '[d.wounds.radiator, d.wounds.hang, d.wounds.mirrors]'), [false, 0, 2]);
});

test('a hanging bumper is torn off by another knock, or by dragging it far enough; saved and loaded with the car', () => {
  const { ev } = loadCity();
  ev('var c = addCar({ x: 30, y: 30, hx: 1, hy: 0, kind: "car", type: "car", body: RED }); WOUND_EVENTS.length = 0');
  ev('carWound(c, carFootprint(c)[0], 0, WOUND.hang, 1.2)');
  assert.deepEqual(json(ev, '[c.wounds.hang, c.wounds.bumpers]'), [1, 0]);
  ev('carWound(c, carFootprint(c)[0], 0, WOUND.tear, 1)');
  assert.deepEqual(json(ev, '[c.wounds.hang, c.wounds.bumpers]'), [0, 1], 'knocked off');
  ev('carWound(c, -carFootprint(c)[0], 0, WOUND.hang, 1.2); c.v = 2');
  for (let k = 0; k < 10; k++) ev('stepWounds(1)');
  assert.deepEqual(json(ev, '[c.wounds.hang, c.wounds.bumpers]'), [2, 1], 'dragging');
  for (let k = 0; k < 6; k++) ev('stepWounds(1)');
  assert.deepEqual(json(ev, '[c.wounds.hang, c.wounds.bumpers]'), [0, 3], 'and gone after 300 m');
  assert.deepEqual(json(ev, 'WOUND_EVENTS.map(e => e.what)'), ['hang', 'radiator', 'bumper', 'hang', 'bumper'], 'the radiator going on the second knock (7 + 3 to the front)');
  const back = ev('JSON.stringify(loadWounds(JSON.parse(JSON.stringify(savedWounds(c.wounds)))))');
  assert.deepEqual(JSON.parse(back), { ...JSON.parse(ev('JSON.stringify(c.wounds)')), drag: 0 });
  assert.deepEqual(JSON.parse(ev('JSON.stringify(loadWounds({ toe: 9, hubs: 255, mirrors: "x" }))')),
    { front: 0, radiator: false, toe: ev('WOUND.toeMax'), mirrors: 0, hang: 0, bumpers: 0, hubs: 15, drag: 0 }, 'a bad save is clamped');
});
