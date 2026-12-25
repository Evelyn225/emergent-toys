'use strict';
// Marlow's jobs (city/scores.js): talked over, then a question of nerve in the dark, then the drop.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function city(run){const p=await browser.newPage({viewport:{width:1100,height:700}}),errs=[];p.on('pageerror',e=>errs.push(e.stack));try{
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;room=me=freecam=null;mode='walk';T=20;dayNum=10;money=5000;rain=snow=0;env(0);clearWanted();
  for(const q of people)q.hidden=true;footCops.length=0;for(const c of cars)c.patrol=false;
  window.wait=(s,f)=>{for(let t=0;t<s-1e-6;t+=.05){T+=.05;stepScores(.05);if(f?.())return t;}return s;};
  window.goIn=(k=0,help=[],h)=>{heist=null;score.done=k;score.day=-99;score.plan=null;takeScore();for(const id of help)buyScoreHelp(id);const d=doors[score.plan.door];tod=h??(k===2?3:23);room=me=null;mode='walk';px=worldCoord(d.x-d.nx);py=worldCoord(d.y-d.ny);a=Math.atan2(d.ny,d.nx);pitch=0;render(0);interact();return mode==='room'&&!!heist;};
  window.stand=s=>{for(let r=.3;r<1.2;r+=.1)for(let q=0;q<24;q++){const x=s.x+Math.cos(q*Math.PI/12)*r,y=s.y+Math.sin(q*Math.PI/12)*r;if(free(x,y)){px=x;py=y;heist.x=x;heist.y=y;return scoreSpot()===s;}}return false;};
  window.take=s=>{if(!stand(s))return false;heist.next=99;heist.lit=heist.warn=0;heist.work=null;const n=heist.bag;interact();wait(8,()=>heist.bag>n);return heist.bag>n;};});
 await run(p);assert.deepEqual(errs,[]);}finally{await p.close();}}

test('he names three places in turn; each can be got into, every spot in it reached from the door, and it is shut by day',()=>city(async p=>{
 const r=await p.evaluate(()=>[0,1,2].map(k=>{score.done=k;score.day=-99;score.plan=null;takeScore();const S=SCORES[score.plan.k],d=doors[score.plan.door];room=me=null;mode='walk';tod=14;px=worldCoord(d.x-d.nx);py=worldCoord(d.y-d.ny);a=Math.atan2(d.ny,d.nx);render(0);const day=scoreDoorPrompt();
  const o={id:S.id,day,in:goIn(k)},st=.2,seen=new Set(),q=[[Math.round(px/st),Math.round(py/st)]];seen.add(q[0]+'');
  while(q.length){const [x,y]=q.pop();for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=[x+i,y+j],s=n+'';if(seen.has(s)||n[0]<0||n[1]<0||n[0]*st>room.W||n[1]*st>room.H||!free(n[0]*st,n[1]*st))continue;seen.add(s);q.push(n);}}
  const cells=[...seen].map(s=>s.split(',').map(v=>v*st));o.reach=heist.spots.filter(s=>!cells.some(([x,y])=>Math.hypot(x-s.x,y-s.y)<1.1)).map(s=>s.name);o.stands=heist.spots.every(stand);heist=null;room=null;mode='walk';return o;}));
 for(const o of r){assert.match(o.day,/come back after/);assert.ok(o.in&&o.stands,JSON.stringify(o));assert.deepEqual(o.reach,[],o.id);}
 assert.deepEqual(r.map(o=>o.id),['jeweler','bank','casino']);
}));

test('taking makes noise, keeping still loses it, and greed sets off the alarm; quiet and out pays extra at the drop',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={in:goIn(0)};const [w,f,b,safe]=heist.spots;o.took=take(safe);o.noise=heist.noise;const n=heist.noise;wait(3);o.less=heist.noise<n-8;o.haul=heist.haul;
  px=room.W/2;py=room.H-1.6;wait(.05);o.prompt=promptText();interact();wait(.05);o.away=[mode,heist.stage,wanted.stars,mapWaypoint.id];render(0);
  const m=money;px=heist.drop.x;py=heist.drop.y;o.free=free(px,py);wait(.05);o.paid=money-m;o.done=[heist,score.done,score.plan,mapWaypoint];
  o.rest=scoreOffer();dayNum+=2;o.next=SCORES[scoreOffer().k].id;
  goIn(0);let n2=0;for(const s of heist.spots)while(s.n&&!heist.alarm&&heist.bag<heist.cap)if(!take(s))break;o.greedy=[heist.alarm,heist.bag];return o;});
 assert.ok(r.in&&r.took&&r.less&&r.free);assert.ok(Math.abs(r.noise-25)<2,r.noise);assert.equal(r.haul,500);assert.equal(r.prompt,"E: out, with what you've got");assert.deepEqual(r.away,['walk','away',0,'score']);
 assert.equal(r.paid,Math.round(500*1.15*.7/5)*5);assert.deepEqual(r.done,[null,1,null,null]);assert.equal(r.rest,null);assert.equal(r.next,'bank');assert.equal(r.greedy[0]||r.greedy[1]===5,true);
}));

