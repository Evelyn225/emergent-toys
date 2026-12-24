'use strict';
// The barber's, the bottom of the lighthouse and a tower's lobby (city/bare-rooms.js): furnished, in solid colour, with
// room left to walk to everything you can use.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
test('each room is furnished without typed marks, and the way to the counter, the stairs and the lifts stays clear',async()=>{
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});
 await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 const r=await p.evaluate(()=>{
  const bad=[]; Math.random=()=>.99; // nobody waiting for the lift: their clothes would count as furnishing
  // (an empty room was 17 to 25 colours, and is 29 or more now; lettering drawn large in blocks, the shop's sign, isn't counted)
  settings.detail='low';resize();tod=13;weather='clear';env(0);
  for(const [kind,goals,looks] of [['barber',[[3.6,3],[7.6,4]],[[5,4.5,-1.57],[5,3.6,0],[5,3.6,3.14]]],['lighthouse',[[6.2,3],[4,5.2],[3,5]],[[6,6,-2.4],[2.6,5.2,-.7]]],['tower',[[4.5,1.7],[7,1.7],[9.5,1.7],[11.6,6.6],[3.6,5]],[[7,7,-1.57],[7,5,0],[7,5,3.14]]]]){
   enterRoom(kind,{word:kind.toUpperCase(),neon:RED,kind:0,name:kind,cell:[20,33],ret:[20.3,33.4,1.57]},[ROOM_DEFS[kind].grid[0].length/2,ROOM_DEFS[kind].grid.length-1.5,-1.57]);people.length=0;
   const step=.1,key=(x,y)=>Math.round(x/step)+','+Math.round(y/step),start=[px,py],seen=new Set([key(...start)]),queue=[start];
   if(!free(...start))bad.push([kind,'you come in stuck']);
   for(let n=0;n<queue.length;n++)for(const [u,v] of [[step,0],[-step,0],[0,step],[0,-step]]){const x=queue[n][0]+u,y=queue[n][1]+v,k=key(x,y);if(x<0||y<0||x>room.W||y>room.H||seen.has(k)||!free(x,y))continue;seen.add(k);queue.push([x,y]);}
   for(const [gx,gy] of goals)if(!queue.some(([x,y])=>Math.hypot(x-gx,y-gy)<.35))bad.push([kind,'cannot get to',gx,gy]);
   for(const [x,y,t] of looks){px=x;py=y;a=t;pitch=0;room.people&&(room.people.length=0);render(0);render(0);let n=0;for(let i=0;i<cols*rows;i++)if(CH[i]&&CH[i]!==' '&&!/[\u2580-\u259f]/.test(CH[i]))n++;const colours=new Set(BG).size;if(colours<27)bad.push([kind,t,'bare',colours]);if(n>70)bad.push([kind,t,'typed marks',n]);}
  }
  return bad;
 });
 await p.close();assert.deepEqual(errors,[]);assert.deepEqual(r,[]);
});
