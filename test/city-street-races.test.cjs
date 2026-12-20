'use strict';
// Night street races (city/street-races.js, DRIVING_PLAN.md tier 5): the route geometry, the drift scoring, the drag
// launch, the records in the save. The routes themselves come from the built world: see the browser test.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');

test('a route: where you are along it, and the point a distance along it, either side', () => {
  const { ev } = loadCity();
  const r = JSON.parse(ev(`JSON.stringify((() => {
    const line = raceLine([[10, 10], [30, 10], [30, 25]]);
    return { len: line.len, mid: raceProgress(line, 20, 10.4), round: raceProgress(line, 30.3, 18, 1),
      at: raceAt(line, 15, 0.5), after: raceAt(line, 27, 0.5) };
  })())`));
  assert.equal(r.len, 35);
  assert.equal(r.mid.s, 10); assert.ok(Math.abs(r.mid.off - 0.4) < 1e-9);
  assert.equal(r.round.seg, 1); assert.equal(r.round.s, 28);
  assert.deepEqual(r.at.slice(0, 4), [25, 10.5, 1, 0], 'half a unit right of eastward is south (+y)');
  assert.deepEqual(r.after.slice(0, 4), [29.5, 17, 0, 1], 'right of southward is west');
});

test('a sprint: checkpoints at the corners, every few blocks on a straight, and the finish; the start 3 units along', () => {
  const { ev } = loadCity();
  const s = JSON.parse(ev(`JSON.stringify((() => {
    const nodes = []; for (let k = 0; k <= 6; k++) nodes.push([20 + k, 20]); for (let k = 1; k <= 3; k++) nodes.push([26, 20 + k]);
    return raceSprintSpot(nodes, 'sprint0', 'Test sprint');
  })())`));
  assert.deepEqual([s.x, s.y, s.hx, s.hy], [164, 161, 1, 0]);
  assert.deepEqual(s.gates.map(g => [g.x, g.y, g.turn, g.last]), [[193, 161, false, false], [209, 161, true, false], [209, 185, false, true]]);
  assert.equal(s.line.len, 45 + 24);
});

// a drift run on a pad round (100, 100): you, sliding at `deg` degrees at v for t seconds
function driftScene() {
  const { ev } = loadCity();
  ev(`tod = 23; money = 1000; loadRaces(null); mode = 'drive'; me = addCar({ type: 'sports', x: 100, y: 100, hx: 1, hy: 0, body: RED }); me.player = true;
    RACE_SPOTS = [{ id: 'drift', kind: 'drift', name: 'Test drift', x: 100, y: 100, hx: 1, hy: 0, zone: [94, 94, 106, 106] }];
    var slide = (deg, v, t) => { for (let k = 0; k < t * 30 && race && !race.over; k++) { T += 1 / 30; me.travelA = deg * Math.PI / 180; me.v = v; stepDrift(1 / 30); } }`);
  return ev;
}

test('drift: points for the angle and the speed, a growing combo; banked when you straighten up, lost to a knock or a spin', () => {
  const ev = driftScene();
  assert.equal(ev('raceSpotNear() && raceJoin()'), true);
  assert.equal(ev('race.phase'), 'run');
  ev('slide(0, 2, 1)');
  assert.equal(ev('race.pending'), 0, 'driving straight scores nothing');
  ev('slide(35, 1.5, 4.1)');
  const p = ev('race.pending');
  assert.equal(ev('race.combo'), 3, 'two seconds a step');
  assert.ok(p > 4 * 30 * 1.5 * 1.8 * 1.5 && p < 4 * 30 * 1.5 * 1.8 * 3, `about 80 a second at 35 degrees and 54 km/h, times the combo: ${p}`);
  ev('slide(0, 1.5, 1)');
  assert.ok(Math.abs(ev('race.score') - p) < 1, 'banked');
  assert.deepEqual([ev('race.pending'), ev('race.combo')], [0, 1]);
  ev('slide(35, 1.5, 2); me.dmg = (me.dmg || 0) + 5; slide(35, 1.5, 1 / 30)');
  assert.equal(ev('race.lostWhy'), 'crashed'); assert.ok(Math.abs(ev('race.score') - p) < 1, 'what was banked stays banked');
  ev('slide(35, 1.5, 2); slide(130, 1.5, 1 / 30)');
  assert.equal(ev('race.lostWhy'), 'spun out');
  ev('slide(35, 1.5, 0.5)');
  ev('slide(35, 0.5, 1)');
  assert.ok(ev('race.pending') === 0, 'too slow to count, and what was pending banks');
});

