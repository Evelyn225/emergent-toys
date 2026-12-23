'use strict';
// The shop in the backrooms (city/backroom-shop.js): its hours, Tuesday, the tin, the jar, and lost property.
const test = require('node:test'), assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const scene = () => { const { ev } = loadCity(); ev('money = 1000; dayNum = 7; tod = 12; wrongReset(); clearInventory(); seized.length = 0'); return { ev, js: code => JSON.parse(ev(`JSON.stringify(${code})`)) }; };
const NEAR = '{ indoors: true, rain: 0, headlines: [] }';

test('nine to five, Monday to Friday', () => {
  const { js } = scene();
  assert.deepEqual(js('[[0, 9], [4, 16.99], [11, 12]].map(e => backshopOpen(...e))'), [true, true, true]);
  assert.deepEqual(js('[[0, 8.99], [0, 17], [5, 12], [6, 12], [3, 2]].map(e => backshopOpen(...e))'), [false, false, false, false, false]);
});
test('Tuesday is always the next one, 9:00, and never today', () => {
  const { ev, js } = scene();
  for (let d = 7; d < 14; d++) {
    ev(`money = 200; dayNum = ${d}; tod = 16`); assert.equal(ev("buy('tuesday')[0]"), true);
    const [day, t, left, bag] = js('[dayNum, tod, money, inv.length]'); assert.equal(day % 7, 1); assert.ok(day > d && day <= d + 7, `${d} -> ${day}`); assert.deepEqual([t, left, bag], [9, 0, 0]);
  }
  ev('money = 199; dayNum = 7; tod = 12'); assert.equal(ev("buy('tuesday')[0]"), false);
  ev('money = 500; wanted.stars = 1'); assert.equal(ev("buy('tuesday')[0]"), false); assert.deepEqual(js('[money, dayNum]'), [500, 7]);
});
test('no Tuesdays when the clock is shared', () => {
  const { js } = scene();
  assert.equal(js('backshopStock(false)').includes('tuesday'), true); assert.deepEqual(js('backshopStock(true).slice(0, 6)'), ['ownumbrella', 'plaintin', 'quietjar', 'liftbutton', 'housedoor', 'spareyou']);
});
test('the tin fills you up from nothing, and nobody says what it was', () => {
  const { ev, js } = scene();
  ev("needs.food = 0; buy('plaintin')"); const [line] = js(`useHeld(${NEAR})`);
  assert.deepEqual(js('[needs.food, inv.length, money]'), [100, 0, 998]); assert.match(line, /don't find out/);
});
test('the jar is one minute, used once; the umbrella is an umbrella, and yours', () => {
  const { ev, js } = scene();
  ev('T = 50'); assert.equal(ev('quietNow()'), false); ev(`buy('quietjar'); useHeld(${NEAR})`);
  assert.deepEqual(js('[quietNow(), inv.length]'), [true, 0]); ev('T = 109'); assert.equal(ev('quietNow()'), true); ev('T = 110'); assert.equal(ev('quietNow()'), false);
  ev('T = 3'); assert.equal(ev('quietNow()'), false, 'a clock that went back does not mute the game');
  ev("buy('ownumbrella')"); assert.deepEqual(js("[isUmbrella(heldItem()), isUmbrella({ id: 'umbrella' }), isUmbrella(null)]"), [true, true, false]);
  assert.match(js(`useHeld(${NEAR})`)[0], /your name/); assert.match(js("useHeld({ indoors: false, rain: 1, headlines: [] })")[0], /rain/);
  assert.ok(ev("sellPrice({ id: 'ownumbrella' }, 0.4)") < 4, 'no money in taking it to the pawn shop');
});
test('lost property: the best three of what they took, half price, each once', () => {
  const { ev, js } = scene();
  ev("for (const id of ['duck', 'boombox', 'umbrella', 'skateboard', 'key_car_van']) carryItem({ id, uses: 0 }); goToJail(); lostSort()");
  assert.deepEqual(js('seized.map(i => [i.id, lostPrice(i)])'), [['skateboard', 30], ['boombox', 22.5], ['umbrella', 6]]);
  assert.equal(ev('lostBuy(1)[0]'), true); assert.deepEqual(js('[money, inv.map(i => i.id), seized.map(i => i.id)]'), [977.5, ['boombox'], ['skateboard', 'umbrella']]);
  ev('money = 1'); assert.equal(ev('lostBuy(0)[0]'), false); assert.equal(ev('lostBuy(7)[0]'), false);
  ev("money = 99; while (inv.length < INV_SIZE) carryItem({ id: 'duck', uses: 0 })"); assert.equal(ev('lostBuy(0)[0]'), false); assert.deepEqual(js('[money, seized.length]'), [99, 2]);
});
