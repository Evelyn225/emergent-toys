'use strict';
// A room's walls, floor and ceiling painted by several threads (gridRoom in city/render-workers.js) have to be the same as
// painted by one. What a painter reads that changes while you're in a room must get to the workers.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),http=require('node:http'),{chromium}=require('playwright');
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
// inside: the workers' first frame is in a room, not the street
async function open(inside=''){
 const p=await browser.newPage({viewport:{width:960,height:540}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(url);
 await p.evaluate(async inside=>{
  devFree();settings.detail='high';settings.overlap=false;applySettings();paused=false;room=me=null;mode='walk';T=26;tod=13;weather='clear';env(0);
  const home=[px,py,a];window.wait=ms=>new Promise(r=>setTimeout(r,ms));window.outside=()=>{mode='walk';room=null;[px,py,a]=home;pitch=0;};
  window.floorOf=kind=>{const g=ROOM_DEFS[kind].grid,out=[];for(let y=0;y<g.length;y++)for(let x=0;x<g[y].length;x++)if(g[y][x]==='.')out.push([x+.5,y+.5]);return out;};
  window.goIn=(kind,more={},at=null)=>{
   outside();env(0);const o=floorOf(kind);
   enterRoom(kind,{word:kind.toUpperCase(),ret:[...home],st:0,t0:T-12,opts:[1,2,3],dest:null,track:0,until:T+60,below:{word:'LIGHTHOUSE',ret:[...home]},cell:[Math.floor(home[0]),Math.floor(home[1])],...(kind==='hotelroom'&&{lobby:{word:'HOTEL',ret:[...home]}}),...more},at||ROOM_DEFS[kind].entry||[...o[0],0]);env(0);
  };
  window.lookFrom=v=>{const o=floorOf(room.kind);[px,py]=o[Math.floor(hash(v,1,81)*o.length)];a=hash(v,2,81)*6.283;pitch=(hash(v,3,81)-.5)*.5;};
  if(inside)goIn(inside);
  GRID.late=20000;gridStart(1);while(!GRID.live&&!GRID.off)await wait(50);
  const split=gridCity,take=gridTake,keys=['CH','COL','BG','ZB','FL','NOGLOW'],now=()=>({CH,COL,BG,ZB,FL,NOGLOW});
  // the room in front of you, once on this thread and once wholly on the worker: how many cells differ, and the first few
  window.bothWays=()=>{
   let out;
   gridCity=()=>{
    gridPaint(0,cols);const one={};for(const k of keys)one[k]=now()[k].slice();const base=BASE.join(),seen=JSON.stringify(lookHit);
    gridTake=()=>-1;try{split();}finally{gridTake=take;}
    const many=now(),bad=[];let n=0;
    for(let i=0;i<cols*rows;i++)for(const k of keys)if(one[k][i]!==many[k][i]&&!(k==='COL'&&CH[i]===' ')&&n++<4)bad.push([k,i%cols,i/cols|0,one[k][i],many[k][i]]);
    out={split:GRID.split,n,bad,edge:base===BASE.join()&&seen===JSON.stringify(lookHit),picture:one};
   };
   try{render(0);}finally{gridCity=split;}
   return out;
  };
 },inside);
 return{p,errors};
}
const same=(r,what)=>assert.ok(r.split&&r.n===0&&r.edge,`${what}: ${r.split?'':'not drawn by the worker, '}${r.n} cells differ, ${JSON.stringify(r.bad)}${r.edge?'':', the walls\' feet or what\'s ahead'}`);

test('every room looks the same drawn by workers, and only three have to be left to one thread',async()=>{
 const{p,errors}=await open('kissaten');try{
  const out=await p.evaluate(()=>{
   const out=[];let k=0;
   for(const kind of Object.keys(ROOM_DEFS)){
    tod=[13,22,18.5,3][k%4];goIn(kind);
    for(let v=0;v<2;v++){for(let i=0;i<10;i++){const was=[px,py,a];loop(t0+40,true,false);[px,py,a]=was;}if(mode!=='room'||room.kind!==kind)goIn(kind);lookFrom(k*3+v);const r=bothWays();delete r.picture;out.push({kind,...r});} // (some of the game goes by first)
    k++;
   }return out;});
  const here=[...new Set(out.filter(r=>!r.split).map(r=>r.kind))].sort();
  assert.deepEqual(here,['islandhome','islandshelter','lift']);assert.ok(out.length>220);
  for(const r of out)if(!here.includes(r.kind))same(r,r.kind);
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});

test('what changes while you\'re in a room reaches the workers',async()=>{
 const{p,errors}=await open();try{
  const out=await p.evaluate(()=>{
   const face=(x,y,an,tilt=0)=>{[px,py]=[x,y];a=an;pitch=tilt;},N_=-Math.PI/2,S_=Math.PI/2;
   const H=k=>ROOM_DEFS[k].grid.length,W=k=>ROOM_DEFS[k].grid[0].length;
   const planes=aircraft.slice(),gate=TERMINAL_GATE_X[1];
   // each: a room and where to look, then the change. The picture has to differ, or it shows nothing
   const cases={
    'the lights off':[()=>{goIn('kissaten');lookFrom(4);},()=>flipLights()],
    'and on again':[()=>{},()=>flipLights()],
    'a home\'s lamps':[()=>{const k=SHOP.findIndex((sh,i)=>sh&&sh.kind===SHOP_APTS&&map[i]);owned.homes.push({cell:k,kind:'home_loft'});goIn('loft',{cell:[k%N+.5,Math.floor(k/N)+.5]});lookFrom(3);},()=>{const h=homeRecord(room);h.lights={};room.def.lamps.forEach((_,k)=>h.lights['fixed'+k]=false);updateHomeLights();}],
    'share prices':[()=>{goIn('exchange');face(6,9,N_,.05);},()=>{for(const s of STOCKS)s.price*=1.31;}],
    'the ticker':[()=>{},()=>{T+=1.5;}],
    'a plane at the gate':[()=>{aircraft.length=0;goIn('terminal');face(gate+1,5,N_);},()=>{aircraft.push({type:'airliner',gate:1,state:'parked'});}],
    'a car at the pumps':[()=>{goIn('gas',{gas:GAS_STATIONS[0]});face(4.5,H('gas')-2,S_);window.pulledIn=cars.find(c=>c.kind==='car'&&!playerCar(c)&&!c.parked);pulledIn.pit=null;},()=>{const st=GAS_STATIONS[0];Object.assign(pulledIn,{x:st.x0+1.5,y:st.y0+1,hx:1,hy:0,pit:{st,lane:0}});}],
    'another shop of the same kind':[()=>{pulledIn.pit=null;goIn('bakery',{word:'BAKERY'});face(W('bakery')/2,H('bakery')-2,N_,.1);},()=>{const at=[px,py,a,pitch];goIn('bakery',{word:'CRUMBS',neon:GREEN});[px,py,a,pitch]=at;}],
    'the hour, through a shop\'s door':[()=>{goIn('bodega');const d=ROOM_DEFS.bodega.grid,y=d.findIndex(l=>l.includes('D')),x=d[y].indexOf('D');face(x+.6,y?y-1.5:2.5,y?S_:N_);},()=>{tod=23;env(0);}],
    'which floor the lift\'s at':[()=>{tod=13;goIn('hotel');render(0);room.liftCar||=lobbyLift(room);face(liftAt(room),3.2,N_,.35);Object.assign(room.liftCar,{pos:0,dest:1,st:'moving'});},()=>{room.liftCar.pos=1;}],
   };
   const flipLights=()=>{room.lightsOff=!room.lightsOff;room.homeBaseLight??=room.def.light;room.def={...room.def,light:room.homeBaseLight*(room.lightsOff?ROOM_DIM:1)};};
   const out=[];
   for(const[what,[before,after]]of Object.entries(cases)){
    before();T+=.016;const x=bothWays();after();T+=.016;const y=bothWays();let changed=0;
    for(let i=0;i<cols*rows;i++)if(['CH','COL','BG'].some(k=>x.picture[k][i]!==y.picture[k][i]))changed++;
    delete x.picture;delete y.picture;out.push({what,x,y,changed});
   }
   aircraft.length=0;aircraft.push(...planes);
   // with its doors open, who's in it is lit from a list the painting makes: that's left to this thread
   Object.assign(room.liftCar,{pos:0,dest:0,st:'idle'});
   const ajar=[],doors=open=>{room.liftCar.open=open;liftLeaves(room,open);const r=bothWays();delete r.picture;return r;};ajar.push(doors(.8).split);
   // shut again it's shared again, with all that using it leaves behind: its doors, the landing it's been to, and in multiplayer who's been heard from
   const shut=[doors(0)];room.liftCar.landing=landingAt(room,room.liftCar,1);shut.push(doors(0));netLiftShare(room.liftCar,'test:1:1');shut.push(doors(0));netLifts.clear();
   // the home on the floor that isn't there: it's got the lobby with it, and somewhere you can't walk
   goIn('bellehome',{extra:{lobby:{props:[()=>0]}}});room.def={...room.def,block:()=>false};lookFrom(5);const extra=bothWays();delete extra.picture;
   // and what can't be sent isn't got wrong, only not shared
   room.odd={f(){}};const odd=bothWays().split;delete room.odd;
   return{out,ajar,shut,extra,odd};});
  for(const r of out.out){same(r.x,`before ${r.what}`);same(r.y,r.what);}
  assert.deepEqual(out.out.filter(r=>!r.changed).map(r=>r.what),[],'each of them shows');
  same(out.extra,'the extra floor');
  assert.deepEqual([out.ajar,out.odd],[[false],false]);out.shut.forEach((r,k)=>same(r,'the lift shut again '+k));
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});

test('overlapped in a room: the picture before, whole, and dropped at a door, a light switch or the lift',async()=>{
 const{p,errors}=await open();try{
  const r=await p.evaluate(async()=>{
   settings.overlap=true;const real=gridCity,out=[],doors=[];let prev=null;
   const frame=()=>{let r;gridCity=()=>{
     gridPaint(0,cols);const one={cam:[px,py,a,pitch,eye].join(),bg:BG.slice(),ch:CH.slice(),z:ZB.slice()};real();
     const want=GRID.lagging?prev:one;let n=0;for(let i=0;i<cols*rows;i++)if(want.bg[i]!==BG[i]||want.ch[i]!==CH[i]||want.z[i]!==ZB[i])n++;
     r={lagging:GRID.lagging,split:GRID.split,n,cam:want.cam===[px,py,a,pitch,eye].join()};prev=one;};
    const at=[px,py,a,pitch].join();try{render(0);}finally{gridCity=real;}r.back=at===[px,py,a,pitch].join()&&!GRID.back;return r;};
   for(const kind of['diner','station','grandhotel']){goIn(kind);lookFrom(2);for(let i=0;i<5;i++){a+=.03;px+=.004;T+=.016;const r=frame();out.push({kind,i,...r});await wait(5);}}
   const step=async(what,f)=>{for(let i=0;i<4;i++){frame();await wait(15);}const was=GRID.lagging;f();doors.push({what,was,...frame()});};
   goIn('diner');
   await step('out of the door',()=>outside());
   await step('in at another',()=>goIn('bakery'));
   await step('into the next of the same',()=>goIn('bakery'));
   await step('the lights',()=>{room.homeBaseLight??=room.def.light;room.def={...room.def,light:room.def.light*.2};});
   goIn('hotel');render(0);room.liftCar||=lobbyLift(room);room.liftCar.open=0;await step('the lift opening',()=>{room.liftCar.open=.5;});
   room.liftCar.open=0;await step('the lift car',()=>goIn('lift',{car:room.liftCar,lobby:room}));
   return{out,doors};});
  for(const o of r.out)assert.ok(o.split&&o.n===0&&o.cam&&o.back&&o.lagging===o.i>0,JSON.stringify(o));
  for(const o of r.doors)assert.ok(o.was&&!o.lagging&&o.n===0&&o.back,JSON.stringify(o));
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});
