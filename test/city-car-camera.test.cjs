'use strict';
// The camera at the wheel (city/car-camera.js, DRIVING_PLAN.md #11): the view widening with speed, the chase cam
// hanging back and swinging out in turns, shake from kerbs and crashes, and V going round to the bumper cam.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const json = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

// drive `me` (a car of this type) for secs; ctl(t) -> inputs; log() each step after the camera's moved
const setup = ev => ev(`var camRun = (type, v, ctl, secs, log = () => null) => {
  T = 100; mode = 'drive'; freecam = null;
  me = Object.assign(me && me.type === type ? me : {}, { kind: 'car', type, v, travelA: 0, yawV: 0, x: 0, y: 0 });
  const H = vehicleStats(me), out = []; let a = 0;
  for (let t = 0; t < secs - 1e-9; t += 1 / 60) {
    T += 1 / 60; a = vehicleStep(me, a, { f: 0, s: 0, hand: false, ...ctl(t), top: H.boost, H, brake: H.brake, accel: H.accel, traction: 1 }, 1 / 60);
    stepCarCam(1 / 60); const l = log(t); if (l != null) out.push(l);
  }
  return out;
}`);

test('the view widens with speed, most on the bumper, least from the driver\'s seat', () => {
  const { ev } = loadCity(); setup(ev);
  ev("third = true; bumper = false");
  assert.equal(json(ev, "camRun('car', 0, () => ({}), 1, () => carCam.fov).at(-1)"), 0, 'standing still: as it was');
  const deg = view => {
    ev(view === 'chase' ? 'third = true; bumper = false' : view === 'cabin' ? 'third = false; bumper = false' : 'third = false; bumper = true');
    return json(ev, "camRun('sports', 4.2, () => ({ f: 1 }), 3, () => carCam.fov * 180 / Math.PI).at(-1)");
  };
  const chase = deg('chase'), cabin = deg('cabin'), bump = deg('bumper');
  assert.ok(chase > 11 && chase <= 14.01, `flat out, about 14 degrees wider behind it: ${chase}`);
  assert.ok(bump > chase && chase > cabin, `bumper ${bump} > chase ${chase} > cabin ${cabin}`);
  // it eases in: no jump the moment you're quick
  const eased = json(ev, "(carCam.fov = 0, camRun('sports', 4.2, () => ({ f: 1 }), 1 / 60, () => carCam.fov * 180 / Math.PI))[0]");
  assert.ok(eased < 1, `one frame in, under a degree: ${eased}`);
});

test('behind the car: it hangs back pulling away, closes up braking, and swings out wide in a turn', () => {
  const { ev } = loadCity(); setup(ev);
  ev("third = true");
  const pull = json(ev, "camRun('sports', 0.5, () => ({ f: 1 }), 1, () => carCam.lag).at(-1)");
  const brake = json(ev, "camRun('sports', 4, () => ({ f: -1 }), 0.6, () => carCam.lag).at(-1)");
  assert.ok(pull > 0.03, `further back accelerating: ${pull}`);
  assert.ok(brake < -0.06, `closer braking: ${brake}`);
  // a steady right-hander: the camera's thrown out to the left (the car's - side)
  const right = json(ev, "camRun('car', 2.5, () => ({ f: 0.4, s: 0.5 }), 1.5, () => carCam.swing).at(-1)");
  const left = json(ev, "camRun('car', 2.5, () => ({ f: 0.4, s: -0.5 }), 1.5, () => carCam.swing).at(-1)");
  assert.ok(right < -0.03 && left > 0.03, `out wide: right turn ${right}, left turn ${left}`);
  assert.ok(Math.abs(right) <= 0.12 + 1e-9, 'never more than its limit');
});

