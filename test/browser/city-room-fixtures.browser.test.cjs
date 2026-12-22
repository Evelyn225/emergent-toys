'use strict';
// ASCII City: taps and light switches you can use in any room, the market hall's stalls each selling their own
// things, a cooked dish landing in your hand, and the skateboard up on the roofs.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function fixture(run){const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));try{
 await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;mode='walk';room=me=null;T=10;env(0);render(0);});
 await run(p);assert.deepEqual(errors,[]);
}finally{await p.close();}}
// stand off (x, y) on the (dx, dy) side and look straight at height z
const aimAt=`(x,y,z,dx,dy,d)=>{px=x+dx*d;py=y+dy*d;a=Math.atan2(-dy,-dx);const e=interactionEye();pitch=0;pitch=(z-e)/d*projY/rows;}`;

test('a basin tap runs and stops, and the switch by the door dims the room',()=>fixture(async p=>{
 const r=await p.evaluate(aim=>{
  const bad=[],aimAt=eval(aim);
  enterRoom('thai',{word:'THAI',ret:[100,100,0]},[5,5,0]);render(0);
  const taps=roomTaps();if(!taps.length)return ['no taps in a room with a washroom'];
  room.bathroomDoors?.forEach(d=>{d.bathroomDoor.open=d.bathroomDoor.target=1;});
  const t=taps[0],sink=t.prop.bathroomSink;aimAt(t.x,t.y,t.z-.05,sink.fx,sink.fy,.7);
  const f=interactionFocus();if(f?.kind!=='room-fixture'||f.who.tap!==t)return ['tap not in focus',f?.kind];
  if(promptText()!=='E: turn the tap on')bad.push(['prompt',promptText()]);
  useFocusedInteraction();if(!t.on||!room.props.includes(t.stream))bad.push('tap did not run');
  useFocusedInteraction();if(t.on)bad.push('tap did not stop');
  const sw=roomSwitch();if(!sw)return [...bad,'no switch'];
  if(roomAt(sw.x,sw.y)!=='.'||roomAt(sw.x-sw.nx*.1,sw.y-sw.ny*.1)!=='#')bad.push(['switch not on the wall',sw.x,sw.y]);
  aimAt(sw.x,sw.y,1.2,sw.nx,sw.ny,1);
  if(interactionFocus()?.who?.kind!=='switch')bad.push(['switch not in focus',interactionFocus()?.kind]);
  const lit=room.def.light;useFocusedInteraction();
  if(!(room.def.light<lit*.5)||roomLightsOn())bad.push(['lights did not go down',room.def.light,lit]);
  useFocusedInteraction();if(Math.abs(room.def.light-lit)>1e-9||!roomLightsOn())bad.push('lights did not come back');
  render(0);return bad;
 },aimAt);
 assert.deepEqual(r,[]);
}));

test('a fitted kitchen tap runs over its own bowl',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const bad=[];enterRoom('hotelroom',{word:'HOTEL',suite:true,ret:[100,100,0]},[3,3,0]);render(0);
  const t=roomTaps().find(t=>t.prop.kitchen);if(!t)return ['no kitchen tap'];
  const k=t.prop.kitchen,c=Math.cos(k.angle),s=Math.sin(k.angle),[sx,sy]=[t.prop.x+c*k.sink,t.prop.y+s*k.sink];
  if(Math.hypot(t.x-sx,t.y-sy)>k.radius)bad.push(['spout not over the bowl',+Math.hypot(t.x-sx,t.y-sy).toFixed(3)]);
  return bad;
 });
 assert.deepEqual(r,[]);
}));

