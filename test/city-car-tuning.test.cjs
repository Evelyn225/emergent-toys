'use strict';
// Tuning (city/car-tuning.js): each part changes the car the way it says it does, a stock car is untouched, and the
// saved forms are checked.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const json = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

// a car of this type with this tune, driven for secs; ctl(t, c) -> inputs; log(c, t, heading) each step
const setup = ev => ev(`settings.driveAssist = 1; // (tuned with the aids on: the old default)
wheelSurface = () => ['road', 1, 0];
  var tuneRun = (type, tune, v, ctl, secs, log = () => null, traction = 1) => {
    T = 100; const c = { kind: 'car', type, v, travelA: 0, yawV: 0, x: 0, y: 0, ...(tune ? { tune } : {}) }, H = vehicleStats(c), out = [];
    let a = 0;
    for (let t = 0; t < secs - 1e-9; t += 1 / 60) { T += 1 / 60; a = vehicleStep(c, a, { f: 0, s: 0, hand: false, ...ctl(t, c), top: H.boost, H, brake: H.brake * (0.55 + traction * 0.45), accel: H.accel, traction }, 1 / 60); suspensionStep(c, Math.cos(a), Math.sin(a), 1 / 60); const l = log(c, t, a); if (l != null) out.push(l); }
    return { v: c.v, yaw: a, heat: c.tyres?.heat, wear: c.tyres?.wear, spool: c.spool, out };
  };
  var peakLat = (type, tune, traction = 1) => Math.max(...tuneRun(type, tune, 2.4, () => ({ f: 0.5, s: 1 }), 3, c => Math.abs(c.latA), traction).out.slice(60));`);

test('a stock car is untouched; fitting and taking off parts', () => {
  const { ev } = loadCity(); setup(ev);
  assert.equal(json(ev, "carTune({ kind: 'car', type: 'car' }) === TUNE_PLAIN"), true);
  const c = json(ev, "(() => { const c = { kind: 'car', type: 'car' }; const r = [fitTune(c, 'tyres', 'sport'), fitTune(c, 'tyres', 'sport'), fitTune(c, 'turbo', 'kit')]; const t1 = { ...c.tune }; fitTune(c, 'tyres', 'street'); fitTune(c, 'turbo', 'none'); return { r, t1, after: c.tune ?? null, plain: carTune(c) === TUNE_PLAIN }; })()");
  assert.deepEqual(c.r, [true, false, true], 'a second fit of the same thing changes nothing');
  assert.deepEqual(c.t1, { tyres: 'sport', turbo: 'kit' });
  assert.equal(c.after, null, 'back to stock: no tune left');
  assert.equal(c.plain, true);
});

test('tyres: semi-slicks grip hardest dry and worst in the rain; winter tyres the other way; soft ones wear faster', () => {
  const { ev } = loadCity(); setup(ev);
  const dry = k => json(ev, `peakLat('car', ${k ? `{ tyres: '${k}' }` : 'null'})`), wet = k => json(ev, `peakLat('car', ${k ? `{ tyres: '${k}' }` : 'null'}, 0.4)`);
  const d = { street: dry(null), slick: dry('slick'), winter: dry('winter') }, w = { street: wet(null), slick: wet('slick'), winter: wet('winter') };
  assert.ok(d.slick > d.street * 1.05 && d.winter < d.street, `dry: ${JSON.stringify(d)}`);
  assert.ok(w.slick < w.street && w.winter > w.street * 1.1, `wet: ${JSON.stringify(w)}`);
  const wear = k => json(ev, `tuneRun('car', ${k ? `{ tyres: '${k}' }` : 'null'}, 3, t => ({ f: 1, s: 1, hand: t < 1 }), 4).wear[2]`);
  assert.ok(wear('slick') > wear(null) * 2.5, 'semi-slicks wear three times as fast');
});

