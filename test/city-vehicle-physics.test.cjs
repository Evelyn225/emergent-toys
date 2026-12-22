'use strict';
// The player's car on the tyre model (city/vehicle-physics.js, DRIVING_PLAN.md tier 1).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const { ev } = loadCity();

// run(type, speed, controls(t) -> {f, s, hand}, seconds, dt, assist): the car's heading, speed and state at the end
ev(`var physRun = (type, v, ctl, secs, dt = .05, assist = 1) => {
  settings.driveAssist = assist; T = 100;
  const c = { kind: type === 'police' ? 'police' : 'car', type, v, travelA: 0, yawV: 0 }, H = vehicleStats(c);
  let a = 0, peakLat = 0, peakYaw = 0;
  for (let t = 0; t < secs - 1e-9; t += dt) {
    T += dt; const k = { f: 0, s: 0, hand: false, ...ctl(t) };
    a = vehicleStep(c, a, { ...k, top: k.top ?? H.top, H, brake: H.brake, accel: H.accel, traction: 1 }, dt);
    peakLat = Math.max(peakLat, Math.abs(c.latA)); peakYaw = Math.max(peakYaw, Math.abs(c.yawV));
  }
  settings.driveAssist = 1;
  return { a, v: c.v, travelA: c.travelA, yawV: c.yawV, slide: c.slide, steerA: c.steerA, peakLat, peakYaw };
};`);
const run = (...args) => JSON.parse(ev(`JSON.stringify(physRun(${args.map(x => typeof x === 'function' ? x.toString() : JSON.stringify(x)).join(',')}))`));

test('full lock turns hard at a crawl and gently at speed, and the grip caps the cornering', () => {
  const slow = run('car', .5, () => ({ s: 1 }), .5), fast = run('car', 2, t => ({ s: 1, f: .5, top: 2 }), 2);
  assert.ok(slow.v / Math.abs(slow.yawV) < .7, `tight at a crawl: ${JSON.stringify(slow)}`);
  assert.ok(fast.v / Math.abs(fast.yawV) > 1.5, `wide at 72 km/h: ${JSON.stringify(fast)}`);
  assert.ok(fast.peakLat < 2.2, `no more than the tyres can give: ${fast.peakLat}`);
});

test('a tap of the steering at top speed settles back to straight', () => {
  const r = run('car', 2.3, t => ({ f: 1, s: t < .15 ? 1 : 0 }), 3);
  assert.ok(Math.abs(r.yawV) < 1e-3 && Math.abs(r.a - r.travelA) < 1e-3 && r.a > 0 && r.a < .3, JSON.stringify(r));
});

test('a flick of the handbrake swings the car round further than steering alone', () => {
  const ctl = hand => `t => ({ s: t < .55 ? 1 : 0, hand: ${hand} && t < .3, f: t > .3 ? 1 : 0 })`;
  const plain = JSON.parse(ev(`JSON.stringify(physRun('car', 1.6, ${ctl(false)}, 2))`));
  const flick = JSON.parse(ev(`JSON.stringify(physRun('car', 1.6, ${ctl(true)}, 2))`));
  assert.ok(flick.a > plain.a + .1, `handbrake ${flick.a} vs ${plain.a}`);
  assert.ok(flick.v > 1, 'and drives away out of it');
});

test('the sports car slides where the van barely moves its tail', () => {
  const flick = type => run(type, 1.6, t => ({ s: t < .55 ? 1 : 0, hand: t < .3, f: t > .3 ? 1 : 0 }), 2);
  const sports = flick('sports'), van = flick('van');
  assert.ok(sports.a > van.a * 2, `sports ${sports.a}, van ${van.a}`);
});

