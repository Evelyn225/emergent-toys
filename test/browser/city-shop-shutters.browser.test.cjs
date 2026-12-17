'use strict';
// Shop shutters roll down at closing time and back up at opening (shop-shutters.js shutterDrop), over a few real
// seconds, rather than popping in: part of the way down, the window shows under the curtain's foot.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
test('a shop shutter slides down at closing time and up at opening, the window showing under it on the way',async()=>{
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{requestAnimationFrame=()=>0;});
    await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
    const r=await p.evaluate(()=>{
      paused=false;mode='walk';room=me=null;tod=12;env(0);render(0);
      const sh=doors.find(d=>d.use==='shop'&&d.sh.kind===SHOP_LIT&&d.sh.hours&&d.sh.hours[1]-d.sh.hours[0]<24).sh,[o,c]=sh.hours;
      const at=t=>(tod=((t%24)+24)%24,shutterDrop(sh));
      const drops={before:at(c-.01),start:at(c+.01),mid:at(c+SHUTTER_ROLL/2),late:at(c+SHUTTER_ROLL*.9),down:at(c+1),
        opening:at(o+SHUTTER_ROLL/2),up:at(o+SHUTTER_ROLL+.01)};
      let prev=-1,monotonic=true;for(let k=0;k<=20;k++){const v=at(c+k/20*SHUTTER_ROLL);if(v<prev)monotonic=false;prev=v;}
      // drawn: half down, the foot of the opening is the window (false), its head the curtain; all the way down, all curtain
      const draws=z=>shopShutter(0,.5,z,0,1,0,.3,sh,10,5,0);
      at(c+SHUTTER_ROLL/2);const half={low:draws(.05),high:draws(.24)};
      at(c+1);const shut={low:draws(.05),high:draws(.24)};
      at(c-.01);const lit=shopLit(sh);at(c+SHUTTER_ROLL/2);const litMid=shopLit(sh);at(c+1);const litShut=shopLit(sh);
      return {drops,monotonic,half,shut,lit,litMid,litShut,real:shutterDrop({kind:SHOP_SHUT,word:'X'}),apts:shutterDrop({kind:SHOP_APTS,word:'X'})};
    });
    const d=r.drops;
    assert.equal(d.before,0);assert.ok(d.start>0&&d.start<.1,`just shut: barely started (${d.start})`);
    assert.ok(Math.abs(d.mid-.5)<.05,`halfway (${d.mid})`);assert.ok(d.late>.9&&d.late<1,`nearly down (${d.late})`);assert.equal(d.down,1);
    assert.ok(Math.abs(d.opening-.5)<.05,`rolling up at opening (${d.opening})`);assert.equal(d.up,0);
    assert.ok(r.monotonic,'it only ever goes down while it closes');
    assert.deepEqual(r.half,{low:false,high:true},'half down: window below, shutter above');
    assert.deepEqual(r.shut,{low:true,high:true});
    assert.deepEqual([r.lit,r.litMid,r.litShut],[true,true,false],'lit behind it until it is all the way down');
    assert.equal(r.real,1,'a shop shut for good stays shuttered');assert.equal(r.apts,0);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});
