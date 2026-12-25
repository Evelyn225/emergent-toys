'use strict';
// Parcels outside apartment doors (city/packages.js): G takes one, once, and what's in it goes in your bag.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function floor(run){const p=await browser.newPage({viewport:{width:1100,height:700}}),errs=[];p.on('pageerror',e=>errs.push(e.message));try{
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;me=freecam=null;T=20;tod=13;env(0);clearWanted();clearInventory();reports.length=0;
  window.up=(day=dayNum)=>{dayNum=day;const lobby={kind:'apts',cell:[100,100],ret:[100,100,0],def:ROOM_DEFS.apts};for(let f=1;f<40;f++){enterRoom('landing_apts',{word:'APTS',ret:[100,100,0],cell:[100,100],lobby,floorNo:f},ROOM_DEFS.landing_apts.entry);if(room.parcels.size)return f;}return 0;};
  window.beside=()=>{const D=room.plan.doors.find(D=>room.parcels.has(D.n)),[x,y]=parcelSpot(D);px=x+D.side*-.7;py=y;a=D.side<0?Math.PI:0;pitch=-.5;render(0);return D;};});
 await run(p);assert.deepEqual(errs,[]);}finally{await p.close();}}

test('G takes the parcel: its box goes, something from it is in your bag, and it stays gone for days',()=>floor(async p=>{
 const r=await p.evaluate(()=>{const f=up(),D=beside(),out={found:f>0,prompt:promptText(),boxes:room.props.filter(q=>q.parcel===D.n).length},P=room.plan;
  const rnd=Math.random;Math.random=()=>.5;onkeydown({code:'KeyG',preventDefault(){}});Math.random=rnd;
  out.bag=inv.length;out.after=[room.props.filter(q=>q.parcel===D.n).length,/G: take the parcel/.test(promptText()),reports.length];
  out.again=parcelAt(P,D);loadGame();out.saved=parcelAt(P,D);out.later=parcelAt({...P},{...D,left:'parcel'},dayNum+PARCEL.days);return out;});
 assert.match(r.prompt,/G: take the parcel/);delete r.prompt;
 assert.deepEqual(r,{found:true,boxes:1,bag:1,after:[0,false,0],again:false,saved:false,later:true});
}));

test('seen at it, somebody rings the police; with a full bag it stays where it is; every item it can hold is real',()=>floor(async p=>{
 const r=await p.evaluate(()=>{up();beside();const out={};takeParcel(.5,0);out.call=reports.map(r=>r.kind);
  up(dayNum+4);beside();while(inv.length<INV_SIZE)inv.push({id:'apple',uses:0});const n=room.parcels.size;takeParcel();out.full=room.parcels.size===n&&inv.length===INV_SIZE;
  out.pool=Object.values(PARCEL_POOL).flat().filter(id=>!ITEMS[id]);out.items=new Set(Array.from({length:300},(_,k)=>parcelItem(k/300))).size;
  out.hotel=parcelAt({kind:'hotel',site:1,floor:2},{n:0,left:''});return out;});
 assert.deepEqual({...r,items:r.items>15},{call:['parcel'],full:true,pool:[],items:true,hotel:false});
}));