test('kerbs and crashes shake the view; it settles; none with calm effects on', () => {
  const { ev } = loadCity(); setup(ev);
  ev("camRun('car', 1, () => ({}), 0.2)");
  assert.ok(json(ev, 'carCam.shake') < 0.01, 'a smooth road: still');
  // a kerb: the body's heave speed jumps
  ev("me.susp = { h: 0, hv: 0, p: 0, pv: 0, r: 0, rv: 0, zh: 0, t: T }; stepCarCam(1 / 60); me.susp.hv = 0.3; me.susp.t = T; stepCarCam(1 / 60)");
  const kerb = json(ev, 'carCam.shake');
  assert.ok(kerb > 0.3, `a kerb shakes it: ${kerb}`);
  const sh = json(ev, '[carCamShake(), (T += 0.013, carCamShake())]');
  assert.ok(sh.some(s => Math.abs(s[0]) > 0.003) && sh.some(s => Math.abs(s[1]) > 0.001), `up and down, side to side: ${JSON.stringify(sh)}`);
  ev("me.susp = null; for (let k = 0; k < 60; k++) { T += 1 / 60; stepCarCam(1 / 60); }");
  assert.ok(json(ev, 'carCam.shake') < 0.01, 'a second later it has settled');
  // a crash into another car (carImpulse), the harder the more
  const crash = v => json(ev, `(carCam.shake = 0, Object.assign(me, { x: 0, y: 0, v: ${v}, travelA: 0, yawV: 0 }),
    carImpulse(me, { kind: 'car', type: 'car', x: 0.5, y: 0, ex: 0.5, ey: 0, hx: 1, hy: 0, v: 0, travelA: 0, yawV: 0 }, 0, 0, 1, 0, 1, 0), carCam.shake)`);
  const soft = crash(0.6), hard = crash(3);
  assert.ok(soft > 0.1 && hard > soft, `crashes shake it: ${soft}, ${hard}`);
  ev('settings.calmFx = true');
  assert.deepEqual(json(ev, 'carCamShake()'), [0, 0], 'calm effects: no shake');
  // someone else's crash doesn't shake your view
  ev('settings.calmFx = false; carCam.shake = 0');
  ev("carImpulse({ kind: 'car', type: 'car', x: 9, y: 9, v: 3, travelA: 0, yawV: 0 }, { kind: 'car', type: 'car', x: 9.5, y: 9, ex: 9.5, ey: 9, hx: 1, hy: 0, v: 0, travelA: 0, yawV: 0 }, 9, 9, 1, 0, 1, 0)");
  assert.equal(json(ev, 'carCam.shake'), 0);
});

test('V at the wheel: behind it, the driver\'s seat, the bumper and round again; in a cab only the first two', () => {
  const { ev } = loadCity(); setup(ev);
  ev("me = { kind: 'car', type: 'car', x: 0, y: 0, v: 0 }; mode = 'drive'; freecam = null; third = true; bumper = false");
  const views = json(ev, '[carView(), (cycleCarView(), carView()), (cycleCarView(), carView()), (cycleCarView(), carView())]');
  assert.deepEqual(views, ['chase', 'cabin', 'bumper', 'chase']);
  ev("mode = 'taxi'; third = true; bumper = false");
  assert.deepEqual(json(ev, '[(cycleCarView(), carView()), (cycleCarView(), carView())]'), ['cabin', 'chase']);
  // the bumper cam sits at the front of the car, not in the middle
  ev("mode = 'drive'; third = false; bumper = true; me.x = 10; me.y = 10");
  const [bx, by] = json(ev, 'bumperCamSpot(me, 0)'), hl = json(ev, 'carFootprint(me)[0]');
  assert.ok(Math.abs(bx - 10 - hl * 0.96) < 1e-9 && Math.abs(by - 10) < 1e-9, `at the bumper: ${bx}, ${by}`);
  assert.equal(json(ev, 'bumperCamOn()'), true);
  ev("mode = 'walk'");
  assert.equal(json(ev, 'bumperCamOn()'), false, 'out of the car: no bumper cam');
});
