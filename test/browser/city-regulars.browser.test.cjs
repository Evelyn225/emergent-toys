'use strict';
// The regulars (city/regulars.js) and what each gets you into: Dee's garage (fence.js), Priya's errands (odd-jobs.js),
// Officer Ruiz's good word, getting better at a job (careers.js) and who gets in the cab (taxi-fares.js).
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function city(run){const p=await browser.newPage({viewport:{width:1100,height:700}}),errs=[];p.on('pageerror',e=>errs.push(e.stack));try{
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;room=me=freecam=null;mode='walk';T=20;dayNum=10;money=1000;rain=snow=0;env(0);clearWanted();
  for(const q of people)q.hidden=true;footCops.length=0;for(const c of cars)c.patrol=false;
  window.meet=(id,h)=>{room=me=null;mode='walk';tod=h;const s=regularSpot(id);px=worldCoord(s.x+s.nx*.18);py=worldCoord(s.y+s.ny*.18);a=Math.atan2(-s.ny,-s.nx);pitch=0;render(0);};
  window.stolen=(type,body)=>{const s=regularSpot('dee').door,c=addCar({x:worldCoord(s.x-s.nx*4),y:worldCoord(s.y-s.ny*4),hx:1,hy:0,body,type});c.mine=c.player=true;c.v=0;me=c;mode='drive';px=c.x;py=c.y;return c;};
  window.sell=()=>{const m=money;me.v=0;interact();document.querySelector('#regular [data-reg="0"]').click();for(let k=0;k<60;k++)if(sleep)stepSleep(.05);return money-m;};});
 await run(p);assert.deepEqual(errs,[]);}finally{await p.close();}}

test('four people at four doors, each at their own hours, free to stand in front of; E says hello, and there is one new thing a day',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};for(const id of REGULAR_IDS){const [from,to]=REGULARS[id].hours,s=regularSpot(id);meet(id,mod(from+1,24));
   o[id]={word:s.door.sh.word===REGULARS[id].word,open:free(px,py),out:regularOut(id),gone:!regularIn(id,mod(to+1,24)),hello:promptText()};interact();closeRegular();
   const seen=new Set();for(let d=0;d<7;d++){dayNum++;seen.add(regularTalk(id,()=>0));}o[id].lines=seen.size;o[id].warm=regulars[id].warmth;o[id].again=REGULAR_AGAIN[id].includes(regularTalk(id));o[id].name=promptText();dayNum=10;}
  const spots=REGULAR_IDS.map(regularSpot);o.days=REGULAR_IDS.flatMap(id=>REGULAR_DAYS[id].map((l,k)=>[l.match(/^"(Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day/)?.[1].slice(0,3),['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][k],WEEKDAYS[mod(k-1,7)]])).filter(q=>q[0]&&(q[0]!==q[1]||q[1]!==q[2]));
   dayNum=4+7;regulars.dee.told=REGULAR_NOTICES.dee.map(q=>q[0]);regulars.dee.day=dayNum-1;o.friday=[weekday(),regularTalk('dee',()=>0)];dayNum=10;o.apart=Math.min(...spots.flatMap((s,k)=>spots.slice(k+1).map(q=>near(s.x,s.y,q.x,q.y))));return o;});
 assert.ok(r.apart>5);assert.deepEqual(r.days,[]);assert.equal(r.friday[0],'Fri');assert.match(r.friday[1],/Friday night/);for(const k of ['apart','days','friday'])delete r[k];
 for(const [id,o] of Object.entries(r)){assert.ok(o.word&&o.open&&o.out&&o.gone&&o.again,id+JSON.stringify(o));assert.equal(o.hello,'E: say hello');assert.match(o.name,/^E: talk to /);assert.ok(o.lines>=5,id+o.lines);assert.ok(o.warm>=7);}
}));

