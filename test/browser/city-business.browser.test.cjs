'use strict';
// Owning a business (city/business.js, business-ui.js) in the page: buying the cafe over its own counter, the books, your
// people really stood in there, the sign over the door (the drawing threads' copy of it: city-render-workers), and Dee's garage.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function city(run){const p=await browser.newPage({viewport:{width:1100,height:700}}),errs=[];p.on('pageerror',e=>errs.push(e.stack));try{
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;room=me=freecam=null;mode='walk';T=20;dayNum=22;tod=11;money=40000;rain=snow=0;env(0);clearWanted();for(const q of people)q.hidden=true;footCops.length=0;for(const c of cars)c.patrol=false;
  for(const id of REGULAR_IDS)Object.assign(regulars[id],{met:true,heard:true,warmth:9,since:5,day:22});
  window.CAFE_=doors.find(d=>d.sh.word==='CAFE'&&near(d.x,d.y,256,245)>6);
  window.door_=d=>{closeBiz();if(shopEl)closeShop();msgT=0;room=me=null;mode='walk';px=d.x;py=d.y;a=Math.atan2(d.ny,d.nx);pitch=0;render(0);return promptText();};
  window.goIn_=d=>{const pr=door_(d);interact();const k=room?.def.keeper;if(k){px=k[0];py=k[1]+1.55;a=-Math.PI/2;msgT=0;render(0);}return pr;};
  window.open_=el=>el?.style.display==='flex';window.choose_=t=>{const b=[...bizEl.querySelectorAll('[data-reg]')].find(b=>b.textContent.includes(t));if(!b)throw Error('no "'+t+'" in '+bizEl.textContent);b.click();return open_(bizEl)?bizEl.querySelector('.say').textContent:'';};
  window.crew_=()=>room.props.filter(q=>q.biz).map(q=>q.biz);});
 await run(p);assert.deepEqual(errs,[]);}finally{await p.close();}}

test('buy the cafe at its own counter, hire somebody and there they are; the books, the prices, and Esc all the way out',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};o.door=goIn_(CAFE_);o.before=[promptText(),crew_()];interact();o.shop=shopEl.textContent;shopEl.querySelector('[data-biz]').click();o.offer=[open_(shopEl),bizEl.textContent];o.sold=choose_('Sign for it');o.money=money;o.nobody=[crew_(),room.props.some(q=>q.staff)];
  choose_('Who works here');const n=bizApplicants('cafe')[0].name;o.hired=choose_('Take on '+n);o.crew=[crew_(),n];choose_('Back');o.price=choose_('Prices');o.dear=biz.cafe.price;return o;});
 assert.match(r.door,/enter CAFE$/);assert.match(r.before[0],/E: shop/);assert.deepEqual(r.before[1],[]);assert.match(r.shop,/coffee.*Ask about buying the cafe/s);assert.equal(r.offer[0],false);assert.match(r.offer[1],/about \$310/);
 assert.match(r.sold,/key, a mop/);assert.equal(r.money,31000);assert.deepEqual(r.nobody,[[],false]);assert.deepEqual(r.crew[0],[r.crew[1]]);assert.match(r.price,/bigger/);assert.equal(r.dear,2);
 const s=await p.evaluate(()=>{const o={};dayNum+=3;settleBiz();const till=biz.cafe.till,m=money;openBiz('cafe');o.line=choose_('Empty the safe');o.got=[money-m,till,biz.cafe.till];o.book=bizEl.textContent;return o;});
 assert.ok(s.got[1]>0);assert.deepEqual([s.got[0],s.got[2]],[s.got[1],0]);assert.match(s.book,/took \$\d+, wages \$\d+/);
 await p.keyboard.press('Digit2');assert.equal(await p.evaluate(()=>bizAt.page),'people');await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>bizAt.page),'main');await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>open_(bizEl)),false);
}));

