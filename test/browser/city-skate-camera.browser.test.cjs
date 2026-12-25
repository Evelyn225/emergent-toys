'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
test('skate camera lags a carve, holds heading through a spin and widens FOV only during rendering',async()=>{
 const browser=await chromium.launch(),page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.addInitScript(()=>requestAnimationFrame=()=>0);
  await page.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
  const r=await page.evaluate(()=>{
   paused=false;mode='walk';room=me=freecam=null;T=100;third=true;clearInventory();carryItem({id:'skateboard',uses:0});held=0;fx.skating=true;
   px=SKATEPARK.bx*8+4;py=SKATEPARK.by*8+3.3;a=0;SK.dir=0;SK.v=.6;SK.lastT=T;SK.camYaw=SK.camZ=null;
   body.z=body.vz=0;body.trick=null;SKB.v=[.6,0,0];skateCam(1/60);
   a=.8;SK.dir=.8;T+=1/60;const turned=skateCam(1/60)[2],lag=Math.abs(a-turned);
   body.z=1;body.vz=1;const yaw0=skateCam(.5)[2];
   for(let i=0;i<30;i++){T+=1/60;a+=.2;skateCam(1/60);}
   const yawHeld=Math.abs(SK.camYaw-yaw0);
   body.z=body.vz=0;body.trick=null;SK.v=.8;SK.dir=a;SKB.v=[Math.cos(a)*.8,Math.sin(a)*.8,0];
   SK.lastT=T;const base=FOV,original=render;let seen=base;
   render=()=>{seen=FOV;};try{loop(performance.now()+100);}finally{render=original;}
   // The bail's moving board and blended authored rider poses use the same
   // world camera and must render without invalid pose keys or geometry.
   skateBail('BAIL! Camera smoke check.');
   for(let i=0;i<12;i++){T+=1/60;stepSkate(1/60);stepBody(1/60);}
   const saved=[px,py,a],[cx,cy,yaw,z]=skateCam(.1);
   skateView={x:px,y:py,a,eye:z};px=cx;py=cy;a=yaw;render(.1);[px,py,a]=saved;skateView=null;
   return{lag,held:yawHeld,base,seen,after:FOV,back:SK.camBack,flags:{paused,mode,skating:fx.skating,third,held,game:!!game,sleep:!!sleep}};
  });
  assert.ok(r.lag>.2&&r.lag<1.2);assert.ok(r.held<.08,JSON.stringify(r));
  assert.ok(r.seen>r.base,JSON.stringify(r));assert.equal(r.after,r.base);assert.ok(r.back>0&&r.back<=.56);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('on a controller: look round, then push off, and the camera stays on the way you set off',async()=>{
 const browser=await chromium.launch();try{const page=await browser.newPage();await page.addInitScript(()=>requestAnimationFrame=()=>0);
 await page.goto(require('node:url').pathToFileURL(require('node:path').join(__dirname,'../../ascii-city.html')).href);
 const worst=await page.evaluate(()=>{const button=()=>({pressed:false,value:0}),pad={id:'Xbox',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},button)};
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});renderView=()=>{};const out=[];let now=1e6;
  for(const time of [.4,.8,1.2]){
   paused=false;mode='walk';room=me=freecam=game=null;sleep=null;T+=50;third=true;clearInventory();carryItem({id:'skateboard',uses:0});held=0;fx.skating=true;skateDismount();SK.lastT=T;SK.v=SK.look=0;SKB.v=[0,0,0];cars.length=people.length=0;body.z=body.vz=body.mx=body.my=0;
   const d=doors.find(d=>d.use==='shop'&&d.dist==='midtown');px=d.x;py=d.y;a=0;t0=now;let most=0;
   for(let i=0;i<150;i++){const s=i/60,looking=s>.3&&s<.3+time;pad.axes=[0,0,looking?1:0,0];pad.buttons=pad.buttons.map(button);const press=k=>pad.buttons[k]={pressed:true,value:1};
    if(looking)press(4);else if(s>.3)press(0);now+=1000/60;loop(now,false,true);
    if(s>.3+time&&SK.v>.05)most=Math.max(most,Math.abs(Math.atan2(Math.sin(SK.camYaw-SK.dir),Math.cos(SK.camYaw-SK.dir))));}
   out.push(+most.toFixed(2));}
  return out;});
 // (a wall here turns you up to 49 degrees, and the camera sits 14 to one side; the bug was 138 and more)
 assert.ok(worst.every(v=>v>0&&v<1.3),JSON.stringify(worst)+' radians off');
 }finally{await browser.close();}
});
