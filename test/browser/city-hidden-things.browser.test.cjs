'use strict';
// Things wholly behind a building aren't drawn (mayShow, city/render.js): the picture has to be the very same as if they were.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('leaving out what a building hides never changes the picture, and leaves out a lot', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 640 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; me = room = null; cars.length = people.length = 0; settings.detail = 'high'; applySettings();
      const random = Math.random; Math.random = () => .5; // (so a view drawn twice comes out the same)
      const real = mayShow, roads = [], out = { views: 0, differ: 0, asked: 0, hidden: 0, unsteady: 0 };
      for (let k = 0; k < N * N; k += 211) if (ROAD[k] && !map[k]) roads.push(k);
      const grid = () => { render(0); return [CH.join('|'), COL.join(), BG.join(), ZB.join(), FOGS.join()].join('#'); };
      for (let n = 0; n < 24; n++) {
        const k = roads[Math.floor(n * roads.length / 24)];
        mode = n % 6 === 5 ? 'roof' : 'walk'; roofH = 1.5; px = k % N + .5; py = Math.floor(k / N) + .5; a = n * 1.1; pitch = (n % 3 - 1) * .2; tod = n % 2 ? 13 : 23;
        weather = n % 4 === 3 ? 'rain' : 'clear'; rain = n % 4 === 3 ? 1 : 0; T += 7; env(0);
        render(0); mayShow = () => true; const all = grid(), again = grid();
        mayShow = (...q) => { const show = real(...q); out.asked++; if (!show) out.hidden++; return show; };
        if (all !== again) out.unsteady++; else if (grid() !== all) out.differ++;
        out.views++;
      }
      mayShow = real; Math.random = random;
      const grouped = architectureDetailGroups().flat().flatMap(g => g.list);
      return { ...out, trim: grouped.length === architectureDetailsB.flat().length && new Set(grouped).size === grouped.length };
    });
    assert.equal(r.differ, 0, JSON.stringify(r));
    assert.ok(r.unsteady <= 4, JSON.stringify(r));
    assert.ok(r.hidden > r.asked * .3, JSON.stringify(r));
    assert.equal(r.trim, true);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
