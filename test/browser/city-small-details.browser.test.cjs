'use strict';
// Small things in the street: traffic indicating before it turns, rain and wipers on your windscreen, a shopkeeper
// pulling the shutter down at closing time, and the wind in the awnings.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser,page,errors=[];
test.before(async()=>{browser=await chromium.launch();page=await browser.newPage({viewport:{width:1170,height:800}});page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{requestAnimationFrame=()=>0;});await page.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);});
test.after(async()=>{assert.deepEqual(errors,[]);await browser?.close();});
const reset=()=>page.evaluate(()=>{paused=false;mode='walk';room=me=freecam=null;body.z=body.vz=body.crouch=0;chaseOn=false;rain=snow=0;storm=0;});

test('a car about to turn blinks the indicators on that side, front and back; going straight on, or yours, it does not',async()=>{
  await reset();
  const r=await page.evaluate(()=>{
    const base=cars[0],car=(nh,left=1,extra={})=>({...base,kind:'car',body:BLUE,id:7,v:.5,parked:false,player:false,pursuit:false,wrecked:false,hx:1,hy:0,nh,left,sigUntil:0,indicate:0,...extra});
    const sig={toPlusY:turnSignal(car([0,1])),toMinusY:turnSignal(car([0,-1])),straight:turnSignal(car([1,0])),far:turnSignal(car([0,1],5)),yours:turnSignal(car([0,1],1,{player:true}))};
    // from behind (looking along +x, +y is to the right on screen): lit amber on the right only, and it blinks
    tod=21;env(0);px=base.x;py=base.y;a=0;pitch=-.1;
    const amber=(m,blinkT)=>{render(0);for(let i=0;i<cols*rows;i++){CH[i]=' ';BG[i]=BG_UNSET;ZB[i]=1e9;}T=(100+blinkT)/1.4;drawVehicle(m,.6,0,1,0);
      let l=0,r=0;for(let i=0;i<cols*rows;i++)if(BG[i]===C(ORANGE,15)){if(i%cols<cols/2)l++;else r++;}return [l,r];};
    return {sig,on:amber(car([0,1]),.1),off:amber(car([0,1]),.6),straight:amber(car([1,0]),.1)};
  });
  assert.deepEqual(r.sig,{toPlusY:1,toMinusY:-1,straight:0,far:0,yours:0});
  assert.ok(r.on[0]===0&&r.on[1]>0,`right-hand indicator lit (${r.on})`);
  assert.deepEqual(r.off,[0,0],'and off half the time');assert.deepEqual(r.straight,[0,0]);
});

test('a car keeps indicating round the corner and then cancels; yours indicates the way you steer',async()=>{
  await reset();
  const r=await page.evaluate(()=>{
    const c=cars.find(c=>!c.patrol&&!c.ev&&!c.parked&&c.kind==='car'),h=[c.hx,c.hy];
    // a left (or right) turn coming up: put it on the corner, step the traffic, and it turns
    c.nh=[-c.hy,c.hx];c.left=1e-4;c.v=.3;c.sigUntil=0;const ahead=turnSignal(c);let turned=false;
    for(let k=0;k<90&&!turned;k++){T+=1/30;stepTraffic(1/30,T,true);turned=c.hx!==h[0]||c.hy!==h[1];}const during=turnSignal(c);c.nh=[c.hx,c.hy];c.left=5;
    T+=SIGNAL_HOLD+.05;const after=turnSignal(c);
    // yours: hold right a moment and it comes on that side; let go and it cancels a little after
    me=c;c.player=true;mode='drive';a=Math.atan2(c.hy,c.hx);c.v=.5;c.indicate=0;
    const steer=(key,n)=>{K[key]=true;for(let k=0;k<n;k++){T+=1/30;drive(1/30);}K[key]=false;};
    steer('KeyD',3);const tap=turnSignal(c);steer('KeyD',15);const right=turnSignal(c);
    for(let k=0;k<6;k++){T+=1/30;drive(1/30);}const held=turnSignal(c);for(let k=0;k<20;k++){T+=1/30;drive(1/30);}const cancelled=turnSignal(c);
    steer('KeyA',15);const left=turnSignal(c);
    c.player=false;me=null;mode='walk';K.KeyA=K.KeyD=false;
    return {ahead,turned,during,after,tap,right,held,cancelled,left};
  });
  assert.ok(r.turned,'it turned the corner');
  assert.equal(r.ahead,1);assert.equal(r.during,1,'still blinking just after the turn');assert.equal(r.after,0,'and cancelled after');
  assert.equal(r.tap,0,'a quick correction does not set it off');
  assert.deepEqual([r.right,r.held,r.cancelled,r.left],[1,1,0,-1]);
});

