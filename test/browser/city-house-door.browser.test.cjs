'use strict';
// The folded door (city/house-door.js) and the spare you (city/spare-you.js), in the real page.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser, page; const errors = [];
test.before(async () => {
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 640, height: 480 } }); page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { requestAnimationFrame = () => 0; HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
  await page.evaluate(() => {
    env(0); render(0);
    const shop = doors.find(d => d.use === 'shop' && d.dist === 'midtown');
    // outside a shop, facing it, with so many homes and these things on you
    window.outside = (homes, ...ids) => {
      devFree(); houseDoor = null; paused = false; sleep = null; mode = 'walk'; room = null; pitch = 0; dayNum = 8; tod = 12; clearWanted(); clearInventory(); spares.length = bodies.length = 0; kidneyLoad(null); policyReset(); wrongReset();
      cars.length = 0; for (const p of people) p.hidden = true; // (a car stopped by the shop would have the E)
      for (const c of footCops) c.x = mod(shop.x + 120, N);
      money = 1e5; owned.homes.length = 0; if (homes) for (const [id, x, y] of [['home_belle', shop.x, shop.y], ['home_studio', shop.x, shop.y], ['home_loft', shop.x, shop.y]].slice(0, homes)) { const r = buyProperty(id, x, y); if (!r[0]) throw Error(r[1]); }
      money = 1000; needs.fit = 0; needs.health = 100; a = Math.atan2(shop.ny, shop.nx); px = shop.x - Math.cos(a) * .08; py = shop.y - Math.sin(a) * .08; if (!free(px, py)) throw Error('spot');
      for (const id of ids) carryItem({ id, uses: ITEMS[id].uses || 0 }); if (ids.length) held = 0; render(0);
    };
    window.run = s => { for (let t = 0; t < s; t += 1 / 30) stepHouseDoor(1 / 30); render(0); };
    window.doorCells = () => { render(0); const with_ = BG.slice(), keep = houseDoor; houseDoor = null; render(0); let n = 0; for (let i = 0; i < BG.length; i++) if (BG[i] !== with_[i]) n++; houseDoor = keep; render(0); return n / BG.length; };
  });
});
test.after(async () => browser?.close());

