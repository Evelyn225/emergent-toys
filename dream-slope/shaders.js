// One lighting model for everything: a sun with three shadow cascades, sky light, and air that thickens with distance.
import * as THREE from './three.module.min.js';

export const U = { // shared by every material
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(.64, .60, -.06).normalize() }, uSunCol: { value: new THREE.Color() }, uSkyCol: { value: new THREE.Color() }, uBounce: { value: new THREE.Color() },
  uFogA: { value: new THREE.Color() }, uFogB: { value: new THREE.Color() }, uFogD: { value: 1 / 2600 }, uNight: { value: 0 }, uSnowCol: { value: new THREE.Color(1, 1, 1) },
  uShadow0: { value: null }, uShadow1: { value: null }, uShadow2: { value: null }, uSM0: { value: new THREE.Matrix4() }, uSM1: { value: new THREE.Matrix4() }, uSM2: { value: new THREE.Matrix4() },
  uNoise: { value: null }, uFacade: { value: null }, uRelief: { value: null }, uClear: { value: 0 }, uGlow: { value: new THREE.Vector4() }, uPicA: { value: null }, uPicB: { value: null }, uSkyA: { value: null }, uSkyB: { value: null }, uSkyMix: { value: 0 }, uOff: { value: new THREE.Vector3() },
};

export const LIGHT = /* glsl */`
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform float uTime, uFogD, uNight, uSkyMix; uniform vec3 uSun, uSunCol, uSkyCol, uBounce, uFogA, uFogB, uSnowCol, uOff;
uniform sampler2DShadow uShadow0, uShadow1, uShadow2; uniform mat4 uSM0, uSM1, uSM2; uniform sampler2D uNoise, uSkyA, uSkyB;
#define TAU 6.2831853
// a dot product can land a hair over 1 and a flat triangle has no direction; either one turns into a white blot on a real graphics card
vec3 unit(vec3 v, vec3 e) { float d = dot(v, v); return d > 1e-12 && d < 1e12 ? v * inversesqrt(d) : e; }
float facing(vec3 a, vec3 b) { return clamp(dot(a, b), 0., 1.); }
vec3 sane(vec3 c) { return vec3(c.r >= 0. && c.r < 24. ? c.r : c.r >= 24. ? 24. : 0., c.g >= 0. && c.g < 24. ? c.g : c.g >= 24. ? 24. : 0., c.b >= 0. && c.b < 24. ? c.b : c.b >= 24. ? 24. : 0.); }
vec3 skyTex(vec3 d) { vec2 q = vec2(atan(d.x, -d.z) / TAU + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5); return min(sane(mix(textureLod(uSkyA, q, 0.).rgb, textureLod(uSkyB, q, 0.).rgb, uSkyMix)), vec3(2.6)); } // the sun itself, seen in a far window, is a single blinding pixel
float tap(sampler2DShadow s, vec3 p, float t) { float a = 0., r = fract(52.9829189 * fract(dot(gl_FragCoord.xy + floor(fract(uTime) * 60.) * 5.588, vec2(.06711056, .00583715)))) * TAU; vec2 e = vec2(cos(r), sin(r)) * t; /* a turning cross, averaged from frame to frame into a soft edge */ a += texture(s, vec3(p.xy + e * .55, p.z)) + texture(s, vec3(p.xy - e * 1.7, p.z)); e = vec2(-e.y, e.x); a += texture(s, vec3(p.xy + e * 1.15, p.z)) + texture(s, vec3(p.xy - e * 2.2, p.z)); return a * .25; }
float sunlight(vec3 P, vec3 N) {
  float k = 1. - max(dot(N, uSun), 0.);
  vec3 a = (uSM0 * vec4(P + N * (.03 + .07 * k), 1.)).xyz, b = (uSM1 * vec4(P + N * (.2 + .5 * k), 1.)).xyz, c = (uSM2 * vec4(P + N * (1. + 2.6 * k), 1.)).xyz;
  float s = 1.;
  if (all(lessThan(abs(c.xy - .5), vec2(.495))) && c.z < 1.) s = tap(uShadow2, c, 1. / 2048.);
  if (all(lessThan(abs(b.xy - .5), vec2(.49))) && b.z < 1.) s = tap(uShadow1, b, 1. / 2048.);
  vec2 e = abs(a.xy - .5); if (all(lessThan(e, vec2(.49))) && a.z < 1.) s = min(s, mix(tap(uShadow0, a, 1. / 2048.), 1., smoothstep(.4, .49, max(e.x, e.y))));
  return s;
}
// Air in two parts: a haze that takes the colour, then the contrast, out of things the further away they are, and a bright
// mist that everything below the run sinks into
vec3 air(vec3 c, vec3 P) {
  vec3 v = P - cameraPosition; float d = max(length(v), 1e-4), dy = v.y; v /= d;
  float high = clamp(1. - dy / 1700., .55, 1.35), f = 1. - exp(-pow(d * uFogD * high, 1.18)), g = facing(v, uSun);
  float a0 = 1.35, a1 = clamp((dy + 190.) / 140., -3.2, 6.), da = a1 - a0, deep = abs(da) < .01 ? exp(-a0) : (exp(-a0) - exp(-a1)) / da, m = 1. - exp(-d * deep * uFogD * 1.5);
  vec3 far = mix(uFogB, uFogA, smoothstep(-.30, .16, v.y)), near = mix(uFogB, far, .35) * .82; vec3 a = mix(near, far, smoothstep(.12, .75, f)); a += uSunCol * (pow(g, 6.) * .20 + pow(g, 40.) * .30);
  c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1. - .45 * f); c = mix(c, a, f * .965);
  return sane(mix(c, mix(uFogB, uFogA, .72) * 1.06 + uSunCol * pow(g, 8.) * .10, m * .9));
}
vec3 lit(vec3 alb, vec3 N, vec3 V, vec3 P, float ao, float gloss, float sh) {
  float nl = max(dot(N, uSun), 0.); vec3 h = unit(uSun + V, N);
  vec3 amb = mix(uBounce, uSkyCol, N.y * .5 + .5);
  vec3 c = alb * (uSunCol * nl * sh + amb * ao);
  float fr = pow(1. - facing(N, V), 5.);
  c += uSunCol * sh * nl * pow(facing(N, h), mix(8., 220., gloss)) * gloss * .9;
  c += uSkyCol * fr * (.05 + gloss * .4) * ao;
  return c;
}
vec3 snowLit(vec3 N, vec3 V, vec3 P, float ao, float sh, vec3 alb) { // light goes into snow and comes back out bluer
  float nl = dot(N, uSun), w = max((nl + .25) / 1.25, 0.);
  vec3 c = alb * (uSunCol * mix(max(nl, 0.), w, .55) * sh + mix(uBounce, uSkyCol, N.y * .5 + .5) * ao * 1.08);
  float far = length(P - cameraPosition);
  if (far < 70.) { // crystals facing the right way
    vec4 q = texture(uNoise, P.xz * .9), r = texture(uNoise, P.xz * .9 + V.xz * .13 + V.y * .07);
    c += uSunCol * sh * smoothstep(.965, 1., q.a) * smoothstep(.72, 1., r.a) * 1.5 * (1. - far / 70.);
  }
  return c;
}`;