test('the market hall: every stallholder sells their own things, nine at most',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const bad=[];enterRoom('markethall',{word:'MARKET',ret:[100,100,0]},[8,6,0]);
  const sellers=room.props.filter(o=>o.stall),lists=[stockFor('markethall','MARKET'),...sellers.map(o=>o.stall[1])];
  if(sellers.length!==6)bad.push(['stallholders',sellers.length]);
  const seen=new Map();
  for(const l of lists){if(!l.length||l.length>9)bad.push(['stock size',l.length]);for(const id of l){if(!ITEMS[id])bad.push(['no such item',id]);seen.set(id,(seen.get(id)||0)+1);}}
  for(const [id,n] of seen)if(n>1)bad.push(['sold twice',id]);
  const fish=sellers.find(o=>o.stall[0]==='FISHMONGER');px=fish.x;py=fish.y+1.2;a=-Math.PI/2;pitch=0;
  if(promptText()!=='E: fishmonger')bad.push(['prompt',promptText()]);
  useFocusedInteraction();if(shopCtx?.title!=='FISHMONGER')bad.push(['shop',shopCtx?.title]);
  return bad;
 });
 assert.deepEqual(r,[]);
}));

test('a finished dish goes straight into your hand',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  clearInventory();carryItem({id:'eggs',uses:0},false);carryItem({id:'bread',uses:0},false);carryItem({id:'water',uses:3});
  serveDish(RECIPE.friedeggs,'fine');return heldItem()?.id;
 });
 assert.equal(r,'friedeggs');
}));

test('the board comes out on a roof, and rolls',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  let at=null;for(let y=8;y<240&&!at;y++)for(let x=8;x<240&&!at;x++){const h=map[idx(x,y)];
   if(h>.2&&[[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]].every(([dx,dy])=>roofHeightAt(x+.5+dx,y+.5+dy)===h))at=[x+.5,y+.5,h];}
  if(!at)return 'no roof';
  clearInventory();carryItem({id:'skateboard',uses:0});mode='roof';room=null;[px,py,roofH]=at;roofLot=new Set();a=0;body.z=body.vz=0;
  const [line]=useHeld({indoors:false,x:px,y:py,a,rain:0,person:null,headlines:[],water:false});
  if(!fx.skating||!skatingNow())return ['no skating',line];
  stepGoods(0);if(!fx.skating)return 'board put away up there';
  const x0=px;SK.lastT=T;SK.v=.4;SK.dir=0;T+=.05;stepSkate(.05);render(0);
  return [mode,px>x0];
 });
 assert.deepEqual(r,['roof',true]);
}));

test('placing furniture or workshop gear shows the model itself, see-through, red where it will not fit',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const bad=[];tod=12;money=30000;body.z=body.vz=0;[px,py]=FERN_HOUSE.door;buyProperty('home_island',px,py);interact();px=18;py=19;a=0;pitch=-.25;env(0);render(0);
  const frame=()=>{render(0);return Array.from(BG);},changed=(x,y)=>x.map((v,i)=>v!==y[i]?i:-1).filter(i=>i>=0);
  const check=(name,start,stop)=>{
   const plain=frame();start();const ghost=frame(),cells=changed(plain,ghost);
   let calls=0;const draw=drawBox;drawBox=(...q)=>{calls++;return draw(...q);};try{render(0);}finally{drawBox=draw;}stop();
   if(cells.length<50)bad.push([name,'barely drawn',cells.length]);
   if(cells.some(i=>(i%cols+Math.floor(i/cols))&1))bad.push([name,'not see-through']);
   return calls;
  };
  carryItem({id:'f_sofa',uses:0});
  check('sofa',()=>beginFurnishingPlacement(inv[inv.length-1]),()=>cancelFurnishingPlacement());
  buyWorkshopKit(homeRecord());workshopState(homeRecord()).owned.growrack=1;
  check('grow rack',()=>beginWorkshopPlacement('growrack'),()=>endWorkshopPlacement());
  // pushed half into the far wall: it doesn't fit, and it shows red
  carryItem({id:'f_sofa',uses:0});px=room.W-1-.5-1.8;py=19;a=0;beginFurnishingPlacement(inv[inv.length-1]);
  if(furnishingCandidate().ok)bad.push('sofa fits into the wall');
  render(0);if(!Array.from(BG).some(v=>v>>4===RED))bad.push('blocked preview not red');
  cancelFurnishingPlacement();
  return bad;
 });
 assert.deepEqual(r,[]);
}));

