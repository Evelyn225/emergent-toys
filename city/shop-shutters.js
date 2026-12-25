// Roller shutters: a shop shut for the night (or for good) pulls a slatted steel curtain down over its windows and
// door. It runs in guide rails set 8 cm back in the reveal, from the housing box it rolls up into at the head of the
// opening: ribbed slats, each lip catching the light and the crease under it in shadow, a heavier bottom bar with the
// padlock in the middle. Most are galvanised; some are painted green, blue or red. Further off the slats blur into
// an even ribbed texture. Shared by every facade family (through architectureShutter, or directly).
// a: across the opening (the caller's along-the-wall coordinate), a0..a1 its sides; z0..z1 its sill and head;
// sa: how far a ray drifts along a per unit of depth (WH.sl when a runs with the wall's u, as every facade's along does)
const SHOP_SHUTTER = { dep: .008, slat: .009, housing: .022, rail: .004, bar: .012, lock: .006 };
const SHUTTER_PAINT = [GRAY, GRAY, GRAY, GRAY, GREEN, BLUE, BRICK], SHUTTER_PAINT_OF = new WeakMap();
function shutterPaint(sh) { // one colour for all of a shop's shutters: from its name and its building
  let p = SHUTTER_PAINT_OF.get(sh);
  if (p === undefined) {
    let h = Math.floor((sh.architecture?.seed ?? 0) * 1e3);
    for (const ch of sh.word) h = (h * 31 + ch.charCodeAt(0)) | 0;
    SHUTTER_PAINT_OF.set(sh, p = SHUTTER_PAINT[(hash(h & 0xffff, (h >>> 16) & 0xffff, 1501) * SHUTTER_PAINT.length) | 0]);
  }
  return p;
}
const ABANDONED_SHUTTER_STYLES = new WeakMap();
function abandonedShutterStyle(sh) {
  let style=ABANDONED_SHUTTER_STYLES.get(sh);
  if(style)return style;
  let seed=Math.floor((sh.architecture?.seed??0)*1e3);
  for(const ch of sh.word)seed=(seed*31+ch.charCodeAt(0))|0;
  const q=hash(seed&0xffff,(seed>>>16)&0xffff,1517),kind=Math.floor(q*3);
  const texture=new Uint8Array(64*64),totals=new Uint16Array(4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const v=y/64,patch=hash(x>>3,Math.floor(y/5),seed)+hash(Math.floor(x/3),y>>1,seed+1)*.35;
    const foot=.08+hash(x>>2,1,seed+2)*.16;
    let material=0;
    if(kind===0){if(v<foot||patch>.96)material=1;if(v>=foot&&patch>1.19)material=2;}
    else if(kind===1){if(patch>.75)material=2;if(v<foot||patch>.65&&patch<.74)material=1;}
    else {if(patch>1.04)material=2;if(v<foot)material=1;}
    if(v<.055&&hash(x>>1,0,seed+3)>.4)material=3;
    const run=v>.15&&v<.8&&hash(x>>1,2,seed+4)>.9;
    texture[y*64+x]=material+(run?4:0);totals[material]++;
  }
  const maps=[texture];
  for(let size=32;size>=1;size>>=1){
    const prior=maps.at(-1),next=new Uint8Array(size*size),stride=size*2;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=y*2*stride+x*2,a=prior[i],b=prior[i+1],c=prior[i+stride],d=prior[i+stride+1];
      next[y*size+x]=b===c||b===d?b:c===d?c:a;
    }
    maps.push(next);
  }
  let dominant=0;for(let j=1;j<4;j++)if(totals[j]>totals[dominant])dominant=j;
  maps.at(-1)[0]=dominant;
  style={kind,paint:[BLUE,GREEN,GRAY][Math.floor(q*7)%3],maps,dent:.35+q*.3};
  ABANDONED_SHUTTER_STYLES.set(sh,style);return style;
}
// A cached stepped flake/rust map follows the shutter's steel, with smaller
// fragments disappearing into its mip levels at distance. Broad stains at the
// foot survive; existing rails, lock, recess and openings retain their depth.
function abandonedShutterTint(sh,a,z,a0,a1,z0,z1,L,d,col) {
  const s=abandonedShutterStyle(sh),u=fract((a-a0)/(a1-a0)+fract(a0*.83)),v=clamp((z-z0)/(z1-z0),0,.9999);
  let footprint=d/projY*64/Math.min(a1-a0,z1-z0),lod=0;
  while(footprint>2&&lod<6){footprint*=.5;lod++;}
  const size=64>>lod,mark=s.maps[lod][Math.floor(v*size)*size+Math.floor(u*size)],material=mark&3;
  const base=material===1?BRICK:material===3?GREEN:material===2?(s.kind===0?ORANGE:GRAY):s.kind===0?GRAY:s.paint;
  let level=(col&15)+(material===1?.5:material===2?1:material===3?-1:0);
  if(mark&4)level-=1;
  // Older heavy curtains have wider courses; deposits catch the rolled lips.
  const course=SHOP_SHUTTER.slat*2;
  if(course*projY/d>1.5){const q=fract((z1-z)/course);if(q<.25)level+=1;else if(q>.8)level-=1;}
  if(lod<2){const dx=u-s.dent,dy=(v-.53)*1.7;if(dx*dx+dy*dy<.008)level+=dx<0?1:-1;}
  return C(base,level);
}
// how far down a shop's shutter is (0: up, out of sight in its housing; 1: down to the sill). At closing time it rolls
// down over SHUTTER_ROLL game hours (about 3 real seconds: a game hour is 20), easing in and out; at opening time it
// rolls back up the same way. From the clock alone, so every facade family agrees and a reload looks the same.
const SHUTTER_ROLL = 0.15;
function shutterDrop(sh, t = tod) {
  if (sh.kind === SHOP_APTS) return 0;
  if (sh.kind === SHOP_SHUT || !sh.hours) return openAt(sh, t) ? 0 : 1;
  const o = sh.hours[0], c = sh.hours[1];
  if (c - o >= 24) return 0;
  const ease = k => k * k * (3 - 2 * k), since = h => mod(t - h, 24);
  if (!openAt(sh, t)) return since(c) < SHUTTER_ROLL ? ease(since(c) / SHUTTER_ROLL) : 1; // (coming down)
  return since(o) < SHUTTER_ROLL ? 1 - ease(since(o) / SHUTTER_ROLL) : 0; // (going up)
}
// for drawing: open, or shut with its shutter still on the way down or up (its lights still on behind it)
const shopLit = sh => openAt(sh, tod) || shutterDrop(sh) < 1;
// a shutter part of the way down shows the window under it: the caller draws that when this returns false
function shopShutter(i, a, z, a0, a1, z0, z1, sh, L, d, sa = WH.sl) {
  const w = SHOP_SHUTTER, paint = shutterPaint(sh), top = z1 - w.housing, k = shutterDrop(sh) || 1; // (asked for while open: all the way down)
  if (z > top) { // the housing, its lower lip
    BG[i] = C(GRAY, 1.5 + L * .12 + day * .3);
    if (z - top < .004) BG[i] = C(GRAY, 1 + L * .1); // its lower lip, in shadow
    return set(i, ' ', 0), true;
  }
  let ca = a, cz = z;
  if (d < SHOP_WINDOW.near) { // up close: set back in the reveal, the rails and the head either side of it
    const sz = (z - eye) / WH.dn;
    let q = w.dep, s = 'back';
    if (sa > 1e-6 && (a1 - a) / sa < q) { q = (a1 - a) / sa; s = 'side'; }
    if (sa < -1e-6 && (a0 - a) / sa < q) { q = (a0 - a) / sa; s = 'side'; }
    if (sz > 1e-6 && (top - z) / sz < q) { q = (top - z) / sz; s = 'ceil'; }
    if (sz < -1e-6 && (z0 - z) / sz < q) { q = (z0 - z) / sz; s = 'floor'; }
    if (s === 'side') { BG[i] = C(GRAY, .9 + L * .1); return set(i, ' ', 0), true; } // the guide rail's channel
    if (s === 'ceil') { BG[i] = C(GRAY, .5); return set(i, ' ', 0), true; } // under the housing
    if (s === 'floor') { if (k < 1) return false; BG[i] = C(GRAY, 1 + L * .1); return set(i, ' ', 0), true; } // the sill
    ca = a + sa * q; cz = z + sz * q;
  }
  if (k < 1) { // on its way: the curtain's foot at zb, everything on it riding up and down with it
    const zb = top - k * (top - z0);
    if (cz < zb) return false;
    cz -= zb - z0;
  }
  const fine = w.slat * projY / d; // (rows a slat spans on screen)
  if (ca - a0 < w.rail || a1 - ca < w.rail) { BG[i] = C(GRAY, 1.2 + L * .12); return set(i, ' ', 0), true; } // its edges in the rails
  if (cz - z0 < w.bar) { // the bottom bar, the padlock through it
    const lock = fine > 1 && Math.abs(ca - (a0 + a1) / 2) < w.lock && cz - z0 > .002 && cz - z0 < w.bar - .002;
    BG[i] = lock ? C(YEL, 1.4 + L * .08) : C(paint, 1.8 + L * .15);
    if (!lock && cz - z0 < .002) BG[i] = C(paint, 1.2 + L * .1); // its foot, in shadow
    if(!lock&&sh.kind===SHOP_SHUT)BG[i]=abandonedShutterTint(sh,ca,cz,a0,a1,z0,top,L,d,BG[i]);
    return set(i, ' ', 0), true;
  }
  if (fine < 2) {
    BG[i] = C(paint, 1.2 + L * .12 + day * .4);
    if(sh.kind===SHOP_SHUT)BG[i]=abandonedShutterTint(sh,ca,cz,a0,a1,z0,top,L,d,BG[i]);
    return set(i, ' ', 0), true;
  } // too far to make out each slat: their ribs as one even panel
  const q = fract((top - cz) / w.slat), lip = q < .22, crease = q > .84;
  BG[i] = C(paint, (crease ? .7 : lip ? 1.9 : 1.3) + L * .12 + day * .4);
  if(sh.kind===SHOP_SHUT)BG[i]=abandonedShutterTint(sh,ca,cz,a0,a1,z0,top,L,d,BG[i]);
  return set(i, ' ', 0), true;
}

