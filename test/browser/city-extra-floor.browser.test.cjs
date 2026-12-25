'use strict';
// The extra floor (extra-floor-ui.js), ridden to and walked about in: the button, the landing, the flat with somebody in
// it, that nothing of yours is touched, the lift back down, and what's changed at home.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser, page; const errors = [];
test.before(async () => {
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { requestAnimationFrame = () => 0; HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
  await page.evaluate(() => {
    paused = false; mode = 'walk'; room = me = freecam = null; clearWanted(); env(0); render(0);
    const lifts = devPlaces().filter(d => d[0] === 'Lifts');
    window.liftSteps = secs => { for (let t = 0; t < secs; t += 0.05) { T += 0.05; stepLift(0.05); } };
    // a new start with this home (or none), in the car, with the button on it
    window.start = (home, kind = 'tower', doing = null) => {
      devFree(); clearWanted(); wrongReset(); extraReset(); clearInventory(); closet.length = 0; owned.homes.length = 0; money = 1e6; tod = 14; dayNum = 30;
      if (home) { const d = doors.find(d => d.dist === 'midtown'); mode = 'walk'; px = d.x; py = d.y; if (!buy(home)[0]) throw Error('no home'); }
      lifts.find(d => { d[2](); return room.kind === kind; }); window.lobbyRoom = room;
      const c = lobbyLift(); c.pos = c.dest = 0; c.open = 1; c.st = 'open'; extraFloor.due = true; px = liftAt(room); py = 1.6; interact(); for (let k = 0; k < 40; k++) stepLift(0.05);
      if (doing) c.visit = { doing, thing: 'plant', said: 0, new: true }; return c;
    };
    window.rideTo = k => { liftGo(k); const c = room.car; for (let n = 0; n < 500 && (n < 5 || c.st !== 'open'); n++) { T += 0.05; stepLift(0.05); } };
    window.goIn = () => { rideTo(room.car.extra); liftOut(); const D = room.plan.doors[0]; px = D.side < 0 ? 1.6 : LANDING_W - 1.6; py = D.y; a = D.side < 0 ? Math.PI : 0; const said = promptText(); interact(); return said; };
    window.beside = (t, far = 1.4) => { for (let k = 0; k < 64; k++) { const x = t.x + Math.cos(k * Math.PI / 32) * far, y = t.y + Math.sin(k * Math.PI / 32) * far; if (!roomOpen(x, y)) continue; px = x; py = y; a = Math.atan2(t.y - y, t.x - x); pitch = 0; if (promptText() === 'E: talk') return true; } return false; };
  });
});
test.after(async () => browser?.close());
async function city(run) { await run(page); assert.deepEqual(errors, []); }
const HOMES = [['home_studio', 'home'], ['home_room', 'rentroom'], ['home_loft', 'loft'], ['home_belle', 'bellehome'], ['home_island', 'islandhome'], [null, 'hotelroom']];

test('the button: blank, between two floors, there on the wall and in the panel, and gone if you press another', () => city(async p => {
  const r = await p.evaluate(() => {
    const c = start('home_studio'), out = { half: c.extra % 1, due: extraFloor.due };
    interact(); const b = document.querySelector('#liftbuttons button.blank'); out.panel = [b.textContent, +b.dataset.floor === c.extra, b.getAttribute('aria-label')]; render(0);
    out.typed = [...document.querySelectorAll('#liftbuttons [data-floor]')].length === c.n + 2; closeLiftButtons();
    rideTo(2); out.gone = [c.extra, c.pos]; interact(); out.after = document.querySelectorAll('#liftbuttons button.blank').length; closeLiftButtons(); return out;
  });
  assert.deepEqual(r, { half: 0.5, due: false, panel: ['', true, 'No label'], typed: true, gone: [null, 2], after: 0 });
}));
for (const kind of ['apts', 'hotel', 'tower', 'freightlobby', 'bellelobby']) test(`${kind}: a landing with one door, ajar, and the lift only goes to the lobby from it`, () => city(async p => {
  const r = await p.evaluate(kind => {
    const c = start('home_studio', kind), out = {}; liftGo(c.extra); liftSteps(2.5); out.going = [c.st, liftReads(c), promptText()]; liftSteps(12); render(0); liftOut(); render(0);
    out.doors = room.plan.doors.length; out.half = room.floorNo % 1; out.key = placeKey();
    py = 1.6; px = liftAt(room); a = -Math.PI / 2; liftSend(c, room.floorNo, true); liftSteps(1); interact(); liftSteps(2); out.car = room.kind; rideTo(c.n); out.at = c.pos; liftOut(); out.back = room === lobbyRoom; return out;
  }, kind);
  assert.deepEqual([r.going[0], r.going[1], /^Going up$/.test(r.going[2])], ['moving', ' ', true]);
  assert.deepEqual([r.doors, r.half, r.key, r.car, r.at, r.back], [1, 0.5, null, 'lift', 0, true]);
}));
for (const [home, kind] of HOMES) test(`${kind}: your flat, with you in it, and nothing you own is any different for the visit`, () => city(async p => {
  const r = await p.evaluate(home => {
    const out = [], own = () => JSON.stringify([savedCityHomes(), closet, inv, money, homePhotos, dropped.length]);
    for (const doing of ['washing', 'telly', 'asleep']) {
      start(home, 'tower', doing);
      if (home) { const h = owned.homes[0]; h.fridge.push({ id: 'milk' }, { id: 'eggs' }); homeFurnishings(h).parts.push({ key: 1, id: 'f_lamp', x: 3, y: 7.5, a: 0, z: 0, on: false, track: 0, photo: 0 }); h.lights = { fixed0: false }; }
      carryItem({ id: 'apple' }); const before = own(), said = goIn(), them = room.props.filter(q => q.resident), e = { said, kind: room.kind, them: them.length, doing: room.extra.doing, tv: !!room.tv, thing: room.props.filter(q => q.extraThing).map(q => q.extraThing) };
      render(0); e.lit = roomLightsOn(); e.near = beside(them[0]); e.lines = []; for (let k = 0; k < 3; k++) { interact(); e.lines.push(extraSays(e.doing, k)); }
      // every bit of floor, facing four ways: E, and the keys that place, drop, furnish and use
      const offers = new Set(), at = room;
      for (let y = 1.5; y < room.H - 1; y++) for (let x = 1.5; x < room.W - 1; x++) for (let k = 0; k < 4; k++) {
        if (!roomOpen(x, y)) continue; px = x; py = y; a = k * Math.PI / 2; const t = extraReach(), what = promptText(); offers.add(what); if (t?.kind === 'out' || t?.kind === 'bathroom-door') continue; interact(); homeFurnishingKey({ code: 'KeyF' }); if (panelOpen() || sleep || game || room !== at) throw Error('used something: ' + what);
      }
      dropHere(); e.offers = [...offers].sort(); e.same = own() === before; e.inv = inv.length; for (let k = 0; k < 3; k++) { T += 0.3; render(0); }
      leaveRoom(); e.out = [room.kind, room.floorNo % 1, roomOpen(px, py)]; out.push(e);
    }
    return out;
  }, home);
  r.forEach((e, k) => {
    const noSink = kind === 'islandhome' && k === 0;
    assert.deepEqual([e.said, e.kind, e.them, e.doing, e.tv, e.thing], ['E: go in', kind, 1, noSink ? 'telly' : ['washing', 'telly', 'asleep'][k], noSink || k === 1, ['plant']]);
    assert.deepEqual([e.lit, e.near, e.same, e.inv, e.out], [true, true, true, 1, ['landing_tower', 0.5, true]]);
    for (const o of e.offers) assert.ok(['', 'E: leave', 'E: talk', 'E: open fridge', 'E: open bathroom door', 'E: close bathroom door'].includes(o), o);
    assert.equal(e.offers.includes('E: open fridge'), kind !== 'hotelroom');
  });
}));
for (const [home, kind] of HOMES) test(`${kind}: the thing that was different is there when you next go home, out of the way, and stays`, () => city(async p => {
  const r = await p.evaluate(home => {
    const out = [];
    for (const thing of EXTRA_THINGS) {
      const c = start(home); c.visit = { doing: 'telly', thing, said: 0, new: true }; goIn(); const there = room.props.find(q => q.extraThing); leaveRoom(); devFree(); room = null; mode = 'walk';
      const parts = JSON.stringify(savedCityHomes()[0]?.furnishings); wakeAtHome(); const q = room.props.filter(q => q.extraThing); render(0);
      const e = { thing, here: q.map(q => q.extraThing), same: Math.hypot(q[0].x - there.x, q[0].y - there.y) < 0.01, walk: q[0].walk, parts: parts === JSON.stringify(owned.homes[0]?.furnishings), owed: extraFloor.owed, entry: roomOpen(...room.def.entry) };
      if (home) { refreshFurnishedRoom(); e.again = room.props.filter(q => q.extraThing).length; const saved = JSON.parse(JSON.stringify(savedCityHomes()[0])); e.saved = saved.odd; }
      if (thing === 'photo') { const f = q[0], b = f.box; e.seen = false; for (let k = 0; k < 64; k++) for (const d of [1, 1.6, 2.2]) { const dx = Math.cos(k * Math.PI / 32), dy = Math.sin(k * Math.PI / 32); if (Math.abs(dy * b.c - dx * b.s) < 0.7 || !roomOpen(f.x + dx * d, f.y + dy * d)) continue; px = f.x + dx * d; py = f.y + dy * d; if (interactionClear(f.x, f.y, 1.6, f)) e.seen = true; } }
      out.push(e);
    }
    return out;
  }, home);
  for (const e of r) { assert.deepEqual([e.here, e.same, e.walk, e.parts, e.owed, e.entry], [[e.thing], true, true, true, null, true], e.thing); if (home) assert.deepEqual([e.again, e.saved], [1, [e.thing]]); if (e.thing === 'photo') assert.equal(e.seen, true); }
}));
test('it goes up by 10 once a visit, and the save brings back what it owes', () => city(async p => {
  const r = await p.evaluate(() => {
    start('home_studio'); wrongWake(); wrong.level = 30; goIn(); const once = wrong.level; leaveRoom(); interact(); const twice = wrong.level, owed = { ...extraFloor.owed };
    const d = JSON.parse(JSON.stringify(savedCityHomes())), s = JSON.parse(JSON.stringify(extraSave())); extraReset(); extraLoad(s);
    return [once, twice, extraFloor.owed.thing === owed.thing, 'odd' in d[0]];
  });
  assert.deepEqual(r, [40, 40, true, false]);
}));
test('they never notice being shot, and the Belle Époque balcony stays shut', () => city(async p => {
  const r = await p.evaluate(() => {
    start('home_belle', 'tower', 'washing'); goIn(); const t = room.props.find(q => q.resident); beside(t, 1.6); const hit = roomWitness(t);
    px = 18.5; py = 13; a = 0; for (let k = 0; k < 60; k++) move(0.08, 0); return [hit, mode, px < 19.1];
  });
  assert.deepEqual(r, [false, 'room', true]);
}));
test('in multiplayer it is nobody else\'s: its own room, no way to teleport in, nothing sent to a host', () => city(async p => {
  const r = await p.evaluate(() => {
    start('home_studio'); goIn(); const was = net.on, sent = []; net.on = true; const tx = net.tx; net.tx = { send: (...a_) => sent.push(a_) };
    try { return [netRoomKey().startsWith('extra:'), netTeleportRoomData(room), netHomeCell(), netHomeRequest('tv'), sent.length]; } finally { net.on = was; net.tx = tx; }
  });
  assert.deepEqual(r, [true, null, null, false, 0]);
}));
