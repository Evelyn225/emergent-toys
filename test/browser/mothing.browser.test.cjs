'use strict';
// Mothing in a real browser: a night played with real clicks, a reload in the middle of it, and what comes back from
// storage and links. The rules themselves are covered by test/mothing-rules.test.cjs.
const test = require('node:test');
const assert = require('node:assert');
const helper = require('./helpers/os-page.cjs');

let harness;
test.before(async () => { harness = await helper.startHarness(); });
test.after(async () => { if (harness) await harness.stop(); });

async function open(fn, { save, hash = '', ...options } = {}) {
  const context = await harness.browser.newContext({ viewport: { width: 1280, height: 720 }, ...options });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.clock.install({ time: new Date(2026, 11, 26, 21) });
  if (save !== undefined) await page.addInitScript(s => { if (!localStorage.getItem('mothing-v1')) localStorage.setItem('mothing-v1', s); }, save);
  try {
    await page.goto(helper.BASE + '/mothing.html' + hash);
    await fn(page);
    assert.deepStrictEqual(errors, []);
  } finally { await context.close(); }
}
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('mothing-v1')));

test('a night: light it, reload halfway, keep a moth, and find it in the guide', () => open(async page => {
  await page.click('#lures label:has-text("UV")');
  await page.click('#light');
  assert.ok(await page.isVisible('#night'));
  await page.clock.fastForward(20000);
  await page.clock.runFor(100);
  const before = await page.evaluate(() => list.map(v => [v.s, v.number, v.arrive]));

  await page.reload();
  await page.clock.runFor(200);
  assert.ok(await page.isVisible('#night'), 'the same night goes on');
  assert.deepStrictEqual(await page.evaluate(() => list.map(v => [v.s, v.number, v.arrive])), before);
  assert.ok(await page.evaluate(() => now()) >= 20, 'and the clock kept running');

  const spot = await page.evaluate(() => { const v = list.findLast(v => here(v, now() - 1) && here(v, now() + 1)); return { x: v.at.x * cssPx, y: v.at.y * cssPx, number: v.number }; });
  await page.mouse.click(spot.x, spot.y);
  await page.clock.runFor(100);
  assert.strictEqual(await page.isEnabled('#keep'), true, 'the first click only chooses it');
  assert.match(await page.textContent('#pick'), /New to your guide/);
  await page.click('#keep');
  await page.clock.runFor(1500);
  assert.ok(await page.isVisible('#card'));
  const save = await stored(page);
  assert.strictEqual(save.cards.length, 1);
  assert.strictEqual(save.cards[0].number, spot.number);
  assert.strictEqual(save.nights, 0);
  assert.strictEqual(save.night, null);

  await page.click('#hang');
  await page.click('#done');
  assert.match(await page.textContent('#effect'), /visitors tonight, each staying/);
  assert.ok(await page.isDisabled('#light'), 'one night a night');
  assert.match(await page.textContent('#light'), /^Next night in 15h$/);
  await page.click('#to-wall');
  assert.strictEqual(await page.locator('.case').count(), 3);
  assert.match(await page.getAttribute('.case', 'aria-label'), /Look closer/);
  await page.click('.case >> nth=0');
  await page.click('#hang');
  await page.click('#done');
  await page.click('.case >> nth=0');
  await page.click('#owned button');
  await page.click('#hanger .head button');
  assert.strictEqual((await stored(page)).hung.length, 1, 'taken off the wall and put back');
  await page.click('#outside');
  await page.click('#open-guide');
  assert.match(await page.textContent('#guide-title'), /1 of 20 moths, \d of 160/);
  assert.strictEqual(await page.locator('#grid button').count(), 20);
  await page.click('#guide .head button');
  await page.clock.fastForward(15 * 3600e3);
  await page.clock.runFor(1500);
  assert.ok(await page.isEnabled('#light'), 'and the next one starts at noon');
}));

test('left alone, the night ends at dawn with the last visitor', () => open(async page => {
  await page.click('#light');
  const last = await page.evaluate(() => list[list.length - 1].number);
  await page.clock.fastForward(61000);
  await page.clock.runFor(100);
  assert.ok(await page.isVisible('#card'));
  assert.match(await page.textContent('#card-text'), /Still there at dawn/);
  assert.strictEqual((await stored(page)).cards[0].number, last);
}));

test('the keyboard plays a whole night', () => open(async page => {
  await page.focus('#light');
  await page.keyboard.press('Enter');
  await page.clock.runFor(4000);
  await page.keyboard.press('ArrowRight');
  await page.clock.runFor(50);
  await page.keyboard.press('Enter');
  assert.ok(await page.isVisible('#card'));
  assert.strictEqual((await stored(page)).cards.length, 1);
}));

test('a save that cannot be read is set aside, not wiped', () => open(async page => {
  assert.match(await page.textContent('#notice'), /set aside/);
  assert.strictEqual(await page.evaluate(() => localStorage.getItem('mothing-unreadable')), '{"v":1,"cards":"<img>"}');
  assert.ok(await page.isEnabled('#light'));
}, { save: '{"v":1,"cards":"<img>"}' }));

test('a backup code restores the guide, asks before replacing one, and a bad code changes nothing', () => open(async page => {
  const code = await page.evaluate(() => { const g = M.fresh(today()); g.cards = [{ s: 4, number: 7, finish: 3, day: today() }]; return M.toCode(g); });
  await page.click('#open-settings');
  await page.fill('#restore', code.slice(0, -4));
  await page.click('#do-restore');
  assert.match(await page.textContent('#restore-say'), /Nothing was changed/);
  await page.fill('#restore', code);
  await page.click('#do-restore');
  assert.strictEqual((await stored(page)).cards[0].s, 4);
  await page.click('#open-settings');
  await page.fill('#restore', code);
  await page.click('#do-restore');
  assert.match(await page.textContent('#restore-say'), /Press again/);
}));

test('a link shows one card, and a broken one just opens the game', async () => {
  await open(async page => {
    assert.ok(await page.isVisible('#card'));
    assert.match(await page.textContent('#card-finish'), /Foil sky/);
    await page.click('#done');
    assert.ok(await page.isVisible('#dusk'));
    assert.strictEqual(await page.evaluate(() => location.hash), '');
  }, { hash: '#card=actias-2-E5E225-20814' });
  for (const [f, name] of [[4, 'Cracked ice'], [5, 'Gilt'], [6, 'Blacklight'], [7, 'Full art']]) await open(async page => {
    await page.clock.runFor(1500);
    assert.strictEqual(await page.textContent('#card-finish'), name);
  }, { hash: '#card=sunset-' + f + '-E5E225-20814' });
  await open(async page => {
    assert.ok(await page.isVisible('#dusk'));
    assert.match(await page.textContent('#notice'), /broken/);
  }, { hash: '#card=actias-9-<img>' });
});

test('nothing runs off the screen on a phone', async () => {
  for (const [width, height] of [[360, 640], [375, 812], [812, 375]]) await open(async page => {
    const fits = async what => {
      const box = await page.locator(what).boundingBox();
      assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, what + ' at ' + width + 'x' + height + ': ' + JSON.stringify(box));
    };
    await fits('#dusk'); await fits('#light');
    await page.evaluate(() => openWall());
    await page.clock.runFor(200);
    await fits('#wall'); for (const i of [0, 1, 2]) await fits('.case >> nth=' + i);
    await page.click('#outside');
    await page.click('#light');
    await page.clock.runFor(5000);
    await fits('#keep');
    await page.clock.fastForward(60000);
    await page.clock.runFor(100);
    await fits('#card'); await fits('#done');
  }, { viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
});