test('Dee buys a stolen car: the price goes by the model, its dents and how many she has had; the list pays more; not while wanted, not a cab, not your own',()=>city(async p=>{
 const r=await p.evaluate(()=>{tod=20;const o={},list=fenceOrders(),spare=FENCE_COLS.find(b=>!list.some(q=>q.body===b&&q.type==='car'));
  const c=stolen('car',spare),n=cars.length;o.prompt=promptText();o.fresh=fencePrice(c);c.dmg=1;o.scratched=fencePrice(c);c.dmg=50;o.dented=fencePrice(c);c.dmg=0;
  wanted.stars=1;o.wanted=fenceRefusal(c);clearWanted();const was=c.body;c.body=TAXI;o.cab=fenceRefusal(c);c.body=was;c.owned=true;o.own=fenceRefusal(c);c.owned=false;
  o.got=sell();o.walk=mode==='walk'&&!me&&free(px,py)&&!cars.includes(c);o.count=cars.length-n;
  o.second=fencePrice(stolen('car',spare));me=null;
  o.orders=list.map(q=>{const c=stolen(q.type,q.body);return [fencePrice(c),fenceOrderFor(c)>=0,sell()];});o.total=fence.total;o.bonus=FENCE_BONUS;
  tod=12;stolen('car',spare);o.shut=promptText();return o;});
 assert.match(r.prompt,/^DEE'S GARAGE {3}E: sell it \(\$180\.00\) {3}X: register it/);assert.equal(r.fresh,180);assert.ok(r.dented<r.fresh*.75);assert.ok(r.scratched>r.fresh*.95,'a scratch is only a scratch');assert.ok(r.second<r.fresh*.8);
 assert.ok(r.wanted&&r.cab&&r.own);assert.equal(r.got,180);assert.equal(r.walk,true);assert.equal(r.count,0);
 assert.deepEqual(r.orders.map(o=>o[1]),[true,true,true]);assert.equal(r.orders[0][2],r.orders[0][0]);assert.equal(r.orders[2][2],r.orders[2][0]+r.bonus);assert.equal(r.total,4);assert.match(r.shut,/^AUTO REPAIR/);
}));

test('cars on the list are on the minimap once you have seen it, and the tenth car gets you the one she kept, papers and all',()=>city(async p=>{
 const r=await p.evaluate(()=>{tod=20;const o={},m=[],mark=(x,y,ch)=>m.push(ch);fenceMarks(mark);o.before=m.length;meet('dee',20);interact();closeRegular();const q=fenceOrders()[0];addCar({x:px+3,y:py,hx:1,hy:0,type:q.type,body:q.body});fenceMarks(mark);o.after=m.length>0;
  fence.total=FENCE_KEEPER-1;stolen('van',RED);sell();o.mine=owned.cars.map(c=>c.model);o.keys=inv.concat(stored).some(i=>i.id==='key_car_sports');stolen('van',RED);sell();o.once=owned.cars.length;return o;});
 assert.deepEqual(r,{before:0,after:true,mine:['car_sports'],keys:true,once:1});
}));

test('Priya: three errands a day, the same three all day; handed over on foot, late for less, and a cake thrown about is worth less',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={kinds:new Set(),pay:[],reach:true};
  for(let d=10;d<40;d++){dayNum=d;const l=oddOffers();if(l.length!==3||JSON.stringify(l)!==JSON.stringify(oddOffers()))o.bad=d;for(const q of l){o.kinds.add(q.kind);o.pay.push(q.pay);for(const s of q.stops)if(!free(s.x,s.y))o.reach=[d,s];}}
  o.kinds=[...o.kinds].sort();o.lo=Math.min(...o.pay);o.hi=Math.max(...o.pay);delete o.pay;
  const go=(kind,f)=>{room=me=null;mode='walk';odd=null;for(let d=10;;d++){dayNum=d;const q=oddOffers().find(q=>q.kind===kind&&!q.done);if(q){meet('priya',10);careers.odd=0;startOdd(q.k);break;}}const m=money,pay=odd.pay;f?.(odd);
   for(const s of [...odd.stops]){px=s.x;py=s.y;stepOdd(.05);}return Math.round((money-m)/pay*100)/100;};
  o.fragile=go('fragile');o.dropped=go('fragile',q=>{me=addCar({x:px,y:py,hx:1,hy:0,body:RED});mode='drive';me.v=2;stepOdd(.03);me.v=0;stepOdd(.03);o.care=q.care;me=null;mode='walk';});
  o.rush=go('rush');o.late=go('rush',q=>{q.t=q.limit+1;});o.round=go('round');
  o.pin=(oddDay.done=[],startOdd(0),mapWaypoint?.id);o.text=oddText();failOdd();o.after=[mapWaypoint,odd];o.done=oddDay.done[0];return o;});
 assert.equal(r.bad,undefined);assert.equal(r.reach,true,JSON.stringify(r.reach));assert.deepEqual(r.kinds,['fragile','move','round','rush']);assert.ok(r.lo>=40&&r.hi<=260,`${r.lo}-${r.hi}`);
 assert.equal(r.fragile,1);assert.ok(r.care<.6&&r.dropped<.75&&r.dropped>.2,JSON.stringify(r));assert.equal(r.rush,1);assert.equal(r.late,.5);assert.equal(r.round,1);assert.equal(r.pin,'odd');assert.match(r.text,/^ERRAND: /);assert.deepEqual(r.after,[null,null]);assert.equal(r.done,true);
}));

