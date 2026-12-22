'use strict';
// The cards around a minigame (how to play, paused, how it went), leaving without losing anything by accident, the
// messages that used to be hidden behind one, and the first few minutes' pointers. ?cards: they're off under automation.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); });
async function city(run, opt = {}) {
  const p = await browser.newPage({ viewport: { width: 1170, height: 800 }, ...opt }), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  try {
    await p.addInitScript(() => {
      requestAnimationFrame = () => 0;
      window.locks = 0; HTMLCanvasElement.prototype.requestPointerLock = () => { window.locks++; return Promise.resolve(); };
    });
    await p.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href + '?cards');
    await p.evaluate(() => { tod = 14; env(0); render(0); paused = false; money = 50; tickets = 0; firstSteps = null;
      window.show = () => { if (TOUCH) showTouch(); drawGame(); if (TOUCH) showTouch(); drawGame(); }; });
    await run(p); assert.deepEqual(errors, []);
  } finally { await p.close(); }
}
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const title = p => p.locator('.game-result h2').innerText();

test('the first go explains itself and waits; SPACE starts it without counting as a move; the next go is brief', () => city(async p => {
  await p.evaluate(() => { startGame('ringtoss', 'arcade'); for (let i = 0; i < 60; i++) stepGame(1 / 30); show(); });
  assert.equal(await title(p), 'HOW TO PLAY');
  assert.match(await p.locator('.game-extra').innerText(), /throw[\s\S]*Pays[\s\S]*Tip/);
  await p.keyboard.press('Space');
  assert.deepEqual(await p.evaluate(() => { stepGame(1 / 30); show(); return [game.card, game.g.over, !!game.g.score, K.Space || 0, document.querySelector('.game-result-space').hidden]; }), [null, false, false, 0, true]);
  assert.equal(await p.evaluate(() => { game = null; startGame('ringtoss', 'arcade'); show(); return game.card; }), 'ready');
  // walking away from one you never started gives the money back
  const before = await p.evaluate(() => money);
  await p.keyboard.press('KeyE');
  assert.deepEqual(await p.evaluate(m => [game, money - m], before), [null, 1]);
}));

test('every game in the city has a guide, and its card fits the screen with the way on in reach', () => city(async p => {
  for (const [width, height] of [[1170, 800], [800, 500]]) {
    await p.setViewportSize({ width, height });
    const bad = await p.evaluate(() => Object.keys(GAMES).filter(id => id !== 'lapdance').filter(id => {
      const c = GAMES[id]();
      startGame(id, c.shift ? 'shift' : 'arcade'); game.card = 'intro'; show();
      const r = document.querySelector('.game-result').getBoundingClientRect(), b = document.querySelector('[data-game-action=start]');
      b.scrollIntoView(); const q = b.getBoundingClientRect(), ok = GAME_GUIDE[id] && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && q.bottom <= innerHeight && q.height >= 44;
      game = null; hideMinigamePresentation(); return !ok;
    }));
    assert.deepEqual(bad, []);
  }
}));

test('a result survives the key you were hammering, then the next press plays again', () => city(async p => {
  await p.evaluate(() => { startGame('snake', 'arcade', '', undefined, true); game.g.over = true; stepGame(0.03); show(); });
  await p.keyboard.press('Space');
  assert.equal(await p.evaluate(() => game.g.over), true, 'still showing');
  await p.waitForTimeout(750);
  await p.keyboard.press('Space');
  assert.deepEqual(await p.evaluate(() => [game.g.over, game.card, money]), [false, null, 49]);
  await p.evaluate(() => { game.g.over = true; stepGame(0.03); show(); });
  await p.locator('[data-game-action=again]').click(); // a button means it, straight away
  assert.deepEqual(await p.evaluate(() => [game.g.over, money]), [false, 48]);
}));

