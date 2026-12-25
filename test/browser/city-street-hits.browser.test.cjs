'use strict';
// What cars and people run into in the street: the vehicles parked outside the stations (city/station-bays.js), cars
// against you on foot (city/car-hits-you.js), and the police, who can't go through what stops you (city/traffic.js
// streetOpen, city/crime.js footStep).
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser, page; const errors = [];
test.before(async () => { browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); });
test.after(async () => { await browser?.close(); assert.deepEqual(errors, []); });
const j = (_, x) => page.evaluate(x), ev = x => page.evaluate(x + ';0');
const load = async () => { await page.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href); await ev('devFree(); cars.length = people.length = footCops.length = 0; evTimer = 1e9; T = 100; me = null; mode = "walk"; room = null; paused = true;'); return ev; };

test('an ambulance, fire engine or police car outside its station takes a knock, and is back there later', async () => {
  await load();
  for (const kind of ['amb', 'fire', 'police']) {
    const r = await j(ev, `(() => {
      cars.length = 0; for (const b of SERVICES) { b.real = b.parked = null; b.out = false; }
      const b = SERVICES.find(b => b.kind === '${kind}'); px = b.x; py = b.lane; mode = 'walk'; me = null; stepStationBays(); const walking = cars.length;
      me = addCar({ kind: 'car', type: 'suv', x: b.x + 1.2, y: b.y, hx: -1, hy: 0, player: true, v: 2, travelA: Math.PI }); mode = 'drive'; a = Math.PI; px = me.x; py = me.y;
      stepStationBays(); const c = b.real, there = !!c && c.x === b.x && c.y === b.y && cars.includes(c), ready = bayReady(b);
      let hit = false; for (let k = 0; k < 60; k++) { T += 1 / 60; drive(1 / 60); px = me.x; py = me.y; stepTraffic(1 / 60, T); hit ||= !!c.loose; }
      const moved = Math.hypot(rel(c.x - b.x), rel(c.y - b.y)), slowed = me.v, dmg = c.dmg || 0, stays = b.real === c && b.out && !bayReady(b);
      me.x = me.ex = px = worldCoord(b.x + 300); stepStationBays(); // (well out of sight)
      return { walking, there, ready, hit, moved, slowed, dmg, stays, back: !b.out && !b.real && !cars.includes(c), fresh: !bayCar(b).dmg };
    })()`);
    assert.equal(r.walking, 0, 'nothing near: only scenery');
    assert.ok(r.there && r.ready && r.hit && r.stays, kind + JSON.stringify(r));
    assert.ok(r.moved > (kind === 'fire' ? .02 : .05) && r.dmg > 0 && r.slowed < 2, kind + JSON.stringify(r));
    assert.ok(r.back && r.fresh, kind + JSON.stringify(r));
  }
});

test('driven past, it is untouched, can still be sent out on a call, and goes back to scenery', async () => {
  await load();
  const r = await j(ev, `(() => {
    const b = SERVICES.find(b => b.kind === 'fire'); me = addCar({ kind: 'car', type: 'car', x: b.x + 2, y: b.lane, hx: -1, hy: 0, player: true, v: 0 }); mode = 'drive'; px = me.x; py = me.y;
    stepStationBays(); const real = !!b.real; me.x = me.ex = px = b.x + 8; stepStationBays(); const gone = !b.real && !b.out;
    me.x = me.ex = px = b.x + 2; stepStationBays(); bayTake(b);
    return { real, gone, sent: b.out && !b.real && !cars.some(c => c.bay) };
  })()`);
  assert.deepEqual(r, { real: true, gone: true, sent: true });
});

