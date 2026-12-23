'use strict';
// The tow truck job (city/tow-job.js, tow-ui.js; DRIVING_PLAN.md tier 5) in the built city: E at an AUTO REPAIR on
// foot takes the truck out; a call comes in; backed up to it and stopped, E hooks it; it follows on the hitch as a
// trailer, never into a wall (the truck's held instead) and never into the truck; stopped at the yard, E drops it off
// and pays; your own wreck comes back mended; out of the truck the shift ends.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('tow truck: take it out at a garage, hook a breakdown, tow it as a trailer, drop it at the yard for pay; your own wreck mended', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 640 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; tod = 13; money = 100;
      const dt = 1 / 30, step = (n, keys = {}) => { for (const k in K) K[k] = 0; Object.assign(K, keys); for (let i = 0; i < n; i++) { T += dt; drive(dt); stepTraffic(dt, T, true); stepTowJob(dt); px = me.x; py = me.y; } for (const k in K) K[k] = 0; };
      const d = doors.find(d => d.sh && d.sh.word === 'AUTO REPAIR');
      for (let k = cars.length; k--;) if (Math.hypot(rel(cars[k].x - d.x), rel(cars[k].y - d.y)) < 3) cars.splice(k, 1); // (a car passing the door would be what E takes)
      mode = 'walk'; px = d.x; py = d.y; lookHit = null; // (not facing the door: that's E to go in)
      // your car parked at the door: E gets you into it, not the tow truck
      const own = spawnOwnedCar('car_sedan', d.x - d.nx * 0.3, d.y - d.ny * 0.3, 1, 0, true);
      const out = { ownPrompt: promptText() };
      interact(); out.intoOwn = me === own && mode === 'drive' && !tow;
      me = null; own.player = false; mode = 'walk'; cars.splice(cars.indexOf(own), 1); owned.cars.length = 0; px = d.x; py = d.y; lookHit = null;
      out.prompt = promptText();
      out.started = interact() === undefined && !!tow;
      const t = tow.truck;
      out.truck = { mode, me: me === t, kind: t.type, yellow: t.body === YEL, clear: carBodyClear(t.x, t.y, t.hx, t.hy) };
      // a call, in a few seconds
      step(90);
      const call = tow.call, c = call.car;
      out.call = { kind: call.kind, d: Math.hypot(rel(c.x - t.x), rel(c.y - t.y)), smoking: c.dmg >= DMG_SMOKE, parked: c.parked, target: towTarget()?.what };
      // far off, it isn't cleared away as a parked car would be
      step(30);
      out.kept = cars.includes(c);
      // up to it: the truck put a little way ahead of its nose, facing away; then backed up onto it
      t.hx = c.hx; t.hy = c.hy; t.x = t.ex = worldCoord(c.x + c.hx * 0.95); t.y = t.ey = worldCoord(c.y + c.hy * 0.95);
      a = Math.atan2(t.hy, t.hx); t.travelA = a; t.v = 0; px = t.x; py = t.y; tow.last = null;
      out.far = towUse(); // (too far to hook)
      let backed = 0; while (!towEndNear(c) && backed++ < 90) step(1, { KeyS: 1 });
      for (let k = 0; k < 60 && me.v < -0.02; k++) step(1, { KeyW: 1 }); // (and stopped)
      step(5);
      out.near = { prompt: promptText(), frames: backed };
      out.hooked = towUse();
      { const g = roadGroundHeight(c.x, c.y), f = vehicleGroundFrame(vehicleDims(c), c.x, c.y, c.hx, c.hy, towLiftSample(c)), flat = vehicleGroundFrame(vehicleDims(c), c.x, c.y, c.hx, c.hy);
        out.lifted = { towed: c.towed === t, up: f.z - g, nose: f.f[2] * tow.hooked.end, flat: flat.f[2], tilted: f.tilted }; } // (drawn: the hooked end up, the other on the road)
      // off down the street: it follows, the same distance behind, never into anything or the truck
      const start = [t.x, t.y];
      // (on the hitch: the towed car's middle stays its own half length from the hitch point, however the two are bent)
      const onHitch = () => { const [qx, qy] = towHitch(t); return Math.hypot(rel(c.x - qx), rel(c.y - qy)) - carFootprint(c)[0]; };
      let worst = 0, overlap = 0, maxV = 0;
      for (let i = 0; i < 150; i++) {
        step(1, { KeyW: 1, ...(i > 60 && i < 90 ? { KeyD: 1 } : {}) });
        worst = Math.max(worst, Math.abs(onHitch()));
        if (!carBodyClear(c.x, c.y, c.hx, c.hy)) overlap++;
        maxV = Math.max(maxV, Math.abs(t.v));
      }
      out.follow = { moved: Math.hypot(rel(t.x - start[0]), rel(t.y - start[1])), worst, overlap, maxV };
      step(60, { KeyS: 1, KeyW: 0 }); step(30);
      // to the yard (put there), stopped: dropped off and paid
      const before = money, from = tow.hooked.from;
      t.x = t.ex = tow.yard[0]; t.y = t.ey = tow.yard[1]; t.v = 0; px = t.x; py = t.y; tow.last = null; tow.hooked.axle = [worldCoord(t.x - t.hx * 0.7), worldCoord(t.y - t.hy * 0.7)];
      stepTowJob(dt);
      out.yardPrompt = promptText();
      out.delivered = towUse();
      out.pay = { got: money - before, want: Math.round(TOW.pay + TOW.perUnit * Math.hypot(rel(tow.yard[0] - from[0]), rel(tow.yard[1] - from[1]))), gone: !cars.includes(c), calls: tow.calls };
      // your own car, a wreck out there: the next call; towed in, it's mended and left at the yard
      const mine = spawnOwnedCar('car_sedan', worldCoord(t.x + 20), t.y, 1, 0, true); mine.wrecked = true; mine.dmg = 100; mine.parked = true;
      tow.call = null; tow.next = 0; step(1);
      out.yours = tow.call?.kind;
      // (hooked by hand: put behind the truck)
      mine.x = mine.ex = worldCoord(t.x - t.hx * 0.54); mine.y = mine.ey = worldCoord(t.y - t.hy * 0.54); mine.hx = t.hx; mine.hy = t.hy; t.v = 0;
      out.hookedMine = towUse(); stepTowJob(dt);
      out.deliveredMine = towUse();
      out.mended = { wrecked: mine.wrecked, dmg: mine.dmg, still: cars.includes(mine) && owned.cars.includes(mine) };
      // out of the truck: the shift's over
      leaveCar();
      out.ended = tow === null;
      return out;
    });
    assert.equal(r.prompt, 'AUTO REPAIR   E: tow truck work');
    assert.doesNotMatch(r.ownPrompt, /tow truck/, `your car at the door comes first: ${r.ownPrompt}`); assert.ok(r.intoOwn, 'E gets you into it');
    assert.equal(r.started, true);
    assert.deepEqual(r.truck, { mode: 'drive', me: true, kind: 'pickup', yellow: true, clear: true });
    assert.ok(r.call.d >= 12 && r.call.d <= 40, `the call ${r.call.d} units off`);
    assert.equal(r.call.kind, 'breakdown'); assert.equal(r.call.smoking, true); assert.equal(r.call.target, 'TOW CALL');
    assert.equal(r.kept, true, 'the call is not cleared away');
    assert.equal(r.far, false);
    assert.equal(r.near.prompt, 'E: hook it up', `backed up ${r.near.frames} frames`);
    assert.equal(r.hooked, true); assert.equal(r.lifted.towed, true);
    assert.ok(r.lifted.tilted && r.lifted.nose > 0.05 && Math.abs(r.lifted.flat) < 0.01, `drawn with the hooked end up (${JSON.stringify(r.lifted)})`);
    assert.ok(Math.abs(r.lifted.up - 0.025) < 0.005, 'its middle half way up the lift');
    assert.ok(r.follow.moved > 1, `towed it ${r.follow.moved}`);
    assert.ok(r.follow.worst < 1e-4, `it stays on the hitch: ${r.follow.worst}`);
    assert.equal(r.follow.overlap, 0, 'never into anything');
    assert.ok(r.follow.maxV <= 1.6 + 1e-9, `slower with it on: ${r.follow.maxV}`);
    assert.equal(r.yardPrompt, 'E: drop it off');
    assert.equal(r.delivered, true);
    assert.equal(r.pay.got, r.pay.want); assert.ok(r.pay.got > 60); assert.equal(r.pay.gone, true); assert.equal(r.pay.calls, 1);
    assert.equal(r.yours, 'yours');
    assert.equal(r.hookedMine, true); assert.equal(r.deliveredMine, true);
    assert.deepEqual(r.mended, { wrecked: false, dmg: 0, still: true });
    assert.equal(r.ended, true);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('towing into a wall: the truck is held, the towed car never goes into it', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; tod = 13;
      const d = doors.find(d => d.sh && d.sh.word === 'AUTO REPAIR');
      mode = 'walk'; px = d.x; py = d.y; lookHit = null; towDoorUse();
      const t = tow.truck, dt = 1 / 30;
      // a car on the hook, backed straight at the sidewalk across the street (turned to face across it)
      t.hx = -t.hy || 0; t.hy = t.hx ? 0 : 1; if (!carBodyClear(t.x, t.y, t.hx, t.hy)) { t.hx = 0; t.hy = 1; }
      a = Math.atan2(t.hy, t.hx); t.travelA = a;
      const c = addCar({ type: 'car', x: worldCoord(t.x - t.hx * 0.54), y: worldCoord(t.y - t.hy * 0.54), hx: t.hx, hy: t.hy, body: RED, parked: true });
      tow.call = { car: c, kind: 'breakdown', x: c.x, y: c.y }; c.towCall = true;
      const hooked = towUse();
      let bad = 0, moved = 0; const y0 = [t.x, t.y];
      for (const k in K) K[k] = 0; K.KeyS = 1;
      for (let i = 0; i < 150; i++) { T += dt; drive(dt); stepTraffic(dt, T, true); stepTowJob(dt); px = t.x; py = t.y; if (!carBodyClear(c.x, c.y, c.hx, c.hy)) bad++; }
      K.KeyS = 0; moved = Math.hypot(rel(t.x - y0[0]), rel(t.y - y0[1]));
      // and it can still be driven away from there
      K.KeyW = 1; const x1 = [t.x, t.y];
      for (let i = 0; i < 60; i++) { T += dt; drive(dt); stepTraffic(dt, T, true); stepTowJob(dt); px = t.x; py = t.y; }
      K.KeyW = 0;
      return { hooked, bad, moved, away: Math.hypot(rel(t.x - x1[0]), rel(t.y - x1[1])) };
    });
    assert.equal(r.hooked, true);
    assert.equal(r.bad, 0, 'the towed car never went into anything');
    assert.ok(r.moved < 2.5, `held short of the wall: ${r.moved}`);
    assert.ok(r.away > 0.3, `and pulled away again: ${r.away}`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('the towed car swinging into another shoves it out of the way; the truck isn\'t stopped dead', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; tod = 13;
      const d = doors.find(d => d.sh && d.sh.word === 'AUTO REPAIR');
      mode = 'walk'; px = d.x; py = d.y; lookHit = null; towDoorUse();
      const t = tow.truck, dt = 1 / 30;
      a = Math.atan2(t.hy, t.hx); t.travelA = a;
      const c = addCar({ type: 'car', x: worldCoord(t.x - t.hx * 0.54), y: worldCoord(t.y - t.hy * 0.54), hx: t.hx, hy: t.hy, body: RED, parked: true });
      tow.call = { car: c, kind: 'breakdown', x: c.x, y: c.y }; c.towCall = true;
      const hooked = towUse();
      for (const o of cars) if (o !== t && o !== c && Math.hypot(rel(o.x - t.x), rel(o.y - t.y)) < 4) { o.x = o.ex = mod(o.x + 60, N); }
      // the towed car, as the truck moves off, about to swing into a car parked just beside where it'll go
      const way = towFollow(true), side = [-t.hy, t.hx];
      const o = addCar({ type: 'hatch', x: worldCoord(c.x + side[0] * 0.2), y: worldCoord(c.y + side[1] * 0.2), hx: t.hx, hy: t.hy, body: BLUE, parked: true });
      const o0 = [o.x, o.y];
      t.v = 0.5; t.travelA = a;
      const shoved = towFollow(true), clear0 = way === true;
      const res = towShove(shoved);
      return { hooked, clear0, hitCar: shoved && shoved.car === o, res, loose: !!o.loose, moved: Math.hypot(rel(o.x - o0[0]), rel(o.y - o0[1])), v: t.v,
        apart: !carContact(c, o, c.x, c.y, c.hx, c.hy), cv: c.v, after: towFollow(true) === true || (towFollow(true) && towFollow(true).car !== o) };
    });
    assert.equal(r.hooked, true);
    assert.equal(r.clear0, true);
    assert.equal(r.hitCar, true, 'swinging into the parked car');
    assert.equal(r.res, true, 'shoved');
    assert.equal(r.loose, true);
    assert.ok(r.moved > 0.01, `pushed out of the way: ${r.moved}`);
    assert.ok(r.v > 0 && r.v < 0.5, `the truck slowed, not stopped: ${r.v}`);
    assert.equal(r.cv, 0);
    assert.equal(r.after, true, 'no longer in the way');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
