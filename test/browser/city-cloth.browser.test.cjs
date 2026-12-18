'use strict';
// Cloth in the wind (cloth.js): banners across the Shotengai, shop awnings' valances and flags bend as real sheets,
// more in a storm than a breeze; rooftop flagpoles fly downwind.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser,page,errors=[];
test.before(async()=>{browser=await chromium.launch();page=await browser.newPage({viewport:{width:960,height:640}});page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{requestAnimationFrame=()=>0;});await page.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);});
test.after(async()=>{assert.deepEqual(errors,[]);await browser?.close();});

test('rayCloth: a flat sheet is hit where a box face would be; a bent one where it has bent to',async()=>{
  const r=await page.evaluate(()=>{
    const flat={...boxAt(1,0,1,0,.01,.2,0,.2),disp:()=>0},bent={...boxAt(1,0,1,0,.05,.2,0,.2),disp:(v,w)=>.03};
    const t1=rayCloth(0,0,.1,1,0,0,flat),f1=HIT.face,u1=HIT.u,t2=rayCloth(0,0,.1,1,0,0,bent),u2=HIT.u,f2=HIT.face;
    const back=rayCloth(2,0,.1,-1,0,0,flat),fb=HIT.face,miss=rayCloth(0,.5,.1,1,0,0,flat);
    return {t1,f1,u1,t2,u2,f2,back,fb,miss};
  });
  assert.ok(Math.abs(r.t1-1)<1e-3&&r.u1===0,`flat: at the middle of the box (${r.t1})`);
  assert.ok(Math.abs(r.t2-1.03)<1e-3&&Math.abs(r.u2-.03)<1e-9,`bent: 3 cm further (${r.t2})`);
  assert.equal(r.f1,2,'seen from -u: the -u face, as rayBox numbers it');assert.equal(r.fb,1);
  assert.ok(Math.abs(r.back-1)<1e-3);assert.equal(r.miss,-1,'beside it: no hit');
});

test('a Shotengai banner moves in the wind, more in a storm than a breeze; the awnings still show',async()=>{
  const r=await page.evaluate(()=>{
    paused=false;mode='walk';room=me=freecam=null;rain=snow=storm=0;tod=11;env(0);cars.length=0;people.length=0;
    const o=extras.find(e=>e.banner);px=o.x-o.c*.32+o.s*.36;py=o.y-o.s*.32-o.c*.36;a=Math.atan2(o.y-py,o.x-px);pitch=.5;
    const snap=()=>{render(0);return Array.from(BG);};
    // how many cells change over half a second, at a breeze and in a storm
    const moved=st=>{storm=st;let n=0;for(let k=0;k<4;k++){T=500+k*3;const a0=snap();T+=.5;const a1=snap();for(let i=0;i<a0.length;i++)if(a0[i]!==a1[i])n++;}return n;};
    const breeze=moved(0),gale=moved(1);storm=0;
    // the awnings: their valance cells (the awning colours) are drawn
    const v=ARCH_DETAILS.find(q=>q.kind==='awning'&&q.part==='valance');px=v.x+v.nx*.5;py=v.y+v.ny*.5;a=Math.atan2(-v.ny,-v.nx);pitch=.3;T=500;
    let drawn=0;const real=architectureAwningShade;architectureAwningShade=function(o){if(o===v)drawn++;return real.apply(this,arguments);};
    try{render(0);}finally{architectureAwningShade=real;}
    return {breeze,gale,drawn};
  });
  assert.ok(r.breeze>20,`a breeze moves it (${r.breeze} cells)`);
  assert.ok(r.gale>r.breeze*2,`a storm moves it a lot more (${r.gale} vs ${r.breeze})`);
  assert.ok(r.drawn>20,`the valance still draws, as cloth (${r.drawn} cells)`);
});

