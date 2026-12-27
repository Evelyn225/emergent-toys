// One lighting model for everything: a sun with three shadow cascades, sky light, and air that thickens with distance.
import * as THREE from './three.module.min.js';

export const U = { // shared by every material
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(.64, .60, -.06).normalize() }, uSunCol: { value: new THREE.Color() }, uSkyCol: { value: new THREE.Color() }, uBounce: { value: new THREE.Color() },
  uFogA: { value: new THREE.Color() }, uFogB: { value: new THREE.Color() }, uFogD: { value: 1 / 2600 }, uNight: { value: 0 }, uSnowCol: { value: new THREE.Color(1, 1, 1) },
  uShadow0: { value: null }, uShadow1: { value: null }, uShadow2: { value: null }, uSM0: { value: new THREE.Matrix4() }, uSM1: { value: new THREE.Matrix4() }, uSM2: { value: new THREE.Matrix4() },
  uNoise: { value: null }, uFacade: { value: null }, uRelief: { value: null }, uClear: { value: 0 }, uPicA: { value: null }, uPicB: { value: null }, uSkyA: { value: null }, uSkyB: { value: null }, uSkyMix: { value: 0 }, uOff: { value: new THREE.Vector3() },
};

export const LIGHT = /* glsl */`
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform float uTime, uFogD, uNight, uSkyMix; uniform vec3 uSun, uSunCol, uSkyCol, uBounce, uFogA, uFogB, uSnowCol, uOff;
uniform sampler2DShadow uShadow0, uShadow1, uShadow2; uniform mat4 uSM0, uSM1, uSM2; uniform sampler2D uNoise, uSkyA, uSkyB;
#define TAU 6.2831853
vec3 skyTex(vec3 d) { vec2 q = vec2(atan(d.x, -d.z) / TAU + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5); return mix(textureLod(uSkyA, q, 0.).rgb, textureLod(uSkyB, q, 0.).rgb, uSkyMix); }
float tap(sampler2DShadow s, vec3 p, float t) { float a = 0.; for (int i = 0; i < 4; i++) a += texture(s, vec3(p.xy + (vec2(i & 1, i >> 1) * 1.5 - .75) * t, p.z)); return a * .25; }
float sunlight(vec3 P, vec3 N) {
  float k = 1. - max(dot(N, uSun), 0.);
  vec3 a = (uSM0 * vec4(P + N * (.03 + .07 * k), 1.)).xyz, b = (uSM1 * vec4(P + N * (.2 + .5 * k), 1.)).xyz, c = (uSM2 * vec4(P + N * (1. + 2.6 * k), 1.)).xyz;
  float s = 1.;
  if (all(lessThan(abs(c.xy - .5), vec2(.495))) && c.z < 1.) s = tap(uShadow2, c, 1. / 2048.);
  if (all(lessThan(abs(b.xy - .5), vec2(.49))) && b.z < 1.) s = tap(uShadow1, b, 1. / 2048.);
  vec2 e = abs(a.xy - .5); if (all(lessThan(e, vec2(.49))) && a.z < 1.) s = min(s, mix(tap(uShadow0, a, 1. / 2048.), 1., smoothstep(.4, .49, max(e.x, e.y))));
  return s;
}
vec3 air(vec3 c, vec3 P) {
  vec3 v = P - cameraPosition; float d = length(v); v /= d;
  float low = clamp(.5 - (P.y - cameraPosition.y) / 1500., .55, 1.5), f = 1. - exp(-pow(d * uFogD * low, 1.25));
  float g = pow(max(dot(v, uSun), 0.), 6.);
  vec3 a = mix(uFogB, uFogA, smoothstep(-.35, .25, v.y)); a += uSunCol * g * .12;
  return mix(c, a, f);
}
vec3 lit(vec3 alb, vec3 N, vec3 V, vec3 P, float ao, float gloss, float sh) {
  float nl = max(dot(N, uSun), 0.); vec3 h = normalize(uSun + V);
  vec3 amb = mix(uBounce, uSkyCol, N.y * .5 + .5);
  vec3 c = alb * (uSunCol * nl * sh + amb * ao);
  float fr = pow(1. - max(dot(N, V), 0.), 5.);
  c += uSunCol * sh * nl * pow(max(dot(N, h), 0.), mix(8., 220., gloss)) * gloss * .9;
  c += uSkyCol * fr * (.05 + gloss * .4) * ao;
  return c;
}
vec3 snowLit(vec3 N, vec3 V, vec3 P, float ao, float sh, vec3 alb) { // light goes into snow and comes back out bluer
  float nl = dot(N, uSun), w = max((nl + .25) / 1.25, 0.);
  vec3 c = alb * (uSunCol * mix(max(nl, 0.), w, .55) * sh + mix(uBounce, uSkyCol, N.y * .5 + .5) * ao * 1.08);
  float far = length(P - cameraPosition);
  if (far < 70.) { // crystals facing the right way
    vec4 q = texture(uNoise, P.xz * .9), r = texture(uNoise, P.xz * .9 + V.xz * .13 + V.y * .07);
    c += uSunCol * sh * smoothstep(.965, 1., q.a) * smoothstep(.72, 1., r.a) * 3.2 * (1. - far / 70.);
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
  vec3 N = normalize(vN); float layer = floor(vM.x + .5);
#ifndef BAKE
  if (layer > 63.5) {
    vec4 a = texture(uPicA, vec3(vUv, layer - 64.), -.35), b = texture(uPicB, vec3(vUv, layer - 64.), -.35); vec3 px = dFdx(vP), py = dFdy(vP); vec2 qx = dFdx(vUv), qy = dFdy(vUv); vec3 T = normalize(px * qy.y - py * qx.y), B = normalize(py * qx.x - px * qy.x); float sg = sign(qx.x * qy.y - qx.y * qy.x); vec2 m = b.xy * 2. - 1.;
    vec3 M = normalize((T * m.x + B * m.y) * sg + N * sqrt(max(1. - dot(m, m), .05))), al = a.rgb * a.rgb * 1.32; float ao = b.z * (.6 + .4 * b.z), s = sunlight(vP, N);
    vec3 c = mix(lit(al * (1. - a.a), M, V, vP, ao, .05, s), snowLit(M, V, vP, ao, s, uSnowCol * .9), b.w) + al * a.a * mix(.35, 2.3, uNight);
    gl_FragColor = vec4(air(c, vP), 1.); return;
  }
#endif
  float near = 1. - smoothstep(120., 420., dist / vS); vec4 t = texture(uFacade, vec3(vUv, layer), -.55 * near), rl = texture(uRelief, vec3(vUv, layer));
  float sign_ = step(12.5, layer) * step(layer, 13.5), stain = step(23.5, layer);
  vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv); // tangent frame from the screen
  vec3 T = dx * uy.y - dy * ux.y, B = dy * ux.x - dx * uy.x; float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  vec2 rn = (rl.xy * 2. - 1.) * near * 1.3; float det = sign(ux.x * uy.y - ux.y * uy.x);
  vec3 G = N; N = normalize(N + (T * rn.x + B * rn.y) * inv * det);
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
  { vec2 cell = floor(vUv * 4.); float q = h1(vec3(cell, vM.y)), on = max(step(fract(q * 17.3), mix(.12, .62, uNight)), stain) * glass * (1. - snow), em = max(max(on * .75, sign_ * .8), vM.w / 255. * t.a * .7);
    vec3 lamp = q < .5 ? vec3(1., .67, .3) : q < .78 ? vec3(1., .86, .62) : q < .93 ? vec3(.62, .9, 1.) : vec3(1., .5, .72); vec3 col = mix(mix(alb, vec3(.05, .08, .13), glass), uSnowCol * .92, snow); lamp = mix(lamp, t.rgb, stain); em *= 1. - stain * mix(.6, 0., uNight); col = mix(col, sign_ > .5 ? t.rgb : lamp, on > .5 || sign_ > .5 ? 1. : 0.); vec3 n0 = transpose(uFace) * normalize(mix(N, G, snow * .7));
    gl_FragColor = uPass < .5 ? vec4(sqrt(clamp(col, 0., 1.)), em) : vec4(n0.xy * .5 + .5, ao, snow); return; }
#endif
  if (glass > .02 && snow < .9) {
    vec3 R = reflect(-V, normalize(mix(G, N, .3))); vec2 cell = floor(vUv * 4.); float q = h1(vec3(cell, vM.y));
    c = mix(lit(alb, N, V, vP, ao, .12, sh), alb * .5 * uSkyCol + skyTex(R) * (.1 + .75 * pow(1. - max(dot(G, V), 0.), 3.)) * ao, glass);
    vec3 lamp = q < .5 ? vec3(1., .67, .3) : q < .78 ? vec3(1., .86, .62) : q < .93 ? vec3(.62, .9, 1.) : vec3(1., .5, .72);
    float lot = mix(.12, .62, uNight), on = mix(step(fract(q * 17.3), lot), lot * .62, tiny); lamp = mix(mix(lamp, vec3(.98, .74, .52), tiny), t.rgb * 1.5, stain); on = mix(on, mix(.55, 1.15, uNight), stain); vec2 f = fract(vUv * 4.);
    c += lamp * on * glass * (.35 + .9 * f.y) * (.55 + .6 * n2.g) * mix(.35, 1.5, uNight) * (t.r + t.g + t.b + .5) * .8;
  } else c = lit(alb, N, V, vP, ao, .1, sh);
  c += t.rgb * vM.w / 255. * mix(.35, 1.7, uNight) * (sign_ * (.8 + .2 * step(.04, fract(sin(floor(uTime * 9.) + vM.y * 3.1) * 91.7))) + (1. - sign_) * t.a);
  if (snow > .01) { float rim = 1. - smoothstep(.5, .66, cover); vec3 M = normalize(mix(G, N, .2) + (vec3(n2.r, n2.g, n.g) - .5) * (.3 + .9 * rim)); c = mix(c, snowLit(M, V, vP, ao, sh, uSnowCol * .92), snow); }
  gl_FragColor = vec4(air(c, vP), 1.);
}` });

