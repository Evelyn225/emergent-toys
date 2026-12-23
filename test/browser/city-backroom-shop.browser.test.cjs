'use strict';
// The backrooms shop in the real page (city/backroom-shop-ui.js): getting there, finding it by ear, buying, and shut.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser, page; const errors = [];
test.before(async () => {
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { requestAnimationFrame = () => 0; HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
  await page.evaluate(() => {
    env(0); render(0);
    window.inside = (day = 7, t = 11) => { devFree(); paused = false; mode = 'walk'; dayNum = day; tod = t; money = 1000; clearWanted(); clearInventory(); seized.length = 0; wrongReset(); [px, py] = [BACKROOMS_SEAM.x - .1, BACKROOMS_SEAM.y]; enterBackrooms(); };
    window.counter = () => { px = 2.5; py = 40.9; a = Math.PI / 2; stepBackshop(.01); render(0); };
  });
});
test.after(async () => browser?.close());

test('it is well over 40m from the seam, and you can walk all the way there', async () => {
  const r = await page.evaluate(() => {
    inside(); const start = backshopWalk(), heard = [backshopHeard().gain]; let steps = 0, stuck = false;
    while (backshopWalk() > 0 && steps < 200) { // cell to cell, down the distances, the way feet would go
      const cx = Math.floor(px), cy = Math.floor(py), here = backshopWalk(), next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => [cx + i + .5, cy + j + .5]).find(([x, y]) => backshopWalk(x, y) === here - 1);
      if (!next) { stuck = true; break; }
      px = cx + .5; py = cy + .5; for (let k = 1; k <= 10; k++) if (!free(px + (next[0] - px) * k / 10, py + (next[1] - py) * k / 10)) stuck = [px, py];
      [px, py] = next; steps++; heard.push(backshopHeard().gain);
    }
    return { start, steps, stuck, heard, at: [px, py] };
  });
  assert.equal(r.stuck, false); assert.ok(r.start >= 40 && r.steps === r.start, JSON.stringify(r)); assert.ok(r.heard[0] < 0.05 && r.heard.at(-1) > 0.9);
  assert.ok(r.heard.every((g, k) => !k || g > r.heard[k - 1]), 'louder every step'); assert.deepEqual(errors, []);
});
test('E opens it; keys buy; it counts once a visit; lost property carries on down the list', async () => {
  assert.equal(await page.evaluate(() => { inside(); seized.push({ id: 'boombox', uses: 0 }); counter(); return promptText(); }), 'E: shop');
  await page.keyboard.press('KeyE'); const text = await page.locator('#shop').innerText().catch(() => page.evaluate(() => shopEl.innerText));
  for (const s of ['your umbrella', 'tin, no label', 'quiet, 1 jar', 'Tuesday', 'lost property', 'boombox']) assert.ok(text.toLowerCase().includes(s.toLowerCase()), s);
  const before = await page.evaluate(() => wrong.level);
  await page.keyboard.press('Digit2'); await page.keyboard.press('Digit1'); await page.evaluate(() => shopEl.querySelector('[data-lost="0"]').click()); // (past the ninth thing down: a click)
  assert.deepEqual(await page.evaluate(() => [inv.map(i => i.id), money, wrong.level, seized.length]), [['plaintin', 'ownumbrella', 'boombox'], 971.5, before + 5, 0]);
  await page.keyboard.press('KeyE'); assert.equal(await page.evaluate(() => panelOpen() || paused), false); assert.deepEqual(errors, []);
});
test('Tuesday: the screen shuts and it is Tuesday, 9:00, and you are still at the counter', async () => {
  const r = await page.evaluate(() => { inside(9, 15); counter(); interact(); shopBuy('tuesday'); return [weekday(), dayNum, tod, money, panelOpen(), room.kind, msgText, JSON.parse(localStorage.getItem(SAVE_KEY)).day]; });
  assert.deepEqual(r, ['Tue', 15, 9, 800, false, 'backrooms', 'It\'s Tuesday.', 15]);
});
test('shut: the clerk faces the wall, says so, sells nothing, and there is nothing to hear', async () => {
  const r = await page.evaluate(() => { const out = []; for (const [d, t] of [[7, 20], [12, 12], [7, 11]]) { inside(d, t); counter(); const c = room.props.find(p => p.backshopClerk); interact(); out.push([promptText(), c.face, panelOpen(), backshopHeard().gain > 0]); if (panelOpen()) closeShop(); } return out; });
  const shut = ['"We\'re closed."', [0, 1], false, false]; assert.deepEqual(r, [shut, shut, ['E: shop', null, true, true]]);
});
test('no shoplifting or shifts; peeing far off is nobody\'s business', async () => {
  assert.deepEqual(await page.evaluate(() => { inside(); counter(); const out = [!!canShoplift(), !!shiftHere(null)]; [px, py] = [40.5, 6.5]; pee = { t: 2 }; peeWitness(); out.push(room?.kind); pee = null; return out; }), [false, false, 'backrooms']);
});
test('what the police have is saved, and nothing when they have nothing', async () => {
  const r = await page.evaluate(() => { inside(); carryItem({ id: 'boombox', uses: 0 }); goToJail(); saveGame(); seized.length = 0; loadGame(); const kept = seized.map(i => i.id); seized.length = 0; saveGame(); return [kept, 'seized' in JSON.parse(localStorage.getItem(SAVE_KEY))]; });
  assert.deepEqual(r, [['boombox'], false]);
});
test('the jar silences everything, and it comes back', async () => {
  const r = await page.evaluate(async () => {
    inside(); audioStart(); const goal = []; const set = master.gain.setTargetAtTime; master.gain.setTargetAtTime = (v, ...rest) => { goal.push(v); return set.call(master.gain, v, ...rest); };
    Object.defineProperty(actx, 'state', { get: () => 'running' }); fade = 0; audioTick(.016); devGive('quietjar'); useHeldItem(); audioTick(.016); T += 61; audioTick(.016); return goal.map(v => v > 0);
  });
  assert.deepEqual(r, [true, false, true]); assert.deepEqual(errors, []);
});
