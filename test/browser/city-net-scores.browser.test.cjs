'use strict';
// Marlow's jobs with friends along (city/net-scores.js): two games in one room, one job. Asked, turned up, in together; the
// one outside sees the night man first; two at one thing are twice as quick; a bag at the drop is split; and one chase between you.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const ARGS=['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'];
const PAGE=pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href;
let browser;test.before(async()=>browser=await chromium.launch({args:ARGS}));test.after(async()=>browser?.close());

// two (or three) of them at the jeweler's, the first with the job and the others asked
async function crew(names,run,{k=0,help=[]}={}){
 const ctx=await browser.newContext({viewport:{width:480,height:300}}),errs=[];try{
  const P=[];for(const n of names){const p=await ctx.newPage();p.on('pageerror',e=>errs.push(n+': '+e.stack));await p.goto(PAGE+'?net=local');await p.waitForFunction(()=>typeof netJoin==='function'&&Number.isFinite(eye));P.push(p);}
  const room='job-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  for(const [i,p] of P.entries())await p.evaluate(([n,i,room,k])=>{ // (no drawing: they've a machine to share)
   render=()=>{};paused=false;settings.help=false;dayNum=10;tod=k===2?3:23;weather='clear';rain=snow=0;money=5000;me=freecam=null;mode='walk';clearWanted();regulars.marlow.met=true;
   window.steady=()=>{for(const q of people)q.hidden=true;footCops.length=0;for(const c of cars)c.patrol=false;};steady();
   window.outside=(side=.3)=>{const d=doorOf(),L=Math.hypot(d.nx,d.ny),nx=d.nx/L,ny=d.ny/L;px=worldCoord(d.x-nx*.17-ny*side);py=worldCoord(d.y-ny*.17+nx*side);a=Math.atan2(ny,nx);};
   window.doorOf=()=>doors[(heist?.plan||score.plan||netScoreAsked()).door];
   window.stand=k=>{const s=heist.spots[k];for(let r=.3;r<1.2;r+=.1)for(let q=0;q<24;q++){const x=s.x+Math.cos(q*Math.PI/12)*r,y=s.y+Math.sin(q*Math.PI/12)*r;if(free(x,y)){px=x;py=y;heist.x=x;heist.y=y;if(scoreSpot()===s)return true;}}return false;};
   window.toExit=()=>{px=room_().W/2;py=room_().H-1.6;heist.x=px;heist.y=py;};window.room_=()=>room;
   score.done=k;score.day=-99;score.plan=null;if(!i){takeScore();outside();}netJoin(room,n);},[names[i],i,room,k]);
  for(const p of P)await p.waitForFunction(n=>[...net.peers.values()].filter(q=>q.hello&&!q.mismatch&&q.snaps.length>1).length===n,names.length-1,{timeout:40000,polling:100});
  const [A,...rest]=P;
  await A.evaluate(help=>{for(const h of help)buyScoreHelp(h);for(const p of net.peers.values())netScoreAsk(p);},help);
  for(const p of rest){await p.waitForFunction(()=>!!netScoreAsked(),null,{polling:50});await p.evaluate(()=>{tod=score.done===2?3:23;outside(.5);});}
  await A.waitForFunction(n=>[...net.peers.values()].filter(p=>netScoreTurnedUp(p,doorOf())).length===n,rest.length,{polling:50});
  const go=async()=>{await A.evaluate(()=>{render=()=>{};outside(0);const d=doorOf(),h=lookHit;lookHit={d:.17,mx:Math.floor(d.x+d.nx*3),my:Math.floor(d.y+d.ny*3)};startScore();lookHit=h;heist.next=60;});for(const p of rest)await p.waitForFunction(()=>heist?.crew?.members.size>1,null,{timeout:8000,polling:50});await A.waitForFunction(n=>heist.crew.members.size===n,names.length,{timeout:8000,polling:50});};
  const enter=p=>p.evaluate(()=>{outside(0);const d=doorOf();lookHit={d:.17,mx:Math.floor(d.x+d.nx*3),my:Math.floor(d.y+d.ny*3)};const line=scoreDoorPrompt();startScore();return [line,mode==='room'&&scoreIn()];});
  await run({A,B:rest[0],C:rest[1],go,enter});assert.deepEqual(errs,[]);
 }finally{await ctx.close();}
}
const until=(p,f,arg,timeout=15000)=>p.waitForFunction(f,arg??null,{timeout,polling:50});
const leave=p=>p.evaluate(()=>{toExit();leaveRoom();});

