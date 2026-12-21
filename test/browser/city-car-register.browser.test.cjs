'use strict';
// Putting a stolen car in your name (property.js registerCar, damage-fx.js registerKey): steal a street car, pull up
// at an AUTO REPAIR's door, X. Not while the police want you, not if you can't pay, not for a race rival's car. Once
// done it's yours like a bought one: keys, the garage instead of the quick respray, kept across a save and load.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('register a stolen car: refused while wanted or short, then yours, keys and all, and kept', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1170, height: 800 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; clearInventory();
      const d = doors.find(o => o.sh.word === 'AUTO REPAIR');
      cars.length = 0; owned.cars.length = 0;
      const s = addCar({ type: 'suv', x: d.x - d.nx * 0.5, y: d.y - d.ny * 0.5, hx: 1, hy: 0, body: CYAN, parked: true });
      const key = code => { paused = false; dispatchEvent(new KeyboardEvent('keydown', { code })); paused = true; };
      // stolen: walk up and take it (well away from the garage, whose door E would take as the tow job), then pull up at the door
      const at = [s.x, s.y]; s.x = s.ex = worldCoord(d.x + 40); s.y = s.ey = worldCoord(d.y + 40);
      cars.splice(0, cars.length, s); mode = 'walk'; me = null; px = s.x - 0.3; py = s.y; a = 0; s.v = 0;
      key('KeyE');
      const out = { stole: me === s && s.mine && !s.owned, mode: [mode, me === s, s.mine, s.owned, me?.type].join() };
      [s.x, s.y] = at; px = s.x; py = s.y; s.v = 0;
      clearWanted(); money = 3000;
      out.prompt = sprayPrompt();
      // wanted: no papers
      wanted.stars = 2; key('KeyX'); out.wanted = msgText; out.ownedWanted = !!s.owned;
      // short of money
      clearWanted(); money = 100; key('KeyX'); out.short = msgText; out.money1 = money;
      // the papers
      money = 3000; key('KeyX'); out.done = msgText; out.paid = 3000 - money;
      out.owned = s.owned && owned.cars.includes(s) && s.model; out.keys = inv.some(it => it?.id === 'key_car_suv');
      out.after = sprayPrompt();
      // a race rival's car you've taken: no papers offered
      const rv = addCar({ type: 'car', x: s.x, y: s.y + 0.4, hx: 1, hy: 0, body: RED, racer: true }); rv.mine = true;
      me = rv; rv.player = true; s.player = false;
      out.rival = sprayPrompt(); key('KeyX'); out.rivalOwned = !!rv.owned;
      // kept: the save has it, a load brings it back as an SUV in the colour it was
      me = s; rv.player = false; s.player = true; mode = 'drive';
      saveGame(); const saved = JSON.parse(localStorage.getItem(SAVE_KEY)).cars.find(o => o.model === 'car_suv');
      out.saved = saved && { body: saved.body, CYAN };
      mode = 'walk'; me = null; s.player = false; loadGame();
      const back = owned.cars.find(c => c.model === 'car_suv');
      out.loaded = back && { type: back.type, body: back.body, owned: back.owned };
      return out;
    });
    assert.ok(r.stole, `taken off the street: ${r.mode}`);
    assert.match(r.prompt, /E: respray and fix it up \(\$100\.00\) {3}X: put it in your name \(\$960\.00\)/, r.prompt);
    assert.match(r.wanted, /Lose the heat first/); assert.equal(r.ownedWanted, false);
    assert.match(r.short, /Papers are \$960\.00/); assert.equal(r.money1, 100);
    assert.match(r.done, /yours/); assert.equal(r.paid, 960);
    assert.equal(r.owned, 'car_suv'); assert.ok(r.keys, 'the keys');
    assert.match(r.after, /E: the garage/);
    assert.doesNotMatch(r.rival, /X: /); assert.equal(r.rivalOwned, false);
    assert.deepEqual(r.saved, { body: r.saved?.CYAN, CYAN: r.saved?.CYAN });
    assert.deepEqual(r.loaded, { type: 'suv', body: r.saved.CYAN, owned: true });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
