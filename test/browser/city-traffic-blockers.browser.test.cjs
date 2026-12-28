'use strict';
// Traffic getting round things sat in its lane (traffic.js passOff / BLOCKED): your car stopped in the road, you on foot
// standing in it. Not you waiting at a red light: that's a queue.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, firefox } = require('playwright');

const PAGE = pathToFileURL(path.resolve(__dirname, '../../ascii-city.html')).href;
let browser;
test.before(async () => { browser = await (process.env.CITY_TEST_BROWSER === 'firefox' ? firefox : chromium).launch(); });
test.after(async () => { await browser?.close(); });

async function withPage(fn) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(PAGE);
    await page.evaluate(() => { paused = true; tod = 13; env(0); });
    return await fn(page);
  } finally {
    await page.close();
    assert.deepEqual(errors, []);
  }
}

// an ordinary car mid-block on a straight with a clear road round it; the blocker `ahead` cells in front of it
// (well back from the lights ahead, so a red one doesn't hold it up: what it does there has a test of its own)
// (blocker: 'car' your car stopped there, 'walk' you standing there). `red`: the light it's coming up to stays red
const SETUP = ({ blocker, ahead, red }) => {
  const past = c => (m => c.hx + c.hy > 0 ? m - 2 : 8 - m)(mod(c.hx ? c.x : c.y, 8)); // (how far out of the last junction: it won't turn round right by one)
  const ok = c => !c.parked && !c.ev && !c.pursuit && !c.patrol && c.kind === 'car' && !c.rush && c.left > 5.3 && past(c) > 0.4 && ROAD[idx(Math.floor(c.x), Math.floor(c.y))] !== 3;
  const nodeOf = c => [c.hx === 0 ? c.x - mod(c.x, 8) : c.B, c.hx === 0 ? c.B : c.y - mod(c.y, 8)];
  const c = cars.find(o => ok(o) && (!red || signalled(...nodeOf(o))));
  // nobody else within 6 cells, its lane or the oncoming one
  for (const o of cars) if (o !== c && Math.hypot(rel(o.x - c.x), rel(o.y - c.y)) < 6) { o.x = worldCoord(o.x + 40); o.ex = o.x; }
  c.off = 0; c.v = 0.6; laneSpot(c);
  const vert = c.hx === 0, dir = c.hx + c.hy, along = vert ? c.y : c.x, line = worldCoord(((dir > 0 ? c.B : c.B + 2) - along) * dir);
  const d = red ? line - 0.4 : ahead, bx = worldCoord(c.x + c.hx * d), by = worldCoord(c.y + c.hy * d);
  if (red) { const nx = vert ? c.x - mod(c.x, 8) : c.B, ny = vert ? c.B : c.y - mod(c.y, 8); while (!(light(nx, ny, vert, T) === 'R' && light(nx, ny, vert, T + 7) === 'R')) T += 0.25; }
  if (blocker === 'car') {
    const m = cars.find(o => o !== c && !o.parked && o.kind === 'car' && !o.ev && !o.patrol);
    m.player = true; me = m; mode = 'drive'; m.x = m.ex = bx; m.y = m.ey = by; m.hx = c.hx; m.hy = c.hy; m.v = 0; m.off = 0; m.laneYaw = null;
  } else { mode = 'walk'; me = null; }
  px = bx; py = by;
  window.__t = { c, bx, by };
};
const RUN = secs => {
  const { c, bx, by } = __t;
  let passed = false, touched = 0, out = 0;
  for (let k = 0; k < secs / 0.02; k++) {
    stepTraffic(0.02, T += 0.02);
    if (me) { me.x = me.ex = bx; me.y = me.ey = by; me.v = 0; px = bx; py = by; if (carContact(c, me)) touched++; }
    else if (carPersonOverlap(c, { x: px, y: py }, c.ex, c.ey, Math.cos(carYaw(c)), Math.sin(carYaw(c)))) touched++;
    out = Math.min(out, c.off);
    if (rel(c.x - bx) * c.hx + rel(c.y - by) * c.hy > 0.7) passed = true;
  }
  return { passed, touched, out };
};