test('turbo: lag, then a shove; quicker and faster flat out', () => {
  const { ev } = loadCity(); setup(ev);
  const run = k => json(ev, `tuneRun('car', ${k ? "{ turbo: 'kit' }" : 'null'}, 0, () => ({ f: 1 }), 12, (c, t) => [Math.round(t * 60), c.v, c.spool || 0])`).out;
  const stock = run(false), kit = run(true);
  const at = (r, v) => r.find(s => s[1] >= v)?.[0] / 60;
  const k = at(stock, 2.78) / at(kit, 2.78);
  assert.ok(k > 1.3 && k < 1.4, `0-100 km/h about 35% quicker, no more: ${at(kit, 2.78)} s vs ${at(stock, 2.78)} s`);
  assert.ok(kit[10][2] < 0.3, `just off the line it hasn't spooled: ${kit[10][2]}`);
  assert.ok(Math.max(...kit.map(s => s[2])) > 0.95, 'it spools up');
  assert.ok(kit.at(-1)[1] > stock.at(-1)[1], `and goes faster: ${kit.at(-1)[1]} vs ${stock.at(-1)[1]}`);
  assert.equal(json(ev, "carEngine({ kind: 'car', type: 'car', tune: { turbo: 'kit' } }).turbo"), true, 'heard: the turbo whistle (car-audio.js)');
  assert.equal(json(ev, "!!carEngine({ kind: 'car', type: 'car' }).turbo"), false);
});

test('brake bias: rearward rotates the car braking into a corner; forward stops shorter and keeps it straight in the wet', () => {
  const { ev } = loadCity(); setup(ev);
  const t = k => k ? `{ brakes: '${k}' }` : 'null';
  const yaw = k => Math.abs(json(ev, `tuneRun('sports', ${t(k)}, 3, () => ({ f: -1, s: 0.6 }), 0.7).yaw`));
  assert.ok(yaw('rear') > yaw(null) * 1.2, `rearward turns in: ${yaw('rear')} vs ${yaw(null)}`);
  // from 100 km/h in a straight line
  const stop = k => json(ev, `(() => { let x = 0; tuneRun('car', ${t(k)}, 2.78, () => ({ f: -1 }), 4, c => { x += c.v / 60; }); return x; })()`);
  assert.ok(stop('front') < stop(null) * 0.9, `forward stops shorter: ${stop('front')} vs ${stop(null)}`);
  assert.ok(stop('rear') >= stop(null) * 0.99, 'rearward doesn\'t');
  // the most the car slides sideways (heading against travel) while still moving, braking into a wet corner
  const slide = k => Math.max(...json(ev, `tuneRun('car', ${t(k)}, 3.2, () => ({ f: -1, s: 0.8 }), 1.2, (c, _, a) => c.v > 0.8 ? Math.abs(Math.atan2(Math.sin(c.travelA - a), Math.cos(c.travelA - a))) : null, 0.4).out`));
  const s = { front: slide('front'), stock: slide(null), rear: slide('rear') };
  assert.ok(s.front < s.stock * 0.5 && s.rear > s.stock, JSON.stringify(s));
});

test('springs: lowered and sport roll less and spring quicker; comfort rolls more', () => {
  const { ev } = loadCity(); setup(ev);
  const roll = k => Math.max(...json(ev, `tuneRun('car', ${k ? `{ springs: '${k}' }` : 'null'}, 2.2, () => ({ f: 0.5, s: 1 }), 2, c => Math.abs(c.susp?.r || 0)).out`));
  const r = { soft: roll('soft'), stock: roll(null), sport: roll('sport'), lowered: roll('lowered') };
  assert.ok(r.soft > r.stock && r.stock > r.sport && r.sport > r.lowered, JSON.stringify(r));
  assert.ok(json(ev, "carSprings({ kind: 'car', type: 'car', tune: { springs: 'lowered' } }).hz") > json(ev, "carSprings({ kind: 'car', type: 'car' }).hz") * 1.4);
});

test('a limited-slip diff puts more power down where the tyres are the limit', () => {
  const { ev } = loadCity(); setup(ev);
  const go = k => json(ev, `tuneRun('sports', ${k ? "{ diff: 'lsd' }" : 'null'}, 0, () => ({ f: 1 }), 0.8, undefined, 0.5).v`);
  assert.ok(go(true) > go(false) * 1.03, `off the line in the wet: ${go(true)} vs ${go(false)}`);
});

