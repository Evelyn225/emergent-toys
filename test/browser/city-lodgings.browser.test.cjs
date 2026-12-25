'use strict';
// the rented room a new game starts in, the rent book, and Bernie by the door (city/lodgings-ui.js, city/rented-room.js)
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser; test.before(async () => browser = await chromium.launch()); test.after(async () => browser?.close());
async function open(fn, query = '?spawn=room', viewport = { width: 900, height: 560 }) {
  const context = await browser.newContext({ viewport }), p = await context.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  try {
    await p.addInitScript(() => { requestAnimationFrame = () => 0; HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); });
    await p.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href + query);
    await p.evaluate(() => { window.drawIt = () => { env(0); render(0); }; drawIt(); }); const r = await fn(p); assert.deepEqual(errors, []); return r;
  } finally { await context.close(); }
}
test('a new game: up out of bed in your own room, the rent paid, the first pointers written for where you are, and out to a street with Bernie in view', () => open(async p => {
  const r = await p.evaluate(() => {
    const out = { kind: room.kind, homes: owned.homes.map(h => h.kind), clear: roomOpen(px, py), money, panel: panelOpen(), prompt: promptText(), msg: msgText, steps: [firstStepText()] };
    px += .2; firstSteps.x -= 3; stepFirstSteps(); out.steps.push(firstStepText()); stepFirstSteps(); out.still = firstSteps.at;
    leaveRoom(); stepFirstSteps(); out.steps.push(firstStepText()); drawIt();
    const s = bernieSpot(), to = Math.atan2(rel(s.y - py), rel(s.x - px)); out.off = Math.abs(Math.atan2(Math.sin(to - a), Math.cos(to - a))); out.free = free(px, py); out.mode = mode; out.far = near(px, py, s.x, s.y);
    out.cafe = Math.min(...doors.filter(d => BERNIE_CAFES.has(d.sh.word)).map(d => near(d.x, d.y, px, py)));
    a = to; out.hello = promptText(); interact(); out.said = msgText; out.open = panelOpen(); return out;
  });
  assert.deepEqual([r.kind, r.homes, r.clear, r.money, r.panel, r.prompt], ['rentroom', ['home_room'], true, 100, false, ''], 'nothing in your face');
  assert.match(r.msg, /first morning/); assert.match(r.steps[1], /your room.*blue door/); assert.equal(r.still, 1, 'being indoors is not using a door'); assert.match(r.steps[2], /FIRST STEPS 3/);
  assert.ok(r.free && r.mode === 'walk' && r.off < .62 && r.far < .4, JSON.stringify(r)); assert.ok(r.cafe < 15);
  assert.deepEqual([r.hello, r.open], ['E: say hello', false]); assert.match(r.said, /3C/);
}));
test('every building it might start you in has room for Bernie, a way out, and no two homes in it', () => open(async p => {
  const r = await p.evaluate(() => { owned.homes.length = 0; room = null; mode = 'walk'; const l = lodgingPlaces(); return { n: l.length, bad: l.slice(0, 8).filter(o => !free(o.d.x, o.d.y) || lodgingDoor(SHOP.indexOf(o.d.sh)) !== o.d || o.view < 4 || o.cafe > 14).length }; });
  assert.ok(r.n >= 8, r.n + ' places'); assert.equal(r.bad, 0);
}));
test('everything in the room can be got at: bed, closet, telly, shelf, fridge, cooker, pets, rent book, the washroom and the way out', () => open(async p => {
  const r = await p.evaluate(() => {
    firstSteps = null; const seen = {}, start = [px, py], q = [[Math.round(px * 5), Math.round(py * 5)]], been = new Set([q[0].join()]);
    for (const d of room.bathroomDoors) bathroomDoorUse(d); stepBathroomDoors(3);
    while (q.length) { const [i, j] = q.pop(); px = i / 5; py = j / 5; const hs = homeSpot(); if (hs) seen[hs] = 1; if (nearExit()) seen.exit = 1; if (inWc(px, py)) seen.wc = 1;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = [i + di, j + dj]; if (!been.has(n.join()) && roomOpen(n[0] / 5, n[1] / 5)) { been.add(n.join()); q.push(n); } } }
    return Object.keys(seen).sort();
  });
  assert.deepEqual(r, ['bed', 'closet', 'exit', 'fridge', 'pet', 'rent', 'shelf', 'stove', 'tv', 'wc']);
}));
test('the rent book: pay ahead, pay off, keys and clicks; the telly goes while you are out and comes back once you are square', () => open(async p => {
  const r = await p.evaluate(() => {
    const out = {}, h = rentedRoom(), key = code => onkeydown({ code, repeat: false, preventDefault() {} }), at = () => { px = 2.9; py = 5.6; a = 2.3; drawIt(); };
    at(); out.prompt = promptText(); interact(); out.first = rentEl.textContent; key('Digit1'); out.money = money; out.due = h.rent.due - dayNum; key('KeyE'); out.shut = [panelOpen(), paused];
    money = 30; for (let w = 0; w < 4; w++) { for (let k = 0; k < 7; k++) dayNum++; stepLodgings(); } out.inside = [h.rent.owed, h.rent.telly, room.props.some(q => q.telly)];
    leaveRoom(); msgT = 0; rentNote = ''; stepLodgings(); out.note = msgText; enterOwnHome(h); [px, py] = [3.9, 2]; out.gone = [h.rent.telly, room.props.some(q => q.telly), homeSpot()];
    money = 80; at(); interact(); key('Digit1'); out.square = rentEl.textContent; key('Escape'); out.after = [money, h.rent.owed]; leaveRoom(); stepLodgings(); enterOwnHome(h); [px, py] = [3.9, 2]; out.back = [room.props.some(q => q.telly), homeSpot()];
    return out;
  });
  assert.equal(r.prompt, 'E: the rent book'); assert.match(r.first, /another 7 days/); assert.deepEqual([r.money, r.due, r.shut], [60, 14, [false, false]]);
  assert.deepEqual(r.inside, [80, false, true]); assert.match(r.note, /borrowed your telly/); assert.deepEqual([r.gone[0], r.gone[1]], [true, false]); assert.notEqual(r.gone[2], 'tv');
  assert.match(r.square, /back next time/); assert.deepEqual(r.after, [0, 0]); assert.deepEqual(r.back, [true, 'tv']);
}));
test('the coffee run: a pin for a cafe that is open, a pin back once you have it, and then none; and it is all there after a reload', () => open(async p => {
  const go = () => p.evaluate(() => { const s = bernieSpot(); px = s.x + s.nx * .17; py = s.y + s.ny * .17; a = Math.atan2(rel(s.y - py), rel(s.x - px)); });
  await p.evaluate(() => { leaveRoom(); showMap = false; }); await go();
  const r = await p.evaluate(() => {
    const out = {}; interact(); interact(); out.pin = mapWaypoint?.name; const c = doors.find(d => d.x === mapWaypoint.x && d.y === mapWaypoint.y); out.cafe = !!c && openAt(c.sh, tod); out.map = showMap;
    carryItem({ id: 'coffee', uses: 4 }); stepLodgings(); out.back = mapWaypoint?.name; out.prompt = promptText(); interact(); out.said = msgText; out.none = mapWaypoint; drawIt(); saveGame(); return out;
  });
  assert.deepEqual([r.pin, r.cafe, r.map, r.back, r.prompt, r.none], ['Coffee for Bernie', true, false, 'Bernie, by your door', 'E: give Bernie the coffee', null]); assert.match(r.said, /by the telly/);
  await p.reload(); const s = await p.evaluate(() => { env(0); render(0); enterOwnHome(rentedRoom()); return { homes: owned.homes.length, rent: rentedRoom().rent.due - dayNum, warmth: bernie.warmth, plant: room.props.some(q => q.furnishingKey), money }; });
  assert.deepEqual(s, { homes: 1, rent: 7, warmth: 3, plant: true, money: 105 });
}));
test('your own pin on the map is left alone; shoot Bernie and the premium plan has them back tomorrow', () => open(async p => {
  const r = await p.evaluate(() => {
    leaveRoom(); const s = bernieSpot(), to = () => { px = s.x + s.nx * .17; py = s.y + s.ny * .17; a = Math.atan2(rel(s.y - py), rel(s.x - px)); }, out = {}; to(); mapWaypoint = { id: 'pin', name: 'mine', x: 5, y: 5 }; interact(); interact(); out.pin = mapWaypoint.name;
    out.target = streetSceneTargets().some(t => t.key === 'bernie'); Object.assign(SCENE_ACTORS.bernie, { dead: true, down: { t: 0, fx: 1, fy: 0 } }); stepLodgings(); drawIt(); out.gone = [bernieOut(), promptText()];
    dayNum++; stepLodgings(); to(); drawIt(); out.back = [bernieOut(), !!SCENE_ACTORS.bernie.dead]; interact(); out.said = msgText; return out;
  });
  assert.equal(r.pin, 'mine'); assert.equal(r.target, true); assert.equal(r.gone[0], false); assert.deepEqual(r.back, [true, false]); assert.match(r.said, /premium plan/);
}));
test('an old save is left as it was: no room, no rent, no Bernie; and the old starts are still there for the asking', () => open(async p => {
  const r = await p.evaluate(() => { const spot = [mode, owned.homes.length, firstSteps?.at]; money = 77; saveGame(); return { spot, raw: JSON.parse(localStorage.getItem(SAVE_KEY)).bernie }; }); assert.deepEqual(r.spot, ['walk', 0, 0]); assert.equal(r.raw, undefined);
  await p.goto(p.url().replace(/\?.*/, '?spawn=room')); assert.deepEqual(await p.evaluate(() => { stepLodgings(); return [money, owned.homes.length, mode]; }), [77, 0, 'walk']);
}, '?spawn=pier'));
test('what Bernie leaves in the room fits where it is put, by daylight and lamplight, and goes to the closet if you have used the spot', () => open(async p => {
  const r = await p.evaluate(() => {
    const h = rentedRoom(), out = { bad: [] }; leaveRoom(); bernie.met = true; bernie.warmth = 99; while (bernieGift()); enterOwnHome(h); const F = homeFurnishings(h).parts; out.ids = F.map(q => q.id);
    for (const q of F) {
      const b = furnishingBox(q), clash = room.props.filter(o => o.furnishingKey !== q.key && o.box && !o.walk && o.box.z0 < b.z1 && o.box.z1 > b.z0 && furnishingOverlap(b, o.box)); if (clash.length) out.bad.push([q.id, clash.map(o => [o.x, o.y])]);
      if (HOME_FURNITURE[q.id].wall && homeWallFixtureFit(q, room)) out.bad.push([q.id, 'on the wall']);
    }
    for (const [t_, on] of [[11, true], [22, true], [22, false]]) { tod = t_; h.lights = { fixed0: on }; updateHomeLights(); for (a = 0; a < 6; a += 1) drawIt(); }
    leaveRoom(); F.length = 0; F.push({ key: 9, id: 'f_chair', x: 4.4, y: 1.5, a: 0, z: 0, on: true, track: 0, photo: 0 }); bernie.gifts = 0; out.line = bernieGift(); out.closet = closet.map(i => i.id); return out;
  });
  assert.deepEqual(r.bad, []); assert.deepEqual(r.ids, ['f_plant', 'f_clock', 'f_lamp']); assert.match(r.line, /in your closet/); assert.deepEqual(r.closet, ['f_plant']);
}));
