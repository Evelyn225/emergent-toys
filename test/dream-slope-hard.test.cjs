const test = require('node:test');
const assert = require('node:assert/strict');

// Only snow takes a track. bareness says how little of it there is, and the ground's shader does the same sums
async function hill() {
  const P = await import('../dream-slope/path.js');
  const { U, terrainMaterial } = await import('../dream-slope/shaders.js');
  const { buildNoise } = await import('../dream-slope/textures.js');
  const { bareness } = await import('../dream-slope/terrain.js');
  U.uNoise.value ??= buildNoise();
  return { P, bareness, terrainMaterial };
}

test('the floor of the mall takes no track where it is swept clean, and still does where snow has blown in', async () => {
  const { P, bareness } = await hill(), start = P.plazaStart();
  const share = (q0, q1, a, b) => { let n = 0, hard = 0; for (let q = q0; q < q1; q += 3) for (let u = a; u <= b; u++) { n++; if (bareness(P.centre(start + q) + P.MALL_X + u, start + q) > .6) hard++; } return hard / n; };
  assert.ok(share(60, 440, 7, 13) > .6, 'tiles between the glass and the shops');
  assert.ok(share(460, 570, -14, 14) > .6, 'the car park');
  assert.ok(share(0, 8, -20, 20) < .1, 'snow in the doorway');
  assert.ok(share(690, 760, -20, 20) === 0, 'snow on the way out');
});

test('steep rock and the boards over the railway take no track, and the run always does', async () => {
  const { P, bareness } = await hill(); let steep = 0, hard = 0;
  for (let t = 300; t < 9000; t += 7) {
    if (!P.crossing(t, 3) && !P.kicker(t - 1) && !P.kicker(t + 1)) for (const u of [-2, 0, 2]) assert.ok(bareness(P.centre(t) + u, t) < .15, `snow on the run at ${t}`);
    for (let a = -40; a <= 40; a += 4) { const x = P.centre(t) + a; if (P.normal(x, t, .7)[1] < .4) { steep++; if (bareness(x, t) > .6) hard++; } }
  }
  assert.ok(steep > 100 && hard === steep, `${hard} of ${steep}`);
  let n = 1; while (!P.crossing(n * P.ZONE + P.OVER)) n++; const c = P.crossing(n * P.ZONE + P.OVER);
  assert.equal(bareness(P.centre(c.t) + 2, c.t + 1), 1); assert.ok(bareness(P.centre(c.t - 6), c.t - 6) < .15);
});

test('the ground is only bent where it gives', async () => {
  const { terrainMaterial } = await hill(), m = terrainMaterial(true);
  assert.match(m.vertexShader, /vD \*= gives\(rocky\(.*barren\(.*mallTiled\(/); assert.match(m.fragmentShader, /kn = known\(vP\.xz\) \* gives\(rk, bare, tile\)/);
});

test('the scarves down the middle of the yarn street are wool, and the snow beside them is snow', async () => {
  const { P, bareness } = await hill(); const { onScarf } = await import('../dream-slope/woolwork.js');
  let t = 0; while (!P.yarn(t)) t += 100; const n = P.yarn(t); let wool = 0, snow = 0;
  for (let q = 2; q < P.YARN - 2; q += 2) for (let d = -4; d <= 4; d += .5) { const on = onScarf(n, P.seed, d, q), b = bareness(P.centre(n.from + q) + d, n.from + q); if (on) { wool++; assert.equal(b, 1); } else { snow++; assert.ok(b < .15, `${q} ${d}`); } }
  assert.ok(wool > 300 && snow > 300, `${wool} ${snow}`);
});

test('a street with a floor: tracks where snow has blown in, none on the tile', async () => {
  const { P, bareness } = await hill(), A = await import('../dream-slope/annex.js'), { Scene } = await import('../dream-slope/three.module.min.js'), tide = await import('../dream-slope/tide.js'); new A.Annex(new Scene(), { tide });
  let s, t = 0; while ((s = P.streetAt(t += 100))?.kind !== 'tide') assert.ok(t < 4e5);
  const share = (a, b) => { let n = 0, sum = 0; for (let q = a; q < b; q += .7) for (let u = -6; u <= 6; u++) { n++; sum += bareness(P.centre(s.from + q) + u, s.from + q); } return sum / n; };
  assert.ok(share(1, 3) < .1); const in_ = share(40, 200); assert.ok(in_ > .2 && in_ < .95, String(in_));
});
