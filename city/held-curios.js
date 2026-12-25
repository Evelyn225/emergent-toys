// Fishing finds, small treasures and ammunition get full held art as well as their small ground icons.
DENSE.neon = it => sculptSurface(28, 23, (x,y) => {
  if (Math.abs(x)>5.8 || y < -9.5 || y > 9.5) return null;
  if (Math.abs(y)>8.2 || Math.abs(x)>5.1) return ['=',C(GRAY,12)];
  const text=dText(x,y,0,-1,'NEON') || dText(x,y,0,3,`${it.uses} PACKS`);
  if(text)return[text,C(WHITE,15),true];
  return dLit(.7-x*.035,MAG,7);
});
DROPPED_ART.neon = () => [['.------.','| NEON |','| :::: |',"'------'"],ch=>C(/[NEON]/.test(ch)?WHITE:MAG,13)];
DENSE.weed = it => sculptSurface(28,25,(x,y)=>{
  if (Math.abs(x)>6.3 || y < -10.3 || y>10.3) return null;
  if (Math.abs(x)>5.6 || Math.abs(y)>9) return ['=',C(WARM,12)];
  const text=dText(x,y,0,-6.6,'WEED') || dText(x,y,0,6.7,`${it.uses} PACKS`);
  if(text) return [text,C(WHITE,15),true];
  // A central stalk and three joined leaf pairs behind the clear front of the pouch.
  if(Math.abs(x)<.4&&Math.abs(y)<4.5) return ['|',C(GREEN,15)];
  for(const v of [-2.8,0,2.8]) if(Math.abs(y-v+Math.abs(x)*.6)<.65&&Math.abs(x)<4.6) return [x<0?'\\':'/',C(GREEN,13)];
  return dLit(.65-x*.03,GREEN,4);
});
DROPPED_ART.weed = () => [['.------.','| WEED |','| \\|/ |',"'------'"],ch=>C(/[WEED]/.test(ch)?WHITE:GREEN,13)];
DENSE.joint = () => sculptSurface(20,27,(x,y)=>{
  if(y < -11 || y>11) return null;
  const width=1.1+(y+11)*.025;
  if(Math.abs(x)>width)return null;
  if(y < -9.5)return ['~',C(GREEN,8)];
  return [Math.abs(x)>width-.35?'/':'=',C(y>8?STONE:WHITE,Math.abs(x)>.7?10:14)];
});
DROPPED_ART.joint = () => [['  __',' /==/','/==/',' --'],ch=>C(ch==='='?WHITE:STONE,13)];
function heldAmmo(it) {
  return sculptSurface(32, 18, (x, y) => {
    if (Math.abs(x) > 8.4 || y < -6.6 || y > 7.6) return null;
    if (Math.abs(x) > 7.8 || y < -6 || Math.abs(y - 2.3) < .5 || y > 7) return dLit(.65 - x * .025, WARM, 8);
    if (y < 2.3) {
      for (let k = 0; k < Math.min(24, it.uses); k++) {
        const cx = -6.3 + (k % 8) * 1.8, cy = -4.3 + Math.floor(k / 8) * 2.1;
        const d = dEll(x, y, cx, cy, .65, .8);
        if (d < 1) return [d < .25 ? '.' : 'o', C(d < .25 ? BRICK : YEL, d < .25 ? 6 : 14)];
      }
      return [':', C(BRICK, 5)];
    }
    const word = dText(x,y,0,4,'.38 SPECIAL') || dText(x,y,0,6,'24 ROUNDS');
    return word ? [word,C(RED,13),true] : dLit(.6 - x * .025, WARM, 8);
  });
}
DENSE.ammo = heldAmmo;
DROPPED_ART.ammo = it => [[' .--------.', '| o o o o |', '|.38 BOX  |', " '--------'"], ch => ch === 'o' ? C(YEL, 14) : /[.38BOX]/.test(ch) ? C(RED, 13) : C(WARM, 12)];

