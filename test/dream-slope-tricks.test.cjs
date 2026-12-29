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
  const { Rider, OUTFITS } = await load('rider.js'), THREE = await load('three.module.min.js'), { GRABS } = await load('tricks.js'), { HIP } = await load('legs.js');
  for (const back of [false, true]) for (const [kind, way] of [['indy', {}], ['melon', L], ['mute', R], ['nose', U], ['tail', D]]) {
    const { holds } = await fly([[.2, .5, back && way === L ? R : back && way === R ? L : way], [.2, .9, HOLD]], { back }), hold = holds.at(-1), r = new Rider(OUTFITS.you); assert.equal(hold.kind, kind); assert.equal(hold.hand, back ? 1 - GRABS[kind].hand : GRABS[kind].hand);
    r.hold = hold; for (let i = 0; i < 60; i++) { r.pose(1 / 60, { crouch: .8, lean: 0, speed: 20, air: 1, grab: 1, way: back ? Math.PI : 0 }); for (const b of r.bones) assert.ok(b.elements.every(Number.isFinite)); }
    const wrist = new THREE.Vector3(0, -.54, 0).applyMatrix4(r.bones[4 + hold.hand * 2]), gap = wrist.distanceTo(new THREE.Vector3(...hold.at)); assert.ok(gap < .16, `${kind}${back ? ', backwards' : ''}: ${gap.toFixed(2)} m short`);
    for (const i of [0, 1]) { const foot = new THREE.Vector3(HIP[0], HIP[1] - .855, i ? HIP[2] : -HIP[2]).applyMatrix4(r.bones[10 + i * 2]); assert.ok(foot.distanceTo(new THREE.Vector3(-.030, .150, i ? .275 : -.275)) < .02, `${kind}: a foot leaves the board`); }
  }
});

test('on to a rail and off it again: what you did at each end is part of the name', async () => {
  const { Ride } = await load('ride.js'), P = await load('path.js'); let r, t = 100; while (!(r = P.rail(t)) || r.tube || r.wide) t += 5;
  const slide = (spin, off, back) => { const S = new Ride(r.from + 4); let land = null, let_go = 0; S.x = P.centre(S.t) + r.off; S.v = 20; if (back) S.face = S.spun = Math.PI; S.leave(0); S.y = P.railTop(S.t, r) + .2; S.air = .8; S.vy = -4; S.spin = spin; S.on = (k, o) => { if (k === 'land') land = o; };
    for (let i = 0; i < 900 && !land; i++) { const I = { ...idle }; if (off && S.grind > 1 && !let_go) { I.jump = 1; if (S.grind > 1.3) { I.jump = 0; I.pop = let_go = 1; } } if (off && let_go && S.air && S.air < .55) Object.assign(I, off); S.step(1 / 90, I); } return land; };
  for (const [args, name] of [[[0], 'boardslide'], [[0, null, true], 'switch boardslide'], [[Math.PI], '180 on, boardslide'], [[2 * Math.PI, L], '360 on, boardslide, 360 off'], [[Math.PI, R], '180 on, boardslide, pretzel 360']]) assert.equal(slide(...args).words.join(' '), name);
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
  try { for (const seed of [0, 1, 2]) { P.reseed(seed); const S = new Ride(96), I = { ...idle }; let plan = null; S.on = (k, o) => { if (k !== 'land' || !o.trick || o.bad) return; n++; const w = o.words.join(' '); seen.add(w); assert.ok(o.words.length > 0 && /^[A-Za-z0-9, ]+$/.test(w) && !/undefined|NaN|  |, ,/.test(w), w); assert.ok(o.words.length < 13, w); assert.ok(o.pts > 0 && Number.isInteger(o.pts), `${w}: ${o.pts}`); };
    for (let i = 0; i < 90 * 240; i++) { Object.assign(I, idle, { jump: I.jump }); if (S.air) { plan ||= { s: ['', 'l', 'r'][rnd() * 3 | 0], f: ['', 'u', 'd'][rnd() * 3 | 0], a: rnd() * 1.4, b: rnd() * .7, g: rnd() * 2, e: rnd() * 1.5 }; if (plan.s && S.air < plan.a) I[plan.s] = 1; if (plan.f && S.air > .05 && S.air < plan.b) I[plan.f] = 1; I.jump = S.air > plan.g && S.air < plan.g + plan.e ? 1 : 0; }
      else { plan = null; const was = I.jump; I.jump = P.kicker(S.t + .5) > 0 || S.grind > .8 && rnd() < .97 || S.way && i % 240 < 60 ? 1 : 0; if (was && !I.jump) I.pop = 1; if (!S.way && !S.grind) I.axis = Math.max(-1, Math.min(1, (Math.atan((P.centre(S.t + 18) - S.x) / 18) - S.th) * 4)); }
      S.step(1 / 90, I); } } } finally { P.reseed(0); }
  assert.ok(n > 40 && seen.size > 25, `${n} tricks, ${seen.size} names`);
});
