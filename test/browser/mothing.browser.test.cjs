'use strict';
// Mothing in a real browser: nights played with real clicks, touches and keys, a reload in the middle, and what comes back from
// storage and links. The rules themselves are covered by test/mothing-rules.test.cjs.
const test = require('node:test');
const assert = require('node:assert');
const helper = require('./helpers/os-page.cjs');

let harness;
test.before(async () => { harness = await helper.startHarness(); });
test.after(async () => { if (harness) await harness.stop(); });

async function open(fn, { save, hash = '', teach = false, ...options } = {}) {
  const context = await harness.browser.newContext({ viewport: { width: 1280, height: 720 }, ...options });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.clock.install({ time: new Date(2026, 11, 26, 21) });
  if (save !== undefined) await page.addInitScript(s => { if (!localStorage.getItem('mothing-v1')) localStorage.setItem('mothing-v1', s); }, save);
  if (!teach) await page.addInitScript(() => localStorage.setItem('mothing-taught', 'hours,oil'));
  try {
    await page.goto(helper.BASE + '/mothing.html' + hash);
    await fn(page);
    assert.deepStrictEqual(errors, []);
  } finally { await context.close(); }
}
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('mothing-v1')));

const PHONE = { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const total = page => page.evaluate(() => M.count(state.run).total);
// Plays the hour the way the numbers on the sheet suggest, then counts the light.
async function hour(page, hit) {
  const [offer, space] = await page.evaluate(() => { let b = [-1e9]; state.run.offers.forEach((o, i) => { for (let j = 0; j < 8; j++) { const s = state.run.sheet.slice(); if (s[j]) continue; s[j] = o; const v = M.count(state.run, s).total; if (v > b[0]) b = [v, i, j]; } }); return b.slice(1); });
  if (offer !== undefined) {
    await hit('#offers button[data-i="' + offer + '"]');
    const promised = await page.textContent('#spaces button[data-i="' + space + '"]'), before = await total(page);
    await hit('#spaces button[data-i="' + space + '"]');
    assert.strictEqual(await total(page) - before, Number(promised), 'the number on the space is what it adds');
  }
  await hit('#pass');
  await page.clock.runFor(4500);
}

test('a whole night by clicking, with a reload in the middle, ends with a card in the guide and on the wall', () => open(async page => {
  const hit = s => page.click(s);
  await hit('#lures label:has-text("UV")');
  await hit('#light');
  await page.clock.runFor(500);
  await hour(page, hit);
  assert.ok(await page.isVisible('#path'));
  await hit('#paths button >> nth=1');
  const before = (await stored(page)).run;
  assert.strictEqual(before.hour, 2);
  await page.reload();
  await page.clock.runFor(300);
  assert.deepStrictEqual((await stored(page)).run, before, 'the same hour, with the same moths to choose from');
  assert.strictEqual(await page.locator('#offers button').count(), before.offers.length);
  while ((await stored(page)).run.phase !== 'over') {
    if (await page.isVisible('#path')) await hit('#paths button >> nth=0');
    await hour(page, hit);
  }
  assert.ok(await page.isDisabled('#keep'), 'nothing is kept until one is chosen');
  await hit('#spaces button.full >> nth=0');
  await hit('#keep');
  await page.clock.runFor(1500);
  const save = await stored(page);
  assert.deepStrictEqual([save.cards.length, save.nights, save.run], [1, 0, null]);

  await hit('#hang');
  await hit('#done');
  assert.ok(await page.isDisabled('#light'), 'one night a night');
  assert.match(await page.textContent('#light'), /^Next night in 15h$/);
  await hit('#to-wall');
  assert.match(await page.getAttribute('.case', 'aria-label'), /Look closer/);
  await hit('.case >> nth=0');
  await hit('#hang');
  await hit('#done');
  await hit('.case >> nth=0');
  await hit('#owned button');
  await hit('#hanger .head button');
  assert.strictEqual((await stored(page)).hung.length, 1, 'taken off the wall and put back');
  await hit('#outside');
  await hit('#open-guide');
  assert.match(await page.textContent('#guide-title'), /1 of 20 moths, 1 of 160/);
  await hit('#guide .head button');
  await page.clock.fastForward(15 * 3600e3);
  await page.clock.runFor(1500);
  await hit('#light');
  assert.strictEqual((await stored(page)).run.sheet[1].number, save.cards[0].number, 'the card on the wall starts the next night');
}));

test('on a phone: tapping, dragging a new moth, dragging to swap, and a warning before one is lost', () => open(async page => {
  await page.tap('#light');
  await page.clock.runFor(500);
  const cdp = await page.context().newCDPSession(page);
  const mid = async s => { const b = await page.locator(s).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
  const drag = async (from, to) => {
    const a = await mid(from), b = await mid(to); b.y += 34;      // a dragged moth floats above the finger
    await touch('touchStart', a);
    for (let k = 1; k <= 6; k++) { await touch('touchMove', { x: a.x + (b.x - a.x) * k / 6, y: a.y + (b.y - a.y) * k / 6 }); await page.waitForTimeout(16); }     // a real finger takes time
    assert.strictEqual(await page.locator('#ghost').count(), 1);
    await touch('touchEnd');
    await page.clock.runFor(100);
    assert.strictEqual(await page.locator('#ghost').count(), 0);
  };
  const first = (await stored(page)).run;
  await drag('#offers button >> nth=0', '#spaces button[data-i="6"]');
  let run = (await stored(page)).run;
  assert.strictEqual(run.sheet[6].number, first.offers[0].number);
  await drag('#spaces button[data-i="6"]', '#spaces button[data-i="1"]');
  run = (await stored(page)).run;
  assert.strictEqual(run.sheet[1].number, first.offers[0].number);
  assert.strictEqual(run.sheet[6].number, first.sheet[1].number, 'they swapped');
  await page.tap('#pass');
  await page.clock.runFor(4500);
  await page.tap('#paths button >> nth=0');
  await page.tap('#offers button >> nth=0');
  const full = await page.evaluate(() => state.run.sheet.findIndex(Boolean)), space = '#spaces button[data-i="' + full + '"]', was = (await stored(page)).run.sheet[full].number;
  await page.tap(space);
  assert.match(await page.textContent('#about'), /will leave for good/);
  assert.strictEqual((await stored(page)).run.sheet[full].number, was);
  await page.tap(space);
  assert.notStrictEqual((await stored(page)).run.sheet[full].number, was);
}, PHONE));

test('on a phone: a swipe turns one card from where it is, and on the wall a swipe is not a tap', () => open(async page => {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const tilt = () => page.evaluate(() => [held.x, held.y]), wallTilt = () => page.evaluate(() => hung.map(t => t.gx));
  await page.evaluate(() => { for (const t of hung) t.last = performance.now() + 1e6; });      // no swaying, so only the swipe moves them
  const swipe = async (x, y, dx, dy, end = true) => {
    await touch('touchStart', x, y);
    for (let k = 1; k <= 8; k++) { await touch('touchMove', x + dx * k / 8, y + dy * k / 8); await page.waitForTimeout(16); await page.clock.runFor(16); }
    if (end) await touch('touchEnd');
  };
  await page.click('#to-wall');
  await page.clock.runFor(300);
  const box = await page.locator('.case >> nth=0').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
  const before = await wallTilt();
  await swipe(x, y, before[0] > 0 ? -70 : 70, 0);
  await page.clock.runFor(200);
  const after = await wallTilt();
  assert.ok(Math.abs(after[0] - before[0]) > 0.5, 'the card under the finger turned');
  assert.deepStrictEqual(after.slice(1), before.slice(1), 'and the others did not');
  assert.ok(await page.isVisible('#wall'), 'and the swipe did not open one');
  await page.tap('.case >> nth=0');
  await page.clock.runFor(1500);
  assert.ok(await page.isVisible('#card'));

  const rest = await tilt();
  await touch('touchStart', 40, 300);                  // far from the middle: a mouse there would turn it right over
  await page.clock.runFor(100);
  const landed = await tilt();
  assert.ok(Math.abs(landed[0] - rest[0]) < 0.1 && Math.abs(landed[1] - rest[1]) < 0.1, 'landing does not move it: ' + [rest, landed]);
  await touch('touchEnd');
  await swipe(60, 300, 260, 0, false);
  await page.clock.runFor(100);
  assert.ok((await tilt())[0] > 0.9, 'one swipe across reaches the far side');
  await touch('touchMove', 320 - 85, 300);
  await page.clock.runFor(150);
  const [back] = await tilt();
  assert.ok(back < 0.2, 'and it comes straight back, however far past the end the finger went: ' + back);
  await page.clock.runFor(5000);
  assert.ok(Math.abs((await tilt())[0] - back) < 0.2, 'it stays put under a resting finger');
  await touch('touchEnd');
  await page.tap('#done');
  assert.ok(await page.isVisible('#wall'), 'the next tap still counts');
}, { ...PHONE, save: JSON.stringify({ v: 2, day: 20813, nights: 1, no: 2, cards: [{ s: 4, number: 7, finish: 3, day: 20812 }, { s: 0, number: 8, finish: 2, day: 20812 }, { s: 1, number: 9, finish: 5, day: 20812 }], hung: [4, 0, 1], run: null, best: 0, dawns: 0, fast: false }) }));

test('a mouse turns only the wall card it is over', () => open(async page => {
  await page.click('#to-wall');
  await page.evaluate(() => { for (const t of hung) t.last = performance.now() + 1e6; });
  const before = await page.evaluate(() => hung.map(t => [t.gx, t.gy])), box = await page.locator('.case >> nth=1').boundingBox();
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.9);
  await page.clock.runFor(300);
  const after = await page.evaluate(() => hung.map(t => [t.gx, t.gy]));
  await page.evaluate(() => { hung[0].last = hung[2].last = -1e9; });       // even the ones left to sway wait
  await page.clock.runFor(50);
  const still = await page.evaluate(() => [hung[0].x, hung[2].x]);
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await page.clock.runFor(800);
  assert.deepStrictEqual(await page.evaluate(() => [hung[0].x, hung[2].x]), still);
  await page.clock.runFor(6000);
  assert.notDeepStrictEqual(await page.evaluate(() => [hung[0].x, hung[2].x]), still, 'then they sway again');
  assert.ok(after[1][0] > 0.7 && after[1][1] > 0.7);
  assert.deepStrictEqual([after[0], after[2]], [before[0], before[2]]);
}, { save: JSON.stringify({ v: 2, day: 20813, nights: 1, no: 2, cards: [4, 0, 1].map(s => ({ s, number: 7, finish: 3, day: 20812 })), hung: [4, 0, 1], run: null, best: 0, dawns: 0, fast: false }) }));

test('a new player is shown one thing at a time, and can play by pressing whatever is lit up', () => open(async page => {
  assert.deepStrictEqual(await page.locator('button:visible').allTextContents(), ['Light the lantern'], 'nothing else to wonder about');
  await page.tap('#light');
  for (const [first, name] of [['Moths make light', 'Ember'], ['beside them', 'Beacon']]) {
    await page.clock.runFor(200);
    assert.match(await page.textContent('#about'), new RegExp(first));
    assert.ok(!await page.isVisible('#pass') && !await page.isVisible('#reroll'), 'only what is needed now');
    if (name === 'Beacon') { await page.reload(); await page.clock.runFor(300); }
    assert.match(await page.textContent('#offers .tap'), new RegExp(name));
    await page.tap('#offers .tap');
    assert.match(await page.textContent('#about'), /glowing space/);
    await page.tap('#spaces .tap >> nth=0');
    assert.strictEqual(await page.textContent('#short'), 'Enough');
    await page.tap('#pass.tap');
    await page.clock.runFor(4500);
    await page.tap('#paths button >> nth=0');
  }
  assert.match(await page.textContent('#about'), /You choose now/);
  assert.strictEqual(await page.locator('.tap').count(), 0, 'then it lets go');
  assert.ok(await page.isVisible('#reroll') && await page.isVisible('#pass'));
  await page.evaluate(() => { state.run.practice = true; M.quit(state); show('dusk'); });
  assert.ok(await page.isVisible('#lures') && await page.isVisible('#practice') && await page.isVisible('#bar'), 'the rest turns up afterwards');
  await page.tap('#open-help');
  await page.tap('#teach');
  assert.match(await page.textContent('#about'), /Moths make light/, 'and it can be shown again');
}, { ...PHONE, teach: true }));

test('the keyboard can play an hour', () => open(async page => {
  await page.focus('#light');
  await page.keyboard.press('Enter');
  await page.clock.runFor(200);
  await page.focus('#offers button');
  await page.keyboard.press('Enter');
  await page.focus('#spaces button[data-i="0"]');
  await page.keyboard.press('Enter');
  await page.focus('#pass');
  await page.keyboard.press('Enter');
  await page.clock.runFor(4500);
  assert.ok(await page.evaluate(() => document.activeElement.closest('#paths')), 'and lands on the next choice');
  assert.strictEqual((await stored(page)).run.phase, 'path');
}));

test('a practice night costs nothing, leaves nothing, and can be stopped', () => open(async page => {
  await page.click('#practice');
  await page.click('#quit');
  const save = await stored(page);
  assert.deepStrictEqual([save.nights, save.run, save.cards.length, save.best], [1, null, 0, 0]);
  assert.ok(await page.isEnabled('#light'));
}));

test('a save from before runs keeps its cards', () => open(async page => {
  assert.ok(await page.isVisible('#dusk'));
  assert.match(await page.textContent('#count'), /1\/20/);
}, { save: JSON.stringify({ v: 1, day: 20813, nights: 1, no: 2, cards: [{ s: 4, number: 7, finish: 3, day: 20812 }], hung: [4], night: null, slow: false }) }));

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

test('nothing runs off the screen or over the sheet on a phone', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 844], [812, 375]]) await open(async page => {
    const at = ' at ' + width + 'x' + height;
    const fits = async what => {
      const box = await page.locator(what).boundingBox();
      assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, what + at + ': ' + JSON.stringify(box));
    };
    await fits('#dusk'); await fits('#light'); await fits('#practice');
    await page.evaluate(() => openWall());
    await page.clock.runFor(200);
    await fits('#wall'); for (const i of [0, 1, 2]) await fits('.case >> nth=' + i);
    await page.tap('#outside');
    await page.tap('#light');
    // the most crowded an hour gets: five moths, the longest words, a warning
    await page.evaluate(() => { state.run.place = 'meadow'; state.run.offers = [16, 7, 9, 11, 17].map(s => ({ s, number: 5, finish: 4, up: 0, age: 0 })); choose({ offer: 0 }); });
    await page.clock.runFor(500);
    for (const s of ['#hud', '#night', '#pass', '#reroll', '#night-help']) await fits(s);
    const clear = await page.evaluate(() => {
      const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const r = e => e.getBoundingClientRect(), covers = [$('hud'), $('night'), $('night-help')];
      const small = [...$('offers').children, ...spaces].map(r).filter(b => b.width < 40 || b.height < 40).length;
      return { over: spaces.filter(s => covers.some(c => hit(r(s), r(c)))).length, small, scroll: $('night').scrollHeight - $('night').clientHeight, wide: [...$('offers').children].filter(b => b.scrollWidth > b.clientWidth + 1).length };
    });
    assert.deepStrictEqual(clear, { over: 0, small: 0, scroll: 0, wide: 0 }, at);
    await page.evaluate(() => { state.run.phase = 'path'; state.run.offers = []; state.run.picks = 0; state.run.paths = ['graves', 'birch']; refresh(); });
    await fits('#path');
    await page.evaluate(() => { state.run.phase = 'over'; state.run.paths = []; state.run.won = true; refresh(); });
    await page.clock.runFor(100);
    await fits('#end');
    await page.tap('#spaces button.full >> nth=0');
    await page.tap('#keep');
    await page.clock.runFor(100);
    await fits('#card'); await fits('#done');
  }, { viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
});
