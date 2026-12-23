'use strict';
// Bad sleep (city/bad-sleep.js): how often, how far apart, the signs and doors in there, and the save.
const test = require('node:test'), assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const scene = () => { const { ev } = loadCity(); ev('money = 1000; dayNum = 30; tod = 22; wrongReset(); badSleepLoad(null); clearInventory()'); return { ev, js: code => JSON.parse(ev(`JSON.stringify(${code})`)) }; };
const under = ev => ev('dream = { t: 0, seed: 7, out: false, way: null, sign: "HOME", words: new Map(), rooms: new Map(), names: ["BAR", "GROCERY", "BAKERY", "DINER", "BANK", "PHARMACY"] }');

test('1% a night while dormant, then that and a fifth of the level', () => {
  const { ev, js } = scene(); assert.equal(js('badSleepChance()'), 0.01);
  ev('wrongWake()'); assert.deepEqual([10, 40, 80, 100].map(l => +js(`(wrong.level = ${l}, badSleepChance())`).toFixed(3)), [0.03, 0.09, 0.17, 0.21]);
});
test('over a lot of nights it comes up that often', () => {
  const { ev, js } = scene();
  ev('var s = 5, rnd = () => (s = s * 16807 % 2147483647) / 2147483647; var hits = l => { let n = 0; wrongReset(); if (l) { wrongWake(); wrong.level = l; } for (let k = 0; k < 20000; k++) { if (l) wrong.level = l; if (badSleepRoll(rnd())) n++; } return n / 20000; }');
  assert.ok(Math.abs(js('hits(0)') - 0.01) < 0.003); assert.ok(Math.abs(js('hits(100)') - 0.21) < 0.012);
});
test('never on the first three nights, nor twice in a week, going to bed after midnight or not', () => {
  const { ev } = scene();
  for (const [d, t, want] of [[4, 22, false], [6, 22, false], [7, 2, false], [7, 22, true], [8, 2, true]]) assert.equal(ev(`dayNum = ${d}; tod = ${t}; badSleepRoll(0)`), want, `day ${d} ${t}:00`);
  ev('badSleep.night = 30'); for (const [d, t, want] of [[31, 22, false], [36, 22, false], [37, 3, false], [37, 22, true]]) assert.equal(ev(`dayNum = ${d}; tod = ${t}; badSleepRoll(0)`), want, `day ${d}`);
});
test('not with the police after you', () => { const { ev } = scene(); ev('wanted.stars = 1'); assert.equal(ev('badSleepRoll(0)'), false); });
test('it wakes the wrongness, adds 8, and is all that day has in it', () => {
  const { ev, js } = scene(); ev('dayNum = 31; badSleepOver(30)');
  assert.deepEqual(js('[wrong.woke, wrong.level, wrong.base, badSleep.night]'), [true, 8, 2, 30]);
  ev('wrong.level = 100'); assert.deepEqual(js('Object.keys(WRONG_ODD).filter(k => wrongMay(k))'), []);
});
test('signs: some right, some with two letters changed round, some another shop\'s, and the shops themselves untouched', () => {
  const { ev, js } = scene(); under(ev);
  const r = js('["GROCERY", "PHARMACY", "BAKERY", "DINER", "LAUNDRY", "KARAOKE", "FLORIST", "HARDWARE", "ARCADE", "PIZZERIA", "RECORDS", "CINEMA"].map(word => { const sh = { word, kind: 0 }; return [word, signWord(sh), signWord(sh), sh.word]; })');
  let swapped = 0, other = 0;
  for (const [was, now, again, still] of r) {
    assert.equal(now, again); assert.equal(still, was);
    if (now === was) continue;
    if ([...now].sort().join('') === [...was].sort().join('')) { swapped++; assert.equal([...now].filter((c, k) => c !== was[k]).length, 2); assert.equal(now[0], was[0]); assert.equal(now.at(-1), was.at(-1)); } else { other++; assert.ok(now.length <= was.length + 1); }
  }
  assert.ok(swapped >= 2 && other >= 2, JSON.stringify(r));
  ev('var home = { word: "BANK", kind: 0 }; dream.way = { sh: home }'); assert.deepEqual(js('[signWord(home), dreamRoom(home)]'), ['HOME', 'bed']);
  ev('dream = null'); assert.equal(js('signWord(home)'), 'BANK');
});
test('your own bed once you have been out, anyone\'s after three minutes', () => {
  const { ev, js } = scene(); under(ev);
  assert.deepEqual(js('[dreamSleepy(true), dreamSleepy(false)]'), ['You\'ve only just got up.', 'Not your bed.']);
  ev('dream.out = true; dream.t = 179'); assert.deepEqual(js('[dreamSleepy(true), dreamSleepy(false)]'), [true, 'Not your bed.']);
  ev('dream.t = 180'); assert.equal(js('dreamSleepy(false)'), true);
});
test('a thing in your bag one time in four, if there is room', () => {
  const { ev, js } = scene();
  assert.equal(js('dreamFind(0.25, 0)'), null); assert.equal(js('inv.length'), 0);
  for (let k = 0; k < 7; k++) ev(`dreamFind(0, ${(k + 0.5) / 7})`); assert.deepEqual(js('inv.map(i => i.id)'), js('DREAM_FINDS')); assert.ok(js('DREAM_FINDS.every(id => ITEMS[id])'));
  ev('while (inv.length < INV_SIZE) carryItem({ id: "apple" })'); assert.equal(js('dreamFind(0, 0)'), null);
});
test('the save: nothing till you have had one, and rubbish is ignored', () => {
  const { ev, js } = scene(); assert.equal(ev('badSleepSave()'), undefined);
  ev('badSleep.night = 12; var d = badSleepSave(); badSleepLoad(null)'); assert.equal(js('badSleep.night'), null); ev('badSleepLoad(d)'); assert.equal(js('badSleep.night'), 12);
  for (const bad of ['{ night: "x" }', '5', '"no"', '{ night: 1.5 }']) { ev(`badSleepLoad(${bad})`); assert.equal(js('badSleep.night'), null); }
});