// drift(type, speed, controls(t, c, heading), assist): every quarter second, [slide in degrees (heading less the way
// it's going, + to the left), how far the way it's going has turned, degrees]
ev(`var driftRun = (type, v, ctl, assist = 1, secs = 3) => {
  settings.driveAssist = assist; T = 100;
  const c = { kind: 'car', type, v, travelA: 0, yawV: 0 }, H = vehicleStats(c), out = [];
  let a = 0;
  for (let k = 1; k <= secs * 60; k++) {
    T += 1 / 60; const t = k / 60, i = { f: 0, s: 0, hand: false, ...ctl(t, c, a) };
    a = vehicleStep(c, a, { ...i, top: H.top, H, brake: H.brake, accel: H.accel, traction: 1 }, 1 / 60);
    if (k % 15 === 0) out.push([(((a - c.travelA) % 6.2832 + 9.4248) % 6.2832 - 3.1416) * 57.3, c.travelA * 57.3, c.yawV]);
  }
  settings.driveAssist = 1;
  return out;
};`);
const drift = (type, v, ctl, assist = 1) => JSON.parse(ev(`JSON.stringify(driftRun(${JSON.stringify(type)}, ${v}, ${ctl}, ${assist}))`));
const counterSteer = `(t, c, a) => { const b = ((a - c.travelA) % 6.2832 + 9.4248) % 6.2832 - 3.1416; return { s: t < .35 ? 1 : b > .12 ? -1 : b < -.12 ? 1 : 0, hand: t < .35, f: t > .35 ? 1 : 0 }; }`;

test('without the aids, a slide let go of catches itself, holding it into the turn on the power spins a sports car, and opposite lock on the keys catches it at speed', () => {
  const left = slide('sports', 2.4, `t => ({ s: t < .35 ? 1 : 0, hand: t < .35, f: t > .35 ? 1 : 0 })`, 0);
  assert.ok(left < 45, `let go of, the front wheels trail into the slide and catch it: ${left.toFixed(0)} degrees`);
  const spin = slide('sports', 2.4, `t => ({ s: 1, hand: t < .35, f: t > .35 ? 1 : 0 })`, 0);
  assert.ok(spin > 100, `held into the turn on full throttle, the sports car spins: ${spin.toFixed(0)} degrees`);
  // a hard turn at 72-90 km/h and let go of the wheel, coasting: no car spins (it used to, with the aids off)
  for (const type of ['car', 'hatch', 'sports', 'van', 'suv']) for (const v of [2, 2.5]) {
    const most = slide(type, v, `t => ({ s: t < .6 ? -1 : 0 })`, 0);
    assert.ok(most < 30, `${type} at ${v}: a hard turn let go of slides ${most.toFixed(0)} degrees`);
  }
  for (const [type, v] of [['car', 2], ['sports', 2.4], ['hatch', 2]]) {
    const run = drift(type, v, counterSteer, 0), most = Math.max(...run.map(p => Math.abs(p[0])));
    assert.ok(most < 45 && Math.abs(run.at(-1)[0]) < 3, `${type}: caught at ${most.toFixed(0)} degrees, then straight: ${JSON.stringify(run.map(p => p[0].toFixed(0)))}`);
  }
});

test('with the aids on, a drift steered into the turn holds its angle and turns tighter than grip; let go and it straightens', () => {
  const held = drift('car', 2, `t => ({ s: 1, hand: t < .35, f: t > .35 ? 1 : 0 })`), grip = drift('car', 2, `t => ({ s: 1, f: 1 })`);
  const late = held.slice(5).map(p => p[0]); // (from 1.5 s on)
  assert.ok(late.every(b => b > 12 && b < 40), `still sideways, steadily: ${JSON.stringify(late.map(b => b.toFixed(0)))}`);
  assert.ok(held.at(-1)[1] > grip.at(-1)[1] + 30, `round further than on the grip: ${held.at(-1)[1].toFixed(0)} vs ${grip.at(-1)[1].toFixed(0)} degrees`);
  const letGo = drift('car', 2, `t => ({ s: t < .35 ? 1 : 0, hand: t < .35, f: t > .35 ? 1 : 0 })`);
  assert.ok(letGo.slice(5).every(p => Math.abs(p[0]) < 3), `let go of the wheel and it gathers itself up: ${JSON.stringify(letGo.map(p => p[0].toFixed(0)))}`);
  const half = drift('sports', 2.4, `t => ({ s: t < .35 ? 1 : .5, hand: t < .35, f: t > .35 ? 1 : 0 })`), full = drift('sports', 2.4, `t => ({ s: 1, hand: t < .35, f: t > .35 ? 1 : 0 })`);
  assert.ok(Math.abs(half.at(-1)[0]) < Math.abs(full.at(-1)[0]) - 8, `less lock, a shallower slide: ${half.at(-1)[0].toFixed(0)} vs ${full.at(-1)[0].toFixed(0)}`);
});

