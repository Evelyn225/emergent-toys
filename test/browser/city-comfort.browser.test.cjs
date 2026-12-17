'use strict';
// Easier on the eyes: Reduce flashing and motion (settings.calmFx) keeps every flashing light under three flashes a
// second, turns lightning's flicker into a soft glow, and takes the shake and white-out out of blasts and crashes.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser,page,errors=[];
test.before(async()=>{browser=await chromium.launch();page=await browser.newPage({viewport:{width:1170,height:800}});page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{requestAnimationFrame=()=>0;});await page.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);});
test.after(async()=>{assert.deepEqual(errors,[]);await browser?.close();});

test('Reduce flashing and motion: police lights and chasing bulbs under 3 flashes a second, lightning a soft glow, no blast shake or white-out',async()=>{
  const r=await page.evaluate(()=>{
    const measure=()=>{
      // flashes a second: how often each colour of the light bar comes on, and how often a chasing sign's pattern steps
      let on=0,was=-1;for(let k=0;k<10000;k++){T=k/1000;const s=strobe();if(s!==-1&&s!==was)on++;was=s;}
      let lightningMax=0,lightningJumps=0,prev=0;bolt={t:0,az:0,d:10,seed:1};for(let k=0;k<2000;k++){T=k/1000;const f=flash();lightningMax=Math.max(lightningMax,f);if(Math.abs(f-prev)>.2)lightningJumps++;prev=f;}bolt=null;
      mode='walk';room=null;BLASTS.length=0;BLASTS.push({x:px,y:py,z:.1,top:.2,t:100});let shake=0;for(let k=0;k<40;k++){T=100+k*.013;shake=Math.max(shake,Math.abs(blastShake()));}
      let white=0;const real=g.fillRect,seen=[];g.fillRect=function(){seen.push(g.fillStyle);};for(let k=0;k<20;k++){T=100+k*.05;blastOverlay();}g.fillRect=real;BLASTS.length=0;
      for(const s of seen){const m=/rgba\([^)]*,\s*([\d.]+)\)/.exec(s);if(m)white=Math.max(white,+m[1]);}
      return {strobePerSec:on/10,lightningMax:+lightningMax.toFixed(2),lightningJumps,shake,white:+white.toFixed(2)};
    };
    settings.calmFx=false;const normal=measure();settings.calmFx=true;const calm=measure();settings.calmFx=false;return {normal,calm};
  });
  assert.ok(r.normal.strobePerSec>3,`as built, the light bar strobes fast (${r.normal.strobePerSec}/s)`);
  assert.ok(r.calm.strobePerSec<=3,`calm: under 3 a second (${r.calm.strobePerSec}/s)`);
  assert.ok(r.calm.lightningMax<=.35&&r.calm.lightningJumps===0,`lightning: no flicker, a third as bright (${JSON.stringify(r.calm)})`);
  assert.ok(r.normal.lightningJumps>0);
  assert.equal(r.calm.shake,0);assert.ok(r.normal.shake>0);
  assert.ok(r.calm.white<=.15&&r.normal.white>.5,`blast flash: ${r.normal.white} -> ${r.calm.white}`);
});
test('the setting is in the pause menu and saved',async()=>{
  const r=await page.evaluate(()=>{openPause();const b=[...document.querySelectorAll('[data-toggle="calmFx"]')];const before=settings.calmFx;b[0]?.click();
    const saved=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}').calmFx;b[0]?.click();return {buttons:b.length,label:b[0]?.parentElement.textContent.trim(),before,saved,after:settings.calmFx};});
  assert.equal(r.buttons,1);assert.match(r.label,/Reduce flashing and motion/);
  assert.deepEqual([r.before,r.saved,r.after],[false,true,false],'off by default; on when clicked, and saved');
});
test('Soften contrast: the brightest lights come down, black lifts a touch, colours calm; in the pause menu, off by default',async()=>{
  const r=await page.evaluate(()=>{
    paused=true;GLP_SOFT=true;GLP_OFF=false;GLP=null;const fx={...settings};
    Object.assign(settings,{bloom:0,colorGrade:false,rainStreaks:false,vignette:false,grain:false,eyeAdapt:false,fogRays:false});
    const n=cols*rows,third=Math.floor(cols/3);
    const shot=soft=>{
      settings.softness=soft;
      for(let i=0;i<n;i++){const x=i%cols;CH[i]=' ';COL[i]=0;FOGS[i]=0;FOGB[i]=0;BG[i]=x<third?NONE:x<2*third?C(WHITE,15):C(RED,15);}
      present();const d=frameCanvas().getContext('2d').getImageData(0,0,cv.width,cv.height).data;
      const at=x=>{const k=(Math.floor(cv.height/2)*cv.width+Math.floor(x*cv.width))*4;return [d[k],d[k+1],d[k+2]];};
      return {black:at(1/6),white:at(.5),red:at(5/6)};
    };
    const gl=(shot(0),!!GLP),hard=shot(0),soft=shot(1);
    GLP_SOFT=false;GLP_OFF=true;if(GLP)GLP.glc.remove();GLP=null;Object.assign(settings,fx);
    const sat=c=>(Math.max(...c)-Math.min(...c))/Math.max(1,Math.max(...c));
    paused=false;openPause();const sl=document.querySelectorAll('input[data-set="softness"][aria-label="Soften contrast"]').length;
    return {gl,hard,soft,satHard:sat(hard.red),satSoft:sat(soft.red),def:fx.softness,slider:sl};
  });
  if(!r.gl)return;// (no WebGL here at all: nothing to measure)
  assert.ok(r.soft.white[0]<r.hard.white[0]-25,`white comes down (${r.hard.white} -> ${r.soft.white})`);
  assert.ok(r.soft.black[0]>r.hard.black[0]&&r.soft.black[0]<20,`black lifts a touch, no more (${r.hard.black} -> ${r.soft.black})`);
  assert.ok(r.satSoft<r.satHard-.1,`colour calms (${r.satHard.toFixed(2)} -> ${r.satSoft.toFixed(2)})`);
  assert.equal(r.def,0,'off by default');assert.ok(r.slider>=1,'the slider is in the pause menu');
});
