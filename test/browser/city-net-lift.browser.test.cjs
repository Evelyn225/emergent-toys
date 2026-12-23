'use strict';
// Shared lifts (city/net-lift.js): two tabs in one room, one building, one car. As ascii-city-net.browser.test.cjs does it.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
const URL_ = pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href + '?net=local';
let browser, A, B; const errors = [];
test.before(async () => {
  browser = await chromium.launch({ args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  const ctx = await browser.newContext({ viewport: { width: 640, height: 400 } });
  const open = async () => { const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); await page.goto(URL_); await page.waitForFunction(() => typeof netJoin === 'function' && Number.isFinite(eye)); return page; };
  A = await open(); B = await open(); const code = 'lift-' + Date.now().toString(36);
  await A.evaluate(() => localStorage.clear());
  await A.evaluate(r => netJoin(r, 'Ann'), code); await B.evaluate(r => netJoin(r, 'Bob'), code);
  for (const P of [A, B]) {
    await P.waitForFunction(() => [...net.peers.values()].some(p => p.hello), null, { timeout: 8000, polling: 100 });
    await P.evaluate(() => {
      paused = false; clearWanted();
      window.go = kind => { mode = 'walk'; room = null; px = py = 100; devPlaces().filter(d => d[0] === 'Lifts').find(d => { d[2](); return room.kind === kind; }); needs.food = needs.drink = 100; a = -Math.PI / 2; py = 2; };
      window.car = () => room?.car || room?.liftCar || liftHut?.car; window.peer = () => { render(0); return [...net.peers.values()][0]; };
      window.walk = m => { for (let k = 0; k < m / 0.05; k++) { const n = mode === 'roof' ? 0.005 : 0.05; move(Math.cos(a) * n, Math.sin(a) * n); } };
      window.leaveCar = () => { px = 2; py = 2; a = Math.PI / 2; for (let k = 0; k < 40 && room?.kind === 'lift'; k++) walk(0.05); walk(0.8); };
    });
  }
});
test.after(async () => browser?.close());
const until = async (P, f, what, arg) => { for (let k = 0; k < 150; k++) { if (await P.evaluate(f, arg)) return; await P.waitForTimeout(100); } assert.fail(what + ' ' + JSON.stringify(await P.evaluate(() => [mode, room?.kind, room?.floorNo, px, py, (({ st, pos, dest, open, seq, by, key, want }) => ({ st, pos, dest, open, seq, by, key, want }))(car() || {}), net.selfId]))); };
const both = async (f, what, arg) => { await until(A, f, 'Ann: ' + what, arg); await until(B, f, 'Bob: ' + what, arg); };
const openAt = k => { const c = car(); return c.st === 'open' && c.pos === k; };

// (one test in steps: each starts where the last left the two of them, and CI deals whole tests out to different machines)
test('shared lifts, two players in one building', async t => {
  await t.test('one car: called by one it comes for both, they ride it together, and see each other over the sill', async () => {
    for (const P of [A, B]) await P.evaluate(() => { go('tower'); }); await both(() => !!room.liftCar?.key, 'the building has a lift');
    assert.deepEqual(await A.evaluate(() => [car().key, car().pos, car().n]), await B.evaluate(() => [car().key, car().pos, car().n]), 'the same car, in the same place, before anybody has touched it');
    await A.evaluate(() => { px = 7.1; }); await B.evaluate(() => { px = 8.2; py = 4; });
    await A.evaluate(() => interact());
    await both(openAt, 'it came', 0);
    await A.evaluate(() => { px = liftAt(room); walk(2.2); });
    assert.equal(await A.evaluate(() => netRoomKey()), 'lift:' + await A.evaluate(() => car().key));
    await B.evaluate(() => { px = liftAt(room); py = 3.4; });
    await until(B, () => { const p = peer(), s = p.view, o = liftAcross(s); return s.rk.startsWith('lift:') && p.drawn && o && o.y < 1; }, 'sees her in it from the lobby');
    await until(A, () => { a = Math.PI / 2; const p = peer(); return p.view.rk.startsWith('tower') && p.drawn && liftAcross(p.view)?.y > 5; }, 'sees him out there from the car');
    // her figure's really there in the picture, in the doorway
    assert.ok(await B.evaluate(() => { const p = peer(), was = BG.slice(), hello = p.hello; p.hello = null; render(0); p.hello = hello; return was.filter((b, i) => b !== BG[i]).length; }) > 20, 'drawn');
    if (process.env.SHOTS) for (const [P, n] of [[A, 'ann'], [B, 'bob']]) await P.screenshot({ path: process.env.SHOTS + '/nl_' + n + '.png' });
    await B.waitForTimeout(7000); // (with her in it the doors stay open)
    assert.equal(await B.evaluate(() => car().open), 1);
    await B.evaluate(() => { walk(3.6); });
    await until(A, () => { const p = peer(); return p.drawn && p.view.rk === netRoomKey(); }, 'he is in it with her');
    await B.evaluate(() => liftGo(3));
    await until(A, () => car().st === 'moving' && car().dest === 3, 'she is off with him');
    await both(openAt, 'there', 3);
    await A.evaluate(() => leaveCar());
    assert.deepEqual(await A.evaluate(() => [room.kind, room.floorNo]), ['landing_tower', 3]);
    await until(B, () => { a = Math.PI / 2; const p = peer(); return p.drawn && !!liftAcross(p.view); }, 'sees her on the landing');
    assert.deepEqual(errors, []);
  });
  await t.test('called from another floor with somebody in it: it waits, then brings them along; and an empty one comes at once', async () => {
    await B.evaluate(() => liftGo(0)); await until(A, () => car().st === 'moving', 'gone without her');
    await A.evaluate(() => { px = LANDING_W / 2; py = 1.9; }); await until(A, () => /call/.test(promptText()), 'can be called');
    await A.evaluate(() => interact());
    assert.match(await A.evaluate(() => promptText()), /on its way/);
    await until(B, () => { const c = car(); return c.st === 'open' && c.pos === 0; }, 'Bob gets where he was going first');
    await both(openAt, 'up for her, with him in it', 3);
    assert.equal(await B.evaluate(() => room.kind), 'lift');
    assert.deepEqual(errors, []);
  });
  await t.test('the roof: he comes out of the lift house in front of her', async () => {
    await A.evaluate(() => { a = -Math.PI / 2; walk(1.6); }); await until(B, () => peer().view.rk === netRoomKey(), 'both in');
    await A.evaluate(() => liftGo(car().n)); await both(() => car().st === 'open' && car().pos === car().n, 'up top');
    await A.evaluate(() => { leaveCar(); walk(1.5); a += Math.PI; });
    assert.equal(await A.evaluate(() => mode), 'roof');
    await until(A, () => { const p = peer(); return p.drawn && !!liftAcross(p.view); }, 'sees him in it from the roof');
    await until(B, () => { a = Math.PI / 2; const p = peer(); return p.drawn && p.view.mode === 'roof' && !!liftAcross(p.view); }, 'and he sees her');
    await B.evaluate(() => leaveCar()); await until(A, () => peer().view.mode === 'roof' && peer().drawn, 'out');
    assert.deepEqual(errors, []);
  });
  await t.test('the extra floor is nobody else\'s: no button with company, and the building keeps a lift', async () => {
    for (const P of [A, B]) await P.evaluate(() => { leaveRoom(); room = null; go('tower'); });
    await both(() => !!room.liftCar?.key, 'back in the lobby');
    await A.evaluate(() => { px = liftAt(room); py = 1.9; }); await until(A, () => { if (car()?.pos === 0 && car().st === 'open') return true; if (/call/.test(promptText())) interact(); return false; }, 'back');
    await A.evaluate(() => { walk(2); car().extra = 1.5; }); await B.evaluate(() => { py = 4; });
    await until(A, () => liftBlank(car()), 'alone: the button');
    await until(B, () => car().pos === 0 && car().open === 1, 'open for him'); await B.evaluate(() => { px = liftAt(room); walk(4); });
    await until(B, () => room.kind === 'lift', 'Bob in'); await until(A, () => !liftBlank(car()), 'not with him there'); await B.evaluate(() => leaveCar()); await until(A, () => liftBlank(car()), 'gone again');
    await A.evaluate(() => liftGo(1.5)); await until(A, () => car().st === 'moving', 'off');
    assert.deepEqual(await A.evaluate(() => [car().key, netRoomKey() === 'lift:' + net.selfId]), [null, true]);
    await B.evaluate(() => { py = 1.9; }); await until(B, () => { if (car().pos === 0 && car().st === 'open') return true; if (/call/.test(promptText())) interact(); return false; }, 'Bob still has a lift');
    await until(A, () => car().st === 'open' && extraAt(car()), 'and she is there');
    assert.equal(await B.evaluate(() => car().extra ?? null), null);
    assert.deepEqual(errors, []);
  });
  await t.test('what comes in is checked, an old one is ignored, and leaving gives you a lift of your own', async () => {
    const r = await B.evaluate(() => {
      const c = car(), good = { k: c.key, q: c.seq + 1, b: 'x', n: c.n, st: 'open', pos: 2, dest: 2, from: 0, open: 1, t: 0, len: 0, calling: false, door: null }, bad = o => netCheckLift({ ...good, ...o }) === null;
      const out = [netCheckLift(good) !== null, bad({ k: '__proto__:site:1' }), bad({ k: 'tower' }), bad({ pos: NaN }), bad({ st: 'moving', len: 0 }), bad({ dest: 1.5 }), bad({ n: 1e9 }), bad({ q: -1 }), bad({ st: 'x' }), netCheckLift(null) === null];
      const p = [...net.peers.values()][0], pos = c.pos; netLiftMessage('lift', { ...good, q: c.seq - 1 }, p.id, Object.assign(p, { liftBucket: null }), netNow()); out.push(c.pos === pos);
      netLiftMessage('lift', good, p.id, p, netNow()); out.push(c.pos === 2);
      netLeave(); out.push(netLifts.size === 0, c.key === null, netRoomKey('room', { kind: 'lift', car: c }) === 'lift:' + net.selfId); return out;
    });
    assert.deepEqual(r, r.map(() => true)); assert.deepEqual(errors, []);
  });
});
