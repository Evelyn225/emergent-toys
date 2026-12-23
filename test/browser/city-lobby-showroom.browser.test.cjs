'use strict';
// The Grand Hotel's lobby furnished as a grand hotel's, and the car dealership as a real showroom.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function city(run){const p=await browser.newPage({viewport:{width:1000,height:600}}),errors=[];p.on('pageerror',e=>errors.push(e.message));try{
 await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;mode='walk';room=me=null;T=10;weather='clear';tod=14;env(0);render(0);});
 await run(p);assert.deepEqual(errors,[]);}finally{await p.close();}}

test('the Grand Hotel lobby: rugs, two sitting areas with armchairs and lamps, a colonnade, chandeliers, a concierge, guests, lifts',()=>city(async p=>{
 const r=await p.evaluate(()=>{enterRoom('grandhotel',{word:'GRAND HOTEL',ret:[100,100,0]},[12,15.4,-Math.PI/2]);
  const P=room.props,seats=P.filter(q=>q.seat).length,guests=P.filter(q=>q.fig).length,cols=P.filter(q=>q.hotelColumn).length,lamps=P.filter(q=>q.hotelChandelier).length,concierge=P.some(q=>q.concierge);
  const rugs=P.filter(q=>q.walk&&q.box&&q.box.z1<=.02).length;
  // the right-hand wall has the lift doors in brass
  let brass=0;for(const y of [GRAND_LIFTS[0],GRAND_LIFTS[1]])for(const z of [.5,1.2,2]){room.def.wall(0,y+.2,.01,z,3,room.W-1,8,8);if((BG[0]>>4)===YEL)brass++;}
  // from the doors you see the warm walls and gilt, not bare grey
  px=12;py=15.4;a=-Math.PI/2;pitch=-.05;render(0);let grey=0,warm=0;for(let i=0;i<BG.length;i++){const b=BG[i]>>4;if(b===GRAY)grey++;if(b===BRICK||b===YEL||b===STONE||b===RED)warm++;}
  return{seats,guests,cols,lamps,concierge,rugs,brass,warm:warm/BG.length};});
 assert.ok(r.seats>=10,'seats: '+r.seats);assert.ok(r.guests>=6,'guests: '+r.guests);assert.ok(r.cols>=6&&r.lamps>=3);assert.ok(r.concierge);
 assert.ok(r.rugs>=3,'rugs');assert.equal(r.brass,6,'lift doors');assert.ok(r.warm>.35,'warm finishes: '+r.warm.toFixed(2));
}));

test('the car showroom: three full-size cars (one turning), a price on each, the dealer\'s wall, room to walk round them',()=>city(async p=>{
 const r=await p.evaluate(()=>{enterRoom('showroom',{word:'CARS',neon:RED,ret:[100,100,0]},[9,11.4,-Math.PI/2]);
  const cars=room.props.filter(q=>q.showroomCar),prices=room.props.filter(q=>q.showroomPrice).length;
  px=9;py=11.4;a=-Math.PI/2;pitch=-.1;render(0);const one=Int16Array.from(BG);T+=5;render(0);let turned=0;for(let i=0;i<BG.length;i++)if(BG[i]!==one[i])turned++;
  return{W:room.W,H:room.H,cars:cars.length,prices,turned,route:roomPath(9,11.4,14.5,3.4).length>0};});
 assert.ok(r.W>=18&&r.H>=13);assert.equal(r.cars,3);assert.equal(r.prices,3);assert.ok(r.turned>50,'the turntable turns: '+r.turned);assert.ok(r.route,'a way through to the desk');
}));

test('the car showroom: a wide way round the turning car on both sides, and its platform seen from every angle',()=>city(async p=>{
 const r=await p.evaluate(()=>{enterRoom('showroom',{word:'CARS',neon:RED,ret:[100,100,0]},[9,11.4,-Math.PI/2]);
  // the narrowest open floor beside the turning car, level by level, on each side of it
  const [mx,my]=SHOWROOM_MIDDLE,gap=side=>{let least=99;for(let y=my-2;y<=my+2;y+=.1){let best=0,run=0;for(let d=0;d<8;d+=.05){if(free(mx+side*d,y)){run+=.05;best=Math.max(best,run);}else run=0;}least=Math.min(least,best);}return least;};
  // from where only its near edge is in view: standing by it, looking along it
  const table=room.props.find(q=>q.walk&&q.x===mx&&q.y===my);let seen=0,drawn=0;table.draw=(d=>(...o)=>{drawn++;return d(...o);})(table.draw);render(0);
  for(let k=0;k<12;k++){const t=k*Math.PI/6;px=mx+Math.cos(t)*2.75;py=my+Math.sin(t)*2.75;a=t+Math.PI/2;pitch=-.4;drawn=0;render(0);seen+=drawn?1:0;}
  return{left:gap(-1),right:gap(1),seen,reach:table.reach};});
 assert.ok(r.left>1.4&&r.right>1.4,'room to walk by: '+JSON.stringify(r));assert.ok(r.reach>=2.7,'its whole width counted: '+r.reach);assert.equal(r.seen,12,'drawn from all round');
}));
