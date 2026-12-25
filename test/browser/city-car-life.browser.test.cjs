'use strict';
// The cars as things in use (vehicle-parts.js): front wheels that steer, a body that dips, leans and rocks on its
// springs, reversing lamps and hazards, people inside, the exhaust, the weather on the paint, and the lamps' glow on the
// road after dark.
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
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(PAGE);
    await page.evaluate(() => {
      paused = true; tod = 13; env(0); cars.length = 0; people.length = 0; wet = rain = snow = snowCover = 0;
      let bx = 0, by = 0; for (let j = 1; j < NB; j++) for (let i = 1; i < NB; i++) if (hseg(i, j) && !bx) { bx = i; by = j; }
      window.SPOT = [bx * 8 + 4.5, by * 8 + 0.8]; // (a straight bit of road, east-west)
      // a car on it, heading east, seen from `dist` off to its side (or from behind: back)
      window.scene = (props, dist = 0.5, back = false) => {
        cars.length = 0; const [x, y] = SPOT;
        const c = addCar({ x, y, hx: 1, hy: 0, kind: 'car', type: 'car', body: BLUE, ...props }); c.parked = props.parked ?? false; c.v = props.v ?? 0; c.id = props.id ?? 3; c.dmg = props.dmg ?? 0;
        mode = 'walk'; room = me = freecam = null; chaseOn = false;
        if (back) { px = x - dist; py = y; a = 0; } else { px = x; py = y + dist; a = -Math.PI / 2; }
        pitch = -0.1; return c;
      };
      window.boxesOf = () => {
        const got = [], keep = vehicleDrawBox;
        vehicleDrawBox = (b, shade, isect) => { got.push({ ...b, wheel: isect === rayWheel }); return keep(b, shade, isect); };
        try { render(0); } finally { vehicleDrawBox = keep; }
        return got;
      };
      window.countBG = col => { let n = 0; for (let i = 0; i < cols * rows; i++) if (BG[i] === col) n++; return n; };
    });
    await fn(page);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

test('the front wheels turn with your steering and into a corner; the back ones never do', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const yawOf = b => Math.atan2(b.s, b.c);
    const c = scene({}, 0.6); c.player = true; chaseOn = true; c.steerA = 0.3;
    const wheels = boxesOf().filter(b => b.wheel).map(b => ({ yaw: yawOf(b), front: (b.x + px - c.x) * c.hx + (b.y + py - c.y) * c.hy > 0 }));
    c.steerA = 0; const straight = boxesOf().filter(b => b.wheel).map(yawOf);
    c.player = false; chaseOn = false;
    // the traffic: turned in just before the corner, straight again once round it, nothing on a parked one
    Object.assign(c, { nh: [0, 1], left: 0.05, sigUntil: 0 }); const turning = wheelSteer(c);
    c.left = 3; const before = wheelSteer(c); c.parked = true; c.left = .05; const parked = wheelSteer(c);
    // yours: the wheels follow the keys
    c.parked = false; me = c; c.player = true; mode = 'drive'; a = 0; c.v = .3; K.KeyD = true;
    for (let k = 0; k < 30; k++) { T += 1 / 30; drive(1 / 30); } K.KeyD = false; const held = c.steerA;
    for (let k = 0; k < 30; k++) { T += 1 / 30; drive(1 / 30); } const let_go = c.steerA;
    c.player = false; me = null; mode = 'walk';
    return { wheels, straight, turning, before, parked, held, let_go };
  });
  assert.equal(r.wheels.length, 4);
  for (const w of r.wheels) assert.ok(Math.abs(w.yaw - (w.front ? 0.3 : 0)) < 1e-6, `front turned 0.3, back straight (${JSON.stringify(w)})`);
  assert.ok(r.straight.every(y => Math.abs(y) < 1e-9));
  assert.ok(r.turning > 0.3, `turned in toward the corner (${r.turning})`); assert.equal(r.before, 0); assert.equal(r.parked, 0);
  assert.ok(r.held > 0.4 && Math.abs(r.let_go) < 0.01, `steering right turns them, letting go straightens them (${r.held}, ${r.let_go})`);
}));

