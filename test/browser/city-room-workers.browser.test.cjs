'use strict';
// A room's walls, floor and ceiling painted by several threads (gridRoom in city/render-workers.js) have to be the same as
// painted by one. What a painter reads that changes while you're in a room must get to the workers. So does its furniture
// (city/render-furniture.js), but for what they haven't been told of: that has to stay with the page's own thread.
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
  // frames until each piece of furniture's been compared with the worker's
  window.settle=async()=>{let f=0;for(;f<250&&(f<4||GRID_PIECES.next<GRID_PIECES.made.length);f++){render(0);await wait(1);}let was=-1;while(was!==(was=GRID_PIECES.now?.length??0)){for(let i=0;i<4;i++){await wait(12);render(0);}}await wait(3);return f<250;};
  // the finished picture, people and furniture and all, once from the worker and once from this thread. (Twice each: what's not the same twice moves by itself)
  window.wholePicture=()=>{
   const show=present,take=gridTake,city=gridCity,keys=['CH','COL','BG','ZB','ZBG'];let snap;present=()=>{const n={CH,COL,BG,ZB,ZBG};snap={};for(const k of keys)snap[k]=n[k].slice();};
   const shot=()=>{render(0);return snap;};let m1,m2,o1,o2,drawn,split;
   try{gridTake=()=>-1;m1=shot();m2=shot();split=GRID.split;drawn=GRID.drawn?[...GRID.drawn]:[];gridTake=take;gridCity=()=>{GRID.split=false;GRID.drawn=null;gridColumns(ROOMW,false,0,cols,null);};o1=shot();o2=shot();}finally{present=show;gridTake=take;gridCity=city;}
   let n=0,own=0;const bad=[];
   for(let i=0;i<cols*rows;i++){if(keys.some(k=>m1[k][i]!==m2[k][i]||o1[k][i]!==o2[k][i])){own++;continue;}let d=false;for(const k of keys)if(m2[k][i]!==o2[k][i]&&!(k==='COL'&&o2.CH[i]===' '&&m2.CH[i]===' ')){d=true;if(bad.length<4)bad.push([k,i%cols,i/cols|0,o2[k][i],m2[k][i]]);}if(d)n++;}
   return{split,n,own,bad,drawn,cells:cols*rows,picture:o2};
  };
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
     const as=list=>{gridPiecesReady(list);gridPaint(0,cols);gridPiecesReady(null);return{bg:BG.slice(),ch:CH.slice(),z:ZB.slice()};},bare=as(null);as(GRID_PIECES.room===room?GRID_PIECES.now:null);const one={cam:[px,py,a,pitch,eye].join(),bg:BG.slice(),ch:CH.slice(),z:ZB.slice(),drawn:GRID_PIECES.room===room&&GRID_PIECES.now?.length||0};real();
     const want=GRID.lagging?prev:GRID.split?one:{...one,...bare,drawn:0};let n=0;for(let i=0;i<cols*rows;i++)if(want.bg[i]!==BG[i]||want.ch[i]!==CH[i]||want.z[i]!==ZB[i])n++;
     r={lagging:GRID.lagging,split:GRID.split,n,pieces:GRID.drawn?.size||0,asked:want.drawn,cam:want.cam===[px,py,a,pitch,eye].join()};prev=one;};
    const at=[px,py,a,pitch].join();try{render(0);}finally{gridCity=real;}r.back=at===[px,py,a,pitch].join()&&!GRID.back;return r;};
   for(const kind of['diner','station','grandhotel']){goIn(kind);lookFrom(2);settings.overlap=false;await settle();settings.overlap=true;for(let i=0;i<5;i++){a+=.03;px+=.004;T+=.016;const r=frame();out.push({kind,i,...r});await wait(5);}}
   const step=async(what,f)=>{settings.overlap=false;await settle();settings.overlap=true;for(let i=0;i<4;i++){frame();await wait(15);}const was=GRID.lagging;f();doors.push({what,was,...frame()});};
   goIn('diner');
   await step('out of the door',()=>outside());
   await step('in at another',()=>goIn('bakery'));
   await step('into the next of the same',()=>goIn('bakery'));
   await step('the lights',()=>{room.homeBaseLight??=room.def.light;room.def={...room.def,light:room.def.light*.2};});
   goIn('hotel');render(0);room.liftCar||=lobbyLift(room);room.liftCar.open=0;await step('the lift opening',()=>{room.liftCar.open=.5;});
   room.liftCar.open=0;await step('the lift car',()=>goIn('lift',{car:room.liftCar,lobby:room}));
   return{out,doors};});
  for(const o of r.out)assert.ok(o.split&&o.n===0&&o.cam&&o.back&&o.lagging===o.i>0&&o.pieces>5&&o.pieces===o.asked,JSON.stringify(o));
  for(const o of r.doors)assert.ok(o.was&&!o.lagging&&o.n===0&&o.back,JSON.stringify(o));
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});

