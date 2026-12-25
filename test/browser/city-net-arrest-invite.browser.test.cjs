'use strict';
// Two players in the real page (BroadcastChannel transport): being arrested, the invite link, and teleporting when
// one of you is indoors.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const BASE=pathToFileURL(path.join(__dirname,'../../ascii-city.html')).href+'?net=local';
const ARGS=['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'];
const ready=p=>p.waitForFunction(()=>typeof netJoin==='function'&&Number.isFinite(eye));
const met=p=>p.waitForFunction(()=>[...net.peers.values()].some(p=>p.hello),null,{timeout:15000,polling:50});
const until=(p,f,arg)=>p.waitForFunction(f,arg,{timeout:8000,polling:50});
async function pages(run){
 const browser=await chromium.launch({args:ARGS});
 try{const ctx=await browser.newContext({viewport:{width:900,height:560}}),errors=[];
  const open=async url=>{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await ready(p);return p;};
  await run(open);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}
const pair=run=>pages(async open=>{
 const A=await open(BASE),B=await open(BASE),room='t-'+Date.now().toString(36);
 await A.evaluate(r=>netJoin(r,'Ann'),room);await B.evaluate(r=>netJoin(r,'Bob'),room);await met(A);await met(B);
 for(const p of [A,B])await p.evaluate(()=>{const d=doors.find(d=>d.use==='shop'&&d.dist==='midtown');sleep=null;mode='walk';room=null;[px,py,a]=[d.x,d.y,d.ny?0:Math.PI/2];});
 await run(A,B);
});

test('arrested in a shop: its menu goes with you, on the arrest screen and in the cell',()=>pair(async A=>{
 const r=await A.evaluate(()=>{
  enterRoom('cafe',{word:'CAFE',ret:[px,py,0]},[4,4,0]);openShop('CAFE',['coffee']);const before=shopEl.style.display;
  wanted.stars=1;wanted.crime='test';money=0;openBusted();const during=[shopEl.style.display,bustedEl.style.display,paused];
  bustedChoice('jail');return {before,during,kind:room.kind,after:[shopEl.style.display,panelOpen(),paused]};
 });
 assert.deepEqual(r,{before:'flex',during:['none','flex',true],kind:'jail',after:['none',false,false]});
}));

test('arrested on the run or on a board: you stop, and the others see you stop',()=>pair(async(A,B)=>{
 await A.bringToFront();
 for(const board of [false,true]){
  await A.evaluate(board=>{paused=false;if(board){clearInventory();carryItem({id:'skateboard',uses:0});held=0;fx.skating=true;}},board);
  await A.keyboard.down('ShiftLeft');await A.keyboard.down('KeyW');
  await until(B,()=>/^(run|push)/.test([...net.peers.values()][0].snaps.at(-1)?.pose||''));
  const at=await A.evaluate(()=>{wanted.stars=1;wanted.crime='test';openBusted();return [px,py];});
  await until(B,()=>[...net.peers.values()][0].snaps.at(-1).pose==='stand');await A.waitForTimeout(500);
  const now=await A.evaluate(()=>({p:[px,py],v:Math.hypot(body.mx,body.my),board:skatingNow()}));
  assert.ok(Math.hypot(now.p[0]-at[0],now.p[1]-at[1])<.02&&now.v===0&&!now.board,JSON.stringify({board,at,now}));
  await A.keyboard.up('KeyW');await A.keyboard.up('ShiftLeft');await A.evaluate(()=>{hidePanel(bustedEl);clearWanted();});
 }
}));

test('money given to you on the arrest screen pays the fine there and then',()=>pair(async(A,B)=>{
 const fine=await A.evaluate(()=>{money=0;wanted.stars=1;wanted.crime='test';openBusted();return fineFor(1);});
 assert.equal(await A.locator('#busted [data-fine]').isDisabled(),true);
 await B.evaluate(f=>{money=f;netGiveCash([...net.peers.values()][0],f);},fine);
 await until(A,()=>!bustedEl.querySelector('[data-fine]').disabled);
 assert.doesNotMatch(await A.locator('#busted .hint').textContent(),/can't cover/);
 await A.locator('#busted [data-fine]').click();
 assert.deepEqual(await A.evaluate(()=>[money,wanted.stars,wanted.busted,mode]),[0,0,false,'walk']);
}));

test('copying an invite link puts you in the room, and opening it brings them to you',()=>pages(async open=>{
 const A=await open(BASE);
 await A.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.copied=t;}}});openPause();openNetMenu();});
 await A.locator('[data-net-act="copy"]').click();await until(A,()=>net.on&&/Invite link copied/.test(net.status));
 const link=await A.evaluate(()=>window.copied),B=await open(link);
 await met(A);await met(B);
 assert.equal(await A.evaluate(()=>net.code),await B.evaluate(()=>net.code));
}));

