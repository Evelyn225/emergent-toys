'use strict';
// Dream Slope: hands on the controls go in, and the name of the trick comes out.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const load = f => import(pathToFileURL(path.join(__dirname, '..', 'dream-slope', f)).href);
const idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, pitch: 0, boost: 0 }, L = { l: 1 }, R = { r: 1 }, U = { u: 1 }, D = { d: 1 }, HOLD = { jump: 1 };

// off a jump, doing each thing from one moment in the air to another: [from, to, keys]
async function fly(plan, { up = 9, high = 6, back = false } = {}) {
  const { Ride } = await load('ride.js'), S = new Ride(300), holds = []; let land = null; S.on = (k, o) => { if (k === 'land') land = o; if (k === 'grab') holds.push(o); };
  S.v = 20; if (back) S.face = S.spun = Math.PI; S.leave(0); S.y += high; S.vy = up;
  for (let i = 0; i < 900 && !land; i++) { const I = { ...idle }; for (const [a, b, k] of plan) if (S.air >= a && S.air < b) Object.assign(I, k); S.step(1 / 90, I); }
  assert.ok(land && !land.bad, 'lands'); return { ...land, name: land.words.join(' '), holds, S };
}

test('stadium lights and course flags can be knocked over', async () => {
  const { Ride, touching } = await load('ride.js');
  for (const kind of ['flood', 'flag0', 'flag1']) {
    const S = new Ride(300), o = { kind, x: S.x, t: S.t + .3, y: S.y, s: 1, ry: 0, rad: .55 };
    const q = touching(o, S.x, S.t, S.y);
    assert.ok(q, `${kind}: collision geometry exists`);
    S.dir = 0; S.v = 20; S.meet(o, { ...q, nx: 0, nt: -1 });
    assert.equal(o.gone, true, `${kind}: collision knocks it over`);
  }
});

test('turns are named by which way, how far, and whether you set off backwards', async () => {
  const low = { up: 4, high: 1 };
  for (const [plan, o, name] of [
    [[[.05, .5, L]], low, 'frontside 180'], [[[.05, .5, R]], low, 'backside 180'], [[[.05, .5, R]], { ...low, back: true }, 'half cab'], [[[.05, .5, L]], { ...low, back: true }, 'switch backside 180'],
    [[[.1, .6, L]], {}, 'frontside 360'], [[[.1, .6, R]], {}, 'backside 360'], [[[.1, .6, R]], { back: true }, 'cab 360'], [[[.1, 1.5, R]], {}, 'backside 540'], [[[.1, 2.4, L]], {}, 'frontside 720'],
    [[[.1, .3, L], [.4, .5, R]], { up: 5, high: 1 }, 'shifty'], [[[2, 2.3, L]], {}, 'late frontside 180'], [[], {}, 'big air'], [[], { high: 60 }, 'huge air'],
  ]) assert.equal((await fly(plan, o)).name, name, JSON.stringify(plan));
});

test('flips are named by which way over, and off axis ones have their own names', async () => {
  const one = { up: 6, high: 3 };
  for (const [plan, o, name] of [
    [[[.1, .5, D]], one, 'backflip'], [[[.1, .5, U]], one, 'frontflip'], [[[.1, .5, D]], { ...one, back: true }, 'switch backflip'], [[[.1, .8, D]], {}, 'double backflip'], [[[1.95, 2.4, D]], { high: 12 }, 'late backflip'],
  ]) assert.equal((await fly(plan, o)).name, name, JSON.stringify(plan));
  // and the whole table, from what was done rather than from the keys
  const { TURNS } = await load('tricks.js'), name = o => { const a = { half: 0, over: 0, back: false, front: false, face: 0, pipe: false, ...o }; return TURNS.find(q => q.is(a)).name(a); };
  for (const [o, want] of [
    [{ over: 1, half: 1, back: true, front: true }, 'underflip'], [{ over: 1, half: 1, back: true }, '90 roll'], [{ over: 1, half: 3, back: true, front: true }, 'frontside rodeo 540'], [{ over: 1, half: 3 }, 'backside misty 540'],
    [{ over: 1, half: 3, front: true, face: 1 }, 'cab misty 540'], [{ over: 1, half: 4, front: true }, 'frontside cork 720'], [{ over: 2, half: 6 }, 'backside double cork 1080'], [{ over: 3, half: 8, back: true }, 'backside triple cork 1440'], [{ over: 2, half: 3, back: true }, 'backside double rodeo 540'],
    [{ over: 1, half: 3, pipe: true }, 'McTwist'], [{ over: 1, half: 3, back: true, front: true, pipe: true }, 'crippler'], [{ over: 1, half: 4, front: true, face: 1, pipe: true }, 'Haakon flip'], [{ over: 6, back: true }, '6x backflip'],
  ]) assert.equal(name(o), want);
});

