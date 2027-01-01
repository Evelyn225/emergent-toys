// Paradise Plaza. Each bay uses local x, height above snow and metres downhill.
// Bend it once at construction so drawing, camera and collision use the same mesh.
import * as T from './three.module.min.js';
import { paint, merge, rng, smooth } from './util.js';
import { centre, height, plazaAt, plazaFloor, plazaLine, MALL_X, PLAZA, SLOPE } from './path.js';
import { solidMaterial } from './shaders.js';

const bone = [.69,.66,.59], tile = [.62,.76,.75,.27], ink = [.037,.038,.079],
  pool = [.035,.28,.31,.24], rose = [.68,.185,.33], grape = [.235,.15,.32],
  steel = [.29,.35,.40,.16], silver = [.72,.78,.82,.1], green = [.08,.26,.18],
  frost = [.92,.95,1], glass = [.045,.105,.15,.08], peach = [1,.41,.25,1.65],
  pink = [1,.13,.48,2.1], aqua = [.25,1,.88,1.75], tube = [.81,.96,1,1.35];
const tau = Math.PI * 2, BAY = 32;
const letters = {
  A:'699F99', B:'E9E99E', C:'788887', D:'E9999E', E:'F8E88F', F:'F8E888',
  G:'788B97', H:'99F999', I:'E4444E', J:'711196', K:'9ACCA9', L:'88888F',
  M:'9FF999', N:'9DDBB9', O:'699996', P:'E99E88', Q:'6999B7', R:'E99EA9',
  S:'78861E', T:'F22222', U:'999996', V:'999966', W:'999FF9', X:'996699',
  Y:'996222', Z:'F1248F', '1':'262227', '2':'69148F', '3':'E1611E', ' ':'000000'
};

