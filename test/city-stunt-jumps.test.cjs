'use strict';
// Stunt jumps (city/stunt-jumps.js, DRIVING_PLAN.md #8): the ramp is ground for a car; up it and off the lip fast
// enough and time slows while you climb; landed past the far side on your wheels it counts, once, and pays; short or
// sideways it doesn't; the ones done are kept in the save.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');

// a ramp with its lip at (100, 100), facing +x: its middle 0.3 back; the far side 2.4 on
function scene() {
  const { ev } = loadCity();
  ev(`money = 0; loadStuntJumps(null); settings.stuntSlow = true;
    STUNT_JUMPS = [{ id: 0, lx: 100, ly: 100, dx: 1, dy: 0, z0: 0, road: true, need: 2.4, x: 99.7, y: 100 },
                   { id: 1, lx: 300, ly: 300, dx: 0, dy: 1, z0: 0, road: false, need: 2.2, x: 300, y: 299.7 }];
    STUNT_JUMPS.forEach(j => j.key = stuntKey(j));
    mode = 'drive'; me = addCar({ type: 'car', x: 99.5, y: 100, hx: 1, hy: 0, body: RED, owned: true }); me.player = true;
    // up the ramp at speed v, off the lip, and down at (x, y) heading (hx, hy) after so long
    var jump = (v, x, y, hx = 1, hy = 0, air = 1.2) => {
      me.x = 99.5; me.y = 100; me.hx = 1; me.hy = 0; me.v = v; me.air = false; T += 1 / 30;
      const out = [stepStuntJumps()];
      me.x = 100.05; me.air = true; T += 1 / 30; out.push(stepStuntJumps());
      const slow = stuntTimeScale();
      T += air; me.x = x; me.y = y; me.hx = hx; me.hy = hy; out.push(stepStuntJumps());
      me.air = false; T += 1 / 30; out.push(stepStuntJumps());
      return { out, slow, after: stuntTimeScale() };
    };`);
  return ev;
}

test('the ramp is ground: rising a quarter from its foot to the lip, 1.5 m up; nothing beside or past it', () => {
  const ev = scene();
  const h = (x, y) => ev(`stuntRampHeight(${x}, ${y})`);
  assert.ok(Math.abs(h(99.45, 100) - 0.0125) < 1e-9, 'near its foot');
  assert.ok(Math.abs(h(99.7, 100) - 0.075) < 1e-9, 'half way up');
  assert.ok(Math.abs(h(99.999, 100) - 0.15) < 1e-3, 'the lip');
  assert.equal(h(100.1, 100), -Infinity, 'past the lip');
  assert.equal(h(99.7, 100.2), -Infinity, 'beside it');
  assert.ok(Math.abs(ev('carGroundSample(99.85, 100)') - 0.1125) < 1e-9, 'a car finds it under its wheels');
  assert.ok(ev('stuntReach(2.3)') > 3 && ev('stuntReach(2.3)') < 3.6, 'flat out (83 km/h): about 33 m');
  assert.ok(ev('stuntReach(1.4)') < 2.2, '50 km/h: well short of a street');
});

test('off the lip fast enough: time slows, then comes back; landed past the far side it counts once and pays', () => {
  const ev = scene();
  const r = JSON.parse(ev('JSON.stringify(jump(2.3, 103, 100.1))'));
  assert.deepEqual(r.out.slice(0, 3), [null, 'off', null]);
  assert.equal(r.slow, 0.3, 'slowed off the lip');
  assert.equal(r.after, 1, 'back to normal once down');
  assert.equal(r.out[3].ok, true); assert.equal(r.out[3].n, 1); assert.equal(r.out[3].pay, 100);
  assert.equal(ev('money'), 100);
  assert.match(ev('msgText'), /STUNT JUMP 1 of 2: 30 m, 1\.2 s in the air\. \+\$100\.00/);
  const again = JSON.parse(ev('JSON.stringify(jump(2.3, 103, 100))'));
  assert.equal(again.out[3].again, true); assert.equal(ev('money'), 100, 'not paid twice');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(stuntData())')), ['100,100,1,0']);
  // time eases back after a while even in a long flight
  ev('me.x = 99.5; me.air = false; T += 1; stepStuntJumps(); me.x = 100.05; me.air = true; T += 1 / 30; stepStuntJumps()');
  assert.equal(ev('stuntTimeScale()'), 0.3);
  ev('T += 0.7'); assert.ok(ev('stuntTimeScale()') > 0.3 && ev('stuntTimeScale()') < 1, 'easing back');
  ev('T += 0.3'); assert.equal(ev('stuntTimeScale()'), 1);
  ev('net.on = true; me.air = false; stepStuntJumps(); me.x = 99.5; T += 1; stepStuntJumps(); me.x = 100.05; me.air = true; T += 1 / 30; stepStuntJumps()');
  assert.equal(ev('stuntTimeScale()'), 1, 'never with other players on');
});

test('short of the far side, or down sideways: it doesn\'t count; not fast enough to make it: no slow motion', () => {
  const ev = scene();
  const short = JSON.parse(ev('JSON.stringify(jump(1.5, 101.8, 100))'));
  assert.equal(short.slow, 1, 'too slow to make it: time runs on');
  assert.equal(short.out[3].why, 'short'); assert.match(ev('msgText'), /Stunt jump: 18 m\. You needed 24 m\./);
  const side = JSON.parse(ev('JSON.stringify(jump(2.3, 103, 100, 0, 1))'));
  assert.equal(side.out[3].why, 'sideways'); assert.match(ev('msgText'), /landed sideways/);
  assert.equal(ev('money'), 0);
  // rolled off the lip at a crawl: not a go at all
  const crawl = JSON.parse(ev('JSON.stringify(jump(0.6, 100.3, 100))'));
  assert.deepEqual(crawl.out, [null, null, null, null]);
  // backwards up it: not a go
  ev('me.x = 99.5; me.hx = -1; me.v = 2; me.air = false; T += 1; stepStuntJumps(); me.x = 100.05; me.air = true; T += 1 / 30');
  assert.equal(ev('stepStuntJumps()'), null);
});

test('every one done: the bonus for the set; the ones done are kept in the save', () => {
  const ev = scene();
  ev('loadStuntJumps(["300,300,0,1"])');
  const r = JSON.parse(ev('JSON.stringify(jump(2.3, 103, 100))'));
  assert.equal(r.out[3].n, 2); assert.equal(r.out[3].pay, 2100, '$100 and $2000 for the set');
  assert.match(ev('msgText'), /STUNT JUMP 2 of 2: .*\+\$2100\.00\. That's every one of them\./);
  const saved = JSON.parse(ev('JSON.stringify(stuntData())')).sort();
  assert.deepEqual(saved, ['100,100,1,0', '300,300,0,1']);
  ev('loadStuntJumps([5, "x"])'); assert.deepEqual(JSON.parse(ev('JSON.stringify(stuntData())')), ['x'], 'junk in the save is dropped');
});
