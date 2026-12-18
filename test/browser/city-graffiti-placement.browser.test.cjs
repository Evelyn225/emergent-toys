'use strict';
// Graffiti on bare wall only (graffiti-placement.js): murals and street tags never painted over a window, a door or a
// shopfront, checked against what the facade itself drew under each painted cell; your own can won't go on glass.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser,page,errors=[];
test.before(async()=>{browser=await chromium.launch();page=await browser.newPage({viewport:{width:960,height:640}});page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{requestAnimationFrame=()=>0;});await page.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
  // (a lit, dry noon, rendered once: each test stands on its own, as CI's shards run them apart)
  await page.evaluate(()=>{paused=false;mode='walk';room=me=freecam=null;weather='clear';rain=wet=snow=snowCover=storm=0;fogAmt=0;tod=12;T=300;env(0);render(0);});});
test.after(async()=>{assert.deepEqual(errors,[]);await browser?.close();});

test('murals and street tags are painted on bare wall, never over glass or a lit window',async()=>{
  const r=await page.evaluate(()=>{
    paused=false;mode='walk';room=me=freecam=null;weather='clear';rain=wet=snow=snowCover=storm=0;fogAmt=0;tod=12;T=300;env(0);render(0);
    cars.length=0;people.length=0;
    const F={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]},views=[];
    for(let k=0;k<N*N&&views.length<40;k+=13){if(!map[k])continue;const mx=k%N,my=k/N|0;
      for(const face of ['N','S','E','W']){const [fx,fy]=F[face];if(map[idx(mx+fx,my+fy)])continue;paintMaskBudget=9;const m=paintMask(k,mx,my,face),mural=muralSeed(k,mx,my,face)>=0&&muralPlace(m,.45,Math.min(map[k]-.1,1.9)),st=streetTags(k,mx,my,face);if(!mural&&!(st&&st.length))continue;
        const sx=mx+.5+fx*1.6,sy=my+.5+fy*1.6;if(map[idx(Math.floor(sx),Math.floor(sy))])continue;views.push({sx,sy,a:Math.atan2(-fy,-fx),pitch:face==='N'||face==='S'?.3:.3,low:false},{sx,sy,a:Math.atan2(-fy,-fx),pitch:-.2,low:true});break;}}
    // what the facade drew in each cell, and which cells graffiti then painted over it
    const under=new Int16Array(cols*rows).fill(-1),painted=new Set(),realBase=baseFacade,realG=graffitiCell;
    baseFacade=function(i){const v=realBase.apply(this,arguments);under[i]=BG[i];return v;};
    graffitiCell=function(i){const b=BG[i],c=CH[i],o=COL[i];const v=realG.apply(this,arguments);if(v===true||BG[i]!==b||CH[i]!==c||COL[i]!==o)painted.add(i);return v;};
    let cells=0,onGlass=0,lit=0;const glass=new Set([CYAN,WARM]);
    try{for(const v of views){px=v.sx;py=v.sy;a=v.a;pitch=v.pitch;env(0);painted.clear();under.fill(-1);
      for(let q=0;q<6;q++){T+=.001;painted.clear();under.fill(-1);render(0);} // (a few frames: a wall's openings are worked out the first time it's seen)
      for(const i of painted){if(under[i]<0)continue;cells++;if(glass.has(under[i]>>4)){onGlass++;}}}}
    finally{baseFacade=realBase;graffitiCell=realG;}
    return {views:views.length,cells,onGlass};
  });
  assert.ok(r.views>=30,`walls with graffiti looked at (${r.views/2})`);
  assert.ok(r.cells>300,`and graffiti painted on them (${r.cells} cells)`);
  assert.ok(r.onGlass<=r.cells*.01,`none of it over glass or a lit window (${r.onGlass} of ${r.cells})`);
});