test('drift: a medal pays once; the best score is kept; leaving the pad for 3 s ends it early', () => {
  const ev = driftScene();
  assert.equal(ev('raceJoin()'), true); ev('slide(50, 2.2, 61)');
  const r = JSON.parse(ev('JSON.stringify(race.result)'));
  assert.ok(r.score > RACE_MEDAL(ev, 1), `a long, fast slide is silver at least: ${r.score}`);
  assert.equal(r.early, false);
  assert.equal(ev('money'), 1000 + ev('RACE.drift.pay.slice(0, race.result.medal).reduce((p, q) => p + q, 0)'));
  assert.equal(ev('raceRecords.drift'), r.score);
  ev('T += 7; stepRace(0)'); assert.equal(ev('race'), null, 'the result shows a while, then goes');
  const before = ev('money');
  ev('me.v = 0'); assert.equal(ev('raceJoin()'), true); ev('slide(50, 2.2, 61)');
  assert.equal(ev('money'), before, 'the same medal again pays nothing');
  ev('T += 7; stepRace(0); me.v = 0'); assert.equal(ev('raceJoin()'), true); ev('slide(35, 1.5, 2); me.x = 120; slide(35, 1.5, 3.1)');
  assert.equal(ev('race.result.early'), true);
  assert.equal(ev('raceRecords.drift'), r.score, 'a worse run leaves the record');
});
const RACE_MEDAL = (ev, k) => ev(`RACE.drift.medals[${k}]`);

test('joining: only at night, only in a car that is stopped, and it costs the entry', () => {
  const ev = driftScene();
  ev(`RACE_SPOTS.push({ id: 'drag', kind: 'drag', name: 'Test strip', x: 100, y: 130, hx: 1, hy: 0, line: raceLine([[100, 130], [140.23, 130], [150, 130]]), finish: [140.23, 130], end: 150 })`);
  ev('me.x = me.ex = 100.5; me.y = me.ey = 130; tod = 14');
  assert.match(ev('racePromptText()'), /meet here after 21:00/);
  assert.equal(ev('raceJoin()'), false);
  ev('tod = 23; me.v = 1');
  assert.match(ev('racePromptText()'), /stop to join/);
  ev('me.v = 0; money = 50');
  assert.match(ev('racePromptText()'), /E: a 402 m drag · \$100\.00 in, \$250\.00 to win/);
  assert.equal(ev('raceJoin()'), true); assert.equal(ev('race'), null, 'broke: not in');
  ev('money = 500');
  assert.equal(ev('raceJoin()'), true);
  assert.deepEqual([ev('money'), ev('race.phase'), ev('race.rivals.length'), ev('race.rivals[0].car.racer')], [400, 'tree', 1, true]);
  assert.equal(ev('racePromptText()'), '', 'no prompt while racing');
});

