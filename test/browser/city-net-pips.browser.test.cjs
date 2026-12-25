'use strict';
// Where the other players are (city/net-pips.js): a pip each on the GPS strip with nothing set, colours of their own, a
// passenger's name on the car it's in, and what's in their hand on their hand from every side.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function solo(run){const p=await browser.newPage({viewport:{width:1280,height:800}}),errs=[];p.on('pageerror',e=>errs.push(e.message));try{
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;room=me=freecam=null;mode='walk';T=20;tod=14;env(0);clearMapWaypoint();for(const q of people)q.hidden=true;render(0);
  net.on=true;net.frameT=Infinity;net.selfId='m';net.look={top:0};net.peers=new Map();net.cars=new Map();net.riders=new Map();net.balls=new Map();net.dropTaken=new Map();net.shots=[];net.tx={send(){}};
  window.peer=(id,name,ex,ey,more={},top=2)=>{const p={id,name,hello:{name,look:{...netLookFor(name),top}},snaps:[{at:-1e9,x:worldCoord(px+ex),y:worldCoord(py+ey),z:walkGround(px+ex,py+ey),a:0,rk:'out',mode:'walk',pose:'stand',...more}],ph:0,seenT:1e12};net.peers.set(id,p);return p;};
  window.words=()=>{const out=[],t=g.fillText;g.fillText=(s,...r)=>{out.push([s,g.fillStyle]);t.call(g,s,...r);};try{drawNavigationCompass(0);}finally{g.fillText=t;}return out;};});
 await run(p);assert.deepEqual(errs,[]);}finally{await p.close();}}

test('no waypoint, and every other player is still on the strip: named, how far, each in a colour nobody else has',()=>solo(async p=>{
 const r=await p.evaluate(()=>{const alone=drawNavigationCompass(0);peer('a','Ann',5,0);peer('b','Bob',-12,3);peer('c','Cat',0,8);
  const w=words(),cols=['a','b','c','m'].map(netColOf),height=navCompassBottom;setMapWaypoint({id:'t',name:'Shop',x:px+9,y:py});const both=words().map(x=>x[0]).join('|');
  const twin=(()=>{const s=net.selfId;net.selfId='a';net.colKey='';const me_=net.look;net.look=net.peers.get('a').hello.look;net.peers.set('m',{hello:{look:me_}});const q=net.peers.get('a');net.peers.delete('a');const out=['a','b','c','m'].map(netColOf);net.peers.set('a',q);net.peers.delete('m');net.selfId=s;net.look=me_;net.colKey='';return out;})();
  return {alone,row:w.filter(x=>/Ann|Bob|Cat/.test(x[0])),cols,height,both,twin};});
 assert.equal(r.alone,0);assert.deepEqual(r.row.map(x=>x[0]),['Ann 50 m','Cat 80 m','Bob 120 m']);assert.equal(new Set(r.cols).size,4);
 assert.deepEqual(r.row.map(x=>x[1]),[r.cols[0],r.cols[2],r.cols[1]].map(c=>'#'+[...c.slice(1)].map(x=>x+x).join('')));
 assert.ok(r.height>0);assert.match(r.both,/Shop · 9\d m|Shop · \d+ m/);assert.match(r.both,/Ann/);assert.deepEqual(r.twin,r.cols,'the same colours on their screen');
}));

test("a passenger's name goes with the car, not where the network last had them",()=>solo(async p=>{
 const r=await p.evaluate(()=>{const c={x:worldCoord(px+3),y:py,netId:'car'};net.cars.set('car',c);const s=netInCar({x:px,y:py,z:0,rk:'out',ride:'car'}),on={x:1,y:2,rk:'out'};
  return {x:s.x===c.x,y:s.y===c.y,foot:netInCar(on)===on,gone:netInCar({ride:'other',x:4}).x};});
 assert.deepEqual(r,{x:true,y:true,foot:true,gone:4});
}));

test("what another player is holding stays on their drawn hand, whichever way they're turned",()=>solo(async p=>{
 const worst=await p.evaluate(()=>{const q=peer('a','Ann',0,0),look=netFigLook(q),keep=drawArt;let out=0;a=0;render(0);
  for(let k=0;k<48;k++)for(const d of [.12,.3,.8]){const yaw=k/48*TAU,fx_=Math.cos(yaw),fy_=Math.sin(yaw),s={held:'milk',heldUses:2,a:yaw,z:0,mode:'walk'};q.figView=null;
   drawFigure(d,0,0,.175,fx_,fy_,look,'stand',{light:6,hold:q});let at=null;drawArt=(x,y,z,w,h)=>at=[x,y,z+h*.4];try{netDrawAccessories(q,s,d,0,'stand',false);}finally{drawArt=keep;}
   const body=figCache.get(look.shape+'|stand')||figBody(look,'stand'),v=body.hands[0],th=(q.figView??figView(d,0,fx_,fy_,null))/FIG_VIEWS*TAU,unit=.175/FIG_TALL;
   const side=(-Math.cos(th)*v[0]+Math.sin(th)*v[1])*unit;const px_=at[1]/at[0],want=side/d;out=Math.max(out,Math.abs(px_-want)*d/unit);}
  return out;});
 assert.ok(worst<.6,'off the hand by '+worst.toFixed(2)+' of the figure\'s own units');
}));
