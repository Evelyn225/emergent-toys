'use strict';
// The drivetrain heard and seen (vehicle-physics.js stepDrivetrain, car-audio.js, DRIVING_PLAN.md #10), through the
// real drive loop and audio tick: the dash's gear and rev counter, the engine note following the revs with each
// kind's sound, a burnout on W and S together (smoke, rubber, the squeal), pops lifting off the sports car high in
// its revs, the manual's Q and Z.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('drivetrain: gear and revs on the dash, the engine note, a burnout, pops, the manual gearbox', async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1170, height: 800 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(async () => {
      audioStart(); await new Promise(res => setTimeout(res, 200));
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; mode = 'drive'; chaseOn = false; pitch = 0;
      wet = rain = snow = snowCover = 0; haze.length = 0; settings.manualGears = false;
      const keys = h => { for (const k of Object.keys(K)) K[k] = false; Object.assign(K, h); };
      const tick = (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { T += dt; drive(dt); stepCarDamage(dt); audioTick(dt); } };
      const probe = { kind: 'car', type: 'sports', v: 1 };
      // a long clear straight east along a street
      let road = null;
      for (let y = 0; y < N && !road; y += 0.29) for (let x = 0; x < N; x += 0.31) {
        if (ROAD[idx(Math.floor(x), Math.floor(y))] !== 2 || isWater(x, y)) continue;
        if ([0, 1, 2, 3, 4, 5, 6, 7, 8].every(u => ROAD[idx(Math.floor(x + u), Math.floor(y))] >= 2 && carSpotClear(probe, x + u, y, 1, 0, 1))) { road = [x, y]; break; }
      }
      const put = (type, v = 0) => { cars.length = 0; me = addCar({ kind: 'car', type, x: road[0], y: road[1], hx: 1, hy: 0, player: true, v, travelA: 0, body: RED }); a = 0; px = me.x; py = me.y; };
      const dash = () => { render(0); const row = (rows - 2) * cols, text = CH.slice(row, row + cols).join(''), at = row + text.trimEnd().length + 2; // (the rev counter: lit cells after the text)
        return { text, lit: Array.from({ length: 10 }, (_, k) => BG[at + k] >> 4).filter(b => b === GREEN || b === YEL || b === RED).length }; };
      const out = { road: !!road };
      // pulling away in the saloon: the note climbs with the revs, drops at each change up
      put('car'); keys({ KeyW: true });
      const notes = [];
      for (let i = 0; i < 60; i++) { tick(1); notes.push([carSnd.at.fire, me.gear]); }
      out.notes = notes; out.sound = carSnd.at.sound; out.dash = dash(); keys({});
      put('police'); tick(2); out.police = carSnd.at.sound;
      put('van'); tick(2); out.van = carSnd.at.sound;
      // a burnout: the sports car, W and S together
      put('sports'); haze.length = 0; const marks0 = tireMarks.length;
      keys({ KeyW: true, KeyS: true }); tick(45);
      out.burn = { burn: me.burn, moved: Math.hypot(me.x - road[0], me.y - road[1]), smoke: haze.filter(h => h.kind === 'tyre').length, marks: tireMarks.length - marks0, squeal: carSnd.at.squeal, rpm: me.rpm, red: carEngine(me).red, heat: me.tyres.heat[2] };
      keys({});
      // pops: up through the gears and off the throttle high in the revs
      put('sports'); keys({ KeyW: true });
      let popped = 0;
      for (let i = 0; i < 40; i++) { tick(1); if (me.rpm > carEngine(me).red * 0.7 && i > 15) break; }
      keys({}); for (let i = 0; i < 20; i++) { tick(1); popped = Math.max(popped, carSnd.at.pops); }
      out.pops = popped;
      // the manual: first gear held, Q up, Z down
      settings.manualGears = true; put('car');
      keys({ KeyW: true }); tick(60); out.held = { gear: me.gear, v: me.v, dash: dash() };
      paused = false; // (the keys are ignored paused; nothing runs between here and pausing again)
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' })); out.up = me.gear;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ' })); out.down = me.gear;
      paused = true;
      keys({}); settings.manualGears = false;
      return out;
    });
    assert.ok(r.road, 'a straight to drive on');
    const fires = r.notes.map(n => n[0]), gears = r.notes.map(n => n[1]);
    assert.ok(Math.max(...gears) >= 3, `changed up: ${gears}`);
    const drop = r.notes.findIndex((n, i) => i > 0 && n[1] > r.notes[i - 1][1]);
    assert.ok(drop > 0 && Math.min(...fires.slice(drop, drop + 8)) < fires[drop - 1] - 10, 'the note drops at a change up');
    assert.equal(r.sound, 'four'); assert.equal(r.police, 'v8'); assert.equal(r.van, 'diesel');
    assert.match(r.dash.text, /km\/h +\d(st|nd|rd|th)/);
    assert.ok(r.dash.lit > 2, `the rev counter lit: ${r.dash.lit}`);
    const b = r.burn;
    assert.equal(b.burn, true);
    assert.ok(b.moved < 0.05, `held on the spot: ${b.moved}`);
    assert.ok(b.smoke > 10 && b.marks > 5, `smoke and rubber: ${JSON.stringify(b)}`);
    assert.equal(b.squeal, 1);
    assert.ok(b.rpm > b.red * 0.9 && b.heat > 0.45, JSON.stringify(b));
    assert.ok(r.pops > 0, 'pops lifting off');
    assert.equal(r.held.gear, 1); assert.ok(r.held.v < 1.5, `first holds it: ${r.held.v}`); assert.match(r.held.dash.text, /1st manual/);
    assert.equal(r.up, 2); assert.equal(r.down, 1);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
