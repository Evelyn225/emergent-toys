'use strict';
// One street for everybody (city/net-street.js): two players near each other see the same cars and the same people in
// the same places, one of them touching something is seen by the other, and the street carries on without a jump when
// whoever kept it goes. And a car's radio, heard by its passengers and by whoever it goes past (city/car-radio.js).
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const ARGS=['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'];
const PAGE=pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href;
let browser;test.before(async()=>browser=await chromium.launch({args:ARGS}));test.after(async()=>browser?.close());

test('two players on a street: the same traffic, the same people, the same lights; one knocks somebody down and the other sees it',async()=>{
 const ctx=await browser.newContext({viewport:{width:480,height:300}}),errs=[];try{
  const open=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(PAGE+'?net=local');await p.waitForFunction(()=>typeof netJoin==='function'&&Number.isFinite(eye));return p;};
  const A=await open(),B=await open();
  const at=await A.evaluate(()=>{tod=12;env(0);let l,b=-1;for(let k=0;k<200;k++){const q=randomLane();if(!['midtown','downtown','chinatown'].includes(districtAt(q.x,q.y)))continue;const n=people.filter(p=>near(p.x,p.y,q.x,q.y)<9).length;if(n>b){b=n;l=q;}}return [l.x+(l.hy?1:0),l.y+(l.hx?1:0)];});
  const room='street-'+Date.now().toString(36);
  for(const [p,n,d] of [[A,'Ann',0],[B,'Bob',.6]])await p.evaluate(([n,at,d,room])=>{T+=d*9;paused=false;tod=12;mode='walk';me=null;px=at[0]+d;py=at[1]+d;netJoin(room,n);},[n,at,d,room]);
  const linked=()=>sharedStreet.linked.size>20;
  await Promise.any([A,B].map(p=>p.waitForFunction(linked,null,{timeout:40000,polling:100})));
  const [K,F]=await B.evaluate(linked)?[A,B]:[B,A];
  assert.equal(await K.evaluate(()=>sharedStreet.keeper),'','only one of them follows');
  await F.waitForTimeout(3000);
  const look=()=>{const o={};for(const c of cars)if(streetCarOk(c)&&near(c.ex,c.ey,px,py)<12&&(!sharedStreet.keeper||c.street))o['c'+(c.street?.id??c.id)]=[c.ex,c.ey,c.body];people.forEach((q,k)=>{if(!q.hidden&&near(q.x,q.y,px,py)<11&&(!sharedStreet.keeper||q.street))o['p'+(q.street?.id??k)]=[q.x,q.y,q.shirt];});return {o,light:mod(T+lightShift,CYCLE)};};
  const [x,y]=await Promise.all([K.evaluate(look),F.evaluate(look)]),both=Object.keys(x.o).filter(k=>y.o[k]);
  assert.ok(both.length>=Object.keys(x.o).length*.75&&both.length>=4,`${both.length} of ${Object.keys(x.o).length} there for both`);
  const off=both.map(k=>Math.hypot(x.o[k][0]-y.o[k][0],x.o[k][1]-y.o[k][1])).sort((m,n)=>m-n);
  assert.ok(off[off.length>>1]<.25,'the middling one is within 2.5 m: '+off.map(v=>v.toFixed(2)));
  assert.ok(both.every(k=>x.o[k][2]===y.o[k][2]),'the same colours');
  const gap=Math.abs(((x.light-y.light+24)%16)-8);assert.ok(gap<.8,'the lights '+gap.toFixed(2)+' s apart');
  // the follower knocks somebody flat, and drives off in a car
  const [who,car]=await F.evaluate(()=>{const q=people.filter(q=>q.street&&!q.hidden&&!q.down).sort((m,n)=>near(m.x,m.y,px,py)-near(n.x,n.y,px,py))[0],c=cars.filter(c=>c.street&&!c.wrecked).sort((m,n)=>near(m.ex,m.ey,px,py)-near(n.ex,n.ey,px,py))[0];
   knockDown(q,1,0,1);const out=[q.street.id,c.street.id];c.mine=true;return out;});
  await K.waitForFunction(k=>!!people[k].down,who,{timeout:8000,polling:50});
  await K.waitForFunction(id=>{const c=cars.find(o=>o.id===id);return !c||near(c.ex,c.ey,px,py)>30;},car,{timeout:8000,polling:50});
  // the keeper goes: nothing jumps, and the street's the follower's to run
  const jump=await F.evaluate(()=>{const before=cars.filter(c=>c.street&&!c.street.mine&&near(c.ex,c.ey,px,py)<20).map(c=>[c,c.ex,c.ey]);streetReset();sharedStreet.keeper='';return Math.max(0,...before.map(([c,x,y])=>near(c.ex,c.ey,x,y)));});
  assert.ok(jump<.3,'let go, one moved '+jump);
  await K.evaluate(()=>netLeave());await F.waitForFunction(()=>!net.peers.size&&!sharedStreet.keeper&&!sharedStreet.linked.size,null,{timeout:12000,polling:100});
  assert.deepEqual(errs,[]);
 }finally{await ctx.close();}
});

