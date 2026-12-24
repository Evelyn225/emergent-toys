'use strict';
// The View distance setting: how far you see on a clear day (400 m as built), and the city out there still going about its day.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const open=async()=>{
 const browser=await chromium.launch(),p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 return{browser,p,errors};
};
test('the slider goes from 400 m to 1200 m, stays set, and leaves fog, rooms and the telescope as they are',async()=>{
 const{browser,p,errors}=await open();try{
  const r=await p.evaluate(()=>{
   paused=false;mode='walk';room=me=freecam=null;fogAmt=rain=snow=0;
   const at=(d,set)=>{settings.viewDist=d;fogAmt=rain=snow=0;set?.();viewLight();return vis;};
   const out={start:settings.viewDist,near:at(400),far:at(1200),over:at(9000),under:at(10),none:at(undefined),
    fog:[at(400,()=>{fogAmt=1;}),at(1200,()=>{fogAmt=1;})],rain:[at(400,()=>{rain=1;}),at(1200,()=>{rain=1;})]};
   const active=telescopeActive();fx.lookout=true;out.scope=[active,telescopeActive(),at(400),at(1200)];fx.lookout=false;
   mode='room';room={def:{light:1}};out.room=[at(400),at(1200)];room=null;mode='walk';
   settings.viewDist=400;buildPause();const input=document.querySelector('[data-set="viewDist"]');input.value=800;input.dispatchEvent(new Event('input',{bubbles:true}));
   out.slider=[input.min,input.max,settings.viewDist,document.querySelector('[data-show="viewDist"]').textContent];return out;});
  assert.deepEqual([r.start,r.near,r.far,r.over,r.under,r.none],[400,40,120,120,40,40]);
  assert.equal(r.fog[0],r.fog[1],'fog is as thick');assert.ok(r.rain[1]>r.rain[0]*2,'rain only takes its share');
  assert.deepEqual(r.scope,[false,true,200,200]);assert.equal(r.room[0],r.room[1]);
  assert.deepEqual(r.slider,['400','1200',800,'800 m']);
  await p.reload();assert.equal(await p.evaluate(()=>settings.viewDist),800);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
test('with a longer view, what is out there shows, moves, and is not swapped while you could see it',async()=>{
 const{browser,p,errors}=await open();try{
  const r=await p.evaluate(()=>{
   devFree();paused=false;mode='walk';room=me=freecam=null;weather='clear';fogAmt=rain=snow=0;tod=13;pitch=.02;
   [px,py]=[184.5,153.5];a=Math.PI/2; // down a street and out over the water
   let best=0;while(best<115&&!map[idx(184,153+best)])best++;
   const there=(d,dist)=>{settings.viewDist=d;
    const p=people[0],c=cars.find(c=>!c.ev&&!playerCar(c)),q={...c};delete p.dead;delete p.talk;p.follow=null;p.hidden=false;p.goal={x:px,y:py+dist+3};p.wait=0;p.simT=T;p.x=px;p.y=py+dist;p.path=[{x:px,y:py+dist+3}];
    Object.assign(c,{x:px,y:py+dist,ex:px,ey:py+dist,parked:true,mine:true,stranded:null});
    T+=.05;stepTraffic(.05,T);const out={walked:p.y-(py+dist),hidden:p.hidden,left:c.parked&&c.mine};
    for(const k of Object.keys(c))delete c[k];Object.assign(c,q);return out;};
   const near400=there(400,100),far=there(1200,100);
   mode='roof';roofH=2.5; // (from eye height, flat ground that far off is thinner than a row)
   const depth=d=>{settings.viewDist=d;env(0);render(0);let n=0;for(const z of ZB)if(z>42&&z<118)n++;return n/ZB.length;};
   return{best,near400,far,seen:[depth(400),depth(1200)]};});
  assert.ok(r.best>=100,`${r.best}`);
  assert.equal(r.near400.left,false,'at 400 m a car left a kilometre behind goes back to the traffic');
  assert.ok(r.far.walked>0&&r.far.walked<.5&&!r.far.hidden,JSON.stringify(r.far));assert.equal(r.far.left,true);
  assert.ok(r.seen[1]>r.seen[0]*1.5,`${r.seen}`); // (a few landmarks show past the limit either way)
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
