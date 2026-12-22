'use strict';
// The traffic's kinds of car (traffic.js VEHICLES / VEHICLE_STATS): each its own shape and its own unseen
// driving, and every car on the road one of them, the ones you can buy included.
const test = require('node:test');
const assert = require('node:assert');
const { loadCity } = require('./helpers/load-city.cjs');

const CIVIL = ['car', 'hatch', 'suv', 'pickup', 'van'];

test('the traffic is a mix of every kind of car, and only ordinary cars take a type', () => {
  const { ev } = loadCity();
  const r = ev(`(() => {
    const n = {};
    for (const c of cars) if (c.kind === 'car') n[c.type] = (n[c.type] || 0) + 1;
    return { n, taxis: cars.filter(c => c.kind === 'taxi').length, total: cars.filter(c => c.kind === 'car').length };
  })()`);
  for (const t of ['car', 'hatch', 'suv', 'pickup', 'van']) assert.ok(r.n[t] >= r.total * 0.03, JSON.stringify(r.n));
  assert.ok(r.taxis > 0);
  // a taxi or a cruiser is drawn and driven as what it is, whatever type it was given as an ordinary car
  const kinds = ev(`(() => {
    const cab = addCar({ x: 10, y: 10, hx: 1, hy: 0, body: TAXI, type: 'van' }), cop = addCar({ x: 12, y: 10, hx: 1, hy: 0, kind: 'police', body: BLUE, type: 'hatch' });
    const out = [vehicleDims(cab) === VEHICLES.taxi, vehicleStats(cab) === VEHICLE_STATS.taxi, vehicleDims(cop) === VEHICLES.police, vehicleStats(cop) === VEHICLE_STATS.police, carFootprint(cop)[0]];
    cars.splice(cars.indexOf(cab), 1); cars.splice(cars.indexOf(cop), 1);
    return out;
  })()`);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(kinds)), [true, true, true, true, 0.24]);
});

test('every kind has a shape, a footprint round it and a full set of stats, and they really differ', () => {
  const { ev } = loadCity();
  const r = ev(`Object.keys(VEHICLE_STATS).map(k => {
    const c = ['amb', 'fire', 'police', 'taxi'].includes(k) ? { kind: k } : { kind: 'car', type: k }, [hl, hw] = vehicleDims(c), [fl, fw] = carFootprint(c), s = vehicleStats(c);
    return { k, shape: !!VEHICLES[k], around: fl >= hl && fw >= hw, stats: ['accel', 'brake', 'steer', 'grip', 'top', 'boost', 'strength', 'cruise'].every(f => s[f] > 0), s };
  })`);
  for (const v of r) assert.ok(v.shape && v.around && v.stats, JSON.stringify(v));
  const s = Object.fromEntries(r.map(v => [v.k, v.s]));
  assert.ok(s.sports.top > s.car.top && s.car.top > s.hatch.top && s.hatch.top > s.van.top); // (top speed)
  assert.ok(s.sports.accel > s.hatch.accel && s.hatch.accel > s.car.accel && s.car.accel > s.suv.accel && s.suv.accel > s.van.accel); // (pickup)
  assert.ok(s.hatch.steer > s.car.steer && s.car.steer > s.suv.steer && s.suv.steer > s.pickup.steer); // (handling)
  assert.ok(s.pickup.strength > s.suv.strength && s.suv.strength > s.car.strength && s.car.strength > s.hatch.strength && s.hatch.strength > s.sports.strength); // (strength)
  assert.ok(s.fire.strength > s.amb.strength && s.police.strength > s.car.strength);
});

test('a crash takes less out of a strong car, and a strong car hits harder', () => {
  const { ev } = loadCity();
  const dmg = ev(`['hatch', 'car', 'pickup'].map(type => { const c = addCar({ x: 20, y: 20, hx: 1, hy: 0, kind: 'car', type, body: RED }); c.parked = false; damageCar(c, 20); const d = c.dmg; cars.splice(cars.indexOf(c), 1); return d; })`);
  const tough = ev('CAR_TOUGH'); // (every car's a bit tougher than its strength alone: damage.js)
  assert.ok(Math.abs(dmg[0] - 25 / tough) < 1e-9 && Math.abs(dmg[1] - 20 / tough) < 1e-9 && Math.abs(dmg[2] - 12.5 / tough) < 1e-9, JSON.stringify(dmg));
  // a cruiser knocking into you: a pickup takes less from it than a hatchback does, and gives the cruiser more back
  const knock = ev(`(() => {
    T = 50; const out = {};
    for (const type of ['hatch', 'pickup']) {
      const you = addCar({ x: 30.5, y: 33, hx: 0, hy: 1, kind: 'car', type, body: RED }), cop = addCar({ x: 30.5, y: 32.6, hx: 0, hy: 1, kind: 'police', body: BLUE, patrol: true });
      you.ex = you.x; you.ey = you.y; cop.ex = cop.x; cop.ey = cop.y; you.v = 0; cop.v = 2; you.dmg = cop.dmg = 0;
      const hit = { depth: 0.01, nx: 0, ny: 1 };
      resolveCruiserContact(cop, you, hit);
      out[type] = [you.dmg, cop.dmg];
      cars.splice(cars.indexOf(you), 1); cars.splice(cars.indexOf(cop), 1);
    }
    return out;
  })()`);
  assert.ok(knock.hatch[0] > 0 && knock.pickup[0] < knock.hatch[0], JSON.stringify(knock));
  assert.ok(knock.pickup[1] > knock.hatch[1], JSON.stringify(knock));
});

test('the cars you can buy are kinds of car too: the sports car the quickest, the hatchback the slowest', () => {
  const { ev } = loadCity();
  const r = ev(`Object.keys(CAR_MODELS).map(m => { const l = randomLane(), c = spawnOwnedCar(m, l.x, l.y, l.hx, l.hy, true), s = vehicleStats(c); const out = [m, c.type, s.top, s.boost]; return out; })`);
  const by = Object.fromEntries(r.map(([m, type, top, boost]) => [m, { type, top, boost }]));
  assert.deepStrictEqual([by.car_hatch.type, by.car_sedan.type, by.car_sports.type], ['hatch', 'car', 'sports']);
  // (the tops they had when the model set them, kept)
  assert.deepStrictEqual([by.car_hatch.top, by.car_sedan.top, by.car_sports.top, by.car_hatch.boost, by.car_sedan.boost, by.car_sports.boost], [2.0, 2.3, 2.8, 2.9, 3.3, 4.2]);
  assert.ok(CIVIL.every(t => ev(`!!VEHICLE_STATS.${t}`)));
});
