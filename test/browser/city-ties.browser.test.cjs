'use strict';
// What the regulars make of each other, with you in the middle (city/ties.js): three questions, asked only of somebody who
// knows everyone in them, answered through the panel, and what you said stays said. Two of them can be gone for good.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
let browser;test.before(async()=>browser=await chromium.launch());test.after(async()=>browser?.close());
async function city(run){const p=await browser.newPage({viewport:{width:1100,height:700}}),errs=[];p.on('pageerror',e=>errs.push(e.stack));try{
 await p.addInitScript(()=>{requestAnimationFrame=()=>0;});await p.goto(pathToFileURL(path.resolve(__dirname,'../../ascii-city.html')).href);
 await p.evaluate(()=>{paused=false;room=me=freecam=null;mode='walk';T=20;dayNum=20;money=1000;rain=snow=0;env(0);clearWanted();
  for(const q of people)q.hidden=true;footCops.length=0;for(const c of cars)c.patrol=false;
  window.all=(warm=8)=>{for(const id of REGULAR_IDS)Object.assign(regulars[id],{met:true,heard:true,warmth:warm,since:5,day:5});};
  // up to them in their hours, E: what's said and what you can say
  window.talk=id=>{closeRegular();msgT=0;room=me=null;mode='walk';tod=mod(REGULARS[id].hours[0]+1,24);const s=regularSpot(id);px=worldCoord(s.x+s.nx*.18);py=worldCoord(s.y+s.ny*.18);a=Math.atan2(-s.ny,-s.nx);pitch=0;render(0);if(!regularNear())return null;
   interact();const open=regularEl?.style.display==='flex';return {open,line:open?regularEl.querySelector('.say').textContent:msgText,rows:open?[...regularEl.querySelectorAll('[data-reg]')].map(b=>b.textContent):[]};};
  window.choose=text=>{const b=[...regularEl.querySelectorAll('[data-reg]')].find(b=>b.textContent.includes(text));if(!b)throw Error('no "'+text+'"');b.click();return regularEl.style.display==='flex'?regularEl.querySelector('.say').textContent:msgText;};
  window.careersDone=n=>{for(let k=0;k<n;k++)careerPaid('odd',10);};
  window.reload_=()=>{const d=JSON.parse(JSON.stringify({r:regularsSave(),f:fenceSave(),o:oddSave(),s:scoresSave()}));regularsLoad(d.r);fenceLoad(d.f);oddLoad(d.o);scoresLoad(d.s);return d;};});
 await run(p);assert.deepEqual(errs,[]);}finally{await p.close();}}

test('nobody asks you anything about people you do not know, or have not done enough for; another day is always an answer',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};all();o.quiet=[talk('ruiz').open,ties.at.dee];regulars.dee.met=false;fence.total=9;o.stranger=talk('ruiz').open;regulars.dee.met=true;
  const q=talk('ruiz');o.ask=[q.open,/Dee's a lot/.test(q.line),q.rows.length];o.later=choose('Ask me another day');o.still=[ties.at.dee,regularEl.style.display];o.drops=talk('ruiz').open;dayNum+=30;inv.push({id:'donut',uses:ITEMS.donut.uses||0});o.donut=[talk('ruiz').open,ruiz.fed===dayNum];o.month=talk('ruiz').rows.length;return o;});
 assert.deepEqual(r.quiet,[false,'']);assert.equal(r.stranger,false);assert.deepEqual(r.ask,[true,true,3]);assert.match(r.later,/other days/);assert.deepEqual(r.still,['asked','none']);assert.equal(r.drops,false,'not again today');assert.deepEqual(r.donut,[false,true]);assert.equal(r.month,3);
}));

test('give Dee up and she is gone for good: no garage, no list, a card three days on, and it is all still so after a reload',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};all();fence.total=5;fence.seen=true;fence.day=dayNum;const m=money;talk('ruiz');choose('Try the shutter');o.paid=money-m;closeRegular();
  o.news=newsLines(true).some(l=>/repair garage/.test(l));o.dee=[talk('dee'),regularOut('dee')];o.priya=talk('priya');const s=regularSpot('dee').door,c=addCar({x:worldCoord(s.x-s.nx*4),y:worldCoord(s.y-s.ny*4),hx:1,hy:0,body:RED,type:'car'});c.mine=c.player=true;c.v=0;me=c;mode='drive';px=c.x;py=c.y;tod=20;o.prompt=deePrompt();me=null;mode='walk';
  let marks=0;fenceMarks(()=>marks++);o.marks=marks;let placed=[];regularPlaces(q=>placed.push(q.id));o.map=placed.includes('regular:dee');
  dayNum+=3;px=py=30.5;msgT=0;stepRegulars(.1);o.card=msgText;msgT=0;stepRegulars(.1);o.once=msgT;reload_();dayNum+=100;o.after=[tieGone('dee'),talk('dee'),talk('marlow').line,talk('ruiz').line];return o;});
 assert.equal(r.paid,400);assert.ok(r.news);assert.deepEqual(r.dee,[null,false]);assert.match(r.priya.line,/took my cousin/);assert.deepEqual(r.priya.rows,[]);assert.equal(r.prompt,'');assert.equal(r.marks,0);assert.equal(r.map,false);
 assert.match(r.card,/KNEW MY HOURS/);assert.equal(r.once,0,'said once');assert.equal(r.after[0],true);assert.equal(r.after[1],null);assert.match(r.after[2],/gearbox/);assert.match(r.after[3],/squeak/);
}));

