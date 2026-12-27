'use strict';
// The people driving the traffic (city/drivers.js): braking in good time and easing off, room left by speed, pulling
// away one after another, lights changing, turning across the traffic, people stepping out, the weather.
const test = require('node:test'), assert = require('node:assert/strict'), { loadCity } = require('./helpers/load-city.cjs');
const json = (ev, body) => JSON.parse(ev(`JSON.stringify((()=>{${body}})())`));
// a long empty road east along lane y 73.4 with nobody on it; `add(back, more)` puts a car that far short of x 60
const ROAD_ = `cars.length=people.length=footCops.length=0;evTimer=1e9;mode='walk';px=60;py=80;T=10;wet=rain=snow=snowCover=0;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){map[idx(x,y)]=0;ROAD[idx(x,y)]=1;}
  const add=(back,more={})=>{const c=addCar({x:60-back,y:72.6,hx:1,hy:0,v:1.2,cruise:1.2,type:'sedan',...more});c.nh=[1,0];c.B=1000;c.left=40;c.off=driverOf(c).lane;return c;},dt=1/30;
  const step=()=>{for(const c of cars){c.left=40;c.B=mod(Math.floor(c.x)+30,N);c.nh=[c.hx,c.hy];}stepTraffic(dt,T+=dt,true);};`;