test('the drag: held on the tree; throttle before the green is a foul; the timeslip from the launch, a record kept', () => {
  const ev = driftScene();
  ev(`RACE_SPOTS = [{ id: 'drag', kind: 'drag', name: 'Test strip', x: 100, y: 130, hx: 1, hy: 0, line: raceLine([[100, 130], [140.23, 130], [150, 130]]), finish: [140.23, 130], end: 150 }];
    me.x = me.ex = 100.5; me.y = me.ey = 130; me.v = 0; raceJoin(); race.rivals[0].react = 9; // (the rival asleep at the light)
    var run = (t, f) => { for (let k = 0; k < t * 30; k++) { T += 1 / 30; if (raceHold(me, f)) me.v = 0; stepRace(1 / 30); if (!race || race.over) break; } }`);
  ev('run(0.4, 1)');
  assert.equal(ev('race.phase'), 'tree', 'a rev in the first half second off the line is allowed');
  ev('run(1.1, 0)');
  assert.equal(ev('raceHold(me, 0)'), true, 'held');
  ev('run(1.1, 0)');
  assert.equal(ev('race.phase'), 'go', 'green at 2.5 s');
  ev('run(0.3, 0); var late = T - race.goT; raceHold(me, 1)');
  assert.ok(ev('late') > 0.3 && ev('race.launch') === ev('late'), `the reaction time is from the green: ${ev('race.launch')}`);
  // down the strip at a steady 4 units a second (144 km/h)
  ev('for (let k = 0; k < 30 * 12 && !race.over; k++) { T += 1 / 30; me.x += 4 / 30; me.ex = me.x; me.v = 4; stepRace(1 / 30); }');
  const r = JSON.parse(ev('JSON.stringify(race.result)'));
  assert.equal(r.won, true); assert.equal(r.foul, false);
  assert.ok(Math.abs(r.et - 40.23 / 4) < 0.05, `402 m from the line at 144 km/h, timed from the launch: ${r.et}`);
  assert.ok(r.splits.sixty && r.splits.eighth && r.splits.quarter);
  assert.equal(ev('money'), 1000 - 100 + 250);
  assert.ok(Math.abs(ev('raceRecords.drag.et') - r.et) < 1e-9);
  // a jump start
  ev('T += 7; stepRace(0); me.x = me.ex = 100.5; me.v = 0; raceJoin(); run(1.2, 0); raceHold(me, 1)');
  assert.equal(ev('race.foul'), true);
  ev('for (let k = 0; k < 30 * 12 && !race.over; k++) { T += 1 / 30; me.x += 4 / 30; me.ex = me.x; me.v = 4; stepRace(1 / 30); }');
  assert.deepEqual([ev('race.result.won'), ev('race.result.foul'), ev('race.result.prize')], [false, true, 0]);
});