test('cover for her and she pays more, till you are caught in a stolen car; warn her and she is away three days and back',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};all();fence.total=5;const c=addCar({x:9,y:9,hx:1,hy:0,body:BLUE,type:'car'}),was=fencePrice(c);talk('ruiz');choose('She fixes brakes');closeRegular();regulars.dee.warmth=8;o.more=fencePrice(c)/was;dayNum++;o.dee=talk('dee').line;closeRegular();
  o.vouch=[(wanted.stars=1,ruizVouches())];c.mine=true;c.owned=false;me=c;mode='drive';wanted.crime='speeding';openBusted();o.vouch.push(ruizVouches(),ties.at.dee);bustedEl.style.display='none';wanted.busted=false;clearWanted();me=null;mode='walk';
  o.cold=talk('ruiz').line;dayNum+=14;o.warmer=talk('ruiz').line;
  ties=tieNew();all();closeRegular();talk('ruiz');choose('another day');const d=talk('dee');o.row=d.rows[0];choose('Ruiz is asking');closeRegular();o.away=[talk('dee')];dayNum+=2;o.away.push(talk('dee'));dayNum++;o.back=talk('dee').line;return o;});
 assert.ok(r.more>1.05&&r.more<1.15);assert.match(r.dee,/put your rate up/);assert.deepEqual(r.vouch,[true,false,'slipped']);assert.match(r.cold,/couple of weeks/);assert.match(r.warmer,/done being annoyed/);
 assert.match(r.row,/shut for three days/);assert.deepEqual(r.away,[null,null]);assert.match(r.back,/Cleanest garage/);
}));

// the job with Priya's key, done and paid
const robbed=()=>{all();careersDone(4);score.done=1;score.day=-99;const q=talk('marlow');const rows=q.rows;choose('get the key');const page=regularEl.textContent;closeRegular();const kept=reload_().s.plan;
 const p_=score.plan,S=SCORES[p_.k];heist=newHeist(p_);heist.haul=1000;heist.stage='away';scoreSpent();const cut=scoreShare(1000,0);heist=null;return {line:q.line,rows,page,kept,cut};};

