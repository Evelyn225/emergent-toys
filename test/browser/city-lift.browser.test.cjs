'use strict';
// The lifts (lift-render.js): called, walked into, ridden and walked out of, in every kind of lobby that has one.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
// (one page for them all: loading the city is most of the time, and each starts by putting you in a new lobby)
let browser, page; const errors = [];
test.before(async () => {
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { requestAnimationFrame = () => 0; HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
  await page.evaluate(() => {
    paused = false; mode = 'walk'; room = me = freecam = null; tod = 12; clearWanted(); env(0); render(0);
    const places = devPlaces().filter(d => d[0] === 'Lifts');
    window.lobby = kind => places.find(d => { d[2](); return room.kind === kind; });
    // w: walking forward, till you've gone from one place to another
    window.steps = (secs, w = false) => { const from = mode + room?.kind; for (let t = 0; t < secs; t += 0.05) { if (w && mode + room?.kind === from) move(Math.cos(a) * 0.08, Math.sin(a) * 0.08); T += 0.05; stepLift(0.05); } };
    window.rideUp = () => { py = 1.9; interact(); steps(5.5); a = -Math.PI / 2; steps(1, true); steps(0.3); interact(); steps(12); steps(1.2, true); };
  });
});
test.after(async () => browser?.close());
async function city(run) {
  await page.evaluate(() => { clearWanted(); roomCops.length = roofCops.length = 0; roomLead = roofLead = null; roofH = 0; });
  await run(page); assert.deepEqual(errors, []);
}
for (const kind of ['apts', 'hotel', 'tower', 'freightlobby', 'bellelobby'])
  test(`${kind}: it comes, you walk in, it goes to this building's roof, and it brings you back to this lobby`, () => city(async p => {
    const r = await p.evaluate(kind => {
      if (!lobby(kind)) return null;
      const here = room, out = {}; py = 1.9;
      out.call = promptText(); interact(); out.shut = roomAt(Math.floor(px), 0) === 'E' && here.liftCar.open === 0;
      a = -Math.PI / 2; steps(0.2, true); out.waits = room === here; // (the doors are shut: no walking through them)
      steps(4.6); render(0); steps(0.9); render(0); py = 1.9; for (let t = 0; t < 1; t += 0.05) steps(0.05, true); // still holding forward: in, and not straight out again
      out.inside = room.kind; out.lobby = room.lobby === here; steps(0.3); out.up = promptText();
      const heard = []; interact(); for (let t = 0; t < 14 && !(room.car.st === 'open' && t > 1); t += 0.05) { T += 0.05; stepLift(0.05); heard.push(room.car.st); if (room.car.st === 'moving') { move(0, 0.05); if (room.kind !== 'lift') out.fellOut = true; } }
      out.moved = heard.includes('moving'); render(0); steps(1.2, true);
      const [cx, cy] = buildingMiddle(...here.cell);
      out.roof = [mode, roofH === map[idx(cx, cy)], roofFree(px, py), onRoofLot()]; out.down = promptText();
      interact(); out.back = room.kind; render(0); steps(0.3); interact(); steps(13); steps(1.2, true); render(0);
      out.home = [mode, room === here, roofH, !free(px, py)];
      leaveRoom(); out.street = [mode, room]; return out;
    }, kind);
    assert.ok(r, 'the city has one'); assert.match(r.call, /^E: call the (elevator|lift|freight lift)$/);
    assert.ok(r.shut && r.waits && r.lobby && r.moved && !r.fellOut, JSON.stringify(r)); assert.equal(r.inside, 'lift');
    assert.equal(r.up, 'E: up to the roof'); assert.deepEqual(r.roof, ['roof', true, true, true]); assert.match(r.down, /^E: take the .* down/);
    assert.equal(r.back, 'lift'); assert.deepEqual(r.home, ['room', true, 0, false]); assert.deepEqual(r.street, ['walk', null]);
  }));
test('stairs are still stairs: a walk-up takes you straight up and down', () => city(async p => {
  assert.deepEqual(await p.evaluate(() => {
    let k = 0; while (k < N * N && !(SHOP[k]?.kind === SHOP_APTS && map[k] && lobbyKind(k % N, k / N | 0) === 'walkup')) k++;
    enterRoom('walkup', { ...SHOP[k], cell: [k % N, k / N | 0], ret: [1, 1, 0] }, [4.85, 1.8, 0]); const prompt = promptText(); interact(); const up = mode; interact(); return [/stairs/.test(prompt), up, mode, room.kind];
  }), [true, 'roof', 'room', 'walkup']);
}));
test('police in the lobby with you follow you up, and you cannot sit them out in the car', () => city(async p => {
  const r = await p.evaluate(() => {
    const go = chased => { lobby('tower'); clearWanted(); roofLead = null; wanted.stars = 2; wanted.seen = false; wanted.lastX = wanted.lastY = -99; roomCops.length = 0; if (chased) roomCops.push({ x: 7, y: 6 }); rideUp(); return [mode, !!roofLead]; };
    const followed = go(true), clean = go(false);
    lobby('tower'); wanted.stars = 2; roomCops.push({ x: 7, y: 6 }); py = 1.9; interact(); steps(5.5); interact(); const inside = room.kind; steps(6);
    return { followed, clean, inside, out: room.kind };
  });
  assert.deepEqual(r, { followed: ['roof', true], clean: ['roof', false], inside: 'lift', out: 'tower' });
}));
test('the car is private in multiplayer, and dropped things and crimes keep their place', () => city(async p => {
  assert.deepEqual(await p.evaluate(() => {
    lobby('apts'); const at = placeKey(), key = netRoomKey(); py = 1.9; interact(); steps(5.5); interact();
    return [netRoomKey() !== key && netRoomKey().startsWith('lift:'), placeKey() !== at, netTeleportRoomData(room), String(crimePos()) === String(room.lobby.ret.slice(0, 2))];
  }), [true, true, null, true]);
}));