test('the torch: still, it goes past; working or walking, it costs you, and the inside word gives more warning',()=>city(async p=>{
 const r=await p.evaluate(()=>{const pass=(help,f)=>{goIn(0,help);stand(heist.spots[1]);heist.noise=20;heist.next=0;const warn=wait(9,()=>heist.lit>0);if(f)f();const n=heist.noise;wait(3);const up=heist.noise-n;return [Math.round(warn*10)/10,up>10,heist.alarm];};
  return {still:pass([]),working:pass([],()=>interact()),told:pass(['plan']),felt:pass(['felt'],()=>interact())};});
 assert.deepEqual(r.still.slice(1),[false,false]);assert.deepEqual(r.working.slice(1),[true,false]);assert.ok(r.told[0]>r.still[0]+.8);assert.equal(r.felt[1],true);
}));

test('the alarm: with the camera on you are wanted, with it seen to only the shop is; nothing paid with police behind you',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};goIn(1);take(heist.spots[0]);heist.noise=99.9;stand(heist.spots[1]);interact();wait(.3);o.on=[heist.alarm,wanted.stars>0];o.more=take(heist.spots[2]);
  px=room.W/2;py=room.H-1.6;wait(.05);if(heist.work)interact();interact();wait(.05);px=heist.drop.x;py=heist.drop.y;const m=money;wait(1);o.held=[!!heist,money-m];clearWanted();wait(.1);o.paid=money-m;
  clearWanted();goIn(1,['camera']);heist.noise=99.9;stand(heist.spots[1]);interact();wait(.3);o.off=[heist.alarm,wanted.stars,storeCalls.length>0];return o;});
 assert.deepEqual(r.on,[true,true]);assert.equal(r.more,true);assert.deepEqual(r.held,[true,0]);assert.equal(r.paid,Math.round(460*.7/5)*5);assert.deepEqual(r.off,[true,0,true]);
}));

test('caught, the bag is gone; hit something on the way and some of it is; empty-handed and quiet, the job keeps',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};goIn(0,['car','bag']);o.cap=heist.cap;const c=heist.plan.car;o.car=[c.type,c.getaway,near(c.x,c.y,...room.ret)<2,registrable(c)];take(heist.spots[3]);px=room.W/2;py=room.H-1.6;wait(.05);interact();wait(.05);
  me=c;mode='drive';c.v=3;px=c.x;py=c.y;wait(.05);c.v=0;wait(.05);o.spilt=heist.haul<500&&heist.haul>400;wanted.stars=2;openBusted();o.said=/They have the bag/.test(bustedEl.textContent);o.gone=[heist,score.plan,c.getaway];hidePanel(bustedEl);clearWanted();me=null;mode='walk';
  goIn(0);px=room.W/2;py=room.H-1.6;wait(.05);interact();wait(.05);o.keeps=[heist,!!score.plan];return o;});
 assert.deepEqual(r,{cap:7,car:['sports',true,true,false],spilt:true,said:true,gone:[null,null,false],keeps:[null,true]});
}));

test('walking about in there, played for real: slower feet are quieter, and the screen draws the meter',()=>city(async p=>{
 const r=await p.evaluate(()=>{const go=(keys)=>{goIn(2);heist.next=99;px=11;py=13;a=-Math.PI/2;for(const k in K)K[k]=0;Object.assign(K,keys);for(let k=0;k<30;k++)loop(t0+50);const n=heist.noise;for(const k in K)K[k]=0;return [n,py];};
  const walk=go({KeyW:1}),run=go({KeyW:1,ShiftLeft:1});render(0);return {walk,run};});
 assert.ok(r.walk[1]<12.8,JSON.stringify(r));assert.ok(r.run[0]>r.walk[0]*1.5,JSON.stringify(r));assert.ok(r.walk[0]<12);
}));

test('a car left outside is still there: the fast one while you are in there, and one you stole while you are in any shop',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={in:goIn(1,['car'])},c=heist.plan.car,at=[c.x,c.y];for(let k=0;k<100;k++){T+=.05;stepTraffic(.05,T);}o.fast=[cars.includes(c),c.parked,c.mine,near(c.x,c.y,...at)<.1];
  // the same for a stolen one outside; and one you left at the other end of town does go back in the traffic
  const l=laneNear(...room.ret),far=(()=>{for(let k=0;k<2000;k++){const q=randomLane();if(q&&near(q.x,q.y,...room.ret)>80)return q;}})(),add=q=>{const c=addCar({x:q.x,y:q.y,hx:q.hx,hy:q.hy,body:RED,type:'car',mine:true});parkCar(c);return c;},mine=add(l),left=add(far);
  heist=null;T+=.05;stepTraffic(.05,T);o.mine=[mine.parked,mine.mine];o.left=left.mine;return o;});
 assert.deepEqual(r,{in:true,fast:[true,true,true,true],mine:[true,true],left:false});
}));
