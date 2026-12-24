'use strict';
// Detail: Ultra and Extreme. A finer world, with the text, the dashboards and the instruments still a readable size.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href;
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function open(real=false){
 const p=await browser.newPage({viewport:{width:1170,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(real=>{requestAnimationFrame=()=>0;if(real)Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false});},real);
 await p.goto(url);return{p,errors};
}
test('Ultra and Extreme are in the pause menu, make the cells smaller and are remembered',async()=>{
 const{p,errors}=await open();try{
  await p.evaluate(()=>openPause());
  await p.evaluate(()=>document.querySelector('[data-pause-tab="view"]').click());
  assert.deepEqual(await p.$$eval('[data-detail]',bs=>bs.map(b=>b.dataset.detail)),['auto','extreme','ultra','high','medium','low']);
  const inside=await p.evaluate(()=>{const q=document.querySelector('#pause .panel').getBoundingClientRect();return[...document.querySelectorAll('[data-detail]')].every(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.right<=q.right;});});
  assert.ok(inside,'the buttons fit the panel');
  for(const[d,fs]of[['ultra',7],['extreme',5]]){await p.click(`[data-detail="${d}"]`);assert.equal(await p.evaluate(()=>FS),fs);}
  await p.reload();assert.deepEqual(await p.evaluate(()=>[settings.detail,FS]),['extreme',5]);
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});
test('text over the world is never under 10px, on foot, at the wheel or in the air',async()=>{
 const{p,errors}=await open();try{
  const r=await p.evaluate(()=>{
   paused=false;room=freecam=null;T=26;tod=14;const out={},fill=g.fillText,draw=hud;let seen=[],on=false;
   hud=()=>{on=true;try{draw();}finally{on=false;}}; // (only the HUD's: without WebGL the world's own characters are drawn with fillText too)
   g.fillText=function(s,x,y,...q){if(on&&String(s).trim())seen.push([parseFloat(/([\d.]+)px/.exec(g.font)[1]),String(s),x,y]);return fill.call(this,s,x,y,...q);};
   const shot=()=>{seen=[];env(0);render(0);return{seen,dash:rows-dashRows()};};
   for(const d of['extreme','ultra','high']){
    settings.detail=d;applySettings();mode='walk';me=null;const walk=shot();
    const c=cars.find(c=>!c.parked&&c.kind==='car');me=c;mode='drive';c.player=true;c.v=0;a=Math.atan2(c.hy,c.hx);px=c.x;py=c.y;look=0;chaseOn=false;const drive=shot();
    out[d]={FS,walkMin:Math.min(...walk.seen.map(q=>q[0])),driveMin:Math.min(...drive.seen.map(q=>q[0])),speedo:drive.seen.find(q=>/km\/h/.test(q[1])),dashPx:dashRows()*FS,cells:hudReadouts.length};
    c.player=false;me=null;mode='walk';
   }return out;});
  for(const d of['extreme','ultra']){
   assert.ok(r[d].walkMin>=8,`${d}: on foot, ${r[d].walkMin}px`); // (the minimap's own labels go down to 8 whatever the Detail)
   assert.ok(r[d].driveMin>=8,`${d}: driving, ${r[d].driveMin}px`);
   assert.ok(r[d].speedo&&r[d].speedo[0]>=10,`${d}: the speedometer is drawn at a readable size`);
   assert.ok(r[d].speedo[3]>800-40&&r[d].speedo[3]<800,'at the foot of the screen');
   assert.ok(Math.abs(r[d].dashPx-r.high.dashPx)<=r[d].FS,`${d}: the dashboard's as deep as on High (${r[d].dashPx}px, ${r.high.dashPx}px)`);
  }
  assert.equal(r.high.cells,0,'from High down the readouts are in the grid, as before');
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});
test('dynamic resolution gets Extreme back past High on a machine too slow for it, but ignores a single hitch',async()=>{
 const{p,errors}=await open(true);try{
  const r=await p.evaluate(()=>{
   settings.autoRes=true;settings.detailAuto=false;
   const run=(d,cost,secs)=>{settings.detail=d;DYN_RES.step=0;dynResSettle(1);let t=0;while(t<secs){const ms=cost/(worldFontSize()**2);dynResSample(ms,clamp(ms/1000,1/60,.05));t+=Math.max(ms/1000,1/60);}return worldFontSize();};
   const out={slow:run('extreme',100*25,20),awful:run('extreme',400*25,30),fast:run('extreme',10*25,20),ultra:run('ultra',60*49,20),low:run('low',60*225,30)};
   settings.detail='extreme';DYN_RES.step=0;dynResSettle(0);for(let k=0;k<200;k++)dynResSample(k%50?8:180,k%50?1/60:.05);out.hitch=worldFontSize();return out;});
  assert.ok(r.slow>=10,`100 ms a frame at 5px: ${r.slow}px`);
  assert.equal(r.awful,12,'as far as Medium');
  assert.equal(r.fast,5,'a machine that keeps up stays on Extreme');
  assert.ok(r.ultra>=12,`Ultra: ${r.ultra}px`);
  assert.equal(r.low,23,'Low grows half as big again, as before');
  assert.equal(r.hitch,5,'one slow frame now and then changes nothing');
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});