test('braking stops the car dead, and only then does holding it reverse', () => {
  assert.equal(run('car', .05, () => ({ f: -1 }), .05).v, 0, 'the frame it stops in leaves it at rest, not rolling back');
  const held = run('car', 2, () => ({ f: -1 }), 3);
  assert.ok(held.v < 0 && held.v >= -.5, `then backs up, no faster than 18 km/h: ${held.v}`);
});

test('the same inputs give much the same drive at 20, 60 and 144 frames a second', () => {
  const ctl = t => ({ s: t < .55 ? 1 : 0, hand: t > .1 && t < .35, f: t > .35 ? 1 : 0 });
  const at = dt => run('car', 1.6, ctl, 2, dt);
  const r20 = at(1 / 20), r60 = at(1 / 60), r144 = at(1 / 144);
  for (const r of [r20, r144]) {
    assert.ok(Math.abs(r.a - r60.a) < .2 && Math.abs(r.v - r60.v) < .15, JSON.stringify({ r, r60 }));
  }
});

test('the front wheels turn less the faster the car goes, and come back to centre', () => {
  const slow = run('car', .3, () => ({ s: 1 }), .5), fast = run('car', 2.2, () => ({ s: 1, f: 1 }), .3);
  assert.ok(slow.steerA > fast.steerA * 2, `${slow.steerA} vs ${fast.steerA}`);
  const back = run('car', 1.5, t => ({ s: t < .3 ? 1 : 0, f: 1 }), 1);
  assert.ok(Math.abs(back.steerA) < .02, JSON.stringify(back));
});

test('a cruiser chasing at speed corners on its tyres, keeps up and stays out of the walls', () => {
  for (const seed of [1, 4]) {
    const { ev: run } = loadCity(seed);
    const r = JSON.parse(run(`JSON.stringify((()=>{
      T=10;evTimer=1e9;people.length=0;footCops.length=0;mode='drive';wet=rain=snowCover=snow=0;
      const lead=cars.find(c=>c.kind==='car'&&!c.parked&&!c.ev);lead.cruise=1.7;
      me={x:lead.x,y:lead.y,ex:lead.x,ey:lead.y,hx:lead.hx,hy:lead.hy,v:0,kind:'car',type:'car',player:true};
      const cop=addCar({x:lead.x-lead.hx*2.5,y:lead.y-lead.hy*2.5,hx:lead.hx,hy:lead.hy,kind:'police',patrol:true,pursuit:true,
        dest:[lead.x,lead.y],cruise:COP_CAR_SPEED,v:1.5,travelA:Math.atan2(lead.hy,lead.hx)});
      wanted.stars=1;wanted.seen=true;
      let gap=0,inside=0,peakLat=0,atSpeed=0;
      for(let k=0;k<600;k++){T+=.05;
        Object.assign(me,{x:lead.ex,y:lead.ey,ex:lead.ex,ey:lead.ey,hx:lead.hx,hy:lead.hy,v:lead.v,travelA:Math.atan2(lead.hy,lead.hx)});
        cop.dest=[me.x,me.y];const h0=Math.atan2(cop.hy,cop.hx);stepTraffic(.05,T,true);
        const yawRate=Math.abs(mod(Math.atan2(cop.hy,cop.hx)-h0+Math.PI,TAU)-Math.PI)/.05; // (from its heading, whatever drives it)
        gap+=near(cop.x,cop.y,lead.ex,lead.ey)/600;inside+=!carBodyClear(cop.x,cop.y,cop.hx,cop.hy);
        if(Math.abs(cop.v)>=.3){atSpeed++;peakLat=Math.max(peakLat,yawRate*Math.abs(cop.v));}
      }
      return {gap,inside,peakLat,atSpeed};
    })())`));
    assert.ok(r.gap < 2 && r.inside === 0, `seed ${seed}: ${JSON.stringify(r)}`);
    assert.ok(r.atSpeed > 300 && r.peakLat < 2.4, `on the tyres, within their grip: ${JSON.stringify(r)}`);
  }
});