test('the body dips braking, squats pulling away, leans out on a bend, rocks as you get in, and sits level parked', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const c = scene({}, 0.6), run = (n, f) => { let most = 0, least = 0, roll = 0; for (let k = 0; k < n; k++) { T += 1 / 30; f(k); vehicleLean(c, c.hx, c.hy); most = Math.max(most, c.pa); least = Math.min(least, c.pa); roll = Math.abs(c.ra) > Math.abs(roll) ? c.ra : roll; } return { most, least, roll }; };
    c.v = 1; run(30, () => {}); const cruising = vehicleLean(c, c.hx, c.hy);
    const brake = run(20, () => { c.v = Math.max(0, c.v - 2 / 30); });
    const pull = run(20, () => { c.v += 1 / 30; });
    c.v = .8; run(30, () => {}); let yaw = 0;
    const bend = run(15, () => { yaw += 0.6 / 30; c.hx = Math.cos(yaw); c.hy = Math.sin(yaw); }); // (bearing right: its heading going up)
    c.hx = 1; c.hy = 0; c.v = 0; c.parked = true; run(90, () => {}); const settled = vehicleLean(c, c.hx, c.hy);
    const getIn = run(10, k => { if (k === 0) c.player = true; });
    c.player = false; c.parked = true; c.wrecked = false;
    return { cruising, brake, pull, bend, settled, getIn };
  });
  assert.equal(r.cruising, null, 'steady on a straight road: level');
  assert.ok(r.brake.most > 0.02, `nose down under braking (${r.brake.most})`);
  assert.ok(r.pull.least < -0.005, `nose up pulling away (${r.pull.least})`);
  assert.ok(r.bend.roll > 0.02, `leans out of a right-hand bend: its right side up (${r.bend.roll})`);
  assert.equal(r.settled, null, 'parked: settles level');
  assert.ok(Math.abs(r.getIn.roll) > 0.005, `rocks as someone gets in (${r.getIn.roll})`);
}));

test('white reversing lamps when it backs up; hazards on a cab waiting for its fare and a damaged car that has stopped', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const lit = props => { scene({ type: 'car', ...props }, 0.5, true); render(0); return countBG(C(WHITE, 15)); };
    const reversing = lit({ v: -0.2 }), forward = lit({ v: 0.2 });
    T = (Math.ceil(T * 1.4) + 1.1 - 3 * 0.13) / 1.4; // (in the on half of car 3's blink)
    const both = m => [indicatorLit(m, 1), indicatorLit(m, -1)];
    const cab = scene({ kind: 'taxi', body: TAXI, arrived: true }), waiting = both(cab); cab.v = 0.5; const driving = both(cab);
    const hurt = scene({ dmg: DMG_SMOKE }), stopped = both(hurt); hurt.parked = true; const parked = both(hurt);
    const fine = both(scene({}));
    return { reversing, forward, waiting, driving, stopped, parked, fine };
  });
  assert.ok(r.reversing > 3 && r.forward === 0, `reversing lamps (${r.reversing} lit backing up, ${r.forward} going forward)`);
  assert.deepEqual(r.waiting, [true, true]); assert.deepEqual(r.driving, [false, false]);
  assert.deepEqual(r.stopped, [true, true]); assert.deepEqual(r.parked, [false, false]); assert.deepEqual(r.fine, [false, false]);
}));

test('someone at the wheel of a car on the move, nobody in a parked one, one officer in a police car', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const painted = props => {
      const c = scene(props, 0.45), keep = occupantShade; let n = 0;
      occupantShade = (...a) => { const d = keep(...a); if (d) n++; return d; };
      try { render(0); } finally { occupantShade = keep; }
      return { n, seats: carSeats(c)?.map(s => [s.row, s.side]) ?? null };
    };
    return { moving: painted({ v: 0.3, id: 2 }), parked: painted({ parked: true }), police: painted({ kind: 'police', body: BLUE, v: .3 }) };
  });
  assert.ok(r.moving.n > 5, `a head and shoulders through the glass (${r.moving.n} cells)`);
  assert.deepEqual(r.moving.seats[0], [0, -1], 'the driver on its left');
  assert.equal(r.parked.n, 0); assert.equal(r.parked.seats, null);
  assert.deepEqual(r.police.seats, [[0, -1]]);
}));

