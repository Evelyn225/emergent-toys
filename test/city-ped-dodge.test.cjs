'use strict';
// People diving out of the way of a car (city/ped-dodge.js): somebody in its path who has time sees it, reacts, and
// dives clear, away from its line (or the other way if there's a wall); too close, and they freeze. Lane traffic,
// which stops for people, doesn't make anyone dive.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');

// an open square round (100, 100), you at the wheel heading east at v, somebody `ahead` units in front and `off` to the left
function scene(v, ahead, off = 0) {
  const { ev } = loadCity();
  ev(`for (let y = 90; y < 110; y++) for (let x = 90; x < 120; x++) map[idx(x, y)] = 0;
    cars.length = 0; people.length = 0; px = 100; py = 100;
    me = addCar({ type: 'car', x: 100, y: 100, hx: 1, hy: 0, body: RED }); me.player = true; me.v = ${v}; me.travelA = 0; mode = 'drive'; if (!cars.includes(me)) cars.push(me);
    var who = { x: ${100 + ahead}, y: ${100 - off}, path: [], hidden: false }; people.push(who);
    var run = (t, move = true) => { for (let k = 0; k < t * 50; k++) { T += 0.02; stepPedDodge(0.02, () => 0); if (who.down) who.down.t += 0.02; if (move) { me.x += me.v * 0.02; me.ex = me.x; } } }`);
  return ev;
}

test('in the path with time to see it: a moment to react, then a dive clear of its line, down a moment, up again', () => {
  const ev = scene(1.2, 2.2); // (about 1.6 s away at 43 km/h)
  ev('run(0.5)');
  assert.equal(ev('!!who.down'), false, 'still taking it in');
  ev('run(0.2)');
  assert.equal(ev('who.down && who.down.dive'), true, 'dived');
  ev('run(0.4)');
  assert.ok(Math.abs(ev('who.y - 100')) >= 0.2, `clear of its line: ${ev('who.y - 100')}`);
  assert.equal(Math.round(ev('who.x') * 100) / 100, 102.2, 'sideways, not along');
});

test('a dive goes away from the car\'s line, or the other way with a wall there', () => {
  let ev = scene(1.2, 2.2, 0.08); // (to its left: north, -y)
  ev('run(1.1)');
  assert.ok(ev('who.y') < 100 - 0.2, `away to the left: ${ev('who.y')}`);
  ev = scene(1.2, 2.2, 0.08);
  ev('me.y = me.ey = 100.15; who.y = 100.07; map[idx(102, 99)] = 1'); // (a wall just north of them)
  ev('run(1.1)');
  assert.ok(ev('who.y') > 100.15 + 0.2, `the other way, round the car's line: ${ev('who.y')}`);
});

test('too close to react, or a car going slowly, or lane traffic: no dive', () => {
  let ev = scene(2.6, 0.9); // (0.26 s away at 94 km/h)
  ev('run(0.3)');
  assert.equal(ev('!!(who.down && who.down.dive)'), false, 'frozen');
  ev = scene(0.3, 1);
  ev('run(1, false)');
  assert.equal(ev('!!who.down'), false, 'a crawl: nobody bothers');
  ev = scene(1.2, 2.2);
  ev('me.player = false; me = null; mode = "walk"; cars[0].ex = cars[0].x');
  ev('run(1, false)');
  assert.equal(ev('!!who.down'), false, 'lane traffic stops for them');
  ev = scene(1.2, 2.2, 0.4);
  ev('run(1)');
  assert.equal(ev('!!who.down'), false, 'off to the side: not in its path');
});

test('getting up, a word for you if you were driving', () => {
  const ev = scene(1.2, 2.2);
  ev('msgT = 0; msgText = ""; run(0.7); me.v = 0; run(1.6, false)');
  assert.match(ev('msgText'), /^"/);
});

test('an officer on foot dives too', () => {
  const ev = scene(1.2, 2.2);
  ev('people.length = 0; footCops.length = 0; footCops.push(who)');
  ev('run(0.8)');
  assert.equal(ev('!!(who.down && who.down.dive)'), true);
});

test('a car up on the pavement at speed: the people beside its way run for it; on the road, they don\'t', () => {
  const ev = scene(1.2, 1.2, 0.45);
  ev('var paved = false; roadBump = () => paved ? SUSPENSION.kerb : 0');
  ev('run(0.1, false)');
  assert.equal(ev('!!who.flee'), false, 'on the road: nobody runs');
  ev('paved = true; run(0.1, false)');
  assert.equal(ev('!!who.flee'), true, 'up on the pavement');
  assert.ok(ev('who.flee.y') < 0, `away from its line (they're to its left, -y): ${ev('who.flee.y')}`);
  assert.equal(ev('!!who.down'), false, 'not a dive: not in its way');
});
