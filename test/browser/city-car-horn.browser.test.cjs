'use strict';
// Horns (car-horn.js): H at the wheel sounds yours while it's held; the traffic stuck behind you (not at a red) taps
// its horn after a couple of seconds and leans on it the longer you stay; a car you cut up or come at head-on lets you
// have it; one sat in your way may answer yours; other players hear yours on your car. Heard through tickHorns.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('horns: yours on H, the traffic stuck behind you, cut up, head-on, answering back, other players', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname, '../../ascii-city.html')).href);
    await page.waitForFunction(() => typeof drive === 'function' && Number.isFinite(eye));
    const r = await page.evaluate(async () => {
      audioStart(); await new Promise(res => setTimeout(res, 200));
      paused = true; clearWanted(); cars.length = people.length = footCops.length = 0; tod = 13;
      // mid-block on a long straight street (no junction near: no lights to wait at)
      let spot = null;
      for (let y = 0; y < N && !spot; y += 0.29) for (let x = 0; x < N; x += 0.31)
        if ([-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].every(u => ROAD[idx(Math.floor(x + u), Math.floor(y))] === 2) && [-2.5, 0, 2.5].every(u => carSpotClear({ kind: 'car', type: 'car' }, x + u, y, 1, 0, 1))) { spot = [x, y]; break; }
      const [sx, sy] = spot, dt = 1 / 30;
      const you = addCar({ kind: 'car', type: 'car', x: sx, y: sy, hx: 1, hy: 0, v: 0, travelA: 0, body: RED, player: true });
      me = you; mode = 'drive'; px = sx; py = sy; a = 0;
      let seen = [];
      const steps = n => { for (let i = 0; i < n; i++) { T += dt; stepCarHorns(dt); for (const e of hornEvents) if (!seen.includes(e)) seen.push(e); } };
      const honks = c => seen.filter(e => e.c === c).map(e => +e.len.toFixed(2));
      const out = {};
      // stuck behind you: nothing at first, a tap after ~2 s, then longer ones
      const b = addCar({ kind: 'car', type: 'car', x: sx - 0.75, y: sy, hx: 1, hy: 0, v: 0, travelA: 0, body: BLUE });
      steps(45); out.at1_5 = honks(b).length;
      steps(30); out.at2_5 = honks(b);
      out.firstLen = seen.find(e => e.c === b)?.len;
      steps(9 * 30); out.later = honks(b); out.n = b.hornN;
      // you move off: its patience comes back
      you.v = 1; steps(2); out.reset = b.hornWait;
      you.v = 0; you.x = sx + 3; b.hornN = 0; hornEvents = []; seen = [];
      // waiting at a red behind you: not your fault (put a red right ahead of it)
      const red = hornRedAhead; hornRedAhead = () => true; you.x = sx; steps(120); out.atRed = honks(b).length; hornRedAhead = red;
      cars.splice(cars.indexOf(b), 1); hornEvents = []; seen = [];
      // cut up: you pull in just in front of a car doing 43 km/h, going slower
      const c = addCar({ kind: 'car', type: 'car', x: sx - 0.6, y: sy, hx: 1, hy: 0, v: 1.2, travelA: 0, body: GREEN });
      you.v = 0.3; steps(1); out.cut = honks(c); steps(20); out.cutOnce = honks(c).length;
      cars.splice(cars.indexOf(c), 1); hornEvents = []; seen = [];
      // head-on: you coming at a car on its side of the road
      const d = addCar({ kind: 'car', type: 'car', x: sx - 2.2, y: sy, hx: 1, hy: 0, v: 0.8, travelA: 0, body: GREEN });
      you.v = 1; you.travelA = Math.PI; you.hx = -1; steps(1); out.head = honks(d);
      cars.splice(cars.indexOf(d), 1); hornEvents = []; seen = []; you.v = 0; you.travelA = 0; you.hx = 1;
      // yours: H held, heard; let go, quiet
      K.KeyH = 1; steps(1); audioTick(dt); out.mine = hornVoices.find(v => v.at?.mine)?.at; out.flag = you.horn;
      K.KeyH = 0; steps(1); audioTick(dt); out.mineAfter = hornVoices.some(v => v.at?.mine);
      // answering back: a car stopped in your way, you sound yours (and the dice say yes)
      const e = addCar({ kind: 'car', type: 'car', x: sx + 0.75, y: sy, hx: 1, hy: 0, v: 0, travelA: 0, body: BLUE });
      const rnd = Math.random; Math.random = () => 0.1;
      K.KeyH = 1; steps(1); K.KeyH = 0; steps(30); Math.random = rnd;
      out.back = honks(e); audioTick(dt);
      // heard: placed in the world, a little ahead of you; then gone
      hornEvents = [{ c: e, len: 1, t0: T, f: hornNote(e) }]; audioTick(dt); out.heard = hornVoices.find(v => v.c === e)?.at;
      cars.splice(cars.indexOf(e), 1);
      // an emergency vehicle's H is its siren, not a horn
      you.ev = true; K.KeyH = 1; steps(1); out.ev = you.horn; K.KeyH = 0; you.ev = false; steps(1);
      // other players: it goes with your car, and theirs is heard
      const sent = []; Object.assign(net, { tx: { send: (t, d) => sent.push([t, JSON.parse(JSON.stringify(d))]) }, selfId: 'me', carN: 0, mine: new Set(), cars: new Map(), taken: new Map(), balls: new Map(), ballGone: new Map() });
      K.KeyH = 1; steps(1); netSendTick(10); K.KeyH = 0; steps(1);
      out.sentHorn = netCheckTick(sent.find(s => s[0] === 'tick')[1]).veh.horn;
      const them = addCar({ kind: 'car', type: 'van', x: sx + 2, y: sy + 0.4, hx: 1, hy: 0, v: 0, remote: true, horn: true, body: BLUE });
      hornEvents = []; audioTick(dt); out.theirs = hornVoices.find(v => v.c === them)?.at;
      return out;
    });
    assert.equal(r.at1_5, 0, 'not straight away');
    assert.equal(r.at2_5.length, 1, 'a tap after about two seconds');
    assert.ok(r.firstLen < 0.5, `a short tap first: ${r.firstLen}`);
    assert.ok(r.n >= 3 && r.later.at(-1) > r.firstLen, `then again, longer: ${JSON.stringify(r.later)}`);
    assert.equal(r.reset, 0, 'you move off: it calms down');
    assert.equal(r.atRed, 0, 'at a red light it waits');
    assert.equal(r.cut.length, 1, 'cut up: it lets you have it');
    assert.equal(r.cutOnce, 1, 'once, not every frame');
    assert.ok(r.head.length === 1 && r.head[0] >= 1, `head-on: a long one ${JSON.stringify(r.head)}`);
    assert.ok(r.flag && r.mine && r.mine.gain > 0.02 && r.mine.f === 410, JSON.stringify(r.mine));
    assert.equal(r.mineAfter, false, 'let go: quiet');
    assert.equal(r.back.length, 1, 'the car in your way answers');
    assert.ok(r.heard && r.heard.gain > 0.01 && !r.heard.mine, JSON.stringify(r.heard));
    assert.equal(r.ev, false, 'an emergency vehicle\'s H is its siren');
    assert.equal(r.sentHorn, true, 'other players hear it: it goes with your car');
    assert.ok(r.theirs && r.theirs.f === 330 && r.theirs.gain > 0.005, `theirs heard (a van's lower note): ${JSON.stringify(r.theirs)}`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