export function plazaBay(from, index) {
  const start = index * BAY, mid = start + 16, random = rng(1937 + index);
  const shell = [], detail = [];
  function put(g, color, solid = false) {
    (solid ? shell : detail).push(paint(g, color));
  }
  function box(x,y,q,w,h,d,color,solid=false,tilt=0) {
    const g = new T.BoxGeometry(w,h,d,1,1,Math.ceil(d/4));
    if (tilt) g.rotateZ(tilt);
    put(g.translate(x,y,-q),color,solid);
  }
  function oval(x,y,q,w,h,d,color,solid=false) {
    put(new T.SphereGeometry(1,12,7).scale(w,h,d).translate(x,y,-q),color,solid);
  }
  function disc(x,y,q,r,h,color,solid=false) {
    put(new T.CylinderGeometry(r,r,h,28).translate(x,y,-q),color,solid);
  }
  function rod(a,b,r,color) {
    const v = new T.Vector3(b[0]-a[0],b[1]-a[1],a[2]-b[2]);
    const g = new T.CylinderGeometry(r,r,v.length(),6);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    put(g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,-(a[2]+b[2])/2),color);
  }
  function ring(x,y,q,r,thick,color) {
    put(new T.TorusGeometry(r,thick,6,40).rotateX(Math.PI/2).translate(x,y,-q),color);
  }
  // Channel lettering. Dead tubes leave their dark metal housings in place.
  function sign(text,x,y,q,size,light,dead=[]) {
    box(x,y,q,text.length*5*size+.8,7.8*size,.38,ink);
    for (let i=0;i<text.length;i++) {
      const bits = letters[text[i]];
      for (let j=0;j<6;j++) for (let k=0;k<4;k++) {
        if (!(parseInt(bits[j],16) & (8>>k))) continue;
        const l=k;
        while (k<3 && (parseInt(bits[j],16) & (4>>k))) k++;
        box(x+(5*i+(l+k)/2+2-text.length*2.5)*size,y+(2.5-j)*size,q-.25,
          (k-l+.97)*size,size*.95,.19,dead.includes(i)?steel:light);
      }
    }
  }
  function butterfly(x,y,q,s) {
    for (const a of [-1,1]) for (const top of [-1,1]) {
      const w = top>0?1:.72;
      const wing = new T.SphereGeometry(1,12,6).scale(.7*s*w,1.36*s*w,.2*s)
        .rotateZ(-a*top*.8).translate(x+a*s*w,y+top*.78*s*w,-q);
      put(wing,top>0?rose:grape);
      oval(x+a*s*w,y+top*.78*s*w,q-.18*s,.35*s,.35*s,.075*s,top>0?pink:peach);
    }
    oval(x,y,q,.18*s,s,.26*s,silver);
    for (const a of [-1,1]) rod([x,y+.7*s,q],[x+a*.5*s,y+1.4*s,q],.045*s,silver);
  }
  function palm(x,q,h) {
    disc(x,1,q,2.05,2,pool,true);
    disc(x,2,q,2.18,.25,tile);
    oval(x,2.15,q,2,.5,2,frost);
    const a = x + .9;
    rod([x,2,q],[a,h,q],.26,[.26,.15,.1]);
    for(let j=0;j<10;j++) {
      const u=j*2.4, dx=Math.sin(u), dz=Math.cos(u), v=j%3;
      for(let k=0;k<3;k++) {
        const b=k*1.25, e=b+1.25;
        const leaf = d => [a+dx*d,h+d*(1.1-.16*v)-d*d*.31,q+dz*d];
        rod(leaf(b),leaf(e),k===1?.32:.18,v?green:[.42,.31,.12]);
      }
    }
  }
  function shop(a,q,i) {
    const trim = [pool,rose,grape,steel][(i+index+(a>0?1:0))%4];
    box(a*25,3,q,6,10,15.96,ink,true);
    box(a*21.9,6,q,.55,1.85,15.9,trim);
    box(a*21,5.1,q,2.5,.3,15.95,bone);
    box(a*20,4.86,q,.16,.14,12,random()<.35?tube:steel);
    box(a*21.3,2.6,q-7.6,1.5,8,1,tile,true);
    const stuck = random()<.32;
    box(a*21.92,2.4,q,.24,5,14,glass);
    for(let j=0;j<12;j++) {
      if (stuck && j<5) continue;
      box(a*21.6,.22+j*.4,q,.34,.37,14.35,j%4?steel:[.23,.28,.31]);
    }
    if(stuck) {
      rod([a*21.3,.6,q-6],[a*21.3,2.2,q+6],.13,bone);
      box(a*21.3,2.25,q,.18,.2,14,ink);
    }
    // Missing fascia panels, empty poster cases and the tracks of sliding doors.
    for(let j=0;j<7;j++) if(random()>.25) box(a*21.56,6,q-6+2*j,.2,.82,1.45,random()<.14?peach:bone);
    box(a*20.3,2.8,q-7.6,.45,3,2.2,steel);
    box(a*20.03,2.8,q-7.6,.12,2.7,1.9,random()<.4?rose:ink);
    for (const d of [-1,1]) box(a*(19+d*.23),1.25,q,.09,.09,15.9,silver);
    oval(a*20,1.1,q+4,3,1.1+random(),5,frost);
  }

  const atrium = index>=7 && index<14, garage=index>=14 && index<18;
  const aquarium=index>=18 && index<21, courtyard=index>=21;
  // The terrace is open to the sky. The old header was low enough to
  // intercept a jump even after riding cleanly off the end of the deck.
  for(const a of [-1,1]) {
    if (!garage && !aquarium) for(let i=0;i<2;i++) shop(a,start+8+i*16,i);
    else box(a*24,4,mid,4,12,BAY,garage?steel:glass,true);
    const levels=atrium?5:garage?1:courtyard?0:2;
    for(let j=1;j<=levels;j++) {
      const h=j*7, width=atrium?7+j*.82:6;
      box(a*24,h+3.5,mid,4,7,BAY, j%2?grape:pool,true);
      box(a*(22-width/2),h-.42,mid,width,.84,BAY,bone,true);
      box(a*(22-width),h-.38,mid,.22,.58,BAY,j%2?rose:pool);
      box(a*(22-width),h+1.1,mid,.12,.12,BAY,steel);
      for(let k=0;k<8;k++) {
        const z=start+2+4*k;
        box(a*21.8,h+3,z,.6,5.5,3.6,glass);
        box(a*(22-width),h+.55,z,.1,1.1,.1,silver);
        if(random()<.43) box(a*21.4,h+5.3,z,.19,.12,3,k%2?pink:aqua);
      }
    }
    for (const x of [17,20]) box(a*x,1.13,mid,1.9,.12,32,tile);
    if(!garage && !aquarium && index%3===0) palm(a*18,start+10,7);
    // Water-damaged expansion joints and snow piled against the outer wall.
    box(a*27,-5,mid,1.5,24,BAY,bone,true);
    for(let i=0;i<4;i++) box(a*27.9,2,start+i*8,.65,18,.6,steel);
  }

  if(!garage && !aquarium && !courtyard) {
    const h=atrium?41:20;
    for(const a of [-1,1]) {
      box(a*20,h,mid,16,.68,32,bone,true);
      for(let j=0;j<4;j++) {
        const q=start+4+j*8;
        rod([a*12,h,q-4],[0,h+5,q-4],.27,steel);
        if(random()>.36) box(a*6,h+2.5,q,12.8,.21,7.7,[.34,.56,.63,.16],false,-a*.395);
        else if(random()<.6) rod([a*11,h,q],[a*9,h-3,q+2],.09,steel);
      }
    }
    box(0,h+5,mid,.45,.5,32,silver);
    if(index%2===1 && !atrium) {
      const y=index===5?14:11;
      rod([0,h+5,mid],[0,y,mid],.04,steel);
      butterfly(0,y,mid,1.6);
    }
  }

  if(index===0) {
    // The pylon sits just beyond the outside edge of the turn. Its base
    // follows the approach snow, which still has the mountain's original grade.
    const z=-115, x=plazaLine(z)-MALL_X+12, t=from+z;
    const y=height(centre(t)+MALL_X+x,t)-plazaFloor(t);
    for(const a of [-1,1]) box(x+a*3,y+4,z,.61,10,.74,steel,true);
    sign('PARADISE PLAZA',x,y+9,z,.205,pink,[3,11]);
    butterfly(x,y+12,z,1.18);
    box(x,y+6.36,z,8,2.07,.34,pool);
    box(x,y+6.36,z-.21,4,.22,.16,tube);
    for(const a of [-1,1]) rod([x+2,y+6.36,z-.26],[x+1,y+6.36+a*.68,z-.26],.16,tube);
  }

  if(index===23) {
    // One surviving pier, with the exit letters still bolted to its side.
    box(-21,9,PLAZA,6,22,4,tile,true);
    sign('EXIT',-17,12,PLAZA-2.5,.56,peach,[1]);
    for(let j=0;j<4;j++) rod([-21+j,18,PLAZA],[-22+j,21+j,PLAZA+1],.14,steel);
  }
  if(index===0) {
    const q=0;
    for(const a of [-1,1]) {
      box(a*25,10,q,13,25,4,tile,true);
      for(let j=0;j<5;j++) box(a*(20+2.4*j),11,q-2.15,.42,22,.41,steel);
      box(a*23,2,q-3,6,8,1.1,glass,true);
      oval(a*24,.1,q-5,5,2.6,5,frost);
    }
    box(0,16,q,40,11,3,grape,true);
    box(0,10,q-2,48,1,7,rose,true);
    box(0,10.6,q-2,48,.3,7,frost);
    for(let i=-7;i<=7;i++) box(i*3,9.4,q-5,.18,.18,.22,i===3||i===-6?ink:peach);
    sign('PARADISE PLAZA',0,14.5,q-1.7,.49,pink,[3,11]);
    butterfly(0,23,q-2,3.4);
    for(const a of [-1,1]) {
      box(a*16,4,q,2.1,9,1.4,silver,true);
      for(let j=0;j<3;j++) box(a*(16.4+j*.62),4,q-2,.22,8,.41,aqua);
    }
  }

  // The last shop to close left its window displays behind.
  if(index===1 || index===8 || index===12 || index===22) {
    const a=index%2?1:-1, x=a*16, z=mid-4;
    box(x,1,z,5,1,9,grape,true);
    box(x,1.55,z,5.1,.12,9.1,tile);
    for(let j=-1;j<=1;j++) {
      const q=z+2.65*j, h=3.05;
      oval(x,h,q,.51,.82,.4,bone);
      if(j!==1) oval(x,h+1.12,q,.32,.44,.34,bone);
      for(const b of [-1,1]) {
        rod([x,h-.4,q+b*.16],[x+b*.22,1.6,q+b*.26],.17,bone);
        if(j===0 || b===a) rod([x,h+.48,q+b*.35],[x-.46*a,h-.32,q+b*.7],.13,bone);
      }
    }
    sign(index===1?'SALE':'CLOSED',x,5.65,z-4.6,.2,index===1?peach:tile,[2]);
    for(const b of [-1,1]) rod([x+1.65*b,6,z-4.6],[x+1.65*b,7,z-4.6],.045,steel);
  }
  if(index%3===1 && !garage && !aquarium && !courtyard) {
    // A broken light box hangs by one end. Cable loops drape down
    // from exposed ceiling channels, above the snow line.
    const a=index%2?1:-1;
    box(12*a,5.8,mid,4.8,.45,1.2,steel,false,a*.39);
    box(12*a,5.58,mid,4.5,.15,1,tube,false,a*.39);
    for(let i=0;i<9;i++) {
      const wire=k=>[a*(10+k*.5),6.7-3*Math.sin(Math.PI*k/9),mid-1];
      rod(wire(i),wire(i+1),.047,ink);
    }
  }
  if(index<14 && index>0) {
    for(const a of [-1,1]) {
      const x=a*(atrium?14:16);
      // Drifts spilled through holes in the gallery roof, over the parapet.
      const z=mid+random()*16-8;
      oval(x,7.12,z,1.3,.48,3.8,frost);
      for(let j=-3;j<=3;j++) {
        const h=.42+random()*2;
        put(new T.ConeGeometry(.115,h,5).rotateX(Math.PI).translate(x-a,7-h*.5,-z-j*.45),tile);
      }
      for(let j=0;j<12;j++) {
        const d=mid+random()*29-14.5;
        box(a*(9+random()*7),.07,d,.3+random()*.44,.045,.42,random()<.5?bone:grape,false,random()*.19);
      }
    }
  }

  // The former food court. Half the chairs have been stacked for a closing
  // shift that never ended. The little islands leave a clear centre aisle.
  if(index>=2 && index<=5) {
    for(const a of [-1,1]) for(const z of [start+6,start+21]) {
      if(a<0 && index>=4) continue;
      const x=a*(index===3?10:13+random()*2);
      disc(x,1,z,1.45,.26,bone,true);
      disc(x,.55,z,.22,1.1,steel);
      for(let j=0;j<3;j++) {
        const dx=x+Math.cos(j*2.1)*2,dz=z+Math.sin(j*2.1)*2;
        for(let k=0;k<(j===1?4:1);k++) {
          box(dx,.6+k*.21,dz,1,.22,1,rose);
          box(dx,.98+k*.21,dz+.45,1,.85,.17,rose);
        }
        for(const l of [-1,1]) box(dx+.4*l,.29,dz,.09,.6,.8,steel);
      }
      oval(x,.04,z+1,2.7,.64,2.6,frost);
    }
    if(index===2) for(const a of [-1,1]) rod([a*7,10,mid],[a*7,22,mid],.065,steel);
    if(index===2) sign('FOOD COURT',0,9,mid,.34,tube,[1,6,7]);
  }

  // Closed escalators with two continuous riding surfaces. Their combined
  // grade stays downhill, including the climb to the first mezzanine.
  const ramp = (side,q,h0,h1) => {
    const x=side*9.25, width=10.5, light=side<0?pink:aqua;
    const slope=(h1-h0)/32;
    const g=new T.BoxGeometry(width,.68,32,1,1,12), pos=g.attributes.position;
    for(let i=0;i<pos.count;i++) pos.setY(i,pos.getY(i)+h0-.34+slope*(16-pos.getZ(i)));
    put(g.translate(x,0,-q-16),tile,true);
    for(let j=0;j<32;j++) box(x,h0+slope*(j+.5)+.025,q+j+.5,width,.05,.16,steel);
    for(const a of [-1,1]) {
      const u=x+(width/2-.15)*a;
      if(h1>h0) {
        // Readable from the snow and from above during a jump.
        for(let j=0;j<4;j++) {
          const z=q+j*8, y=h0+j*8*slope+.09;
          rod([x+a*3,y,z],[x,y+2*slope,z+2],.18,light);
        }
        if(h0<0) for(let j=1;j<=3;j++) {
          const z=q-j*7;
          rod([x+a*3,.13,z],[x,.13,z+2],.17,light);
        }
      }
      for(let i=0;i<8;i++) {
        const y=h0+i*4*slope,z=q+i*4;
        rod([u,y+.9,z],[u,y+.9+4*slope,z+4],.15,i%4===3?ink:light);
        box(u,y+.4,z,.09,.85,.11,silver);
      }
    }
  };
  if(index===5 || index===6) ramp(-1,start,index===5?-.2:3.4,index===5?3.4:7);
  if(atrium) {
    box(-9.25,6.58,mid,10.5,.84,32,tile,true);
    box(-4,6.7,mid,.2,.24,32,pink);
    // Inlaid terrazzo diamonds above, dead fluorescent strips below.
    for(const x of [-13.8,-4.7]) {
      box(x,7.02,mid,.28,.04,32,grape);
      for(let j=0;j<4;j++) {
        const z=start+4+8*j;
        box(x,6.06,z,.6,.22,6,ink);
        box(x,5.93,z,.32,.09,5.6,(j+index)%3?steel:tube);
        box(x,7.05,z,.16,.04,4,(j+index)%4?pink:steel);
      }
    }
    for(const a of [-1,1]) for(const b of [-1,1]) {
      rod([-9.25,7.02,mid+6*b],[-9.25+a*3.6,7.02,mid],.14,rose);
      rod([-9.25,7.02,mid+4*b],[-9.25+a*2.4,7.02,mid],.12,pool);
    }
    for(let j=0;j<3;j++) oval(-14,7,start+4+9*j,1.4,.32,3.6,frost);
    for(const a of [-1,1]) {
      box(a*19,20,start,1.6,42,1.65,tile,true);
      for(let j=1;j<=5;j++) box(a*19,j*7-1,start,2,.4,2,rose);
    }
    if(index===7) for(const a of [-1,1]) rod([a*7,19,mid],[a*7,43,mid],.08,steel);
    if(index===7) sign('PARADISE',0,18,mid,.42,peach,[2,4,6]);
    if(index===10) {
      // Frozen splash pool, concentric balconies and a dead kinetic mobile.
      const x=8;
      disc(x,.65,mid,5.5,1.4,pool,true);
      disc(x,1.38,mid,5.3,.14,[.36,.69,.78,.12]);
      ring(x,1.44,mid,5.35,.18,silver);
      for(let i=0;i<3;i++) {
        disc(x,2+i*2,mid,.77,2.3,steel,true);
        disc(x,3+i*2,mid,3.4-i,.48,tile,true);
        ring(x,3.2+i*2,mid,3.3-i,.14,i===1?ink:aqua);
        for(let j=0;j<12;j++) {
          const u=tau*j/12, px=x+(3.2-i)*Math.sin(u),z=mid+(3.2-i)*Math.cos(u);
          rod([px,3.1+i*2,z],[px,2+i*2-random(),z],.08,frost);
        }
      }
      for(let j=0;j<6;j++) {
        const r=16*Math.pow(.77,j), y=19+4*j;
        ring(0,y,mid,r,.64,bone);
        ring(0,y-.56,mid,r,.14,j===2?ink:pink);
        for(const a of [-1,1]) rod([a*r,y,mid],[a*r,41,mid],.06,steel);
      }
      butterfly(0,14,mid,3.25);
      rod([0,16,mid],[0,43,mid],.08,silver);
    }
  }
  if(index===14 || index===15) ramp(-1,start,index===14?7:3.4,index===14?3.4:-.2);

  // A grindable chrome divider past the fountain.
  for(let q=Math.max(336,start);q<Math.min(432,start+32);q+=4) {
    rod([-3,.91,q],[-3,.91,q+4],.09,silver);
    box(-3,.46,q,.1,.92,.1,steel);
  }

  if(garage) {
    box(0,index===14?16:12,mid,48,1,32,steel,true);
    for(const a of [-1,1]) {
      box(a*16,5,mid,2.2,13,2.2,bone,true);
      box(a*16,3,mid,2.3,1.6,2.3,peach);
      for(let k=0;k<4;k++) {
        if(index===14 && a<0) continue;
        const z=start+4+k*8;
        box(a*5,10.8,z,7,.28,.55,ink);
        if(random()>.48) box(a*5,10.58,z,6.8,.15,.2,tube);
        rod([a*9,11,z-4],[a*9,11,z+4],.26,rose);
      }
      sign('P2',a*15,5,mid-1.3,.27,tube);
    }
    // Salt-stained cars in the last row. The central aisle remains open.
    for (const a of [-1,1]) {
      const x=18*a,z=mid-8;
      box(x,1.8,z,4.5,1.5,7.6,index%2?grape:pool,true);
      box(x,2.95,z,4,1.05,4.3,glass);
      box(x,3.5,z,4.1,.2,4.5,steel);
      oval(x,3.56,z,2.2,.58,2.9,frost);
      for(const b of [-1,1]) {
        box(x+1.55*b,1.85,z-3.86,.86,.41,.21,steel);
        for(const c of [-1,1]) oval(x+2*b,1.35,z+2.4*c,.45,.84,.84,ink);
      }
      oval(x,1.22,z-3,3.7,1.05,2.7,frost);
      for (let j=0;j<4;j++) box(10*a,.045,start+j*8,6,.07,.25,bone);
    }
    if(index===14) for(const a of [-1,1]) rod([5+a*5,9,start+5],[5+a*5,12,start+5],.08,steel);
    if(index===14) sign('PARKING',5,8,start+5,.35,peach,[2]);
  }

  if(aquarium) {
    for(const a of [-1,1]) {
      box(a*19.8,6,mid,2,14,32,pool,true);
      for(let j=0;j<8;j++) {
        const z=start+2+j*4;
        box(a*18.7,5,z,.32,9,3.9,[.025,.19,.26,.06]);
        box(a*18.4,8,z,.1,1+random()*2,3.6,[.11,.65,.69,1.12]);
      }
    }
    // An empty ocean tunnel with the carcass of a suspended display whale.
    for(let k=0;k<4;k++) for(let j=0;j<16;j++) {
      const point = i => [18*Math.cos(i*Math.PI/16),5+14*Math.sin(i*Math.PI/16),start+8*k];
      const p=point(j);
      rod(p,point(j+1),.24,steel);
      if(j%2===0) rod(p,[p[0],p[1],p[2]+8],.11,j===8?aqua:pool);
    }
    if(index===18) {
      rod([-11,16,mid],[11,16,mid],.26,bone);
      for(let j=-7;j<=7;j++) {
        const x=j*1.26, r=2.8*Math.sqrt(1-j*j/60);
        for(const a of [-1,1]) rod([x,16,mid],[x,14.5,mid+a*r],.15,tile);
        if(j%3===0) rod([x,16,mid],[x,20,mid],.05,silver);
      }
      oval(-10,16,mid,3,1.8,2.25,bone);
    }
    box(0,20,mid,46,.8,32,glass,true);
    // Stair out to the snow-covered terrace on the right.
    ramp(1,start,(index-18)*3-.2,(index-17)*3-.2);
  }
  if(index===21 || index===22) {
    box(9.25,8.4,mid,10.5,.8,32,frost,true);
    for(const x of [4.3,13.9]) box(x,8.82,mid,.25,.07,32,pool);
    if(index===22) {
      for(let j=0;j<3;j++) for(const a of [-1,1])
        rod([9.25+3*a,8.87,mid+j*5],[9.25,8.87,mid+j*5+2],.17,pool);
      for(const x of [-20,-10]) box(x,11,mid,.32,9,.45,steel);
      sign('THANK YOU',-15,15,mid,.37,pink,[1,6]);
      butterfly(-15,19,mid,1.7);
    }
    box(14.4,9.2,mid,.2,.9,32,pool);
    for(let j=0;j<4;j++) {
      box(14.5,9.7,start+8*j,.6,1,.6,steel);
      oval(14.5,10.3,start+8*j,.52,.52,.52,j===2?ink:peach);
    }
  }

  // Shuttered concessions jut out into the concourse. These alternate
  // sides, keeping the sightline to the next escalator open.
  const kiosk = {1:[-9,'PHOTO'],4:[10,'SODA'],9:[11,'PEARL'],13:[10,'VIDEO'],21:[-10,'TAXI']}[index];
  if(kiosk) {
    const [x,name]=kiosk, trim=index%2?rose:pool;
    box(x,1.2,mid,6,2.4,8,trim,true);
    box(x,2.4,mid,6.5,.3,8.4,bone);
    box(x,3.65,mid,5.5,2.4,7.4,ink,true);
    for(let i=0;i<8;i++) box(x,4.8-i*.26,mid-3.75,5.44,.23,.16,steel);
    for(let i=-4;i<=4;i++) {
      if(i===2) continue;
      box(x+i*.8,5,mid,.79,.36,9,i%2?trim:tile,false,i===3?.3:0);
    }
    sign(name,x,5.9,mid-4.6,.25,index%2?pink:aqua,[2]);
    oval(x-1,0,mid-4,3.4,1.15,2.2,frost);
    // A drift of printouts from the last shift.
    for(let i=0;i<15;i++) {
      const sheet=new T.BoxGeometry(.42,.035,.6).rotateY(i*2.4);
      put(sheet.translate(x*.6+Math.sin(i)*2,.11,-mid+5+i*.6),i%4?bone:rose);
    }
  }
  // A dead carousel below the balcony. Some poles have lost their mounts.
  if(index===8) {
    const x=10, z=mid;
    disc(x,.46,z,6.2,.98,grape,true);
    ring(x,.98,z,6,.18,peach);
    disc(x,4,z,.8,7,rose,true);
    for(let j=0;j<12;j++) {
      const a=tau*j/12, dx=Math.cos(a), dz=Math.sin(a);
      const u=x+4.5*dx, v=z+4.5*dz, y=2.7+.53*Math.sin(a*3);
      rod([u,1,v],[u,6,v],.09,silver);
      if(j%3) {
        oval(u,y,v,1.16,.53,.45,tile);
        oval(u,y+.46,v,.52,.29,.52,rose);
        rod([u+.68,y,v],[u+1.03,y+.99,v],.32,bone);
        oval(u+1.28,y+.99,v,.57,.31,.32,bone);
        for(const d of [-1,1]) rod([u+.65*d,y,v],[u+1.15*d,y-.89,v],.12,bone);
      }
      const roof = new T.CylinderGeometry(.15,6.3,3,3,1,false,a,tau/12);
      put(roof.translate(x,7.5,-z),j%2?rose:bone);
      oval(x+5.92*dx,5.93,z+5.92*dz,.48,.74,.48,j%4?grape:pink);
    }
    oval(x-2,.94,z-4,3,1,2,frost);
  }
  // Sun-bleached sale pennants and a clock stopped just before closing.
  if(atrium && index%2) {
    for(const a of [-1,1]) {
      const x=9*a;
      rod([x,41,mid],[x,23,mid],.08,steel);
      box(x,19,mid,5,9,.16,a>0?rose:pool);
      for(let j=0;j<6;j++) box(x-2+j*.8,14,mid,.76,1+random()*4,.15,a>0?rose:pool);
      butterfly(x,19,mid-.4,1.06);
    }
  }
  if(index===13) {
    const z=mid-10;
    for(const a of [-1,1]) rod([3*a,17,z],[3*a,40,z],.11,silver);
    put(new T.CylinderGeometry(5,5,.75,36).rotateX(Math.PI/2).translate(0,16,-z),ink);
    for(let i=0;i<12;i++) {
      const a=tau*i/12;
      box(4.3*Math.sin(a),16+4.3*Math.cos(a),z-.46,.24,.8,.14,i===4?steel:peach,false,-a);
    }
    rod([0,16,z-.66],[-3,16.3,z-.66],.21,tile);
    rod([0,16,z-.66],[-2,19.46,z-.66],.13,pink);
  }
  if(index===16) {
    const x=9;
    box(x,2.4,mid,5,5,6,rose,true);
    box(x,3.5,mid,5.2,2.3,6.2,glass);
    box(x,5,mid,6,.35,7,bone);
    sign('PAY',x,5.9,mid-3,.29,peach,[1]);
    box(6,1,mid-4,1,2,1,steel,true);
    for(let j=0;j<8;j++) box(6-.27*j,2+.82*j,mid-4,.34,.91,.3,j%2?rose:bone,false,.32);
    oval(x,.2,mid-2,4,1.55,4,frost);
  }
  // Faded aquarium mobiles trail loose streamers above the left aisle.
  if(aquarium) for(let j=0;j<3;j++) {
    const x=-6-3*j,z=start+6+j*9,y=9+2*Math.cos(j+index);
    rod([x,y,z],[x,20,z],.05,steel);
    put(new T.SphereGeometry(2.35,12,5,0,tau,0,tau/4).translate(x,y,-z),j===1?rose:pool);
    ring(x,y,z,2.34,.12,j===1?pink:aqua);
    for(let k=-2;k<=2;k++) {
      const u=x+k*.7;
      rod([u,y,z],[u+.65,y-2,z+1],.07,tile);
      rod([u+.65,y-2,z+1],[u,y-4+random(),z+2],.06,j===1?rose:pool);
    }
  }
  // Mesh positions are relative to the beginning of the mall. Section
  // boundaries use identical samples, independent of the streaming order.
  const bend = parts => {
    const g=merge(parts), p=g.attributes.position, wear=new Float32Array(p.count);
    for(let i=0;i<p.count;i++) {
      const q=-p.getZ(i), y=p.getY(i), x=p.getX(i);
      p.setXYZ(i,x+centre(from+q)-centre(from),y-SLOPE*q,-q);
      wear[i]=Math.abs(x)>18?.78:y>5?.52:.26;
    }
    g.setAttribute('wear',new T.BufferAttribute(wear,1));
    g.computeVertexNormals();
    return g;
  };
  return [bend(shell),bend(detail)];
}

