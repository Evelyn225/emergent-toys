'use strict';
// Street races against another player (net-race.js): two of you at a sprint meet at night. E flashes your lights at
// them (raceAsk); their E takes you on (raceGo) and both games start the sprint, two AI racers and the two of you on
// the grid. The other player counts in the places by how far along the route their car is; their finish (raceDone)
// or dropping out (raceOut) comes over the wire. The other side is played here by messages into netReceive and
// position updates into their snapshots.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('net race: challenge and accept at a meet, both on the grid, places count them, their finish and yours go over the wire', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 640 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; money = 1000; loadRaces(null); tod = 23; RACE.cops.chance = 0; RACE.cops.seenV = Infinity;
      const s = raceSpots()[0], sent = [];
      Object.assign(net, { on: true, tx: { send: (type, data, to) => sent.push([type, JSON.parse(JSON.stringify(data)), to]) }, selfId: 'me', carN: 0, mine: new Set(), cars: new Map(), taken: new Map(), balls: new Map(), ballGone: new Map(), peers: new Map(), raceAsk: null, raceInvite: null });
      const them = { id: 'them', name: 'Robin', hello: { look: netCheckLook({}) }, snaps: [], stale: false };
      net.peers.set('them', them);
      let tt = 1;
      const at = (x, y, v = 0, mode_ = 'drive') => { them.snaps = []; them.off = undefined; netPushSnap(them, netCheckTick({ t: tt++, x, y, z: 0, a: 0, mode: mode_, rk: 'out', pose: 'stand', held: '', stars: 0, veh: { id: 'them:1', kind: 'car', type: 'car', body: 2, v } }), netNow() + 1); };
      const fresh = () => {
        race = null; for (let k = cars.length - 1; k >= 0; k--) if (cars[k].racer) cars.splice(k, 1);
        cars.length = 0; owned.cars.length = 0;
        const c = spawnOwnedCar('car_sedan', s.x - s.hx * 1.2, s.y - s.hy * 1.2, s.hx, s.hy, true);
        me = c; c.player = true; mode = 'drive'; c.v = 0; px = c.x; py = c.y; a = Math.atan2(s.hy, s.hx); c.travelA = a;
        at(s.x + s.hy * 0.5, s.y - s.hx * 0.5); sent.length = 0; net.raceAsk = net.raceInvite = null;
      };
      const out = {};
      // you ask: the prompt names them, E flashes your lights, their go starts it with you at the back
      fresh();
      out.prompt = promptText();
      interact();
      out.ask = sent.map(m => [m[0], m[1].spot === s.id, m[2]]); out.askSaid = msgText; out.racing = !!race;
      netReceive('raceGo', { spot: s.id }, 'them');
      const you3 = RACE.grid[3];
      out.started = race && { vs: race.vs, rivals: race.rivals.length, ai: race.rivals.filter(v => v.car).length, human: race.rivals.filter(v => v.human === 'them').length, money,
        slot: Math.abs((-rel(me.x - s.x) * s.hy + rel(me.y - s.y) * s.hx) - you3[0]) < 0.02 };
      // under way: they're placed by where their car is along the route
      race.phase = 'go'; race.goT = T; race.s = 5;
      const [ax, ay] = raceAt(s.line, 12); at(ax, ay, 2); netRaceStep();
      const v = race.rivals.find(o => o.human);
      out.theirS = v.s; out.ahead = racePlaces().findIndex(o => o.v === v) < racePlaces().findIndex(o => o.you);
      // they cross the line first; then you do: second (unless an AI got there too), and they hear your time
      T += 30; netReceive('raceDone', { spot: s.id, t: 29.5 }, 'them'); out.theirDone = v.done;
      T += 2; sent.length = 0; raceFinish();
      out.result = { place: race.result.place, vs: race.result.vs };
      out.toldThem = sent.filter(m => m[0] === 'raceDone').map(m => [m[1].spot === s.id, Math.round(m[1].t), m[2]]);
      // they ask: the prompt offers to take them on, E does, beside them, and they're sent the go
      fresh();
      netReceive('raceAsk', { spot: s.id }, 'them');
      out.invited = [promptText(), msgText];
      interact();
      out.accepted = race && { vs: race.vs, slot: Math.abs((-rel(me.x - s.x) * s.hy + rel(me.y - s.y) * s.hx) - RACE.grid[2][0]) < 0.02 };
      out.go = sent.filter(m => m[0] === 'raceGo').map(m => m[2]);
      // you leave it: they're told you're out; their own dropping out marks them out on your side
      sent.length = 0; raceEnd('left'); out.leftTold = sent.map(m => m[0]);
      fresh(); netReceive('raceAsk', { spot: s.id }, 'them'); interact(); race.phase = 'go'; race.goT = T;
      netReceive('raceOut', { spot: s.id }, 'them'); out.out = race.rivals.find(o => o.human).out;
      // nonsense: an unknown spot
      fresh(); netReceive('raceAsk', { spot: 'nowhere' }, 'them');
      out.junk = net.raceInvite;
      // E again while waiting: you race the AI on your own
      fresh(); interact(); out.waiting = promptText(); interact(); out.alone = race && { vs: race.vs ?? null, rivals: race.rivals.length };
      // nobody at the meet: the usual
      fresh(); at(s.x + 40, s.y + 40); out.nobody = promptText();
      net.on = false; net.peers.clear(); race = null;
      return out;
    });
    assert.match(r.prompt, /E: challenge Robin to the sprint · \$100\.00 in, \$500\.00 to win/);
    assert.deepEqual(r.ask, [['raceAsk', true, 'them']]);
    assert.match(r.askSaid, /flash your lights at Robin/);
    assert.equal(r.racing, false, 'no race till they take you on');
    assert.deepEqual(r.started, { vs: 'them', rivals: 3, ai: 2, human: 1, money: 900, slot: true });
    assert.ok(r.theirS > 11 && r.theirS < 13 && r.ahead, `placed by their car: ${r.theirS}`);
    assert.ok(r.theirDone > 29, `their finish, when it came: ${r.theirDone}`);
    assert.equal(r.result.place, 2);
    assert.deepEqual(r.result.vs, { name: 'Robin', beat: false });
    assert.deepEqual(r.toldThem, [[true, 32, 'them']]);
    assert.match(r.invited[0], /E: take on Robin \(and two others\)/);
    assert.match(r.invited[1], /Robin flashes their lights at you/);
    assert.deepEqual(r.accepted, { vs: 'them', slot: true });
    assert.deepEqual(r.go, ['them']);
    assert.deepEqual(r.leftTold, ['raceOut']);
    assert.equal(r.out, true);
    assert.equal(r.junk, null);
    assert.match(r.waiting, /Waiting for Robin to press E\.\.\.   E: race without them/);
    assert.deepEqual(r.alone, { vs: null, rivals: 3 });
    assert.match(r.nobody, /E: race three others/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('net drag: the two of you in the two lanes, no AI; each timed from their own green, decided once both times are in', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 640 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; money = 1000; loadRaces(null); tod = 23; RACE.cops.chance = 0; RACE.cops.seenV = Infinity;
      const s = raceSpots().find(o => o.kind === 'drag'), sent = [];
      Object.assign(net, { on: true, tx: { send: (type, data, to) => sent.push([type, JSON.parse(JSON.stringify(data)), to]) }, selfId: 'me', carN: 0, mine: new Set(), cars: new Map(), taken: new Map(), balls: new Map(), ballGone: new Map(), peers: new Map(), raceAsk: null, raceInvite: null });
      const them = { id: 'them', name: 'Robin', hello: { look: netCheckLook({}) }, snaps: [], stale: false };
      net.peers.set('them', them);
      let tt = 1;
      const at = (x, y, v = 0) => { them.snaps = []; them.off = undefined; netPushSnap(them, netCheckTick({ t: tt++, x, y, z: 0, a: 0, mode: 'drive', rk: 'out', pose: 'stand', held: '', stars: 0, veh: { id: 'them:1', kind: 'car', type: 'car', body: 2, v } }), netNow() + 1); };
      const across = () => -rel(me.x - s.x) * s.hy + rel(me.y - s.y) * s.hx;
      const fresh = () => {
        race = null; for (let k = cars.length - 1; k >= 0; k--) if (cars[k].racer) cars.splice(k, 1);
        cars.length = 0; owned.cars.length = 0;
        const c = spawnOwnedCar('car_sedan', s.x - s.hx * 1.2, s.y - s.hy * 1.2, s.hx, s.hy, true);
        me = c; c.player = true; mode = 'drive'; c.v = 0; px = c.x; py = c.y; a = Math.atan2(s.hy, s.hx); c.travelA = a;
        at(s.x + s.hy * 0.5 - s.hx, s.y - s.hx * 0.5 - s.hy); sent.length = 0; net.raceAsk = net.raceInvite = null;
      };
      // down the strip at 4 units a second from the green; you cross at about 10 s from yours
      const run = () => { for (let k = 0; k < 30 * 14 && race && !race.over; k++) { T += 1 / 30; if (raceHold(me, race.phase === 'tree' ? 0 : 1)) me.v = 0; else { me.x += s.hx * 4 / 30; me.y += s.hy * 4 / 30; me.ex = me.x; me.ey = me.y; me.v = 4; } stepRace(1 / 30); } };
      const out = {};
      // you ask; they go: you in the left lane, nobody else on the strip
      fresh();
      out.prompt = promptText();
      interact(); netReceive('raceGo', { spot: s.id }, 'them');
      out.started = race && { kind: race.kind, vs: race.vs, rivals: race.rivals.length, ai: race.rivals.filter(v => v.car).length, lane: Math.round(across() * 10) / 10, money, phase: race.phase };
      // over the line first in real time: your time goes to them at once, and it waits for theirs
      run();
      out.waiting = race && !race.over && race.waitT != null;
      out.told = sent.filter(m => m[0] === 'raceDone').map(m => [Math.round(m[1].t), m[1].foul, m[2]]);
      // their time from their own green is quicker (their game started later): they win
      const mine = race.done;
      netReceive('raceDone', { spot: s.id, t: mine - 0.3, foul: false }, 'them');
      stepRace(1 / 30);
      out.lost = race.over && { won: race.result.won, vs: race.result.vs, rival: Math.round((race.result.rival - mine) * 10) / 10, money };
      out.toldOnce = sent.filter(m => m[0] === 'raceDone').length;
      // they ask, you take them on: the right lane; they jumped the start, so a slower time of yours still wins
      fresh(); money = 1000;
      netReceive('raceAsk', { spot: s.id }, 'them');
      out.invited = promptText();
      interact();
      out.lane2 = race && Math.round(across() * 10) / 10;
      out.go = sent.filter(m => m[0] === 'raceGo').map(m => m[2]);
      netReceive('raceDone', { spot: s.id, t: 3, foul: true }, 'them');
      run();
      out.won = race.over && { won: race.result.won, vs: race.result.vs, money };
      // a time that makes no sense is ignored; with no word from them for 8 s, you win
      fresh(); netReceive('raceAsk', { spot: s.id }, 'them'); interact();
      netReceive('raceDone', { spot: s.id, t: -4 }, 'them');
      run(); out.junkWait = race.waitT != null && !race.over;
      T += 8.1; stepRace(1 / 30);
      out.timedOut = race.over && race.result.won;
      net.on = false; net.peers.clear(); race = null;
      return out;
    });
    assert.match(r.prompt, /E: challenge Robin to the drag · \$100\.00 in, \$250\.00 to win/);
    assert.deepEqual(r.started, { kind: 'drag', vs: 'them', rivals: 1, ai: 0, lane: -0.4, money: 900, phase: 'tree' });
    assert.equal(r.waiting, true, 'over the line, waiting for their time');
    assert.equal(r.told.length, 1); assert.equal(r.told[0][1], false); assert.equal(r.told[0][2], 'them');
    assert.deepEqual(r.lost, { won: false, vs: { name: 'Robin', beat: false, foul: false }, rival: -0.3, money: 900 });
    assert.equal(r.toldOnce, 1, 'your time sent once');
    assert.match(r.invited, /E: take on Robin down the strip · \$100\.00 in, \$250\.00 to win/);
    assert.equal(r.lane2, 0.4);
    assert.deepEqual(r.go, ['them']);
    assert.deepEqual(r.won, { won: true, vs: { name: 'Robin', beat: true, foul: true }, money: 900 + 250 });
    assert.equal(r.junkWait, true);
    assert.equal(r.timedOut, true);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('net drift-off: both on the pad for the same 60 s, the scores swapped at the end, the higher wins', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 640 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; money = 1000; loadRaces(null); tod = 23;
      const s = raceSpots().find(o => o.kind === 'drift'), sent = [], cx = (s.zone[0] + s.zone[2]) / 2, cy = (s.zone[1] + s.zone[3]) / 2;
      Object.assign(net, { on: true, tx: { send: (type, data, to) => sent.push([type, JSON.parse(JSON.stringify(data)), to]) }, selfId: 'me', carN: 0, mine: new Set(), cars: new Map(), taken: new Map(), balls: new Map(), ballGone: new Map(), peers: new Map(), raceAsk: null, raceInvite: null });
      const them = { id: 'them', name: 'Robin', hello: { look: netCheckLook({}) }, snaps: [], stale: false };
      net.peers.set('them', them);
      let tt = 1;
      const at = (x, y, v = 0) => { them.snaps = []; them.off = undefined; netPushSnap(them, netCheckTick({ t: tt++, x, y, z: 0, a: 0, mode: 'drive', rk: 'out', pose: 'stand', held: '', stars: 0, veh: { id: 'them:1', kind: 'car', type: 'car', body: 2, v } }), netNow() + 1); };
      const fresh = () => {
        race = null; cars.length = 0; owned.cars.length = 0;
        const c = spawnOwnedCar('car_sedan', cx, cy, 1, 0, true);
        me = c; c.player = true; mode = 'drive'; c.v = 0; px = c.x; py = c.y; a = 0; c.travelA = 0;
        at(cx + 1, cy + 1); sent.length = 0; net.raceAsk = net.raceInvite = null;
      };
      // a run that scores what it scores: the clock run out with the score set
      const finish = score => { race.score = score; T += RACE.drift.secs + 0.1; stepRace(1 / 30); };
      const out = {};
      fresh();
      out.prompt = promptText();
      interact(); netReceive('raceGo', { spot: s.id }, 'them');
      out.started = race && { kind: race.kind, vs: race.vs, rivals: race.rivals.length, money };
      finish(12400);
      out.told = sent.filter(m => m[0] === 'raceDone').map(m => [m[1].score, m[2]]);
      out.waiting = race.result.vs && race.result.vs.score === null;
      netReceive('raceDone', { spot: s.id, score: 9800 }, 'them');
      out.won = race.result.vs;
      // they finish first, with more: you lose when yours is in
      fresh(); netReceive('raceAsk', { spot: s.id }, 'them'); out.invited = promptText(); interact();
      netReceive('raceDone', { spot: s.id, score: 20000 }, 'them');
      finish(15000);
      out.lost = race.result.vs;
      // a nonsense score is ignored; they drop out instead: you win
      fresh(); netReceive('raceAsk', { spot: s.id }, 'them'); interact(); finish(500);
      netReceive('raceDone', { spot: s.id, score: -5 }, 'them'); out.junk = race.result.vs.score;
      netReceive('raceOut', { spot: s.id }, 'them'); out.out = race.result.vs;
      net.on = false; net.peers.clear(); race = null;
      return out;
    });
    assert.match(r.prompt, /E: challenge Robin to a drift-off · 60 s each, the higher score wins/);
    assert.deepEqual(r.started, { kind: 'drift', vs: 'them', rivals: 1, money: 1000 });
    assert.deepEqual(r.told, [[12400, 'them']]);
    assert.equal(r.waiting, true);
    assert.deepEqual(r.won, { name: 'Robin', score: 9800, beat: true });
    assert.match(r.invited, /E: take on Robin at a drift-off/);
    assert.deepEqual(r.lost, { name: 'Robin', score: 20000, beat: false });
    assert.equal(r.junk, null);
    assert.deepEqual(r.out, { name: 'Robin', score: null, out: true, beat: true });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('net race with money on it: the stake set with X goes with the ask, both pay it, the winner takes both; one they can\'t cover is refused', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 640 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; loadRaces(null); tod = 23; RACE.cops.chance = 0; RACE.cops.seenV = Infinity; raceStake = 0;
      const s = raceSpots()[0], sent = [];
      Object.assign(net, { on: true, tx: { send: (type, data, to) => sent.push([type, JSON.parse(JSON.stringify(data)), to]) }, selfId: 'me', carN: 0, mine: new Set(), cars: new Map(), taken: new Map(), balls: new Map(), ballGone: new Map(), peers: new Map(), raceAsk: null, raceInvite: null });
      const them = { id: 'them', name: 'Robin', hello: { look: netCheckLook({}) }, snaps: [], stale: false };
      net.peers.set('them', them);
      let tt = 1;
      const at = (x, y, v = 0) => { them.snaps = []; them.off = undefined; netPushSnap(them, netCheckTick({ t: tt++, x, y, z: 0, a: 0, mode: 'drive', rk: 'out', pose: 'stand', held: '', stars: 0, veh: { id: 'them:1', kind: 'car', type: 'car', body: 2, v } }), netNow() + 1); };
      const fresh = cash => {
        race = null; cars.length = 0; owned.cars.length = 0; money = cash;
        const c = spawnOwnedCar('car_sedan', s.x - s.hx * 1.2, s.y - s.hy * 1.2, s.hx, s.hy, true);
        me = c; c.player = true; mode = 'drive'; c.v = 0; px = c.x; py = c.y; a = Math.atan2(s.hy, s.hx); c.travelA = a;
        at(s.x + s.hy * 0.5, s.y - s.hx * 0.5); sent.length = 0; net.raceAsk = net.raceInvite = null;
      };
      const out = {};
      // you: X twice ($250), E asks with it, their go takes the entry and the stake; you beat them, the pot's yours
      fresh(1000); out.before = promptText();
      raceBetKey(); raceBetKey(); out.set = [raceStake, msgText, promptText()];
      interact(); out.ask = sent.filter(m => m[0] === 'raceAsk').map(m => m[1].bet); out.askSaid = msgText;
      netReceive('raceGo', { spot: s.id }, 'them');
      out.paid = money; out.bet = race && JSON.parse(JSON.stringify(race.bet));
      race.phase = 'go'; race.goT = T; for (const v of race.rivals) if (v.car) { v.s = 0; v.done = null; }
      T += 40; raceFinish(); out.won = [race.result.vs.beat, money, race.result.bet?.won]; out.line = raceBetLine(race.bet, 'Robin');
      // they ask with $500 a side; with $300 you can't cover it: no race, the invite stands
      fresh(300); netReceive('raceAsk', { spot: s.id, bet: 500 }, 'them');
      out.invited = [promptText(), msgText];
      raceBetKey(); out.xSaid = msgText;
      interact(); out.short = [!!race, msgText, money, sent.length, !!net.raceInvite];
      // with $1,000 you can: both stakes in, they win: it's theirs
      money = 1000; interact(); out.took = [race?.bet?.stake, money, sent.filter(m => m[0] === 'raceGo').length];
      race.phase = 'go'; race.goT = T; T += 20; netReceive('raceDone', { spot: s.id, t: 19 }, 'them');
      raceEnd('left'); out.lost = [money, race.bet.won, raceBetLine(race.bet, 'Robin')[0]];
      // nonsense stakes are none
      fresh(1000); netReceive('raceAsk', { spot: s.id, bet: 1e9 }, 'them'); out.junk1 = net.raceInvite.bet;
      fresh(1000); netReceive('raceAsk', { spot: s.id, bet: 'lots' }, 'them'); out.junk2 = net.raceInvite.bet;
      net.on = false; net.peers.clear(); race = null;
      return out;
    });
    assert.match(r.before, /X: put money on it/);
    assert.equal(r.set[0], 250); assert.match(r.set[1], /\$250\.00 a side, if they'll have it/); assert.match(r.set[2], /X: \$250\.00 a side/);
    assert.deepEqual(r.ask, [250]); assert.match(r.askSaid, /Robin: \$250\.00 a side/);
    assert.equal(r.paid, 1000 - 100 - 250);
    assert.deepEqual(r.bet, { stake: 250, vs: true, pays: 500 });
    assert.equal(r.won[0], true); assert.equal(r.won[2], true);
    assert.ok(r.won[1] >= 650 + 500, `the pot (and any prize): ${r.won[1]}`);
    assert.deepEqual(r.line, ['You take the $500.00 pot', '#4f4']);
    assert.match(r.invited[0], /E: take on Robin.*\$500\.00 a side/); assert.match(r.invited[1], /a race, \$500\.00 a side\?/);
    assert.match(r.xSaid, /Robin named the stake: \$500\.00 a side/);
    assert.deepEqual(r.short.slice(0, 1), [false]); assert.match(r.short[1], /can't cover \$500\.00 a side and the \$100\.00/);
    assert.deepEqual(r.short.slice(2), [300, 0, true]);
    assert.deepEqual(r.took, [500, 400, 1]);
    assert.deepEqual(r.lost.slice(0, 2), [400, false]); assert.match(r.lost[2], /\$500\.00 to Robin/);
    assert.equal(r.junk1, 0); assert.equal(r.junk2, 0);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('net ghosts: starting a sprint asks the others for their best; theirs, quicker than yours, runs with their name on it; yours goes to them', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 640 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(() => {
      paused = true; clearWanted(); people.length = footCops.length = 0; money = 1000; loadRaces(null); tod = 23; RACE.cops.chance = 0; RACE.cops.seenV = Infinity;
      const s = raceSpots().find(o => o.kind === 'sprint'), sent = [];
      Object.assign(net, { on: true, tx: { send: (type, data, to) => sent.push([type, JSON.parse(JSON.stringify(data)), to]) }, selfId: 'me', carN: 0, mine: new Set(), cars: new Map(), taken: new Map(), balls: new Map(), ballGone: new Map(), peers: new Map(), raceAsk: null, raceInvite: null });
      const them = { id: 'them', name: 'Robin', hello: { look: netCheckLook({}) }, snaps: [], stale: false };
      net.peers.set('them', them);
      // a run down the route at v units a second, as a ghost
      const ghostOf = v => {
        const pts = [], n = Math.floor(s.line.len / v / GHOST.dt);
        for (let k = 0; k <= n; k++) { const d = Math.min(s.line.len, v * k * GHOST.dt), p = raceAt(s.line, d); pts.push(p[0], p[1], 0, Math.atan2(p[3], p[2]), d); }
        return { secs: n * GHOST.dt, kind: 'car', sig: ghostSig(s.x, s.y), car: { type: 'car', body: 2, look: { stripe: WHITE } }, pts, end: GHOST.dt };
      };
      ghosts = { [s.id]: ghostOf(3) }; ghostsRead = true;
      const out = {};
      // they ask for yours: it goes to them, and only for the same streets
      netReceive('ghostAsk', { id: s.id, sig: ghostSig(s.x, s.y) }, 'them');
      out.sentMine = sent.filter(m => m[0] === 'ghost').map(m => [m[1].id, m[1].pts.length === ghosts[s.id].pts.length, m[1].car.look.stripe === WHITE, m[2]]);
      sent.length = 0; netReceive('ghostAsk', { id: s.id, sig: '1,2' }, 'them'); out.wrongSig = sent.length;
      // you pull up and join: they're asked, once
      race = null; cars.length = 0; owned.cars.length = 0;
      const c = spawnOwnedCar('car_sedan', s.x - s.hx * 1.2, s.y - s.hy * 1.2, s.hx, s.hy, true);
      me = c; c.player = true; mode = 'drive'; c.v = 0; px = c.x; py = c.y; a = Math.atan2(s.hy, s.hx); c.travelA = a;
      sent.length = 0; raceJoin(); stepGhosts(); stepGhosts();
      out.asked = sent.map(m => [m[0], m[1].id, m[2] ?? null]);
      // theirs comes back, quicker: you're told, it's the one on the line, and the HUD names it
      msgText = ''; netReceive('ghost', { id: s.id, v: GHOST.v, ...ghostOf(5) }, 'them');
      out.said = msgText;
      out.shown = ghostFor(ghostRun())?.name;
      race.phase = 'go'; race.goT = T - 10; race.s = 30;
      out.gap = ghostGapLine();
      render(0); present();
      // a flood of asks: a few answers, then no more
      sent.length = 0; them.ghostBucket = {};
      for (let k = 0; k < 20; k++) netReceive('ghostAsk', { id: s.id, sig: ghostSig(s.x, s.y) }, 'them');
      out.flood = sent.length;
      race = null; net.on = false; net.peers.clear();
      return out;
    });
    assert.equal(r.sentMine.length, 1);
    assert.deepEqual(r.sentMine[0].slice(1), [true, true, 'them']);
    assert.equal(r.wrongSig, 0);
    assert.equal(r.asked.length, 1, `asked once: ${JSON.stringify(r.asked)}`);
    assert.equal(r.asked[0][0], 'ghostAsk'); assert.equal(r.asked[0][2], null, 'everyone here');
    assert.match(r.said, /Robin's best is on the line with you/);
    assert.equal(r.shown, 'Robin');
    assert.match(r.gap[0], /^ROBIN'S GHOST \+/, `behind theirs: ${r.gap[0]}`);
    assert.equal(r.flood, 4);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
