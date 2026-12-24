'use strict';
// A car going up (damage-fx.js carBang): a fireball in the scene that burns down to flames on the wreck, burning bits
// thrown out, a flash and a jolt close by, and real damage if you're beside it, none from across the street.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
test('a car blast: a fireball, debris and a flash, the view jolting only if you were in it, and it hurts you if you are beside it',async()=>{
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage({viewport:{width:1170,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{requestAnimationFrame=()=>0;});
    await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
    const r=await p.evaluate(()=>{
      paused=false;mode='walk';room=me=freecam=null;body.z=body.vz=body.crouch=0;T=26;tod=22;env(0);
      const [bx,by]=citySourcePoint(41,73),base={x:bx+.5,y:by+.5};/* (a fixed stretch of street, cleared: wherever the traffic happened to spawn, a lamp or a sign could hide the flames) */for(let y=Math.floor(by)-3;y<by+4;y++)for(let x=Math.floor(bx)-4;x<bx+6;x++){map[idx(x,y)]=0;SHOP[idx(x,y)]=null;}lampsB.forEach(b=>b.length=0);solidsB.forEach(b=>b.length=0);people.length=0;cars.length=0;/* (the street to ourselves: traffic parked on the spot, a taxi say, would sit in the fire and change what burns) */const c=addCar({kind:'car',type:'car',body:BLUE,x:base.x,y:base.y,hx:1,hy:0,parked:true});px=worldCoord(c.x-.4);py=c.y;a=0;pitch=0;
      const fire=()=>{let n=0;for(let i=0;i<cols*rows;i++){const b=BG[i]>>4;if((b===ORANGE||b===YEL)&&(BG[i]&15)>=10)n++;}return n;};
      render(0);const before=fire();
      const near=addCar({kind:'car',type:'car',body:GREEN,x:worldCoord(base.x+.3),y:worldCoord(base.y+.25),hx:1,hy:0,parked:true}),hit=addCar({kind:'car',type:'car',body:GREEN,x:worldCoord(base.x-.3),y:worldCoord(base.y+.25),hx:1,hy:0,parked:true,dmg:80}),apart=addCar({kind:'car',type:'car',body:GREEN,x:worldCoord(base.x+1.5),y:worldCoord(base.y+.25),hx:1,hy:0,parked:true});
      needs.health=100;c.fireT=0;carBang(c);const cars_={near:near.dmg,alarm:near.alarmT===T,hit:hit.fireT,apart:apart.dmg||0};
      for(const o of [near,hit,apart])cars.splice(cars.indexOf(o),1); // (out of the picture: the one alight has flames of its own)
      c.wrecked=true;const close=100-needs.health;
      const shake=[];for(let k=0;k<8;k++){T+=.013;shake.push(blastShake());}
      BLASTS.at(-1).inside=true;const inside=[];for(let k=0;k<8;k++){T+=.013;inside.push(blastShake());}BLASTS.at(-1).inside=false;
      T=BLASTS.at(-1).t+.1;render(0);const ball=fire();
      const debris=PARTS.filter(p=>p.kind==='debris').length;
      stepParticles(3);const landed=PARTS.filter(p=>p.kind==='debris'&&p.z<=p.ground).length;
      T=BLASTS.at(-1).t+4;render(0);const flames=fire();
      T=BLASTS.at(-1).t+12;render(0);const out=fire(),left=BLASTS.length;
      // across the street (20 m): nothing
      const d=addCar({kind:'car',type:'car',body:RED,x:worldCoord(base.x+3),y:base.y,hx:1,hy:0,parked:true});needs.health=100;px=worldCoord(d.x-2);py=d.y;carBang(d);d.wrecked=true;
      const far=100-needs.health,own=addCar({kind:'car',type:'car',body:RED,x:base.x,y:base.y,hx:1,hy:0,player:true});me=own;mode='drive';px=own.x;py=own.y;carBang(own);const mine=BLASTS.at(-1).inside&&mode==='walk'&&!BLASTS.at(-2)?.inside;
      return {cars:cars_,before,close,shake:Math.max(...shake.map(Math.abs)),inside:Math.max(...inside.map(Math.abs)),mine,ball,debris,landed,flames,out,left,far};
    });
    assert.ok(r.cars.near>=25&&r.cars.near<60&&r.cars.alarm,`a car 4m off is dented and its alarm goes (${JSON.stringify(r.cars)})`);
    assert.equal(r.cars.hit,0,'a car already badly hit catches fire');
    assert.equal(r.cars.apart,0,'15m off: untouched');
    assert.ok(r.close>=30&&r.close<=60,`4 m off: hurt badly (${r.close})`);
    assert.equal(r.shake,0,'beside it, the view stays still');assert.ok(r.inside>=1,`in it, the view jolts (${r.inside} rows)`);assert.equal(r.mine,true,'your own car going up with you in it');
    assert.ok(r.ball>r.before+200,`a fireball fills the view (${r.before} -> ${r.ball} fire cells)`);
    assert.ok(r.debris>=50&&r.landed>=10,`bits thrown out and lying in the street (${r.debris}, ${r.landed} down)`);
    assert.ok(r.flames>r.before&&r.flames<r.ball,`flames on the wreck after the ball (${r.flames})`);
    assert.ok(r.out<=r.before+2&&r.left===0,`burnt out in the end (${r.out}, ${r.left} left)`);
    assert.equal(r.far,0,'20 m off: unhurt');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});
