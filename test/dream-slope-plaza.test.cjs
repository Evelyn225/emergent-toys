const test = require('node:test');
const assert = require('node:assert/strict');
const idle = { l:0, r:0, u:0, d:0, axis:0, jump:0, boost:0, pop:0 };

test('Paradise Plaza has a clear through line and keeps the mountain open', async () => {
  const P = await import('../dream-slope/path.js');
  const { Terrain } = await import('../dream-slope/terrain.js');
  const terrain = Object.create(Terrain.prototype);
  try {
    for (const seed of [0,1,2,77,2027]) {
      P.reseed(seed);
      const start = P.plazaStart();
      assert.equal(P.plazaAt(start+10*P.ZONE).q,0);
      assert.equal(P.plazaAt(start+P.ZONE),null);
      for (let q=-P.APPROACH;q<=P.PLAZA+P.APPROACH;q+=4) {
        const t=start+q, x=P.centre(t);
        assert.equal(P.forkSnow(t),null);
        assert.equal(P.streetAt(t),null);
        assert.ok(Math.abs(P.height(x,t)-P.base(t)-P.kicker(t))<.2);
        if(q>=0 && q<=P.PLAZA) {
          for (const u of [-10,0,10]) {
            assert.equal(P.powder(x+P.MALL_X+u,t),0);
            assert.ok(Math.abs(P.height(x+P.MALL_X+u,t)-P.plazaFloor(t))<.01);
          }
        }
      }
      for(const o of terrain.between(start,start+P.PLAZA)) {
        if(!o.far) assert.ok(Math.abs(o.x-P.centre(o.t)-P.MALL_X)>22,o.kind);
      }
    }
  } finally { P.reseed(0); }
});

test('snow, both escalators and the fountain rail connect to the exit at speed', async () => {
  const { Ride } = await import('../dream-slope/ride.js');
  const { Solid } = await import('../dream-slope/solid.js');
  const { Plaza } = await import('../dream-slope/plaza.js');
  const { Scene } = await import('../dream-slope/three.module.min.js');
  const P = await import('../dream-slope/path.js');
  const start = P.plazaStart(), solid = new Solid(), mall = new Plaza(new Scene(),solid);
  const off = {x:300,y:-1600,z:-6700};
  for(const lane of [0,-10.5,-3,10.5,'auto']) {
    const auto=lane==='auto';
    const line=t=>{
      const q=t-start;
      const side=auto?0:lane*Math.max(0,Math.min(1,(q-10)/110,(q-480)*Math.sign(lane)/40,(745-q)/20));
      return P.centre(t)+P.plazaLine(q)+side;
    };
    const s=new Ride(start-(auto?72:184));
    s.x=line(s.t); s.y=P.height(s.x,s.t); s.solid=solid; s.v=23;
    s.th=s.dir=Math.atan((line(s.t+18)-s.x)/18);
    s.vy=s.v*Math.tan(P.grade(s.x,s.t,s.dir));
    let grind=0, deck=0;
    for(let i=0;i<6300 && s.t<start+955;i++) {
      if(i%3===0) { mall.update(s,off); solid.update(1/30,s,off); }
      const d=s.v*.48, axis=auto?0:Math.max(-1,Math.min(1,(Math.atan((line(s.t+d)-s.x)/d)-s.th)*5));
      s.step(1/90,{...idle,axis},{auto});
      if(s.grind) grind++;
      if(s.roof) deck++;
      assert.ok(!s.dream && s.v>14 && Number.isFinite(s.y),String(lane));
    }
    assert.ok(s.t>=start+955 && s.t<start+956 && Math.abs(s.x-P.centre(s.t))<6,String(lane));
    if(lane===-3) assert.ok(grind>180);
    else if(Math.abs(lane)>9) assert.ok(deck>350);
    else assert.equal(grind+deck,0);
  }
  assert.equal(mall.bays.size,24);
  for(const mesh of mall.group.children) {
    for(const key of ['position','color','normal','wear']) assert.ok(mesh.geometry.attributes[key].array.every(Number.isFinite));
  }
  mall.update({t:0},off);
  assert.equal(solid.all.length,0);
  assert.equal(solid.shapes.size,0);
  assert.equal(mall.group.children.length,0);
});

test('jump onto the inside edges of both ramps and clear the broken exit at speed', async () => {
  const { Ride } = await import('../dream-slope/ride.js');
  const { Solid } = await import('../dream-slope/solid.js');
  const { Plaza } = await import('../dream-slope/plaza.js');
  const { Scene } = await import('../dream-slope/three.module.min.js');
  const P = await import('../dream-slope/path.js');
  const start=P.plazaStart(), solid=new Solid(), mall=new Plaza(new Scene(), solid);
  const off={x:300,y:-1600,z:-6700};
  for(const [x,toe,end] of [[-5.6,160,250],[5.6,576,825],[12,576,825]]) {
    const s=new Ride(start+toe-25);
    s.x=P.centre(s.t)+P.MALL_X+x;
    s.dir=s.th=P.heading(s.t);
    s.v=36; s.solid=solid; s.y=P.height(s.x,s.t);
    s.vy=s.v*Math.tan(P.grade(s.x,s.t,s.dir));
    let jumped=false, landed=false, launched=false, crossed=false;
    for(let i=0;i<1200 && s.t<start+end;i++) {
      if(i%3===0) { mall.update(s,off); solid.update(1/30,s,off); }
      const q=s.t-start, axis=Math.max(-1,Math.min(1,(Math.atan((P.centre(s.t+14)+P.MALL_X+x-s.x)/14)-s.th)*5));
      const pop=(!jumped && q>=toe-10) || (!launched && q>=734);
      if(pop && q<734) jumped=true;
      if(pop && q>=734) { assert.ok(s.roof); launched=true; }
      s.step(1/90,{...idle,axis,pop,jump:q<toe-10 || q>690 && q<734},{auto:false});
      if(s.roof && q>toe+10 && q<toe+55) landed=true;
      if(q>=768 && s.air) crossed=true;
      assert.ok(!s.dream && s.v>18, 'lane '+x+' at '+q);
    }
    assert.ok(jumped && landed && s.t>=start+end, 'lane '+x);
    if(x>0) assert.ok(launched && crossed);
  }
});
