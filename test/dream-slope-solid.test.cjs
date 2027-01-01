// What hangs over the drop beside Dream Slope: you can come down on it, ride it, and always get off it again
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), { pathToFileURL } = require('url');
const load = f => import(pathToFileURL(path.join(__dirname, '..', 'dream-slope', f)).href), I = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 };

let made; const world = async () => made ??= (async () => {
  const P = await load('path.js'), THREE = await load('three.module.min.js'), { Dream } = await load('dream.js'), { Lattice } = await load('lattice.js'), { Ride } = await load('ride.js'), { rng } = await load('util.js'), { grown, cog, HALL, TURN } = await load('halls.js'), { hallAt } = await load('room.js');
  P.reseed(0); const D = new Dream(new THREE.Scene(), () => {}, new Lattice(new THREE.Material())), W = D.solid, off = { x: 0, y: 0, z: 0 }, M = new THREE.Matrix4(), halls = [grown('library'), cog('library', 0), cog('library', 1)].map((g, i) => { const m = new THREE.InstancedMesh(g, new THREE.Material(), 2); m.count = 0; W.add(m, i ? { spin: () => clock * TURN[i - 1] } : {}); return m; }); let clock = 0;
  const frame = (S, dt = 1 / 60) => { clock += dt; D.update(dt, S, off, false); const k = Math.floor(S.t / P.CELL), h = P.rooms(k) && hallAt(k); halls.forEach((m, i) => { m.count = 0; if (h) { M.makeRotationY(h.turn).scale(new THREE.Vector3(h.s, h.s, h.s)).setPosition(h.x, h.y, -h.t); if (!i) m.setMatrixAt(m.count++, M); else for (const [x, y, z, s, n] of HALL.cogs) if (n === i - 1) m.setMatrixAt(m.count++, M.clone().multiply(new THREE.Matrix4().makeScale(s, s, s).setPosition(x, y, z))); } }); W.update(dt, S, off); };
  const calm = () => { D.big = null; D.nextBig = 1e9; for (const k of D.kinds.slice(1)) k.o.visible = false; }, at = T => { D.mills.time = D.fairs.time = D.park.time = T; }; calm();
  const find = { 'water park': k => D.park.find('pool', k), 'loose slide': k => D.park.find('coil', k), 'mossy building': k => D.crescents.find(k), windmill: k => D.mills.find(k), fair: k => D.fairs.find(k), hall: k => P.rooms(k) ? hallAt(k) : null }, first = (kind, n = 1) => { const l = []; for (let k = 2; k < 120 && l.length < n; k++) { const o = find[kind](k); if (o) l.push(o); } return l; };
  return { P, D, W, Ride, rng, off, frame, calm, at, first }; })();

// somewhere on it, at any height, with sky over it: S is left a few metres above that
const over = ({ W, frame }, S, o, r, [wide, long, tall]) => { for (let n = 0; n < 60; n++) { S.x = o.x + r.range(-1, 1) * wide; S.t = o.t + r.range(-1, 1) * long; S.y = o.y + r.range(0, 1) * tall; for (let i = 0; i < 2; i++) frame(S); for (let h = 0; h < 40; h++, S.y -= 4) { W.gather(S.x, S.y, -S.t, 3); const f = W.floor(S.x, -S.t, S.y - 3, S.y + 3); if (!f) continue; const y = f.y + r.range(2, 12); W.gather(S.x, f.y + 6, -S.t, 8.5); const g = W.floor(S.x, -S.t, f.y - .1, y); S.y = (g ? g.y : f.y) + r.range(.6, 8); return true; } } return false; };
const SIZE = { 'water park': [100, 200, 80], 'loose slide': [110, 90, 320], 'mossy building': [105, 105, 180], windmill: [50, 40, 150], fair: [60, 60, 70], hall: [75, 55, 140] };