test('the way you push when you take hold of the board says which grab it is', async () => {
  const straight = [[.3, .7, HOLD]];
  for (const [plan, o, name] of [
    [straight, {}, 'indy'], [straight, { back: true }, 'switch indy'], [[[.3, 2.2, HOLD]], {}, 'tweaked indy'], [[[0, 1.6, U], [.3, 1, HOLD]], {}, 'nose grab'],
    [[[.1, .5, L], [.2, .9, HOLD]], {}, 'frontside 360 melon'], [[[.1, .5, R], [.2, .9, HOLD]], {}, 'backside 360 mute'], [[[.1, .5, R], [.2, .9, HOLD]], { back: true }, 'cab 360 melon'],
    [[[.1, .5, D], [.2, .9, HOLD]], { up: 6, high: 3 }, 'backflip tail grab'], [[[.1, .5, U], [.2, .9, HOLD]], { up: 6, high: 3 }, 'frontflip nose grab'],
    [[[.1, .3, L], [.4, .5, R], [.2, .7, HOLD]], { up: 5, high: 1 }, 'method'], [[[.1, .3, R], [.4, .5, L], [.2, .7, HOLD]], { up: 5, high: 1 }, 'japan'],
    [[[.2, .7, HOLD], [1, 1.6, HOLD], [.9, 1.15, R]], {}, 'backside 180 indy to mute'],
  ]) assert.equal((await fly(plan, o)).name, name, JSON.stringify(plan));
  const { holds } = await fly([[.2, 1, HOLD], [.25, .4, L]]); assert.deepEqual(holds.map(h => h.kind), ['indy', 'melon'], 'the two keys never go down together');
});

test('the hand gets to the part of the board it is said to be holding, both ways round', async () => {
  const { Rider, OUTFITS } = await load('rider.js'), THREE = await load('three.module.min.js'), { GRABS } = await load('tricks.js'), { HIP } = await load('legs.js'), { armRest } = await load('coat.js');
  for (const back of [false, true]) for (const [kind, way] of [['indy', {}], ['melon', L], ['mute', R], ['nose', U], ['tail', D]]) {
    const { holds } = await fly([[.2, .5, back && way === L ? R : back && way === R ? L : way], [.2, .9, HOLD]], { back }), hold = holds.at(-1), r = new Rider(OUTFITS.you); assert.equal(hold.kind, kind); assert.equal(hold.hand, back ? 1 - GRABS[kind].hand : GRABS[kind].hand);
    r.hold = hold; for (let i = 0; i < 60; i++) { r.pose(1 / 60, { crouch: .8, lean: 0, speed: 20, air: 1, grab: 1, way: back ? Math.PI : 0 }); for (const b of r.bones) assert.ok(b.elements.every(Number.isFinite)); }
    const wrist = new THREE.Vector3(0, -.54, 0).applyMatrix4(armRest(hold.hand).invert()).applyMatrix4(r.bones[4 + hold.hand * 2]), gap = wrist.distanceTo(new THREE.Vector3(...hold.at)); assert.ok(gap < .16, `${kind}${back ? ', backwards' : ''}: ${gap.toFixed(2)} m short`);
    for (const i of [0, 1]) { const foot = new THREE.Vector3(HIP[0], HIP[1] - .855, i ? HIP[2] : -HIP[2]).applyMatrix4(r.bones[10 + i * 2]); assert.ok(foot.distanceTo(new THREE.Vector3(-.030, .150, i ? .275 : -.275)) < .02, `${kind}: a foot leaves the board`); }
  }
});

test('on to a rail and off it again: what you did at each end is part of the name', async () => {
  const { Ride } = await load('ride.js'), P = await load('path.js'); let r, t = 100; while (!(r = P.rail(t)) || r.tube || r.wide) t += 5;
  const slide = (spin, off, back) => { const S = new Ride(r.from + 4); let land = null, let_go = 0; S.x = P.centre(S.t) + r.off; S.v = 20; if (back) S.face = S.spun = Math.PI; S.leave(0); S.y = P.railTop(S.t, r) + .2; S.air = .8; S.vy = -4; S.spin = spin; S.on = (k, o) => { if (k === 'land') land = o; };
    for (let i = 0; i < 900 && !land; i++) { const I = { ...idle }; if (off && S.grind > 1 && !let_go) { I.jump = 1; if (S.grind > 1.3) { I.jump = 0; I.pop = let_go = 1; } } if (off && let_go && S.air && S.air < .55) Object.assign(I, off); S.step(1 / 90, I); } return land; };
  for (const [args, name] of [[[0], '50-50'], [[0, null, true], 'switch 50-50'], [[Math.PI], '180 on, 50-50'], [[2 * Math.PI, L], '360 on, 50-50, 360 off'], [[Math.PI, R], '180 on, 50-50, pretzel 360']]) assert.equal(slide(...args).words.join(' '), name);
});

