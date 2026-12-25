'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function fixture(run){const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));try{await p.addInitScript(()=>{requestAnimationFrame=()=>0;HTMLCanvasElement.prototype.requestPointerLock=()=>Promise.resolve();});await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);await p.evaluate(()=>{paused=false;mode='walk';room=me=freecam=null;body.z=body.vz=body.crouch=0;T=26;tod=14;env(0);render(0);});await run(p);assert.deepEqual(errors,[]);}finally{await p.close();}}
test('dev teleports on foot land looking at the place from a step back, on clear ground, and every district has a spot of its own',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const close=[],blocked=[],spots=new Map(),dup=[];let walked=0;cars.length=0; // (the traffic starts somewhere else each time, and now and then right there)
  for(const [group,label,go] of devPlaces()){if(group==='Shops (nearest)'&&walked>60&&!/^(BANK|CASINO|IDEA|PAWN) /.test(label))continue;devFree();go();if(mode!=='walk'||room)continue;walked++;
   const c=Math.cos(a),s=Math.sin(a);let d=0;for(;d<.5;d+=.02)if(map[idx(Math.floor(px+c*d),Math.floor(py+s*d))]>0)break;
   if(d<.5)close.push(label+' '+d.toFixed(2));if(!free(px,py))blocked.push(label);
   if(group==='Districts'){const k=Math.round(px)+','+Math.round(py);if(spots.has(k))dup.push(label+' = '+spots.get(k));spots.set(k,label);}}
  const districts=Object.keys(DISTRICT_TITLE).filter(d=>d!=='sea'),missing=districts.filter(d=>!districtSpot(d)),wrong=districts.filter(d=>{const sp=districtSpot(d);return sp&&districtName(Math.floor(sp[0]/8),Math.floor(sp[1]/8))!==d;});
  return {walked,close,blocked,dup,missing,wrong};});
 assert.ok(r.walked>=60,JSON.stringify(r));assert.deepEqual(r.close,[]);assert.deepEqual(r.blocked,[]);assert.deepEqual(r.dup,[]);assert.deepEqual(r.missing,[]);assert.deepEqual(r.wrong,[]);
}));

test('a car standing where a dev teleport lands: you land beside it, not in it',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const stuck=[],far=[];let n=0;window.requestAnimationFrame=()=>0;
  for(const [group,label,go] of devPlaces()){if(group==='Shops (nearest)')continue;cars.length=0;devFree();go();if(mode!=='walk'||room||!ROAD[idx(Math.floor(px),Math.floor(py))])continue;
   const x=px,y=py;for(const [hx,hy] of [[1,0],[0,1]]){cars.length=0;addCar({x,y,hx,hy});devFree();go();n++;if(!free(px,py))stuck.push(label);if(Math.hypot(rel(px-x),rel(py-y))>1.7)far.push(label);}}
  // (and one just behind it, so there's no backing off from the wall)
  const near=[];let behind=0;const ahead=()=>{let d=0;for(;d<.6;d+=.02)if(map[idx(Math.floor(px+Math.cos(a)*d),Math.floor(py+Math.sin(a)*d))]>0)break;return d;};
  for(const [group,label,go] of devPlaces()){if(group==='Shops (nearest)')continue;cars.length=0;devFree();go();if(mode!=='walk'||room||ahead()>.62)continue;
   const c=Math.cos(a),s=Math.sin(a),hw=vehicleDims({})[1];cars.length=0;addCar({x:px-c*(hw-.1),y:py-s*(hw-.1),hx:-s,hy:c});devFree();go();behind++;if(!free(px,py)||ahead()<.5)near.push(label+' '+ahead().toFixed(2));}
  cars.length=0;return {n,stuck,far,behind,near};});
 assert.ok(r.n>=20&&r.behind>=5,JSON.stringify(r));assert.deepEqual(r.stuck,[]);assert.deepEqual(r.far,[]);assert.deepEqual(r.near,[]);
}));