export const terrainMaterial = () => new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: `attribute vec4 trail; varying vec3 vP, vN; varying vec4 vT; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normal; vT = trail; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`${LIGHT}
varying vec3 vP, vN; varying vec4 vT; // vT: metres across from the middle of the run, metres along (wrapped), half width, cliff
vec4 nz(vec2 p) { return texture(uNoise, p); }
void main() {
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = normalize(vN), G = N;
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
  c += uSunCol * sh * run * pow(max(dot(N, normalize(uSun + V)), 0.), 60.) * .35;
  // rock, wherever snow can't hold on
  float steep = 1. - G.y, rk = smoothstep(.34, .47, steep + (a.g - .5) * .22 + (b.r - .5) * .2);
  if (rk > .01) {
    vec3 w = pow(abs(G), vec3(4.)); w /= w.x + w.y + w.z; vec2 px = vec2(vP.z, vP.y * .55), pz = vec2(vP.x, vP.y * .55);
    vec4 r1 = nz(px / 18.) * w.x + nz(pz / 18.) * w.z + a * w.y, r2 = nz(px / 3.6) * w.x + nz(pz / 3.6) * w.z + b * w.y, r3 = nz(px / 48.) * w.x + nz(pz / 48.) * w.z + big * w.y;
    float strata = nz(vec2(r3.r * .3, vP.y / 20. + r1.r * .12)).g, crack = smoothstep(.34, .62, r1.b) * .6 + smoothstep(.35, .7, r2.b) * .4;
    float fis = nz(vec2((vP.x + vP.z) / 7.2, vP.y / 36.)).b, fine = nz(vec2((vP.x - vP.z) / 2.4, vP.y / 6.)).b; crack = clamp(crack * .55 + smoothstep(.42, .72, fis) * .65 + smoothstep(.45, .75, fine) * .3 * near, 0., 1.);
    vec3 rock = mix(vec3(.40, .37, .35), vec3(.90, .85, .76), clamp(r1.r * .9 + (r2.g - .4) * .8 + (strata - .5) * .9, 0., 1.)); rock = mix(rock, vec3(.55, .42, .30), smoothstep(.55, .8, r3.g) * .4); rock *= 1. - .72 * crack;
    float ex = .35; vec3 M = normalize(G + vec3(r1.r - nz((px + ex) / 18.).r * w.x - nz((pz + ex) / 18.).r * w.z - a.r * w.y, (r2.r - .5) * .7, r2.g - .5) * vec3(3., 1., 1.) * .8);
    { float hgt = -crack * .85 + r1.r * 1.1 + r2.g * .35 + strata * .5; vec3 sx = dFdx(vP), sy = dFdy(vP), fn = normalize(cross(sx, sy)); fn *= sign(dot(fn, G)); vec3 r1_ = cross(sy, G), r2_ = cross(G, sx); float dt = dot(sx, r1_); vec3 gr = sign(dt) * (dFdx(hgt) * r1_ + dFdy(hgt) * r2_); M = normalize(abs(dt) * normalize(mix(G, fn, .55)) - gr * 1.1 * mid); }
    float ledge = smoothstep(.50, .66, r2.g * .5 + strata * .45 + G.y * .45 - .1);
    vec3 rc = lit(rock, M, V, vP, (1. - .5 * crack) * .9, .05, sh); rc = mix(rc, snowLit(normalize(G + vec3(0., .7, 0.)), V, vP, .9, sh, uSnowCol * .95), ledge * .9);
    c = mix(c, rc, rk);
  }
  gl_FragColor = vec4(air(c, vP), 1.);
}` });

// Trees, boulders, people, props and the things in your own hands. color.a is roughness; above 1 it glows.
export const solidMaterial = (o = {}) => new THREE.ShaderMaterial({
  uniforms: { ...U, uCap: { value: o.cap ?? 0 }, uPose: { value: new THREE.Vector4() }, uMap: { value: o.map || null } }, side: o.double ? THREE.DoubleSide : THREE.FrontSide,
  defines: { ...(o.hands ? { HANDS: 1 } : {}), ...(o.map ? { MAP: 1 } : {}), ...(o.sway ? { SWAY: 1 } : {}), ...(o.pose ? { POSE: 1 } : {}), ...(o.rock ? { ROCK: 1 } : {}), ...(o.crag ? { CRAG: 1 } : {}), ...(o.keep ? { KEEP: 1 } : {}) },
  vertexShader: /* glsl */`${VIN}
