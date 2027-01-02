'use strict';
// Dream Slope: up the ramp of the train, along the rails at the edges of it, and off.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const load = f => import(pathToFileURL(path.join(__dirname, '..', 'dream-slope', f)).href);
const I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };

// a train beside the run, and you somewhere about it: u from the back of it, l across, up over it
async function setup({ u, l = 0, up = 0, seed = 0, v = 24, assist = false, snow = false, at = 260 }) {
  const P = await load('path.js'), { Ride } = await load('ride.js'), T = await load('tramway.js'); P.reseed(seed); let n; for (let k = 0; !n; k++) n = P.tram(k * P.ZONE + P.CELL + 600);
  const W = new T.Tramway(), t = n.near + at, S = new Ride(t), said = []; W.line = W.lay(n); W.v = 23; W.tail = t - u; for (let i = 0; i < 8; i++) W.tail += t - W.place(u); const q = W.at(t);
  Object.assign(S, { tram: W, assist, x: q.x + l / Math.cos(q.a), v, th: q.a, dir: q.a, t }); if (snow) S.y = P.height(S.x, t); else Object.assign(S, { y: q.y + T.top(u, l) + up, vy: q.g * v, air: .3 }); S.on = (e, o) => said.push(e === 'land' ? o : e);
  const run = (secs, keys = {}, each) => { for (let i = 0; i < secs * 60; i++) { W.update(1 / 60, S); S.step(1 / 60, { ...I, ...(typeof keys === 'function' ? keys(i / 60) : keys) }); assert.ok(Number.isFinite(S.x + S.y + S.v + S.t)); if (each?.(W.find(S))) return true; } };
  return { P, S, W, T, n, said, run };
}
const back = async () => (await load('path.js')).reseed(0);