test('moving a car: it is parked by Priya, it is not stolen and Dee will not have it, and it pays by the state it gets there in',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};for(let d=10;;d++){dayNum=d;const q=oddOffers().find(q=>q.kind==='move');if(q){meet('priya',10);startOdd(q.k);break;}}
  const c=odd.car;o.near=near(c.x,c.y,px,py)<2.5;o.sell=!registrable(c);o.to=oddTarget().what;px=c.x;py=c.y;me=c;mode='drive';c.player=true;stepOdd(.05);o.then=oddTarget().what!==o.to;
  const s=odd.stops[0],l=laneNear(s.x,s.y);c.x=px=l.x;c.y=py=l.y;c.v=0;c.dmg=40;const m=money,pay=odd.pay;stepOdd(.05);o.paid=Math.round((money-m)/pay*100)/100;o.out=mode==='walk'&&!me&&!c.mine&&!odd;o.stars=wanted.stars;return o;});
 assert.deepEqual(r,{near:true,sell:true,to:'The car to move',then:true,paid:.7,out:true,stars:0});
}));

test('eight errands and it is a firm, with a share by the day',()=>city(async p=>{
 const r=await p.evaluate(()=>{careers.odd=ODD_FIRM-1;meet('priya',10);const q=oddOffers().find(q=>q.kind!=='move');startOdd(q.k);for(const s of [...odd.stops]){px=s.x;py=s.y;stepOdd(.05);}const o={now:oddShareDue()};dayNum+=3;o.three=oddShareDue();dayNum+=30;o.most=oddShareDue();const m=money;takeOddShare();o.took=money-m;o.left=oddShareDue();return o;});
 assert.deepEqual(r,{now:0,three:120,most:200,took:200,left:0});
}));

test('Ruiz likes a donut; as a friend, his name gets you off something small once a week, and nothing big',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};meet('ruiz',9);interact();inv.push({id:'donut',uses:2});o.prompt=promptText();interact();o.ate=!inv.some(i=>i.id==='donut');o.warm=regulars.ruiz.warmth;
  const bust=stars=>{wanted.stars=stars;wanted.crime='car theft';openBusted();const b=!!document.querySelector('#busted [data-ruiz]');if(b)bustedChoice('ruiz');else{hidePanel(bustedEl);}const left=wanted.stars;clearWanted();return [b,left];};
  o.stranger=bust(1);regulars.ruiz.warmth=9;o.friend=bust(2);o.again=bust(1);dayNum+=7;o.big=bust(3);o.week=bust(1);meet('ruiz',9);regulars.ruiz.day=dayNum;o.tip=(interact(),msgText);return o;});
 assert.equal(r.prompt,'E: give Ruiz the donut');assert.ok(r.ate&&r.warm===3,JSON.stringify(r));assert.deepEqual([r.stranger[0],r.friend,r.again[0],r.big[0],r.week],[false,[true,0],false,false,[true,0]]);assert.match(r.tip,/camera/);
}));

test('work counts: ranks go up with trips done and pay on top; a shift walked out of does not count',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};money=0;o.first=careerPaid('taxi',20);careers.taxi=RANK_AT[1]-1;careerPaid('taxi',20);o.rank=careerOf('taxi').rank;o.news=careerNews;money=0;o.next=careerPaid('taxi',20);o.money=money;const n=careers.serve;careerPaid('serve',0);careerPaid('serve',2);o.quit=careers.serve-n;return o;});
 assert.deepEqual(r.first,{extra:0,note:''});assert.equal(r.rank,1);assert.match(r.news,/Cabbie/);assert.deepEqual(r.next,{extra:2,note:' +$2.00 (Cabbie)'});assert.equal(r.money,2);assert.equal(r.quit,0);
}));