const VIN = /* glsl */`
#ifdef USE_INSTANCING
#define IM instanceMatrix
#else
#define IM mat4(1.)
#endif
`;

export const cityMaterial = bake => new THREE.ShaderMaterial({
  uniforms: bake ? { ...U, uPass: { value: 0 }, uFace: { value: new THREE.Matrix3() } } : U, defines: bake ? { BAKE: 1 } : {}, side: THREE.DoubleSide,
  vertexShader: /* glsl */`${VIN}
attribute vec4 misc, tint; varying vec3 vP, vN; varying vec2 vUv; flat varying vec4 vM; varying vec4 vT; varying float vS;
void main() {
  mat4 m = modelMatrix * IM; vec4 w = m * vec4(position, 1.); vP = w.xyz; mat3 r = mat3(m); vS = length(r[0]); vN = r * normal.xyz; vUv = uv; vM = misc; vT = tint;
  vec3 q = floor((m[3].xyz) / 80. + .5); vM.y = mod(misc.y + q.x * 37. + q.z * 91. + q.y * 53., 256.);
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
  fragmentShader: /* glsl */`${LIGHT}
uniform sampler2DArray uFacade, uRelief, uPicA, uPicB; uniform float uPass; uniform mat3 uFace; varying vec3 vP, vN; varying vec2 vUv; flat varying vec4 vM; varying vec4 vT; varying float vS;
float h1(vec3 p) { return fract(sin(dot(p, vec3(12.98, 78.23, 37.72))) * 43758.55); }
void main() {
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist;
  vec3 N = unit(vN, vec3(0., 1., 0.)); float layer = floor(vM.x + .5);
  if (layer > 26.5 && layer < 63.5) { // glass tube on a dark board. Each has its own moment at dusk, and one or two in ten can't hold it
    vec3 g = texture(uFacade, vec3(vUv, layer)).rgb; float id = h1(vec3(vM.y, layer, 7.)), on = smoothstep(id * .75 + .03, id * .75 + .09, uNight), bad = step(.86, fract(id * 31.)), beat = floor(uTime * 11.); on *= mix(1., step(.30, fract(sin(beat * 12.9 + id * 311.) * 4375.5)) * step(.22, fract(sin(floor(uTime * .7) * 7.7 + id * 97.) * 917.3)) * .9 + .1, bad);
    vec3 e = vT.rgb * g.g * 2.2 + mix(vT.rgb, vec3(1.), .62) * g.r * g.r * 1.5;
#ifdef BAKE
    gl_FragColor = uPass < .5 ? vec4(sqrt(clamp(e * 1.1 + .02, 0., 1.)), clamp(max(e.r, max(e.g, e.b)) * 1.4, 0., 1.)) : vec4(.5, .5, 1., 0.); return;
#else
    vec3 c = lit(vec3(.035, .038, .05) + g.r * .16, N, V, vP, 1., .3, sunlight(vP, N)); gl_FragColor = vec4(air(c + e * on * 2.6, vP) , 1.); return;
#endif
  }
#ifndef BAKE
  if (layer > 63.5) {
    float calm = smoothstep(350., 2000., dist); vec4 a = texture(uPicA, vec3(vUv, layer - 64.), -.25 + 1.6 * calm), b = texture(uPicB, vec3(vUv, layer - 64.), -.25 + 1.6 * calm); a.rgb = mix(a.rgb, textureLod(uPicA, vec3(vUv, layer - 64.), 6.).rgb, .62 * calm); /* far off a street is one colour with a few lights in it, not a hundred windows */ vec3 px = dFdx(vP), py = dFdy(vP); vec2 qx = dFdx(vUv), qy = dFdy(vUv); vec3 T = unit(px * qy.y - py * qx.y, vec3(0.)), B = unit(py * qx.x - px * qy.x, vec3(0.)); float sg = sign(qx.x * qy.y - qx.y * qy.x); vec2 m = b.xy * 2. - 1.;
    vec3 M = unit((T * m.x + B * m.y) * sg + N * sqrt(max(1. - dot(m, m), .05)), N), al = a.rgb * a.rgb * 1.32; M = unit(mix(M, N, .7 * calm), N); float ao = mix(b.z * (.6 + .4 * b.z), .82, .6 * calm), s = sunlight(vP, N);
    vec3 c = mix(lit(al * (1. - a.a), M, V, vP, ao, .05, s), snowLit(M, V, vP, ao, s, uSnowCol * .9), b.w) + al * a.a * mix(.45, 3.4, smoothstep(.0, .22, uNight * 1.12 - .85 * texture(uNoise, vec2(vP.x + vP.z, vP.y * 2.) / 720.).a)); /* street by street */
    gl_FragColor = vec4(air(c, vP), 1.); return;
  }
#endif
  float near = 1. - smoothstep(120., 420., dist / vS); vec4 t = texture(uFacade, vec3(vUv, layer), -.55 * near), rl = texture(uRelief, vec3(vUv, layer));
  float sign_ = step(12.5, layer) * step(layer, 13.5), stain = step(23.5, layer); float wash_ = floor(vM.w + .5); vec3 spill = vec3(0.); if (wash_ > 1.5 && wash_ < 7.5) { spill = wash_ < 2.5 ? vec3(1., .10, .36) : wash_ < 3.5 ? vec3(.06, .78, 1.) : wash_ < 4.5 ? vec3(1., .50, .08) : wash_ < 5.5 ? vec3(1., .07, .05) : wash_ < 6.5 ? vec3(.12, 1., .46) : vec3(.58, .22, 1.); spill *= exp(-abs(vUv.x * 12. - 2.2) / 3.4) * smoothstep(-.1, .4, vUv.y) * smoothstep(.25, .8, uNight); }
  vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv); // tangent frame from the screen
  vec3 T = dx * uy.y - dy * ux.y, B = dy * ux.x - dx * uy.x; float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  vec2 rn = (rl.xy * 2. - 1.) * near * 1.3; float det = sign(ux.x * uy.y - ux.y * uy.x);
  vec3 G = N; N = unit(N + (T * rn.x + B * rn.y) * inv * det, N);
  float hs = h1(vec3(vM.y, layer, 3.)); vec3 wash = mix(vec3(1.), mix(vec3(1.18, .92, .62), hs > .5 ? vec3(.68, .90, 1.10) : vec3(1.16, .70, .58), fract(hs * 7.)), .8 * fract(hs * 13.)) * (.72 + .36 * fract(hs * 29.));
  vec3 alb = t.rgb * mix(vT.rgb * mix(wash, vec3(1.), sign_), vec3(1.), t.a * .9); float pale = step(13.5, layer) * step(layer, 18.5); float tiles = step(18.5, layer) * step(layer, 20.5); alb = mix(mix(alb, alb * alb * 1.3, .30 - .2 * tiles), t.rgb * mix(vT.rgb, vec3(1.), t.a) * 1.35, pale);
  vec2 fw = fwidth(vUv * 4.); float tiny = smoothstep(.35, 1.1, max(fw.x, fw.y));
  vec4 n = texture(uNoise, (abs(G.y) > .6 ? vP.xz : vec2(vP.x + vP.z, vP.y * .35)) / 45. / vS), n2 = texture(uNoise, (vP.xz + vP.y) / 7.2 / vS);
  float ao = vT.a * mix(1., rl.z, near);
  alb *= mix(1., .55 + .75 * n.r, .75) * mix(vec3(1.), vec3(.86, .9, .8), smoothstep(.5, .75, n.g) * (1. - vT.a));
  float glass = t.a * (1. - sign_);
  vec3 c;
#ifdef BAKE
  float sh = 1.;
#else
  float sh = sunlight(vP, G);
#endif
  float set = vM.z / 255., cover = set * 1.1 + (n2.r - .5) * .95 + (n2.g - .5) * .45 + (rl.w - .5) * .12 * near - .27 - .24 * tiles + (n.r - .5) * .4, snow = smoothstep(.44, .54, cover); // it lies where that town's own gravity says
  snow = max(snow, smoothstep(.5, .72, G.y * .8 + (n2.g - .5) * .5) * step(set, .001) * .8); snow *= (1. - sign_) * (1. - .62 * tiny);
  alb *= 1. - .5 * smoothstep(.26, .44, cover) * (1. - snow) * step(.01, set); // meltwater, and the shadow under the edge
#ifdef BAKE
  { vec2 cell = floor(vUv * 4.); float q = h1(vec3(cell, vM.y)), on = max(step(fract(q * 17.3), mix(.10, .46, uNight)), stain) * glass * (1. - snow), em = max(max(on * .75, sign_ * .8), vM.w / 255. * t.a * .7);
    vec3 lamp = q < .5 ? vec3(1., .67, .3) : q < .78 ? vec3(1., .86, .62) : q < .93 ? vec3(.62, .9, 1.) : vec3(1., .5, .72); vec3 col = mix(mix(alb, vec3(.05, .08, .13), glass), uSnowCol * .92, snow); lamp = mix(lamp, t.rgb, stain); if (wash_ > 1.5 && wash_ < 7.5) { col += spill * (alb + .05) * .5 * (1. - on); em = max(em, .30 * max(spill.r, max(spill.g, spill.b)) * (1. - on)); } em *= 1. - stain * mix(.6, 0., uNight); col = mix(col, sign_ > .5 ? t.rgb : lamp, on > .5 || sign_ > .5 ? 1. : 0.); vec3 n0 = transpose(uFace) * normalize(mix(N, G, snow * .7));
    gl_FragColor = uPass < .5 ? vec4(sqrt(clamp(col, 0., 1.)), em) : vec4(n0.xy * .5 + .5, ao, snow); return; }
#endif
  if (glass > .02 && snow < .9) {
    vec3 R = reflect(-V, normalize(mix(G, N, .3))); vec2 cell = floor(vUv * 4.); float q = h1(vec3(cell, vM.y));
    c = mix(lit(alb, N, V, vP, ao, .12, sh), alb * .5 * uSkyCol + skyTex(R) * (.1 + .75 * pow(1. - facing(G, V), 3.)) * ao, glass);
    vec3 lamp = q < .5 ? vec3(1., .67, .3) : q < .78 ? vec3(1., .86, .62) : q < .93 ? vec3(.62, .9, 1.) : vec3(1., .5, .72);
    float lot = mix(.10, .46, uNight), on = mix(step(fract(q * 17.3), lot), lot * .62, tiny); lamp = mix(mix(lamp, vec3(.98, .74, .52), tiny), t.rgb * 1.5, stain); on = mix(on, mix(.55, 1.15, uNight), stain); vec2 f = fract(vUv * 4.);
    c += lamp * on * glass * (.35 + .9 * f.y) * (.55 + .6 * n2.g) * mix(.35, 1.5, uNight) * (t.r + t.g + t.b + .5) * .8;
  } else c = lit(alb, N, V, vP, ao, .1, sh);
  c += t.rgb * vM.w / 255. * mix(.35, 1.7, uNight) * (sign_ * (.8 + .2 * step(.04, fract(sin(floor(uTime * 9.) + vM.y * 3.1) * 91.7))) + (1. - sign_) * t.a);
  if (snow > .01) { float rim = 1. - smoothstep(.5, .66, cover); vec3 M = normalize(mix(G, N, .2) + (vec3(n2.r, n2.g, n.g) - .5) * (.3 + .9 * rim)); c = mix(c, snowLit(M, V, vP, ao, sh, uSnowCol * .92), snow); }
  c += spill * (alb + .05) * 1.5;
  gl_FragColor = vec4(air(c, vP), 1.);
}` });

export const terrainMaterial = () => new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: `attribute vec4 trail; varying vec3 vP, vN; varying vec4 vT; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normal; vT = trail; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`${LIGHT}
varying vec3 vP, vN; varying vec4 vT; // vT: metres across from the middle of the run, metres along (wrapped), half width, cliff
vec4 nz(vec2 p) { return texture(uNoise, p); }
void main() {
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = unit(vN, vec3(0., 1., 0.)), G = N;
  float near = 1. - smoothstep(20., 90., dist), mid = 1. - smoothstep(90., 500., dist);
  vec4 a = nz(vP.xz / 40.), b = nz(vP.xz / 6.), c4 = nz(vP.xz / 1.25), big = nz(vP.xz / 180.);
  float edge = abs(vT.x) + (b.r - .5) * 1.5 + (c4.g - .5) * .5, run = 1. - smoothstep(vT.z - .5, vT.z + .25, edge);
  // wind ripples and lumps in the powder
  vec2 e = vec2(.05, 0.); float r0 = c4.r;
  vec2 g1 = vec2(nz((vP.xz + e.xy * 3.) / 6.).g - b.g, nz((vP.xz + e.yx * 3.) / 6.).g - b.g) * 2.4, g2 = vec2(nz((vP.xz + e.xy) / 1.25).r - r0, nz((vP.xz + e.yx) / 1.25).r - r0) * 3.;
  float wind = vP.x * .55 + vP.z * .25 + a.r * 14.; float rip = cos(wind * 7.) * smoothstep(.45, .7, a.g);
  vec2 bump = g1 * mid * 1.1 + g2 * near * .9 + vec2(.55, .25) * rip * .09 * near;
  // the run: a hundred boards have been down it
  vec2 tr = vec2(vT.x, vT.y); float w1 = nz(vec2(tr.x * .21 + sin(tr.y * .10472) * .3, tr.y * .00416667)).g, w2 = nz(vec2(tr.x * .52 + sin(tr.y * .05236 + 2.) * .8, tr.y * .00833333 + .3)).g;
  float d1 = nz(vec2((tr.x + .06) * .21 + sin(tr.y * .10472) * .3, tr.y * .00416667)).g - w1, d2 = nz(vec2((tr.x + .06) * .52 + sin(tr.y * .05236 + 2.) * .8, tr.y * .00833333 + .3)).g - w2;
  float groove = smoothstep(.54, .66, w1) * .6 + smoothstep(.56, .64, w2) * .7;
  bump = mix(bump, g2 * near * .8 + vec2(d1 * 1.5 + d2 * 1.9, 0.) * (.3 + .7 * mid), run);
  N = normalize(N + vec3(-bump.x, 0., -bump.y) * 1.25);
  float sh = sunlight(vP, G), ao = .72 + .28 * a.r + (b.r - .5) * .12;
  vec3 alb = uSnowCol * (.93 + .06 * big.r);
  vec3 ice = uSnowCol * mix(vec3(.50, .63, .77), vec3(.74, .83, .92), clamp(b.g * .8 + c4.g * .5 - groove * .28, 0., 1.));
  alb = mix(alb, ice, run * .92); ao *= 1. - .22 * groove * run;
  float lip = smoothstep(vT.z - .8, vT.z, edge) * (1. - smoothstep(vT.z, vT.z + 1.8, edge)); alb = mix(alb, uSnowCol, lip * .8); ao *= 1. - .25 * lip * smoothstep(.45, .7, c4.r);
  // crumbs of thrown snow beside the run
  float crumb = smoothstep(.70, .78, c4.g) * lip * near; N = normalize(N + vec3(c4.r - .5, 0., c4.g - .5) * crumb * 1.8);
  vec3 c = snowLit(N, V, vP, ao, sh, alb);
  c += uSunCol * sh * run * pow(facing(N, unit(uSun + V, N)), 60.) * .35;
  // off the run the snow is thin, and the hill shows through it: winter grass in tufts, bare earth and pebbles
  float thin = big.g * .50 + a.r * .55 + b.r * .28 + (nz(mat2(.8, .6, -.6, .8) * vP.xz / 3.3 + a.rg * 1.5).r - .5) * .34 * (.4 + .6 * mid) + .05 * smoothstep(20., 60., abs(vT.x)) - .05 * smoothstep(.2, .5, abs(G.x));
  float bare = smoothstep(.70, .79, thin) * smoothstep(vT.z + .9, vT.z + 3.2, edge);
  if (bare > .01) {
    vec2 wp = vP.xz + (a.rg - .5) * 9. + (b.gr - .5) * 1.6; vec4 bl = nz(vec2(wp.x * .83 + wp.y * .55, wp.x * -.55 + wp.y * .83) * vec2(1.25, .5)), tf = mix(nz(mat2(.8, .6, -.6, .8) * wp / 3.1), nz(mat2(.28, .96, -.96, .28) * wp / 7.3), .5); float close = 1. - smoothstep(8., 45., dist), tuft = mix(a.b * .5 + big.g * .5, tf.g, close) * .6 + mix(.5, bl.r, close) * .5 + mix(a.r, b.g, .3 + .7 * mid) * .25, stone = smoothstep(.70, .76, c4.b * .55 + b.b * .5) * (.3 + .7 * mid);
    vec3 gr = mix(vec3(.085, .10, .035), mix(vec3(.24, .29, .085), vec3(.40, .34, .14), smoothstep(.35, .65, a.g)), clamp(tuft * 1.25 - .25, 0., 1.)); gr = mix(gr, vec3(.23, .17, .11), smoothstep(.60, .72, a.b) * .7); gr = mix(gr, vec3(.52, .49, .44) * (.6 + .6 * tf.r), stone * .8 * close);
    vec3 Ng = normalize(G + vec3(bl.r - .5, 0., bl.g - .5) * .9 * (.25 + .75 * near) + vec3(tf.r - .5, 0., tf.b - .5) * .8 * close);
    c = mix(c, lit(gr, Ng, V, vP, ao * (.62 + .5 * tuft), .02, sh), bare);
  }
  // rock, wherever snow can't hold on
  float steep = 1. - G.y, rk = smoothstep(.34, .47, steep + (a.g - .5) * .22 + (b.r - .5) * .2);
  if (rk > .01) {
    vec3 w = pow(abs(G), vec3(4.)); w /= w.x + w.y + w.z; vec2 px = vec2(vP.z, vP.y * .55), pz = vec2(vP.x, vP.y * .55);
    vec4 r1 = nz(px / 18.) * w.x + nz(pz / 18.) * w.z + a * w.y, r2 = nz(px / 3.6) * w.x + nz(pz / 3.6) * w.z + b * w.y, r3 = nz(px / 48.) * w.x + nz(pz / 48.) * w.z + big * w.y;
    float strata = nz(vec2(r3.r * .3, vP.y / 20. + r1.r * .12)).g, crack = smoothstep(.34, .62, r1.b) * .6 + smoothstep(.35, .7, r2.b) * .4;
    float fis = nz(vec2((vP.x + vP.z) / 7.2, vP.y / 36.)).b, fine = nz(vec2((vP.x - vP.z) / 2.4, vP.y / 6.)).b; crack = clamp(crack * .55 + smoothstep(.42, .72, fis) * .65 + smoothstep(.45, .75, fine) * .3 * near, 0., 1.);
    vec3 rock = mix(vec3(.40, .37, .35), vec3(.90, .85, .76), clamp(r1.r * .9 + (r2.g - .4) * .8 + (strata - .5) * .9, 0., 1.)); rock = mix(rock, vec3(.55, .42, .30), smoothstep(.55, .8, r3.g) * .4); rock *= 1. - .72 * crack;
    float ex = .35; vec3 M = normalize(G + vec3(r1.r - nz((px + ex) / 18.).r * w.x - nz((pz + ex) / 18.).r * w.z - a.r * w.y, (r2.r - .5) * .7, r2.g - .5) * vec3(3., 1., 1.) * .8);
    { float hgt = -crack * .85 + r1.r * 1.1 + r2.g * .35 + strata * .5; vec3 sx = dFdx(vP), sy = dFdy(vP), fn = unit(cross(sx, sy), G); fn *= sign(dot(fn, G)); vec3 r1_ = cross(sy, G), r2_ = cross(G, sx); float dt = dot(sx, r1_); vec3 gr = sign(dt) * (dFdx(hgt) * r1_ + dFdy(hgt) * r2_); M = unit(abs(dt) * unit(mix(G, fn, .55), G) - gr * 1.1 * mid, G); }
    float ledge = smoothstep(.50, .66, r2.g * .5 + strata * .45 + G.y * .45 - .1);
    vec3 rc = lit(rock, M, V, vP, (1. - .5 * crack) * .9, .05, sh); rc = mix(rc, snowLit(normalize(G + vec3(0., .7, 0.)), V, vP, .9, sh, uSnowCol * .95), ledge * .9);
    c = mix(c, rc, rk);
  }
  gl_FragColor = vec4(air(c, vP), 1.);
}` });

