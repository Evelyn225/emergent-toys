'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function fixture(run){const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));try{
 await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;mode='walk';room=me=freecam=null;T=10;tod=13;weather='clear';px=20.3;py=33.4;a=0;pitch=0;env(0);render(0);
  // one thing drawn on its own, on an empty screen: its cells, [column, row, colour, level, character]
  window.alone=fn=>{ZB.fill(Infinity);CH.fill(' ');fn();const out=[];for(let i=0;i<cols*rows;i++)if(Number.isFinite(ZB[i]))out.push([i%cols,Math.floor(i/cols),BG[i]>>4,BG[i]&15,CH[i]]);return out;};
  window.count=(cells,col)=>cells.filter(c=>c[2]===col).length;
  window.wide=cells=>{const xs=cells.map(c=>c[0]);return xs.length?Math.max(...xs)-Math.min(...xs)+1:0;};
 });await run(p);assert.deepEqual(errors,[]);
}finally{await p.close();}}

test('a speed camera faces along its street, whatever side you look from, and its lamp lights when it fires',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const c=speedCams()[0],look=(u,v)=>{px=worldCoord(c.post[0]+c.ax*u-c.ay*v);py=worldCoord(c.post[1]+c.ay*u+c.ax*v);a=Math.atan2(rel(c.post[1]-py),rel(c.post[0]-px));pitch=.1;env(0);render(0);
   return lit=>{const q=alone(()=>drawSpeedCam(...c.post,c.ax,c.ay,lit));return{lens:count(q,BLUE)+count(q,CYAN),white:q.filter(k=>k[2]===WHITE&&k[3]>=14).length,yellow:count(q,YEL),typed:q.filter(k=>k[4]!==' ').length};};};
  return{ends:[look(.35,0)(false),look(-.35,0)(false)],sides:[look(0,.35)(false),look(0,-.35)(false)],fired:look(.35,0)(true)};});
 for(const e of r.ends)assert.ok(e.lens>0&&e.white===0&&e.yellow>10&&!e.typed,JSON.stringify(r));
 for(const e of r.sides)assert.ok(e.lens===0&&e.yellow>10&&!e.typed,JSON.stringify(r));
 assert.ok(r.fired.white>0,JSON.stringify(r));
}));

test('cameras and race posts stand out in the street, never inside a building',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const wall=(x,y)=>map[idx(Math.floor(worldCoord(x)),Math.floor(worldCoord(y)))]>0,bad=[];let posts=0;
  for(const c of speedCams())if(wall(...c.post))bad.push(['camera',c.id]);
  for(const z of avgCams())for(const g of z.gates)for(const q of g.posts)if(wall(...q))bad.push(['average',z.id]);
  const gate=(id,x,y,hx,hy)=>{const h=raceGateHalf(x,y,hx,hy);for(const s of [-h,h]){posts++;if(wall(x-hy*s,y+hx*s))bad.push(id);}};
  for(const s of raceSpots()){if(s.kind==='drift')continue;gate(s.id,s.x,s.y,s.hx,s.hy);if(s.finish)gate(s.id+' finish',...s.finish,1,0);(s.gates||[]).forEach((g,k)=>gate(s.id+' '+k,g.x,g.y,...raceGateDir(s,k)));}
  return{bad,posts,cams:speedCams().length};});
 assert.ok(r.posts>20&&r.cams>5,JSON.stringify(r));assert.deepEqual(r.bad,[]);
}));

test("a race banner hangs across the road: wide from in front or behind, a sliver from the kerb",()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const s=raceSpots().find(s=>s.kind==='drag'),X=s.x,Y=s.y,look=(u,v)=>{px=worldCoord(X+u);py=worldCoord(Y+v);a=Math.atan2(rel(Y-py),rel(X-px));pitch=.1;env(0);render(0);const q=alone(()=>drawRaceBanner(X,Y,1,0,.82,'DRAG',CYAN));return{wide:wide(q),letters:q.filter(k=>k[4]!==' ').length};};
  return{front:look(-2,0),behind:look(2,0),side:look(0,2)};});
 assert.ok(r.front.wide>30&&Math.abs(r.front.wide-r.behind.wide)<=1,JSON.stringify(r));assert.ok(r.front.letters>8&&r.behind.letters>8,JSON.stringify(r));
 assert.ok(r.side.wide<=3&&r.side.letters===0,JSON.stringify(r));
}));
