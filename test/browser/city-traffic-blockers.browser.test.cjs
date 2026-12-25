'use strict';
// Traffic getting round things sat in its lane (traffic.js passOff / BLOCKED): your car stopped in the road, you on foot
// standing in it. Not you waiting at a red light: that's a queue.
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

// an ordinary car mid-block on a straight with a clear road round it; the blocker `ahead` cells in front of it
// (blocker: 'car' your car stopped there, 'walk' you standing there). `red`: the light it's coming up to stays red
const SETUP = ({ blocker, ahead, red }) => {
  const ok = c => !c.parked && !c.ev && !c.pursuit && !c.patrol && c.kind === 'car' && !c.rush && c.left > 4.5 && ROAD[idx(Math.floor(c.x), Math.floor(c.y))] !== 3;
  const nodeOf = c => [c.hx === 0 ? c.x - mod(c.x, 8) : c.B, c.hx === 0 ? c.B : c.y - mod(c.y, 8)];
  const c = cars.find(o => ok(o) && (!red || signalled(...nodeOf(o))));
  // nobody else within 6 cells, its lane or the oncoming one
  for (const o of cars) if (o !== c && Math.hypot(rel(o.x - c.x), rel(o.y - c.y)) < 6) { o.x = worldCoord(o.x + 40); o.ex = o.x; }
  c.off = 0; c.v = 0.6; laneSpot(c);
  const vert = c.hx === 0, dir = c.hx + c.hy, along = vert ? c.y : c.x, line = worldCoord(((dir > 0 ? c.B : c.B + 2) - along) * dir);
  const d = red ? line - 0.4 : ahead, bx = worldCoord(c.x + c.hx * d), by = worldCoord(c.y + c.hy * d);
  if (red) { const nx = vert ? c.x - mod(c.x, 8) : c.B, ny = vert ? c.B : c.y - mod(c.y, 8); while (!(light(nx, ny, vert, T) === 'R' && light(nx, ny, vert, T + 7) === 'R')) T += 0.25; }
  if (blocker === 'car') {
    const m = cars.find(o => o !== c && !o.parked && o.kind === 'car' && !o.ev && !o.patrol);
    m.player = true; me = m; mode = 'drive'; m.x = m.ex = bx; m.y = m.ey = by; m.hx = c.hx; m.hy = c.hy; m.v = 0; m.off = 0; m.laneYaw = null;
  } else { mode = 'walk'; me = null; }
  px = bx; py = by;
  window.__t = { c, bx, by };
};
const RUN = secs => {
  const { c, bx, by } = __t;
  let passed = false, touched = 0, out = 0;
  for (let k = 0; k < secs / 0.02; k++) {
    stepTraffic(0.02, T += 0.02);
    if (me) { me.x = me.ex = bx; me.y = me.ey = by; me.v = 0; px = bx; py = by; if (carContact(c, me)) touched++; }
    else if (carPersonOverlap(c, { x: px, y: py }, c.ex, c.ey, Math.cos(carYaw(c)), Math.sin(carYaw(c)))) touched++;
    out = Math.min(out, c.off);
    if (rel(c.x - bx) * c.hx + rel(c.y - by) * c.hy > 0.7) passed = true;
  }
  return { passed, touched, out };
};

for (const blocker of ['car', 'walk']) {
  test(`traffic comes up behind ${blocker === 'car' ? 'your car stopped' : 'you standing'} in the road, then pulls out round it`, async () => {
    await withPage(async page => {
      await page.evaluate(`(${SETUP})({ blocker: '${blocker}', ahead: 2 })`);
      const r = await page.evaluate(`(${RUN})(20)`);
      assert.ok(r.passed, `got by: ${JSON.stringify(r)}`);
      assert.equal(r.touched, 0, 'without touching');
      assert.ok(r.out < -0.15 && r.out > -0.6, `out round it, without going over into the oncoming lane: ${r.out}`);
    });
  });
}

test('waiting behind you at a red light, it waits: no pulling out round you', async () => {
  await withPage(async page => {
    await page.evaluate(`(${SETUP})({ blocker: 'car', red: true })`);
    const r = await page.evaluate(`(${RUN})(6)`);
    assert.equal(r.passed, false);
    assert.ok(r.out > -0.05, `stayed in its lane: ${r.out}`);
  });
});