// Trees, boulders, people, props and the things in your own hands. color.a is roughness; above 1 it glows.
export const solidMaterial = (o = {}) => new THREE.ShaderMaterial({
  uniforms: { ...U, uCap: { value: o.cap ?? 0 }, uMap: { value: o.map || null }, uSkin: { value: 0 }, uSpin: { value: 0 }, ...(o.caps ? { uCaps: { value: o.caps } } : {}), ...(o.joints ? { uB: { value: Array.from({ length: 16 }, () => new THREE.Matrix4()) } } : {}) }, side: o.double ? THREE.DoubleSide : THREE.FrontSide,
  defines: { ...(o.hands ? { HANDS: 1 } : {}), ...(o.map ? { MAP: 1 } : {}), ...(o.sway ? { SWAY: 1 } : {}), ...(o.rock ? { ROCK: 1 } : {}), ...(o.crag ? { CRAG: 1 } : {}), ...(o.item ? { ITEM: 1 } : {}), ...(o.joints ? { JOINTS: 1 } : {}), ...(o.caps ? { CAPS: 1 } : {}), ...(o.foil ? { FOIL: 1 } : {}), ...(o.keep ? { KEEP: 1 } : {}), ...(o.board ? { BOARD: 1 } : {}) },
  vertexShader: /* glsl */`${VIN}
attribute vec4 color; varying vec4 vC; varying vec3 vP, vN, vO, vR; uniform float uTime; varying vec2 vUv;
#ifdef JOINTS
attribute vec4 skin; uniform mat4 uB[16]; varying float vOwn;
#ifdef HANDS
attribute vec4 sewn; varying vec4 vSewn;
#endif
#endif
void main() {
  vec3 p = position, n = normal; vC = color; vO = position; vUv = uv;
#ifdef JOINTS
  { mat4 a = uB[int(skin.x + .5)], b = uB[int(skin.y + .5)]; p = mix((a * vec4(p, 1.)).xyz, (b * vec4(p, 1.)).xyz, skin.z); n = normalize(mix(mat3(a) * n, mat3(b) * n, skin.z)); vOwn = skin.w;
#ifdef HANDS
    vSewn = sewn;
#endif
  }
#endif
  mat4 m = modelMatrix * IM; vec4 w = m * vec4(p, 1.);
#ifdef SWAY
  w.xz += sin(uTime * 1.7 + w.x * .3 + w.z * .21) * .012 * p.y;
#endif
  vP = w.xyz; vN = mat3(m) * n; gl_Position = projectionMatrix * viewMatrix * w;
#ifdef HANDS
  // measured from your eye, not from the middle of the world: out there a float is a tenth of a millimetre wide, and so is a playing card
  { vec4 e = modelViewMatrix * IM * vec4(p, 1.); vR = transpose(mat3(viewMatrix)) * e.xyz; vP = cameraPosition + vR; gl_Position = projectionMatrix * e; }
  gl_Position.z = .08 * (gl_Position.w - .04) - gl_Position.w;
#endif
#ifdef BOARD
  gl_Position.z -= .05 * gl_Position.w; // a hand's breadth nearer than it is, so the lumps in the snow mesh don't come up through it
#endif
}`,
  fragmentShader: /* glsl */`${LIGHT}
varying vec4 vC; varying vec3 vP, vN, vO, vR; varying vec2 vUv; uniform float uCap, uClear, uSkin, uSpin; uniform sampler2D uMap; uniform vec4 uGlow;
#ifdef JOINTS
varying float vOwn;
#ifdef HANDS
varying vec4 vSewn;
#endif
#endif
#ifdef CAPS
uniform vec4 uCaps[30];
float nearby(vec3 p, vec3 n) { // how much of the light the fingers keep off this spot
  float o = 1.; for (int i = 0; i < 15; i++) {
#ifdef JOINTS
    if (abs(vOwn - float(i / 3)) < .3) continue;
    if (vOwn < -.5 && i % 3 == 0) continue;
#endif
    vec4 a = uCaps[i * 2], b = uCaps[i * 2 + 1]; vec3 d = b.xyz - a.xyz; float t = clamp(dot(p - a.xyz, d) / dot(d, d), 0., 1.); vec3 q = a.xyz + d * t - p; float l = length(q), e = max(l - mix(a.w, b.w, t), 0.); o *= 1. - .62 * clamp(dot(q / l, n) * .75 + .35, 0., 1.) * exp(-e * 130.); } return o; }
#endif
vec3 hue(float h) { return clamp(abs(fract(h + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.); }
vec3 finish(vec3 a, vec3 o, vec3 N, vec3 V) { // what an item's bright parts are made of
  vec4 n = texture(uNoise, o.xy * 5. + o.z * 3.), m = texture(uNoise, o.xy * 2.3 + n.rg * .22);
  if (uSkin < .5) return a * (.50 + .2 * texture(uNoise, vec2(o.x * 40., o.y * 2.)).r);
  if (uSkin < 1.5) return mix(mix(vec3(1., .28, .46), vec3(1., .72, .80), smoothstep(-.06, .05, o.y + (n.r - .5) * .03)), vec3(.50, .24, .85), smoothstep(.03, .13, o.y));
  if (uSkin < 2.5) return mix(vec3(.02, .05, .22), mix(vec3(.10, .30, .85), vec3(.95, .82, .50), smoothstep(.62, .70, m.b)), smoothstep(.30, .62, m.r));
  if (uSkin < 3.5) return mix(vec3(.9), hue(dot(N, V) * 1.3 + o.y * 5. + n.r * .35), .8);
  vec2 z = o.xy * 16. + vec2(0., -.2), c = vec2(-.79 + .03 * sin(uSpin * .7), .156 + .03 * cos(uSpin * .9)); float k = 0.; for (int i = 0; i < 28; i++) { z = vec2(z.x * z.x - z.y * z.y, 2. * z.x * z.y) + c; if (dot(z, z) > 64.) { k -= log2(log2(dot(z, z)) * .5); break; } k += 1.; } return k > 27. ? vec3(.02, .01, .06) : mix(vec3(.16, .03, .35), mix(vec3(.5), hue(k * .045 + .55 + uSpin * .05), .75) * .85, clamp(k / 14., 0., 1.)); // a Julia set, breathing
}
void main() {
#ifdef HANDS
  vec3 V = -vR;
#else
  vec3 V = cameraPosition - vP;
#endif
  float dist = length(V);
#if !defined(KEEP) && !defined(HANDS)
  if (dist < uClear && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > smoothstep(uClear * .55, uClear, dist)) discard; // nothing gets between you and the chase view
#endif
  V /= max(dist, 1e-4); vec3 N = unit(vN, vec3(0., 1., 0.)); if (!gl_FrontFacing) N = -N; vec3 G = N; vec3 alb = vC.rgb; float gl = clamp(1. - vC.a, 0., 1.), ao = 1.;
#ifdef MAP
  alb = texture(uMap, vUv).rgb;
#endif
#ifdef CRAG
  { // pale limestone: stained down its length, split by thin black joints
    float ds = 1. - smoothstep(60., 260., dist), u = dot(vP.xz, vec2(-G.z, G.x)) + (vP.x - vP.z) * .15; ao = vC.g;
    vec4 a = texture(uNoise, vec2(u / 5.2, vP.y / 26.)), b = texture(uNoise, vec2(u / 1.5, vP.y / 5.)), e = texture(uNoise, vP.xz / 24. + vP.y / 40.), g = texture(uNoise, vec2(u, vP.y) / 1.1);
    float joint = smoothstep(.50, .78, a.b) * .75 + smoothstep(.55, .85, b.b) * .45 * ds, hg = a.r * .9 + b.r * .5 + g.g * .16 - joint * .7;
    alb = mix(vec3(.74, .68, .59), vec3(1.10, 1.03, .90), clamp(a.r * .75 + b.g * .5 - .1, 0., 1.)); alb = mix(alb, vec3(.74, .53, .33), smoothstep(.56, .82, e.r) * .55); alb = mix(alb, vec3(.33, .34, .34), smoothstep(.60, .9, a.g) * .35); alb *= vC.r / max(vC.g, .01) * (1. - .55 * joint) * (.86 + .28 * g.g);
    vec3 sx = dFdx(vP), sy = dFdy(vP), p1 = cross(sy, G), p2 = cross(G, sx); float dt = dot(sx, p1); vec3 gr = sign(dt) * (dFdx(hg) * p1 + dFdy(hg) * p2); N = unit(abs(dt) * G - gr * .55 * ds, G); gl = .04; ao *= 1. - .4 * joint;
  }
#elif defined(BOARD) && !defined(MAP)
  { float cloth = step(.93, vC.a) * step(vC.a, .945); vec4 q = texture(uNoise, vO.xy * 5. + vO.z * 4.), w = texture(uNoise, vO.zy * 17. + vO.x * 13.); // ripstop: a fine grid in a dull shell, and a taped seam down the outside
    float px = length(fwidth(vO)), fine = 1. - smoothstep(.0008, .0026, px), grid = max(smoothstep(.90, 1., abs(fract(vO.y * 95.) - .5) * 2.), smoothstep(.90, 1., abs(fract(atan(vO.z, vO.x) * 9.) - .5) * 2.)) * fine, seam = exp(-vO.x * vO.x / .000006) * step(0., vO.z);
    alb *= 1. + cloth * (.10 * grid - .40 * seam + (q.r - .5) * .22); N = normalize(N + (vec3(q.r, q.g, q.b) - .5) * .16 * cloth + (vec3(w.r, w.g, w.b) - .5) * mix(.10, .16, cloth) * fine); gl = mix(gl, .10, cloth); }
#elif defined(ROCK)
  vec4 a = texture(uNoise, vec2(vP.x + vP.z * .6, vP.y) / 5.), b = texture(uNoise, vec2(vP.z - vP.x * .5, vP.y) / 1.44); alb = mix(vec3(.36, .33, .31), vec3(.76, .71, .64), a.r * .7 + b.g * .4) * (1. - .6 * smoothstep(.4, .7, a.b)); N = normalize(N + (vec3(a.r, b.r, b.g) - .5) * .9);
#elif defined(JOINTS) && !defined(HANDS)
  { vec4 q = texture(uNoise, vO.zy * 3.1 + vO.x * 2.3), w = texture(uNoise, vO.zy * .8 + vO.x * .6); float cloth = step(.72, vC.a), near = 1. - smoothstep(5., 16., dist); N = normalize(N + ((vec3(q.r, q.g, q.b) - .5) * .30 + (vec3(w.g, w.b, w.r) - .5) * .34) * cloth * near); alb *= 1. + (w.r - .5) * .22 * cloth; }
#elif defined(JOINTS)
  { // the glove, cut out and sewn: leather for the palm and over the fingertips, softshell on the back, a stitched seam where they meet
    vec4 q = texture(uNoise, vO.xz * 9. + vO.y * 7.), w = texture(uNoise, vO.xz * 1.7 + vO.y * 1.9); float px = length(fwidth(vO)), fine = 1. - smoothstep(.0006, .0016, px), glove = step(.75, vSewn.w), up = vSewn.x, tip = vSewn.z - .0165;
    float edge = min(up - .0012, max(tip, up - .0065)), lea = (1. - smoothstep(-.0004, .0004, edge)) * glove, seam = exp(-edge * edge / .0000011) * glove, st = edge - .0021, run = abs(tip) < abs(up - .0012) ? atan(up, vO.x) * .009 : vSewn.y > .02 ? vSewn.y * .030 : vO.z * 1.05;
    float dash = smoothstep(.16, .30, abs(fract(run * 300.) - .5)) , sew = exp(-st * st / .00000022) * dash * glove * fine;
    float j = abs(vSewn.y - floor(vSewn.y + .5)) * .026, on = step(.5, vSewn.y) * step(vSewn.y, 2.5) * glove, fold = on * exp(-j * j / .000022);
    float h = -seam * .0011 + sew * .00035 + fold * (lea > .5 ? -.0009 * exp(-j * j / .0000012) : .00042 * cos(j * 2100.)) + (lea > .5 ? .00022 * q.b + .0003 * w.r : (.00010 * sin(vO.x * 4200. + vO.y * 2500.) * sin(vO.z * 4200.) + .00012 * q.g) * (1. - smoothstep(.0002, .0006, px))) * glove + .0004 * w.g;
    alb = mix(alb, vec3(.128, .086, .138), lea); alb *= 1. - .55 * seam - .30 * fold * (.5 + .5 * -cos(j * 2100.)) * (1. - lea); alb *= mix(.92 + .16 * q.g, .80 + .55 * smoothstep(.35, .75, q.b), lea); alb += (1. - lea) * glove * .035 * pow(1. - facing(N, V), 3.); alb = mix(alb, vec3(.62, .50, .33), sew * .85);
    vec3 sx = dFdx(vR), sy = dFdy(vR), p1 = cross(sy, G), p2 = cross(G, sx); float dt = dot(sx, p1); vec3 gr = sign(dt) * (dFdx(h) * p1 + dFdy(h) * p2); N = unit(abs(dt) * G - gr * 1.1, G); gl = .02 + .05 * lea; }
#elif defined(HANDS)
  vec4 q = texture(uNoise, vO.xz * 7. + vO.y * 5.), w = texture(uNoise, vO.xz * 1.6 + vO.y * 1.3); float cloth = step(.85, vC.a), skin = step(.45, vC.a) * (1. - cloth); // grain in the leather, a weave in the cloth
  N = normalize(N + (vec3(q.r, q.g, q.b) - .5) * (.20 * skin + .10 * cloth)); alb *= 1. - skin * .30 * smoothstep(.45, .8, q.b) + (w.r - .5) * .16; 
#endif
#ifdef HANDS
  float sh = .55 + .45 * tap(uShadow1, (uSM1 * vec4(cameraPosition - uSun * -.8, 1.)).xyz, 1. / 1024.); // never quite in the dark, or you couldn't see it
  ao = .80 + .20 * N.y;
#ifdef CAPS
  float hid = nearby(vR, G); ao *= hid; sh *= mix(.35, 1., hid);
#endif
#else
  float sh = sunlight(vP, G);
#endif
#ifdef ITEM
  if (vC.a < .2) alb = finish(alb, vO, N, V);
#endif
#ifdef FOIL
  alb *= .80; gl = .35; float shine = 0.; vec3 rain = vec3(0.); { // holographic print: the colours slide as it tilts
    vec3 T = unit(dFdx(vR) * dFdy(vUv.y) - dFdy(vR) * dFdx(vUv.y), vec3(1., 0., 0.)), B = cross(N, T); vec2 k = vec2(dot(V, T), dot(V, B)); vec4 n = texture(uNoise, vUv * 3.); float inArt = step(.072, vUv.x) * step(vUv.x, .928) * step(.462, vUv.y) * step(vUv.y, .878), star = smoothstep(.80, 1., sin(vUv.x * 120. + sin(vUv.y * 40.) * 2.) * sin(vUv.y * 165.) * .5 + .5 + (n.g - .5) * .5) * (1. - smoothstep(.7, 1.8, max(fwidth(vUv.x) * 120., fwidth(vUv.y) * 165.)));
    float band = vUv.x * .9 + vUv.y * 1.3 + k.x * 2.2 - k.y * 1.6; rain = hue(band + n.r * .22); shine = (uSkin < -.5 ? .10 : uSkin > 3.5 ? .10 + .10 * inArt : uSkin > .5 ? inArt * (.06 + .03 * uSkin) + .02 : .02) * (.6 + .4 * sin(band * 9.) + star * .5); }
#endif
  vec3 c = lit(alb, N, V, vP, ao, gl, sh);
#ifdef FOIL
  { vec3 R = reflect(-V, N); float f = .03 + .3 * pow(1. - facing(N, V), 5.); c += rain * shine * (uSkyCol + uSunCol * sh * .6) * ao + skyTex(R) * f * ao + uSunCol * sh * pow(max(dot(R, uSun), 0.), 60.) * .16; }
#endif
#ifdef HANDS
  if (uGlow.w > .001) { vec3 L = uGlow.xyz + vec3(0., .008, 0.) - vR; float d2 = dot(L, L); c += alb * vec3(1., .50, .16) * uGlow.w * (max(dot(N, normalize(L)), 0.) * .8 + .2) * .0016 / (d2 + .0007) * ao; }
#endif
#ifdef ITEM
  if (vC.a < .45) { vec3 R = reflect(-V, N), e = skyTex(R); e = mix(e, uSnowCol * (uSunCol * .5 + uSkyCol * .5), smoothstep(.05, -.35, R.y)); e *= mix(.22, 1., smoothstep(.02, .42, abs(R.y + .06))) * (.86 + .28 * texture(uNoise, vec2(vO.x * 60., vO.y * 1.5)).g); /* a dark line of horizon in it, which is what makes metal look like metal */ float f = pow(1. - facing(N, V), 5.); c = alb * .22 * (uSkyCol + uSunCol * sh * max(dot(N, uSun), 0.)) + e * mix(alb, vec3(1.), f) * .85 + uSunCol * sh * pow(max(dot(R, uSun), 0.), 90.) * 1.6; c *= .35 + .65 * ao; if (uSkin > 3.5 && vC.a < .2) c += alb * mix(.25, .8, uNight); }
#endif
  c += alb * max(vC.a - 1., 0.) * mix(.8, 2.2, uNight);
  if (uCap > 0.) { vec4 n = texture(uNoise, vP.xz / 2.4 + vO.y * .2); float s = smoothstep(.45, .62, G.y * uCap + (n.r - .5) * .6 + (n.g - .5) * .35); c = mix(c, snowLit(normalize(mix(N, vec3(0., 1., 0.), .35)), V, vP, .95, sh, uSnowCol * .95), s); }
#ifdef HANDS
  gl_FragColor = vec4(sane(c), 1.);
#else
  gl_FragColor = vec4(air(c, vP), 1.);
#endif
#ifdef KEEP
  gl_FragColor.a = 0.; // moves along with the camera, so motion blur leaves it alone
#endif
}` });

