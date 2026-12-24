'use strict';
// The izakaya, sushi bar, jade shop, casino, yakitori counter and karaoke bar: moody, but light enough to see what's in
// them, and still properly dark with the lights switched off.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
test('the dim rooms can be seen in, karaoke stays the dimmest, and the switch still makes them dark',async()=>{
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});
 await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 const r=await p.evaluate(()=>{
  Math.random=()=>.99;settings.detail='low';resize();tod=13;weather='clear';env(0);const out={};
  // the middling brightness level (0-15) of the walls, floor and things in view, below the ceiling
  const level=()=>{render(0);render(0);const l=[];for(let i=Math.floor(rows*.4)*cols;i<cols*rows;i++)if(BG[i]!==NONE)l.push(BG[i]&15);return l.reduce((a,b)=>a+b,0)/l.length;};
  for(const kind of ['izakaya','sushibar','jade','casino','yakitori','karaoke']){
   const g=ROOM_DEFS[kind].grid,W=g[0].length,H=g.length;
   enterRoom(kind,{word:kind.toUpperCase(),neon:RED,kind:0,name:kind,cell:[20,33],ret:[20.3,33.4,1.57]},[W/2,H-1.7,-1.57]);people.length=0;
   px=W*.62;py=H*.62;a=3.5;pitch=0;const on=level();setRoomLights(false);T+=1;const off=roomLightsOn(room)?99:level();setRoomLights(true);T+=1;out[kind]={on,off};
  }
  return out;
 });
 await p.close();assert.deepEqual(errors,[]);
 // (before: 1.1 to 2 in all six)
 for(const [kind,{on,off}] of Object.entries(r)){
  if(kind==='karaoke')assert.ok(on>1.6,`karaoke is too dark: ${on}`);else{assert.ok(on>2.8,`${kind} is too dark: ${on}`);assert.ok(on>r.karaoke.on,`${kind} is dimmer than karaoke`);}
  assert.ok(off<on*.7,`${kind} with its lights off: ${off}, on: ${on}`);
 }
});
