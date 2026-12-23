'use strict';
// Crashes, doors, the engine starting and stopping, and horns, recorded (car-shots.js), and what plays without them.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http'), { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..'); let server, browser, origin;
// (the real ones are bought and not in the repository: two seconds of a plain hum stands in for each)
const N = 48000, hum = Buffer.alloc(44 + N * 2); hum.write('RIFF', 0); hum.writeUInt32LE(36 + N * 2, 4); hum.write('WAVEfmt ', 8); hum.writeUInt32LE(16, 16); hum.writeUInt16LE(1, 20); hum.writeUInt16LE(1, 22);
hum.writeUInt32LE(24000, 24); hum.writeUInt32LE(48000, 28); hum.writeUInt16LE(2, 32); hum.writeUInt16LE(16, 34); hum.write('data', 36); hum.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) hum.writeInt16LE(Math.round(8000 * Math.sin(i * Math.PI / 60)), 44 + i * 2);
let have = true;
test.before(async () => {
  server = http.createServer((q, r) => { const f = path.resolve(root, '.' + decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (/\/vehicles\/\w+\.ogg$/.test(q.url)) { r.writeHead(have ? 200 : 404, { 'Content-Type': 'audio/wav' }); return r.end(have ? hum : ''); }
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'application/javascript' }[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
test.after(async () => { await browser?.close(); server?.closeAllConnections(); if (server) await new Promise(ok => server.close(ok)); });
async function play(recorded, run) {
  have = recorded; const page = await browser.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await page.route('https://**', r => r.abort());
    await page.goto(origin + '/ascii-city.html');
    await page.evaluate(() => { paused = false; room = null; mode = 'walk'; me = null; cars.length = people.length = footCops.length = 0; env(0); audioStart();
      window.heard = []; const shot0 = carShot, clip0 = playClip; carShot = (names, ...o) => { const v = shot0(names, ...o); if (v) heard.push(names[0].replace(/_\d+$/, '')); return v; }; playClip = (n, ...o) => { heard.push('old ' + n); return clip0(n, ...o); };
      window.car = o => { const c = { kind: 'car', type: 'car', x: px, y: py + .3, ex: px, ey: py + .3, hx: 1, hy: 0, v: 0, slipF: 0, slipR: 0, ...o }; cars.push(c); return c; };
      window.tick = () => { T += 1 / 60; tickCarShots(actx.currentTime, .06); tickHorns(1 / 60, actx.currentTime); };
      window.take = () => heard.splice(0); window.c = car({ parked: true }); });
    await page.waitForFunction(() => actx.state === 'running', null, { polling: 25 });
    if (recorded) await page.waitForFunction(() => { tick(); return [...Object.values(CAR_SHOTS).flatMap(s => s[0]), 'car_start', 'car_stop', 'car_horn_long', 'truck_horn_long', 'guardrail_scrape_loop', 'car_alarm_loop'].every(n => carClips[n]); }, null, { polling: 25, timeout: 15000 });
    await run(page); assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

test('getting in and out: doors, and the engine started only if it was off; bailing out, nobody shuts the door', () => play(true, async page => {
  const r = await page.evaluate(() => {
    const out = {}, get = (k, m = 'drive') => { me = k; mode = m; k.parked = false; tick(); return take(); }, leave = (k, v = 0) => { me = null; mode = 'walk'; k.parked = true; k.v = v; tick(); return take(); };
    take(); out.parked = get(c); out.cranking = carStartShare(c, actx.currentTime); out.caught = carStartShare(c, actx.currentTime + 2); out.still = (tick(), take()); out.left = leave(c);
    out.again = get(c); out.bail = leave(c, 1);
    const moving = car(); tick(); take(); out.running = get(moving); out.share = carStartShare(moving, actx.currentTime); leave(moving);
    const cab = car(); tick(); take(); out.cab = get(cab, 'taxi'); out.cabLeft = leave(cab);
    const van = car({ type: 'van', parked: true }); tick(); take(); out.van = get(van);
    van.wrecked = true; out.wrecked = leave(van); return out;
  });
  assert.deepEqual(r.parked, ['door_open', 'door_close', 'car_start']); assert.equal(r.cranking, 0); assert.equal(r.caught, 1); assert.deepEqual(r.still, []); assert.deepEqual(r.left, ['door_open', 'door_close', 'car_stop']);
  assert.deepEqual(r.again, r.parked); assert.deepEqual(r.bail, ['door_open']); assert.deepEqual(r.running, ['door_open', 'door_close']); assert.equal(r.share, 1);
  assert.deepEqual(r.cab, ['door_open', 'door_close']); assert.deepEqual(r.cabLeft, ['door_open', 'door_close']); assert.deepEqual(r.van.slice(0, 2), ['truck_door_open', 'truck_door_close']); assert.deepEqual(r.wrecked, []);
}));

test('crashes: by what you hit, how hard and which way; one knock heard once; the traffic\'s near you, not far off; a scrape that stops', () => play(true, async page => {
  const r = await page.evaluate(() => {
    const out = {}, hit = (...a) => { T += 1; carCrashSound(...a); return take().join(); }; me = c; mode = 'drive'; tick(); take(); c.v = 1.5;
    out.touch = hit(c, .1, 'wall', 1, 0); out.bump = hit(c, .5, 'car', 1, 0); out.car = hit(c, 1.3, 'car', 1, 0); out.wall = hit(c, 1.3, 'wall', 1, 0); out.side = hit(c, 1.3, 'car', 0, 1); c.v = 3; out.swipe = hit(c, 1.3, 'wall', 0, 1); out.heavy = hit(c, 2.5, 'wall', 1, 0); out.body = hit(c, 1.5, 'body');
    T += 1; for (let i = 0; i < 5; i++) { T += 1 / 60; carCrashSound(c, .5, 'wall', 1, 0); } out.once = take().length; T += 1 / 60; carCrashSound(c, 1.5, 'wall', 1, 0); out.harder = take().length;
    const o = car({ x: px + .8 }), far = car({ x: worldCoord(px + 40) }); out.theirs = hit(o, 1.3, 'car', 1, 0); out.far = hit(far, 1.3, 'car', 1, 0);
    carScrapeSound(2); tick(); out.scraping = !!carGrind?.loop; return out;
  });
  assert.deepEqual(r, { touch: '', bump: 'fender_bender', car: 'crash_car', wall: 'crash_wall', side: 'crash_side', swipe: 'side_swipe', heavy: 'crash_heavy', body: 'body_hit', once: 1, harder: 1, theirs: 'crash_car', far: '', scraping: true });
  await page.waitForFunction(() => { T += .05; tick(); return !carGrind; }, null, { polling: 25, timeout: 10000 });
}));

test('the horn: recorded, at the car\'s own note, for as long as it\'s held; a fire engine\'s its own', () => play(true, async page => {
  const r = await page.evaluate(() => {
    me = c; mode = 'drive'; tick(); c.horn = true; tick(); const v = hornVoices.find(q => q.at?.mine), out = { recorded: v.at.recorded, name: v.rec.name, loops: v.rec.s.loop, len: v.rec.s.buffer.duration };
    const d = v.rec.s.buffer.getChannelData(0); let step = 0; for (let i = 1; i < d.length; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1])); out.seam = Math.abs(d[0] - d[d.length - 1]) / step;
    c.horn = false; tick(); out.after = hornVoices.some(q => q.rec); const fire = car({ kind: 'fire', type: 'fire', x: px + 1 }); honk(fire, 1); tick(); out.fire = hornVoices.find(q => q.c === fire)?.rec.name; return out;
  });
  assert.equal(r.recorded, true); assert.equal(r.name, 'car_horn_long'); assert.equal(r.loops, true); assert.ok(r.len > .5, `long enough to go round: ${r.len}`); assert.ok(r.seam < 1.5, `no click at the join: ${r.seam}`); assert.equal(r.after, false); assert.equal(r.fire, 'truck_horn_long');
}));

test('without the recordings: the old crash and the built horn, and no silence at the wheel', () => play(false, async page => {
  const r = await page.evaluate(() => { tick(); take(); me = c; mode = 'drive'; c.parked = false; tick(); const out = { doors: take(), share: carStartShare(c, actx.currentTime) }; carCrashSound(c, 1.5, 'wall', 1, 0); out.crash = take(); c.horn = true; tick(); out.horn = hornVoices.find(q => q.at?.mine).at; return out; });
  assert.deepEqual(r.doors, []); assert.equal(r.share, 1); assert.deepEqual(r.crash, ['old crash']); assert.equal(r.horn.recorded, false); assert.ok(r.horn.gain > .02);
}));

test('sirens, the alarm and a car blowing up: each its own recording, a cruiser close behind you yelping; swapped in once they load', () => play(true, async page => {
  const r = await page.evaluate(async () => {
    const out = {}, wait = async ok => { for (let i = 0; i < 400 && !ok(); i++) { T += .02; tickSirens(false); await new Promise(f => setTimeout(f, 20)); } }, name = q => sirens.get(q)?.name;
    cars.length = 0; const at = (d, o) => { const q = car({ x: worldCoord(px + d), ...o }); q.ex = q.x; q.ey = q.y; return q; };
    const amb = at(3, { kind: 'amb', type: 'amb', ev: true, state: 'out' }), fire = at(4, { kind: 'fire', type: 'fire', ev: true, state: 'out' }), cop = at(12, { kind: 'police', patrol: true, pursuit: true });
    tickSirens(false); out.first = !!sirens.get(amb) && !sirens.get(amb).recorded; // (the built one meanwhile)
    await wait(() => name(amb) && name(fire) && name(cop)); out.names = [amb, fire, cop].map(name);
    cop.x = cop.ex = worldCoord(px + 3); await wait(() => name(cop) === 'police_yelp_loop'); out.close = name(cop); cop.x = cop.ex = worldCoord(px + 6.5); tickSirens(false); out.edge = name(cop); cop.x = cop.ex = worldCoord(px + 12); tickSirens(false); out.away = name(cop);
    amb.state = 'back'; tickSirens(false); out.off = sirens.has(amb); out.count = sirens.size;
    const parked = at(1, { parked: true, alarmT: T }); tickCarAlarms(); out.alarm = carAlarms.get(parked)?.recorded; delete parked.alarmT; tickCarAlarms(); out.quiet = carAlarms.size;
    take(); carBang(parked); out.blast = take().includes('car_explosion'); return out;
  });
  assert.deepEqual(r, { first: true, names: ['ambulance_loop', 'fire_truck_loop', 'police_wail_loop'], close: 'police_yelp_loop', edge: 'police_yelp_loop', away: 'police_wail_loop', off: false, count: 2, alarm: true, quiet: 0, blast: true });
}));

test('without the recordings: the built sirens, alarm and blast', () => play(false, async page => {
  const r = await page.evaluate(() => { cars.length = 0; const amb = car({ x: worldCoord(px + 3), kind: 'amb', type: 'amb', ev: true, state: 'out' }), c = car({ parked: true, alarmT: T }); amb.ex = amb.x; tickSirens(false); tickCarAlarms(); const out = { siren: sirens.get(amb)?.recorded, alarm: carAlarms.get(c)?.recorded }; take(); carBang(c); out.blast = take().includes('old crash'); return out; });
  assert.deepEqual(r, { siren: false, alarm: false, blast: true });
}));