export const flameMaterial = () => new THREE.ShaderMaterial({ uniforms: { uPow: { value: 0 }, uLag: { value: 0 }, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
  vertexShader: `uniform float uPow, uLag; varying vec2 q; void main() { q = vec2(position.x * 2., position.y + .5); vec4 o = modelViewMatrix * vec4(0., 0., 0., 1.); vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), x = normalize(cross(up, vec3(0., 0., 1.))); float h = .044 * (.55 + .45 * uPow); o.xyz += x * (q.x * .013 + uLag * q.y * q.y * h) + up * ((q.y * 1.12 - .06) * h); gl_Position = projectionMatrix * o; gl_Position.z = .08 * (gl_Position.w - .04) - gl_Position.w; }`,
  fragmentShader: `precision highp float; uniform float uPow, uTime; varying vec2 q; void main() { float y = q.y, t = uTime, x = q.x + (sin(y * 7. - t * 13.) * .16 + sin(y * 13. - t * 21.) * .07) * y * y, w = .62 * pow(max(y, 0.), .45) * pow(max(1. - y, 0.), .85) * 1.55, d = 1. - abs(x) / max(w, .001), a = smoothstep(0., .55, d) * smoothstep(0., .07, y); float core = smoothstep(.25, .95, d) * smoothstep(1., .25, y); vec3 c = mix(vec3(1.6, .42, .05), vec3(2.6, 1.9, .85), core); c = mix(vec3(.12, .30, 1.3), c, smoothstep(.05, .30, y + core * .1)); float hollow = 1. - .55 * smoothstep(.35, .0, y) * core; a *= hollow * min(uPow * 1.4, 1.); gl_FragColor = vec4(c * a * 1.25, a * .80); }` });

export const trackMaterial = () => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  vertexShader: `attribute vec3 info; varying vec3 vI, vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vI = info; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z -= .0004 * gl_Position.w; }`,
  fragmentShader: /* glsl */`${LIGHT} varying vec3 vI, vP; // across -1..1, strength, along
void main() { float a = abs(vI.x), n = texture(uNoise, vec2(vI.x * .15, vI.z * .4)).r, cut = 1. - smoothstep(.42, .62, a + (n - .5) * .3), lip = smoothstep(.45, .7, a + (n - .5) * .3) * (1. - smoothstep(.75, 1., a)); float sh = sunlight(vP, vec3(0., 1., 0.));
  vec3 dark = uSnowCol * (uSkyCol * .62 + uSunCol * sh * (.30 + .16 * n)), pale = uSnowCol * (uSkyCol + uSunCol * sh * .85); gl_FragColor = vec4(air(mix(dark, pale, step(cut, lip)), vP), max(cut * .85, lip * .75) * vI.y); }` });

