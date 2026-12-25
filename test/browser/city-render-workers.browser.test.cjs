'use strict';
// The city drawn by several threads (city/render-workers.js) has to be the same picture as the one drawn by one. Anything a
// painter reads that changes as you play must be sent to the workers: these draw a frame both ways and compare every cell.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),http=require('node:http'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),types={'.html':'text/html','.js':'text/javascript'};
let browser,server,url;
test.before(async()=>{
 server=http.createServer((q,r)=>{ // (shared memory needs a page served with these; the site's are in vercel.json)
  const f=path.join(root,path.normalize(decodeURIComponent(q.url.split('?')[0])));
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
  r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream','cross-origin-opener-policy':'same-origin','cross-origin-embedder-policy':'credentialless'});fs.createReadStream(f).pipe(r);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));url=`http://127.0.0.1:${server.address().port}/ascii-city.html`;
 browser=await chromium.launch();
});
test.after(async()=>{await browser?.close();server?.close();});
async function open(workers=2){
 const p=await browser.newPage({viewport:{width:960,height:540}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(url);
 await p.evaluate(async workers=>{
  settings.detail='ultra';settings.overlap=false;applySettings();paused=false;room=me=null;mode='walk';T=26;env(0);
  window.wait=ms=>new Promise(r=>setTimeout(r,ms));
  if(workers){GRID.late=20000;gridStart(workers);while(GRID.live<workers&&!GRID.off)await wait(50);for(let i=0;i<6;i++){T+=.02;env(0);render(0);await wait(150);}}
  carLightsGather=()=>{}; // (each case sets the light pools itself)
  window.still=null; // (for what the sprites work out afresh every frame, for the ground in the next)
  // draws what's in front of you once on this thread and once wholly on the workers: how many cells differ, and the first few
  const split=gridCity,take=gridTake,keys=['CH','COL','BG','ZB','FL','LAMPL','NOGLOW'],now=()=>({CH,COL,BG,ZB,FL,LAMPL,NOGLOW});
  window.bothWays=async()=>{
   for(let i=0;i<60&&(i<3||GRID_ASKED.size);i++){render(0);await wait(15);} // (murals new to view are worked out a couple a frame)
   let out;
   gridCity=()=>{
    gridColumns(CITY,true,0,cols,null);const one={};for(const k of keys)one[k]=now()[k].slice();const base=BASE.join(),look=JSON.stringify(lookHit);
    gridTake=()=>-1;try{split();}finally{gridTake=take;}
    const many=now(),bad=[];let n=0;
    for(let i=0;i<cols*rows;i++)for(const k of keys)if(one[k][i]!==many[k][i]&&!(k==='COL'&&CH[i]===' ')&&n++<4)bad.push([k,i%cols,i/cols|0,one[k][i],many[k][i]]);
    out={split:GRID.split,n,bad,base:base===BASE.join(),look:look===JSON.stringify(lookHit),picture:one};
   };
   window.still?.();try{render(0);}finally{gridCity=split;}
   return out;
  };
  window.sky=(w,hour)=>{weather=w;rain=wet=w==='rain'||w==='storm'?1:0;storm=w==='storm'?1:0;fogAmt=w==='fog'?1:0;snow=w==='snow'?1:0;snowCover=w==='snow'?.8:0;tod=hour;env(0);};
 },workers);
 return{p,errors};
}
const same=(r,what)=>{assert.ok(r,what);assert.ok(r.split,`${what}: drawn by the workers`);assert.equal(r.n,0,`${what}: ${r.n} cells differ, ${JSON.stringify(r.bad)}`);assert.ok(r.base&&r.look,`${what}: where the walls meet the ground, and what's ahead`);};

test('the city looks the same drawn by workers: any street, weather, hour or season',async()=>{
 const{p,errors}=await open();try{
  const out=await p.evaluate(async()=>{
   let s=5;const rnd=()=>{s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9>>>0;return(s>>>8)/16777216;},out=[],roads=[],land=[];
   for(let k=0;k<N*N;k++)if(!map[k]){if(ROAD[k])roads.push(k);else if(k%7===0)land.push(k);}
   for(let q=0;q<30;q++){
    const list=q%3===2?land:roads,k=list[Math.floor(rnd()*list.length)];px=k%N+.5;py=Math.floor(k/N)+.5;a=rnd()*6.283;pitch=(rnd()-.5)*.4;
    mode=q%6===5?'roof':'walk';roofH=.8+rnd()*2;dayNum=Math.floor(rnd()*112);T+=rnd()*20;sky(['clear','rain','storm','fog','snow'][q%5],rnd()*24);
    const r=await bothWays();delete r.picture;out.push({...r,what:`${q}: ${weather} ${tod.toFixed(1)}h at ${px},${py}`});
   }return out;});
  for(const r of out)same(r,r.what);
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});

test('what changes as you play reaches the workers',async()=>{
 const{p,errors}=await open();try{
  const out=await p.evaluate(async()=>{
   const out=[];
   const road=(()=>{for(let k=N*200;k<N*N;k++){const x=k%N,y=k/N|0;if([0,1,2,3,4].every(d=>ROAD[idx(x+d,y)]&&!map[idx(x+d,y)]))return[x+.5,y+.5];}})();
   const sea=(()=>{for(let k=0;k<N*N;k+=3){const x=k%N,y=k/N|0;if([0,1,2,3,4,5,6].every(d=>seaAt(x+d,y)&&seaAt(x+d,y+1)))return[x+.5,y+.5];}})();
   const at=([x,y],tilt=-.35)=>{mode='walk';px=x;py=y;a=0;pitch=tilt;};
   // each: set the place, then the change. The picture has to differ with it and without, or it shows nothing
   const cases={
    'brake lights on the road':[()=>{at(road);sky('rain',23);},()=>{still=()=>{carGlow=[{x:px+.8,y:py,r:.3,k:1,tint:RED}];carGlowBox=[px-1,py-1,px+2,py+1];};}],
    'a siren':[()=>{at(road);sky('rain',23);still=()=>{sirenGlow=[];};},()=>{still=()=>{for(let k=0;strobe()!==RED&&k<500;k++)T+=.01;sirenReset();sirenAdd(cars.find(c=>c.kind==='car'),.6,0,1,0);};}],
    'headlights and their reflections':[()=>{at(road);sky('rain',23);still=()=>{carGlowReset();};},()=>{still=()=>{carGlowReset();carGlowAdd({...cars.find(c=>c.kind==='car'),parked:false,wrecked:false,v:.5},.9,.1,-.8,.6);};}],
    'a gunshot':[()=>{still=null;at(road);sky('clear',23);},()=>{gun.shots.push({x0:px+.4,y0:py,t:T});gun.lastShotT=T;}],
    'oil':[()=>{at(road);sky('clear',13);},()=>{OIL.push({x:px+.7,y:py,r:.3,t:50,life:60});}],
    'footprints':[()=>{at(road);sky('snow',13);},()=>{for(let i=0;i<9;i++)addSnowMark({kind:'print',x:px+.4+i*.06,y:py+(i%2?.07:.11),c:1,s:0},px+.2,py-.2,px+1.2,py+.2);}],
    'more footprints, the first ones gone':[()=>{for(let i=0;i<6;i++)dropSnowMark();},()=>{for(let i=0;i<5;i++)addSnowMark({kind:'print',x:px+.4+i*.09,y:py-.07,c:1,s:0},px+.2,py-.2,px+1.2,py+.2);}],
    'a lantern in your hand':[()=>{at(road);while(snowMarks.length)dropSnowMark();sky('clear',23);inv.length=0;held=-1;},()=>{inv.push({id:'lantern',uses:0});held=0;}],
    'a boat\'s wake':[()=>{at(sea);inv.length=0;held=-1;sky('clear',13);wakes.length=0;},()=>{wakes.push({bb:[px,py-1,px+4,py+1],pts:[0,1,2,3,4,5].map(i=>({x:px+.5+i*.4,y:py,t:T-1.5+i*.3,v:.8,hw:.1,s:1}))});}],
    'a helicopter over the water':[()=>{at(sea);wakes.length=0;washers.length=0;},()=>{washers.push({x:px+1.2,y:py,s:1,R:1.3,lam:.2});}],
    'skate marks on the ice':[()=>{at(sea);washers.length=0;dayNum=28*3+3;seasonShift=0;sky('snow',13);snowCover=0;env(0);},()=>{const t={x:px+.4,y:py-.3,ex:.6,ey:.6,d2:.72,t:T,brake:true,cells:[]};for(let gx=Math.floor((px+.3)*2);gx<=Math.floor((px+1.1)*2);gx++)for(let gy=Math.floor((py-.4)*2);gy<=Math.floor((py+.4)*2);gy++){const key=(gx+16384)*32768+gy+16384;t.cells.push(key);if(!iceTrackCells.has(key))iceTrackCells.set(key,[]);iceTrackCells.get(key).push(t);}iceTracks.push(t);}],
    'a picnic blanket':[()=>{const k=[...Array(N*N).keys()].find(k=>!ROAD[k]&&!map[k]&&!map[k+1]&&gardenLawn(k%N+.5,(k/N|0)+.5)&&gardenLawn(k%N+1.2,(k/N|0)+.5));at([k%N+.5,(k/N|0)+.5],-.4);dayNum=30;body.seat=null;sky('clear',13);},()=>{body.seat={grass:true,x:px,y:py,fx:1,fy:0};}],
    'a campfire being cooked on':[()=>{body.seat=null;const o=FIRES.find(o=>!map[idx(Math.floor(o.x-.6),Math.floor(o.y))]);window.camp=o;at([o.x-.7,o.y],-.25);cookCtx=game=null;sky('clear',23);},()=>{cookCtx={on:'fire',spot:camp};game={g:{id:'cook'}};}],
   };
   const wall=(()=>{for(let k=N*230;k<N*N;k++){const x=k%N,y=k/N|0;if(!map[k]&&x<N-1&&map[k+1]>.6&&!(STY[k+1]>=3&&STY[k+1]<=6))return[x+.6,y+.5,k+1];}})();
   cases['a tag']=[()=>{cookCtx=game=null;at(wall,0);tags.length=0;reindexTags();sky('clear',13);},()=>{tags.push({cell:wall[2],face:'W',u:wall[1],z:.16,design:4});reindexTags();}];
   cases['spray paint']=[()=>{tags.length=0;reindexTags();},()=>{paintDots([0,1,2,3,4].map(i=>[wall[2],PAINT_FACE.W,wall[1]-.1+i*.05,.2,.02,i%3,i]),false);}];
   cases['more spray paint']=[()=>{},()=>{paintDots([0,1,2].map(i=>[wall[2],PAINT_FACE.W,wall[1]-.1+i*.08,.28,.02,1,i]),false);}];
   cases['the paint gone again']=[()=>{},()=>{sprayDots.length=0;reindexPaint();}];
   cases['how far brick and grass keep their pattern']=[()=>{settings.texDist=0;at([89.5,118.5],-.03);a=3.4;sky('clear',13);},()=>{settings.texDist=3;}];
   cases['the view distance']=[()=>{settings.texDist=0;settings.viewDist=400;at([184.5,153.5],.02);a=Math.PI/2;mode='roof';roofH=2.5;sky('clear',13);},()=>{settings.viewDist=1200;sky('clear',13);}];
   cases['share prices']=[()=>{settings.viewDist=400;at([EXCHANGE.bx*8+5,EXCHANGE.by*8+.1],.45);a=Math.PI/2;tickerT=T;tickerCache='AAA 1.00 +1.0%   *   ';},()=>{tickerCache='ZZZ 9.99 -9.9%   *   ';}];
   cases['a match on at the stadium']=[()=>{const h=slotHour(3)+.4,B=stadiumBounds();dayNum=Math.floor(h/24);sky('clear',h%24);stadiumMatch=null;at([(B.x0+B.x1)/2,(B.y0+B.y1)/2],.1);},()=>{stadiumMatch=null;stadiumLiveMatch();}];
   cases['a home with a balcony']=[()=>{stadiumMatch=null;owned.homes.length=0;const k=freeHomeNear(256,256,'belle');window.flat=k;const b=homeBalconyBounds({kind:'home_belle',cell:k});sky('clear',13);at([b.x0+1.2,b.doorY],0);a=Math.PI;mode='roof';roofH=b.z;},()=>{owned.homes.push({cell:flat,kind:'home_belle'});}];
   for(const[what,[before,after]]of Object.entries(cases)){
    before();const x=await bothWays();after();const y=await bothWays();
    let changed=0;for(let i=0;i<cols*rows;i++)if(['CH','COL','BG'].some(k=>x.picture[k][i]!==y.picture[k][i]))changed++;
    delete x.picture;delete y.picture;out.push({what,x,y,changed});
   }return out;});
  for(const r of out){same(r.x,`before ${r.what}`);same(r.y,r.what);}
  assert.deepEqual(out.filter(r=>!r.changed).map(r=>r.what),[],'each of them shows');
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});

test('a worker that stops costs one late frame, not the picture',async()=>{
 const{p,errors}=await open(1);try{
  const r=await p.evaluate(async()=>{
   GRID.late=400;sky('clear',13);await wait(50);render(0);const before=GRID.split;
   // it takes a batch and never finishes it
   const take=gridTake;let robbed=false;gridTake=(f,n)=>{if(!robbed){robbed=true;take(f,n);}return take(f,n);};GRID.list[0].terminate();
   const t=performance.now();render(0);const ms=performance.now()-t;gridTake=take;
   const holes=ZB.reduce((n,z)=>n+(z<0),0),mine={BG:BG.slice(),CH:CH.slice()};render(0);
   return{before,ms,live:GRID.live,list:GRID.list.length,holes,same:mine.CH.every((c,i)=>c===CH[i])&&mine.BG.every((c,i)=>c===BG[i])};});
  assert.ok(r.before,'it was working');assert.equal(r.live,0);assert.equal(r.list,0);
  assert.ok(r.ms>=400&&r.ms<10000,`${r.ms}ms`);assert.equal(r.holes,0,'nothing left undrawn');assert.ok(r.same);
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});

test('no workers from a file, with the setting off, or with another version of the game',async()=>{
 const p=await browser.newPage();try{
  await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(pathToFileURL(path.join(root,'ascii-city.html')).href);
  assert.deepEqual(await p.evaluate(()=>{paused=false;for(let i=0;i<3;i++){env(0);render(0);}return[gridCan(),GRID.list.length,gridShared];}),[false,0,null]);
 }finally{await p.close();}
 const{p:q,errors}=await open(1);try{
  const r=await q.evaluate(async()=>{
   settings.cores=false;render(0);const off=[GRID.live,GRID.list.length,GRID.split];settings.cores=true;
   const build=gridBuild;gridBuild=()=>'another';gridStart(1);for(let i=0;i<400&&!GRID.off;i++)await wait(50);gridBuild=build;render(0);
   return{off,version:[GRID.off,GRID.live,GRID.list.length,GRID.split]};});
  assert.deepEqual(r,{off:[0,0,false],version:[true,0,0,false]});assert.deepEqual(errors,[]);
 }finally{await q.close();}
});

test('overlapped, each picture is the one before, whole, and you are where you were',async()=>{
 const{p,errors}=await open();try{
  const out=await p.evaluate(async()=>{
   const keys=['CH','COL','BG','ZB','FL','LAMPL','NOGLOW'],now=()=>({CH,COL,BG,ZB,FL,LAMPL,NOGLOW}),roads=[];for(let k=0;k<N*N;k++)if(!map[k]&&ROAD[k])roads.push(k);
   const out=[],real=gridCity;
   for(const[w,hour,k]of[['clear',13,900],['rain',22,4000],['snow',9,9000],['clear',1,15000]]){
    mode='walk';px=roads[k]%N+.5;py=Math.floor(roads[k]/N)+.5;a=.4;pitch=0;sky(w,hour);settings.overlap=false;for(let i=0;i<60&&(i<4||GRID_ASKED.size);i++){render(0);await wait(15);}
    let prev=null,one;settings.overlap=true;
    // what one thread makes of it, from where you are now; then what's shown
    gridCity=()=>{
     gridColumns(CITY,true,0,cols,null);one={cam:[px,py,a,pitch,eye,hor].join(),look:JSON.stringify(lookHit),base:BASE.join()};for(const key of keys)one[key]=now()[key].slice();
     real();
     const want=GRID.lagging?prev:one,many=now(),r={what:w+' '+hour,lagging:GRID.lagging,split:GRID.split,n:0,cam:want.cam===[px,py,a,pitch,eye,hor].join(),look:want.look===JSON.stringify(lookHit),base:want.base===BASE.join(),moved:!prev||prev.cam!==one.cam};
     for(let i=0;i<cols*rows;i++)for(const key of keys)if(want[key][i]!==many[key][i]&&!(key==='COL'&&CH[i]===' ')&&!(key==='LAMPL'&&FL[i]!==2))r.n++; // (the light in a puddle is only looked at where there's a puddle)
     out.push(r);prev=one;
    };
    try{for(let i=0;i<6;i++){a+=.03;px+=.02;pitch+=.01;T+=.016;const at=[px,py,a,pitch].join();render(0);out.at(-1).back=[px,py,a,pitch].join()===at&&GRID.back===null;await wait(5);}}finally{gridCity=real;gridDrop();}
   }return out;});
  assert.equal(out.length,24);assert.equal(out.filter(r=>r.lagging).length,20,'all but the first of each');
  for(const r of out)assert.ok(r.split&&r.n===0&&r.cam&&r.look&&r.base&&r.back&&r.moved,JSON.stringify(r));
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});

test('overlapped, what was painted ahead is dropped when it no longer fits',async()=>{
 const{p,errors}=await open();try{
  const r=await p.evaluate(async()=>{
   sky('clear',13);settings.overlap=true;const real=gridCity,seen=[];
   // still the picture one thread would make, whichever way it was come by
   const frame=()=>{let r;gridCity=()=>{gridColumns(CITY,true,0,cols,null);const bg=BG.slice(),ch=CH.slice();real();let n=0;for(let i=0;i<bg.length;i++)if(bg[i]!==BG[i]||ch[i]!==CH[i])n++;r=[GRID.lagging,n];};try{render(0);}finally{gridCity=real;}return r;};
   const go=async(what,f)=>{settings.overlap=true;for(let i=0;i<4;i++){render(0);await wait(20);}const was=GRID.lagging;await f();const r=frame();seen.push({what,was,lagging:r[0],n:r[1]});};
   const road=[px,py];
   await go('a jump',()=>{px=rel(px+40);});[px,py]=road;
   await go('up on a roof',()=>{mode='roof';roofH=2;});mode='walk';
   await go('a hitch',()=>wait(300));
   await go('another size',()=>{FS+=2;resize();});
   await go('a screenshot',()=>{cleanShot=true;a+=.1;});cleanShot=false;
   await go('turned off',()=>{settings.overlap=false;a+=.1;});
   await go('one core',()=>{settings.cores=false;a+=.1;});settings.cores=true;
   return{seen,live:GRID.live,job:!!GRID.job,back:!!GRID.back};});
  for(const s of r.seen)assert.deepEqual([s.was,s.lagging,s.n],[true,false,0],s.what);
  assert.deepEqual([r.live,r.job,r.back],[0,false,false]);assert.deepEqual(errors,[]);
 }finally{await p.close();}
});

test('overlapped, your own car keeps its place in the picture, and a worker that stops is got over',async()=>{
 const{p,errors}=await open(1);try{
  const r=await p.evaluate(async()=>{
   sky('clear',13);settings.overlap=true;GRID.late=400;
   me=cars.find(c=>c.kind==='car'&&!c.parked);me.player=true;mode='drive';third=chaseOn=true;
   const sprites=CITY.sprites,at=[];CITY.sprites=()=>{at.push([rel(me.x-px),GRID.lagging]);sprites();};
   px=me.x-1;py=me.y;a=0;const places=[];
   try{for(let i=0;i<6;i++){const by=.02+.01*(i%3);me.x+=by;px+=by;const x=me.x;render(0);places.push(me.x===x);await wait(10);}}finally{CITY.sprites=sprites;}
   const steady=at.map(([d,l])=>[Math.abs(d-1)<1e-6,l]);
   mode='walk';me=null;chaseOn=false;for(let i=0;i<3;i++){render(0);await wait(20);}
   const was=GRID.lagging,take=gridTake;let robbed=false;gridTake=(f,n)=>{if(!robbed)robbed=take(f,n)>=0;return take(f,n);};GRID.list[0].terminate();
   for(let i=0;i<3;i++)render(0);gridTake=take;const holes=ZB.reduce((n,z)=>n+(z<0),0);render(0);
   return{steady,places,was,live:GRID.live,holes,job:!!GRID.job,back:!!GRID.back};});
  assert.deepEqual(r.steady,[[true,false],...Array(5).fill([true,true])]);assert.ok(r.places.every(Boolean),'put back after');
  assert.deepEqual([r.was,r.live,r.holes,r.job,r.back],[true,0,0,false,false]);assert.deepEqual(errors,[]);
 }finally{await p.close();}
});

test('workers wait for the next frame where they are, and let go when none comes',async()=>{
 const{p,errors}=await open();try{
  const r=await p.evaluate(async()=>{
   sky('clear',13);render(0);await wait(300);
   const staying=Atomics.notify(gridBell,0);render(0);await wait(GRID_STAY+500);const paused=Atomics.notify(gridBell,0);
   const back=await bothWays();return{staying,paused,rung:Atomics.load(gridBell,0)===GRID.frame,split:back.split,n:back.n};});
  assert.deepEqual(r,{staying:2,paused:0,rung:true,split:true,n:0});assert.deepEqual(errors,[]);
 }finally{await p.close();}
});
test('overlapping frames is on by default, an old save moves up to it once, and turning it off sticks',async()=>{
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(url);
  const load=async s=>{await p.evaluate(s=>localStorage.setItem(SETTINGS_KEY,JSON.stringify(s)),s);await p.reload();return p.evaluate(()=>[settings.overlap,settings.fov]);};
  assert.equal(await p.evaluate(()=>settings.overlap),true);
  assert.deepEqual(await load({v:5,overlap:false,fov:80}),[true,80],'the old default');
  await p.evaluate(()=>{buildPause();document.querySelector('[data-toggle="overlap"]').click();});await p.reload();
  assert.equal(await p.evaluate(()=>settings.overlap),false,'turned off since');
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});

test('a sign you have had painted over your own door (business.js) is the same on every thread, and gone again once it is sold',async()=>{
 const{p,errors}=await open();try{
  const out=await p.evaluate(async()=>{
   const out=[];dayNum=22;sky('clear',11);money=1e6;
   for(const d of doors.filter(d=>d.sh.word==='CAFE').slice(0,3)){
    mode='walk';px=worldCoord(d.x-d.nx*7);py=worldCoord(d.y-d.ny*7);a=Math.atan2(d.ny,d.nx);pitch=.1;
    const was=await bothWays();buyBiz(d.sh);bizRename('cafe','The Wet Dog');const now=await bothWays();sellBiz('cafe');const sold=await bothWays();
    const differ=(p,q)=>{let n=0;for(let i=0;i<p.CH.length;i++)if(p.CH[i]!==q.CH[i]||p.BG[i]!==q.BG[i])n++;return n;};
    const r={painted:differ(was.picture,now.picture),back:differ(was.picture,sold.picture)};for(const o of[was,now,sold])delete o.picture;out.push({...r,was,now,sold});
   }return out;});
  for(const r of out){same(r.was,'before');same(r.now,'named');same(r.sold,'sold');assert.equal(r.back,0);}
  assert.ok(out.some(r=>r.painted>20),`the name is there to see: ${out.map(r=>r.painted)}`);
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});
