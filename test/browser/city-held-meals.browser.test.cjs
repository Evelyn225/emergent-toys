'use strict';
// Everything you can cook has a picture of its own (city/held-meals.js): not one bowl with something different in it.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function fixture(run){const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));try{
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});
 await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{T=10;window.pic=(id,f=1,q='fine',of='trout')=>{const [art,col]=DENSE[id]({id,q,of},f);return art.map((l,r)=>[...l].map((ch,c)=>ch===' '?0:col(ch,r,c)+1));};
  window.shape=p=>p.map(l=>l.map(v=>v?'#':' ').join('').trimEnd()).join('\n');window.count=p=>p.flat().filter(Boolean).length;});
 await run(p);assert.deepEqual(errors,[]);
}finally{await p.close();}}

test('every recipe has its own picture and its own outline, and it goes as you eat it',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const bad=[],seen=new Map();
  for(const {id} of RECIPES){
   if(!MEALS[id]){bad.push([id,'no picture']);continue;}
   const full=pic(id),s=shape(full);if(seen.has(s))bad.push([id,'same outline as',seen.get(s)]);seen.set(s,id);
   for(const l of full)if(l[0]||l.at(-1)){bad.push([id,'runs off its picture']);break;}
   for(const q of ['fine','perfect','burnt'])for(const f of [1,.5,.1])if(count(pic(id,f,q))<15)bad.push([id,q,f,'next to nothing left']);
   const levels=k=>new Set(pic(id,1,k).flat().filter(Boolean)).size;if(levels('burnt')<4)bad.push([id,'burnt to one lump']);
   const changed=(a,b)=>a.flat().filter((v,i)=>v!==b.flat()[i]).length;
   if(changed(pic(id,1),pic(id,.75))<2||changed(pic(id,.75),pic(id,.25))<6)bad.push([id,'does not go']);
   if(changed(pic(id,1),pic(id,1,'burnt'))<30)bad.push([id,'burnt looks fine']);
  }
  return {bad:bad.slice(0,15),n:seen.size,of:RECIPES.length};
 });assert.deepEqual(r.bad,[]);assert.equal(r.n,r.of);
}));

test('a fish dish is the fish that went in it, and leaves its bones',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const bad=[];
  for(const id of ['panfish','grilledfish','fishstick']){
   const shapes=['trout','flounder','conger','tuna'].map(of=>shape(pic(id,1,'fine',of)));if(new Set(shapes).size!==4)bad.push([id,'all one fish']);
   for(const of of ['lobster','octopus','crab',undefined])if(count(pic(id,1,'fine',of))<40)bad.push([id,of,'nothing there']);
   const bone=f=>pic(id,f,'fine','carp').flat().filter(v=>v===C(WHITE,14)+1||v===C(WHITE,11)+1).length;
   if(id==='fishstick'&&!(bone(.34)>bone(1)+3))bad.push([id,'no bones',bone(1),bone(.34)]);
  }
  return bad;
 });assert.deepEqual(r,[]);
}));
