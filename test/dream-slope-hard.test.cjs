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
