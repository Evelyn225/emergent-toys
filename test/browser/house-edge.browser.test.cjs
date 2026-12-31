'use strict';
// House Edge in a real browser: a pack torn by hand, cards turned over, cards flicked at the horde. The rules are covered by
// test/house-edge-rules.test.cjs.
const test = require('node:test');
const assert = require('node:assert');
const helper = require('./helpers/os-page.cjs');

let harness;
test.before(async () => { harness = await helper.startHarness(); });
test.after(async () => { if (harness) await harness.stop(); });

test('point at something new to read it, and the shopkeeper looks where you point', async () => {
  const context = await harness.browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await context.newPage(), errors = []; page.setDefaultTimeout(10000); page.on('pageerror', e => errors.push(String(e)));
  try {
    await page.goto(helper.BASE + '/house-edge.html'); await page.waitForFunction(() => last > 0); const sign = () => page.textContent('#say'), over = async i => { const b = await page.locator('#pockets button').nth(i).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 3 }); }, away = () => page.mouse.move(1270, 200);
    // The store: a charm and a card, with no click.
    await page.evaluate(() => { keep(b => { b.runs = 5; b.shown = true; }); begin(); g.wave = 3; g.chips = 300; g.stock(); g.shelf[0].id = 'CAT'; g.shelf[4].card = g.make(1, 1); shop(); }); await away(); const before = await sign();
    await over(0); assert.match(await sign(), /^Black cat.*13th kill/); await over(4); assert.match(await sign(), /^Foil Blast.*Explodes/); assert.deepStrictEqual(await page.evaluate(() => [picked, g.chips]), [-1, 300], 'nothing is picked by it'); await away(); assert.strictEqual(await sign(), before);
    // Once something is picked, that is what the sign goes back to.
    await page.click('#pockets button >> nth=0'); await over(4); assert.match(await sign(), /^Foil Blast/); await away(); assert.match(await sign(), /^Black cat/);
    // Nothing is said about a slot that has been sold, even with the pointer still on it.
    await over(4); await page.click('#pockets button >> nth=4'); await page.click('#do button:has-text("Buy for")'); await over(4); assert.doesNotMatch(await sign(), /Explodes/); await away(); assert.doesNotMatch(await sign(), /Explodes/);
    // The keeper's head goes all four ways, and the paws stay on the shelf.
    const look = async (x, y) => { await page.mouse.move(x, y); await page.waitForFunction(([x, y]) => { const w = watching(keeperAt()); return gaze[0] === x && gaze[1] === y && Math.abs(keeper.look[0] - w[0]) < 0.03 && Math.abs(keeper.look[1] - w[1]) < 0.03; }, [x, y]); return page.evaluate(() => [keeper.way, ...keeper.look]); };
    const [a, b, c, d] = [await look(10, 300), await look(1270, 300), await look(345, 20), await look(345, 700)]; assert.deepStrictEqual([a[0], b[0], c[0], d[0]], ['left', 'right', 'ahead', 'ahead']); assert.ok(c[2] < -0.3 && d[2] > 0.9, 'up and down');
    assert.ok(await page.evaluate(() => { const px = n => turnedHead('ahead', ...n).toDataURL(), all = [[0, 0], [0.3, 0], [-0.2, 0], [0, 1], [0, -1]].map(px); return new Set(all).size === 5; }), 'every way is a picture of its own');
    assert.ok(await page.evaluate(() => { const z = keeperAt(), top = (Math.round(rackTop() / grid()) - 9) * grid(); return z.y > top && z.y <= top + 3 * grid(); }), 'on the edge');
    // Right under the pointer the snout is in the middle, and it goes as far left as it goes right.
    assert.ok(await page.evaluate(() => { const snout = u => { keeper.look = [u, 0]; keeper.way = 'ahead'; keeper.mood = keeper.talk = 0; keeper.blink = 2; const z = keeperAt(); picked = -1; gaze = [z.x + 3 * z.k + u * clamp(W * 0.34, 130, 380), z.y - 50 * z.k]; const d = turnedHead(...keeperFace(0, z)).getContext('2d').getImageData(0, 30, KEEP, 30).data; let sum = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] > 180 && d[i + 1] < 115 && d[i + 2] < 115) { sum += i / 4 % KEEP; n++; } return sum / n - MIDDLE / 2; }; const [far, left, middle, right, wide] = [-0.5, -0.25, 0, 0.25, 0.5].map(snout); return Math.abs(middle) < 3 && far < left && left < -2 && right > 2 && wide > right && Math.abs(far + wide) < 2 && Math.abs(left + right) < 2; }), 'the snout points at the pointer');
    // The free pick, the cards out of a pack, and the deck.
    await page.evaluate(() => { g.shelf = [{ what: 'card', free: true, card: g.make(2) }, { what: 'charm', free: true, id: 'SNAKE' }, { what: 'chips', free: true, n: 9 }]; shop(); }); await over(1); assert.match(await sign(), /^Snake eyes/); await over(0); assert.match(await sign(), /^Frost.*Freezes/);
    await page.evaluate(() => { g.shelf = []; showPack([0, 1, 2, 3, 4].map(k => g.make(k, k === 4 ? 1 : 0)), 'ANY'); pack.fresh = []; ripped(); }); await page.waitForFunction(() => pile); await page.evaluate(() => finishPile()); const spot = await page.evaluate(() => [shown[0].tx, shown[0].ty]); await page.mouse.move(...spot, { steps: 3 }); assert.match(await sign(), /Slice/);
    await page.evaluate(() => { g.deck = [5, 6, 7, 8, 9].map(k => g.make(k)); breather(); }); await over(2); assert.match(await sign(), /^Anvil/); assert.strictEqual(await page.evaluate(() => chosen), null); assert.deepStrictEqual(errors, []);
  } finally { await context.close(); }
});

