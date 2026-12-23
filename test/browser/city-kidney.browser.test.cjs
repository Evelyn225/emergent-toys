'use strict';
// Selling your kidney at the pawn shop and buying it back, through the shops' own screens (city/kidney.js).
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
test('sold after nine you black out and come round poorer in health; the market and the backrooms list it next day, and it is in the save', async () => {
  const browser = await chromium.launch(), errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 720 } }); page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
    const r = await page.evaluate(() => {
      const row = id => shopEl.querySelector(`[data-buy="${id}"]`)?.innerText.replace(/\s+/g, ' ').trim(), heads = () => [...shopEl.querySelectorAll('h2')].map(e => e.textContent), out = {};
      paused = false; env(0); render(0); clearWanted(); kidneyLoad(null); money = 100; dayNum = 7; tod = 22; needs.fit = 0; needs.health = 100;
      enterRoom('store', { word: 'PAWN', ret: [px, py, a] }, [4, 4, 0]); openShop('PAWN', stockFor('pawn', 'PAWN')); out.sell = row('kidneysell'); out.preview = !!shopEl.querySelector('[data-buy="kidneysell"] img');
      shopEl.querySelector('[data-buy="kidneysell"]').click();
      out.after = [money, maxHealth(), needs.health, fade, panelOpen(), JSON.parse(localStorage.getItem(SAVE_KEY)).kidney]; for (let k = 0; k < 120; k++) stepWake(1 / 30); out.round = fade; out.said = msgText;
      dayNum = 8; tod = 21; openShop('CURIOS', stockFor('', 'CURIOS')); out.market = row('kidney'); closeShop();
      tod = 12; money = 5000; enterRoom('backrooms', { word: '', ret: [px, py, a] }, [2.5, 40.5, Math.PI / 2]); render(0); backshopUseCounter(); out.back = row('kidney'); out.heads = heads(); out.stock = shopCtx.stock.length;
      shopBuy('kidney'); out.bought = [money, maxHealth(), row('kidney') || null, JSON.parse(localStorage.getItem(SAVE_KEY)).kidney || null]; closeShop();
      return out;
    });
    assert.match(r.sell, /your kidney.*\+\$2,?000/); assert.ok(r.preview, 'a picture of it');
    assert.deepEqual(r.after, [2100, 75, 30, 1, false, { sold: 7 }]); assert.equal(r.round, 0); assert.match(r.said, /camp bed/);
    assert.match(r.market, /kidney \(yours\).*\$2,?600/); assert.match(r.back, /kidney \(yours\).*\$2,?600/);
    assert.ok(r.heads.includes('from the market'), String(r.heads)); assert.equal(r.stock, 11);
    assert.deepEqual(r.bought, [2400, 100, null, null]); assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
