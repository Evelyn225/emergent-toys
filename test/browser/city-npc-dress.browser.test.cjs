'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, firefox } = require('playwright');

const PAGE = pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href;
let browser;
test.before(async () => {
  const engine = process.env.CITY_TEST_BROWSER === 'firefox' ? firefox : chromium;
  browser = await engine.launch();
});
test.after(async () => { await browser?.close(); });

async function withPage(fn) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(PAGE);
    await page.evaluate(() => { paused = true; env(0); render(0); });
    await fn(page);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

test('every shop keeper is dressed for the trade: the cafe in an apron, the bank in a suit, the rest with a badge', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const out = {};
    for (const kind of Object.keys(ROOM_DEFS)) {
      const d = ROOM_DEFS[kind];
      if (!d.keeper || d.home) continue;
      const room = makeRoom(kind, { word: 'X', neon: GREEN }), staff = room.props.filter(p => p.staff);
      out[kind] = staff.map(p => ({ apron: !!p.fig.apron, top: p.fig.top, badge: !!p.fig.badge, d: Math.hypot(p.x - d.keeper[0], p.y - d.keeper[1]) }));
    }
    return out;
  });
  const kinds = Object.keys(r);
  assert.ok(kinds.length > 60, kinds.length);
  // (the strip club's keeper is behind the bar, nowhere near its keeper spot: nobody there is redressed)
  for (const k of kinds) if (k !== 'stripclub') assert.equal(r[k].length, 1, k);
  for (const k of ['cafe', 'diner', 'bakery', 'sushibar', 'grocer', 'florist']) assert.ok(r[k][0].apron, k);
  for (const k of ['bank', 'hotel', 'jeweler']) assert.equal(r[k][0].top, 'suit', k);
  assert.equal(r.pharmacy[0].top, 'coat');
  for (const k of ['records', 'toys', 'video']) assert.ok(r[k][0].badge && !r[k][0].apron, k);
}));

test('when it rains people on the street put umbrellas up, and take them down once it stops', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const crowd = Array.from({ length: 300 }, (_, i) => ({ seed: i * 104729 + 7, shirt: BLUE, pants: GRAY }));
    const count = () => crowd.reduce((n, m) => n + (streetLook(m).carry === 'umbrella'), 0);
    rain = 0; const dry = count();
    rain = 0.8; const wet = count();
    rain = STREET_RAIN * 0.8; const easing = count(); // (still up: it hasn't really stopped)
    rain = 0; const after = count();
    return { dry, wet, easing, after };
  });
  assert.equal(r.dry, 0, JSON.stringify(r));
  assert.ok(r.wet > 150, JSON.stringify(r));
  assert.equal(r.easing, r.wet, JSON.stringify(r));
  assert.equal(r.after, 0, JSON.stringify(r));
}));
