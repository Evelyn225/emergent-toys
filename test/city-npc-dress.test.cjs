'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {loadCity}=require('./helpers/load-city.cjs');

// counts of each role in a sprite, by name
const COUNT=`(spr=>{const n={};for(const k of spr)if(k){const name=Object.keys(FR).find(r=>FR[r]===k);n[name]=(n[name]||0)+1;}return n;})`;
// 600 people on the street in a season, dry or in the rain: how many wear or carry each thing
const CROWD=(si,wet,extra='undefined')=>`(()=>{const n={coat:0,shorts:0,scarf:0,beanie:0,cap:0,umbrella:0,hood:0,phone:0,coffee:0,bag:0,briefcase:0,hands:0,N:600};
  for(let s=0;s<600;s++){const l=figStreetLook(s*7919+13,BLUE,GRAY,${si},${extra},${wet});
    if(l.top==='coat')n.coat++;if(l.bot==='shorts')n.shorts++;if(l.scarf)n.scarf++;if(l.hood)n.hood++;
    if(l.hat==='beanie')n.beanie++;if(l.hat==='cap')n.cap++;if(l.carry)n[l.carry]++;if(l.carryL)n[l.carryL]++;if(l.carry||l.carryL)n.hands++;}
  return n;})()`;

test('the street dresses for the season: coats, scarves and beanies in winter, shorts and caps in summer',()=>{
  const {ev}=loadCity();
  const warm=JSON.parse(ev(`JSON.stringify(${CROWD(1,false)})`)),cold=JSON.parse(ev(`JSON.stringify(${CROWD(3,false)})`));
  assert.ok(cold.coat>cold.N*.35,JSON.stringify(cold));assert.ok(cold.scarf>cold.N*.4,JSON.stringify(cold));assert.ok(cold.beanie>cold.N*.3,JSON.stringify(cold));
  assert.equal(warm.coat,0);assert.equal(warm.scarf,0);assert.equal(warm.beanie,0);
  assert.ok(warm.shorts>warm.N*.25,JSON.stringify(warm));assert.ok(warm.cap>cold.cap,'more caps in summer');
});

test('in their hands: phones, coffees, shopping bags, briefcases; about a third carry something, kids nothing',()=>{
  const {ev}=loadCity();
  const n=JSON.parse(ev(`JSON.stringify(${CROWD(2,false)})`)),kids=JSON.parse(ev(`JSON.stringify(${CROWD(2,false,'{kid:true}')})`));
  for(const k of ['phone','coffee','bag','briefcase'])assert.ok(n[k]>n.N*.02,k+' '+JSON.stringify(n));
  assert.ok(n.hands>n.N*.25&&n.hands<n.N*.5,JSON.stringify(n));
  assert.equal(n.umbrella,0,'no umbrella up when it is dry');assert.equal(n.hood,0,'no hood up when it is dry');
  assert.equal(kids.hands,0,JSON.stringify(kids));
});

test('in the rain most have an umbrella up, and the rest in coats and jackets put their hoods up',()=>{
  const {ev}=loadCity();
  const n=JSON.parse(ev(`JSON.stringify(${CROWD(2,true)})`));
  assert.ok(n.umbrella>n.N*.5&&n.umbrella<n.N*.75,JSON.stringify(n));assert.ok(n.hood>n.N*.05,JSON.stringify(n));
  const both=ev(`(()=>{let k=0;for(let s=0;s<600;s++){const l=figStreetLook(s*7919+13,BLUE,GRAY,2,undefined,true);if(l.hood&&(l.carry==='umbrella'||l.hat))k++;}return k;})()`);
  assert.equal(both,0,'a hood only when there is no umbrella or hat');
});

