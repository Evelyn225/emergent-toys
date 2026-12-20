'use strict';
// Betting on the night races (city/race-bets.js): X at a meet puts money on yourself with the bookie at odds from your
// record; win and he pays, lose and he keeps it. Against another player, a stake a side, the winner takes both.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');

function dragScene() {
  const { ev } = loadCity();
  ev(`tod = 23; money = 1000; loadRaces(null); raceStake = 0; mode = 'drive'; me = addCar({ type: 'sports', x: 100.5, y: 130, hx: 1, hy: 0, body: RED }); me.player = true;
    RACE_SPOTS = [{ id: 'drag', kind: 'drag', name: 'Test strip', x: 100, y: 130, hx: 1, hy: 0, line: raceLine([[100, 130], [140.23, 130], [150, 130]]), finish: [140.23, 130], end: 150 }];
    var run = (t, f) => { for (let k = 0; k < t * 30; k++) { T += 1 / 30; if (raceHold(me, f)) me.v = 0; stepRace(1 / 30); if (!race || race.over) break; } };
    var strip = () => { for (let k = 0; k < 30 * 12 && !race.over; k++) { T += 1 / 30; me.x += 4 / 30; me.ex = me.x; me.v = 4; stepRace(1 / 30); } };
    var again = () => { T += 7; stepRace(0); me.x = me.ex = 100.5; me.v = 0; };`);
  return ev;
}

test('the odds: about one in four at a sprint and one in two at the drag to start, less his cut; shorter as you win', () => {
  const ev = dragScene();
  assert.equal(ev('raceOddsText(raceOdds("sprint"))'), '5/2');
  assert.equal(ev('raceOddsText(raceOdds("drag"))'), '4/5');
  ev('raceRecords.book = { sprint: [10, 10], drag: [0, 12] }');
  assert.equal(ev('raceOddsText(raceOdds("sprint"))'), '1/5', 'won every one');
  assert.equal(ev('raceOddsText(raceOdds("drag"))'), '6/1', 'never won');
  assert.equal(ev('raceBetPays(250, [5, 2])'), 875);
  assert.equal(ev('raceBetPays(500, [1, 1])'), 1000);
});

test('X at a meet: up a step at a time, as far as you can cover on top of the entry, then round to nothing', () => {
  const ev = dragScene();
  assert.match(ev('racePromptText()'), /X: bet on yourself \(4\/5\)/);
  const steps = [];
  for (let k = 0; k < 4; k++) { ev('raceBetKey()'); steps.push(ev('raceStake')); }
  assert.deepEqual(steps, [100, 250, 500, 0], '$900 over the entry: up to $500');
  ev('raceBetKey(); raceBetKey()');
  assert.match(ev('msgText'), /Lou will take \$250(\.00)? on you at 4\/5: \$450(\.00)? back/);
  assert.match(ev('racePromptText()'), /X: \$250(\.00)? on you at 4\/5/);
  ev('money = 150'); ev('raceBetKey()');
  assert.equal(ev('raceStake'), 0); assert.match(ev('msgText'), /can't cover/);
  ev('me.v = 2'); assert.equal(ev('raceBetKey()'), true, 'still at the meet: says why');
  ev('me.x = me.ex = 200; mode = "drive"'); assert.equal(ev('raceBetKey()'), false, 'nowhere near a meet: X does nothing');
});

test('the drag with money on it: won, he pays the stake and the odds; a jump start, he keeps it; the record moves the odds', () => {
  const ev = dragScene();
  ev('raceStake = 500; raceJoin(); race.rivals[0].react = 9');
  assert.equal(ev('money'), 1000 - 100 - 500);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(race.bet)')), { stake: 500, odds: [4, 5], pays: 900 });
  ev('run(2.6, 0); raceHold(me, 1); strip()');
  assert.equal(ev('race.result.won'), true);
  assert.equal(ev('money'), 1000 - 100 - 500 + 250 + 900);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(raceBetLine(race.bet))')), ['Lou pays $900.00 ($500.00 at 4/5)', '#4f4']);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(raceRecords.book)')), { drag: [1, 1] });
  assert.equal(ev('raceStake'), 500, 'the same again next time');
  ev('again(); var m0 = money; raceJoin(); run(1.2, 0); raceHold(me, 1); strip()');
  assert.equal(ev('race.result.foul'), true);
  assert.equal(ev('money'), ev('m0') - 100 - 500);
  assert.match(ev('raceBetLine(race.bet)[0]'), /Lou keeps your \$500/);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(raceRecords.book)')), { drag: [1, 2] });
  // driving off the strip mid-race loses it too
  ev('again(); m0 = money; raceStake = 100; raceJoin(); race.phase = "go"; race.goT = T; raceEnd("left")');
  assert.equal(ev('money'), ev('m0') - 200);
  assert.equal(ev('race.bet.won'), false);
});

test('against another player: a stake a side, the winner takes both; not known when the race goes, it\'s handed back', () => {
  const ev = dragScene();
  const settle = (res, kind = 'drag') => JSON.parse(ev(`JSON.stringify((() => { money = 0; const r = { kind: '${kind}', spot: { kind: '${kind}' }, result: ${JSON.stringify(res)} };
    money = 1000; raceBetPlace(r, { vs: { id: 'p2' }, bet: 250 }); const m = money; raceBetSettle(r); const mid = money; raceBetSettle(r, true); return [m, mid, money, r.bet.won]; })())`));
  assert.deepEqual(settle({ won: true, vs: { name: 'Ana', beat: true } }), [750, 1250, 1250, true]);
  assert.deepEqual(settle({ won: false, vs: { name: 'Ana', beat: false } }), [750, 750, 750, false]);
  assert.deepEqual(settle({ lost: 'wrecked' }), [750, 750, 750, false]);
  assert.deepEqual(settle({ score: 9000, vs: { name: 'Ana', score: null } }, 'drift'), [750, 750, 1000, null], 'their score never came: your stake back');
  assert.deepEqual(settle({ score: 9000, vs: { name: 'Ana', score: 4000, beat: true } }, 'drift'), [750, 1250, 1250, true]);
  assert.deepEqual(settle({ score: 9000, vs: { name: 'Ana', out: true, beat: true } }, 'drift'), [750, 1250, 1250, true]);
});

test('the book loads checked', () => {
  const { ev } = loadCity();
  ev(`loadRaces({ book: { sprint: [3, 7], drag: [5, 2], drift: [1, 1] } })`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(raceRecords.book)')), { sprint: [3, 7] });
  ev(`loadRaces({ book: 'x' })`);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(raceRecords.book)')), {});
});
