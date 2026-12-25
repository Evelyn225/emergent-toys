const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser; test.before(async () => { browser = await chromium.launch(); }); test.after(() => browser?.close());

async function fixture(run) {
  const p = await browser.newPage({ viewport: { width: 1100, height: 700 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
  try {
    await p.addInitScript(() => { requestAnimationFrame = () => 0; HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); });
    await p.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
    await p.evaluate(() => {
      paused = false; mode = 'walk'; room = me = freecam = null; body.z = body.vz = body.mx = body.my = 0; T = 26; tod = 13; weather = 'clear'; env(0); render(0); money = 5e5;
      buyProperty('home_belle', ...citySourcePoint(41, 73)); const h = owned.homes.at(-1);
      enterRoom('bellehome', { cell: [h.cell % N, Math.floor(h.cell / N)], ret: [100, 100, 0] }, ROOM_DEFS.bellehome.entry); render(0);
      // where you are, in the room's metres, whichever side you're on
      window.balconyAt = () => mode === 'room' ? [px, py] : [19 + (px - room.balconyWorld.x0) * 10, 10 + (py - room.balconyWorld.y) * 10];
      window.balconyStand = (x, y, angle) => { if (mode === 'roof') leaveHomeBalcony(); px = x; py = y; a = angle; pitch = 0; stepHomeBalcony(); };
      window.balconyShot = () => { render(0); return { CH: CH.slice(), BG: BG.slice() }; };
    });
    await run(p); assert.deepEqual(errors, []);
  } finally { await p.close(); }
}

test('stepping out onto the balcony and back in changes nothing on the screen, day or night', () => fixture(async p => {
  const r = await p.evaluate(() => {
    const out = [];
    for (const hour of [13, 22]) for (const angle of [0, .6, -.7, Math.PI, 2.6]) {
      tod = hour; env(0);
      balconyStand(18.999, 12.4, angle); const inside = mode, A = balconyShot(); balconyStand(19.001, 12.4, angle); const outside = mode, B = balconyShot();
      let differ = 0; for (let i = 0; i < cols * rows; i++) if (A.BG[i] !== B.BG[i]) differ++;
      out.push({ hour, angle, inside, outside, share: differ / (cols * rows) });
    }
    return out;
  });
  for (const q of r) { assert.deepEqual([q.inside, q.outside], ['room', 'roof']); assert.ok(q.share < .06, JSON.stringify(q)); }
}));

test('you walk through the doorway both ways without being moved, and only through the doorway', () => fixture(async p => {
  const r = await p.evaluate(() => {
    const modes = []; let jump = 0; balconyStand(17.5, 12.5, 0);
    for (let i = 0; i < 80; i++) {
      const was = balconyAt(), way = i < 40 ? .07 : -.07; move(way * (mode === 'room' ? 1 : .1), 0); const now = balconyAt();
      jump = Math.max(jump, Math.abs(now[0] - was[0] - way), Math.abs(now[1] - was[1])); if (modes.at(-1) !== mode) modes.push(mode);
    }
    balconyStand(21, 8, Math.PI); for (let i = 0; i < 60; i++) move(-.007, 0); // (at the wall beside it)
    return { modes, jump, wall: [mode, balconyAt()[0]] };
  });
  assert.deepEqual(r.modes, ['room', 'roof', 'room']); assert.ok(r.jump < .003, `moved by ${r.jump}`);
  assert.equal(r.wall[0], 'roof'); assert.ok(r.wall[1] > 19.1);
}));

test('the room shows through the doorway from outside, the real city from inside, and only in the doorway', () => fixture(async p => {
  const r = await p.evaluate(() => {
    const through = homeBalconyViewThrough, look = (x, y, angle) => {
      balconyStand(x, y, angle); const A = balconyShot(), was = [px, py, a, mode, roofH, eye, room.props.length].join(); homeBalconyViewThrough = () => {}; const B = balconyShot(); homeBalconyViewThrough = through; render(0);
      const cells = []; for (let i = 0; i < cols * rows; i++) if (A.BG[i] !== B.BG[i] || A.CH[i] !== B.CH[i]) cells.push(i);
      return { changed: cells.length, dark: cells.filter(i => A.BG[i] >> 4 === BRICK && (A.BG[i] & 15) < 1).length, xs: cells.length ? [Math.min(...cells.map(i => i % cols)), Math.max(...cells.map(i => i % cols))] : [], cols, same: was === [px, py, a, mode, roofH, eye, room.props.length].join() };
    };
    const inward = look(22.5, 12.5, Math.PI), outward = look(14, 12.5, 0), away = look(14, 12.5, Math.PI);
    return { inward, outward, away, put: CITY.cell(5, 5) === map[idx(5, 5)] };
  });
  for (const k of ['inward', 'outward']) { assert.ok(r[k].changed > 200, `${k} ${JSON.stringify(r[k])}`); assert.ok(r[k].xs[0] > 0 && r[k].xs[1] < r[k].cols - 1, 'it stays within the doorway'); assert.ok(r[k].same, 'and leaves you as you were'); }
  assert.ok(r.inward.dark < r.inward.changed * .2, 'no black hole where the room is'); assert.equal(r.away.changed, 0); assert.ok(r.put);
}));

test("a friend's balcony holds you, and one that's locked stays shut: neither is out in your city", () => fixture(async p => {
  const r = await p.evaluate(() => {
    const h = owned.homes.at(-1), cell = [h.cell % N, Math.floor(h.cell / N)], cell0 = CITY.cell, out = [];
    owned.homes.length = 0;
    for (const extra of [{}, { extra: {} }]) {
      enterRoom('bellehome', { guestHome: JSON.parse(JSON.stringify(h)), cell, ret: [100, 100, 0], ...extra }, ROOM_DEFS.bellehome.entry);
      if (extra.extra) room.def = { ...room.def, block: x => x > 19.05 };
      px = 17.5; py = 12.5; a = 0; pitch = 0; render(0); const calls = CITY.wall; let city = 0; CITY.wall = (...q) => { city++; return calls(...q); }; render(0); CITY.wall = calls;
      for (let i = 0; i < 60; i++) { move(.06, 0); stepRoof(); }
      out.push([mode, px > 20, city]);
    }
    return out;
  });
  assert.deepEqual(r, [['room', true, 0], ['room', false, 0]]);
}));