test('on a screen of any speed the table moves by the time that went by, and a finished wave does not keep you waiting', async () => {
  const context = await harness.browser.newContext({ viewport: { width: 640, height: 400 } }), page = await context.newPage(); page.setDefaultTimeout(10000);
  try {
    await page.goto(helper.BASE + '/house-edge.html'); await page.waitForFunction(() => last > 0);
    const uneven = await page.evaluate(() => { window.requestAnimationFrame = () => 0; begin(); g.wave = 3; fight(); draw = drawOver = () => {}; let t = last, off = 0; for (const hz of [60, 75, 144]) for (let i = 0; i < 60; i++) { const a = g.time; frame(t += 1000 / hz); if (Math.abs((g.time - a) * hz - 1) > 0.01) off++; } return off; }); assert.strictEqual(uneven, 0);
    // A computer that cannot keep up gets a coarser picture within two seconds, on any screen, and starts there next time. During a fight the
    // size stays as it is until the fight is over, and a step begun in one is only judged by the next.
    await page.evaluate(() => { window.run = (m, ms, n = 45) => { mode = m; gaps = []; for (let i = 0; i < n; i++) keepUp(ms); return [sharp, canvas.width]; }; window.fresh = () => { sharp = 1; trial = null; refit = false; gaps = []; fixed = {}; timed = ''; localStorage.removeItem(PICTURE); fitCanvas(); }; });
    assert.deepStrictEqual(await page.evaluate(() => { fresh(); const all = [run('shop', 15), run('shop', 40), run('shop', 25)], kept = localStorage.getItem(PICTURE); sharp = 1; recallPicture(); const again = sharp; localStorage.setItem(PICTURE, JSON.stringify({ ...JSON.parse(kept), screen: '1x1@1' })); sharp = 1; recallPicture(); return [...all, again, sharp]; }), [[1, 640], [0.75, 480], [0.75, 480], 0.75, 1]);
    assert.deepStrictEqual(await page.evaluate(() => { fresh(); return [run('shop', 40), run('shop', 39), run('shop', 40)]; }), [[0.75, 480], [1, 640], [1, 640]], 'no better, so it goes back');
    assert.deepStrictEqual(await page.evaluate(() => { sharp = 1; fixed = {}; recallPicture(); return [sharp, fixed]; }), [1, { rest: true }], 'and does not try that again next time');
    assert.deepStrictEqual(await page.evaluate(() => { fresh(); const all = [run('fight', 60, 110), run('shop', 10), run('fight', 60, 110), run('shop', 10), Object.keys(fixed)]; fresh(); mode = 'fight'; return all; }), [[0.75, 640], [0.75, 480], [1, 480], [1, 640], ['fight']]);
    // The cards are painted a few at a time, and one that is wanted before its turn is there at once.
    assert.deepStrictEqual(await page.evaluate(() => { drawArt(); const all = wet.size, one = SIGN_AT - 1; cards([{ p: [0, 0, 0], q: [0, 0, 0, 1], h: 200, cell: one }], 1); const wanted = [wet.has(one), wet.has(myBack), wet.has(0)], left = wet.size; inkSome(0); const next = left - wet.size; while (wet.size) inkSome(50); return [all > 90, wanted, next, inkSome(50), gl.getError()]; }), [true, [false, false, true], 1, 0, 0]);
    // The dares shrink their small pictures once. Done again every frame, it took gigabytes.
    assert.deepStrictEqual(await page.evaluate(() => { let cuts = 0; const was = artOf; artOf = i => { cuts++; return was(i); }; openDares(() => lobby()); const all = [0, 1, 2].map(() => { cuts = 0; daresOver(0.016); return cuts; }); artOf = was; return [all[0] > 0, all[1], all[2]]; }), [true, 0, 0]);
    // Small hits do not stop time, and big ones only now and then.
    assert.deepStrictEqual(await page.evaluate(() => { const at = []; for (const n of [0.045, 0.12, 0.12]) { slow = 0; freeze(n); at.push(slow); } slow = 0; return at; }), [0, 0.12, 0]);
  } finally { await context.close(); }
});