test('the people you drag out of a car are the ones you saw in it, and then it is you at the wheel', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const cols = s => JSON.stringify(seatColours(s)), lookCols = p => { const l = streetLook(p), at = k => [l.base[FR[k]], l.lvl[FR[k]]]; return JSON.stringify({ hair: l.hat ? at('HAT') : l.hair === 'bald' ? at('SKIN') : at('HAIR'), skin: at('SKIN'), top: at('TOP') }); };
    // a car with a passenger (an id whose seats hold two), stopped beside you
    let id = 1; while ((carSeats({ id, kind: 'car' }) || []).length < 2) id++;
    const c = scene({ id, v: 0 }, 0.3); px = c.x; py = c.y + 0.3;
    for (let k = 0; k < 3; k++) people.push({ x: worldCoord(px + 60 + k), y: py, path: [], ph: 0, shirt: RED, pants: GRAY, seed: 7 + k }); // (passers-by far off, to stand in)
    const seen = carSeats(c).map(s => ({ seed: s.seed, shirt: s.shirt, cols: cols(s) }));
    interact(); // (E, beside it)
    const out = people.filter(p => !p.hidden && seen.some(s => s.seed === p.seed) && Math.hypot(rel(p.x - c.x), rel(p.y - c.y)) < 1.5).map(p => ({ seed: p.seed, shirt: p.shirt, cols: lookCols(p) }));
    const now = carSeats(c), you = now?.[0]?.you, stolen = mode === 'drive' && me === c;
    me.player = false; me = null; mode = 'walk'; c.parked = true; const leftParked = carSeats(c); c.parked = false; const leftOnRoad = carSeats(c);
    // a police car: its officer gets out on foot looking as they did in it, and the car shows empty
    const cop = scene({ kind: 'police', body: BLUE, id: 9 }), officerSeed = carSeats(cop)[0].seed; cop.patrol = true;
    const officer = ejectDriver(cop), copAfter = carSeats(cop);
    return { seen, out, you, stolen, n: now?.length, leftParked, leftOnRoad, officerSeed, officer: officer?.seed, copAfter };
  });
  assert.ok(r.stolen, 'you took it');
  assert.equal(r.out.length, r.seen.length, `everyone in it got out (${r.out.length} of ${r.seen.length})`);
  for (const s of r.seen) assert.ok(r.out.some(p => p.seed === s.seed && p.shirt === s.shirt && p.cols === s.cols), `someone on the kerb looks like the one in the seat (${s.cols})`);
  assert.ok(r.you && r.n === 1, 'then just you at the wheel');
  assert.equal(r.leftParked, null); assert.equal(r.leftOnRoad, null, 'and empty when you leave it');
  assert.equal(r.officer, r.officerSeed, 'the officer on foot is the one from the car'); assert.equal(r.copAfter, null);
}));

test('a tailpipe (two on the sports car), and its breath only on a cold day or as it starts', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const pipes = props => boxesOf().filter(b => Math.abs(b.hl - .006) < 1e-9 && Math.abs(b.hw - .0045) < 1e-9).length;
    const vapour = () => { const keep = drawShape; let n = 0; drawShape = (...a) => { n++; return keep(...a); }; try { render(0); } finally { drawShape = keep; } return n; };
    scene({}, 0.5, true); const car = pipes();
    scene({ type: 'sports' }, 0.5, true); const sport = pipes();
    const c = scene({ v: .2 }, 0.5, true);
    seasonShift = mod(1 - seasonIdx() + seasonShift, 4); tod = 14; env(0); const warm = vapour(); // (a summer afternoon)
    c.startT = T; const starting = vapour(); delete c.startT;
    seasonShift = mod(3 - seasonIdx() + seasonShift, 4); env(0); const winter = vapour();
    c.parked = true; const parked = vapour();
    return { car, sport, warm, starting, winter, parked, season: season() };
  });
  assert.equal(r.car, 1); assert.equal(r.sport, 2);
  assert.ok(r.starting > r.warm && r.winter > r.warm, `vapour starting up or in winter, not on a warm afternoon (${JSON.stringify(r)})`);
  assert.equal(r.parked, r.warm, 'and none from a parked car');
}));

