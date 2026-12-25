'use strict';
// The radio wheel (city/radio-wheel.js): hold B in a car, point, scroll for the volume, let go to tune.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function inCar(run){const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));try{
 await p.route(/^https?:/,r=>r.abort());
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;window.Audio=class{constructor(){this.paused=true;this.volume=1;window.__radioEl=this;}
  removeAttribute(){this.src='';}load(){}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}};});
 await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;soundOn=true;const c=cars.find(c=>!c.patrol&&!c.ev);me=c;mode='drive';c.player=true;px=c.x;py=c.y;env(0);settings.radio=-1;settings.radioVolume=1;radioTune(-1,true);
  window.point=k=>{const t=(k+1)/RADIO_WHEEL_SLOTS.length*TAU;RADIO_WHEEL.x=RADIO_WHEEL.y=0;turnBy(Math.sin(t)*90,-Math.cos(t)*90);};
  window.pixels=()=>{let n=0;const f=g.fill;g.fill=()=>n++;try{drawRadioWheel();}finally{g.fill=f;}return n;};});
 await run(p);assert.deepEqual(errors,[]);
}finally{await p.close();}}
const tap=p=>Promise.all([p.keyboard.down('KeyB'),p.keyboard.up('KeyB')]); // (sent together: press() waits for the page in between, which on a slow machine makes it a hold)
const hold=async p=>{await p.keyboard.down('KeyB');await p.evaluate(()=>{RADIO_WHEEL.t0-=1000;});};

test('a tap is still a tap when the game stutters in the middle of it',()=>inCar(async p=>{
 await p.evaluate(()=>addEventListener('keydown',()=>{const t=performance.now();while(performance.now()-t<600);},{once:true}));
 await tap(p);
 assert.deepEqual(await p.evaluate(()=>[radio.genre,radioWheelOpen()]),[0,false]);
}));

test('a tap is the next station; held, every slot on the wheel tunes its own, the middle leaves it alone',()=>inCar(async p=>{
 await tap(p);assert.equal(await p.evaluate(()=>radio.genre),0);
 assert.equal(await p.evaluate(()=>pixels()),0,'nothing drawn when it is not held');
 for(const k of [3,7,-1,5]){
  await hold(p);
  const r=await p.evaluate(k=>{const was=look,on=radio.genre;point(k);return {pick:radioWheelPick(),still:look===was,same:radio.genre===on,drawn:pixels()};},k);
  assert.deepEqual([r.pick,r.still,r.same],[k,true,true],'pointing turns neither your head nor the dial');assert.ok(r.drawn>8);
  await p.keyboard.up('KeyB');assert.deepEqual(await p.evaluate(()=>[radio.genre,settings.radio,radioWheelOpen()]),[k,k,false]);
 }
 await hold(p);await p.evaluate(()=>radioWheelOpen());await p.keyboard.up('KeyB');assert.equal(await p.evaluate(()=>radio.genre),5,'let go without pointing: no change');
 const turned=await p.evaluate(()=>{const was=look;turnBy(40,0);return look!==was;});assert.equal(turned,true,'and the mouse is your head again');
}));

test('scrolling with B held turns the car radio alone up and down, and is kept; otherwise it still changes what you hold',()=>inCar(async p=>{
 await p.evaluate(()=>{radioTune(0,true);});await p.waitForTimeout(50);
 await p.evaluate(()=>{__radioEl.onplaying();radio.liveAt-=5000;radioTick();inv.splice(0,inv.length,{id:'duck',uses:0});held=-1;});
 const loud=await p.evaluate(()=>__radioEl.volume);
 await p.keyboard.down('KeyB');await p.mouse.move(300,300);
 for(let k=0;k<4;k++)await p.mouse.wheel(0,100);
 await p.waitForFunction(()=>settings.radioVolume<=.8,null,{polling:25}); // (its usual check is by animation frame, which is off here)
 let r=await p.evaluate(()=>{radioTick();return {v:settings.radioVolume,held,master:settings.master,music:settings.music,open:radioWheelOpen(),vol:__radioEl.volume,saved:JSON.parse(localStorage.getItem(SETTINGS_KEY)).radioVolume};});
 assert.deepEqual([r.v,r.held,r.master,r.music,r.open,r.saved],[.8,-1,.8,.8,true,.8]);assert.ok(r.vol<loud,`quieter (${r.vol} < ${loud})`);
 // by how far you scroll, however the browser cuts it up
 const steps=await p.evaluate(()=>[[100],[400],[100,200,100],Array(50).fill(4),[-100],[3,3,3]].map(ds=>{settings.radioVolume=.5;RADIO_WHEEL.scrolled=-1e9;ds.forEach((deltaY,k)=>radioWheelScrolled({deltaY,deltaMode:Math.abs(deltaY)===3?1:0},1000+k*10));return Math.round((.5-settings.radioVolume)*20);}));
 assert.deepEqual(steps,[1,4,4,2,-1,3],'notches, run together or in tiny pieces');
 r=await p.evaluate(()=>{for(let k=0;k<40;k++)radioWheelScroll(-1);radioTick();const off=__radioEl.volume;for(let k=0;k<40;k++)radioWheelScroll(1);return [off,settings.radioVolume];});assert.deepEqual(r,[0,1],'stops at silent and full');
 await p.keyboard.up('KeyB');assert.equal(await p.evaluate(()=>radio.genre),0,'only the volume changed');
 assert.equal(await p.evaluate(()=>radioWheelScroll(-1)),false);
}));

