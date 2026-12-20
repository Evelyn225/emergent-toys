'use strict';
// Stunt jumps (city/stunt-jumps.js, stunt-ui.js; DRIVING_PLAN.md #8) in the built city: twelve ramps, most in a lot
// facing across a street with clear ground to land on past it. Driven up one flat out, the car flies the street on
// the same airtime physics as a bridge's crest, time slows off the lip, a shadow follows it on the ground, and it
// lands on the far side and counts. Too slow, it comes down in the street and doesn't. The ramp's drawn.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('stunt jumps: the ramps across streets; flat out you fly the street, slowed, a shadow under you, and it counts; too slow you don\'t', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 640 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; money = 0; loadStuntJumps(null); tod = 13; settings.stuntSlow = true;
      const t0 = performance.now(), js = stuntJumps(), built = performance.now() - t0;
      const out = { count: js.length, roads: js.filter(j => j.road).length, built };
      out.apart = Math.min(...js.flatMap((p, i) => js.slice(i + 1).map(q => Math.hypot(rel(p.lx - q.lx), rel(p.ly - q.ly)))));
      out.valid = js.every(j => !!stuntTry(j.lx, j.ly, j.dx, j.dy, j.road));
      out.keys = new Set(js.map(j => j.key)).size;
      const j = js.find(q => q.road);
      const dt = 1 / 30, keys = k => { for (const q in K) K[q] = 0; Object.assign(K, k); };
      // a run at it: from back along the run-up at speed v, W held or coasting, till down again (or a few seconds)
      const run = (v, back = 4.5, gas = true) => {
        cars.length = 0;
        const c = spawnOwnedCar('car_sedan', worldCoord(j.lx - j.dx * back), worldCoord(j.ly - j.dy * back), j.dx, j.dy, true);
        me = c; c.player = true; mode = 'drive'; third = true; px = c.x; py = c.y; a = Math.atan2(j.dy, j.dx); c.travelA = a; c.v = v;
        stuntRun = null; keys(gas ? { KeyW: 1 } : {});
        const o = { air: 0, up: 0, slow: 1, said: null, shadow: 0, scales: [] };
        let was = false, res = null;
        for (let i = 0; i < 400 && !res; i++) {
          const s = stuntTimeScale(), d = dt * s;
          o.slow = Math.min(o.slow, s);
          T += d; drive(d); stepTraffic(d, T, true); px = c.x; py = c.y;
          const step = stepStuntJumps();
          if (step && typeof step === 'object') res = step;
          if (c.flying) {
            o.air += d; o.up = Math.max(o.up, c.z - c.gz);
            if (!o.shadow && c.z - c.gz > 0.1) { // the shadow: the frame with it, against the one without
              c.flying = false; renderView(0); const bg = BG.slice(), col = COL.slice(); c.flying = true; renderView(0); // (from the chase camera, behind it)
              for (let k = 0; k < BG.length; k++) if ((BG[k] >> 4) === (bg[k] >> 4) && (BG[k] & 15) < (bg[k] & 15) || (COL[k] >> 4) === (col[k] >> 4) && (COL[k] & 15) < (col[k] & 15)) o.shadow++;
            }
          }
          if (was && !c.air) o.downAt = (rel(c.x - j.lx) * j.dx + rel(c.y - j.ly) * j.dy) * 10;
          was = c.air;
        }
        keys({});
        o.res = res; o.said = msgText; o.money = money;
        return o;
      };
      out.fast = run(2.25);
      out.again = run(2.25);
      out.slow = run(1.5, 1.2, false); // (54 km/h, coasting)
      // the ramp on screen: the frame with the jumps, against the one without
      cars.length = 0; mode = 'walk'; third = false; px = worldCoord(j.x - j.dx * 1.6); py = worldCoord(j.y - j.dy * 1.6); a = Math.atan2(j.dy, j.dx); pitch = -0.3; me = null;
      const saved = STUNT_JUMPS; STUNT_JUMPS = []; render(0); const ch = BG.slice(); STUNT_JUMPS = saved; render(0);
      let ramp = 0, yel = 0;
      for (let k = 0; k < BG.length; k++) if (BG[k] !== ch[k]) { ramp++; if (BG[k] >> 4 === YEL) yel++; }
      out.drawn = { ramp, yel };
      return out;
    });
    assert.deepEqual(errors, []);
    assert.equal(r.count, 12, 'twelve round the map');
    assert.equal(r.roads, 9, 'nine across streets');
    assert.ok(r.valid && r.keys === 12, 'every one has its run-up and its landing, each its own');
    assert.ok(r.apart > 30, `spread out (closest ${r.apart.toFixed(1)})`);
    assert.ok(r.built < 1500, `found quickly (${r.built.toFixed(0)} ms)`);
    // flat out: over the street and down past it, slowed off the lip, a shadow on the ground under it
    assert.equal(r.fast.res?.ok, true, `made it: ${r.fast.said}`);
    assert.ok(r.fast.downAt > 20, `came down past the street (${r.fast.downAt?.toFixed(1)} m)`);
    assert.ok(r.fast.air > 0.8 && r.fast.up > 0.15, `airborne ${r.fast.air.toFixed(2)} s, ${(r.fast.up * 10).toFixed(1)} m up`);
    assert.equal(r.fast.slow, 0.3, 'time slowed');
    assert.ok(r.fast.shadow > 10, `a shadow under it (${r.fast.shadow} cells darker)`);
    assert.match(r.fast.said, /STUNT JUMP 1 of 12/);
    assert.equal(r.fast.money, 100);
    assert.equal(r.again.res?.again, true, 'counted once');
    assert.equal(r.again.money, 100);
    // too slow: down in the street
    assert.equal(r.slow.res?.ok, false, `didn't make it: ${r.slow.said}`);
    assert.equal(r.slow.slow, 1, 'no slow motion when it was never going to make it');
    assert.ok(r.drawn.ramp > 30 && r.drawn.yel > 3, `the ramp's drawn, its lip striped (${JSON.stringify(r.drawn)})`);
  } finally { await browser.close(); }
});
