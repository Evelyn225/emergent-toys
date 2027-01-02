// Dream Slope: the shapes of the snow itself. Long banked bends, half pipes, swells, steps, lines of jumps and rails, and the wide fields.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), { pathToFileURL } = require('url');
const load = f => import(pathToFileURL(path.join(__dirname, '..', 'dream-slope', f)).href), idle = { l: 0, r: 0, u: 0, d: 0, jump: 0, pop: 0, axis: 0, boost: 0 }, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const all = async () => ({ P: await load('path.js'), F: await load('forms.js'), ...await load('ride.js') });
const some = (P, F, kind, n, seeds = [1, 2, 3, 4, 5]) => { const l = []; for (const seed of seeds) { P.reseed(seed); for (let z = 0; z < 30 && l.length < n * (seeds.indexOf(seed) + 1); z++) for (const f of F.formsOf(z)) if (f.kind === kind) l.push([seed, f]); } assert.ok(l.length >= n, `only ${l.length} of ${kind}`); return l; };
// one ride through one of them. hands(S) says what the rider does. Gives back what happened
const ride = ({ P, Ride }, f, v, hands, before = 20) => { const S = new Ride(f.from - before), ev = []; S.v = v; S.assist = false; S.vy = v * Math.tan(P.grade(S.x, S.t, S.dir)); S.on = (e, o) => ev.push([e, S.t - f.from, o]); let c = 0, out = 0, top = 0; while (S.t < f.to && c < 90) { S.step(1 / 60, { ...idle, ...hands(S) }, {}); c += 1 / 60; out = Math.max(out, Math.abs(S.x - P.centre(S.t))); top = Math.max(top, S.v); } return { S, ev, c, out, top }; };
const towards = (P, S, off = 0) => { const d = S.v * .55; return clamp((Math.atan((P.centre(S.t + d) + off - S.x) / d) - S.th) * 4, -1, 1); };

test('they are all there, each about as often as it should be, and none of them is where anything else is', async () => {
  const { P, F } = await all(); const n = {}, km = 5 * 60 * P.ZONE / 1000; for (const seed of [1, 2, 3, 4, 5]) { P.reseed(seed); for (let z = 0; z < 60; z++) { let was = -1; for (const f of F.formsOf(z)) { n[f.kind] = (n[f.kind] || 0) + 1; assert.ok(f.from >= was && f.long >= F.FORMS[f.kind].least - 20 && f.to <= (z + 1) * P.ZONE); was = f.to;
    for (let t = f.from; t <= f.to; t += 8) { const q = P.nave(t); assert.ok(!(q && t > q.from && t < q.to) && !P.streetAt(t) && !P.tram(t) && !P.crossing(t) && !P.plazaAt(t), `${seed}: a ${f.kind} at ${t | 0} is in something`); } } assert.ok(F.formsOf(z).filter(f => f.kind === 'field').length < 2); } }
  for (const [k, least, most] of [['sweep', 4, 14], ['pipe', 3, 12], ['swell', 5, 22], ['steps', 9, 40], ['line', 4, 16], ['field', 7, 16]]) { const e = km / n[k]; assert.ok(e > least && e < most, `a ${k} every ${e.toFixed(1)} km`); }
});

test('hands off or steering, you come out of the far end of every one of them, still moving and not far off the run', async () => {
  const A = await all(), { P, F } = A; for (const kind of Object.keys(F.FORMS)) for (const [seed, f] of some(P, F, kind, 3)) { P.reseed(seed); for (const v of [14, 32]) for (const [name, h] of [['hands off', () => ({})], ['steering', S => ({ axis: towards(P, S) })]]) { const r = ride(A, f, v, h); assert.ok(r.S.t >= f.to, `${seed} ${kind} at ${f.from | 0}, ${name} at ${v}: stuck`); assert.ok(f.long / r.c > 9, `${kind}, ${name} at ${v}: ${(f.long / r.c).toFixed(1)} m/s`); if (name === 'steering') assert.ok(r.out < 26, `${seed} ${kind} at ${f.from | 0}: ${r.out.toFixed()} m out`); } }
});

test('a bend banked up on the outside takes you round with your hands off', async () => {
  const A = await all(), { P, F } = A; let n = 0, round = 0; for (const [seed, f] of some(P, F, 'sweep', 6)) { P.reseed(seed); n++; let most = 0, least = 9; for (let t = f.from + 30; t < f.to - 30; t += 3) { const a = P.heading(t); most = Math.max(most, a); least = Math.min(least, a); }
    assert.ok(most - least > .5, `it turns ${(most - least).toFixed(2)}`); const r = ride(A, f, 26, () => ({})); if (r.out < 24) round++; }
  assert.ok(round / n > .8, `round ${round} of ${n}`); // now and then a lip at the change from one bend to the next throws you over the top of it
});