for (const blocker of ['car', 'walk']) {
  test(`traffic comes up behind ${blocker === 'car' ? 'your car stopped' : 'you standing'} in the road, then pulls out round it`, async () => {
    await withPage(async page => {
      await page.evaluate(`(${SETUP})({ blocker: '${blocker}', ahead: 2 })`);
      const r = await page.evaluate(`(${RUN})(20)`);
      assert.ok(r.passed, `got by: ${JSON.stringify(r)}`);
      assert.equal(r.touched, 0, 'without touching');
      assert.ok(r.out < -0.15 && r.out > -0.6, `out round it, without going over into the oncoming lane: ${r.out}`);
    });
  });
}

test('waiting behind you at a red light, it waits: no pulling out round you', async () => {
  await withPage(async page => {
    await page.evaluate(`(${SETUP})({ blocker: 'car', red: true })`);
    const r = await page.evaluate(`(${RUN})(6)`);
    assert.equal(r.passed, false);
    assert.ok(r.out > -0.05, `stayed in its lane: ${r.out}`);
  });
});

test('a pickup queuing behind a van leaves room for the length of them both', async () => {
  await withPage(async page => {
    await page.evaluate(`(${SETUP})({ blocker: 'car', red: true })`);
    await page.evaluate(() => {
      const { c } = __t, f = cars.find(o => o !== c && o !== me && !o.parked && !o.ev && !o.patrol && o.kind === 'car' && !o.rush); c.type = 'van'; f.type = 'pickup';
      cars.length = 0; cars.push(c, me, f); // (the three of them)
      Object.assign(f, { hx: c.hx, hy: c.hy, off: 0, offV: 0, v: 0.6, B: c.B, nh: c.nh, left: c.left + 1.4, x: worldCoord(c.x - c.hx * 1.4), y: worldCoord(c.y - c.hy * 1.4) }); laneSpot(f); __t.f = f;
    });
    await page.evaluate(`(${RUN})(7.6)`); // (it eases up to the van: a second or so longer than stopping dead)
    const r = await page.evaluate(() => { const { c, f } = __t; return { gap: Math.hypot(rel(c.ex - f.ex), rel(c.ey - f.ey)) - carFootprint(c)[0] - carFootprint(f)[0], v: f.v }; });
    assert.ok(r.v < 0.1 && r.gap > 0.02 && r.gap < 0.2, JSON.stringify(r));
  });
});

// your car in its lane and a wreck beside it across the middle of the road: no way by. `boxed`: parked cars all along the other
// lane behind it too, so there's no room to turn round either
const BLOCKED_ROAD = ({ boxed, gap }) => {
  const { c, bx, by } = __t, sx = -c.hy * 0.8, sy = c.hx * 0.8; // (over in the oncoming lane)
  const keep = cars.filter(o => o === c || o === me || o.parked); cars.length = 0; cars.push(...keep); // (nobody else about to happen by)
  const park = (x, y) => { const w = addCar({ type: 'car', x: worldCoord(x), y: worldCoord(y), hx: -c.hx, hy: -c.hy, body: RED }); w.parked = true; w.ex = w.x; w.ey = w.y; return w; };
  park(bx + sx * 0.45, by + sy * 0.45); // (across the middle of the road, right by yours: no gap between)
  if (!gap) park(bx + sx, by + sy); // (and one past that: no gap on the far side either)
  if (boxed) for (let k = 0.6; k < 3; k += 0.6) park(bx + sx - c.hx * k, by + sy - c.hy * k);
};
const TURNS = secs => {
  const { c, bx, by } = __t, h = [c.hx, c.hy];
  let touched = 0, backed = false, turned = false;
  for (let k = 0; k < secs / 0.02; k++) {
    stepTraffic(0.02, T += 0.02);
    me.x = me.ex = bx; me.y = me.ey = by; me.v = 0; px = bx; py = by;
    if (cars.some(o => o !== c && !o.hidden && carContact(c, o, c.ex, c.ey, Math.cos(carYaw(c)), Math.sin(carYaw(c))))) touched++;
    if (c.v < -0.01) backed = true;
    if (c.hx === -h[0] && c.hy === -h[1] && !c.uturn) turned = true;
    const on = rel(c.x - bx) * h[0] + rel(c.y - by) * h[1]; if (on > 1 || on < -3 && turned) break; // (past it, or off back the way it came)
  }
  const away = -(rel(c.x - bx) * h[0] + rel(c.y - by) * h[1]);
  return { touched, backed, turned, away };
};

