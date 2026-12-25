'use strict';
// Store cameras (city/store-cameras.js): most shops have one; on it, the police know it was you; off it, they only know
// about the shop, and you're clear if you've gone by the time they come.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function night(run){const p=await browser.newPage({viewport:{width:1100,height:700}}),errs=[];p.on('pageerror',e=>errs.push(e.message));try{
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;room=me=freecam=null;mode='walk';T=20;tod=23;env(0);clearWanted();render(0);
  window.quiet=()=>{clearWanted();reports.length=storeCalls.length=roomCops.length=0;for(const q of people)q.hidden=true;footCops.length=0;for(const c of cars)c.patrol=false;};
  window.shopWith=camera=>doors.find(d=>!d.sh.base&&d.sh.kind!==SHOP_APTS&&!openAt(d.sh,tod)&&!['bank','casino','museum'].includes(shopRoomKind(d.sh))&&shopHasCamera(d.sh)===camera&&(ROOM_DEFS[shopRoomKind(d.sh)]?.keeper));
  window.face=d=>{room=null;mode='walk';px=worldCoord(d.x-d.nx);py=worldCoord(d.y-d.ny);a=Math.atan2(d.ny,d.nx);pitch=0;render(0);return lockTarget()===d.sh;};
  window.breakIn=(d,luck=.9)=>{quiet();if(!face(d))return false;const r=Math.random;Math.random=()=>luck;try{pickLock(d.sh);const done=game.onDone;game=null;done(true);}finally{Math.random=r;}return mode==='room'&&room.burgled;};
  window.wait=s=>{for(let t=0;t<s;t+=.25){T+=.25;stepCrime(.25);}};});
 await run(p);assert.deepEqual(errs,[]);}finally{await p.close();}}

test('about four shops in five have a camera, the same ones every time, and always where the money is',()=>night(async p=>{
 const r=await p.evaluate(()=>{const s=[...new Set(doors.filter(d=>!d.sh.base&&d.sh.kind!==SHOP_APTS).map(d=>d.sh))],on=s.filter(shopHasCamera);
  return {share:on.length/s.length,n:s.length,same:s.every(x=>shopHasCamera(x)===shopHasCamera(x)),banks:s.filter(x=>['bank','casino','jeweler'].includes(shopRoomKind(x))).every(shopHasCamera)};});
 assert.ok(r.n>50&&r.share>.72&&r.share<.92,JSON.stringify(r));assert.ok(r.same&&r.banks);
}));

test('no camera: the till brings the police to the shop, not to you; gone in time you are clear, still there you are not',()=>night(async p=>{
 const r=await p.evaluate(()=>{const d=shopWith(false),out={};
  out.prompt=(face(d),promptText());out.in=breakIn(d);const level=noto.level;emptyTill();
  out.alarm=[wanted.stars,Math.ceil(policeDueIn())];out.hud=promptText();
  wait(5);out.counting=policeDueIn();const ret=room.ret;mode='walk';room=null;px=worldCoord(ret[0]+4);py=ret[1];wait(40);
  out.away=[wanted.stars,storeCalls.length,reports.length,noto.level-level,noto.log[0].kind,!!noto.log[0].anon];
  breakIn(d);emptyTill();wait(CALL_RESPONSE.alarm+.5);out.stayed=[wanted.stars,room&&!!roomLead];
  wait(3);out.cops=roomCops.length;
  breakIn(d);emptyTill();mode='walk';px=room.ret[0];py=room.ret[1];room=null;wait(CALL_RESPONSE.alarm+.5);out.loiter=wanted.stars;
  return out;});
 assert.match(r.prompt,/\(no camera\): closed   L: pick the lock$/);assert.equal(r.in,true);assert.deepEqual(r.alarm,[0,22]);assert.match(r.hud,/ALARM! Police in 22s/);assert.ok(r.counting>16&&r.counting<18);
 assert.deepEqual(r.away,[0,0,0,0,'alarm',true]);assert.deepEqual(r.stayed,[2,true]);assert.ok(r.cops>0);assert.ok(r.loiter>=2);
}));

test('a camera: the same till makes you wanted there and then; a cop who sees you go in does whatever the cameras are doing',()=>night(async p=>{
 const r=await p.evaluate(()=>{const d=shopWith(true),out={};out.in=breakIn(d);emptyTill();out.stars=wanted.stars;
  const e=shopWith(false);quiet();face(e);footCops.push({x:px+.3,y:py,ph:0});breakInSeen(false);out.seen=wanted.stars;return out;});
 assert.deepEqual(r,{in:true,stars:2,seen:2});
}));

test('E pays to have it cut for the night: it is off until six, kept in the save, and nobody will touch the museum',()=>night(async p=>{
 const r=await p.evaluate(()=>{const d=shopWith(true),out={};quiet();face(d);out.prompt=promptText();money=5;cutCamera();out.poor=shopCameraOn(d.sh);
  money=1000;const cost=cameraPrice(d.sh);interact();out.paid=1000-money===cost;out.off=!shopCameraOn(d.sh);out.after=promptText();
  cameraCuts.clear();loadGame();out.saved=!shopCameraOn(d.sh);
  tod=23;face(d);breakIn(d);out.camera=room.camera;emptyTill();out.stars=wanted.stars;room=null;mode='walk';
  dayNum++;tod=5;out.five=!shopCameraOn(d.sh);tod=6.1;out.six=shopCameraOn(d.sh);out.museum=cameraPrice(MUSEUM.sh);render(0);return out;});
 assert.match(r.prompt,/\(camera\): closed   L: pick the lock   E: \$\d+(\.00)? to have the camera cut$/);assert.match(r.after,/\(camera cut\): closed   L: pick the lock$/);
 delete r.prompt;delete r.after;assert.deepEqual(r,{poor:true,paid:true,off:true,saved:true,camera:false,stars:0,five:true,six:true,museum:0});
}));
