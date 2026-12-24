'use strict';
// The small held items (city/held-small-items.js): solid pictures you can tell apart, that still move and run down.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
test('every car has keys of its own; the small items are whole pictures, and crackers, knife and globes change',async()=>{
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});
 await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 const r=await p.evaluate(()=>{
  T=10;const bad=[],pic=it=>{const [art,col]=DENSE[it.id](it,1);return art.map((l,r)=>[...l].map((ch,c)=>ch===' '?0:col(ch,r,c)+1));};
  const sig=x=>JSON.stringify(x),count=x=>x.flat().filter(Boolean).length,seen=new Map();
  const keys=Object.keys(ITEMS).filter(id=>ITEMS[id].kind==='keys');
  for(const id of keys){const s=sig(pic({id}));if(seen.has(s))bad.push([id,'same keys as',seen.get(s)]);seen.set(s,id);if(!CAR_KEYS[id])bad.push([id,'no fob']);}
  for(const it of [{id:'pocketknife'},{id:'telescope'},{id:'firecrackers',uses:3},{id:'replicastar'},{id:'redstring'},{id:'snowglobe'},{id:'cityglobe'},...keys.map(id=>({id}))]){
   const x=pic(it);if(count(x)<50||new Set(x.flat()).size<5)bad.push([it.id,'too plain',count(x)]);
   if(x.some(l=>l[0]||l.at(-1))||x[0].some(Boolean))bad.push([it.id,'runs off its picture']);
  }
  const n=[3,2,1].map(uses=>count(pic({id:'firecrackers',uses})));if(!(n[0]>n[1]+20&&n[1]>n[2]+20))bad.push(['crackers do not go',n]);
  const knife={id:'pocketknife',uses:0};inv.splice(0,inv.length,knife);held=0;const shut=sig(pic(knife));animateHeldUse(knife);T+=.2;if(sig(pic(knife))===shut)bad.push('the knife does not open');
  T=20;const calm=pic({id:'cityglobe'});globeT=T;const shook=pic({id:'cityglobe'});if(shook.flat().filter((v,i)=>v!==calm.flat()[i]).length<10)bad.push('no snow when shaken');
  globeT=-99;weather='clear';const clear=sig(pic({id:'cityglobe'}));weather='rain';if(sig(pic({id:'cityglobe'}))===clear)bad.push('no weather in the globe');
  return {bad,keys:keys.length};
 });
 await p.close();assert.deepEqual(errors,[]);assert.deepEqual(r.bad,[]);assert.equal(r.keys,6);
});
