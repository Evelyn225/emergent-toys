// Shop/restaurant ceiling fixtures. Homes keep their own lamps (home-lighting-quality.js) and
// feature lamps are left alone; their authored positions remain clear of new shades.
const INTERIOR_HANGING_ROOMS=new Set([...INTERIOR_BATTEN_ROOMS,'skate']);
function CEILING_TRACK(x,y,length,ceiling,spots) {
  const parts=[],half=length/2;
  const dark=(i,t,L)=>{BG[i]=C(GRAY,.8+L*.16*coveLight(HIT.nx,HIT.ny,HIT.nz));set(i,' ',0);return true;};
  const lens=(i,t,L)=>{BG[i]=C(WHITE,HIT.nz<-.7&&ceilLit()?12:CEIL_OFF_LAMP);set(i,' ',0);return true;};
  parts.push({role:'track',box:{...ceilingBattenPrism(half,.04,ceiling-.045,ceiling,.004),c:1,s:0},shade:dark,ray:homeRayWorktop});
  for(const sx of spots){
    const add=(p,shade)=>parts.push({...p,box:{...p.box,x:sx-x},shade,ray:coveRayLathe});
    add(homeLampCylinder('stem',ceiling-.125,ceiling-.045,.013),dark);
    add(homeLampPart('head',ceiling-.24,[[0,.06],[0,.075],[.10,.075],[.12,.064],[.12,0],[.11,0],[.11,.06],[0,.06]]),dark);
    add(homeLampCylinder('lens',ceiling-.241,ceiling-.232,.06),lens);
  }
  return {...ROOM_MODEL(x,y,(vx,vy)=>{for(const p of parts)drawBox({...p.box,x:vx+p.box.x,y:vy},p.shade,p.ray);}),
    box:boxAt(x,y,1,0,half,.075,ceiling-.241,ceiling),walk:true,overhead:true,radius:Math.hypot(half,.075),ceilingTrack:{ceiling,length,spots:spots.slice(),parts}};
}
// ---- the hanging lamps, by what kind of place it is. Each style: how its shade is made (profile: [height from its
// bottom edge, radius], open below unless it's closed glass) and how it's painted. All hang as homeLampModel's do: a
// rose on the ceiling, a cord, a socket, the bulb, the shade, and none hangs lower than .72 or is wider than .25.
const lampShell=(o,th=.01)=>[[o[0][0],o[0][1]-th],...o,...o.slice().reverse().map(([h,r])=>[h,Math.max(.004,r-th)])];
const SHOP_LAMPS={
  enamel:{h:.21,outer:[[0,.25],[.012,.25],[.19,.065],[.21,.055]]},                                       // a plain tin shade
  dome:{h:.19,outer:[[0,.25],[.03,.246],[.085,.212],[.13,.15],[.16,.08],[.19,.035]],metal:true},          // spun copper or brass
  cone:{h:.27,outer:[[0,.145],[.012,.148],[.23,.045],[.27,.03]]},                                         // tall and narrow, painted
  globe:{h:.27,closed:Array.from({length:13},(_,k)=>{const f=k/12;return [.27*f,.135*Math.sqrt(Math.max(0,1-(2*f-1)**2))];})}, // a ball of white glass
  school:{h:.22,closed:[[0,0],[.004,.06],[.02,.11],[.055,.15],[.09,.148],[.13,.105],[.17,.065],[.22,.058],[.22,0]]}, // a schoolhouse shade: a squat glass bell, a painted line round it
  paper:{h:.28,closed:[[0,0],[0,.14],[.28,.14],[.28,0]]},                                                 // a paper drum on hoops
  basket:{h:.23,outer:[[0,.19],[.05,.226],[.11,.214],[.17,.15],[.21,.07],[.23,.035]]},                   // woven cane, the bulb showing through it
  cage:{h:.05,outer:[[0,.05],[.03,.045],[.05,.025]],wires:true},                                          // a big clear bulb in a wire cage
};
const lampsOf=(kind,...cols)=>k=>[kind,cols[k%cols.length]];
const SHOP_LAMP_ROOMS={ // room: the k-th lamp in it -> [style, colour]
  deli:lampsOf('enamel',RED),delicatessen:lampsOf('enamel',BLUE),bagelshop:lampsOf('enamel',WHITE),books:lampsOf('enamel',GREEN),records:lampsOf('enamel',BLACK),
  pizzeria:lampsOf('dome',ORANGE),bakery:lampsOf('dome',YEL),cafe:lampsOf('globe',WHITE),realty:lampsOf('paper',WHITE),dimsum:lampsOf('paper',RED),
  bar:lampsOf('cone',ORANGE),icecream:lampsOf('cone',MAG,CYAN,YEL),donutshop:lampsOf('cone',MAG),juicebar:lampsOf('cone',GREEN,ORANGE,YEL),
  tobacco:lampsOf('school',BRICK),tailor:lampsOf('school',GREEN),kissaten:lampsOf('school',BRICK),thai:lampsOf('basket',WARM),fruitshop:lampsOf('basket',WARM),
  roastery:lampsOf('cage',GRAY),tattoo:lampsOf('cage',GRAY),
  // second-hand: nothing matches
  thrift:k=>[['enamel',GREEN],['globe',WHITE],['cone',ORANGE],['basket',WARM],['dome',YEL],['school',RED],['enamel',BLUE]][k*3%7],
  antiques:k=>[['school',GREEN],['dome',YEL],['globe',WHITE]][k%3],
};
const LAMP_CAGE_RING=[[0,.066],[0,.074],[.006,.074],[.006,.066],[0,.066]];
const LAMP_EDISON=[[0,0],[.008,.025],[.03,.046],[.06,.05],[.1,.034],[.13,.02],[.13,0]];
function SHOP_PENDANT(x,y,ceiling,on,style,col) {
  const S=SHOP_LAMPS[style],z0=ceiling-.72+(S.wires?.15:0),top=z0+S.h,glass=!!S.closed,parts=[],wires=[];
  const profile=S.closed||lampShell(S.outer),inner=S.outer?S.outer.length+1:Infinity; // (faces from `inner` on are its lining)
  const mount=homeLampPart('mount',ceiling-.055,[[0,0],[0,.04],[.015,.078],[.045,.078],[.055,.065],[.055,0]]);
  const cord=homeLampCylinder('cord',glass?top+.05:top,ceiling-.055,.008),
    socket=glass?homeLampCylinder('socket',top,top+.05,.062):homeLampPart('socket',top-.05,[[0,0],[0,.026],[.036,.026],[.036,S.outer.at(-1)[1]],[.05,.03],[.05,0]]); // (the shade sits on its collar)
  const shade=homeLampPart('shade',z0,profile);
  parts.push(socket,cord,mount,shade);
  if(S.wires){
    const bz=top-.05-.13;parts.push(homeLampPart('bulb',bz,LAMP_EDISON));
    for(const h of [-.02,.05])parts.push(homeLampPart('ring',bz+h,LAMP_CAGE_RING));
    for(let k=0;k<4;k++){const u=Math.cos(k*Math.PI/2+.4)*.07,v=Math.sin(k*Math.PI/2+.4)*.07;wires.push([u*.6,v*.6,z0+.01,u,v,bz+.05],[u,v,bz+.05,u,v,bz-.016]);}
  }else if(!glass){
    parts.push(homeLampPart('bulb',top-.153,HOME_LAMP_BULB.map(([h,r])=>[.103-h,r]).reverse()));
  }
  const brass=glass||style==='dome'||style==='cage',fit=brass?YEL:GRAY,put=c=>(BG[iAt]=c,set(iAt,' ',0),true);let iAt=0,lit=true;
  const lamb=()=>coveLight(HIT.nx,HIT.ny,HIT.nz),view=()=>{const r=Math.hypot(HIT.u,HIT.v);return r>1e-6?Math.abs((HIT.u*dx+HIT.v*dy)/r):1;};
  const paint={
    socket:(i,t,L)=>coveMetal(i,L,HIT.nx,HIT.ny,HIT.nz,fit),mount:(i,t,L)=>coveMetal(i,L,HIT.nx,HIT.ny,HIT.nz,fit),
    ring:(i,t,L)=>{iAt=i;return put(C(GRAY,.8+L*.1));},cord:(i,t,L)=>{iAt=i;return put(C(GRAY,.7+L*.12*lamb()));},
    bulb:(i,t,L)=>{iAt=i;if(!lit)return put(C(STONE,1.5+L*.18*lamb()));if(!S.wires)return put(C(STONE,12+3*lamb()));
      return put(Math.hypot(HIT.u*dy-HIT.v*dx,(HIT.w-z0+.07)*.45)<.016?C(YEL,15):C(ORANGE,9+3*view()));}, // (the filament, glowing in amber glass)
    shade:(i,t,L)=>{
      iAt=i;const h=HIT.w-z0,inside=HIT.part>=inner||!glass&&HIT.part===0,f=t/projX;
      if(style==='basket'){ // cane both ways, holes between
        const a=Math.atan2(HIT.v,HIT.u)*14/Math.PI,b=h/.023,hole=Math.abs(fract(a)-.5)<.24&&Math.abs(fract(b)-.5)<.24;
        if(hole&&f<.012)return lit&&!inside?put(C(YEL,10)):false;
        return put(C(col,(inside&&lit?6.5:2.6)+L*.24*lamb()-((Math.floor(a)+Math.floor(b))&1?.9:0)*coveDetail(t,.4)));
      }
      if(glass){
        if(style==='paper'){
          if(Math.abs(HIT.nz)>.7)return put(C(col,lit?(col===RED?9:12):2.2)); // the paper underneath
          if(h<.014||h>S.h-.014)return put(C(BLACK,1.2)); // its hoops
          const rib=coveGroove(h,.04,.004,f)*coveDetail(t,.4);
          return put(C(col,(lit?(col===RED?6:8)+3*view():2.4+L*.14*lamb())-rib*1.8));
        }
        if(style==='school'&&h>.1&&h<.118)return put(C(col,lit?5:2.2)); // the painted line
        return put(C(style==='globe'?WHITE:STONE,lit?12.5-2.5*HIT.nz:2.6+L*.2*lamb()));
      }
      if(inside)return put(C(S.metal?WARM:STONE,lit?7.5+L*.28*lamb():2+L*.2*lamb()));
      if(S.metal)return coveMetal(i,L,HIT.nx,HIT.ny,HIT.nz,col);
      if(col===BLACK)return put(C(GRAY,.6+L*.12*lamb()));
      return put(C(col,2.5+L*.28*lamb()));
    },
  };
  return {...ROOM_MODEL(x,y,(vx,vy)=>{
    lit=on();const near=Math.hypot(vx,vy)*.55<.011*projX; // (near enough for the cage's wires to be thinner than its bulb)
    for(const p of parts)if(near||p.role!=='ring')drawBox({...p.box,x:vx,y:vy},paint[p.role],coveRayLathe);
    if(near&&wires.length){ // the cage: solid, never thinner than a cell
      const r=Math.max(.0035,.4*Math.hypot(vx,vy)/projX);
      for(const [ax,ay,az,bx,by,bz]of wires)drawBox({...boxAt(vx+(ax+bx)/2,vy+(ay+by)/2,1,0,Math.abs(bx-ax)/2+r,Math.abs(by-ay)/2+r,Math.min(az,bz)-r,Math.max(az,bz)+r),ax:vx+ax,ay:vy+ay,az,bx:vx+bx,by:vy+by,bz,r},paint.ring,coveRayCapsule);
    }
  }),radius:.27,box:boxAt(x,y,1,0,.25,.25,z0-(S.wires?.15:0),ceiling),lightFitting:{kind:'pendant',style,col,parts,spokes:[]},walk:true};
}
function prepareInteriorHanging() {
  const R=room,style=R?.def.ceil;
  if(!R||!INTERIOR_HANGING_ROOMS.has(R.kind)||(style!=='pendant'&&style!=='tin'&&style!=='spots'))return false;
  if(R.interiorHanging)return true;
  const ceiling=R.def.height||3,runs=[],spots=[];
  const spec={...(style==='spots'?CEIL_SPOTS:CEIL_PENDANT),onFitting:(x0,y0,x1,y1,value)=>{
    const q={x:(x0+x1)/2,y:(y0+y1)/2,length:x1-x0};(value===2?runs:spots).push(q);
  }};
  const mask=ceilMask('physical-'+style,spec),fixtures=[];
  if(style==='spots'){
    for(const q of runs)fixtures.push(CEILING_TRACK(q.x,q.y,q.length,ceiling,spots.filter(p=>Math.abs(p.y-q.y)<1e-8&&Math.abs(p.x-q.x)<q.length/2).map(p=>p.x)));
  }else{
    const feature=R.props.filter(p=>p.tiffanyLamp||p.heatLamp||p.roundLantern||p.paperLantern);
    const tall=R.props.filter(p=>p.box&&p.box.z1>ceiling-.72&&p.box.z0<ceiling);
    for(const q of spots){
      if(feature.some(p=>Math.hypot(p.x-q.x,p.y-q.y)<.7)||tall.some(p=>inBox(p.box,q.x,q.y,.28)))continue;
      const [style,col]=(SHOP_LAMP_ROOMS[R.kind]||lampsOf('enamel',GREEN))(fixtures.length);
      fixtures.push({...SHOP_PENDANT(q.x,q.y,ceiling,()=>!R.lightsOff,style,col),overhead:true,ceilingPendant:{ceiling}});
    }
  }
  R.interiorHanging={mask,fixtures};R.props.push(...fixtures);return true;
}