test('paused, or out of the car with B still down, it goes and changes nothing; a controller can do all of it',()=>inCar(async p=>{
 for(const how of ['paused=true','mode="walk"']){
  await hold(p);await p.evaluate(how=>{point(4);(0,eval)(how);},how);await p.keyboard.up('KeyB');
  assert.deepEqual(await p.evaluate(()=>{const r=[radio.genre,radioWheelOpen()];paused=false;mode='drive';return r;}),[-1,false],how);
 }
 const r=await p.evaluate(()=>{
  const pad={index:0,id:'Standard test controller',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0}))};
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
  const tick=()=>controllerTick(1/60);tick();
  pad.buttons[13].value=1;tick();RADIO_WHEEL.t0-=1000;const was=look;pad.axes[2]=1;tick();
  pad.buttons[4].value=1;tick();pad.buttons[4].value=0;tick();
  const out={pick:radioWheelPick(),still:look===was,volume:settings.radioVolume,horn:!!K.KeyH};
  pad.buttons[13].value=0;pad.axes[2]=0;tick();return {...out,genre:radio.genre,open:radioWheelOpen()};
 });
 assert.deepEqual(r,{pick:1,still:true,volume:.95,horn:false,genre:1,open:false});
}));

test('the boombox in your hand has the same wheel: its tapes, the radio, off, and the volume',()=>inCar(async p=>{
 await p.evaluate(()=>{me.player=false;me=null;mode='walk';clearInventory();carryItem({id:'boombox'});held=0;fx.boombox=false;
  window.pointAt=slot=>{const s=radioWheelSlots(),t=s.indexOf(slot)/s.length*TAU;RADIO_WHEEL.x=RADIO_WHEEL.y=0;turnBy(Math.sin(t)*90,-Math.cos(t)*90);};});
 await tap(p);assert.equal(await p.evaluate(()=>fx.boombox&&BOOMBOX_SONGS.includes(fx.song)),true,'a tap starts it');
 const was=await p.evaluate(()=>fx.song);await tap(p);assert.equal(await p.evaluate(was=>fx.song===BOOMBOX_SONGS[(BOOMBOX_SONGS.indexOf(was)+1)%BOOMBOX_SONGS.length],was),true,'and the next tap goes on to the next');
 const slots=await p.evaluate(()=>BOOMBOX_WHEEL_SLOTS);
 assert.equal(await p.evaluate(()=>BOOMBOX_WHEEL_SLOTS.length===BOOMBOX_SONGS.length+1&&BOOMBOX_SONGS.every(s=>BOOMBOX_WHEEL_SLOTS.includes(s))),true,'every tape and station is on it');
 for(const slot of slots){
  await hold(p);const r=await p.evaluate(slot=>{pointAt(slot);return {pick:radioWheelPick(),drawn:pixels(),label:radioWheelLabel(slot)};},slot);
  assert.equal(r.pick,slot);assert.ok(r.drawn>8&&r.label);await p.keyboard.up('KeyB');
  assert.deepEqual(await p.evaluate(()=>[fx.boombox,fx.boombox?fx.song:-1]),[slot!==-1,slot]);
 }
 assert.equal(await p.evaluate(()=>radio.genre),-1,'the car radio is a separate dial');
 await hold(p);await p.evaluate(()=>{radioWheelOpen();held=-1;});assert.equal(await p.evaluate(()=>radioWheelOpen()),false,'put it away and the wheel goes');
}));
