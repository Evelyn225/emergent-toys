const test = require('node:test');
const assert = require('node:assert/strict');
const idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };
const load = async () => ({ P: await import('../dream-slope/path.js'), B: await import('../dream-slope/byways.js') });
const some = (P, B, seeds, each = 2) => seeds.flatMap(seed => { P.reseed(seed); const l = []; for (let n = 0; l.length < each; n++) { const g = B.gorgeAt(n * P.ZONE + 900); if (g) l.push({ seed, ...g }); } return l; });

test('the gorge leaves the run and comes back to it, out of sight, and keeps clear of everything else', async () => {
  const { P, B } = await load(); let found = 0;
  try {
    for (const seed of [0, 1, 2, 7]) { P.reseed(seed); for (let n = 0; n < 24; n++) { const g = B.gorgeAt(n * P.ZONE + 900); if (!g) continue; found++; for (let t = g.from; t <= g.to; t += 20) { assert.ok(!P.streetAt(t) && !P.crossing(t, 60) && !P.indoors(t) && !P.forkSnow(t)); if (g.sg < 0) assert.ok(!P.tram(t)); else assert.ok(!P.plazaAt(t, 200)); } } }
    assert.ok(found > 40 && found < 80, `${found} in 276 km`);
    for (const g of some(P, B, [0, 2, 7])) { P.reseed(g.seed);
      assert.equal(B.wayX(g.from), P.centre(g.from)); assert.equal(B.wayX(g.to), P.centre(g.to));
      for (let t = g.from + 260; t < g.to - 260; t += 15) { const x = P.centre(t), y = P.height(x, t) + 1.7; assert.ok(Math.abs(B.wayX(t) - x) > 45);
        for (const far of [30, 90]) { const X = B.wayX(t + far), Y = P.height(X, t + far) + 1.5; let hid = false; for (let u = .05; u < 1 && !hid; u += .02) hid = P.height(x + (X - x) * u, t + far * u) > y + (Y - y) * u; assert.ok(hid, `seen from the run at ${t}`); } }
      for (let t = g.from; t < g.to; t += 1) for (const d of [-2, 0, 2]) { const x = P.centre(t) + d, r = B.byway(t); assert.equal(B.cut(5, x, t, d), 5); assert.ok(!r || Number.isFinite(P.height(x, t))); }
      for (let t = g.from + 4; t < g.to - 4; t += .5) { const a = P.height(B.wayX(t), t), b = P.height(B.wayX(t + .5), t + .5); assert.ok(Math.abs(b - a) < (B.leap(B.wayX(t), t) || B.leap(B.wayX(t + .5), t + .5) ? 2.4 : .5), `a step in the floor at ${t - g.from}`); } }
  } finally { P.reseed(0); }
});

test('nothing solid stands on the floor of the gorge', async () => {
  const { P, B } = await load(), { Terrain } = await import('../dream-slope/terrain.js'), T = Object.create(Terrain.prototype);
  try {
    for (const g of some(P, B, [1, 7, 77], 1)) { P.reseed(g.seed); let walls = 0; for (const o of T.between(g.from + 60, g.to - 60)) { const r = B.byway(o.t); if (!r || o.far || !o.rad) continue; const a = Math.abs(o.x - r.x); if (o.own) { if (Math.abs(r.q - B.GATE) > 12) walls++; assert.ok(a > (Math.abs(r.q - B.GATE) > 12 ? B.FLOOR : 11), `a rock ${a} m from the middle`); } else if (r.open > .8) assert.ok(a > B.FLOOR + 3, `${o.kind} ${a} m from the middle`); } assert.ok(walls > 120); }
  } finally { P.reseed(0); }
});

test('you can ride the gorge any way you like: hands off, from wall to wall, and along the ice', async () => {
  const { P, B } = await load(), { Ride } = await import('../dream-slope/ride.js'), { Terrain } = await import('../dream-slope/terrain.js'), T = Object.create(Terrain.prototype);
  const ride = (g, from, aim, hits) => { const S = new Ride(from), said = []; S.x = B.wayX(from); S.y = P.height(S.x, from); S.v = 22; S.th = S.dir = B.wayTurn(from); S.on = w => said.push(w); for (let c = 0; c < 90 && S.t < g.to - 130; c += 1 / 90) { S.step(1 / 90, { ...idle, axis: aim ? aim(S, c) : 0 }, { clock: c, hits: hits.filter(o => o.rad && Math.abs(o.t - S.t) < 10) }); assert.ok(!S.fell, `fell at ${S.t - g.from}`); } assert.ok(S.t >= g.to - 130, 'got to the end of it'); return said; };
  const to = (S, off) => { const d = Math.max(7, S.v * .5); return Math.max(-1, Math.min(1, (Math.atan((B.wayX(S.t + d) + off - S.x) / d) - S.th) * 5)); };
  try {
    for (const g of some(P, B, [0, 3], 2)) { P.reseed(g.seed); const hits = T.between(g.from + 100, g.to);
      assert.ok(!ride(g, g.from + 150, null, hits).some(w => /bump|scrape|hop|free/.test(w)), 'left alone, the banks bring you round before you get to the rock');
      ride(g, g.from + 150, (S, c) => to(S, 17 * Math.sin(c * .8)), hits);
      assert.ok(ride(g, g.from + 560, S => to(S, B.ICE.off * g.sg), hits).includes('grind'), 'on to the ice'); }
  } finally { P.reseed(0); }
});
