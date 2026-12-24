// Native chart coordinates: these islands never pass through the legacy city transform.
const WILD_ISLANDS = [
  { id: 'fern', name: 'Fern Island', x: 586, y: 220, rx: 66, ry: 76, hill: 2.8, phase: .7,
    dock: [510, 235, 522, 236], landing: [521.5, 235.5], note: 'Rough airstrip, waterfall, woodland trails and a house for sale. Boat or light aircraft access.' },
  { id: 'cabin', name: 'Cabin Cove', x: 490, y: 393, rx: 15, ry: 18, hill: .65, phase: 1.8,
    dock: [472, 395, 479, 396], landing: [478.5, 395.5], note: 'An unlocked fishing shelter with benches and a visitors\' log, beside a quiet fishing jetty. Boat access.' },
  { id: 'rock', name: 'Cormorant Rock', x: 697, y: 352, rx: 10, ry: 14, hill: .9, phase: 2.6,
    dock: [684, 354, 690, 355], landing: [689.5, 354.5], note: 'A rocky fishing outcrop with a low landing on its west side. Boat access.' },
  { id: 'sand', name: 'Crescent Sands', x: 719, y: 109, rx: 23, ry: 11, hill: .18, phase: .2,
    dock: [691, 110, 700, 111], landing: [699.5, 110.5], note: 'Pale sand, driftwood and shallow dunes. Boat access.' },
  { id: 'wood', name: 'Juniper Isle', x: 789, y: 244, rx: 18, ry: 23, hill: .8, phase: 3.1,
    dock: [767, 247, 776, 248], landing: [775.5, 247.5], note: 'A private house among the trees. You can knock, but nobody seems to be home. Boat access.' },
];
const FERN_STRIP = { x0: 551, x1: 617, y: 220, hw: 1.3 };
const FERN_HOUSE = { x0: 539, y0: 244, x1: 542, y1: 247, door: [538.8, 245.5], terrace: [537.8, 245.5] };
const ISLAND_CABINS = [
  {...FERN_HOUSE, id:'fern-house', name:'Fern House', h:.38, pitch:.48, wood:BRICK, roof:GRAY},
  {id:'cabin-cove',name:'Cabin Cove fishing shelter',door:[492,392.2],room:'islandshelter',x0:491,y0:390,x1:493,y1:392,h:.29,pitch:.4,wood:BRICK,roof:GREEN},
  {id:'juniper-house',name:'Juniper House',door:[791,241.2],x0:790,y0:239,x1:792,y1:241,h:.3,pitch:.18,wood:STONE,roof:BRICK},
];
function fernChimneyTop() {
  const cabin=ISLAND_CABINS[0],hw=(cabin.y1-cabin.y0)/2+.12;
  return cabin.h+cabin.pitch-(cabin.pitch+.015)/hw*Math.abs(245.1-(cabin.y0+cabin.y1)/2)+.23;
}
const ISLAND_ROOFS=[];
const FERN_FALLS={x:627,y0:186,y1:200,poolY:196.5};
const FERN_CRAG={x:626.85,y0:192.2,y1:194.2,hl:.62,z1:.665,gap:626.96}; // the rock face the water comes over, looking south; gap: the way in behind it (falls-cave.js)
const TIDE_POOL_SITES=[{x:720,y:115.4,r:.4},{x:720.85,y:115.7,r:.25},{x:720.3,y:114.65,r:.23}];
const FERN_TRAILS = [
  [[521.5,235.5],[536,238],[536,245.5],[...FERN_HOUSE.door]],
  [[536,238],[545,230],[551,224],[555,222]],
  [[545,230],[565,240],[590,243],[615,236],[628,215],[627,197]],
  [[521.5,235.5],[525.5,236.2],[528,237.5]],
  [[590,243],[597,247],[603,250],[604,260],[604.5,270]], // (on up the ridge, stopping short of the lookout so the summit keeps its view)
];
const ISLAND_PATHS = {
  cabin: [[[478.5,395.5],[484,395.5],[488.5,394],[492,394],[492,392.2]]],
  wood: [[[775.5,247.5],[781,247.5],[786,244],[791,243],[791,241.2]]],
  rock: [[[689.5,354.5],[695,354.5],[698,353.5]]],
  sand: [[[699.5,110.5],[705,111],[712,113],[719,115]]],
};
// Cormorant Rock's sea stacks along its seaward ridge: the foot's centre, radius and height above the ground (cells).
// Each is built as stepped, tapering tiers (island-sights.js); the first is the one the Fern Ridge telescope is trained on
const CORMORANT_SPIRES = [
  { x: 700.6, y: 350.6, r: .55, h: 1.35 }, { x: 702.2, y: 352.7, r: .6, h: 1.6 }, { x: 703.7, y: 349.7, r: .42, h: 1.05 },
  { x: 699.2, y: 348.3, r: .38, h: .8 }, { x: 704.3, y: 354.1, r: .34, h: .7 },
];
// Fern Ridge Lookout: the brass telescope on the south ridge, trained across the water on Cormorant Rock's stacks (the
// one island whose silhouette clears the horizon from Fern). eye: where you stand to look through it; dir: its heading
const FERN_LOOKOUT = (() => {
  const x = 606.8, y = 276, rock = [700.6, 350.6], dir = Math.atan2(rock[1] - y, rock[0] - x), c = Math.cos(dir), s = Math.sin(dir);
  return { x, y, dir, target: 'Cormorant Rock', eye: [x - c * .28, y - s * .28], cairn: [x + s * .62, y - c * .62], sign: [x - c * .75 - s * .7, y - s * .75 + c * .7] };
})();
const ISLAND_SIGHTS = [
  {id:'fern-camp',island:'fern',name:'Fern woodland camp',x:527.8,y:237.5,text:'A little canvas camp above the landing. The board asks visitors to use the existing fire ring and leave no trace.'},
  {id:'fern-lookout',island:'fern',name:'Fern Ridge Lookout',x:FERN_LOOKOUT.sign[0],y:FERN_LOOKOUT.sign[1],text:'FERN RIDGE LOOKOUT. An old survey cairn marks the top of the ridge. The brass telescope is trained south-east across the water on the sea stacks of Cormorant Rock. Someone has left a smooth white stone on the cairn.'},
  {id:'cabin-nets',island:'cabin',name:'Cabin Cove drying racks',x:489,y:394.8,text:'Hand-mended fishing nets dry in the sea breeze. A note on the rack: "Shelter unlocked. Logbook inside. Good luck out there."'},
  {id:'cormorant-roost',island:'rock',name:'Cormorant roost',x:698,y:353.5,text:'Two weathered stacks rise above the tide. Cormorants spread their wings to dry; pale streaks mark the ledges. Keep a respectful distance from the roost. Added in pencil: "They like fish. They pay you back."'},
  {id:'crescent-pools',island:'sand',name:'Crescent tide pools',x:719,y:115,text:'Small tide pools gleam between the sand and the inlet. Shells, ribbons of seaweed and tiny shore birds gather at their edges.'},
  {id:'juniper-garden',island:'wood',name:'Juniper sea garden',x:787,y:243.5,text:'A sheltered garden of flowers and wind-bent juniper. The washing moves on its line. The house is private; the shoreline path is open to visitors.'},
];
const ISLAND_OBSTACLES = [];
function islandPoolHeight(o,x,y) {
  const radius=Math.hypot(x-o.x,y-o.y);
  let top=radius<=o.waterRadius?o.waterZ:0;
  for(let k=1;k<o.profile.length;k++) {
    const [za,ra]=o.profile[k-1],[zb,rb]=o.profile[k];
    if(radius<Math.min(ra,rb)||radius>Math.max(ra,rb))continue;
    top=Math.max(top,ra===rb?Math.max(za,zb):za+(zb-za)*(radius-ra)/(rb-ra));
  }
  return top;
}
function islandSightHeight(x,y,z=Infinity) {
  if(!worldReady||x<465)return 0;
  let top=0;
  for(const o of ISLAND_OBSTACLES){
    if(o.landmarkPart){const range=islandLandmarkInterval(o,x,y);if(range&&z>=range[0]-.001)top=Math.max(top,range[1]);}
    else top=Math.max(top,landmarkSurfaceHeight(o,x,y));
  }
  return top;
}
function islandSightBlocked(x,y,z=0,pad=.03) {
  if(!worldReady||x<465)return false;
  return ISLAND_OBSTACLES.some(o=>z<o.z1&&z+.17>o.z0&&(o.landmarkPart?(()=>{const range=islandLandmarkInterval(o,x,y,pad);return range&&z<range[1]&&z+.17>range[0];})():o.kind==='tidepool'?Math.hypot(x-o.x,y-o.y)<o.r+.06+pad:Math.abs(x-o.x)<o.hl+pad&&Math.abs(y-o.y)<o.hw+pad));
}
const WILD_FIELDS=new Map();
const WILD_PATH_FIELDS=new Map();
let fernTrailField=null;
function wildFieldSample(field,x,y) {
  const fx=(x-field.x0)*2,fy=(y-field.y0)*2,gx=Math.floor(fx),gy=Math.floor(fy);
  if(gx<0||gy<0||gx+1>=field.w||gy+1>=field.h)return null;
  const u=fx-gx,v=fy-gy,k=gy*field.w+gx,a=field.values;
  return (a[k]*(1-u)+a[k+1]*u)*(1-v)+(a[k+field.w]*(1-u)+a[k+field.w+1]*u)*v;
}
function wildIslandEdge(x,y,island) {
  const field=WILD_FIELDS.get(island.id);
  if(field)return wildFieldSample(field,x,y)??-1000;
  return wildAnalyticEdge(x,y,island);
}
function wildAnalyticEdge(x, y, island) {
  const ex = (x-island.x)/island.rx, ey = (y-island.y)/island.ry;
  if (Math.abs(ex)>1.3 || Math.abs(ey)>1.3) return -1000;
  const angle = Math.atan2(ey,ex);
  const radius = 1 + .075*Math.sin(angle*3+island.phase) + .045*Math.sin(angle*5-island.phase);
  const edge=(radius-Math.hypot(ex,ey))*Math.min(island.rx,island.ry);
  if(island.id==='sand') {
    const cove=Math.hypot((x-island.x-island.rx*.55)*.7,y-island.y)-island.ry*.78;
    return Math.min(edge,cove);
  }
  return edge;
}
function wildIslandAt(x, y, margin = 0) {
  if (!worldReady || x < 465) return null;
  return WILD_ISLANDS.find(island => wildIslandEdge(x,y,island)>-margin) || null;
}
function onFernStrip(x,y,margin=0) {
  return worldReady && x>=FERN_STRIP.x0-margin && x<=FERN_STRIP.x1+margin && Math.abs(y-FERN_STRIP.y)<=FERN_STRIP.hw+margin;
}
function trailDistance(x,y) {
  if(fernTrailField){const cached=wildFieldSample(fernTrailField,x,y);if(cached!==null)return cached;}
  return fernTrailDistance(x,y);
}
function fernTrailDistance(x,y) {
  return islandPolylineDistance(x,y,FERN_TRAILS);
}
function islandPolylineDistance(x,y,trails) {
  let distance = Infinity;
  for (const trail of trails) for (let k=1;k<trail.length;k++) {
    const [ax,ay]=trail[k-1],[bx,by]=trail[k],ux=bx-ax,uy=by-ay;
    const t=clamp(((x-ax)*ux+(y-ay)*uy)/(ux*ux+uy*uy),0,1);
    distance=Math.min(distance,Math.hypot(x-ax-ux*t,y-ay-uy*t));
  }
  return distance;
}
function islandPathDistance(x,y,island) {
  if(island.id==='fern')return trailDistance(x,y);
  const field=WILD_PATH_FIELDS.get(island.id);
  return field ? wildFieldSample(field,x,y)??Infinity : islandPolylineDistance(x,y,ISLAND_PATHS[island.id]||[]);
}
function buildWildIslandFields() {
  function field(island,sample) {
    const x0=Math.floor(island.x-island.rx*1.3)-2,y0=Math.floor(island.y-island.ry*1.3)-2;
    const w=(Math.ceil(island.x+island.rx*1.3)+2-x0)*2+1,h=(Math.ceil(island.y+island.ry*1.3)+2-y0)*2+1;
    const values=new Float32Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)values[y*w+x]=sample(x0+x/2,y0+y/2);
    return {x0,y0,w,h,values};
  }
  for(const island of WILD_ISLANDS)WILD_FIELDS.set(island.id,field(island,(x,y)=>wildAnalyticEdge(x,y,island)));
  fernTrailField=field(WILD_ISLANDS[0],fernTrailDistance);
  for(const island of WILD_ISLANDS.slice(1))WILD_PATH_FIELDS.set(island.id,field(island,(x,y)=>islandPolylineDistance(x,y,ISLAND_PATHS[island.id]||[])));
}
function wildGroundHeight(x,y,island) {
  const edge=wildIslandEdge(x,y,island);
  if(edge<=.5)return 0;
  const beach=terrainEase((edge-.5)/6);
  let height=island.hill*beach*(.65+.35*Math.sin((x-island.x)*.045+(y-island.y)*.028+1));
  // Broad low landing pads and trails keep every island explorable on foot.
  const [lx,ly]=island.landing;
  height*=terrainEase((Math.hypot(x-lx,y-ly)-3)/9);
  if(island.id!=='fern') {
    // A broad clearing lets the hillside meet the foundation gradually, rather
    // than leaving a one-cell pit around the level building footprint.
    for(const cabin of ISLAND_CABINS.slice(1)) {
      const distance=Math.hypot(Math.max(0,cabin.x0-1.2-x,x-cabin.x1-1.2),Math.max(0,cabin.y0-1.2-y,y-cabin.y1-1.8));
      height*=terrainEase(distance/4);
    }
    height=Math.min(height,.08+islandPathDistance(x,y,island)*.12);
  }
  if(island.id==='fern') {
    const runwayDistance=Math.hypot(Math.max(0,FERN_STRIP.x0-20-x,x-FERN_STRIP.x1-20),Math.max(0,Math.abs(y-FERN_STRIP.y)-FERN_STRIP.hw-1.5));
    height*=terrainEase(runwayDistance/8);
    const houseDistance=Math.hypot(Math.max(0,FERN_HOUSE.x0-2-x,x-FERN_HOUSE.x1-3),Math.max(0,FERN_HOUSE.y0-2-y,y-FERN_HOUSE.y1-2));
    height*=terrainEase(houseDistance/7);
    height=Math.min(height,.12+trailDistance(x,y)*.11);
    // A shallow, level collecting pool; the trail approaches along its west bank.
    const pool=Math.hypot((x-FERN_FALLS.x)/.9,(y-FERN_FALLS.poolY)/1.35);
    if(pool<1.5)height=.12+(height-.12)*terrainEase((pool-1)/.5);
  }
  return height;
}
function islandRoofHeight(x,y) {
  if(!worldReady||x<465)return 0;
  let top=0;
  for(const roof of ISLAND_ROOFS)top=Math.max(top,landmarkSurfaceHeight(roof,x,y));
  return top;
}
function fernCreekDistance(x,y) {
  if(y<FERN_FALLS.y0||y>FERN_FALLS.y1||Math.abs(x-FERN_FALLS.x)>1.5)return 10;
  const center=FERN_FALLS.x+Math.sin((y-FERN_FALLS.y0)*.6)*.15;
  const stream=Math.abs(x-center)-(.14+.045*Math.sin(y*3.3));
  const pool=(Math.hypot((x-FERN_FALLS.x)/.72,(y-FERN_FALLS.poolY)/1.12)-1)*.72;
  return Math.min(stream,pool);
}
// Shared world-anchored texture: floor triangles and level ground use the same marks.
function islandSurface(x,y) {
  const island=wildIslandAt(x,y);
  if(!island)return null;
  const grain=hash(Math.floor(x*21),Math.floor(y*21),1875);
  const patch=noise(x*.3,y*.3,1876),edge=wildIslandEdge(x,y,island);
  if(island.id==='fern') {
    const creek=fernCreekDistance(x,y);
    if(creek<0){const ripple=fract(y*5-T*1.8+grain*.4)<.14;return {base:CYAN,background:ripple?CYAN:BLUE,ch:' ',color:'#528b9f',tone:ripple?1.8:1.1,water:true,night:ripple?2.5:1.8};}
    if(creek<.16+patch*.12)return {base:GRAY,background:GREEN,ch:grain>.97?'.':' ',color:'#64715d',tone:1};
    if(onFernStrip(x,y)) {
      let ch=grain>.85?':':' ';
      if(Math.abs(y-FERN_STRIP.y)<.04&&fract(x*.5)<.45)ch='=';
      return {base:WARM,background:BRICK,ch,color:'#8c805c',tone:1};
    }
    if(trailDistance(x,y)<.08+patch*.07)return {base:WARM,background:BRICK,ch:grain>.86?':':'.',color:'#8c805c',tone:.9};
  }
  if(island.id==='rock') { // bare jointed rock: a wet black tide zone, whitewash round the stacks, lichen, sea pinks
    if(edge<.9+patch*.4)return {base:GREEN,background:grain>.88?GREEN:GRAY,ch:' ',color:'#3d4542',tone:.68+patch*.12};
    const stack=CORMORANT_SPIRES.reduce((m,s)=>Math.min(m,near(x,y,s.x,s.y)-s.r),9);
    if(stack<1.4&&noise(x*6,y*6,1997)>.25+stack*.35)return {base:WHITE,background:WHITE,ch:' ',color:'#c9c7bc',tone:.75+grain*.1,lift:.6};
    if(islandPathDistance(x,y,island)<.1+patch*.05)return {base:STONE,background:STONE,ch:' ',color:'#8d8a80',tone:.85};
    if(noise(x*4,y*4,1998)>.8)return {base:ORANGE,background:ORANGE,ch:' ',color:'#8a6a3a',tone:.95+grain*.1};
    if(edge>2&&noise(x*2.5,y*2.5,1999)>.76)return {base:MAG,background:GREEN,ch:grain>.8?'*':' ',color:'#4f6a44',tone:1};
    const slab=noise(x*2.2,y*2.2,1996),crack=Math.abs(fract(x*1.7+y*.6+slab*.6)-.5)<.03||Math.abs(fract(y*1.9-x*.4)-.5)<.025;
    return {base:GRAY,background:GRAY,ch:crack&&grain>.4?'-':' ',color:'#727777',tone:(.75+slab*.35)*(crack?.72:1)};
  }
  if(island.id==='sand') {
    if(TIDE_POOL_SITES.some(p=>near(x,y,p.x,p.y)<p.r+.12))return {base:GRAY,background:GRAY,ch:grain>.9?':':' ',color:'#727777',tone:1};
  }
  if((island.id==='cabin'||island.id==='wood')&&islandPathDistance(x,y,island)<.12+patch*.07)
    return {base:WARM,background:BRICK,ch:grain>.85?':':' ',color:'#8c805c',tone:.95};
  return islandShoreSurface(x,y,edge,true,island.id==='sand',grain,patch);
}
// Foam rolls shoreward, then thins as the wash retreats. The existing wet sand
// is the run-up limit; geometry, swimming and collision keep their usual coast.
const shoreWetSandLimit = patch => .4 + patch * .2;
// The swash, one wave every SWASH_T seconds (a little later or sooner along the coast): a breaker line rolls in over
// the last few metres of water and breaks; the water runs fast up the beach as a thin film behind a bright foam
// front, slows, then drains back slowly to just below the resting waterline (SWASH_LOW), thinning to lace and
// leaving a glossy wet strip behind it. The front is ragged along the shore
const SWASH_T = 7, SWASH_LOW = -.15, SWASH_UP = .3, SWASH_BREAK = .74;
const shoreWavePhase = (x,y) => fract(T/SWASH_T+.12*Math.sin(x*.13+y*.17));
const swashRag = (x,y) => (noise(x*4,y*4,1879)-.5)*.06;
function shoreWaveFront(phase,wetLimit) {
  const run=phase<SWASH_UP?1-(1-phase/SWASH_UP)**2.2:1-smooth((phase-SWASH_UP)/(1-SWASH_UP)); // (fast up, slow back)
  return SWASH_LOW+(wetLimit-.04-SWASH_LOW)*run;
}
function shoreWaveFoam(x,y,edge,wetLimit=0,phase=shoreWavePhase(x,y)) {
  if(edge<=-1.4||edge>=wetLimit)return 0;
  // A wall or rocks: no sand for the water to run up and drain from, so no line sweeping over still water. Each
  // wave breaks white against the edge as it arrives and falls back.
  if(!wetLimit) {
    const band=Math.max(0,1+edge/.18),surge=phase<.55||phase>.9?0:Math.sin((phase-.55)/.35*Math.PI);
    return band*surge;
  }
  const lace=noise(x*18+phase*1.1,y*18-phase*.7,1878); // (drifting with the wave, so each repeats)
  const front=shoreWaveFront(phase,wetLimit)+swashRag(x,y),offset=edge-front;
  if(offset>0)return 0; // (the foam rides the water: none on the sand ahead of it, and it ends at the waterline)
  let foam=0;
  if(phase>SWASH_BREAK) { // the breaker rolling in, whitening as it nears the beach
    const p=(phase-SWASH_BREAK)/(1-SWASH_BREAK),line=-.6+(.6+SWASH_LOW)*smooth(p),width=.04+.06*p;
    foam=Math.max(0,1-Math.abs(edge-line)/width)*(.45+.55*p)*(.55+.45*lace);
  }
  const up=phase<SWASH_UP,drain=up?0:(phase-SWASH_UP)/(1-SWASH_UP);
  const band=Math.max(0,1+offset/(up?.07:.04))*(up?1:(lace>.45?.85:.35)*(1-drain*.7)); // the bright front
  const behind=Math.max(0,1+offset/(up?.2:.12))*(lace>.6?.6:0)*(1-drain*.5); // lace on the film behind it
  return clamp(Math.max(foam,band,behind),0,1);
}
function seaShoreBand(x,y) {
  // Mainland and wild-island edges already use cached distance fields. Bound
  // the small analytic shores so open ocean does no extra trigonometry there.
  let edge=-1000,beach=false;
  if(!worldReady||x<CITY_COAST_SIZE) {
    const coast=coastalGround(x,y);edge=coast.depth;beach=coast.beach;
  }
  if(onIsland(x,y,1.4)) {
    const e=isleEdge(x,y);if(e>edge){edge=e;beach=false;}
  }
  if(x>AIRPORT.x0-2&&x<AIRPORT.x1+2&&y>AIRPORT.y0-2&&y<AIRPORT.y1+2) {
    const e=airportEdge(x,y);if(e>edge){edge=e;beach=false;}
  }
  if(worldReady&&x>=465)for(const island of WILD_ISLANDS) {
    const e=wildIslandEdge(x,y,island);
    if(e>edge){edge=e;beach=island.id!=='rock';}
  }
  return edge>-1.4?{edge,beach,limit:beach?shoreWetSandLimit(noise(x*.3,y*.3,1876)):0}:null;
}
function seaShoreFoam(x,y){const band=seaShoreBand(x,y);return band?shoreWaveFoam(x,y,band.edge,band.limit):0;}
function islandShoreSurface(x,y,edge,beach,allSand=false,grain=hash(Math.floor(x*21),Math.floor(y*21),1875),patch=noise(x*.3,y*.3,1876)) {
  if(!beach&&edge<1.2+patch*.6)return {base:GRAY,background:GRAY,ch:grain>.93?':':' ',color:'#727777',tone:.9};
  if(edge<shoreWetSandLimit(patch)) {
    const phase=shoreWavePhase(x,y),limit=shoreWetSandLimit(patch),front=shoreWaveFront(phase,limit)+swashRag(x,y);
    const foam=shoreWaveFoam(x,y,edge,limit,phase),washed=edge<front,depth=front-edge;
    // (night: what moonlight there is; the terrain and floor painters add it to their daylight brightness)
    if(foam>.15)return {base:WHITE,background:foam>.55&&noise(x*26+phase,y*26,1880)>.38?WHITE:CYAN,ch:' ', // (lacy: white flecks on pale water)
      color:'#d5eff3',tone:1.25,lift:9,foam:true,water:true,night:3+foam*4};
    // the water running up the beach is a thin, clear film, the sand showing through; out past the film it's sea
    if(washed&&depth<.12)return {base:CYAN,background:depth<.05?CYAN:BLUE,ch:' ',color:'#3e7f8f',tone:depth<.05?.8:1.1,lift:depth<.05?1.5:.6,film:true,water:true,night:2.3};
    // (the sea itself where it's drawn as raised ground near an island: the same brightness as the open water beside it)
    if(washed)return {base:CYAN,background:BLUE,ch:' ',color:'#284e68',tone:1.25,water:true,night:1.9};
    // wet sand: darkest and glossy just behind the draining water, drying towards the top of the run-up
    const gloss=phase>SWASH_UP?Math.max(0,1-(edge-front)/.12):0,dry=clamp((edge-SWASH_LOW)/(limit-SWASH_LOW),0,1);
    if(gloss>.35)return {base:WARM,background:STONE,ch:' ',color:'#8f8a7c',tone:.8+gloss*.25,lift:1.6,night:.5}; // (catching the sky)
    return {base:WARM,background:BRICK,ch:grain>.94?'.':' ',color:'#827858',tone:.95+dry*.3,lift:.8+dry*1.5};
  }
  if(beach&&(edge<2.3+patch*1.2||allSand)) {
    const grass=edge>1.6&&grain>.91&&patch>.55;
    let ch=grain>.93?'.':' ';
    if(grass)ch='\'';
    return {base:grass?GREEN:YEL,background:STONE,ch,color:'#b3a16c',tone:.8+patch*.18,lift:3.8};
  }
  const scrub=edge<4.5&&patch>.45;
  let ch=grain>.84?',':' ';
  if(grain>.94)ch='\'';
  return {base:GREEN,background:scrub?WARM:GREEN,ch,color:'#2a5a30',tone:1+patch*.12};
}
