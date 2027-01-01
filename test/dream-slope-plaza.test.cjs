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
  assert.equal(Math.max(...mall.bays.keys()),23);
  for(const bay of mall.bays.values()) for(const mesh of [bay.shell,bay.detail,bay.roof]) {
    if(mesh) for(const key of ['position','color','normal','mall','info','tex']) assert.ok(mesh.geometry.attributes[key].array.every(Number.isFinite));
  }
  mall.update({t:0},off);
  assert.equal(mall.bays.size,0);
  assert.equal(mall.hits.length,0);
  assert.equal(solid.all.length,0);
  assert.equal(solid.shapes.size,0);
  assert.equal(mall.group.children.filter(o=>o.visible && o!==mall.wreck.mesh && o.count!==0).length,0);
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

const inMall = async () => {
  const { Ride } = await import('../dream-slope/ride.js');
  const { Solid } = await import('../dream-slope/solid.js');
  const { Plaza } = await import('../dream-slope/plaza.js');
  const { Scene } = await import('../dream-slope/three.module.min.js');
  const P = await import('../dream-slope/path.js');
  const start=P.plazaStart(), solid=new Solid(), mall=new Plaza(new Scene(),solid), off={x:300,y:-1600,z:-6700};
  const at=(q,x,v=22)=>{
    const s=new Ride(start+q);
    s.x=P.centre(s.t)+P.MALL_X+x; s.y=P.height(s.x,s.t); s.dir=s.th=P.heading(s.t); s.v=v; s.vy=v*Math.tan(P.grade(s.x,s.t,s.dir)); s.solid=solid;
    mall.update(s,off); solid.update(1/60,s,off); return s;
  };
  const go=(s,axis,tick=()=>{})=>{
    mall.update(s,off,1/60); solid.update(1/60,s,off);
    for(let i=0;i<2;i++) s.step(1/120,{...idle,axis:axis(s)},{auto:false,hits:mall.hits}); tick();
  };
  return { P,start,mall,solid,at,go,off };
};

test('everything loose in the mall gives way, costs speed and never your line', async () => {
  const { P,start,mall,at,go } = await inMall();
  const kinds=new Set();
  for(const q of [-20,40,100,170,270,340,420,500,560,640,700]) {
    at(q,0);
    const all=[...mall.bays.values()].flatMap(b=>b.things).filter(o=>!o.gone && o.my<.1 && Math.abs(o.mx)<19 && o.mq>q-20 && o.mq<q+60);
    for(const type of new Set(all.map(o=>o.type))) {
      if(kinds.has(type)) continue;
      const o=all.find(o=>o.type===type), s=at(o.mq-7,o.mx); if(o.gone || !o.bay.detail) continue;
      let line=0, hit=0; const was=s.v; s.on=(what,e)=>{ if(what==='smash') { mall.smash(e.o,s,e.v); hit++; } };
      for(let i=0;i<40 && !o.gone;i++) { const d=s.dir; go(s,()=>0); line=Math.max(line,Math.abs(s.dir-d)); }
      assert.ok(o.gone,[type,'at',o.mx.toFixed(1),o.mq.toFixed(0),'stands its ground, rider at',(s.x-P.centre(s.t)-P.MALL_X).toFixed(1),(s.t-start).toFixed(0)].join(' '));
      assert.ok(line<.12,type+' throws you off your line');
      assert.ok(s.v>was*.5 && !s.dream,type+' stops you');
      assert.ok(mall.wreck.lots.length>0,type+' leaves no pieces');
      kinds.add(type);
    }
  }
  for(const type of ['planter','bench','table','chair','mannequin','kiosk','car','carousel','fountain','booth','tankette','parasol','arcade','vending']) assert.ok(kinds.has(type),type+' was never met');
});

