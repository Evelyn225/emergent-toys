'use strict';
// The sports car (property.js car_sports) has its own shape: lower than the other cars, the cabin set back, a wing on
// the tail, and headlamps that lie flat in the bonnet by day and swing up when the lights come on.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser,page,errors=[];
test.before(async()=>{browser=await chromium.launch();page=await browser.newPage({viewport:{width:1170,height:800}});page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{requestAnimationFrame=()=>0;});await page.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);});
test.after(async()=>{assert.deepEqual(errors,[]);await browser?.close();});

test('the sports car sits lower than a sedan, with a wing standing clear of the tail',async()=>{
  const r=await page.evaluate(()=>{
    paused=false;mode='walk';room=me=freecam=null;rain=snow=storm=0;tod=13;env(0);
    const base=cars[0],car=model=>({...base,kind:'car',model,body:RED,id:3,v:0,parked:true,player:false,wrecked:false,dmg:0,hx:1,hy:0,owned:true,nh:null,patrol:false,ev:false,pursuit:false});
    px=base.x;py=base.y-.5;a=Math.PI/2;pitch=0;render(0); // (from the side: the car's length across the screen)
    const draw=m=>{for(let i=0;i<cols*rows;i++){BG[i]=NONE;ZB[i]=1e9;CH[i]=' ';}drawVehicle(m,0,.5,1,0);
      let top=rows,rows_=new Map();for(let i=0;i<cols*rows;i++)if(BG[i]!==NONE){const y=Math.floor(i/cols),x=i%cols;top=Math.min(top,y);rows_.set(y,(rows_.get(y)||new Set()).add(x));}
      return {top,rows:rows_};};
    const sedan=draw(car('car_sedan')),sport=draw(car('car_sports'));
    // the wing: a row near the top of the sports car with a gap in it under the wing (between wing and deck, either side of a strut)
    let gapUnderWing=false;for(const [y,xs] of sport.rows){if(y<sport.top+2)continue;const v=[...xs].sort((p,q)=>p-q);for(let k=1;k<v.length;k++)if(v[k]-v[k-1]>1){gapUnderWing=true;}if(gapUnderWing)break;}
    return {sedanTop:sedan.top,sportTop:sport.top,gapUnderWing};
  });
  assert.ok(r.sportTop>r.sedanTop+1,`lower roof line (${r.sportTop} vs the sedan's ${r.sedanTop})`);
  assert.ok(r.gapUnderWing,'daylight under the wing');
});

test('its headlamps fold away by day and swing up, lit, after dark; they take a moment to do it',async()=>{
  const r=await page.evaluate(()=>{
    paused=false;mode='walk';room=me=freecam=null;rain=snow=storm=0;
    const base=cars[0],m={...base,kind:'car',model:'car_sports',body:RED,id:3,v:0,parked:true,player:false,wrecked:false,dmg:0,hx:1,hy:0,owned:true,nh:null,patrol:false,ev:false,pursuit:false};
    delete m.popUp;delete m.popAt;
    const look=tod_=>{tod=tod_;env(0);px=base.x+.5;py=base.y;a=Math.PI;pitch=-.3;render(0); // (from in front, looking back at it)
      for(let i=0;i<cols*rows;i++){BG[i]=NONE;ZB[i]=1e9;CH[i]=' ';}drawVehicle(m,-.5,0,1,0);
      let lit=0;for(let i=0;i<cols*rows;i++)if(BG[i]===C(WHITE,15))lit++;return lit;};
    T=100;const day=look(13);
    T=100.05;const dusk=look(22); // (just switched on: still on their way up, not lit yet)
    T=100.25;const mid=sportLampsUp(m,true);
    T=101;const night=look(22);
    T=101.1;sportLampsUp(m,false);T=101.3;const going=sportLampsUp(m,false);T=102;const down=sportLampsUp(m,false);
    return {day,dusk,mid,night,going,down};
  });
  assert.equal(r.day,0,'by day: no lamps showing');
  assert.equal(r.dusk,0,'not lit until they are up');
  assert.ok(r.mid>0&&r.mid<1,`part way up (${r.mid})`);
  assert.ok(r.night>=4,`after dark: up and lit (${r.night} cells)`);
  assert.ok(r.going>0&&r.going<1&&r.down===0,`and back down when the lights go off (${r.going}, ${r.down})`);
});