for (const kind of Object.keys(SIZE)) test(`the ${kind} holds you however you come down on it, and lets you go again`, async () => {
  const w = await world(), { W, Ride, rng, frame, at, first } = w, r = rng(kind.length * 7), spots = first(kind, 2); assert.ok(spots.length, 'there is one'); let landed = 0, through = 0, inside = 0, steps = 0;
  for (let n = 0; n < 36; n++) { const o = spots[n % spots.length], S = new Ride(o.t), fps = [60, 120, 30][n % 3]; S.solid = W; at(r() * 100); if (!over(w, S, o, r, SIZE[kind])) continue; Object.assign(S, { v: r.range(3, 45), vy: r.range(-35, 3), air: .5 }); S.th = S.dir = r.range(-1.4, 1.4); S.bail = S.y; const axis = n % 4 ? 0 : r.range(-1, 1), top = S.y; let end = '', got = 0, c = 0; S.on = e => { if (/^(fall|free|exit)$/.test(e)) end ||= e; };
    for (; c < 60 && !end; c += 1 / fps) { const x = S.x, y = S.y, t = S.t; S.step(1 / fps, { ...I, axis }, { clock: c }); assert.ok(Number.isFinite(S.x + S.y + S.t + S.v) && S.v < 51, `${n}: ${S.v} m/s`); assert.ok(S.y < top + 90, `${n}: thrown ${S.y - top | 0} m up`); if (S.dream) continue;
      const far = Math.hypot(S.x - x, S.t - t); if (S.air) { W.gather(S.x, (S.y + y) / 2, -S.t, 1 + y - S.y); if (S.vy < 0 && W.floor(S.x, -S.t, S.y + .35, y - .02 - far * 1.2)) through++; } else if (S.roof) { got = 1; steps++; W.gather(S.x, S.y, -S.t, 2); const f = W.floor(S.x, -S.t, S.y - 1.2, S.y + .9); if (!f || Math.abs(f.y - S.y) > .45) inside++; } else end = 'snow';
      frame(S, 1 / fps); }
    landed += got; assert.ok(end, `${n}: still on it after a minute`); }
  assert.ok(landed > 14, `landed ${landed} times of 36, the rest shot past it`); assert.ok(through <= 1, `went through it ${through} times`); assert.ok(inside < steps * .02, `off its surface for ${inside} of ${steps} steps`);
});

test('what turns takes you with it, and a boost or a jump gets you off', async () => {
  const w = await world(), { D, W, Ride, frame, at, first } = w, [o] = first('fair'), [mx, mz] = (await load('fair.js')).MERRY, c = Math.cos(o.turn), s = Math.sin(o.turn), S = new Ride(o.t); at(20); S.solid = W; const place = (x, z) => { S.x = o.x + (x * c + z * s) * o.s; S.t = o.t - (z * c - x * s) * o.s; }; place(mx + 7, mz + 3); S.y = o.y + 3.6 * o.s; for (let i = 0; i < 3; i++) frame(S); Object.assign(S, { v: 1, vy: -3, air: .3 });
  for (let i = 0; i < 60 && !S.roof; i++) { S.step(1 / 60, { ...I, d: 1 }); frame(S); } assert.ok(S.roof?.it.o.mesh === D.fairs.merry, 'on the carousel'); for (let i = 0; i < 30; i++) { S.step(1 / 60, { ...I, d: 1 }); frame(S); }
  const x = S.x, t = S.t; let far = 0; for (let i = 0; i < 60; i++) { S.step(1 / 60, { ...I, d: 1 }); frame(S); far = Math.max(far, Math.hypot(S.x - x, S.t - t)); } assert.ok(S.v < .1 && far > 1.5, `stood still on it for a second and went ${far.toFixed(1)} m round`);
  S.step(1 / 60, { ...I, pop: 1 }); assert.ok(S.air && !S.roof && S.vy > 3, 'up and off');
});

