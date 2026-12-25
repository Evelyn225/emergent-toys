'use strict';
// the one-off car (city/rare-car.js): which one it is on which day, turning up, what it's worth, and the save. No page needed
const test = require('node:test'), assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const J = (ev, s) => JSON.parse(ev(`JSON.stringify(${s})`));
function scene(seed) { const { ev } = loadCity(seed); ev('var today_ = 20447; rareNow = () => today_; dayNum = 100; money = 50000; rareLoad(null); mode = "walk"; me = null; var saveGame = () => {};'); return ev; }

test('one car a real day, the same whoever asks; all twelve come round before any comes back, and never two days running', () => {
  const ev = scene(1), other = scene(2), days = J(ev, 'Array.from({ length: 1200 }, (_, k) => rareOf(20400 + k))');
  assert.deepEqual(days, J(other, 'Array.from({ length: 1200 }, (_, k) => rareOf(20400 + k))'));
  for (let k = 0; k < days.length; k += 12) assert.equal(new Set(days.slice(k, k + 12)).size, 12);
  for (let k = 1; k < days.length; k++) assert.notEqual(days[k], days[k - 1]);
  assert.ok(new Set(Array.from({ length: 100 }, (_, k) => days.slice(k * 12, k * 12 + 12).join())).size > 90, 'a different order each time round');
  assert.equal(ev('rareOf(Math.floor(Date.UTC(2026, 11, 25, 0, 0) / 864e5)) === rareOf(Math.floor(Date.UTC(2026, 11, 25, 23, 59) / 864e5))'), true);
});

test('it turns up far off, one of it, and leaves for the next day\'s; stolen it stays yours; lost, it is back the next morning', () => {
  const ev = scene(); ev('rareCheck()'); const one = J(ev, 'cars.filter(c => c.look?.rare).map(c => [c.look.rare, c.rareDay, near(c.x, c.y, px, py) >= RARE_FAR, trafficPlain(c)])');
  assert.deepEqual(one, [[ev('rareOf(today_)'), 20447, true, false]]);
  ev('for (let k = 0; k < 20; k++) rareCheck()'); assert.equal(ev('cars.filter(c => c.look?.rare).length'), 1);
  ev('today_++; rareCheck()'); assert.deepEqual(J(ev, 'cars.filter(c => c.look?.rare).map(c => c.look.rare)'), [ev('rareOf(today_)')]);
  ev('rareOut().mine = true; today_++; rareCheck(); rareCheck()'); assert.equal(ev('rareOut().rareDay'), 20448, 'not taken out of your hands at midnight');
  ev('cars.splice(cars.indexOf(rareOut()), 1); for (let k = 0; k < 9; k++) rareCheck()'); assert.equal(ev('rareOut()'), null, 'lost: not straight back');
  ev('dayNum++; rareCheck()'); assert.equal(ev('rareOut().look.rare'), ev('rareOf(today_)'));
});

test('it is quicker than the same car with the same parts, and nobody can buy what is on it', () => {
  const ev = scene();
  for (const id of J(ev, 'RARE_IDS')) {
    const r = J(ev, `(() => { const R = RARE['${id}'], c = { kind: 'car', type: R.type, tune: R.tune, look: { ...R.look } }, a = carTune(c), b = carTune({ kind: 'car', type: R.type, tune: R.tune, look: { ...R.look, rare: '${id}' } }); return { more: b.power > a.power && b.accel > a.accel && b.grip > a.grip, kept: loadLook({ ...R.look, rare: '${id}' }), R }; })()`);
    assert.equal(r.more, true, id); assert.equal(r.kept.rare, id); assert.ok(r.R.worth >= 1500 && r.R.worth <= 3000); assert.ok(r.R.name && r.R.tip && r.R.inside && !/\u2014/.test(JSON.stringify(r.R)));
    for (const k of Object.keys(r.R.look)) assert.deepEqual(r.kept[k], r.R.look[k], `${id} ${k} survives the save`); for (const k of Object.keys(r.R.tune)) assert.equal(J(ev, `loadTune(RARE['${id}'].tune)`)[k], r.R.tune[k], `${id} ${k}`);
  }
  assert.equal(ev("loadLook({ rare: 'constructor' })?.rare"), undefined); assert.equal(ev("rareCarOf({ look: { rare: 'toString' } })"), null);
});

test('Dee pays many times a stolen car\'s price, once a day; registering costs more than she pays; either way it is gone until tomorrow', () => {
  const ev = scene(); ev('rareCheck(); var c = rareOut(), R = rareCarOf(c), plain = { kind: "car", type: c.type, body: c.body }');
  const [pays, usual, fee, normal] = J(ev, '[fencePrice(c), fencePrice(plain), registerFee(c), registerFee(plain)]');
  assert.ok(pays >= 1500 && pays > usual * 4, `${pays} against ${usual}`); assert.ok(fee > pays * 2 && fee > normal, `${fee}, ${normal}`);
  ev('c.dmg = 100'); assert.ok(ev('fencePrice(c)') < pays * .55); ev('c.dmg = 1'); assert.ok(ev('fencePrice(c)') > pays * .98); ev('c.dmg = 0');
  assert.match(ev('sellToDee(c)'), new RegExp(ev('R.name'))); assert.equal(ev('money'), 50000 + pays);
  ev('for (let k = 0; k < 9; k++) { dayNum++; rareCheck(); }'); assert.equal(ev('rareOut()'), null); assert.equal(ev('rare.had.length'), 1);
  assert.equal(ev(`rarePays({ ...plain, look: { rare: '${ev('rareOf(today_)')}' } })`), false, 'a second one today is only a car');
  ev('today_++; rareCheck(); c = rareOut(); c.mine = true'); const cost = ev('registerFee(c)'), had = ev('money');
  assert.equal(ev('registerCar(c)[0]'), true); assert.equal(ev('money'), had - cost); assert.equal(ev('owned.cars.includes(c) && c.look.rare === rareOf(today_) && c.rareDay === undefined'), true);
  ev('dayNum++; rareCheck()'); assert.equal(ev('rareOut()'), null); ev('today_++; rareCheck()'); assert.ok(ev('rareOut() && rareOut() !== c'), 'tomorrow\'s comes, and yours stays yours'); assert.equal(ev('cars.includes(c)'), true);
});

test('saved: what you have seen and driven, and that today\'s has gone; nonsense in a save is dropped', () => {
  const ev = scene(); assert.equal(ev('rareSave()'), undefined); ev("rare.last = today_; rare.told = today_; rare.seen.push('koi', 'bath'); rare.had.push('bath')");
  const d = ev('JSON.stringify(rareSave())'), to = scene(); to(`rareLoad(${d}); rareCheck()`); assert.equal(to('JSON.stringify(rareSave())'), JSON.stringify({ last: 20447, told: 20447, seen: ['koi', 'bath'], had: ['bath'] })); assert.equal(to('rareOut()'), null);
  to("rareLoad({ last: 1e9, told: 'x', seen: ['nope', 'koi', 'koi'], had: 7 })"); assert.deepEqual(J(to, 'rare'), { last: -1, told: -1, seen: ['koi'], had: [] });
});
