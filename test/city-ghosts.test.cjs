'use strict';
// Ghost replays (city/ghosts.js, DRIVING_PLAN.md tier 5): a best run is recorded and played back on the next try, on
// foot (a courier rooftop run) and in a car (a night sprint), with the gap to it in a sprint; kept and checked on load;
// another player's quicker one, sent over (net-race.js), runs in place of yours.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');

// a courier run on the roofs: from `back` units west of the recipient, walking east to them in `secs` seconds
function courierScene() {
  const { ev } = loadCity();
  ev(`var route = COURIER_ROUTES[0], R = route.recipient;
    var courierRun = (secs, back = 6, street = false) => {
      mode = 'room'; startCourier(route.id); mode = 'roof'; roofH = R.z; body.z = 0;
      const n = Math.round(secs * 30);
      for (let k = 0; k <= n; k++) {
        const f = k / n; px = R.x - back * (1 - f); py = R.y; a = 0; body.mx = back / secs; body.my = 0;
        if (street && k === 30) courierJob.street = true;
        if (k) { T += 1 / 30; stepCourier(1 / 30); }
        stepGhosts();
      }
      return finishCourier();
    }`);
  return ev;
}

test('a courier run: the best is recorded and runs again beside you on the next, where you were when', () => {
  const ev = courierScene();
  const done = JSON.parse(ev('JSON.stringify(courierRun(20))'));
  assert.equal(done.street, false);
  const g = JSON.parse(ev('JSON.stringify(ghosts["courier:" + route.id])'));
  assert.equal(g.kind, 'foot'); assert.ok(Math.abs(g.secs - 20) < 0.02, `the run's time: ${g.secs}`);
  assert.equal(g.pts.length / 5, Math.floor(20 / 0.2) + 2, 'a sample every 0.2 s and one at the finish');
  // the next run: the ghost where you were at the same moment, walking
  ev(`mode = 'room'; startCourier(route.id); mode = 'roof'; px = R.x - 30; py = R.y`);
  for (const t of [0, 3.33, 10.05, 19.9]) {
    const v = JSON.parse(ev(`courierJob.took = ${t}; JSON.stringify(ghostView())`));
    assert.ok(Math.abs(v.x - (ev('R.x') - 6 * (1 - t / 20))) < 0.02 && Math.abs(v.y - ev('R.y')) < 0.01, `at ${t} s: ${v.x}`);
    assert.ok(Math.abs(v.z - ev('R.z')) < 0.01);
    assert.equal(v.kind, 'foot'); assert.equal(v.p, 1, 'walking (0.3 u/s)');
  }
  assert.ok(ev('courierJob.took = 20.5; !!ghostView()'), 'it waits at the finish a moment');
  assert.equal(ev('courierJob.took = 21.5; ghostView()'), null, 'then it goes');
  assert.equal(ev('courierJob.took = 5; settings.ghosts = false; ghostView()'), null, 'off in the pause menu');
  ev('settings.ghosts = true; cancelCourier()');
  // slower: not a best, the ghost kept as it was
  ev('courierRun(25)');
  assert.ok(Math.abs(ev('ghosts["courier:" + route.id].secs') - 20) < 0.02);
  // quicker, but down on the street on the way (no best time, so no ghost)
  ev('courierRun(12, 6, true)');
  assert.ok(Math.abs(ev('ghosts["courier:" + route.id].secs') - 20) < 0.02);
  // quicker on the roofs: the new ghost
  ev('courierRun(15, 4)');
  assert.ok(Math.abs(ev('ghosts["courier:" + route.id].secs') - 15) < 0.02);
  assert.equal(ev('ghostRun()'), null, 'nothing under way');
});