test('brake on a rail to lock a 50-50, then pop off and bank it once', async () => {
  const { Ride } = await load('ride.js'), P = await load('path.js');
  const find = match => {
    for (let t = 100; t < 50000; t += 2) { const r = P.rail(t); if (r && match(r)) return r; }
    assert.fail('no matching rail');
  };
  const on = (r, back = false, across = false) => {
    const S = new Ride(r.from + 4);
    S.x = P.centre(S.t) + r.off; S.y = P.railTop(S.t, r); S.v = 20;
    if (back) S.face = S.spun = Math.PI;
    S.th = P.heading(S.t) + (across ? Math.PI / 2 : 0);
    S.grip(0, 0, r.wide ? null : P.heading(S.t));
    return S;
  };
  const bar = find(r => !r.tube && !r.wide && !r.box);
  for (const input of [{ u: 1 }, { d: 1 }]) {
    const S = on(bar);
    S.step(1 / 90, { ...idle, ...input });
    assert.equal(S.log.surface, "fifty");
  }
  for (const back of [false, true]) {
    assert.equal(on(bar, back).fifty, true);
    const S = on(bar, back, true);
    let land, locks = 0;
    S.on = (k, o) => { if (k === 'land') land = o; if (k === 'fifty') locks++; };
    S.step(1 / 90, { ...idle }); // begin sideways
    assert.equal(S.log.surface, 'rail');
    S.step(1 / 90, { ...idle, d: 1 });
    const start = S.pending;
    for (let i = 0; i < 45; i++) S.step(1 / 90, { ...idle, d: i < 6 || i === 12 });
    assert.equal(locks, 1);
    assert.equal(S.fifty, true);
    assert.ok(Math.abs(S.pending - start - 275) < 1e-6);
    assert.equal(S.score, 0);
    S.step(1 / 90, { ...idle, pop: 1 });
    assert.ok(S.air && !S.fifty);
    for (let i = 0; i < 900 && !land; i++) S.step(1 / 90, { ...idle });
    assert.equal(land?.words.join(' '), back ? 'switch 50-50' : '50-50');
    assert.ok(land.trick && S.score === land.pts && S.combo === 1);
  }
  for (const r of [find(r => r.box), find(r => r.wide)]) {
    const S = on(r); S.step(1 / 90, { ...idle, d: 1 });
    assert.equal(S.log.surface, r.box ? 'fifty' : 'duct');
  }
});

test('in a chute there is a half pipe under you, and the tricks that belong to one', async () => {
  const { Ride } = await load('ride.js'), { height, centre } = await load('path.js'), { ways } = await chutes(); let w; for (let k = 1; !w; k++) { const q = ways.look(k); if (q?.kind === 'mill') w = q; }
  // coming down off a jump in it, or having gone over the side of it, with the turns already made
  const down = (half, over, back, side) => { const S = new Ride(w.c - 90); let land = null; if (back) S.face = S.spun = Math.PI; S.enter(w); S.along = 150; S.air = S.over = 0; S.v = 24; S.step(1 / 90, { ...idle }); S.log.surface = w.kind; S.leave(0); S.air = .5; S.over = .02;
    if (side) { S.over_(1, 3, S.q, 3.5); S.t = 900; S.x = centre(900); S.y = height(S.x, 900) + .02; S.dir = S.th = 0; S.bail = S.y; } S.vy = -6; S.spin = half * Math.PI; S.flip = over * 2 * Math.PI; S.on = (k, o) => { if (k === 'land') land ??= o; };
    for (let i = 0; i < 20 && !land; i++) S.step(1 / 90, { ...idle }); assert.ok(land && !land.bad); return land; };
  for (const [args, name, pts] of [[[-3, -1], 'McTwist', 300], [[3, 1], 'crippler', 300], [[-4, 1, true], 'Haakon flip', 400], [[-2, 0], 'backside 360', 0], [[-3, -1, false, true], 'McTwist, over the side', 450], [[2, 0, false, true], 'frontside 360, over the side', 150]]) { const got = down(...args); assert.equal(got.words.join(' '), name); assert.ok(got.pts >= Math.abs(args[0]) * 250 + Math.abs(args[1]) * 900 + pts, `${name}: ${got.pts}`); }
});
const chutes = async () => { const { Ways } = await load('ways.js'), { Park } = await load('park.js'), { Crescents } = await load('crescent.js'), { Mills } = await load('mill.js'), { Lattice } = await load('lattice.js'), THREE = await load('three.module.min.js'), M = new THREE.Material(), G = () => new THREE.Group(), park = new Park(G(), new Lattice(M)); return { ways: new Ways(park, new Mills(G(), park, new Crescents(G(), park, M), M)) }; };