test('in the cab: the first two are plain; then hurry, cake, follow, tourist, drunk, robber and the rest, each paying for what they asked',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};tod=23;const l=laneNear(256,240),c=addCar({x:l.x,y:l.y,hx:l.hx,hy:l.hy,body:TAXI});startTaxiShift(c);o.plain=fareKind(c,()=>0);careers.taxi=30;
  o.kinds=[...new Set(Array.from({length:300},()=>fareKind(c)))];tod=12;o.day=[...new Set(Array.from({length:300},()=>fareKind(c)))];
  const ride=(kind,f,h=12)=>{tod=h;c.x=px=l.x;c.y=py=l.y;clearWanted();careers.taxi=30;const p=people.find(q=>q.hidden);p.hidden=false;const kindOf=fareKind;const was=Math.random;pickUp(p);const r=job.ride;r.dest=[worldCoord(c.x+20),c.y];r.route=20;r.legs=null;r.say=fareStart(r,c,kind);r.odo=20;r.took=15;c.v=0;const m=money;const out=f(r);return out??Math.round(money-m);};
  const there=r=>{c.x=px=worldCoord(r.dest[0]);c.y=py=r.dest[1];c.v=0;stepTaxiJob(.1);};
  o.meter=ride('plain',there);o.hurry=ride('hurry',there);o.late=ride('hurry',r=>{r.took=999;there(r);});o.cake=ride('cake',there);o.squashed=ride('cake',r=>{r.harsh=3;there(r);});
  o.robber=ride('robber',r=>{for(let k=0;k<90;k++){c.v=1;fareStep(r,c,.1);}const stars=wanted.stars;there(r);const held=!!job.ride;clearWanted();const m=money;there(r);return [stars,held,!job.ride,money-m>150];},23);
  o.bails=ride('robber',r=>{for(let k=0;k<70&&job.ride;k++){c.v=0;r.dest=[0,0];stepTaxiJob(.1);}return [!job.ride,wanted.stars];},23);
  const f=addCar({x:worldCoord(c.x+2),y:c.y,hx:1,hy:0,body:RED,type:'car'});f.v=1;
  o.follow=ride('follow',r=>{const it=r.car;r.took=0;for(let k=0;k<420&&!r.anywhere;k++){c.v=1;c.x=worldCoord(it.x-1);c.y=it.y;r.took+=.1;fareStep(r,c,.1);}c.v=0;const m=money;stepTaxiJob(.1);return [!r.spoiled,!job.ride,money-m>45];});
  o.tourist=ride('tourist',r=>{const legs=r.legs.length;let n=0;for(;job.ride&&n<200;n++)there(r);return [legs,n>30,!job.ride];});return o;});
 assert.equal(r.plain,'plain');for(const k of ['plain','hurry','cake','drunk','robber','vip'])assert.ok(r.kinds.includes(k),k);assert.ok(!r.day.includes('robber')&&!r.day.includes('drunk')&&r.day.includes('tourist'));
 assert.ok(r.hurry>r.meter+10&&r.late<r.meter,JSON.stringify(r));assert.ok(r.cake>r.meter+15&&r.squashed<r.cake);assert.deepEqual(r.robber,[2,true,true,true]);assert.deepEqual(r.bails,[true,0]);assert.deepEqual(r.follow,[true,true,true]);assert.deepEqual(r.tourist,[2,true,true]);
}));

test('it is all in the save, a stranger is not, and a broken save is a fresh start',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={none:[regularsSave(),fenceSave(),careersSave(),oddSave(),scoresSave()].every(x=>x===undefined)};
  meet('dee',20);interact();closeRegular();stolen('van',RED);sell();careers.taxi=9;meet('marlow',22);interact();closeRegular();takeScore();buyScoreHelp('bag');careers.odd=3;meet('priya',10);oddOffers();oddDay.done=[true];regulars.ruiz.met=regulars.ruiz.heard=true;ruiz.fed=9;
  const sorted=v=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v,all=()=>JSON.stringify([regularsSave(),fenceSave(),careersSave(),oddSave(),scoresSave()].map(sorted)),was=all();saveGame();regularsReset();careersReset();fenceLoad();oddLoad();scoresLoad();o.wiped=all()!==was;loadGame();o.same=all()===was||[was,all()];
  for(const bad of [null,5,'x',{who:5},{who:{dee:7}},{done:-3,plan:{k:99,door:-1}},{sold:5,got:'x',day:1e9},{taxi:-4,serve:'x'}]){regularsLoad(bad);fenceLoad(bad);careersLoad(bad);oddLoad(bad);scoresLoad(bad);}
  o.fresh=[regulars.dee.met,careers.taxi,fence.total,score.plan,oddDay.day];return o;});
 assert.deepEqual(r,{none:true,wiped:true,same:true,fresh:[false,0,0,null,-1]});
}));
