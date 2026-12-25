'use strict';
// K (city/kiss.js): who can be kissed, what they do about it, and a kiss between two players.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const URL_=pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href;
let browser;test.before(async()=>browser=await chromium.launch({args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']}));test.after(async()=>browser?.close());
async function open(ctx,q=''){const p=await ctx.newPage();ctx.errs??=[];p.on('pageerror',e=>ctx.errs.push(e.message));await p.addInitScript(()=>{requestAnimationFrame=()=>0;});await p.goto(URL_+q);
 await p.evaluate(()=>{paused=false;room=me=freecam=null;mode='walk';lockMouse=()=>{};netBackgroundTick=()=>{if(net.on)netFrame(performance.now(),true);};T=20;tod=14;env(0);clearWanted();footCops.length=0;render(0);
  window.stand=()=>{for(const q of people)q.hidden=true;reports.length=0;const p=people.find(q=>q.role!=='dogwalker');/* (or it's the dog that gets the kiss) */for(const k of ['kissed','flee','dead','down','talk'])delete p[k];p.hidden=false;p.x=worldCoord(px+Math.cos(a)*.15);p.y=worldCoord(py+Math.sin(a)*.15);kissT=-9;return p;};});return p;}
async function solo(run){const ctx=await browser.newContext({viewport:{width:1100,height:700}});try{const p=await open(ctx);await run(p);assert.deepEqual(ctx.errs,[]);}finally{await ctx.close();}}

test('strangers mostly mind: told off, slapped or left; a few are charmed; nobody behind you, no child, nobody dead',()=>solo(async p=>{
 const r=await p.evaluate(()=>{
  const out={},hp=()=>needs.health;needs.health=80;
  let q=stand();kiss(.05);out.charmed=!q.flee&&kisses.at(-1).warm&&hp()===80;
  q=stand();kiss(.3);out.told=!q.flee&&!kisses.at(-1).warm&&hp()===80;
  q=stand();kiss(.6);out.ran=!!q.flee;
  q=stand();kiss(.9);out.slap=hp()<80;
  q=stand();kiss(.05);kissT=-9;q.flee=null;kiss(.05);out.twice=!!q.flee&&!kisses.at(-1).warm;
  q=stand();q.x=worldCoord(px-Math.cos(a)*.15);q.y=worldCoord(py-Math.sin(a)*.15);out.behind=kissTarget();
  q=stand();q.dead=true;out.dead=kissTarget();
  out.kid=[figProp(0,0,figAnyone(YEL,{kid:true,bot:'shorts'}),{h:1.2}),figProp(0,0,figAnyone(YEL,{}),{h:1.2}),figProp(0,0,figAnyone(YEL,{}),{noKiss:true})].map(kissAdult);
  out.adult=kissAdult(figProp(0,0,figAnyone(YEL,{})));render(0);return out;});
 assert.deepEqual(r,{charmed:true,told:true,ran:true,slap:true,twice:true,behind:null,dead:null,kid:[false,false,false],adult:true});
}));

test('a habit of it gets the police called, and a police officer takes it badly at once',()=>solo(async p=>{
 const r=await p.evaluate(()=>{
  crime=(k=>{window.called=k;return 'reported';});let after=[];
  for(let k=0;k<3;k++){const q=stand();q.kissed=1;window.called=null;T+=5;kiss(.3);after.push(called);}
  stand().hidden=true;footCops.push({x:worldCoord(px+Math.cos(a)*.15),y:worldCoord(py+Math.sin(a)*.15),ph:0});kissT=-9;kiss();
  return {after,stars:wanted.stars,crime:wanted.crime};});
 assert.deepEqual(r,{after:[null,null,'harass'],stars:1,crime:'kissing strangers'});
}));

test('in multiplayer the other player is told, K kisses them back, and it needs them close by',async()=>{
 const ctx=await browser.newContext({viewport:{width:1100,height:700}});try{
  const A=await open(ctx,'?net=local'),B=await open(ctx,'?net=local'),code='kiss-'+Date.now().toString(36),wait=(p,fn)=>p.waitForFunction(fn,null,{polling:100,timeout:10000});
  await A.evaluate(c=>netJoin(c,'Ann'),code);await B.evaluate(c=>netJoin(c,'Bob'),code);
  for(const p of [A,B])await wait(p,()=>[...net.peers.values()].some(p=>p.hello&&p.snaps.length));
  const at=await A.evaluate(()=>{for(const q of people)q.hidden=true;a=0;return [px,py];});
  await B.evaluate(([x,y])=>{for(const q of people)q.hidden=true;px=worldCoord(x+.15);py=y;a=Math.PI;net.lastSent=null;netSendTick(netNow());},at);
  await wait(A,()=>kissTarget()?.kind==='player');await wait(B,()=>kissTarget()?.kind==='player');
  await A.evaluate(()=>kiss());await wait(B,()=>net.kissFrom);
  assert.match(await B.evaluate(()=>msgText),/Ann kisses you\. K: kiss them back/);
  await B.evaluate(()=>{kissT=-9;kiss();});await wait(A,()=>/Bob kisses you back/.test(msgText));
  assert.ok(await A.evaluate(()=>kisses.length>=2&&kisses.every(k=>k.warm)));
  await B.evaluate(()=>{msgText='';net.kissFrom=null;px=worldCoord(px+30);const p=[...net.peers.values()][0];p.kissBucket={};netKissMessage('kiss',{to:net.selfId},p.id,p,netNow());});
  assert.equal(await B.evaluate(()=>msgText+net.kissFrom),'null','not from across town');assert.deepEqual(ctx.errs,[]);
 }finally{await ctx.close();}
});
