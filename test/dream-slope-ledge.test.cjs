const test = require('node:test');
const assert = require('node:assert/strict');
const idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
const load = async () => ({ P: await import('../dream-slope/path.js'), B: await import('../dream-slope/byways.js') });
const all = (P, B, seed, n) => { P.reseed(seed); return Array.from({ length: n }, (_, i) => B.ledgeAt(i * P.ZONE + 1000) || B.ledgeAt(i * P.ZONE + 2000)).filter(Boolean); };

test('the ledge leaves the run and comes back to it, 20 m up and with a drop beside it, and keeps clear of everything else', async () => {
  const { P, B } = await load(); let found = 0;
  try {
    for (const seed of [0, 1, 2, 7]) for (const g of all(P, B, seed, 24)) { found++;
      for (let t = g.from; t <= g.to; t += 20) { assert.ok(!B.gorgeAt(t) && !P.streetAt(t) && !P.crossing(t, 60) && !P.indoors(t) && !P.forkSnow(t)); if (g.sg < 0) assert.ok(!P.tram(t)); else assert.ok(!P.plazaAt(t, 200)); }
      assert.equal(B.wayX(g.from), P.centre(g.from)); assert.equal(B.wayX(g.to), P.centre(g.to));
      for (const q of [420, 500, 570]) { const t = g.from + q, x = B.wayX(t), up = P.height(x, t), low = P.height(x - g.sg * 18, t); assert.ok(up - P.base(t) > 15, 'high up'); assert.ok(up - low > 14, 'with a drop beside it'); assert.ok(P.height(x + g.sg * 20, t) > up + 1.5, 'and a bank on the other side'); } }
    assert.ok(found > 30 && found < 70, `${found} in 276 km`);
    for (const seed of [0, 7]) for (const g of all(P, B, seed, 8)) {
      for (let t = g.from; t < g.to; t += 1) for (const d of [-2, 0, 2]) assert.equal(B.cut(5, P.centre(t) + d, t, d), 5, 'the run is left as it is');
      for (let t = g.from + 4; t < g.to - 4; t += .5) { const a = P.height(B.wayX(t), t), b = P.height(B.wayX(t + .5), t + .5), q = t - g.from, edge = [B.LEDGE.PIT - 2, ...B.LEDGE.KICKS.map(k => k[0])].some(k => q > k - 1 && q < k + 5); assert.ok(Math.abs(b - a) < (edge ? 2.6 : .5), `a step at ${q}`); } }
  } finally { P.reseed(0); }
});

test('nothing stands in your way along the ledge', async () => {
  const { P, B } = await load(), { Terrain } = await import('../dream-slope/terrain.js'), T = Object.create(Terrain.prototype);
  try { for (const seed of [1, 7, 77]) for (const g of all(P, B, seed, 8).slice(0, 2)) { let wall = 0; P.reseed(seed); for (const o of T.between(g.from + 100, g.to - 60)) { const r = B.byway(o.t); if (o.away) wall++; if (!r || o.far || !o.rad || r.o < 20) continue; const u = (o.x - r.x) * r.sg; assert.ok(u > 7.5 || u < -6.5, `${o.kind} ${u} m from the middle at ${r.q}`); } assert.ok(wall > 40, 'and it stands on a cliff'); } } finally { P.reseed(0); }
});

test('you can ride the ledge with your hands off, slide along the edge of it, and get off it anywhere', async () => {
  const { P, B } = await load(), { Ride } = await import('../dream-slope/ride.js'), { Terrain } = await import('../dream-slope/terrain.js'), T = Object.create(Terrain.prototype);
  const ride = (g, from, aim, hits, press = () => ({})) => { const S = new Ride(from), said = []; S.x = B.wayX(from); S.y = P.height(S.x, from); S.v = 22; S.th = S.dir = B.wayTurn(from); S.on = w => said.push(w); let low = 0; for (let c = 0; c < 60 && S.t < g.to - 20; c += 1 / 90) { const q = S.t - g.from; S.step(1 / 90, { ...idle, axis: aim && !S.grind ? aim(S, q) : 0, ...press(q) }, { clock: c, hits: hits.filter(o => o.rad && Math.abs(o.t - S.t) < 10) }); assert.ok(!S.fell, 'off the mountain'); if (q < 560 && !B.within(S.x, S.t)) low++; } assert.ok(S.t >= g.to - 20, 'stuck'); return { said, low }; };
  const to = (S, off) => { const d = Math.max(7, S.v * .5); return Math.max(-1, Math.min(1, (Math.atan((B.wayX(S.t + d) + off - S.x) / d) - S.th) * 5)); };
  let slid = 0, rides = 0; try {
    for (const seed of [0, 3]) for (const g of all(P, B, seed, 8).slice(0, 2)) { const hits = T.between(g.from + 100, g.to);
      assert.equal(ride(g, g.from + 200, null, hits).low, 0, 'left alone you stay up there');
      if (ride(g, g.from + 405, (S, q) => to(S, g.sg * B.LEDGE.BRINK.off), hits, q => ({ jump: q > 430 && q < 446 ? 1 : 0, pop: Math.abs(q - 448) < .3 ? 1 : 0 })).said.includes('grind')) slid++; rides++;
      const off = ride(g, g.from + 300, S => B.within(S.x, S.t) ? (Math.abs(S.th - B.wayTurn(S.t)) < .3 ? -g.sg : 0) : Math.max(-1, Math.min(1, (Math.atan((P.centre(S.t + 14) - S.x) / 14) - S.th) * 5)), hits); assert.ok(off.low > 0 && !off.said.some(w => /hop|free/.test(w)), 'over the edge, and down on to the run'); }
    assert.ok(slid >= rides - 1, `on to the rail ${slid} times of ${rides}`);
  } finally { P.reseed(0); }
});

test('the cliff it stands on is never higher than the snow on top of it', async () => {
  const { P, B } = await load(), { Terrain } = await import('../dream-slope/terrain.js'), { TOPS, piece } = await import('../dream-slope/cliffs.js'), T = Object.create(Terrain.prototype);
  for (const k in TOPS) for (const [v, top] of TOPS[k].entries()) { const g = piece(k, v); g.computeBoundingBox(); assert.ok(g.boundingBox.max.y <= top && g.boundingBox.max.y > top - .4, `${k} ${v}`); }
  try { for (const seed of [1, 7, 77]) for (const g of all(P, B, seed, 8).slice(0, 2)) { P.reseed(seed); for (const o of T.between(g.from + 100, g.to - 60)) if (o.away && o.look) { const L = o.look, r = B.byway(L.t); assert.ok(L.y + TOPS[L.kind][L.v] * L.sy < P.height(r.x - g.sg * 6, L.t), `${L.kind} at ${r.q}`); } } } finally { P.reseed(0); }
});
