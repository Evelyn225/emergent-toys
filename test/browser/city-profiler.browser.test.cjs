'use strict';
// The dev tools' Speed tab (city/profiler.js): recording what makes a frame slow, and leaving no trace after.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser; test.before(async () => browser = await chromium.launch()); test.after(async () => browser?.close());
test('it finds what a frame spends its time on and where, and puts everything back when it stops', async () => {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
  try {
    await p.addInitScript(() => requestAnimationFrame = () => 0); await p.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
    const r = await p.evaluate(async () => {
      resize(); paused = false; mode = 'walk'; room = me = null; tod = 13; const go = async n => { let t = t0; for (let k = 0; k < n; k++) { loop(t += 20); await new Promise(r => setTimeout(r, 0)); } };
      const l = randomLane(); [px, py] = [l.x + .9, l.y + .9]; await go(3);
      const names = profileNames(), was = names.map(n => window[n]), text = stepPeople.toString();
      const slow = stepLaundry; window.stepLaundry = () => { const t = performance.now(); while (performance.now() - t < 12); }; // (something that's got slow)
      openDev(); devEl.querySelector('[data-tab=speed]').click(); [...devEl.querySelectorAll('.body button')].find(b => /Start/.test(b.textContent)).click();
      const on = PROFILER.on && !paused, sent = stepPeople.toString() === text && stepPeople !== was[names.indexOf('stepPeople')]; await go(70);
      const live = PROFILER.el.textContent; openDev(); const shown = devEl.querySelector('.report')?.textContent; closeDev(); window.stepLaundry = slow;
      return { on, sent, live, shown, n: names.length, left: names.filter((n, k) => window[n] !== was[k]), top: PROFILER.parts.slice().sort((x, y) => y.ms - x.ms).slice(0, 3).map(q => q.name), mean: PROFILER.parts.find(q => q.name === 'stepLaundry').ms / PROFILER.frames.length, hidden: PROFILER.el.style.display };
    });
    assert.ok(r.on && r.sent && r.n > 100, JSON.stringify(r)); assert.match(r.live, /fps/); assert.deepEqual(r.left, []); assert.equal(r.hidden, 'none');
    assert.ok(r.top.includes('stepLaundry') && r.mean > 11 && r.mean < 20, JSON.stringify(r));
    assert.match(r.shown, /speed report[\s\S]*WHERE THE TIME GOES[\s\S]*stepLaundry[\s\S]*SLOWEST PLACES[\s\S]*HITCHES/); assert.deepEqual(errors, []);
  } finally { await p.close(); }
});