for (const [name, options] of [['phone', { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true }], ['short phone on its side', { viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true }], ['desktop', { viewport: { width: 1280, height: 720 } }]]) {
  test('tear a pack, turn the cards, throw them, buy another: ' + name, async () => {
    const context = await harness.browser.newContext(options), page = await context.newPage(), errors = [];
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => errors.push(String(e)));
    const spotted = id => page.click(`[data-spot=${id}]`);      // something in the basement
    try {
      await page.goto(helper.BASE + '/house-edge.html');
      await page.waitForFunction(() => pack && last > 0);
      // The wrapper tears as far as the finger goes, stays there, and comes off when the rest is done.
      await page.waitForFunction(() => Math.abs(pack.oy) < 1 && Math.abs(pack.vy) < 5);
      const [x, y, h] = await page.evaluate(() => [pack.body.x, pack.body.y - pack.h * 0.4, pack.h]);
      await page.mouse.move(x - h * 0.34, y); await page.mouse.down(); await page.mouse.move(x, y, { steps: 6 }); await page.mouse.up();
      const half = await page.evaluate(() => pack.tear); assert.ok(half > 0.3 && half < 0.7, 'torn ' + half); assert.strictEqual(await page.evaluate(() => mode), 'pack');
      await page.mouse.down(); await page.mouse.move(x + h * 0.36, y, { steps: 6 }); await page.mouse.up();
      // Then the pile: plain cards are flicked away, shiny ones lie face down until they are turned.
      await page.waitForFunction(() => mode === 'reveal' && front() && Math.abs(front().y - front().ty) < 3);
      assert.ok(await page.evaluate(() => shown.every(s => s.up === !s.card.finish) && shown[4].card.finish > 0));
      const [px, py, ph] = await page.evaluate(() => [front().tx, front().ty, front().th]); assert.ok(px - ph * 0.36 > -2 && px + ph * 0.36 < options.viewport.width + 2 && py - ph / 2 > 40 && py + ph / 2 < options.viewport.height - 40, 'the pile fits');
      for (let n = 0; n < 5; n++) {
        if (!await page.evaluate(() => front().up)) { await page.mouse.move(px - ph * 0.3, py); await page.mouse.down(); await page.mouse.move(px + ph * 0.3, py, { steps: 5 }); await page.mouse.up(); await page.waitForFunction(() => front().up); }
        if (n % 2) await page.locator('#do button').first().click(); else { await page.mouse.move(px, py); await page.mouse.down(); await page.mouse.move(px + ph * 0.4, py - 20, { steps: 4 }); await page.mouse.up(); }
        assert.strictEqual(await page.evaluate(() => pile.at), n + 1);
      }
      await page.waitForFunction(() => pile.done && shown.every(s => Math.abs(s.x - s.tx) < 3 && Math.abs(s.h - s.th) < 3));
      for (const [cx, cy, ch] of await page.evaluate(() => shown.map(s => [s.tx, s.ty, s.h]))) assert.ok(cx - ch * 0.36 > -2 && cx + ch * 0.36 < options.viewport.width + 2 && cy + ch / 2 < options.viewport.height, 'cards fit the screen');
      assert.ok(await page.evaluate(() => shown.every(s => s.up)));
      const found = await page.evaluate(() => H.found(book)); assert.ok(found >= 3 && found <= 5);
      await page.click('#do button:text-is("Fight")');
      // One enemy, standing still, off to the side: a flick towards it has to find it.
      await page.evaluate(() => { g.queue = [{ at: 1e9, type: 'die', x: 0 }]; window.target = g.spawn('die', g.wide * 0.5, -6); target.speed = 0; g.hand[1] = g.make(0); });
      await page.waitForFunction(() => hand[1] && hand[1].card === g.hand[1] && Math.abs(hand[1].y - slotAt(1)[1]) < 2);
      const [cx, cy, tx, ty] = await page.evaluate(() => [hand[1].x, hand[1].y, ...toScreen(target.p)]);
      // Sent as one quick gesture. On a slow machine real mouse moves arrive so far apart that it is a drop, not a flick.
      await page.evaluate(([cx, cy, tx, ty]) => { const at = (type, k) => stage.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, buttons: 1, clientX: cx + (tx - cx) * k, clientY: cy + (ty - cy) * k })); at('pointerdown', 0); for (const k of [0.2, 0.4, 0.6]) at('pointermove', k); at('pointerup', 0.6); }, [cx, cy, tx, ty]);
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
      await page.waitForFunction(() => mode === 'shop');
      // A free pick, then on; the store itself comes after the third wave.
      assert.match(await page.textContent('#say'), /Pick one/); assert.strictEqual(await page.locator('#pockets button').count(), 3);
      await page.evaluate(() => { g.shelf[2] = { what: 'chips', free: true, n: 16 }; layShop(); }); await page.click('#pockets button >> nth=2'); await page.click('#do button:text-is("Take it")');
      assert.deepStrictEqual(await page.evaluate(() => [g.chips, g.shelf.length, g.storeIn()]), [116, 0, 2]);
      // The deck comes next, and nothing starts until the button is pressed. A card can be merged or upgraded here.
      await page.evaluate(() => { g.deck = [0, 0, 0, 1, 2, 3, 4, 5].map(k => g.make(k)); breather(); }); for (const b of await page.locator('#pockets button').all()) { const r = await b.boundingBox(), d = await page.locator('#do').boundingBox(); assert.ok(r.x >= 0 && r.x + r.width <= options.viewport.width && r.y + r.height <= d.y, 'the deck fits above the side bet'); }
      await page.click('#pockets button[aria-label="Slice, can be merged"] >> nth=0'); assert.ok(await page.isVisible('#do button:text-is("Merge three into one foil")')); assert.match(await page.textContent('#do .next'), /^Foil: bounces/); await page.click('#do button:has-text("Upgrade to foil")');
      assert.deepStrictEqual(await page.evaluate(() => [g.chips, g.deck.filter(c => c.finish === 1).length, g.wave, mode]), [91, 1, 1, 'deck']); await page.click('#do button:text-is("Back")');
      // A side bet says what it does to the wave, and can be moved or taken back.
      await page.click('#do .stakes'); assert.deepStrictEqual(await page.evaluate(() => [...$('pockets').children].map((b, i) => b.textContent.includes(g.terms().levels[i].text))), [true, true, true]);
      for (const b of await page.locator('#pockets button').all()) { const r = await b.boundingBox(), d = await page.locator('#do').boundingBox(); assert.ok(r.x >= 0 && r.x + r.width <= options.viewport.width && r.y + r.height <= d.y, 'the boxes fit'); assert.ok(await b.evaluate(n => n.scrollHeight <= n.clientHeight + 1), 'and so do their words'); }
      await page.click('#pockets button >> nth=0'); await page.click('#pockets button >> nth=2'); assert.deepStrictEqual(await page.evaluate(() => [g.bet.level, g.chips]), [2, 71]); await page.click('#pockets button >> nth=2'); assert.deepStrictEqual(await page.evaluate(() => [g.bet, g.chips]), [null, 91]);
      await page.click('#do button:text-is("No bet")'); await page.click('#do button:text-is("Next wave")'); await page.waitForFunction(() => mode === 'fight' && g.fighting && g.wave === 2); await page.evaluate(() => { g.queue = []; g.enemies = []; }); await page.waitForFunction(() => mode === 'shop');
      await page.evaluate(() => { g.stock(); shop(); }); assert.ok((await page.locator('#do button.big').boundingBox()).height >= 48);
      for (const b of await page.locator('#pockets button').all()) { const r = await b.boundingBox(), d = await page.locator('#do').boundingBox(); assert.ok(r.x >= 0 && r.x + r.width <= options.viewport.width && r.y + r.height < d.y, 'the shelf fits above the buttons'); }
      // A charm, bought with a tap to look and a tap to buy.
      await page.evaluate(() => { g.chips = 400; g.shelf[0].id = 'POCKET'; layShop(); });
      await page.click('#pockets button >> nth=0');
      assert.match(await page.textContent('#say'), /fourth card/);
      await page.click('#do button:has-text("Buy for ")');
      assert.deepStrictEqual(await page.evaluate(() => [...g.charms]), ['POCKET']);
      assert.ok(await page.locator('#pockets button >> nth=0').isDisabled(), 'sold');
      // In the deck, a card can be polished or cut out.
      await page.evaluate(() => { g.deck = [0, 1, 2, 3, 4, 5, 6, 7].map(k => g.make(k)); });
      await page.click('#do button:text-is("See your deck")');
      await page.click('#pockets button:has-text("") >> nth=-1'); await page.click('#do button:has-text("Upgrade to ")');
      assert.ok(await page.evaluate(() => g.chips < 400));
      await page.click('#do button:text-is("Back")'); await page.click('#do button:has-text("Remove a card")');
      const deck = await page.evaluate(() => g.deck.length);
      await page.click('#pockets button >> nth=0'); await page.click('#do button:has-text("Remove it")'); await page.click('#do button:text-is("Back")');
      assert.strictEqual(await page.evaluate(() => g.deck.length), deck - 1);
      await page.click('#pockets button >> nth=3'); await page.click('#do button:has-text("Buy for ")'); assert.strictEqual(await page.locator('#pockets button').count(), 0, 'the shelf is not still there under the pack');
      assert.strictEqual(await page.evaluate(() => mode), 'pack');
      await page.click('#do button:text-is("Tear it open")');
      await page.click('#do button:text-is("Skip")');
      await page.click('#do button:text-is("Done")');
      assert.strictEqual(await page.evaluate(() => g.deck.length), 12);
      await page.click('#do button:text-is("Leave the store")'); await page.click('#do button:text-is("Next wave")');
      await page.waitForFunction(() => /^Wave 3/.test(document.getElementById('wave').textContent));      // the bar is written with the next frame
      assert.strictEqual(await page.evaluate(() => g.hand.length), 4);
      // A side bet can be placed and is shown in the wave.
      await page.evaluate(() => { g.queue = []; g.enemies = []; g.fighting = false; g.chips = 300; g.stock(); shop(); });
      const had = await page.evaluate(() => g.chips); await page.click('#do button:text-is("Leave the store")'); await page.click('#do .stakes'); await page.click('#pockets button >> nth=1'); await page.click('#do button:text-is("Done")');
      assert.ok(await page.evaluate(() => g.bet && g.bet.stake) > 0); assert.ok(await page.evaluate(() => g.chips) < had); assert.match(await page.textContent('#do .stakes'), /Your bet/);
      await page.locator('#do button', { hasText: 'Next wave' }).click(); assert.strictEqual(await page.evaluate(() => mode), 'fight');
      // Losing pays tickets, and tickets buy upgrades that the next run starts with.
      await page.evaluate(() => { g.queue = []; g.enemies = []; g.hearts = 1; g.charms = []; const e = g.spawn('die', 0, 3.05); e.speed = 2; g.queue = [{ at: 1e9, type: 'die', x: 0 }]; });
      await page.waitForFunction(() => mode === 'over');
      assert.match(await page.textContent('#say'), /You earned \d+ ticket/);
      assert.ok(await page.evaluate(() => !book.shown && document.querySelectorAll('#do button').length === 1), 'the first time, only the back room'); await page.evaluate(() => { keep(b => { b.tickets = 20; b.shown = true; }); g.news = []; end(false); });
      await page.click('#do button:has-text("Upgrades")');
      for (const b of await page.locator('#pockets button').all()) { const r = await b.boundingBox(), d = await page.locator('#do').boundingBox(); assert.ok(r.x >= 0 && r.x + r.width <= options.viewport.width && r.y + r.height <= d.y + 8, 'the tree fits'); }
      await page.click('#pockets button[aria-label^="Sixth heart"]'); await page.click('#do button:has-text("Get it, 8")');
      await page.click('#do button:text-is("Back")'); await page.click('#do button:text-is("Play again")');
      assert.strictEqual(await page.evaluate(() => g.hearts), 6);
      await page.click('#do button:text-is("Main menu")'); await spotted('tree'); await page.click('#do button:text-is("Back")'); assert.strictEqual(await page.evaluate(() => mode), 'lobby'); assert.strictEqual(await page.locator('[data-spot=today]').count(), 0, 'not for a beginner'); await page.click('#do button:text-is("Play")'); assert.strictEqual(await page.locator('#pockets button').count(), 0, 'nothing is left lying over the pack');
      // A run left in the store is still there after a reload.
      await page.evaluate(() => { g.wave = 4; g.stock(); g.chips = 77; shop(); }); await page.reload(); await page.waitForFunction(() => last > 0);
      await page.click('#do button:text-is("Carry on")'); assert.deepStrictEqual(await page.evaluate(() => [mode, g.wave, g.chips]), ['shop', 4, 77]);
      await page.reload(); await page.waitForFunction(() => last > 0); await page.click('#do button:text-is("End run")'); await page.click('#do button:text-is("End it")'); await page.waitForFunction(() => mode === 'over'); assert.strictEqual(await page.evaluate(() => localStorage.getItem('house-edge-run')), null); await page.click('#do button:text-is("Play again")');
      await page.evaluate(() => { keep(b => { b.xp = 700; }); basement(); });
      // A deck to start with. Ones that are not open yet cannot be picked.
      await spotted('deck'); for (const b of await page.locator('#pockets button').all()) { const r = await b.boundingBox(), d = await page.locator('#do').boundingBox(); assert.ok(r.x >= 0 && r.x + r.width <= options.viewport.width && r.y + r.height <= d.y, 'the decks fit'); }
      await page.click('#pockets button[aria-label^="Short deck"]'); assert.match(await page.textContent('#say'), /Opens at level 12/); assert.strictEqual(await page.locator('#do button').count(), 1);
      await page.click('#pockets button[aria-label^="Cold deck"]'); await page.click('#do button:text-is("Use the Cold deck")'); assert.strictEqual(await page.getAttribute('[data-spot=deck]', 'aria-label'), 'Cold deck'); await page.click('#do button:text-is("Play")'); assert.deepStrictEqual(await page.evaluate(() => [g.start, book.deck, mode, pack.id]), ['COLD', 'COLD', 'pack', 'COLD']);
      // Three the same in the deck make one.
      await page.evaluate(() => { g.deck = [0, 0, 0, 1, 2, 3, 4].map(k => g.make(k)); g.wave = 3; g.stock(); shop(); }); await page.click('#do button.price:text-is("See your deck")'); await page.click('#pockets button[aria-label="Slice, can be merged"] >> nth=0'); await page.click('#do button:text-is("Merge three into one foil")'); await page.waitForFunction(() => !melt && document.querySelectorAll('#do button').length); assert.deepStrictEqual(await page.evaluate(() => [g.deck.length, g.deck.filter(c => c.kind === 0).map(c => c.finish)]), [5, [1]]); await page.evaluate(() => { dropRun(); begin(); });
      // Music: a song each for the basement, the waves, the store, the bosses and the House, muffled between waves. The next one is there before it is needed, and nothing is fetched that is not.
      await page.waitForSelector('#credit', { state: 'visible' }); assert.strictEqual(await page.textContent('#credit'), 'Music: Elektrobear'); const music = () => page.evaluate(() => [quiet, muted, SONGS.some(s => s.on)]), plays = n => page.waitForFunction(n => tune === n && SONGS[n].on && SONGS[n].level > 0.9 && SONGS.every((s, i) => i === n || !s.on), n); await plays(1);
      assert.deepStrictEqual(await page.evaluate(() => { const { wave, tour } = g, was = mode; mode = 'fight'; const all = [4, 5, 10, 15, 20, 30].map(w => { g.wave = w; return songNow(); }), open = bright(); mode = 'shop'; all.push(songNow()); const shelf = g.shelf; g.shelf = [{ free: true }]; all.push(songNow()); const shut = bright(); g.shelf = shelf; mode = 'lobby'; all.push(songNow()); mode = was; g.wave = wave; return [all, open > shut * 5, !!SONGS[HOUSE].asked]; }), [[1, 2, 2, 3, 2, 3, 4, 1, 0], true, false]);
      await page.evaluate(() => { g.wave = 3; g.stock(); shop(); }); await plays(4); assert.strictEqual(await page.evaluate(() => bright()), 20000);
      await page.evaluate(() => { g.wave = 4; fight(); }); await plays(2); await page.evaluate(() => { g.wave = 14; fight(); }); await plays(3); assert.ok(await page.evaluate(() => SONGS[HOUSE].sound.duration > SONGS[HOUSE].loop + JOIN)); await page.evaluate(() => basement()); await plays(0); await page.evaluate(() => { dropRun(); begin(); }); await plays(1);
      // The panel: how loud, which song, and what shakes. All of it is kept.
      const slide = (id, v) => page.evaluate(([id, v]) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event('input')); }, [id, v]); await page.click('#mute'); const card = await page.locator('#settings').boundingBox(); assert.ok(card.x >= 0 && card.y >= 0 && card.x + card.width <= options.viewport.width && card.y + card.height <= options.viewport.height && await page.evaluate(() => { const d = document.getElementById('settings'); return d.scrollHeight <= d.clientHeight + 1; }), 'the panel fits');
      await slide('vol-music', 0); await page.waitForFunction(() => !SONGS.some(s => s.on)); assert.deepStrictEqual(await music(), [true, false, false]); await slide('vol-sound', 0); assert.strictEqual(await page.evaluate(() => out.gain.value), 0); await slide('vol-sound', 60); await slide('vol-music', 40); await plays(1); assert.deepStrictEqual(await page.evaluate(() => [JSON.parse(localStorage.getItem('house-edge-dials')), out.gain.value.toFixed(3)]), [{ music: 0.4, sound: 0.6, buzz: true, shake: true }, '0.198']);
      assert.deepStrictEqual([await page.textContent('#set-song'), await page.isDisabled('#set-song')], ['Song: Bobo B Sides', true]); await page.click('#set-shake'); assert.strictEqual(await page.textContent('#set-shake'), 'Screen shake: off'); await page.click('#set-shake'); await page.click('#set-done'); assert.ok(!await page.isVisible('#settings'));
      // The same things by hand, in the basement: the radio's knob is how loud the music is, the chain works the lamp, the jukebox has the songs.
      await page.evaluate(() => basement()); await page.waitForFunction(() => sheet3.ready); const mid = async id => { const b = await page.locator(`[data-prop=${id}]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }, [rx, ry] = await mid('radio'); await page.mouse.move(rx, ry); await page.mouse.down(); await page.mouse.move(rx + 30, ry, { steps: 4 }); assert.strictEqual(await page.evaluate(() => musicNow()), 0.6); await page.mouse.move(rx - 90, ry, { steps: 5 }); assert.deepStrictEqual(await page.evaluate(() => [musicNow(), quiet]), [0, true]); await page.mouse.move(rx + 45, ry, { steps: 5 }); await page.mouse.up(); assert.strictEqual(await page.evaluate(() => musicNow()), 0.7); await page.focus('[data-prop=radio]'); await page.keyboard.press('ArrowDown'); assert.strictEqual(await page.getAttribute('[data-prop=radio]', 'aria-valuetext'), '65%');
      const [lx, ly] = await mid('chain'); await page.mouse.move(lx, ly); await page.mouse.down(); await page.mouse.move(lx, ly + 60, { steps: 6 }); await page.waitForFunction(() => book.dark); await page.mouse.up(); await page.waitForTimeout(150); assert.strictEqual(await page.evaluate(() => H.book(localStorage.getItem('house-edge-v1')).dark), true, 'one pull, once'); await page.mouse.click(lx, ly); assert.strictEqual(await page.evaluate(() => book.dark), false);
      await plays(0); await page.mouse.click(...await mid('juke')); await plays(1); assert.strictEqual(await page.evaluate(() => station), 1); for (const id of ['corn', 'wash', 'lava', 'mug', 'stack']) { if (id === 'mug' && !await page.locator('[data-prop=mug]').count()) { assert.ok(await page.locator('[data-spot=deck]').count(), 'the mug is only out of reach behind the deck'); continue; } await page.mouse.click(...await mid(id)); assert.strictEqual(await page.evaluate(() => mode), 'lobby', id); } await page.evaluate(() => { toy9.wash = 0; begin(); });
      // Before your first run there is no back room. After it there is one way to go: in there, to pull the sheet off the coin pusher.
      await page.evaluate(() => { keep(b => { b.runs = 0; b.tokens = 0; b.shown = false; b.perks = []; }); basement(); }); assert.strictEqual(await page.locator('[data-spot=room]').count(), 0);
      await page.evaluate(() => { begin(); size(); g.wave = 2; g.over = true; pack = null; lost(); }); assert.ok(await page.evaluate(() => book.runs === 1)); while (await page.locator('#do button:has-text("unlocked")').count()) { await page.click('#do button:has-text("unlocked")'); await page.click('#do button:text-is("Back")'); }
      assert.strictEqual(await page.locator('#do button').count(), 1); await page.click('#do button:text-is("Look in the back room")'); assert.strictEqual(await page.evaluate(() => mode), 'pusher');
      const cloth = (x, y) => page.evaluate(a => { const f = pusherFit(); return [W / 2 + a[0] * f.u * COVER, f.y + (346 + a[1] * COVER) * f.u]; }, [x, y]); await page.mouse.move(...await cloth(0, -60)); await page.mouse.down(); await page.mouse.move(...await cloth(14, -70), { steps: 4 }); await page.mouse.move(...await cloth(38, -88), { steps: 6 }); await page.mouse.up();
      await page.waitForFunction(() => book.shown); assert.ok(await page.evaluate(() => { const b = H.book(localStorage.getItem('house-edge-v1')); return b.shown && b.tokens >= H.GIFTED && b.tokens <= H.GIFTED + 12; })); await page.waitForFunction(() => !pusher.sheet); assert.strictEqual(await page.locator('#do button').count(), 2, 'just drop and back while you learn');
      // Aim by sliding, let go to drop, and twist a capsule open by hand. What was in it, and how the bed lies, are kept.
      const saved = f => page.evaluate(f), onIt = x => page.evaluate(x => { const f = pusherFit(); return [f.x + (134 + x) * f.u, f.y + 200 * f.u]; }, x); await page.evaluate(() => { keep(b => { b.tokens = 3; }); pusherButtons(); });
      for (const b of await page.locator('#do button').all()) { const r = await b.boundingBox(), low = await page.evaluate(() => { const f = pusherFit(); return f.y + 348 * f.u; }); assert.ok(r.y >= low - 2 && r.y + r.height <= options.viewport.height, 'the machine is clear of its buttons'); }
      await page.waitForFunction(() => sheet3.ready); await page.mouse.move(...await onIt(-80)); await page.mouse.down(); await page.mouse.move(...await onIt(40), { steps: 6 }); await page.mouse.up(); assert.ok(await saved(() => { const b = H.book(localStorage.getItem('house-edge-v1')); return b.tokens === 2 && b.bed.length > 60 && Math.abs(pusher.aim - 40) < 2; }));
      await page.waitForTimeout(350); await page.click('#do button:text-is("Drop a token")'); assert.ok(await page.evaluate(() => book.since >= 2)); await page.waitForTimeout(600); await page.evaluate(() => { keep(b => { b.caps = 1; }); pusherButtons(); });
      await page.click('#do button:text-is("Open a capsule")'); const [ex, ey] = await page.evaluate(() => eggAt()); await page.mouse.move(ex - 60, ey); await page.mouse.down(); for (let i = 0; i < 6 && await page.evaluate(() => !pusher.egg.prize); i++) await page.mouse.move(ex + (i % 2 ? -60 : 60), ey, { steps: 4 }); await page.mouse.up();
      assert.ok(await saved(() => { const b = H.book(localStorage.getItem('house-edge-v1')), id = pusher.egg.prize.id; return b.caps === 0 && b.boosts[id] === 1 && document.getElementById('say').textContent.includes(H.BOOSTS.find(t => t.id === id).name); })); await page.click('#do button:text-is("Take it")'); await page.click('#do button:text-is("Prizes")'); assert.match(await page.textContent('#say'), /1 of 82/); await page.click('#do button:text-is("Close")');
      // Holding on pours them in, and after enough of them the machine can be shaken.
      await page.evaluate(() => { keep(b => { b.tokens = 40; }); pusherButtons(); }); const fedBy = await page.evaluate(() => pusher.m.fed); await page.mouse.move(...await onIt(-20)); await page.mouse.down(); await page.waitForFunction(n => pusher.m.fed > n + 3, fedBy); await page.mouse.up(); const fedTo = await page.evaluate(() => pusher.m.fed); await page.waitForTimeout(300); assert.strictEqual(await page.evaluate(() => pusher.m.fed), fedTo, 'letting go after pouring drops no more');
      await page.evaluate(() => { pusher.m.fed += 30; pusherButtons(); }); await page.click('#do button:text-is("Shake it")'); assert.ok(await page.evaluate(() => untilShake() === 30 && pusher.jolt > 0 && pusher.m.items.some(i => i.vz > 0 || i.kx))); await page.waitForTimeout(1500); await page.evaluate(() => { keep(b => { b.caps = 0; }); pusher.tray = []; pusherButtons(); });
      await page.evaluate(() => { keep(b => { b.tokens = 0; }); pusherButtons(); }); assert.ok(await page.isDisabled('#do button:text-is("Drop a token")')); await page.evaluate(() => keep(b => { b.boosts = H.book('{}').boosts; }));
      await page.click('#do button:text-is("Back")'); await page.evaluate(() => { keep(b => { b.tickets = 0; }); basement(); }); assert.deepStrictEqual(await page.evaluate(() => [mode, pusher]), ['lobby', null]);
      // Today's run pays a bonus once, and a win opens the next table.
      await spotted('today'); assert.deepStrictEqual(await page.evaluate(() => [g.daily === today(), g.hearts === 5 - (H.DECKS[today() % H.DECKS.length].fewer || 0)]), [true, true]);
      assert.ok(await page.evaluate(() => { const n = book.tickets; g.wave = 3; g.over = true; lost(); const a = book.tickets - n; begin({ daily: today() }); g.wave = 3; g.over = true; lost(); return a > book.tickets - n - a && book.dayBest === 3; }));
      await page.evaluate(() => { begin(); g.wave = 15; g.stock(); beaten(); }); assert.strictEqual(await page.evaluate(() => mode), 'finale'); await page.click('#do button:text-is("Skip")'); assert.match(await page.textContent('#say'), /Table 2 is open/);
      await page.click('#do button:text-is("See what you unlocked")'); assert.ok(await page.locator('#pockets button').count() > 1); await page.click('#pockets button >> nth=0'); await page.click('#do button:text-is("Back")'); await page.click('#do button:text-is("New run")'); assert.strictEqual(await page.locator('#pockets button').count(), 0); assert.strictEqual(await page.evaluate(() => g.table), 2); await page.click('#do button:text-is("Main menu")'); assert.strictEqual(await page.getAttribute('[data-spot=level]', 'aria-label'), 'Table 2'); await spotted('level'); assert.strictEqual(await page.evaluate(() => g.table), 1);
      // The binder outlives the page, opens a card, and lets a swipe turn it.
      await page.reload();
      await page.waitForFunction(() => mode === 'lobby' && last > 0);
      const kept = await page.evaluate(() => H.found(book)); assert.ok(kept >= found);  assert.strictEqual(await page.locator('#do button:text-is("New in the game")').count(), 0, 'it is all new to a new player');
      assert.strictEqual(await page.getAttribute('[data-spot=binder]', 'aria-label'), 'Binder ' + kept + '/160'); await spotted('binder');
      for (const b of await page.locator('#pockets button').all()) { const r = await b.boundingBox(); assert.ok(r.x >= 0 && r.x + r.width <= options.viewport.width && r.y + r.height < options.viewport.height - 55, 'the page fits'); assert.ok(r.width >= 40 || r.height >= 40); }
      await page.click('#pockets button:enabled >> nth=0');
      await page.waitForFunction(() => zoom && Math.abs(zoom.va) < 0.6);
      const mx = options.viewport.width / 2, my = options.viewport.height * 0.52, before = await page.evaluate(() => zoom.a);
      await page.mouse.move(mx, my); await page.mouse.down(); await page.mouse.move(mx + 80, my, { steps: 4 });
      assert.ok(Math.abs(await page.evaluate(() => zoom.a) - before) > 0.6, 'it turns');
      await page.mouse.up();
      await page.click('#do button:text-is("Back")'); await page.click('#do button:text-is("Close")');
      assert.strictEqual(await page.evaluate(() => mode), 'lobby');
      await page.evaluate(() => localStorage.setItem('house-edge-v1', '{"got":"<img>","best":[]}'));
      await page.reload(); await page.waitForFunction(() => pack && last > 0);
      assert.strictEqual(await page.evaluate(() => H.found(book)), 0);
      assert.deepStrictEqual(errors, []);
    } finally { await context.close(); }
  });
}

for (const [name, options] of [['phone', { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true }], ['small phone', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }], ['short phone on its side', { viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true }], ['desktop', { viewport: { width: 1280, height: 720 } }]]) {
  test('dares, card backs and what is new: ' + name, async () => {
    const context = await harness.browser.newContext(options), page = await context.newPage(), errors = [], { width, height } = options.viewport;
    page.setDefaultTimeout(10000); page.on('pageerror', e => errors.push(String(e)));
    const fits = async what => { const d = await page.locator('#do').boundingBox(); assert.ok(d.y + d.height <= height + 1, what); for (const sel of ['#pockets button', '#do button']) for (const b of await page.locator(sel).all()) { const r = await b.boundingBox(); assert.ok(r.x >= -1 && r.x + r.width <= width + 1 && r.y >= 0 && r.y + r.height <= (sel[1] === 'p' ? d.y + 2 : height + 1), what + ' fits'); assert.ok(Math.min(r.width, r.height) >= 36, what + ' can be tapped'); } };
    const spotted = id => page.click(`[data-spot=${id}]`), press = text => page.click(`#do button:has-text("${text}")`);
    try {
      // Somebody from before all this, with a lot of XP behind them.
      await page.addInitScript(() => { if (!localStorage.getItem('house-edge-v1')) localStorage.setItem('house-edge-v1', JSON.stringify({ v: 1, xp: 6000, runs: 30, wins: 1, got: [3], tickets: 0, shown: true })); });
      await page.goto(helper.BASE + '/house-edge.html'); await page.waitForFunction(() => mode === 'lobby' && last > 0); await fits('the first screen'); assert.ok(await page.isVisible('#credit'));
      await press('New in the game'); await page.waitForFunction(() => document.querySelectorAll('#pockets button').length === H.LATEST.charms.length); await fits('what is new'); await press('Play');
      assert.strictEqual(await page.locator('#do button:has-text("New in the game")').count(), 0, 'only once');
      // The win from before counts: collect it, wear the back it pays.
      await page.waitForFunction(() => book.met.includes('WIN')); await press('Main menu'); await fits('the main menu'); await spotted('dares'); await fits('the dares'); await page.click('#pockets button[aria-label*="Done, tap to collect"]'); await press('Use it now');
      assert.deepStrictEqual(await page.evaluate(() => { const b = H.book(localStorage.getItem('house-edge-v1')); return [b.back, b.dares, b.met]; }), ['GOLD', ['WIN'], []]);
      const pages = await page.evaluate(() => dareGrid().pages), seen = new Set(); for (let i = 0; i < pages; i++) { await fits('dares page ' + i); for (const b of await page.locator('#pockets button').all()) seen.add((await b.getAttribute('aria-label')).split('.')[0]); if (pages > 1) await press('More ' + (i + 1) + '/'); } assert.strictEqual(seen.size, 24);
      await press('Card backs'); await fits('the backs'); assert.strictEqual(await page.locator('#pockets button').count(), 10); await page.click('#pockets button >> nth=0'); await press('Use this back'); assert.strictEqual(await page.evaluate(() => book.back), 'HOUSE'); await page.click('#pockets button >> nth=2'); assert.match(await page.textContent('#say'), /Locked behind a challenge/); assert.strictEqual(await page.locator('#do button').count(), 1); for (let i = 0; i < 2; i++) await page.click('#do button:text-is("Back")'); assert.strictEqual(await page.evaluate(() => mode), 'lobby');
      // One managed in the middle of a run is written down there and then, and waits.
      await page.evaluate(() => { g.wave = 3; g.top = 30; mode = 'fight'; g.startWave(); }); await page.waitForFunction(() => H.book(localStorage.getItem('house-edge-v1')).met.includes('ROLL')); await page.evaluate(() => { g.over = true; lost(); }); await press('Collect'); await fits('from the end screen'); await page.click('#pockets button[aria-label*="Done, tap to collect"] >> nth=0'); await page.waitForFunction(() => book.dares.includes('ROLL')); assert.ok(await page.evaluate(() => mine().kinds.includes(27)));
      // A long swipe that carries the card right over a die at the red line still hits it.
      assert.ok(await page.evaluate(() => { begin(); size(); pack = null; mode = 'fight'; g.startWave(); g.queue = [{ at: 1e9, type: 'die', x: 0 }]; const e = g.spawn('die', 0.4, 2); e.speed = 0; e.hp = 9; g.hand[1] = g.make(0); const [x, y] = slotAt(1), s = toScreen(e.p), d = Math.hypot(s[0] - x, s[1] - y), dir = [(s[0] - x) / d, (s[1] - y) / d], far = d + 60; hand[1] = { card: g.hand[1], x: x + dir[0] * far, y: y + dir[1] * far, vx: 0, vy: 0, a: 0, b: 0 }; throwAt(1, dir, 1.4, 0); for (let i = 0; i < 90; i++) g.step(1 / 90); return e.hp < 9; }), 'close up');
      // Stopping in the middle of a wave, going to look at other things, and coming back to the same dice.
      await page.evaluate(() => { begin(); size(); pack = null; g.deck = [0, 1, 2, 3, 4].map(k => g.make(k)); g.wave = 4; fight(); g.queue = [{ at: 1e9, type: 'die', x: 0 }]; g.enemies = []; for (let i = 0; i < 4; i++) g.spawn('die', i - 1.5, -9); });
      const where = () => page.evaluate(() => [g.wave, g.hearts, g.chips, g.time, g.enemies.map(e => e.p[2])]); await page.click('#stop'); assert.ok(await page.isVisible('#pause')); const box = await page.locator('#pause').boundingBox(); assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, 'the pause menu fits');
      const at = await where(); await page.keyboard.press('1'); await page.waitForTimeout(300); assert.deepStrictEqual(await where(), at, 'nothing moves'); await page.click('#dials'); assert.ok(await page.isVisible('#settings')); await page.click('#set-done'); assert.ok(await page.isVisible('#pause') && !await page.isVisible('#settings'));
      await page.click('#leave'); await fits('the lobby'); for (const b of ['room', 'tree', 'dares', 'binder']) { await spotted(b); await page.click(`#do button:text-is("${b === 'binder' ? 'Close' : 'Back'}")`); assert.strictEqual(await page.evaluate(() => mode), 'lobby', b); } await press('End run'); await press('Keep it'); assert.deepStrictEqual(await where(), at, 'just as it was');
      await press('Carry on'); await page.waitForFunction(t => mode === 'fight' && g.time > t, at[3]); await page.keyboard.press('Escape'); assert.ok(await page.isVisible('#pause')); await page.keyboard.press('Escape'); assert.ok(!await page.isVisible('#pause')); await page.waitForFunction(t => g.time > t, (await where())[3]);
      await page.evaluate(() => { g.fighting = false; g.queue = []; g.enemies = []; g.wave = 6; g.shelf = []; g.stock(); shop(); }); await page.click('#stop'); await page.click('#leave'); await press('Carry on'); assert.strictEqual(await page.evaluate(() => mode), 'shop');
      // Looking at prizes, news, upgrades or the back room after a win never costs you the run.
      await page.evaluate(() => { begin(); g.wave = 15; g.hearts = 3; g.stock(); g.tally.clean = 6; keep(b => { b.dares = b.dares.filter(x => x !== 'CLEAN'); b.shown = false; }); beaten(); }); await press('Skip'); while (await page.locator('#do button:has-text("unlocked")').count()) { await press('unlocked'); await press('Back'); } await press('Look in the back room'); await fits('the sheet'); await press('Pull the sheet off'); await page.waitForFunction(() => book.shown && !pusher.sheet); await press('Back'); const run = () => page.evaluate(() => [mode, g.wave]);
      await press('Collect'); await page.click('#pockets button[aria-label^="Untouched"]'); await press('Pick a deck'); await page.click('#do button:text-is("Back")'); await fits('back on the board'); await page.click('#do button:text-is("Back")'); assert.deepStrictEqual(await run(), ['over', 15]);
      await page.evaluate(() => { g.news = newThings(1, 4); triumphed(); }); await press('See what you unlocked'); await press('Pick a deck'); await page.click('#do button:text-is("Back")'); assert.deepStrictEqual(await run(), ['over', 15]); await press('Upgrades'); await page.click('#do button:text-is("Back")'); assert.deepStrictEqual(await run(), ['over', 15]); await press('Back room'); await page.click('#do button:text-is("Back")'); await press('Keep going'); assert.deepStrictEqual(await run(), ['shop', 15]);
      assert.deepStrictEqual(errors, []);
    } finally { await context.close(); }
  });
}

