const test = require('node:test');
const assert = require('node:assert/strict');
const idle = { l:0, r:0, u:0, d:0, axis:0, jump:0, boost:0, pop:0 };
const load = async () => {
  const P = await import('../dream-slope/path.js');
  const A = await import('../dream-slope/annex.js');
  const { Ride } = await import('../dream-slope/ride.js');
  const { Scene, MeshBasicMaterial } = await import('../dream-slope/three.module.min.js');
  const places = { tide: await import('../dream-slope/tide.js') };
  return { P, A, Ride, places, build: () => new A.Annex(new Scene(), new MeshBasicMaterial(), places) };
};
const streets = (P, kinds) => [5,10].map(n => P.streetAt(n*P.ZONE+2100)).filter(s => kinds[s.kind]);
const run = g => { let r; do r = g.next(); while (!r.done); return r.value; };

test('a street that is a building stays in budget, and nothing you could not ride through is in reach', async () => {
  const { P, places, A } = await load();
  for (const seed of [0,1,2]) {
    P.reseed(seed);
    for (const street of streets(P,places)) {
      let triangles = 0, things = 0;
      for (let n=0; n<A.BAYS; n++) {
        const b = run(places[street.kind].bay(street.from,n));
        things += b.things.length;
        for (const k of ['shell','over','detail']) {
          const g = b[k], p = g.attributes.mall;
          triangles += g.index.count/3;
          for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), `${k} ${n}`);
          assert.ok(g.index.array.every(i => i<p.count));
          if (k==='detail' && b.things.length) {
            // whatever is part of something that gives way may stand in the way
            const loose = b.things.flatMap(t => t.bits.map(q => [q[0],q[1]]));
            const mine = new Uint8Array(p.count);
            for (const [a,e] of loose) mine.fill(1,a,e);
            for (let i=0;i<p.count;i++) if (!mine[i] && Math.abs(p.getX(i))<9) assert.ok(p.getY(i)>10.5, `detail ${n}: ${p.getX(i)}, ${p.getY(i)}`);
          } else if (k==='over') {
            for (let i=0;i<p.count;i++) if (Math.abs(p.getX(i))<9) assert.ok(p.getY(i)>10.5, `over ${n}`);
          }
        }
      }
      assert.ok(triangles<210000, `${triangles} triangles`);
      assert.ok(things>60, `${things} things`);
    }
  }
  P.reseed(0);
});

test('what stands about in there is off the line, clear of the rails and the jump, and gives way', async () => {
  const { P, places, A, Ride, build } = await load();
  for (const seed of [0,1]) {
    P.reseed(seed);
    for (const { from, to } of streets(P,places)) {
      const annex = build(), off = {x:300,y:-1600,z:-6700};
      for (const lane of [0,-6,6]) {
        const s = new Ride(from-40);
        s.x += lane; s.y = P.height(s.x,s.t); s.v = 24;
        let smashed = 0, stuck = 0;
        s.on = (what,o) => { if (what==='smash') { smashed++; annex.smash(o.o,s,o.v); assert.ok(o.o.gone); } if (what==='bump') stuck++; };
        for (let i=0;i<4000 && s.t<to+10;i++) {
          if (i%3===0) annex.update(s,off,1/30);
          const aim = P.centre(s.t+12)+lane-s.x;
          s.step(1/90,{...idle,axis:Math.max(-1,Math.min(1,(Math.atan(aim/12)-s.th)*4))},{hits:annex.hits});
        }
        assert.ok(s.t>=to+10 && !stuck && s.v>10, JSON.stringify({seed,lane,t:s.t-from,stuck,v:s.v}));
        if (!lane) assert.equal(smashed,0); else assert.ok(smashed>0,'something to hit at the side');
      }
      assert.ok(annex.inside===0);
    }
  }
  P.reseed(0);
});

test('a street comes and goes: built before you get there, let go of after, and the light changes only inside', async () => {
  const { P, places, A, Ride, build } = await load();
  P.reseed(0);
  const [street] = streets(P,places), annex = build(), off = {x:0,y:0,z:0}, at = t => { const s = new Ride(t); s.t = t; s.x = P.centre(t); s.y = P.height(s.x,t); annex.update(s,off); return annex; };
  assert.equal(at(street.from-1400).now,null);
  for (let i=0;i<400 && annex.bays.size<A.BAYS;i++) at(street.from-700);
  assert.equal(annex.bays.size,A.BAYS);
  assert.equal(annex.inside,0);
  at(street.from+100); assert.equal(annex.inside,1); assert.ok(annex.bays.size<A.BAYS);
  at(street.to+80); assert.equal(annex.now,null); assert.equal(annex.bays.size,0); assert.equal(annex.group.children.length,2);
});
