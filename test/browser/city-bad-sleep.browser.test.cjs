'use strict';
// A bad dream (bad-sleep-ui.js) from going to bed to waking up, by every way out; and the street in the backrooms
// (backrooms-street.js).
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser, page; const errors = [];
test.before(async () => {
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 640, height: 400 } }); page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { requestAnimationFrame = () => 0; HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
  await page.evaluate(() => {
    paused = false; mode = 'walk'; room = me = freecam = null; clearWanted(); env(0); render(0);
    window.frames = (secs, dt = 0.05) => { for (let n = Math.round(secs / dt); n > 0; n--) { t0 = performance.now(); loop(t0 + dt * 1000); } };
    window.press = code => { onkeydown({ code, preventDefault() {} }); onkeyup({ code }); };
    // a new game a few weeks in, owning this home (or none: a hotel), lying down in it
    window.bed = (id, bad = true, dist = 'midtown') => {
      devFree(); clearWanted(); wrongReset(); badSleepLoad(null); extraReset(); clearInventory(); closet.length = 0; owned.homes.length = 0; money = 1e6; tod = 22; dayNum = 30; weather = 'clear';
      const D = doors.find(d => d.dist === dist && d.use === 'home'); mode = 'walk'; px = D.x; py = D.y;
      if (id) {
        if (!buy(id)[0]) throw Error('no home'); const h = owned.homes[0], kind = homeRoomKind(h.kind), def = ROOM_DEFS[kind];
        enterRoom(kind, { word: 'HOME', ret: [D.x, D.y, Math.atan2(D.ny, D.nx)], cell: [h.cell % N, Math.floor(h.cell / N)] }, def.entry); wakeAtHome();
        window.bedKind = kind; if (homeSpot() !== 'bed') [px, py] = def.spots.bed;
      }
      if (bad) { dreamDevBegin(); frames(5.2); } window.first = room;
    };
    window.wayBack = () => { const w = dream.way; px = w.x; py = w.y; a = Math.atan2(w.ny, w.nx); pitch = 0; render(0); };
  });
});
test.after(async () => browser?.close());
async function city(run, arg) { const r = await page.evaluate(run, arg); assert.deepEqual(errors, []); return r; }