test('saved tunes and looks are checked', () => {
  const { ev } = loadCity(); setup(ev);
  assert.deepEqual(json(ev, "loadTune({ tyres: 'slick', turbo: 'nitrous', springs: 'stock', diff: 7 })"), { tyres: 'slick' });
  assert.equal(json(ev, "loadTune({ tyres: 'street' }) ?? null"), null);
  assert.deepEqual(json(ev, "loadLook({ stripe: WHITE, rims: 'chrome', tint: 1, glow: 999, extra: 1 })"), json(ev, "({ stripe: WHITE, rims: 'chrome', tint: 1 })"));
  assert.deepEqual(json(ev, "loadLook({ stripe: -1, rims: 'factory' })"), { stripe: -1 });
});

test('engine and gearbox: a remap and a race engine pull harder all the way; short gears quicker through the gears but topping out lower and revving higher; long gears the other way', () => {
  const { ev } = loadCity(); setup(ev);
  const run = tune => json(ev, `tuneRun('car', ${tune ? JSON.stringify(tune) : 'null'}, 0, () => ({ f: 1 }), 30, (c, t) => [Math.round(t * 60), c.v, c.rpm || 0])`).out;
  const at = (r, v) => (r.find(s => s[1] >= v)?.[0] ?? Infinity) / 60, top = r => Math.max(...r.map(s => s[1]));
  const stock = run(null), remap = run({ engine: 'remap' }), race = run({ engine: 'race' }), short = run({ gears: 'short' }), long = run({ gears: 'long' });
  const t100 = r => at(r, 2.78);
  assert.ok(t100(remap) < t100(stock) * 0.96 && t100(race) < t100(remap) * 0.95, `0-100 km/h: ${t100(stock)} stock, ${t100(remap)} remap, ${t100(race)} race`);
  assert.ok(top(race) > top(remap) && top(remap) > top(stock), `top speed: ${top(stock)}, ${top(remap)}, ${top(race)}`);
  assert.ok(t100(short) < t100(stock) * 0.96, `short gears: 0-100 km/h ${t100(short)} vs ${t100(stock)}`);
  assert.ok(top(short) < top(stock) * 0.98 && top(long) > top(stock) * 1.01, `short tops out lower, long higher: ${top(short)}, ${top(stock)}, ${top(long)}`);
  assert.ok(at(long, 1.4) > at(stock, 1.4) * 1.05, `long gears pull slower off the line: 0-50 km/h ${at(long, 1.4)} vs ${at(stock, 1.4)}`);
  const revs = tune => json(ev, `(() => { const c = { kind: 'car', type: 'car', ${tune ? `tune: ${JSON.stringify(tune)}` : ''} }; return gearRatio(c, 3); })()`);
  assert.ok(Math.abs(revs({ gears: 'short' }) / revs(null) - 1.08) < 1e-9, 'short gears: 8% more revs at a speed');
  // kept in the save, checked
  assert.deepEqual(json(ev, "loadTune({ engine: 'race', gears: 'short', turbo: 'nope' })"), { engine: 'race', gears: 'short' });
});

