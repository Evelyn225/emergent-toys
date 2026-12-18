'use strict';
// What feet and wheels leave on the ground (ground-marks.js): prints and tyre tracks in settled snow, filled in by
// fresh snow and gone when it melts; puddles ringed by the rain, splashing under feet and wheels.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser,page,errors=[];
test.before(async()=>{browser=await chromium.launch();page=await browser.newPage({viewport:{width:960,height:640}});page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{requestAnimationFrame=()=>0;});await page.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);});
test.after(async()=>{assert.deepEqual(errors,[]);await browser?.close();});

test('snow: walking leaves prints either side of your line; a car two tyre tracks; they show, fill in with new snow, and melt away',async()=>{
  const r=await page.evaluate(()=>{
    paused=false;mode='walk';room=me=freecam=null;weather='snow';rain=wet=snow=storm=0;snowCover=1;tod=12;T=500;env(0);
    // a quiet side street with snow lying all along it, away from the worn lanes
    const q=people.find(q=>ROAD[idx(q.x,q.y)]===2&&[0,.4,.8,1.2].every(d=>snowTakesMark(q.x+d,q.y)&&snowRoadWear(mod(q.x+d,8))<.05));
    const keep=people.slice();people.length=0;cars.length=0;
    px=q.x;py=q.y;a=0;for(let k=0;k<100;k++){px+=.01;T+=.05;stepGroundMarks(.05);}
    const prints=snowMarks.filter(m=>m.kind==='print'),sides=prints.map(m=>Math.sign(m.y-q.y));
    const alternate=sides.every((s,k)=>k===0||s!==sides[k-1]),along=prints.every(m=>m.c>.99);
    const printDepth=snowMarkAt(prints[3].x,prints[3].y,.001),between=snowMarkAt(prints[3].x,q.y+(prints[3].y-q.y)*-3.5,.001);
    // a car along beside it
    const c={kind:'car',ex:q.x,ey:q.y+.3,hx:1,hy:0};cars.push(c);stepGroundMarks(.05);
    for(let k=0;k<30;k++){c.ex+=.03;T+=.03;stepGroundMarks(.03);}cars.length=0;
    const tyres=snowMarks.filter(m=>m.kind==='tyre'&&m.tread),ys=[...new Set(tyres.map(m=>m.y.toFixed(4)))].map(Number).sort((a,b)=>a-b);
    const [hl,hw]=VEHICLES.car;
    // drawn: the snow under the trail is darker than with no marks
    px=q.x+.55;py=q.y-.12;a=Math.atan2(q.y-py,q.x+.45-px);pitch=-.6;env(0);
    const lum=()=>{render(0);let s=0;for(let i=(hor+1)*cols;i<BG.length;i++)s+=BG[i]&15;return s;};
    const marked=lum(),saved=snowMarks.slice(),cells=new Map(snowMarkCells);snowMarks.length=0;snowMarkCells.clear();const plain=lum();
    snowMarks.push(...saved);for(const [k,v] of cells)snowMarkCells.set(k,v);
    // fresh snow fills them in; a thaw takes them
    const before=snowMarkAt(prints[3].x,prints[3].y,.001);snow=1;stepGroundMarks(10);snow=0;const filled=snowMarkAt(prints[3].x,prints[3].y,.001);
    snowCover=0.02;stepGroundMarks(.05);const melted=snowMarks.length;snowCover=0;people.push(...keep);
    return {prints:prints.length,alternate,along,printDepth,between,tracks:ys.length,gap:ys.length===2?ys[1]-ys[0]:0,hw,marked,plain,before,filled,melted};
  });
  assert.ok(r.prints>=15&&r.prints<=21,`a print every 55 cm over a metre (${r.prints})`);
  assert.ok(r.alternate&&r.along,'left, right, left: each pointing the way you walked');
  assert.ok(r.printDepth>.9&&r.between<.05,`deep in a print, nothing out to the side (${r.printDepth}, ${r.between})`);
  assert.equal(r.tracks,2,'two tyre tracks');
  assert.ok(Math.abs(r.gap-r.hw*1.56)<.002,`as far apart as its wheels (${r.gap} vs ${r.hw*1.56})`);
  assert.ok(r.marked<r.plain-20,`the trail shows: the snow there is darker (${r.marked} vs ${r.plain})`);
  assert.ok(r.before>.9&&r.filled<r.before*.8,`snowing again fills them in (${r.before} to ${r.filled})`);
  assert.equal(r.melted,0,'and when it melts, they go with it');
});