test('from the moment you are in a slide it is known where in it you are, however you got there', async () => {
  const { Ride } = await load('ride.js'), { flume, railTop, centre } = await load('path.js'), { along } = await load('ways.js'), { ways } = await chutes(); let w; for (let k = 1; !w; k++) w = ways.look(k);
  // your body lies on the slide as steeply as S.q.g says. If that isn't a number when you are drawn, you are not there to be seen
  const arrive = (how, set) => { const S = new Ride(w.c - 90); let in_ = false; S.v = 24; S.safe = 0; S.on = k => { in_ ||= k === 'chute'; }; set(S); S.air = .5; for (let i = 0; i < 90 && !in_; i++) S.step(1 / 90, { ...idle }); assert.ok(in_ && S.way, `${how}: never got there`);
    const q = S.way.at(S.along, {}); for (const k in q) assert.ok(Math.abs(S.q[k] - q[k]) < 1e-9, `${how}: ${k} is ${S.q[k]} and not ${q[k]}`); return S; };
  arrive('down into it from above', S => { const q = w.at(150, {}); S.x = q.x; S.y = q.y + 2; S.t = q.t; S.dir = S.th = q.a; S.vy = q.g * 24 - 3; });
  const S = arrive('over the end of the pipe', S => { const f = flume(w.from + 20); S.t = f.to - 6; S.x = centre(S.t) + f.off; S.y = railTop(S.t, f) + 1.5; S.dir = S.th = Math.atan(centre(S.t + 1) - centre(S.t)); S.vy = 1; S.keep = S.help = 1; }); assert.ok(S.along < 10 && S.air, 'still in the air over the near end of it');
  assert.ok(along(w.P, S.x, S.t));
});

test('grinding along the edge of a slide has a name, and hopping along the same edge is not a transfer', async () => {
  const { Log } = await load('tricks.js'), w = { kind: 'park', k: 4 }, off = { spin: Math.PI, flip: 0, half: 1, over: 0, face: 0, air: .8, held: 0, out: false }, on = (L, rim) => L.see({ way: w, rim, grind: .1, air: 0, face: 0 }, null), up = L => { L.leave(); L.see({ way: w, rim: 0, grind: 0, air: .2, face: 0 }, null); };
  let L = new Log(); on(L, 1); on(L, 1); up(L); assert.equal(L.land(off).words.join(' '), 'edge grind, 180 off');
  L = new Log(); on(L, 1); up(L); on(L, 1); up(L); assert.equal(L.land(off).words.join(' '), 'edge grind, 180 off');
  L = new Log(); on(L, 1); up(L); on(L, -1); up(L); assert.equal(L.land(off).words.join(' '), 'edge grind transfer, 180 off');
});

test('nearly hitting something counts, hitting it or giving it room does not, and it keeps a chain going without adding to it', async () => {
  const { Ride } = await load('ride.js'), { height, centre, heading } = await load('path.js');
  const past = (side, { kind = 'rock', v = 26, combo = 0, air = false, slow = false } = {}) => { const S = new Ride(300), t = 316, x = centre(300) + Math.tan(heading(300)) * 16 + side, o = { kind, x, t, y: height(x, t) - .2, s: 1, ry: 0, rad: 1 }, seen = []; let land; S.v = v; S.combo = combo; S.chain = combo ? 1 : 0; S.on = (k, q) => { seen.push(k); if (k === 'land') land = q; };
    if (air) { S.leave(0); S.vy = 1.2; S.y += .4; } for (let i = 0; i < 150 && !(air && land); i++) { if (S.t < t) S.th = S.dir = heading(300); if (slow) S.v = v; S.step(1 / 90, { ...idle }, { hits: [o] }); } return { S, seen, land }; };
  let near = past(1.6); assert.equal(near.seen.filter(k => k === 'near').length, 1); assert.equal(near.S.score, 100); assert.equal(near.S.combo, 0);
  assert.ok(!past(3).seen.includes('near'), 'plenty of room'); assert.ok(!past(0).seen.includes('near'), 'hit it'); assert.ok(!past(1.6, { v: 12, slow: true }).seen.includes('near'), 'going slowly'); assert.ok(!past(1.6, { kind: 'who1' }).seen.includes('near'), 'people are soft');
  near = past(1.6, { combo: 3 }); assert.equal(near.S.score, 300); assert.equal(near.S.combo, 3, 'the chain had a second left, and is still going');
  near = past(1.2, { air: true, kind: 'pine', v: 24 }); assert.ok(!near.seen.includes('near'), 'in the air it waits until you are down'); assert.ok(near.land?.trick && near.land.words.join(' ').endsWith('close call'), near.land?.words.join(' '));
});

test('what turns, flips, grabs and time in the air are worth has not changed; only the extras are new', async () => {
  const { EXTRAS } = await load('tricks.js'), was = o => o.half * 250 + (o.from && o.half ? 150 : 0) + o.over * 900 + Math.round(o.held * 40) * 10 + (o.air > .9 ? Math.round(o.air * 15) * 10 : 0);
  for (const [plan, o, extra] of [[[[.1, .6, L]], {}, 0], [[[.1, .6, R]], { back: true }, 0], [[[.1, .8, D]], {}, 0], [[[.1, .5, L], [.1, .4, D]], {}, 0], [[[.3, 1.2, HOLD]], {}, 0], [[[2, 2.3, L]], {}, EXTRAS.late], [[[.1, .3, L], [.4, .5, R]], { up: 5, high: 1 }, EXTRAS.shifty], [[[.2, .7, HOLD], [1, 1.6, HOLD], [.9, 1.15, R]], {}, EXTRAS.regrab]]) { const got = await fly(plan, o); assert.equal(got.pts, was(got) + extra, got.name); assert.ok(got.trick); assert.equal(got.S.score, got.pts); }
});

