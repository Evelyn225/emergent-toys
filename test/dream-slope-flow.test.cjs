const test = require('node:test');
const assert = require('node:assert/strict');
const idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };

test('snow forks join at both ends, stay downhill and clear a board across the groomed line', async () => {
  const P = await import('../dream-slope/path.js');
  const { touching } = await import('../dream-slope/ride.js');
  const { Terrain } = await import('../dream-slope/terrain.js');
  const terrain = Object.create(Terrain.prototype);
  const sides = new Set();
  for (const seed of [0, 1, 2, 7, 11, 77]) {
    P.reseed(seed);
    assert.ok(P.forkSnow(360));
    for (const start of [180, 1380, 3540, 4260]) {
      if (!P.forkSnow(start)) continue;
      const end = start + 360, line = t => P.forkSnow(t).x;
      assert.equal(line(start), P.centre(start));
      assert.equal(line(end), P.centre(end));
      sides.add(P.forkSnow(start).sg);
      for (let t = start; t <= end; t += 2) {
        if (t <= end - 20) assert.ok(P.height(line(t), t) > P.height(line(t + 20), t + 20));
        if (t >= start + 50 && t <= end - 50) {
          assert.equal(P.lane(line(t), t), 1);
          assert.equal(P.powder(line(t), t), 0);
        }
      }
      for (const o of terrain.between(start, end)) {
        if (!o.rad || o.far) continue;
        for (let t = Math.max(start, o.t - 10); t <= Math.min(end, o.t + 10); t += .5) {
          const x = Math.max(line(t) - 3.5, Math.min(line(t) + 3.5, o.x));
          assert.ok(!touching(o, x, t, P.height(x, t)), seed + ' ' + o.kind + ' at ' + t);
        }
      }
    }
  }
  assert.equal(sides.size, 2);
  P.reseed(0);
});

test('ordinary steering can link the whole fork without braking, jumping or boosting', async () => {
  const P = await import('../dream-slope/path.js');
  const { Ride } = await import('../dream-slope/ride.js');
  for (const seed of [0, 1, 7, 77]) {
    P.reseed(seed);
    const S = new Ride(180), line = t => P.forkSnow(t)?.x ?? P.centre(t);
    S.v = 23;
    S.vy = S.v * Math.tan(P.grade(S.x, S.t, S.dir));
    for (let i = 0; i < 1800 && S.t < 540; i++) {
      const d = S.v * .45, aim = Math.atan((line(S.t + d) - S.x) / d);
      S.step(1 / 90, { ...idle, axis: Math.max(-1, Math.min(1, (aim - S.th) * 5)) });
      assert.ok(Math.abs(S.x - line(S.t)) < 2 && S.v > 18 && !S.grind && !S.dream);
    }
    assert.ok(S.t >= 540 && S.t < 541);
  }
  P.reseed(0);
});

test('a near miss costs the combo but preserves more speed and shakes less than a full miss', async () => {
  const { Ride } = await import('../dream-slope/ride.js');
  for (const sign of [-1, 1]) {
    const land = spin => {
      const S = new Ride(180);
      Object.assign(S, { v: 25, air: .6, spin: spin * sign, combo: 2, pending: 500 });
      S.land(S.y, 0, false);
      assert.ok(Math.abs(S.th - S.dir) < .4);
      return S;
    };
    const near = land(1.17), full = land(Math.PI / 2);
    assert.equal(near.combo, 0);
    assert.equal(near.pending, 0);
    assert.ok(near.v > 22 && near.shake < full.shake);
    assert.equal(full.v, 15.5);
  }
});
