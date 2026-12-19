'use strict';
// The tyres (city/vehicle-physics.js, DRIVING_PLAN.md #6) in the game: over a police spike strip, through the real
// drive loop, they go down (you're told, the dash says so, the rim throws sparks, the car slows and pulls); a gunshot
// low on a parked car's wheel puts that tyre down; the strip is drawn on the road.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('tyres: spiked through the drive loop, shot out with the gun, the strip and the dash light drawn', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1170, height: 800 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      const [rx, ry] = citySourcePoint(41, 73);
      if (isWater(rx, ry)) throw new Error('Driving fixture must start on dry land');
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; mode = 'drive'; chaseOn = false; pitch = 0;
      for (let y = ry - 8; y < ry + 10; y++) for (let x = rx - 8; x < rx + 14; x++) map[idx(x, y)] = 0;
      lampsB.forEach(b => b.length = 0); solidsB.forEach(b => b.length = 0);
      PARTS.length = 0; SPIKES.length = 0; WOUND_EVENTS.length = 0;
      const keys = h => { for (const k of Object.keys(K)) K[k] = false; Object.assign(K, h); };
      const tick = (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { T += dt; drive(dt); stepCarDamage(dt); stepSpikes(dt); stepParticles(dt); } };
      const out = {};
      // 1: east at 72 km/h, straight over a strip lying across the road
      me = addCar({ kind: 'car', type: 'car', x: rx - 2, y: ry + 0.5, hx: 1, hy: 0, player: true, v: 2, travelA: 0, body: RED }); a = 0; px = me.x; py = me.y;
      SPIKES.push({ x: rx + 1, y: ry + 0.5, ax: 0, ay: 1, half: SPIKE_HALF });
      keys({ KeyW: true });
      let said = '', sparks = 0;
      const add = partAdd; partAdd = p => { if (p.kind === 'spark') sparks++; add(p); };
      for (let i = 0; i < 90; i++) { tick(1); if (/tyre/.test(msgText || '')) said = msgText; }
      partAdd = add;
      out.spiked = { leak: me.tyres?.leak, flat: me.tyres?.flat, said, sparks, v: me.v, top: vehicleStats(me).top };
      render(0);
      const dashRow = (rows - 2) * cols; out.dash = CH.slice(dashRow, dashRow + cols).join('');
      // the car pulls: let go of the wheel at speed and see which way it goes (all four down: the + front's pull and the - front's cancel, so put one back up)
      me.tyres.flat = [0, 1, 0, 0]; me.tyres.leak = [0, .5, 0, 0]; me.v = 1.5; me.travelA = a = 0; me.yawV = 0;
      tick(45); out.pull = a; keys({});
      // 2: on foot beside a parked car, a shot low at its back wheel
      cars.length = 0; SPIKES.length = 0; me = null; mode = 'walk';
      const c = addCar({ kind: 'car', type: 'car', x: rx + 3, y: ry + 3, hx: 1, hy: 0, parked: true, v: 0, body: BLUE });
      const [hl, hw] = carFootprint(c), g = roadGroundHeight(c.x, c.y);
      clearInventory(); carryItem({ id: 'revolver', uses: 6 }); held = 0; gun.cool = 0; gun.reload = 0;
      px = c.x - hl * 0.62; py = c.y - hw - 0.4; a = Math.PI / 2;
      const shot = fireGun(px, py, g + 0.03, a, 0);
      out.shot = { what: shot?.what, leak: c.tyres?.leak };
      // 3: drawn: a strip on the road ahead of you
      cars.length = 0; render(0); const bare = CH.join('');
      SPIKES.push({ x: px + Math.cos(a) * 0.6, y: py + Math.sin(a) * 0.6, ax: 1, ay: 0, half: SPIKE_HALF });
      render(0); out.stripDrawn = CH.join('') !== bare;
      SPIKES.length = 0;
      return out;
    });
    const s = r.spiked;
    assert.ok(s.leak && s.leak.every(l => l > 0), `all four punctured over the strip: ${JSON.stringify(s)}`);
    assert.ok(s.flat.every(f => f === 1), `and down within three seconds: ${JSON.stringify(s.flat)}`);
    assert.match(s.said, /tyre's gone/);
    assert.ok(s.sparks > 5, `the rims throw sparks: ${s.sparks}`);
    assert.ok(s.v < s.top * 0.7, `slower on the rims: ${s.v} (top ${s.top})`);
    assert.match(r.dash, /FLAT TYRE/);
    assert.ok(r.pull > 0.1, `a flat + front pulls it to the + side: ${r.pull}`);
    assert.deepEqual([r.shot.what, r.shot.leak?.[2]], ['car', 0.5], `the shot low at the back - wheel takes that tyre: ${JSON.stringify(r.shot)}`);
    assert.ok(r.stripDrawn, 'the strip is drawn');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
