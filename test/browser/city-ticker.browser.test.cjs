'use strict';
// The scrolling tickers (the big screens' towers, the exchange inside and out): block letters like a shop sign's wherever they fit.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser, page;
test.before(async () => {
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => { requestAnimationFrame = () => 0; });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
});
test.after(async () => browser?.close());

test('every character a ticker can show has a block letter', async () => {
  assert.equal(await page.evaluate(() => [...new Set((TICKER + liveTicker()).toUpperCase())].filter(c => c !== ' ' && !GLYPH5[c]).join('')), '');
});
test('up close the letters are blocks filling the strip, far off one character each, and the text wraps round', async () => {
  const r = await page.evaluate(() => {
    const line = (d, q0) => { const step = d / projX, out = []; for (let y = 1.5; y > 1.1; y -= d / projY) { let row = ''; for (let u = 0; u < 1.5; u += step) row += tickerGlyph('HE  ', q0 + u / 0.3, y, 1.3, 0.3, 0.32, step, d); out.push(row); } return out; };
    env(0); render(0); const near = line(2, 0), far = line(60, 0), inked = near.filter(s => s.trim()).length * 2 / projY;
    return { block: near.some(s => /[\u2580-\u259f]/.test(s)), letters: near.some(s => /[A-Z]/.test(s)), inked, far: far.join('').replace(/ /g, ''), wraps: JSON.stringify(line(2, -4)) === JSON.stringify(near) };
  });
  assert.equal(r.block, true); assert.equal(r.letters, false); assert.ok(r.inked > 0.28 && r.inked < 0.4, String(r.inked)); assert.match(r.far, /^[HE]+$/); assert.equal(r.wraps, true);
});
test('the ticker on a screens tower is drawn large from the pavement, at every detail setting', async () => {
  const r = await page.evaluate(() => {
    let at; for (let y = 1; y < N && !at; y++) for (let x = 1; x < N && !at; x++) if (STY[idx(x, y)] === 5 && map[idx(x, y)] > 1) at = [x, y];
    let x1 = at[0], y1 = at[1]; while (STY[idx(x1, at[1])] === 5) x1++; while (STY[idx(at[0], y1)] === 5) y1++;
    const was = settings.detail, out = {};
    for (const det of Object.keys(DETAIL)) { settings.detail = det; FS = worldFontSize(); resize(); paused = false; mode = 'walk'; room = null; T = 30; tod = 11; px = (at[0] + x1) / 2; py = y1 + 1.6; a = -Math.PI / 2; pitch = 0.3; env(0); render(0);
      let n = 0; for (let i = 0; i < cols * rows; i++) if (COL[i] === C(YEL, 15) && CH[i] !== ' ' && BLOCK_CELLS.includes(CH[i])) n++; out[det] = n / (cols * rows); }
    settings.detail = was; FS = worldFontSize(); resize(); return out;
  });
  for (const [k, v] of Object.entries(r)) assert.ok(v > 0.02, k + ' ' + v);
});
