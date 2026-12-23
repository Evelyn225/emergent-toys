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
    window.out = () => { a = Math.PI / 2; steps(1.2, true); }; // (round to the doors, and through them)
    window.rideUp = () => { py = 1.9; interact(); steps(5.5); a = -Math.PI / 2; steps(1, true); steps(0.3); liftGo(room.car.n); steps(12); out(); };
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
      steps(4.6); render(0); steps(0.9); render(0); py = 1.9; for (let t = 0; t < 1; t += 0.05) steps(0.05, true); // still holding forward: in, to its back wall, facing the way you were going
      out.facing = Math.sin(a) < -0.999 && py < 2.8;
      out.inside = room.kind; out.lobby = room.lobby === here; steps(0.3); out.up = promptText();
      const heard = []; interact(); out.buttons = panelOpen(); panelKey({ code: 'KeyR' }); for (let t = 0; t < 14 && !(room.car.st === 'open' && t > 1); t += 0.05) { T += 0.05; stepLift(0.05); heard.push(room.car.st); if (room.car.st === 'moving') { move(0, 0.05); if (room.kind !== 'lift') out.fellOut = true; } }
      out.moved = heard.includes('moving'); render(0); window.out();
      const [cx, cy] = buildingMiddle(...here.cell);
      out.roof = [mode, roofH === map[idx(cx, cy)], roofFree(px, py), onRoofLot()]; out.down = promptText();
      interact(); steps(2); out.back = room.kind; render(0); interact(); panelKey({ code: 'KeyL' }); steps(13); window.out(); render(0);
      out.home = [mode, room === here, roofH, !free(px, py)];
      leaveRoom(); out.street = [mode, room]; return out;
    }, kind);
    assert.ok(r, 'the city has one'); assert.match(r.call, /^E: call the (elevator|lift|freight lift)$/);
    assert.ok(r.facing && r.buttons && r.shut && r.waits && r.lobby && r.moved && !r.fellOut, JSON.stringify(r)); assert.equal(r.inside, 'lift');
    assert.equal(r.up, 'E: choose a floor'); assert.deepEqual(r.roof, ['roof', true, true, true]); assert.match(r.down, /^E: take the .* down/);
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
    lobby('tower'); wanted.stars = 2; roomCops.push({ x: 7, y: 6 }); py = 1.9; interact(); steps(5.5); interact(); steps(1.5); const inside = room.kind; steps(6);
    return { followed, clean, inside, out: room.kind };
  });
  assert.deepEqual(r, { followed: ['roof', true], clean: ['roof', false], inside: 'lift', out: 'tower' });
}));
test('on your own the car has a key of its own (shared: city-net-lift), and dropped things and crimes keep their place', () => city(async p => {
  assert.deepEqual(await p.evaluate(() => {
    lobby('apts'); const at = placeKey(), key = netRoomKey(); py = 1.9; interact(); steps(5.5); interact(); steps(1.5);
    return [netRoomKey() !== key && netRoomKey().startsWith('lift:'), placeKey() !== at, netTeleportRoomData(room), String(crimePos()) === String(room.lobby.ret.slice(0, 2))];
  }), [true, true, null, true]);
}));
test('every landing: the lift stops there, its doors can be knocked on, it draws, and the lift takes you back down', () => city(async p => {
  const r = await p.evaluate(() => Object.keys(LIFT_KINDS).map(kind => {
    lobby(kind); const here = room, n = lobbyLift().n, out = { kind }; py = 1.9; interact(); steps(5.5); interact(); steps(1.5); steps(0.3);
    const floor = Math.min(n - 1, 2); interact(); const b = liftEl.querySelectorAll('[data-floor]'); out.buttons = b.length === n + 1; [...b].find(e => +e.dataset.floor === floor).click(); out.closed = !panelOpen() && !paused;
    steps(12); render(0); window.out(); render(0);
    out.at = [room.kind, room.floorNo === floor, free(px, py), room.lobby === here, room.cell.join() === here.cell.join()];
    const start = [px, py], key = placeKey(); out.key = key.endsWith(',' + floor) && netRoomKey().includes(':' + floor + ':');
    out.doors = room.plan.doors.map(D => { px = D.side < 0 ? 1.4 : 3.6; py = D.y; a = D.side < 0 ? Math.PI : 0; if (!free(px, py)) return 'blocked ' + D.name; if (promptText() !== 'E: knock on ' + D.name) return promptText(); msgText = ''; interact(); steps(1.3); return msgText ? '' : 'silent'; }).filter(Boolean);
    [px, py] = start; py = 1.9; a = -Math.PI / 2; out.call = promptText(); interact(); steps(5.5); interact(); steps(1.5); out.car = room.kind; steps(0.3); interact(); panelKey({ code: 'KeyL' }); steps(12); window.out(); out.down = room === here; return out;
  }));
  for (const o of r) { assert.deepEqual(o.at, ['landing_' + o.kind, true, true, true, true], o.kind); assert.deepEqual(o.doors, [], o.kind); assert.ok(o.buttons && o.closed && o.key && o.down && o.car === 'lift' && /^E: (call|get in)/.test(o.call), JSON.stringify(o)); }
}));
test('police follow you to a landing, and only when they were after you in the lobby', () => city(async p => {
  assert.deepEqual(await p.evaluate(() => [true, false].map(chased => {
    lobby('tower'); clearWanted(); searchedRoom = null; roomCops.length = 0; wanted.stars = 2; wanted.seen = false; wanted.lastX = wanted.lastY = -99; people.length = cars.length = footCops.length = 0; if (chased) roomCops.push({ x: 7, y: 6 }); // (nobody outside to see which door: a patrol car starts within sight of it one time in forty)
    py = 1.9; interact(); steps(5.5); interact(); steps(1.5); steps(0.3); liftGo(3); steps(12); window.out(); wanted.responseAt = 0;
    for (let t = 0; t < 8 && !roomCops.length; t += 0.05) { T += 0.05; roomSearchLead(0.05); } const came = roomCops.length > 0; clearWanted(); roomCops.length = 0; return [room.kind, came];
  })), [['landing_tower', true], ['landing_tower', false]]);
}));
test('over the sill nothing jumps: the step that changes the place leaves the picture as it was', () => city(async p => {
  const r = await p.evaluate(() => Object.keys(LIFT_KINDS).flatMap(kind => {
    lobby(kind); const c = lobbyLift(), out = []; c.pos = c.dest = 0; c.open = 1; c.st = 'open'; px = liftAt(room); py = 1.6; a = -Math.PI / 2; pitch = 0.04;
    const pic = () => { env(0); render(0); return BG.slice(); }, diff = (p, q) => p.reduce((n, b, i) => n + (b !== q[i]), 0) / p.length;
    const cross = () => { // half a centimetre at a time from just short of it: next to nothing changes, whichever side of it you are
      const from = mode + room.kind, tilt = pitch; let was = pic();
      for (let k = 0; k < 400; k++) { const n = mode === 'roof' ? 0.0005 : 0.005; move(Math.cos(a) * n, Math.sin(a) * n); stepLift(0); const near_ = mode + room.kind !== from; if (near_) { const now = pic(); out.push([from + '>' + mode + room.kind, diff(was, now), pitch === tilt]); return; } was = pic(); }
      out.push([from, 'never got through']);
    };
    const inside = (k, turn) => { px = LIFT_MID; py = 2.7; a = Math.PI / 2; c.pos = c.dest = k; c.open = 1; c.st = 'open'; };
    cross(); inside(0); cross(); a = -Math.PI / 2; cross(); inside(2); cross(); a = -Math.PI / 2; cross(); inside(c.n); cross(); a += Math.PI; cross(); return out;
  }));
  assert.equal(r.length, 35); for (const [what, d, tilt] of r) assert.ok(d < 0.15 && tilt, `${what}: ${d}`); // (a cage's bars each move over a column at any step, a tenth of the picture at most; a jump is a fifth and up)
}));
test('up on the roof the lift is a thing you walk back to: solid, clear of the rest, its doors shut behind you and open when you call', () => city(async p => {
  const r = await p.evaluate(() => Object.keys(LIFT_KINDS).map(kind => {
    lobby(kind); rideUp(); const h = liftHut, at = (u, v) => [h.x + (u * h.s + v * h.c) / 10, h.y + (-u * h.c + v * h.s) / 10], out = { kind };
    out.solid = !free(...at(0, -1)) && !free(...at(0.9, -0.3)); out.clear = roofs.every(o => near(o.x, o.y, ...at(0, -1)) > 0.15);
    [px, py] = at(0, 4); steps(9); out.shut = h.car.open; out.call = promptText(); interact(); steps(2); render(0); out.open = h.car.open; out.back = promptText();
    interact(); steps(3); out.in = room.kind; [px, py] = [2, 2]; return out;
  }));
  for (const o of r) { assert.ok(o.solid && o.clear && o.shut === 0 && o.open === 1 && o.in === 'lift', JSON.stringify(o)); assert.match(o.call, /^E: call the/); assert.match(o.back, /^E: take the .* down/); }
}));