test('moving a placed piece hides the original until it goes down again',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const bad=[];tod=12;money=30000;body.z=body.vz=0;[px,py]=FERN_HOUSE.door;buyProperty('home_island',px,py);interact();px=18;py=19;a=0;pitch=-.25;env(0);render(0);
  carryItem({id:'f_sofa',uses:0});beginFurnishingPlacement(inv[inv.length-1]);if(!furnishingCandidate().ok)return ['first spot blocked'];confirmFurnishingPlacement();
  const part=homeFurnishings(homeRecord()).parts[0],prop=room.props.find(o=>o.furnishingKey===part.key);
  let drawn=0;const d=prop.draw;prop.draw=(...q)=>{drawn++;return d(...q);};
  render(0);if(!drawn)bad.push('placed sofa not drawn');
  beginFurnishingPlacement(null,part);a=Math.PI/2;drawn=0;render(0);
  if(drawn)bad.push('original still drawn while moving');
  if(!free(part.x,part.y))bad.push('original still blocks while moving');
  cancelFurnishingPlacement();drawn=0;render(0);
  if(!drawn)bad.push('original gone after cancelling');
  return bad;
 });
 assert.deepEqual(r,[]);
}));

test('no fare once the cab has no driver or is on fire, and no getting into an empty or wrecked one',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const bad=[],taxi=cars.find(c=>c.body===TAXI&&!c.player&&!c.rider);if(!taxi)return ['no taxi'];
  const ride=()=>{money=100;px=taxi.ex=taxi.x;py=taxi.ey=taxi.y;taxi.v=0;me=taxi;mode='taxi';taxi.rider=true;taxi.fare=5;taxi.dest=null;};
  const reset=()=>{Object.assign(taxi,{wrecked:false,fireT:null,bail:false,ejected:false,stopT:0,parked:false,dmg:0});me=null;mode='walk';};
  ride();leaveCar();if(!(money<100))bad.push('a normal ride was free');
  reset();ride();damageCar(taxi,DMG_FIRE*CAR_TOUGH*vehicleStats(taxi).strength);stepCarDamage(0);if(!taxi.bail)bad.push('driver did not bail from the fire');
  leaveCar();if(money!==100)bad.push(['paid a fleeing driver',money]);
  reset();ride();taxi.stopT=T+25;leaveCar();if(money!==100)bad.push(['paid an arrested driver',money]);
  reset();ride();taxi.wrecked=true;leaveCar();if(money!==100)bad.push(['paid for a wreck',money]);
  for(const [k,v] of [['wrecked',true],['bail',true],['stopT',T+25]]){
   reset();taxi[k]=v;taxi.v=0;px=taxi.x;py=taxi.y;mode='walk';me=null;interact();
   if(mode==='taxi'){bad.push(['rode a cab with',k]);leaveCar();}
  }
  reset();return bad;
 });
 assert.deepEqual(r,[]);
}));

test('caught in a heist and let off with a fine, you are walked out onto the street',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const bad=[],street=[px,py,a];
  const caught=(name,go)=>{
   money=50000;go();addWanted('heist',street[0],street[1],true);openBusted();bustedChoice('fine');
   if(mode!=='walk'||room)bad.push([name,'still inside',mode,room?.kind]);
   else if(Math.hypot(rel(px-street[0]),rel(py-street[1]))>.01)bad.push([name,'not at the door']);
   if(wanted.stars)bad.push([name,'still wanted']);
  };
  caught('museum',()=>enterRoom('museum',{...MUSEUM.sh,ret:[...street],line:'',burgled:true,light:.28,loot:0},[12.5,10.5,-Math.PI/2]));
  caught('hotel gallery',()=>enterRoom('grandhotelheist',{word:'PRIVATE GALLERY',ret:[...street],lobby:{word:'GRAND HOTEL',ret:[...street],grandHotel:true},burgled:true,spot:0},[12,14.6,-Math.PI/2]));
  // jail is still jail
  enterRoom('museum',{...MUSEUM.sh,ret:[...street],line:'',burgled:true,light:.28,loot:0},[12.5,10.5,-Math.PI/2]);addWanted('heist',street[0],street[1],true);openBusted();bustedChoice('jail');
  if(room?.kind!=='jail')bad.push(['jail',room?.kind]);
  return bad;
 });
 assert.deepEqual(r,[]);
}));

