'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('wet and snowy driving adds mild slip and braking distance, keeps parking easy, and regains grip', async () => {
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname,'../../ascii-city.html')).href);
    await page.waitForFunction(()=>typeof drive==='function'&&Number.isFinite(eye));
    const results=await page.evaluate(()=>{
      // Keep the isolated driving patch on the relocated city's dry land.
      const [roadX,roadY]=citySourcePoint(41,73);
      if(isWater(roadX,roadY))throw new Error('Driving fixture must start on dry land');
      paused=true;clearWanted();cars.length=people.length=footCops.length=0;mode='drive';
      settings.driveAssist=1; // (tuned with the aids on, the old default)
      for(let y=roadY-5;y<roadY+9;y++)for(let x=roadX-5;x<roadX+11;x++)map[idx(x,y)]=0;
      lampsB.forEach(b=>b.length=0);solidsB.forEach(b=>b.length=0);
      function reset(surface,speed=2){
        for(const key of Object.keys(K))K[key]=false;
        wet=surface==='rain'?1:0;rain=wet;snowCover=surface==='snow'?1:0;snow=0;
        cars.length=0;me=addCar({type:'car',x:roadX,y:roadY,hx:1,hy:0,player:true,v:speed,travelA:0});
        px=me.x;py=me.y;a=camYaw=look=pitch=0;
      }
      return ['dry','rain','snow'].map(surface=>{
        reset(surface);K.KeyD=true;
        for(let k=0;k<12;k++)drive(.05);
        const slip=Math.abs(a-me.travelA),speed=me.v,turned=Math.abs(me.travelA);
        K.KeyD=false;for(let k=0;k<20;k++)drive(.05);
        const recovery=Math.abs(a-me.travelA);
        reset(surface);K.KeyS=true;let distance=0;
        for(let k=0;k<100 && me.v>.01;k++){const before=me.x;drive(.02);distance+=Math.abs(rel(me.x-before));}
        const stopped=me.v<=.01;
        reset(surface,.4);K.KeyD=true;for(let k=0;k<5;k++)drive(.05);
        // (at a crawl the car rolls where its wheels point: its middle moves at the turn's geometric angle to the
        // heading, atan(rear axle's distance / wheelbase x tan steer), never sliding: vehicle-physics.js)
        const G=carGeometry(me,vehicleStats(me),1),parkingSlip=Math.abs(a-me.travelA)-Math.abs(Math.atan(G.lr/G.L*Math.tan(me.steerA))),parkingSlide=me.slide;
        reset(surface);wet=rain=snowCover=0;K.KeyD=true;
        for(let k=0;k<12;k++)drive(.05);
        const driedSlip=Math.abs(a-me.travelA);
        return {surface,slip,turned,speed,recovery,distance,stopped,parkingSlip,parkingSlide,driedSlip};
      });
    });
    const [dry,rain,snow]=results;
    // (the same hard turn: it runs a little wider in the wet and wider again on snow, the front washing out, not the tail)
    assert.ok(dry.turned>rain.turned && rain.turned>snow.turned,JSON.stringify(results));
    assert.ok(rain.turned>dry.turned*.8 && snow.turned>dry.turned*.7,'mildly: it still goes most of the way round: '+JSON.stringify(results.map(r=>r.turned)));
    assert.ok(results.every(r=>r.slip<.12),'and the tail stays in: under about 7 degrees of slide');
    assert.ok(dry.distance<rain.distance && rain.distance<snow.distance && snow.distance/dry.distance<1.3,JSON.stringify(results));
    for(const r of results){
      assert.ok(r.speed>1 && r.stopped && Math.abs(r.parkingSlip)<.05 && r.parkingSlide===0 && r.recovery<.001,JSON.stringify(r));
      assert.ok(Math.abs(r.driedSlip-dry.slip)<1e-9,'dry roads immediately regain normal handling');
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
});

test('weather-assisted slides still collide with walls at the full rotated footprint', async () => {
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage();
    await page.goto(pathToFileURL(path.join(__dirname,'../../ascii-city.html')).href);
    await page.waitForFunction(()=>typeof drive==='function'&&Number.isFinite(eye));
    const result=await page.evaluate(()=>{
      // Keep the isolated driving patch on the relocated city's dry land.
      const [roadX,roadY]=citySourcePoint(41,73);
      if(isWater(roadX,roadY))throw new Error('Driving fixture must start on dry land');
      paused=true;mode='drive';cars.length=people.length=footCops.length=0;
      for(let y=roadY-3;y<roadY+3;y++)for(let x=roadX-3;x<roadX+6;x++)map[idx(x,y)]=0;
      map[idx(roadX+1,roadY-1)]=3;
      return ['rain','snow'].map(surface=>{
        wet=rain=surface==='rain'?1:0;snowCover=surface==='snow'?1:0;
        const c=addCar({type:'car',x:roadX+1.4,y:roadY+.245,hx:0,hy:1,player:true,v:2});
        me=c;a=Math.PI/2;px=c.x;py=c.y;c.travelA=-Math.PI/2;
        // the wall takes the speed going into it (a little comes back as a bounce): never into the wall, never through it
        K.Space=K.KeyD=true;drive(.05);K.Space=K.KeyD=false;
        const safe=Math.abs(c.v)<.5&&c.y>=roadY+.245&&carBodyClear(c.x,c.y,c.hx,c.hy);
        cars.length=0;return safe;
      });
    });
    assert.deepEqual(result,[true,true]);
  } finally {await browser.close();}
});