attribute vec4 color; varying vec4 vC; varying vec3 vP, vN, vO; uniform float uTime; uniform vec4 uPose; varying vec2 vUv;
void main() {
  vec3 p = position, n = normal; vC = color; vO = position; vUv = uv;
#ifdef POSE
  // crouch folds the knees forward; twist turns the shoulders
  float h = clamp(p.y / 1.75, 0., 1.), cr = uPose.x * .34; p.y -= cr * smoothstep(.04, .5, h); p.x += uPose.x * (.22 * sin(clamp(h * 2.1, 0., 1.) * 3.14159) - .10 * smoothstep(.5, 1., h));
  float tw = uPose.y * smoothstep(.42, .8, h), c = cos(tw), s = sin(tw); p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz;
#endif
  mat4 m = modelMatrix * IM; vec4 w = m * vec4(p, 1.);
#ifdef SWAY
  w.xz += sin(uTime * 1.7 + w.x * .3 + w.z * .21) * .012 * p.y;
#endif
  vP = w.xyz; vN = mat3(m) * n; gl_Position = projectionMatrix * viewMatrix * w;
#ifdef HANDS
  gl_Position.z = ((gl_Position.z / gl_Position.w * .5 + .5) * .04 - 1.) * gl_Position.w;
#endif
}`,
  fragmentShader: /* glsl */`${LIGHT}