test('a spoiler: more grip at the back at speed, none standing still; a touch less top speed; it\'s part of the look', () => {
  const { ev } = loadCity(); setup(ev);
  // flat out into a long bend at 110 km/h in the sports car (its back wheels drive): how hard it corners, with and without
  const lat = wing => json(ev, `(() => { const c = { kind: 'car', type: 'car', ${wing ? `look: { wing: '${wing}' }` : ''} }; return carTune(c).down; })()`);
  assert.deepEqual([lat(null), lat('lip'), lat('wing')], [0, 0.06, 0.14]);
  const peak = wing => json(ev, `(() => { T = 100; const c = { kind: 'car', type: 'sports', v: 3.05, travelA: 0, yawV: 0, x: 0, y: 0, ${wing ? `look: { wing: '${wing}' }` : ''} }, H = vehicleStats(c); let a = 0, best = 0;
    let slide = 0;
    for (let k = 0; k < 180; k++) { T += 1 / 60; a = vehicleStep(c, a, { f: 0.7, s: 1, hand: false, top: H.boost, H, brake: H.brake, accel: H.accel, traction: 1 }, 1 / 60); suspensionStep(c, Math.cos(a), Math.sin(a), 1 / 60); if (k > 30 && c.v > 2.6) best = Math.max(best, Math.abs(c.latA)); slide = Math.max(slide, Math.abs(Math.atan2(Math.sin(c.travelA - a), Math.cos(c.travelA - a)))); }
    return [best, slide]; })()`);
  // (the car's held at the front through that bend, so the wing's grip at the back shows mostly as a tail that stays in)
  const [plain, plainSlide] = peak(null), [winged, wingedSlide] = peak('wing');
  assert.ok(winged > plain * 1.01, `a wing holds a little more through a fast corner: ${winged} vs ${plain}`);
  assert.ok(wingedSlide < plainSlide * 0.8, `and the tail stays in: ${wingedSlide} vs ${plainSlide}`);
  const top = wing => json(ev, `(() => { T = 100; const c = { kind: 'car', type: 'car', v: 0, travelA: 0, yawV: 0, x: 0, y: 0, ${wing ? `look: { wing: '${wing}' }` : ''} }, H = vehicleStats(c); let a = 0;
    for (let k = 0; k < 1800; k++) { T += 1 / 60; a = vehicleStep(c, a, { f: 1, s: 0, hand: false, top: H.boost, H, brake: H.brake, accel: H.accel, traction: 1 }, 1 / 60); } return c.v; })()`);
  assert.ok(top('wing') < top(null), `a touch less top speed: ${top('wing')} vs ${top(null)}`);
  assert.deepEqual(json(ev, "loadLook({ wing: 'wing', tint: 1 })"), { tint: 1, wing: 'wing' });
  assert.equal(ev("loadLook({ wing: 'huge' }) === undefined"), true, 'not one of the choices: dropped');
});

test('a body kit: the street kit is looks only; the race kit grips harder at the front at speed, costs a little top speed, and stacks with a wing', () => {
  const { ev } = loadCity(); setup(ev);
  const spec = look => json(ev, `(() => { const s = carTune({ kind: 'car', type: 'car', look: ${JSON.stringify(look)} }); return { down: s.down, front: s.front, drag: s.drag }; })()`);
  assert.deepEqual(spec({ kit: 'street' }), { down: 0, front: 0, drag: 1 });
  assert.deepEqual(spec({ kit: 'race' }), { down: 0.03, front: 0.1, drag: 1.02 });
  const both = spec({ kit: 'race', wing: 'wing' });
  assert.ok(Math.abs(both.down - 0.17) < 1e-9 && Math.abs(both.drag - 1.02 * 1.04) < 1e-9, JSON.stringify(both));
  // the saloon (front-drive) flat out into a long bend at 110 km/h: how hard it corners
  const peak = kit => json(ev, `(() => { T = 100; const c = { kind: 'car', type: 'car', v: 3.05, travelA: 0, yawV: 0, x: 0, y: 0, ${kit ? `look: { kit: '${kit}' }` : ''} }, H = vehicleStats(c); let a = 0, best = 0;
    for (let k = 0; k < 180; k++) { T += 1 / 60; a = vehicleStep(c, a, { f: 0.7, s: 1, hand: false, top: H.boost, H, brake: H.brake, accel: H.accel, traction: 1 }, 1 / 60); suspensionStep(c, Math.cos(a), Math.sin(a), 1 / 60); if (k > 30 && c.v > 2.4) best = Math.max(best, Math.abs(c.latA)); }
    return best; })()`);
  const plain = peak(null);
  assert.equal(peak('street'), plain, 'the street kit changes nothing');
  assert.ok(peak('race') > plain * 1.02, `the race kit holds more through a fast corner: ${peak('race')} vs ${plain}`);
  const top = kit => json(ev, `(() => { T = 100; const c = { kind: 'car', type: 'car', v: 0, travelA: 0, yawV: 0, x: 0, y: 0, ${kit ? `look: { kit: '${kit}' }` : ''} }, H = vehicleStats(c); let a = 0;
    for (let k = 0; k < 1800; k++) { T += 1 / 60; a = vehicleStep(c, a, { f: 1, s: 0, hand: false, top: H.boost, H, brake: H.brake, accel: H.accel, traction: 1 }, 1 / 60); } return c.v; })()`);
  assert.ok(top('race') < top(null), `a touch less top speed: ${top('race')} vs ${top(null)}`);
  // on the rolling road: more grip, the same braking
  const dyno = kit => json(ev, `(() => { const c = { kind: 'car', type: 'car' }; return carDyno(c, undefined, ${kit ? `{ kit: '${kit}' }` : 'undefined'}); })()`);
  assert.ok(dyno('race').grip > dyno(null).grip, `grip ${dyno('race').grip} vs ${dyno(null).grip}`);
  assert.deepEqual(json(ev, "loadLook({ kit: 'race', wing: 'lip' })"), { wing: 'lip', kit: 'race' });
  assert.equal(ev("loadLook({ kit: 'wide' }) === undefined"), true, 'not one of the choices: dropped');
  assert.equal(ev("loadLook({ kit: 'toString' }) === undefined"), true);
});


