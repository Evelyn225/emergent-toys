'use strict';
// House Edge in a real browser: a pack torn by hand, cards turned over, cards flicked at the horde. The rules are covered by
// test/house-edge-rules.test.cjs.
const test = require('node:test');
const assert = require('node:assert');
const helper = require('./helpers/os-page.cjs');

let harness;
test.before(async () => { harness = await helper.startHarness(); });
test.after(async () => { if (harness) await harness.stop(); });

for (const [name, options] of [['phone', { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true }], ['short phone on its side', { viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true }], ['desktop', { viewport: { width: 1280, height: 720 } }]]) {
  test('tear a pack, turn the cards, throw them, buy another: ' + name, async () => {
    const context = await harness.browser.newContext(options), page = await context.newPage(), errors = [];
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => errors.push(String(e)));
    try {
      await page.goto(helper.BASE + '/house-edge.html');
      await page.waitForFunction(() => pack && last > 0);
      const [x, y, h] = await page.evaluate(() => [pack.x, pack.y - pack.h * 0.36, pack.h]);
      await page.mouse.move(x - h * 0.3, y); await page.mouse.down(); await page.mouse.move(x + h * 0.3, y, { steps: 6 }); await page.mouse.up();
      await page.waitForFunction(() => mode === 'reveal' && shown.every(s => Math.abs(s.x - s.tx) < 3));
      const cards = await page.evaluate(() => shown.map(s => [s.tx, s.ty, s.h]));
      for (const [cx, cy, ch] of cards) {
        assert.ok(cx - ch * 0.36 > -2 && cx + ch * 0.36 < options.viewport.width + 2 && cy + ch / 2 < options.viewport.height, 'cards fit the screen');
        await page.mouse.click(cx, cy);
      }
      assert.ok(await page.evaluate(() => shown.every(s => s.up)));
      await page.click('#do button:text-is("Fight")');
      // One enemy, standing still, off to the side: a flick towards it has to find it.
      await page.evaluate(() => { g.queue = [{ at: 1e9, type: 'die', x: 0 }]; window.target = g.spawn('die', g.wide * 0.5, -6); target.speed = 0; g.hand[1] = g.make(0); });
      await page.waitForFunction(() => hand[1] && hand[1].card === g.hand[1] && Math.abs(hand[1].y - slotAt(1)[1]) < 2);
      const [cx, cy, tx, ty] = await page.evaluate(() => [hand[1].x, hand[1].y, ...toScreen(target.p)]);
      await page.mouse.move(cx, cy); await page.mouse.down();
      for (const k of [0.2, 0.4, 0.6]) await page.mouse.move(cx + (tx - cx) * k, cy + (ty - cy) * k);
      await page.mouse.up();
      await page.waitForFunction(() => target.dead);
      await page.waitForFunction(() => g.hand.every(Boolean));
      // Dropping a card without a flick keeps it.
      await page.waitForFunction(() => hand[0] && Math.abs(hand[0].y - slotAt(0)[1]) < 2);
      const n = await page.evaluate(() => thrown), [hx, hy] = await page.evaluate(() => [hand[0].x, hand[0].y]);
      await page.mouse.move(hx, hy); await page.mouse.down(); await page.mouse.move(hx + 4, hy + 30); await page.mouse.up();
      assert.strictEqual(await page.evaluate(() => thrown), n);
      await page.evaluate(() => { target = g.spawn('die', 0, -4); target.speed = 0; target.hp = 1; });
      await page.keyboard.press('3');
      await page.waitForFunction(k => thrown === k + 1, n);
      await page.evaluate(() => { g.queue = []; g.enemies = []; g.chips = 100; });
      await page.click('#do button:has-text("Open a pack")');
      assert.strictEqual(await page.evaluate(() => mode), 'pack');
      await page.click('#do button:text-is("Tear it open")');
      await page.click('#do button:text-is("Turn them all over")');
      await page.click('#do button:text-is("Done")');
      assert.strictEqual(await page.evaluate(() => g.deck.length), 13);
      await page.click('#do button:text-is("Wave 2")');
      assert.strictEqual(await page.textContent('#wave'), 'Wave 2');
      assert.deepStrictEqual(errors, []);
    } finally { await context.close(); }
  });
}