test('the Fern Ridge telescope can be looked through, and Cormorant Rock is in its sights',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const bad=[],L=FERN_LOOKOUT,rock=WILD_ISLANDS.find(i=>i.id==='rock');tod=13;
  // a clear line over Fern's ridge to the top of the stacks
  const eye=walkGround(...L.eye)+.17,D=near(...L.eye,700.6,350.6);let worst=-9;
  for(let s=.6;s<D-rock.rx*.6;s+=.2){const x=L.eye[0]+Math.cos(L.dir)*s,y=L.eye[1]+Math.sin(L.dir)*s;worst=Math.max(worst,(Math.max(terrainHeight(x,y),islandSightHeight(x,y))-eye)/s);}
  if(worst>=(1.2-eye)/D)bad.push('the ridge hides the rock');
  if(Math.abs(mod(L.dir-Math.atan2(rock.y-L.y,rock.x-L.x)+Math.PI,TAU)-Math.PI)>.1)bad.push('not pointed at the rock');
  [px,py]=L.eye;py+=.1;mode='walk';room=null;env(0);render(0);
  if(!/telescope/.test(promptText()))bad.push(['prompt',promptText()]);
  interact();env(0);render(0);
  if(!fx.lookout||!telescopeActive()||vis<=MAXD*2)bad.push(['not looking through it',fx.lookout,vis]);
  if(Math.abs(mod(a-L.dir+Math.PI,TAU)-Math.PI)>1e-6)bad.push('facing elsewhere');
  // the far stacks are drawn: something solid out past 100 cells near the middle of the view
  let far=0;for(let r=0;r<rows;r++)for(let c=cols*.35|0;c<cols*.65;c++){const i=r*cols+c;if(ZB[i]>100&&ZB[i]<vis)far++;}
  if(far<20)bad.push(['rock not drawn',far]);
  K.KeyW=1;stepLookoutScope();K.KeyW=0;if(fx.lookout)bad.push('walking did not step back');
  env(0);if(vis>MAXD)bad.push('still seeing far');
  interact();interact();if(fx.lookout)bad.push('E did not step back');
  return bad;
 });
 assert.deepEqual(r,[]);
}));

test('the inventory can drop any item, keeping what is in your hand',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const bad=[];clearInventory();mode='walk';room=null;
  carryItem({id:'apple',uses:3},false);carryItem({id:'umbrella',uses:0},false);carryItem({id:'soda',uses:3});
  const before=dropped.length;openInventory();
  const btn=document.querySelector('#inventory [data-drop="1"]');if(!btn)return ['no drop button'];
  btn.click();
  if(inv.some(it=>it.id==='umbrella'))bad.push('umbrella still carried');
  if(dropped.length!==before+1||dropped[dropped.length-1].id!=='umbrella')bad.push('not on the ground');
  if(heldItem()?.id!=='soda')bad.push(['hand changed',heldItem()?.id]);
  if(document.querySelectorAll('#inventory [data-drop]').length!==2)bad.push('menu not refreshed');
  // the item in hand drops too
  document.querySelector(`#inventory [data-drop="${held}"]`).click();if(inv.some(it=>it.id==='soda'))bad.push('soda still carried');
  closeInventory();return bad;
 });
 assert.deepEqual(r,[]);
}));

test('ducks, flamingos and the peacock fly off when you come close, then come back',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const bad=[];tod=12;mode='walk';room=null;
  for(const [name,b,gx,gy] of [['duck',ducks[0],ducks[0].gx,ducks[0].gy],['flamingo',flamingos[0],flamingos[0].gx,flamingos[0].gy],['peacock',peacock,12,6.2]]){
   const [x,y]=gw(gx,gy);px=x+.6;py=y;T+=40;
   if(birdFlight(b,x,y))bad.push([name,'flew from afar']);
   px=x+.2;const o0=birdFlight(b,x,y);T+=2;const o=birdFlight(b,x,y);
   if(!o0||!o||o.gone||!(o.dz>0)||!(o.dx<0))bad.push([name,'did not take off away from you',o]); // (you're east of it: it goes west)
   T+=8;if(!birdFlight(b,x,y)?.gone)bad.push([name,'not away']);
   px=x+5;T+=25;if(birdFlight(b,x,y))bad.push([name,'never came back']);
  }
  // drawn in the air without errors
  const [x,y]=gw(ducks[1].gx,ducks[1].gy);px=x+.2;py=y;a=Math.PI;env(0);render(0);T+=2;render(0);
  if(!(T-ducks[1].scaredAt<5))bad.push('drawing near a duck did not scare it');
  return bad;
 });
 assert.deepEqual(r,[]);
}));

