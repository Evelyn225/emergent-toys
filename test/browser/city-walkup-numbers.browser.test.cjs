'use strict';
// A walk-up's house number is painted on its brick front. It used to be centred on the front, where the party pier
// between the two flats and the next door's hood stand, and under the stone string course: all three cut it apart.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const PAGE=pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href;
test('walk-up house numbers read whole, from across the street',async()=>{
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage({viewport:{width:900,height:600}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(PAGE);
    const r=await p.evaluate(()=>{
      paused=true;tod=13;env(0);mode='walk';room=null;
      const faces=[];
      for(const b of ARCH_BUILDINGS){if(b.region!=='brownstones'||b.profile||b.sh?.kind!==SHOP_APTS)continue;
        for(const f of b.faces)if(f.front&&!f.low&&architectureSignedFace(f,b.sh)&&f.units===2)faces.push({b,f});}
      const out=[],sprites=CITY.sprites;CITY.sprites=()=>{}; // (the facade alone: no tree or lamp post in front of it)
      try{
        for(const {b,f} of faces){
          const c=(f.start+f.end)/2,x=f.side?c:f.line,y=f.side?f.line:c,word=b.sh.word;
          if(out.length>=4)break;
          if([.3,1.2,2.2].some(t=>map[idx(Math.floor(x+f.nx*t),Math.floor(y+f.ny*t))]))continue; // (open street out to where we stand)
          px=x+f.nx*2.2;py=y+f.ny*2.2;a=Math.atan2(-f.ny,-f.nx);pitch=.08;render(0); // (stood back: the number is a line of characters)
          let whole=false;for(let r=0;r<rows;r++)if(CH.slice(r*cols,(r+1)*cols).join('').includes(word))whole=true;
          out.push({word,whole});
        }
      }finally{CITY.sprites=sprites;}
      return out;
    });
    assert.ok(r.length>0,'walk-ups to look at');
    for(const q of r)assert.ok(q.whole,`${q.word} reads whole from the street`);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});