test('a shop window breaks when you lean on it, and its pieces come down inside the building', async () => {
  const { P,start,mall,at,go,off } = await inMall();
  const s=at(30,17.5); const broken=[];
  s.on=(what,e)=>{ if(what==='smash') { broken.push(e.o.type); mall.smash(e.o,s,e.v); } };
  let turns=0;
  for(let i=0;i<60*6;i++) { const d=s.dir; go(s,()=>.5); if(Math.abs(s.dir-d)>.3) turns++; assert.ok(Math.abs(s.x-P.centre(s.t)-P.MALL_X)<19.6); }
  assert.ok(broken.filter(k=>/window|shutter|boards|doors/.test(k)).length>=4,broken.join());
  assert.ok(turns<3 && s.v>12);
  const c0=P.centre(start);
  for(const lot of mall.wreck.lots) for(const p of lot.list) {
    const q=-p.p[2], x=p.p[0]+c0-P.centre(start+q), y=p.p[1]+.25*q;
    assert.ok(Number.isFinite(x+y+q) && Math.abs(x)<22.5 && y>-.6, [x,y,q].join());
  }
});

test('riders wandering about in the mall keep moving and are seldom thrown round', async () => {
  const { P,start,mall,at,go } = await inMall();
  let a=5; const rnd=()=>(a=a*48271%2147483647)/2147483647;
  let time=0, turns=0, smashed=0;
  for(let n=0;n<6;n++) {
    mall.clear(); const s=at(-30,(rnd()-.5)*12); let want=0, next=0, t=0, best=s.t, since=0;
    s.on=(what,e)=>{ if(what==='smash') { mall.smash(e.o,s,e.v); smashed++; } };
    while(s.t<start+770) {
      if(t>next) { next=t+1+2.5*rnd(); want=(rnd()*2-1)*21; }
      const d=s.dir; go(s,()=>Math.max(-1,Math.min(1,(Math.atan((P.centre(s.t+12)+P.plazaLine(s.t+12-start)+want-s.x)/12)-s.th)*4)));
      if(Math.abs(s.dir-d)>.2) turns++; t+=1/60;
      if(s.t>best+1) { best=s.t; since=t; }
      assert.ok(t-since<2 && !s.dream,'held at '+(s.t-start));
    }
    time+=t;
  }
  assert.ok(smashed>time*.5 && turns<time/5, smashed+' smashed, '+turns+' turns in '+time);
});

// from the run on to one of the ways in, hands off once you are on it. tick: called after every step
const wayIn = async (m, name, v, assist, tick) => {
  const { P, start, mall, solid, off } = m, { WAYS } = await import('../dream-slope/plaza-plan.js'), { Ride } = await import('../dream-slope/ride.js');
  const w = WAYS[name], s = new Ride(start + w.from - 85), did = { light: 0, glazing: 0 }; mall.clear(); s.assist = assist; s.v = v; s.solid = solid; s.vy = v * Math.tan(P.grade(s.x, s.t, s.dir));
  s.on = (what, e) => { if (what === 'smash') { if (e.o.type in did) did[e.o.type]++; mall.smash(e.o, s, e.v); } };
  for (let i = 0; i < 60 * 50 && s.t < start + 700; i++) {
    mall.update(s, off, 1 / 60); solid.update(1 / 60, s, off); const q = s.t - start, d = 12;
    const to = q < w.from + 12 ? P.plazaTrack(s.t + d) || (q < w.from ? 0 : w.x(q + d) + 50) : q > w.to + (name === 'roof' ? 110 : 10) ? P.plazaLine(q + d) : null;
    const axis = to === null ? 0 : Math.max(-1, Math.min(1, (Math.atan((P.centre(s.t + d) + to - s.x) / d) - s.th) * 4));
    for (let k = 0; k < 2; k++) s.step(1 / 120, { ...idle, axis }, { auto: false, hits: mall.hits });
    tick?.(s, s.t - start, s.x - P.centre(s.t) - P.MALL_X, s.y - P.plazaFloor(s.t)); if (s.dream) break;
  }
  return { s, did };
};

