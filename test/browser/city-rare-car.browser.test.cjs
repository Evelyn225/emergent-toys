'use strict';
// The one-off car of the day on the page (city/rare-car.js, rare-car-draw.js, rare-car-ui.js): every one of them drawn as
// nothing else is, word of it once, on the map, sold to Dee and registered, saved, and the same car for a friend.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const PAGE=pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href;
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function city(run){const p=await browser.newPage({viewport:{width:900,height:560}}),errs=[];p.on('pageerror',e=>errs.push(e.stack));try{
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});await p.goto(PAGE);
 await p.evaluate(()=>{paused=false;room=me=freecam=null;mode='walk';T=20;dayNum=10;money=9000;tod=20;rain=snow=wet=0;weather='clear';env(0);clearWanted();
  for(const q of people)q.hidden=true;footCops.length=0;for(const c of cars)c.patrol=false;rareNow=()=>20447;rareLoad(null);
  window.showOff=(id,yaw,body)=>{cars.length=0;const l=laneNear(256,245),c=body==null?rareMake(id,l,0):addCar({...l,body,type:RARE[id].type,look:RARE[id].look});c.parked=true;c.v=0;c.ex=c.x;c.ey=c.y;c.laneYaw=null;
   const h=Math.atan2(l.hy,l.hx)+yaw;px=worldCoord(l.x+Math.cos(h)*.6);py=worldCoord(l.y+Math.sin(h)*.6);a=h+Math.PI;pitch=-.1;render(0);return c;};
  window.driveIt=()=>{const c=rareOut()||(rareCheck(),rareOut()),s=regularSpot('dee').door;c.x=c.ex=worldCoord(s.x-s.nx*4);c.y=c.ey=worldCoord(s.y-s.ny*4);c.parked=true;c.mine=c.player=true;c.v=0;me=c;mode='drive';px=c.x;py=c.y;msgT=0;return c;};});
 await run(p);assert.deepEqual(errs,[]);}finally{await p.close();}}

test('all twelve are drawn like nothing you can buy, from the front, the back and the side, and a wreck of one is only a wreck',()=>city(async p=>{
 const r=await p.evaluate(()=>{const cells=()=>BG.slice(),diff=(x,y)=>{let n=0;for(let k=0;k<x.length;k++)if(x[k]!==y[k])n++;return n;},o={};
  for(const id of RARE_IDS){o[id]=[];for(const yaw of [.6,2.5,1.57]){showOff(id,yaw,RARE[id].body);const plain=cells();cars.length=0;render(0);const none=cells();showOff(id,yaw);const it=cells();o[id].push(diff(it,plain)/diff(plain,none));}}
  const c=showOff('bath',.6);c.wrecked=true;o.wreck=rareCoat(c,.2,.1,.08);render(0);return o;});
 assert.equal(r.wreck,null);for(const [id,v] of Object.entries(r))if(id!=='wreck')for(const d of v)assert.ok(d>.2,`${id} ${v.map(q=>q.toFixed(2))}`);
}));

test('word of it once a day, when nothing else is going on; it is on the map, and near enough on the minimap; found, it says which',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={},said=[],places=()=>{const l=[];rarePlaces(q=>l.push(q));return l;},marks=()=>{let n=0;rareMarks(()=>n++);return n;},step=dt=>{msgT=0;stepRare(dt);if(msgT>0)said.push(msgText);};step(.1);
  const c=rareOut();o.name=rareCarOf(c).name;o.first=[places().length,marks()];for(let k=0;k<20;k++)step(1);o.early=said.length;wanted.stars=1;for(let k=0;k<60;k++)step(1);o.busy=said.length;wanted.stars=0;for(let k=0;k<200;k++)step(1);o.word=[...said];
  o.place=places()[0];o.far=marks();px=worldCoord(c.x+20);py=c.y;o.near=marks();px=worldCoord(c.x+1);o.seen=rare.seen.length;step(.1);o.found=[said.length,said[1],rare.seen[0]===c.look.rare];said.length=0;
  c.mine=c.player=true;me=c;mode='drive';for(let k=0;k<30;k++)step(.5);o.sat=[...said];o.had=rare.had.length;o.driving=[places().length,marks()];return o;});
 assert.deepEqual(r.first,[0,0]);assert.equal(r.early,0);assert.equal(r.busy,0);assert.equal(r.word.length,1);assert.ok(r.word[0].includes(r.name));
 assert.ok(r.place.name.includes(r.name));assert.match(r.place.status,/Last seen on .+ · 0 of 12 driven, 0 seen/);assert.deepEqual([r.far,r.near],[0,1]);assert.equal(r.seen,0);assert.deepEqual(r.found,[2,r.name+". There's only the one.",true]);
 assert.equal(r.sat.length,1);assert.ok(r.sat[0].startsWith(r.name));assert.equal(r.had,1);assert.deepEqual(r.driving,[0,0]);
}));

