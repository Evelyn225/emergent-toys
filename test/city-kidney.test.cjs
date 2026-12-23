'use strict';
// Selling a kidney after nine, living without it, and buying it back (city/kidney.js); and what the backrooms shop has in from the market.
const test = require('node:test'), assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const scene = () => { const { ev } = loadCity(); ev("money = 100; dayNum = 7; tod = 22; wanted.stars = 0; wrongReset(); clearInventory(); kidneyLoad(null); needs.fit = 0; needs.health = 100; mode = 'walk'"); return { ev, js: code => JSON.parse(ev(`JSON.stringify(${code})`)) }; };

test('the pawnbroker takes one after nine, pays, and you have less health to your name', () => {
  const { ev, js } = scene();
  assert.equal(ev("tod = 12; stockFor('pawn', 'PAWN').includes('kidneysell')"), false); assert.equal(ev("tod = 22; stockFor('pawn', 'PAWN').includes('kidneysell')"), true);
  ev('wanted.stars = 1'); assert.equal(ev("buy('kidneysell')[0]"), false); ev('wanted.stars = 0');
  assert.equal(ev("buy('kidneysell')[0]"), true); assert.deepEqual(js('[money, maxHealth(), needs.health, inv.length]'), [2100, 75, 30, 0]);
  assert.equal(ev("stockFor('pawn', 'PAWN').includes('kidneysell')"), false); assert.equal(ev("buy('kidneysell')[0]"), false); assert.equal(js('money'), 2100);
});
test('from the next day it is at the night market and in the backrooms, and buying it from one takes it off the other', () => {
  for (const back of [false, true]) {
    const { ev, js } = scene(), both = () => js("[stockFor('', 'CURIOS').includes('kidney'), backshopStock(false).includes('kidney')]");
    assert.deepEqual(both(), [false, false]); ev("buy('kidneysell')"); assert.deepEqual(both(), [false, false], 'not the same night'); assert.equal(ev("money = 9000; buy('kidney')[0]"), false);
    ev('dayNum++'); assert.deepEqual(both(), [true, true]);
    ev('money = 2599'); assert.equal(ev("buy('kidney')[0]"), false); assert.equal(js('money'), 2599);
    if (back) ev("mode = 'room'; room = { kind: 'backrooms' }"); ev('money = 2700'); assert.equal(ev("buy('kidney')[0]"), true);
    assert.deepEqual(js('[money, maxHealth(), inv.length]'), [100, 100, 0]); assert.deepEqual(both(), [false, false]);
  }
});
test('it is remembered in the save, and only while it is gone; nonsense loads as having it', () => {
  const { ev, js } = scene();
  assert.equal(ev('kidneySave() === undefined'), true); ev("buy('kidneysell')"); assert.deepEqual(js('kidneySave()'), { sold: 7 });
  ev('kidneyLoad({ sold: 3 })'); assert.equal(ev('kidneyGone()'), true); for (const d of ['null', '{}', "{ sold: 'x' }", '4']) { ev(`kidneyLoad(${d})`); assert.equal(ev('kidneyGone()'), false, d); }
});
test('selling it is wrongness, but does not wake it; nobody can lift one off a shelf', () => {
  const { ev, js } = scene();
  ev("buy('kidneysell')"); assert.equal(js('wrong.level'), 0); ev('kidneyLoad(null); wrongWake(); wrong.level = 10'); ev("buy('kidneysell')"); assert.equal(js('wrong.level'), 16);
  assert.deepEqual(js("stealable(['kidney', 'kidneysell', 'duck'])"), ['duck']);
});
test('the backrooms shop has three things in from the night market, the same all day, and changes them', () => {
  const { js } = scene();
  const days = js('Array.from({ length: 40 }, (_, d) => backshopMarket(d))'), market = js("['STREET FOOD', 'CHARMS', 'CURIOS'].flatMap(w => stockFor('', w))");
  assert.deepEqual(days, js('Array.from({ length: 40 }, (_, d) => backshopMarket(d))'));
  for (const d of days) { assert.equal(new Set(d).size, 3); for (const id of d) assert.ok(market.includes(id), id); }
  assert.equal(new Set(days.flat()).size, market.length, 'everything turns up in the end');
  assert.ok(js('backshopStock(false).length') <= 9, 'a number key each');
});