for (const [id, dist] of [['home_studio', 'midtown'], ['home_room', 'midtown'], ['home_belle', 'belle'], ['home_island', 'midtown'], [null, 'midtown']]) test(`${id || 'a hotel'}: 7:00 in bed, out into an empty city, the door that goes back, and awake`, async () => {
  const r = await city(([id, dist]) => {
    const out = {}; bed(id, false, dist); const crowd = [cars.length, people.length, footCops.length], T0 = [...cars], at0 = id && [px, py]; dreamDevBegin(); frames(5.2); window.first = room;
    out.up = [!!dream, mode, tod, dayNum, sleep, msgText]; out.gone = cars.length + people.length + footCops.length; if (id) [px, py] = at0; else [px, py] = dream.bedAt.map((v, k) => k ? v + 1.2 : v);
    out.bed = promptText(); interact(); out.early = msgText; const sky = [tod, dayNum, weather, night];
    leaveRoom(); frames(3); render(0); out.street = [mode, free(px, py), dream.folk.length > 2, elTrains(T).length]; out.still = JSON.stringify([tod, dayNum, weather, night]) === JSON.stringify(sky);
    const far = near(dream.way.x, dream.way.y, dream.door[0], dream.door[1]); out.walk = far > 10 && far < 30; wayBack(); out.door = [promptText(), out.sign = dream.sign, dream.way.sh.word !== dream.sign];
    out.board = ARCH_DETAILS.some(o => o.kind === 'fascia' && SHOP[o.ownerCell] === dream.way.sh); interact(); out.back = [room === first, roomOpen(px, py)]; render(0);
    if (id) [px, py] = at0; else [px, py] = dream.bedAt.map((v, k) => k ? v + 1.2 : v); out.sleepy = promptText(); interact(); frames(5.2);
    out.awake = [dream, sleep, mode, room === first, Math.floor(tod), dayNum, msgText, badSleep.night, wrong.level, fade]; out.crowd = JSON.stringify([cars.length, people.length, footCops.length]) === JSON.stringify(crowd) && T0.filter(c => cars.includes(c)).length > T0.length * 0.9; out.word = signWord(doors[0].sh) === doors[0].sh.word;
    return out;
  }, [id, dist]);
  assert.deepEqual(r.up, [true, 'room', 7, 31, null, '7:00. Rested, and the sky has cleared.']); assert.equal(r.gone, 0);
  assert.deepEqual([r.bed, r.early], ['E: sleep', 'You\'ve only just got up.']); assert.deepEqual(r.street, ['walk', true, true, 0]);
  assert.deepEqual([r.still, r.walk, r.board, r.sign], [true, true, true, id ? 'HOME' : 'HOTEL']); assert.deepEqual(r.door, [`E: enter ${r.sign}`, r.sign, true]);
  assert.deepEqual([r.back, r.sleepy], [[true, true], 'E: sleep']); assert.deepEqual(r.awake, [null, null, 'room', true, 7, 31, '7:00. Rested, and the sky has cleared.', 30, 8, 0]);
  assert.deepEqual([r.crowd, r.word], [true, true]);
});
test('the door back is never a place that already has that sign', async () => {
  const r = await city(() => { // (sixty picks spread evenly over every shop it could be)
    bed(null, false); dreamDevBegin(); frames(5.2); const rnd = Math.random, first = dream, words = [];
    try { for (let k = 0; k < 60; k++) { Math.random = () => (k + .5) / 60; dreamBegin(); words.push(dream.way.sh.word); } } finally { Math.random = rnd; dream = first; }
    const sign = dream.sign; dreamWake(); frames(5.2); return [sign, new Set(words).size > 10, words.filter(w => w === sign).length];
  });
  assert.deepEqual(r, ['HOTEL', true, 0]);
});
test('closing the tab in the middle leaves the save just as it was before you lay down', async () => {
  const r = await city(() => {
    bed('home_studio', false); saveGame(); const was = localStorage.getItem(SAVE_KEY); dreamDevBegin(); frames(1.45); const lying = localStorage.getItem(SAVE_KEY); frames(4); leaveRoom(); frames(2);
    const tries = [saveGame()]; openPause(); closePause(); dispatchEvent(new Event('pagehide')); wayBack(); interact(); const mid = localStorage.getItem(SAVE_KEY);
    dreamWake(); frames(5.2); const now = JSON.parse(localStorage.getItem(SAVE_KEY)); return [lying === was, mid === was, tries, now.day, now.badSleep, JSON.parse(was).badSleep, now.wrong.level];
  });
  assert.deepEqual(r, [true, true, [false], 31, { night: 30 }, undefined, 8]);
});
test('nothing you own changes for having been in there, whatever you press', async () => {
  const r = await city(() => {
    bed('home_studio', false); carryItem({ id: 'apple' }); carryItem({ id: 'yoyo' }); held = 0; dreamDevBegin(); frames(5.2); leaveRoom(); frames(1);
    const own = () => JSON.stringify([money, inv, closet, savedCityHomes(), needs.food, tickets, wanted.stars, dropped.length, tags.length]), before = own(), rooms = new Set();
    const keys = ['KeyQ', 'KeyX', 'KeyI', 'KeyG', 'KeyL', 'KeyP', 'KeyB', 'KeyH', 'KeyJ', 'KeyU', 'KeyC', 'KeyV', 'KeyR', 'KeyM', 'Digit1', 'Digit2', 'KeyT', 'Space'];
    const panels = [];
    for (const kind of [...DREAM_ROOMS, ...DREAM_BEDS]) {
      const sh = dream.way.sh, way = dream.way; wayBack(); dream.way = null; dream.rooms.set(sh, kind); interact(); rooms.add(room?.kind); dream.way = way; if (mode !== 'room') return ['stuck at', kind];
      for (let y = 1.5; y < room.H - 1; y += 2) for (let x = 1.5; x < room.W - 1; x += 2) { if (!roomOpen(x, y)) continue; px = x; py = y; a = x + y; const t = dreamReach(); if (t?.kind !== 'out') interact(); }
      for (const k of keys) { press(k); if (panelOpen() || bigMapOpen()) panels.push([kind, k, panelOpen(), bigMapOpen()]); } frames(0.2); render(0); leaveRoom(); if (mode !== 'walk') return ['still in', kind];
      for (const k of keys) press(k); frames(0.2);
    }
    const same = own() === before, hands = held; const rnd = Math.random; Math.random = () => 0.1; dreamWake(); frames(5.2); Math.random = rnd; return [same, panels, rooms.size, hands, held, inv.map(i => i.id)];
  });
  assert.deepEqual(r, [true, [], 21, -1, 0, ['apple', 'yoyo', 'duck']]);
});
test('any bed after three minutes, up anyway after five, and dying in there costs nothing', async () => {
  const r = await city(() => {
    const out = {}, inBed = kind => { const { way } = dream; wayBack(); dream.way = null; dream.rooms.set(way.sh, kind); interact(); dream.way = way; const b = room.props.find(p => p.furniture === 'bed' || p.hospitalBed);
      for (let k = 0; k < 32; k++) { const x = b.x + Math.cos(k / 5) * 1.6, y = b.y + Math.sin(k / 5) * 1.6; if (roomOpen(x, y)) { px = x; py = y; if (dreamReach()?.kind === 'bed') break; } } };
    for (const kind of DREAM_BEDS) { bed('home_studio'); leaveRoom(); inBed(kind); const p = promptText(); interact(); const no = msgText; dream.t = 180; interact(); frames(5.2); out[kind] = [p, no, dream, room === first]; }
    bed('home_studio'); leaveRoom(); dream.t = 299.9; frames(0.5); out.time = [!!sleep?.waking]; frames(5); out.time.push(dream, room === first, Math.floor(tod));
    bed('home_studio'); leaveRoom(); const m = money; passOut('You fell.'); passOut('Again.'); frames(5.2); out.died = [dream, room === first, money === m, room.kind, wakeT > 0]; return out;
  });
  for (const k of ['hotelroom', 'hospital']) assert.deepEqual(r[k], ['E: sleep', 'Not your bed.', null, true]);
  assert.deepEqual(r.time, [true, null, true, 7]); assert.deepEqual(r.died, [null, true, true, 'home', false]);
});
test('they face you, and never move while you are looking', async () => {
  const r = await city(() => {
    bed('home_studio'); leaveRoom(); frames(2); let moved = 0, looked = 0, crept = 0;
    for (let n = 0; n < 400 || !crept && n < 1500; n++) { // (usually within ten seconds, now and then most of a minute)
      a = Math.floor(n / 100) * 1.7; const was = dream.folk.map(f => [f, f.x, f.y, lineOfSight(px, py, f.x, f.y) && wrongInView(f.x, f.y, near(f.x, f.y, px, py))]); frames(0.1, 0.05);
      for (const [f, x, y, see] of was) { if (see) looked++; if (dream.folk.includes(f) && (f.x !== x || f.y !== y)) see ? moved++ : crept++; }
    }
    const face = dream.folk.every(f => { const ex = rel(px - f.x), ey = rel(py - f.y), d = Math.hypot(ex, ey); return f.facing[0] * ex / d + f.facing[1] * ey / d > 0.99; }), f = dream.folk[0];
    px = f.x + 0.2; py = f.y; a = Math.PI; const say_ = promptText(); interact(); const said = msgText; devFree(); return { moved, looked: looked > 50, crept: crept > 0, face, say_, said, awake: dream, cars: cars.length > 100 };
  });
  assert.deepEqual(r, { moved: 0, looked: true, crept: true, face: true, say_: 'E: talk', said: '"Morning."', awake: null, cars: true });
});
test('an ordinary night is still an ordinary night, and the gym and the respray never go bad', async () => {
  const r = await city(() => {
    const rnd = Math.random, out = []; bed('home_studio', false); Math.random = () => 0.5; sleep = { t: 0, home: true }; frames(5.2); out.push(dream, Math.floor(tod), dayNum, badSleep.night, wrong.woke);
    bed('home_studio', false); wrongWake(); wrong.level = 100; let n = 0; Math.random = () => (n++, 0); sleep = { t: 1.4, workout: { t: 0 } }; try { stepSleep(0.2); } catch {} out.push(dream); sleep = null; fade = 0; Math.random = rnd; return out;
  });
  assert.deepEqual(r, [null, 7, 31, null, false, null]);
});