test('every trick that counts has a name, in letters the sign has, whatever the hands do', async () => {
  const { Ride } = await load('ride.js'), P = await load('path.js'); await chutes(); let x = 7, n = 0; const rnd = () => (x = x * 16807 % 2147483647) / 2147483647, seen = new Set();
  try { for (const seed of [0, 1, 2]) { P.reseed(seed); const S = new Ride(96), I = { ...idle }; let plan = null; S.on = (k, o) => { if (k !== 'land' || !o.trick || o.bad) return; n++; const w = o.words.join(' '); seen.add(w); assert.ok(o.words.length > 0 && /^[A-Za-z0-9, -]+$/.test(w) && !/undefined|NaN|  |, ,/.test(w), w); assert.ok(o.words.length < 13, w); assert.ok(o.pts > 0 && Number.isInteger(o.pts), `${w}: ${o.pts}`); };
    for (let i = 0; i < 90 * 240; i++) { Object.assign(I, idle, { jump: I.jump }); if (S.air) { plan ||= { s: ['', 'l', 'r'][rnd() * 3 | 0], f: ['', 'u', 'd'][rnd() * 3 | 0], a: rnd() * 1.4, b: rnd() * .7, g: rnd() * 2, e: rnd() * 1.5 }; if (plan.s && S.air < plan.a) I[plan.s] = 1; if (plan.f && S.air > .05 && S.air < plan.b) I[plan.f] = 1; I.jump = S.air > plan.g && S.air < plan.g + plan.e ? 1 : 0; }
      else { plan = null; const was = I.jump; I.jump = P.kicker(S.t + .5) > 0 || S.grind > .8 && rnd() < .97 || S.way && i % 240 < 60 ? 1 : 0; if (was && !I.jump) I.pop = 1; if (!S.way && !S.grind) I.axis = Math.max(-1, Math.min(1, (Math.atan((P.centre(S.t + 18) - S.x) / 18) - S.th) * 4)); }
      S.step(1 / 90, I); } } } finally { P.reseed(0); }
  assert.ok(n > 40 && seen.size > 25, `${n} tricks, ${seen.size} names`);
});

test('turned back the way you came, both ways count and the name says so', async () => {
  const { EXTRAS } = await load('tricks.js'), D_U = [[.1, .85, D], [1, 1.6, U]], L_R = [[.1, 1.3, L], [1.4, 2.4, R]];
  for (const [plan, o, name, half, over] of [
    [D_U, {}, 'backflip rewind', 0, 2], [[[.1, .85, U], [1, 1.6, D]], {}, 'frontflip rewind', 0, 2], [D_U, { back: true }, 'switch backflip rewind', 0, 2], [[[.1, .85, D], [1, 1.3, U], [.4, .8, HOLD]], {}, 'backflip rewind tail grab', 0, 2],
    [L_R, {}, 'frontside 360 rewind', 4, 0], [[...D_U, ...L_R], {}, 'frontside rodeo 360 rewind', 4, 2], [[[.1, .7, L], [.75, 1, R]], {}, 'frontside 180 rewind', 2, 0],
    [[[.1, .65, L], [.75, 1.1, R]], {}, 'frontside 180 to cab 360', 3, 0], [[[.1, .8, D], [1.1, 1.8, U]], { high: 14 }, 'backflip to double frontflip', 0, 3], [[[.1, .95, D], [.95, 1.95, U], [1.95, 2.9, D]], { high: 30 }, 'backflip double rewind', 0, 4],
  ]) { const got = await fly(plan, o); assert.equal(got.name, name); assert.deepEqual([got.half, got.over], [half, over], name); assert.ok(got.pts >= half * 250 + over * 900 + EXTRAS.rewind, `${name}: ${got.pts}`); }
  // a turn that is nowhere near done is nothing, however many of them there are
  const plan = Array.from({ length: 12 }, (_, i) => [.1 + i * .35, .45 + i * .35, i % 2 ? U : D]); let got = await fly(plan, { high: 30 }); assert.equal(got.name, 'huge air'); assert.equal(got.over, 0);
  got = await fly([[.1, .3, D], [.3, .6, U], [.6, .9, D], [.9, 1.2, U]], { high: 14 }); assert.equal(got.name, 'frontflip'); assert.equal(got.over, 1);
  // and there is nothing to be had by going back and forth that you wouldn't get by going round and round, but for the one extra
  for (const [a, b] of [[L, R], [D, U]]) { let most = 0, round = 0; for (let p = .3; p < 2; p += .1) { const back = [], on = [[.1, .1 + p * 2, a]]; for (let t = .1, i = 0; t < 4; t += p, i++) back.push([t, t + p, i % 2 ? b : a]); for (const [q, i] of [[back, 0], [on, 1]]) { const r = await fly(q, { high: 6 }).catch(() => null); if (r) i ? round = Math.max(round, r.pts) : most = Math.max(most, r.pts); } } assert.ok(most <= round + EXTRAS.rewind + 50, `${most} back and forth, ${round} round`); }
  // on the way to a rail too
  const { Legs, Log } = await load('tricks.js'), g = new Legs(Math.PI, .6); for (const x of [1, 3.2, 2.4, 3.2, 6.3, 5, 3, 1, .1]) g.at(x); assert.deepEqual(g.sum(0).l.map(q => q.n), [2, 2]); assert.equal(g.sum(0).all, 4);
  const log = new Log(); log.leave(); for (const f of [2, 4, 6.2, 4, 2, 0]) log.air({ spin: 0, flip: f, air: .1, face: 0 }, .01, 0, 0, 0); log.catch_('rail', 5, 0); assert.equal(log.owed, 1800 + EXTRAS.rewind); log.leave(); assert.equal(log.land({ spin: 0, flip: 0, face: 0, air: .3, held: 0, out: false }).words.join(' '), 'backflip rewind on, boardslide');
});

