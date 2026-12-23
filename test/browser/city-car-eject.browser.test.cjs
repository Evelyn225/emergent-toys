'use strict';
// Through the windscreen (car-eject.js): nose first into a wall hard enough and you're thrown out over the bonnet,
// fly on, skid along the road, lie there a moment and get up, hurt; with little health left, it's the hospital.
// Slower, or in a police car, you stay in.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('through the windscreen: a hard head-on crash throws you out; slower, or a cruiser, it doesn\'t', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; tod = 13;
      // a street running into a building, 2 units on
      let start = null;
      for (let k = 0; k < 600 && !start; k++) {
        const l = randomLane(0); let d = 0.5;
        while (d < 6 && carBodyClear(l.x + l.hx * d, l.y + l.hy * d, l.hx, l.hy)) d += 0.05;
        if (d >= 2.5 && d < 6) start = { l, d };
      }
      const { l, d } = start;
      const crash = (v, props = {}) => {
        for (const o of cars) o.player = false;
        for (const o of cars) if (Math.hypot(rel(o.x - l.x), rel(o.y - l.y)) < d + 1.5) { // (the last run's car too, or this one would hit that and not the wall)
          o.x = o.ex = mod(o.x + 60, N); }
        body.down = null; room = null; mode = 'walk'; me = null;
        const c = addCar({ type: 'car', x: worldCoord(l.x + l.hx * (d - 2)), y: worldCoord(l.y + l.hy * (d - 2)), hx: l.hx, hy: l.hy, body: RED, ...props });
        c.player = true; c.v = v; c.travelA = Math.atan2(l.hy, l.hx); me = c; mode = 'drive'; px = c.x; py = c.y; a = c.travelA;
        for (let k = 0; k < 150 && mode === 'drive' && !(Math.abs(c.v) < 0.05 && k > 10); k++) { K.KeyW = v > 2 ? 1 : 0; T += 1 / 50; drive(1 / 50); }
        K.KeyW = 0;
        const out = { mode, down: !!body.down, said: msgText, car: c };
        for (let j = 0; j < 300 && body.down && mode === 'walk'; j++) { T += 1 / 50; stepBody(1 / 50); carEjectStep(1 / 50); if (body.down?.landed) out.lay = Math.max(out.lay || 0, carEjectEyeDrop()); }
        out.up = !body.down; out.health = needs.health; out.room = room?.kind || null; out.later = msgText; out.far = Math.hypot(rel(px - c.x), rel(py - c.y));
        delete out.car; return out;
      };
      needs.health = 100;
      const slow = crash(1.3);
      const hard = crash(2.3);
      const cop = crash(2.3, { kind: 'police', patrol: true, body: BLUE });
      needs.health = 20;
      const worst = crash(2.3);
      return { slow, hard, cop, worst };
    });
    assert.equal(r.slow.mode, 'drive', 'a 47 km/h knock: still in your seat');
    assert.deepEqual([r.hard.mode, r.hard.down], ['walk', true], JSON.stringify(r.hard));
    assert.match(r.hard.said, /windscreen|glass|bonnet/);
    assert.ok(r.hard.far > 0.15, `out past the nose: ${r.hard.far}`);
    assert.ok(r.hard.lay > 1, `flat on the road a moment: ${r.hard.lay}`);
    assert.equal(r.hard.up, true, 'up again');
    assert.ok(r.hard.health > 55 && r.hard.health < 75, `hurt: ${r.hard.health}`);
    assert.equal(r.cop.mode, 'drive', 'belted in on duty');
    assert.equal(r.worst.room, 'hospital', 'with little left in you: the hospital');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('through the windscreen against a wall, from any angle: you never end up inside the building', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(); await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; tod = 13; let n = 0, inside = 0; const spots = [];
      for (let k = 0; k < 4000 && n < 60; k++) {
        cars.length = 0; const l = randomLane(0), t = k * 2.4, hx = Math.cos(t), hy = Math.sin(t); let d = 0;
        while (d < 4 && carBodyClear(worldCoord(l.x + hx * d), worldCoord(l.y + hy * d), hx, hy)) d += .01;
        if (d < .05 || d >= 4) continue;
        const x = worldCoord(l.x + hx * (d - .01)), y = worldCoord(l.y + hy * (d - .01)); body.down = null; room = null; needs.health = 100;
        const c = addCar({ type: 'car', x, y, hx, hy, body: RED }); c.player = true; c.v = 0; me = c; mode = 'drive'; px = x; py = y; a = t;
        ejectPending = { impact: 2.4, nx: hx, ny: hy, t: T }; if (!carEjectNow(c)) continue; n++;
        for (let j = 0; j < 250 && body.down && mode === 'walk'; j++) { T += 1 / 50; stepBody(1 / 50); carEjectStep(1 / 50); }
        if (map[idx(Math.floor(px), Math.floor(py))]) { inside++; spots.push([x, y, t]); }
      }
      return { n, inside, spots: spots.slice(0, 3) };
    });
    assert.ok(r.n >= 30, `enough crashes to go by: ${r.n}`); assert.equal(r.inside, 0, JSON.stringify(r));
  } finally { await browser.close(); }
});
