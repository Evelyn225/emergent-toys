'use strict';
// Tuning (city/car-tuning.js): each part changes the car the way it says it does, a stock car is untouched, and the
// saved forms are checked.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const json = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

// a car of this type with this tune, driven for secs; ctl(t, c) -> inputs; log(c, t, heading) each step
const setup = ev => ev(`wheelSurface = () => ['road', 1, 0];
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