test('there is a clear way on foot from every station\'s door to the road, past what is parked there', async () => {
  await load();
  const r = await j(ev, `SERVICES.map(b => {
    mode = 'walk'; const step = .04, seen = new Set(), q = [[0, 0]]; let out = null, wide = 0; [px, py] = b.door; body.z = 0;
    const [dx0, dy0] = b.door; seen.add('0,0');
    while (q.length && !out) { const [i, k] = q.shift(); if (dy0 + k * step < b.lane) { out = [i, k]; break; }
      for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = [i + x, k + y], key = n.join(); if (seen.has(key) || Math.abs(n[0]) > 40 || Math.abs(n[1]) > 40) continue; seen.add(key); if (free(dx0 + n[0] * step, dy0 + n[1] * step)) q.push(n); } }
    for (let s = -.8; s <= .8; s += .05) wide += [.1, .2, .3, .4].every(d => !parkedCarAt(dx0 + s, dy0 - d, .04)) ? .05 : 0;
    return { kind: b.kind, detour: out ? Math.abs(out[0]) * step : null, wide };
  })`);
  for (const b of r) { assert.ok(b.detour !== null && b.detour < .4, JSON.stringify(b)); assert.ok(b.wide > (b.kind === 'amb' ? .95 : .85), 'metres of clear doorway: ' + JSON.stringify(b)); }
});

test('on foot every car is solid; one driving into you hurts by its speed and throws you, and never leaves you inside it', async () => {
  await load();
  await ev(`var strip = () => { cars.length = 0; [px, py] = [121, 257]; for (let y = 250; y < 264; y++) for (let x = 110; x < 150; x++) { map[idx(x, y)] = 0; SHOP[idx(x, y)] = null; } for (const L of [solidsB, machinesB, benchesB]) L.forEach(b => b.length = 0); body.z = 0; needs.health = 100; carHit.t = -9; carHit.car = null; carHit.vx = carHit.vy = 0; window.passOut = () => { out = true; }; out = false; }; var out = false;
    var run = v => { strip(); const c = addCar({ kind: 'car', type: 'car', x: 120.4, y: 257, hx: 1, hy: 0, v, travelA: 0 }); let inside = 0; for (let k = 0; k < 90; k++) { T += 1 / 60; c.x = c.ex = c.x + c.v / 60; stepCarHitsYou(1 / 60); if (carOnYou(c)) inside++; } return { hurt: 100 - needs.health, moved: Math.hypot(px - 121, py - 257), inside, out }; };`);
  const slow = await j(ev, 'run(.2)'), town = await j(ev, 'run(1)'), fast = await j(ev, 'run(3)'), hard = await j(ev, 'run(4.5)');
  assert.equal(slow.hurt, 0, 'at a crawl you are only shoved'); assert.ok(slow.inside <= 1);
  assert.ok(town.hurt >= 6 && town.hurt <= 20, 'a bit: ' + JSON.stringify(town)); assert.ok(fast.hurt > town.hurt + 10 && hard.hurt <= 45, JSON.stringify([fast, hard]));
  assert.ok(fast.moved > .2 && !hard.out && fast.inside <= 2, JSON.stringify(fast));
  const solid = await j(ev, `(strip(), addCar({ kind: 'car', type: 'car', x: 121.5, y: 257, hx: 1, hy: 0, v: 0 }), [free(121.5, 257), free(121.5, 257.3), (px = 121.45, free(121.35, 257))])`);
  assert.deepEqual(solid, [false, true, true], 'solid, room beside it, and a way out from inside it');
});

test('the police go round what stops you: officers and cruisers never enter a wall, planter or booth', async () => {
  await load();
  await ev(`for (let y = 250; y < 264; y++) for (let x = 110; x < 150; x++) { map[idx(x, y)] = 0; SHOP[idx(x, y)] = null; } for (const L of [solidsB, machinesB, benchesB]) L.forEach(b => b.length = 0); waysBlocked.clear();
    var wall = { x: 124, y: 257, c: 0, s: 1, hl: 1.2, hw: .1, z0: 0, z1: .3 }; solidsB[bi(Math.floor(124 / 8), Math.floor(257 / 8))].push(wall);
    var inWall = p => Math.abs(rel(p.x - 124)) < .1 && Math.abs(rel(p.y - 257)) < 1.2;`);
  const foot = await j(ev, `(() => { const c = { x: 122, y: 257, ph: 0, chase: true }; let through = 0; for (let k = 0; k < 900 && near(c.x, c.y, 126, 257) > .1; k++) { T += 1 / 60; chaseStep(c, 126, 257, 1 / 60); if (inWall(c)) through++; } return { through, left: near(c.x, c.y, 126, 257) }; })()`);
  assert.equal(foot.through, 0); assert.ok(foot.left < .2, 'and still gets there: ' + JSON.stringify(foot));
  const car = await j(ev, `(() => { px = 128; py = 257; me = null; const c = addCar({ x: 120, y: 257, hx: 1, hy: 0, kind: 'police', patrol: true, pursuit: true, dest: [128, 257] }); let through = 0, best = 9;
    for (let k = 0; k < 1500 && best > .8; k++) { T += 1 / 60; stepPursuitCar(c, 1 / 60); const [hl] = carFootprint(c); if (inWall({ x: c.x + c.hx * hl, y: c.y + c.hy * hl }) || inWall(c)) through++; best = Math.min(best, near(c.x, c.y, 128, 257)); } return { through, best }; })()`);
  assert.equal(car.through, 0, JSON.stringify(car)); assert.ok(car.best < 1, 'and still gets there: ' + JSON.stringify(car));
});