// ---- the shopkeeper: at closing time one of the staff steps out, hauls the shutter down by its bottom bar (arms up,
// then bent over as it comes down), crouches to lock it at the foot, and steps back to the pavement to walk home as an
// ordinary passer-by. At opening time someone crouches to unlock it, pushes it up overhead, and goes in. Only near you.
const SHUTTER_LOCK = 0.06, SHUTTER_STEP = 0.05; // game hours: locking up (a second or so), stepping back (one more)
const SHUTTER_KEEPER_R = 5; // cells
const shutterKeepers = new Map(); // door -> { p, key }
const shutterWall = new WeakMap(); // door -> how far in from its pavement line the front is
function shutterFront(d) {
  let w = shutterWall.get(d);
  if (w === undefined) {
    const n = Math.hypot(d.nx || 0, d.ny || 0) || 1, ux = (d.nx || 0) / n, uy = (d.ny || 0) / n;
    for (w = 0; w < 0.4 && !map[idx(Math.floor(worldCoord(d.x + ux * w)), Math.floor(worldCoord(d.y + uy * w)))]; w += 0.01);
    shutterWall.set(d, w = w >= 0.4 ? 0.1 : w);
  }
  return w;
}
// someone to do it: one of the shop's own staff if they're in, else anyone indoors out of your sight
function shutterKeeperFor(d) {
  let best = null;
  const busy = new Set([...shutterKeepers.values()].filter(k => !k.done).map(k => k.p)); // (one shutter at a time: two shops closing side by side get a person each)
  for (const p of people) {
    if (!p.hidden || p.dead || p.follow || p.hooked || busy.has(p)) continue;
    if (p.work === d) return p;
    if (!best && Math.hypot(rel(p.x - px), rel(p.y - py)) > visR()) best = p;
  }
  return best;
}
// where they are in it: [pose, out from the front (0 at it), done]
function shutterKeeperPhase(sh) {
  const [o, c] = sh.hours, since = h => mod(tod - h, 24), sc = since(c), so = since(o);
  if (!openAt(sh, tod) && sc < SHUTTER_ROLL + SHUTTER_LOCK + SHUTTER_STEP) {
    if (sc < SHUTTER_ROLL) return { pose: shutterDrop(sh) < 0.55 ? 'cheer' : 'reach', back: 0, closing: true };
    if (sc < SHUTTER_ROLL + SHUTTER_LOCK) return { pose: 'crouch', back: 0, closing: true };
    const k = (sc - SHUTTER_ROLL - SHUTTER_LOCK) / SHUTTER_STEP;
    return { pose: 'walk' + (Math.floor(k * 12) & 7), back: k, closing: true, turned: true };
  }
  if (openAt(sh, tod) && so < SHUTTER_ROLL) return { pose: so < SHUTTER_ROLL * 0.25 ? 'crouch' : shutterDrop(sh) > 0.45 ? 'reach' : 'cheer', back: 0, closing: false };
  return null;
}
function drawShutterKeepers() {
  if (mode === 'room') return;
  const seen = new Set();
  forNear(doorsB, d => {
    const sh = d.sh;
    if (d.use !== 'shop' || !sh.hours || sh.kind === SHOP_SHUT || sh.kind === SHOP_APTS || sh.base || sh.hours[1] - sh.hours[0] >= 24) return;
    if (Math.hypot(rel(d.x - px), rel(d.y - py)) > SHUTTER_KEEPER_R) return;
    const ph = shutterKeeperPhase(sh);
    if (!ph) return;
    const key = `${dayNum}:${ph.closing ? 'c' : 'o'}`;
    let k = shutterKeepers.get(d);
    if (!k || k.key !== key) { const p = shutterKeeperFor(d); if (!p) return; shutterKeepers.set(d, k = { p, key }); }
    seen.add(d);
    if (k.done) return;
    const n = Math.hypot(d.nx || 0, d.ny || 0) || 1, ux = (d.nx || 0) / n, uy = (d.ny || 0) / n, out = (shutterFront(d) - 0.035) * (1 - ph.back);
    const x = worldCoord(d.x + ux * out), y = worldCoord(d.y + uy * out), [vx, vy] = R(x, y);
    if (ph.closing && ph.back >= 0.95) return shutterKeeperOff(d, k); // back on the pavement
    if (inView(vx, vy, 0.3)) drawFigure(vx, vy, walkGround(x, y), 0.175, ph.turned ? -ux : ux, ph.turned ? -uy : uy, streetLook(k.p), ph.pose);
  });
  for (const [d, k] of shutterKeepers) if (!seen.has(d)) { shutterKeeperOff(d, k); shutterKeepers.delete(d); } // (out of range, or all done: next time, someone new)
}
// from here they're just somebody walking home (closing up; opening, they've gone in)
function shutterKeeperOff(d, k) {
  if (k.done) return;
  k.done = true;
  if (k.key.endsWith('c')) Object.assign(k.p, { x: d.x, y: d.y, hidden: false, inside: null, act: '', wait: 1e-4, path: [] });
}
