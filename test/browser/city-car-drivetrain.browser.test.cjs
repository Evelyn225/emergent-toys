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

test('the tyres rolling: a hum on the road, a crunch on gravel that scrabbles when they slip, a swish on grass, a hiss when wet; nothing standing still or in the air', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(async () => {
      audioStart(); await new Promise(res => setTimeout(res, 200));
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; wet = rain = snow = snowCover = 0;
      const on = (kinds, sp, slip = 0, extra = {}) => { const avg = k => { let g = 0, f = 0, q = 0, h = 0; for (let i = 0; i < k; i++) { const m = carRollMix({ surf: kinds, ...extra }, sp, slip); g += m.gain; f += Math.log(m.f); q += m.q; h += m.hiss; } return { gain: g / k, f: Math.exp(f / k), q: q / k, hiss: h / k }; }; return avg(200); };
      const road = ['road', 'road', 'road', 'road'], gravel = ['gravel', 'gravel', 'gravel', 'gravel'], grass = ['grass', 'grass', 'grass', 'grass'];
      const out = { road: on(road, 2), slow: on(road, 1), still: on(road, 0), gravel: on(gravel, 2), slipping: on(gravel, 2, 1.6), roadSlip: on(road, 2, 1.6),
        grass: on(grass, 2), half: on(['road', 'gravel', 'road', 'gravel'], 2), air: on(gravel, 2, 0, { flying: true }), metal: on(['metal', 'metal', 'metal', 'metal'], 2) };
      wet = 1; out.wet = on(road, 2); out.wetStill = on(road, 0); wet = 0;
      // driving down a street: the mix the sound's heading for has the road under all four
      let spot = null;
      for (let y = 0; y < N && !spot; y += 0.29) for (let x = 0; x < N; x += 0.31) if (ROAD[idx(Math.floor(x), Math.floor(y))] === 2 && [0, 1, 2, 3].every(u => carSpotClear({ kind: 'car', type: 'car' }, x + u, y, 1, 0, 1))) { spot = [x, y]; break; }
      me = addCar({ kind: 'car', type: 'car', x: spot[0], y: spot[1], hx: 1, hy: 0, player: true, v: 1.5, travelA: 0, body: RED }); mode = 'drive'; a = 0; px = me.x; py = me.y;
      for (const k in K) K[k] = false; K.KeyW = true;
      for (let i = 0; i < 20; i++) { T += 1 / 30; drive(1 / 30); audioTick(1 / 30); }
      K.KeyW = false;
      out.live = { ...carSnd.at.roll, kinds: carSnd.at.roll.kinds };
      return out;
    });
    assert.ok(Math.abs(r.road.f - 170) < 1 && Math.abs(r.road.gain - 0.035) < 1e-6, `the road's hum: ${JSON.stringify(r.road)}`);
    assert.ok(Math.abs(r.slow.gain - r.road.gain / 2) < 1e-6, 'quieter slower');
    assert.equal(r.still.gain, 0);
    assert.ok(r.gravel.f > 1800 && r.gravel.gain > r.road.gain * 1.5, `gravel crunches: ${JSON.stringify(r.gravel)}`);
    assert.ok(r.slipping.gain > r.gravel.gain * 2, 'and scrabbles when they slip');
    assert.ok(Math.abs(r.roadSlip.gain - r.road.gain) < 1e-6, 'on the road a slide is the squeal, not the roll');
    assert.ok(r.grass.f > 500 && r.grass.f < 800);
    assert.ok(r.half.f > r.road.f && r.half.f < r.gravel.f, 'two wheels on each: between');
    assert.equal(r.air.gain, 0); assert.equal(r.air.hiss, 0);
    assert.ok(r.metal.f > 400 && r.metal.q > 2, 'a steel deck buzzes');
    assert.equal(r.road.hiss, 0, 'dry: no hiss');
    assert.ok(r.wet.hiss > 0.03, `wet: the spray (${r.wet.hiss})`); assert.equal(r.wetStill.hiss, 0);
    assert.equal(r.live.kinds.road, 1); assert.ok(r.live.gain > 0.02, JSON.stringify(r.live));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('the traffic heard: the nearest running cars each with an engine, panned to their side, sweeping down in pitch as they go by; parked ones silent; quieter from inside your own car', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(async () => {
      audioStart(); await new Promise(res => setTimeout(res, 200));
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; tod = 13;
      // a long straight bit of street, open to the sky: you stand at its middle, facing along it (+x)
      let spot = null;
      for (let y = 0; y < N && !spot; y += 0.29) for (let x = 0; x < N; x += 0.31) if (ROAD[idx(Math.floor(x), Math.floor(y))] === 2 && [-4, -2, 0, 2, 4].every(u => carSpotClear({ kind: 'car', type: 'car' }, x + u, y, 1, 0, 1))) { spot = [x, y]; break; }
      const [sx, sy] = spot, dt = 1 / 30;
      me = null; mode = 'walk'; px = sx; py = sy - 0.35; a = 0;
      const voiceOf = c => trafficVoices?.find(v => v.car === c)?.at || null;
      // a car going by along the street, from 3.5 behind you to 4.5 past (out of range)
      const c = addCar({ kind: 'car', type: 'car', x: sx - 3.5, y: sy, hx: 1, hy: 0, v: 2, travelA: 0, body: RED });
      const track = [];
      for (let i = 0; i < 120; i++) { T += dt; c.x = worldCoord(c.x + c.v * dt); c.ex = c.x; audioTick(dt); const at = voiceOf(c); track.push(at && { x: rel(c.x - px), ...at }); }
      const before = track.filter(t => t && t.x < -1 && t.x > -3), after = track.filter(t => t && t.x > 1 && t.x < 3), close = track.filter(t => t && Math.abs(t.x) < 0.3);
      const avg = (l, k) => l.reduce((s, t) => s + t[k], 0) / Math.max(1, l.length);
      const out = { heard: track.filter(Boolean).length, sound: track.find(Boolean)?.sound,
        dopIn: avg(before, 'dop'), dopOut: avg(after, 'dop'), fireIn: avg(before, 'fire'), fireOut: avg(after, 'fire'),
        gainFar: avg(before.slice(0, 3), 'gain'), gainNear: avg(close, 'gain'), panSide: avg(close, 'pan'), gone: track[track.length - 1] };
      // parked beside you: silent. Six running round you: only the four nearest heard.
      cars.length = 0; audioTick(dt);
      const parked = addCar({ kind: 'car', type: 'car', x: sx + 0.5, y: sy, hx: 1, hy: 0, parked: true, v: 0, body: BLUE });
      audioTick(dt); out.parked = voiceOf(parked);
      const ring = [0.6, 0.9, 1.2, 1.5, 1.8, 2.1].map(d => addCar({ kind: 'car', type: 'car', x: sx + d, y: sy, hx: 1, hy: 0, v: 0.01, travelA: 0, body: GREEN }));
      T += dt; audioTick(dt);
      out.ring = ring.map(q => !!voiceOf(q));
      // the same car from inside your own car: quieter and duller
      cars.length = 0; audioTick(dt);
      const o = addCar({ kind: 'car', type: 'car', x: sx + 1, y: sy, hx: 1, hy: 0, v: 1, travelA: 0, body: GREEN });
      for (let i = 0; i < 3; i++) { T += dt; audioTick(dt); }
      const outside = voiceOf(o);
      me = addCar({ kind: 'car', type: 'car', x: px, y: py, hx: 1, hy: 0, player: true, v: 0, travelA: 0, body: RED }); mode = 'drive';
      for (let i = 0; i < 3; i++) { T += dt; audioTick(dt); }
      out.shell = { out: outside.gain, in: voiceOf(o).gain, cut: voiceOf(o).cut };
      // tyres singing: a car sliding (knocked loose), another player's drifting (what their game says), one gripping
      me = null; mode = 'walk'; cars.length = 0; audioTick(dt);
      const slid = addCar({ kind: 'car', type: 'car', x: sx + 1, y: sy, hx: 1, hy: 0, v: 1.5, travelA: 0.4, slide: 0.3, body: GREEN });
      const grips = addCar({ kind: 'car', type: 'car', x: sx - 1, y: sy, hx: 1, hy: 0, v: 1.5, travelA: 0, slide: 0, body: BLUE });
      const theirs = addCar({ kind: 'car', type: 'car', x: sx, y: sy + 1, hx: 1, hy: 0, v: 1.5, travelA: 0, body: RED }); theirs.remote = true; theirs.sk = 1;
      for (let i = 0; i < 3; i++) { T += dt; audioTick(dt); }
      out.squeal = { slid: voiceOf(slid)?.squeal, grips: voiceOf(grips)?.squeal, theirs: voiceOf(theirs)?.squeal };
      return out;
    });
    assert.deepEqual(errors, []);
    assert.ok(r.heard > 90 && r.sound, `heard all the way by: ${r.heard} frames, ${r.sound}`);
    assert.ok(r.dopIn > 1.04 && r.dopOut < 0.97, `higher coming, lower going: ${r.dopIn.toFixed(3)} / ${r.dopOut.toFixed(3)}`);
    assert.ok(r.fireIn > r.fireOut * 1.07, `the note sweeps down as it passes: ${r.fireIn.toFixed(1)} Hz to ${r.fireOut.toFixed(1)} Hz`);
    assert.ok(r.gainNear > r.gainFar * 2.5, `louder close by: ${r.gainFar} to ${r.gainNear}`);
    assert.ok(Math.abs(r.panSide) > 0.5, `going by on one side: pan ${r.panSide}`);
    assert.equal(r.gone, null, 'out of range: its voice is let go');
    assert.equal(r.parked, null, 'a parked car\'s engine is off');
    assert.deepEqual(r.ring, [true, true, true, true, false, false], 'only the four nearest');
    assert.ok(r.shell.in < r.shell.out * 0.7 && r.shell.cut <= 1500, `through your own car's body: ${JSON.stringify(r.shell)}`);
    assert.ok(r.squeal.slid > 0.005 && r.squeal.theirs > 0.005 && r.squeal.grips === 0, `tyres squealing when they slide: ${JSON.stringify(r.squeal)}`);
  } finally { await browser.close(); }
});