test('asked, turned up, in together: one job, one room, and two at the safe are through it in half the time',()=>crew(['Ann','Bob'],async({A,B,go,enter})=>{
 assert.match(await A.evaluate(()=>netScoreWho()),/Bob's here/);
 await go();assert.deepEqual(await B.evaluate(()=>[heist.mine,heist.stage,heist.crew.host===[...net.peers.keys()][0],score.plan]),[false,'in',true,null]);
 const [line,inside]=await enter(B);assert.equal(line,'E: in, after Ann');assert.ok(inside);
 assert.equal(await B.evaluate(()=>netRoomKey()),await A.evaluate(()=>netRoomKey()),'the same room');
 await until(A,()=>[...heist.crew.members.values()].every(m=>m.where==='in'));
 for(const p of [A,B])await p.evaluate(()=>{if(!stand(3))throw Error('cannot reach the safe');});await A.waitForTimeout(400);
 // the safe takes 5 s and 25 of noise with one of you at it
 await A.evaluate(()=>{heist.noise=0;window.t0_=0;const was=scoreReferee;window.ref=was;scoreReferee=(dt,who,...r)=>{if(who.filter(w=>w.s).length===2)window.t0_+=dt;return was(dt,who,...r);};});
 for(const p of [A,B])await p.evaluate(()=>scoreUse());
 await until(A,()=>heist.spots[3].n===1);await until(B,()=>heist.spots[3].n===1);
 const r=await A.evaluate(()=>[t0_,heist.noise]);assert.ok(r[0]>1.5&&r[0]<2.7,'both at it for '+r[0]);assert.ok(r[1]>19&&r[1]<27,'noise '+r[1]);
 const bags=[await A.evaluate(()=>heist.haul),await B.evaluate(()=>heist.haul)];assert.deepEqual([...bags].sort((m,n)=>m-n),[0,500],'one of them has it');
 await until(A,()=>[...heist.crew.members.values()].reduce((n,m)=>n+m.haul,0)===500);
}));

test('outside: you see him coming, whistle, and keep him talking; inside, the light only finds whoever is moving',()=>crew(['Ann','Bob'],async({A,B,go})=>{
 await go();await A.evaluate(()=>{stand(1);heist.next=7;});
 await until(B,()=>netScoreGuard()&&heist.next<7.2);
 const seen=await B.evaluate(()=>{outside(.1);const q=netScoreGuard();return {off:near(q.x,q.y,px,py),clear:free(q.x,q.y),text:netScorePrompt()};});
 assert.ok(seen.off>.3&&seen.off<1.6&&seen.clear,JSON.stringify(seen));assert.equal(seen.text,"E: whistle, he's coming");
 assert.equal(await B.evaluate(()=>netScoreUse()),true);await until(A,()=>/Bob's seen him/.test(msgText));
 assert.equal(await B.evaluate(()=>netScorePrompt()),'','once is enough');
 const say=await B.evaluate(()=>{const q=netScoreGuard();px=worldCoord(q.x+q.hx*.15);py=worldCoord(q.y+q.hy*.15);a=Math.atan2(-q.hy,-q.hx);const t=netScorePrompt();netScoreUse();return t;});assert.equal(say,'E: ask him the time');
 await until(A,()=>heist.stall>0);const [n0,t0]=await A.evaluate(()=>[heist.next+heist.warn,heist.t]);await A.waitForTimeout(1500);const [n1,t1]=await A.evaluate(()=>[heist.next+heist.warn,heist.t]);
 assert.ok(t1-t0>.8&&n0-n1<.2,`he waits, the clock does not: ${[n0,n1,t0,t1]}`);
 // the light: Ann stands still and it goes by; the next one finds her at work
 await A.evaluate(()=>{heist.stall=0;heist.noise=20;heist.warn=.1;heist.next=0;});await until(A,()=>heist.lit>0);await until(A,()=>!heist.lit);assert.ok(await A.evaluate(()=>heist.noise<20&&!heist.heard));
 await A.evaluate(()=>{heist.warn=1;heist.next=0;stand(1);scoreUse();});await until(A,()=>heist.heard);assert.ok(await A.evaluate(()=>heist.noise>30&&!heist.work));
}));

test('each bag at the drop is split between you; it counts for both; caught, your bag is gone and you still get your share of theirs',()=>crew(['Ann','Bob'],async({A,B,go,enter})=>{
 await go();await enter(B);await until(A,()=>[...heist.crew.members.values()].every(m=>m.where==='in'));
 for(const [p,k] of [[A,0],[B,2]]){await p.evaluate(k=>{stand(k);scoreUse();},k);await until(p,()=>heist.haul>0);}
 await until(A,()=>[...heist.crew.members.values()].every(m=>m.haul>0));const money0=[await A.evaluate(()=>money),await B.evaluate(()=>money)];
 for(const p of [A,B])await leave(p);await until(B,()=>heist.stage==='away');assert.equal(await A.evaluate(()=>score.plan),null);
 assert.ok(await B.evaluate(()=>mapWaypoint?.name==='The drop'));
 await A.evaluate(()=>{steady();px=heist.drop.x;py=heist.drop.y;});await until(B,()=>heist.crew.paid>0);
 const each=await A.evaluate(()=>scoreShare(180,Math.round(180*SCORE_CLEAN),2));assert.equal(each,Math.round(207*.7/2/5)*5);
 for(const [k,p] of [A,B].entries())assert.equal(await p.evaluate(()=>money)-money0[k],each);
 await B.evaluate(()=>failScore());await until(A,()=>!heist);await until(B,()=>!heist);
 assert.deepEqual([await A.evaluate(()=>[score.done,score.took]),await B.evaluate(()=>[score.done,score.took])],[[1,each],[1,each]]);
}));

test('in the car together there is one chase: the driver is wanted, the passenger is not, and out of it they are again',()=>crew(['Ann','Bob'],async({A,B,go})=>{
 await go();await A.evaluate(()=>{stand(0);scoreUse();});await until(A,()=>heist.haul>0);
 await A.evaluate(()=>{heist.noise=99.99;stand(1);scoreUse();});await until(B,()=>heist.alarm);assert.ok(await A.evaluate(()=>wanted.stars>0),'the camera saw Ann');assert.equal(await B.evaluate(()=>wanted.stars),0,'and not Bob');
 assert.equal(await B.evaluate(()=>{outside(0);const d=doorOf();lookHit={d:.17,mx:Math.floor(d.x+d.nx*3),my:Math.floor(d.y+d.ny*3)};return scoreDoorPrompt();}),'Not with that going off.');
 // Bob brings a car round
 await B.evaluate(()=>{const q=scoreFront(doorOf()),l=laneNear(q[0],q[1]);for(let k=cars.length-1;k>=0;k--)if(near(cars[k].x,cars[k].y,l.x,l.y)<3)cars.splice(k,1);const c=addCar({x:l.x,y:l.y,hx:l.hx,hy:l.hy,body:RED});Object.assign(c,{mine:true,player:true,v:0});me=c;mode='drive';px=c.x;py=c.y;});
 await leave(A);await until(A,()=>[...net.cars.values()].some(c=>!c.cop&&!c.parked));
 await A.evaluate(()=>{const c=[...net.cars.values()].find(c=>!c.cop&&!c.parked);[px,py]=exitSpot(c);netAskRide(c);});await until(A,()=>mode==='ride');
 await until(B,()=>wanted.stars>0);await until(A,()=>!wanted.stars&&scoreHot()>0);assert.match(await B.evaluate(()=>wanted.crime),/getaway/);
 // pulled up at the drop: not with them behind you
 const m0=await A.evaluate(()=>money);await B.evaluate(()=>{steady();footCops.length=0;const q=heist.drop;me.x=me.ex=px=q.x;me.y=me.ey=py=q.y;me.v=0;});
 await until(A,()=>scoreAtDrop());await A.waitForTimeout(500);assert.deepEqual(await A.evaluate(()=>[money,heist.haul]),[m0,180]);
 await A.evaluate(()=>netGetOut());await until(A,()=>wanted.stars>0,null,4000);await A.evaluate(()=>{clearWanted();});await B.evaluate(()=>clearWanted());
 await until(A,()=>!heist);assert.equal(await A.evaluate(()=>money)-m0,Math.round(180*.7/2/5)*5,'no bonus: the alarm went');
}));

test('whoever has the job goes: the others carry on with it, and the last one finishes it by themselves',()=>crew(['Ann','Bob','Cat'],async({A,B,C,go,enter})=>{
 await go();await enter(B);await enter(C);await A.evaluate(()=>{heist.crew.seq=50;});await until(A,()=>[...heist.crew.members.values()].every(m=>m.where==='in'));
 await B.evaluate(()=>{stand(0);scoreUse();});await until(B,()=>heist.haul>0);await until(C,()=>heist.spots[0].n===1);
 await A.evaluate(()=>netLeave());assert.ok(await A.evaluate(()=>!heist.crew&&heist.stage==='in'),'Ann is in there by herself now');
 await until(B,()=>heist.crew.members.size===2);await until(C,()=>heist.crew.members.size===2);
 const host=await B.evaluate(()=>heist.crew.host);assert.equal(host,await C.evaluate(()=>heist.crew.host));
 const t=await C.evaluate(()=>heist.t);await until(C,t=>heist.t>t+.5,t);assert.ok(await C.evaluate(()=>!!heist.crew),'still going');
 // the one who isn't refereeing takes something: the new referee's word for it gets through, numbered from the start again
 const F=await B.evaluate(()=>heist.crew.host===net.selfId)?C:B,had=await F.evaluate(()=>{return heist.haul;});
 await F.evaluate(()=>{stand(1);scoreUse();});await until(F,h=>heist.haul===h+160,had);await until(B,()=>heist.spots[1].n===1);await until(C,()=>heist.spots[1].n===1);
 await C.evaluate(()=>netLeave());await until(B,()=>heist&&!heist.crew);assert.deepEqual(await B.evaluate(()=>[heist.haul,heist.stage,scoreIn()]),[F===B?340:180,'in',true]);
}));

test('what comes over the wire is checked: only the referee says what happened, nobody is paid more than there was',()=>crew(['Ann','Bob'],async({A,B,go})=>{
 await go();
 const r=await B.evaluate(()=>{const id=heist.crew.id,host=heist.crew.host,p=net.peers.get(host),m0=money,ev=(o,from=host)=>netScoreMessage('scoreEv',{id,q:1e6+(window.q_=(window.q_||0)+1),...o},from,p,netNow()+q_);
  ev({ev:'paid',by:host,haul:1e9,cash:1e9});ev({ev:'paid',by:host,haul:100,cash:900});ev({ev:'took',to:'nobody',k:0,n:1});ev({ev:'took',to:net.selfId,k:99,n:0});ev({ev:'alarm',why:7});ev({ev:'away'},'stranger');ev({ev:'nonsense'});
  netScoreMessage('scoreNow',{id,spots:'x'},host,p,netNow()+99);netScoreMessage('scoreMe',null,host,p,netNow()+99);
  const bad=[];for(const d of [{k:0,door:0},{k:9,door:1},{k:'0'},null])netScoreMessage('scoreAsk',d,host,p,netNow()+99);
  return [money-m0,heist.haul,heist.alarm,heist.stage,net.scoreAsks.size];});
 assert.deepEqual(r,[0,0,false,'in',0]);
}));

test('the fast car outside is there for both of you, and whoever is driving can take it',()=>crew(['Ann','Bob'],async({A,B,go})=>{
 await go();await until(B,()=>[...net.cars.values()].some(c=>c.type==='sports'&&c.parked));
 await B.evaluate(()=>{const c=[...net.cars.values()].find(c=>c.type==='sports');[px,py]=exitSpot(c);a=Math.atan2(c.y-py,c.x-px);interact();});
 await until(B,()=>mode==='drive'&&me.type==='sports');await until(A,()=>![...cars].includes(heist.plan.car)&&[...net.cars.values()].some(c=>c.type==='sports'&&!c.parked));
 await until(A,()=>[...heist.crew.members.values()].some(m=>m.id!==net.selfId&&netScoreDoing(m)==='at the wheel'));
},{help:['car']}));
