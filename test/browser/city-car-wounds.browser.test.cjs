'use strict';
// Damage by where you were hit (city/damage.js carWound, damage-fx.js, DRIVING_PLAN.md #5) through the real drive
// loop: a wall head on holes the radiator (steam, and you're told) and leaves the bumper dragging sparks; a T-bone into
// a front wheel bends it and sends its hubcap rolling off down the street; what's gone is gone from the car drawn.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('where it was hit: radiator steam, a dragging bumper, a bent wheel and its hubcap, mirrors gone from the car drawn', async () => {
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
      PARTS.length = 0; CAR_BITS.length = 0; haze.length = 0; WOUND_EVENTS.length = 0;
      const keys = h => { for (const k of Object.keys(K)) K[k] = false; Object.assign(K, h); };
      const player = (x, y, ang, v) => { me = addCar({ kind: 'car', type: 'car', x, y, hx: Math.cos(ang), hy: Math.sin(ang), player: true, v, travelA: ang, body: RED }); a = ang; px = me.x; py = me.y; return me; };
      const tick = (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { T += dt; drive(dt); stepTraffic(dt, T); stepCarDamage(dt); stepParticles(dt); } };
      const out = {};
      // 1: north, head on into a wall at 72 km/h
      for (let x = rx - 3; x < rx + 4; x++) map[idx(x, ry - 3)] = 1;
      player(rx + 0.5, ry - 1.1, -Math.PI / 2, 2);
      let said = '';
      for (let i = 0; i < 60 && !said.includes('Radiator'); i++) { tick(1); said = msgText || ''; }
      const W = me.wounds;
      out.wall = { radiator: !!W?.radiator, hang: W?.hang, mirrors: W?.mirrors, toe: W?.toe, said };
      tick(15); // (standing, steaming)
      const steam = haze.filter(h => h.kind === 'steam' && Math.hypot(rel(h.x - me.x), rel(h.y - me.y)) < 0.4);
      out.steam = steam.length;
      // backing away from the wall, the bumper drags: sparks off the road at the front
      const [hl] = carFootprint(me), add = partAdd; let sparks = 0;
      partAdd = p => { if (p.kind === 'spark' && Math.hypot(rel(p.x - me.x), rel(p.y - me.y)) < hl + 0.1) sparks++; add(p); };
      keys({ KeyS: true }); tick(30); keys({}); partAdd = add;
      out.sparks = sparks;
      out.slower = carPower(me);
      // 2: south into a parked car's front wheel (it faces east): bent, its hubcap off and rolling, our radiator too
      cars.length = 0; CAR_BITS.length = 0; WOUND_EVENTS.length = 0;
      // (somewhere with nothing a hubcap could bounce off for a good way round: no kerb, post or wall)
      let spot = null;
      for (let dy = -4; dy <= 6 && !spot; dy += 0.5) for (let dx = 0; dx <= 10 && !spot; dx += 0.5) {
        const x = rx + dx, y = ry + dy; let ok = true;
        for (let k = 0; k < 48 && ok; k++) for (const d of [0.4, 0.8, 1.2, 1.6]) if (ballBlocked(x + Math.cos(k / 48 * TAU) * d, y + Math.sin(k / 48 * TAU) * d, 0.02)) { ok = false; break; }
        if (ok) spot = [x, y];
      }
      if (!spot) throw new Error('no clear spot for the hubcap');
      const o = addCar({ kind: 'car', type: 'car', x: spot[0], y: spot[1], hx: 1, hy: 0, parked: true, v: 0, body: BLUE });
      const [ohl, ohw] = carFootprint(o);
      player(o.x + ohl * 0.62, o.y - ohw - 0.45, Math.PI / 2, 1.6);
      let cap = null, from = null;
      for (let i = 0; i < 20; i++) { tick(1); if (!cap && (cap = CAR_BITS.find(b => b.kind === 'hubcap'))) from = [cap.x, cap.y]; }
      out.wheel = { toe: o.wounds?.toe, hubs: o.wounds?.hubs, mirrors: o.wounds?.mirrors, bits: CAR_BITS.map(b => b.kind) };
      tick(240);
      out.cap = cap && { went: Math.hypot(rel(cap.x - from[0]), rel(cap.y - from[1])), down: cap.down };
      // 3: drawn: a parked car side on to you, on foot beside it; its mirrors snapped off; then a hubcap in the road
      cars.length = 0; CAR_BITS.length = 0; PARTS.length = 0; haze.length = 0; me = null; mode = 'walk';
      const v = addCar({ kind: 'car', type: 'car', x: rx + 2, y: ry + 4, hx: 1, hy: 0, parked: true, v: 0, body: GREEN });
      px = v.x + 0.25; py = v.y - 0.45; a = Math.atan2(v.y - py, v.x - px); pitch = 0;
      const shot = () => { render(0); return CH.join('') + BG.join(','); };
      const whole = shot(); carWounds(v).mirrors = 3; const gone = shot(); v.wounds = null; const back = shot();
      out.mirrorsDrawn = whole !== gone && whole === back;
      cars.length = 0; const empty = shot(), hx = px + Math.cos(a) * 0.7, hy = py + Math.sin(a) * 0.7;
      CAR_BITS.push({ kind: 'hubcap', x: hx, y: hy, z: terrainHeight(v.x, v.y), ground: terrainHeight(v.x, v.y), vx: 0, vy: 0, vz: 0, yaw: 0, body: GREEN, t: T, seed: 0.5, down: false });
      out.bitDrawn = shot() !== empty;
      return out;
    });
    assert.ok(r.wall.radiator && r.wall.hang === 1, `the wall holes the radiator and leaves the front bumper hanging: ${JSON.stringify(r)}`);
    assert.ok(!r.wall.mirrors && !r.wall.toe, `head on, the sides and wheels are untouched: ${JSON.stringify(r.wall)}`);
    assert.match(r.wall.said, /Radiator holed/, 'and you\'re told');
    assert.ok(r.steam >= 2, `steam out of the grille: ${r.steam}`);
    assert.ok(r.sparks > 3, `the bumper drags sparks: ${r.sparks}`);
    assert.ok(r.slower < 1, 'down on power');
    assert.ok(r.wheel.toe < 0 && r.wheel.hubs === 1 && r.wheel.bits.includes('hubcap'), `the wheel's bent and its hubcap's off: ${JSON.stringify(r.wheel)}`);
    assert.ok(r.cap && r.cap.went > 0.3 && r.cap.down, `the hubcap rolls away and falls flat: ${JSON.stringify(r.cap)}`);
    assert.ok(r.mirrorsDrawn, 'snapped-off mirrors aren\'t drawn, and a respray brings them back');
    assert.ok(r.bitDrawn, 'a hubcap in the road is drawn');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('drawn: a hanging bumper hangs to the road at one corner, a hubcap gone shows the bare hub, a flat sits the rim down', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1170, height: 800 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      const [rx, ry] = citySourcePoint(41, 73);
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; tod = 13;
      for (let y = ry - 8; y < ry + 10; y++) for (let x = rx - 8; x < rx + 14; x++) map[idx(x, y)] = 0;
      lampsB.forEach(b => b.length = 0); solidsB.forEach(b => b.length = 0);
      PARTS.length = 0; CAR_BITS.length = 0; haze.length = 0; me = null; mode = 'walk';
      // a parked car facing +x; you on foot ahead of it and off to its -y side, looking at its nose and that side's front wheel
      const v = addCar({ kind: 'car', type: 'car', x: rx + 2, y: ry + 4, hx: 1, hy: 0, parked: true, v: 0, body: GREEN });
      while (hash(v.id, 1, 4417) >= 0.5) v.id++; // (which corner drops goes by the car's number, vehicle-parts.js: one whose near corner does)
      px = v.x + 0.55; py = v.y - 0.3; a = Math.atan2(v.y - py, v.x - px); pitch = -0.15;
      const shot = () => { render(0); return { key: CH.join('') + BG.join(','), bg: BG.slice() }; };
      // the lowest row with the car's green in it
      const lowest = bg => { let low = -1; for (let i = 0; i < bg.length; i++) if (bg[i] >> 4 === GREEN) low = Math.max(low, Math.floor(i / cols)); return low; };
      const whole = shot();
      carWounds(v).hang = 1; const hanging = shot(); v.wounds = null;
      carWounds(v).hubs = 1; const bare = shot(); v.wounds = null;
      carTyres(v).flat[0] = 1; const flat = shot(); v.tyres = null;
      const back = shot();
      return { hang: hanging.key !== whole.key, low: [lowest(whole.bg), lowest(hanging.bg)], bare: bare.key !== whole.key, flat: flat.key !== whole.key,
        back: back.key === whole.key, differ: new Set([hanging.key, bare.key, flat.key]).size };
    });
    assert.deepEqual(errors, []);
    assert.ok(r.hang && r.low[1] > r.low[0], `the hanging bumper's drawn, lower than the body comes (${r.low})`);
    assert.ok(r.bare, 'the bare hub drawn where the hubcap was');
    assert.ok(r.flat, 'the flat drawn');
    assert.equal(r.differ, 3, 'each its own');
    assert.ok(r.back, 'mended, it\'s drawn as before');
  } finally { await browser.close(); }
});