test('a cruiser on its way to you drives round the traffic in its lane, not through it', async () => {
  await load();
  const r = await j(ev, `(() => { for (let y = 250; y < 264; y++) for (let x = 100; x < 170; x++) { map[idx(x, y)] = 0; SHOP[idx(x, y)] = null; } px = 150; py = 257.4;
    const c = addCar({ x: 120, y: 257.4, hx: 1, hy: 0, kind: 'police', patrol: true, pursuit: true, dest: [150, 257.4], v: 1 }), o = addCar({ x: 122, y: 257.4, hx: 1, hy: 0, kind: 'car', type: 'car', parked: true, v: 0 });
    let deep = 0; for (let k = 0; k < 400; k++) { T += 1 / 60; stepTraffic(1 / 60, T, true); deep = Math.max(deep, carContact(c, o)?.depth || 0); } return { deep, x: c.x }; })()`);
  assert.ok(r.deep < .03, JSON.stringify(r)); assert.ok(r.x > 122.6, 'and gets past: ' + JSON.stringify(r));
});

test('at speed a car\'s lights stay on the road right by it, its smoke streams off it, and the cold-day breath of its exhaust is gone', async () => {
  await load();
  const r = await j(ev, `(() => {
    const S = SERVICES[0], l = laneNear(S.x + 20, S.lane); tod = 23; env(0); weather = 'clear'; settings.calmFx = false;
    me = addCar({ kind: 'car', type: 'car', body: BLUE, x: l.x, y: l.y, hx: l.hx, hy: l.hy, player: true, v: 3, travelA: Math.atan2(l.hy, l.hx), look: { glow: GREEN } }); mode = 'drive'; third = true; a = camYaw = me.travelA;
    let off = 0, n = 0; const paint = gridCity; // (what the road is painted with, against where the car is then)
    gridCity = () => { const s = carGlow.find(s => s.r === .2 && s.tint === GREEN && Math.abs(rel(s.x - me.ex)) + Math.abs(rel(s.y - me.ey)) < 9), at = carGlow.filter(s => s.r === .2); n++; off = Math.max(off, at.length ? Math.min(...at.map(s => Math.hypot(rel(s.x - me.ex), rel(s.y - me.ey)))) : 9); paint(); };
    for (let k = 0; k < 10; k++) { T += 1 / 30; me.x = me.ex = worldCoord(me.x + me.hx * .1); me.y = me.ey = worldCoord(me.y + me.hy * .1); px = me.x; py = me.y; renderView(1 / 30); }
    haze.length = 0; me.dmg = 95; carSmokeT = 0; for (let k = 0; k < 20 && !haze.length; k++) { carSmokeT = 0; stepCarDamage(.01); }
    const p = haze.at(-1), carried = (p.vx * me.hx + p.vy * me.hy) / 3; snow = 1; const shapes = v => { let k = 0; const d = drawShape; drawShape = () => k++; me.v = v; me.startT = undefined; drawExhaust(me, 1, 0, 1, 0, .2, .08); drawShape = d; return k; };
    return { off, n, carried, idle: shapes(0), moving: shapes(1.5) };
  })()`);
  assert.ok(r.n === 10 && r.off < .001, 'the light under it: ' + JSON.stringify(r));
  assert.ok(r.carried > .5 && r.carried < 1, JSON.stringify(r)); assert.deepEqual([r.idle, r.moving], [1, 0]);
});
