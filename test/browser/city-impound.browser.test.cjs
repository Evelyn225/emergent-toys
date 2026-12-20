'use strict';
// Police impounds (impound.js): a car of yours you leave on the street while wanted is found once you lose them (if
// you're far enough from it), towed to the kerb outside the nearest police station and clamped; the key fob can't
// fetch it; the release fee at the car gets it back. Going to jail from its driving seat impounds it too; paying the
// fine leaves it where they stopped you. Saved; the clamp's drawn on the wheel.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('impound: ditched while wanted, found, clamped at the station, the fob refuses, paid off; jail from the seat', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 640 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; cars.length = 0; owned.cars.length = 0; tod = 13; night = 0;
      const st = SERVICES.find(b => b.kind === 'police');
      // a car of ours a few blocks off, driven, then got out of with two stars
      const l = laneNear(st.x + 24, st.y + 0.5), c = spawnOwnedCar('car_sedan', l.x, l.y, l.hx, l.hy);
      me = c; c.player = true; c.parked = false; mode = 'drive'; px = c.x; py = c.y;
      wanted.stars = 2; stepImpound();
      me = null; c.player = false; c.parked = true; mode = 'walk'; stepImpound();
      const out = { marked: !!c.leftWanted };
      // lost them right beside it: they didn't find it
      px = c.x + 1; py = c.y; clearWanted(); out.near = impoundLost(); out.nearImp = !!c.impound;
      // again, and lose them blocks away: found
      me = c; c.player = true; mode = 'drive'; wanted.stars = 2; stepImpound(); me = null; c.player = false; c.parked = true; mode = 'walk'; stepImpound();
      px = c.x + 6; py = c.y + 8; clearWanted();
      const was = [c.x, c.y]; out.lost = impoundLost();
      out.impound = c.impound && { ...c.impound }; out.parked = c.parked; out.moved = Math.hypot(c.x - was[0], c.y - was[1]);
      out.atStation = { dx: Math.abs(c.x - st.door[0]), dy: Math.abs(c.y - st.lane) };
      out.fob = summonCar('car_sedan')[0];
      const before = [c.x, c.y]; summonCar('car_sedan'); out.fobMoved = Math.hypot(c.x - before[0], c.y - before[1]);
      out.prompt = impoundPrompt(c);
      // E at the car: the HUD's prompt, and E can't get you in
      px = c.x + 0.3; py = c.y + 0.3; out.hud = promptText();
      money = 100; interact(); out.short = { imp: !!c.impound, mode, money };
      // the clamp's drawn: yellow on the kerb-side front wheel
      const yellow = () => { render(0); render(0); return Array.from(BG, b => b >> 4 === YEL).filter(Boolean).length; };
      const side = c.impound.side, ox = -c.hy * side, oy = c.hx * side; px = c.x + c.hx * 0.3 + ox * 0.4; py = c.y + c.hy * 0.3 + oy * 0.4; a = Math.atan2(c.y + c.hy * 0.15 - py, c.x + c.hx * 0.15 - px); pitch = -0.35;
      const withClamp = yellow(); const keep = c.impound; c.impound = null; const without = yellow(); c.impound = keep;
      out.clampCells = withClamp - without;
      // saved with it
      saveGame(); const saved = JSON.parse(localStorage.getItem('ascii-city-save')).cars.find(o => o.model === 'car_sedan');
      out.saved = saved?.impound;
      money = 1000; px = c.x + 0.3; py = c.y + 0.3; interact(); out.paid = { imp: !!c.impound, money, mode };
      if (mode === 'drive') { me = null; c.player = false; c.parked = true; mode = 'walk'; }
      // jail from the driving seat: towed. A fine: left where they stopped you
      const l2 = laneNear(st.x + 16, st.y + 0.5); c.x = l2.x; c.y = l2.y; c.hx = l2.hx; c.hy = l2.hy; parkCar(c);
      me = c; c.player = true; c.parked = false; mode = 'drive'; px = c.x; py = c.y; wanted.stars = 1; wanted.crime = 'speeding';
      money = 0; openBusted(); msgText = ''; bustedChoice('jail');
      out.jail = { imp: !!c.impound, room: mode, said: msgText, atStation: Math.abs(c.y - st.lane) < 0.5 && Math.abs(c.x - st.door[0]) < 4.5 };
      delete c.impound; c.x = l2.x; c.y = l2.y; parkCar(c); mode = 'walk'; room = null;
      me = c; c.player = true; c.parked = false; mode = 'drive'; px = c.x; py = c.y; wanted.stars = 1;
      money = 5000; openBusted(); bustedChoice('fine');
      out.fine = { imp: !!c.impound, dx: Math.hypot(c.x - l2.x, c.y - l2.y), mode };
      return out;
    });
    assert.equal(r.marked, true, 'got out of it while wanted');
    assert.equal(r.near, '', 'lost them right by it: nothing found');
    assert.equal(r.nearImp, false);
    assert.match(r.lost, /found your sedan.*clamped outside the police station/);
    assert.equal(r.impound?.fee, 250);
    assert.ok(r.parked && r.moved > 5, `towed off: ${r.moved}`);
    assert.ok(r.atStation.dx < 4.5 && r.atStation.dy < 0.5, `at the kerb in front of the station: ${JSON.stringify(r.atStation)}`);
    assert.match(r.fob, /clamped in the police impound/);
    assert.equal(r.fobMoved, 0, 'the fob can\'t fetch it');
    assert.match(r.prompt, /release fee for your sedan \(\$250/);
    assert.equal(r.hud, r.prompt, 'the HUD offers it');
    assert.deepEqual(r.short, { imp: true, mode: 'walk', money: 100 }, 'short of the fee: still clamped, and E doesn\'t get you in');
    assert.ok(r.clampCells >= 4, `the clamp drawn: ${r.clampCells} yellow cells`);
    assert.equal(r.saved?.fee, 250, 'saved clamped');
    assert.deepEqual(r.paid, { imp: false, money: 750, mode: 'walk' }, 'paid: unclamped, $250 gone');
    assert.ok(r.jail.imp && r.jail.room === 'room' && r.jail.atStation, JSON.stringify(r.jail));
    assert.match(r.jail.said, /police impound/);
    assert.ok(!r.fine.imp && r.fine.dx < 1 && r.fine.mode === 'walk', `the fine leaves it be: ${JSON.stringify(r.fine)}`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

// the map's places (map-directory.js): an impounded car says so; the street races and the speed cameras are on it
test('map: an impounded car shows as impounded; the races, the speed cameras and the average-speed checks are listed', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; cars.length = 0; owned.cars.length = 0; tod = 23;
      const st = SERVICES.find(b => b.kind === 'police'), l = laneNear(st.x + 24, st.y + 0.5);
      const c = spawnOwnedCar('car_sedan', l.x, l.y, l.hx, l.hy), d = spawnOwnedCar('car_hatch', l.x + 1, l.y, l.hx, l.hy);
      impoundCar(c);
      const places = mapDirectory(), car = places.filter(p => p.kind === 'car').map(p => [p.name, p.status, Math.hypot(p.x - c.x, p.y - c.y) < 0.01 || Math.hypot(p.x - d.x, p.y - d.y) < 0.01]);
      const races = places.filter(p => p.kind === 'race'), all = places.filter(p => p.kind === 'speedcam'), cams = all.filter(p => p.id.startsWith('speedcam:')), avg = all.filter(p => p.id.startsWith('avgcam:'));
      return { car, impText: places.find(p => p.status?.startsWith('Impounded'))?.description,
        races: races.map(p => [p.name, p.category, p.status]), raceSpots: raceSpots().length,
        cams: cams.length, camSpots: speedCams().length, camName: cams[0]?.name, camAt: cams.every(p => speedCams().some(s => s.post[0] === p.x && s.post[1] === p.y)),
        avg: avg.length, avgSpots: avgCams().length, avgName: avg[0]?.name, other: all.length - cams.length - avg.length };
    });
    assert.deepEqual(r.car, [['Your sedan', 'Impounded · $250.00', true], ['Your old hatchback', 'Owned', true]]);
    assert.match(r.impText, /police impound.*\$250\.00 release fee/);
    assert.ok(r.raceSpots >= 3 && r.races.length === r.raceSpots, JSON.stringify(r.races));
    assert.ok(r.races.every(([n, cat, st]) => n && cat === 'activities' && st === '21:00 to 05:00 · on now'), JSON.stringify(r.races));
    assert.ok(r.camSpots >= 10 && r.cams === r.camSpots && r.camAt, `${r.cams} of ${r.camSpots}`);
    assert.match(r.camName, /^Speed camera · [A-Z]/);
    assert.ok(r.avgSpots >= 1 && r.avg === r.avgSpots && r.other === 0, `${r.avg} of ${r.avgSpots} average-speed checks`);
    assert.match(r.avgName, /^Average speed check · [A-Z]/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
