'use strict';
// Dream Slope: what you see never jolts. How the ride itself goes is tested in dream-slope.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const load = f => import(pathToFileURL(path.join(__dirname, '..', 'dream-slope', f)).href);
const I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, pitch: 0, boost: 0 };

test('what follows you passes on an ordinary movement as it is, at once, and takes the edge off a jolt', async () => {
  const { Carry } = await load('ease.js');
  for (const fps of [30, 60, 144]) { const dt = 1 / fps, c = new Carry(2, { most: 2, w: 10, far: .9, gone: 5 }); let x = 0, v = 20, was = null, rate = null, worst = 0, off = 0;
    for (let i = 0; i < fps * 2; i++) { v += 9 * Math.sin(i / fps * 4) * dt; x += v * dt; const o = c.step([x, 3], dt); assert.ok(Math.abs(o[0] - x) < 1e-9, 'no lag at all while you carve'); was = o[0]; rate = v; }
    v = -4; for (let i = 0; i < fps; i++) { x += v * dt; const o = c.step([x, 3], dt), now = (o[0] - was) / dt; worst = Math.max(worst, Math.abs(now - rate)); off = Math.max(off, Math.abs(o[0] - x)); rate = now; was = o[0]; }
    assert.ok(worst < 24 * (fps < 40 ? .76 : .5), `${fps}: ${worst.toFixed(1)} m/s in one frame, out of 24`); assert.ok(off > .1 && off < .95, `${off}`); assert.ok(Math.abs(was - x) < .01, 'and is back with you in a second');
    x += 300; assert.equal(c.step([x, 3], dt)[0], x, 'somewhere else altogether: it goes there at once'); }
});
test('a turn that changes all at once is taken over bit by bit, the shortest way round, and ends up right', async () => {
  const { Turning, Round } = await load('ease.js'), q = a => [0, Math.sin(a / 2), 0, Math.cos(a / 2)], at = o => 2 * Math.atan2(o[1], o[3]), dt = 1 / 60, c = new Turning({ most: 1.6, w: 11, far: 1.4 }); let a = 0, was = 0, rate = 5;
  for (let i = 0; i < 60; i++) { a += 5 * dt; const o = c.step(q(a), dt); assert.ok(Math.abs(Math.sin((at(o) - a) / 2)) < 1e-6); was = a; } let worst = 0;
  for (let i = 0; i < 60; i++) { a -= 10 * dt; let now = at(c.step(q(a), dt)); now += Math.round((was - now) / (2 * Math.PI)) * 2 * Math.PI; worst = Math.max(worst, Math.abs((now - was) / dt - rate)); rate = (now - was) / dt; was = now; } assert.ok(worst < 4.5, `${worst.toFixed(1)} rad/s in one frame, out of 15`); assert.ok(Math.abs(was - a) < .01);
  const r = new Round(); let s = 0; for (let i = 1; i < 300; i++) { const t = i * .1, v = r.step(Math.atan2(Math.sin(t), Math.cos(t))); assert.ok(Math.abs(v - s - .1) < 1e-9); s = v; }
});
test('getting on to a rail you are seen to hop up on to it, not to be there from one frame to the next', async () => {
  const P = await load('path.js'), { Ride } = await load('ride.js'), { Hop } = await load('ease.js'), { hopOn } = await load('glide.js'); P.reseed(0); let n = 0, real = 0;
  for (let t = 300; t < 12000 && n < 12; t += 40) { const r = P.rail(t); if (!r || r.tube || r.high || t - r.from > 40 || P.nave(r.from)) continue; for (const v of [12, 30]) { const S = new Ride(r.from - 25), h = new Hop(); S.assist = false; S.x = P.centre(S.t) + r.off; S.y = P.height(S.x, S.t); S.v = v; let was = null, rate = null, worst = 0, on = 0, leap = 0;
      for (let i = 0; i < 240 && on < 25; i++) { const y0 = S.y, x = P.centre(S.t + 8) + r.off; S.step(1 / 60, { ...I, axis: S.grind ? 0 : Math.max(-1, Math.min(1, (Math.atan((x - S.x) / 8) - S.th) * 4)) }, {}); if (S.grind) on++; leap = Math.max(leap, S.y - y0); const y = S.y + h.step(S, 1 / 60, hopOn(S), S.grind ? Math.tan(P.grade(S.x, S.t, S.dir)) * S.v : S.vy); if (was !== null) { const now = (y - was) * 60; if (rate !== null && S.t > r.from - 12) worst = Math.max(worst, Math.abs(now - rate)); rate = now; } was = y; }
      if (!on || leap < .4) continue; n++; real = Math.max(real, leap); assert.ok(worst < 9 && worst < leap * 60 * .3, `${r.from}, ${v} m/s: ${worst.toFixed(1)} m/s up in one frame`); } }
  assert.ok(n >= 4 && real > .5, `${n} of them, ${real}`);
});
test('the lip of a ramp: what you stand on goes on the way it was going, and not down the hole behind it', async () => {
  const P = await load('path.js'), { lay, even } = await load('glide.js'); P.reseed(0); let n = 0;
  for (let t = 400; t < 20000 && n < 5; t += .25) { if (!(P.kicker(t) > 1.2 && P.kicker(t + .5) < P.kicker(t) - .25 && P.kicker(t - .5) < P.kicker(t))) continue; n++; const x = P.centre(t), a = P.heading(t); for (let u = -.9; u < -.05; u += .1) { const on = lay(x, t + u, a); assert.ok(on > P.grade(x, t + u - 2, a) - .25, `${t}: nose dips to ${on.toFixed(2)}`); } let was = null; for (let u = -3; u < -.3; u += .25) { const y = even(x, t + u, a, 1.5); if (was !== null) assert.ok(y > was - .05, `${t + u}: eyes drop ${(was - y).toFixed(2)}`); was = y; } t += 30; }
  assert.ok(n >= 3, `${n}`); for (let t = 600; t < 3000; t += 37) if (P.kicker(t) + P.kicker(t + 2) + P.kicker(t - 2) === 0) assert.equal(lay(P.centre(t), t, P.heading(t)), P.grade(P.centre(t), t, P.heading(t)), 'anywhere else it is just how steep it is');
});