test('doors: never the room it should be, always the same one, and some with a bed', async () => {
  const r = await city(() => {
    bed('home_studio'); const out = [], words = Object.keys(ROOM_FOR); for (let k = 0; k < 200; k++) { const sh = { word: words[k % words.length], kind: 0 }; dream.seed = k + 1; const got = dreamRoom(sh); out.push([ROOM_FOR[sh.word] !== got, got === dreamRoom(sh), !!ROOM_DEFS[got], DREAM_BEDS.includes(got)]); }
    devFree(); return out;
  });
  assert.ok(r.every(e => e[0] && e[1] && e[2])); const beds = r.filter(e => e[3]).length; assert.ok(beds > 20 && beds < 80, `${beds}`);
});

// ---- the street in the backrooms
const homeStreet = async (id, dist, level) => city(([id, dist, level]) => {
  bed(id, false, dist); devFree(); if (level != null) { wrongWake(); wrong.level = level; wrong.visit = dayNum; } px = BACKROOMS_SEAM.x - 0.3; py = BACKROOMS_SEAM.y; a = 0; enterBackrooms(); return !!room.street;
}, [id, dist, level]);
test('the painted street: from wrongness 60, if you have a home on one', async () => {
  assert.deepEqual([await homeStreet('home_studio', 'midtown', null), await homeStreet('home_studio', 'midtown', 59), await homeStreet('home_studio', 'midtown', 60), await homeStreet(null, 'midtown', 90), await homeStreet('home_island', 'midtown', 90)], [false, false, true, false, false]);
});
for (const [id, dist] of [['home_studio', 'midtown'], ['home_loft', 'industrial'], ['home_belle', 'belle'], ['home_studio', 'chinatown'], ['home_studio', 'brownstones']]) test(`the painted street, ${dist}: your street in order, your door opposite the gap, and it's painted on`, async () => {
  assert.equal(await homeStreet(id, dist, 80), true);
  const r = await city(() => {
    const st = room.street, H = owned.homes[0], out = {}; out.grid = [room.H, room.grid.length, room.grid.every(q => q.length === room.W), BACKROOMS.length, ROOM_DEFS.backrooms.grid === BACKROOMS];
    out.mine = [st.own.filter(c => c.home).length, st.own[st.mine].i === H.cell, st.own[st.mine].door, st.x1 - (st.mine + 0.5) * 4];
    // walked up the gap from the room behind it, on foot, to the wall
    const seen = new Set(), q = [[Math.floor(BACKROOMS_ENTRY), BACKROOMS.length - 2]]; while (q.length) { const [x, y] = q.pop(), k = x + ',' + y; if (seen.has(k) || roomAt(x, y) !== '.') continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
    out.reach = seen.has(`26,${st.y1 - 1}`); px = 26; py = st.y0 - 2; a = Math.PI / 2; K.KeyW = 1; frames(9); K.KeyW = 0; out.at = [st.y1 - py < 0.6, promptText()]; interact(); out.says = msgText; out.still = room.kind;
    // the shops, left to right, are the ones you'd see standing in the street
    const [kx, ky] = homeKerb(H.cell % N, Math.floor(H.cell / N)), ang = Math.atan2(rel(Math.floor(H.cell / N) + 0.5 - ky), rel(H.cell % N + 0.5 - kx)); out.order = st.own.every((c, k) => { const s = (k - st.mine) * 1; return SHOP[idx(Math.floor(kx + Math.cos(ang) * 1.5 - Math.sin(ang) * s), Math.floor(ky + Math.sin(ang) * 1.5 + Math.cos(ang) * s))] === (c.sh || SHOP[c.i]); });
    out.across = st.over.every((c, k) => { const s = k - st.mine; const i = idx(Math.floor(kx - Math.cos(ang) * 1.5 - Math.sin(ang) * s), Math.floor(ky - Math.sin(ang) * 1.5 + Math.cos(ang) * s)); return i === c.i; });
    for (const v of [[26, 76, 0], [26, 80, -Math.PI / 2], [26, 76, Math.PI], [26, 74, 1.2]]) { [px, py, a] = v; render(0); } out.shop = backshopWalk(26, 76); px = BACKROOMS_ENTRY; py = BACKROOMS.length - 1.6; a = Math.PI / 2; K.KeyW = 1; frames(2); K.KeyW = 0; out.out = mode; return out;
  });
  assert.deepEqual(r.grid, [82, 82, true, 73, true]); assert.deepEqual(r.mine, [1, true, true, 26]);
  assert.deepEqual([r.reach, r.at, r.says, r.still, r.order, r.across, r.out], [true, [true, 'E: enter your apartment'], 'It\'s painted on.', 'backrooms', true, true, 'walk']);
});
