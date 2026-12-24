'use strict';
// Every fish has a shape of its own (city/fish-forms.js), in your hand, off the hook and coming up on the line.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function fixture(run){const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));try{
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});
 await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;mode='walk';room=me=null;T=10;tod=13;env(0);render(0);});
 await run(p);assert.deepEqual(errors,[]);
}finally{await p.close();}}

test('every fish has a shape of its own, whole within its picture, with an eye, both ways round',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const bad=[],outlines=new Map(),fish=Object.keys(ITEMS).filter(id=>['fish','wish'].includes(ITEMS[id].kind));
  for(const id of fish)if(!FISH_FORMS[id]&&!ISLAND_FISH_ART[id]&&!['crab','squid'].includes(id))bad.push([id,'no shape']);
  for(const id of Object.keys(FISH_FORMS)){if(!ITEMS[id])bad.push([id,'no such fish']);
   for(const hang of [false,true]){T=10;const [art,col]=DENSE[id]({id,kg:1,hang},1),on=(r,c)=>(art[r]?.[c]??' ')!==' ';
    let cells=0,eye=0;art.forEach((l,r)=>[...l].forEach((ch,c)=>{if(!on(r,c))return;cells++;if(col(ch,r,c)===C(GRAY,1))eye++;if(r===0&&!hang||c===0||c===l.length-1)bad.push([id,hang,'runs off its picture',r,c]);}));
    if(cells<50)bad.push([id,hang,'next to nothing',cells]);if(!eye&&!hang)bad.push([id,'no eye']);
    if(hang){const top=art.findIndex(l=>l.trim());if(top>2)bad.push([id,'hangs clear of the hook',top]);}
    else{const o=art.map(l=>l.replace(/[^ ]/g,'#').trimEnd()).join('\n');if(outlines.has(o))bad.push([id,'same outline as',outlines.get(o)]);outlines.set(o,id);}
   }
  }
  const size=id=>{const [art]=DENSE[id]({id,kg:1},1),rows=art.filter(l=>l.trim()),l=Math.min(...rows.map(s=>s.search(/[^ ]/))),r=Math.max(...rows.map(s=>s.trimEnd().length));return (r-l)*D_ASPECT/rows.length;};
  return {bad:bad.slice(0,15),n:outlines.size,flounder:size('flounder'),conger:size('conger'),garfish:size('garfish'),bluegill:size('bluegill'),mackerel:size('mackerel')};
 });assert.deepEqual(r.bad,[]);assert.ok(r.n>=29,String(r.n));
 assert.ok(r.flounder<2&&r.bluegill<2,'the round ones are round');assert.ok(r.garfish>4&&r.conger>2.5&&r.mackerel>2.5,'the long ones are long '+JSON.stringify(r));
}));

test('on the line a flounder is flat, an eel thin, and a crab is not a fish',()=>fixture(async p=>{
 const r=await p.evaluate(()=>{
  const wide=id=>{CH.fill(' ');BG.fill(0);ZB.fill(Infinity);drawLineFish(dx*.06,dy*.06,eye+.03,ITEMS[id].col,.55,id);let l=1e9,r=-1,n=0;for(let i=0;i<ZB.length;i++)if(ZB[i]<Infinity){n++;l=Math.min(l,i%cols);r=Math.max(r,i%cols);}return n?r-l+1:0;};
  let drawn=0;const real=drawLineFish;drawLineFish=()=>drawn++;
  const land=id=>{drawn=0;inv.length=0;inv.push({id:'rod'});held=0;fishing={st:'reel',t:.5,rod:'rod',x:px+dx*.2,y:py+dy*.2,d:.2,z:.1,catch:{id,kg:1}};try{drawFishing();}catch(e){return e.message;}finally{fishing=null;}return drawn;};
  const crab=land('crab'),cod=land('cod');drawLineFish=real;
  return {flounder:wide('flounder'),mackerel:wide('mackerel'),conger:wide('conger'),carp:wide('carp'),crab,cod};
 });
 assert.ok(r.conger<r.mackerel&&r.mackerel<r.carp&&r.carp<=r.flounder,JSON.stringify(r));assert.ok(r.conger>0);
 assert.equal(r.cod,1);assert.equal(r.crab,0);
}));
