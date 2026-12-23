'use strict';
// The recorded engines and tyres heard in the game (car-samples.js): your car's and the traffic's, and the built sound without them.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http'), { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..'); let server, browser, origin, refuse = null;
// (the real ones are bought and not in the repository: a second of a plain hum stands in for each)
const hum = Buffer.alloc(44 + 48000); hum.write('RIFF', 0); hum.writeUInt32LE(48036, 4); hum.write('WAVEfmt ', 8); hum.writeUInt32LE(16, 16); hum.writeUInt16LE(1, 20); hum.writeUInt16LE(1, 22);
hum.writeUInt32LE(24000, 24); hum.writeUInt32LE(48000, 28); hum.writeUInt16LE(2, 32); hum.writeUInt16LE(16, 34); hum.write('data', 36); hum.writeUInt32LE(48000, 40);
for (let i = 0; i < 24000; i++) hum.writeInt16LE(Math.round(8000 * Math.sin(i * Math.PI / 60)), 44 + i * 2);
test.before(async () => {
  server = http.createServer((q, r) => { const f = path.resolve(root, '.' + decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (/\/vehicles\/\w+\.ogg$/.test(q.url)) { if (refuse?.(path.basename(q.url, '.ogg').replace('_loop', ''))) { r.writeHead(503); return r.end(); } r.writeHead(200, { 'Content-Type': 'audio/wav' }); return r.end(hum); }
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'application/javascript' }[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok)); origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});
test.after(async () => { await browser?.close(); server?.closeAllConnections(); if (server) await new Promise(ok => server.close(ok)); });
async function drive(run, setup) {
  const page = await browser.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await page.route('https://**', r => r.abort()); if (setup) await setup(page);
    await page.goto(origin + '/ascii-city.html');
    await page.evaluate(() => { paused = false; room = null; cars.length = people.length = 0; env(0); audioStart();
      window.car = o => ({ kind: 'car', type: 'car', x: px, y: py, hx: 1, hy: 0, v: 0, slipF: 0, slipR: 0, ...o });
      window.hear = (c, o = {}) => { Object.assign(c, o); T += 1 / 60; c.rpmT = T; tickCarAudio(c, 1 / 60, actx.currentTime, .06); return { ...carSnd.at, pack: carSnd.engine.pack, loops: carSnd.engine.loops.length, tyres: carSnd.tyres.loops.length }; }; });
    await page.waitForFunction(() => actx.state === 'running', null, { polling: 25 }); await run(page); assert.deepEqual(errors, []);
  } finally { await page.close(); }
}
const until = (page, fn, arg) => page.waitForFunction(fn, arg, { polling: 25, timeout: 15000 });

test('your car: built until its recordings are in, then recorded; another engine, another recording; out of it, nothing left running', () => drive(async page => {
  await page.evaluate(() => { window.c = car(); window.first = hear(c, { rpm: 3000, load: 1 }); });
  await until(page, () => hear(c).recorded);
  const r = await page.evaluate(async () => {
    const wait = ms => new Promise(ok => setTimeout(ok, ms)), out = { first: first.recorded, pack: hear(c).pack, loops: hear(c).loops };
    await wait(400); hear(c); out.built = carSnd.built.gain.value; out.heard = carSnd.engine.loops.map(l => l.g.gain.value > .01);
    out.grip = hear(c).tyres; hear(c, { v: 2, slipR: 2.2 }); return out;
  });
  assert.equal(r.first, false); assert.equal(r.pack, 'car'); assert.equal(r.loops, 6); assert.ok(r.built < .01, `the built engine's still at ${r.built}`);
  assert.deepEqual(r.heard, [false, true, true, false, false, false]); assert.equal(r.grip, 0);
  await until(page, () => hear(c, { v: 2, slipR: 2.2 }).tyres === 2);
  await page.evaluate(() => { window.s = car({ type: 'sports' }); }); await until(page, () => { const h = hear(s, { rpm: 5000, load: 1 }); return h.recorded && h.pack === 'sports_car'; });
  assert.deepEqual(await page.evaluate(() => { tickCarAudio(null, 1 / 60, actx.currentTime, 0); return [carSnd.engine.loops.length, carSnd.tyres.loops.length]; }), [0, 0]);
}));
test('the traffic: a car near you is recorded too, and lets go of its loops when it has gone', () => drive(async page => {
  await page.evaluate(() => { mode = 'walk'; me = null; window.t = car({ x: px + .5, v: 1, type: 'pickup' }); cars.push(t); });
  await until(page, () => { T += 1 / 60; tickTrafficAudio(1 / 60, actx.currentTime); return trafficVoices.some(v => v.car === t && v.at.recorded && v.engine.pack === 'muscle_car'); });
  assert.equal(await page.evaluate(() => { cars.length = 0; tickTrafficAudio(1 / 60, actx.currentTime); return trafficVoices.reduce((n, v) => n + v.engine.loops.length + v.tyres.loops.length, 0); }), 0);
}));
test('without the recordings the built engine and squeal carry on', () => drive(async page => {
  const r = await page.evaluate(async () => { const c = car(); let h; for (let i = 0; i < 20; i++) { h = hear(c, { rpm: 4000, load: 1, v: 2, slipR: 2.2 }); await new Promise(ok => setTimeout(ok, 40)); } return { h, built: carSnd.built.gain.value, squeal: carSnd.sq.gain.value }; });
  assert.equal(r.h.recorded, false); assert.ok(r.built > .99); assert.ok(r.squeal > .05);
}, page => page.route('**/vehicles/**', r => r.fulfill({ status: 404 }))));
test('a recording that fails is asked for again, and one that never comes is given up on', () => { const asked = {}; return drive(async page => {
  await page.evaluate(() => { CAR_SOUND_RETRY.failed = .1; window.c = car(); });
  await until(page, () => hear(c, { rpm: 3000, load: 1 }).recorded);
  await page.evaluate(() => { window.s = car({ type: 'sports' }); }); const end = Date.now() + 15000; while ((asked.sports_car_idle || 0) < 3 && Date.now() < end) { await page.evaluate(() => hear(s)); await page.waitForTimeout(40); }
  for (let i = 0; i < 8; i++) { await page.evaluate(() => hear(s)); await page.waitForTimeout(40); }
  assert.equal(asked.car_mid, 2); assert.equal(asked.car_low, 1); assert.equal(asked.sports_car_idle, 3); assert.equal(await page.evaluate(() => hear(s).recorded), false);
}, () => { refuse = n => { asked[n] = (asked[n] || 0) + 1; return n === 'car_mid' && asked[n] === 1 || n === 'sports_car_idle'; }; }).finally(() => { refuse = null; }); });