test('rooftop flags: some roofs have one, flying downwind and waving',async()=>{
  const r=await page.evaluate(()=>{
    paused=false;mode='roof';room=me=freecam=null;rain=snow=storm=0;tod=11;env(0);cars.length=0;people.length=0;
    const flags=roofs.filter(o=>o.kind==='flag');
    const o=flags.find(f=>{const [fx,fy]=clothWindDir();for(const sd of [1,-1]){const X=f.x-fy*sd*.4,Y=f.y+fx*sd*.4;if(Math.abs(map[idx(Math.floor(X),Math.floor(Y))]-f.z)<.01)return true;}return false;});
    T=600;const [fx,fy]=clothWindDir();roofH=o.z;
    for(const sd of [1,-1]){const X=o.x-fy*sd*.4,Y=o.y+fx*sd*.4;if(Math.abs(map[idx(Math.floor(X),Math.floor(Y))]-o.z)<.01){px=X;py=Y;break;}}
    a=Math.atan2(o.y-py,o.x-px);pitch=.3;
    // the cells the flag itself draws (wrapping drawFlag's shade), which side of the pole (the middle of the screen)
    const poleCol=Math.floor(cols/2),real=drawFlag;
    const flagCells=t=>{T=t;const got=new Set();drawFlag=function(...args){const sh=args[8];args[8]=(i,tt,L,al)=>{const r_=sh(i,tt,L,al);if(r_)got.add(i);return r_;};return real.apply(this,args);};
      try{render(0);}finally{drawFlag=real;}return [...got];};
    const f0=flagCells(600),f1=flagCells(600.3);
    const right=[-Math.sin(a),Math.cos(a)],downRight=fx*right[0]+fy*right[1]>0;
    const onDown=f0.filter(i=>downRight?i%cols>=poleCol:i%cols<=poleCol).length;
    const changed=f0.filter(i=>!f1.includes(i)).length+f1.filter(i=>!f0.includes(i)).length;
    return {count:flags.length,cells:f0.length,onDown,changed};
  });
  assert.ok(r.count>=20,`flagpoles round the city (${r.count})`);
  assert.ok(r.cells>30,`the flag is in view (${r.cells} cells)`);
  assert.ok(r.onDown>r.cells*.8,`it flies downwind of the pole (${r.onDown} of ${r.cells})`);
  assert.ok(r.changed>4,`and waves (${r.changed} cells changed)`);
});

test('one wind: outdoor smoke and steam drift the way the flags fly, faster in a storm; stack smoke leans that way on screen',async()=>{
  const r=await page.evaluate(()=>{
    paused=false;mode='walk';room=me=freecam=null;rain=snow=storm=0;tod=11;env(0);cars.length=0;people.length=0;
    const drift=(t,st)=>{T=t;storm=st;haze.length=0;worldPuff(px,py,.1,.01,.05,'steam',30,0);const p=haze[haze.length-1],x0=p.x,y0=p.y;
      for(let k=0;k<20;k++)stepHaze(.1);return [p.x-x0,p.y-y0];};
    const out=[];for(const t of [50.7,152,900,2500]){const [fx,fy]=(T=t,clothWindDir()),d=drift(t,0),n=Math.hypot(...d);out.push({dot:(d[0]*fx+d[1]*fy)/n,n});}
    const gale=Math.hypot(...drift(900,1));storm=0;haze.length=0;
    // a factory stack's smoke, seen side on to the wind: sampled across the plume (u sideways on screen, z up from
    // the stack's top), with the lean smokeCell is given for a wind blowing to screen right; then to screen left
    const s=stacks[0],side=lean=>{let right=0,left=0;for(let z=.5;z<2;z+=.02)for(let u=-2;u<=2;u+=.02)if(smokeCell(0,u,z,8,s,lean)){if(u>0)right++;else left++;}return [right,left];};
    // looking with the wind coming from the left, then from the right (screen right is (-dy, dx))
    T=900;storm=0;const [fx,fy]=clothWindDir(),sdx=dx,sdy=dy;
    dx=fy;dy=-fx;const leanR=stackSmokeLean();dx=-fy;dy=fx;const leanL=stackSmokeLean();dx=sdx;dy=sdy;
    const [right,left]=side(leanR),[r2,l2]=side(leanL);
    return {out,gale,right,left,r2,l2};
  });
  for(const o of r.out)assert.ok(o.dot>.99,`the steam goes downwind (cos ${o.dot.toFixed(3)})`);
  assert.ok(r.gale>r.out[1].n*3,`a storm carries it off faster (${r.gale.toFixed(3)} vs ${r.out[1].n.toFixed(3)})`);
  assert.ok(r.right>50&&r.right>r.left*4,`wind to the right: the stack's smoke streams off right (${r.right} cells that side, ${r.left} the other)`);
  assert.ok(r.l2>50&&r.l2>r.r2*4,`wind to the left: off left (${r.l2} vs ${r.r2})`);
});
