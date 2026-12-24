'use strict';
// The world through a window (city/window-view.js): the lamp room's sea, shore and skyline and a home's street, in solid
// colour; and people, cast finer up close (city/figures.js), with solid eyes and mouths.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function game(run){
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});
 await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.waitForFunction(()=>worldReady,null,{polling:25});
 await p.evaluate(()=>{Math.random=()=>.5;}); // (not before: the world's own building would never finish)
 try{return await p.evaluate(run);}finally{await p.close();assert.deepEqual(errors,[]);}
}
test('from the lamp room: no typed marks by day, water that moves, and the city standing across it, lit up at night',async()=>{
 const r=await game(()=>{
  settings.detail='medium';resize();weather='clear';const out={typed:[],tall:0};
  const look=(ang,h,pi=0)=>{tod=h;env(0);enterRoom('lamproom',{word:'LAMP ROOM',below:{word:'LIGHTHOUSE',ret:[20,33,0]}},[3,3,0]);px=3+Math.cos(ang)*1.6;py=3+Math.sin(ang)*1.6;a=ang;pitch=pi;render(0);render(0);};
  for(const ang of [0,Math.PI/2,Math.PI,-Math.PI/2])for(const h of [13,18.3]){look(ang,h);const bad={};for(let i=0;i<cols*rows;i++)if(CH[i]&&!/[ .A-Z]/.test(CH[i]))bad[CH[i]]=(bad[CH[i]]||0)+1;if(Object.keys(bad).length)out.typed.push([ang,h,bad]);}
  look(Math.PI/2,13,-.2);const sea=BG.slice();T+=1.2;render(0);out.moved=0;for(let i=0;i<cols*rows;i++)if(BG[i]!==sea[i])out.moved++;
  const e=room.exterior,x=(e.x0+e.x1)/2,y=e.y0-.01,far=cityRay(x,y,0,-1);out.buildings=far.n;out.farthest=far.n?far.hits[far.n-1][0]:0;
  return out;
 });
 assert.deepEqual(r.typed,[]);
 assert.ok(r.moved>200,'the sea moves: '+r.moved);
 assert.ok(r.buildings>3&&r.farthest>32,'the city is in sight across the water: '+JSON.stringify(r));
});
test('over the roofs the sky is found without looking at every building, and it is the same sky',async()=>{
 const bad=await game(()=>{
  tod=13;env(0);const bad=[];
  for(let n=0;n<4000;n++){
   const x=hash(n,1,7)*N,y=hash(n,2,7)*N,az=hash(n,3,7)*TAU,vx=Math.cos(az),vy=Math.sin(az),z=.2+hash(n,4,7)*6,vz=(hash(n,5,7)-.4)*1.2;
   if(map[idx(Math.floor(x),Math.floor(y))])continue;
   const R=cityRay(x,y,vx,vy);let hit=false;for(let k=0;k<R.n;k++){const h=map[R.hits[k][2]],hz=z+vz*R.hits[k][0];if(hz>0&&hz<h)hit=true;}
   let sky=false;const keep=viewSky;viewSky=(...q)=>{sky=true;return keep(...q);};homeCityView(0,x,y,z,vx,vy,vz);viewSky=keep;
   if(vz>=0&&sky===hit)bad.push([n,sky,hit]);
  }
  return bad;
 });
 assert.deepEqual(bad,[]);
});
test('a face up close has no typed marks: eyes and a mouth in solid colour, and the neck in front of long hair',async()=>{
 const r=await game(()=>{
  settings.detail='high';resize();tod=13;env(0);const out=[];
  for(const hair of ['short','long','pony','bob'])for(const dist of [.6,1,1.5]){
   enterRoom('hospital',{word:'X',neon:RED,kind:0,name:'x',cell:[20,33],ret:[20.3,33.4,1.57]},[5,5,0]);room.props=[figProp(5+dist,5,figLook({hair}),{h:1.75,face:[-1,0],chat:false})];people.length=0;px=5;py=5;a=0;pitch=0;
   let typed=0;const keep=drawFigure;drawFigure=(...q)=>{const was=CH.slice();keep(...q);for(let i=0;i<cols*rows;i++)if(CH[i]!==was[i]&&CH[i]!==' ')typed++;};
   render(0);render(0);drawFigure=keep;out.push([hair,dist,typed]);
  }
  const neck=['long','pony'].map(hair=>{const s=figSprite(figLook({hair}),0,'stand',4),W=FIG_W*4,c=W/2|0,z=18.2;let n=0;for(let r=0;r<FIG_H*4;r++)if(s[r*W+c]===FR.SKIN_D)n++;return n;});
  return {out,neck};
 });
 for(const [hair,dist,typed] of r.out)assert.equal(typed,0,hair+' at '+dist);
 for(const n of r.neck)assert.ok(n>=3,'neck '+r.neck);
});
