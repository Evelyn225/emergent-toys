'use strict';
// The Texture distance setting: brick, paving and grass keep their pattern further out, growing so it's never finer than the cells.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const open=async()=>{
 const browser=await chromium.launch(),p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 return{browser,p,errors};
};
test('the slider goes from 1x to 8x and stays set',async()=>{
 const{browser,p,errors}=await open();try{
  const r=await p.evaluate(()=>{
   const out={start:texReach(),odd:[-4,9,NaN,undefined,'2'].map(v=>{settings.texDist=v;return texReach();})};settings.texDist=0;
   buildPause();const show=()=>document.querySelector('[data-show="texDist"]').textContent,input=document.querySelector('[data-set="texDist"]');
   out.shown=[0,1,2,3].map(v=>{input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));return show();});return out;});
  assert.deepEqual(r,{start:1,odd:[1,8,1,1,4],shown:['1x','2x','4x','8x']});
  await p.reload();assert.equal(await p.evaluate(()=>texReach()),8);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
test('brick keeps its courses further off, never finer than the cells, and up close and past its reach it is as it was',async()=>{
 const{browser,p,errors}=await open();try{
  const r=await p.evaluate(()=>{
   // up the wall a cell at a time, at a cell's footprint fp: the shades, and how many cells from one course's mortar to the next
   const wall=(t,fp)=>{settings.texDist=t;const out=[];for(let k=0;k<240;k++){BG[0]=0;brickFace(0,.004+k*fp*.01,(k+.37)*fp,BRICK,10,fp,3);out.push(BG[0]);}return out;};
   const gaps=c=>{const top=Math.max(...c),at=c.flatMap((v,k)=>v===top&&c[k-1]!==top?[k]:[]);return at.slice(1).map((v,k)=>v-at[k]);};
   const same=fp=>wall(0,fp).join()===wall(3,fp).join(),mean=c=>c.reduce((s,v)=>s+(v&15),0)/c.length;
   return{near:same(.0015),past:same(.05),gaps:[.004,.009,.018].map(fp=>{const g=gaps(wall(3,fp));return[g.length,Math.min(...g)];}),
    hue:new Set(wall(3,.009).map(v=>v>>4)).size,tone:Math.abs(mean(wall(3,.009))-mean(wall(0,.009))),reach:[0,1,2,3].map(t=>[.004,.009,.018,.05].filter(fp=>wall(t,fp).join()!==wall(0,fp).join()).length)};});
  assert.ok(r.near&&r.past,JSON.stringify(r));
  for(const[n,least]of r.gaps)assert.ok(n>20&&least>=3,JSON.stringify(r.gaps));
  assert.equal(r.hue,1,'the wall keeps its colour');assert.ok(r.tone<1.2,`${r.tone}`);
  assert.deepEqual(r.reach,[0,1,2,3],'each step reaches further');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
test('the grass across a park shows its grain, in any season',async()=>{
 const{browser,p,errors}=await open();try{
  const r=await p.evaluate(()=>{
   devFree();settings.detail='ultra';applySettings();resize();paused=false;mode='walk';room=me=null;weather='clear';fogAmt=rain=snow=wet=snowCover=0;tod=13;cars.length=people.length=0;px=89.5;py=118.5;a=3.4;pitch=-.03;
   const shot=(t,day)=>{settings.texDist=t;dayNum=day;env(0);render(0);return BG.slice();};
   const edges=(g,near,far)=>{let n=0,m=0;for(let i=0;i<g.length-1;i++)if(FL[i]===1&&g[i]>>4===g[i+1]>>4&&(g[i]>>4===GREEN||g[i]>>4===YEL)&&ZB[i]>=near&&ZB[i]<far){m++;if(g[i]!==g[i+1])n++;}return[m,n/m];};
   shot(0,3);groundFoot(px+4,py);const along=[FOOT.x,FOOT.y];groundFoot(px,py+4);const across=[FOOT.x,FOOT.y];
   return{far:[3,30,60].map(day=>[edges(shot(0,day),.8,2.5),edges(shot(3,day),.8,2.5)]),along,across};});
  for(const[was,now]of r.far)assert.ok(was[0]>1000&&now[1]>was[1]*1.6&&now[1]-was[1]>.02,JSON.stringify(r.far));
  assert.ok(r.along[0]>r.along[1]*5&&r.across[1]>r.across[0]*5,'a row takes in far more ground than a column');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
