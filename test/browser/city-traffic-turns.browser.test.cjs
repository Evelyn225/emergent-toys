'use strict';
// Traffic turning at junctions (traffic.js turnArc / laneSpot / turnSpeed): round an arc, not a right angle, slowed
// for it, the body and front wheels following the curve; queueing still on the lanes, so nothing boxes in.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, firefox } = require('playwright');

const PAGE = pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href;
let browser;
test.before(async () => { browser = await (process.env.CITY_TEST_BROWSER === 'firefox' ? firefox : chromium).launch(); });
test.after(async () => { await browser?.close(); });

async function withPage(fn) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(PAGE);
    await page.evaluate(() => { paused = true; tod = 13; env(0); });
    return await fn(page);
  } finally {
    await page.close();
    assert.deepEqual(errors, []);
  }
}

// follow turning cars from 1.4 cells short of the crossing until they're 1.3 along the new lane, in the turn's frame
// (u along the old heading, v along the new; the crossing at 0, 0)
const TRACK = () => {
  const tracks = new Map(), done = [];
  for (let k = 0; k < 20000 && (done.filter(t => t.right).length < 3 || done.filter(t => !t.right).length < 3); k++) {
    stepTraffic(0.02, T += 0.02, true);
    for (const c of cars) {
      if (c.parked || c.loose || c.pursuit || c.ev || c.kind === 'taxi') continue;
      let t = tracks.get(c);
      if (!t && c.nh && (c.nh[0] !== c.hx || c.nh[1] !== c.hy) && c.left < 1.4 && c.left > 1.2) tracks.set(c, t = { h: [c.hx, c.hy], n: c.nh.slice(), at: [c.x + c.hx * c.left, c.y + c.hy * c.left], pts: [] });
      if (!t) continue;
      const dx = rel(c.ex - t.at[0]), dy = rel(c.ey - t.at[1]), u = dx * t.h[0] + dy * t.h[1], v = dx * t.n[0] + dy * t.n[1];
      const y = carYaw(c), ang = Math.atan2(Math.cos(y) * t.n[0] + Math.sin(y) * t.n[1], Math.cos(y) * t.h[0] + Math.sin(y) * t.h[1]);
      t.pts.push({ u, v, ang, speed: c.v, steer: wheelSteer(c) });
      if (v > 1.3 || t.pts.length > 2000) { tracks.delete(c); if (v > 1.3) done.push({ right: t.h[0] * t.n[1] - t.h[1] * t.n[0] > 0, pts: t.pts }); }
    }
  }
  return done;
};

test('a turning car goes round an arc, its body turning with it, slowed for the corner, its wheels steered', async () => {
  await withPage(async page => {
    const tracks = await page.evaluate(`(${TRACK})()`);
    assert.ok(tracks.length >= 4, `turns seen: ${tracks.length}`);
    for (const t of tracks) {
      // mid-turn, it's cut the corner: short of the crossing along the old lane and already over toward the new one
      const mid = t.pts.reduce((b, p) => Math.abs(p.ang - Math.PI / 4) < Math.abs(b.ang - Math.PI / 4) ? p : b);
      assert.ok(mid.u < -0.08 && mid.v > 0.08 && Math.abs(mid.ang - Math.PI / 4) < 0.3, `round the corner, not through it: ${JSON.stringify(mid)}`);
      // the heading never jumps
      for (let k = 1; k < t.pts.length; k++) assert.ok(Math.abs(t.pts[k].ang - t.pts[k - 1].ang) < 0.12, 'the body turns smoothly');
      // slowed: through the corner well under its cruising speed
      const slowest = Math.min(...t.pts.filter(p => p.u > -0.6).map(p => p.speed));
      assert.ok(slowest < 0.75, `slowed for the turn (${slowest})`);
      // front wheels turned the way it's going while it's on the arc
      const steered = t.pts.filter(p => Math.abs(p.steer) > 0.2);
      assert.ok(steered.length > 5 && steered.every(p => Math.sign(p.steer) === (t.right ? 1 : -1)), 'wheels steered into the turn');
    }
  });
});

test('the turn by the kerb is tighter than the one across the traffic (it drives on the left)', async () => {
  await withPage(async page => {
    const tracks = await page.evaluate(`(${TRACK})()`);
    const cut = right => tracks.filter(t => t.right === right).map(t => Math.min(...t.pts.map(p => Math.hypot(p.u, p.v)))); // (how far inside the crossing it passes... the further, the wider the arc)
    const r = cut(true), l = cut(false);
    assert.ok(r.length && l.length, `both kinds seen (${r.length} right, ${l.length} left)`);
    assert.ok(Math.max(...l) < Math.min(...r), `by the kerb ${l}, inside across ${r}`);
  });
});

test('three minutes of the whole city: no collisions and nothing boxed in for good', async () => {
  await withPage(async page => {
    const r = await page.evaluate(() => selfTest(9000));
    assert.equal(r.crashes, 0);
    assert.ok(r.worst < 120, `longest stop ${r.worst}s`);
  });
});
