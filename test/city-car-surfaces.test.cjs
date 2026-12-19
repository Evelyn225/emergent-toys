'use strict';
// What the wheels are on (city/vehicle-physics.js wheelSurface / carSurface, DRIVING_PLAN.md #9): grass, gravel and
// sand off the road, wet paint, puddles at speed, black ice on frosty days, and the oil a smashed car leaks
// (city/damage.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const json = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

// spotFor(kind): somewhere a car facing east has all four wheels on that kind of ground. run(x, y, v, ctl, secs,
// stop): a car held at (x, y) driven on the tyre model (it doesn't move: the ground under it stays the same) till
// stop(c) or the time's up.
const setup = ev => ev(`
  var spotFor = (kind, y0 = 0) => { const c = { kind: 'car', type: 'car', v: 1 };
    for (let y = y0; y < N; y += 0.29) for (let x = 0; x < N; x += 0.31) { c.x = x; c.y = y; c.surfK = null; carSurface(c, 0); if (c.surf.every(k => k === kind)) return [x, y]; }
    return null; };
  var run = (x, y, v, ctl, secs, stop = () => false) => { T = 100; const c = { kind: 'car', type: 'car', x, y, v, travelA: 0, yawV: 0 }, H = vehicleStats(c);
    let a = 0, dist = 0, t = 0;
    for (; t < secs - 1e-9; t += .05) { T += .05; a = vehicleStep(c, a, { f: 0, s: 0, hand: false, ...ctl(t), top: 3, H, brake: H.brake, accel: H.accel, traction: roadTraction(x, y) }, .05); dist += Math.abs(c.v) * .05; if (stop(c)) break; }
    return { a, v: c.v, dist, t, surf: c.surf }; };`);

test('off the road: grass and sand are slower to pull away on and to stop on than the road, and hold the car back', () => {
  const { ev } = loadCity(); setup(ev);
  const at = {};
  for (const k of ['road', 'grass', 'gravel', 'sand']) { at[k] = json(ev, `spotFor('${k}')`); assert.ok(at[k], `somewhere with ${k}`); }
  const go = k => json(ev, `run(${at[k]}, 0, () => ({ f: 1 }), 30, c => c.v >= 1.667).t`); // 0 to 60 km/h
  const stop = k => json(ev, `run(${at[k]}, 2, () => ({ f: -1 }), 10, c => c.v <= .01).dist`); // 72 km/h to a stop
  const top = k => json(ev, `run(${at[k]}, 0, () => ({ f: 1 }), 30).v`);
  const road = [go('road'), stop('road'), top('road')];
  for (const k of ['grass', 'gravel', 'sand']) {
    const [g, s, v] = [go(k), stop(k), top(k)];
    assert.ok(g > road[0] * 1.3, `${k}: slower away (${g} s vs ${road[0]})`);
    assert.ok(s > road[1] * 1.2, `${k}: longer to stop (${s} vs ${road[1]})`);
    assert.ok(v < road[2] - 0.2, `${k}: a lower top speed (${v} vs ${road[2]})`);
  }
  assert.ok(go('sand') > go('gravel'), 'sand bogs it down more than gravel');
});

test('the wet: painted lines go slick, and a puddle at speed takes the grip away (aquaplaning)', () => {
  const { ev } = loadCity();
  ev('wet = 1; rain = 0');
  const paint = json(ev, `(() => { for (let y = 3; y < N; y += .011) for (let x = 4.5; x < 5.5; x += .013) if (roadPaintAt(x, y) && !puddleAt(x, y)) return [x, y]; })()`);
  assert.ok(paint, 'a centre line somewhere');
  const [kind, grip] = json(ev, `wheelSurface(${paint}, 1)`);
  assert.equal(kind, 'paint');
  assert.ok(grip < 0.8, `slick: ${grip}`);
  ev('wet = 0');
  assert.deepEqual(json(ev, `wheelSurface(${paint}, 1)`), ['road', 1, 0], 'dry, paint is just road');
  ev('wet = 1');
  const pud = json(ev, `(() => { for (let y = 0; y < N; y += .13) for (let x = 0; x < N; x += .17) if (puddleAt(x, y)) return [x, y]; })()`);
  assert.ok(pud, 'a puddle somewhere');
  const slow = json(ev, `wheelSurface(${pud}, 1)`), fast = json(ev, `wheelSurface(${pud}, 2.5)`);
  assert.equal(slow[0], 'puddle');
  assert.equal(slow[1], 1, 'through it slowly, the tyres clear the water');
  assert.ok(fast[1] < 0.4, `at 90 km/h they ride up on it: ${fast[1]}`);
  assert.ok(fast[2] > slow[2], 'and it drags harder');
});

