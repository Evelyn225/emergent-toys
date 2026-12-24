'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function fixture(run){const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));try{
 await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;mode='walk';room=me=freecam=null;T=10;tod=13;env(0);render(0);
  window.go=(kind,x,y,an)=>{enterRoom(kind,{word:kind.toUpperCase(),neon:RED,ret:[20.3,33.4,0],cell:[20,33]},[x,y,an]);people.length=0;room.props=room.props.filter(q=>!q.fig);px=x;py=y;a=an;pitch=0;env(0);render(0);};});
 await run(p);assert.deepEqual(errors,[]);
}finally{await p.close();}}

test('the reworked rooms are painted in solid cells, whichever way you look',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const bad=[],old=new Set('=-|_~*+:#%/\\@ox^.,$&');
  for(const kind of ['courier','jade','capsule','freightlobby','bellelobby','tower','terminal','skate','potty','grandhotelheist','exchange']){
   const d=ROOM_DEFS[kind],H=d.grid.length,W=d.grid[0].length;let typed=0,all=0;
   for(const an of [0,1.57,3.14,4.71]){go(kind,W/2+.1,H/2+.3,an);for(let i=0;i<cols*rows;i++){all++;if(old.has(CH[i]))typed++;}}
   if(typed/all>.03)bad.push([kind,+(typed/all).toFixed(3)]);}
  return bad;});
 assert.deepEqual(r,[]);
}));

test("the lighthouse's lens is round glass that blazes only on the sides its beams leave by",()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const shot=(hour,t)=>{tod=hour;T=t;go('lamproom',1.7,4.4,-Math.PI/4);let bright=0,n=0;const lens=room.props.find(o=>o.draw&&o.x===3);ZB.fill(Infinity);lens.draw(3-px,3-py);for(let i=0;i<cols*rows;i++)if(Number.isFinite(ZB[i])){n++;if((BG[i]&15)>=13)bright++;}return{n,bright:bright/n};};
  const day=shot(13,10),nights=[];for(let k=0;k<8;k++)nights.push(shot(0,10+BEAM_P*k/8).bright);
  return{day,min:Math.min(...nights),max:Math.max(...nights),blocked:!free(3,3),round:free(2.2,2.2)};});
 assert.ok(r.day.n>200,JSON.stringify(r));assert.ok(r.day.bright<.02,JSON.stringify(r));assert.ok(r.max>.1&&r.max>r.min+.08,JSON.stringify(r));assert.ok(r.blocked&&r.round);
}));

test('you see into the open sleeping pods, and the view inside shifts as you walk past',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const look=y=>{go('capsule',3.5,y,Math.PI);const c={};let n=0;for(let i=0;i<cols*rows;i++){const b=BG[i]>>4;c[b]=(c[b]||0)+1;n++;}return{warm:c[WARM]/n,quilt:c[BLUE]/n,lamp:c[YEL]/n};};
  // one point on the wall, in an open pod, from two places: a painted panel would be the same from both
  go('capsule',3.5,4,Math.PI);const seen=y=>{py=y;px=3.5;const out=[];for(let u=1;u<11;u+=.05)for(let z=1.3;z<2.3;z+=.1){capsuleWall(0,u,.01,z,2.5,0,Math.floor(u),7);out.push(BG[0]);}return out;};
  const A=seen(3),B=seen(7);return{...look(5),moved:A.filter((c,i)=>c!==B[i]).length/A.length};});
 assert.ok(r.warm>.05&&r.quilt>.01&&r.lamp>0,JSON.stringify(r));assert.ok(r.moved>.05,JSON.stringify(r));
}));

test("the exchange's board lists every company, each on a row of its own",()=>fixture(async p=>{
 const r=await p.evaluate(()=>{go('exchange',10,9,-Math.PI/2);const real=wallText,seen=[];wallText=(i,u,us,z,d,text,u0,z0,...o)=>{if(/%$/.test(text))seen.push([text.split(' ')[0],u0,+z0.toFixed(3)].join());return real(i,u,us,z,d,text,u0,z0,...o);};try{render(0);}finally{wallText=real;}
  const all=[...new Set(seen)];return{names:[...new Set(all.map(s=>s.split(',')[0]))].sort(),want:STOCKS.map(s=>s.sym).sort(),spots:new Set(all.map(s=>s.slice(s.indexOf(',')))).size};});
 assert.deepEqual(r.names,r.want);assert.equal(r.spots,r.want.length);
}));

test('the bait hut is solid from every side, and its awning and counter leave you room at the hatch',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const bad=[];
  for(const hour of [13,22])for(const [x,y] of [[-.08,-.55],[-.95,-.1],[.75,-.45],[.3,.8]]){tod=hour;px=FISH_HUT.x+x;py=FISH_HUT.y+y;a=Math.atan2(-y,-x);pitch=0;env(0);render(0);ZB.fill(Infinity);CH.fill(' ');BG.fill(NONE);let n=0,typed=0;
   for(const o of solids)if(/^(fishhut|hutroof|hutawning|hutcounter|netrack|lobsterpot|potbuoy|barrel|fishcrate)$/.test(o.kind)&&Math.hypot(o.x-FISH_HUT.x,o.y-FISH_HUT.y)<1.5){const [vx,vy]=R(o.x,o.y);drawBox(boxAt(vx,vy,o.c,o.s,o.hl,o.hw,o.z0,o.z1),SOLID_SHADE[o.kind](o));}
   for(let i=0;i<cols*rows;i++)if(Number.isFinite(ZB[i])){n++;if('=-|_~x/\\O@o#^jJ?+'.includes(CH[i]))typed++;}
   if(n<150||typed/n>.02)bad.push([hour,x,y,n,typed]);}
  px=FISH_HUT.x+FISH_HUT.hatch;py=FISH_HUT.y-FISH_HUT.hw-.1;return{bad,stand:!solidAt(px,py,.03,0),hatch:nearHut(),inside:solidAt(FISH_HUT.x,FISH_HUT.y,0)};});
 assert.deepEqual(r.bad,[]);assert.ok(r.stand&&r.hatch&&r.inside,JSON.stringify(r));
}));
