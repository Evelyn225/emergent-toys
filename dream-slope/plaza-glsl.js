// What the shaders need to know about Paradise Plaza. shaders.js puts the first part into whatever can be in there (the snow, you, what you carry), and
// plaza-light.js into the building itself. uMall is the light in there, worked out beforehand (bake in plaza-light.js): colour, and how much sky there is

// uMallAt: where it starts, how high its floor is there, where its middle would be if the run were straight, and whether there is one near. uMallP: how the run bends
export const DRIFT = /* glsl */`uniform vec4 uMallAt; uniform vec3 uMallP;
vec3 inMall(vec3 P) { float a = uMallAt.x - P.z; return vec3(P.x - uMallAt.z - 48. * sin(uMallP.x + a * .0045) - 20. * sin(uMallP.y + a * .0127) - 5. * sin(uMallP.z + a * .031), P.y - uMallAt.y + .25 * a, a); }
// where the snow has blown in, and how thick: under the glass, along the shops, and at both ends
float mallDrift(vec3 q) { vec2 p = q.xz; float n = texture(uNoise, p / vec2(13., 29.)).r * .50 + texture(uNoise, p / 5.1).g * .28 + texture(uNoise, p / 1.27).r * .12, roof = smoothstep(440., 462., q.z), x = abs(q.x);
  float lane = exp(-x * x / 20.) * mix(.20, .04, roof) + smoothstep(14.5, 20., x) * mix(.34, .20, roof) + exp(-max(q.z, 0.) / 20.) * .5 + smoothstep(620., 668., q.z) * .6; return smoothstep(.49, .60, n + lane); }
// how much of the floor shows through it: none outside, 1 where it is swept clean
float mallTiled(vec3 P) { if (uMallAt.w <= 0.) return 0.; vec3 q = inMall(P); float w = step(-.5, q.z) * (1. - smoothstep(664., 690., q.z)) * step(abs(q.x), 22.) * step(q.y, 3.); return w > 0. ? w * (1. - mallDrift(q)) : 0.; }
`;
export const MALL = /* glsl */`
precision highp sampler3D; uniform sampler3D uMall;
${DRIFT}
float mallTop(vec3 q) { float over = 5.2 * max(0., 1. - abs(q.x) / 11.); return q.z < 224.3 ? 20.1 + over : q.z < 448.4 ? 41.1 + over : q.z < 480.3 ? 15.6 : q.z < 575.7 ? 11.6 : 19.7; } // the roof, and everything over it is out of doors
float mallIn(vec3 q) { return uMallAt.w * smoothstep(-4., 1.5, q.z) * (1. - smoothstep(658., 680., q.z)) * smoothstep(22.3, 22.1, abs(q.x)) * smoothstep(-6., -4., q.y) * smoothstep(.9, .3, q.y - mallTop(q)); }
vec4 mallAir(vec3 q) { vec4 c = texture(uMall, vec3(q.x / 48. + .5, sqrt(clamp(q.y / 45., 0., 1.)), (q.z + 8.) / 784.)); return vec4(c.rgb * c.rgb * 5., c.a * c.a); }
float paneId(vec2 c) { ivec2 i = ivec2(c) + 64; uint n = uint(i.x) * 374761393u + uint(i.y) * 668265263u; n = (n ^ uint(int(n) >> 13)) * 1274126177u; return float((n ^ uint(int(n) >> 16)) & 65535u) / 65535.; }
vec3 tintOf(vec2 c) { float k = mod(c.x + abs(mod(c.y, 8.) - 4.), 4.); return k < 1. ? vec3(1.25, .34, .58) : k < 2. ? vec3(.30, .98, 1.05) : k < 3. ? vec3(1.22, .74, .34) : vec3(.62, .46, 1.30); }
vec3 paneOf(vec2 p, float soft) { // what the roof lets through at p, across and along. soft: how far it has come since
  vec2 t = p / vec2(2.75, 2.6666667), c = floor(t), f = abs(fract(t) - .5); float id = paneId(c), e = .012 + soft; vec3 k = id < .15 ? vec3(1.45, 1.40, 1.30) : id > .80 ? vec3(.10, .12, .16) : tintOf(c) * .95;
  return k * smoothstep(.5, .5 - e - .03, f.x) * smoothstep(.5, .5 - e - .03, f.y) * smoothstep(11.1, 10.9, abs(p.x)); }
vec3 mallSun(vec3 P, vec3 q) { // the sun in there has come through the coloured glass
  if (q.z > 446.) return vec3(1.); float high = q.z < 222. ? 23. : 44., k = (high - q.y) / max(uSun.y - .25 * uSun.z, .12); if (k <= 0.) return vec3(1.); vec3 r = inMall(P + uSun * k); return r.z < 0. ? vec3(1.) : paneOf(r.xz, .05); }
vec3 mallLight(vec3 q, vec3 N, float soft) { vec4 a = mallAir(q + N * .4), b = mallAir(q + N * 2.4); float up = N.y * .5 + .5; return (b.rgb * mix(.95, .6, soft) + a.rgb * mix(.25, .5, soft)) * mix(.9, 1.15, uNight) + uSkyCol * (mix(a.a, b.a, .6) * (.35 + .65 * up) * 1.1 + .045) + vec3(.020, .018, .025); }
vec3 mallLit(vec3 P, vec3 q, vec3 alb, vec3 N, vec3 V, float ao, float gloss, float sh) {
  vec3 c = alb * mallLight(q, N, 0.) * ao; float nl = max(dot(N, uSun), 0.); vec3 s = vec3(0.); if (sh * nl > .001) { s = uSunCol * sh * mallSun(P, q) * mix(1.15, 1.9, uNight); c += alb * s * nl; }
  if (gloss > .02) { vec3 R = reflect(-V, N); float fr = .04 + .96 * pow(1. - facing(N, V), 5.); vec4 a = mallAir(q + R * 3.), b = mallAir(q + R * 9.); vec3 e = a.rgb * .6 + b.rgb * .9 + uSkyCol * b.a * .9; c += e * gloss * (fr * 1.5 + .05) * ao; c += s * pow(facing(N, unit(uSun + V, N)), mix(8., 160., gloss)) * gloss; }
  return c; }
vec3 mallSnow(vec3 P, vec3 q, vec3 N, vec3 V, vec3 alb, float ao, float sh) {
  vec3 E = mallLight(q, N, .5), s = vec3(0.); float w = max((dot(N, uSun) + .35) / 1.35, 0.); if (sh > .01) s = uSunCol * sh * mallSun(P, q) * mix(1.1, 1.9, uNight) * w; vec3 c = alb * (E * ao + s);
  float far = length(P - cameraPosition); if (far < 40.) { float g = fract(texture(uNoise, (P.xz + P.y * .37) * .45).a * 7.3 + dot(V, vec3(23., 11., 19.))); c += (E + s * .5) * smoothstep(.986, 1., g) * 1.1 * smoothstep(40., 8., far); } return c; }
// the air in there: dust, and every colour that hangs in it between here and there
vec3 mallMist(vec3 c, vec3 P, out float all) { all = 0.; if (uMallAt.w <= 0.) return c; vec3 e = inMall(cameraPosition), q = inMall(P); all = mallIn(e) * mallIn(vec3(q.x, clamp(q.y, 0., 44.), q.z)); if (all <= 0.) return c; float d = distance(P, cameraPosition);
  vec4 s = mallAir(mix(e, q, .18)) + mallAir(mix(e, q, .45)) + mallAir(mix(e, q, .78)); return mix(c, s.rgb * .115 + uSkyCol * s.a * .075 + vec3(.006, .004, .010), (1. - exp(-pow(d / 185., 1.15))) * all); }
float mh1(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.55); }
// what is under the snow. p: across and along. Terrazzo, squares where they used to eat, painted concrete where they parked, and small blue tiles by the fish
vec3 mallTile(vec2 p, float px, out float gloss, out float dent) {
  vec4 big = texture(uNoise, p / 19.), sm = texture(uNoise, p / 3.7), chip = texture(uNoise, p * 1.35); float seen = 1. - smoothstep(.02, .30, px), fine = 1. - smoothstep(.004, .06, px); vec3 a; dent = 0.; float x = abs(p.x);
  if (p.y > 448. && p.y < 576.) { a = vec3(.20, .195, .20) * (.7 + .6 * big.r) * (.85 + .3 * sm.g); float l = fract(p.y / 3.2), line = smoothstep(.06 + px, .03, abs(l - .5) * 3.2) * step(11.5, x) * step(x, 17.5), mid = smoothstep(.10 + px, .06, abs(x - 7.)) * step(.35, fract(p.y / 5.)); a = mix(a, vec3(.62, .58, .46), line * .6 * smoothstep(.35, .55, sm.b + .1)); a = mix(a, vec3(.72, .46, .10), mid * .65 * smoothstep(.3, .5, sm.r + .1)); float oil = smoothstep(.58, .72, sm.r * .5 + big.g * .55); a *= 1. - .6 * oil; gloss = .16 + .5 * oil + .25 * smoothstep(.5, .7, big.b); return a; }
  bool sea = p.y >= 576. && p.y < 690., food = p.y > 62. && p.y < 156.; float z = sea ? .42 : 1.3333; vec2 t = p / z, id = floor(t), f = abs(fract(t) - .5); float r = mh1(id);
  if (sea) { a = mix(vec3(.10, .34, .40), vec3(.22, .56, .58), r); a = mix(a, vec3(.78, .86, .80), step(.93, r)); a = mix(a, vec3(.60, .22, .36), step(abs(x - 2.1 - .9 * sin(p.y * .32)), .42)); }
  else { a = mix(vec3(.60, .565, .51), vec3(.70, .665, .60), r); if (food) a = mix(a, mod(id.x + id.y, 2.) < .5 ? vec3(.62, .22, .32) : vec3(.74, .70, .63), .92); vec2 d = vec2(x - 10.6667, mod(p.y, 5.3333) - 2.6667); float band = step(abs(d.x), 1.3333), dia = abs(d.x) + abs(d.y); if (!food) { a = mix(a, vec3(.10, .30, .32), band); a = mix(a, dia < .62 ? vec3(.80, .62, .30) : vec3(.60, .17, .30), band * step(dia, 1.2)); a = mix(a, vec3(.16, .13, .20), step(abs(x - 5.3333), .16) + step(abs(x - 14.1), .16)); } a = mix(a, a * mix(vec3(.40), vec3(1.55), step(.5, chip.g)), smoothstep(.57, .66, chip.r) * .55 * fine); }
  float grout = smoothstep(.5 - .012 / z - px / z * .7, .5 - .004 / z, max(f.x, f.y)) * seen, crack = smoothstep(.012, .002, abs(sm.g - .5) - .002) * step(.52, big.g) * seen; a *= (1. - .55 * grout) * (1. - .75 * crack); dent = -grout * .002 - crack * .004 + (r - .5) * .0016;
  float gone = step(.965, mh1(id + 7.)) * (sea ? 0. : 1.); a = mix(a, vec3(.23, .20, .18) * (.7 + .6 * chip.b), gone * seen); float dirt = smoothstep(.40, .72, big.r * .6 + sm.b * .45); a *= mix(1., .55, dirt); gloss = (.72 - .5 * dirt) * (1. - gone) * (1. - .6 * grout); return a; }
`;

// the floor of it, in the shader for the snow. c is the snow as it would be
export const FLOOR = /* glsl */`
  if (tile > 0.) { { vec3 q = inMall(vP); float cover = 1. - tile, cut = smoothstep(.004, .03, -dm); cover *= 1. - .85 * cut * smoothstep(3., 6., abs(q.x));
    if (cover < .995) { float px = max(fwidth(q.x), fwidth(q.z) * .35), gl, dent; vec3 t = mallTile(q.xz, px, gl, dent); vec3 T = unit(vec3(b.r - .5, 12. + 20. * (1. - near), b.g - .5), G); T = unit(T + vec3(G.x, 0., G.z), G); t = mix(t, vec3(.55, .60, .66), .28 * smoothstep(0., .9, cover)); c = mix(mallLit(vP, q, t, T, V, mix(.72, 1., smoothstep(.5, .0, cover)), gl, sh), c, cover); } } }
`;