test('up the ramp and down through the skylight, or over the bridge and in through its windows, slow or fast, with help or without', async () => {
  const m = await inMall(), { Plaza } = await import('../dream-slope/plaza.js');
  try { for (const seed of [0, 1, 2]) { m.P.reseed(seed); m.start = m.P.plazaStart(); for (const name of ['roof', 'bridge']) for (const v of [9, 24, 44]) for (const assist of [false, true]) {
    const what = [seed, name, v, assist].join(' '); let top = 0, in_ = null, low = 9, slow = 99; const { s, did } = await wayIn(m, name, v, assist, (s, q, x, y) => { if (q > 60) slow = Math.min(slow, s.v); top = Math.max(top, y); if (q > 30 && q < 660 && Math.abs(x) < 21 && y < 18) { in_ ??= q; low = Math.min(low, y); } });
    assert.ok(!s.dream && s.t >= m.start + 700, what + ': never got through'); assert.ok(in_ !== null && in_ < (name === 'roof' ? 215 : 360), `${what}: in at ${in_}`); assert.ok(low > -.3, what + ': under the floor'); assert.ok(slow > 8, `${what}: down to ${slow}`);
    if (name === 'roof') assert.ok(top > 20.9 && did.light >= 3, `${what}: ${top}, ${did.light} panes`); else assert.ok(Math.abs(top - 7) < 3 && did.glazing === 2, `${what}: ${did.glazing} windows`);
  } } } finally { m.P.reseed(0); } assert.ok(Plaza);
});

test('the camera comes in with you, by the roof and by the bridge, and never jumps', async () => {
  const m = await inMall(), { P } = m, { passage, behind } = await import('../dream-slope/follow.js');
  for (const name of ['roof', 'bridge']) for (const v of [16, 36]) { let p = null, yaw = null, high = 0, was = null, y0 = 0, out = 0, kept = 0; const o = {};
    await wayIn(m, name, v, false, (s, q, x, y) => { if (yaw === null) { yaw = s.dir; high = s.y; } yaw += (s.dir - yaw) * (1 - Math.exp(-4.5 / 60)); high = Math.max(s.y - 3, Math.min(s.y + 3, high + (s.y - high) * (1 - Math.exp(-(s.air ? 7 : 12) / 60)))); const back = 3.9 + s.v * .035, X = s.x - Math.sin(yaw) * back, T = s.t - Math.cos(yaw) * back; p = passage(s, p);
      behind(s, p, X, T, high + 2.6, { near: [], hits: [], solid: s.roof?.it || s.air && s.bail != null || m.mall.inside ? m.solid : null }, o, 1 / 60); assert.ok([o.x, o.y, o.t].every(Number.isFinite)); const c = [o.x - s.x, o.y - s.y, o.t - s.t];
      if (was && Math.abs(s.y - y0) < 1) assert.ok(Math.hypot(...c.map((n, i) => n - was[i])) < 1.3, `${name} ${v}: it jumps ${c.map((n, i) => (n - was[i]).toFixed(1))} at ${q | 0}, ${x.toFixed(1)}, ${y.toFixed(1)}`); was = c; y0 = s.y;
      if (q > 370 && q < 640) { kept++; if (Math.abs(o.x - P.centre(o.t) - P.MALL_X) > 21) out++; } });
    assert.ok(kept > 200 && !out, `${name} ${v}: ${out} of ${kept} from outside`); }
});