// The basement is one painted picture, and the things in it are cut out of that. Only the thing you touch may move, and only it lights up.
for (const [name, viewport] of [['wide', { width: 1280, height: 720 }], ['upright', { width: 390, height: 844 }]]) {
  test('a thing in the basement lights up and moves by itself: ' + name, async () => {
    const context = await harness.browser.newContext({ viewport }), page = await context.newPage(), errors = []; page.setDefaultTimeout(10000); page.on('pageerror', e => errors.push(String(e)));
    try {
      await page.addInitScript(() => { localStorage.setItem('house-edge-v1', JSON.stringify({ v: 1, xp: 6000, runs: 30, wins: 1, got: [3], tickets: 0, shown: true, seen: 99, late: 99 })); localStorage.setItem('house-edge-music', '0'); });
      await page.goto(helper.BASE + '/house-edge.html'); await page.waitForFunction(() => mode === 'lobby' && live9 && denPic && live9.width === denPic.width);
      const strays = await page.evaluate(() => {
        const ids = LOOSE[shape9()], den = placeTex('den'), look = () => live9.getContext('2d').getImageData(0, 0, live9.width, live9.height).data, draw = wob => { toy9.wob = wob; toy9.lit = {}; toy9.over = ''; toy9.bits = []; toy9.turn = toy9.wash = toy9.song = toy9.lava = toy9.flash = 0; toy9.at = now; drawProps(den); }; draw({}); const rest = look(), out = {}, m = denMap(), u = denPlan().u;
        for (const id in ids) {
          const [cut, back] = ids[id]; if (!back || id === 'radio') continue; const k = document.createElement('canvas'); k.width = live9.width; k.height = live9.height; const c = k.getContext('2d'); c.translate(Math.round(m.X(0) / u), Math.round(m.Y(0) / u)); c.scale(m.u / u, m.u / u); const reach = id === 'juke' ? 13 : 6; for (const [x, y] of [[0, 0], [reach, 0], [-reach, 0], [0, reach], [0, -reach], [reach, -reach], [-reach, -reach]]) { c.save(); c.translate(x, y); piece(c, cut); c.restore(); }
          const own = c.getImageData(0, 0, k.width, k.height).data; let stray = 0, moved = 0; for (let n = 0; n < 6; n++) { now += 0.037; draw({ [id]: 1 }); const at = look(); for (let i = 0; i < at.length; i += 4) if (Math.abs(at[i] - rest[i]) + Math.abs(at[i + 1] - rest[i + 1]) + Math.abs(at[i + 2] - rest[i + 2]) > 12) own[i + 3] ? moved++ : stray++; } out[id] = [stray, moved];
        } return out;
      });
      // A few pixels along a seam may be a shade off.
      assert.ok(Object.keys(strays).length >= 6); for (const [id, [stray]] of Object.entries(strays)) assert.ok(stray <= 4, id + ' takes some of the room with it: ' + stray); assert.ok(strays.corn[1] > 50 && strays.stack[1] > 50, 'they still wobble');
      for (const at of ['[data-prop=corn]', '[data-prop=radio]', '[data-prop=stack]', '[data-spot=tree]', '[data-spot=dares]']) { const b = await page.locator(at).boundingBox(), id = at.slice(11, -1); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.waitForFunction(id => toy9.lit[id] > 0.9 && Object.keys(toy9.lit).length === 1, id); }
      await page.mouse.move(viewport.width / 2, 20); await page.waitForFunction(() => !Object.keys(toy9.lit).length);
      // The radio stands on its box, no wider than it, with its feet on the top.
      const [x, y, w, h] = await page.evaluate(() => PROPS[shape9()].radio), [l, r, near, far] = name === 'wide' ? [304, 346, 352, 346] : [199, 244, 464, 452]; assert.ok(x >= l && x + w <= r && y + h > far && y + h <= near + 1, 'the radio is on its box');
      assert.deepStrictEqual(errors, []);
    } finally { await context.close(); }
  });
}