test('rain beads on the paint while it is wet, dirt up the sills, snow on a car parked out in it', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const c = scene({ id: 5 }), paint = C(BLUE, 5);
    c.dirt = 0.9; const [w1] = bodyWeather(c, 0.25);
    const sill = w1(paint, 5, 3, 0.05, 0, 0.004, 8), high = w1(paint, 5, 3, 0.05, 0, 0.07, 8), roofDry = w1(paint, 5, 5, 0.05, 0.02, 0.1, 8);
    const beads = wetness => { wet = wetness; const [w] = bodyWeather(c, 0.25); let n = 0; for (let u = -0.2; u < 0.2; u += 0.0011) for (let v = -0.09; v < 0.09; v += 0.0023) if (w(paint, 5, 5, u, v, 0.1, 8) !== paint) n++; return n; };
    const dryBeads = beads(0), wetBeads = beads(1); wet = 0;
    c.parked = true; snowCover = 1; const parkedSnow = bodyWeather(c, .25)[1]; c.parked = false; const movingSnow = bodyWeather(c, .25)[1]; snowCover = 0; c.parked = true; const noSnow = bodyWeather(c, .25)[1];
    return { sillDirty: sill !== paint, highClean: high === paint, roofDry: roofDry === paint, dryBeads, wetBeads, parkedSnow, movingSnow, noSnow, mid: snowLies(0, 0, .2, .09), edge: snowLies(.199, 0, .2, .09) };
  });
  assert.ok(r.sillDirty && r.highClean, 'grime low down, clean paint above it');
  assert.ok(r.roofDry && r.dryBeads === 0 && r.wetBeads > 20, `beads only when wet (${r.dryBeads}, ${r.wetBeads})`);
  assert.deepEqual([r.parkedSnow, r.movingSnow, r.noSnow], [true, false, false]);
  assert.ok(r.mid && !r.edge, 'snow thick in the middle of the roof, not right to its edge');
}));

test('after dark its lamps light the road: red behind only while it brakes, faint on the road, and a streak toward you in the wet', () => withPage(async page => {
  const r = await page.evaluate(() => {
    const c = scene({ v: 0.3 }, 1, true), [hl] = vehicleDims(c), behind = [c.x - hl - 0.03, c.y + vehicleDims(c)[1] * 0.7];
    const glow = (hour, w, at = behind, brake = false) => { tod = hour; env(0); wet = w; c.brake = brake; carGlowReset(); carGlowAdd(c, c.x - px, c.y - py, c.hx, c.hy); return carGlowAt(...at); };
    const day = glow(13, 0), night = glow(22, 0), braking = glow(22, 0, behind, true);
    const toward = [behind[0] - 0.14, behind[1]]; // (further back, toward you)
    const wetIdle = glow(22, 1, toward), wetStreak = glow(22, 1, toward, true), inPuddle = carGlowAt(...toward, true); glow(22, 0, behind, true); const dryPuddle = carGlowAt(...toward, true);
    const lit = o => brakeLit({ v: .5, ...o }), lamps = [lit({}), lit({ brake: true }), lit({ v: 0 }), lit({ v: 0, parked: true }), lit({ v: -.3, brake: true }), lit({ brake: true, wrecked: true })];
    const faint = carGlowFaint(C(GRAY, 2), braking, 0, 0), edge = carGlowFaint(C(GRAY, 2), [.2, RED, false, .55], 0, 0);
    const ahead = glow(22, 0, [c.x + hl + 0.2, c.y]);
    wet = 0; return { day, night, braking, wetIdle, wetStreak, inPuddle, dryPuddle, lamps, faint: [faint >> 4, faint & 15], edge: edge === C(GRAY, 2), ahead, RED, WHITE };
  });
  assert.equal(r.day, null, 'none by day');
  assert.deepEqual([r.night, r.wetIdle], [null, null], 'nothing behind it driving along, dry or wet');
  assert.ok(r.braking && r.braking[1] === r.RED && r.braking[3] > 0, `red under the brake lights, dimmed (${r.braking})`);
  assert.ok(r.faint[0] === r.RED && r.faint[1] <= 3 && r.edge, `next to nothing on the road, and only close in (${r.faint})`);
  assert.ok(r.wetStreak && r.inPuddle && r.inPuddle[1] === r.RED && r.inPuddle[2] && !r.dryPuddle, `in a puddle, its reflection (${r.inPuddle}, ${r.dryPuddle})`);
  assert.deepEqual(r.lamps, [false, true, true, false, false, false], 'driving, braking, held at a stop, parked, reversing, a wreck');
  assert.ok(r.ahead && r.ahead[1] === r.WHITE, 'the headlights\' pool ahead');
}));