test('the sign: typed in, letters and all, painted over the door; you have a key at night',()=>city(async p=>{
 await p.evaluate(()=>{goIn_(CAFE_);buyBiz(CAFE_.sh);openBiz('cafe','sign');bizEl.querySelector('input').select();});await p.focus('#business input');await p.keyboard.type('Ike & Wed');
 assert.equal(await p.evaluate(()=>open_(bizEl)),true,'typing E and I and 1 is only typing');await p.keyboard.press('Enter');
 const r=await p.evaluate(()=>{const o={name:biz.cafe.name,page:bizAt.page};bizHire('cafe',bizApplicants('cafe')[0].name);
  tod=2;o.door=door_(CAFE_);o.lock=lockTarget();interact();o.in=[mode,crew_(),room.props.filter(q=>q.fig).length];const other=doors.find(d=>d.sh.word==='CAFE'&&d.sh!==CAFE_.sh);o.other=[door_(other),!!lockTarget()];
  const d=saveGame.toString().includes('bizSave');const s=JSON.parse(JSON.stringify(bizSave()));bizLoad(s);o.after=[signWord(CAFE_.sh),d];const placed=[];bizPlaces(q=>placed.push(q));o.map=placed.map(q=>q.name);return o;});
 assert.deepEqual([r.name,r.page],['IKE & WED','main']);assert.match(r.door,/enter IKE & WED \(yours\)/);assert.equal(r.lock,null,'you don\'t pick your own lock');assert.deepEqual(r.in,['room',[],0],'nobody there at 2am');
 assert.match(r.other[0],/closed/);assert.equal(r.other[1],true);assert.deepEqual(r.after,['IKE & WED',true]);assert.deepEqual(r.map,['IKE & WED']);
}));

test('trouble: one message, then it waits; dealt with at the counter; the owner carrying plates helps',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};goIn_(CAFE_);buyBiz(CAFE_.sh);biz.cafe.trouble={k:'machine',day:22};biz.cafe.told=false;px=py=30.5;mode='walk';room=null;closeBiz();msgT=0;stepBiz();o.msg=msgText;msgT=0;msgText='';stepBiz();dayNum++;stepBiz();o.again=msgText;
  goIn_(CAFE_);o.prompt=promptText();interact();o.page=[bizAt.page,bizEl.textContent];const m=money;o.fixed=choose_('Buy the part');o.paid=m-money;o.left=biz.cafe.trouble;closeBiz();
  biz.cafe.trouble={k:'inspector',day:23};const rep=biz.cafe.rep;o.worked=bizWorked(bizHere());o.clean=[biz.cafe.trouble,biz.cafe.rep-rep,bizWorked(bizHere())];o.steal=canShoplift();return o;});
 assert.match(r.msg,/A message from your cafe: .*seagull.*It'll keep/);assert.equal(r.again,'','once');assert.match(r.prompt,/Something's wrong/);assert.equal(r.page[0],'trouble');assert.match(r.page[1],/Ask Dee/);assert.match(r.fixed,/hums/);assert.equal(r.paid,160);assert.equal(r.left,null);
 assert.match(r.worked,/inspector/);assert.deepEqual(r.clean,[null,4,'']);assert.equal(r.steal,false,'your own croissants');
}));

test('Dee\'s garage: a partnership while she is about, stood in there by day; the bank\'s once she is gone; shoot your own and they are gone',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};const D=regularSpot('dee').door;goIn_(D);o.ask=promptText();interact();o.offer=bizEl.textContent;o.sold=choose_('Sign for it');o.dee=crew_();bizTalk(room.props.find(q=>q.biz==='Dee'));o.said=msgText;
  const n=bizApplicants('garage')[0].name;bizHire('garage',n);goIn_(D);o.both=[crew_(),n];const who=room.props.find(q=>q.biz===n);killRoomFigure(who,1,0);o.shot=[biz.garage.staff.length,room.keeperDead];o.night=(tod=19,goIn_(D),crew_());
  sellBiz('garage');tod=11;tieSet('dee','told');o.sale=goIn_(D);interact();o.bank=bizEl.textContent;return o;});
 assert.match(r.ask,/ask about buying/);assert.match(r.offer,/half of the mess/);assert.match(r.sold,/Halves/);assert.deepEqual(r.dee,['Dee']);assert.ok(r.said.length>10);assert.deepEqual(r.both[0],[r.both[1],'Dee']);assert.deepEqual(r.shot,[0,true]);
 assert.deepEqual(r.night,[],'she is out at the shutter by then');assert.match(r.sale,/\(for sale\)/);assert.match(r.bank,/The bank has it.*\$8000/s);
}));
