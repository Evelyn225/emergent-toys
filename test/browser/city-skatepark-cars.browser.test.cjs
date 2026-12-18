'use strict';
// A car is stopped by the skatepark's ramps (the funbox, the kicker, the quarter pipes), head on or side on; you still
// roll up them on foot or on a board.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser,page,errors=[];
test.before(async()=>{browser=await chromium.launch();page=await browser.newPage({viewport:{width:1170,height:800}});page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{requestAnimationFrame=()=>0;});await page.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);});
test.after(async()=>{assert.deepEqual(errors,[]);await browser?.close();});

test('driving into a skatepark ramp stops the car at it, from the end or the side',async()=>{
  const r=await page.evaluate(()=>{
    paused=true;clearWanted();cars.length=people.length=footCops.length=0;mode='drive';
    const ramps={funbox:SKATE_FEATURES.find(o=>o.ramp==='funbox'),kicker:SKATE_FEATURES.find(o=>o.ramp==='kicker'),quarter:SKATE_FEATURES.find(o=>o.ramp==='profile'&&!o.bowl)};
    const run=(o,along)=>{ // drive at it along its length (from -u) or across it (from -v)
      const ax=along?o.c:-o.s,ay=along?o.s:o.c,reach=along?o.hl:o.hw,back=reach+.36;
      for(const key of Object.keys(K))K[key]=false;
      cars.length=0;me=addCar({type:'car',x:o.x-ax*back,y:o.y-ay*back,hx:ax,hy:ay,player:true,v:1.2,travelA:Math.atan2(ay,ax)});
      px=me.x;py=me.y;a=Math.atan2(ay,ax);camYaw=look=pitch=0;K.KeyW=true;
      let deepest=-Infinity;
      for(let k=0;k<80;k++){drive(.02);const front=(me.x-o.x)*ax+(me.y-o.y)*ay+.24;deepest=Math.max(deepest,front+reach);} // (how far the bumper got past the ramp's near edge)
      K.KeyW=false;const v=me.v;cars.length=0;me=null;return {deepest:+deepest.toFixed(3),v:+v.toFixed(2)};
    };
    const out={};for(const [k,o] of Object.entries(ramps))if(o)out[k]={end:run(o,true),side:run(o,false)};
    mode='walk';const funbox=ramps.funbox,walkUp=!solidAt(funbox.x-funbox.c*(funbox.hl-.05),funbox.y-funbox.s*(funbox.hl-.05),.03,0);
    return {found:Object.keys(out),out,walkUp};
  });
  assert.deepEqual(r.found,['funbox','kicker','quarter'],'the park has each kind of ramp');
  for(const [k,{end,side}] of Object.entries(r.out)){
    assert.ok(end.deepest<.05,`${k}, head on: stopped at it (bumper ${end.deepest} past its edge)`);
    assert.ok(side.deepest<.05,`${k}, side on: stopped at it (bumper ${side.deepest} past its edge)`);
  }
  assert.ok(r.walkUp,'on foot you still walk up onto the funbox');
});
