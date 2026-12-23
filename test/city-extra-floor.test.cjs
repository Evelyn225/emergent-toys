'use strict';
// The extra floor (city/extra-floor.js): when the button's there, where it goes, what's different, and the save.
const test = require('node:test'), assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const scene = () => { const { ev } = loadCity(); ev('money = 1000; dayNum = 30; tod = 12; wrongReset(); extraReset(); clearInventory()'); return { ev, js: code => JSON.parse(ev(`JSON.stringify(${code})`)) }; };

test('never below 20, 4% a ride there, 15% from 80', () => {
  const { js } = scene();
  assert.deepEqual(js('[0, 19.9, 20, 50, 80, 100].map(extraChance).map(v => +v.toFixed(3))'), [0, 0, 0.04, 0.095, 0.15, 0.15]);
});
test('it needs wrongness awake, and never comes twice in a week', () => {
  const { ev, js } = scene();
  assert.equal(ev('extraRoll(liftNew(10), 0)'), false, 'dormant');
  ev('wrongWake(); wrong.level = 100; var c = liftNew(10)'); assert.equal(ev('extraRoll(c, 0)'), true);
  assert.equal(js('c.extra') % 1, 0.5); assert.equal(js('extraFloor.day'), 30);
  ev('dayNum = 36; wrong.level = 100'); assert.equal(ev('extraRoll(liftNew(10), 0)'), false);
  ev('dayNum = 37; wrong.level = 100'); assert.equal(ev('extraRoll(liftNew(10), 0.16)'), false); assert.equal(ev('extraRoll(liftNew(10), 0.14)'), true);
});
test('one look a ride: getting in and out of the same car does not roll again', () => {
  const { ev } = scene();
  ev('wrongWake(); wrong.level = 100; var c = liftNew(10)'); assert.equal(ev('extraRoll(c, 0.9)'), false); assert.equal(ev('extraRoll(c, 0)'), false);
  ev('extraLeft(c)'); assert.equal(ev('extraRoll(c, 0)'), true);
});
test('not while you are being chased, and the lift button waits', () => {
  const { ev, js } = scene();
  ev('extraFloor.due = true; wanted.stars = 1; var c = liftNew(10)'); assert.equal(ev('extraRoll(c)'), false); assert.equal(js('extraFloor.due'), true);
  ev('wanted.stars = 0'); assert.equal(ev('extraRoll(c)'), true); assert.equal(js('extraFloor.due'), false);
});
test('it is between two real floors in any building', () => {
  const { js } = scene();
  for (let n = 2; n < 40; n++) for (const r of [0, 0.5, 0.999]) { const k = js(`extraBetween(${n}, ${r})`); assert.equal(k % 1, 0.5); assert.ok(k > 0 && k < (n < 3 ? 1 : n - 1), `${k} of ${n}`); }
});
test('the lift goes there, reads blank, and forgets it once you press anything else', () => {
  const { ev, js } = scene();
  ev('var c = liftNew(10); c.extra = 4.5; liftSend(c, 4.5); var seen = []; for (let k = 0; k < 400 && c.st !== "open"; k++) { liftStep(c, 0.05); seen.push(liftReads(c)); }');
  assert.deepEqual(js('[c.pos, c.st, extraAt(c), [...new Set(seen)]]'), [4.5, 'open', true, [' ']]);
  ev('c = liftNew(10); c.extra = 4.5; liftSend(c, 6); extraLeft(c)'); assert.deepEqual(js('[c.dest, c.extra, liftReads(c)]'), [6, null, 'L']);
  ev('c = liftNew(10); liftSend(c, 4.5)'); assert.equal(js('c.dest % 1'), 0, 'no other car stops between floors');
});
test('one door up there, ajar, with no number, the same one each time', () => {
  const { js } = scene();
  for (const kind of ['apts', 'hotel', 'tower', 'freightlobby', 'bellelobby']) {
    const doors = js(`extraDoors('${kind}', 4021, 3.5)`); assert.equal(doors.length, 1); assert.deepEqual([doors[0].name, doors[0].ajar], ['', true]);
    assert.deepEqual(js(`extraDoors('${kind}', 4021, 3.5)`), doors);
  }
});
test('the thing that is different is never one you have, and runs out', () => {
  const { js } = scene();
  for (const r of [0, 0.3, 0.6, 0.99]) { assert.notEqual(js(`extraThing([], ['petcat'], ${r})`), 'cat'); assert.ok(!['photo', 'plant'].includes(js(`extraThing(['photo', 'plant'], [], ${r})`))); }
  assert.equal(js('extraThing(EXTRA_THINGS)'), null); assert.equal(js("extraThing(['photo', 'plant', 'chair'], ['petcat'])"), null);
});
test('home changes the next time you are there: that home, once, and nothing else about it', () => {
  const { ev, js } = scene();
  ev("var h = { cell: 12, kind: 'home_studio', fridge: [], pets: ['petdog'] }; extraFloor.owed = { cell: 12, thing: 'plant' }");
  assert.equal(ev('extraSettle({ cell: 13 })'), false); assert.equal(ev('extraSettle(null)'), false); assert.equal(ev('extraSettle(h)'), true); assert.equal(ev('extraSettle(h)'), false);
  assert.deepEqual(js('h'), { cell: 12, kind: 'home_studio', fridge: [], pets: ['petdog'], odd: ['plant'] });
  ev("extraFloor.owed = { cell: null, thing: 'photo' }; extraSettle(null)"); assert.deepEqual(js('extraFloor.hotel'), ['photo']);
});
test('they are asleep at night, and what the fridge says is what you have', () => {
  const { js } = scene();
  assert.deepEqual(js('[extraDoing(23.5, 0.9), extraDoing(3, 0.9), extraDoing(12, 0.3), extraDoing(12, 0.9)]'), ['asleep', 'asleep', 'washing', 'telly']);
  assert.equal(js('extraFridge([])'), 'Nothing in it. Same as yours.');
  assert.match(js("extraFridge([{ id: 'milk' }, { id: 'milk' }, { id: 'eggs' }, { id: 'cheese' }])"), /and 1 more\. Same as yours\.$/);
  assert.ok(js('Object.values(EXTRA_SAYS).flat()').every(l => l.length < 70 && !l.includes('\u2014')));
});
test('the lift button: $60, one use, and pressing a second one wastes nothing', () => {
  const { ev, js } = scene();
  ev("buy('liftbutton'); buy('liftbutton')"); assert.equal(js('money'), 880);
  ev('useHeld({ indoors: true, rain: 0, headlines: [] })'); assert.deepEqual(js('[extraFloor.due, inv.length]'), [true, 1]);
  ev('held = 0; useHeld({ indoors: true, rain: 0, headlines: [] })'); assert.equal(js('inv.length'), 1);
});
test('the save has nothing in it till it has happened, comes back the same, and bad ones are dropped', () => {
  const { ev, js } = scene();
  assert.equal(ev('extraSave()'), undefined);
  ev("Object.assign(extraFloor, { day: 28, due: true, owed: { cell: 9, thing: 'cat' }, hotel: ['chair'] }); var s = JSON.parse(JSON.stringify(extraSave())); extraReset(); extraLoad(s)");
  assert.deepEqual(js('extraFloor'), { day: 28, due: true, owed: { cell: 9, thing: 'cat' }, hotel: ['chair'] });
  ev("extraLoad({ day: 'x', due: 1, owed: { cell: 9, thing: 'yacht' }, hotel: ['cat', 'cat', 4] })"); assert.deepEqual(js('extraFloor'), { day: null, due: false, owed: null, hotel: ['cat'] });
});
