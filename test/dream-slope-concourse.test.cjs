const test = require('node:test');
const assert = require('node:assert/strict');

test('rare streets alternate without replacing a yarn draw or flooding the opening run', async () => {
  const P = await import('../dream-slope/path.js');
  for (let seed = 0; seed < 24; seed++) {
    P.reseed(seed);
    const counts = { sugar: 0, tide: 0, yarn: 0 };
    for (let n=0; n<=50; n++) {
      const t = n*P.ZONE + 2100, street = P.streetAt(t);
      assert.equal(!!P.yarn(t), street?.kind === 'yarn');
      if (!street) continue;
      counts[street.kind]++;
      if (street.kind === 'yarn') continue;
      assert.ok(n>=5 && n%5===0);
      assert.equal(P.streetAt(street.from-1), null);
      assert.equal(P.streetAt(street.to+1), null);
      assert.equal(P.streetAt(street.from-1,2).kind, street.kind);
      const { from } = street;
      if (street.kind === 'sugar') {
        assert.ok(P.kicker(from+48)>1.5);
        assert.equal(P.rail(from+80).off,0);
      } else {
        assert.ok(P.lump(P.centre(t)+9,t)>1.8);
        assert.equal(P.rail(from+48).off,-3.5);
        assert.equal(P.rail(from+172).off,3.5);
      }
    }
    assert.deepEqual(counts,{ sugar:5, tide:5, yarn:10 });
  }
  P.reseed(0);
});

test('instanced street batches stay finite, within budget and clear of the trick line', async () => {
  const { concourses } = await import('../dream-slope/concourse.js');
  for (const [name,batches] of Object.entries(concourses)) {
    let triangles = 0;
    for (const [make,at] of batches) {
      const g = make(), p = g.attributes.position;
      for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite));
      for (let i=0; i<p.count; i++) {
        if (Math.abs(p.getX(i))<9) assert.ok(p.getY(i)>11, make.name);
      }
      for (let j=0; j<16; j++) if (at(j)) triangles += g.index.count/3;
    }
    assert.ok(triangles<140000,name);
  }
});

test('both streets can be ridden straight through and bypassed on either side', async () => {
  const P = await import('../dream-slope/path.js'), { Ride } = await import('../dream-slope/ride.js');
  for (const seed of [0,1,2]) {
    P.reseed(seed);
    for (const n of [5,10]) {
      const { from,to,kind } = P.streetAt(n*P.ZONE+2100);
      for (const offset of [-26,0,26]) {
        const S = new Ride(from-36);
        S.x += offset;
        S.y = P.height(S.x,S.t);
        S.v = 24;
        let hits = 0, high = 0;
        S.on = e => { if (['wall','fall','yarn'].includes(e)) hits++; };
        for (let i=0; i<2500 && S.t<to+6; i++) {
          const aim = P.centre(S.t+15)+offset-S.x;
          const axis = Math.max(-1,Math.min(1,(Math.atan(aim/15)-S.th)*3));
          S.step(1/60,{l:0,r:0,u:0,d:0,axis:S.air?0:axis,jump:0,pop:0,boost:0},{});
          if (S.t>from && S.t<to) high = Math.max(high,S.y-P.base(S.t));
        }
        assert.ok(S.t>=to && hits===0, JSON.stringify({seed,kind,offset,hits,t:S.t-from}));
        if (!offset) assert.ok(high<9.5);
      }
    }
  }
  P.reseed(0);
});

test('crossing portals have a deep return behind the facing and keep the train opening clear', async () => {
  const { portal, crossingDepths } = await import('../dream-slope/coaches.js');
  const { WIDE, SPRING } = await import('../dream-slope/path.js');
  const back = crossingDepths();
  back.computeBoundingBox();
  assert.ok(back.boundingBox.min.z < -6);
  for (const g of [portal(false), portal(true), back]) {
    for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite));
    assert.ok(g.index.array.every(i => i < g.attributes.position.count));
  }
  const p = portal(false).attributes.position;
  for (let i=0; i<p.count; i++) {
    if (p.getY(i) > 0) assert.ok(Math.hypot(p.getX(i), Math.max(0,p.getY(i)-SPRING)) >= WIDE-.15);
  }
});