varying vec4 vC; varying vec3 vP, vN, vO; varying vec2 vUv; uniform float uCap, uClear; uniform sampler2D uMap;
void main() {
  vec3 V = cameraPosition - vP; float dist = length(V);
#if !defined(KEEP) && !defined(HANDS)
  if (dist < uClear && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > smoothstep(uClear * .55, uClear, dist)) discard; // nothing gets between you and the chase view
#endif
  V /= dist; vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 G = N; vec3 alb = vC.rgb; float gl = clamp(1. - vC.a, 0., 1.), ao = 1.;
#ifdef MAP
  alb = texture(uMap, vUv).rgb;
#endif
#ifdef CRAG
  { // pale limestone: stained down its length, split by thin black joints
    float ds = 1. - smoothstep(60., 260., dist), u = dot(vP.xz, vec2(-G.z, G.x)) + (vP.x - vP.z) * .15; ao = vC.g;
    vec4 a = texture(uNoise, vec2(u / 5.2, vP.y / 26.)), b = texture(uNoise, vec2(u / 1.5, vP.y / 5.)), e = texture(uNoise, vP.xz / 24. + vP.y / 40.), g = texture(uNoise, vec2(u, vP.y) / 1.1);
    float joint = smoothstep(.50, .78, a.b) * .75 + smoothstep(.55, .85, b.b) * .45 * ds, hg = a.r * .9 + b.r * .5 + g.g * .16 - joint * .7;
    alb = mix(vec3(.74, .68, .59), vec3(1.10, 1.03, .90), clamp(a.r * .75 + b.g * .5 - .1, 0., 1.)); alb = mix(alb, vec3(.74, .53, .33), smoothstep(.56, .82, e.r) * .55); alb = mix(alb, vec3(.33, .34, .34), smoothstep(.60, .9, a.g) * .35); alb *= vC.r / max(vC.g, .01) * (1. - .55 * joint) * (.86 + .28 * g.g);
    vec3 sx = dFdx(vP), sy = dFdy(vP), p1 = cross(sy, G), p2 = cross(G, sx); float dt = dot(sx, p1); vec3 gr = sign(dt) * (dFdx(hg) * p1 + dFdy(hg) * p2); N = normalize(abs(dt) * G - gr * .55 * ds); gl = .04; ao *= 1. - .4 * joint;
  }
#elif defined(ROCK)
  vec4 a = texture(uNoise, vec2(vP.x + vP.z * .6, vP.y) / 5.), b = texture(uNoise, vec2(vP.z - vP.x * .5, vP.y) / 1.44); alb = mix(vec3(.36, .33, .31), vec3(.76, .71, .64), a.r * .7 + b.g * .4) * (1. - .6 * smoothstep(.4, .7, a.b)); N = normalize(N + (vec3(a.r, b.r, b.g) - .5) * .9);
#elif defined(HANDS)
  vec4 q = texture(uNoise, vO.xz * 7. + vO.y * 5.), w = texture(uNoise, vO.xz * 1.6 + vO.y * 1.3); float cloth = step(.85, vC.a), skin = step(.45, vC.a) * (1. - cloth); // grain in the leather, a weave in the cloth
  N = normalize(N + (vec3(q.r, q.g, q.b) - .5) * (.20 * skin + .10 * cloth)); alb *= 1. - skin * .30 * smoothstep(.45, .8, q.b) + (w.r - .5) * .16; if (cloth > .5) { vec2 k = sin(vO.xz * 1500.); alb *= .94 + .06 * k.x * k.y; }
#endif
#ifdef HANDS
  float sh = tap(uShadow1, (uSM1 * vec4(cameraPosition - uSun * -.8, 1.)).xyz, 1. / 1024.);
  ao = .75 + .25 * N.y;
#else
  float sh = sunlight(vP, G);
#endif
  vec3 c = lit(alb, N, V, vP, ao, gl, sh);
  c += alb * max(vC.a - 1., 0.) * mix(.8, 2.2, uNight);
  if (uCap > 0.) { vec4 n = texture(uNoise, vP.xz / 2.4 + vO.y * .2); float s = smoothstep(.45, .62, G.y * uCap + (n.r - .5) * .6 + (n.g - .5) * .35); c = mix(c, snowLit(normalize(mix(N, vec3(0., 1., 0.), .35)), V, vP, .95, sh, uSnowCol * .95), s); }
#ifdef HANDS
  gl_FragColor = vec4(c, 1.);
#else
  gl_FragColor = vec4(air(c, vP), 1.);
#endif
#ifdef KEEP
  gl_FragColor.a = 0.; // moves along with the camera, so motion blur leaves it alone
#endif
}` });

export const trackMaterial = () => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  vertexShader: `attribute vec3 info; varying vec3 vI, vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vI = info; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z -= .0004 * gl_Position.w; }`,
  fragmentShader: /* glsl */`${LIGHT} varying vec3 vI, vP; // across -1..1, strength, along