test('a sprint: the ghost car on the line, and how far ahead or behind it you are', () => {
  const { ev } = loadCity();
  ev(`tod = 23; money = 2000; loadRaces(null); mode = 'drive'; me = addCar({ type: 'sports', x: 0, y: 0, hx: 1, hy: 0, body: RED }); me.player = true;
    const nodes = []; for (let k = 0; k <= 6; k++) nodes.push([20 + k, 20]); for (let k = 1; k <= 3; k++) nodes.push([26, 20 + k]);
    RACE_SPOTS = [raceSprintSpot(nodes, 'sprint0', 'Test sprint')];
    var S = RACE_SPOTS[0];
    var sprint = (v, look) => {
      me.x = me.ex = S.x; me.y = me.ey = S.y; me.v = 0; me.look = look;
      if (!raceJoin()) throw new Error('not joined');
      for (const rv of race.rivals) rv.car.x = rv.car.ex = -500; // (the rivals out of it)
      race.rivals = [];
      let d = 3, gaps = [];
      for (let k = 0; k < 30 * 120 && race && !race.over; k++) {
        T += 1 / 30;
        if (race.phase === 'go') { d += v / 30; const p = raceAt(S.line, d); me.x = me.ex = p[0]; me.y = me.ey = p[1]; me.hx = p[2]; me.hy = p[3]; me.v = v; }
        stepRace(1 / 30); stepGhosts();
        if (race && !race.over && race.phase === 'go' && k % 30 === 0) gaps.push(ghostGap());
      }
      const res = race.result; T += 7; stepRace(0);
      return { res, gaps };
    }`);
  const first = JSON.parse(ev(`JSON.stringify(sprint(4, { stripe: WHITE }))`));
  assert.equal(first.res.record, true);
  assert.ok(first.gaps.every(g => g === null), 'no ghost the first time');
  const g = JSON.parse(ev('JSON.stringify(ghosts.sprint0)'));
  assert.equal(g.kind, 'car'); assert.equal(g.car.type, 'sports'); assert.equal(g.car.look.stripe, ev('WHITE'));
  assert.ok(Math.abs(g.secs - first.res.time) < 0.01);
  // slower (3 u/s): behind it, and further behind as it goes, by about the time the speeds would say
  const slow = JSON.parse(ev(`JSON.stringify(sprint(3))`));
  const gs = slow.gaps.filter(x => x != null);
  assert.ok(gs.length > 10 && gs.every((x, k) => k === 0 || x >= gs[k - 1] - 0.02), `the gap grows: ${gs.map(x => x.toFixed(2))}`);
  const at10 = gs[10]; // (11 s in: you've gone 33, it went 33 at 8.25 s)
  assert.ok(Math.abs(at10 - (11 - 33 / 4)) < 0.25, `behind by ${at10}`);
  assert.equal(slow.res.record, false);
  assert.ok(Math.abs(ev('ghosts.sprint0.secs') - first.res.time) < 0.01, 'the ghost is still the best run');
  // and on the grid it sits on the line with you, in its place
  ev('me.x = me.ex = S.x; me.y = me.ey = S.y; me.v = 0; raceJoin()');
  const grid = JSON.parse(ev('JSON.stringify(ghostView())'));
  assert.ok(grid && Math.hypot(grid.x - ev('me.x'), grid.y - ev('me.y')) < 0.05, 'on the grid where you started');
  assert.equal(ev('ghostGap()'), null);
  // faster: ahead (negative), and the new best
  ev('T += 7; raceEnd("left"); T += 7; stepRace(0)');
  const fast = JSON.parse(ev(`JSON.stringify(sprint(5))`));
  assert.ok(fast.gaps.filter(x => x != null).slice(3).every(x => x < 0), 'ahead of it');
  assert.equal(fast.res.record, true);
  assert.ok(ev('ghosts.sprint0.secs') < g.secs - 1);
});