test('with the aids on, opposite lock brings a held drift down without flicking the car the other way', () => {
  // a drift held into a left turn for a second and a quarter, then opposite lock for a moment and the wheel let go
  const tap = len => `t => t < .35 ? { s: 1, hand: true } : t < 1.6 ? { s: 1, f: 1 } : { s: t < 1.6 + ${len} ? -1 : 0, f: .5 }`;
  const short = drift('car', 2, tap(.15)), long = drift('car', 2, tap(.5)), after = r => r.slice(6); // (from 1.75 s)
  assert.ok(short[5][0] > 15, `drifting before it: ${short[5][0].toFixed(0)} degrees`);
  assert.ok(short[6][0] > 8, `a tap trims it, it doesn't snap straight: ${short[6][0].toFixed(0)} degrees a quarter second on`);
  assert.ok(after(short).every(r => r[2] > -0.2), `and it doesn't swing the other way: ${after(short).map(r => r[2].toFixed(2))}`);
  assert.ok(Math.abs(long[8][0]) < 3, `held, opposite lock ends it: ${long[8][0].toFixed(0)} degrees at 2.25 s`);
  assert.ok(after(long).every(r => r[2] > -0.9), `without flicking it round the other way: ${after(long).map(r => r[2].toFixed(2))}`);
});

// slide(type, speed, controls, assist): the most the car's heading got away from the way it was going, degrees
ev(`var slideRun = (type, v, ctl, assist = 1) => {
  settings.driveAssist = assist; T = 100;
  const c = { kind: type === 'police' ? 'police' : 'car', type, v, travelA: 0, yawV: 0 }, H = vehicleStats(c);
  let h = 0, most = 0;
  for (let t = 0; t < 3.5; t += 1 / 60) {
    T += 1 / 60; const k = { f: 0, s: 0, hand: false, ...ctl(t) };
    h = vehicleStep(c, h, { ...k, top: H.top, H, brake: H.brake, accel: H.accel, traction: 1 }, 1 / 60);
    const going = c.travelA + (c.v < 0 ? Math.PI : 0), b = Math.abs(((h - going) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
    if (Math.abs(c.v) > .3) most = Math.max(most, b);
  }
  settings.driveAssist = 1;
  return most * 180 / Math.PI;
};`);
const slide = (type, v, ctl, assist = 1) => +ev(`slideRun(${JSON.stringify(type)}, ${v}, ${ctl}, ${assist})`);

test('with the aids on, a handbrake flick into a drift held on the throttle slides but does not spin', () => {
  const flick = hold => `t => ({ s: t < 2.5 ? 1 : 0, hand: t < ${hold}, f: t > ${hold} ? 1 : 0 })`;
  for (const type of ['car', 'hatch', 'sports', 'police', 'van']) for (const v of [1.8, 2.4]) for (const hold of [.35, .5]) {
    const most = slide(type, v, flick(hold));
    assert.ok(most < 75, `${type} at ${v}, handbrake ${hold} s: ${most.toFixed(0)} degrees`);
  }
  assert.ok(slide('sports', 1.8, flick(.35)) > 35, 'the sports car still drifts');
  assert.ok(slide('sports', 2.4, flick(.35), 0) > 100, 'and with the aids off it spins');
  assert.ok(slide('car', 1.8, `t => ({ s: t < 2 ? 1 : 0, hand: t < .8, f: t > .8 ? 1 : 0 })`) > 90, 'a long pull on the handbrake still turns it round');
});