test('behind a car that stops: braked for in good time, eased off, stopped short of it, and one after another when it goes', () => {
  const { ev } = loadCity(3);
  const r = json(ev, `${ROAD_}
    const lead=add(4,{v:0,cruise:0}),q=[add(9),add(11),add(13)],log=[];let hard=0,jump=0,last=q.map(c=>c.v),la=q.map(()=>0);
    for(let k=0;k<12*30;k++){step();q.forEach((c,i)=>{const a=(c.v-last[i])/dt;hard=Math.min(hard,a);jump=Math.max(jump,Math.abs(a-la[i]));last[i]=c.v;la[i]=a;});}
    const all=[lead,...q],gaps=q.map((c,i)=>rel(all[i].ex-c.ex)-carFootprint(c)[0]-carFootprint(all[i])[0]),still=q.every(c=>c.v<.01);
    lead.cruise=1.2;const t0=T,went=all.map(()=>null);for(let k=0;k<8*30;k++){step();all.forEach((c,i)=>{if(went[i]===null&&c.v>.05)went[i]=T-t0;});}
    return {hard,jump,gaps,still,went,moving:all.every(c=>c.v>.8)};`);
  assert.ok(r.still && r.gaps.every(g => g > .02 && g < .25), JSON.stringify(r));
  assert.ok(r.hard > -.85 && r.hard < -.25, `a steady foot, not a dead stop: ${r.hard}`);
  assert.ok(r.jump < .5, `and no jerk: ${r.jump}`);
  assert.ok(r.went.every((t, i) => t !== null && (!i || t - r.went[i - 1] > .1)) && r.moving, JSON.stringify(r.went));
});
test('the faster it goes the more room it leaves, and more again in the snow', () => {
  const { ev } = loadCity(3);
  const gap = (v, snow_) => json(ev, `${ROAD_} snowCover=${snow_};const lead=add(4,{v:${v},cruise:${v}}),c=add(7,{v:${v},cruise:1.6});lead.driver={...driverOf(lead)};for(let k=0;k<30*30;k++){step();}return {gap:rel(lead.ex-c.ex),v:c.v};`);
  const slow = gap(.4, 0), fast = gap(1.1, 0), snowy = gap(1.1, 1);
  assert.ok(fast.gap > slow.gap + .25 && fast.gap < 2.6, JSON.stringify({ slow, fast }));
  assert.ok(snowy.v < fast.v, JSON.stringify({ snowy, fast }));
});
test('everybody drives a bit differently, and the same person the same way every time', () => {
  const { ev } = loadCity(3);
  const r = json(ev, `const d=Array.from({length:200},(_,id)=>driverOf({id,type:'sedan'})),h=d.map(q=>q.hurry);return {lo:Math.min(...h),hi:Math.max(...h),again:d.every((q,id)=>driverOf({id,type:'sedan'}).gap===q.gap),order:d.every(q=>q.gap<=DRIVER.gap[0]&&q.gap>=DRIVER.gap[1]&&Math.abs(q.lane)<=DRIVER.lane),taxi:driverOf({id:5,kind:'taxi'}).hurry>driverOf({id:5,type:'van'}).hurry};`);
  assert.ok(r.lo < .1 && r.hi > .8 && r.again && r.order && r.taxi, JSON.stringify(r));
});
test('a light going yellow: stopped for from well back, driven through when it would mean standing on the brakes', () => {
  const { ev } = loadCity(3);
  const r = json(ev, `const at=(v,room)=>lightTooLate({id:4,type:'sedan',v,B:8},'Y',room);const c={id:4,type:'sedan',v:1.3,B:8};lightTooLate(c,'Y',.4);return {far:at(1.3,2.5),close:at(1.3,.4),slow:at(.3,.4),still:lightTooLate(c,'R',.1),next:(c.B=16,lightTooLate(c,'R',2))};`);
  assert.deepEqual(r, { far: false, close: true, slow: false, still: true, next: false }); // (through it: it doesn't change its mind on the line)
});
test('turning left it waits for one coming that would be there first, and goes when there is time', () => {
  const { ev } = loadCity(3);
  const r = json(ev, `${ROAD_} const c=add(4,{v:.2});c.left=1;c.nh=[0,-1];const o=addCar({x:0,y:73.4-1.6,hx:-1,hy:0,v:1.3,cruise:1.3});const at=(d,v=1.3)=>{o.x=o.ex=c.x+1+d;o.ey=o.y;o.v=v;return oncomingSoon(c);};return {near:at(1.2),far:at(5.4),gone:at(-1.5),slowFar:at(3,.4),stopped:at(1.2,0)};`);
  assert.deepEqual(r, { near: true, far: false, gone: false, slowFar: false, stopped: false });
});
test('the lights go green with somebody still turning across in front: it lets them finish, then goes', () => {
  const { ev } = loadCity(3);
  // c stopped at a red light; o coming the other way, a siren on, `far` short of where it turns across c's path, when it goes green in `wait` seconds
  const r = json(ev, `mode='walk';const dt=1/50;cars.length=0;let c;const node=q=>[Math.round(q.B/8),Math.round((q.y-mod(q.y,8))/8)];
    do{cars.length=0;let l;do{l=randomLane();}while(l.hx!==1);c=addCar({...l,body:RED});plan(c);}while(!signalled(c.B,c.y-mod(c.y,8))||!exitOK(...node(c),0,-1)||!exitOK(...node(c),1,0));
    const B=c.B,row=c.y-mod(c.y,8),out=[];
    for(const [wait,far] of [[.1,1.2],[.3,1.19],[.6,1.2],[1.2,1.2]]){cars.length=0;while(!(light(B,row,false,T)==='R'&&light(B,row,false,T+wait)==='G'&&light(B,row,false,T+wait-.03)!=='G'))T+=.02;
      c=addCar({x:worldCoord(B-.25),y:row+.6,hx:1,hy:0,body:RED});const o=addCar({kind:'fire',ev:true,state:'out',x:worldCoord(B+.6+far+crossLong({kind:'fire'})),y:row+1.4,hx:-1,hy:0,body:RED,cruise:2.1});
      o.dest=[worldCoord(B+.6),worldCoord(row-20)];o.off=-.2;px=worldCoord(B-6);py=worldCoord(row+5);c.v=0;c.nh=[1,0];o.nh=[0,-1];o.B=B;o.left=far+crossLong(o);o.v=.1;let touch=0,at=null;
      for(let k=0;k<12*50;k++){stepTraffic(dt,T+=dt,true);const w=carYaw(c);if(carContact(c,o,c.ex,c.ey,Math.cos(w),Math.sin(w)))touch++;if(at===null&&rel(c.x-B)>2.2)at=k*dt;}
      out.push([touch,at!==null]);}return out;`);
  assert.deepEqual(r, r.map(() => [0, true]));
});
test('a bit to one side of the lane, coming up fast behind somebody slower: it stays behind, not up beside them', () => {
  const { ev } = loadCity(3);
  const r = json(ev, `${ROAD_} const out=[];for(const off of [-.14,-.25,.14]){cars.length=0;const slow=add(4,{v:.5,cruise:.5}),c=add(7,{v:1.8,cruise:1.8});c.off=off;const d=driverOf(c);c.driver={...d,lane:off};let least=9;
    for(let k=0;k<12*30;k++){step();least=Math.min(least,rel(slow.ex-c.ex)*1);}out.push(least);}return out;`);
  assert.ok(r.every(g => g > .5 && g < 1.2), JSON.stringify(r));
});
test('out on the wrong side of the road, face to face with somebody: one backs up and gets back in, touching nothing', () => {
  const { ev } = loadCity(3);
  const r = json(ev, `${ROAD_} const out=[];for(const gap of [.62,.8,1.1,2.4,3.6]){cars.length=0;const c=add(6,{v:0}),o=addCar({x:54+gap,y:73.4,hx:-1,hy:0,v:gap>2?1.1:0,cruise:1.2,type:'sedan'});c.off=-.8;let touch=0;
    for(let k=0;k<18*30;k++){step();if(carContact(c,o))touch++;}out.push([touch,c.off>-.1,rel(c.x-54)>3,rel(o.x-54)<-3]);}return out;`);
  assert.deepEqual(r, r.map(() => [0, true, true, true]));
});
test('pulled over at the kerb with somebody stopped right alongside: it stays there till they have gone', () => {
  const { ev } = loadCity(3);
  const r = json(ev, `${ROAD_} const c=add(6,{v:0}),o=add(6.1,{v:0,cruise:0});c.off=.32;let least=1;for(let k=0;k<5*30;k++){step();least=Math.min(least,c.off);}o.cruise=1.2;for(let k=0;k<9*30;k++)step();return {least,after:c.off};`);
  assert.ok(r.least > .3 && Math.abs(r.after) < .1, JSON.stringify(r));
});
test('two in a junction, each stopped for the other: the one turning across second makes way, and both get through', () => {
  const { ev } = loadCity(3);
  // o has turned across and is stopped on its way out; c, waiting to turn across after it, has its nose `over` too far on
  const r = json(ev, `mode='walk';const dt=1/50,out=[];const node=q=>[Math.round(q.B/8),Math.round((q.y-mod(q.y,8))/8)];let c;
    do{cars.length=0;let l;do{l=randomLane();}while(l.hx!==1);c=addCar({...l,body:RED});plan(c);}while(!exitOK(...node(c),0,1)||!exitOK(...node(c),0,-1)||!exitOK(...node(c),1,0));
    const B=c.B,row=c.y-mod(c.y,8);
    for(const over of [0,.02,.05]){cars.length=0;evTimer=1e9;px=worldCoord(B-6);py=worldCoord(row+5);
      c=addCar({x:worldCoord(B+.6-.0),y:row+.6,hx:1,hy:0,body:RED});c.B=B;c.nh=[0,1];planTurn(c);c.x=worldCoord(c.x+c.left-1.18+over);planTurn(c);c.ex=c.x;c.v=0;
      const o=addCar({x:worldCoord(B+.6),y:row+.95,hx:0,hy:-1,body:RED});plan(o);o.nh=[0,-1];o.x=worldCoord(c.x+.355);o.ex=o.x;o.ey=o.y;o.v=0;o.crossing=[-1,0,B,row];o.turned={x:o.x,y:row+1.4,hx:-1,hy:0,nx:0,ny:-1,r:.98};
      let touch=0,least=9;for(let k=0;k<25*50;k++){stepTraffic(dt,T+=dt,true);if(k<20*50&&near(c.ex,c.ey,o.ex,o.ey)<1&&(carContact(c,o)?.depth||0)>.03)touch++;}
      out.push([touch,near(o.x,o.y,B+1,row+1)>2,near(c.x,c.y,B+1,row+1)>2]);}return out;`);
  assert.deepEqual(r, r.map(() => [0, true, true]));
});
test('an ambulance setting off from the kerb with somebody stopped behind it, letting it out: off it goes', () => {
  const { ev } = loadCity(3);
  const r = json(ev, `${ROAD_} const c=add(6,{kind:'amb',ev:true,state:'back',v:0}),o=add(6.545,{v:0});c.off=.3;for(let k=0;k<12*30;k++)step();return {gone:rel(c.x-54),after:c.off,them:rel(o.x-54)};`);
  assert.ok(r.gone > 3 && r.them > 2, JSON.stringify(r));
});
test('somebody walking off the kerb toward its lane: it slows down; walking away, it doesn\'t', () => {
  const { ev } = loadCity(3);
  const r = json(ev, `${ROAD_} const c=add(4);const slow=to=>{drivePedalsReset();driveForPeople(c,{x:c.ex+1,y:c.ey+.3,last:[0,to]});return pedals.want;};return {toward:slow(-1),away:slow(1)};`);
  assert.ok(r.toward < 1 && r.toward > .4 && r.away === null, JSON.stringify(r)); // (null: Infinity)
});
test('one parked out of sight, still down as doing the speed it was doing, is a stopped car to whoever comes up behind', () => {
  const { ev } = loadCity(3);
  assert.deepEqual(json(ev, `return [speedOf({v:1.4,asleep:true}),speedOf({v:1.4}),speedOf({v:-.3})];`), [0, 1.4, 0]);
});
test('a police car after somebody leaves its lane to get round a slow car that can\'t pull over, not through it', () => {
  const { ev } = loadCity(3);
  const r = json(ev, `${ROAD_} wanted.stars=1;wanted.seen=true;const slow=add(4,{v:.3,cruise:.3}),cop=add(7,{kind:'police',patrol:true,pursuit:true,dest:[110,73.4],cruise:2,v:1.5});let touch=0,out=false;
    for(let k=0;k<8*30&&rel(cop.x-slow.x)<1.5;k++){cop.B=slow.B=1000;cop.left=40;slow.left=.9;stepTraffic(dt,T+=dt,true);if(cop.pursuitDrive)out=true;if(near(cop.ex,cop.ey,slow.ex,slow.ey)<.3)touch++;}
    return {touch,out};`);
  assert.deepEqual(r, { touch: 0, out: true });
});
test('two on the same call: the second pulls in behind the first, not on top of it', () => {
  const { ev } = loadCity(3);
  const r = json(ev, `${ROAD_} const at=[60,72.6],go=back=>add(back,{kind:'amb',ev:true,state:'out',dest:at.slice(),sceneAt:[7,9],sceneH:true,cruise:2,v:1.5});
    const run=(c,secs)=>{let side=0;for(let k=0;k<secs*30;k++){for(const q of cars){q.left=40;q.B=1000;q.nh=[1,0];q.until=T+99;}const v=c.v,off=c.off;stepTraffic(dt,T+=dt,true);if(v<.01&&c.v<.01)side=Math.max(side,Math.abs(c.off-off));}return side;};
    const one=go(6),s1=run(one,7),two=go(7),s2=run(two,8);return {states:[one.state,two.state],apart:rel(one.ex-two.ex),kerb:[one.off,two.off],slid:Math.max(s1,s2)};`);
  assert.deepEqual(r.states, ['scene', 'scene'], JSON.stringify(r));
  assert.ok(r.apart > .7 && r.apart < 1.6 && r.kerb.every(o => o > .1) && r.slid < .004, JSON.stringify(r));
});
test('nobody drives round and round the block', () => {
  const { ev } = loadCity(3);
  const r = json(ev, `const c={hx:1,hy:0,lastTurn:1,turnRun:2};return [[1,0],[0,1],[0,-1]].map(o=>wanderWeight(c,o));`);
  assert.ok(r[0] > r[2] && r[2] > r[1] * 10, JSON.stringify(r));
});
test('the whole city for twenty seconds: hardly anybody stamps on the brakes, nobody touches, and it keeps moving', () => {
  const { ev } = loadCity(6);
  const r = json(ev, `const dt=1/30;let hard=0,n=0,dist=0,touch=0;for(let k=0;k<600;k++){const was=cars.map(c=>c.v);stepTraffic(dt,T+=dt,true);cars.forEach((c,i)=>{if(c.ev||c.parked||c.pursuit)return;n++;dist+=c.v*dt;if((c.v-was[i])/dt<-1.2)hard++;});
    if(k%5===0){fillGrid(carGrid,cars,'ex','ey');for(const c of cars)for(const o of nearby(carGrid,c.ex,c.ey,[]))if(o.id>c.id&&Math.hypot(rel(c.ex-o.ex),rel(c.ey-o.ey))<.3)touch++;}}
    return {hard:hard/n*1800,pace:dist/(n*dt),touch};`);
  assert.ok(r.hard < 2 && r.pace > .55 && r.touch === 0, JSON.stringify(r)); // (hard: times a car a minute; it was over sixty)
});