test('puddles: just where the ground draws them; rings when it rains, none when it stops; feet and wheels splash',async()=>{
  const r=await page.evaluate(()=>{
    paused=false;mode='walk';room=me=freecam=null;weather='rain';rain=1;wet=1;snow=snowCover=storm=0;tod=12;T=300;env(0);
    cars.length=0;
    // the puddles the ground draws are the ones puddleAt finds
    let drawn=0,agree=0,view=null;
    for(const q of people.filter(q=>ROAD[idx(q.x,q.y)]===1).slice(0,8)){
      px=q.x;py=q.y;a=1;pitch=-.45;env(0);render(0);
      let n=0;for(let i=(hor+2)*cols;i<cols*rows;i+=3){if(FL[i]!==2||!(ZB[i]<3))continue;const [x,y]=cellPoint(i);drawn++;n++;if(puddleAt(x,y))agree++;}
      if(n>100&&!view)view=[px,py];
    }
    people.length=0;
    // rings: puddle cells change from one moment to the next in the rain, and not once it's stopped
    [px,py]=view;a=1;pitch=-.45;
    const changed=()=>{T=300;env(0);render(0);const a0=Array.from(BG);T=300.2;render(0);let n=0;for(let i=0;i<BG.length;i++)if(FL[i]===2&&BG[i]!==a0[i])n++;return n;};
    const raining=changed();
    // and dry: no ring drawn anywhere (counted at the ripple itself: a puddle also mirrors signs and lights that change)
    rain=0;env(0);puddleRings.length=0;let dry=0;const realR=puddleRipple;puddleRipple=function(){const v=realR.apply(this,arguments);if(v>.2)dry++;return v;};
    try{T=300;render(0);T=300.2;render(0);}finally{puddleRipple=realR;}
    // a car through a puddle at speed: spray off its wheels; slowly, none
    let spot=null;for(let k=0;k<4000&&!spot;k++){const x=px+(k%60)*.03-.9,y=py+Math.floor(k/60)*.03-.9;if([[0,0],[.1,0],[-.1,0],[.2,0],[-.2,0],[0,.06],[0,-.06]].every(([u,v])=>puddleAt(x+u,y+v)))spot=[x,y];}
    const sprayFrom=speed=>{PARTS.length=0;puddleRings.length=0;const c={kind:'car',ex:spot[0]-.25,ey:spot[1],hx:1,hy:0};cars.length=0;cars.push(c);stepGroundMarks(.05);
      for(let k=0;k<12;k++){c.ex+=speed*.05;T+=.05;stepGroundMarks(.05);}cars.length=0;return PARTS.filter(p=>p.kind==='spray').length;};
    const fast=sprayFrom(2),slow=sprayFrom(.1);
    // walking through: a splash, and rings from your steps
    PARTS.length=0;puddleRings.length=0;mode='walk';myMark=null;px=spot[0]-.15;py=spot[1];
    for(let k=0;k<30;k++){px+=.01;T+=.05;stepGroundMarks(.05);}
    const stepSpray=PARTS.filter(p=>p.kind==='spray').length,stepRings=puddleRings.length;
    // and up in the air, then back down
    const drops=PARTS.filter(p=>p.kind==='spray'),z0=drops.map(p=>p.z),top=z0.slice();for(let k=0;k<60;k++){stepParticles(.02);drops.forEach((p,j)=>top[j]=Math.max(top[j],p.z));}
    return {drawn,agree,raining,dry,fast,slow,stepSpray,stepRings,rise:Math.max(...top.map((t,j)=>t-z0[j])),landed:drops.every(p=>!PARTS.includes(p)),surface:surfaceAt('walk',null,...spot)};
  });
  assert.ok(r.drawn>300,`puddles in view (${r.drawn} cells)`);
  assert.ok(r.agree>=r.drawn*.98,`the ground's puddles are puddleAt's (${r.agree} of ${r.drawn})`);
  assert.ok(r.raining>40,`rain rings the puddles (${r.raining} cells change)`);
  assert.equal(r.dry,0,'no rings once it stops');
  assert.ok(r.fast>=10,`a car at speed throws spray (${r.fast})`);
  assert.equal(r.slow,0,'a car crawling through does not');
  assert.ok(r.stepSpray>=4&&r.stepRings>=2,`your steps splash (${r.stepSpray} drops, ${r.stepRings} rings)`);
  assert.ok(r.rise>.015&&r.landed,`the drops go up (${r.rise.toFixed(3)}) and come down`);
  assert.equal(r.surface,'puddle','and sound like it');
});
