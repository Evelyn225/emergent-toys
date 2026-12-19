'use strict';
// Car-on-car collisions (city/vehicle-physics.js carImpulse, DRIVING_PLAN.md #4) through the real drive loop.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('crashing into cars: never stuck inside one, a side hit spins it, a shunted car rejoins its own lane', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      const [rx, ry] = citySourcePoint(41, 73);
      if (isWater(rx, ry)) throw new Error('Driving fixture must start on dry land');
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; mode = 'drive';
      for (let y = ry - 6; y < ry + 10; y++) for (let x = rx - 6; x < rx + 14; x++) map[idx(x, y)] = 0;
      lampsB.forEach(b => b.length = 0); solidsB.forEach(b => b.length = 0);
      const keys = held => { for (const k of Object.keys(K)) K[k] = false; Object.assign(K, held); };
      const player = (x, y, ang, v, type = 'car') => { me = addCar({ kind: 'car', type, x, y, hx: Math.cos(ang), hy: Math.sin(ang), player: true, v, travelA: ang }); a = ang; px = me.x; py = me.y; return me; };
      const out = {};
      // 1: wedged into a parked car (the way a crash used to leave you): you can drive out of it
      out.wedged = [[.1, .15, [0, 1]], [.2, .05, [1, 0]]].map(([dx, dy, [hx, hy]]) => {
        cars.length = 0; keys({}); player(rx, ry, 0, 0);
        const o = addCar({ kind: 'car', type: 'car', x: rx + dx, y: ry + dy, hx, hy, parked: true, v: 0 });
        const overlapped = !!carContact(me, o);
        keys({ KeyW: true }); for (let i = 0; i < 40; i++) { T += .05; drive(.05); }
        return { overlapped, moved: Math.hypot(me.x - rx, me.y - ry), inside: !!carContact(me, o) };
      });
      // 2: T-bone a parked car near its tail
      cars.length = 0; keys({}); player(rx, ry, Math.PI / 2, 1.6);
      const o = addCar({ kind: 'car', type: 'car', x: rx + .17, y: ry + 1.2, hx: 1, hy: 0, parked: true, v: 0 });
      let maxYaw = 0, overlaps = 0;
      for (let i = 0; i < 80; i++) { T += .05; drive(.05); stepTraffic(.05, T); maxYaw = Math.max(maxYaw, Math.abs(o.yawV || 0)); overlaps += !carBodyClear(o.x, o.y, o.hx, o.hy, ...carFootprint(o)) || !!carContact(me, o); }
      out.tbone = { maxYaw, turned: Math.abs(Math.atan2(o.hy, o.hx)), moved: Math.hypot(o.x - rx - .17, o.y - ry - 1.2), overlaps, dented: (o.dmg || 0) > 0 };
      // 3: shunt a traffic car from behind: knocked loose, it stops, then drives on the way it was going
      cars.length = 0; keys({}); player(rx - 1, ry + .6, 0, 2);
      const t = addCar({ kind: 'car', type: 'car', x: rx + .2, y: ry + .66, hx: 1, hy: 0, v: .6 });
      let loose = false, rejoined = false;
      for (let i = 0; i < 300; i++) { keys(i < 25 ? { KeyW: true } : { KeyS: true }); T += .05; drive(.05); stepTraffic(.05, T); loose ||= !!t.loose; if (loose && !t.loose && !t.parked && !t.merging && !t.stranded) rejoined = true; }
      out.shunt = { loose, rejoined, hx: t.hx, finite: Number.isFinite(t.x + t.y + t.v) };
      return out;
    });
    for (const w of r.wedged) {
      assert.ok(w.overlapped, `the fixture starts wedged: ${JSON.stringify(w)}`);
      assert.ok(w.moved > .5 && !w.inside, `drives out of the car it was wedged in: ${JSON.stringify(w)}`);
    }
    assert.ok(r.tbone.maxYaw > 1 && r.tbone.turned > .3, `the parked car spins: ${JSON.stringify(r.tbone)}`);
    assert.ok(r.tbone.moved > .03 && r.tbone.dented, `and is shoved and dented: ${JSON.stringify(r.tbone)}`);
    assert.equal(r.tbone.overlaps, 0, 'no car ends up inside another or a wall');
    assert.ok(r.shunt.loose && r.shunt.rejoined && r.shunt.finite, `knocked loose, then back in traffic: ${JSON.stringify(r.shunt)}`);
    assert.ok(r.shunt.hx > .5, `still going its own way: ${JSON.stringify(r.shunt)}`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('bail out of a moving car and it rolls on empty, past you, till it stops, hits a wall or knocks someone down', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      const [rx, ry] = citySourcePoint(41, 73), walker = people.find(q => !q.hidden && !q.down);
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0;
      for (let y = ry - 4; y < ry + 5; y++) for (let x = rx - 4; x < rx + 14; x++) map[idx(x, y)] = 0;
      lampsB.forEach(b => b.length = 0); solidsB.forEach(b => b.length = 0);
      const bail = (v, step = c => { T += .05; stepTraffic(.05, T); }) => {
        cars.length = 0; for (const k of Object.keys(K)) K[k] = false; mode = 'drive';
        const c = me = addCar({ kind: 'car', type: 'car', x: rx, y: ry, hx: 1, hy: 0, player: true, v, travelA: 0, mine: true }); a = 0; px = c.x; py = c.y;
        leaveCar(); const out = { exitAhead: px - rx > .05, rolling: !!c.loose };
        let t = 0; for (; t < 20 && c.loose; t += .05) step(c);
        return { ...out, went: c.x - rx, t, parked: c.parked && !c.loose && c.v === 0, inWall: !carBodyClear(c.x, c.y, c.hx, c.hy, ...carFootprint(c)), c };
      };
      const fast = bail(2.3), still = bail(0);
      for (let y = ry - 4; y < ry + 5; y++) map[idx(rx + 3, y)] = 1;
      const wall = bail(2.3);
      for (let y = ry - 4; y < ry + 5; y++) map[idx(rx + 3, y)] = 0;
      people.push(Object.assign(structuredClone(walker), { x: rx + 2, y: ry, down: null, hidden: false }));
      const knock = bail(1.5, c => { T += .05; stepLooseCar(c, .05); }), down = !!people[0].down;
      // a slow roll: you can jump back in, and it's yours to drive again
      const back = bail(0.5, () => {}); mode = 'walk'; px = back.c.x; py = back.c.y + .25; interact();
      const strip = ({ c, ...rest }) => rest;
      return { fast: strip(fast), still: strip(still), wall: strip(wall), knock: strip(knock), down, back: { mode, loose: !!back.c.loose, player: !!back.c.player } };
    });
    assert.ok(r.fast.rolling && !r.fast.exitAhead, `out beside it, and it rolls on: ${JSON.stringify(r.fast)}`);
    assert.ok(r.fast.went > 2.5 && r.fast.went < 8 && r.fast.parked && r.fast.t < 12, `rolls 25-80 m and comes to rest: ${JSON.stringify(r.fast)}`);
    assert.ok(!r.still.rolling && r.still.went === 0 && r.still.parked, `stopped, it stays put: ${JSON.stringify(r.still)}`);
    assert.ok(r.wall.went < 2.8 && r.wall.parked && !r.wall.inWall, `stopped by the wall, not through it: ${JSON.stringify(r.wall)}`);
    assert.ok(r.down, 'somebody in its path is knocked down');
    assert.deepEqual(r.back, { mode: 'drive', loose: false, player: true });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