// it travels with you, so it clears the alpha it covers: that is what keeps the ground's motion blur off it
export const sprayMaterial = () => new THREE.ShaderMaterial({ uniforms: { ...U, uPix: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `attribute vec4 dat; varying float vA; varying vec3 vP; varying float vK; uniform float uPix; void main() { vP = position; vA = dat.x; vK = dat.z; vec4 v = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(dat.y * uPix / max(-v.z, .1), 1., uPix * .5); vA *= vK > .5 ? smoothstep(.1, .5, -v.z) : smoothstep(.1 + dat.y * .6, .3 + dat.y * 3.2, -v.z); }`,
  fragmentShader: `${LIGHT} varying float vA; varying vec3 vP; varying float vK; void main() { vec2 q = gl_PointCoord - .5; float r = length(q) * 2.; if (r > 1.) discard; float n = vK > .5 ? 1. : texture(uNoise, gl_PointCoord * .16 + vK).r * 1.5 - .1; float a = vA * (vK > .5 ? smoothstep(1., .2, r) : smoothstep(1., .0, r) * smoothstep(.25, .85, n)); float sh = sunlight(vP, vec3(0., 1., 0.)); vec3 c = uSnowCol * (uSkyCol + uSunCol * sh * .74 + uSunCol * sh * pow(facing(unit(vP - cameraPosition, uSun), uSun), 4.) * .22); c *= mix(vec3(.62, .72, .90), vec3(1.), smoothstep(.0, .32, fract(vK * 7.13) * .5 + (1. - gl_PointCoord.y) * .4)); // each clump has a shaded underside, or it would be white on white
  gl_FragColor = vec4(air(c, vP), a); }` });

// the sheet of snow a board peels off the hill when it is turned across it. x runs along the board, y out from the edge
export const wakeMaterial = () => new THREE.ShaderMaterial({ uniforms: { ...U, uK: { value: 0 }, uRun: { value: 0 }, uHigh: { value: .4 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `uniform sampler2D uNoise; uniform float uK, uRun, uHigh; attribute float layer; varying vec3 vP; varying vec3 q; void main() {
  float a = position.x, v = position.y; vec4 n = textureLod(uNoise, vec2(a * .22 + layer * .37, uRun * .045 - v * .10 + layer * .21), 2.), m = textureLod(uNoise, vec2(a * .55 + layer * .13, uRun * .10 - v * .22), 1.);
  float h = uHigh * (.35 + 1.5 * n.r) * (1. - .30 * layer) * (1. - .55 * a * a), out_ = v * (.45 + uHigh * (1.1 + layer * .5)) * (.75 + .5 * m.g);
  vec3 p = vec3(a * (.92 + v * (.30 + .25 * uHigh)), h * (1. - (1. - v * 1.5) * (1. - v * 1.5)) + (m.r - .5) * .16 * v * uHigh, -out_ - layer * .05); q = vec3(a, v, layer); vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${LIGHT} varying vec3 vP; varying vec3 q; uniform float uK, uRun; void main() {
  vec4 n = texture(uNoise, vec2(q.x * .50 + q.z * .31, uRun * .13 - q.y * .34 + q.z * .17)), m = texture(uNoise, vec2(q.x * 1.7 + q.z * .5, uRun * .34 - q.y * 1.1)); float d = n.r * .65 + m.g * .45, edge = q.y + abs(q.x) * abs(q.x) * abs(q.x) * .55;
  float a = smoothstep(edge * 1.05 - .22, edge * 1.05 + .16, d) * smoothstep(1., .72, q.y) * smoothstep(1., .82, abs(q.x)) * uK * (.90 - .25 * q.z); a *= smoothstep(.12, .5, length(vP - cameraPosition)); if (a < .01) discard;
  vec3 N = unit(cross(dFdx(vP), dFdy(vP)), vec3(0., 1., 0.)); N = normalize(N * sign(dot(N, cameraPosition - vP)) + vec3(0., .5, 0.) + (vec3(m.r, m.g, m.b) - .5) * 1.6); float sh = sunlight(vP, vec3(0., 1., 0.)), thick = smoothstep(.9, .1, q.y);
  vec3 c = uSnowCol * (uSkyCol * (.62 + .38 * N.y) * mix(1., .50, thick * (1. - m.r)) + uSunCol * sh * (.42 + .58 * max(dot(N, uSun), 0.)) * mix(.95, .30, thick * (1. - n.g))); gl_FragColor = vec4(air(c, vP), a); }` });

export const contactMaterial = () => new THREE.ShaderMaterial({ uniforms: { ...U, uDark: { value: 1 } }, transparent: true, depthWrite: false,
  vertexShader: `varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z -= .035 * gl_Position.w; }`,
  fragmentShader: `precision highp float; uniform vec3 uSkyCol, uSnowCol; uniform float uDark; varying vec2 q; void main() { vec2 e = vec2(q.x * .31, q.y * 1.); float d = length(vec2(max(abs(e.x) - .09, 0.), max(abs(e.y) - .70, 0.))); gl_FragColor = vec4(uSnowCol * uSkyCol * .34, uDark * .62 * pow(clamp(1. - d / .20, 0., 1.), 1.6)); }` });

// the same, for things with joints
export const jointDepthMaterial = uB => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uB }, vertexShader: `attribute vec4 skin; uniform mat4 uB[16]; void main() { vec4 p = vec4(position, 1.); vec3 q = mix((uB[int(skin.x + .5)] * p).xyz, (uB[int(skin.y + .5)] * p).xyz, skin.z); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(q, 1.); gl_Position.z = max(gl_Position.z, -1.); }`, fragmentShader: `void main() { gl_FragColor = vec4(1.); }` });
export const depthMaterial = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `${VIN} void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * IM * vec4(position, 1.); gl_Position.z = max(gl_Position.z, -1.); }`, fragmentShader: `void main() { gl_FragColor = vec4(1.); }` });