test('what they carry shows in the sprite: an umbrella canopy over the head, a phone at the ear, a cup, a bag, a scarf, an apron',()=>{
  const {ev}=loadCity();
  const r=JSON.parse(ev(`JSON.stringify((()=>{const count=${COUNT},s=(o,v=0,k='stand')=>count(figSprite(figLook(o),v,k));
    const top=(o)=>{const spr=figSprite(figLook(o),0,'walk2'),W=FIG_W;for(let i=0;i<spr.length;i++)if(spr[i])return Math.floor(i/W);return -1;};
    return {plain:s({}),brelly:s({carry:'umbrella'},0,'walk2'),phone:s({carry:'phone'},2),coffee:s({carry:'coffee'},2,'walk2'),bag:s({carryL:'bag'},14,'walk2'),
      case:s({carryL:'briefcase'},14),scarf:s({top:'coat',scarf:true}),apron:s({apron:true}),hood:s({hood:true,top:'jacket'}),jacket:s({top:'jacket'}),
      topPlain:top({}),topBrelly:top({carry:'umbrella'})};})())`));
  for(const k of ['CARRY','BAG','SCARF','APRON','BRELLY'])assert.equal(r.plain[k],undefined,k);
  assert.ok(r.brelly.BRELLY>20,JSON.stringify(r.brelly));assert.ok(r.topBrelly<r.topPlain-2,'the canopy stands above the head');
  for(const k of ['phone','coffee'])assert.ok(r[k].CARRY>0,k+' '+JSON.stringify(r[k]));
  assert.ok(r.bag.BAG>0,JSON.stringify(r.bag));assert.ok(r.case.BAG>0,JSON.stringify(r.case));
  assert.ok(r.scarf.SCARF>3,JSON.stringify(r.scarf));assert.ok(r.apron.APRON>10,JSON.stringify(r.apron));
  const cloth=v=>(v.TOP||0)+(v.TOP_D||0);
  assert.ok(cloth(r.hood)>cloth(r.jacket)+5,'the hood is the jacket\'s colour, round the head: '+JSON.stringify(r.hood));
  assert.ok((r.hood.HAIR||0)<(r.jacket.HAIR||0),'the hood hides most of the hair');
});

test('staff dress for the trade: aprons in food shops, suits at the bank, coveralls at the garage, a white coat at the pharmacy',()=>{
  const {ev}=loadCity();
  const r=JSON.parse(ev(`JSON.stringify((()=>{const out={};
    for(const kind of [...Object.keys(STAFF_DRESS),'records','toys']){const l=staffLook({kind,neon:GREEN},figStreetLook(99,BLUE,GRAY,3,undefined,false));
      out[kind]={apron:!!l.apron,top:l.top,hat:l.hat||null,badge:!!l.badge,col:l.col,carry:l.carry||null,scarf:!!l.scarf};}
    return out;})())`));
  for(const k of ['cafe','bakery','diner','pizzeria','sushibar','grocer','florist','petshop','burgerjoint','bar'])assert.ok(r[k].apron,k);
  for(const k of ['bank','hotel','grandhotel','realty','jeweler','exchange'])assert.equal(r[k].top,'suit',k);
  assert.equal(r.garage.hat,'cap');assert.deepEqual(r.garage.col.top,r.garage.col.bot,'coveralls: one piece');
  assert.equal(r.pharmacy.top,'coat');assert.deepEqual(r.pharmacy.col.top,[ev('WHITE'),13]);
  assert.equal(r.hospital.col.top[0],r.hospital.col.bot[0],'scrubs: one colour top and bottom');
  // a shop with no dress code: the shop's colour, and a name badge
  assert.equal(r.records.apron,false);assert.deepEqual(r.records.col.top,[ev('GREEN'),9]);assert.ok(r.records.badge);
  // at work: nothing in their hands, no scarf (it was a winter street look before)
  for(const k in r){assert.equal(r[k].carry,null,k);assert.equal(r[k].scarf,false,k);}
});

test('dressStaff redresses only whoever stands at the keeper spot, and keeps their face and hair',()=>{
  const {ev}=loadCity();
  const r=JSON.parse(ev(`JSON.stringify((()=>{const a=figLook({hair:'pony',col:{hair:[RED,6],skin:[SKIN,9]}}),b=figLook({hair:'bun'});
    const room={kind:'cafe',neon:MAG,def:{keeper:[3,2]},props:[figProp(3.1,2.1,a),figProp(6,5,b),figProp(3,2,b,{still:true})]};
    dressStaff(room);const [k,c,s]=room.props;
    return {kApron:!!k.fig.apron,staff:!!k.staff,hair:k.fig.hair,hairCol:k.fig.col.hair,skin:k.fig.col.skin,cApron:!!c.fig.apron,sApron:!!s.fig.apron,
      home:(()=>{const h={kind:'cafe',def:{keeper:[3,2],home:true},props:[figProp(3,2,a)]};dressStaff(h);return !!h.props[0].fig.apron;})()};})())`));
  assert.ok(r.kApron&&r.staff);assert.equal(r.hair,'pony');assert.deepEqual(r.hairCol,[ev('RED'),6]);assert.deepEqual(r.skin,[ev('SKIN'),9]);
  assert.equal(r.cApron,false,'the customer is left alone');assert.equal(r.sApron,false,'a still figure (a mannequin, a statue) is left alone');
  assert.equal(r.home,false,'nobody is staff at home');
});
