const test = require('node:test');
const assert = require('node:assert/strict');
const idle = { l:0, r:0, u:0, d:0, axis:0, jump:0, boost:0, pop:0 };
const load = async () => {
  const P = await import('../dream-slope/path.js');
  const A = await import('../dream-slope/annex.js');
  const { Ride } = await import('../dream-slope/ride.js');
  const { Scene } = await import('../dream-slope/three.module.min.js');
  const places = { tide: await import('../dream-slope/tide.js'), sugar: await import('../dream-slope/sugar.js') };
  return { P, A, Ride, places, build: () => new A.Annex(new Scene(), places) };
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
  at(street.from+100); assert.equal(annex.inside,1); assert.equal(annex.bays.size,A.BAYS); // it is still there if you look round
  at(street.to+200); assert.equal(annex.now,null); assert.equal(annex.bays.size,0); assert.equal(annex.group.children.length,3); // the glow, the wreck, and the one that only asks for the shader
});

test('the tide breaks in front of you, comes under you, carries you to the door and lets you go', async () => {
  const { P, places, A, Ride, build } = await load();
  for (const seed of [0,3]) {
    P.reseed(seed);
    const { from, to } = streets(P,places).find(s => s.kind==='tide');
    for (const [v,lane] of [[24,0],[14,0],[40,0],[24,-3.5],[24,8]]) {
      const annex = build(), off = {x:0,y:0,z:0}, s = new Ride(from-60), heard = [];
      annex.hear = w => heard.push(w);
      s.x += lane; s.y = P.ground(s.x,s.t); s.v = v;
      let on = 0, tube = 0, fell = 0, steep = 0;
      for (let i=0;i<5400 && s.t<to+140;i++) {
        if (i%3===0) annex.update(s,off,1/30);
        annex.tick(1/90,s);
        const y = s.y, aim = P.centre(s.t+12)+lane-s.x;
        s.step(1/90,{...idle,axis:s.air?0:Math.max(-1,Math.min(1,(Math.atan(aim/12)-s.th)*4))},{hits:annex.hits});
        assert.ok([s.x,s.y,s.t,s.v].every(Number.isFinite));
        if (annex.wave?.wet) { on += 1/90; if (annex.wave.tube>.5) tube += 1/90; if (annex.wave.carried) steep = Math.max(steep,Math.abs(s.y-y)*90-s.v*.6); }
        if (s.y<P.height(s.x,s.t)-.3) fell++;
      }
      const tag = JSON.stringify({seed,v,lane,on,tube,fell,steep,heard});
      assert.ok(s.t>=to+140, tag);
      assert.equal(fell,0,tag);
      assert.ok(on>3, tag);
      assert.ok(steep<9, tag);
      if (lane===8) assert.ok(tube>2, tag);
      assert.deepEqual(['break','crash','caught'].map(w => heard.includes(w)),[true,true,true],tag);
      assert.ok(heard.indexOf('break')<heard.indexOf('crash') && heard.indexOf('crash')<heard.indexOf('caught'),tag);
      assert.equal(P.ground(s.x,s.t),P.height(s.x,s.t));
      annex.update({...s,t:to+600},off); annex.tick(1/90,s);
      assert.equal(P.afloat(P.centre(from+100),from+100),false);
    }
  }
  P.reseed(0);
});

test('stop, and the tide goes on without you', async () => {
  const { P, places, Ride, build } = await load();
  P.reseed(0);
  const { from } = streets(P,places).find(s => s.kind==='tide'), annex = build(), s = new Ride(from-60);
  for (let i=0;i<5400 && annex.wave?.state!==3;i++) {
    if (i%3===0) annex.update(s,{x:0,y:0,z:0},1/30);
    annex.tick(1/90,s);
    s.step(1/90,{...idle,d:s.t>from+90?1:0},{hits:annex.hits});
  }
  assert.equal(annex.wave.state,3);
  assert.ok(s.t<from+256 && Math.abs(s.y-P.height(s.x,s.t))<.5, `${s.t-from}, ${s.y-P.height(s.x,s.t)}`);
});

