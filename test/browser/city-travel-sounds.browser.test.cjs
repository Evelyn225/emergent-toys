'use strict';
// The road, the wind, the turbo, trains, aeroplanes, the race countdown and the auto shop, recorded (travel-sounds.js), and what plays without them.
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
    await page.evaluate(() => { paused = false; room = null; mode = 'walk'; me = null; cars.length = people.length = footCops.length = aircraft.length = 0; wet = rain = snow = snowCover = 0; env(0); audioStart();
      window.heard = []; const shot0 = carShot, tone0 = tone, burst0 = burst;
      carShot = (names, ...o) => { const v = shot0(names, ...o); if (v) heard.push(names[0].replace(/_0\d$/, '')); return v; }; tone = (...o) => { heard.push('tone'); return tone0(...o); }; burst = (...o) => { heard.push('burst'); return burst0(...o); };
      window.take = () => heard.splice(0); window.on = () => [...soundLoops].filter(([, v]) => v.tick === soundLoopTick && v.at > .0005).map(([, v]) => v.name.replace('_loop', '')).sort();
      window.c = { kind: 'car', type: 'car', x: px, y: py, ex: px, ey: py, hx: 1, hy: 0, v: 2, slipF: 0, slipR: 0, rpm: 3000, load: .3 };
      window.drv = o => { Object.assign(c, o); T += 1 / 60; c.rpmT = T; tickCarAudio(c, 1 / 60, actx.currentTime, .06); const out = { loops: on(), built: carSnd.at.roll.built.gain, rec: carSnd.at.roll.rec }; tickSoundLoops(actx.currentTime); return { ...out, kinds: [...out.rec.kinds], wet: out.rec.wet, wind: out.rec.wind }; };
      window.under = (...k) => ({ surf: k.length > 1 ? k : [k[0], k[0], k[0], k[0]] }); });
    await page.waitForFunction(() => actx.state === 'running', null, { polling: 25 });
    if (recorded) await page.waitForFunction(() => [...Object.values(ROAD_LOOPS).map(l => l[0]), 'wind_slow_loop', 'wind_fast_loop', ...TURBO_BLOW, ...EXHAUST_POPS, ...Object.values(TRAIN_FILES), 'train_clack_loop', 'metro_ride_loop', 'jet_engine_loop', 'propeller_plane_loop',
      'countdown_beep', 'countdown_go', ...WRENCH, 'hood_open', 'hood_close'].map(n => carFile(n)).every(Boolean), null, { polling: 30 });
    await run(page); assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

test('the road: each ground its own recording, boards still built; a puddle only hisses; the wind; all gone when you get out', () => play(true, async page => {
  const r = await page.evaluate(async () => {
    const out = {}; for (const k of ['road', 'gravel', 'grass', 'sand', 'metal', 'wood']) { drv(under(k)); drv(); out[k] = drv(); }
    out.half = drv(under('road', 'gravel', 'road', 'gravel')).loops; out.air = drv({ ...under('gravel'), flying: true }).loops; c.flying = false;
    wet = 1; out.wet = drv(under('road')); wet = 0; take(); out.puddle = drv(under('puddle')).loops; drv(); out.splash = take(); drv(under('road'));
    out.still = drv({ ...under('road'), v: 0 }).loops;
    drv({ v: 3 }); const end = Date.now() + 8000; while (soundLoops.size && Date.now() < end) { tickCarAudio(null, 1 / 60, actx.currentTime, 0); tickSoundLoops(actx.currentTime); await new Promise(f => setTimeout(f, 50)); } out.left = soundLoops.size;
    return out;
  });
  const ground = { road: 'asphalt_roll', gravel: 'gravel_roll', grass: 'grass_roll', sand: 'sand_roll', metal: 'metal_bridge_roll' };
  for (const [k, name] of Object.entries(ground)) { assert.ok(r[k].loops.includes(name) && r[k].loops.filter(n => n.endsWith('_roll')).length === 1, `${k}: ${r[k].loops}`); assert.equal(r[k].built, 0, `${k}: nothing built under it`); assert.ok(r[k].wind); }
  assert.ok(r.wood.built > 0 && !r.wood.loops.some(n => n.endsWith('_roll')), 'boards: built');
  assert.ok(r.half.includes('asphalt_roll') && r.half.includes('gravel_roll')); assert.ok(!r.air.some(n => n.endsWith('_roll')), 'nothing rolls in the air');
  assert.ok(r.wet.wet && r.wet.loops.includes('wet_road_roll')); assert.ok(r.puddle.includes('wet_road_roll')); assert.deepEqual(r.splash, [], 'no splash as you hit it: it sounded like a crash');
  assert.deepEqual(r.still, []); assert.equal(r.left, 0, 'let go once you are out');
}));

