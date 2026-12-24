// One physical ship model serves shore views and the walkable interior. Window
// openings preserve the city's original colour and depth buffers behind them.
function drawFerry(ship) {
  const [vx,vy]=R(ship.x,ship.y);if(Math.hypot(vx,vy)>vis+FERRY.hl)return;
  const z=FERRY.deck;
  const part=(u,v,hl,hw,z0,z1,shade)=>drawBox(boxAt(vx+ship.c*u-ship.s*v,vy+ship.s*u+ship.c*v,ship.c,ship.s,hl,hw,z0,z1),shade);
  const paint=(i,ch,base,level,background=base,bgLevel=level*.35)=>{set(i,ch,C(base,level));BG[i]=C(background,bgLevel);return true;};
  const flatFill=(base,level=1,least=0)=>(i,t,L)=>paint(i,' ',base,0,base,Math.max(least,(1+L*.4)*level*(HIT.face===5?1.15:HIT.face<3?.9:.8)));
  const flat=(base,level=1)=>flatFill(base,level);
  const text=(i,t,word,u,cu,cv,au,av,height,half,band=.035)=>{
    const [x,y]=ferryPoint(ship,cu,cv),width=Math.min(.027,half*1.8/(word.length+1));
    return worldText(word,u,HIT.w,t,i,x-px,y-py,z+height,ship.c*au-ship.s*av,ship.s*au+ship.c*av,width,band);
  };
  // (cord keeps a rail whole at any distance: solid cells, never typed dashes)
  const line=(u0,v0,z0,u1,v1,z1,r,base=WHITE,light=1)=> {
    const [x0,y0]=ferryPoint(ship,u0,v0),[x1,y1]=ferryPoint(ship,u1,v1);
    // In short lengths close to: one that runs past you is dropped whole, and this way that's only the piece at your elbow.
    const n=close?Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/.3)):1,mix=(a,b,f)=>a+(b-a)*f;
    for(let k=0;k<n;k++)cord(mix(x0,x1,k/n)-px,mix(y0,y1,k/n)-py,mix(z0,z1,k/n),mix(x0,x1,(k+1)/n)-px,mix(y0,y1,(k+1)/n)-py,mix(z0,z1,(k+1)/n),r,base,light);
  };
  const distance=Math.hypot(vx,vy),near=distance<9*lodScale(),close=distance<1.5*lodScale();
  // From the water the windows are dark glass with a sheen; they clear, cell by cell, as you come alongside.
  const glassy=smooth(clamp((distance-2.3)/.7,0,1));
  const glazed=(i,L,u,h)=>{
    if(glassy<=0||glassy<1&&BAYER[(Math.floor(i/cols)&3)*4+(i%cols&3)]>=glassy)return false;
    const lit=night>.45;
    return paint(i,' ',WHITE,0,lit?WARM:CYAN,lit?5:1.3+L*.16+(Math.abs(fract(u*1.6+h*4)-.5)<.07?1.8:0));
  };
  // Orange topsides over a dark boot stripe, so she stands out from the water; portholes along them.
  const side=(i,t,L,h,u)=> {
    const port=near&&h>.045&&h<.09&&Math.hypot((fract(u/.32)-.5)*.32,h-.0675);
    if(port!==false&&port<.0165)return paint(i,' ',WHITE,0,port<.0105?day>.3?BLUE:WARM:WHITE,port<.0105?day>.3?1.5:9:7);
    if(h<.026)return paint(i,' ',WHITE,0,GRAY,.7);
    if(h>.104)return paint(i,' ',WHITE,0,WHITE,3+L*.5);
    return paint(i,' ',WHITE,0,ORANGE,1.6+L*.42-coveGroove(u,.36,.004,t/projX)*.6);
  };
  const hull=(i,t,L)=> {
    if(HIT.face===6)return false;
    if(HIT.face===5) {
      const u=HIT.u-.12,v=HIT.v,cabin=FERRY_CABIN,fp=t/projX;
      // One deck surface: carpet and paint are materials, not overlapping slabs.
      if(u>cabin.aft+cabin.wall&&u<cabin.front&&Math.abs(v)<cabin.side-cabin.wall) {
        const edge=fp<.012&&Math.abs(v)>.13&&Math.abs(v)<.142;
        return paint(i,' ',BLUE,0,edge?YEL:BLUE,edge?3:1.8+L*.18+(hash(Math.floor(u*60),Math.floor(v*60),9141)>.8?.3:0)*coveDetail(t,.1));
      }
      if(Math.abs(u+.98)<.16&&Math.abs(v+.51)<.025)return paint(i,' ',YEL,0,fract((u+v)*24)<.5?YEL:GRAY,5);
      return paint(i,' ',BRICK,0,BRICK,2+L*.34-coveGroove(v,.031,.004,fp)*1.1);
    }
    return side(i,t,L,HIT.w,HIT.u+(HIT.face<=2?HIT.v:0));
  };
  part(-.12,0,2.13,FERRY.hw,.005,z,hull);
  // The bow draws in along a curve, its bulwark a little above the deck.
  for(let n=0;n<9;n++) {
    const f=(n+1)/9,u=2.01+n*.027;
    part(u+.0135,0,.0135,FERRY.hw*(1-.62*f**1.8),.01+f*.02,z+.016+f*.012,(i,t,L)=>HIT.face===6?false:HIT.face===5?paint(i,' ',WHITE,0,WHITE,3+L*.5):side(i,t,L,HIT.w-f*.012,.07));
  }
  if(close)for(const e of [-1,1])part(-.12,e*(FERRY.hw+.006),2.13,.006,.094,.104,flatFill(GRAY,.8)); // the rubbing strake
  // Cabin walls: broad uninterrupted window bays with slim mullions. Both
  // inside and outside look through to the real world and the opposite windows.
  const cabin=FERRY_CABIN,innerAft=cabin.aft+cabin.wall,cabinHalf=(cabin.front-innerAft)/2,cabinCenter=(cabin.front+innerAft)/2;
  for(const side of [-1,1]) {
    const wallV=side*(cabin.side-cabin.wall/2);
    part(cabinCenter,wallV,cabinHalf,cabin.wall/2,z,z+cabin.height,(i,t,L)=> {
      const u=HIT.u+cabinCenter,h=HIT.w-z;
      const mullion=Math.abs(fract((u+1.03)/.6)-.5)>.48;
      if(h>.105&&h<.278&&!mullion)return glazed(i,L,u,h);
      if(HIT.face===(side>0?3:4)&&h>.025&&h<.065)
        return paint(i,text(i,t,'ISLAND BELLE',HIT.u*side,cabinCenter,side*cabin.side,side,0,.045,cabinHalf,.026),WHITE,Math.max(7,L),BLUE,3);
      const trim=Math.abs(h-.1)<.007||Math.abs(h-.282)<.007,inside=HIT.face===(side>0?4:3);
      return paint(i,' ',WHITE,0,trim?BRICK:h<.095?inside?BRICK:BLUE:WHITE,trim?3+L*.2:h<.095?(inside?1.6:2)+L*.2-coveGroove(u,.1,.005,t/projX)*.5:3+L*.42);
    });
  }
  part(cabin.aft+cabin.wall/2,0,cabin.wall/2,cabin.side,z,z+cabin.height,(i,t,L)=> {
    const v=HIT.v,h=HIT.w-z;
    if(Math.abs(v)<cabin.door&&h<.285)return false;
    if(Math.abs(v)>.17&&Math.abs(v)<.415&&h>.11&&h<.275)return glazed(i,L,v,h);
    const frame=Math.abs(Math.abs(v)-.128)<.008||Math.abs(h-.289)<.005||h<.02;
    return paint(i,' ',WHITE,0,frame?BRICK:WHITE,frame?2.4+L*.2:3+L*.42);
  });
  // Cream ceiling, recessed lamps, a blue cap and a little raised wheelhouse.
  part(.32,0,1.32,.49,z+.32,z+.34,(i,t,L)=> {
    const lamp=Math.abs(HIT.v)<.025&&Math.abs(fract((HIT.u+.32)*2)-.5)<.15;
    return paint(i,' ',WHITE,0,lamp?WARM:WHITE,lamp?12:3.4+L*.1-coveGroove(HIT.u,.12,.004,t/projX)*.8);
  });
  part(.32,0,1.34,.505,z+.34,z+.355,(i,t,L)=>paint(i,' ',WHITE,0,HIT.face===5?GRAY:WHITE,HIT.face===5?2+L*.25:3+L*.5));
  // The bridge, forward: raked windows all round between white posts, its own little roof.
  const bridgeWindows=(z0,z1,posts)=>(i,t,L)=> {
    const across=HIT.face<=2?HIT.v:HIT.u,glass=HIT.face<5&&HIT.w>z0&&HIT.w<z1&&Math.abs(fract(across/posts+.5)-.5)*posts>.006;
    const sheen=Math.abs(fract(across*2+HIT.w*5)-.5)<.08;
    return paint(i,' ',WHITE,0,glass?night>.5?WARM:CYAN:WHITE,glass?night>.5?3:1.4+L*.14+(sheen?1.5:0):3+L*.45);
  };
  part(1.88,0,.26,.44,z,z+.37,bridgeWindows(z+.15,z+.31,.145));
  part(1.88,0,.29,.47,z+.37,z+.39,flatFill(ORANGE,1));
  // On the roof: the upper wheelhouse, the funnel with its band, a boat in chocks along each side, the radar mast.
  const roof=z+.355;
  part(1.36,0,.2,.26,roof,roof+.15,bridgeWindows(roof+.055,roof+.125,.13));
  part(1.36,0,.23,.29,roof+.15,roof+.165,flatFill(ORANGE,1));
  part(.75,0,.14,.085,roof,roof+.2,(i,t,L)=>{const h=HIT.w-roof;return paint(i,' ',WHITE,0,h>.165?GRAY:h>.075&&h<.135?WHITE:ORANGE,h>.165?.6:h>.075&&h<.135?3+L*.45:1.6+L*.4);});
  for(const e of [-1,1])part(.75+e*.06,0,.025,.03,roof+.2,roof+.225,flatFill(GRAY,.5));
  if(near) {
    for(const e of [-1,1]) {
      const [ax,ay]=ferryPoint(ship,-.55,e*.36),[bx,by]=ferryPoint(ship,.05,e*.36);
      drawRod(ax-px,ay-py,roof+.06,bx-px,by-py,roof+.06,.045,(i,t,L)=>paint(i,' ',WHITE,0,HIT.w>roof+.066?WHITE:ORANGE,HIT.w>roof+.066?3+L*.45:2+L*.42));
      for(const u of [-.5,0]) {
        part(u,e*.36,.012,.05,roof,roof+.03,flatFill(GRAY,.8));
        line(u,e*.43,roof,u,e*.43,roof+.13,.005,WHITE,2);line(u,e*.43,roof+.13,u,e*.36,roof+.14,.005,WHITE,2); // davits
      }
    }
    for(const u of [-.75,.35])part(u,0,.07,.07,roof,roof+.035,flatFill(GRAY,1.2)); // vents
  }
  line(1.3,0,roof+.165,1.3,0,roof+.36,.007,WHITE,2);
  { const turn=T*1.7,c=Math.cos(turn)*.09,q=Math.sin(turn)*.09;line(1.3-c,-q,roof+.29,1.3+c,q,roof+.29,.008,WHITE,2.4); }
  if(night>.3){const [lx,ly]=ferryPoint(ship,1.3,0);dot(lx-px,ly-py,roof+.37,.014,(i)=>paint(i,' ',WHITE,0,WHITE,15));}
  // Railings around the entire open deck and both side promenades. The port
  // gate has its own bar and a gangway only while securely alongside a terminal.
  for(const side of [-1,1]) {
    for(const [u0,u1] of side<0?[[FERRY_DECK.aft,-1.17],[-.79,FERRY_DECK.bow]]:[[FERRY_DECK.aft,FERRY_DECK.bow]]) {
      for(const h of close?[.04,.0775,.115]:[.115])line(u0,side*FERRY_DECK.side,z+h,u1,side*FERRY_DECK.side,z+h,h>.1?.0045:.003,WHITE,2);
    }
    if(near)for(let u=FERRY_DECK.aft;u<FERRY_DECK.bow;u+=.36)if(!(side<0&&Math.abs(u+.98)<.2))line(u,side*FERRY_DECK.side,z,u,side*FERRY_DECK.side,z+.115,.0045,WHITE,2);
    line(FERRY_DECK.bow,side*FERRY_DECK.side,z,FERRY_DECK.bow,side*FERRY_DECK.side,z+.115,.0045,WHITE,2);
  }
  for(const u of [FERRY_DECK.aft,FERRY_DECK.bow])for(const h of [.055,.115])line(u,-FERRY_DECK.side,z+h,u,FERRY_DECK.side,z+h,.0035,WHITE,2);
  if(!ship.stopped)line(-1.17,-.59,z+.11,-.79,-.59,z+.11,.004,YEL,1.2);
  if(ship.stopped) {
    const ramp=ferryGangway(ship);
    const box=boxAt(ramp.x-px,ramp.y-py,ramp.c,ramp.s,ramp.hl,ramp.hw,Math.min(ramp.h0,ramp.h1)-ramp.thickness,Math.max(ramp.h0,ramp.h1));
    box.planes=courierSurfacePlanes(ramp);
    drawBox(box,(i,t,L)=>paint(i,' ',GRAY,0,GRAY,2+L*.3-coveGroove(HIT.u,.042,.006,t/projX)*1.2),rayBeveledBay);
    for(const side of [-1,1]) {
      const ox=-ramp.s*side*ramp.hw,oy=ramp.c*side*ramp.hw;
      for(const up of [.055,.11])cord(ramp.a[0]+ox-px,ramp.a[1]+oy-py,ramp.h0+up,ramp.b[0]+ox-px,ramp.b[1]+oy-py,ramp.h1+up,.0035,WHITE,2);
      for(const [point,h] of [[ramp.a,ramp.h0],[ramp.b,ramp.h1]])cord(point[0]+ox-px,point[1]+oy-py,h,point[0]+ox-px,point[1]+oy-py,h+.11,.004,WHITE,2);
    }
  }
  // Window seats and the aft deck benches share the same collision records.
  for(let k=0;k<FERRY_SEATS.length;k++) {
    const seat=FERRY_SEATS[k],side=Math.sign(seat.v),base=seat.inside?BLUE:BRICK,b=FERRY_BENCH;
    part(seat.u,seat.v,b.hl,b.hw,z+b.bottom,z+b.top,flat(base,1.15));
    part(seat.u,seat.v+side*(b.hw-.004),b.hl,.006,z+b.top,z+b.back,flat(base,1));
    for(const end of [-1,1])part(seat.u+end*(b.hl-.005),seat.v,.005,b.hw,z+b.top,z+.072,flat(GRAY));
    for(const end of [-1,1])for(const across of [-1,1])part(seat.u+end*.055,seat.v+across*.019,.004,.004,z,z+b.bottom,flat(GRAY,.6));
    if(ferrySeatOccupied(ship.id,k)) {
      const [x,y]=ferryPoint(ship,seat.u,seat.v),look=figStreetLook(9400+ship.id*31+k,[GREEN,RED,STONE,YEL][k%4],BLUE);
      drawFigure(x-px,y-py,z+b.top-7*.175/FIG_TALL,.175,ship.s*side,-ship.c*side,look,'sit7',{light:Math.max(7,day*12)});
    }
  }
  // Café island: timber facing, brass foot rail, pastry cabinet, espresso
  // machine, cups, menu and a stable barista figure behind the serving edge.
  part(.68,0,.57,.09,z,z+.099,(i,t,L)=>paint(i,' ',BRICK,0,BRICK,2+L*.22-coveGroove(HIT.u,.042,.005,t/projX)*.8));
  part(.68,0,.59,.105,z+.099,z+.108,flat(STONE,1.1));
  for(const side of [-1,1])line(.16,side*.13,z+.025,1.2,side*.13,z+.025,.003,YEL,1.2);
  part(.98,0,.12,.065,z+.108,z+.185,flat(GRAY,.95));
  part(.98,-.067,.09,.005,z+.135,z+.174,(i,t,L)=>paint(i,' ',WHITE,0,GRAY,Math.hypot(Math.abs(HIT.u)-.045,HIT.w-z-.155)<.011?.4:4.5));
  for(const u of [.91,1.02])part(u,-.09,.018,.017,z+.109,z+.13,flat(WHITE,1.15));
  part(.32,0,.15,.08,z+.108,z+.17,(i,t,L)=> {
    if(HIT.face!==5&&HIT.w>z+.119&&HIT.w<z+.16)return false;
    return paint(i,' ',WHITE,0,GRAY,3+L*.25);
  });
  for(const u of [.23,.32,.41])part(u,0,.025,.04,z+.11,z+.127,flat(YEL,.9));
  part(.65,0,.1,.015,z+.12,z+.2,(i,t,L)=> {
    const side=HIT.face===3?1:-1;
    return paint(i,HIT.face===3||HIT.face===4?text(i,t,'CAFE',HIT.u*side,.65,side*.015,side,0,.17,.1):' ',WARM,13,BLUE,3);
  });
  const [bx,by]=ferryPoint(ship,1.41,0);
  drawFigure(bx-px,by-py,z,.175,-ship.c,-ship.s,figStreetLook(9281,WHITE,BLUE),'stand',{light:10});
  // Destination display faces into the lounge above the serving counter.
  part(1.62,0,.012,.3,z+.235,z+.297,(i,t,L)=> {
    const text=ship.stopped?'AT '+FERRY_STOPS[ship.stop].name:'NEXT '+FERRY_STOPS[ship.next].name;
    const side=HIT.face===2?1:-1,[x,y]=ferryPoint(ship,1.62-side*.012,0),word=text.toUpperCase(),width=Math.min(.04,.57/(word.length+1));
    return paint(i,HIT.face<=2?worldText(word,HIT.v*side,HIT.w,t,i,x-px,y-py,z+.266,-ship.s*side,ship.c*side,width,.038):' ',YEL,13,BLACK,1);
  });
  // A lifebuoy and flag make the open deck recognisable from the water.
  part(-1.65,.595,.075,.006,z+.03,z+.11,(i,t,L)=>{
    const dw=HIT.w-(z+.07),r=Math.hypot(HIT.u,dw);if(r>.04||r<.02)return false; // (a ring, quartered white)
    const white=Math.abs(fract(Math.atan2(dw,HIT.u)/TAU*4+.5)-.5)<.14;return paint(i,' ',WHITE,0,white?WHITE:RED,3.5+L*.4);});
  line(-2.02,0,z,-2.02,0,z+.38,.0045,WHITE,2);
  { // the flag: streaming aft under way, with the wind at the pier (cloth.js)
    const [wx,wy]=clothWindDir(),fx=ship.stopped?wx:-ship.c,fy=ship.stopped?wy:-ship.s;
    drawFlag(vx+ship.c*-2.02,vy+ship.s*-2.02,z+.29,z+.37,fx,fy,.15,ship.c*3,(i,t,L,along)=>{
      BG[i]=C(Math.abs(HIT.w-(z+.33))<.012?WHITE:RED,Math.max(4,L*.9));return set(i,' ',0),true;}); // (red, a white band across it)
  }
}
function drawFerryTerminal(stop) {
  const position=ferrySignPosition(stop),[x,y]=R(...position);if(Math.hypot(x,y)>vis)return;
  const ship=nextFerry(stop),wait=ship.wait<.1?'BOARDING':`IN ${Math.ceil(ship.wait)}S`;
  const base=outdoorGroundHeight(...position);
  const steel=(i,t,L)=>{BG[i]=C(GRAY,1.5+L*.3);set(i,' ',0);return true;};
  drawBox(boxAt(x-.24,y,1,0,.03,.03,base,base+.008),steel);
  drawBox(boxAt(x,y,1,0,.3,.025,base+.16,base+.26),(i,t,L)=>{
    const upper=HIT.w>base+.212,text=upper?'ISLAND FERRY':wait;
    const side=HIT.face===3?1:-1,frame=Math.abs(HIT.u)>.292||HIT.w<base+.166||HIT.w>base+.254;
    BG[i]=frame?C(WHITE,3+L*.4):Math.abs(HIT.w-base-.212)<.002?C(ORANGE,6):C(BLUE,upper?3:1.4);
    set(i,HIT.face===3||HIT.face===4?worldText(text,HIT.u*side,HIT.w,t,i,x,y+side*.025,base+(upper ? .233 : .189),side,0,Math.min(.04,.57/(text.length+.5)),.041):' ',C(upper?WHITE:YEL,13));return true;
  });
  // Two posts, a cap that lights the board from above, and on the lower bar a lifebuoy beside the timetable.
  for(const e of [-1,1])cord(x+e*.24,y,base+.006,x+e*.24,y,base+.275,.008,GRAY,2);
  drawBox(boxAt(x+.24,y,1,0,.03,.03,base,base+.008),steel);
  drawBox(boxAt(x,y,1,0,.325,.05,base+.275,base+.285),(i,t,L)=>{BG[i]=HIT.face===6&&night>.3?C(WARM,11):C(ORANGE,1.6+L*.42);set(i,' ',0);return true;});
  cord(x-.24,y,base+.13,x+.24,y,base+.13,.004,GRAY,2);
  drawBox(boxAt(x-.1,y,1,0,.05,.006,base+.055,base+.15),(i,t,L)=>{const d=HIT.w-base,line=d<.125&&coveGroove(d,.014,.005,t/projY)>.5&&Math.abs(HIT.u)<.04;
    BG[i]=Math.abs(HIT.u)>.045||d>.144||d<.06?C(GRAY,2):d>.128?C(BLUE,4):C(WHITE,line?3:6+L*.2);set(i,' ',0);return true;});
  drawBox(boxAt(x+.12,y,1,0,.04,.008,base+.06,base+.14),(i,t,L)=>{const w=HIT.w-base-.1,r=Math.hypot(HIT.u,w);if(r>.04||r<.021)return false;
    BG[i]=C(Math.abs(fract(Math.atan2(w,HIT.u)/TAU*4+.5)-.5)<.14?WHITE:RED,3.5+L*.4);set(i,' ',0);return true;});
}
function drawFerries() {
  if(!FERRY.cycle)return;
  for(const stop of FERRY_STOPS)drawFerryTerminal(stop);
  if(!dream)for(let id=0;id<FERRY.count;id++)drawFerry(ferryShip(id));
}