test('the water in the pool is something to skim, and over the end of it you fall, and are back on the run', async () => {
  const w = await world(), { P, W, Ride, frame, first } = w, [o] = first('water park'), S = new Ride(o.t), did = []; S.solid = W; S.x = o.x; S.t = o.t - 60; S.y = o.y + 6; for (let i = 0; i < 3; i++) frame(S); Object.assign(S, { v: 24, vy: -4, air: .4, th: 0, dir: 0 }); S.bail = S.y; S.on = (e, q) => did.push(e === 'deck' && q ? 'water' : e); let wet = 0;
  for (let i = 0; i < 60 * 50 && !did.includes('exit'); i++) { S.step(1 / 60, { ...I }, { clock: i / 60 }); if (S.roof?.it.o.wet) { wet++; assert.ok(Math.abs(S.y - o.y) < .3 || S.y < o.y - 20, 'on top of it'); } if (!S.dream) frame(S); }
  assert.ok(did.includes('water') && wet > 180, `${wet / 60} s on the water`); assert.ok(did.includes('fall') && did.includes('exit'), did.join()); assert.ok(Math.abs(S.x - P.centre(S.t)) < 15, 'over the run again');
});

test('nothing about an ordinary ride has changed, and a trick on to something counts once', async () => {
  const w = await world(), { P, W, Ride, rng, frame, first } = w;
  for (const n of [0, 1, 2]) { const go = solid => { const r = rng(n + 40), S = new Ride(200 + n * 1900); S.solid = solid; let s = 0, j = 0; const l = []; for (let i = 0; i < 60 * 25; i++) { if (i % 50 === 0) s = r.range(-.5, .5); if (i % 140 === 0) j = 1; const pop = i % 140 === 30 ? 1 : 0; if (pop) j = 0; S.step(1 / 60, { ...I, axis: s, jump: j, pop }, { clock: i / 60 }); if (solid && i % 4 === 0) frame(S, 1 / 15); l.push(S.x, S.y, S.t, S.v, S.score); } return l; }; assert.deepEqual(go(W), go(null)); }
  const [o] = first('water park'), S = new Ride(o.t); S.solid = W; S.x = o.x; S.t = o.t - 60; S.y = o.y + 9; for (let i = 0; i < 3; i++) frame(S); Object.assign(S, { v: 20, vy: 2, air: .5, th: 0, dir: 0, spin: Math.PI, spinV: 0 }); S.bail = S.y; const l = []; S.on = (e, q) => { if (e === 'land' && q.trick) l.push(q.words.join(' ')); }; for (let i = 0; i < 200; i++) { S.step(1 / 60, { ...I }); frame(S); } assert.equal(l.length, 1); assert.match(l[0], /180.*over the side/); assert.ok(S.roof, 'and rides on');
});

test('the camera stays out of what you have landed on', async () => {
  const w = await world(), { W, Ride, rng, frame, at, first } = w, { behind } = await load('follow.js'), r = rng(12); let n = 0, in_ = 0; for (const kind of ['fair', 'windmill']) { const [o] = first(kind); for (let q = 0; q < 8; q++) { const S = new Ride(o.t), A = {}; S.solid = W; at(q * 9); if (!over(w, S, o, r, SIZE[kind])) continue; Object.assign(S, { v: 15, vy: -5, air: .5 }); S.bail = S.y; S.th = S.dir = r.range(-1, 1);
    for (let i = 0; i < 200 && !S.dream; i++) { S.step(1 / 60, { ...I }); frame(S); if (!S.roof) continue; const b = behind(S, null, S.x - Math.sin(S.dir) * 4.5, S.t - Math.cos(S.dir) * 4.5, S.y + 3.6, { solid: W }, A, 1 / 60); n++; W.around(b.x, b.y, -b.t, 1); if (W.few.length && W.hit(b.x, b.y, -b.t, .12)) in_++; } } } assert.ok(n > 150, `${n} looks`); assert.ok(in_ < n * .06, `in something ${in_} times of ${n}`);
});