test('teleports work with either of you indoors: street, shop, home, hotel room',()=>pair(async(A,B)=>{
 for(const p of [A,B])await p.evaluate(()=>{window.put=w=>{
  paused=false;mode='walk';room=null;netTeleports.clear();for(const q of net.peers.values())q.teleportBucket={};
  const at=word=>{const d=doors.find(d=>d.sh?.word===word),cell=[Math.floor(d.x+Math.sign(-d.nx)*.5),Math.floor(d.y+Math.sign(-d.ny)*.5)];return {word,cell,ret:[d.x,d.y,0]};};
  const street=doors.find(d=>d.use==='shop'&&d.dist==='midtown');[px,py]=[street.x,street.y];
  if(w==='shop')enterRoom('cafe',at('CAFE'),[6.5,6.4,0]);
  if(w==='hotel')enterRoom('hotelroom',{lobby:at('HOTEL'),suite:false},ROOM_DEFS.hotelroom.entry);
  if(w==='home'){const cell=SHOP.findIndex((s,k)=>s?.kind===SHOP_APTS&&map[k]>1);if(!owned.homes.some(h=>h.cell===cell))owned.homes.push({cell,kind:'home_loft',decor:[],fridge:[],pet:null});
   const [x,y]=homeKerb(cell%N,Math.floor(cell/N));enterRoom('loft',{word:'HOME',ret:[x,y,0],cell:[cell%N,Math.floor(cell/N)]},ROOM_DEFS.loft.entry);}
  netSendTick(netNow());};});
 for(const [host,guest]of [['street','shop'],['street','home'],['street','hotel'],['shop','street'],['home','shop'],['hotel','street'],['hotel','home']])for(const dir of ['to','here']){
  await A.evaluate(w=>put(w),host);await B.evaluate(w=>put(w),guest);
  const asks=dir==='to'?B:A,answers=dir==='to'?A:B;
  await asks.evaluate(d=>netTeleportRequest([...net.peers.values()][0],d),dir);
  await until(answers,()=>[...netTeleports.values()].some(r=>r.incoming));
  await answers.evaluate(()=>netTeleportAnswer([...netTeleports.keys()][0],true));
  for(const p of [A,B])await until(p,()=>netTeleports.size===0);
  const where=()=>({key:netRoomKey(),x:px,y:py}),x=await A.evaluate(where),y=await B.evaluate(where);
  assert.equal(y.key,x.key,`${host} <- ${guest}, ${dir}`);
  if(host==='street')assert.ok(Math.hypot(x.x-y.x,x.y-y.y)<1,`${host} <- ${guest}, ${dir}: beside them`);
 }
}));

test('the exact middle of a skate pool is flat ground, not NaN (which hung the game)',()=>pages(async open=>{
 const p=await open(BASE);
 assert.deepEqual(await p.evaluate(()=>SK_TRANSITIONS.filter(o=>o.pool).map(o=>skatePoolSample(o,o.x,o.y).n)).then(all=>all.length>0&&all.every(n=>n.every(Number.isFinite)&&n[2]===1)),true);
}));

test('another player\'s police: they see what you do, you can shoot them, and you\'re wanted for it',()=>pair(async(A,B)=>{
 for(const p of [A,B])await p.evaluate(()=>{window.steady=stepCrime;stepCrime=()=>{};people.length=0;cars.length=0;footCops.length=0;const at=citySourcePoint(41,73);[px,py]=at;a=0;pitch=0;});
 await A.evaluate(()=>{px=worldCoord(px+.8);footCops.push({x:worldCoord(px-.4),y:py,chase:true,extra:true,id:7,ph:0});wanted.stars=2;wanted.crime='test';netSendTick(netNow());});
 await until(B,()=>netCopFigures().length===1);
 const r=await B.evaluate(()=>{
  const sees=copSees(px,py),c=netCopFigures()[0];render(0);clearInventory();carryItem({id:'revolver',uses:6});held=0;gun.cool=gun.reload=0;
  const shot=fireGun(px,py,c.z+.1,Math.atan2(rel(c.y-py),rel(c.x-px)),0);render(0);
  return {sees,what:shot.what,stars:wanted.stars,left:netCopFigures().length,down:net.copsDown.size};
 });
 assert.ok(r.stars>=4,JSON.stringify(r));delete r.stars;assert.deepEqual(r,{sees:true,what:'cop',left:0,down:1});
 await until(A,()=>footCops[0].dead===true);
 assert.equal(await A.evaluate(()=>wanted.stars),2,'the one they were after isn\'t blamed for it');
 // indoors: the officer in the room with both of you
 await A.evaluate(()=>{enterRoom('cafe',{word:'CAFE',ret:[px,py,0]},[3,4,0]);roomCops.push({x:4.5,y:4,fig:true,h:1.8});netSendTick(netNow());});
 const place=await A.evaluate(()=>room.ret);await B.evaluate(ret=>{enterRoom('cafe',{word:'CAFE',ret},[3,4,0]);room.props.length=0;},place);
 await until(B,()=>netCopFigures().length===1);
 assert.equal(await B.evaluate(()=>{gun.cool=gun.reload=0;const c=netCopFigures()[0];return fireGun(px,py,1,Math.atan2(c.y-py,c.x-px),0,true).what;}),'cop');
 await until(A,()=>roomCops[0].dead===true);
}));
