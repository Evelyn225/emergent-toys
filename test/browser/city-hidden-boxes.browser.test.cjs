'use strict';
// Boxes behind buildings are thrown out by a coarse map of how far you can see (render.js farBlocks): the picture has to be
// the one you'd get by looking at every cell, and most of the hidden ones have to go.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser, page; const errors = [];
test.before(async () => {
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 960, height: 540 } }); page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { requestAnimationFrame = () => 0; });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
});
test.after(async () => browser?.close());

test('throwing out what is behind buildings changes nothing you see', async () => {
  const r = await page.evaluate(() => {
    paused = false; settings.detail = 'high'; applySettings(); env(0); render(0);
    const roads = []; for (let k = 0; k < N * N; k++) if (ROAD[k] && !map[k]) roads.push(k);
    const real = farHidden, blocks = farBlocks, bad = []; let hidden = 0, out = 0, wrong = 0, scenes = 0, walls;
    farBlocks = () => { blocks(); walls = ZB.slice(); }; // (how far each cell sees, before the boxes)
    const behind = (d, c0, c1, r0, r1) => { for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (walls[r * cols + c] >= d) return false; return true; };
    const draw = fn => { farHidden = fn; render(0); return { CH: CH.slice(), COL: COL.slice(), BG: BG.slice(), ZB: ZB.slice(), FOGS: FOGS.slice(), FOGB: FOGB.slice() }; };
    try {
      for (let q = 0; q < 24; q++) {
        const k = roads[Math.floor(hash(q, 5, 9001) * roads.length)];
        mode = q % 4 === 3 ? 'roof' : 'walk'; roofH = 1.5; px = k % N + .5; py = Math.floor(k / N) + .5; a = hash(q, 6, 9001) * Math.PI * 2; pitch = (hash(q, 7, 9001) - .5) * .4;
        weather = q % 3 ? 'clear' : 'rain'; rain = wet = q % 3 ? 0 : 1; tod = hash(q, 8, 9001) * 24; T = 50 + q;
        for (let i = 0; i < 3; i++) { env(0); render(0); } // (whatever's worked out over a few frames)
        const all = draw(() => false), some = draw((...v) => { const h = real(...v); if (behind(...v)) { hidden++; if (h) out++; } else if (h) wrong++; return h; }); scenes++;
        for (const key in all) { const at = all[key].findIndex((v, i) => v !== some[key][i]); if (at >= 0) bad.push([q, key, at % cols, Math.floor(at / cols)]); }
      }
    } finally { farHidden = real; farBlocks = blocks; }
    return { bad, scenes, wrong, hidden, share: out / hidden };
  });
  assert.deepEqual(errors, []);
  assert.equal(r.scenes, 24);
  assert.deepEqual(r.bad, []);
  assert.equal(r.wrong, 0, 'nothing in sight is thrown out');
  assert.ok(r.hidden > 10000 && r.share > .65, `most of the boxes behind something go (${r.share.toFixed(2)} of ${r.hidden})`);
});

test('rain rings a puddle just as working out every drop near each spot would', async () => {
  const r = await page.evaluate(() => {
    const plain = (x, y, foot) => { // every drop in the nine spots round about, from scratch
      const w = Math.max(.003, foot * .75), thin = clamp(.004 / w, .45, 1), { grid: G, period, life, reach } = RAIN_RIPPLE, gx0 = Math.floor(x / G), gy0 = Math.floor(y / G); let rip = 0;
      for (let gx = gx0 - 1; gx <= gx0 + 1; gx++) for (let gy = gy0 - 1; gy <= gy0 + 1; gy++) {
        const ph = hash(gx, gy, 711), n = Math.floor(T / period + ph), age = (T / period + ph - n) * period;
        if (age > life || hash(gx + n * 7, gy, 712) > rain * .9) continue;
        const f = age / life, R = reach * (.25 + .75 * Math.sqrt(f)), d = Math.hypot(x - (gx + hash(gx, gy + n * 3, 713)) * G, y - (gy + hash(gx + n * 5, gy, 714)) * G);
        if (d > R + w) continue;
        rip = Math.max(rip, Math.max(clamp(1 - Math.abs(d - R) / w, 0, 1), f > .3 ? clamp(1 - Math.abs(d - R * .55) / w, 0, 1) * .5 : 0) * (1 - f) * thin);
      }
      return Math.min(1, rip);
    };
    puddleRings.length = 0; let worst = 0, ringed = 0, n = 0;
    for (let q = 0; q < 6; q++) { // (time and rain move on, so nothing kept from the last frame may be used; the far spots share places in the table)
      T = 300 + q * .13; rain = [1, .4, .8][q % 3];
      for (let k = 0; k < 6000; k++) {
        const far = k % 5 ? 0 : 128 * RAIN_RIPPLE.grid, x = 200 + far + hash(k, q, 1) * 1.5, y = 200 + hash(k, q, 2) * 1.5, foot = hash(k, q, 3) * (k % 7 ? .012 : .08), v = puddleRipple(x, y, foot);
        worst = Math.max(worst, Math.abs(v - plain(x, y, foot))); if (v > .2) ringed++; n++;
      }
    }
    return { worst, ringed, n };
  });
  assert.deepEqual(errors, []);
  assert.ok(r.worst < 1e-9, `the same rings (${r.worst})`);
  assert.ok(r.ringed > 500, `with rings to see (${r.ringed} of ${r.n})`);
});