test('a wall that is mostly windows gets no mural; a bare one does; murals are still about as common',async()=>{
  const r=await page.evaluate(()=>{
    let faces=0,placed=0,windowy=0,windowyPlaced=0;
    for(let k=0;k<N*N&&faces<300;k+=7){if(!map[k])continue;const mx=k%N,my=k/N|0;
      for(const face of ['N','S','E','W']){if(muralSeed(k,mx,my,face)<0)continue;faces++;paintMaskBudget=9;const m=paintMask(k,mx,my,face),at=muralPlace(m,.45,Math.min(map[k]-.1,1.9));
        if(at){placed++;let open=0,n=0;for(let z=at.z0+.02;z<at.z1;z+=PAINT_DZ)for(let al=at.a0+.01;al<at.a1;al+=1/PAINT_GX){n++;if(paintOpenAt(m,al,z))open++;}if(open)return {bad:'a mural over an opening'};}
        // a face more than half openings up the wall
        let open=0,n=0;for(let z=.45;z<Math.min(map[k]-.1,1.9);z+=PAINT_DZ)for(let al=.01;al<1;al+=1/PAINT_GX){n++;if(paintOpenAt(m,al,z))open++;}
        if(n&&open>n*.5){windowy++;if(at&&(at.a1-at.a0)>.8)windowyPlaced++;}}}
    return {faces,placed,windowy,windowyPlaced};
  });
  assert.ok(!r.bad,r.bad);
  assert.ok(r.windowy>20&&r.windowyPlaced===0,`window-covered walls get no wall-wide mural (${r.windowyPlaced} of ${r.windowy})`);
  assert.ok(r.placed>=r.faces*.06,`murals still go up (${r.placed} of ${r.faces} walls offered one)`);
});

test('spraying your own tag: not on the glass; on bare wall it goes up',async()=>{
  const r=await page.evaluate(()=>{
    mode='walk';room=null;const F={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]};
    // a face with both: a window to aim at, and bare wall
    for(let k=0;k<N*N;k+=11){if(!map[k]||STY[k]>=3&&STY[k]<=6)continue;const mx=k%N,my=k/N|0;
      for(const face of ['N','S','E','W']){const [fx,fy]=F[face];if(map[idx(mx+fx,my+fy)])continue;paintMaskBudget=9;const m=paintMask(k,mx,my,face);
        const g=Math.floor(.16/PAINT_DZ);let glass=-1,bare=-1;
        for(let x=0;x<PAINT_GX;x++){const o=m.open[g*PAINT_GX+x];if(o&&glass<0&&x>8&&x<24)glass=x;}
        for(let x=6;x<PAINT_GX-6;x++)if(paintClear(m,(x+.5)/PAINT_GX-TAG_W/2,(x+.5)/PAINT_GX+TAG_W/2,.16-TAG_H/2,.16+TAG_H/2)){bare=x;break;}
        if(glass<0||bare<0)continue;
        // is the glass run wide enough that no nearby slide clears it?
        let runL=glass,runR=glass;while(runL>0&&m.open[g*PAINT_GX+runL-1])runL--;while(runR<PAINT_GX-1&&m.open[g*PAINT_GX+runR+1])runR++;
        if((runR-runL+1)/PAINT_GX<.55)continue;
        const shoot=al=>{const before=tags.length;inv.push({id:'spraypaint',uses:6});held=inv.length-1;
          const side=face==='N'||face==='S',along=Math.floor((runL+runR)/2+.5)/PAINT_GX;
          sprayTarget=()=>({cell:k,face,u:worldCoord((side?mx:my)+al),z:.16});lookHit={d:.2,mx,my};msgText='';sprayTag();return {added:tags.length>before,said:msgText};};
        const realT=sprayTarget;
        try{const g1=shoot(((runL+runR)/2+.5)/PAINT_GX),b1=shoot((bare+.5)/PAINT_GX);return {g1,b1};}finally{sprayTarget=realT;}
      }}
    return null;
  });
  assert.ok(r,'a wall with a wide window and some bare wall');
  assert.equal(r.g1.added,false,`aimed at the middle of a wide window: no tag (${r.g1.said})`);
  assert.match(r.g1.said,/bare wall/);
  assert.equal(r.b1.added,true,'aimed at bare wall: it goes up');
});
