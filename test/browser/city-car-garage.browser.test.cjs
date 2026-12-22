'use strict';
// The garage (garage-ui.js, car-tuning.js): your own car at an AUTO REPAIR's door, E opens it; a number picks a page,
// a number fits a part and pays for it; the respray in the colour you chose; the looks drawn on the car (stripes,
// chrome, tint, neon at night); the lot kept across a save and load. A stolen car still gets the quick respray.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('garage: tuning and looks fitted to your own car, paid for, drawn, and kept', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1170, height: 800 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0;
      const d = doors.find(o => o.sh.word === 'AUTO REPAIR');
      cars.length = 0;
      const c = spawnOwnedCar('car_sedan', d.x - d.nx * 0.5, d.y - d.ny * 0.5, 1, 0, true);
      me = c; c.player = true; mode = 'drive'; px = c.x; py = c.y; a = 0; money = 3000;
      const key = code => { paused = false; dispatchEvent(new KeyboardEvent('keydown', { code })); };
      const out = { at: !!sprayShopAt(c.x, c.y), prompt: sprayPrompt() };
      key('KeyE'); out.open = garageEl?.style.display === 'flex';
      out.home = [...garageEl.querySelectorAll('[data-g]')].map(b => b.textContent.replace(/\s+/g, ' ').trim());
      key('Digit2'); out.tyresPage = garageEl.querySelector('h2').textContent;
      key('Digit3'); out.tyres = tuneOf(c, 'tyres'); out.paid = 3000 - money; // (semi-slicks)
      key('Backspace'); out.home2 = garageEl.textContent; key('Digit6'); out.engineDyno = garageEl.textContent;
      const bars = () => garageEl.querySelector('.gbars')?.textContent || ''; out.barsBefore = bars();
      key('Digit2'); out.turbo = tuneOf(c, 'turbo'); out.spec = carTune(c).turbo; out.barsAfter = bars();
      out.enginePage = [...garageEl.querySelectorAll('[data-g]')].map(b => b.textContent.replace(/\s+/g, ' ').trim());
      key('Digit4'); out.engine = tuneOf(c, 'engine'); // (the turbo, then the engine, then the gears: an ECU remap)
      key('Backspace'); key('Digit7'); key('Digit6'); out.stripe = c.look?.stripe; // (orange)
      key('Backspace'); key('Digit8'); key('Digit6'); out.rims = c.look?.rims; // (chrome)
      key('Backspace'); key('Digit9'); key('Digit2'); out.tint = c.look?.tint; key('Digit5'); out.wing = c.look?.wing; out.kitPage = garageEl.textContent; key('Digit8'); out.kit = c.look?.kit; // (clear, tinted, no spoiler, a ducktail, a wing, no kit, the street kit, the race kit)
      key('Backspace'); key('Digit0'); key('Digit4'); out.glow = c.look?.glow === GREEN; // (none, red, blue, green)
      out.spent = 3000 - money;
      // back to stock tyres: free
      key('Backspace'); key('Digit2'); key('Digit1'); out.stock = tuneOf(c, 'tyres'); out.spent2 = 3000 - money;
      key('Escape'); out.escBack = garageEl.style.display === 'flex' && garagePage == null; // (on a page, Esc backs up to the list)
      key('Digit2'); garageEl.querySelector('[data-back]').click(); out.clickBack = garagePage == null && garageEl.style.display === 'flex';
      key('Escape'); out.closed = garageEl.style.display !== 'flex';
      // the respray, in red (it came blue): the shutter, ten minutes in a fade
      key('KeyE'); key('Digit1'); key('Digit1'); out.sleeping = !!sleep?.spray;
      for (let k = 0; k < 120 && sleep; k++) { T += 1 / 30; stepSpray(1 / 30); }
      out.body = c.body; out.RED = RED;
      paused = true;
      // drawn: from beside it, at night
      tod = 23; night = 1; me = null; mode = 'walk'; c.player = false; px = c.x - 0.6; py = c.y - 0.6; a = Math.atan2(c.y - py, c.x - px); pitch = -0.15;
      render(0);
      let orange = 0, green = 0;
      for (let i = 0; i < CH.length; i++) { if (BG[i] >> 4 === ORANGE) orange++; }
      carGlowReset(); carGlowAdd(c, c.x - px, c.y - py, 1, 0); const glow = carGlowAt(c.x, c.y);
      green = glow && glow[1] === GREEN ? 1 : 0;
      const withWing = BG.join(); const w = c.look.wing; delete c.look.wing; render(0); const noWing = BG.join(); c.look.wing = w;
      delete c.look.kit; render(0); const noKit = BG.join(); c.look.kit = 'race'; render(0);
      out.drawn = { orange, green, chrome: rimFor(c, 'car') === RIMS.chrome, wing: withWing !== noWing, kit: withWing !== noKit };
      // kept across a save and load
      saveGame(); const saved = JSON.parse(localStorage.getItem(SAVE_KEY)), mine = saved.cars.find(o => o.model === 'car_sedan');
      out.saved = { tune: mine.tune, look: mine.look };
      // a stolen car: the old quick respray
      const s = addCar({ type: 'car', x: c.x, y: c.y + 0.4, hx: 1, hy: 0, body: RED }); me = s; mode = 'drive'; s.player = true; px = s.x; py = s.y;
      out.stolen = sprayPrompt();
      return out;
    });
    assert.ok(r.at && /E: the garage/.test(r.prompt), `the prompt: ${r.prompt}`);
    assert.ok(r.open, 'E opens it');
    assert.equal(r.home.length, 10, `ten pages: ${r.home}`);
    assert.match(r.tyresPage, /tyres/);
    assert.equal(r.tyres, 'slick'); assert.equal(r.paid, 320);
    assert.equal(r.turbo, 'kit'); assert.equal(r.spec, true);
    assert.match(r.barsBefore, /Speed\s*█+░*\s*\d+ km\/h/, 'the bars on the engine page too');
    assert.notEqual(r.barsAfter, r.barsBefore, `and they move as you fit the turbo: ${r.barsBefore} -> ${r.barsAfter}`);
    assert.equal(r.rims, 'chrome'); assert.equal(r.tint, 1); assert.equal(r.glow, true);
    assert.equal(r.engine, 'remap'); assert.equal(r.enginePage.length, 8, `the turbo, the engine and the gears on one page: ${r.enginePage}`);
    assert.equal(r.wing, 'wing'); assert.equal(r.kit, 'race');
    assert.match(r.kitPage, /Race kit[\s\S]*more front grip at speed[\s\S]*top -\d+ km\/h · grip \+/, 'the race kit, and what it would do');
    assert.match(r.home2, /Speed\s*█+░*\s*\d+ km\/h\s*Acceleration\s*█+░*\s*0-100 \d+\.\ds\s*Braking\s*█+░*\s*Grip\s*█+░*/, 'the bars under its name');
    assert.match(r.engineDyno, /Turbo kit[\s\S]*0-100 -\d\.\d s · top \+\d+ km\/h/, 'what the turbo would do');
    assert.match(r.engineDyno, /Short gears[\s\S]*0-100 -\d\.\d s · top -\d+ km\/h/, 'quicker, but a lower top end');
    assert.equal(r.spent, 320 + 600 + 350 + 60 + 140 + 80 + 320 + 760 + 150);
    assert.equal(r.stock, 'street'); assert.equal(r.spent2, r.spent, 'back to stock: free');
    assert.ok(r.escBack, 'Esc on a page goes back to the list'); assert.ok(r.clickBack, 'and so does the Back button');
    assert.ok(r.closed, 'Esc on the list closes it');
    assert.ok(r.sleeping, 'the respray under way');
    assert.equal(r.body, r.RED, 'in the colour chosen');
    assert.ok(r.drawn.orange > 3, `orange stripes drawn: ${r.drawn.orange}`);
    assert.ok(r.drawn.green && r.drawn.chrome && r.drawn.wing && r.drawn.kit, JSON.stringify(r.drawn));
    assert.deepEqual(r.saved.tune, { turbo: 'kit', engine: 'remap' });
    assert.equal(r.saved.look.rims, 'chrome'); assert.equal(r.saved.look.wing, 'wing'); assert.equal(r.saved.look.kit, 'race');
    assert.match(r.stolen, /E: respray and fix it up/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