test('at the garage: Dee names it and its price, or it costs a lot more to register; then it is yours after a reload, look and all',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={},c=driveIt(),R=rareCarOf(c);o.want=[R.name,R.worth,rareFee(c)];o.prompt=promptText();interact();o.panel=document.querySelector('#regular').textContent;closeRegular();
  money=rareFee(c)-1;o.poor=registerCar(c)[0];money=9000;o.reg=registerCar(c);o.left=money;saveGame();return o;});
 const [name,worth,fee]=r.want,$=n=>'$'+n.toLocaleString('en-US');assert.ok(r.prompt.replace(/,/g,'').includes(`$${worth}`),r.prompt);assert.ok(r.prompt.replace(/,/g,'').includes(`$${fee}`),r.prompt);assert.ok(r.panel.includes(name.replace('The ','the ')),r.panel+$(worth));
 assert.equal(r.poor,false);assert.equal(r.reg[0],true);assert.ok(r.reg[1].startsWith(name));assert.equal(r.left,9000-fee);
 await p.reload();const back=await p.evaluate(()=>{rareNow=()=>20447;paused=false;const c=owned.cars.find(c=>c.look?.rare);mode='walk';me=null;env(0);render(0);rareCheck();return {id:c&&c.look.rare,tune:!!c?.tune,last:rare.last,out:!!rareOut(),today:rareOf(20447)};});
 assert.deepEqual(back,{id:back.today,tune:true,last:20447,out:false,today:back.today});
}));

test('sold to Dee it is gone for the day; the ordinary list and its prices carry on as they were',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={},c=driveIt(),n=cars.length,m=money;o.worth=fencePrice(c);o.sold=JSON.stringify(fence.sold);interact();document.querySelector('#regular [data-reg="0"]').click();for(let k=0;k<60;k++)if(sleep)stepSleep(.05);
  o.got=money-m;o.same=JSON.stringify(fence.sold)===o.sold;o.cars=cars.length-n;for(let k=0;k<5;k++){dayNum++;rareCheck();}o.out=rareOut();return o;});
 assert.equal(r.got,r.worth);assert.ok(r.worth>=1500);assert.equal(r.same,true);assert.equal(r.cars,0);assert.equal(r.out,null);
}));

test('a friend on the same street is told which it is, and gets it on their side with its paint and its parts',()=>city(async p=>{
 const r=await p.evaluate(()=>{const c=showOff('bath',.6),w=streetCarCheck(JSON.parse(JSON.stringify(streetCarPack(c)))),plain=streetCarCheck(streetCarPack(addCar({...laneNear(300,300),body:3,type:'hatch'})));
  const o={rare:w.rare,brake:w.brake,parked:w.parked,plain:plain.rare===undefined};c.brake=true;o.braking=streetCarCheck(streetCarPack(c)).brake;const row=streetCarPack(c);row[6]|=31<<7;o.bad=streetCarCheck(row).rare===undefined;
  cars.length=0;const mine=addCar({...laneNear(256,245),body:2,type:'car'});streetLink(mine,'them',w);streetPut(mine,w);o.look=mine.look?.rare;o.type=mine.type;o.quick=carTune(mine).power>1;
  sharedStreet.linked.clear();delete mine.street;px=worldCoord(mine.x+50);rareCheck();o.after=[mine.look,mine.tune];return o;});
 assert.deepEqual(r,{rare:'bath',brake:false,parked:true,plain:true,braking:true,bad:true,look:'bath',type:'van',quick:true,after:[undefined,undefined]});
}));