function heldShellfish(it) {
  const crab = it.id === 'crab', wave = Math.sin(T * 2.4);
  return sculptSurface(32, 19, (x, y) => {
    if (crab) {
      for (const sg of [-1, 1]) {
        for (let k = 0; k < 3; k++) if (Math.abs(y - (2 + k * 1.7 + sg * x * .15)) < .35 && x * sg > 2.7 && x * sg < 8) return ['/', C(RED, 12)];
        const claw = dEll(x, y, sg * 6.2, -3.4 + wave * sg * .4, 2, 2.5);
        if (claw < 1 && !(Math.abs(x - sg * 6.2) < .5 && y < -3.4)) return dLit(.8 - sg * (x - sg * 6.2) * .12, RED, 9);
      }
      if (Math.abs(Math.abs(x) - 1.7) < .5 && y < -1.8 && y > -3.5) return ['o', C(WHITE, 15)];
      if (dEll(x, y, 0, .7, 5.4, 3.4) < 1) return dLit(dBall(x, y, 0, .7, 5.4, 3.4), RED, 8);
    } else {
      if (y > 2.7 && y < 8.8) for (let k = 0; k < 6; k++) {
        const cx = (k - 2.5) * 1.25 + Math.sin(y * .7 + T * 2 + k) * .55;
        if (Math.abs(x - cx) < .32) return [Math.cos(y * .7 + T * 2 + k) > 0 ? '(' : ')', C(MAG, 11)];
      }
      if (y < -7.6 || y > 3.2 || Math.abs(x) > Math.max(0, (y + 7.6) * .52)) return null;
      if (Math.abs(Math.abs(x) - 1.4) < .5 && Math.abs(y - 1.2) < .55) return ['o', C(WHITE, 15)];
      return dLit(.8 - Math.abs(x) * .07, MAG, 8);
    }
    return null;
  });
}
DENSE.crab = DENSE.squid = heldShellfish;

function heldFishingJunk(it) {
  const id = it.id;
  return sculptSurface(32, 19, (x, y) => {
    if (id === 'oldboot') {
      const cuff = x > -5.6 && x < 1.5 && y > -7.7 && y < 2.5;
      const foot = dEll(x, y, 1.2, 4.5, 7.2, 3.1) < 1;
      if (!cuff && !foot) return null;
      if (y > 6.4) return ['=', C(GRAY, 8)];
      if (cuff && Math.abs(x + 1.7) < 1.3 && Math.abs(fract(y / 2) - .5) < .2) return ['x', C(WARM, 12)];
      return dLit(.55 - x * .025, BRICK, 6);
    }
    if (id === 'tincan') {
      if (Math.abs(x) > 5.4 - Math.max(0, 1 - Math.abs(y)) || Math.abs(y) > 6.7) return null;
      if (Math.abs(y) > 5.8) return ['=', C(GRAY, 12)];
      const word = dText(x, y, 0, -.4, 'BEANS');
      return word ? [word, C(WHITE, 14),true] : [Math.abs(y - x * .4 - 2) < .4 ? '/' : '#', C(y < 2.4 ? ORANGE : GRAY, 8 + dCyl(x, 5.4) * 5)];
    }
    if (id === 'seaweed') {
      for (let k = 0; k < 5; k++) if (Math.abs(x - (k - 2) * 2.2 - Math.sin(y * .5 + T * .9 + k) * .8) < .45 && Math.abs(y) < 7.7 - Math.abs(k - 2)) return [k & 1 ? ')' : '(', C(GREEN, 10 + k)];
      return null;
    }
    if (id === 'plasticbag') { // a thin carrier bag, empty, bunched up in your fist: two handles, a scooped neck, creases fanning up from the grip
      const lean = (y - 8) * .045 + Math.sin(y * .45) * .18, u = x - lean, au = Math.abs(u); // (it flops a little to one side)
      const wide = y < 3.5 ? 6 - .35 * Math.sin((y + 4) * .5) : 5.75 - Math.pow((y - 3.5) / 5, 1.5) * 3.1;
      if (y < -8.7 || y > 9 || au > wide) return null;
      const neck = -2.5 - Math.pow(u / 3.1, 2) * 1.6; // (the scoop between the handles)
      if (au < 3.1 && y < neck) return null;
      if (y < -6.4 && Math.hypot((au - 4.5) / 1.5, (y + 6.4) / 1.9) > 1) return null; // (the handles' rounded tops)
      const print = [[0, 'THANK YOU'], [2, 'THANK YOU'], [4, 'THANK YOU']];
      for (const [at, words] of print) { const word = dText(x, y, .2, at, words); if (word) return [word, C(RED, 12), true]; }
      const fan = Math.atan2(u, 11 - y), up = clamp((9 - y) / 17, 0, 1); // creases: tight at the fist, loosening as they climb
      let shade = 12.2 - u * .16 + Math.sin(fan * 26 + 1.1) * (1.7 - up) + Math.sin(fan * 11 - y * .22) * 1.1;
      if (Math.abs(Math.sin(y * .75 + u * .5 + 1)) < .1 && au > 2.6) shade -= 1.6; // (a few going across, where it's been folded)
      if (y < -3.4) shade -= Math.max(0, 1 - Math.abs(au - 4.4) * 1.1) * 2.6; // (each handle's folded down its middle)
      if (y > 6.6) shade -= (y - 6.6) * 1.3; // (gathered in your hand)
      if (au > wide - .35 || au < 3.4 && y < neck + .4) shade -= 2.2; // (its edges)
      return ['\u0001', C(WHITE, clamp(Math.round(shade), 5, 15))];
    }
    if (id === 'tyre' || id === 'trolleywheel') {
      const d = dEll(x, y, 0, .2, 6.8, 7.4), hole = dEll(x, y, 0, .2, 3.6, 4.5);
      if (d > 1 || hole < 1 && id === 'tyre') return null;
      if (hole < 1) return Math.abs(x) < .6 || Math.abs(y - .2) < .5 ? ['+', C(GRAY, 13)] : ['.', C(GRAY, 5)];
      return [Math.abs(fract((x + y) * .4) - .5) < .16 ? '/' : '#', C(GRAY, 4 + dBall(x, y, 0, .2, 6.8, 7.4) * 5)];
    }
    if (id === 'trafficcone') {
      if (y > 6 && y < 8 && Math.abs(x) < 7.4) return ['=', C(ORANGE, 10)];
      if (y < -7 || y > 6 || Math.abs(x) > (y + 7) * .45) return null;
      return dLit(.7 - x * .04, y > -3.3 && y < -1 || y > 2.5 && y < 4 ? WHITE : ORANGE, 8);
    }
    if (id === 'flipflop') {
      if (dEll(x, y, 0, .3, 4.8, 7.7) > 1) return null;
      if (Math.abs(y + 1.7 - Math.abs(x) * 1.2) < .5 && y < 2.6) return ['/', C(MAG, 13)];
      return dLit(.75 - x * .04, CYAN, 8);
    }
    return null;
  });
}
for (const id of ['oldboot', 'tincan', 'seaweed', 'plasticbag', 'tyre', 'trafficcone', 'flipflop', 'trolleywheel']) DENSE[id] = heldFishingJunk;
DENSE.soggybook = it => {
  const [art, col] = DENSE.book(it, 1);
  return [art, (ch, r, c) => { const value = col(ch, r, c); return C(value >> 4 === BLUE ? BRICK : value >> 4, Math.min(11, value & 15)); }];
};

