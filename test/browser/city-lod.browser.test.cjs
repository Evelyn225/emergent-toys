'use strict';
// How far out the detailed models carry on: fixed at 4x (it was the Detail distance slider), whatever an old save says.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
test('the detail cutoffs are at 4x, with no slider, and an old save changes nothing but keeps its other settings',async()=>{
 const browser=await chromium.launch(),p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
  const look=()=>p.evaluate(()=>{const g={band:.1,edge:.01};buildPause();
   return{near:SHOP_WINDOW.near,painted:[11,ARCH_FASCIA_VIS*4].map(d=>archFasciaPainted(g,d)),groove:coveGroove(.0005,.05,.004,.02),ground:homeBalconyPavingFootprint(2,.17),
    slider:!!document.querySelector('[data-set="lod"]')||document.body.innerHTML.includes('Detail distance'),others:['viewDist','texDist'].every(k=>document.querySelector(`[data-set="${k}"]`)),saved:'lod'in settings,fov:settings.fov};});
  const fresh=await look();
  assert.equal(fresh.near,14,'shop windows open up 140 m off');
  assert.deepEqual(fresh.painted,[false,true],'the fascia board stays a model further off');
  assert.ok(!fresh.slider&&fresh.others&&!fresh.saved,JSON.stringify(fresh));
  for(const old of[{v:2,lod:1,fov:80},{v:5,lod:.5,fov:80},{v:5,lod:6,fov:80}]){
   await p.evaluate(s=>localStorage.setItem(SETTINGS_KEY,JSON.stringify(s)),old);await p.reload();
   assert.deepEqual(await look(),{...fresh,fov:80},`a save with ${old.lod}x`);}
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