test('holding a key turns you smoothly: nothing rocks, and nothing whips round once a turn', async () => {
  const { Ride } = await load('ride.js'), { Rider, OUTFITS, stance } = await load('rider.js'), THREE = await load('three.module.min.js'), Q = () => new THREE.Quaternion();
  for (const fps of [30, 60, 144]) for (const [keys, back] of [[L], [R], [R, true], [{ l: 1, d: 1 }], [{ r: 1, u: 1 }], [{ axis: .5 }], [{ l: 1, jump: 1 }]]) { const S = new Ride(300), r = new Rider(OUTFITS.you), dt = 1 / fps, ups = [], fronts = [], rates = []; let last; if (back) S.face = S.spun = Math.PI; for (let i = 0; i < fps * .4; i++) S.step(dt, { ...idle, l: keys.l || 0, r: keys.r || 0, axis: keys.axis || 0 }); S.leave(0); S.y += 14; S.vy = 9; last = S.spin;
    while (S.air < 2.2) { S.step(dt, { ...idle, ...(S.air > .05 ? keys : { l: keys.l || 0, r: keys.r || 0 }) }); const all = S.spin + S.spun, c = Math.cos(all), speed = (S.spin - last) / dt; last = S.spin; // the same sums as in main.js, without the hill
      r.pose(dt, { crouch: S.crouch, lean: S.lean * .4 * c, air: 1, grab: S.grab, turn: speed, way: all, speed: S.v }); if (S.air < .9) continue; const b = stance(Q(), { dir: 0, tilt: 0, turn: all, edge: -S.lean * .62 * c }), chest = Q().setFromRotationMatrix(r.bones[1]); rates.push(speed); ups.push(new THREE.Vector3(0, 1, 0).applyQuaternion(b)); fronts.push(chest); }
    const name = `${JSON.stringify(keys)} at ${fps}`; assert.ok(Math.max(...rates) - Math.min(...rates) < .05, `${name}: the turn itself`); assert.ok(Math.max(...ups.map(u => u.angleTo(ups[0]))) < .06, `${name}: the board rocks`); for (let i = 1; i < fronts.length; i++) assert.ok(fronts[i].angleTo(fronts[i - 1]) / dt < .8, `${name}: the shoulders turn by themselves`); }
  // your weight is back over the edge by the time you are down, or a turn held through a landing would start late
  const S = new Ride(300); let down = false; S.on = k => { if (k === 'land') down = true; }; S.leave(0); S.y += 3; S.vy = 5; let lean = 0; while (!down) { lean = S.lean; S.step(1 / 60, { ...idle, r: 1 }); } assert.ok(lean > .9, `${lean}`);
});

test('comfy tricks: the edges go dark with how fast the view turns, softly, and only in your own eyes', async () => {
  const { Comfy, COMFY } = await load('comfy.js'), dt = 1 / 60, run = (level, mine, plan) => { const c = new Comfy(); c.level = level; const out = []; for (const [sec, S] of plan) for (let i = 0; i < sec * 60; i++) { c.update(dt, S, mine); out.push(c.dark); } return out; }, up = (spinV, flipV) => ({ air: 1, spinV, flipV }), down = { air: 0, spinV: 0, flipV: 0 }, trick = [[1, down], [1.2, up(0, 6.6)], [1.5, down]];
  assert.equal(new Comfy().level, 'light'); for (const [level, q] of Object.entries(COMFY)) { const l = run(level, true, trick); assert.ok(l.slice(0, 60).every(v => v === 0), 'nothing on the snow'); assert.ok(Math.abs(Math.max(...l) - (q?.dark || 0)) < .01); assert.ok(l.at(-1) < .001, 'clear again'); for (let i = 1; i < l.length; i++) assert.ok(Math.abs(l[i] - l[i - 1]) < .05, `${level}: a jump of ${l[i] - l[i - 1]}`); }
  assert.ok(run('strong', false, trick).every(v => v === 0), 'nothing in third person'); assert.ok(Math.max(...run('strong', true, [[3, up(0, 0)]])) === 0, 'nor on a jump with no trick in it'); const at = v => run('light', true, [[2, up(v, 0)]]).at(-1); assert.ok(at(2.5) > .01 && at(2.5) < at(3.7) && at(3.7) < at(5)); assert.ok(COMFY.light.dark < .5 && COMFY.light.dark < COMFY.strong.dark && COMFY.light.from > COMFY.strong.from);
});

