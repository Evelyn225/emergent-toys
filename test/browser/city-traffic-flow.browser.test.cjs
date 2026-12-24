'use strict';
// How busy the streets round you are kept (city/traffic-flow.js), cars getting out of a ring of each other's way, and
// drivers pulling over for you (yieldsToYou in city/traffic.js), in the real, laid out city.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');
let browser; test.before(async () => browser = await chromium.launch()); test.after(async () => browser?.close());
async function fixture(run) {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
  try { await p.addInitScript(() => requestAnimationFrame = () => 0); await p.goto(pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href);
    await p.evaluate(() => { resize(); paused = false; mode = 'walk'; room = me = null; tod = 13; weather = 'clear'; storm = snow = 0; let s = 17; Math.random = () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296); evTimer = 1e9;
      window.go = secs => { for (let k = 0; k < secs * 12; k++) { T += 1 / 12; stepTraffic(1 / 12, T); stepTrafficFlow(1 / 12); } };
      window.within = r => cars.filter(c => trafficPlain(c) && near(c.x, c.y, px, py) < r).length;
      window.spot = place => { for (;;) { const l = randomLane(); if (districtAt(l.x, l.y) === place) return [l.x + .9, l.y + .9]; } }; });
    await run(p); assert.deepEqual(errors, []); } finally { await p.close(); }
}
test('stand still in midtown and it stays busy, and moving; the same cars, not more of them', () => fixture(async p => {
  const r = await p.evaluate(() => { const n = cars.length; [px, py] = spot('midtown'); go(1); const first = within(40); go(150); const c = cars.filter(c => trafficPlain(c) && simulated(c.x, c.y, 40)); return { first, later: within(40), moving: c.filter(c => c.v > .3).length / c.length, jam: Math.max(...c.map(c => c.jamT || 0)), same: cars.length === n, want: TRAFFIC.want }; });
  assert.ok(r.first > 35 && r.later > 35 && r.later > r.first * .6, JSON.stringify(r)); assert.ok(r.moving > .35 && r.jam < 60, JSON.stringify(r)); assert.ok(r.same && r.want > 60);
}));
test('nobody appears or vanishes in front of you', () => fixture(async p => {
  const r = await p.evaluate(() => { [px, py] = spot('downtown'); go(1); const bad = []; let moved = 0; for (let k = 0; k < 60 * 12; k++) { T += 1 / 12; stepTraffic(1 / 12, T); const was = cars.map(c => [c, c.x, c.y]); stepTrafficFlow(1 / 12); for (const [c, x, y] of was) if (c.x !== x || c.y !== y) { moved++; if (trafficSeen(x, y) || trafficSeen(c.x, c.y)) bad.push([x, y, c.x, c.y]); } } return { bad, moved }; });
  assert.deepEqual(r.bad, []); assert.ok(r.moved > 5);
}));
test('quieter at night, in a storm and by the docks; a car that\'s somebody\'s business is left where it is', () => fixture(async p => {
  const r = await p.evaluate(() => { const at = place => { [px, py] = spot(place); TRAFFIC.t = 0; stepTrafficFlow(.1); return TRAFFIC.want; }; const most = TRAFFIC.most; TRAFFIC.most = 1e9; [px, py] = spot('midtown'); const wants = h => { tod = h; TRAFFIC.t = 0; stepTrafficFlow(.1); return TRAFFIC.want; };
    const hours = [8, 13, 21, 4].map(wants); tod = 13; storm = 1; TRAFFIC.t = 0; stepTrafficFlow(.1); const wet = TRAFFIC.want; storm = 0; TRAFFIC.most = most;
    const yours = cars.filter(trafficPlain).slice(0, 7); ['owned', 'mine', 'parked', 'patrol', 'dest', 'hail', 'netId'].forEach((k, i) => yours[i][k] = k === 'dest' ? [1, 1] : true); const was = yours.map(c => [c.x, c.y].join()); const all = yours.some(trafficPlain);
    for (const pl of ['downtown', 'industrial', 'midtown']) { [px, py] = spot(pl); TRAFFIC.t = 0; stepTrafficFlow(.1); } return { hours, wet, all, still: yours.every((c, i) => [c.x, c.y].join() === was[i]) }; });
  const [rush, noon, late, dead] = r.hours; assert.ok(rush > noon && noon > late && late > dead * 2 && dead > 0 && r.wet < noon, JSON.stringify(r)); assert.ok(!r.all && r.still);
}));
test('four cars in a ring sort themselves out', () => fixture(async p => {
  const r = await p.evaluate(() => { const [a_, b, c, d] = cars, ring = [a_, b, c, d]; ring.forEach((o, k) => { o.v = 0; o.parked = false; o.blk = ring[(k + 1) % 4]; }); const goes = ring.filter(trafficRing).map(o => o.id); c.parked = true; return { goes, low: Math.min(...ring.map(o => o.id)), parked: ring.some(trafficRing) }; });
  assert.deepEqual(r, { goes: [r.low], low: r.low, parked: false });
}));
test('drivers get over for you when you come up fast, lean on the horn or come at them head on; not when you\'re just behind', () => fixture(async p => {
  const r = await p.evaluate(() => {
    let l; do l = randomLane(); while (!l.hy || mod(l.y, 8) < 2.4 || mod(l.y, 8) > 3 && l.hy > 0 || l.hy < 0 || !vseg(Math.floor(l.x / 8), Math.floor(l.y / 8) + 1));
    const ride = (id, back, v, { horn = false, oncoming = false } = {}) => {
      const [c, you] = [cars.find(c => c.kind === 'car'), cars.filter(c => c.kind === 'car')[1]], all = cars.splice(0); cars.push(c, you); c.id = id; people.length = 0;
      Object.assign(c, l, { ex: l.x, ey: l.y, v: 1, cruise: 1, off: 0, dest: null, yieldT: 0, type: 'sedan' }); plan(c); const s = oncoming ? -1 : 1;
      Object.assign(you, { x: l.x, y: l.y - back * s, ex: l.x, ey: l.y - back * s, hx: 0, hy: s, travelA: Math.PI / 2 * s, v, horn, player: true }); me = you; mode = 'drive'; [px, py] = [you.x, you.y];
      let off = 0, slow = 9; for (let k = 0; k < 24; k++) { T += .05; you.y += v * s * .05; you.ey = you.y; if ((c.y - you.y) * s < .2) break; stepTraffic(.05, T); off = Math.max(off, c.off); slow = Math.min(slow, c.v); }
      me = null; mode = 'walk'; delete you.player; cars.splice(0); cars.push(...all); return [off > .25, slow > .2];
    };
    const ids = Array.from({ length: 200 }, (_, k) => k), keen = ids.find(k => hash(k, 7, 2101) < .85), not = ids.find(k => hash(k, 7, 2101) >= .85);
    return { fast: ride(keen, 3, 2.6), behind: ride(keen, 1.5, 1), asleep: ride(not, 3, 2.6), horn: ride(not, 1.5, 1, { horn: true }), head: ride(keen, 5, 1.4, { oncoming: true }) };
  });
  assert.deepEqual([r.fast, r.behind[0], r.asleep[0], r.horn[0], r.head[0]], [[true, true], false, false, true, true], JSON.stringify(r));
}));
test('a light changing on a car that\'s already in the junction doesn\'t stop it there, and hardly anyone gets stuck in one', () => fixture(async p => {
  const r = await p.evaluate(() => { [px, py] = spot('midtown'); go(1); const was = new Map(); let red = 0, sat = 0, all = 0;
    for (let k = 0; k < 90 * 12; k++) { T += 1 / 12; stepTraffic(1 / 12, T); stepTrafficFlow(1 / 12);
      for (const c of cars) { if (!trafficPlain(c) || !simulated(c.x, c.y, 50)) continue; all++; const still = c.v < .05 && ROAD[idx(Math.floor(c.x), Math.floor(c.y))] === 3; if (still) { sat++; if (!was.get(c) && !c.blk && c.nh[0] === c.hx && c.nh[1] === c.hy && !people.some(m => !m.hidden && near(m.x, m.y, c.ex, c.ey) < 1)) { // (one waiting to turn, or for somebody crossing, is meant to wait there)
          const vert = c.hx === 0; if (light(vert ? c.x - mod(c.x, 8) : c.B, vert ? c.B : c.y - mod(c.y, 8), vert, T) === 'R') red++; } } was.set(c, still); } }
    return { red, share: sat / all }; });
  assert.ok(r.red <= 3 && r.share < .06, JSON.stringify(r));
}));
