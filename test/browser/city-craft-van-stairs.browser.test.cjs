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

test('fins sweep back and taper; none is a plain rectangle',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const out={};const plate=craftPlate;
  for(const [name,T_] of [...Object.entries(PLANE_TYPES).filter(([,t])=>!t.heli),['fighter',FIGHTER_T]]){let fin=null;
   craftPlate=(o,F,side,off,b,t,root,tip,...x)=>{if(!side&&!off&&t-b>T_.tail*.9)fin={sweep:root[0]-tip[0],taper:(tip[0]-tip[1])/(root[0]-root[1])};return plate(o,F,side,off,b,t,root,tip,...x);};
   const cells=alone(()=>drawPlaneCraft({id:1,yaw:1.57,pitch:0,roll:0,z:0,v:0},T_,T_.len*1.2,0));out[name]={...fin,cells:cells.length,typed:cells.filter(c=>c[4]!==' ').length};}
  craftPlate=plate;return out;});
 for(const [name,q] of Object.entries(r))assert.ok(q.sweep>0&&q.taper<.85&&q.cells>60&&!q.typed,name+JSON.stringify(q));
}));

test("the Skylark's propeller has two blades you can see, that turn when the engine's on",()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const at_=(t,engine)=>{T=t;const box=drawOBox;let cells=[];
   ZB.fill(Infinity);drawOBox=(x,y,z,A,E,sh)=>box(x,y,z,A,E,(i,t2,L)=>{const ok=sh(i,t2,L);if(ok)cells.push(i);return ok;});
   try{drawPlaneCraft({id:1,yaw:Math.PI,pitch:0,roll:0,z:0,v:0,engine},PLANE_TYPES.prop,1,0);}finally{drawOBox=box;}return cells;};
  const off=at_(10,false),off2=at_(10.05,false),on=at_(10,true),on2=at_(10.05,true),same=(x,y)=>x.length===y.length&&x.every((v,k)=>v===y[k]);
  return{off:off.length,on:on.length,still:same(off,off2),turns:!same(on,on2)};});
 assert.ok(r.off>=10&&r.on>r.off,JSON.stringify(r));assert.ok(r.still&&r.turns,JSON.stringify(r));
}));

test('the helicopter has a framed canopy with the seats inside, and a pilot only while it flies',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const see=spin=>alone(()=>drawHeliModel([.45,0,eye],craftFrame(2.6,0,0),1,{body:RED,stripe:WHITE,rotor:.5,spin,ang:1.57,id:1}));
  const look=heliInside;let hits=0,flown=0;heliInside=(...q)=>{const h=look(...q);if(h)hits++;if(h&&h[0]===BLUE)flown++;return h;};
  const parked=see(0),parkedHits=hits,parkedPilot=flown;hits=flown=0;const flying=see(1);heliInside=look;
  return{glass:count(parked,CYAN),seats:count(parked,BRICK),parkedHits,parkedPilot,flown,typed:[...parked,...flying].filter(c=>c[4]!==' ').length};});
 assert.ok(r.glass>40&&r.seats>8&&r.parkedHits>20,JSON.stringify(r));assert.equal(r.parkedPilot,0);assert.ok(r.flown>0,JSON.stringify(r));assert.equal(r.typed,0);
}));

test('a van has windows in its back doors, a sliding door on the right only, and a load space flush with its tail',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const van=(yaw,over={})=>{const m={id:7,kind:'car',type:'van',body:WHITE,v:0,x:px+.45,y:py,parked:true,dmg:0,...over},c=Math.cos(yaw),s=Math.sin(yaw);return alone(()=>drawVehicleBody(m,.45,0,c,s));};
  const shade=vanShade;const rails={3:0,4:0};let back=0;vanShade=(i,L,m,f,u,v,w,fp,lvB,paint)=>{const ok=shade(i,L,m,f,u,v,w,fp,lvB,paint);if(f===2)back=Math.min(back,u);
    if(f>2&&u>-.2&&u<-.12&&Math.abs(w-VAN.rail)<.003&&(BG[i]>>4)===GRAY)rails[f]++;return ok;};
  const rear=van(0),left=van(Math.PI/2),right=van(-Math.PI/2),glass=count(rear,CYAN),rearWreck=van(0,{wrecked:true}),mirrored=[count(left,GRAY),count(right,GRAY)];vanShade=shade;
  return{glass,back,rails,wreckGlass:count(rearWreck,CYAN),hl:vehicleDims({kind:'car',type:'van'})[0],mirrored};});
 assert.ok(r.glass>12,JSON.stringify(r));assert.equal(r.wreckGlass,0);assert.ok(Math.abs(r.back+r.hl)<.005,JSON.stringify(r));
 assert.ok(r.rails[4]>0&&r.rails[3]===0,JSON.stringify(r));
}));

test("the el stairs' rails are unbroken lines, not typed slashes, and the turnstile shows green once you've swiped",()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const st=EL_STATIONS[1].stairs[0],at=(u,v)=>[st.ox+st.c*(st.off+u)+st.ax*v,st.oy+st.s*(st.off+u)+st.ay*v];const out={typed:0,gaps:0,cells:0};
  // the top rail alone, from across the street and from the foot: a cell in every column between its ends
  for(const [u,v,tu,tv] of [[-.4,1.3,-.4,.2],[-1.5,.75,-.5,.27]]){[px,py]=at(u,v).map(worldCoord);const [tx,ty]=at(tu,tv);a=Math.atan2(rel(ty-py),rel(tx-px));pitch=.12;env(0);render(0);
   const cells=alone(()=>drawElStairs(st));out.cells+=cells.length;out.typed+=cells.filter(c=>'/\\|-_=#'.includes(c[4])&&c[4]!==' ').length;
   const keep=drawBox;let line;try{drawBox=()=>{};line=alone(()=>drawElStairs(st));}finally{drawBox=keep;}
   const cs=new Set(line.map(c=>c[0])),lo=Math.min(...cs),hi=Math.max(...cs);for(let c=lo;c<=hi;c++)if(!cs.has(c))out.gaps++;}
  [px,py]=at(ELS.u0-.35,.27).map(worldCoord);a=Math.atan2(st.s,st.c);pitch=-.1;const lamp=()=>{const c=alone(()=>drawElStairs(st));return[count(c,RED),count(c,GREEN)];};
  env(0);render(0);elPass=null;out.shut=lamp();elPass={st};out.open=lamp();elPass=null;return out;});
 assert.ok(r.cells>300,JSON.stringify(r));assert.equal(r.typed,0);assert.equal(r.gaps,0);
 assert.ok(r.shut[0]>0&&r.open[0]===0&&r.open[1]>r.shut[1],JSON.stringify(r));
}));