test('the turbo blows off once each time you lift, a fitted kit too; a car without one never does; pops from the exhaust', () => play(true, async page => {
  const r = await page.evaluate(() => {
    const lift = () => { for (let i = 0; i < 180; i++) drv({ rpm: carEngine(c).red * .9, load: 1 }); take(); for (let i = 0; i < 60; i++) drv({ load: 0 }); return take(); }, blows = h => h.filter(n => n === 'turbo_blow_off').length;
    drv(under('road')); const out = { plain: lift() }; c.tune = { turbo: 'kit' }; c.tuneSpec = null; out.kit = blows(lift()); out.again = blows(lift());
    delete c.tune; c.tuneSpec = null; c.type = 'sports'; const s = lift(); out.sport = blows(s); out.pops = s.filter(n => n === 'backfire').length; out.burst = s.includes('burst'); return out;
  });
  assert.deepEqual(r, { plain: [], kit: 1, again: 1, sport: 1, pops: 1, burst: false });
}));

test('the subway: squeal, doors, the warning and away, in order; the ride; and the el, from its platform and aboard', () => play(true, async page => {
  const r = await page.evaluate(() => {
    const out = {}, tick = () => { const h = tickTrainSounds(actx.currentTime, elTrains(T)), l = on(); tickSoundLoops(actx.currentTime); return [h, l]; };
    enterRoom('station', { st: 0, word: 'X', t0: T }, [23, ST_TRACK - 2.4, -Math.PI / 2]); mode = 'room'; const base = T, loops = {}; take(); const cues = [];
    for (let p = 0; p < 30; p += .05) { T = base + p; tick(); for (const n of take()) cues.push([n, +p.toFixed(1)]); if ([2, 12, 21, 28].some(q => Math.abs(p - q) < .01)) { loops[Math.round(p)] = tick()[1].length; } }
    out.cues = cues; out.loops = loops;
    room.kind = 'train'; room.dest = null; T = base + 45 + 10; tick(); take(); room.dest = 1; room.rideT = 9; const trip = []; for (; room.rideT > 0; room.rideT -= .05) { const [, l] = tick(); trip.push(...take()); if (Math.abs(room.rideT - 5) < .03) out.riding = l; } out.ride = trip;
    room.kind = 'station'; room.t0 = T - 13; tick(); out.arrived = take();
    // the el: from one of its platforms, a train coming in and leaving
    room = null; mode = 'elplat'; const s = EL_STATIONS[1]; plat = { s, tr: 0 }; px = s.x; py = EL_PLAT[0]; eye = EL_TOP + .17; let t0 = T; const at = () => elTrains(T).find(t => t.tr === 0);
    while (!(at().stopped && EL_STATIONS[at().station] === s)) T += .5; while (at().stopped) T -= .5; T -= 5; trainWas = null; tick(); take(); const el = []; let moving = 0; for (let i = 0; i < 400; i++) { T += .05; const [h, l] = tick(); if (h && l.includes('train_clack')) moving++; el.push(...take()); } out.el = el; out.moving = moving > 20;
    px = s.x; py = worldCoord(EL_Y + 60); T += .05; tick(); T += .05; out.far = tick()[1].length;
    mode = 'el'; ride = { tr: 0, k: 0, off: 0 }; while (!(at().left > 12 && at().left < 14 && !at().stopped)) T += .5; tick(); out.aboard = tick()[1]; ride = null; mode = 'walk';
    return out;
  });
  assert.deepEqual(r.cues.map(c => c[0]), ['train_brake_squeal', 'train_doors_open', 'train_door_warning', 'train_doors_close']);
  const [squeal, open, warn, close] = r.cues.map(c => c[1]); assert.ok(squeal < 3.2 && Math.abs(open - 6) < .2 && warn > 15 && close > warn && close < 18, JSON.stringify(r.cues));
  assert.deepEqual(r.loops, { 2: 2, 12: 0, 21: 2, 28: 0 }, 'heard coming and going, not stood there');
  assert.deepEqual(r.ride, ['train_doors_close', 'train_brake_squeal']); assert.deepEqual(r.riding, ['metro_ride', 'train_clack']); assert.deepEqual(r.arrived, ['train_doors_open']);
  assert.deepEqual(r.el, ['train_brake_squeal', 'train_doors_open', 'train_door_warning', 'train_doors_close']); assert.ok(r.moving); assert.equal(r.far, 0); assert.deepEqual(r.aboard, ['metro_ride', 'train_clack']);
}));

