// Sixteen metres at a time. Local -z is downhill. The street renderer shears
// adjacent bays to the same centre and altitude at their shared seam.
import * as T from './three.module.min.js';
import { merge, paint } from './util.js';

const milk = [.97,.86,.94], berry = [.8,.025,.23], lilac = [.48,.28,.92],
  plum = [.105,.035,.16], pearl = [.88,.96,1,.12], glass = [.16,.07,.35,.18],
  neon = [1,.12,.46,2], lemon = [1,.74,.22,2.1], mint = [.19,1,.92,1.8];
const tau = 2 * Math.PI;
const vec = a => new T.Vector3(...a);

function kit() {
  const parts = [];
  function add(g, c) { parts.push(paint(g, c)); }
  function slab(x,y,z,w,h,d,c) { add(new T.BoxGeometry(w,h,d).translate(x,y,z),c); }
  function oval(x,y,z,w,h,d,c,n=12) {
    add(new T.SphereGeometry(1,n,8).scale(w,h,d).translate(x,y,z),c);
  }
  function rod(a,b,r,c) {
    const v = vec(b).sub(vec(a));
    const g = new T.CylinderGeometry(r,r,v.length(),6);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    add(g.translate(...vec(a).lerp(vec(b),.5).toArray()),c);
  }
  function tube(points,r,c,n=24,closed=false) {
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vec),closed),n,r,7,closed),c);
  }
  function glint(x,y,z,r,c) {
    add(new T.OctahedronGeometry(1).scale(.26*r,r,.25*r).translate(x,y,z),c);
    add(new T.OctahedronGeometry(1).scale(.76*r,.22*r,.23*r).translate(x,y,z),c);
  }
  return { add, slab, oval, rod, tube, glint, finish: () => merge(parts) };
}

// Sugar Station. A people mover with no cars left, and the tracks tied in
// bows. Large enamel shells, smoked strip windows and chrome window gaskets.
function platform() {
  const { slab, oval, rod, finish } = kit();
  for (const s of [-1,1]) {
    slab(s*14,4,-8,8,12,16,plum);
    for (const [y,h,c] of [[.45,1.8,berry],[1.45,.16,neon],[3,2.84,glass],[4.62,.4,milk],[6.4,3,berry]]) {
      slab(s*9.97,y,-8,.14,h,16,c);
    }
    for (const z of [-4,-12]) {
      // Two pairs of closed platform doors, with lit kick strips.
      for (const d of [-1,1]) {
        slab(s*9.86,2.2,z+d*.97,.12,4.5,1.91,lilac);
        slab(s*9.77,2.64,z+d*.97,.1,2.47,1.62,glass);
        slab(s*9.70,1.5,z+d*.97,.06,.075,1.6,lemon);
      }
      oval(s*13.8,8,z,4.5,2.6,4.55,milk);
      oval(s*13.8,8,z,4.64,1.52,4.6,glass);
      oval(s*13.8,7.2,z,4.76,.26,4.67,neon);
      for (let j=0;j<5;j++) {
        const a = z - 3.5 + j*.31;
        slab(s*9.85,5.73,a,.11,.22+j*.18,.18,j===4 ? lemon : neon);
      }
    }
    for (const [x,y,r,c] of [[10,4.95,.22,pearl],[10,5.19,.065,mint],[12,10,.36,pearl],[16,10,.36,pearl]]) {
      rod([s*x,y,0],[s*x,y,-16],r,c);
    }
  }
  return finish();
}