test('leaving something you would lose asks first and says what it costs; leaving a free one does not', () => city(async p => {
  await p.evaluate(() => { startGame('serve', 'shift', '', undefined, true); game.g.score = 10; show(); });
  await p.keyboard.press('KeyE'); await p.evaluate(() => show());
  assert.equal(await title(p), 'PAUSED');
  assert.match(await p.locator('.game-outcome').innerText(), /Clock off now and you're paid \$/);
  const t = await p.evaluate(() => { const s = game.g.status(); for (let i = 0; i < 30; i++) stepGame(0.1); return s === game.g.status(); });
  assert.ok(t, 'the clock is stopped');
  await p.keyboard.press('Space');
  assert.deepEqual(await p.evaluate(() => [game.card, money]), [null, 50]);
  await p.keyboard.press('Escape'); await p.keyboard.press('KeyE');
  assert.deepEqual(await p.evaluate(() => [game, money > 50]), [null, true]);
  await p.evaluate(() => { startGame('snake', 'arcade', '', undefined, true); });
  await p.keyboard.press('KeyE');
  assert.equal(await p.evaluate(() => game), null);
  await p.evaluate(() => { startGame('mahjong', 'table', '', undefined, true); });
  await p.keyboard.press('KeyE'); await p.evaluate(() => show());
  assert.match(await p.locator('.game-outcome').innerText(), /lose your \$5/);
}));

test('messages show over a game, and the pause menu opens and closes over one', () => city(async p => {
  await p.evaluate(() => { startGame('pong', 'arcade', '', undefined, true); say('You can\'t afford that.', 4); show(); });
  assert.equal(await p.locator('.game-message').innerText(), 'You can\'t afford that.');
  await p.keyboard.press('Escape'); await p.evaluate(() => show());
  await p.locator('[data-game-action=menu]').click();
  assert.equal(await p.evaluate(() => paused), true);
  await p.keyboard.press('Escape');
  assert.deepEqual(await p.evaluate(() => [paused, game.card, locks]), [false, 'pause', 0], 'back to the paused game, the mouse still free');
}));

test('a win reads as a win: Pong, the crane, and bests are kept and saved', () => city(async p => {
  const see = async f => { await p.evaluate(f); await p.evaluate(() => { stepGame(0.03); show(); }); return p.locator('.game-result').innerText(); };
  assert.match(await see(() => { startGame('pong', 'arcade', '', undefined, true); game.g.score = 7; game.g.over = true; }), /YOU WIN/);
  assert.equal(await p.evaluate(() => gameRecords.pong), 2, 'the next one is harder');
  await p.evaluate(() => { game = null; startGame('pong', 'arcade', '', undefined, true); });
  await p.keyboard.press('KeyE'); // (walking out isn't losing)
  assert.equal(await p.evaluate(() => gameRecords.pong), 2);
  assert.match(await see(() => { startGame('crane', 'arcade', '', undefined, true); game.g.prize = 'duck'; game.g.over = true; }), /YOU WON ONE!\s+Rubber duck/i);
  assert.match(await see(() => { startGame('snake', 'arcade', '', undefined, true); game.g.score = 20; game.g.over = true; }), /NEW BEST[\s\S]*YOU\s*20/);
  assert.match(await see(() => { startGame('snake', 'arcade', '', undefined, true); game.g.score = 5; game.g.over = true; }), /GAME OVER[\s\S]*Best: 20/);
  await p.evaluate(() => { game = null; const d = JSON.parse(JSON.stringify(gameRecords)); loadGameRecords({ seen: 'x', best: { snake: -4, nosuch: 9 } }); if (gameRecords.best.snake || gameRecords.best.nosuch) throw new Error('kept junk'); loadGameRecords(d); });
  assert.equal(await p.evaluate(() => gameRecords.best.snake), 20);
}));

for (const [name, viewport] of [['portrait', { width: 390, height: 844 }], ['landscape', { width: 844, height: 390 }], ['small', { width: 320, height: 568 }]])
  test(`a phone gets arrows and a button that says what it does (${name})`, () => city(async p => {
    const bad = await p.evaluate(() => {
      const out = [];
      for (const [id, guide] of Object.entries(GAME_GUIDE)) {
        startGame(id, GAMES[id]().shift ? 'shift' : 'arcade', '', undefined, true); show();
        const dirs = [...document.querySelectorAll('.dpad i')].filter(e => e.offsetParent && e.getBoundingClientRect().height), want = { all: 4, lr: 2, ud: 2, u: 1 }[guide.pad] || 0;
        if (dirs.length !== want) out.push(`${id}: ${dirs.length} arrows`);
        const boxes = [...dirs, ...document.querySelectorAll('.pad button')].map(e => e.getBoundingClientRect()).filter(r => r.height), foot = document.querySelector('#minigame-hud footer').getBoundingClientRect();
        if (boxes.some(r => r.width < 44 || r.height < 44 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight)) out.push(`${id}: a control is small or off screen`);
        if (boxes.some((r, i) => boxes.some((q, j) => j > i && r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1))) out.push(`${id}: controls overlap`);
        if (foot.height && boxes.some(r => r.left < foot.right - 1 && foot.left < r.right - 1 && r.top < foot.bottom - 1 && foot.top < r.bottom - 1)) out.push(`${id}: status under the controls`);
        game = null; hideMinigamePresentation(); showTouch();
      }
      return out;
    });
    assert.deepEqual(bad, []);
  }, { ...phone, viewport }));

test('the direction pad holds a direction and lets go of it', () => city(async p => {
  await p.evaluate(() => { startGame('snake', 'arcade', '', undefined, true); show(); });
  const held = await p.evaluate(() => {
    const el = document.querySelector('.dpad'), r = el.getBoundingClientRect(), fire = (type, x, y) => el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, changedTouches: [new Touch({ identifier: 3, target: el, clientX: x, clientY: y })] }));
    const out = [], arrows = () => ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].filter(k => K[k]).join();
    fire('touchstart', r.left + r.width / 2, r.top + 10); out.push(arrows());
    fire('touchmove', r.right - 10, r.top + r.height / 2); out.push(arrows());
    fire('touchend', r.right - 10, r.top + r.height / 2); out.push(arrows()); return out;
  });
  assert.deepEqual(held, ['ArrowUp', 'ArrowRight', '']);
}, phone));