export class Plaza {
  constructor(scene,solid) {
    this.group=new T.Group();
    scene.add(this.group);
    this.solid=solid;
    this.material=solidMaterial({rust:true});
    this.bays=new Map();
  }
  clear() {
    for(const pair of this.bays.values()) for(const m of pair) {
      this.solid.shapes.delete(m.geometry);
      m.geometry.dispose();
    }
    this.solid.all=this.solid.all.filter(o=>o.mesh.parent!==this.group);
    this.group.clear();
    this.bays.clear();
    this.from=null;
  }
  update(S,off) {
    const p=plazaAt(S.t,890);
    if(this.bays.size && this.from!==p?.from) this.clear();
    this.group.visible=!!p;
    this.inside=p ? smooth(0,22,Math.min(p.q,PLAZA-p.q)) *
      (1-smooth(16,24,S.y-plazaFloor(S.t))) *
      (1-smooth(18,25,Math.abs(S.x-centre(S.t)-MALL_X))) : 0;
    if(!p) return;
    this.from=p.from;
    this.group.position.set(centre(p.from)+MALL_X-off.x,plazaFloor(p.from)-off.y,-p.from-off.z);
    // Prepare one bay per frame until caught up. A direct start inside
    // the building must have collision geometry before the next step.
    const here=Math.floor(p.q/BAY);
    for(let i=Math.max(0,here-2);i<Math.min(PLAZA/BAY,Math.max(1,here+22));i++) {
      if(this.bays.has(i)) continue;
      const pair=plazaBay(p.from,i).map(g=>new T.Mesh(g,this.material));
      this.bays.set(i,pair);
      this.group.add(...pair);
      pair[0].userData.plaza=true;
      this.solid.add(pair[0]);
      if(i>here+1) break;
    }
    for(const [i,[structure,detail]] of this.bays) {
      structure.visible=i>=here-4 && (i===0 || i<=here+22);
      detail.visible=structure.visible && (i===0 || i<=here+8);
    }
  }
}
