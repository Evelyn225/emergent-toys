'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function fixture(run){const p=await browser.newPage({viewport:{width:1170,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));try{await p.addInitScript(()=>requestAnimationFrame=()=>0);await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);await p.evaluate(()=>{tod=14;env(0);render(0);paused=false;mode='walk';room=me=freecam=null;body.z=body.vz=body.crouch=0;body.seat=null;snowCover=0;});await run(p);assert.deepEqual(errors,[]);}finally{await p.close();}}
test('street planters and park shrubs preserve pavement, entrances, paths, ponds and existing vegetation',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  if(typeof parkShrubs==='undefined')return {bad:['no park planting'],planters:0,shrubs:0};
  const planters=kerbs.filter(o=>o.kind==='planter'),bad=[];
  for(const o of planters){
   const edge=o.c?mod(o.y,8):mod(o.x,8);
   if(Math.abs(Math.min(edge,2-edge)-CURB)>1e-8||Math.min(edge,2-edge)+o.hw>.3)bad.push('planter off pavement');
   if(streetEntranceCollision({...o,z0:0,z1:o.h})||streetGeometryCollision({...o,z0:0,z1:o.h},true))bad.push('planter obstructs existing geometry');
   if(SKATE_SPOTS.some(p=>p.id.startsWith('skate-kerb:')&&Math.hypot(rel(p.x-o.x),rel(p.y-o.y))<3.6))bad.push('mapped kerb line obstructed');
   if(kerbAt(o.x,o.y,0)!==o)bad.push('planter has no collision');
   for(const u of [-.12,0,.12]){const x=o.x+o.c*u-o.fx*.13,y=o.y+o.s*u-o.fy*.13;if(kerbAt(x,y,.02))bad.push('walking line obstructed');}
  }
  for(const o of parkShrubs){
   const bx=Math.floor(o.x/8),by=Math.floor(o.y/8),u=mod(o.x,8),v=mod(o.y,8);
   if(u+o.hl>=5.5||v+o.hw>=5.5)bad.push('shrub occupies the street-skate edge reservation');
   if(blockKind(bx,by)!=='park'||Math.abs(u-5)<.5||Math.abs(v-5)<.5||inPond(u,v,bx,by,.4))bad.push('shrub on path or pond');
   if(trees.some(t=>Math.hypot(rel(t.x-o.x),rel(t.y-o.y))<.4)||benches.some(b=>Math.hypot(rel(b.x-o.x),rel(b.y-o.y))<.5))bad.push('shrub at tree or bench');
   if(SKATE_PATCHES.some(q=>Math.abs(rel(o.x-q.x))<q.hl+.3&&Math.abs(rel(o.y-q.y))<q.hw+.3))bad.push('shrub in skate area');
   if(kerbAt(o.x,o.y,0)!==o||!parkShrubsB[bi(bx,by)].includes(o))bad.push('shrub missing collision/index');
  }
  return {bad:[...new Set(bad)],planters:planters.length,shrubs:parkShrubs.length};
 });assert.deepEqual(r.bad,[]);assert.ok(r.planters>100&&r.shrubs>10,JSON.stringify(r));
 const walk=await p.evaluate(()=>{const o=kerbs.find(q=>q.kind==='planter'&&[-.2,0,.2].every(u=>free(q.x+q.c*u-q.fx*.13,q.y+q.s*u-q.fy*.13)));px=o.x-o.fx*.13-o.c*.2;py=o.y-o.fy*.13-o.s*.2;for(let n=0;n<40;n++)move(o.c*.01,o.s*.01);return {distance:(px-o.x)*o.c+(py-o.y)*o.s,free:free(px,py)};});assert.ok(walk.free&&walk.distance>.18,JSON.stringify(walk));
}));
test('native planting rays agree with collision, soil is recessed, and seasonal models paint colour',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  if(typeof parkShrubs==='undefined')return {bad:['no park planting']};
  const bad=[],pot=kerbs.find(o=>o.kind==='planter'),shrub=parkShrubs[0];
  const capture=(o,draw)=>{const parts=[],old=drawBox;try{drawBox=(box,shade,ray=rayBox)=>parts.push({box,shade,ray});draw(o,0,0,0,true);}finally{drawBox=old;}return parts;};
  const potParts=capture(pot,drawStreetPlanter),bushParts=capture(shrub,drawParkShrub);
  const hit=(parts,x,y)=>{let nearest=Infinity;for(const q of parts){const t=q.ray(x,y,1,0,0,-1,q.box);if(t>.01)nearest=Math.min(nearest,t);}return nearest;};
  const solid=potParts.slice(0,PLANTER_PARTS.length);
  const soil=1-hit(solid,0,0),rim=1-hit(solid,pot.c*(PLANTER.hl-.002),pot.s*(PLANTER.hl-.002));
  if(!(rim-soil>.01))bad.push(['soil not recessed',soil,rim]);
  let bush=0,leafy=0;
  for(let u=-.16;u<.16;u+=.009)for(let v=-.1;v<.1;v+=.009){
   const px=pot.c*u-pot.s*v,py=pot.s*u+pot.c*v;
   if(Number.isFinite(hit(solid,px,py))!==plantingFootprint(pot,u,v,0,0,.2))bad.push('pot collision differs from visible shell');
   // (a bush's edge is leaves with gaps between, so some of what you'd walk into there is only air: never the other way round)
   const seen=Number.isFinite(hit(bushParts,u,v)),inside=plantingFootprint(shrub,u,v,0,0,.2);if(inside)bush++;if(seen&&inside)leafy++;if(seen&&!inside)bad.push('leaves outside the shrub collision');
  }
  if(leafy<bush*.85)bad.push(['shrub mostly gaps',leafy,bush]);
  for(const [o,draw]of [[pot,drawStreetPlanter],[shrub,drawParkShrub]]){
   const image=z=>{dx=1;dy=0;eye=.14+z;hor=rows/2;ZB.fill(Infinity);ZBG.fill(Infinity);CH.fill(' ');BG.fill(C(BLUE,1));draw(o,.4,0,z,true);return [...BG];};
   const flat=image(0),raised=image(.4);if(flat.filter((v,i)=>v!==raised[i]).length>flat.length*.01)bad.push('cached planting shading changed with terrain translation');
  }
  if(plantingFootprint(shrub,0,0,0,.3,.5)||plantingFootprint(pot,0,0,0,.1,.2))bad.push('collision above planting');
  for(const td of [14,22])for(const season of [0,1,2,3]){
   tod=td;env(0);setSeason(season);dx=1;dy=0;eye=.14;hor=rows/2;snowCover=0;
   for(const [o,draw]of [[pot,drawStreetPlanter],[shrub,drawParkShrub]]){
    ZB.fill(Infinity);ZBG.fill(Infinity);CH.fill(' ');BG.fill(C(BLUE,1));draw(o,.4,0,0,true);
    let cells=0,glyphs=0;const colors=new Set();for(let i=0;i<ZB.length;i++)if(Number.isFinite(ZB[i])){cells++;colors.add(BG[i]);if(CH[i]!==' ')glyphs++;}
    if(cells<20||glyphs||colors.size<2)bad.push([o.kind,td,season,cells,glyphs,colors.size]);
   }
  }
  return {bad:[...new Set(bad.map(x=>JSON.stringify(x)))]};
 });assert.deepEqual(r.bad,[]);
}));
test('bushes are leaves and not balls: a ragged edge, holes into the dark, fewer and bigger leaves further off, no two planters alike',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const at=(D,ray)=>{const b={...boxAt(D,0,1,0,.08,.08,.02,.18),seed:5,leaf:.02};let n=0,deep=0,out=0;const tones=new Set();
   for(let j=-60;j<=60;j++)for(let i=-60;i<=60;i++){const ry=i/60*.1/D,rz=j/60*.1/D,full=homeRayEllipsoid(0,0,.1,1,ry,rz,b)>0;HIT.leaf=HIT.deep=0;const t=ray(0,0,.1,1,ry,rz,b);if(t>0&&!full)out++;if(full){n++;if(t<0)deep++;else tones.add(HIT.leaf);}}
   return {n,gone:deep/n,out,leaves:tones.size};};
  const near=at(.5,rayFoliage),far=at(6,rayFoliage),shape=o=>JSON.stringify(planterClumps(o.seed*1000));
  const pots=kerbs.filter(o=>o.kind==='planter');
  return {near,far,shapes:new Set(pots.slice(0,40).map(shape)).size,over:pots.filter(o=>planterClumps(o.seed*1000).some(q=>Math.abs(q.u)+q.r>PLANTER.hl+1e-9||Math.abs(q.v)+q.r>PLANTER.hw+1e-9)).length};
 });
 assert.equal(r.near.out+r.far.out,0,'never outside the box it is culled by');
 assert.ok(r.near.gone>.02&&r.near.gone<.3,'ragged at the edge: '+r.near.gone);
 assert.ok(r.near.leaves>r.far.leaves*2&&r.far.leaves>3,JSON.stringify(r));
 assert.ok(r.shapes>30,'planters alike: '+r.shapes);assert.equal(r.over,0);
}));
test('potted plants: leaves on stems out of the pot, no taller than asked, palms if tall, both kinds among the short',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{const bad=[];let palms=0;
  for(let seed=0;seed<40;seed++)for(const h of [.9,1.4,2.7]){const q=potPlantLeaves(h,seed);
   if(h===2.7&&!q.palm)bad.push('tall and no palm');if(h===1.4&&q.palm)palms++;
   for(const b of q.blades){if(b.z1>h+.12||b.z0<0)bad.push(['height',h,seed,b.z0,b.z1]);if(Math.hypot(b.x,b.y)>.75)bad.push(['reach',h,seed]);
    const t=[b.from[0]+b.ax[0]*b.len/2,b.from[1]+b.ax[1]*b.len/2,b.from[2]+b.ax[2]*b.len/2],n=b.normal;
    if(!(rayBlade(t[0]+n[0],t[1]+n[1],t[2]+n[2],-n[0],-n[1],-n[2],{...b,fx:b.from[0],fy:b.from[1],fz:b.from[2]})>0))bad.push('a ray at the middle of a leaf misses');}
   if(q.stems.some(([a])=>a[2]<.29))bad.push('stem below the soil');}
  enterRoom('grandhotel',{word:'GRAND HOTEL',ret:[px,py,a]},[12,8,1.57]);
  return {bad:[...new Set(bad.map(x=>JSON.stringify(x)))].slice(0,6),palms,lobby:room.props.filter(o=>o.potPlant?.palm).length};});
 assert.deepEqual(r.bad,[]);assert.ok(r.palms>3&&r.palms<25,'palms '+r.palms);assert.ok(r.lobby>=4);
}));