test('off the lip of a half pipe you land back on the same wall', async () => {
  const A = await all(), { P, F } = A; let up = 0, back = 0, high = 0; for (const [seed, f] of some(P, F, 'pipe', 4)) { P.reseed(seed); let way = 1, off = 0, top = 0;
    const r = ride(A, f, 27, S => { const d = S.x - P.centre(S.t); if (S.air) { if (!off && S.vert) { off = Math.sign(d); top = 0; } top = Math.max(top, S.y - P.height(S.x, S.t)); return {}; } if (off) { up++; if (d * off > 0) back++; high = Math.max(high, top); off = 0; } if (d * way > 12) way *= -1; return { axis: clamp((P.heading(S.t) + way * .8 - S.th) * 3, -1, 1) }; }); assert.ok(r.out < 34, `${r.out.toFixed()} m out`); }
  assert.ok(up >= 8, `${up} times off it`); assert.ok(back / up > .9, `${back} of ${up}`); assert.ok(high < 9, `${high.toFixed(1)} m up`);
});

test('keep your speed down a line and the jump puts you on the rail, and the rail on to the next jump', async () => {
  const A = await all(), { P, F } = A; let n = 0, rail = 0, jump = 0; for (const [seed, f] of some(P, F, 'line', 4)) { P.reseed(seed); for (const v of [24, 30]) { const r = ride(A, f, v, S => S.air || S.grind ? {} : { axis: towards(P, S, 1.1 * f.sg) }); n++; if (r.ev.some(([e, q]) => e === 'grind' && q > 100 && q < 180)) rail++; if (r.ev.some(([e, q]) => e === 'leave' && q > 225 && q < 245)) jump++; } }
  assert.ok(rail / n > .6, `on the rail ${rail} of ${n}`); assert.ok(jump / n > .6, `off the next one ${jump} of ${n}`);
});

test('a field is wide, steep to get into and almost flat after, with nothing in it but one thing on its own', async () => {
  const { P, F } = await all(), { Terrain } = await load('terrain.js'); for (const [seed, f] of some(P, F, 'field', 4)) { P.reseed(seed); const y = q => P.height(P.centre(f.from + q), f.from + q), s = (a, b) => (y(a) - y(b)) / (b - a);
    assert.ok(s(F.BROW + 10, F.BROW + F.STEEP * .7) > s(f.long * .5, f.long * .9) + .1, 'steep first'); const T = { extra: null }; let n = 0; for (let k = Math.ceil((f.from + 220) / 48); k < Math.floor((f.to - 130) / 48); k++) for (const o of Terrain.prototype.settle.call(T, k)) if (o.t > f.from + 210 && o.t < f.to - 120 && Math.abs(o.x - P.centre(o.t)) < 80) n++; assert.ok(n <= 4, `${n} things out in it`); }
});

test('the lips the wind leaves are beside the middle, one at a time, and lift you without throwing you', async () => {
  const A = await all(), { P, F } = A; let n = 0, lifted = 0; for (const seed of [1, 2, 3]) { P.reseed(seed); let was = -99; for (let t = 300; t < 30000; t += 92) { const o = F.lipAt(t); if (!o || o.t === was) continue; assert.ok(o.t - was > 60 && Math.abs(o.off) < 8); was = o.t; n++; if (n % 3) continue;
    const S = new A.Ride(o.t - 30); S.x = P.centre(S.t) + o.off; S.y = P.height(S.x, S.t); S.v = 24; S.assist = false; S.vy = 24 * Math.tan(P.grade(S.x, S.t, S.dir)); let high = 0; for (let i = 0; i < 150; i++) { S.step(1 / 60, { ...idle, axis: S.t < o.t ? towards(P, S, o.off) : 0 }, {}); if (S.t > o.t - 2) high = Math.max(high, S.y - P.height(S.x, S.t)); } if (high > .8) lifted++; assert.ok(high < 9, `${seed}: ${high.toFixed(1)} m up at ${o.t | 0}`); } }
  assert.ok(n > 90 && n < 260, `${n} in 89 km`); assert.ok(lifted > n / 3 * .7, `${lifted} of ${n / 3 | 0}`);
});

test('spin off a jump that has a rail after it and you still come down on the rail', async () => {
  const A = await all(), { P } = A; let n = 0, on = 0; for (const seed of [1, 2, 3]) { P.reseed(seed); for (let k = 2; k < 150; k++) { const o = P.next(k); if (!o || Math.abs((P.rail(o.c + 70)?.from ?? 0) - o.c - 50) > .1) continue; for (const spin of [1, -1]) for (const pop of [0, 1]) { const r = ride(A, { from: o.c, to: o.c + 120 }, 27, S => { const q = S.t - o.c; if (S.air || S.grind) return { axis: S.air > .1 && S.air < .45 ? spin : 0 }; return { axis: towards(P, S, o.off), jump: pop && q > -18 && q < -1.3 ? 1 : 0, pop: pop && q >= -1.3 && q < 2 ? 1 : 0 }; }, 70); n++; if (r.ev.some(([e, q]) => e === 'grind' && q > 40)) on++; } } }
  assert.ok(n > 20, `${n}`); assert.ok(on / n > .85, `${on} of ${n}`);
});

test('one stretch of the mountain goes over into the next without a step in the snow', async () => {
  const { P } = await all(); for (const seed of [1, 2, 3, 4, 5, 6]) { P.reseed(seed); for (let z = 1; z < 14; z++) for (const d of [-90, -60, -30, 0, 30, 60, 90]) { const t = z * P.ZONE, step = P.height(P.centre(t + .01) + d, t + .01) - P.height(P.centre(t - .01) + d, t - .01); assert.ok(Math.abs(step) < .3, `${seed}: ${step.toFixed(1)} m at ${t}, ${d} out`); } }
});