test('two abreast in the road, but a gap past the far one: it goes round the pair of them in one go', async () => {
  await withPage(async page => {
    await page.evaluate(`(${SETUP})({ blocker: 'car', ahead: 2.2 })`);
    await page.evaluate(`(${BLOCKED_ROAD})({ boxed: false, gap: true })`);
    const r = await page.evaluate(`(${TURNS})(40)`);
    assert.ok(!r.turned && r.away < -0.7, `got by: ${JSON.stringify(r)}`);
    assert.equal(r.touched, 0, 'without touching anything');
  });
});

test('backed up to turn round with somebody coming the other way: it stays put till they have gone, then turns', async () => {
  await withPage(async page => {
    await page.evaluate(`(${SETUP})({ blocker: 'car', ahead: 2.2 })`);
    await page.evaluate(`(${BLOCKED_ROAD})({ boxed: false })`);
    const r = await page.evaluate(() => {
      const { c, bx, by } = __t, h = [c.hx, c.hy], at = () => rel(c.x - bx) * h[0] + rel(c.y - by) * h[1], o = addCar({ type: 'car', x: c.x, y: c.y, hx: -h[0], hy: -h[1], body: RED });
      let back = null, crept = 0, turned = false, waited = 0; cars.splice(cars.indexOf(o), 1);
      for (let k = 0; k < 40 / 0.02 && !turned; k++) { // (long: the lights ahead can hold up its giving up)
        const coming = (c.v < 0 || back !== null) && waited < 3; // (o: turns up as it backs, held a bit up the road, on its way, till 3 s after)
        if (coming) { if (!cars.includes(o)) cars.push(o); o.x = o.ex = worldCoord(bx - h[1] * 0.8 + h[0] * 1.2); o.y = o.ey = worldCoord(by + h[0] * 0.8 + h[1] * 1.2); Object.assign(o, { v: 0.5, hx: -h[0], hy: -h[1], off: 0, psi: 0, steer: 0, stuckT: 0, backing: 0, uturn: null, turnWait: 0, turned: null }); } else if (cars.includes(o)) cars.splice(cars.indexOf(o), 1);
        const was = at(), v = c.v; stepTraffic(0.02, T += 0.02); me.x = me.ex = bx; me.y = me.ey = by; me.v = 0; px = bx; py = by;
        if (back !== null && !c.uturn) { waited += 0.02; if (c.hx === h[0] && c.hy === h[1]) crept = Math.max(crept, at() - back); } else if (back === null && v < 0 && c.v >= 0) back = at();
        if (c.hx === -h[0] && c.hy === -h[1] && !c.uturn) turned = true;
      }
      return { back, crept, turned, waited };
    });
    assert.ok(r.back !== null && r.turned && r.crept < 0.02 && r.waited >= 2.9 && r.waited < 5, JSON.stringify(r));
  });
});

test('nowhere to get by: it waits a few seconds, then turns round and goes back the way it came', async () => {
  await withPage(async page => {
    await page.evaluate(`(${SETUP})({ blocker: 'car', ahead: 2.2 })`);
    await page.evaluate(`(${BLOCKED_ROAD})({ boxed: false })`);
    const r = await page.evaluate(`(${TURNS})(40)`);
    assert.ok(r.backed, `backed up for room first: ${JSON.stringify(r)}`);
    assert.ok(r.turned, `turned round: ${JSON.stringify(r)}`);
    assert.ok(r.away > 1.5, `and drove off back the way it came: ${r.away}`);
    assert.equal(r.touched, 0, 'without touching anything');
  });
});

test('boxed in with no room to turn round either: it stays put, touching nothing', async () => {
  await withPage(async page => {
    await page.evaluate(`(${SETUP})({ blocker: 'car', ahead: 2.2 })`);
    await page.evaluate(`(${BLOCKED_ROAD})({ boxed: true })`);
    const r = await page.evaluate(`(${TURNS})(15)`);
    assert.equal(r.turned, false);
    assert.equal(r.backed, false, 'no backing up for nothing');
    assert.equal(r.touched, 0);
  });
});

