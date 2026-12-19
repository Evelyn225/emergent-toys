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