test('the rolling road: a copy of the car on the tyre model; the parts show where they should, the clock left alone', () => {
  const { ev } = require('./helpers/load-city.cjs').loadCity();
  const r = JSON.parse(ev(`JSON.stringify((() => {
    T = 50; const d = tune => carDyno({ kind: 'car', type: 'car', tune });
    const stock = d(), race = d({ engine: 'race' }), short = d({ gears: 'short' }), slick = d({ tyres: 'slick' }), front = d({ brakes: 'front' });
    const sports = carDyno({ kind: 'car', type: 'sports' }), van = carDyno({ kind: 'car', type: 'van' });
    return { T, stock, race, short, slick, front, sports, van, diff: dynoDiff(stock, race), same: dynoDiff(stock, d({ diff: 'open' })), bars: dynoBars(stock), vanBars: dynoBars(van) };
  })())`));
  assert.equal(r.T, 50, 'the game clock put back');
  assert.ok(r.stock.t100 > 4 && r.stock.t100 < 8 && r.stock.top > 100 && r.stock.top < 125, JSON.stringify(r.stock));
  assert.ok(r.race.t100 < r.stock.t100 - 1 && r.race.top > r.stock.top + 3, 'a race engine: quicker and faster');
  assert.ok(r.short.t100 < r.stock.t100 && r.short.top < r.stock.top, 'short gears: quicker, a lower top speed');
  assert.ok(r.slick.grip > r.stock.grip + 0.05, 'semi-slicks hold on harder');
  assert.ok(r.front.stop < r.stock.stop - 1, 'the brakes forward stop shorter');
  assert.ok(r.sports.t100 < r.stock.t100 && r.sports.top > r.stock.top && r.sports.grip > r.stock.grip, 'the sports car beats the saloon');
  assert.ok(!Number.isFinite(r.van.t100) && r.van.top < r.stock.top, 'the van never makes 100');
  assert.deepEqual(r.diff.map(x => [x.k, x.better]), [['0-100', true], ['top', true]]);
  assert.deepEqual(r.same, [], 'stock for stock: nothing to say');
  assert.deepEqual(r.bars.map(b => b[0]), ['Speed', 'Acceleration', 'Braking', 'Grip']);
  assert.ok(r.bars.every(b => b[1] >= 0 && b[1] <= 10));
  assert.equal(r.vanBars[1][1], 1, 'a sliver for the van');
  assert.equal(ev(`(() => { const c = { kind: 'car', type: 'car' }; const a = carDyno(c); return a === carDyno(c); })()`), true, 'worked out once');
});