test('the edges of the upper floors can be ground, from the foot of one escalator to the foot of the other, and you can get off either side', async () => {
  const m = await inMall(), { P, start, mall, go, at } = m, edge = -4;
  const on = (q, x, y, v = 24) => { mall.clear(); const s = at(q, x, v); s.y = P.plazaFloor(s.t) + y; s.air = .01; s.vy = -6; s.assist = false; s.on = (what, e) => { if (what === 'smash') mall.smash(e.o, s, e.v); }; return s; };
  const grind = (s, lean) => { let n = 0; for (let i = 0; i < 400 && !s.grind; i++, n++) go(s, () => s.air ? 0 : lean); assert.ok(s.grind, `never got on: ${s.t - start | 0}, ${(s.x - P.centre(s.t) - P.MALL_X).toFixed(1)}, ${(s.y - P.plazaFloor(s.t)).toFixed(1)}`); };
  { const s = on(150, edge, 0); let last = 0; for (let i = 0; i < 60 * 20 && s.t < start + 520; i++) { go(s, () => s.grind ? 0 : Math.max(-1, Math.min(1, (Math.atan((P.centre(s.t + 12) + P.MALL_X + edge - s.x) / 12) - s.th) * 5))); if (s.grind) last = s.t - start; else assert.ok(s.t < start + 175 || last > 500, `off it at ${last}`); } assert.ok(last > 500, `${last}`); }
  for (const [q, x, y, side] of [[240, -4, 7, 1], [240, 14.5, 7, -1], [40, -16, 7, 1], [40, 16, 14, -1], [590, 4, 1.05, -1]]) { const s = on(q, x - side * 1.6, y + .3); grind(s, side * .35); assert.ok(Math.abs(s.x - P.centre(s.t) - P.MALL_X - x) < .5); }
  for (const way of [-1, 1]) { const s = on(240, edge - 1.5, 7.3); grind(s, .35); let t = 0; while (s.grind && t++ < 200) go(s, () => way); for (let i = 0; i < 260 && (s.air || i < 5); i++) go(s, () => 0); const y = s.y - P.plazaFloor(s.t); assert.ok(way < 0 ? Math.abs(y - 7) < .4 : Math.abs(y) < .4, `off to the ${way}, and down at ${y.toFixed(1)}`); }
  { const s = on(240, edge, 9); grind(s, 0); } // from above
  { const s = on(240, edge - 7, 7.3); s.dir = s.th = P.heading(s.t) + .9; for (let i = 0; i < 90; i++) { go(s, () => 0); assert.ok(!s.grind, 'straight at it, you go over'); } }
});

test('nothing of what holds them up is in your way on the ramps: up the middle, or a little to either side, you go straight', async () => {
  const m = await inMall(), { P, start, mall, solid, off } = m, { WAYS } = await import('../dream-slope/plaza-plan.js'), { Ride } = await import('../dream-slope/ride.js');
  for (const [name, from, to] of [['roof', -62, 54], ['bridge', 219, 272]]) for (const v of [12, 26, 40]) for (const dx of [-2.6, -1, 0, 1, 2.6]) {
    mall.clear(); const s = new Ride(start + from), w = WAYS[name]; s.assist = false; s.solid = solid; s.v = v; s.x = P.centre(s.t) + P.MALL_X + w.x(from) + dx; s.y = P.plazaFloor(s.t) + w.y(from) + .3; s.air = .01; s.vy = -3; s.dir = s.th = P.heading(s.t); let hit = 0; const b = s.beside_; s.beside_ = (...a) => { const r = b.apply(s, a); if (r) hit++; return r; };
    for (let i = 0; i < 60 * 20 && s.t < start + to; i++) { mall.update(s, off, 1 / 60); solid.update(1 / 60, s, off); const way = P.centre(s.t + 12) + P.MALL_X + w.x(s.t - start + 12) + dx; for (let k = 0; k < 2; k++) s.step(1 / 120, { ...idle, axis: Math.max(-1, Math.min(1, (Math.atan((way - s.x) / 12) - s.th) * 4)) }, { auto: false, hits: mall.hits }); }
    assert.equal(hit, 0, `${name} ${v} ${dx}: into something`); assert.ok(s.t >= start + to && Math.abs(s.y - P.plazaFloor(s.t) - w.y(s.t - start)) < 1.5, `${name} ${v} ${dx}: ${s.t - start | 0}, ${(s.y - P.plazaFloor(s.t)).toFixed(1)}`);
  }
});