test('aviary birds veer away when you walk right up to one',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  enterRoom('aviary',{word:'AVIARY',ret:[100,100,0]},[7,9,-Math.PI/2]);seedT=-99;
  const b=room.props.find(o=>o.tick&&o.draw&&o.z!==undefined);for(let k=0;k<30;k++){T+=.05;b.tick(b);}
  px=b.x+.3;py=b.y;const d0=Math.hypot(b.x-px,b.y-py);for(let k=0;k<5;k++){T+=.05;b.tick(b);}
  return [Math.hypot(b.x-px,b.y-py)>d0,b.z>=2.6];
 });
 assert.deepEqual(r,[true,true]);
}));

test('the telescope has a solid brass eyepiece, black corners, an open magnified view and a readable caption',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const bad=[];clearInventory();carryItem({id:'telescope',uses:0});mode='walk';room=null;freecam=null;fx.lookout=false;fx.telescope=true;env(0);render(0);
  if(!telescopeActive())return ['not raised'];
  const cx=cols*cw/2,cy=rows*FS/2,R=Math.min(cx,cy)*.82,band=cw*3.6;let ring=0,brass=0,view=0;
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   const i=r*cols+c,d=Math.hypot((c+.5)*cw-cx,(r+.5)*FS-cy);
   if(d>=R&&d<=R+band){ring++;if(CH[i]!==' ')bad.push('eyepiece glyph');if([BRICK,YEL].includes(BG[i]>>4))brass++;}
   if(d<R*.8&&BG[i]!==C(GRAY,0))view++;
  }
  if(!ring||brass<ring*.6)bad.push(['brass',brass,ring]);
  if(view<100)bad.push('view covered');
  if([0,cols-1,(rows-1)*cols].some(i=>BG[i]!==C(GRAY,0)||CH[i]!==' '))bad.push('corners not black');
  if(!Array.from({length:rows},(_,r)=>CH.slice(r*cols,r*cols+cols).join('')).some(l=>l.includes('6x   Q: lower telescope')))bad.push('no caption');
  fx.telescope=false;return bad.slice(0,10);
 });
 assert.deepEqual(r,[]);
}));

test('caught landings: thirty degrees scrubs speed for half points, sideways bails, reverse alignment rides switch',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  // Isolate scoring from takeoff history on a flat road; tricks are caught before touchdown.
  mode='walk';room=null;[px,py]=citySourcePoint(41.5,73.5);body.z=body.vz=body.impactV=0;SK.airPose=null;SKB.pitch=SKB.roll=0;SKB.fakie=false;
  const land=(v,turn,trick='kickflip',caughtAt=.7)=>{SKB.pitch=SKB.roll=0;SK.bail=0;SK.combo=null;SK.stance=1;SK.v=v;SK.dir=0;a=turn;SK.spin=0;SK.popT=T-.5;
   body.trick={name:trick,flip:1,turn:0,t:1,air:1,caughtAt};skateLand();body.trick=null;
   const out={bail:SK.bail>0,msg:msgText,v:SK.v,dir:SK.dir,a,stance:SK.stance};SK.bail=0;return out;};
  const clean=land(.3,0),slow=land(.3,Math.PI/6),fast=land(.7,Math.PI/2),still=land(.05,Math.PI/6),back=land(.3,Math.PI*.95),late=land(.3,0,'kickflip',.99);
  const pts=s=>+(s.msg.match(/(\d+)$/)||[])[1];
  return {clean,slow,fast,still,back,late,half:pts(slow)/pts(clean)};
 });
 assert.ok(!r.clean.bail&&/^KICKFLIP!/.test(r.clean.msg),'aligned caught landing is clean');
 assert.ok(r.late.bail,'catching just before touchdown must bail');
 assert.ok(!r.slow.bail&&/^SLOPPY KICKFLIP!/.test(r.slow.msg),JSON.stringify(r.slow));
 assert.ok(Math.abs(r.half-.5)<.05,'half points: '+r.half);
 assert.ok(Math.abs(r.slow.v-.21)<1e-9&&Math.abs(r.slow.dir-r.slow.a)<1e-9,'scrubs speed, rolls the way the board points: '+JSON.stringify(r.slow));
 assert.ok(r.back.stance===-1&&!r.back.bail,'reverse alignment: rides away switch');
 assert.ok(r.fast.bail&&/^BAIL!/.test(r.fast.msg),'fast: still a bail');
 assert.ok(!r.still.bail&&/^SLOPPY KICKFLIP!/.test(r.still.msg)&&r.still.v===.05,'barely moving: no bail, no speed lost, scored on its own (sloppy)');
}));

