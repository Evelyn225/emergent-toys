'use strict';
// Other players see your garage looks (car-tuning.js, net.js): the stripes, wheels, tint, neon and body kit go out with your car
// while you drive it and in the parked list once you leave it, are checked on the way in (net-core.js), and the
// stand-in in their traffic is drawn with them. The same for what's broken on it (damage.js's netWounds): mirrors
// snapped off, a bumper hanging or gone, bare hubs, a holed radiator, flat tyres.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('net: your car\'s looks reach other players, driving and parked, and are drawn on their stand-in', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; cars.length = 0;
      const d = doors.find(o => o.sh.word === 'AUTO REPAIR');
      const c = spawnOwnedCar('car_sedan', d.x - d.nx * 0.5, d.y - d.ny * 0.5, 1, 0, true);
      c.look = { stripe: ORANGE, rims: 'chrome', tint: 1, glow: GREEN, kit: 'race' };
      me = c; c.player = true; mode = 'drive'; px = c.x; py = c.y; a = 0;
      // what goes out: in the tick while driving it, then in the parked list (as it would arrive, through JSON)
      const sent = [], wire = o => JSON.parse(JSON.stringify(o));
      Object.assign(net, { tx: { send: (type, data) => sent.push([type, wire(data)]) }, selfId: 'me', carN: 0, mine: new Set(), cars: new Map(), taken: new Map(), balls: new Map(), ballGone: new Map() }); // (what joining a room sets up: net.js)
      netSendTick(10);
      const tick = sent.find(s => s[0] === 'tick')?.[1], out = { driving: netCheckTick(tick)?.veh?.look };
      me = null; c.player = false; c.parked = true; mode = 'walk'; sent.length = 0;
      NET_FEATURES.cars = true; net.on = true; netSendParked();
      const list = sent.find(s => s[0] === 'parked')?.[1];
      out.parkedSent = list?.[0]?.look;
      // their side: the parked car as a stand-in in the traffic, with the looks
      cars.length = 0;
      net.peers.set('peer', { id: 'peer', name: 'Them', hello: { look: netCheckLook({}) }, snaps: [], stale: true, parked: netCheckParked(list) });
      netSyncCars(performance.now() / 1000);
      const s = [...net.cars.values()][0];
      out.standIn = s && { look: s.look, remote: s.remote, body: s.body === c.body };
      // drawn on it: orange stripes, chrome wheels, the neon at night; and none of it without the looks
      tod = 23; night = 1; px = s.x - 0.45; py = s.y - 0.3; a = Math.atan2(s.y - py, s.x - px); pitch = -0.3;
      const orange = () => { render(0); render(0); return Array.from(BG, (b, i) => b >> 4 === ORANGE || COL[i] >> 4 === ORANGE); };
      const withLooks = orange();
      carGlowReset(); carGlowAdd(s, s.x - px, s.y - py, 1, 0); out.glow = carGlowAt(s.x, s.y)?.[1] === GREEN;
      out.chrome = rimFor(s, 'car') === RIMS.chrome;
      const keep = s.look; s.look = undefined; const plain = orange(); s.look = keep;
      out.orange = withLooks.filter((o, i) => o && !plain[i]).length; out.lost = plain.filter((o, i) => o && !withLooks[i]).length; // (the cells the stripes turn orange)
      s.look = { ...keep, kit: undefined }; render(0); const noKit = BG.join(); s.look = keep; render(0); out.kit = BG.join() !== noKit; // (the race kit on it)
      net.on = false; net.peers.clear();
      return out;
    });
    const want = await page.evaluate(() => ({ stripe: ORANGE, rims: 'chrome', tint: 1, glow: GREEN, kit: 'race' }));
    assert.deepEqual(r.driving, want, 'in the tick while you drive it');
    assert.deepEqual(r.parkedSent, want, 'in the parked list once you leave it');
    assert.deepEqual(r.standIn, { look: want, remote: true, body: true }, 'their stand-in has them');
    assert.ok(r.orange >= 4 && r.lost === 0, `orange stripes drawn on it: ${r.orange} cells turn orange, ${r.lost} stop being`);
    assert.ok(r.glow && r.chrome && r.kit, JSON.stringify({ glow: r.glow, chrome: r.chrome, kit: r.kit }));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('net: what\'s broken on your car reaches other players and is drawn on their stand-in', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; cars.length = 0; tod = 13; night = 0;
      const d = doors.find(o => o.sh.word === 'AUTO REPAIR');
      const c = spawnOwnedCar('car_sedan', d.x - d.nx * 0.5, d.y - d.ny * 0.5, 1, 0, true);
      me = c; c.player = true; mode = 'drive'; px = c.x; py = c.y; a = 0;
      const sent = [], wire = o => JSON.parse(JSON.stringify(o));
      Object.assign(net, { tx: { send: (type, data) => sent.push([type, wire(data)]) }, selfId: 'me', carN: 0, mine: new Set(), cars: new Map(), taken: new Map(), balls: new Map(), ballGone: new Map() });
      netSendTick(10);
      const out = { healthy: sent.find(s => s[0] === 'tick')[1].veh.hurt };
      Object.assign(carWounds(c), { mirrors: 1, hang: 2, bumpers: 1, hubs: 5, radiator: true });
      carTyres(c).flat[2] = 1; c.tyres.flat[3] = 0.33;
      sent.length = 0; netSendTick(11);
      const hurt = netCheckTick(sent.find(s => s[0] === 'tick')[1])?.veh?.hurt;
      out.driving = hurt && { ...hurt.wounds, flat: hurt.tyres.flat };
      me = null; c.player = false; c.parked = true; mode = 'walk'; sent.length = 0;
      NET_FEATURES.cars = true; net.on = true; netSendParked();
      const list = sent.find(s => s[0] === 'parked')?.[1];
      // junk is cut down to what can be: bits masked, tyres 0 to 1
      const junk = netCheckWounds({ m: 255, h: -1, u: 'x', r: 2, f: [5, -3, 'a'] });
      out.junk = { m: junk.wounds.mirrors, h: junk.wounds.hang, u: junk.wounds.hubs, r: junk.wounds.radiator, f: junk.tyres.flat };
      out.none = netCheckWounds(undefined) === undefined && netCheckWounds('x') === undefined;
      cars.length = 0;
      net.peers.set('peer', { id: 'peer', name: 'Them', hello: { look: netCheckLook({}) }, snaps: [], stale: true, parked: netCheckParked(list) });
      netSyncCars(performance.now() / 1000);
      const s = [...net.cars.values()][0];
      out.standIn = s && { ...s.wounds, flat: s.tyres.flat, remote: s.remote };
      // their game leaves it as sent: no leak, no bumper torn off by their clock
      s.v = 2; for (let i = 0; i < 200; i++) stepWounds(0.05); s.v = 0;
      out.after = { hang: s.wounds.hang, flat: s.tyres.flat[3] };
      // drawn: the stand-in looks different broken than whole (the hanging bumper, the bare hubs, the flat)
      px = s.x + 0.55; py = s.y - 0.35; a = Math.atan2(s.y - py, s.x - px); pitch = -0.3;
      const shot = () => { render(0); render(0); return Array.from(BG, (b, i) => b * 256 + COL[i]); };
      const broken = shot(); const W = s.wounds, T = s.tyres; s.wounds = null; s.tyres = null;
      const whole = shot(); s.wounds = W; s.tyres = T;
      out.changed = broken.filter((v, i) => v !== whole[i]).length;
      // smoking (its damage goes out with it too): it leaks oil on your road like any car (damage.js stepOil)
      OIL.length = 0; s.dmg = DMG_SMOKE + 10; s.v = 0; px = s.x + 0.5; py = s.y; for (let i = 0; i < 90; i++) stepOil(1 / 30);
      out.oil = OIL.length > 0 && oilAt(s.x + Math.cos(carYaw(s)) * 0.08, s.y + Math.sin(carYaw(s)) * 0.08) > 0;
      net.on = false; net.peers.clear();
      return out;
    });
    assert.equal(r.healthy, undefined, 'nothing sent for a car with nothing wrong');
    const want = { front: 0, radiator: true, toe: 0, mirrors: 1, hang: 2, bumpers: 1, hubs: 5, drag: 0 };
    assert.deepEqual(r.driving, { ...want, flat: [0, 0, 1, 0.35] }, 'in the tick while you drive it');
    assert.deepEqual(r.standIn, { ...want, flat: [0, 0, 1, 0.35], remote: true }, 'on their stand-in, from the parked list');
    assert.deepEqual(r.junk, { m: 3, h: 3, u: 0, r: false, f: [1, 0, 0, 0] });
    assert.equal(r.none, true, 'nothing for nothing');
    assert.deepEqual(r.after, { hang: 2, flat: 0.35 }, 'left as sent');
    assert.ok(r.changed >= 6, `drawn broken: ${r.changed} cells differ from the whole car`);
    assert.equal(r.oil, true, 'a smoking stand-in leaks oil where you can drive through it');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('net: your slides and burnouts go out with your car; their stand-in smokes and lays rubber in your game', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; cars.length = 0; tod = 13; rain = wet = 0;
      const l = randomLane(0), c = spawnOwnedCar('car_sedan', l.x, l.y, l.hx, l.hy, true);
      me = c; c.player = true; mode = 'drive'; px = c.x; py = c.y; a = Math.atan2(l.hy, l.hx);
      const sent = [], wire = o => JSON.parse(JSON.stringify(o));
      Object.assign(net, { tx: { send: (type, data) => sent.push([type, wire(data)]) }, selfId: 'me', carN: 0, mine: new Set(), cars: new Map(), taken: new Map(), balls: new Map(), ballGone: new Map(), peers: new Map() });
      const sk = () => { sent.length = 0; netSendTick(10); return netCheckTick(sent.find(s => s[0] === 'tick')[1])?.veh?.sk; };
      const out = {};
      c.v = 1.5; c.slide = 0; out.grip = sk();
      c.slide = 0.2; out.slide = sk();
      c.slide = 0; c.v = 0; c.burn = true; out.burn = sk(); c.burn = false;
      out.junk = netCheckTick({ ...sent.find(s => s[0] === 'tick')[1], veh: { ...sent.find(s => s[0] === 'tick')[1].veh, sk: 7 } }).veh.sk;
      // their car, sliding past you
      me = null; c.player = false; mode = 'walk'; cars.length = 0;
      NET_FEATURES.cars = true; net.on = true;
      const them = { id: 'them', name: 'Robin', hello: { look: netCheckLook({}) }, snaps: [], stale: false };
      net.peers.set('them', them);
      let tt = 1;
      const at = (x, y, s) => { them.snaps = []; them.off = undefined; netPushSnap(them, netCheckTick({ t: tt++, x, y, z: 0, a: 0, mode: 'drive', rk: 'out', pose: 'stand', held: '', stars: 0, veh: { id: 'them:1', kind: 'car', type: 'car', body: 2, v: 1.5, sk: s } }), netNow() + 1); };
      px = l.x; py = l.y - 0.5;
      tireMarks.length = 0; haze.length = 0;
      for (let k = 0; k < 20; k++) { at(l.x + k * 0.05, l.y, 1); netSyncCars(netNow()); T += 0.07; stepCarSurfaces(0.07); }
      const s = [...net.cars.values()][0];
      out.standIn = s && { sk: s.sk, remote: s.remote };
      out.marks = tireMarks.length; out.smoke = haze.filter(h => h.kind === 'tyre').length;
      tireMarks.length = 0; haze.length = 0;
      for (let k = 20; k < 40; k++) { at(l.x + k * 0.05, l.y, 0); netSyncCars(netNow()); T += 0.07; stepCarSurfaces(0.07); }
      out.gripMarks = tireMarks.length; out.gripSmoke = haze.filter(h => h.kind === 'tyre').length;
      net.on = false; net.peers.clear();
      return out;
    });
    assert.deepEqual([r.grip, r.slide, r.burn, r.junk], [0, 1, 2, 0]);
    assert.deepEqual(r.standIn, { sk: 1, remote: true });
    assert.ok(r.marks > 10, `rubber on the road: ${r.marks}`);
    assert.ok(r.smoke > 3, `smoke off the tyres: ${r.smoke}`);
    assert.deepEqual([r.gripMarks, r.gripSmoke], [0, 0], 'gripping: nothing');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