test('driving in the rain: drops gather on the glass and the wipers sweep them off; dry, the wipers stay parked',async()=>{
  await reset();
  const r=await page.evaluate(()=>{
    const c=cars.find(c=>!c.patrol&&!c.ev&&!partSheltered(c.x,c.y,.1));me=c;c.player=true;mode='drive';px=c.x;py=c.y;a=Math.atan2(c.hy,c.hx);chaseOn=false;tod=14;env(0);
    SCREEN_DROPS.length=0;Object.assign(wiper,{a:0,t:0,lastT:T,wet:0});rain=.8;
    const blade=()=>{const top=rows-DASH_ROWS,th=Math.PI-.2-wiper.a*WIPE_ARC,s=cols*cw*.36*.6,x=Math.floor(cols*.3+Math.cos(th)*s/cw),y=Math.floor(top-Math.sin(th)*s/FS);return BG[y*cols+x]===C(BLACK,0);}; // (a point 60% out along the left blade's arm)
    let most=0,moved=new Set(),swept=0;
    for(let k=0;k<90;k++){T+=1/30;const before=SCREEN_DROPS.length;render(1/30);most=Math.max(most,SCREEN_DROPS.length);moved.add(Math.round(wiper.a*10));if(SCREEN_DROPS.length<before)swept++;}
    wiper.t=.275;wiper.lastT=T;render(0);const wet={drops:most,positions:moved.size,swept,blade:blade()};
    rain=0;SCREEN_DROPS.length=0;Object.assign(wiper,{a:0,t:0,lastT:T,wet:0});for(let k=0;k<30;k++){T+=1/30;render(1/30);}
    const dry={drops:SCREEN_DROPS.length,a:wiper.a,t:wiper.t};
    me.player=false;me=null;mode='walk';return {wet,dry};
  });
  assert.ok(r.wet.drops>=15,`drops on the glass (${r.wet.drops})`);
  assert.ok(r.wet.positions>=6&&r.wet.swept>0,`the blades sweep and clear drops (${JSON.stringify(r.wet)})`);
  assert.equal(r.wet.blade,true,'a blade drawn along its arm');
  assert.deepEqual(r.dry,{drops:0,a:0,t:0},'parked');
});

test('at closing time one of the staff pulls the shutter down, locks it, and walks off; nobody does it out of earshot',async()=>{
  await reset();
  const r=await page.evaluate(()=>{
    const d=doors.find(d=>d.use==='shop'&&d.sh.kind===SHOP_LIT&&d.sh.hours&&d.sh.hours[1]-d.sh.hours[0]<24&&d.dist==='midtown'),[o,c]=d.sh.hours;
    const n=Math.hypot(d.nx,d.ny)||1;px=worldCoord(d.x-d.nx/n*.45);py=worldCoord(d.y-d.ny/n*.45);a=Math.atan2(d.ny,d.nx);pitch=0;
    shutterKeepers.clear();
    const at=h=>{tod=((h%24)+24)%24;env(0);render(0);const k=shutterKeepers.get(d);return {pose:k&&!k.done?shutterKeeperPhase(d.sh).pose:null,p:k?.p};};
    const early=at(c+SHUTTER_ROLL*.2),late=at(c+SHUTTER_ROLL*.8),lock=at(c+SHUTTER_ROLL+SHUTTER_LOCK/2),step=at(c+SHUTTER_ROLL+SHUTTER_LOCK+SHUTTER_STEP/2);
    const who=early.p,same=[late,lock,step].every(x=>x.p===who),wasHidden=who?.hidden,keepers=[...shutterKeepers.values()],distinct=new Set(keepers.map(k=>k.p)).size===keepers.length; // (the shop next door may be closing too: a person each)
    at(c+1);const out={hidden:who.hidden,x:who.x,y:who.y,atDoor:who.x===d.x&&who.y===d.y};
    // morning: someone unlocks it and pushes it up
    shutterKeepers.clear();const am=[at(o+SHUTTER_ROLL*.1).pose,at(o+SHUTTER_ROLL*.9).pose];
    // far off: nobody
    shutterKeepers.clear();px=worldCoord(d.x+20);at(c+SHUTTER_ROLL*.5);const far=shutterKeepers.has(d)?1:0;
    return {distinct,keepers:keepers.length,poses:[early.pose,late.pose,lock.pose,step.pose.slice(0,4)],same,wasHidden,out,am,far,staff:who.work===d};
  });
  assert.deepEqual(r.poses,['cheer','reach','crouch','walk']);
  assert.ok(r.same,'the same person all the way through');
  assert.ok(r.distinct,`one person to a shutter (${r.keepers} closing near by)`);
  assert.equal(r.out.hidden,false,'out on the pavement afterwards');assert.ok(r.out.atDoor);
  assert.deepEqual(r.am,['crouch','cheer']);
  assert.equal(r.far,0);
});

test('the wind ripples the awnings: the hem lifts and drops along its length, more in a storm',async()=>{
  await reset();
  const r=await page.evaluate(()=>{
    const o=ARCH_DETAILS.find(o=>o.kind==='awning'&&o.part==='valance');
    const look=(t,s)=>{T=t;storm=s;const out=[];for(let k=0;k<200;k++){HIT.u=k/200*o.hl*2-o.hl;HIT.w=o.z0+.004;HIT.face=3;const drawn=architectureAwningShade(o,0,1,8);out.push(drawn?BG[0]:-1);}return out;};
    const diff=(p,q)=>p.filter((v,k)=>v!==q[k]).length,gaps=s=>s.filter(v=>v<0).length;
    const a=look(100,0),b=look(100.6,0),calm=Math.abs(gaps(a)-gaps(b))+diff(a,b),s1=look(200,1),s2=look(200.6,1);
    storm=0;return {moved:diff(a,b),stormMoved:diff(s1,s2),calmGaps:gaps(a),stormGaps:Math.max(gaps(s1),gaps(s2))};
  });
  assert.ok(r.moved>10,`it moves (${r.moved} of 200 samples)`);
  assert.ok(r.stormGaps>r.calmGaps,`lifted higher in a storm (${JSON.stringify(r)})`);
});