test('brake-jump camera does not unwind left or right while airborne', async () => {
  const { Ride } = await load('ride.js'), dt = 1 / 90;
  for (const side of [-1, 1]) {
    const S = new Ride(300);
    S.spun = side * .6; S.skid = 1; S.skew = side * 1.2; S.lag = side * .15; S.sideV = side * 1.5;
    S.leave(5); S.y += 80; S.vy = 12;
    const before = S.eyeTurn;
    for (let i = 0; i < 35; i++) S.step(dt, { ...idle });
    assert.ok(Math.abs(S.eyeTurn - before) < .02, `brake edge ${side}: camera stays steady in the air`);
    assert.ok(Math.abs(S.spin) < .02, `brake edge ${side}: no unsolicited airborne spin`);
  }
});

test('brake-jump takeoff preserves the camera heading on either brake edge', async () => {
  const { Ride } = await load('ride.js');
  for (const side of [-1, 1]) {
    const S = new Ride(300);
    S.spun = side * .6; S.skid = 1; S.skew = side * 1.2; S.lag = side * .15; S.sideV = side * 1.5;
    const before = S.eyeTurn;
    S.leave(5);
    assert.ok(Math.abs(S.eyeTurn - before) < 1e-8, `brake edge ${side}: no instant camera snap`);
    assert.ok(Math.abs(S.spun - before) > .1, `brake edge ${side}: board keeps its takeoff rotation`);
  }
});

test('released flips stop rotating until the landing correction, in both directions', async () => {
  const { Ride } = await load('ride.js'), dt = 1 / 90;
  for (const key of ['u', 'd']) {
    const S = new Ride(300); S.leave(0); S.y += 70; S.vy = 12; S.armed = 1;
    for (let i = 0; i < 25; i++) S.step(dt, { ...idle, [key]: 1 });
    for (let i = 0; i < 35; i++) S.step(dt, { ...idle });
    assert.ok(Math.abs(S.flipV) < .03, `${key}: flip stops on release, rather than repeating`);
    const stopped = S.flip;
    for (let i = 0; i < 15; i++) S.step(dt, { ...idle });
    assert.ok(Math.abs(S.flip - stopped) < .005, `${key}: no extra flips before landing`);
  }
});

test('held steering starts an airborne spin immediately and releasing stops the turn', async () => {
  const { Ride } = await load('ride.js');
  for (const key of ['l', 'r']) {
    const S = new Ride(300), dt = 1 / 90;
    for (let i = 0; i < 30; i++) S.step(dt, { ...idle, [key]: 1 });
    S.leave(0); S.y += 30; S.vy = 8;
    for (let i = 0; i < 12; i++) S.step(dt, { ...idle, [key]: 1 });
    const started = S.spin;
    assert.ok(Math.abs(started) > .015, `${key}: holding through takeoff should spin`);
    assert.equal(Math.sign(started), key === 'l' ? 1 : -1);
    for (let i = 0; i < 25; i++) S.step(dt, { ...idle });
    assert.ok(Math.abs(S.spinV) < .03, `${key}: released steering should stop spinning`);
    const stopped = S.spin;
    for (let i = 0; i < 15; i++) S.step(dt, { ...idle });
    assert.ok(Math.abs(S.spin - stopped) < .005, `${key}: no continued turn after release`);
  }
});

test('jump release has a brief coyote window after riding off an edge', async () => {
  const { Ride } = await load('ride.js'), dt = 1 / 90;
  for (const [delay, shouldJump] of [[.12, true], [.16, true], [.22, false]]) {
    const S = new Ride(300);
    S.leave(0); S.y += 25; S.vy = 0; S.late = 0;
    for (let i = 0; i < Math.round(delay / dt); i++) S.step(dt, { ...idle, jump: 1 });
    const before = S.vy;
    S.step(dt, { ...idle, pop: 1 });
    assert.equal(S.vy > before + 1, shouldJump, `release after ${delay}s`);
  }
});

test('brake jumps charge until release and a quick tap still pops', async () => {
  const { Ride } = await load('ride.js');
  const loads = [];
  for (const frames of [1, 45]) {
    const S = new Ride(300);
    for (let i = 0; i < frames; i++) {
      S.step(1 / 90, { ...idle, d: 1, jump: 1 });
      assert.equal(S.air, 0);
    }
    S.step(1 / 90, { ...idle, d: 1, pop: 1 });
    assert.ok(S.air > 0);
    loads.push(S.popLoad);
  }
  assert.ok(loads[1] > loads[0]);
});

