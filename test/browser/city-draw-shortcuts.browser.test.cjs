const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
let browser,page;
before(async()=>{
  browser=await chromium.launch();
  page=await browser.newPage({viewport:{width:900,height:600}});
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
  await page.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
  await page.evaluate(()=>{settings.detail='high';settings.detailAuto=false;settings.autoRes=false;FS=worldFontSize();resize();paused=false;mode='walk';room=me=null;tod=13;weather='clear';env(0);render(0);});
});
after(()=>browser?.close());

test('a leaf clump is still the nearest of the nine round about',async()=>{
  const wrong=await page.evaluate(()=>{
    let bad=0;
    for(let n=0;n<4000;n++){
      const cu=hash(n,1,5)*40-10,cz=hash(n,2,5)*16-2,gu=Math.floor(cu),gz=Math.floor(cz);let best=9,at=null;
      for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
        const qu=gu+k,qz=gz+j,ou=qu+.5+(hash(qu,qz,818)-.5)*.7,oz=qz+.5+(hash(qu,qz,819)-.5)*.7,d=(cu-ou)**2+(cz-oz)**2;
        if(d<best){best=d;at=[qu,qz];}
      }
      leafClump(cu,cz);if(leafClumpTone!==hash(at[0],at[1],823))bad++;
    }
    return bad;
  });
  assert.equal(wrong,0);
});

test('a shape gives up on a ray only when what is in front of it is already drawn',async()=>{
  const r=await page.evaluate(()=>{
    const box={...boxAt(0,0,1,0,.3,.3,0,.5),seed:3,leaf:.02,profile:[[0,.1],[.2,.25],[.5,.05]],planeData:roofPlaneData(mansardPlanes(1,1,0,.45)),planes:mansardPlanes(1,1,0,.45).map((p,k)=>[...p,k])};
    const out={};
    for(const [name,ray] of Object.entries({rayFoliage,coveRayLathe,rayMansard,rayBeveledBay})){
      let hits=0,wrong=0;
      for(let n=0;n<600;n++){
        const cast=limit=>{rayLimit=limit;try{return ray(-3,0,.2,1,(hash(n,1,7)-.5)*.2,(hash(n,2,7)-.5)*.16,box);}finally{rayLimit=Infinity;}};
        const t=cast(Infinity);if(t<0)continue;
        hits++;if(cast(t+.01)!==t||cast(t-.01)!==-1)wrong++;
      }
      out[name]={hits,wrong};
    }
    return out;
  });
  for(const [name,q] of Object.entries(r)){assert.ok(q.hits>100,`${name} is hit (${q.hits})`);assert.equal(q.wrong,0,name);}
});

test('trees come out the same whichever is drawn first',async()=>{
  const r=await page.evaluate(()=>{
    // somewhere with a few in view, one behind another
    let best=null;
    for(const t of trees.slice(0,400))for(let h=0;h<4;h++){
      px=t.x-Math.cos(h*TAU/4)*1.5;py=t.y-Math.sin(h*TAU/4)*1.5;if(map[idx(Math.floor(px),Math.floor(py))])continue;
      const n=trees.filter(q=>{const x=rel(q.x-px),y=rel(q.y-py),f=x*Math.cos(h*TAU/4)+y*Math.sin(h*TAU/4);return f>.5&&f<9&&Math.abs(-x*Math.sin(h*TAU/4)+y*Math.cos(h*TAU/4))<f*.15;}).length;
      if(!best||n>best.n)best={n,x:px,y:py,a:h*TAU/4};
    }
    px=best.x;py=best.y;a=best.a;
    const shot=()=>{render(0);return [Array.from(BG).join(),Array.from(CH).join('')].join('|');},one=shot(),was=window.drawTrees;
    window.drawTrees=()=>{const l=[];forNear(treesB,t=>l.push(t));l.reverse();for(const t of l){const x=rel(t.x-px),y=rel(t.y-py);if(Math.abs(x)<vis&&Math.abs(y)<vis)drawTree(t,x,y);}};
    const two=shot();window.drawTrees=()=>{};const none=shot();window.drawTrees=was;
    return {n:best.n,same:one===two,seen:one!==none};
  });
  assert.ok(r.n>=2,`a line of trees (${r.n})`);assert.ok(r.seen);assert.ok(r.same);
});
