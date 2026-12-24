'use strict';
// Night street races (city/street-races.js, race-ui.js; DRIVING_PLAN.md tier 5) in the built city: the routes found
// in the street grid, joining with E at night, the grid held through the countdown, the checkpoints, the rivals, the
// result on the HUD and in the save; the drag strip and the cleared drift pad in the Docks.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('street races: three sprints, a Docks drag strip and drift pad; E at night joins, the grid holds, checkpoints to the finish, paid and saved', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 700 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const spots = await page.evaluate(() => raceSpots().map(s => ({ id: s.id, kind: s.kind, name: s.name, len: s.line?.len, gates: s.gates?.length, x: s.x, y: s.y, zone: s.zone,
      district: districtName(Math.floor(s.x / 8), Math.floor(s.y / 8)), street: streetName(s.x, s.y),
      // a sprint's route: clear to drive along its middle all the way, never over water
      clear: s.kind !== 'sprint' || Array.from({ length: Math.floor(s.line.len / 0.5) }, (_, k) => raceAt(s.line, k * 0.5)).every(([x, y]) => !isWater(x, y)) })));
    assert.deepEqual(spots.map(s => s.kind), ['sprint', 'sprint', 'sprint', 'drag', 'drift']);
    for (const s of spots.filter(s => s.kind === 'sprint')) {
      assert.match(s.name, / sprint$/);
      assert.ok(s.len > 150 && s.len < 260, `${s.name}: ${s.len} units`);
      assert.ok(s.gates >= 6, `${s.name}: ${s.gates} checkpoints`);
      assert.ok(s.clear, `${s.name} runs over water`);
    }
    const drag = spots.find(s => s.kind === 'drag'), drift = spots.find(s => s.kind === 'drift');
    assert.equal(drag.name, 'Docks drag strip');
    assert.equal(drag.street, 'WATERFRONT DR');
    assert.equal(drift.name, 'Docks yard drift');
    assert.equal(drift.district, 'industrial');
    // the pad's open: no containers or inner fences, the only solid things on it the skate spot's loading dock
    const onPad = await page.evaluate(z => solids.filter(o => o.x > z[0] && o.x < z[2] && o.y > z[1] && o.y < z[3]).map(o => SKATE_FEATURES.includes(o) ? 'skate' : o.kind), drift.zone);
    assert.deepEqual([...new Set(onPad)], ['skate'], 'the drift pad is clear');
    // a sprint, by day and then at night
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; money = 1000; loadRaces(null); tod = 14; RACE.cops.chance = 0; RACE.cops.seenV = Infinity; // (no police turning up: the city-street-races node test has them)
      const s = raceSpots()[0];
      cars.length = 0;
      const c = spawnOwnedCar('car_sedan', s.x - s.hx * 1.5, s.y - s.hy * 1.5, s.hx, s.hy, true);
      me = c; c.player = true; mode = 'drive'; px = c.x; py = c.y; a = Math.atan2(s.hy, s.hx); c.travelA = a;
      const day = [promptText(), raceJoin()];
      tod = 23;
      return { day, night: promptText(), spot: s.id };
    });
    assert.match(r.day[0], /the racers meet here after 21:00/);
    assert.equal(r.day[1], false);
    assert.match(r.night, /sprint   E: race three others · \d+ checkpoints · \$100\.00 in, \$500\.00 to win/);
    await page.evaluate(() => { paused = false; });
    await page.keyboard.press('KeyE');
    await page.evaluate(() => { paused = true; });
    const grid = await page.evaluate(() => {
      const rivals = race.rivals.map(v => v.car), x0 = me.x, y0 = me.y;
      const dt = 1 / 30, step = () => { T += dt; drive(dt); stepTraffic(dt, T); stepRace(dt); px = me.x; py = me.y; };
      for (const k in K) K[k] = 0; K.KeyW = 1;
      for (let k = 0; k < 75; k++) step(); // 2.5 s: on the grid, throttle down
      const held = Math.hypot(rel(me.x - x0), rel(me.y - y0)), phaseHeld = race.phase, rivalsHeld = rivals.every(c => Math.abs(c.v) < 0.01);
      for (let k = 0; k < 45; k++) step(); // the green, and away
      K.KeyW = 0;
      return { money, phaseHeld, held, rivalsHeld, n: rivals.length, racers: rivals.every(c => c.racer && cars.includes(c)), looks: rivals.every(c => c.look && c.look.glow),
        phase: race.phase, gone: Math.hypot(rel(me.x - x0), rel(me.y - y0)), rivalsGone: rivals.every(c => Math.abs(c.v) > 0.3), cues: race.cues.join() };
    });
    assert.equal(grid.money, 900, 'the entry paid');
    assert.deepEqual([grid.phaseHeld, grid.held < 0.01, grid.rivalsHeld], ['grid', true, true], 'everybody held through the countdown');
    assert.deepEqual([grid.n, grid.racers, grid.looks], [3, true, true]);
    assert.equal(grid.phase, 'go');
    assert.ok(grid.gone > 0.5 && grid.rivalsGone, 'off the line, all of them');

    // through every checkpoint (put there, a frame at each) to the finish
    const end = await page.evaluate(() => {
      const s = race.spot, dt = 1 / 30, seen = [], hud = [];
      const fill = g.fillText; g.fillText = function (t, ...rest) { hud.push(String(t)); return fill.call(this, t, ...rest); };
      try {
        render(0);
        const during = hud.join('|'); hud.length = 0;
        for (const gate of s.gates) {
          const [x, y, hx, hy] = raceAt(s.line, Math.max(0, gate.s - 0.2));
          me.x = me.ex = x; me.y = me.ey = y; me.hx = hx; me.hy = hy; a = Math.atan2(hy, hx); me.travelA = a; px = x; py = y;
          T += dt; stepRace(dt); seen.push(race.cp);
          if (race.over) break;
        }
        render(0);
        return { during, after: hud.join('|'), seen, n: s.gates.length, result: race.result, over: race.over, money, best: raceRecords.best[s.id], saved: (saveGame(), JSON.parse(localStorage.getItem('ascii-city-save')).races) };
      } finally { g.fillText = fill; }
    });
    assert.match(end.during, /(1st|2nd|3rd|4th) of 4 {3}CP 1\/\d+ {3}0:0\d\.\d\d/, 'place, checkpoint and clock on the HUD');
    assert.match(end.during, /NEXT .+ \d+ m/);
    assert.deepEqual(end.seen, Array.from({ length: end.n }, (_, k) => k + 1));
    assert.equal(end.over, 'done');
    assert.equal(end.result.place, 1, 'nobody else is round yet');
    assert.equal(end.money, 900 + 500);
    assert.ok(end.best > 0 && end.result.record);
    assert.match(end.after, /1st {3}0:\d\d\.\d\d {3}\+\$500\.00 {3}NEW BEST/);
    assert.deepEqual([end.saved.wins, end.saved.races, end.saved.best[r.spot]], [1, 1, end.best]);
    // the rivals drive on a few seconds, then the race clears and they go once out of sight
    const after = await page.evaluate(() => {
      const racers = cars.filter(c => c.racer);
      racers.forEach((c, k) => { c.x = c.ex = worldCoord(px - me.hx * (2 + k)); c.y = c.ey = worldCoord(py - me.hy * (2 + k)); });
      for (let k = 0; k < 7 * 30; k++) { T += 1 / 30; stepRace(1 / 30); }
      const left = race === null;
      const before = cars.filter(c => c.racer).length;
      for (const c of racers) { c.x = c.ex = worldCoord(px + 20); }
      stepRace(1 / 30);
      return { left, before, after: cars.filter(c => c.racer).length };
    });
    assert.deepEqual(after, { left: true, before: 3, after: 0 });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('the drag tree and the drift run on the HUD; the meets marked on the street and the map at night', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 700 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; money = 1000; loadRaces(null); tod = 23; RACE.cops.chance = 0; RACE.cops.seenV = Infinity; // (no police turning up: the city-street-races node test has them)
      const hud = [], fill = g.fillText; g.fillText = function (t, ...rest) { hud.push(String(t)); return fill.call(this, t, ...rest); };
      const text = () => { hud.length = 0; render(0); return hud.join('|'); };
      try {
        const out = {};
        // the drag: the banner over the strip, the tree, a jump start
        const s = raceSpots().find(o => o.kind === 'drag');
        cars.length = 0;
        const c = spawnOwnedCar('car_sports', s.x - 1.2, s.y, 1, 0, true);
        me = c; c.player = true; mode = 'drive'; px = c.x; py = c.y; a = 0; c.travelA = 0;
        const hang = drawRaceBanner, drawn = []; drawRaceBanner = function (...args) { hang.apply(this, args); let lit = 0; for (let i = 0; i < cols * rows; i++) if (CH[i] !== ' ' && COL[i] === C(args[6], 15)) lit++; drawn.push([args[5], lit]); }; try { render(0); } finally { drawRaceBanner = hang; } out.banner = drawn; // (its word, and how many cells of lettering are up)
        out.join = raceJoin();
        const dt = 1 / 30, step = () => { T += dt; drive(dt); stepRace(dt); px = me.x; py = me.y; };
        for (const k in K) K[k] = 0;
        for (let k = 0; k < 40; k++) step();
        out.tree = text();
        K.KeyW = 1; step(); K.KeyW = 0;
        out.foul = race.foul; out.foulText = text();
        // the drift run
        race = null; cars.length = 0;
        const d = raceSpots().find(o => o.kind === 'drift');
        const e = spawnOwnedCar('car_sports', d.x, d.y, 1, 0, true);
        me = e; e.player = true; px = e.x; py = e.y; a = 0; e.travelA = 0;
        out.driftPrompt = promptText();
        raceJoin();
        for (let k = 0; k < 90; k++) { T += dt; me.travelA = 0.6; me.v = 1.6; stepDrift(dt); }
        out.drift = text();
        // the minimap: the meets, marked
        const marks = []; raceMapMarks((x, y, ch) => marks.push(ch)); out.marks = marks.join('');
        return out;
      } finally { g.fillText = fill; }
    });
    assert.ok(r.banner.some(([word, lit]) => word === 'DRAG' && lit >= 4), 'the banner over the strip ' + JSON.stringify(r.banner));
    assert.equal(r.join, true);
    assert.match(r.tree, /hold it on the brakes: throttle on green/);
    assert.equal(r.foul, true, 'throttle on the ambers: a jump start');
    assert.match(r.foulText, /RED LIGHT/);
    assert.match(r.driftPrompt, /Docks yard drift {3}E: a 60 s drift run · slide for points/);
    assert.match(r.drift, /DRIFT 0 {3}0:5\d\|\+\d+ {2}x2 {3}34°/, 'the run: points pending, the combo, the angle');
    assert.equal(r.marks, "RRRRR", "the five meets on the map");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
