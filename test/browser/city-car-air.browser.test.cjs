'use strict';
// Airtime (city/vehicle-physics.js carVertical, DRIVING_PLAN.md #8) in the game: flat out up a road bridge's ramp, the
// car leaves the road at the crest, the view from the driving seat goes up with it, the car's drawn in the air from
// behind, and you're told how far you flew.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('airtime: off a bridge\'s crest at speed, the eye and the car go up with it, and you\'re told how far', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1170, height: 800 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      const b = ROAD_BRIDGES[0];
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; mode = 'drive'; chaseOn = false; pitch = 0;
      me = addCar({ kind: 'car', type: 'car', x: b.x - 0.4, y: b.y0 + 3, hx: 0, hy: 1, player: true, v: 2.2, travelA: Math.PI / 2, body: RED }); a = Math.PI / 2; px = me.x; py = me.y;
      for (const k of Object.keys(K)) K[k] = false; K.KeyW = true;
      let flew = null, eyeUp = 0, drawnUp = false, said = '';
      for (let i = 0; i < 60 * 9 && !said; i++) {
        T += 1 / 60; drive(1 / 60); stepCarDamage(1 / 60);
        if (/Airborne/.test(msgText || '')) said = msgText;
        if (me.flying && !flew) flew = { y: me.y, crest: b.y0 + b.ramp };
        if (me.flying && me.z - roadGroundHeight(me.x, me.y) > 0.015 && !drawnUp) {
          chaseOn = false; render(0); const air = eye, z = me.z; me.z = roadGroundHeight(me.x, me.y); render(0); const ground = eye; me.z = z;
          eyeUp = air - ground; // (the eye's over the car's height, not the road's)
          chaseOn = true; // (from behind, where the game loop puts the camera: main.js chaseCam)
          const behind = () => { const was = [px, py, a]; [px, py, a] = chaseCam(0); render(0); [px, py, a] = was; return CH.join('') + BG.join(); };
          const shot = behind(); me.flying = false; drawnUp = shot !== behind(); me.flying = true; chaseOn = false;
        }
      }
      K.KeyW = false;
      return { flew, eyeUp, drawnUp, said, dmg: me.dmg || 0, z: me.z, ground: roadGroundHeight(me.x, me.y) };
    });
    assert.ok(r.flew && Math.abs(r.flew.y - r.flew.crest) < 0.3, `off the road at the crest: ${JSON.stringify(r)}`);
    assert.ok(r.eyeUp > 0.01, `the view from the driving seat goes up with the car: ${r.eyeUp}`);
    assert.ok(r.drawnUp, 'the car is drawn in the air from behind');
    assert.match(r.said, /Airborne 0\.[4-7] s, 1\d m\./);
    assert.ok(r.dmg === 0 && Math.abs(r.z - r.ground) < 1e-6, `down on the deck, unhurt: ${JSON.stringify(r)}`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
