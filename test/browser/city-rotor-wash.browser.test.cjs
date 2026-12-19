'use strict';
// A helicopter hovering low over open water (marina.js stepWash / rotorWashAt, city-render.js washCell): the sea beaten
// flat under it, rings of ripples running outward, spray; gone once it climbs away, spins down or sits over land.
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
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(PAGE);
    await page.evaluate(() => {
      paused = true; tod = 13; env(0); cars.length = 0; people.length = 0; snow = snowCover = 0;
      let x = 60, y = shoreS(60) + 6; for (let k = 0; k < 40 && !seaAt(x, y); k++) y += 1;
      window.SEA = [x, y];
      window.hover = (props = {}) => {
        aircraft.length = 0; const [hx, hy] = props.at ?? SEA;
        const h = addAircraft('heli', hx, hy, 0); h.state = 'flying'; h.z = 0.3; h.rotor = 1; Object.assign(h, props);
        stepWash(); return h;
      };
    });
    return await fn(page);
  } finally {
    await page.close();
    assert.deepEqual(errors, []);
  }
}

test('a low hover over the sea washes the water under it, and not when high, stopped, ditched or over land', async () => {
  await withPage(async page => {
    const r = await page.evaluate(() => {
      const [x, y] = SEA, at = (dx, dy) => (rotorWashAt(x + dx, y + dy), { ...WASH_HIT });
      const out = {};
      hover(); out.low = washers.length; out.mid = at(0, 0); out.R = washers[0].R; out.past = rotorWashAt(x + washers[0].R + 0.1, y);
      hover({ z: 1.5 }); out.higher = washers[0]?.s; out.wider = washers[0]?.R;
      hover({ z: 3 }); out.high = washers.length;
      hover({ rotor: 0 }); out.stopped = washers.length;
      hover({ ditched: true }); out.ditched = washers.length;
      let bx = 0, by = 0; for (let j = 1; j < NB; j++) for (let i = 1; i < NB; i++) if (hseg(i, j) && !bx) { bx = i; by = j; }
      out.road = seaAt(bx * 8 + 4.5, by * 8 + 0.8); hover({ at: [bx * 8 + 4.5, by * 8 + 0.8] }); out.land = washers.length; // (over a street)
      aircraft.length = 0; stepWash(); out.none = washers.length;
      return out;
    });
    assert.equal(r.low, 1);
    assert.ok(r.mid.calm > 0.8 && r.mid.flat > 0.8, 'the middle beaten flat');
    assert.equal(r.past, 0, 'nothing past the rim');
    assert.ok(r.higher > 0 && r.higher < 0.6, 'weaker higher up');
    assert.ok(r.wider > r.R, 'and spread wider');
    assert.equal(r.road, false);
    for (const k of ['high', 'stopped', 'ditched', 'land', 'none']) assert.equal(r[k], 0, k);
  });
});

test('the ripples run outward from it', async () => {
  await withPage(async page => {
    const r = await page.evaluate(() => {
      hover(); const [x, y] = SEA, w = washers[0];
      // the first crest out from the flat disc, along a line east of it
      const crest = from => { let best = 0, at = 0; for (let d = from; d < from + w.lam * 0.9; d += 0.002) { rotorWashAt(x + d, y); if (WASH_HIT.ring > best) { best = WASH_HIT.ring; at = d; } } return at; };
      const a0 = crest(w.R * 0.3); T += w.lam * 0.25 / WASH.speed; const a1 = crest(a0 - w.lam * 0.1);
      return { moved: a1 - a0, lam: w.lam };
    });
    assert.ok(r.moved > r.lam * 0.15 && r.moved < r.lam * 0.35, `crest moved ${r.moved} (a quarter wave is ${r.lam / 4})`);
  });
});

test('it shows on screen: rings and spray over the water below', async () => {
  await withPage(async page => {
    const r = await page.evaluate(() => {
      const [x, y] = SEA; mode = 'walk'; room = me = null; px = x; py = y + 3; a = -Math.PI / 2; pitch = -0.35;
      freecam = { x: px, y: py, z: 1.2, yaw: a, pitch };
      const shot = () => { stepWash(); render(0); return { bg: BG.slice(), fl: FL.slice() }; };
      hover({ rotor: 0 }); const calm = shot(); hover(); const wash = shot();
      let changed = 0, bright = 0, white = 0;
      for (let i = 0; i < calm.bg.length; i++) if (calm.fl[i] === 3) {
        if (wash.bg[i] !== calm.bg[i]) changed++;
        if (wash.fl[i] === 0 && wash.bg[i] !== calm.bg[i]) bright++;
        if (wash.bg[i] >= C(WHITE, 0) && wash.bg[i] <= C(WHITE, 15)) white++;
      }
      return { changed, bright, white, cells: calm.bg.length };
    });
    assert.ok(r.changed > 120, `sea cells changed: ${r.changed}`);
    assert.ok(r.bright > 80, `ripple and spray cells: ${r.bright}`);
    assert.ok(r.white > 5, `spray: ${r.white}`);
  });
});
