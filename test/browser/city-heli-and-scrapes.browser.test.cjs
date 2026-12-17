'use strict';
// The police helicopter flying off once the heat's off (crime.js, chopper.js), and cars sliding along what they scrape
// instead of stopping dead (main.js drive()).
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
async function withCity(fn){
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{requestAnimationFrame=()=>0;});
    await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
    await p.evaluate(()=>{paused=false;let clock=performance.now();window.frames_=n=>{for(let i=0;i<n;i++){clock+=1000/60;loop(clock);}};});
    await fn(p);assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}

test('called off, the helicopter puts its light out and flies away from you, climbing, in sight until it is well gone',()=>withCity(async p=>{
  const r=await p.evaluate(()=>{
    mode='walk';wanted.stars=5;wanted.lastX=wanted.searchX=px;wanted.searchY=wanted.lastY=py;frames_(400);
    const z0=heli.z;clearWanted();frames_(60);
    const d1=Math.hypot(rel(heli.x-px),rel(heli.y-py));frames_(300);
    const d2=Math.hypot(rel(heli.x-px),rel(heli.y-py)),late={leaving:heli.leaving,z:heli.z,d:d2};
    frames_(60*30);
    return {z0,d1,late,gone:heli===null,GONE:HELI_GONE};
  });
  assert.ok(r.late.leaving,'leaving');assert.ok(r.late.d>r.d1,'getting further away');
  assert.ok(r.late.z>r.z0+2,`climbing over the skyline (${r.z0} to ${r.late.z})`);
  assert.ok(r.late.d<r.GONE,'still about, five seconds on');assert.ok(r.gone,'and gone in the end');
}));

// a straight stretch of road with a wall along its south side
const findWall=()=>{
  for(let y=Math.floor(py)-60;y<py+60;y++)for(let x=Math.floor(px)-60;x<px+60;x++){
    let ok=true;for(let i=0;i<10&&ok;i++)ok=free(x+i+.5,y+.5)&&free(x+i+.5,y-.5)&&!free(x+i+.5,y+1.5);
    if(ok)return [x,y];}
  return null;
};
function driveInto(heading){
  const spot=findWall();if(!spot)throw new Error('no wall to drive at');
  const c=cars.find(c=>!c.patrol&&!c.ev);me=c;mode='drive';c.player=true;c.wrecked=false;
  for(const o of cars)if(o!==c&&Math.hypot(rel(o.x-spot[0]),rel(o.y-spot[1]))<15){o.x=mod(o.x+40,N);o.ex=o.x;}
  c.x=spot[0]+.5;c.y=spot[1]+.3;a=heading;c.travelA=a;c.ex=c.x;c.ey=c.y;c.hx=Math.cos(a);c.hy=Math.sin(a);px=c.x;py=c.y;c.v=2;
  const hp=c.dmg||0;K.KeyW=1;const out={wall:spot[1]+1};
  for(let i=0;i<150;i++){frames_(1);if(!carBodyClear(c.x,c.y,c.hx,c.hy))out.inside=true;}
  K.KeyW=0;return {...out,v:c.v,a,x:c.x-spot[0],dmg0:hp,dmg:c.dmg||0};
}
test('a car scraping along a wall slides along it, turned parallel, without losing its speed or being wrecked',()=>withCity(async p=>{
  await p.addScriptTag({content:`window.findWall=${findWall};window.driveInto=${driveInto};`});
  const r=await p.evaluate(()=>driveInto(.26));
  assert.ok(!r.inside,'never inside the wall');
  assert.ok(r.v>1.5,`kept going (${r.v})`);assert.ok(r.x>4,`got along the street (${r.x})`);
  assert.ok(Math.abs(r.a)<.15,`swung round parallel to the wall (${r.a})`);
  assert.ok(r.dmg<=r.dmg0+2,`a scrape, not a smash (damage ${r.dmg0} to ${r.dmg})`);
}));
test('straight into a wall still stops you, and never lets you through',()=>withCity(async p=>{
  await p.addScriptTag({content:`window.findWall=${findWall};window.driveInto=${driveInto};`});
  const r=await p.evaluate(()=>{K.KeyW=0;const o=driveInto(Math.PI/2);return o;});
  assert.ok(!r.inside,'never through it');assert.ok(Math.abs(r.x-.5)<.3,'no sliding off sideways');
}));