test('the gumball machine goes as you come up to it, and what was in it keeps you company without stopping you', async () => {
  const { P, places, Ride, build } = await load();
  for (const [seed,v] of [[0,24],[2,14],[2,42]]) {
    P.reseed(seed);
    const { from, to } = streets(P,places).find(s => s.kind==='sugar'), annex = build(), s = new Ride(from-500), heard = [];
    annex.hear = w => heard.push(w); s.y = P.height(s.x,s.t); s.v = v;
    let hops = 0, near = 0, slow = 99, bumps = 0; annex.roll = g => { hops += g.hops; };
    s.on = w => { if (w==='bump' || w==='wall') bumps++; };
    for (let i=0;i<7200 && s.t<to+140;i++) {
      if (i%3===0) annex.update(s,{x:0,y:0,z:0},1/30);
      annex.tick(1/90,s);
      const aim = P.centre(s.t+12)-s.x;
      s.step(1/90,{...idle,axis:s.air?0:Math.max(-1,Math.min(1,(Math.atan(aim/12)-s.th)*4))},{hits:annex.hits});
      if (annex.gum?.state===2) { slow = Math.min(slow,s.v); if (i%30===0) near = Math.max(near,annex.gum.balls.filter(b => Math.abs(from+b.q-s.t)<12).length); }
    }
    const tag = JSON.stringify({seed,v,heard,hops,near,slow,bumps});
    assert.deepEqual(heard,['strain','burst','among'],tag);
    assert.ok(s.t>=to+140 && !bumps && slow>10 && near>60,tag);
    for (const b of annex.gum.balls) {
      assert.ok([b.x,b.y,b.q].every(Number.isFinite));
      const t = from+b.q; assert.ok(b.y>P.height(P.centre(t)+b.x,t)-.2,'under the snow');
    }
  }
  P.reseed(0);
});

test('fall anywhere on the tide and it still carries you out, and its sides turn you back instead of throwing you', async () => {
  const { P, places, Ride, build } = await load();
  P.reseed(1);
  const { from, to } = streets(P,places).find(s => s.kind==='tide');
  const go = (name, lean, fall) => {
    const annex = build(), s = new Ride(from-260); s.y = P.height(s.x,s.t); s.v = 26; let high = 0, wiped = false, rode = false, side = 0;
    for (let i=0;i<5400 && s.t<to+40;i++) {
      const e = s.t-from; if (i%3===0) annex.update(s,{x:0,y:0,z:0},1/30);
      annex.tick(1/90,s);
      if (fall && !wiped && e>fall && !s.air) { wiped = true; s.wipe(6); }
      const aim = P.centre(s.t+14)-s.x, axis = s.air ? 0 : lean && e>90 && e<250 ? lean(e) : Math.max(-1,Math.min(1,(Math.atan(aim/14)-s.th)*3.5));
      s.step(1/90,{...idle,axis},{hits:annex.hits});
      if (s.surf) { rode = true; if (e<250) { high = Math.max(high,s.y-P.base(s.t)); side = Math.max(side,Math.abs(s.x-P.centre(s.t))); } }
    }
    const tag = `${name}: ${JSON.stringify({high,side,rode,e:s.t-from})}`;
    assert.ok(s.t>=to+40 && rode && [s.x,s.y,s.t,s.v].every(Number.isFinite), tag);
    assert.ok(high<9 && side<10.5, tag);
  };
  for (const fall of [95,110,125,150,180,220]) go(`fall ${fall}`,null,fall);
  go('left',() => -1); go('right',() => 1); go('weave',e => Math.sin(e/9));
  P.reseed(0);
});