test('braking carries the board angle through takeoff without a free trick', async () => {
  const { Ride } = await load('ride.js');
  for (const sign of [-1, 1]) {
    const S = new Ride(400);
    Object.assign(S, { skid: 1, skew: sign * 1.2, lag: sign * .2, twist: sign, spun: sign * .2, sideV: sign });
    const before = S.spun + S.twist;
    const eyeAngle = 0;
    S.leave(5);
    assert.ok(Math.abs(S.eyeTurn - eyeAngle) < 1e-6);
    assert.ok(Math.abs(S.spun + S.twist + S.spin - before) < 1e-6);
    assert.equal(S.spin, 0);
    assert.equal(S.spinV, sign);
  }
});

test('a moving train pushes a slow rider clear and carries a landing forward', async () => {
  const { Ride } = await load('ride.js'), { HALF, LONG_, top } = await load('tramway.js');
  const S = new Ride(400), q = { x: S.x, y: S.y, a: 0, g: 0 };
  let u = LONG_ - .2;
  S.tram = { v: 25, find: () => ({ q, l: S.x - q.x, u }) };
  S.v = 6;
  S.by = { u: LONG_ + .1, l: 0, up: -2 };
  S.train(1 / 60, 0);
  assert.ok(S.x > q.x + HALF && S.dir > 0 && !S.roof);
  u = 18;
  Object.assign(S, { air: .4, x: q.x, y: q.y + top(u) - .01, vy: -3, by: { u, l: 0, h: top(u), up: .05 } });
  S.train(1 / 60, 0);
  assert.ok(S.roof && S.v >= S.tram.v && S.dir === q.a);
});

test('going over the edge ends the trick: nothing from before the white, in it or on the way back down counts', async () => {
  const { Ride } = await load('ride.js'), { base, centre, rail, railTop } = await load('path.js');
  const fall = (keys, { pending = 0, low = -60, fps = 60 } = {}) => { const S = new Ride(900), said = []; let back = false; S.v = 20; S.leave(0); S.x = centre(900) - 220; S.y = base(900) + low; S.bail = base(900); S.vy = -10; S.pending = pending; S.on = (k, o) => { said.push(k); if (k === 'exit') back = true; if (k === 'land') { said.land = o; } };
    for (let i = 0; i < fps * 12 && !said.land; i++) S.step(1 / fps, { ...idle, ...keys(S.air, back) }); assert.ok(said.includes('fall') && said.includes('exit') && said.land, `${said}`); return { S, land: said.land }; };
  for (const fps of [30, 60, 144]) for (const [name, keys, o] of [['nothing', () => ({})], ['a spin held all the way', () => L], ['a flip held all the way', a => a > .05 ? D : {}], ['both', a => a > .05 ? { l: 1, d: 1 } : {}], ['a spin, let go in the white', (a, back) => back ? {} : R], ['a grab', () => HOLD], ['off a grind', () => ({}), { pending: 1500 }], ['a spin on the way back in', (a, back) => back && a < 1 ? L : {}]]) {
    const { S, land } = fall(keys, { fps, ...o }); assert.equal(S.score, 0, name); assert.equal(S.combo, 0, name); assert.equal(S.pending, 0, name); assert.ok(!land.trick && !land.words, `${name}: ${land.words}`);
    // and the next one is worth what it always was, with nothing of the last one in its name
    for (let i = 0; i < 20; i++) S.step(1 / 90, { ...idle }); assert.equal(S.fell, false); let next; S.on = (k, q) => { if (k === 'land') next ??= q; }; S.spun = S.face = 0; S.v = 20; S.leave(0); S.y += 6; S.vy = 9; for (let i = 0; i < 900 && !next; i++) S.step(1 / 90, { ...idle, ...(S.air > .1 && S.air < 1 ? L : {}) }); assert.ok(next.trick && /^frontside \d+$/.test(next.words.join(' ')) && S.score === next.pts, `${name}, then: ${next.words}`);
  }
  // back down on to a rail: you can grind it, but not for what you did in the air
  let r, t = 100; while (!(r = rail(t)) || r.tube || r.wide) t += 5; const S = new Ride(r.from + 4); S.x = centre(S.t) + r.off; S.v = 20; S.leave(0); S.fell = true; S.y = railTop(S.t, r) + .2; S.air = .8; S.vy = -4; S.spin = 2 * Math.PI; S.pending = 900; let land; S.on = (k, o) => { if (k === 'land') land ??= o; };
  S.step(1 / 90, { ...idle }); for (let i = 0; i < 20 && !S.grind; i++) S.step(1 / 90, { ...idle }); assert.ok(S.grind && S.pending < 100, `${S.pending}`); for (let i = 0; i < 900 && !land; i++) S.step(1 / 90, { ...idle }); assert.equal(land.words.join(' '), '50-50');
});