function heldTreasure(it) {
  const id = it.id, phase = heldUsePhase(it), glint = Math.sin(T * 2.3) > .94;
  return sculptSurface(28, 19, (x, y) => {
    if (id === 'bottlemsg') {
      const half = y < -4.4 ? 1.4 : y < -1.8 ? 1.4 + (y + 4.4) : 4.2;
      if (y < -8 || y > 8 || Math.abs(x) > half) return null;
      if (y < -6.8) return dLit(.6, BRICK, 8);
      if (Math.abs(x) > half - .4 || y > 7.2) return ['|', C(GREEN, 13)];
      if (y > -.5 && y < 5 && Math.abs(x) < 2.8) return [Math.abs(fract(y * .6) - .5) < .12 ? '~' : '#', C(WARM, 13)];
      return Math.abs(x + half * .5) < .3 ? [':', C(WHITE, 10)] : null;
    }
    if (id === 'pearl') {
      const b = dSphere(x, y, 5.2);
      if (b < 0) return null;
      return [glint && x < -1.5 && y < -1.5 ? '*' : dFill(b), C(b > .8 ? WHITE : WARM, 9 + b * 6)];
    }
    if (id === 'goldring') {
      const d = dEll(x, y, 0, 1.4, 5.7, 5.4), hole = dEll(x, y, 0, 1.4, 4.3, 4);
      if (dEll(x, y, 0, -4, 1.7, 1.5) < 1) return [glint ? '*' : '#', C(CYAN, 15)];
      return d < 1 && hole > 1 ? dLit(.65 - x * .045, YEL, 9) : null;
    }
    if (id === 'divewatch') {
      if (Math.abs(x) < 3.7 && Math.abs(y) < 8) {
        if (Math.abs(y) > 4.3) return [Math.floor(y) & 1 ? '=' : '#', C(GRAY, 9)];
        if (Math.abs(x) > 3 || Math.abs(y) > 3.5) return dLit(.7, GRAY, 10);
        const time = String(Math.floor(tod)).padStart(2, '0') + ':' + String(Math.floor(fract(tod) * 60)).padStart(2, '0');
        const text = dText(x, y, 0, .2, time);
        return text ? [text, C(CYAN, 15),true] : ['.', C(GRAY, 3)];
      }
      return null;
    }
    if (id === 'wishcoins') {
      for (const [cx, cy] of [[-3, -2], [2, -3], [-4, 2], [1, 2], [4, 5]]) {
        if (dEll(x, y, cx, cy, 2.3, 2) < 1) return [glint ? '*' : 'o', C(YEL, 13)];
      }
      return null;
    }
    const d = Math.hypot(x, y) / 6.2;
    if (d > 1) return null;
    if (d > .82) return dLit(.6 - x * .035, id === 'compass' ? YEL : GRAY, 9);
    if (id === 'compass') {
      for (const [cx, cy, word] of [[0, -4.1, 'N'], [4.1, .2, 'E'], [0, 4.2, 'S'], [-4.1, .2, 'W']]) {
        const text = dText(x, y, cx, cy, word); if (text) return [text, C(WHITE, 14),true];
      }
      const angle = -a + (phase >= 0 ? Math.sin(phase * 10) * .15 * (1 - phase) : 0);
      const along = x * Math.sin(angle) - y * Math.cos(angle), across = x * Math.cos(angle) + y * Math.sin(angle);
      if (Math.abs(across) < .5 && Math.abs(along) < 3.7) return ['|', C(along > 0 ? RED : WHITE, 14)];
      return ['.', C(GRAY, 3)];
    }
    const stamp = dText(x, y, 0, -1.2, 'KING') || dText(x, y, 0, 2, '1908');
    return stamp ? [stamp, C(WHITE, 14),true] : dLit(.7 - x * .035, GRAY, 8);
  });
}
for (const id of ['bottlemsg', 'oldcoin', 'goldring', 'pearl', 'compass', 'divewatch', 'wishcoins']) DENSE[id] = heldTreasure;