test('from inside, what the walls are in the way of is left out, and nothing else is', async () => {
  const { P, places } = await load(), { Veil } = await import('../dream-slope/veil.js'), THREE = await import('../dream-slope/three.module.min.js');
  P.reseed(0);
  for (const kind of ['tide','sugar']) {
    const { from } = streets(P,places).find(s => s.kind===kind), o = places[kind].beyond, off = { x: 0, y: 0, z: 0 }, V = new Veil();
    const out = o.length && ((x,y,q) => q<0 || q>256 ? 2 : o(x-P.centre(from+q),y-P.base(from+q),0));
    let hid = 0, seen = 0;
    for (const e of [12,70,140,230]) for (const turn of [0,.9,-.9]) {
      const cam = new THREE.PerspectiveCamera(80,16/9,.3,17000), t = from+e; cam.position.set(P.centre(t)+2,P.base(t)+3,-t); cam.rotation.set(-.1,turn,0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const vp = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse); assert.ok(V.look(from,256,o,() => true,vp,vp.clone().invert(),cam.position,off));
      // look every way there is, and wherever that gets you outside, whatever is out there has to be drawn
      for (let y=-.95;y<1;y+=.1) for (let x=-.95;x<1;x+=.05) {
        const d = new THREE.Vector3(x,y,.5).unproject(cam).sub(cam.position).normalize(); let r = 0;
        for (let s=.5;!r && s<400;s+=.5) r = out(cam.position.x+d.x*s,cam.position.y+d.y*s,e-d.z*s);
        const ball = new THREE.Sphere(cam.position.clone().addScaledVector(d,500),12), shows = V.shows(ball);
        if (r===2) { seen++; assert.ok(shows,`${kind} ${e} ${turn} ${x.toFixed(2)},${y.toFixed(2)}`); } else if (!shows) hid++;
      }
    }
    assert.ok(seen>100 && hid>(kind==='tide' ? 2500 : 5000),`${kind}: ${seen} seen, ${hid} left out`);
  }
});

test('behind the crest the tide reaches all the way to the walls, and braking or turning round on it is never rough', async () => {
  const { P, places, Ride, build } = await load();
  P.reseed(1);
  const { from, to } = streets(P,places).find(s => s.kind==='tide');
  const go = (name, lane, input) => {
    const annex = build(), s = new Ride(from-260); s.y = P.height(s.x,s.t); s.v = 26; let high = 0, looked = 0, next = 62;
    for (let i=0;i<3600 && s.t<to+20;i++) {
      const e = s.t-from, w = annex.wave; if (i%3===0) annex.update(s,{x:0,y:0,z:0},1/30);
      annex.tick(1/90,s);
      const aim = P.centre(s.t+14)+(e>40 ? lane(e) : 0)-s.x, inp = {...idle,axis:s.air ? 0 : Math.max(-1,Math.min(1,(Math.atan(aim/14)-s.th)*3.5))};
      input?.(inp,e,s); s.step(1/90,inp,{hits:annex.hits});
      if (w?.state===2 && e<245) high = Math.max(high,s.y-P.base(s.t));
      if (w?.state!==2 || w.run<.5 || e<next || e>245) continue;
      // the drawn sheet, a corner of it at a time: nowhere near you may the floor stand out of it
      next = e+20; w.draw(i/90,1/60); const p = w.p, I = w.g.index.array, c0 = P.centre(from), y0 = P.base(from), top = new Map();
      for (let k=0;k<w.wave;k+=3) for (const [a,b,c] of [[1/3,1/3,1/3],[.5,.5,0],[0,.5,.5],[.5,0,.5]]) {
        const at = n => p[I[k]*3+n]*a+p[I[k+1]*3+n]*b+p[I[k+2]*3+n]*c, q = -at(2), t = from+q, x = at(0)+c0-P.centre(t), ahead = q-w.w;
        if (Math.abs(x)>9.4 || ahead>-.5 || ahead<-16) continue;
        const key = `${Math.round(x*2)} ${Math.round(ahead)}`; top.set(key,Math.max(top.get(key) ?? -9,at(1)+y0-P.height(P.centre(t)+x,t)));
      }
      assert.ok(top.size>400,'sheet'); looked++;
      for (const [key,over] of top) assert.ok(over>-.03,`${name}: floor ${(-over).toFixed(2)} over the water at ${key}, ${e.toFixed(0)} m in`);
    }
    assert.ok(high<9 && [s.x,s.y,s.t,s.v].every(Number.isFinite),`${name}: thrown ${high} up`); return looked;
  };
  let n = go('middle',() => 0)+go('from side to side',e => 8*Math.sin(e/14));
  for (const lane of [-7.5,0,7.5]) { n += go(`stop ${lane}`,() => lane,(i,e) => { i.d = e>150 ? 1 : 0; }); let t = 0; n += go(`turn round ${lane}`,() => lane,(i,e) => { if (e>160 && t++<108) Object.assign(i,{d:1,axis:1,r:1}); }); }
  assert.ok(n>30,`${n} looks`); P.reseed(0);
});