void main() { float a = abs(vI.x), n = texture(uNoise, vec2(vI.x * .15, vI.z * .4)).r, cut = 1. - smoothstep(.42, .62, a + (n - .5) * .3), lip = smoothstep(.45, .7, a + (n - .5) * .3) * (1. - smoothstep(.75, 1., a)); float sh = sunlight(vP, vec3(0., 1., 0.));
  vec3 dark = uSnowCol * (uSkyCol * .62 + uSunCol * sh * (.30 + .16 * n)), pale = uSnowCol * (uSkyCol + uSunCol * sh * .85); gl_FragColor = vec4(air(mix(dark, pale, step(cut, lip)), vP), max(cut * .85, lip * .75) * vI.y); }` });

export const sprayMaterial = () => new THREE.ShaderMaterial({ uniforms: { ...U, uPix: { value: 600 } }, transparent: true, depthWrite: false,
  vertexShader: `attribute vec4 dat; varying float vA; varying vec3 vP; varying float vK; uniform float uPix; void main() { vP = position; vA = dat.x; vK = dat.z; vec4 v = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(dat.y * uPix / max(-v.z, .1), 1., uPix * .5); if (-v.z < .25) vA *= smoothstep(.1, .25, -v.z); }`,
  fragmentShader: `${LIGHT} varying float vA; varying vec3 vP; varying float vK; void main() { vec2 q = gl_PointCoord - .5; float r = length(q) * 2.; if (r > 1.) discard; float n = vK > .5 ? 1. : texture(uNoise, gl_PointCoord * .16 + vK).r * 1.5 - .1; float a = vA * (vK > .5 ? smoothstep(1., .2, r) : smoothstep(1., .0, r) * smoothstep(.25, .85, n)); float sh = sunlight(vP, vec3(0., 1., 0.)); vec3 c = uSnowCol * (uSkyCol + uSunCol * sh * .8 + uSunCol * sh * pow(max(dot(normalize(vP - cameraPosition), uSun), 0.), 4.) * .8); gl_FragColor = vec4(air(c, vP), a); }` });

export const depthMaterial = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `${VIN} void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * IM * vec4(position, 1.); gl_Position.z = max(gl_Position.z, -1.); }`, fragmentShader: `void main() { gl_FragColor = vec4(1.); }` });
