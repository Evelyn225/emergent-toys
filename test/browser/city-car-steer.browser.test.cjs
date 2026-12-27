'use strict';
// How the traffic steers (city/car-steer.js), frame by frame in the real city: a car only changes the way it points by
// rolling with its wheels turned (no spinning on the spot, no sliding sideways), stays off the pavement round a corner,
// and goes round you or a parked car on the road side, backing up first if it's too close, without turning round.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser; test.before(async () => browser = await chromium.launch()); test.after(async () => browser?.close());
async function fixture(run) {
  const p = await browser.newPage({ viewport: { width: 640, height: 360 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
  try { await p.addInitScript(() => requestAnimationFrame = () => 0); await p.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
    await p.evaluate(() => { resize(); paused = false; room = me = null; mode = 'walk'; tod = 13; weather = 'clear'; storm = snow = rain = wet = 0; env(0); evTimer = 1e9; let s = 5; Math.random = () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296);
      const turn = a => mod(a + Math.PI, 2 * Math.PI) - Math.PI, dt = 1 / 60;
      // drive on for `secs`, watching car c: spin: most it turned in a frame it didn't move in; slide: the most sideways of any move; lock: the tightest it turned; kerb: frames with a corner on the pavement
      window.watch = (c, secs, done = () => false) => { const r = { spin: 0, slide: 0, lock: 0, kerb: 0, touch: 0, uturn: false, backed: false, side: 0, t: secs }; let yaw = carYaw(c);
        for (let t = 0; t < secs; t += dt) { const x = c.ex, y = c.ey; T += dt; stepTraffic(dt, T); const a_ = carYaw(c), dx = rel(c.ex - x), dy = rel(c.ey - y), d = Math.hypot(dx, dy), da = Math.abs(turn(a_ - yaw)); yaw = a_;
          if (d < 1e-5) r.spin = Math.max(r.spin, da); else if (d > 1e-3) { r.slide = Math.max(r.slide, Math.abs(dy * Math.cos(a_) - dx * Math.sin(a_)) / d); r.lock = Math.max(r.lock, da / d); }
          const [hl, hw] = carFootprint(c); for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const X = mod(c.ex + Math.cos(a_) * hl * u - Math.sin(a_) * hw * v, 8), Y = mod(c.ey + Math.sin(a_) * hl * u + Math.cos(a_) * hw * v, 8), on = q => q > .25 && q < 1.75; if (!on(X) && !on(Y)) r.kerb++; }
          if (mode === 'walk' && carPersonOverlap(c, { x: px, y: py }, c.ex, c.ey, Math.cos(a_), Math.sin(a_))) r.touch++;
          if (cars.some(o => o !== c && o.parked && near(o.ex, o.ey, c.ex, c.ey) < 1 && carContact(c, o))) r.touch++;
          r.uturn ||= !!c.uturn; r.backed ||= c.v < 0; if (Math.abs(c.off) > Math.abs(r.side)) r.side = c.off; if (done()) { r.t = t; break; } } return r; };
      // somewhere with a car like that near, nobody else about
      window.find = ok => { for (let n = 0; n < 600; n++) { const l = randomLane(); px = worldCoord(l.x + (l.hy ? 3 : 0)); py = worldCoord(l.y + (l.hx ? 3 : 0)); for (let k = 0; k < 6; k++) { T += dt; stepTraffic(dt, T); }
        const c = cars.find(c => c.kind === 'car' && !c.ev && !c.parked && !c.loose && !c.uturn && !c.pit && !c.gas && Math.abs(c.off) < .06 && c.v > .3 && near(c.x, c.y, px, py) < 14 && ok(c)); if (!c) continue;
        for (const m of people) m.hidden = true; const keep = cars.slice(); cars.length = 0; cars.push(c); c.back = () => { cars.length = 0; cars.push(...keep); for (const m of people) m.hidden = false; }; return c; } }; });
    await run(p); assert.deepEqual(errors, []); } finally { await p.close(); }
}
const steered = r => r.spin < 1e-4 && r.slide < .15 && r.lock < 3.2;
test('round a corner, either way: on its wheels, and never over the pavement', () => fixture(async p => {
  const r = await p.evaluate(() => [1, -1, 1, -1, 1, -1].map(side => { const c = find(c => turnSide(c.hx, c.hy, ...c.nh) === side && c.left > 1.6 && c.left < 2.6), h = c.nh.slice(); px = worldCoord(c.x + 5); py = worldCoord(c.y + 5); mode = 'x'; const w = watch(c, 24, () => c.hx === h[0] && c.hy === h[1] && !c.turned); mode = 'walk'; c.back(); return { side, ...w }; }));
  for (const q of r) assert.ok(steered(q) && q.kerb === 0 && q.t < 24, JSON.stringify(q));
}));
for (const what of ['you, standing', 'a parked car']) test(`${what} in the road: it goes round on the road side, on its wheels, without touching or turning back`, () => fixture(async p => {
  const r = await p.evaluate(you => [1.4, .75, .64, 2, 1.2, .9].map((far, n) => { const c = find(c => c.left > 4.2 && c.left < 6.4), side = [0, .04, 0, -.06, .05, 0][n], h = [c.hx, c.hy]; if (!you) far += .25; if (far < 1) c.v = .05;
    const x = worldCoord(c.x + c.hx * far + c.hy * side), y = worldCoord(c.y + c.hy * far - c.hx * side); if (you) { px = x; py = y; } else { addCar({ x, y, hx: c.hx, hy: c.hy, parked: true, type: 'sedan' }); px = worldCoord(x - c.hy * 3); py = worldCoord(y + c.hx * 3); }
    const w = watch(c, 25, () => rel(c.ex - x) * h[0] + rel(c.ey - y) * h[1] > .7); c.back(); return { far, ...w }; }), what[0] === 'y');
  for (const q of r) assert.ok(steered(q) && !q.touch && !q.uturn && !q.kerb && q.side < -.2 && q.t < 25, JSON.stringify(q));
}));