test('records load checked: bad numbers and unknown routes are dropped, a race under way is not restored', () => {
  const { ev } = loadCity();
  ev(`loadRaces({ best: { sprint0: 81.5, sprint9: -3, bogus: 50, sprint1: 'x' }, wins: 3.7, races: -1, drag: { et: 11.2, trap: 5.1 }, drift: 6400, medal: 9 })`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(raceRecords)')), { best: { sprint0: 81.5 }, wins: 3, races: 0, drag: { et: 11.2, trap: 5.1 }, drift: 6400, medal: 3, champ: 0, series: null, book: {} });
  ev(`loadRaces({ drag: { et: 0, trap: 4 }, drift: NaN })`);
  assert.deepEqual([ev('raceRecords.drag'), ev('raceRecords.drift'), ev('race')], [null, 0, null]);
  ev('loadRaces("junk")');
  assert.equal(ev('raceRecords.wins'), 0);
});

test('the drift pad: the Docks container yard, laid out with no containers in it and only the fence round it', () => {
  const { ev } = loadCity();
  const r = JSON.parse(ev(`JSON.stringify((() => {
    const b = driftPadBlock(), yard = SUPER.find(r => r[4] === 'yard' && r[0] !== b.x0);
    const count = (k, [x0, y0, x1, y1]) => solids.filter(o => o.kind === k && o.x >= x0 * 8 && o.x <= (x1 + 1) * 8 && o.y >= y0 * 8 && o.y <= (y1 + 1) * 8).length;
    const pad = [b.x0, b.y0, b.x1, b.y1];
    return { b, pad: [count('container', pad), count('chain', pad)], other: [count('container', yard), count('chain', yard)], spot: raceDriftSpot() };
  })())`));
  assert.equal(r.b.docks, true);
  assert.ok(r.other[0] > 10, 'the other yard full of containers');
  assert.equal(r.pad[0], 0, 'none in the pad');
  assert.equal(r.pad[1], r.other[1] / 2, 'the outer half of the fences only');
  assert.equal(r.spot.name, 'Docks yard drift');
  assert.ok(r.spot.zone[2] - r.spot.zone[0] > 13 && r.spot.zone[3] - r.spot.zone[1] > 13, 'a pad more than 130 m a side');
});

test('the police: a cruiser seeing you racing, or the race called in a while after the off; one star, the race goes on; no joining while wanted', () => {
  const ev = driftScene();
  ev(`RACE_SPOTS.push({ id: 'drag', kind: 'drag', name: 'Test strip', x: 100, y: 130, hx: 1, hy: 0, line: raceLine([[100, 130], [140.23, 130], [150, 130]]), finish: [140.23, 130], end: 150 })`);
  // how often it's called in, and when
  assert.equal(ev('raceCallAt("sprint", 0.5)'), null, '70% of races nobody calls it in');
  assert.equal(ev('raceCallAt("sprint", 0.1, 0)'), 15); assert.equal(ev('raceCallAt("sprint", 0.1, 1)'), 45);
  assert.equal(ev('raceCallAt("drift", 0)'), null, 'never on the drift pad');
  // a race under way, called in at 8 s
  ev('me.x = me.ex = 100.5; me.y = me.ey = 130; me.v = 0; clearWanted(); raceJoin(); race.phase = "go"; race.goT = T; race.callAt = 8');
  ev('me.v = 2; T += 5'); assert.equal(ev('raceCops(race, me)'), null);
  ev('T += 3.5'); assert.equal(ev('raceCops(race, me)'), 'called');
  assert.equal(ev('wanted.stars'), 1); assert.equal(ev('wanted.crime'), 'street racing'); assert.equal(ev('wanted.onScene'), false, 'called in: they\'re on their way');
  assert.match(ev('msgText'), /called the race in/);
  assert.equal(ev('raceCops(race, me)'), null, 'once a race'); assert.equal(ev('race.over'), undefined, 'the race goes on');
  // wanted: can't join the next one
  ev('race = null; me.v = 0');
  assert.match(ev('racePromptText()'), /nobody races with the police after you/);
  ev('money = 500'); assert.equal(ev('raceJoin()'), true); assert.equal(ev('race'), null); assert.equal(ev('money'), 500, 'not charged');
  // a cruiser looking straight at you at speed, nothing between: seen
  ev('for (let y = 126; y < 134; y++) for (let x = 96; x < 108; x++) map[idx(x, y)] = 0');
  ev('clearWanted(); raceJoin(); race.phase = "go"; race.goT = T; race.callAt = null');
  ev('cars.push(addCar({ kind: "police", type: "car", x: 103, y: 130, hx: -1, hy: 0, patrol: true, body: BLUE }))');
  ev('me.v = 0.5'); assert.equal(ev('raceCops(race, me)'), null, 'rolling slowly by: nothing to see');
  ev('me.v = 2'); assert.equal(ev('raceCops(race, me)'), 'seen');
  assert.deepEqual([ev('wanted.stars'), ev('wanted.onScene')], [1, true]);
});


test('the night series: the three sprints in a night score points against the same regulars; the most points takes the bonus', () => {
  const ev = driftScene();
  ev(`RACE_SPOTS = [0, 1, 2].map(k => ({ id: 'sprint' + k, kind: 'sprint', name: 'Sprint ' + k, x: 100, y: 100 + k * 20, hx: 1, hy: 0,
      line: raceLine([[100, 100 + k * 20], [140, 100 + k * 20]]), gates: [{ x: 140, y: 100 + k * 20, s: 40, last: true }] }));
    dayNum = 10; tod = 22; money = 5000;
    // a sprint at meet k: the regulars cross the line in the order given (names), you after 'after' of them, or not at all (null)
    var sprint = (k, order, after) => {
      me.x = me.ex = 100.5; me.y = me.ey = 100 + k * 20; me.v = 0; race = null;
      assert(raceJoin(), 'joined'); race.phase = 'go'; race.goT = T; race.callAt = null;
      order.forEach((n, j) => { const v = race.rivals.find(v => v.name === n); v.done = 1 + j; v.s = 40; });
      race.rivals.forEach(v => { if (v.done == null) v.s = 10; });
      if (after == null) raceEnd('left'); else { race.done = null; race.s = 39; race.rivals.filter(v => !order.slice(0, after).includes(v.name)).forEach(v => { v.done = null; v.s = 30 - order.indexOf(v.name); }); T += after + 0.5; raceFinish(); }
      return JSON.parse(JSON.stringify(race.result));
    };
    var assert = (x, m) => { if (!x) throw new Error(m); };`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify((raceJoin(), race.rivals.map(v => v.name)))')), ['Dex', 'Marisol', 'Kofi'], 'the regulars, one to a slot');
  assert.match(ev('race = null, me.x = me.ex = 100.5, racePromptText()'), /night series: 3 sprints, \$1,?000\.00 to the winner/);
  // round 1: you win (10), Marisol, Kofi, Dex
  let r = JSON.parse(ev('JSON.stringify(sprint(0, ["Marisol", "Kofi", "Dex"], 0))'));
  assert.equal(r.place, 1);
  assert.deepEqual(r.series.table, [['You', 10], ['Marisol', 6], ['Kofi', 4], ['Dex', 2]]);
  assert.deepEqual([r.series.round, r.series.of, r.series.last], [1, 3, false]);
  assert.match(ev('me.x = me.ex = 100.5; me.y = me.ey = 100; me.v = 0; race = null; racePromptText()'), /run tonight: not for the series/);
  assert.match(ev('me.y = me.ey = 120; racePromptText()'), /series 1\/3: you 10 pts, leading/);
  // a sprint run again doesn't count
  ev('sprint(0, ["Kofi", "Dex", "Marisol"], 3)');
  assert.equal(ev('race.result.series'), undefined);
  // round 2: you drop out; Marisol wins
  r = JSON.parse(ev('JSON.stringify(sprint(1, ["Marisol", "Dex", "Kofi"], null))'));
  assert.deepEqual(r.series.table, [['Marisol', 16], ['You', 10], ['Dex', 8], ['Kofi', 8]], 'level on points: Dex has a second, Kofi none');
  // round 3: Marisol, you, ...: level on 16, she has more wins
  ev('var before = money');
  r = JSON.parse(ev('JSON.stringify(sprint(2, ["Marisol", "Dex", "Kofi"], 1))'));
  assert.deepEqual(r.series.table.slice(0, 2), [['Marisol', 26], ['You', 16]]);
  assert.deepEqual([r.series.last, r.series.champ, r.series.place, r.series.bonus], [true, false, 2, 0]);
  assert.equal(ev('money - before'), 150 - 100, 'the second place prize only (less the entry)');
  assert.match(ev('me.y = me.ey = 140; race = null; racePromptText()'), /the series is run for tonight/);
  // the next night it starts over; this time you win all three and take the bonus
  ev('tod = 3; dayNum = 11'); assert.match(ev('racePromptText()'), /the series is run for tonight/, 'still the same night at 3 in the morning');
  ev('tod = 21.5');
  assert.match(ev('racePromptText()'), /night series: 3 sprints/);
  ev('sprint(0, ["Dex", "Kofi", "Marisol"], 0); sprint(1, ["Dex", "Kofi", "Marisol"], 0); before = money');
  r = JSON.parse(ev('JSON.stringify(sprint(2, ["Dex", "Kofi", "Marisol"], 0))'));
  assert.deepEqual([r.series.champ, r.series.bonus, r.series.table[0]], [true, 1000, ['You', 30]]);
  assert.equal(ev('money - before'), 500 + 1000 - 100);
  assert.equal(ev('raceRecords.champ'), 1);
  // kept in the save, checked
  const saved = ev('JSON.stringify(raceRecords)');
  ev(`loadRaces(${saved})`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(raceRecords.series)')), JSON.parse(saved).series);
  ev(`loadRaces({ champ: 2, series: { night: 11, done: ['sprint0', 'bogus'], res: { You: [1], Dex: [2, 1, 3], Kofi: [-1] } } })`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(raceRecords.series)')), { night: 11, done: ['sprint0'], res: { You: [1] } }, 'more places than sprints run, or a bad place: dropped');
  assert.equal(ev('raceRecords.champ'), 2);
});