test('aeroplanes: a propeller or a jet at the throttle, airliners on the move, nothing from a parked one', () => play(true, async page => {
  const r = await page.evaluate(() => {
    const out = {}, tick = () => { const h = tickPlaneSounds(1 / 60, actx.currentTime, .05), l = on(), rates = [...soundLoops.values()].map(v => v.l.s.playbackRate.value); tickSoundLoops(actx.currentTime); return { h, l }; };
    pilot = { type: 'prop', throttle: 1 }; out.prop = tick(); pilot = { type: 'jet', throttle: .5 }; tick(); out.jet = tick(); pilot = { type: 'heli', rotor: 1 }; tick(); out.heli = tick(); pilot = null; tick();
    const q = addAircraft('airliner', worldCoord(px + 6), py, 0, { gate: 0, z: terrainHeight(px, py) }); out.parked = tick().l; q.state = 'roll'; out.roll = tick().l; q.x = worldCoord(px + 90); tick(); out.far = tick().l; return out;
  });
  assert.deepEqual(r.prop, { h: true, l: ['propeller_plane'] }); assert.deepEqual(r.jet, { h: true, l: ['jet_engine', 'jet_engine'] }); assert.deepEqual(r.heli, { h: false, l: [] });
  assert.deepEqual(r.parked, []); assert.deepEqual(r.roll, ['jet_engine', 'jet_engine']); assert.deepEqual(r.far, []);
}));

test('boxing: a different punch each time a glove lands, duller off the guard; the count and the bell stay blips', () => play(false, async page => {
  const r = await page.evaluate(async () => {
    const clips = [], real = playClip; playClip = (n, g, w, s) => clips.push([n, g, s?.cutoff]); game = { kind: 'bout', g: GAMES.boxing(() => .5, '', { foe: 0 }) }; const out = {};
    for (const e of ['bump', 'miss', 'wall']) { sfxGame(e); out[e] = clips.splice(0); } for (let i = 0; i < 30; i++) sfxGame('bump'); const run = clips.splice(0).map(c => c[0]); out.repeats = run.filter((n, i) => n === run[i - 1]).length; out.kinds = new Set(run).size;
    take(); sfxGame('brick'); out.count = [clips.length, take()]; game = { kind: 'arcade', g: { id: 'snake' } }; sfxGame('miss'); out.arcade = clips.length; game = null; playClip = real;
    out.loaded = (await Promise.all(PUNCHES.map(clipBuffer))).filter(b => b && b.duration > .3).length; return out;
  });
  for (const e of ['bump', 'miss', 'wall']) assert.match(r[e][0][0], /^punch-[1-5]$/); assert.ok(r.miss[0][1] > r.bump[0][1] && r.bump[0][1] > r.wall[0][1]); assert.equal(r.wall[0][2], 500);
  assert.equal(r.repeats, 0); assert.ok(r.kinds >= 3); assert.deepEqual(r.count, [0, ['tone']]); assert.equal(r.arcade, 0); assert.equal(r.loaded, 5);
}));

