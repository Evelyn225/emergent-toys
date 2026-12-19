'use strict';
// What the wheels are on (city/vehicle-physics.js carSurface, DRIVING_PLAN.md #9) in the game, through the real drive
// loop: gravel throws dust, grass throws turf, a smashed car's oil pools on the road and is drawn there, the dash says
// OIL, ICE (black ice under the el on a frosty day, drawn glassy) and AQUAPLANING (a puddle at speed).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('surfaces: dust off gravel, turf off grass, oil pooled and drawn, the dash warning on oil, ice and a puddle', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1170, height: 800 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; mode = 'drive'; chaseOn = false; pitch = 0;
      wet = rain = snow = snowCover = 0; OIL.length = 0; PARTS.length = 0; haze.length = 0;
      const keys = h => { for (const k of Object.keys(K)) K[k] = false; Object.assign(K, h); };
      const tick = (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { T += dt; drive(dt); stepCarDamage(dt); stepParticles(dt); } };
      const probe = { kind: 'car', type: 'car', v: 1 };
      const spotFor = (kind, ok = () => true) => { // somewhere a car facing east has all four wheels on it
        for (let y = 0; y < N; y += 0.29) for (let x = 0; x < N; x += 0.31) {
          probe.x = x; probe.y = y; probe.surfK = null; carSurface(probe, 0);
          if (probe.surf.every(k => k === kind) && ok(x, y)) return [x, y];
        }
        return null;
      };
      const room = (x, y) => [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2].every(u => carSpotClear(probe, x + u, y, 1, 0, 1) && !isWater(x + u, y)); // (clear to drive on east)
      const put = ([x, y], v) => { cars.length = 0; me = addCar({ kind: 'car', type: 'car', x, y, hx: 1, hy: 0, player: true, v, travelA: 0, body: RED }); a = 0; px = x; py = y; };
      const out = {};
      // gravel, then grass, at 54 km/h, the throttle down
      for (const kind of ['gravel', 'grass']) {
        const at = spotFor(kind, (x, y) => [0.3, 0.6, 0.9].every(u => surfaceAt('walk', null, x + u, y, true) === kind) && room(x, y));
        if (!at) { out[kind] = 'nowhere'; continue; }
        haze.length = 0; PARTS.length = 0; put(at, 1.5); keys({ KeyW: true });
        tick(20);
        out[kind] = { at, v: me.v, surf: me.surf.slice(), dust: haze.filter(h => h.kind === 'dust').length, turf: PARTS.filter(p => p.kind === 'debris' && p.base === GREEN).length };
      }
      keys({});
      // oil: a smashed car standing on the road ahead leaks a pool; it's drawn
      const road = spotFor('road', (x, y) => ROAD[idx(Math.floor(x), Math.floor(y))] === 2 && ROAD[idx(Math.floor(x + 1), Math.floor(y))] === 2);
      put(road, 0); me.x = me.y = -50; cars.length = 0; me = null; mode = 'walk'; px = road[0] - 0.35; py = road[1]; a = 0; pitch = -0.25;
      const smashed = addCar({ kind: 'car', type: 'car', x: road[0], y: road[1], hx: 1, hy: 0, parked: true, v: 0, dmg: DMG_SMOKE + 20, body: BLUE });
      for (let i = 0; i < 300; i++) { T += 1 / 30; stepOil(1 / 30); }
      out.oil = OIL.map(o => o.r);
      cars.length = 0; render(0); const stained = BG.slice();
      const keep = OIL.splice(0); render(0); const clean = BG.slice(); OIL.push(...keep);
      out.oilDrawn = stained.some((b, i) => b !== clean[i]);
      // driving through it: OIL on the dash
      mode = 'drive'; put([smashed.x - 0.3, smashed.y], 1); keys({ KeyW: true }); tick(10); render(0);
      const dash = () => { const row = (rows - 3) * cols; return CH.slice(row, row + cols).join(''); };
      out.oilDash = dash(); keys({});
      OIL.length = 0;
      // black ice: a frosty day under the el
      snowCover = 0.6;
      let ice = null;
      for (let x = 150; x < 340 && !ice; x += 0.05) if (blackIceAt(x, EL_Y + 1) && blackIceAt(x + 0.25, EL_Y + 1) && blackIceAt(x - 0.25, EL_Y + 1)) ice = [x, EL_Y + 1];
      out.iceAt = !!ice;
      if (ice) {
        put(ice, 1); tick(2); render(0); out.iceDash = dash(); out.iceSurf = me.surf.slice();
        cars.length = 0; me = null; mode = 'walk'; px = ice[0] - 0.4; py = ice[1]; a = 0; pitch = -0.3;
        render(0); const iced = BG.slice(); const was = BLACK_ICE.el; BLACK_ICE.el = 2; render(0); const bare = BG.slice(); BLACK_ICE.el = was;
        out.iceDrawn = iced.some((b, i) => b !== bare[i]);
        mode = 'drive';
      }
      snowCover = 0;
      // a puddle at 90 km/h
      wet = 1;
      const pud = spotFor('puddle');
      out.pudAt = !!pud;
      if (pud) { put(pud, 2.5); keys({ KeyW: true }); tick(1); render(0); out.pudDash = dash(); out.pudSurf = me.surf.slice(); keys({}); }
      wet = 0;
      return out;
    });
    assert.ok(r.gravel?.dust > 0, `gravel throws dust: ${JSON.stringify(r.gravel)}`);
    assert.ok(r.grass?.turf > 0, `grass throws turf: ${JSON.stringify(r.grass)}`);
    assert.equal(r.oil.length, 1, `one pool: ${JSON.stringify(r.oil)}`);
    assert.ok(r.oilDrawn, 'the oil is drawn on the road');
    assert.match(r.oilDash, /OIL/);
    assert.ok(r.iceAt, 'black ice under the el');
    assert.match(r.iceDash, /ICE/, JSON.stringify(r.iceSurf));
    assert.ok(r.iceDrawn, 'and it is drawn');
    assert.ok(r.pudAt, 'a puddle somewhere in the wet');
    assert.match(r.pudDash, /AQUAPLANING/, JSON.stringify(r.pudSurf));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