test('combos need you moving: a trick landed standing still scores alone, stopping or waiting too long banks the combo, and a bar shows the time left',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  mode='walk';room=null;clearInventory();carryItem({id:'skateboard',uses:0});fx.skating=true;[px,py]=citySourcePoint(41.5,73.5);body.z=body.vz=body.impactV=0;SK.airPose=null;SKB.pitch=SKB.roll=0;SKB.fakie=false;SK.lastT=T;
  const land=(v,trick)=>{SK.bail=0;SK.v=v;SK.dir=a;SK.spin=0;SK.popT=T-.4;body.trick={name:trick,flip:1,turn:0,t:1,air:1,caughtAt:.7};skateLand();body.trick=null;};
  const out={};
  SK.combo=null;SK.score=0;land(.05,'kickflip');out.standing={score:SK.score,combo:!!SK.combo,msg:msgText};
  SK.score=0;land(.5,'kickflip');T+=.5;land(.5,'heelflip');out.moving={names:SK.combo?.names.length,score:SK.score,msg:msgText};
  out.bar=comboLeft();T+=SK_COMBO_GAP*.5;out.half=comboLeft();
  T+=SK_COMBO_GAP;SK.lastT=T;stepSkate(0);out.timedOut={combo:!!SK.combo,score:SK.score};
  SK.score=0;land(.5,'kickflip');land(.5,'heelflip');SK.v=.05;SK.lastT=T;stepSkate(0);out.stopped={combo:!!SK.combo,score:SK.score};
  SK.score=0;land(.5,'kickflip');land(.05,'heelflip');out.standAfter={combo:!!SK.combo,score:SK.score};
  // the bar is drawn under the trick
  land(.5,'kickflip');say('KICKFLIP!  100',2);const ft=g.fillText,bars=[];g.fillText=function(t,...z){if(/^\[[#-]+\]$/.test(t))bars.push(t);return ft.call(this,t,...z);};try{hud();}finally{g.fillText=ft;}out.drawn=bars.length;out.barText=bars[0]; // (the bar as text: [####----])
  fx.skating=false;return out;
 });
 assert.ok(r.standing.score>0&&!r.standing.combo,'standing: scored, no combo '+JSON.stringify(r.standing));
 assert.equal(r.moving.names,2);assert.equal(r.moving.score,0,'moving: into a combo, not scored yet');
 assert.ok(r.bar===1&&Math.abs(r.half-.5)<.01,'the bar empties over the gap: '+r.bar+' '+r.half);
 assert.ok(!r.timedOut.combo&&r.timedOut.score>0,'too long: banked');
 assert.ok(!r.stopped.combo&&r.stopped.score>0,'rolled to a stop: banked');
 assert.ok(!r.standAfter.combo&&r.standAfter.score>0,'landing one standing ends the combo and scores both');
 assert.equal(r.drawn,1,'one timer bar');
}));
