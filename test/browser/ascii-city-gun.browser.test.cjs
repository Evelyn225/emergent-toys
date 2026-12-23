'use strict';
// The revolver (gun.js, gun-ui.js), in the real page: bought under the pawnbroker's counter after nine, in your hand
// with the crosshair over the middle of the screen, Q firing (the flash, the streak, the body), R reloading; the
// fortune teller's word to somebody with a name for themselves; and no fine for a killing.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const URL_ = pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href;

test('the pawnbroker after nine, the gun in your hand, Q and R, the fortune teller, and no fine for a killing', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL_);
    await page.waitForFunction(() => typeof pullTrigger === 'function' && Number.isFinite(eye));
    await page.evaluate(() => localStorage.clear());
    // the pawn shop: nothing under the counter at noon; after nine, the revolver and the rounds
    const shop = await page.evaluate(() => {
      paused = true; clearWanted(); sleep = null; money = 5000; clearInventory(); tod = 12;
      const noon = stockFor('pawn', 'PAWN').includes('revolver');
      tod = 22; openShop('PAWN', stockFor('pawn', 'PAWN'));
      const rows = [...document.querySelectorAll('#shop [data-buy]')].map(b => b.dataset.buy);
      shopBuy('revolver'); shopBuy('ammo'); closeShop();
      return { noon, rows, inv: inv.map(it => it.id), line: msgText };
    });
    assert.equal(shop.noon, false);
    assert.deepEqual(shop.rows.slice(-3), ['revolver', 'ammo', 'kidneysell']);
    assert.deepEqual(shop.inv, ['revolver', 'ammo']);
    // out on the sidewalk outside a shop, the gun in hand: R loads it (and doesn't tip your head back), Q fires
    const out = await page.evaluate(() => {
      const door = doors.find(d => d.use === 'shop' && d.dist === 'midtown');
      mode = 'walk'; room = null; px = door.x; py = door.y; a = door.ny ? 0 : Math.PI / 2; pitch = 0; held = 0;
      for (const p of people) { p.hidden = true; p.x = mod(px + 40, N); }
      for (const c of footCops) c.x = mod(px + 120, N);
      const who = people[0]; Object.assign(who, { x: mod(px + Math.cos(a) * 0.6, N), y: mod(py + Math.sin(a) * 0.6, N), hidden: false, path: [], talk: 99, wait: 0 }); // (stopped, talking to somebody)
      paused = false; return true;
    });
    assert.ok(out);
    await page.keyboard.down('KeyR'); await page.waitForTimeout(100); await page.keyboard.up('KeyR');
    const loading = await page.evaluate(() => ({ reload: gun.reload > 0, pitch }));
    assert.ok(loading.reload, 'R reloads');
    assert.equal(loading.pitch, 0, 'and doesn\'t look up');
    await page.waitForFunction(() => gun.reload === 0 && inv[0].uses === 6, null, { timeout: 5000 });
    await page.keyboard.press('KeyQ');
    const shot = await page.evaluate(() => ({ what: gun.shots.at(-1).what, dead: !!people[0].dead, left: inv[0].uses, wanted: wanted.fired }));
    assert.deepEqual(shot, { what: 'person', dead: true, left: 5, wanted: true });
    await page.waitForTimeout(150);
    const drawn = await page.evaluate(() => { paused = true; render(0); return { hand: handDrawn && handDrawn.id, crosshair: aimLook.t >= 0 }; });
    assert.deepEqual(drawn, { hand: 'revolver', crosshair: true });
    // the fortune teller, to somebody known for it: the pawn shop after nine (once a day)
    const told = await page.evaluate(() => { noto.level = NOTO_KNOWN + 5; clearInventory(); const first = tellFortune(), again = tellFortune(); return { first, again }; });
    assert.match(told.first, /pawnbroker.*under the counter.*After nine/s);
    assert.doesNotMatch(told.again, /pawnbroker/);
    // busted for a killing: no fine on offer
    const busted = await page.evaluate(() => { money = 5000; addWanted('murder', px, py, true); openBusted(); const fine = document.querySelector('#busted [data-fine]').disabled; bustedChoice('jail'); return { fine, room: room && room.kind }; });
    assert.deepEqual(busted, { fine: true, room: 'jail' });
    await page.evaluate(() => localStorage.clear());
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('hit somebody fast enough in a car and they die: a body for the ambulance, 3 stars for it (a shooting is 4), no fine; slower, they get up with 1', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL_);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    await page.evaluate(() => localStorage.clear());
    const run = speed => page.evaluate(speed => { // at the wheel down an empty street, somebody standing in the road ahead, a cop watching
      paused = true; clearWanted(); reports.length = 0; mode = 'walk'; room = null; me = null;
      for (const p of people) p.hidden = true;
      for (const c of cars) if (c.player) c.player = false;
      const lane = randomLane(0), c = cars.find(o => !o.patrol && !o.ev && !o.player);
      Object.assign(c, { x: lane.x, y: lane.y, hx: lane.hx, hy: lane.hy, v: speed, travelA: Math.atan2(lane.hy, lane.hx), player: true, parked: false });
      for (const o of cars) if (o !== c && Math.hypot(rel(o.x - c.x), rel(o.y - c.y)) < 3) { o.x = mod(o.x + 40, N); o.ex = o.x; }
      me = c; mode = 'drive'; px = c.x; py = c.y; a = c.travelA;
      const who = people[0]; Object.assign(who, { hidden: false, path: [], talk: 99, wait: 0, x: mod(c.x + c.hx * 0.6, N), y: mod(c.y + c.hy * 0.6, N) }); delete who.dead; delete who.down;
      Object.assign(footCops[0], { x: mod(c.x - c.hy * 1.2, N), y: mod(c.y + c.hx * 1.2, N), goal: null, corner: null, post: true }); delete footCops[0].down;
      K.KeyW = 1; for (let k = 0; k < 40 && !who.down; k++) drive(0.02); K.KeyW = 0;
      return { down: !!who.down, dead: !!who.dead, body: bodies.some(b => b.who === who), stars: wanted.stars, crime: wanted.crime, fine: wanted.killed };
    }, speed);
    const slow = await run(0.8);
    assert.deepEqual([slow.down, slow.dead, slow.body, slow.stars], [true, false, false, 1], JSON.stringify(slow));
    const fast = await run(2.6);
    assert.deepEqual(fast, { down: true, dead: true, body: true, stars: 3, crime: 'killing someone with a car', fine: true });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
