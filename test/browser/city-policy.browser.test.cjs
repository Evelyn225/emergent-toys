'use strict';
// Continuance in the real page (city/policy-ui.js): the kiosk, dying on each plan, and your own look left alone.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser, page; const errors = [];
test.before(async () => {
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { requestAnimationFrame = () => 0; HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
  await page.evaluate(() => {
    env(0); render(0);
    window.street = plan => { devFree(); paused = false; mode = 'walk'; tod = 13; money = 1000; wakeT = 0; clearWanted(); policyReset(); policyLookChanged(); wrongReset(); const d = doors.find(d => d.dist === 'midtown'); px = worldCoord(d.x - Math.sign(d.nx) * 0.35); py = worldCoord(d.y - Math.sign(d.ny) * 0.35); a = 0; body.z = body.crouch = 0; env(0); if (plan) policySign(plan); };
    window.hospital = () => { const s = SERVICES.find(b => b.kind === 'amb'); enterRoom('hospital', { word: 'HOSPITAL', ret: [...s.door, Math.PI / 2] }, [8.65, 2.7, -Math.PI / 2]); };
  });
});
test.after(async () => browser?.close());
const run = (name, body, check) => test(name, async () => { check(await page.evaluate(body)); assert.deepEqual(errors, []); });

test('the kiosk: E opens it, a key signs, a click changes, and it shuts', async () => {
  assert.equal(await page.evaluate(() => { street(); hospital(); render(0); return promptText(); }), 'E: Continuance');
  await page.keyboard.press('KeyE'); assert.match(await page.locator('#continuance').innerText(), /Not covered\. A stay is \$80/);
  await page.keyboard.press('Digit1'); assert.deepEqual(await page.evaluate(() => [policy.plan, money]), ['basic', 995]);
  await page.locator('[data-plan=plus]').click(); assert.deepEqual(await page.evaluate(() => [policy.plan, money, JSON.parse(localStorage.getItem(SAVE_KEY)).policy.plan]), ['plus', 955, 'plus']);
  await page.locator('[data-plan=cancel]').click(); assert.equal(await page.evaluate(() => policy.plan), null);
  await page.keyboard.press('KeyE'); assert.deepEqual(await page.evaluate(() => [panelOpen(), paused]), [false, false]); assert.deepEqual(errors, []);
});
run('every hospital has one you can walk up to, and the ways in and out still work', () => { const out = []; for (const s of SERVICES.filter(b => b.kind === 'amb')) { street(); enterRoom('hospital', { word: 'HOSPITAL', ret: [...s.door, Math.PI / 2] }, [8.65, 2.7, -Math.PI / 2]); out.push(promptText() === 'E: Continuance' && free(8.65, 2) && roomPath(7, 8.4, 10.9, 1.5).length > 0 && free(10.5, 3.3)); } return out; }, r => assert.ok(r.length && r.every(Boolean)));
run('uncovered: the hospital and the bill, as before', () => { street(); const d = dayNum; passOut('A fall.'); return [room.kind, money, dayNum - d, msgText, policyTall()]; }, r => assert.deepEqual(r, ['hospital', 920, 0, 'Hospital. A fall. Bill: $80.00.', 0]));
run('Basic: tomorrow, as somebody else, and your own look is untouched, saved and unsaved', () => {
  setPlayerAppearance({ ...appearanceDefault(), skin: 3, hat: 4 }); street('basic'); noto.level = 70; const own = JSON.stringify(playerAppearance), stored = localStorage.getItem(PLAYER_APPEARANCE_KEY), d = dayNum, before = (render(0), eye), skin = playerSkinColour();
  passOut('A fall.'); wakeT = 0; const out = [room.kind, money, dayNum - d, noto.level]; render(0); out.push(+Math.abs(eye - before - 1.53).toFixed(2)); const rider = skaterLook();
  out.push(JSON.stringify(playerLook()) !== own, playerSkinColour() !== skin, JSON.stringify(playerAppearance) === own, localStorage.getItem(PLAYER_APPEARANCE_KEY) === stored);
  saveGame(); policyReset(); policyLoad(JSON.parse(localStorage.getItem(SAVE_KEY)).policy); out.push(!!policyLook()); policyCancel(); passOut('Again.'); out.push(JSON.stringify(playerLook()) === own, skaterLook() !== rider); return out;
}, r => { assert.deepEqual(r.slice(0, 4), ['hospital', 995, 1, 0]); assert.equal(r[4], 0.12); assert.ok(r.slice(5).every(Boolean), JSON.stringify(r)); });
run('Plus: footsteps come late', () => { street('plus'); passOut('A fall.'); return [room.kind, money, policyLateSteps() || policy.off]; }, r => assert.deepEqual(r, ['hospital', 960, true]));
run('Premium: beside your own bed in every kind of home, and out by its door; a hotel without one', () => {
  const out = [];
  for (const id of [null, 'home_studio', 'home_room', 'home_loft', 'home_belle', 'home_island']) {
    street(); owned.homes.length = 0; money = 1e6; if (id && !buy(id)[0]) { out.push([id, 'not bought']); continue; } money = 1000; policySign('premium'); passOut('A fall.'); wakeT = 0; render(0);
    const row = [id, room.kind, money, !!homeRecord(), roomOpen(px, py), id ? homeSpot() : null, msgText]; leaveRoom(); if (!id) { row.push(room?.kind); if (room) leaveRoom(); } row.push(mode, !map[idx(Math.floor(px), Math.floor(py))]); out.push(row);
  }
  owned.homes.length = 0; return out;
}, r => assert.deepEqual(r, [[null, 'hotelroom', 850, false, true, null, 'A hotel room. A fall. You\'re covered.', 'hotel', 'walk', true],
  ...[['home_studio', 'home'], ['home_room', 'rentroom'], ['home_loft', 'loft'], ['home_belle', 'bellehome'], ['home_island', 'islandhome']].map(([id, k]) => [id, k, 850, true, true, 'bed', 'Home. A fall. You\'re covered.', 'walk', true])]));
run('the paper carries the notice, and the post says when it is charged', () => {
  street('premium'); passOut('A fall.'); dayNum++; inv.push({ id: 'newspaper', uses: 9 }); held = inv.length - 1; useHeldItem(); const read = msgText === 'Headline: ' + policy.notice.line; wakeT = 0; dayNum = policy.due; msgT = 0; stepPolicy(); return [read, msgText];
}, r => assert.deepEqual(r, [true, 'Continuance: $150.00 for another week of Premium.']));
run('dev tools: put a plan on, and die', () => { street(); devTab = 'other'; openDev(); const press = t => [...devEl.querySelectorAll('button')].find(b => b.textContent === t).click(); press('Basic'); const p = policy.plan; press('Die now'); return [p, devOpen(), room.kind, !!policy.face]; }, r => assert.deepEqual(r, ['basic', false, 'hospital', true]));
