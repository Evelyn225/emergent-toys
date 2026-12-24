'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function fixture(run){const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));try{
 await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;mode='walk';room=me=freecam=null;T=10;tod=13;env(0);render(0);
  // a shop called `word`, entered as you would from the pavement outside it
  window.goIn=(kind,word)=>{const k=SHOP.findIndex((s,k)=>s?.word===word&&map[k]>0&&[1,-1,N,-N].some(d=>!map[k+d]));if(k<0)throw Error('no '+word);
   const x=k%N,y=k/N|0,[nx,ny]=[[1,0],[-1,0],[0,1],[0,-1]].find(([a,b])=>!map[idx(x+a,y+b)]);enterRoom(kind,{word,cell:[x,y],ret:[x+.5+nx*.7,y+.5+ny*.7,0]},ROOM_DEFS[kind].entry||[3,3,0]);return{nx,ny};};});
 await run(p);assert.deepEqual(errors,[]);
}finally{await p.close();}}

test('every ordinary shop has glazed doors standing in its own doorway, and none of it blocks the way out',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const bad=[];let n=0;
  for(const kind of Object.keys(ROOM_DEFS)){const d=ROOM_DEFS[kind];if(d.doorWall||d.home||SHOP_DOOR_OWN.has(kind)||!d.grid.at(-1).includes('DD'))continue;
   try{enterRoom(kind,{word:kind.toUpperCase(),neon:CYAN,ret:[20.3,33.4,0],cell:[20,33]},d.entry||[3,3,0]);}catch(e){bad.push([kind,e.message]);continue;}
   const doors=room.props.filter(o=>o.shopDoor);if(!doors.some(o=>o.shopDoor.wall===1)){bad.push([kind,'no door']);continue;}n++;
   for(const o of doors){const row=o.shopDoor.wall>0?room.H-1:0;if(roomAt(o.x-.5,row)!=='D'||roomAt(o.x+.5,row)!=='D')bad.push([kind,'door beside its doorway',o.x]);
    if(o.box||!o.walk)bad.push([kind,'solid door']);
    for(const q of o.shopDoor.parts){const y=o.y+q.box.y;if(o.shopDoor.wall>0?y-q.box.hw>room.H-1:y+q.box.hw<1)bad.push([kind,'a part inside the wall',q.role]);if(Math.abs(q.box.x)+q.box.hl>1.0001)bad.push([kind,'wider than the doorway',q.role]);}}}
  return{bad:bad.slice(0,8),n};});
 assert.deepEqual(r.bad,[]);assert.ok(r.n>60,'rooms: '+r.n);
}));

test('through the glass is the street the shop stands on, in solid cells, and it moves as you do',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const bad=[];
  for(const [kind,word] of [['cafe','CAFE'],['diner','DINER'],['deli','DELI'],['books','BOOKS']]){const {nx,ny}=goIn(kind,word),v=shopDoorOutside(room,1);
   if(!v||map[idx(Math.floor(v.x),Math.floor(v.y))]){bad.push([word,'looks out from inside a building']);continue;}
   if(Math.hypot(v.x-room.ret[0],v.y-room.ret[1])>1.2)bad.push([word,'another street']);
   const door=room.shopDoors[0],glass=()=>{const out=[];let typed=0;people.length=0;env(0);render(0);const g=shopDoorGlass;shopDoorGlass=(i,...o)=>{const k=g(i,...o);if(k){out.push(BG[i]);if(CH[i]!==' ')typed++;}return k;};try{render(0);}finally{shopDoorGlass=g;}return{out,typed};};
   px=door.x;py=room.H-2.6;a=Math.PI/2;pitch=0;const one=glass();px=door.x-1.2;const two=glass();
   if(one.out.length<40)bad.push([word,'no glass',one.out.length]);if(one.typed||two.typed)bad.push([word,'typed characters in the glass']);
   if(new Set(one.out).size<2)bad.push([word,'one flat colour']);if(one.out.join()===two.out.join())bad.push([word,'a painted view']);}
  return bad;});
 assert.deepEqual(r,[]);
}));

test('the garage and the game rooms are solid: next to nothing typed on any wall or machine, and you can stand at each machine',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const bad=[];
  for(const kind of ['garage','pachinko','cranes','arcade']){enterRoom(kind,{word:kind.toUpperCase(),neon:RED,ret:[20.3,33.4,0],cell:[20,33]},[3,3,0]);people.length=0;
   let typed=0,all=0;for(const [x,y] of [[room.W/2,room.H/2+.4],[2,room.H-2],[room.W-2.2,3]])for(const an of [0,1.57,3.14,4.71]){px=x;py=y;a=an;pitch=0;env(0);render(0);
    for(let i=0;i<cols*rows;i++){all++;if('=-|*@o.~#7/\\+%'.includes(CH[i])&&CH[i]!==' ')typed++;}}
   if(typed/all>.02)bad.push([kind,+(typed/all).toFixed(3)]);
   for(const m of room.props.filter(o=>o.pachi||o.crane)){const fy=m.fy??1;if(m.pachi&&Math.abs(m.box.hw-.25)>1e-9)bad.push('pachinko footprint');if(!free(m.cx,m.cy+fy*.75))bad.push([kind,'nowhere to stand',m.cx,m.cy]);}}
  enterRoom('garage',{word:'TIRES',neon:RED,ret:[20.3,33.4,0],cell:[20,33]},[3,3,0]);
  const car=room.props.find(o=>o.liftedCar),posts=room.props.filter(o=>o.liftPost);if(!car||posts.length!==2)bad.push('no car on the lift');
  if(!free(6.5,5.6))bad.push('no room beside the lift');
  return bad;});
 assert.deepEqual(r,[]);
}));

test('each arcade cabinet plays its own game on its screen, and it moves',()=>fixture(async p=>{
 const r=await p.evaluate(()=>[0,1,2,3].map(k=>{const shot=t=>{T=t;const o=[];for(let y=0;y<16;y++)for(let x=0;x<20;x++)o.push(arcadeScreen(k,(x+.5)/20,(y+.5)/16));return o;};const a=shot(3),b=shot(3.6);return{bad:[...a,...b].some(c=>!Number.isInteger(c)||c<0||c>254),moved:a.some((c,i)=>c!==b[i]),same:a.join()};}));
 assert.ok(r.every(s=>!s.bad&&s.moved),JSON.stringify(r.map(({bad,moved})=>({bad,moved}))));assert.equal(new Set(r.map(s=>s.same)).size,4);
}));