for(const part of[0,1,2])test(`the furniture looks the same drawn by workers, in every room (${part+1} of 3)`,async()=>{
 const{p,errors}=await open();try{
  const out=await p.evaluate(async part=>{
   const out=[],kinds=Object.keys(ROOM_DEFS).filter(k=>!GRID_ROOM_HERE.has(k)&&k!=='stadium'); // (nothing of the ground's is shared, and the players are never where they were)
   for(let k=part;k<kinds.length;k+=3){
    const kind=kinds[k];T=1000+k*50;tod=[13,22,18.5,3][k%4];goIn(kind);const settled=await settle();
    for(let v=0;v<3;v++){lookFrom(k*3+v);T+=.05;env(0);const r=wholePicture();delete r.picture;r.drawn=r.drawn.length;out.push({kind,settled,made:GRID_PIECES.made.length,...r});await wait(0);}
   }return out;},part);
  // (someone walking right past you changes several hundred cells between one shot and the next)
  for(const r of out)assert.ok(r.settled&&r.split&&r.n===0&&r.own<r.cells/4,`${r.kind}: ${r.n} cells differ, ${JSON.stringify(r.bad)}, ${r.own} by themselves${r.settled?'':', never all compared'}`);
  const sum=k=>out.reduce((s,r)=>s+r[k],0);assert.ok(sum('drawn')>.8*sum('made'),`most of it's theirs to draw: ${sum('drawn')} of ${sum('made')}`);
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});

test('furniture that changes is drawn as it is now, not as the workers have it',async()=>{
 const{p,errors}=await open();try{
  const out=await p.evaluate(async()=>{
   const out=[],theirs=o=>GRID_PIECES.now?.includes(GRID_PIECES.made.indexOf(o)),see=o=>{const[x,y]=o.draw?[o.x,o.y]:[o.box.x,o.box.y];const at=floorOf(room.kind).map(q=>[Math.abs(near(...q,x,y)-2.2),q]).sort((s,t)=>s[0]-t[0])[0][1];[px,py]=at;a=Math.atan2(y-py,x-px);pitch=-.15;};
   const pieces=f=>room.props.filter(f),diff=(x,y)=>{let n=0;for(let i=0;i<cols*rows;i++)if(['CH','COL','BG'].some(k=>x[k][i]!==y[k][i]))n++;return n;};
   // the first of these with nothing in front of it: taking it away has to show
   const inView=list=>list.find(o=>{see(o);const x=wholePicture().picture;o.hidden=true;const y=wholePicture().picture;o.hidden=false;return diff(x,y)>30;});
   // `find` it, see that it's the workers', `change` it: the very next picture has to be right, and to be different
   const step=async(what,find,change,after=null)=>{
    await settle();const o=find();see(o);T+=.016;await settle();const was=theirs(o),x=wholePicture();change(o);const y=wholePicture();
    const r={what,was,before:x.n,after:y.n,bad:y.bad,changed:diff(x.picture,y.picture)};if(after){await settle();r.later=after(o,theirs);}out.push(r);
   };
   goIn('laundry',{cell:[5,5]});
   await step('your washing goes in',()=>pieces(q=>q.laundryWasher)[1],o=>{wash={cell:[5,5],n:o.laundryWasher.n,done:T+100,told:true};});wash=null;
   goIn('hotelroom');
   await step('a flush',()=>pieces(q=>q.bathroomToilet)[0],()=>{flushT=T;},(o,theirs)=>{T+=5;render(0);render(0);return true;});
   goIn('diner');const solid=q=>!q.fig&&!q.tick&&!q.through&&(q.draw||q.box)&&theirs(q);
   await step('one taken away',()=>inView(pieces(solid)),o=>{room.props=room.props.filter(q=>q!==o);});
   await step('one hidden',()=>inView(pieces(solid)),o=>{o.hidden=true;});
   goIn('books');
   await step('one moved',()=>inView(pieces(q=>solid(q)&&q.draw)),o=>{o.x+=.4;});
   await step('one pressing E changes',()=>inView(pieces(q=>solid(q)&&q.draw)),o=>{const d=o.draw;o.draw=(x,y,s)=>{d(x,y,s);drawBox(boxAt(x,y,1,0,.3,.3,1,1.3),(i,t,L)=>{BG[i]=C(RED,9);set(i,' ',0);return true;});};interact();});
   // one nobody's marked, that changes by itself: found out in its turn
   goIn('diner');await settle();const o=inView(pieces(q=>solid(q)&&q.draw));see(o);await settle();const before=theirs(o),d=o.draw;o.draw=(x,y,s)=>{d(x,y,s);drawBox(boxAt(x,y,1,0,.3,.3,1,1.3),(i,t,L)=>{BG[i]=C(RED,9);set(i,' ',0);return true;});};
   let f=0;for(;f<GRID_CHECK_BEAT*(GRID_PIECES.made.length+2)&&theirs(o);f++){render(0);await wait(1);}await wait(5);const found={before,after:theirs(o),n:wholePicture().n};
   // blood goes on the floor before the furniture does
   goIn('books');await settle();const dry=GRID_PIECES.now.length;pools.push({x:px+Math.cos(a),y:py+Math.sin(a),t:T-20,at:bloodRoomKey(),scale:10,z:0});const wet=wholePicture();pools.length=0;
   // out and in again, and a second worker that knows nothing of it
   goIn('books');await settle();const again=[wholePicture()],n1=GRID_PIECES.now.length;gridStop();gridStart(2);while(GRID.live<2&&!GRID.off)await wait(50);render(0);const first=GRID_PIECES.now?.length||0;await settle();again.push(wholePicture());
   return{out,found,dry,wet:[wet.n,wet.drawn.length,wet.bad],again:again.map(r=>[r.n,r.bad]),n1,first,n2:GRID_PIECES.now.length,live:GRID.live};});
  for(const r of out.out)assert.ok(r.was&&r.before===0&&r.after===0&&r.changed>0,JSON.stringify(r));
  assert.deepEqual(out.found,{before:true,after:false,n:0});
  assert.ok(out.dry>5);assert.deepEqual(out.wet,[0,0,[]]);
  assert.deepEqual(out.again,[[0,[]],[0,[]]]);assert.ok(out.live===2&&out.first===0&&out.n1>5&&out.n2>5,JSON.stringify(out));
  assert.deepEqual(errors,[]);
 }finally{await p.close();}
});

test('a piece of furniture keeps to the columns it\'s being drawn in, and lights itself by its own surface',async()=>{
 const{p,errors}=await open();try{
  const out=await p.evaluate(()=>{
   gridStop();GRID.off=true;const bad=new Set(),unlit=new Set();let tried=0,who='';
   // (whatever direction the last thing drawn was facing: a shape has to give its own)
   const real=drawBox,way={nx:0,ny:0,nz:1};let shading=false,own=true;
   for(const k in way)Object.defineProperty(HIT,k,{get(){if(shading&&!own)unlit.add(who);return way[k];},set(v){way[k]=v;own=true;}});
   drawBox=(b,shade,ray)=>real(b,(...o)=>{shading=true;try{return shade(...o);}finally{shading=own=false;}},ray);
   for(const kind of Object.keys(ROOM_DEFS)){if(kind==='lift'||kind==='stadium')continue;goIn(kind);render(0);
    for(const q of room.props.filter(p=>!p.fig&&!p.tick&&(p.draw||p.box))){
     const[x,y]=q.draw?[q.x,q.y]:[q.box.x,q.box.y];who=kind+' '+Object.keys(q).filter(k=>!['x','y','draw','box','radius','reach','gridReach'].includes(k)).join('/');tried++;
     a=.7;dx=Math.cos(a);dy=Math.sin(a);px=x-dx*1.6;py=y-dy*1.6;ZB.fill(50);ZBG.fill(50);CH.fill('~');BG.fill(7);COL.fill(7);FAR.on=null;CLIP0=78;CLIP1=82;own=false;
     try{gridPieceDraw(q);}finally{CLIP0=0;CLIP1=Infinity;}
     for(let i=0;i<ZB.length;i++){const c=i%cols;if((c<78||c>=82)&&(ZB[i]!==50||ZBG[i]!==50||CH[i]!=='~'||BG[i]!==7||COL[i]!==7)){bad.add(who);break;}}
    }}
   return{tried,bad:[...bad],unlit:[...unlit]};});
  assert.ok(out.tried>2500,String(out.tried));assert.deepEqual(out.bad,[]);assert.deepEqual(out.unlit,[]);assert.deepEqual(errors,[]);
 }finally{await p.close();}
});