test('black ice on frosty days, in patches under the el and on the bridge decks; never in the summer', () => {
  const { ev } = loadCity();
  const share = () => json(ev, `(() => { let n = 0, t = 0; for (let x = 150; x < 340; x += .37) { t++; if (blackIceAt(x, EL_Y + 1)) n++; } return n / t; })()`);
  ev('snowCover = 0; snow = 0');
  assert.equal(share(), 0);
  ev('snowCover = .5');
  const s = share();
  assert.ok(s > 0.15 && s < 0.5, `patches, not a sheet: ${s}`);
  const deck = json(ev, `(() => { let n = 0; for (let y = 150; y < 260; y += .37) if (surfaceAt('walk', null, 73, y, true) === 'metal' && blackIceAt(73, y)) n++; return n; })()`);
  assert.ok(deck > 0, 'and on the bridge');
  const ice = json(ev, `(() => { for (let x = 150; x < 340; x += .05) if (blackIceAt(x, EL_Y + 1)) return wheelSurface(x, EL_Y + 1, 1); })()`);
  assert.equal(ice[0], 'ice');
  assert.ok(ice[1] < 0.3);
});

test('a smashed car leaks oil, a pool where it stands and drops behind it moving; oil under one side slews it braking', () => {
  const { ev } = loadCity(); setup(ev);
  const road = json(ev, `spotFor('road')`);
  ev(`T = 100; px = ${road[0]}; py = ${road[1]}; rain = 0; wet = 0; OIL.length = 0;
    var leaker = { kind: 'car', type: 'car', x: ${road[0]}, y: ${road[1]}, hx: 1, hy: 0, v: 0, dmg: DMG_SMOKE + 10 }; cars.push(leaker);`);
  ev('for (let k = 0; k < 100; k++) stepOil(.05)'); // five seconds standing
  const pool = json(ev, 'OIL.map(o => [o.x, o.y, o.r])');
  assert.equal(pool.length, 1, 'one pool');
  assert.ok(pool[0][2] > json(ev, 'LEAK.drop'), 'spreading');
  assert.ok(pool[0][0] > road[0], 'under the engine (the front)');
  ev('leaker.v = 1; for (let k = 0; k < 40; k++) { leaker.x += .05; stepOil(.05); }');
  assert.ok(json(ev, 'OIL.length') > 5, `drops behind it moving: ${json(ev, 'OIL.length')}`);
  ev('leaker.dmg = 0; OIL.length = 0; for (let k = 0; k < 100; k++) stepOil(.05)');
  assert.equal(json(ev, 'OIL.length'), 0, 'a sound car leaks nothing');
  // it fades, faster in the rain
  ev('oilDrip(0, 0); OIL[0].t = OIL[0].life; for (let k = 0; k < 60; k++) stepOil(1)');
  const dry = json(ev, 'OIL[0].t');
  ev('OIL[0].t = OIL[0].life; rain = 1; for (let k = 0; k < 60; k++) stepOil(1)');
  assert.ok(json(ev, 'OIL.length ? OIL[0].t : 0') < dry, 'the rain washes it away sooner');
  ev('rain = 0; OIL.length = 0; cars.splice(cars.indexOf(leaker), 1)');
  // a pool under the right-hand (+) wheels: braking hard, the left ones grip and the car slews left (yaw -)
  const [x, y] = road;
  ev(`for (const u of [-.1, -.05, 0, .05, .1, .15]) { const o = oilDrip(${x} + u, ${y} + .07); o.r = LEAK.pool; }`);
  const braked = json(ev, `run(${x}, ${y}, 2, () => ({ f: -1 }), 0.5)`);
  assert.deepEqual([braked.surf[0], braked.surf[1]], ['road', 'oil'], JSON.stringify(braked.surf));
  assert.ok(braked.a < -0.02, `it slews toward the gripping side: ${braked.a}`);
  ev('OIL.length = 0');
  const clean = json(ev, `run(${x}, ${y}, 2, () => ({ f: -1 }), 0.5)`);
  assert.ok(Math.abs(clean.a) < 1e-6, `straight on clean road: ${clean.a}`);
});
