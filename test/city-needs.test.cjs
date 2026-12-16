'use strict';
// ASCII City: hunger, thirst and health (city/needs.js), run headless in a vm.
const test = require('node:test');
const assert = require('node:assert');
const { loadCity } = require('./helpers/load-city.cjs');

test('food fills hunger and drink fills thirst; water is best for thirst, a meal is worth more than a snack', () => {
  const { ev } = loadCity();
  const j = e => JSON.parse(ev(`JSON.stringify(${e})`));
  const [burger, candy, water, beer, shake] = j("['burger', 'candy', 'water', 'beer', 'milkshake'].map(id => nourish(id, ITEMS[id]))");
  assert.ok(burger[0] > candy[0] && burger[1] === 0, 'a burger is a meal, and no drink');
  assert.ok(water[1] > beer[1] && water[0] === 0, 'water beats beer for thirst');
  assert.ok(shake[0] > 0 && shake[1] > 0, 'a milkshake counts for both');
  // eating every bite of a burger
  ev("needs.food = 10; needs.drink = 50; inv.length = 0; buy('burger'); held = 0; for (let k = 0; k < 4; k++) useHeld()");
  assert.ok(Math.abs(j('needs.food') - (10 + burger[0])) < 0.01 && j('needs.drink') === 50);
  assert.strictEqual(j('inv.length'), 0, 'all gone');
  // food heals a little; drink doesn't
  ev("needs.health = 50; buy('burger'); held = 0; for (let k = 0; k < 4; k++) useHeld()");
  assert.ok(Math.abs(j('needs.health') - (50 + burger[0] * j('FOOD_HEALS'))) < 0.01, 'a burger patches you up');
  ev("needs.health = 50; buy('water'); held = 0; for (let k = 0; k < 3; k++) useHeld()");
  assert.strictEqual(j('needs.health'), 50);
});

test('the meters run down in real time, thirst first; empty, you slow down but never lose health or pass out', () => {
  const { ev } = loadCity();
  const j = e => JSON.parse(ev(`JSON.stringify(${e})`));
  const run = (secs, canFaint = true) => ev(`(() => { let r = ''; for (let t = 0; t < ${secs}; t += 1) { const s = stepNeeds(1, ${canFaint}); if (s === 'faint') return 'faint'; if (s) r = s; } return r; })()`);
  ev('refillNeeds()');
  run(15 * 60);
  const [f, d] = j('[needs.food, needs.drink]');
  assert.ok(d < f && Math.abs(d - 75) < 1 && Math.abs(f - 81.25) < 1, `an hour drains thirst, 80 minutes hunger (${f}, ${d})`);
  assert.strictEqual(j('needs.health'), 100);
  ev('needs.drink = 0; needs.food = 80; needs.health = 100');
  assert.match(run(60), /DEHYDRATED.*slower/, 'warned');
  assert.strictEqual(j('needs.health'), 100, 'thirst alone never hurts you');
  ev('needs.drink = needs.food = 0; needs.health = 100');
  assert.notStrictEqual(run(60 * 60), 'faint', 'an hour with nothing: still on your feet');
  assert.strictEqual(j('needs.health'), 100);
  ev('needs.health = 50'); run(60);
  assert.strictEqual(j('needs.health'), 50, 'but an injury does not mend on an empty stomach');
  // the pace: a little off for each low meter, more when empty, a little extra well fed
  const pace = (food, drink) => j(`(needs.food = ${food}, needs.drink = ${drink}, needsMood().pace)`);
  assert.strictEqual(pace(50, 50), 1);
  assert.ok(pace(15, 50) < 1 && pace(15, 50) > .9, 'hungry: a little slower');
  assert.ok(pace(0, 50) < pace(15, 50), 'starving: slower still');
  assert.ok(pace(0, 0) >= .7, `both empty is a debuff, not a punishment (${pace(0, 0)})`);
  ev('fx.meal = fx.fed = 0');
  assert.strictEqual(pace(85, 85), 1, 'full meters alone are the baseline: the quickness is earned');
  ev("needs.food = 60; needs.drink = 60; buy('burger'); held = 0; useHeld(); buy('water'); held = inv.length - 1; useHeld()");
  assert.ok(j('fx.meal') > 0 && j('needsMood().pace') > 1, 'eat and drink yourself full: a little quicker for a while');
  ev('fx.meal = 0; fx.fed = 100');
  assert.ok(pace(80, 80) > 1, 'a perfect dish counts too');
  ev('fx.fed = 0');
  // injuries still put you in the hospital, with the bill
  ev('money = 60');
  assert.strictEqual(j('hospitalised()'), 60, 'the bill, or all you have');
  assert.deepStrictEqual(j('[money, needs.health, needs.drink >= 50]'), [0, 100, true]);
  // fed and watered, health comes back slowly; well fed, twice as fast
  ev('needs.food = needs.drink = 50; needs.health = 40'); run(60);
  const fed = j('needs.health') - 40;
  assert.ok(fed > 5 && fed < 10, `ten minutes from nothing to full (${fed})`);
  ev('needs.food = needs.drink = 100; needs.health = 40'); run(60);
  assert.ok(Math.abs(j('needs.health') - 40 - fed) < .5, 'full but not freshly fed: the usual rate');
  ev('needs.food = needs.drink = 100; needs.health = 40; fx.meal = 600'); run(60);
  assert.ok(Math.abs(j('needs.health') - 40 - fed * 2) < .5, 'freshly fed: twice as fast');
});

test('falls: a storey is nothing, a few storeys hurt, a tall building is the hospital', () => {
  const { ev } = loadCity();
  assert.strictEqual(ev('fallHurt(3.5)'), 0);
  assert.ok(ev('fallHurt(12)') > 20 && ev('fallHurt(12)') < 50);
  assert.ok(ev('fallHurt(30)') >= 100);
});

test('the bladder fills by itself and faster with drink, a beer more than water; the hospital empties it', () => {
  const { ev } = loadCity();
  const j = e => JSON.parse(ev(`JSON.stringify(${e})`));
  ev('needs.bladder = 0; for (let t = 0; t < 60; t++) stepNeeds(1, true)');
  const minute = j('needs.bladder');
  assert.ok(minute > 3 && minute < 6, `a few points a minute on its own (${minute})`);
  const after = id => ev(`needs.bladder = 0; inv.length = 0; buy('${id}'); held = 0; for (let k = 0; k < ITEMS['${id}'].uses; k++) useHeld(); needs.bladder`);
  const beer = after('beer'), water = after('water'), burger = after('burger');
  assert.ok(beer > water && water > 0 && burger === 0, `beer ${beer} > water ${water} > a burger ${burger}`);
  ev('needs.bladder = 100; money = 500; hospitalised()');
  assert.ok(j('needs.bladder') < 20);
});