function ribbon() {
  const { tube, glint, oval, finish } = kit();
  for (const s of [-1,1]) {
    // One continuous loop per side. The loose ends dive into the track.
    const loop = [[12,10,-14],[14,17,-12],[11,22,-10],[6,22,-9],[0,15,-8],
      [6,13.6,-7],[12,15,-6],[15,20,-5],[13,22,-4],[10,17,-3],[12,10,-2]];
    for (const [dz,r,c] of [[0,.84,berry],[.67,.28,pearl],[.89,.115,neon],[-.7,.19,lilac]]) {
      tube(loop.map(([x,y,z])=>[s*x,y,z+dz]),r,c,42);
    }
    for (let i=0;i<7;i++) {
      const x = 1.5 + i*1.4;
      oval(s*x,14.73-.8*Math.sin(i*.57),-6.5+i*.3,.3,.3,.3,i%2 ? pearl : lemon,8);
    }
    // Two swept wings per side of the jewel.
    for (let i=0;i<3;i++) {
      const x = 3.2-i*.45;
      oval(s*x,15.7-i*.78,-6.18,2.1-i*.32,.54,.39,i===1 ? lilac : milk);
    }
  }
  const heart = [[0,16],[-1.4,16.94],[-2.48,15.62],[-2.12,14.17],[0,12.1],[2.12,14.17],[2.48,15.62],[1.4,16.94]];
  tube(heart.map(([x,y])=>[x,y,-5.5]),.35,pearl,36,true);
  tube(heart.map(([x,y])=>[x*.82,14.7+(y-14.7)*.82,-5.26]),.14,neon,36,true);
  glint(0,14.76,-5,1.4,lemon);
  return finish();
}

// The clock above the first and last platforms has grown smaller clocks
// on its rim. The hands keep the same angle relative to their parent.
function dial() {
  const { add, rod, glint, oval, finish } = kit();
  function clock(x,y,z,r,a,depth) {
    const at = (t,k) => [x+Math.cos(t+a)*r*k,y+Math.sin(t+a)*r*k,z];
    add(new T.TorusGeometry(r,.105*r,6,depth ? 36 : 16).translate(x,y,z),pearl);
    oval(x,y,z-.24*r,r,r,.23*r,glass,20);
    for (let j=0;j<12;j++) {
      const t = tau*j/12;
      rod(at(t,.72),at(t,.88),r*.024,j%3 ? milk : neon);
      if (depth && j%3===0) clock(...at(t,1.27),r*.33,t+a+.43,depth-1);
    }
    rod(at(0,0),at(.52,.61),r*.044,lemon);
    rod(at(0,0),at(2.62,.44),r*.057,mint);
    glint(x,y,z+.08*r,r*.25,neon);
  }
  clock(0,27,-8,7.4,0,2);
  for (const s of [-1,1]) {
    rod([s*14,9,-8],[s*11,28,-8],1.1,lilac);
    rod([s*14,9,-8],[s*6,23,-8],.63,pearl);
  }
  return finish();
}

function railRoof() {
  const { tube, glint, finish } = kit();
  for (const s of [-1,1]) {
    for (const [h,r,c] of [[0,.49,lilac],[.42,.14,mint]]) {
      tube([[s*12,10+h,0],[s*9,13+h,-4],[0,15+h,-8],[-s*9,13+h,-12],[-s*12,10+h,-16]],r,c);
    }
    glint(s*6,14,-6*s-8,1.08,lemon);
  }
  return finish();
}

// Paired ticket machines under the station clock. The enamel lid wraps
// the ends of the oval window bands that run down both platforms.
function tickets() {
  const { slab, oval, glint, finish } = kit();
  for (const s of [-1,1]) {
    const x = 14*s;
    slab(x,3,.08,7.96,9,.22,berry);
    oval(x,8,.12,4,2.3,.76,milk);
    oval(x,8,.29,3.3,1.78,.72,glass);
    glint(x,8,1.1,1.42,lemon);
    for (const d of [-1,1]) {
      glint(x+d*1.83,8,1,.62,neon);
      const u = x + d*1.55;
      slab(u,2,.28,2.66,5.92,.32,lilac);
      slab(u,3.35,.47,2.34,2.19,.17,plum);
      slab(u,3.49,.58,1.95,1.42,.09,mint);
      slab(u,1.69,.54,1.48,.38,.24,glass);
      slab(u,1.69,.68,1.22,.08,.07,lemon);
    }
    slab(x,5.45,.47,7.84,.68,1.1,pearl);
    slab(x,5.26,1.04,7.73,.13,.06,neon);
  }
  return finish();
}

// Small fixed batches, shared by every appearance. Keep the sky open above
// the jump and use the towers to mark the edges of the submerged stretches.
export const concourses = {
  sugar: [
    [platform, () => true],
    [tickets, i => i===0],
    [dial, i => i===0 || i===15],
    [ribbon, i => [0,4,8,12,15].includes(i)],
    [railRoof, i => i>4 && i<12 && i!==8]
  ]
};