// Collisions (DRIVING_PLAN.md #4): two cars meeting swap momentum where they touch.
ev(`var knock = (aType, bType, av, bv, off, opts = {}) => {
  const A = { kind: 'car', type: aType, x: 10, y: 10, ex: 10, ey: 10, hx: 1, hy: 0, v: av, travelA: 0, yawV: 0 };
  const [al] = carFootprint(A), B = { kind: 'car', type: bType, hx: 0, hy: 1, v: bv, travelA: Math.PI / 2, yawV: 0, ...opts };
  const [, bw] = carFootprint(B); B.x = B.ex = 10 + al + bw - .01; B.y = B.ey = 10 + off;
  const p = c => { const [vx, vy] = carVelocity(c); return [vx * carMass(c), vy * carMass(c)]; };
  const e = c => { const [vx, vy] = carVelocity(c); return carMass(c) * (vx * vx + vy * vy) + carInertia(c) * (c.yawV || 0) ** 2; };
  const p0 = [p(A), p(B)], e0 = e(A) + e(B);
  const closing = carImpulse(A, B, A.x, A.y, A.hx, A.hy, 1, 0);
  const p1 = [p(A), p(B)];
  return { closing, A: { v: A.v, yawV: A.yawV }, B: { v: B.v, travelA: B.travelA, yawV: B.yawV, vx: carVelocity(B)[0] },
    dp: Math.hypot(p1[0][0] + p1[1][0] - p0[0][0] - p0[1][0], p1[0][1] + p1[1][1] - p0[0][1] - p0[1][1]), e0, e1: e(A) + e(B) };
};`);
const knock = (...args) => JSON.parse(ev(`JSON.stringify(knock(${args.map(x => JSON.stringify(x)).join(',')}))`));

test('a knock between two cars keeps their momentum and never adds energy', () => {
  for (const [a, b, av, bv, off] of [['car', 'car', 2, 0, 0], ['van', 'hatch', 1.5, .8, .15], ['sports', 'suv', 2.4, -1, -.2]]) {
    const r = knock(a, b, av, bv, off);
    assert.ok(r.closing > 0, `they met: ${JSON.stringify(r)}`);
    assert.ok(r.dp < 1e-9, `momentum kept: ${JSON.stringify(r)}`);
    assert.ok(r.e1 <= r.e0 + 1e-9, `no energy from nowhere: ${JSON.stringify(r)}`);
  }
});

test('hit square on a car is shoved straight; hit near its end, it spins', () => {
  const square = knock('car', 'car', 2, 0, 0), end = knock('car', 'car', 2, 0, .17);
  assert.ok(square.B.vx > .8 && Math.abs(square.B.yawV) < 1e-9, JSON.stringify(square));
  assert.ok(Math.abs(end.B.yawV) > 1, `spun: ${JSON.stringify(end)}`);
});

test('the heavier car does the shoving', () => {
  const vanHitsHatch = knock('van', 'hatch', 1.5, 0, 0), hatchHitsVan = knock('hatch', 'van', 1.5, 0, 0);
  assert.ok(vanHitsHatch.B.vx > hatchHitsVan.B.vx * 1.3, `${vanHitsHatch.B.vx} vs ${hatchHitsVan.B.vx}`);
  assert.ok(vanHitsHatch.A.v > hatchHitsVan.A.v, 'and keeps more of its own speed');
});

test("a nudge doesn't shift a car standing still, but a real knock does, and a loose car always moves", () => {
  const nudge = knock('car', 'car', .2, 0, 0), real = knock('car', 'car', 1, 0, 0), loose = knock('car', 'car', .2, 0, 0, { loose: true });
  assert.equal(nudge.B.v, 0); assert.ok(nudge.A.v <= 0, `you stop against it: ${JSON.stringify(nudge)}`);
  assert.ok(real.B.vx > .3, JSON.stringify(real));
  assert.ok(loose.B.vx > .05, JSON.stringify(loose));
});