test('a car parked in the lane: it drifts round from well back without stopping, steered across rather than slid, and back in after', async () => {
  const r = await withPage(page => page.evaluate(() => {
    const out = [], all = cars.filter(c => !c.parked && !c.ev && !c.patrol && c.kind === 'car' && c.left > 6 && ROAD[idx(Math.floor(c.x), Math.floor(c.y))] !== 3).slice(0, 8), keep = cars.slice();
    for (const people_ of people) people_.hidden = true;
    for (const c of all) {
      cars.length = 0; cars.push(c); c.off = 0; c.v = 1; c.offV = 0; laneSpot(c); mode = 'walk'; me = null; px = worldCoord(c.x + c.hy * 4); py = worldCoord(c.y - c.hx * 4);
      // (the light ahead has just gone green: it's about the parked car, not a red it would stop for this side of the finish)
      const jx = c.x + c.hx * c.left, jy = c.y + c.hy * c.left, green = () => light(worldCoord(jx - mod(jx, 8)), worldCoord(jy - mod(jy, 8)), c.hx === 0, T) === 'G';
      for (let k = 0; k < 400 && green(); k++) T += 0.05; for (let k = 0; k < 400 && !green(); k++) T += 0.05;
      const { hx, hy } = c, w = addCar({ kind: 'car', body: RED, x: worldCoord(c.x + hx * 3.6), y: worldCoord(c.y + hy * 3.6), hx, hy, parked: true });
      let start = null, slow = 9, jolt = 0, off = 0, v = 0, touched = 0, al = 9;
      for (let k = 0; k < 500 && al > -0.8; k++) {
        stepTraffic(0.02, T += 0.02); al = rel(w.ex - c.ex) * hx + rel(w.ey - c.ey) * hy;
        const lat = (c.off - off) / 0.02; jolt = Math.max(jolt, Math.abs(lat - v) / 0.02); v = lat; off = c.off;
        if (start === null && Math.abs(c.off) > 0.02) start = al; slow = Math.min(slow, c.v); if (carContact(c, w)) touched++;
      }
      out.push({ start, slow, jolt, touched, past: al <= -0.8 });
      cars.length = 0; cars.push(...keep);
    }
    return out;
  }));
  assert.ok(r.length >= 4 && r.every(q => q.past && !q.touched && q.start > 2 && q.jolt < 2), JSON.stringify(r));
  assert.ok(r.filter(q => q.slow > 0.8).length >= r.length * 0.8, 'hardly any drop below 30 km/h: ' + JSON.stringify(r.map(q => +q.slow.toFixed(2))));
});

test('nowhere to get by, close to the lights: a red one holds up its giving up, but it still turns round in the end', async () => {
  const r = await withPage(page => page.evaluate(() => {
    for (const q of people) q.hidden = true;
    const all = cars.filter(c => !c.parked && !c.ev && !c.patrol && c.kind === 'car' && !c.rush && c.left > 4.6 && c.left < 5.1 && ROAD[idx(Math.floor(c.x), Math.floor(c.y))] !== 3).slice(0, 5), m = cars.find(o => !all.includes(o) && !o.parked && o.kind === 'car' && !o.ev && !o.patrol), keep = cars.slice(), out = [];
    m.player = true; me = m; mode = 'drive';
    for (const c of all) {
      cars.length = 0; cars.push(c, m); c.off = 0; c.v = 0.6; c.stuckT = 0; laneSpot(c);
      const h = [c.hx, c.hy], bx = worldCoord(c.x + c.hx * 2.2), by = worldCoord(c.y + c.hy * 2.2);
      const w = addCar({ type: 'car', x: worldCoord(bx - c.hy * 0.36), y: worldCoord(by + c.hx * 0.36), hx: -c.hx, hy: -c.hy, body: RED, parked: true }); w.ex = w.x; w.ey = w.y;
      const w2 = addCar({ type: 'car', x: worldCoord(bx - c.hy * 0.8), y: worldCoord(by + c.hx * 0.8), hx: -c.hx, hy: -c.hy, body: RED, parked: true }); w2.ex = w2.x; w2.ey = w2.y;
      let took = null;
      for (let k = 0; k < 3500 && took === null; k++) {
        m.x = m.ex = px = bx; m.y = m.ey = py = by; m.hx = h[0]; m.hy = h[1]; m.v = m.off = 0; stepTraffic(0.02, T += 0.02);
        if (c.hx === -h[0] && c.hy === -h[1] && !c.uturn) took = k * 0.02;
      }
      out.push(took); cars.length = 0; cars.push(...keep);
    }
    return out;
  }));
  assert.ok(r.length >= 2 && r.every(q => q !== null), JSON.stringify(r));
});