// The moving-day lamp keeps its pleated amber shade and metal foot in your hand.
DENSE.movinglamp = () => sculptSurface(30, 27, (x,y) => {
  if(y < -11 || y > 11)return null;
  if(y < -1){
    const width=3.1+(y+11)*.38;
    if(Math.abs(x)>width)return null;
    if(y > -2)return ['=',C(ORANGE,13)];
    return [Math.abs(x)>width-.45?(x<0?'/':'\\'):Math.floor((x+width)*2)%4===0?'|':':',C(ORANGE,11+2*dCyl(x,width))];
  }
  if(y < 8 && Math.abs(x)<.55)return ['|',C(GRAY,x<0?14:9)];
  if(dEll(x,y,0,9,4.4,1.7)<1)return dLit(.65-x*.04,GRAY,9);
  return null;
});

// The telescope magnifies the existing scene, without another world render, and lets you see that much further
// (state.js stretches the view distance): far enough to make out the other islands across the water.
const TELESCOPE_REACH=5;
const telescopeActive=()=>(!!fx.telescope&&heldItem()?.id==='telescope'&&handheldMode()||!!fx.lookout&&mode==='walk')&&!freecam; // (yours, or the lookout's: islands-content.js)
DROPPED_ART.telescope=()=>[[' ___============(O)'],ch=>C(ch==='O'?CYAN:YEL,12)];
// The eyepiece uses solid colour cells: a brass inner lip and knurled middle,
// a shaded outer edge, and a darkened view rim. Pixel distances keep it round
// whatever the character cell's shape. The control caption remains lettering.
function drawTelescope(){
 if(!telescopeActive())return;
 const cx=cols*cw/2,cy=rows*FS/2,R=Math.min(cx,cy)*.82,band=cw*3.6,lip=cw*1.1,edge=cw*.9;
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const i=r*cols+c,dx_=(c+.5)*cw-cx,dy_=(r+.5)*FS-cy,d=Math.hypot(dx_,dy_);
  if(d<R*.88)continue;
  if(d<R){const k=Math.round((d-R*.88)/(R*.12)*3);if(BG[i]!==NONE)BG[i]=(BG[i]&0xF0)|Math.max(0,(BG[i]&15)-k);COL[i]=(COL[i]&0xF0)|Math.max(0,(COL[i]&15)-k);continue;} // (vignette)
  FOGS[i]=FOGB[i]=0;
  if(d>R+band){BG[i]=C(GRAY,0);set(i,' ',0);continue;}
  const th=Math.atan2(dy_,dx_);
  const shine=.75+.35*Math.cos(th+Math.PI*.75),inner=d<R+lip,outer=d>R+band-edge; // (the light from over your left shoulder)
  const knurl=!inner&&!outer&&fract(th*64/TAU)<.5;
  BG[i]=C(inner?YEL:outer?GRAY:BRICK,(inner?13:outer?7:knurl?8:5)*shine);set(i,' ',0);
 }
 if(!fx.lookout){ // the caption, under the ring (at the lookout the prompt says how to step back)
  const text='6x   Q: lower telescope',r=Math.min(rows-2,Math.floor((cy+R+band)/FS)+1),c0=Math.floor(cols/2-text.length/2);
  for(let k=0;k<text.length;k++){const c=c0+k;if(c>=0&&c<cols)set(r*cols+c,text[k],C(GRAY,11));}
 }
}