// The suspension (DRIVING_PLAN.md #7): the body on its springs, from the forces and the street under the wheels.
ev(`var springRun = (type, v, ctl, secs, place) => {
  T = 100; const c = { kind: 'car', type, v, travelA: 0, yawV: 0, ...place }, H = vehicleStats(c);
  let h = Math.atan2(c.hy ?? 0, c.hx ?? 1), p = [0, 0], r = [0, 0], lift = [0, 0];
  for (let t = 0; t < secs - 1e-9; t += 1 / 60) {
    T += 1 / 60; const k = { f: 0, s: 0, hand: false, ...ctl(t) };
    h = vehicleStep(c, h, { ...k, top: H.top, H, brake: H.brake, accel: H.accel, traction: 1 }, 1 / 60);
    if (place) { c.x += Math.cos(c.travelA) * c.v / 60; c.y += Math.sin(c.travelA) * c.v / 60; }
    const b = carSprung(c); p = [Math.min(p[0], b[0]), Math.max(p[1], b[0])]; r = [Math.min(r[0], b[1]), Math.max(r[1], b[1])]; lift = [Math.min(lift[0], b[2]), Math.max(lift[1], b[2])];
  }
  return { p, r, lift, end: carSprung(c) };
};`);
const springs = (type, v, ctl, secs, place) => JSON.parse(ev(`JSON.stringify(springRun(${JSON.stringify(type)}, ${v}, ${ctl}, ${secs}, ${JSON.stringify(place)}))`));

test('braking dips the nose, pulling away squats it, a corner leans the body out, more in a van than the sports car', () => {
  const brake = springs('car', 2, 't => ({ f: -1 })', 1), pull = springs('car', 0, 't => ({ f: 1 })', 1);
  assert.ok(brake.p[1] > .025, `nose down under the brakes: ${JSON.stringify(brake)}`);
  assert.ok(pull.p[0] < -.006 && pull.p[1] < .002, `tail down pulling away: ${JSON.stringify(pull)}`);
  const lean = type => springs(type, 1.4, 't => ({ f: 1, s: 1 })', 1.5).r[1];
  const car = lean('car'), van = lean('van'), sports = lean('sports');
  assert.ok(car > .02 && van > car * 1.15 && sports < car * .7, `leaning out: car ${car}, van ${van}, sports ${sports}`);
  const settled = springs('car', 2, 't => ({ f: t < .5 ? -1 : 0 })', 4).end;
  assert.ok(Math.abs(settled[0]) < 2e-3 && Math.abs(settled[1]) < 2e-3, `and settles once it's stopped: ${settled}`);
});

test('the wheels ride the street: up a kerb the nose lifts and the body jolts, then it sits level on the pavement', () => {
  const at = JSON.parse(ev(`(() => { for (let bx = 10; bx < 40; bx++) for (let y = 200; y < 300; y++) { const x = bx * 8 + 1;
    if (ROAD[idx(x, y)] === 1 && ROAD[idx(x - 1, y)] === 1 && !onBridge(bx, Math.floor(y / 8)) && !isWater(x - 2, y)) return JSON.stringify([x, y + .5]); } })()`));
  const [x, y] = at, kerbX = Math.floor(x / 8) * 8 + .292;
  assert.equal(+ev(`roadBump(${x}, ${y})`) <= .0012, true, 'the asphalt is (all but) flat');
  assert.ok(+ev(`roadBump(${kerbX - .05}, ${y})`) > .01, 'the pavement is up a kerb');
  // across the street and up onto the pavement, west, at 25 km/h
  const r = springs('car', .7, 't => ({ f: .3 })', 2.2, { x: x + .5, y, hx: -1, hy: 0, travelA: Math.PI });
  assert.ok(r.p[0] < -.02, `the front wheels go up first: nose up ${JSON.stringify(r)}`);
  assert.ok(r.lift[0] < -.002, `the springs take the knock: ${JSON.stringify(r)}`);
  assert.ok(Math.abs(r.end[0]) < .01 && Math.abs(r.end[2]) < .002, `then level on the pavement: ${JSON.stringify(r)}`);
});