test('the counter offers its shift and what it pays, and J starts it without opening the shop', () => city(async p => {
  await p.evaluate(() => { tod = 12; enterRoom('diner', { word: 'DINER', neon: RED, ret: [px, py, a], line: 'Hi!' }, [6, 3, -Math.PI / 2]); px = 6; py = 2.4; });
  assert.match(await p.evaluate(() => promptText()), /J: work a shift \(\$20-60\) {3}E: shop$/);
  await p.keyboard.press('KeyJ');
  assert.deepEqual(await p.evaluate(() => [game.g.id, game.card, room.worked]), ['serve', 'intro', true]);
  await p.keyboard.press('KeyE'); // not now
  assert.deepEqual(await p.evaluate(() => [game, room.worked]), [null, false]);
}));

test('the first steps tick themselves off as you do them, survive a save, and go', () => city(async p => {
  const at = () => p.evaluate(() => { stepFirstSteps(); return firstSteps && firstSteps.at; });
  await p.evaluate(() => firstStepsAgain());
  assert.equal(await at(), 0);
  assert.match(await p.evaluate(() => firstStepText()), /1\/4: W A S D/);
  await p.evaluate(() => { px += 4; }); assert.equal(await at(), 1);
  await p.evaluate(() => { firstSteps.used = true; }); assert.equal(await at(), 2);
  assert.equal(await p.evaluate(() => { const at = firstStepsSave(); firstStepsLoad(at); return firstSteps.at; }), 2);
  await p.evaluate(() => openBigMap()); assert.equal(await at(), 3);
  await p.evaluate(() => { closeBigMap(); startGame('snake', 'arcade'); }); assert.equal(await at(), null);
  assert.equal(await p.evaluate(() => { firstStepsLoad(undefined); return firstSteps; }), null, 'an old save has none');
}));

test('the pause menu keeps settings in tabs and starting over out of the way', () => city(async p => {
  await p.evaluate(() => openPause());
  assert.equal(await p.locator('[data-act=resume]').isVisible(), true);
  assert.equal(await p.locator('[data-act=newgame]').isVisible(), false);
  await p.locator('[data-pause-tab=view]').click();
  assert.deepEqual([await p.locator('[data-set=fov]').isVisible(), await p.locator('[data-act=resume]').isVisible()], [true, false]);
  await p.locator('[data-pause-tab=more]').click();
  assert.equal(await p.locator('[data-act=newgame]').isVisible(), true);
}));