test('Marlow wants her key: cheaper and easier, and she is blamed. Own up and she is back in five days',()=>city(async p=>{
 await p.evaluate(`window.robbed=${robbed}`);
 const r=await p.evaluate(()=>{const o=robbed();o.today=talk('priya').line;closeRegular();dayNum++;const q=talk('priya');o.asks=[q.line,q.rows.filter(t=>/It was me|awful/.test(t)).length];o.said=choose('It was me');o.off=talk('priya');dayNum+=5;const b=talk('priya');o.back=[b.line,b.rows.length];return o;});
 assert.match(r.line,/pineapple/);assert.ok(r.rows.some(t=>/without her key/i.test(t))&&!r.rows.some(t=>/^1?I'm in/.test(t)),r.rows.join('|'));assert.match(r.page,/He takes15%/);assert.deepEqual([r.kept.key,r.kept.help],[true,{plan:true,camera:true}]);assert.equal(r.cut,850);
 assert.doesNotMatch(r.today,/MY key/);assert.match(r.asks[0],/With MY key/);assert.equal(r.asks[1],2);assert.match(r.said,/shouted/);assert.match(r.off.line,/very angry/);assert.deepEqual(r.off.rows,[]);assert.match(r.back[0],/You did tell me/);assert.ok(r.back[1]>=3);
}));

test('lie to her and it lasts till Dee tells her, and then she is done with you; with Dee gone, she never hears',()=>city(async p=>{
 await p.evaluate(`window.robbed=${robbed}`);
 const r=await p.evaluate(()=>{const o={};robbed();dayNum++;talk('priya');choose('awful');closeRegular();dayNum+=2;o.fine=talk('priya').rows.length;dayNum+=2;const q=talk('priya');o.found=[q.line,q.rows.length];o.again=talk('priya').line;reload_();dayNum+=200;regularWarm('priya',50);o.ever=[talk('priya').rows.length,regularFriend('priya')];
  ties=tieNew();closeRegular();fence.total=5;robbed();ties.at.dee='told';ties.day.dee=dayNum-9;ties.seen.push('card');dayNum++;talk('priya');choose('awful');dayNum+=60;o.never=[ties.at.priya,talk('priya').rows.length>0];return o;});
 assert.ok(r.fine>=3);assert.match(r.found[0],/You said AWFUL/);assert.equal(r.found[1],0);assert.match(r.again,/isn't ringing/);assert.deepEqual(r.ever,[0,false]);assert.deepEqual(r.never,['lied',true]);
}));

test('leave her out of it, or tell her: her rate for you goes up, and he is off sulking',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};all();careersDone(4);score.done=1;score.day=-99;const was=oddOffers().map(q=>q.pay);talk('marlow');closeRegular();const q=talk('priya');o.row=q.rows[0];o.hint=regularEl&&tieChoices('marlow').at(-1).note;choose('after your keys');closeRegular();o.pay=oddOffers().map((q,k)=>q.pay/was[k]);o.gone=talk('marlow');dayNum+=4;const b=talk('marlow');o.back=[b.line,b.rows.length];
  ties=tieNew();closeRegular();talk('marlow');choose('Without her key');o.hard=[ties.at.priya,!!score.plan&&!score.plan.key,scoreCut()];return o;});
 assert.match(r.row,/change the locks/);assert.match(r.hint,/tell Priya first/);assert.ok(r.pay.every(v=>v>1.05&&v<1.25),r.pay+'');assert.equal(r.gone,null);assert.match(r.back[0],/changed the locks/);assert.equal(r.back[1],1);assert.deepEqual(r.hard,['refused',true,.3]);
}));

test('Ruiz asks about Marlow: say it is not him and an alarm ends you and Ruiz; name him and there are no more jobs',()=>city(async p=>{
 const r=await p.evaluate(()=>{const o={};const ask=()=>{ties=tieNew();ties.at.dee='warned';ties.at.priya='refused';all();score.done=3;score.day=-99;score.plan=null;closeRegular();return talk('ruiz');};
  o.line=ask().line;choose("isn't Marlow");o.cut=scoreCut();takeScore();heist=newHeist(score.plan);scoreEvent('alarm',{why:0});heist=null;closeRegular();const q=talk('ruiz');o.over=[q.line,q.open,ruizVouches(),promptText()];o.after=talk('ruiz').line;dayNum+=100;o.ever=talk('ruiz').line;
  ask();choose('Ask him yourself');closeRegular();o.sent=talk('marlow');dayNum+=4;o.cards=talk('marlow').line;
  ask();takeScore();const m=money;choose("It's Marlow");o.told=[money-m,score.plan,mapWaypoint];closeRegular();regulars.ruiz.told.push('t-warned');reload_();dayNum+=300;o.gone=talk('marlow');dayNum++;o.ruiz=talk('ruiz').line;ruiz.favour=dayNum-3;wanted.stars=1;o.vouch=ruizVouches();clearWanted();return o;});
 assert.match(r.line,/fourth grade/);assert.equal(r.cut,.2);assert.match(r.over[0],/We're finished/);assert.deepEqual(r.over.slice(1,3),[false,false]);assert.match(r.after,/not at you/);assert.match(r.ever,/not at you/);assert.equal(r.sent,null);assert.match(r.cards,/brought cards/);
 assert.deepEqual(r.told,[1000,null,null]);assert.equal(r.gone,null);assert.match(r.ruiz,/homework/);assert.equal(r.vouch,true);
}));

test('a broken save is a fresh start, and one from before is as it was',()=>city(async p=>{
 const r=await p.evaluate(()=>{all();const d=regularsSave(),o={none:d.ties===undefined};regularsLoad(d);o.clean=JSON.stringify(ties)===JSON.stringify(tieNew());
  for(const bad of [4,'x',[],{at:4},{at:{dee:'king',priya:7},day:{dee:'x'},off:{ruiz:1e9},last:1e9,seen:[1,{}, 'card']}]){regularsLoad({...d,ties:bad});if(Object.values(ties.at).some(Boolean)||ties.off.ruiz!==-1||ties.last!==-99)o.bad=JSON.stringify(ties);}return o;});
 assert.deepEqual(r,{none:true,clean:true});
}));