test('a wall hit: square on, no spin; one corner catching swings the car on round it, harder the faster, the right way', () => {
  const { ev } = loadCity();
  const spin = (deg, v = 2) => ev(`(() => { const c = { kind: 'car', type: 'car' }, t = ${deg} * Math.PI / 180; return wallSpin(c, Math.cos(t), Math.sin(t), 0, 1, ${v}, 0.15); })()`);
  assert.ok(Math.abs(spin(90)) < 1e-6, 'nose first into a wall ahead: through the middle');
  assert.ok(Math.abs(spin(0)) < 1e-6, 'side on, the whole flank at once');
  // heading 45 degrees toward a wall on its left (+y): the front-left corner catches and the nose is pushed back
  // out, the car turning clockwise (toward running along the wall)
  assert.ok(spin(45) < -1, `swung round: ${spin(45)}`);
  assert.ok(Math.abs(spin(45, 3) / spin(45, 1.5) - 2) < 1e-9, 'in proportion to the speed into it');
  assert.ok(spin(-45 + 180) > 1, 'the mirror image the other way');
  // nearly square on, the corner caught is just across the middle: it squares the car up to the wall
  assert.ok(spin(75) > 0, `squared up: ${spin(75)}`);
});

test('a bump costs grip: over a kerb, that axle goes light a moment; a corner taken over one turns less; a patch barely counts', () => {
  const r = JSON.parse(ev(`JSON.stringify((() => {
    const bump0 = roadBump; let ground = (x, y) => y > 100.25 ? SUSPENSION.kerb : 0; roadBump = (x, y) => ground(x, y);
    const go = (s, bump = true, secs = 1.5) => {
      const keep = BUMP.max; if (!bump) BUMP.max = 0; T = 300;
      const c = { kind: 'car', type: 'car', x: 100, y: 100, v: 2.1, travelA: 0, yawV: 0 }, H = vehicleStats(c);
      let a = 0, grip = [];
      for (let t = 0; t < secs; t += 1 / 60) {
        T += 1 / 60;
        a = vehicleStep(c, a, { f: .6, s, hand: false, top: H.top, H, brake: H.brake, accel: H.accel, traction: 1 }, 1 / 60);
        c.x += Math.cos(c.travelA) * c.v / 60; c.y += Math.sin(c.travelA) * c.v / 60; grip.push(carBumpGrip(c));
      }
      BUMP.max = keep;
      return { a, grip, front: Math.min(...grip.map(g => g[0])), rear: Math.min(...grip.map(g => g[1])), end: grip.at(-1) };
    };
    const kerb = go(1), flat = go(1, false), away = go(-1);
    const hitF = kerb.grip.findIndex(g => g[0] < .9), hitR = kerb.grip.findIndex(g => g[1] < .9);
    ground = (x, y) => y > 100.25 ? SUSPENSION.lip : 0; const lip = go(1);
    roadBump = bump0;
    return { front: kerb.front, rear: kerb.rear, hitF, hitR, back: kerb.grip[hitF + 45][0], aKerb: kerb.a, aFlat: flat.a, away: away.front, lip: lip.front };
  })())`));
  assert.ok(r.front < .5 && r.front >= .3, `the front over the kerb: ${r.front}`);
  assert.ok(r.rear < .5, `then the back: ${r.rear}`);
  assert.ok(r.hitF >= 0 && r.hitR > r.hitF, 'the front first');
  assert.ok(r.back > .95, `and it's back within 0.75 s (the other front wheel goes over a moment after): ${r.back}`);
  assert.ok(r.aKerb < r.aFlat - .03, `turned less over the kerb: ${r.aKerb} vs ${r.aFlat}`);
  assert.equal(r.away, 1, 'turning away from it: no bump, no loss');
  assert.ok(r.lip > .9, `a patch's lip: ${r.lip}`);
});