test('one home: Q puts it on the wall, it unfolds and opens, and E is your own hall, once', async () => {
  const r = await page.evaluate(() => {
    outside(1, 'housedoor'); const out = { before: promptText(), grew: [] }; useHeldItem(); out.menu = panelOpen();
    run(.1); interact(); out.early = [mode, promptText()]; for (let k = 0; k < 6; k++) { run(.4); out.grew.push(doorCells()); } run(1); out.open = promptText(); out.kept = inv.length;
    interact(); out.in = [mode, room.kind, homeRecord(room) === owned.homes[0], inv.length, houseDoor]; leaveRoom(); out.out = near(px, py, ...homeStreet(owned.homes[0])) < 1; return out;
  });
  assert.match(r.before, /enter/); assert.equal(r.menu, false); assert.deepEqual(r.early, ['walk', '']); assert.ok(r.grew[0] > .005 && r.grew.at(-1) > r.grew[0] * 2, r.grew.join()); assert.equal(r.open, 'E: go home'); assert.equal(r.kept, 1);
  assert.deepEqual(r.in, ['room', 'bellehome', true, 0, null]); assert.equal(r.out, true); assert.deepEqual(errors, []);
});
test('more than one: it asks which, by key or click, Esc puts it away, and you get the one you picked', async () => {
  for (const pick of [0, 1, 2]) {
    const list = await page.evaluate(() => { outside(3, 'housedoor'); useHeldItem(); window.asked = [...houseDoorEl.homes]; return [panelOpen(), [...houseDoorEl.querySelectorAll('[data-home]')].map(e => e.innerText)]; });
    assert.equal(list[0], true); assert.equal(list[1].length, 3); assert.equal(new Set(list[1]).size, 3);
    if (pick === 2) await page.locator('#housedoor [data-home="2"]').click(); else await page.keyboard.press('Digit' + (pick + 1));
    assert.deepEqual(await page.evaluate(k => { const shut = panelOpen() || paused; run(4); interact(); return [shut, homeRecord(room) === asked[k]]; }, pick), [false, true]);
  }
  await page.evaluate(() => { outside(3, 'housedoor'); useHeldItem(); }); await page.keyboard.press('Escape');
  assert.deepEqual(await page.evaluate(() => [panelOpen(), houseDoor, inv.length]), [false, null, 1]); assert.deepEqual(errors, []);
});
test('indoors too, out of the backrooms; not with no home, nowhere to put it, in a cell, or in the only home you have', async () => {
  const r = await page.evaluate(() => {
    const out = {}; outside(1, 'housedoor'); enterRoom('backrooms', { word: '', ret: [px, py, a] }, [2, 36.5, Math.PI]); render(0); useHeldItem(); run(4); out.cells = doorCells(); out.back = promptText(); interact(); out.home = room.kind;
    carryItem({ id: 'housedoor', uses: 0 }); held = 0; useHeldItem(); out.already = msgText;
    outside(0, 'housedoor'); useHeldItem(); out.none = msgText; outside(1, 'housedoor'); a += Math.PI; render(0); useHeldItem(); out.air = msgText;
    outside(1, 'housedoor'); enterRoom('jail', { word: 'JAIL', ret: [px, py, a], until: T + 9 }, ROOM_DEFS.jail.entry || [2, 2, 0]); render(0); useHeldItem(); out.jail = [msgText, houseDoor]; return out;
  });
  assert.ok(r.cells > .05, String(r.cells)); assert.equal(r.back, 'E: go home'); assert.equal(r.home, 'bellehome'); assert.match(r.already, /You're home/); assert.match(r.none, /buy a home/); assert.match(r.air, /bare wall/); assert.deepEqual(r.jail, ['Not in here.', null]); assert.deepEqual(errors, []);
});
test('Q takes it down, wandering off brings it back, and it is still yours', async () => {
  const r = await page.evaluate(() => {
    outside(1, 'housedoor'); useHeldItem(); run(4); useHeldItem(); const going = promptText(); run(4); const down = [houseDoor, inv.length];
    useHeldItem(); run(4); [px, py] = homeStreet(owned.homes[0]); run(.1); return [going === 'E: go home', down, houseDoor, inv.length, msgText];
  });
  assert.deepEqual(r, [false, [null, 1], null, 1, 'The door\'s back in your bag.']); assert.deepEqual(errors, []);
});
test('the spare you: you get up where you fell, no bill, no police, gun and policy untouched, and the other one is there', async () => {
  const r = await page.evaluate(() => {
    const out = {}; outside(0, 'spareyou', 'revolver'); policy.plan = 'plus'; policy.due = dayNum + 7; kidneyLoad({ sold: 3 }); wrongWake(); wrong.level = 10; wanted.stars = 3; const was = [px, py]; needs.health = 0; shotDown(); render(0);
    out.street = [mode, near(px, py, ...was) < .2, money, needs.health, maxHealth(), wanted.stars, inv.map(i => i.id), policy.face, spares.length, bodies.length, wrong.level]; out.said = msgText; out.apart = near(px, py, spares[0].x, spares[0].y) > .02;
    bodies.length = 0; spares[0].hidden = true; render(0); out.taken = spares.length;
    needs.health = 0; passOut('Again.'); out.again = [room.kind, money < 1000];
    outside(0, 'spareyou'); enterRoom('backrooms', { word: '', ret: [px, py, a] }, [2.5, 36.5, 0]); needs.health = 0; passOut('x'); render(0); out.room = [room.kind, room.props.filter(p => p.spare && p.dead).length, roomOpen(px, py), inv.length]; return out;
  });
  assert.deepEqual(r.street, ['walk', true, 1000, 75, 75, 0, ['revolver'], null, 1, 1, 18]); assert.match(r.said, /The other one doesn't/); assert.equal(r.apart, true); assert.equal(r.taken, 0);
  assert.equal(r.again[0], 'hospital'); assert.deepEqual(r.room, ['backrooms', 1, true, 0]); assert.deepEqual(errors, []);
});
test('on the shelf in the backrooms, and only one of you at a time', async () => {
  const r = await page.evaluate(() => {
    outside(0); enterRoom('backrooms', { word: '', ret: [px, py, a] }, [2.5, 40.5, Math.PI / 2]); render(0); backshopUseCounter(); const row = id => !!shopEl.querySelector(`[data-buy="${id}"] img`), out = [row('housedoor'), row('spareyou')];
    shopBuy('spareyou'); out.push(!!shopEl.querySelector('[data-buy="spareyou"]'), money); closeShop(); backshopUseCounter(); out.push(!!shopEl.querySelector('[data-buy="spareyou"]')); closeShop(); return out;
  });
  assert.deepEqual(r, [true, true, false, 700, false]); assert.deepEqual(errors, []);
});
