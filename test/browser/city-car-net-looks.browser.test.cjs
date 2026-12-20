'use strict';
// Other players see your garage looks (car-tuning.js, net.js): the stripes, wheels, tint and neon go out with your car
// while you drive it and in the parked list once you leave it, are checked on the way in (net-core.js), and the
// stand-in in their traffic is drawn with them.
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
      c.look = { stripe: ORANGE, rims: 'chrome', tint: 1, glow: GREEN };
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
      net.on = false; net.peers.clear();
      return out;
    });
    const want = await page.evaluate(() => ({ stripe: ORANGE, rims: 'chrome', tint: 1, glow: GREEN }));
    assert.deepEqual(r.driving, want, 'in the tick while you drive it');
    assert.deepEqual(r.parkedSent, want, 'in the parked list once you leave it');
    assert.deepEqual(r.standIn, { look: want, remote: true, body: true }, 'their stand-in has them');
    assert.ok(r.orange >= 4 && r.lost === 0, `orange stripes drawn on it: ${r.orange} cells turn orange, ${r.lost} stop being`);
    assert.ok(r.glow && r.chrome, JSON.stringify({ glow: r.glow, chrome: r.chrome }));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