test('the drag: your best run on the strip, from the green, in your lane; the gap on the way down; a jumped start keeps nothing', () => {
  const { ev } = loadCity();
  ev(`tod = 23; money = 5000; loadRaces(null); mode = 'drive'; me = addCar({ type: 'sports', x: 100.5, y: 130, hx: 1, hy: 0, body: RED }); me.player = true;
    RACE_SPOTS = [{ id: 'drag', kind: 'drag', name: 'Test strip', x: 100, y: 130, hx: 1, hy: 0, line: raceLine([[100, 130], [140.23, 130], [150, 130]]), finish: [140.23, 130], end: 150 }];
    var drag = (v, jump = false) => {
      me.x = me.ex = 100.5; me.y = me.ey = 130; me.v = 0;
      if (!raceJoin()) throw new Error('not joined');
      race.rivals[0].react = 99;
      const y0 = me.y, gaps = [], view = [];
      for (let k = 0; k < 30 * 30 && race && !race.over; k++) {
        T += 1 / 30;
        if (jump && race.phase === 'tree' && T - race.t0 > 1.2) raceHold(me, 1);
        if (race.phase === 'go' && T >= race.goT) { me.x += v / 30; me.ex = me.x; me.v = v; }
        stepRace(1 / 30); stepGhosts();
        if (race && !race.over && k % 15 === 0) { gaps.push(ghostGap()); const g = ghostView(); view.push(g && [g.x, g.y]); }
      }
      const res = race.result; T += 7; stepRace(0);
      return { res, gaps, view, y0 };
    }`);
  const first = JSON.parse(ev('JSON.stringify(drag(4))'));
  assert.equal(first.res.record, true);
  const g = JSON.parse(ev('JSON.stringify(ghosts.drag)'));
  assert.equal(g.kind, 'car');
  assert.ok(Math.abs(g.secs - (first.res.et + (first.res.react ?? 0))) < 0.05, `timed from the green: ${g.secs}`);
  const slow = JSON.parse(ev('JSON.stringify(drag(3))'));
  const gs = slow.gaps.filter(x => x != null);
  assert.ok(gs.length > 4 && gs.at(-1) > 1, `behind it, more so down the strip: ${gs.map(x => x.toFixed(2))}`);
  const v = slow.view.filter(Boolean);
  assert.ok(v.length > 4 && v.every(p => Math.abs(p[1] - slow.y0) < 0.01), 'in your lane');
  assert.ok(v.some(p => p[0] > 104), 'and down the strip ahead of you');
  assert.ok(Math.abs(ev('ghosts.drag.secs') - g.secs) < 1e-9, 'slower: the ghost kept as it was');
  ev('raceRecords.drag = null'); // (so a jumped start would be a record, if it counted)
  const jumped = JSON.parse(ev('JSON.stringify(drag(6, true))'));
  assert.equal(jumped.res.foul, true);
  assert.ok(Math.abs(ev('ghosts.drag.secs') - g.secs) < 1e-9, 'a jumped start keeps no ghost');
  // against another player: over the line, rolling on while their time comes; the ghost ends where you crossed
  const vs = JSON.parse(ev(`JSON.stringify((() => {
    me.x = me.ex = 100.5; me.y = me.ey = 130; me.v = 0; raceRecords.drag = null;
    raceJoin({ vs: { id: 'p2', name: 'Ana' }, slot: [-0.4, 0], other: [0.4, 0] });
    const h = race.rivals[0];
    for (let k = 0; k < 30 * 30 && race && !race.over; k++) {
      T += 1 / 30;
      if (race.phase === 'go' && T >= race.goT) { me.x += 5 / 30; me.ex = me.x; me.v = 5; }
      if (race.waitT != null && T - race.waitT > 2) h.done = 30;
      stepRace(1 / 30); stepGhosts();
    }
    const g = ghosts.drag, n = g.pts.length / 5;
    return { won: race.result.won, secs: g.secs, last: g.pts[5 * (n - 1)], before: g.pts[5 * (n - 2)], me: me.x };
  })())`));
  assert.equal(vs.won, true);
  assert.ok(Math.abs(vs.last - 140.23) < 0.2 && vs.me > 148, `the last sample at the line (${vs.last}), not where you rolled on to (${vs.me})`);
  assert.ok(vs.before <= vs.last, 'and none past it');
});

test('kept: written and read back the same; bad or out-of-place ghosts dropped', () => {
  const ev = courierScene();
  ev('courierRun(20)');
  const data = ev('JSON.stringify(ghostsData())');
  ev(`loadGhosts(JSON.parse(${JSON.stringify(data)}))`);
  assert.equal(ev('JSON.stringify(ghostsData())'), data, 'the same back');
  const bad = JSON.parse(data), g = bad.ghosts['courier:' + ev('route.id')];
  const tries = {
    'another city': { ...bad, layout: 'elsewhere' },
    'an old version': { ...bad, v: 0 },
    'an unknown route id': { ...bad, ghosts: { 'nowhere': g } },
    'a broken sample': { ...bad, ghosts: { ['courier:' + ev('route.id')]: { ...g, pts: [...g.pts.slice(0, -1), 'x'] } } },
    'samples not in fives': { ...bad, ghosts: { ['courier:' + ev('route.id')]: { ...g, pts: g.pts.slice(0, -1) } } },
    'a car of no kind': { ...bad, ghosts: { sprint0: { ...g, kind: 'car', car: { type: 'hovercraft' } } } },
  };
  for (const [why, d] of Object.entries(tries)) assert.equal(ev(`loadGhosts(${JSON.stringify(d)}); Object.keys(ghosts).length`), 0, why);
  assert.equal(ev('loadGhosts(null); Object.keys(ghosts).length'), 0);
  // a ghost from a route that's moved since (the city built differently) isn't shown
  ev(`loadGhosts(JSON.parse(${JSON.stringify(data)})); ghosts["courier:" + route.id].sig = "1,2"; mode = 'room'; startCourier(route.id); mode = 'roof'`);
  assert.equal(ev('ghostView()'), null);
});

