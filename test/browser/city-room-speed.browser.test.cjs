'use strict';
// Rooms are drawn faster by not working out what can't matter: each short cut has to give what the long way round would.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser,p;const errors=[];
test.before(async()=>{
 browser=await chromium.launch();p=await browser.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{
  devFree();settings.detail='high';applySettings();paused=false;const home=[px,py,a];
  // stands you in a room: at its way in, or somewhere open
  window.standIn=(kind,v)=>{
   mode='walk';room=null;[px,py,a]=home;T=100;tod=v%2?14:21;const g=ROOM_DEFS[kind].grid,open=[];for(let y=0;y<g.length;y++)for(let x=0;x<g[y].length;x++)if(g[y][x]==='.')open.push([x+.5,y+.5]);
   const at=ROOM_DEFS[kind].entry||[...open[0],0];
   enterRoom(kind,{word:kind.toUpperCase(),ret:[...home],lobby:{word:'HOTEL',ret:[...home]},st:0,t0:T-12,opts:[1,2,3],dest:null,track:0,until:T+60,below:{word:'LIGHTHOUSE',ret:[...home]},cell:[Math.floor(home[0]),Math.floor(home[1])]},at);
   [px,py]=open[Math.floor(hash(v,3,71)*open.length)];a=hash(v,4,71)*Math.PI*2;pitch=(hash(v,5,71)-.5)*.3;env(0);render(0);
  };
 });
});
test.after(async()=>browser?.close());
test('shaped furniture clipped to its box is all still there',async()=>{
 const r=await p.evaluate(()=>{
  const shapes=[coveRayRounded,coveRayLathe,coveRayCapsule,homeRayWorktop,homePanellingRay,foodRayEllipsoid,foodRayTray,rayCopperDrum,rayFoliage],bad=[];let n=0,hit=0,flagged=shapes.filter(f=>f.inBox).length,v=0;
  const cast=new Map(shapes.map(f=>[f,0]));
  const real=drawBox;
  drawBox=(b,shade,shape,...o)=>{
   if(shape?.inBox)for(let k=0;k<6;k++){ // rays from your eye at points in and about the box
    const u=(hash(n,k,1)-.5)*2.3*b.hl,w=(hash(n,k,2)-.5)*2.3*b.hw,z=b.z0+(hash(n,k,3)*1.3-.15)*(b.z1-b.z0),x=b.x+u*b.c-w*b.s,y=b.y+u*b.s+w*b.c,d=dx*x+dy*y;if(d<.05)continue;
    const t=shape(0,0,eye,x/d,y/d,(z-eye)/d,b);cast.set(shape,(cast.get(shape)||0)+1);if(!(t>0))continue;hit++;
    // a ray that misses the box (let out by as much as drawBox does) must never find the shape
    let on=0,off=Infinity;for(const[o,v,h]of[[-b.x*b.c-b.y*b.s,(x*b.c+y*b.s)/d,b.hl],[b.x*b.s-b.y*b.c,(y*b.c-x*b.s)/d,b.hw],[eye-(b.z0+b.z1)/2,(z-eye)/d,(b.z1-b.z0)/2]]){
     const e=h+1e-6;if(Math.abs(v)<1e-12){if(Math.abs(o)>e)off=-1;continue;}const p=(-e-o)/v,q=(e-o)/v;on=Math.max(on,Math.min(p,q));off=Math.min(off,Math.max(p,q));}
    if(on>off&&bad.length<5)bad.push([room.kind,shape.name,on-off]);}
   n++;return real(b,shade,shape,...o);};
  try{for(const kind of Object.keys(ROOM_DEFS))standIn(kind,v++);}finally{drawBox=real;}
  // and the picture's the same without the clipping (from the second frame: the first in a room sizes its things up)
  const differ=[];v=0;
  for(const kind of['bellehome','hotelroom','kissaten','antiques','skate','store','motel','drugstore']){
   standIn(kind,v++);render(0);const one=[CH.slice(),COL.slice(),BG.slice(),ZB.slice()];
   for(const f of shapes)f.inBox=false;render(0);for(const f of shapes)f.inBox=true;
   const now=[CH,COL,BG,ZB];let c=0;one.forEach((g,j)=>g.forEach((x,i)=>{if(x!==now[j][i])c++;}));if(c)differ.push([kind,c]);}
  return{flagged,all:shapes.length,bad,n,hit,cast:[...cast.values()].filter(x=>x>50).length,differ};});
 assert.equal(r.flagged,r.all);assert.ok(r.n>5000&&r.hit>5000&&r.cast>=7,JSON.stringify(r));assert.deepEqual(r.bad,[]);assert.deepEqual(r.differ,[]);assert.deepEqual(errors,[]);
});
test('the street through a window, followed once a column, is the one you get cell by cell',async()=>{
 const r=await p.evaluate(()=>{
  // one step of the grid at a time, from scratch: what it meets first, and how far off
  const plain=(x,y,z,vx,vy,vz)=>{let mx=Math.floor(x),my=Math.floor(y),t=0,side=false;const sx=vx<0?-1:1,sy=vy<0?-1:1,ax=Math.abs(1/vx),ay=Math.abs(1/vy),g=vz<-1e-6?-z/vz:Infinity;let tx=(vx<0?x-mx:mx+1-x)*ax,ty=(vy<0?y-my:my+1-y)*ay;
   for(let k=0;k<80&&t<32;k++){const next=Math.min(tx,ty),h=map[idx(mx,my)],hz=z+vz*t,roof=h&&vz<0?(h-z)/vz:Infinity;if(h&&(hz>0&&hz<h||roof>=t&&roof<next))return['building',idx(mx,my),side,t];if(g<next)return['ground'];
    if(tx<ty){t=tx;tx+=ax;mx+=sx;side=false;}else{t=ty;ty+=ay;my+=sy;side=true;}}return['sky'];};
  const fast=(x,y,z,vx,vy,vz)=>{const R=cityRay(x,y,vx,vy),g=vz<-1e-6?-z/vz:Infinity;for(let k=0;k<=R.n;k++){const last=k===R.n,t=last?R.end:R.hits[k][0];if(g<t)return['ground'];if(last)break;const[,next,cell,side]=R.hits[k],h=map[cell],hz=z+vz*t,roof=vz<0?(h-z)/vz:Infinity;if(hz>0&&hz<h||roof>=t&&roof<next)return['building',cell,side,t];}return['sky'];};
  const seen={},bad=[];
  for(let q=0;q<400;q++){const x=hash(q,1,72)*200+20,y=hash(q,2,72)*200+20,at=hash(q,3,72)*Math.PI*2,vx=q%20?Math.cos(at):0,vy=q%20?Math.sin(at):1;
   for(let k=0;k<30;k++){const z=.02+hash(q,k,73)*(k%2?.5:4),vz=k%2?(hash(q,k,74)-.6)*.8:-hash(q,k,74)*2,A=plain(x,y,z,vx,vy,vz),B=fast(x,y,z,vx,vy,vz);seen[A[0]]=(seen[A[0]]||0)+1;if(A[0]==='building'&&z+vz*A[3]>=map[A[1]])seen.roof=(seen.roof||0)+1;if(A.join()!==B.join()&&bad.length<5)bad.push([q,k,A,B]);}}
  return{seen,bad};});
 assert.deepEqual(r.bad,[]);for(const k of['building','roof','ground','sky'])assert.ok(r.seen[k]>=100,JSON.stringify(r.seen));
});
test('pools of light, blended between every fourth column, are as bright as working out every lamp for every cell',async()=>{
 const got=await p.evaluate(()=>{
  const plain=()=>{const lit=roomLightSources().filter(s=>s.on()),R2=1.35*1.35;
   for(let i=0;i<cols*rows;i++){const t=ZB[i];if(!(t>0&&t<40))continue;const c=i%cols,r=i/cols|0,cx=2*(c+.5)/cols-1,x=px+(dx-dy*tf*cx)*t,y=py+(dy+dx*tf*cx)*t,z=eye+(hor-r-.5)*t/projY;
    let e=ceilLit()?room.def.fill??.38:.38;for(const s of lit){const q=1+((x-s.x)**2+(y-s.y)**2+((z-s.z)*.8)**2)/R2;e+=s.i*.75/(q*q);}const k=Math.min(1.3,e);if(Math.abs(k-1)<.04)continue;
    if(BG[i]!==NONE&&!roomPoolLamp(BG[i]))BG[i]=roomPoolShade(BG[i],k);if(CH[i]&&CH[i]!==' '&&!roomPoolLamp(COL[i]))COL[i]=roomPoolShade(COL[i],k);}};
  const fast=roomPools,out=[];let v=0;
  // things at different distances that happen to be in line, which a real room hardly ever has: they're not one surface
  let lined=0,torn=0;
  for(const kind of['herbs','kissaten','antiques','station'])for(let q=0;q<4;q++){
   standIn(kind,q);const ends=(r,g)=>.8+hash(r*400+g,q,75)*5;
   for(let i=0;i<cols*rows;i++){const c=i%cols,r=i/cols|0,g=c>>2,A=ends(r,g),B=ends(r,g+1);ZB[i]=A+(B-A)*(c%4)/4;BG[i]=C(GRAY,9);CH[i]=' ';}
   const b=BG.slice(),col=COL.slice();plain();const one=BG.slice();BG.set(b);COL.set(col);fast();one.forEach((x,i)=>{lined++;if(Math.abs(x-BG[i])>1)torn++;});}
  for(const kind of Object.keys(ROOM_DEFS))for(let q=0;q<4;q++){
   let one,two;roomPools=()=>{const b=BG.slice(),c=COL.slice();plain();one=[BG.slice(),COL.slice()];BG.set(b);COL.set(c);fast();two=[BG.slice(),COL.slice()];out.at(-1).changed=two[0].filter((x,i)=>x!==b[i]).length;};
   out.push({kind});try{standIn(kind,v++);}finally{roomPools=fast;}
   if(!one||!roomLightSources().length||homeRecord(room)){out.pop();continue;}
   const o=out.at(-1);o.lamps=roomLightSources().length;o.differ=o.worst=0;one.forEach((g,j)=>g.forEach((x,i)=>{const y=two[j][i];if(x===y)return;o.differ++;o.worst=Math.max(o.worst,x>>4===y>>4?Math.abs(x-y):99);}));o.share=o.differ/(cols*rows);}
  return{out,lined,torn};});
 const{out:r,lined,torn}=got;assert.ok(lined>1e5);assert.equal(torn,0,'things in line but apart are lit each on their own');
 assert.ok(r.length>=100&&r.some(o=>o.lamps>40)&&r.filter(o=>o.changed>1000).length>=50,JSON.stringify(r.map(o=>[o.kind,o.lamps,o.changed])));
 // (all the worst ones at once, so one room doesn't hide another)
 assert.deepEqual(r.filter(o=>o.worst>1).map(o=>[o.kind,o.worst]),[],'never more than a step out');
 assert.deepEqual(r.filter(o=>o.share>.01).map(o=>[o.kind,o.differ]),[],'and hardly anywhere');
 const all=r.reduce((n,o)=>n+o.share,0)/r.length;assert.ok(all<.002,`over all of them, two cells in a thousand (${all})`);
 assert.deepEqual(errors,[]);
});