test('ride at the ramp from behind and you are up on the roof, with no help and without jumping', async () => {
  try { for (const seed of [0, 1, 2]) for (const v of [20, 26]) for (const l of [-1.6, 0, 1.6]) { const { S, run, W } = await setup({ u: -6, l, seed, v, snow: true }); let high = 0;
    const up = run(14, () => ({ u: 1, axis: Math.max(-1, Math.min(1, -(W.find(S).l - (S.roof ? 0 : l)) * .5 - (S.th - W.at(S.t + 4).a) * 3)) }), ({ u }) => { if (S.roof) high = Math.max(high, S.roof.h); return S.roof && u > 20; }); assert.ok(up && high > 3.3, `seed ${seed}, ${v} m/s, ${l} across: got ${high.toFixed(1)} m up`); } } finally { await back(); }
});
test('steer over to either edge of the roof and you grind it: along the coaches, down on to the open cars, and up to the front', async () => {
  try { for (const seed of [0, 1, 2]) for (const sd of [-1, 1]) for (const fps of [60]) { const { S, run, T, W, said } = await setup({ u: 18, l: sd * .4, up: .2, seed }); let on = 0, low = 0, before = S.score + S.pending;
    run(1.5, () => ({ axis: S.rim ? 0 : S.roof ? sd * .7 : 0 }), () => S.rim); assert.equal(S.rim, sd, 'on the edge'); assert.ok(S.grind && S.roof && said.includes('grind')); const from = W.find(S).u;
    run(24, {}, ({ u, l, q }) => { if (u > T.LONG_ - 1.2) return true; if (S.rim) { on++; assert.ok(Math.abs(l - sd * T.half(u)) < .2, `${l.toFixed(2)} across at ${u.toFixed(1)}`); const h = S.y - q.y - T.top(u, 9); assert.ok(h > -.02 && h < .2, `${h.toFixed(2)} over the edge at ${u.toFixed(1)}`); if (T.top(u, 9) < 1.6) low++; } else assert.ok(S.air && S.air < 1.5 && !S.rim || S.rim, 'only ever off it for a drop'); });
    const u = W.find(S).u; assert.ok(u > T.LONG_ - 3, `seed ${seed}, side ${sd}: from ${from.toFixed(0)} only as far as ${u.toFixed(0)}`); assert.ok(on > 150 && low > 3, `${on} steps on it, ${low} of them on the open cars`); assert.ok(S.score + S.pending - before > 800, 'and it is worth something'); } } finally { await back(); }
});
test('come down on the edge from above, from either side of it, and you have hold of it; the trick has a name', async () => {
  try { for (const u of [20, 48, 77, 105]) for (const sd of [-1, 1]) for (const off of [-.2, 0, .25]) for (const vy of [0, -12]) { const { S, run, T } = await setup({ u, l: sd * (1.42 + off), up: 1.2 }); S.vy += vy; run(1, {}, () => S.roof); assert.ok(S.roof && S.rim === sd, `${u}, ${sd}, ${off}: ${S.rim}`); assert.match(S.log.surface, /^(edge|fifty)$/); } } finally { await back(); }
});
test('from the edge: lean out and you are off over the side, lean in and you are on the roof, jump and you come down on it again', async () => {
  try { for (const sd of [-1, 1]) for (const u of [20, 76, 104]) for (const assist of [false, true]) { const on = async () => { const o = await setup({ u, l: sd * 1.42, up: .3, assist }); o.run(1, {}, () => o.S.rim); assert.equal(o.S.rim, sd); o.run(.25); return o; };
    { const { S, run, W } = await on(); run(3, { axis: sd }, () => !S.air && !S.roof); assert.ok(!S.roof && !S.rim, 'off it'); assert.ok(W.find(S).l * sd > 1.6, `out to the side, ${W.find(S).l.toFixed(1)}`); }
    { const { S, run, W } = await on(); run(.9, () => ({ axis: S.rim ? -sd : 0 }), () => !S.rim); assert.ok(S.roof && !S.rim && !S.grind && !S.air, 'in on to the roof'); run(.3); assert.ok(S.roof && !S.rim, 'and it lets you go'); }
    { const { S, run, W } = await on(); let high = 0; S.step(1 / 60, { ...I, pop: 1 }); assert.ok(S.air && !S.roof && !S.rim); run(3, {}, ({ q }) => { high = Math.max(high, S.y - q.y); return !S.air; }); assert.ok(high > 4, `${high.toFixed(1)} m up`); assert.equal(S.rim, sd, 'down on it again'); } } } finally { await back(); }
});
test('jump at the side of an open car from the snow and you can catch the edge of it, and never come through the side', async () => {
  let caught = 0, tries = 0; try { for (const sd of [-1, 1]) for (const load_ of [.6, 1]) for (const d of [1.9, 2.4, 3]) { const { S, run, T, W } = await setup({ u: 90, l: sd * d, snow: true, v: 24 }); tries++; S.load = load_; S.step(1 / 60, { ...I, pop: 1 }); run(4, () => { const { l, q } = W.find(S); return { axis: Math.max(-1, Math.min(1, (sd * 1.42 - l) * .6 - (S.dir - q.a) * 7)) }; }, ({ u, l, q }) => { if (!S.roof && u > 1 && u < T.LONG_ - 1) assert.ok(Math.abs(l) > T.half(u) - .1 || S.y > q.y + T.top(u, l) - .35, 'inside it'); return S.roof; }); if (S.roof) caught++; }
    assert.ok(caught >= tries / 3, `${caught} of ${tries}`); } finally { await back(); }
});
test('past what stands on the roof at the front there is room along either edge, and over the top of it is a jump', async () => {
  try { for (const sd of [-1, 0, 1]) { const { S, run, T, W } = await setup({ u: 112, l: sd * 1.42, up: .2 }); let high = 0, most = 0; run(6, () => ({ axis: sd ? 0 : Math.max(-1, Math.min(1, -W.find(S).l * .5 - (S.th - W.at(S.t).a) * 3)) }), ({ u, q }) => { if (S.roof) { high = Math.max(high, S.y - q.y); } most = Math.max(most, S.y - q.y); return !S.roof && u > T.LONG_ - 1; }); if (sd) assert.ok(high < 3.6, `beside it, ${high.toFixed(2)}`); else assert.ok(high > 4.2 && most > high + .3, `over it, ${high.toFixed(2)}, ${most.toFixed(2)}`); } } finally { await back(); }
});
test('come down on the edge on your back and you are over in the snow on the roof, not grinding. A clean trick on to it still counts', async () => {
  try { for (const u of [20, 76, 104]) for (const sd of [-1, 1]) for (const off of [-.2, 0, .25]) { const bad = await setup({ u, l: sd * (1.42 + off), up: 1.2 }); bad.S.landing = false; bad.S.flip = 2.6; bad.run(1, {}, () => bad.S.spill); assert.ok(bad.S.spill && !bad.S.rim && !bad.S.grind, `${u}, ${sd}, ${off}: down`); assert.ok(bad.S.roof, 'on the roof');
      bad.run(4, {}, () => { assert.ok(!(bad.S.spill && bad.S.rim), 'nothing to hold on to while you are down'); return !bad.S.spill; }); assert.ok(!bad.S.spill, 'and up again'); assert.equal(bad.said.filter(e => e === 'wipe').length, 1);
      const good = await setup({ u, l: sd * (1.42 + off), up: 1.2 }); good.S.landing = false; good.S.flip = 2 * Math.PI - .3; good.run(1, {}, () => good.S.roof); assert.ok(good.S.rim === sd && !good.S.spill); } } finally { await back(); }
});
test('grind along an open car more slowly than the train goes, and the coach behind takes you along and never lifts you up', async () => {
  try { for (const sd of [-1, 1]) for (const v of [14, 19]) { const { S, run, W, T } = await setup({ u: 46, l: sd * 1.42, up: .3, v: 23 }); run(1, {}, () => S.rim); assert.equal(S.rim, sd); let y0 = null, least = 99; run(1.2, { d: 1 }, ({ u, q }) => { S.v = Math.min(S.v, v); const y = S.y - q.y; if (y0 !== null) assert.ok(y - y0 < .6, `lifted ${(y - y0).toFixed(2)} m at ${u.toFixed(1)}`); y0 = y; least = Math.min(least, u); }); assert.ok(least < 45 && least > 42.5 && T.top(W.find(S).u) < 1.6, `back against it, ${least.toFixed(1)}`); } } finally { await back(); }
});
