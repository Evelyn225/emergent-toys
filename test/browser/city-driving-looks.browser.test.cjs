const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
// At the wheel and round the cars: the camera going right round yours, police getting you out of it, the lamps' light on
// the road (headlight beams, a siren's red and blue), and cranes keeping their loads up out of the street.
const fixture=async fn=>{
  const b=await chromium.launch(),p=await b.newPage({viewport:{width:900,height:560}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.addInitScript(()=>{requestAnimationFrame=()=>0;});await p.goto('file://'+path.resolve(__dirname,'../../ascii-city.html'));
    await p.evaluate(()=>{env(0);render(0);});
    await fn(p);assert.deepEqual(errors,[]);
  }finally{await b.close();}
};

test('behind your car the camera turns all the way round, stays there while you are stopped and swings back as you drive; in the seat it is your neck',()=>fixture(async p=>{
  const r=await p.evaluate(()=>{
    const c=cars.find(c=>c.kind==='car'&&!c.parked);me=c;c.player=true;mode='drive';c.v=0;look=0;third=true;
    let turned=0,was=look;for(let k=0;k<80;k++){look=driveLook(look+.1);turned+=angDiff_(look,was);was=look;}
    look=driveLook(Math.PI*.9);lookT=T-5;for(let k=0;k<60;k++)stepDriveLook(1/30);const parked=look;
    c.v=.6;let peak=0;for(let k=0;k<120;k++){stepDriveLook(1/30);peak=Math.max(peak,Math.abs(look));}const back=look;
    look=driveLook(3);third=false;stepDriveLook(0);const seat=look;for(let k=0;k<80;k++)look=driveLook(look+.1);
    return {turned,parked,peak,back,seat,neck:look};
    function angDiff_(a,b){return Math.atan2(Math.sin(a-b),Math.cos(a-b));}
  });
  assert.ok(r.turned>Math.PI*2.4,`right round, more than once (${r.turned})`);
  assert.ok(Math.abs(r.parked-Math.PI*.9)<1e-6,'stopped, it stays put');
  assert.ok(r.peak<Math.PI&&Math.abs(r.back)<.05,`driving, it comes back (${r.back})`);
  assert.equal(r.seat,1.8);assert.equal(r.neck,1.8);
}));

test('police have you out of a stopped car fast, and rocking it to and fro only holds them up',()=>fixture(async p=>{
  const r=await p.evaluate(()=>{
    const c=cars.find(c=>c.kind==='car'&&!c.parked),cop=cars.find(q=>q!==c);cars.length=0;footCops.length=0;me=c;c.player=true;mode='drive';
    const time=(v,setup)=>{footCops.length=0;cars.length=0;cars.push(c);setup();let k=0,t=0;while(k<1&&t<6){c.v=v(t);k=carArrest(k,1/60);t+=1/60;}return t;};
    const door=()=>footCops.push({x:c.x+.2,y:c.y,chase:true}),box=()=>cars.push({...cop,x:c.x+1,y:c.y,pursuit:true});
    return {door:time(()=>0,door),creeping:time(()=>.5,door),box:time(()=>0,box),rocking:time(t=>t%.5<.35?0:.45,box),driving:time(()=>1.5,()=>{door();box();}),nobody:time(()=>0,()=>{})};
  });
  assert.ok(r.door<.6&&r.creeping<.6,`an officer at the door (${r.door}, ${r.creeping})`);
  assert.ok(r.box<1.3,`boxed in (${r.box})`);assert.ok(r.rocking<4,`rocking it (${r.rocking})`);
  assert.ok(r.driving>=6&&r.nobody>=6,'moving, or with nobody there, never');
}));

test('headlights throw a beam ahead that widens and fades, and a siren lights red on one side and blue on the other',()=>fixture(async p=>{
  const r=await p.evaluate(()=>{
    const c={...cars.find(c=>c.kind==='car'&&!c.parked),id:3,x:20,y:20,ex:20,ey:20,hx:1,hy:0,v:.5,brake:false,wrecked:false};
    tod=23;env(0);wet=0;px=18.5;py=20;carGlowReset();carGlowAdd(c,1.5,0,1,0);const [hl]=vehicleDims(c);
    const at=(u,v)=>carGlowAt(20+u,20+v),width=u=>{let n=0;for(let v=-1;v<1;v+=.01)if(at(u,v))n++;return n;};
    const beam=[.1,.6,1.2].map(u=>at(hl+u,0)?.[0]||0),widths=[width(hl+.05),width(hl+.8)],side=at(0,.4),white=at(hl+.3,0)?.[1]===WHITE;
    sirenReset();sirenAdd(c,1.5,0,1,0);const flash=colour=>{for(let k=0;strobe()!==colour&&k<500;k++)T+=.01;return [.5,-.5].map(v=>sirenAt(20,20+v)?.[0]||0);};
    const red=flash(RED),blue=flash(BLUE);for(let k=0;strobe()!==-1&&k<500;k++)T+=.01;const dark=sirenAt(20,20.3),far=sirenAt(20,22);
    return {beam,widths,side,white,red,blue,dark,far};
  });
  assert.ok(r.white&&r.beam[0]>r.beam[1]&&r.beam[1]>r.beam[2]&&r.beam[2]>0,`fading ahead (${r.beam})`);
  assert.ok(r.widths[1]>r.widths[0]*1.5,`widening (${r.widths})`);assert.equal(r.side,null,'nothing out to the side');
  assert.ok(r.red[0]>r.red[1]*2&&r.blue[1]>r.blue[0]*2,`red one side, blue the other (${r.red} / ${r.blue})`);
  assert.equal(r.dark,null,'dark between flashes');assert.equal(r.far,null);
}));

test('a crane never lets its load down near the street, whatever the hour',()=>fixture(async p=>{
  const r=await p.evaluate(()=>{
    const low=[];for(const k of cranes){px=k.x-3;py=k.y;a=0;let least=1e9;for(let n=0;n<40;n++){T+=7;render(0);if(k.hz!=null)least=Math.min(least,k.hz);}if(least<1e9)low.push(least/k.H);}
    return {n:low.length,low:Math.min(...low)};
  });
  assert.ok(r.n>0);assert.ok(r.low>=.44,`the lowest hook, as a share of its crane (${r.low})`);
}));