const small = () => { const out = {}; for (const cue of ['beep', 'go', 'gate']) { race = { cues: [cue] }; take(); raceSounds(); out[cue] = [...new Set(take())]; } race = null; for (const p of ['tyres', 'engine', 'stripe']) { shopSound(p); out[p] = [...new Set(take())]; } return out; };
test('the race countdown, and the auto shop: a wrench, the bonnet for the engine, a spray', () => play(true, async page => {
  assert.deepEqual(await page.evaluate(small), { beep: ['countdown_beep'], go: ['countdown_go'], gate: ['tone'], tyres: ['impact_wrench'], engine: ['hood_open', 'impact_wrench', 'hood_close'], stripe: ['burst'] });
}));

test('without the recordings: the built road, wind, train, engine and beeps', () => play(false, async page => {
  const r = await page.evaluate(small); assert.deepEqual([r.beep, r.go, r.tyres], [['tone'], ['tone'], []]);
  const s = await page.evaluate(() => { const d = drv(under('gravel')); pilot = { type: 'jet', throttle: 1 }; const plane = tickPlaneSounds(1 / 60, actx.currentTime, .05); pilot = null; enterRoom('station', { st: 0, word: 'X', t0: T - 2 }, [23, ST_TRACK - 2.4, 0]); mode = 'room'; return { built: d.built > 0, kinds: d.kinds, wind: d.wind, plane, train: tickTrainSounds(actx.currentTime, []), loops: soundLoops.size }; });
  assert.deepEqual(s, { built: true, kinds: [], wind: false, plane: false, train: false, loops: 0 });
}));

test('a burning car: pops till the roar is in, then one loop, quieter further off, gone when it blows up or is put out', () => play(true, async page => {
  const r = await page.evaluate(async () => {
    const out = {}, tick = () => { tickFireSounds(1); const v = [...soundLoops].filter(([k]) => k.startsWith('fire ')).map(([, v]) => v.tick === soundLoopTick ? v.at : 0); tickSoundLoops(actx.currentTime); return v; };
    const near_ = Object.assign(c, { id: 1, ex: px + 1, x: px + 1, fireT: null, dmg: 0 }), far_ = { ...c, id: 2, x: px + 12, ex: px + 12, fireT: 3 }; near_.fireT = 3; cars.push(near_);
    take(); out.before = [tick(), take().includes('burst')];
    await clipBuffer('car-fire.wav'); await new Promise(f => setTimeout(f)); out.loaded = carFireBuf && +carFireBuf.duration.toFixed(2);
    out.near = tick(); out.quiet = !take().includes('burst'); tick(); out.one = soundLoops.size; cars.push(far_); out.two = tick();
    near_.fireT = 0; out.catching = tick()[0]; near_.wrecked = true; far_.fireT = null; out.after = tick();
    const end = Date.now() + 8000; while (soundLoops.size && Date.now() < end) { tick(); await new Promise(f => setTimeout(f, 50)); } out.left = soundLoops.size; return out;
  });
  assert.deepEqual(r.before, [[], true], 'pops first'); assert.equal(r.loaded, 8); assert.ok(r.quiet, 'no pops under the roar'); assert.equal(r.one, 1);
  assert.ok(r.near[0] > .2 && r.two[1] > 0 && r.two[1] < r.near[0] / 2, JSON.stringify(r)); assert.ok(r.catching < r.near[0], 'takes hold');
  assert.deepEqual(r.after, [0, 0]); assert.equal(r.left, 0);
}));