test('other players\' ghosts: asked for on the grid, a quicker one than yours runs instead, junk and slower ones dropped', () => {
  const { ev } = loadCity();
  ev(`tod = 23; money = 2000; loadRaces(null); mode = 'drive'; me = addCar({ type: 'sports', x: 0, y: 0, hx: 1, hy: 0, body: RED }); me.player = true;
    const nodes = []; for (let k = 0; k <= 6; k++) nodes.push([20 + k, 20]); for (let k = 1; k <= 3; k++) nodes.push([26, 20 + k]);
    RACE_SPOTS = [raceSprintSpot(nodes, 'sprint0', 'Test sprint')];
    var S = RACE_SPOTS[0], asked = [];
    globalThis.netGhostAsk = run => asked.push(run.id + '@' + run.sig); // (net-race.js, in the game)
    var sprint = v => {
      me.x = me.ex = S.x; me.y = me.ey = S.y; me.v = 0;
      if (!raceJoin()) throw new Error('not joined');
      for (const rv of race.rivals) rv.car.x = rv.car.ex = -500;
      race.rivals = [];
      let d = 3, gaps = [];
      for (let k = 0; k < 30 * 120 && race && !race.over; k++) {
        T += 1 / 30;
        if (race.phase === 'go') { d += v / 30; const p = raceAt(S.line, d); me.x = me.ex = p[0]; me.y = me.ey = p[1]; me.hx = p[2]; me.hy = p[3]; me.v = v; }
        stepRace(1 / 30); stepGhosts();
        if (race && !race.over && race.phase === 'go' && k % 30 === 0) gaps.push(ghostGap());
      }
      const res = race.result; T += 7; stepRace(0);
      return { res, gaps };
    }`);
  // a quick run (5 u/s), as another player would have it to send
  ev('sprint(5)');
  assert.equal(ev('asked.length'), 1, 'asked once, on the grid (not again at the green)');
  assert.match(ev('asked[0]'), /^sprint0@/);
  const theirs = ev('JSON.stringify(ghostForPeer("sprint0", ghostSig(S.x, S.y)))');
  assert.ok(theirs && JSON.parse(theirs).pts.length > 10);
  assert.equal(ev('ghostForPeer("sprint0", "1,2")'), null, 'not for a route somewhere else');
  assert.equal(ev('ghostForPeer("sprint1", ghostSig(S.x, S.y))'), null, 'nor one you have no ghost for');
  // now yours is a slower one (4 u/s)
  ev('ghosts = {}; raceRecords.best = {}; sprint(4)');
  const mine = ev('ghosts.sprint0.secs');
  // theirs comes in: it's the one that runs, with their name on it
  assert.ok(ev(`!!ghostFromPeer(${theirs}, 'Robin', 'p1')`));
  ev('me.x = me.ex = S.x; me.y = me.ey = S.y; me.v = 0; raceJoin()');
  assert.equal(ev('ghostFor(ghostRun()).name'), 'Robin');
  assert.ok(ev('ghostFor(ghostRun()).secs') < mine - 1);
  ev('T += 7; raceEnd("left"); T += 7; stepRace(0)');
  const run = JSON.parse(ev('JSON.stringify(sprint(4))'));
  const gs = run.gaps.filter(x => x != null);
  assert.ok(gs.length > 5 && gs.at(-1) > 1, `behind Robin's: ${gs.map(x => x.toFixed(2))}`);
  // someone else's slower one doesn't replace it; Robin's own slower one does (it's their latest best)
  const slower = JSON.stringify({ ...JSON.parse(theirs), secs: JSON.parse(theirs).secs + 5 });
  assert.equal(ev(`ghostFromPeer(${slower}, 'Sam', 'p2')`), null);
  assert.equal(ev('peerGhosts.sprint0.name'), 'Robin');
  // junk is dropped
  const t = JSON.parse(theirs);
  for (const [why, d] of Object.entries({
    'an old version': { ...t, v: 0 }, 'an unknown route': { ...t, id: 'nowhere' }, 'a broken sample': { ...t, pts: [...t.pts.slice(0, -1), 'x'] },
    'too long to send': { ...t, secs: 400 }, 'a car of no kind': { ...t, car: { type: 'hovercraft' } },
  })) {
    assert.equal(ev(`ghostFromPeer(${JSON.stringify(d)}, 'Kit', 'p3')`), null, why);
  }
  const look = JSON.parse(ev(`JSON.stringify(ghostFromPeer(${JSON.stringify({ ...t, car: { ...t.car, look: { stripe: 'evil', tint: 1 } } })}, 'Robin', 'p1').car.look)`));
  assert.deepEqual(look, { tint: 1 }, 'their looks checked as a save\'s');
  // a quicker one of your own: yours runs again
  ev('ghosts.sprint0.secs = 1');
  ev('me.x = me.ex = S.x; me.y = me.ey = S.y; me.v = 0; raceJoin()');
  assert.equal(ev('ghostFor(ghostRun()).name'), undefined);
});
