'use strict';
// The Detail distance setting carries the detailed models and textures further out (1x as built).
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
test('Detail distance scales the detail cutoffs and is in the pause menu',async()=>{
 const browser=await chromium.launch(),p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
  const r=await p.evaluate(()=>{const g={band:.1,edge:.01},at=l=>{settings.lod=l;return{near:SHOP_WINDOW.near,painted11:archFasciaPainted(g,11),groove:coveGroove(.0005,.05,.004,.02)};};
   const one=at(1),two=at(2.5),half=at(.5);settings.lod=1;buildPause?.();
   return{one,two,half,slider:!!document.querySelector('[data-set="lod"]')||document.body.innerHTML.includes('Detail distance')};});
  assert.equal(r.one.near,3.5);assert.equal(r.two.near,3.5*2.5,'shop windows open up further off');
  assert.equal(r.one.painted11,true);assert.equal(r.two.painted11,false,'the fascia board stays a model further off');
  // texture filtering: a lower setting blurs fine lines sooner; a higher one can't make them finer than a pixel (they'd only stripe)
  assert.ok(Math.abs(r.half.groove-.004/.05)<1e-9&&r.one.groove!==r.half.groove,`a lower Detail distance blurs grooves sooner (${r.half.groove}, ${r.one.groove})`);
  assert.equal(r.two.groove,r.one.groove,'a higher one never filters finer than a pixel');
  assert.ok(r.slider,'a Detail distance slider');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
test('Detail distance is 2x by default, goes up to 6x, and an old save on the old default 1x moves up',async()=>{
 const browser=await chromium.launch(),p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.addInitScript(()=>requestAnimationFrame=()=>0);const url=pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href;await p.goto(url);
  let r=await p.evaluate(()=>{const d=settings.lod;settings.lod=9;const top=lodScale();return{d,top};});
  assert.deepEqual(r,{d:2,top:6});
  await p.evaluate(()=>{localStorage.setItem(SETTINGS_KEY,JSON.stringify({v:2,lod:1,fov:80}));});await p.reload();
  assert.deepEqual(await p.evaluate(()=>[settings.lod,settings.fov]),[2,80],'the old default moves up; the rest of the save is kept');
  await p.evaluate(()=>{localStorage.setItem(SETTINGS_KEY,JSON.stringify({v:2,lod:1.4}));});await p.reload();
  assert.equal(await p.evaluate(()=>settings.lod),1.4,'a setting somebody chose is left alone');
  await p.evaluate(()=>{settings.lod=1;saveSettings();});await p.reload();
  assert.equal(await p.evaluate(()=>settings.lod),1,'and 1x chosen now stays 1x');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
test('Detail distance shows on a real street: lower blurs the paving sooner, higher never filters it finer than a pixel',async()=>{
 const browser=await chromium.launch(),p=await browser.newPage({viewport:{width:1200,height:700}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
  const r=await p.evaluate(()=>{paused=false;mode='walk';room=me=null;T=10;weather='clear';tod=13;dayNum=10;env(0);render(0);for(const q of people)q.hidden=true;cars.length=0;
   for(let k=0;k<N*N;k++){const X=k%N,Y=k/N|0;if(ROAD[k]===1&&X>100&&Y>100&&[1,2,3,4,5,6].every(j=>ROAD[idx(X,Y-j)])&&!map[k]){px=X+.25;py=Y+.5;a=-Math.PI/2;break;}}pitch=-.08;
   const shot=l=>{settings.lod=l;render(0);render(0);return Int16Array.from(BG);};
   const one=shot(1),again=shot(1),three=shot(3),half=shot(.5);let same=0,more=0,less=0;
   for(let i=0;i<one.length;i++){if(one[i]!==again[i])same++;if(three[i]!==one[i])more++;if(half[i]!==one[i])less++;}
   const fp=l=>{settings.lod=l;return homeBalconyPavingFootprint(2,.17);},ground=[fp(1),fp(3)];settings.lod=1;
   return{same,more,less,ground};});
  assert.equal(r.same,0,'the same picture at the same setting');
  assert.ok(r.less>100,'0.5x: less ('+r.less+' cells)');
  // above 1x the paving filters as at 1x (finer than a pixel only stripes): the setting carries models further instead
  assert.equal(r.ground[1],r.ground[0],'the ground never filters finer than a pixel');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
