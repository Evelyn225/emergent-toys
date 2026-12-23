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
      for (let i = 0; i < 80; i++) { T += .05; drive(.05); stepTraffic(.05, T); maxYaw = Math.max(maxYaw, Math.abs(o.yawV || 0)); overlaps += !carBodyClear(o.x, o.y, o.hx, o.hy, ...carFootprint(o)) || (carContact(me, o)?.depth || 0) > 1e-4; } // (a touch of a few micrometres, two cars at rest against each other, is no overlap)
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
      people.push(Object.assign(structuredClone({ ...walker, path: [] }), { // (no path: one that crosses a road has the lights in it, a function, and can't be cloned)
        x: rx + 2, y: ry, down: null, hidden: false }));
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

test('traffic never drives into a wreck or a car you left across its lane: it goes round or waits, and you can always drive off', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0;
      let l; do l = randomLane(); while (!l || l.hy !== 0 || !carBodyClear(l.x + l.hx * 3, l.y, l.hx, 0) || !carBodyClear(l.x + l.hx * 6, l.y, l.hx, 0));
      const dt = 1 / 30, wrecks = [], mine = [];
      const lane = () => { const t = addCar({ type: 'car', x: l.x, y: l.y, hx: l.hx, hy: l.hy, body: BLUE }); t.v = 1.2; t.left = 99; t.nh = [l.hx, 0]; return t; };
      // a burnt-out car part across the lane, at an angle: traffic must neither enter it nor sit forever behind it
      for (const [off, ang] of [[-0.3, 0], [-0.15, 0.6], [0, 0.6], [0.15, 1.57], [0.3, 0]]) {
        cars.length = 0; me = null; mode = 'walk'; px = l.x; py = l.y - 3;
        const w = addCar({ type: 'car', x: l.x + l.hx * 3, y: l.y + off, hx: Math.cos(ang) * l.hx, hy: Math.sin(ang), body: RED });
        w.wrecked = true; w.dmg = 100; w.parked = true;
        const t = lane();
        let over = 0;
        for (let i = 0; i < 900; i++) { T += dt; stepTraffic(dt, T, true); const h = carContact(t, w); if (h) over = Math.max(over, h.depth); }
        wrecks.push({ off, ang, over, past: (t.ex - w.ex) * l.hx });
      }
      // a wreck that was knocked loose and rolled to a stop stays a wreck (it used to rejoin traffic as a driven car)
      cars.length = 0;
      const loose = addCar({ type: 'car', x: l.x + l.hx * 3, y: l.y, hx: l.hx, hy: 0, body: RED });
      loose.wrecked = true; loose.dmg = 100; knockLoose(loose); loose.v = 0.3;
      for (let i = 0; i < 300; i++) { T += dt; stepTraffic(dt, T, true); }
      const rested = { loose: !!loose.loose, parked: !!loose.parked };
      // your car stopped half across the lane: traffic waits or passes but never noses into you, and you can reverse out
      for (const [off, ang] of [[-0.2, 0], [0, 0.5], [0.2, 1.2]]) {
        cars.length = 0;
        const c = spawnOwnedCar('car_sedan', l.x + l.hx * 3, l.y + off, Math.cos(ang) * l.hx, Math.sin(ang), true);
        me = c; c.player = true; mode = 'drive'; px = c.x; py = c.y; a = Math.atan2(c.hy, c.hx); c.travelA = a;
        const t = lane();
        let over = 0;
        for (let i = 0; i < 300; i++) { T += dt; for (const k in K) K[k] = 0; drive(dt); stepTraffic(dt, T, true); const h = carContact(t, c); if (h) over = Math.max(over, h.depth); }
        K.KeyS = 1; const x0 = c.x, y0 = c.y;
        for (let i = 0; i < 45; i++) { T += dt; drive(dt); stepTraffic(dt, T, true); }
        K.KeyS = 0;
        mine.push({ off, ang, over, away: Math.hypot(rel(c.x - x0), rel(c.y - y0)) });
      }
      return { wrecks, rested, mine };
    });
    for (const w of r.wrecks) {
      assert.ok(w.over < 0.01, `traffic drove into a wreck at ${w.off}/${w.ang}: ${w.over.toFixed(3)} deep`);
      assert.ok(w.past > 2, `traffic stuck at a wreck at ${w.off}/${w.ang}: ${w.past.toFixed(2)} past it`);
    }
    assert.deepEqual(r.rested, { loose: false, parked: true });
    for (const m of r.mine) {
      assert.ok(m.over < 0.01, `traffic drove into your car at ${m.off}/${m.ang}: ${m.over.toFixed(3)} deep`);
      assert.ok(m.away > 0.1, `couldn't reverse out at ${m.off}/${m.ang}: ${m.away.toFixed(2)}`);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('a parked car or a roadblock cruiser: a coasting bump leaves it; throttle from a standstill against it shoves it along, sideways too', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0;
      let l; do l = randomLane(); while (!l || l.hy !== 0 || ![1, 2, 3, 4].every(k => carBodyClear(l.x + l.hx * k, l.y, l.hx, 0)));
      const dt = 1 / 60, out = {};
      const scene = (kind) => {
        cars.length = 0;
        const c = spawnOwnedCar('car_sedan', l.x, l.y, l.hx, 0, true);
        me = c; c.player = true; mode = 'drive'; px = c.x; py = c.y; a = Math.atan2(0, l.hx); c.travelA = a;
        const o = addCar({ type: 'car', x: l.x, y: l.y, hx: 0, hy: 1, body: RED, ...(kind === 'cop' ? { kind: 'police', patrol: true, roadblock: true } : {}) });
        o.x = o.ex = worldCoord(l.x + l.hx * (carFootprint(c)[0] + carFootprint(o)[1] + 0.01)); o.parked = true; o.v = 0; // (just touching: no run-up)
        return [c, o, o.x];
      };
      // coasting into it at a walking pace: it doesn't budge
      { const [c, o, x0] = scene('car'); c.x = c.ex = worldCoord(c.x - l.hx * 0.1); c.v = 0.2; for (let k = 0; k < 60; k++) { T += dt; for (const q in K) K[q] = 0; drive(dt); stepTraffic(dt, T, true); } out.bump = Math.abs(rel(o.x - x0)); }
      // on the throttle from a standstill against it, a parked car and a roadblock's cruiser
      for (const kind of ['car', 'cop']) {
        const [c, o, x0] = scene(kind);
        for (let k = 0; k < 180; k++) { T += dt; for (const q in K) K[q] = 0; K.KeyW = 1; drive(dt); stepTraffic(dt, T, true); }
        out[kind] = { moved: rel(o.x - x0) * l.hx, v: c.v, overlap: carContact(c, o)?.depth || 0, dmg: c.dmg || 0 };
      }
      K.KeyW = 0;
      return out;
    });
    assert.ok(r.bump < 0.005, `a coasting bump moved it ${r.bump}`);
    for (const k of ['car', 'cop']) {
      assert.ok(r[k].moved > 0.3 && r[k].v < 1.2, `${k}: shoved ${r[k].moved.toFixed(2)}, and slowly: ${r[k].v.toFixed(2)}`);
      assert.ok(r[k].overlap < 0.01 && r[k].dmg === 0, `${k}: ${JSON.stringify(r[k])}`);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('a car put down with its nose in something solid: it can back out, but not drive in deeper', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0;
      const out = [];
      for (let n = 0; out.length < 4 && n < 400; n++) {
        const l = randomLane(); if (!l || l.hy !== 0 || !carBodyClear(l.x, l.y, 0, 1) || !carBodyClear(l.x, l.y, 0, -1)) continue;
        const dir = n & 1 ? 1 : -1; // (nose toward the sidewalk on one side or the other)
        let y = l.y; while (Math.abs(y - l.y) < 3 && carBodyClear(l.x, y + dir * 0.02, 0, dir)) y += dir * 0.02;
        if (Math.abs(y - l.y) >= 3) continue;
        y += dir * 0.07; // (its nose 0.7 m into it)
        if (carBodyClear(l.x, y, 0, dir) || carClearScale(l.x, y, 0, dir) === 0) continue;
        if (carBodyClear(l.x, y, 0, dir, 0.24, 0.055)) continue; // (in front of the middle of the nose: a post only grazing a front corner lets it drive on past)
        const run = keys => {
          cars.length = 0;
          const c = spawnOwnedCar('car_sedan', l.x, y, 0, dir, true);
          c.x = c.ex = l.x; c.y = c.ey = y; c.hx = 0; c.hy = dir;
          me = c; c.player = true; mode = 'drive'; px = c.x; py = c.y; a = Math.atan2(dir, 0); c.travelA = a; c.v = 0;
          const s0 = carClearScale(c.x, c.y, c.hx, c.hy);
          for (const k in K) K[k] = 0; Object.assign(K, keys);
          for (let i = 0; i < 45; i++) { T += 1 / 30; drive(1 / 30); px = c.x; py = c.y; }
          for (const k in K) K[k] = 0;
          return { moved: (c.y - y) * dir, s0, s1: carClearScale(c.x, c.y, c.hx, c.hy), clear: carBodyClear(c.x, c.y, c.hx, c.hy) };
        };
        out.push({ at: [l.x, y, dir], back: run({ KeyS: 1 }), fwd: run({ KeyW: 1 }) });
      }
      return out;
    });
    assert.equal(r.length, 4, 'found the places');
    for (const p of r) {
      assert.ok(p.back.moved < -0.1 && p.back.clear, `backed out at ${p.at}: ${JSON.stringify(p.back)}`);
      assert.ok(p.fwd.moved < 0.08 && p.fwd.s1 >= p.fwd.s0, `not further in at ${p.at}: ${JSON.stringify(p.fwd)}`);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('into a wall at an angle: a corner catches and the car is swung round along it, still moving; square on, no spin', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0;
      settings.driveAssist = 1; // (the wall's kick with the aids on, as tuned; off, hands off the wheel, the swing carries on round)
      // an east-west lane with a wall 0.8-2.5 units to its +y side, clear along it
      const wallAt = l => { for (let d = 0.2; d < 2.5; d += 0.05) if (!carBodyClear(l.x, l.y + d, 1, 0)) return d; return 0; };
      // the same lane every run (a seeded draw): picked at random, now and then it was one where the wall has a corner
      // or a doorway the car bounced straight back off, and the test failed on main too
      let l, n = 0, seed = 12345;
      const rnd = Math.random; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      do l = randomLane(); while (n++ < 5000 && !(l && l.hy === 0 && carBodyClear(l.x, l.y, 1, 0) && wallAt(l) > 0.8 && [1, 2, 3].every(s => carBodyClear(l.x + s, l.y, 1, 0) && wallAt({ x: l.x + s, y: l.y }) > 0.8)));
      Math.random = rnd;
      const run = (deg, v) => {
        cars.length = 0;
        const t = deg * Math.PI / 180, c = spawnOwnedCar('car_sedan', l.x, l.y, Math.cos(t), Math.sin(t), true);
        c.x = c.ex = l.x; c.y = c.ey = l.y; c.hx = Math.cos(t); c.hy = Math.sin(t);
        me = c; c.player = true; mode = 'drive'; px = c.x; py = c.y; a = t; c.travelA = a; c.v = v;
        for (const k in K) K[k] = 0;
        let maxYaw = 0, bad = 0;
        for (let i = 0; i < 60 && mode === 'drive'; i++) { T += 1 / 30; drive(1 / 30); if (mode === 'drive') { px = c.x; py = c.y; } maxYaw = Math.max(maxYaw, Math.abs(c.yawV || 0)); if (!carBodyClear(c.x, c.y, c.hx, c.hy)) bad++; }
        // (the car's own heading: square on at speed you can go through the windscreen, car-eject.js, and look away)
        return { turned: (mod(Math.atan2(c.hy, c.hx) - t + Math.PI, TAU) - Math.PI) * 180 / Math.PI, v: c.v, maxYaw, bad };
      };
      return { found: n < 5000, glance: run(45, 2.5), fast: run(45, 3.2), square: run(90, 2.5) };
    });
    assert.ok(r.found, 'found a wall beside a lane');
    for (const k of ['glance', 'fast']) {
      const g = r[k];
      assert.ok(g.turned < -30 && g.turned > -60, `${k}: swung round toward along the wall (${g.turned.toFixed(0)} degrees)`);
      assert.ok(g.v > 0.5, `${k}: still going (${g.v.toFixed(2)})`);
      assert.ok(g.maxYaw > 2, `${k}: a real spin off it (${g.maxYaw.toFixed(2)} rad/s)`);
      assert.equal(g.bad, 0);
    }
    assert.ok(Math.abs(r.square.turned) < 1 && r.square.maxYaw < 0.05, `square on: no spin (${JSON.stringify(r.square)})`);
    assert.ok(r.square.v <= 0.05, 'and stopped');
    assert.equal(r.square.bad, 0);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('a roadblock: at speed you slam through it, in your seat, and its cruiser spins off your nose; a head-on with an oncoming car still throws you out', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); const dt = 1 / 60;
      let l; do l = randomLane(); while (!l || l.hy !== 0 || ![...Array(60)].every((_, k) => carBodyClear(worldCoord(l.x + l.hx * k * .25), l.y, l.hx, 0)));
      const mid = Math.floor(l.y / 8) * 8 + 1, bx = worldCoord(l.x + l.hx * 3);
      const run = (v, type, others) => {
        cars.length = people.length = footCops.length = 0; clearWanted(); body.down = null; room = null; needs.health = 100;
        const c = addCar({ type, x: l.x, y: mid, hx: l.hx, hy: 0, body: GREEN }); c.player = c.mine = true; me = c; mode = 'drive'; px = c.x; py = c.y; a = Math.atan2(0, l.hx); c.travelA = a; c.v = v;
        const o = others(); let low = v, past = null, hit = false;
        for (let t = 0; t < 4 && mode === 'drive'; t += dt) { T += dt; for (const q in K) K[q] = 0; K.KeyW = 1; drive(dt); stepTraffic(dt, T, true); hit ||= o.some(q => q.loose); if (hit) low = Math.min(low, c.v); if (past == null && rel(c.x - bx) * l.hx > .7) past = t; }
        return { mode, down: !!body.down, low, past, off: near(c.x, c.y, o.at(-1).x, o.at(-1).y) };
      };
      const block = () => [-1, 1, 0].map(k => Object.assign(addCar({ kind: 'police', type: 'car', x: bx, y: mid + k * ROADBLOCK_SPACING, hx: 0, hy: 1, body: BLUE }), { patrol: true, extra: true, parked: true, roadblock: true, v: 0 }));
      const oncoming = () => [Object.assign(addCar({ type: 'car', x: worldCoord(l.x + l.hx * .8), y: mid, hx: -l.hx, hy: 0, body: RED }), { v: 2.3, loose: true, travelA: Math.atan2(0, -l.hx) })];
      return { slam: ['car', 'hatch', 'van'].map(type => run(2.3, type, block)), headOn: run(2.3, 'car', oncoming) };
    });
    for (const s of r.slam) { assert.equal(s.mode, 'drive', JSON.stringify(r)); assert.ok(s.past != null && s.past < 3, `through it: ${JSON.stringify(s)}`); assert.ok(s.low > .8, `never stopped: ${JSON.stringify(s)}`); assert.ok(s.off > 1, `not stuck on the nose: ${JSON.stringify(s)}`); }
    assert.deepEqual([r.headOn.mode, r.headOn.down], ['walk', true], JSON.stringify(r.headOn));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
