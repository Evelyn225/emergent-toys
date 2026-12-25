// Planting on the finished city: kerb troughs leave the 1.2 m walking line free;
// park shrubs stay off paths, ponds, trees, benches and the skate areas.
const PLANTER = { hl:.09, hw:.035, top:.065, wall:.008, soil:.052 };
const SHRUB_CLUMPS = [
  {u:-.065,v:0,z:.05,r:.07,h:.095},
  {u:0,v:0,z:.06,r:.08,h:.125},
  {u:.065,v:0,z:.052,r:.07,h:.099}
]; // (the middles are low, and what'd be under the ground is cut off: a bush is widest near the bottom)
const PLANTER_PARTS = [
  {u:0,v:0,hl:PLANTER.hl,hw:PLANTER.hw,z0:0,z1:.01,role:'base'},
  ...[-1,1].flatMap(side=>[
    {u:0,v:side*(PLANTER.hw-PLANTER.wall/2),hl:PLANTER.hl,hw:PLANTER.wall/2,z0:.01,z1:PLANTER.top,role:'wall'},
    {u:side*(PLANTER.hl-PLANTER.wall/2),v:0,hl:PLANTER.wall/2,hw:PLANTER.hw-PLANTER.wall,z0:.01,z1:PLANTER.top,role:'wall'}
  ]),
  {u:0,v:0,hl:PLANTER.hl-PLANTER.wall,hw:PLANTER.hw-PLANTER.wall,z0:.01,z1:PLANTER.soil,role:'soil'}
];
function plantingFootprint(o,u,v,pad,lo,hi) {
  if(o.kind==='planter')return hi>=0&&lo<=PLANTER.top&&Math.hypot(Math.max(0,Math.abs(u)-PLANTER.hl),Math.max(0,Math.abs(v)-PLANTER.hw))<=pad;
  return SHRUB_CLUMPS.some(q=>{
    const dz=Math.max(lo-q.z,q.z-hi,0)/q.h;
    return dz<=1&&Math.hypot(u-q.u,v-q.v)<=q.r*Math.sqrt(1-dz*dz)+pad;
  });
}
// what's in a street planter: three or four bushes, no two the same size, a bit off the middle, and some shoots sticking up
function planterClumps(seed){
  const n=3+(hash(seed,1,1965)>.5?1:0);
  return Array.from({length:n},(_,k)=>{
    const big=hash(seed,k,1966),r=.025+big*.009,h=.03+big*.024+hash(seed,k,1967)*.012,off=PLANTER.hl-r; // (all of it kept inside the planter's own box)
    return {u:clamp(((k+.5)/n-.5)*.15+(hash(seed,k,1968)-.5)*.012,-off,off),v:(hash(seed,k,1969)-.5)*2*(PLANTER.hw-r),z:PLANTER.soil+h*.35,r,h};});
}
function planterShoots(seed,clumps){
  return clumps.flatMap((q,k)=>Array.from({length:3},(_,j)=>{const a=hash(seed,k*3+j,1970)*Math.PI*2,top=q.z+q.h*(.9+hash(seed,k*3+j,1971)*.3),out=q.r*(.35+.4*hash(seed,k*3+j,1972));
    return foliageBlade([q.u,q.v,q.z+q.h*.4],[q.u+Math.cos(a)*out,q.v+Math.sin(a)*out*.7,top],.009,0);}));
}
const PLANTER_BLOOMS=[null,null,MAG,YEL,WHITE,RED];
function buildPlantingModel(o,near) {
  const view={z:0},parts=[],potted=o.kind==='planter',seed=o.seed??hash(o.x,o.y,1964),clumps=potted?planterClumps(seed*1000):SHRUB_CLUMPS;
  const low=potted?PLANTER.soil:0,tall=potted?.09:.19,bloom=potted?PLANTER_BLOOMS[Math.floor(hash(o.x,o.y,1973)*6)]:null;
  const add=(p,leaf=false)=>{
    const box=boxAt(o.c*p.u-o.s*p.v,o.s*p.u+o.c*p.v,o.c,o.s,leaf?p.r:p.hl,leaf?p.r:p.hw,leaf?Math.max(low,p.z-p.h):p.z0,leaf?p.z+p.h:p.z1);
    if(leaf){box.sink=1-(box.z1-box.z0)/2/p.h;box.seed=hash(o.x*8,o.y*8,p.u*1000|0)*1000;box.leaf=potted?.014:.02;}
    const shade=(i,t,L)=>{
      if(leaf){
        foliagePaint(i,L,.75+(HIT.w-view.z-low)/tall*.4,potted,bloom);
      }else{
        const top=HIT.face===5,soil=p.role==='soil';
        BG[i]=C(soil?BRICK:o.col,soil?.6+L*.075:(1.6+L*.3)*shadeFace(HIT.face)+(top?.8:0));
      }
      set(i,' ',0);
      const exposure=leaf?HIT.nz:HIT.face===5?1:0;
      if(exposure>.5){paintSettledSnow(i,o.x+o.c*(p.u+HIT.u)-o.s*(p.v+HIT.v),o.y+o.s*(p.u+HIT.u)+o.c*(p.v+HIT.v),L*.7,exposure,0,HIT.w);set(i,' ',0);}
      return true;
    };
    const ray=leaf?rayFoliage:rayBox,local={...box};
    const shiftedRay=(ox,oy,oz,rx,ry,rz,B,limit)=>{
      const height=B.z0-box.z0;local.x=B.x;local.y=B.y;
      const t=ray(ox,oy,oz-height,rx,ry,rz,local,limit);if(t>=0)HIT.w+=height;return t;
    };
    parts.push({role:leaf?'leaves':p.role,box,shade,ray,shiftedRay});
  };
  if(potted)for(const p of PLANTER_PARTS)add(p);
  for(const p of clumps)add(p,true);
  // the shoots turned to lie along the planter. Only near: they're finer than a cell further off
  const turned=([u,v,z])=>[o.c*u-o.s*v,o.s*u+o.c*v,z];
  const shoots=potted&&near?planterShoots(seed*1000,clumps).map((b,k)=>{const to=b.from.map((v,q)=>v+b.ax[q]*b.len);return foliageBlade(turned(b.from),turned(to),b.width,0);}):[];
  const shootShade=(i,t,L)=>{HIT.leaf=.6;HIT.deep=0;return foliagePaint(i,L,1.15,potted);};
  return {parts,draw(x,y,z){view.z=z;for(const p of parts)drawBox({...p.box,x:x+p.box.x,y:y+p.box.y,z0:z+p.box.z0,z1:z+p.box.z1},p.shade,p.shiftedRay);for(const b of shoots)drawBlade(b,x,y,z,shootShade);}};
}
const drawStreetPlanter=(o,x,y,z,near)=>kerbModel(o,near).draw(x,y,z);
const drawParkShrub=drawStreetPlanter;
KERB_KINDS.planter={hl:PLANTER.hl,hw:PLANTER.hw,h:.15};
KERB_DRAW.planter=drawStreetPlanter;
const parkShrubs=[],parkShrubsB=bucketed([]),parkShrubCells=new Uint8Array(N*N);
function parkShrubAt(x,y,pad,z=null,height=Infinity){
  if(pad<=.4&&!parkShrubCells[idx(x,y)])return null;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)for(const o of parkShrubsB[bi(Math.floor(x/8)+i,Math.floor(y/8)+j)]){
    const lo=z===null?0:z-terrainHeight(o.x,o.y);
    if(plantingFootprint(o,rel(x-o.x),rel(y-o.y),pad,lo,lo+height))return o;
  }return null;
}
function drawParkShrubs(){forNear(parkShrubsB,o=>{const[x,y]=R(o.x,o.y),d=Math.hypot(x,y),keep=lodNear(d,9*lodScale());if(d>vis||keep<=0||!inView(x,y,o.hl))return;lodDraw(keep,()=>drawParkShrub(o,x,y,terrainHeight(o.x,o.y),d<KERB_NEAR*lodScale()));});} // (thinning out by a dither over the last of it: lodNear)
for(const edge of [CURB,2-CURB])alongStreets(4.5,edge,(x,y,ax,ay,bx,by)=>{
  const district=districtAt(x-ax*.5,y-ay*.5);
  if(!['midtown','brownstones','chinatown'].includes(district)||hash(bx,by,edge<1?1961:1962)>.32)return;
  if(SKATE_SPOTS.some(p=>p.id.startsWith('skate-kerb:')&&Math.hypot(rel(p.x-x),rel(p.y-y))<4))return;
  addKerb(x,y,'planter',ax,ay,{col:district==='midtown'?STONE:BRICK});
});
// Leave the east/south park edges available for the concurrent street-skate lines.
for(const [bx,by] of parks)for(const [u,v] of [[2.2,2.2],[2.2,4.2],[4.2,2.2],[4.2,4.2]]){
  const x=bx*8+u,y=by*8+v,hl=.14,hw=.09,z=terrainHeight(x,y);
  if(map[idx(x,y)]||ROAD[idx(x,y)]||isWater(x,y)||inPond(u,v,bx,by,.4))continue;
  if(trees.some(t=>Math.hypot(rel(t.x-x),rel(t.y-y))<.4)||benches.some(b=>Math.hypot(rel(b.x-x),rel(b.y-y))<.5))continue;
  if(SKATE_PATCHES.some(p=>Math.abs(rel(x-p.x))<p.hl+.3&&Math.abs(rel(y-p.y))<p.hw+.3))continue;
  if([-1,1].some(s=>Math.abs(terrainHeight(x+s*hl,y)-z)>.002||Math.abs(terrainHeight(x,y+s*hw)-z)>.002))continue;
  const o={x,y,c:1,s:0,hl,hw,h:.19,kind:'shrub',seed:hash(x,y,1963)};
  if(streetGeometryCollision({...o,z0:z,z1:z+o.h},true)||streetEntranceCollision({...o,z0:z,z1:z+o.h}))continue;
  parkShrubs.push(o);parkShrubsB[bi(Math.floor(x/8),Math.floor(y/8))].push(o);
  for(let ix=Math.floor(x-hl-.4);ix<=Math.floor(x+hl+.4);ix++)for(let iy=Math.floor(y-hw-.4);iy<=Math.floor(y+hw+.4);iy++)parkShrubCells[idx(ix,iy)]=1;
}