async function solo(run){const p=await browser.newPage({viewport:{width:480,height:300}}),errs=[];p.on('pageerror',e=>errs.push(e.message));try{
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});await p.goto(PAGE);await p.evaluate(()=>{paused=false;mode='walk';room=me=null;tod=12;env(0);});
 await run(p);assert.deepEqual(errs,[]);}finally{await p.close();}}

test('who keeps the street: one of them, near enough, out of doors, and not somebody who has only just come out',()=>solo(async p=>{
 const r=await p.evaluate(()=>{const at=(id,x,more={})=>({id,x,y:0,up:true,follows:'',kept:false,fresh:false,...more}),k=(m,o,now)=>streetKeeperOf(m,o,now);
  return {low:k(at('b',5),[at('a',0)]),high:k(at('a',5),[at('b',0)]),far:k(at('b',50),[at('a',0)]),inside:k(at('b',5),[at('a',0,{up:false})]),fresh:k(at('b',5),[at('a',0,{fresh:true})]),back:k(at('a',5,{fresh:true}),[at('b',0)]),
   busy:k(at('a',5),[at('c',0,{kept:true})]),stay:k(at('b',24),[at('a',0)],'a'),leave:k(at('b',28),[at('a',0)],'a'),chain:k(at('c',5),[at('b',0,{follows:'a'})]),me:k(at('b',5,{up:false}),[at('a',0)])};});
 assert.deepEqual(r,{low:'a',high:'',far:'',inside:'',fresh:'',back:'b',busy:'c',stay:'a',leave:'',chain:'',me:''});
}));

test('a car you have just got into is yours from that moment: word of it already on its way does not move it',()=>solo(async p=>{
 const r=await p.evaluate(()=>{const [mine,other]=cars.filter(streetCarOk),word=c=>netCheckStreetMessage({c:[streetCarPack(c)],p:[],x:c.ex,y:c.ey}).c[0],w=[mine,other].map(word);
  [mine,other].forEach((c,i)=>{streetLink(c,'them',w[i]);sharedStreet.linked.set(streetKey('them',true,w[i].id),c);});
  Object.assign(mine,{player:true,v:0});const x=mine.x,y=mine.y;
  streetHear({c:w.map(q=>({...q,v:1.3})),p:[],full:1,x:0,y:0},'them');return {v:mine.v,moved:near(mine.x,mine.y,x,y),other:other.v};});
 assert.deepEqual(r,{v:0,moved:0,other:1.3});
}));

test('what comes over the wire is checked: junk is dropped, and a full street fits',()=>solo(async p=>{
 const r=await p.evaluate(()=>{const c=cars.find(streetCarOk),q=people.find(o=>!o.hidden)||people[0],good=streetCarPack(c),g2=streetPersonPack(q,3),bad=[null,[],good.slice(1),good.map(String),good.with(7,9),good.with(1,1e12),good.with(9,99),good.with(0,-1),good.with(2,NaN)];
  const m=netCheckStreetMessage({c:[good,...bad],p:[g2,...bad,g2.with(4,7),g2.with(6,40)],full:1,x:'no'});
  return {n:[m.c.length,m.p.length],id:m.c[0].id===c.id,near:near(m.c[0].x,m.c[0].y,c.ex,c.ey),junk:[netCheckStreetMessage(null),netCheckStreetMessage(4)],size:JSON.stringify(good).length};});
 assert.deepEqual([r.n,r.id,r.junk],[[1,1],true,[null,null]]);assert.ok(r.near<.003&&r.size<75,JSON.stringify(r));
}));

test("the car's radio: the driver's station for a passenger, and through the doors for somebody it goes past",()=>solo(async p=>{
 const r=await p.evaluate(()=>{net.on=true;net.cars=new Map();radio.genre=-1;const c={x:worldCoord(px+1),y:py,radio:2,netId:'x'};net.cars.set('x',c);window.__venueRadioTest=false;
  const by=radioWanted(),heard=radioHeard(by).gain;c.x=worldCoord(px+9);const gone=radioWanted();mode='ride';me=c;const ride=radioWanted();c.radio=-1;const off=radioWanted();
  const tick=v=>netCheckTick({t:1,x:1,y:1,z:0,a:0,mode:'drive',rk:'out',pose:'stand',veh:{kind:'car',body:2,radio:v}}).veh.radio;
  return {by:[by.who,by.tag===RADIO_GENRES[2][1],by.inside],heard,gone,ride:[ride.key,ride.inside],off,ticks:[tick(2),tick(99),tick('x'),tick(-1)]};});
 assert.deepEqual(r.by.slice(0,2),['car',true]);assert.ok(!r.by[2]&&r.heard>.01&&r.heard<1);assert.equal(r.gone,null);assert.deepEqual(r.ride,['car:2',true]);assert.equal(r.off,null);assert.deepEqual(r.ticks,[2,-1,-1,-1]);
}));
