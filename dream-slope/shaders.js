// One lighting model for everything: a sun with three shadow cascades, sky light, and air that thickens with distance.
import * as THREE from './three.module.min.js';
import { MALL, DRIFT, FLOOR } from './plaza-glsl.js';

export const U = { // shared by every material
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(.64, .60, -.06).normalize() }, uSunCol: { value: new THREE.Color() }, uSkyCol: { value: new THREE.Color() }, uBounce: { value: new THREE.Color() },
  uFogA: { value: new THREE.Color() }, uFogB: { value: new THREE.Color() }, uFogD: { value: 1 / 2600 }, uNight: { value: 0 }, uGlowP: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uGlowC: { value: Array.from({ length: 4 }, () => new THREE.Color()) }, uGlowR: { value: [1, 1, 1, 1] }, uSnowCol: { value: new THREE.Color(1, 1, 1) },
  uShadow0: { value: null }, uShadow1: { value: null }, uShadow2: { value: null }, uSM0: { value: new THREE.Matrix4() }, uSM1: { value: new THREE.Matrix4() }, uSM2: { value: new THREE.Matrix4() },
  uNoise: { value: null }, uFacade: { value: null }, uRelief: { value: null }, uClear: { value: 0 }, uGlow: { value: new THREE.Vector4() }, uPicA: { value: null }, uPicB: { value: null }, uSkyA: { value: null }, uSkyB: { value: null }, uSkyMix: { value: 0 }, uOff: { value: new THREE.Vector3() },
  uHall: { value: new THREE.Vector4(0, 480, 1, 0) }, uHallP: { value: new THREE.Vector4() }, uHallQ: { value: new THREE.Vector2() }, uHallX: { value: 0 }, uIn: { value: 0 }, uPane: { value: null }, uKow: { value: 0 }, uSigns: { value: null }, uBow: { value: new THREE.Vector4(0, -.425, -.905, 0) }, uWarp: { value: new THREE.Vector4() }, uBack: { value: new THREE.Vector4(0, 0, 0, -1e3) }, uPaper: { value: 0 },
  uGobo: { value: null }, uRayD: { value: new THREE.Vector3(0, 1, 0) }, uRayA: { value: new THREE.Vector3() }, uRayB: { value: new THREE.Vector3() }, uRayK: { value: new THREE.Vector4(1, 0, 0, 0) }, uRayS: { value: 0 }, uRayP: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uRayC: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, uRayT: { value: Array.from({ length: 6 }, () => new THREE.Vector2(1, 0)) }, uBore: { value: new THREE.Vector4(0, 1, 0, 1) }, uBoreMap: { value: null }, uStreet: { value: new THREE.Vector4() }, uStreetMap: { value: null }, uDeep: { value: null }, uDeepAt: { value: new THREE.Vector4() }, uBase: { value: null }, uPatch: { value: new THREE.Vector4(1e9, 1e9, 1, 1) }, // see snow.js
  uMall: { value: null }, uMallAt: { value: new THREE.Vector4() }, uMallP: { value: new THREE.Vector3() }, // the abandoned mall: see plaza-glsl.js
};

export const BAYER = `float bayer(vec2 p) { ivec2 i = ivec2(p) & 7; int x = i.x ^ i.y, y = i.y; return (float((x & 1) << 5 | (y & 1) << 4 | (x & 2) << 2 | (y & 2) << 1 | (x & 4) >> 1 | (y & 4) >> 2) + .5) / 64.; }`;
// what is in a beam from overhead, a little way from the middle of it: see beams.js. uRayK: how much of the sun is left, which picture, how strong, how much
// of the picture is left out. uRayS: it is water, so there are two of them, going different ways, and light only where they both have some
export const PICTURE = /* glsl */`uniform sampler2DArray uGobo; uniform vec4 uRayK; uniform float uRayS;
vec3 picture(vec2 u, float lod) { vec2 p = u * .5 + .5; vec3 g; if (uRayS > 0.) { p += uTime * vec2(.013, .006); vec2 w = (texture(uNoise, u * .21 + uTime * .006).rg - .5) * .22; float k = min(textureLod(uGobo, vec3(p + w, uRayK.y), lod).g, textureLod(uGobo, vec3(p.yx * 1.31 - uTime * vec2(.021, -.009) - w, uRayK.y), lod).g); return vec3(.72, 1.02, 1.0) * smoothstep(.45, .78 - lod * .06, k) * 2.6; } else g = textureLod(uGobo, vec3(p, uRayK.y), lod).rgb; g *= g * 4.; return g * max(1. - uRayK.w / max(dot(g, vec3(.3, .6, .1)), .001), 0.); }`;
// Light for the cathedral, the alley, the tunnels and the mall is a great deal for somebody's driver to work out, and it does so again for
// every shader that has it: it was nearly all of the wait the first time the page is opened. So what is only ever out of doors, or has a
// light of its own, is OUT and never has any of it. And whatever can go in there with you starts without the cathedral, the alley and the mall
// (NOHALL, and no MALL), which are a long way off yet, and gets them while you ride: see Ready.indoors. Out of doors the two draw the same
export const INDOORS = { all: false, list: [] }; // all: everything from the start
const later = m => { if (!INDOORS.all) { INDOORS.list.push({ m, mall: 'MALL' in m.defines }); indoors(INDOORS.list.at(-1), false); } return m; };
export function indoors({ m, mall }, on) { const d = m.defines; if (on) delete d.NOHALL; else d.NOHALL = 1; if (mall && on) d.MALL = 1; else delete d.MALL; m.needsUpdate = true; }
export const LIGHT = /* glsl */`
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow; ${BAYER}
#ifdef OUT
#define NOHALL
#endif
uniform float uTime, uFogD, uNight, uSkyMix; uniform vec3 uSun, uSunCol, uSkyCol, uBounce, uFogA, uFogB, uSnowCol, uOff;
uniform sampler2DShadow uShadow0, uShadow1, uShadow2; uniform mat4 uSM0, uSM1, uSM2; uniform sampler2D uNoise, uSkyA, uSkyB;
#define TAU 6.2831853
// a dot product can land a hair over 1 and a flat triangle has no direction; either one turns into a white blot on a real graphics card
vec3 unit(vec3 v, vec3 e) { float d = dot(v, v); return d > 1e-12 && d < 1e12 ? v * inversesqrt(d) : e; }
float facing(vec3 a, vec3 b) { return clamp(dot(a, b), 0., 1.); }
vec3 sane(vec3 c) { return vec3(c.r >= 0. && c.r < 24. ? c.r : c.r >= 24. ? 24. : 0., c.g >= 0. && c.g < 24. ? c.g : c.g >= 24. ? 24. : 0., c.b >= 0. && c.b < 24. ? c.b : c.b >= 24. ? 24. : 0.); }
vec3 skyTex(vec3 d) { vec2 q = vec2(atan(d.x, -d.z) / TAU + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5); return min(sane(mix(textureLod(uSkyA, q, 0.).rgb, textureLod(uSkyB, q, 0.).rgb, uSkyMix)), vec3(2.6)); } // the sun itself, seen in a far window, is a single blinding pixel
float tap(sampler2DShadow s, vec3 p, float t) { float a = 0., r = fract(52.9829189 * fract(dot(gl_FragCoord.xy + floor(fract(uTime) * 60.) * 5.588, vec2(.06711056, .00583715)))) * TAU; vec2 e = vec2(cos(r), sin(r)) * t; /* a turning cross, averaged from frame to frame into a soft edge */ a += texture(s, vec3(p.xy + e * .55, p.z)) + texture(s, vec3(p.xy - e * 1.7, p.z)); e = vec2(-e.y, e.x); a += texture(s, vec3(p.xy + e * 1.15, p.z)) + texture(s, vec3(p.xy - e * 2.2, p.z)); return a * .25; }
// the beams overhead, where they land: see beams.js. Worked out once for each bit of the picture, together with the shadows
${PICTURE} uniform vec3 uRayD, uRayA, uRayB, uRayC[6]; uniform vec4 uRayP[6]; uniform vec2 uRayT[6]; vec3 RAY = vec3(0.);
vec3 rayAt(vec3 P) { if (uRayP[0].w <= 0.) return vec3(0.); float best = 1.35; vec2 at = vec2(0.), T; vec3 C, D_; float R; // only the one you are deepest in, so that the picture is looked up once
  for (int i = 0; i < 6; i++) { vec4 F = uRayP[i]; if (F.w <= 0.) break; vec3 d = P - F.xyz; vec2 u = vec2(dot(d, uRayA), dot(d, uRayB)) / F.w; float q = length(u); if (q < best) { best = q; at = u; T = uRayT[i]; C = uRayC[i]; D_ = d; R = F.w; } }
  if (best >= 1.35) return vec3(0.); best += (texture(uNoise, D_.xz / 31. + R).r - .5) * .55 + (texture(uNoise, D_.xz / 7. + R).g - .5) * .2; if (best >= 1.) return vec3(0.); // it goes ragged and soft towards the edge
  vec3 c = picture(vec2(at.x * T.x - at.y * T.y, at.x * T.y + at.y * T.x), .6) * C * pow(1. - smoothstep(.12, 1., best), 1.3); c /= 1. + .30 * dot(c, vec3(.3, .6, .1)); return c * (mix(vec3(dot(uSunCol, vec3(.3, .6, .1))), uSunCol, .22) + .10); }
float sunlight(vec3 P, vec3 N) { RAY = rayAt(P);
  float k = 1. - max(dot(N, uSun), 0.);
  vec3 a = (uSM0 * vec4(P + N * (.03 + .07 * k), 1.)).xyz, b = (uSM1 * vec4(P + N * (.2 + .5 * k), 1.)).xyz, c = (uSM2 * vec4(P + N * (1. + 2.6 * k), 1.)).xyz;
  float s = 1.;
  if (all(lessThan(abs(b.xy - .5), vec2(.49))) && b.z < 1.) s = tap(uShadow1, b, 1. / 2048.);
  else if (all(lessThan(abs(c.xy - .5), vec2(.495))) && c.z < 1.) s = tap(uShadow2, c, 1. / 2048.);
  vec2 e = abs(a.xy - .5); if (all(lessThan(e, vec2(.49))) && a.z < 1.) s = min(s, mix(tap(uShadow0, a, 1. / 2048.), 1., smoothstep(.4, .49, max(e.x, e.y))));
  RAY *= s; // projected light is blocked by the same roofs as direct light
  return s;
}
// Air in two parts: a haze that takes the colour, then the contrast, out of things the further away they are, and a bright
// mist that everything below the run sinks into
// While somebody has touched something they shouldn't have, everything between two spheres wears the wrong paper: see dream.js
uniform vec4 uWarp, uBack; uniform float uPaper; // a dream's change of sky: how far it has got, how far the old one has got back, and which it is
vec3 print_(vec2 p, vec3 q) { // the four skies (see sky.js)
  if (uPaper < .5) { vec2 g = p / 5., id = floor(g), f = fract(g) - .5; if (mod(id.x + id.y, 2.) > .5) f = f.yx; float r = length(f), lid = .30 * (1. - pow(abs(f.x) / .46, 2.)), w = fwidth(g.x + g.y) + .01, e = smoothstep(-w, w, lid - abs(f.y)); vec2 look = .07 * vec2(sin(uTime * .7 + id.x), cos(uTime * .5 + id.y)); float R = length(f - look); vec3 c = mix(vec3(.95, .20, .36), vec3(1.05, .62, .20), step(.5, fract((id.x + id.y * 2.) * .25))); c = mix(c, vec3(.04, .02, .10), smoothstep(-w, w, .045 - abs(abs(f.y) - lid)) * step(abs(f.x), .47)); c = mix(c, vec3(1.05, 1., .86), e); c = mix(c, vec3(.05, .55, .60), e * smoothstep(w, -w, R - .19)); return mix(c, vec3(.01), e * smoothstep(w, -w, R - .085)); }
  if (uPaper < 1.5) { p += 1.1 * sin(p.yx * .45 + uTime * .35); vec2 g = p / 2.6, w = fwidth(g) + .02, s = sin(g * 3.14159); float k = smoothstep(-w.x - w.y, w.x + w.y, s.x * s.y * .6); return mix(vec3(.26, .07, .62), vec3(1.10, .80, .10), k); }
  if (uPaper < 2.5) { float h = q.y * .42 + 2.6 * texture(uNoise, q.xz / 90.).r + .8 * texture(uNoise, (q.xz + q.y) / 24.).g - uTime * .22, b = fract(h) * 4., w = fwidth(h) * 4. + .03; vec3 c = mix(vec3(.02, .05, .10), vec3(.05, .62, .55), smoothstep(1. - w, 1. + w, b)); c = mix(c, vec3(.70, 1.05, .18), smoothstep(2. - w, 2. + w, b)); c = mix(c, vec3(1.05, 1., .92), smoothstep(3. - w, 3. + w, b)); return mix(c, vec3(.02, .05, .10), smoothstep(4. - w, 4., b)); }
  float drip = texture(uNoise, vec2(p.x / 9., p.y / 160.)).g, run = smoothstep(.44, .52, drip + .12 * sin(p.y * .15)); return mix(vec3(1.05, .10, .07), vec3(.05, .01, .03), run);
}
uniform vec4 uBow; // a rainbow: which way its middle is, and how much of it there is
vec3 bell(vec3 x) { return exp(-x * x); } // never pow(x, 2.): below nought that is anything the card likes
vec3 bow(vec3 v) { // red outside, and a second one, fainter, the other way round
  float a = acos(clamp(dot(v, uBow.xyz), -1., 1.)), t = (a - .600) / .078, u = (.850 - a) / .100; vec3 k = vec3(.88, .60, .24), w = vec3(.24, .25, .27);
  vec3 one = bell((t - k) / w) + vec3(.35, 0., .3) * bell((t - vec3(.02, 0., .02)) / .14), two = bell((u - k) / w);
  return (one + two * .26 + .10 * smoothstep(.62, .50, a)) * uBow.w * smoothstep(-.10, .10, v.y);
}
vec3 bowed(vec3 c, vec3 b) { return c * (1. - .42 * max(b.r, max(b.g, b.b))) + b * (.16 + .42 * dot(c, vec3(.33))); } // against a bright sky it has to take some light away too, or there is no colour in it
// Inside the cathedral (see nave.js) there is no sun: only what comes through the coloured glass, the two doorways, and the candles.
// uHall: where the way in is, how long it is, which side the sun is on, whether there is one at all. The rest is how the run bends through it
uniform vec4 uHall, uHallP; uniform vec2 uHallQ; uniform float uHallX, uIn; uniform sampler2DArray uPane;
vec3 inHall(vec3 P) { float a = uHall.x - P.z; return vec3(P.x - uHallX - 48. * sin(uHallP.x + a * .0045) - 20. * sin(uHallP.y + a * .0127) - 5. * sin(uHallP.z + a * .031), P.y - uHallP.w + .25 * a - 5. * sin(uHallQ.x + a * .017) - 2.5 * sin(uHallQ.y + a * .043), a); }
float within(vec3 q) { return uHall.w * smoothstep(-5., 3., q.z) * (1. - smoothstep(uHall.y - 3., uHall.y + 5., q.z)) * (1. - smoothstep(14.6, 14.9, abs(q.x))) * (1. - smoothstep(27., 28., q.y)); }
vec3 pane(float a, float v, float blur) { // the high windows, by how far along and how far up
  float b = floor(a / 8.), s = a - b * 8., y = max(v - 18., 0.), w = sqrt(max(18.42 - y * y, 0.)) - 1.79, e = .04 + blur * .05; if (a < 0. || a > uHall.y) return vec3(0.);
  float m = smoothstep(e, -e, abs(s - 4.) - w) * smoothstep(-e, e, v - 13.4) * smoothstep(e, -e, v - 21.9), bar = abs(fract((s - 1.5) / 1.25 + .5) - .5) * 1.25; if (m <= 0.) return vec3(0.); vec3 c = textureLod(uPane, vec3((s - 1.5) / 5., (v - 13.4) / 8.5, mod(b, 4.)), blur).rgb; c *= c; c = max(mix(vec3(dot(c, vec3(.33))), c, 1.35), 0.); return c * m * mix(1., smoothstep(.03, .10 + blur * .03, bar), step(y, .01));
}
// The alley (alley.js) is lit by its signs and its shops, and a little sky down the middle. uSigns: a column for each 8 m, with the
// colour and height of the sign on each side, and then the colour and strength of what comes out of the shop under it
uniform float uKow; uniform sampler2D uSigns;
vec4 sign4(float b, int row) { return texelFetch(uSigns, ivec2(int(clamp(b, 0., 59.)), row), 0); }
vec3 kowLight(vec3 q, vec3 N, float soft) {
  float c = floor(q.z / 8.), up = N.y * .5 + .5; vec3 E = uSkyCol * (.022 + .24 * smoothstep(4., 32., q.y)) * (.4 + .6 * up) + uSkyCol * (exp(-max(q.z, 0.) / 13.) * (.5 + .5 * N.z) + exp(-max(uHall.y - q.z, 0.) / 17.) * (.5 - .5 * N.z)) * .8;
  for (int i = 0; i < 6; i++) { float b = c + float(i / 2) - 1., sd_ = (i & 1) == 0 ? -1. : 1.; if (b < 0. || b > 59.) continue; vec4 S = sign4(b, i & 1); vec3 d = vec3(sd_ * 6.2 - q.x, S.a - q.y, q.z - b * 8. - 4.); d.y = sign(d.y) * max(abs(d.y) - 2.8, 0.); float l = dot(d, d); E += S.rgb * mix(max(dot(N, d) * inversesqrt(l + .01), 0.), .5, .30 + .45 * soft) * 13. / (2.5 + l); }
  for (int i = 0; i < 2; i++) { float sd_ = i == 0 ? -1. : 1.; vec4 F = sign4(c, 2 + i); vec3 d = vec3(sd_ * 9.0 - q.x, 2.3 - q.y, q.z - clamp(q.z, c * 8. + 1., c * 8. + 7.)); float l = dot(d, d); E += F.rgb * F.a * mix(max(dot(N, d) * inversesqrt(l + .01), 0.), .5, .25 + .4 * soft) * 3.4 / (1.1 + l); }
  return E;
}
vec3 kowGloss(vec3 q, vec3 R, float sharp) { // signs drawn out into long streaks in anything wet
  float c = floor(q.z / 8.); vec3 o = vec3(0.); vec2 h = normalize(R.xz + 1e-5); for (int i = 0; i < 8; i++) { float b = c + float(i / 2) * (R.z < 0. ? 1. : -1.), sd_ = (i & 1) == 0 ? -1. : 1.; if (b < 0. || b > 59.) continue; vec4 S = sign4(b, i & 1); vec3 d = vec3(sd_ * 6.2 - q.x, S.a - q.y, q.z - b * 8. - 4.); float l = length(d.xz), e = atan(d.y, l) - atan(R.y, length(R.xz)); o += S.rgb * pow(max(dot(h, d.xz / l), 0.), sharp * 9.) * exp(-e * e * 5.) / (1. + l * .06); } return o; }
vec3 kowMist(float z) { return (texture(uSigns, vec2(z / 512., .125)).rgb + texture(uSigns, vec2(z / 512., .375)).rgb) * .5; }
vec3 hallLight(vec3 q, vec3 N, float soft) {
  if (uKow > 0.) return kowLight(q, N, soft);
  float day = 1. - uNight, sd_ = uHall.z, up = N.y * .5 + .5; vec3 sun = uSunCol * mix(1., 1.6, uNight);
  vec3 E = uSkyCol * (.125 + .075 * up) * (.7 + .3 * smoothstep(0., 14., q.y)) + sun * .012;
  { float b = floor(q.z / 8.); vec3 g = mix(textureLod(uPane, vec3(.5, .5, mod(b, 4.)), 8.).rgb, textureLod(uPane, vec3(.5, .5, mod(b + (fract(q.z / 8.) > .5 ? 1. : 3.), 4.)), 8.).rgb, abs(fract(q.z / 8.) - .5)); E += g * g * (uSkyCol + sun * .45) * .42 * (.55 + .45 * N.x * sd_ + .25 * N.y) * smoothstep(-6., 16., q.y); } // each bay takes on the colour of its glass
  vec3 L = vec3(.55 * sd_, .80, -.24); float k = (9.2 - q.x * sd_) / .55; if (k > 0. && k < 40.) E += pane(q.z + .24 * k, q.y + .80 * k, 1.2 + k * .09) * sun * 1.25 * mix(max(dot(N, L), 0.), 1., soft);
  E += uSkyCol * (exp(-max(q.z, 0.) / 13.) * (.5 + .5 * N.z) + exp(-max(uHall.y - q.z, 0.) / 17.) * (.5 - .5 * N.z)) * .75;
  float cell = floor(q.z / 8. + .5); vec3 warm = vec3(1., .50, .17); float I = 0.; // candles at every pier, both sides, and the nearest of the rings
  for (int i = 0; i < 4; i++) { float s = i < 2 ? 1. : -1., c = cell + ((i & 1) == 0 ? 0. : (q.z / 8. > cell ? 1. : -1.)), f = .86 + .14 * sin(uTime * 9. + c * 37. + s * 5.) * sin(uTime * 13.7 + c * 11.); vec3 d = vec3(s * 8.3 - q.x, 2.95 - q.y, (q.z - c * 8.)); float l = dot(d, d); I += f * mix(max(dot(N, d) * inversesqrt(l + .01), 0.), .5, .30 + soft * .5) / (.35 + l); }
  if (abs(q.x) > 8.7 && q.y < 9.) { vec3 d = vec3(sign(q.x) * 9.15 - q.x, 1.7 - q.y, fract(q.z / 8.) * 8. - 4.); float l = dot(d, d); E += warm * (.3 + .7 * max(dot(N, d) * inversesqrt(l + .01), 0.)) / (.9 + l) * 2.6; } // and at the feet of whoever is in the arch
  E += warm * I * mix(1.5, 2.3, uNight);
  { float c = floor(q.z / 16.) * 16. + 4.; c += q.z - c > 8. ? 16. : 0.; vec3 d = vec3(-q.x, 11. - q.y, q.z - c); float l = dot(d, d); E += warm * (.35 + .65 * max(dot(N, d) * inversesqrt(l + .01), 0.)) / (9. + l) * mix(3.2, 7., uNight); }
  return E;
}
// Inside one of the railway's tunnels (tunnel.js) there is what comes in at the two ends, slanting, and a pair of lanterns every 16 m.
// uBore: where its upper end is, how long it is, whether there is one near, and 1 if the train comes in at the upper end, -1 if it goes out at the lower.
// The map has where the middle of the floor is every 4 m, for your way through and for the train's. The end that is only yours has glass in the top of it
uniform vec4 uBore; uniform sampler2D uBoreMap;
#define BORE_W 4.4
#define BORE_S 6.4
float arched(vec2 p) { return p.y > BORE_S ? length(vec2(p.x, p.y - BORE_S)) - BORE_W : abs(p.x) - BORE_W; }
vec4 boreAt(float a) { float f = clamp((a + 24.) / 4., 0., 78.99); int i = int(f); return mix(texelFetch(uBoreMap, ivec2(i, 0), 0), texelFetch(uBoreMap, ivec2(i + 1, 0), 0), fract(f)); }
float bored(vec3 P, float more, out vec4 q) { // q: across from the middle, up from the floor, along, and across from the middle of the train's way
  float a = uBore.x - P.z; q = vec4(0.); if (uBore.z <= 0. || a < -.6 || a > uBore.y + .6) return 0.; vec4 m = boreAt(a); q = vec4(P.x - m.x, P.y - m.y, a, P.x - m.z);
  return min(arched(q.xy), arched(vec2(q.w, P.y - m.w))) < more && q.y > -7. ? smoothstep(-.6, .3, a) * smoothstep(-.6, .3, uBore.y - a) : 0.; }
float beyond(vec4 q) { return abs(q.w) < abs(q.x) - .05 ? smoothstep(205., 165., uBore.w > 0. ? q.z : uBore.y - q.z) : 1.; } // round the bend, where the train goes, it is as dark as it can be
vec3 mouth(vec2 p, float d, float glass, float blur) { // what comes through the end d metres away to a place in here
  p += vec2(.10, .46) * d; float e = .06 + d * .02 + blur, k = smoothstep(e, -e, arched(p)); if (d < 0. || k <= 0.) return vec3(0.); vec3 c = vec3(1.);
  if (glass > 0. && p.y > 6.) { c = textureLod(uPane, vec3(p.x / 8.8 + .5, (p.y - 6.4) / 8.8 + .5, 4.), 1.5 + d * .06 + blur * 3.).rgb; c *= c; c = max(mix(vec3(dot(c, vec3(.33))), c, 1.5), 0.) * 1.7 * smoothstep(6.15, 6.45, p.y); }
  return c * k * exp(-d / 46.);
}
vec3 boreSun() { return uSunCol * mix(.85, 1.7, uNight) + uSkyCol * .35; }
vec3 boreLight(vec4 q, vec3 N, float soft) {
  float a = max(q.z, 0.), b = max(uBore.y - q.z, 0.), up = N.y * .5 + .5; vec3 warm = vec3(1., .50, .17), sun = boreSun(); vec2 g = uBore.w > 0. ? vec2(0., 1.) : vec2(1., 0.);
  vec3 E = uSkyCol * .05 + warm * .035 + uSkyCol * (exp(-a / 15.) * (.5 + .5 * N.z) + exp(-b / 15.) * (.5 - .5 * N.z)) * .9;
  if (a < 26.) E += mouth(q.xy, a, g.x, .1) * sun * mix(max(dot(N, vec3(.09, .42, .90)), 0.) + .25 * up, 1., soft); if (b < 26.) E += mouth(q.xy, b, g.y, .1) * sun * mix(max(dot(N, vec3(.09, .42, -.90)), 0.) + .25 * up, 1., soft);
  float x = abs(q.x) < abs(q.w) ? q.x : q.w, c = floor(q.z / 16.), I = 0.; for (int i = 0; i < 6; i++) { float n = c + float(i / 2) - 1., s = (i & 1) == 0 ? -1. : 1., f = .88 + .12 * sin(uTime * 8. + n * 37. + s * 5.) * sin(uTime * 12.3 + n * 11.); vec3 d = vec3(s * 3.95 - x, 3.7 - q.y, q.z - n * 16. - 8.); float l = dot(d, d); I += f * mix(max(dot(N, d) * inversesqrt(l + .01), 0.), .5, .25 + soft * .5) / (1.7 + l); }
  return (E + warm * I * mix(6., 7., uNight)) * beyond(q);
}
#ifdef MALL
${MALL}
#endif
vec3 air(vec3 c, vec3 P) {
#ifdef MALL
  { float all; c = mallMist(c, P, all); if (all > .99) return sane(c); }
#endif
#ifndef OUT
  if (uBore.z > 0.) { vec4 q; if (bored(P, .7, q) > 0.) c *= beyond(q); }
#endif
  vec3 v = P - cameraPosition; float d = max(length(v), 1e-4), dy = v.y; v /= d;
#ifndef NOHALL
  if (uIn > 0.) { vec3 q = inHall(P); float w = within(q) * uIn; if (uKow > 0.) { if (w > 0.) { vec3 m = kowMist(q.z) * .15 * exp(-max(q.y - 6., 0.) / 11.) + uSkyCol * mix(.045, .40, smoothstep(5., 28., q.y)); vec3 k = mix(c, m, 1. - exp(-pow(d / 260., 1.25))); if (w > .99) return sane(k); c = mix(c, k, w); } } else if (w > .99) return sane(mix(c, uSkyCol * .10 + uSunCol * .02 + vec3(.05, .024, .010) * (1. + uNight), 1. - exp(-d / 560.))); } // old smoke
#endif
 
  float high = clamp(1. - dy / 1700., .55, 1.35), f = 1. - exp(-pow(d * uFogD * high, 1.18)), g = facing(v, uSun);
  float a0 = 1.35, a1 = clamp((dy + 190.) / 140., -3.2, 6.), da = a1 - a0, deep = abs(da) < .01 ? exp(-a0) : (exp(-a0) - exp(-a1)) / da, m = 1. - exp(-d * deep * uFogD * 1.5);
  vec3 far = mix(uFogB, uFogA, smoothstep(-.30, .16, v.y)), near = mix(uFogB, far, .35) * .82; vec3 a = mix(near, far, smoothstep(.12, .75, f)); a += uSunCol * (pow(g, 6.) * .20 + pow(g, 40.) * .30);
  c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1. - .45 * f); c = mix(c, a, f * .965);
  if (uBow.w > 0.) c = bowed(c, bow(v) * smoothstep(.15, .55, f) * .85); // it stands in the air between here and there, so far things are behind it
  return sane(mix(c, mix(uFogB, uFogA, .72) * 1.06 + uSunCol * pow(g, 8.) * .10, m * .9));
}
vec3 rays(vec3 N) { return RAY * (max(dot(N, uRayD), 0.) * .8 + .2); }
vec3 litOut(vec3 alb, vec3 N, vec3 V, vec3 P, float ao, float gloss, float sh) {
  float nl = max(dot(N, uSun), 0.); vec3 h = unit(uSun + V, N);
  vec3 amb = mix(uBounce, uSkyCol, N.y * .5 + .5);
  vec3 c = alb * (uSunCol * nl * sh * uRayK.x + amb * ao + rays(N));
  float fr = pow(1. - facing(N, V), 5.);
  c += uSunCol * sh * nl * pow(facing(N, h), mix(8., 220., gloss)) * gloss * .9;
  c += uSkyCol * fr * (.05 + gloss * .4) * ao;
  return c;
}
vec3 litIn(vec3 q, vec3 alb, vec3 N, vec3 V, float ao, float gloss) {
  if (uKow > 0.) { vec3 c = alb * kowLight(q, N, 0.) * ao; if (gloss > .02) c += kowGloss(q, reflect(-V, N), mix(.6, 9., gloss)) * gloss * (.10 + .9 * pow(1. - facing(N, V), 4.)) * ao * 2.2; return c; }
  vec3 c = alb * hallLight(q, N, 0.) * ao; if (gloss > .02) { vec3 r = reflect(-V, N); float fr = .04 + .96 * pow(1. - facing(N, V), 5.), s = mix(4., 60., gloss); c += (vec3(1., .5, .17) * (pow(max(dot(r, normalize(vec3(sign(q.x) * 8.3 - q.x, 2.95 - q.y, q.z - floor(q.z / 8. + .5) * 8.))), 0.), s) * .5) + uSkyCol * (pow(max(-r.z, 0.), s) * .7 + smoothstep(.1, .5, r.y) * smoothstep(.95, .4, r.y) * .10)) * gloss * (fr * 2. + .12) * ao; } return c;
}
vec3 lit(vec3 alb, vec3 N, vec3 V, vec3 P, float ao, float gloss, float sh) {
  float w = 0.; vec3 c = vec3(0.);
#ifdef MALL
  if (uMallAt.w > 0.) { vec3 q = inMall(P); w = mallIn(q); if (w > 0.) c = mallLit(P, q, alb, N, V, ao, gloss, sh); }
#endif
#ifndef OUT
  if (w <= 0. && uBore.z > 0.) { vec4 q; w = bored(P, .7, q); if (w > 0.) { c = alb * boreLight(q, N, 0.) * ao; if (gloss > .02) { vec3 r = reflect(-V, N); float s = mix(5., 50., gloss), fr = .05 + .95 * pow(1. - facing(N, V), 5.); c += (boreSun() * (pow(max(r.z, 0.), s) * exp(-q.z / 34.) + pow(max(-r.z, 0.), s) * exp((q.z - uBore.y) / 34.)) + vec3(1., .5, .17) * .10 * pow(max(dot(r, normalize(vec3(sign(q.x) * 3.95 - q.x, 3.7 - q.y, q.z - floor(q.z / 16.) * 16. - 8.))), 0.), s)) * gloss * (fr * 2. + .1) * ao * beyond(q); } } }
#endif
#ifndef NOHALL
  if (w <= 0. && uHall.w > 0.) { vec3 q = inHall(P); w = within(q); if (w > 0.) c = litIn(q, alb, N, V, ao, gloss); }
#endif
  if (w >= .999) return c;
  vec3 o = litOut(alb, N, V, P, ao, gloss, sh); return w > 0. ? mix(o, c, w) : o;
}
vec3 snowOut(vec3 N, vec3 V, vec3 P, float ao, float sh, vec3 alb) { // light goes into snow, wanders about, and comes back out bluer
  float nl = dot(N, uSun), w = max((nl + .35) / 1.35, 0.);
  vec3 c = alb * (rays(N) + uSunCol * mix(max(nl, 0.), w * w, .5) * sh * uRayK.x + mix(uBounce, uSkyCol, N.y * .5 + .5) * ao * 1.08);
  c += alb * uSkyCol * vec3(.02, .09, .20) * (1. - clamp(nl, 0., 1.) * sh) * ao; // what is left in the hollows and shadows
  float far = length(P - cameraPosition);
  if (far < 90. && sh > .05) { // crystals facing the right way: the grid coarsens with distance so that each one is about a pixel, however far off
    float l = log2(max(far, 2.) * .55), k = floor(l), m = l - k; vec2 p = P.xz + P.y * .37; float e = exp2(-k) * .62, turn = dot(V, vec3(23., 11., 19.));
    float g0 = fract(texture(uNoise, p * e).a * 7.3 + turn), g1 = fract(texture(uNoise, p * e * .5 + .37).a * 7.3 + turn);
    float lobe = .10 + .90 * pow(facing(unit(uSun + V, N), N), 6.); c += uSunCol * sh * lobe * (smoothstep(.955, 1., g0) * (1. - m) + smoothstep(.955, 1., g1) * m) * .8 * smoothstep(90., 40., far);
  }
  return c;
}
vec3 snowLit(vec3 N, vec3 V, vec3 P, float ao, float sh, vec3 alb) {
  float w = 0.; vec3 c = vec3(0.);
#ifdef MALL
  if (uMallAt.w > 0.) { vec3 q = inMall(P); w = mallIn(q); if (w > 0.) c = mallSnow(P, q, N, V, alb, ao, sh); }
#endif
#ifndef OUT
  if (w <= 0. && uBore.z > 0.) { vec4 q; w = bored(P, .7, q); if (w > 0.) c = alb * boreLight(q, N, .3) * ao * 1.05; }
#endif
#ifndef NOHALL
  if (w <= 0. && uHall.w > 0.) { vec3 q = inHall(P); w = within(q); if (w > 0.) { vec3 E = hallLight(q, N, .35); c = alb * mix(vec3(dot(E, vec3(.3, .5, .2))), E, uKow > 0. ? .68 : 1.) * ao * 1.05; if (uKow > 0.) { float ice = smoothstep(.36, .74, texture(uNoise, vec2(P.x / 4.3, P.z / 21.)).g + .16 * texture(uNoise, P.xz / 1.1).r - .06) * smoothstep(7.8, 5., abs(q.x)); c = mix(c, c * .70, ice); c += kowGloss(q, reflect(-V, normalize(N + vec3(0., 1.6, 0.))), 4.) * ice * (.05 + .85 * pow(1. - facing(N, V), 3.)) * .9; } float far = length(P - cameraPosition); if (far < 40.) { float g = fract(texture(uNoise, (P.xz + P.y * .37) * .45).a * 7.3 + dot(V, vec3(23., 11., 19.))); c += E * smoothstep(.965, 1., g) * 1.6 * smoothstep(40., 8., far); } } }
#endif
  if (w >= .999) return c;
  vec3 o = snowOut(N, V, P, ao, sh, alb); return w > 0. ? mix(o, c, w) : o;
}`;

const VIN = /* glsl */`
#ifdef USE_INSTANCING
mat4 im_() { mat4 m = instanceMatrix; m[0][3] = m[1][3] = m[2][3] = 0.; return m; } // the bottom row is spare: it says what part of a dissolve this one is in
#define IM im_()
#else
#define IM mat4(1.)
#endif
`;

const DITHER = 'bayer(gl_FragCoord.xy)'; // things come and go a grain at a time, in the old way: a small square of thresholds, repeated
export const cityMaterial = (bake, fade, overgrown = 0) => new THREE.ShaderMaterial({
  uniforms: bake ? { ...U, uPass: { value: 0 }, uFace: { value: new THREE.Matrix3() } } : U, defines: { OUT: 1, ...(bake ? { BAKE: 1 } : {}), ...(fade ? { FADE: 1 } : {}), OVERGROWN: overgrown.toFixed(3) }, side: THREE.DoubleSide,
  vertexShader: /* glsl */`${VIN}
attribute vec4 misc, tint; varying vec3 vP, vN; varying vec2 vUv; flat varying vec4 vM; varying vec4 vT; varying float vS;
#ifdef FADE
flat varying vec2 vShow;
#endif
void main() {
#ifdef FADE
  vShow = vec2(instanceMatrix[0][3], instanceMatrix[1][3]);
#endif
  mat4 m = modelMatrix * IM; vec4 w = m * vec4(position, 1.); vP = w.xyz; mat3 r = mat3(m); vS = length(r[0]); vN = r * normal.xyz; vUv = uv; vM = misc; vT = tint;
  vec3 q = floor((m[3].xyz) / 80. + .5); vM.y = mod(misc.y + q.x * 37. + q.z * 91. + q.y * 53., 256.);
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
  fragmentShader: /* glsl */`${LIGHT}
uniform sampler2DArray uFacade, uRelief, uPicA, uPicB; uniform float uPass; uniform mat3 uFace;
// somebody is in, here and there, whatever the hour: a few houses at a time, the same ones near and far. It repeats evenly into 720, as the towns do
float home(vec3 p) { vec2 q = vec2(p.x + p.z, p.y * 2.) / 90.; return smoothstep(.49, .54, texture(uNoise, q).r * .5 + texture(uNoise, q * 3. + .37).g * .5); }
// what grows on them, down from the ledges and in long streaks. Whole quarters are thick with it and others have none
vec2 moss(vec3 p) { float a = p.x + p.z; vec4 d = texture(uNoise, vec2(a / 24., p.y / 144.)), f = texture(uNoise, vec2(a, p.y) / 5.); float w = texture(uNoise, vec2(a, p.y) / 240.).r; if (OVERGROWN > 0.) w = mix(.5, w, .3); return vec2(w * .95 + d.g * .40 + f.r * .20 + OVERGROWN, f.g); }
vec3 mossy(vec3 al, vec2 m, float keep, out float k) { k = smoothstep(.86, .94, m.x) * keep; return mix(al, mix(vec3(.030, .052, .016), vec3(.150, .200, .050), m.y * m.y * 1.7) * (.70 + 1.3 * smoothstep(.02, .5, dot(al, vec3(.33)))), k * .92); }
varying vec3 vP, vN; varying vec2 vUv; flat varying vec4 vM; varying vec4 vT; varying float vS;
float h1(vec3 p) { return fract(sin(dot(p, vec3(12.98, 78.23, 37.72))) * 43758.55); }
#ifdef FADE
flat varying vec2 vShow;
#endif
void main() {
#ifdef FADE
  { float q = ${DITHER}; if (q < vShow.x || q >= vShow.y) discard; }
#endif
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist;
  vec3 N = unit(vN, vec3(0., 1., 0.)); float layer = floor(vM.x + .5);
  if (layer > 26.5 && layer < 28.5) { // glass tube on a dark board. Each has its own moment at dusk, and one or two in ten can't hold it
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
    float calm = smoothstep(210., 1350., dist); vec4 a = texture(uPicA, vec3(vUv, layer - 64.), 0.15 + 1.55 * calm), b = texture(uPicB, vec3(vUv, layer - 64.), 0.15 + 1.55 * calm); // Average light coverage as well as paint so single windows stop flashing at distance.
    vec4 block = textureLod(uPicA, vec3(vUv, layer - 64.), 6.);
    a = mix(a, block, vec4(vec3(.62), .80) * calm); /* far off a street is one colour with a few lights in it, not a hundred windows */ vec3 px = dFdx(vP), py = dFdy(vP); vec2 qx = dFdx(vUv), qy = dFdy(vUv); vec3 T = unit(px * qy.y - py * qx.y, vec3(0.)), B = unit(py * qx.x - px * qy.x, vec3(0.)); float sg = sign(qx.x * qy.y - qx.y * qy.x); vec2 m = b.xy * 2. - 1.;
    vec3 M = unit((T * m.x + B * m.y) * sg + N * sqrt(max(1. - dot(m, m), .05)), N), al = a.rgb * a.rgb * 1.32; M = unit(mix(M, N, .7 * calm), N); float ao = mix(b.z * (.6 + .4 * b.z), .82, .6 * calm), s = sunlight(vP, N), gk; al = max(mix(vec3(dot(al, vec3(.3, .55, .15))), al, 1.45 + .35 * calm), 0.); /* a photograph of a photograph loses its colours */ al = mossy(al, moss(vP), (1. - smoothstep(.1, .4, a.a)) * (1. - b.w), gk);
    vec3 in_ = mix(vec3(1.), vec3(2.5, 1.75, 1.05), home(vP) * (1. - uNight)), c = mix(lit(al * (1. - a.a), M, V, vP, ao, .05, s), snowLit(M, V, vP, ao, s, uSnowCol * .9), b.w) + al * a.a * in_ * mix(.45, 3.4, max(smoothstep(.0, .22, uNight * 1.12 - .85 * texture(uNoise, vec2(vP.x + vP.z, vP.y * 2.) / 720.).a), home(vP))); /* street by street */
    gl_FragColor = vec4(air(c, vP), 1.); return;
  }
#endif
  float near = 1. - smoothstep(120., 420., dist / vS); vec4 t = texture(uFacade, vec3(vUv, layer), -.55 * near), rl = texture(uRelief, vec3(vUv, layer));
  float sign_ = step(12.5, layer) * step(layer, 13.5) + step(28.5, layer) * step(layer, 29.5), stain = step(23.5, layer) * step(layer, 26.5) + step(30.5, layer); float wash_ = floor(vM.w + .5); vec3 spill = vec3(0.); if (wash_ > 1.5 && wash_ < 7.5) { spill = wash_ < 2.5 ? vec3(1., .10, .36) : wash_ < 3.5 ? vec3(.06, .78, 1.) : wash_ < 4.5 ? vec3(1., .50, .08) : wash_ < 5.5 ? vec3(1., .07, .05) : wash_ < 6.5 ? vec3(.12, 1., .46) : vec3(.58, .22, 1.); spill *= exp(-abs(vUv.x * 12. - 2.2) / 3.4) * smoothstep(-.1, .4, vUv.y) * smoothstep(.25, .8, uNight); }
  vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv); // tangent frame from the screen
  vec3 T = dx * uy.y - dy * ux.y, B = dy * ux.x - dx * uy.x; float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  vec2 rn = (rl.xy * 2. - 1.) * near * 1.3; float det = sign(ux.x * uy.y - ux.y * uy.x);
  vec3 G = N; N = unit(N + (T * rn.x + B * rn.y) * inv * det, N);
  float hs = h1(vec3(vM.y, layer, 3.)); vec3 wash = mix(vec3(1.), mix(vec3(1.18, .92, .62), hs > .5 ? vec3(.68, .90, 1.10) : vec3(1.16, .70, .58), fract(hs * 7.)), .8 * fract(hs * 13.)) * (.72 + .36 * fract(hs * 29.));
  vec3 alb = t.rgb * mix(vT.rgb * mix(mix(vec3(1.), wash, .6), vec3(1.), sign_), vec3(1.), t.a * .9); float pale = step(13.5, layer) * step(layer, 18.5); float tiles = step(18.5, layer) * step(layer, 20.5); alb = mix(mix(alb, alb * alb * 1.3, .22 - .2 * tiles), t.rgb * mix(vT.rgb, vec3(1.), t.a) * 1.35, pale);
  vec2 fw = fwidth(vUv * 4.); float tiny = smoothstep(.35, 1.1, max(fw.x, fw.y));
  vec4 n = texture(uNoise, (abs(G.y) > .6 ? vP.xz : vec2(vP.x + vP.z, vP.y * .35)) / 45. / vS), n2 = texture(uNoise, (vP.xz + vP.y) / 7.2 / vS);
  float ao = vT.a * mix(1., rl.z, near);
  alb *= mix(1., .55 + .75 * n.r, .75) * mix(vec3(1.), vec3(.86, .9, .8), smoothstep(.5, .75, n.g) * (1. - vT.a));
  float glass = t.a * (1. - sign_), gk = 0.;
#ifndef BAKE
  alb = mossy(alb, moss(vP), (1. - glass) * (1. - sign_), gk);
#endif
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
    float in_ = max(uNight, home(vP) * (1. - stain)), lot = mix(.10, .46, in_), on = mix(step(fract(q * 17.3), lot), lot * .62, tiny); lamp = mix(mix(lamp, vec3(.98, .74, .52), tiny), t.rgb * 1.5, stain); on = mix(on, mix(.55, 1.15, uNight), stain); vec2 f = fract(vUv * 4.);
    c += lamp * on * glass * (.35 + .9 * f.y) * (.55 + .6 * n2.g) * mix(vec3(.35), mix(vec3(3.6, 2.6, 1.6), vec3(1.5), uNight), in_) * (t.r + t.g + t.b + .5) * .8;
  } else c = lit(alb, N, V, vP, ao, .1, sh);
  c += t.rgb * vM.w / 255. * mix(.35, 1.7, uNight) * (sign_ * (.8 + .2 * step(.04, fract(sin(floor(uTime * 9.) + vM.y * 3.1) * 91.7))) + (1. - sign_) * t.a);
  if (snow > .01) { float rim = 1. - smoothstep(.5, .66, cover); vec3 M = normalize(mix(G, N, .2) + (vec3(n2.r, n2.g, n.g) - .5) * (.3 + .9 * rim)); c = mix(c, snowLit(M, V, vP, ao, sh, uSnowCol * .92), snow); }
  c += spill * (alb + .05) * 1.5;
  gl_FragColor = vec4(air(c, vP), 1.);
}` });

// How far the snow has been pressed down (below 0) or heaped up (above) round the player, and how much to believe it here
const DEEP = /* glsl */`uniform sampler2D uDeep; uniform vec4 uDeepAt; float known(vec2 p) { vec2 q = abs(p - uDeepAt.xy); return uDeepAt.z * (1. - smoothstep(19.5, 23., max(q.x, q.y))); } float deep(vec2 p) { return textureLod(uDeep, p / 48., 0.).r; }`;
// Only snow gives under a board. Here is what doesn't: rock, bare earth and the floor of the mall. a, b and big are the coarse noises, G which way the hill faces, and T is vT.
// bareness in terrain.js does the same sums, for the spray and for how deep you sit
const HARD = /* glsl */`float rocky(vec3 G, vec4 a, vec4 b) { return smoothstep(.34, .47, 1. - G.y + (a.g - .5) * .22 + (b.r - .5) * .2); }
float barren(vec3 G, vec4 T, vec4 a, vec4 b, vec4 big, float edge) { return (1. - smoothstep(.1, .29, T.w)) * smoothstep(.95, 1.09, big.g * .50 + a.r * .55 + b.r * .28 + .26 * smoothstep(.07, .24, 1. - G.y)) * smoothstep(T.z + 1.4, T.z + 5., edge); }
float gives(float rock, float bare, float tile) { return 1. - smoothstep(.15, .6, max(max(rock, bare), tile)); }
`;
export const terrainMaterial = (patch = false) => later(new THREE.ShaderMaterial({
  uniforms: { ...U, uShow: { value: new THREE.Vector2(0, 1) } }, defines: patch ? { PATCH: 1, MALL: 1 } : { MALL: 1 },
  vertexShader: /* glsl */`precision highp float; varying vec3 vP, vN; varying vec4 vT; varying float vD; uniform vec4 uPatch;
#ifdef PATCH
${DEEP}${HARD}uniform sampler2D uNoise, uBase;
#ifdef MALL
${DRIFT}
#else
float mallTiled(vec3 P) { return 0.; }
#endif
vec4 hill(vec2 p) { vec2 q = p / .6, f = fract(q); ivec2 i = ivec2(floor(q)); vec4 a = texelFetch(uBase, i & 63, 0), b = texelFetch(uBase, (i + ivec2(1, 0)) & 63, 0), c = texelFetch(uBase, (i + ivec2(0, 1)) & 63, 0), d = texelFetch(uBase, (i + 1) & 63, 0); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
void main() { vec4 w = modelMatrix * vec4(position, 1.); vec4 h = hill(w.xz); vec2 e = vec2(.6, 0.); vN = normalize(vec3(hill(w.xz - e).x - hill(w.xz + e).x, 1.2, hill(w.xz - e.yx).x - hill(w.xz + e.yx).x));
  vec2 q = uPatch.zw - abs(position.xz); vT = vec4(h.y, -w.z, h.z, h.w); w.y += h.x; vD = deep(w.xz) * known(w.xz) * smoothstep(.1, 1.4, min(q.x, q.y));
  if (abs(vD) > .0005) { vec4 a = texture(uNoise, w.xz / 40.), b = texture(uNoise, w.xz / 6.); vD *= gives(rocky(vN, a, b), barren(vN, vT, a, b, texture(uNoise, w.xz / 180.), abs(h.y)), mallTiled(w.xyz)); } w.y += vD; vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
#else
attribute vec4 trail;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vec2 q = uPatch.zw - 1.7 - abs(w.xz - uPatch.xy); if (min(q.x, q.y) > 0.) w.y -= .7; /* the finer ground lies over this */ vP = w.xyz; vN = normal; vT = trail; vD = 0.; gl_Position = projectionMatrix * viewMatrix * w; }
#endif`,
  fragmentShader: /* glsl */`${LIGHT}
${DEEP}${HARD}uniform vec4 uGlowP[4], uStreet; uniform vec3 uGlowC[4]; uniform float uGlowR[4]; uniform sampler2D uStreetMap; varying vec3 vP, vN; varying vec4 vT; varying float vD; // vT: metres across from the middle of the run, metres along (wrapped), half width, cliff
vec4 nz(vec2 p) { return texture(uNoise, p); }
uniform vec2 uShow;
void main() {
  { float q = ${DITHER}; if (q < uShow.x || q >= uShow.y) discard; }
  if (uBore.z > 0.) { vec4 q; if (bored(vP, .3, q) > 0. && q.y > .14 + .1 * smoothstep(3., 0., min(q.z, uBore.y - q.z))) discard; } // the hill is open there
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = unit(vN, vec3(0., 1., 0.)), G = N;
  float near = 1. - smoothstep(20., 90., dist), mid = 1. - smoothstep(90., 500., dist);
  vec4 a = nz(vP.xz / 40.), b = nz(vP.xz / 6.), c4 = nz(vP.xz / 1.25), big = nz(vP.xz / 180.);
  float edge = abs(vT.x) + (b.r - .5) * 1.5 + (c4.g - .5) * .5, run = max(1. - smoothstep(vT.z - .5, vT.z + .25, edge), smoothstep(.45, .60, vT.w + (b.r - .5) * .3));
  float rk = rocky(G, a, b), tile = 0., bare = barren(G, vT, a, b, big, edge) * (uHall.w > 0. ? 1. - within(inHall(vP)) : 1.);
#ifdef MALL
  tile = mallTiled(vP - vec3(0., vD, 0.)); if (uMallAt.w > 0.) bare *= 1. - mallIn(inMall(vP)); // swept in, not grown over
#endif
  float kn = known(vP.xz) * gives(rk, bare, tile), dm = kn > 0. ? deep(vP.xz) * kn : 0.; // what boards have just done to it
  // powder at the sides: soft hollows, wind ripples lying across the wind, and a fine grain up close
  vec2 e = vec2(.05, 0.); float r0 = c4.r;
  vec2 g1 = vec2(nz((vP.xz + e.xy * 5.) / 6.).r - b.r, nz((vP.xz + e.yx * 5.) / 6.).r - b.r) * 2.6, g2 = vec2(nz((vP.xz + e.xy) / 1.25).r - r0, nz((vP.xz + e.yx) / 1.25).r - r0) * 1.9;
  vec2 wd = vec2(.88, .47); float wind = vP.x * 3. + vP.z * 1.59916 + a.r * 30. + b.g * 2.6, rip = cos(wind) * (1. - smoothstep(.6, 1.8, fwidth(wind))) * smoothstep(.40, .68, a.g + (b.r - .5) * .3); // whole waves again
  float low = mix(.30, 1., smoothstep(.12, .60, uSun.y)); /* a low sun makes much of little: keep the swells from going blotchy */ vec2 powder = g1 * low * (.25 + .75 * mid) + g2 * near * .7 + wd * rip * .20;
  // the run: combed by the machine at night, then ridden. Along is a whole number of waves round the wrap, so nothing jumps there
  vec2 tr = vT.xy; vec4 worn = nz(vec2(tr.x / 9., tr.y / 28.8)); float use = smoothstep(.50, .68, worn.r + (b.g - .5) * .35), fx = max(fwidth(tr.x), 1e-4);
  float comb = sin(tr.x * 34.9) * (1. - smoothstep(.034, .085, fx)) * (1. - use), pass = tr.x + 1.7, seam = pass - floor(pass / 3.4 + .5) * 3.4, ridge = exp(-seam * seam * 130.);
  use *= step(abs(vT.x), vT.z + .5); /* beside the run it is freshly combed */ float hollow = 0., thrown = 0., gx = 0.; // where others have carved: a clean cut, and the snow it pushed up on one side
  for (int i = 0; i < 3; i++) { float q = float(i), ph = tr.y * .00218166, x0 = sin(ph * (17. + q * 12.) + q * 2.4) * (2.5 - q * .5) + sin(ph * (31. - q * 5.) + q) * .5, dx = tr.x - x0, bend = cos(ph * (17. + q * 12.) + q * 2.4 + 1.57), wd_ = .085 + .06 * abs(bend) + fx * .7, u = dx / wd_, soft = min(1., .10 / wd_), g = exp(-u * u) * soft, l = exp(-(u - 1.7 * sign(bend)) * (u - 1.7 * sign(bend)) * 1.6) * soft * abs(bend); hollow += g; thrown += l; gx += (2. * u * g - 3.2 * (u - 1.7 * sign(bend)) * l * .55) * .62; }
  float ridden = clamp(hollow + thrown, 0., 1.);
  vec2 packed = vec2(comb * .34 * (1. - ridden) * (1. - smoothstep(.003, .02, abs(dm))) - seam * ridge * 5. * (1. - use) * near + gx * (.35 + .65 * near), 0.) + g2 * near * (.35 + .75 * use) + g1 * low * use * .8 * (.3 + .7 * mid);
  vec2 bump = mix(powder, packed, run); N = normalize(N + vec3(-bump.x, 0., -bump.y));
  float sh = sunlight(vP - vec3(0., vD, 0.), G), ao = .84 + .16 * a.r + (b.r - .5) * .10, press = 0.;
  if (kn > 0.) { // walls, heaps and hollows, their own small shadows, and the bluer light down in a trench
    float st = max(.045, dist * .0022); vec2 o = vec2(st, 0.); vec2 g = vec2(deep(vP.xz + o) - deep(vP.xz - o), deep(vP.xz + o.yx) - deep(vP.xz - o.yx)) / (2. * st) * kn; float gl = length(g); g *= min(1., 1.5 / max(gl, 1e-4));
    float heap = smoothstep(.012, .07, dm); press = smoothstep(.008, .09, -dm); vec3 lump = vec3(c4.r - .5, 0., c4.g - .5) * heap * near * 1.3; N = normalize(mix(N, G, .5 * min(1., gl * 2.) ) + vec3(-g.x, 0., -g.y) + lump);
    vec2 way = uSun.xz / max(length(uSun.xz), .05); float rise = uSun.y / max(length(uSun.xz), .05), s1 = deep(vP.xz + way * .09) * kn - dm - .09 * rise, s2 = deep(vP.xz + way * .22) * kn - dm - .22 * rise; sh *= 1. - .75 * smoothstep(-.03, .03, max(s1, s2)); ao *= 1. - .42 * smoothstep(0., .22, -dm);
  }
  vec3 alb = uSnowCol * (.76 + .10 * big.r + .05 * a.r);
  vec3 firm = uSnowCol * mix(vec3(.62, .705, .80), vec3(.75, .815, .87), clamp(worn.g * .7 + c4.g * .3 + .15 * use, 0., 1.)); alb = mix(alb, firm, max(run, press * .85)); ao *= 1. - run * (.34 * hollow + .16 * comb); alb = mix(alb, uSnowCol, run * thrown * .6);
  float lip = smoothstep(vT.z - .8, vT.z, edge) * (1. - smoothstep(vT.z, vT.z + 2.4, edge)), crumb = smoothstep(.62, .74, c4.g) * lip * near; // thrown snow lying in crumbs along the side
  N = normalize(N + vec3(c4.r - .5, 0., c4.b - .5) * crumb * .9); ao *= 1. - .18 * lip * smoothstep(.45, .7, c4.r);
  vec3 c = snowLit(N, V, vP, ao, sh, alb);
  c += uSunCol * sh * run * pow(facing(N, unit(uSun + V, N)), 24.) * .10 * (1. - .6 * use); // a combed slope shines a little towards the sun
  // where the wind has scoured a brow or it is too steep to hold, the hill shows through: frosted stalks, bare earth and
  // pebbles, with snow still lying among them. Bareness is worked out the same way in terrain.js, for the tracks and the spray
  if (bare > .01) {
    vec4 s1 = nz(vec2(vP.x / .48, vP.z / 1.6)), s2 = nz(vec2(vP.x / 1.2, vP.z / .36) + .4), sm = mix(s1, s2, smoothstep(.35, .65, b.r)); float close = 1. - smoothstep(10., 50., dist), blade = mix(c4.g, max(s1.g, s2.g * .92), close), clump = b.g * .55 + c4.r * .45;
    float show = smoothstep(.0, mix(.34, .16, close), bare * 1.25 - 1.18 + clump * .75 + (blade - .5) * .55), stone = smoothstep(.62, .70, c4.b) * (.3 + .7 * mid);
    vec3 gr = mix(vec3(.045, .040, .028), mix(vec3(.17, .165, .085), vec3(.40, .33, .20), smoothstep(.35, .65, a.g + (sm.r - .5) * .5)), smoothstep(.34, .72, blade)); gr = mix(gr, vec3(.13, .10, .078) * (.7 + .6 * blade), smoothstep(.50, .66, b.b) * .7); gr = mix(gr, vec3(.42, .41, .40) * (.5 + .8 * c4.r), stone * .85); gr = mix(gr, uSnowCol * .72, smoothstep(.60, .82, blade) * .42); // frost on the tips
    vec3 Ng = normalize(G + vec3(sm.r - .5, 0., sm.g - .5) * 1.1 * close + vec3(c4.r - .5, 0., c4.g - .5) * .5 * mid);
    c = mix(c * (1. - .5 * show * (1. - show)), lit(gr, Ng, V, vP, ao * (.42 + .62 * blade), .02, sh), show);
  }
  // rock, wherever snow can't hold on
  if (rk > .01) {
    vec3 w = pow(abs(G), vec3(4.)); w /= w.x + w.y + w.z; vec2 px = vec2(vP.z, vP.y), pz = vec2(vP.x, vP.y);
    vec4 r1 = nz(px / 18.) * w.x + nz(pz / 18.) * w.z + a * w.y, r2 = nz(px / 3.6) * w.x + nz(pz / 3.6) * w.z + b * w.y;
    float dip = vP.y + (r1.r - .5) * 3.4 + dot(vP.xz, vec2(.10, .0631944)) + (r2.r - .5) * .5, bed = nz(vec2(.13, dip / 26.)).r, thinb = nz(vec2(.57 + r1.g * .02, dip / 6.5)).g, fd = 1. - smoothstep(60., 220., dist), hgt = bed * 1.5 + thinb * .55 * fd + r2.g * .25 * fd - smoothstep(.55, .85, r1.b) * .55;
    float shelf = nz(vec2(.13, (dip + .55) / 26.)).r - bed; // stepping back as it goes up: a ledge, and somewhere for snow to lie
    vec3 rock = mix(vec3(.30, .285, .28), vec3(.74, .69, .61), clamp(bed * .75 + thinb * .45 + (r2.g - .5) * .5 - .15, 0., 1.)); rock = mix(rock, vec3(.52, .40, .29), smoothstep(.55, .8, r1.g) * .45); rock *= 1. - .5 * smoothstep(.5, .85, r1.b) - .22 * smoothstep(.6, .9, r2.b) * fd;
    vec3 sx = dFdx(vP), sy = dFdy(vP), fn = unit(cross(sx, sy), G); fn *= sign(dot(fn, G)); vec3 r1_ = cross(sy, G), r2_ = cross(G, sx); float dt = dot(sx, r1_); vec3 gr = sign(dt) * (dFdx(hgt) * r1_ + dFdy(hgt) * r2_), M = unit(abs(dt) * unit(mix(G, fn, .55), G) - gr * .9 * mid, G);
    float ledge = smoothstep(.02, .07, -shelf + (r2.g - .5) * .06 + (G.y - .55) * .10 + (M.y - G.y) * .10);
    vec3 rc = lit(rock, M, V, vP, .55 + .45 * clamp(bed + thinb * .4, 0., 1.), .05, sh); rc = mix(rc, snowLit(normalize(G + vec3(0., .8, 0.)), V, vP, .95, sh, uSnowCol * .9), ledge);
    c = mix(c, rc, rk);
  }
  if (uStreet.z > 0.) { float t = uStreet.x - vP.z, u = 9.4 - abs(vT.x), o = u * .5; if (t > 0. && t < uStreet.y && u > 0.) { vec4 w = texelFetch(uStreetMap, ivec2(int(t / 8.), vT.x > 0. ? 1 : 0), 0); float x = abs(fract(t / 8.) - w.a) * 8.; c += alb * w.rgb * uStreet.z * smoothstep(.7, 1.25, o) * smoothstep(3.3, 2.6, o) * smoothstep(1.25 + .05 * u, .65, x) * exp(-u * .20) * (.7 + .6 * b.r) * 6.; } } // out of the windows
  if (uNight > .01) for (int i = 0; i < 4; i++) { vec3 d = uGlowP[i].xyz - vP; float q = dot(d, d); c += alb * uGlowC[i] * uGlowP[i].w * (.25 + .75 * max(dot(N, d / sqrt(q + .01)), 0.)) * 9. * uGlowR[i] / (3.6 * uGlowR[i] + q); } // neon and lamps on the snow. uGlowR: how wide
#ifdef MALL
${FLOOR}
#endif
  gl_FragColor = vec4(air(c, vP), 1.);
}` }));

// The cathedral. What each part is made of is a number on its corners (K in nave.js)
export const naveMaterial = () => new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
  vertexShader: /* glsl */`${VIN}
attribute vec4 color; attribute float kind; varying vec4 vC; varying vec3 vP, vN, vO; flat varying float vK, vI; varying vec2 vShow;
void main() { mat4 m = modelMatrix * IM; vec4 w = m * vec4(position, 1.); float lo = instanceMatrix[0][3], hi = instanceMatrix[1][3], d = distance((m * vec4(0., 1., abs(instanceMatrix[2][2]) > 0. ? -4. : 0., 1.)).xyz, cameraPosition);
  vShow = vec2(hi > 0. ? smoothstep(hi * .8, hi, d) : 0., lo > 0. ? smoothstep(lo * .8, lo, d) : 1.); vC = vec4(color.rgb * color.rgb, color.a); vK = kind; vI = instanceMatrix[2][3]; vP = w.xyz; vO = position; vN = transpose(inverse(mat3(m))) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`${LIGHT}
varying vec4 vC; varying vec3 vP, vN, vO; flat varying float vK, vI; varying vec2 vShow;
float h1(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.55); }
vec4 nz(vec2 p) { return texture(uNoise, p); }
// cut stone in courses: how far this point stands out, which block it is in x and how near a joint in y
vec2 block(vec2 p, vec2 size) { float row = floor(p.y / size.y), u = p.x / size.x + h1(vec2(row, 3.)) , w = .75 + .5 * h1(vec2(row, 9.)); u *= w; vec2 f = vec2(fract(u), fract(p.y / size.y)), e = min(f, 1. - f) * size / vec2(w, 1.); return vec2(h1(vec2(floor(u), row)), min(e.x, e.y)); }
float grain(vec2 p, float close) { return nz(p / 1.9).r * .030 + nz(p / .47).g * .012 * close - smoothstep(.62, .90, nz(p / 1.1 + .3).b) * .016 * close; }
void main() {
  { float q = bayer(gl_FragCoord.xy); if (q < vShow.x || q >= vShow.y) discard; }
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; int k = int(vK + .5); vec3 F = unit(cross(dFdx(vP), dFdy(vP)), vec3(0., 1., 0.)); F *= sign(dot(F, V) + 1e-6); vec3 N = unit(vN, F); if (dot(N, F) < 0.) N = -N;
  float s = -vO.z + vI * 8., close = 1. - smoothstep(6., 32., dist), mid = 1. - smoothstep(30., 130., dist), ao = vC.a; vec3 alb = vC.rgb, c, q = inHall(vP);
  if (k == 8) { float t = uTime * 7. + h1(floor(vP.xz * 5.)) * 40.; c = mix(vec3(1., .42, .08), vec3(1., .80, .42), facing(N, V)) * (5.5 + 1.2 * sin(t) * sin(t * 1.7)); gl_FragColor = vec4(air(c, vP), 1.); return; }
  if (k == 2 || k == 3 || k == 4) { // lit from behind, and a little uneven, as old glass is
    vec3 u = k == 2 ? vec3((-vO.z - 1.5) / 5., (vO.y - 13.4) / 8.5, mod(vI, 4.)) : k == 3 ? vec3((-vO.z - 2.3) / 3.4, (vO.y - 2.6) / 7., mod(vI + 2., 4.)) : vec3(vO.x / 10.6 + .5, (vO.y - 18.6) / 10.6 + .5, 4.); vec3 g = texture(uPane, u, -.4).rgb; g *= g; float side = k == 4 ? .5 : step(0., vO.x * uHall.z), old = .75 + .5 * nz(vec2(s, vO.y) / 1.3).r;
    c = g * old * (uSkyCol * .95 + uBounce * .25 + uSunCol * mix(.10, 1.05, side) * mix(1., 2.4, uNight)) * (k == 3 ? .75 : 1.55) + g * vec3(.10, .05, .02) * uNight; vec3 r = litIn(q, vec3(.03), N, V, 1., .5); gl_FragColor = vec4(air(c + r * .5, vP), 1.); return;
  }
  bool out_ = k > 9; float gloss = .04, snow = 0.; vec3 G = N, A = abs(vN);
  if (k == 5) { // painted: a night sky, gold stars, and damp getting in
    vec2 p = vec2(vO.x, s) / .62, id = floor(p), f = fract(p) - .5; float a = atan(f.x, f.y), r = length(f) / (.17 + .10 * h1(id)), st = smoothstep(1.05, .85, r * (1. + .55 * abs(cos(a * 3.)))); float worn = smoothstep(.55, .78, nz(p / 9.).r + .25 * nz(p / 2.3).g - .1);
    alb *= .7 + .6 * nz(p / 5.).g; alb = mix(alb, vec3(.95, .66, .22), st * (1. - .7 * worn)); gloss = mix(.05, .75, st); alb = mix(alb, vec3(.42, .38, .33), worn * .55);
  } else if (k == 6) { gloss = .8; alb *= .75 + .4 * nz(vec2(s + vO.x, vO.y) / .7).r; }
  else if (k == 9) { vec4 v1 = nz(vec2(s + vO.x, vO.y) / 1.7); alb = mix(alb, vec3(.48, .45, .42), smoothstep(.60, .95, v1.b) * .35); gloss = .7; }
  else if (k == 7) { gloss = .3; }
  else if (k == 12) { vec2 p = vec2(A.x > A.z ? s : vO.x, vO.y), d = abs(fract(vec2(p.x + p.y, p.x - p.y) * 1.6) - .5); float lead = smoothstep(.44, .48, max(d.x, d.y)); alb = vec3(.02, .025, .04); gloss = .5; vec3 e = mix(vec3(1., .50, .16), vec3(.9, .16, .12), h1(floor(vec2(p.x + p.y, p.x - p.y) * 1.6 + .5)) * .7) * (1. - lead) * (.03 + 1.1 * uNight) * (.5 + nz(p / 4.).r); c = litOut(alb, N, V, vP, 1., gloss, sunlight(vP, N)) + e; gl_FragColor = vec4(air(c, vP), 1.); return; }
  else if (k == 13) { float X = vO.x - sign(vO.x) * 21.8; vec2 p = vec2(X, vO.y - 28.2); float r = length(p), a = atan(p.x, p.y) / TAU * 12.; float tick = smoothstep(.08, .05, abs(fract(a + .5) - .5) * r * .5) * step(1.9, r) * step(r, 2.55), ring = smoothstep(.05, .02, abs(r - 2.7)) + smoothstep(.04, .015, abs(r - 1.8)); alb = mix(vec3(.80, .76, .66), vec3(.05, .04, .04), clamp(tick + ring, 0., 1.)); c = litOut(alb, N, V, vP, 1., .3, sunlight(vP, N)) + alb * vec3(1., .74, .36) * uNight * 1.7; gl_FragColor = vec4(air(c, vP), 1.); return; }
  else { // stone
    float X = A.x, Z = A.z, Y = A.y; vec2 p = X > max(Y, Z) ? vec2(s, vO.y) : Y > Z ? vec2(s, vO.x) : vec2(vO.x + vI * 3.7, vO.y); vec3 T = X > max(Y, Z) ? vec3(0., 0., -1.) : Y > Z ? vec3(0., 0., -1.) : vec3(1., 0., 0.), B = Y > max(X, Z) ? vec3(1., 0., 0.) : vec3(0., 1., 0.);
    vec2 e = vec2(.012, 0.); float g0 = grain(p, close); vec2 gr = vec2(grain(p + e, close) - g0, grain(p + e.yx, close) - g0) / e.x;
    vec4 big = nz(p / 11.), sm = nz(p / 2.7); vec2 size = k == 0 ? vec2(1.15, .56) : k == 10 ? vec2(1.5, .72) : k == 14 ? vec2(.8, 40.) : vec2(9., 1.35);
    vec2 b0 = block(p, size); float w = .010 + fwidth(p.y) * .7, joint = smoothstep(w + .012, w * .4, b0.y) * mid; { float j = smoothstep(.0, .035, b0.y), jx = smoothstep(.0, .035, block(p + e, size).y), jy = smoothstep(.0, .035, block(p + e.yx, size).y); gr += vec2(jx - j, jy - j) / e.x * .012 * close; }
    N = unit(N - (T * gr.x + B * gr.y) * (.35 + .55 * close), N); float tone = k == 1 || k == 11 ? .5 + (b0.x - .5) * .4 : b0.x;
    alb *= (.78 + .40 * tone) * (.80 + .36 * sm.r); alb = mix(alb, alb * vec3(1.10, .92, .72), smoothstep(.45, .8, big.g) * .6); alb *= 1. - .42 * smoothstep(.52, .88, big.b) * (.5 + .5 * sm.g); /* damp, running down */ { float run = nz(vec2(p.x / 1.1, p.y / 19.)).g; alb *= 1. - .34 * smoothstep(.56, .8, run) * step(Y, .5); }
    alb = mix(alb, alb * .42, joint * .8); ao *= 1. - joint * .35; float hollow = clamp(.5 - g0 * 14. + .2, 0., 1.); ao *= 1. - .25 * hollow * close; gloss = .06;
    if (!out_) { float low = smoothstep(1.7, .2, vO.y) * step(.6, G.y); snow = smoothstep(.45, .7, sm.r * .6 + big.r * .5 + low * .25 - .1) * low; alb *= 1. - .35 * smoothstep(1.6, .1, vO.y) * smoothstep(.35, .7, big.g); vec2 wet = vec2(smoothstep(.55, .75, big.r) * smoothstep(3., .2, vO.y), 0.); gloss += .25 * wet.x; }
    else { snow = smoothstep(.35, .62, G.y + (sm.r - .5) * .5 + (N.y - G.y) * .3); if (k == 14) { snow = smoothstep(.40, .62, big.r * .6 + sm.r * .35 + G.y * .35 - .12); gloss = .3; } snow = max(snow, .30 * smoothstep(.70, .90, nz(p / 5.).r * .6 + sm.g * .5) * step(Y, .5) * smoothstep(.5, 1., b0.x)); }
  }
  if (out_) { float sh = sunlight(vP, G); c = litOut(alb, N, V, vP, ao, gloss, sh); if (snow > 0.) c = mix(c, snowOut(unit(G + vec3(0., .5, 0.), G), V, vP, .95, sh, uSnowCol * .92), snow); if (uNight > .01) c += alb * vec3(1., .5, .18) * uNight * .10 * smoothstep(16., 0., vO.y); }
  else { float w = within(q); c = litIn(q, alb, N, V, ao, gloss); if (k == 7) c += alb * vec3(1., .42, .12) * (.5 + .5 * uNight) * .55; if (snow > 0.) c = mix(c, uSnowCol * hallLight(q, G, .3) * ao, snow); if (w < .999) { float sh = sunlight(vP, G); c = mix(litOut(alb, N, V, vP, ao, gloss, sh), c, w); } }
  gl_FragColor = vec4(air(c, vP), 1.);
}` });
// A railway tunnel (tunnel.js): brick, ribs of dressed stone, a floor of ballast with snow blown in at the ends, and the glass over the way in.
// Each length is a piece of one of the two ways, yours (0) or the train's (1), and wherever one opens into the other the wall between them is left out
export const boreMaterial = () => new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
  vertexShader: /* glsl */`${VIN}
attribute float kind; uniform vec4 uBore; varying vec3 vP, vN; varying vec2 vUv; flat varying float vK, vWay;
void main() { vec4 w = modelMatrix * IM * vec4(position, 1.); vWay = instanceMatrix[2][3]; vP = w.xyz; vN = normal; vUv = kind > 2.5 ? uv : vec2(uBore.x - w.z, uv.y); vK = kind; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`${LIGHT}
varying vec3 vP, vN; varying vec2 vUv; flat varying float vK, vWay;
float h1(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.55); }
vec4 nz(vec2 p) { return texture(uNoise, p); }
void main() {
  int k = int(vK + .5); vec4 q; float w = bored(vP, 2., q), y1 = vP.y - boreAt(uBore.x - vP.z).w; if (k < 3) { float o = vWay < .5 ? arched(vec2(q.w, y1)) : arched(q.xy); if (o < (k == 2 ? (vWay < .5 ? -9. : .20) : -.03)) discard; }
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = unit(vN, vec3(0., 1., 0.)); if (dot(N, V) < 0.) N = -N; vec3 G = N; float ends = min(q.z, uBore.y - q.z), near = 1. - smoothstep(9., 46., dist);
  if (k == 3) { vec3 g = texture(uPane, vec3(vUv, 4.), -.4).rgb; g *= g; float in_ = step(0., dot(vN, V)); vec3 c = g * (.75 + .5 * nz(vP.xy / 1.3).r) * mix(vec3(1., .50, .17) * mix(.25, 1.6, uNight), uSkyCol * .95 + boreSun() * 1.1, in_) * 1.6; gl_FragColor = vec4(air(c + litOut(vec3(.03), N, V, vP, 1., .5, 1.) * .3 * (1. - in_), vP), 1.); return; } // from inside, the day through it; from outside, the lamps
  vec4 big = nz(vUv / 13.), sm = nz(vUv / 2.9), fine = nz(vUv / .7); vec3 alb; float ao = 1., gloss = .05, snow = 0.;
  if (k == 2) { // the floor
    float peb = fine.b * .6 + nz(vUv / .31).g * .4; alb = mix(vec3(.10, .092, .085), vec3(.27, .25, .235), smoothstep(.3, .75, peb)); N = unit(N + (vec3(fine.r, 0., fine.g) - vec3(.5, 0., .5)) * .55 * near, N); float ice = smoothstep(.52, .66, big.r + .3 * (sm.r - .5)); alb = mix(alb, vec3(.20, .24, .27), ice * .7); gloss = mix(.08, .62, ice); N = unit(mix(N, G, ice * .8), G);
    snow = smoothstep(.34, .60, sm.r * .5 + big.g * .35 + exp(-max(ends, 0.) / 13.) * .8 - .16) ; ao = mix(.55, 1., smoothstep(0., 1.1, BORE_W - abs(vWay < .5 ? q.x : q.w)));
  } else {
    vec2 size = k == 1 ? vec2(.62, .56) : vec2(.52, .20), p = k == 1 ? vec2(vUv.x + .1, vUv.y) : vUv; float row = floor(p.y / size.y), u = p.x / size.x + (mod(row, 2.) < .5 ? 0. : .5) + (k == 1 ? h1(vec2(row, 3.)) : 0.), id = h1(vec2(floor(u), row)); vec2 f = vec2(fract(u), fract(p.y / size.y)), e = min(f, 1. - f) * size; float fw = fwidth(p.y), j = smoothstep(.008 + fw * .5, .020 + fw * .5, min(e.x, e.y)), seen = 1. - smoothstep(.05, .22, fw);
    alb = k == 1 ? mix(vec3(.34, .315, .285), vec3(.50, .465, .41), id) : mix(vec3(.17, .070, .050), vec3(.34, .165, .105), id); if (k == 0) alb = mix(alb, vec3(.10, .085, .085), step(.86, id) * .8); alb = mix(alb, mix(vec3(.20, .185, .17), alb, .3), (1. - j) * seen); alb *= .72 + .5 * sm.r;
    float high = smoothstep(3.5, 9.5, q.y), run = nz(vec2(vUv.x / 1.3, vUv.y / 21.)).g; alb *= 1. - .62 * high * smoothstep(.25, .7, big.g + .2); /* soot */ alb = mix(alb, vec3(.42, .43, .40), smoothstep(.62, .80, run + .15 * (sm.g - .5)) * .30); /* lime, run down */ float wet = smoothstep(.55, .75, big.r) * smoothstep(6., 1., q.y); alb *= 1. - .4 * wet; gloss += .30 * wet;
    float moss = smoothstep(.50, .72, sm.b * .5 + big.b * .5 + .35 * smoothstep(2.2, 0., q.y) - .10) * smoothstep(5., 1., q.y) * .8; alb = mix(alb, mix(vec3(.022, .040, .014), vec3(.10, .15, .04), fine.g), moss * exp(-max(ends, 0.) / 60.));
    N = unit(N + (vec3(fine.r, fine.g, fine.b) - .5) * .30 * near, N); ao = (.35 + .65 * j) * mix(.6, 1., smoothstep(0., .9, q.y)); ao = mix(ao, 1., .3); snow = smoothstep(.55, .75, sm.r * .5 + big.g * .4 + exp(-max(ends, 0.) / 3.5) * .55 - .12 * q.y) ;
  }
  vec3 c = lit(alb, N, V, vP, ao, gloss, 0.); if (snow > 0.) c = mix(c, snowLit(unit(G + vec3(0., .6, 0.), G), V, vP, mix(.8, 1., ao), 0., uSnowCol * .86), snow);
  gl_FragColor = vec4(air(c, vP), 1.);
}` });
// Light that hangs in the air. One sort is a slice across a tunnel near the end of it, and what comes in shows on it; the other is a glow round something, always turned to face you.
// The matrix is only somewhere to put numbers: how big across and up, which sort, how far off it is gone; a colour; and where it is
export const glowMaterial = () => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: /* glsl */`varying vec2 vU; varying vec3 vW, vMid; flat varying vec4 vA, vB;
void main() { vA = instanceMatrix[0]; vB = instanceMatrix[1]; vU = position.xy; vMid = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz; vec4 v; if (vA.z < .5 || abs(vA.z - 2.) < .5) { vec3 p = vMid + (vA.z < .5 ? vec3(position.xy * vA.xy, 0.) : vec3((position.x * .5 + .5) * vA.x * vB.w, (position.y * .5 + .5) * vA.y, 0.)); vW = p; v = viewMatrix * vec4(p, 1.); } else { v = viewMatrix * vec4(vMid, 1.); v.xy += position.xy * vA.xy; v.xyz *= .985; vW = vMid + transpose(mat3(viewMatrix)) * vec3(position.xy * vA.xy, 0.); } gl_Position = projectionMatrix * v; }`,
  fragmentShader: /* glsl */`${LIGHT} varying vec2 vU; varying vec3 vW, vMid; flat varying vec4 vA, vB;
void main() { float d = distance(vW, cameraPosition); vec3 c;
  if (vA.z < .5) { vec4 q; if (bored(vW, 0., q) <= 0. || q.y < 0.) discard; bool low = q.z > uBore.y * .5; float far = low ? uBore.y - q.z : q.z, glass = (uBore.w > 0.) == low ? 1. : 0.; vec2 at = vec2(vW.x + vW.z * .3, vW.y - uTime * .22); float dust = texture(uNoise, at / 9.).r * .75 + texture(uNoise, vec2(at.x - uTime * .1, at.y + vW.z * .2) / 2.7).g * .5; vec2 o = q.xy + vec2(.10, .46) * far; float ray = texture(uNoise, o / 7.3 + uTime * .002).r * .7 + texture(uNoise, o / 2.1).g * .6; /* the same all along the way it comes, so it shows as rays */ c = mouth(q.xy, far, glass, .05) * boreSun() * vB.rgb * (.4 + dust) * smoothstep(.42, .95, ray) * smoothstep(.6, 6., d) * exp(-far * .035) * (glass > 0. && o.y > 6.1 ? 2.2 : 1.) * mix(.05, 1., smoothstep(-.6, .5, (vW.z - cameraPosition.z) / d * (low ? -1. : 1.))); } // dust shines when you look towards the light, and hardly at all with it behind you
  else if (abs(vA.z - 2.) < .5) { float u = (vU.x * .5 + .5) * vA.x, h = (vU.y * .5 + .5) * vA.y, o = h + u * .5, n = texture(uNoise, vec2(vW.x + vW.z * .3, vW.y - uTime * .12) / 5.).r; c = vB.rgb * smoothstep(.75, 1.2, o) * smoothstep(3.3, 2.7, o) * exp(-u * .33) * smoothstep(0., .5, h) * smoothstep(vA.x, vA.x * .7, u) * (.35 + 1.2 * n) * smoothstep(1., 7., d) * smoothstep(vA.w, vA.w * .6, d); }
  else { float r = dot(vU, vU), n = textureLod(uNoise, vW.xy * .030 + vW.z * .02 + vec2(uTime * .007, -uTime * .011), 2.).r; c = vB.rgb * pow(max(1. - r, 0.), 2.2) * (.30 + 1.3 * n) * smoothstep(vA.x * .15, vA.x * 1.1, d) * smoothstep(vA.w, vA.w * .6, d); if (vA.z > 2.5) c *= smoothstep(-.95, -.1, vU.y); }
  gl_FragColor = vec4(c, 0.); }` });
// The alley: K in alley.js says what each part is made of. tex: across and up a window, and how big it is, or which sign
export const alleyMaterial = () => new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
  vertexShader: /* glsl */`${VIN}
attribute vec4 color, tex; attribute float kind; varying vec4 vC; varying vec3 vP, vN, vO; flat varying float vK, vI; varying vec4 vTx; varying vec2 vShow;
void main() { mat4 m = modelMatrix * IM; vec4 w = m * vec4(position, 1.); float lo = instanceMatrix[0][3], hi = instanceMatrix[1][3], d = distance((m * vec4(0., 1., -4., 1.)).xyz, cameraPosition);
  vShow = vec2(hi > 0. ? smoothstep(hi * .8, hi, d) : 0., lo > 0. ? smoothstep(lo * .8, lo, d) : 1.); vC = vec4(color.rgb * color.rgb, color.a); vK = kind; vI = instanceMatrix[2][3]; vTx = tex; vP = w.xyz; vO = position; vN = transpose(inverse(mat3(m))) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`${LIGHT} uniform sampler2DArray uFacade;
varying vec4 vC; varying vec3 vP, vN, vO; flat varying float vK, vI; varying vec4 vTx; varying vec2 vShow;
const float LONG_[16] = float[16](4., 4., 3., 2., 3., 2., 2., 3., 2., 2., 4., 3., 2., 3., 2., 3.); // how many characters each strip has (NEON in textures.js)
float h1(vec3 p) { return fract(sin(dot(p, vec3(12.98, 78.23, 37.72))) * 43758.55); }
vec4 nz(vec2 p) { return texture(uNoise, p); }
vec3 lampOf(float q) { return q < .42 ? vec3(1., .60, .24) : q < .70 ? vec3(.80, 1., .84) : q < .86 ? vec3(.62, .84, 1.) : vec3(1., .30, .42); }
// a room behind the glass, worked out from which way you are looking through it: walls, a lamp, what is against them, and now and then somebody
vec3 room(vec3 r, vec2 uv, vec2 wh, float D, float id, float shop) {
  vec3 p = vec3(uv * wh, 0.), B = vec3(wh, D), dir = vec3(abs(r.x) < 1e-3 ? 1e-3 : r.x, abs(r.y) < 1e-3 ? 1e-3 : r.y, max(r.z, .03)), t3 = (step(0., dir) * B - p) / dir; float t = min(t3.x, min(t3.y, t3.z)); vec3 h = p + dir * t; float back = step(t3.z, t + 1e-4), updown = step(t3.y, t + 1e-4) * (1. - back);
  vec3 lamp = shop > .5 ? sign4(vI, vO.x < 0. ? 2 : 3).rgb : lampOf(fract(id * 17.3)), wall = mix(vec3(.62, .60, .52), mix(vec3(.34, .52, .46), vec3(.58, .40, .34), fract(id * 7.7)), fract(id * 3.1)), at = vec3(wh.x * .5, wh.y - .12, D * .45), to = at - h; vec3 n = back > .5 ? vec3(0., 0., -1.) : updown > .5 ? vec3(0., -sign(dir.y), 0.) : vec3(-sign(dir.x), 0., 0.); float l = dot(to, to);
  vec3 al = wall * (updown > .5 ? (dir.y < 0. ? vec3(.35, .28, .24) : vec3(.9)) : vec3(1.)); vec2 a = back > .5 ? h.xy : vec2(h.z + 3., h.y);
  if (updown < .5) { float row = floor(a.y / .36), f = fract(a.y / .36), u = a.x * mix(4.5, 11., h1(vec3(row, id, 2.))), it = h1(vec3(floor(u), row, id)), tall = .35 + .55 * h1(vec3(floor(u), row, id + 4.)), on = shop > .5 ? 1. : step(h1(vec3(floor(a.x / .8), id, 5.)), .5) * step(a.y, 1.9); vec3 goods = .5 + .5 * cos(6.283 * (it * 3. + vec3(0., .33, .67))); goods = mix(mix(vec3(.62, .56, .44), vec3(.30, .20, .13), fract(it * 5.)), goods, shop > .5 ? .18 + .5 * step(.72, h1(vec3(row, id, 8.))) : .15) * (.35 + .7 * fract(it * 9.)) * (.75 + .35 * smoothstep(0., .5, f)) * (.7 + .3 * step(.3, abs(fract(u) * 2. - 1.12))); float g = step(f, tall) * step(.12, fract(u)) * on; al = mix(al * (1. - .55 * on * step(f, .92)), goods, g); al = mix(al, vec3(.16, .10, .07), on * step(.92, f)); if (shop < .5) { vec2 c = (a - vec2(wh.x * .72, 1.75)) / vec2(.22, .32); if (max(abs(c.x), abs(c.y)) < 1. && back > .5) al = mix(vec3(.85, .82, .72), vec3(.75, .10, .08), step(.25, c.y)); } }
  vec3 c = al * lamp * (.13 + max(dot(n, to) * inversesqrt(l), .12) * 2.1 / (.5 + l)); if (updown > .5 && dir.y > 0.) c += lamp * 2.8 * smoothstep(.13, .08, abs(h.z - at.z)) * step(abs(h.x - at.x), wh.x * .32); // the tube on the ceiling
  if (fract(id * 41.) < .22) { float tz = D * .55 / dir.z; if (tz < t) { vec2 q = p.xy + dir.xy * tz - vec2(wh.x * (.3 + .4 * fract(id * 53.)) + .10 * sin(uTime * .35 + id * 40.), 0.); float body = min(length((q - vec2(0., 1.42)) / vec2(.12, .15)), length((q - vec2(0., .72)) / vec2(.26, .60))); c = mix(c, c * .10 + lamp * .015, smoothstep(1.06, .96, body)); } }
  if (fract(id * 67.) < .13) { float T = floor(uTime * 5. + id * 90.); c += vec3(.20, .34, .62) * (.25 + .5 * fract(sin(T * 7.1) * 91.)) * .5; } // the television is on
  return c * 1.25;
}
void main() {
  { float q = bayer(gl_FragCoord.xy); if (q < vShow.x || q >= vShow.y) discard; }
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; int k = int(vK + .5); vec3 F = unit(cross(dFdx(vP), dFdy(vP)), vec3(0., 1., 0.)); F *= sign(dot(F, V) + 1e-6); vec3 N = unit(vN, F); if (dot(N, F) < 0.) N = -N;
  float s = -vO.z + vI * 8., sd = sign(vO.x), close = 1. - smoothstep(5., 26., dist), mid = 1. - smoothstep(30., 130., dist), ao = vC.a, gloss = .04, snow = 0.; vec3 alb = vC.rgb, c, add = vec3(0.), q = inHall(vP), G = N; bool outer = k == 13 || abs(vO.x) > 9.4 && vO.y > 24.2; int row = vO.x < 0. ? 0 : 1; vec4 own = sign4(vI, row);
  float W = uHall.w * uKow * smoothstep(-3., 1., q.z) * (1. - smoothstep(uHall.y - 1., uHall.y + 3., q.z)); if (outer) W = 0.;
  if (k == 3 || k == 4 || k == 12) { // signs. A strip has four characters down it, and a lit box has them side by side
    float n = mod(vTx.z + vI * 5., 16.); vec2 uv = vTx.xy; vec3 hue = k == 12 ? vec3(0.) : vTx.w > .5 ? sign4(mod(vI + vTx.w * 7., 60.), 1 - row).rgb : own.rgb; vec3 g; float layer, on_ = 1.;
    if (k == 4) { uv = (vec2(mod(n, 4.), 3. - floor(n / 4.)) + mix(vec2(.02), vec2(.98), uv)) / 4.; layer = 28.; } else { if (k == 12) { float len = LONG_[int(n)], q = min(54., 214. / len), z = max(1., len / 3.7), x = (uv.x - .5) * 4. * z + len * .5, i = floor(x), f = fract(x), y = (uv.y - .5) * z + .5; on_ = step(0., x) * step(x, len) * step(0., y) * step(y, 1.); uv = vec2((32. + (f - .5) * q) / 64., 1. - (128. + (i + .5 - len * .5 + .5 - y) * q) / 256.); uv.x = (uv.x - .04) / .92; uv.y = (uv.y - .01) / .98; } uv = vec2((mod(n, 8.) + mix(.04, .96, uv.x)) / 8., (1. - floor(n / 8.) + mix(.01, .99, uv.y)) / 2.); layer = 27.; }
    vec2 dx = dFdx(vTx.xy), dy = dFdy(vTx.xy); float sc = k == 4 ? .25 : k == 12 ? .4 : .125; g = textureGrad(uFacade, vec3(uv, layer), dx * sc, dy * sc).rgb * on_;
    if (k == 12) { float t = h1(vec3(n, vI, 3.)); vec3 bg = t < .35 ? vec3(1., .93, .74) : t < .6 ? vec3(.86, .08, .05) : t < .8 ? vec3(1., .72, .10) : vec3(.10, .42, .30), ink = t < .35 || t > .6 && t < .8 ? vec3(.62, .04, .03) : vec3(1., .95, .80); vec2 e = min(vTx.xy, 1. - vTx.xy) * vec2(4., 1.); c = mix(bg, ink, smoothstep(.42, .72, g.r)) * (.75 + .35 * sin(vTx.x * 9.4) * sin(vTx.x * 9.4)) * (.72 + .3 * nz(vec2(s, vO.y) / 1.7).r) * smoothstep(.0, .05, min(e.x, e.y)); c *= 1.15; }
    else { float edge = min(min(vTx.x, 1. - vTx.x), min(vTx.y, 1. - vTx.y) * (k == 4 ? 1. : 4.)); c = hue * g.g * 1.9 + mix(hue, vec3(1.), .55) * g.r * g.r * 2.4 + hue * (.06 + 1.6 * smoothstep(.045, .02, abs(edge - .05))); c = c * 1.25 + vec3(.012, .012, .016); }
    gl_FragColor = vec4(air(c, vP), 1.); return; }
  if (k == 6 || k == 15 || k == 16) { vec3 e = k == 6 ? vC.rgb * 3.2 : k == 15 ? own.rgb * 2.4 + .10 : vec3(1., .16, .05) * (.55 + .9 * pow(facing(N, V), 1.5)) * (.8 + .2 * step(.25, abs(fract(atan(N.x, N.z) * 2.) - .5) * 2.)); gl_FragColor = vec4(air(e, vP), 1.); return; }
  if (k == 2 || k == 10) { // glass, with a room behind it or nobody home. Or curtains
    float id = h1(vec3(floor(s * 1.3), floor(vO.y * .7), sd + vI)); bool shop = k == 10; vec2 wh = vTx.zw, m = min(vTx.xy, 1. - vTx.xy) * wh; float lit = shop ? 1. : step(fract(id * 5.3), .70), bars = shop ? 1. : smoothstep(.045, .055, min(m.x, m.y)) * smoothstep(.018, .026, abs(vTx.x - .5) * wh.x) * (fract(id * 29.) < .5 ? smoothstep(.018, .026, abs(vTx.y - .68) * wh.y) : 1.);
    vec3 r = abs(vN.x) > abs(vN.z) ? vec3(V.z, -V.y, abs(V.x)) : vec3(-V.x * sd, -V.y, abs(V.z)); c = lit > .5 ? room(r, vTx.xy, wh, shop ? 1.6 : 2.6, id, shop ? 1. : 0.) : vec3(.010, .013, .018); if (!shop) { float cu = fract(id * 13.7), fold = .75 + .25 * sin(vTx.x * wh.x * 42. + id * 9.), in_ = cu < .30 ? step(vTx.x, .36) + step(.70, vTx.x) : cu < .42 ? 1. : cu < .55 ? step(.45, vTx.y) : 0.; if (in_ > .5) { vec3 cl = mix(vec3(.72, .62, .46), .5 + .5 * cos(6.283 * (cu * 9. + vec3(0., .33, .67))), .45); c = cl * fold * (lit > .5 ? lampOf(fract(id * 17.3)) * .36 : kowLight(q, N, .5) * .3); } }
    if (!shop) { float grime = nz(vec2(s, vO.y) / 1.3).r; c *= .72 + .4 * grime; c += kowGloss(q, reflect(-V, N), 5.) * (.05 + .75 * pow(1. - facing(N, V), 4.)) * .8 + uSkyCol * .02 * pow(1. - facing(N, V), 3.); c = mix(vec3(.10, .11, .11) * kowLight(q, N, .2), c, bars); }
    gl_FragColor = vec4(air(c, vP), 1.); return; }
  vec3 A = abs(vN); vec2 p = A.x > max(A.y, A.z) ? vec2(s, vO.y) : A.y > A.z ? vec2(s, vO.x) : vec2(vO.x, vO.y); vec4 big = nz(p / 9.), sm = nz(p / 2.1), fi = nz(p / .43); float h = 0.;
  if (k == 0 || k == 17) { // painted over and over, and every coat of it coming off
    float unit_ = floor(vO.y / 2.9 + .62) + sd * 13. + vI * 7. + floor(vC.r * 40.), a = h1(vec3(unit_, 1., 2.)), b = h1(vec3(unit_, 5., 2.)); vec3 coat = a < .22 ? vec3(.30, .46, .44) : a < .40 ? vec3(.56, .34, .30) : a < .55 ? vec3(.60, .54, .34) : a < .68 ? vec3(.36, .44, .60) : vec3(.48, .47, .43); coat *= .55 + .5 * b; float peel = smoothstep(.52, .60, sm.r * .6 + big.g * .5 + fi.g * .12 - .04); alb = mix(coat, vec3(.30, .29, .27) * (.8 + .4 * fi.r), peel); h = -peel * .006 + fi.r * .0015;
    if (k == 17 || b > .72) { vec2 t = p / .10, f = abs(fract(t) - .5); float grout = smoothstep(.40, .47, max(f.x, f.y)) * close, id = h1(vec3(floor(t), 3.)); alb = mix(coat * 1.15 * (.86 + .28 * id), vec3(.16), grout * .8); h = -grout * .002; gloss = .35 * (1. - grout); }
    float run = nz(vec2(p.x / .9, p.y / 15.)).g, fl = fract(vO.y / 2.9 + .62); alb *= 1. - .50 * smoothstep(.52, .82, run * .7 + .3 * nz(vec2(p.x / 3.7, p.y / 11.)).r + .20 * smoothstep(.45, 1., fl)); alb *= 1. - .45 * smoothstep(.55, .85, big.b); alb = mix(alb, vec3(.10, .15, .07), .5 * smoothstep(.62, .8, big.g * .6 + sm.b * .5) * step(vO.y, 14.));
    if (vO.y < 3. && A.x > .7) { vec2 t = p / vec2(.62, .84); vec2 id = floor(t), f = fract(t); float u = h1(vec3(id, 9.)); if (u < .30 && f.x > .07 && f.x < .93 && f.y > .06 && f.y < .94) { vec3 pa = mix(vec3(.72, .66, .52), .5 + .5 * cos(6.283 * (u * 11. + vec3(0., .3, .6))), .4); float ink = step(.52, nz(vec2(f.x * .5, floor(f.y * 9.) * .13 + u)).r) * step(.35, fract(f.y * 9.)); alb = mix(pa, pa * .25, ink * .8) * (.6 + .4 * sm.r); } } } // notices, pasted on notices
  else if (k == 1) { float rust = smoothstep(.50, .66, sm.r * .6 + big.r * .45 + fi.b * .1); alb = mix(alb * (.75 + .4 * fi.r), mix(vec3(.20, .075, .03), vec3(.34, .15, .06), fi.g), rust); gloss = .45 * (1. - rust); h = rust * fi.r * .002; }
  else if (k == 14) { vec2 e = vec2(fract(s / 1.33) * 1.33, 0.); float seam = smoothstep(.05, .02, min(e.x, 1.33 - e.x)); alb = mix(vec3(.50, .53, .56), vec3(.30, .32, .34), seam * .6 + .5 * smoothstep(.5, .8, big.g)) * (.8 + .35 * sm.r); gloss = .75; h = seam * .006 + sm.g * .004; }
  else if (k == 7) { float w = sin((A.z > .6 ? vO.x : s) * 41.); h = w * .010; float rust = smoothstep(.46, .66, sm.r * .5 + big.g * .55); alb = mix(alb, vec3(.27, .11, .05) * (.6 + .8 * fi.r), rust) * (.72 + .28 * w); gloss = .3 * (1. - rust); }
  else if (k == 8) { float f = fract(vO.y / .11); h = -smoothstep(.75, .98, f) * .012; alb *= (.55 + .45 * smoothstep(.02, .3, f)) * (.7 + .5 * sm.r); vec2 g = (vTx.xy - .5) * vTx.zw; float tag = nz(g / 3.1 + vI * .37).r, line = smoothstep(.035, .012, abs(tag - .52)) * step(abs(g.y), .75); alb = mix(alb, .5 + .5 * cos(6.283 * (h1(vec3(vI, sd, 2.)) + vec3(0., .33, .67))), line * .8); gloss = .25; }
  else if (k == 5) { float f = nz(vec2(p.x / .5, p.y / 3.)).r; alb *= .7 + .6 * f; vec2 st = p * 9.; if (fract(vC.g * 91.) > .6) alb *= .65 + .5 * step(.5, fract(st.x)); float th = max(dot(-N, vec3(0., 0., 1.)), 0.); add = alb * kowLight(q, -N, .5) * .30; }
  else if (k == 9) { alb *= .5 + 1. * fi.r; add = alb * kowLight(q, -N, .6) * .25; }
  else if (k == 11) { alb = vec3(.012); gloss = .2; }
  else if (k == 13) { // the outside, where it is only backs: windows as thick as they will go
    vec2 t = p / vec2(1.9, 2.9), id = floor(t), f = fract(t); float a = h1(vec3(id, sd + 3.)), win = step(.16, f.x) * step(f.x, .16 + .4 + .3 * a) * step(.26, f.y) * step(f.y, .78), on = step(fract(a * 7.), mix(.25, .62, uNight)); vec3 coat = mix(vec3(.46, .45, .41), mix(vec3(.36, .48, .46), vec3(.56, .38, .33), h1(vec3(floor(id / 2.), 1.))), .6) * (.6 + .5 * h1(vec3(id.yx, 2.))); alb = coat * (1. - .5 * smoothstep(.45, .8, nz(vec2(p.x / 1.3, p.y / 17.)).g)); alb *= 1. - .5 * smoothstep(.07, .02, f.y); add = lampOf(fract(a * 31.)) * win * on * mix(.25, 1.5, uNight) * (.5 + .6 * f.y); alb = mix(alb, vec3(.02, .025, .03), win); snow = smoothstep(.30, .10, abs(f.y - .24) * 4.) * .5 * step(.5, sm.r); }
  if (close > .01 && h != 0.) { vec3 sx = dFdx(vP), sy = dFdy(vP), p1 = cross(sy, G), p2 = cross(G, sx); float dt = dot(sx, p1); vec3 gr = sign(dt) * (dFdx(h) * p1 + dFdy(h) * p2); N = unit(abs(dt) * G - gr * close, G); }
  snow = max(snow, smoothstep(.62, .85, G.y + (sm.r - .5) * .4) * smoothstep(3.6, 9., vO.y)); c = W < 1. ? litOut(alb, N, V, vP, ao, gloss, sunlight(vP, G)) : vec3(0.); if (W < 1. && q.z > -30. && q.z < uHall.y + 30.) c += alb * kowLight(q, N, .3) * .8; if (snow > 0. && W < 1.) c = mix(c, snowOut(G, V, vP, .95, sunlight(vP, G), uSnowCol * .92), snow);
  if (W > 0.) { vec3 i = litIn(q, alb, N, V, ao, gloss); i = mix(i, uSnowCol * kowLight(q, G, .3) * ao, snow); c = mix(c, i, W); } gl_FragColor = vec4(air(c + add, vP), 1.);
}` });
// what hangs in the air round a sign
export const auraMaterial = () => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: `${VIN} uniform sampler2D uSigns; varying vec2 vU; varying vec3 vCol, vW; void main() { vec4 w = modelMatrix * IM * vec4(0., 0., 0., 1.); int id = int(instanceMatrix[2][3]); vec4 S = texelFetch(uSigns, ivec2(id >> 1, id & 1), 0); vCol = S.rgb; vU = position.xy; vec4 v = viewMatrix * w; v.xy += position.xy * vec2(5.2, 8.); v.xyz *= .97; vW = w.xyz; gl_Position = projectionMatrix * v; }`,
  fragmentShader: `${LIGHT} varying vec2 vU; varying vec3 vCol, vW; void main() { float r = dot(vU, vU), d = distance(vW, cameraPosition), n = texture(uNoise, vU * .22 + vW.zy * .03 + vec2(uTime * .008, -uTime * .02)).r; gl_FragColor = vec4(vCol * .20 * pow(max(1. - r, 0.), 2.) * (.35 + 1.1 * n) * smoothstep(3., 16., d) * smoothstep(420., 120., d) * uIn, 0.); }` });
export const shaftMaterial = () => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: `${VIN} uniform vec4 uHall; varying vec3 vW, vR; void main() { vec3 p = vec3((9.2 - .55 * position.x) * uHall.z, position.y - .80 * position.x, -(position.z - .24 * position.x)); vec4 w = modelMatrix * IM * vec4(p, 1.); vW = w.xyz; vR = vec3(position.xy, position.z + instanceMatrix[2][3] * 8.); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${LIGHT} varying vec3 vW, vR; void main() { float d = distance(vW, cameraPosition), dust = texture(uNoise, vec2(vW.x + vW.z * .6, vW.y - uTime * .25) / 9.).r * .7 + texture(uNoise, vec2(vW.z - uTime * .12, vW.y) / 2.6).g * .5; vec3 c = pane(vR.z, vR.y, 3.5) * uSunCol * mix(1., 1.8, uNight); gl_FragColor = vec4(c * .15 * dust * dust * smoothstep(1.5, 12., d) * smoothstep(420., 60., d) * exp(-vR.x * .035) * smoothstep(0., 2., vR.x) * uIn, 0.); }` });

// light you can see the shape of, under a lamp
export const beamMaterial = () => new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: `varying vec3 vW, vN; varying float vD, vFar, vCold; void main() { vCold = instanceMatrix[2][3]; /* nought for a lamp; for a stadium light, how much of it there is */ vec4 w = modelMatrix * im_() * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(im_()) * vec3(normal.x, 0., normal.z)); vD = -position.y; vFar = 1. - smoothstep(.6, 1., distance(w.xyz, cameraPosition) / instanceMatrix[1][3]); gl_Position = projectionMatrix * viewMatrix * w; }`.replace('varying', `mat4 im_() { mat4 m = instanceMatrix; m[0][3] = m[1][3] = m[2][3] = 0.; return m; }\nvarying`),
  fragmentShader: `uniform float uNight, uTime; uniform sampler2D uNoise; varying vec3 vW, vN; varying float vD, vFar, vCold; void main() { float n = texture2D(uNoise, vec2(vW.x + vW.z * .4, vW.y - uTime * .3) / 6.).r; if (vCold > 0.) n = mix(n, texture2D(uNoise, vec2(vW.x - vW.z * .7, vW.y * 1.4 + uTime * .5) / 23.).g, .6); vec3 V = normalize(cameraPosition - vW); V.y *= .3; float e = pow(abs(dot(normalize(vN), normalize(V))), 2.2); gl_FragColor = vec4((vCold > 0. ? vec3(.80, .92, 1.) * vCold : vec3(1., .74, .40)) * e * pow(1. - vD, 1.35) * (.35 + 1.3 * n) * mix(.10, .42, uNight) * vFar, 0.); }` });
// Trees, boulders, people, props and the things in your own hands. color.a is roughness; above 1 it glows.
const MALLS = o => !(o.out || o.far || o.rust || o.pool || o.crag || o.kumo || o.concourse || o.swim || o.turn || o.rock || o.foil || o.sway); // what is never in the mall needn't know about it
export const solidMaterial = (o = {}) => (o.out ? m => m : later)(new THREE.ShaderMaterial({
  uniforms: { ...U, uCap: { value: o.cap ?? 0 }, uMap: { value: o.map || null }, uSkin: { value: 0 }, uSpin: { value: 0 }, ...(o.turn ? { uTurn: { value: o.turn } } : {}), ...(o.caps ? { uCaps: { value: o.caps } } : {}), ...(o.hands && o.joints ? { uLea: { value: new THREE.Vector3(.128, .086, .138) } } : {}), ...(o.wear ? { uWear: { value: null } } : {}), ...(o.joints ? { uB: { value: Array.from({ length: 26 }, () => new THREE.Matrix4()) } } : {}) }, side: o.double ? THREE.DoubleSide : THREE.FrontSide,
  defines: { ...(o.out ? { OUT: 1 } : {}), ...(MALLS(o) ? { MALL: 1 } : {}), ...(o.concourse ? { [o.concourse === 'sugar' ? 'SUGAR' : 'TIDE']: 1 } : {}), ...(o.hands ? { HANDS: 1 } : {}), ...(o.map ? { MAP: 1 } : {}), ...(o.sway ? { SWAY: 1 } : {}), ...(o.turn ? { TURN: 1 } : {}), ...(o.swim ? { SWIM: 1 } : {}), ...(o.rock ? { ROCK: 1 } : {}), ...(o.crag ? { CRAG: (+o.crag).toFixed(2) } : {}), ...(o.item ? { ITEM: 1 } : {}), ...(o.joints ? { JOINTS: 1 } : {}), ...(o.wear ? { WEAR: 1 } : {}), ...(o.caps ? { CAPS: 1 } : {}), ...(o.foil ? { FOIL: 1 } : {}), ...(o.keep ? { KEEP: 1 } : {}), ...(o.board ? { BOARD: 1 } : {}), ...(o.sheet ? { SHEET: 1 } : {}), ...(o.kumo ? { KUMO: 1 } : {}), ...(o.pool ? { POOL: 1 } : {}), ...(o.bore ? { BORE: 1 } : {}), ...(o.rust ? { RUST: 1 } : {}), ...(o.far ? { FAR: o.far.toFixed(1) } : {}) },
  vertexShader: /* glsl */`${VIN}
attribute vec4 color; varying vec4 vC; varying vec3 vP, vN, vO, vR; uniform float uTime; varying vec2 vUv;
#ifdef RUST
attribute float wear; varying float vWear;
#endif
#ifdef USE_INSTANCING
flat varying vec2 vShow;
#endif
#ifdef TURN
uniform float uTurn; // a wheel, turning about its middle
#endif
#ifdef JOINTS
attribute vec4 skin; uniform mat4 uB[26]; varying float vOwn;
#ifdef HANDS
attribute vec4 sewn; varying vec4 vSewn;
#endif
#endif
void main() {
  vec3 p = position, n = normal; vC = color; vO = position; vUv = uv;
#ifdef RUST
  vWear = wear;
#endif
#if defined(CLIFFS) && defined(USE_INSTANCING)
  if (vC.a > .03 && vC.a < .9) vC.b = instanceMatrix[2][3]; // what sets this one apart from the next
#endif
#ifdef JOINTS
  { mat4 a = uB[int(skin.x + .5)], b = uB[int(skin.y + .5)]; p = mix((a * vec4(p, 1.)).xyz, (b * vec4(p, 1.)).xyz, skin.z); n = normalize(mix(mat3(a) * n, mat3(b) * n, skin.z)); vOwn = skin.w;
#ifdef HANDS
    vSewn = sewn;
#endif
  }
#endif
#ifdef TURN
  { float a = uTime * uTurn, c = cos(a), s = sin(a); mat2 r = mat2(c, s, -s, c); p.xy = r * p.xy; n.xy = r * n.xy; }
#endif
#ifdef SWIM
  { float k = smoothstep(-.7, 1.2, p.z); p.y += sin(uTime * 1.15 - p.z * 1.7) * .20 * k * k; p.y += abs(p.x) * abs(p.x) * .55 * sin(uTime * .8) * smoothstep(.25, .6, abs(p.x)) * step(p.z, .5); }
#endif
  mat4 m = modelMatrix * IM; vec4 w = m * vec4(p, 1.);
#ifdef USE_INSTANCING
  { float lo = instanceMatrix[0][3], hi = instanceMatrix[1][3], d = distance(m[3].xyz, cameraPosition); vShow = vec2(hi > 0. ? smoothstep(hi * .86, hi, d) : 0., lo > 0. ? smoothstep(lo * .86, lo, d) : 1.); }
#endif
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
  gl_Position.z = max(gl_Position.z, -.185 * gl_Position.w - .0326); // and never cut open for being too near: a hard landing brings your knees right up to your eyes. Nearer than half a metre, depth is squeezed to fit in front of the near plane
#endif
}`,
  fragmentShader: /* glsl */`${LIGHT}

#ifdef USE_INSTANCING
flat varying vec2 vShow;
#endif
#ifdef RUST
varying float vWear;
#endif
varying vec4 vC; varying vec3 vP, vN, vO, vR; varying vec2 vUv; uniform float uCap, uClear, uSkin, uSpin; uniform sampler2D uMap; uniform vec4 uGlow;
#ifdef JOINTS
varying float vOwn;
#ifdef HANDS
varying vec4 vSewn; uniform vec3 uLea;
#endif
#endif
#ifdef WEAR
uniform sampler2D uWear;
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
#ifdef USE_INSTANCING
  { float q = ${DITHER}; if (q < vShow.x || q >= vShow.y) discard; }
#endif
#ifdef FAR
  if (dist > FAR * .8 && ${DITHER} < smoothstep(FAR * .82, FAR, dist)) discard;
#endif
#if !defined(KEEP) && !defined(HANDS)
#ifdef BORE
  if (vP.y > cameraPosition.y - .4) // what you are riding on top of stays
#endif
  if (dist < uClear && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > smoothstep(uClear * .55, uClear, dist)) discard; // nothing gets between you and the chase view
#endif
  V /= max(dist, 1e-4); vec3 N = unit(vN, vec3(0., 1., 0.)); if (!gl_FrontFacing) N = -N; vec3 G = N; vec3 alb = vC.rgb; float gl = clamp(1. - vC.a, 0., 1.), ao = 1.;
#ifdef MAP
  alb = texture(uMap, vUv).rgb;
#endif
#ifdef RUST
  if (vC.a < 1. && vWear > .01) { // paint that was bright once: chalky, lifting at the edges, brown where it has gone, with long stains under every joint, and moss on whatever faces up
    float s = vO.x * .8 + vO.z, near = 1. - smoothstep(90., 420., dist), up = smoothstep(-.05, .85, G.y); vec4 a = texture(uNoise, vec2(s, vO.y + vO.x * .5) / 23.), b = texture(uNoise, vec2(s, vO.y * 1.1 - vO.x) / 5.1), e = texture(uNoise, vec2(s, vO.y + vO.z) / 1.3); float drip = texture(uNoise, vec2((vO.x - vO.z) / 3.1, vO.y / 34.)).g;
    float gone = a.r * .42 + b.r * .30 + drip * .30 + (e.r - .5) * .16 * near + .10 * smoothstep(.1, -.8, G.y) + (vWear - 1.) * .55, rust = smoothstep(.515, .575, gone), stain = smoothstep(.34, .56, gone) * vWear;
    float dull = dot(alb, vec3(.33)); alb = mix(alb, mix(vec3(dull), alb, .55) * vec3(.86, .82, .72) * (.72 + .5 * b.g), vWear * .85); alb = mix(alb, alb * vec3(.62, .36, .20), stain * .75);
    vec3 iron = mix(vec3(.085, .034, .020), mix(vec3(.30, .115, .042), vec3(.50, .235, .080), smoothstep(.45, .75, e.g)), smoothstep(.28, .72, b.b * .6 + e.r * .4)); float lip = smoothstep(.485, .515, gone) * (1. - rust) * near; alb = mix(alb, alb * 1.35 + .03, lip * .7); alb = mix(alb, iron, rust);
    float m = a.b * .34 + b.g * .34 + drip * .16 + .30 * up + (e.b - .5) * .14 * near + (vWear - 1.) * .6, grown = smoothstep(.56, .66, m) * smoothstep(-.35, .15, G.y); alb = mix(alb, mix(vec3(.026, .046, .014), vec3(.130, .185, .046), e.g * e.g * 1.7) * (.8 + .5 * a.g), grown * .94);
    vec3 r = vec3(e.r, e.g, e.b) - .5; N = unit(N + r * (.55 * rust + .9 * grown + .12 * vWear) * near, N); gl = mix(gl, .05, max(max(rust, grown), vWear * .55)); ao = mix(1., .72 + .5 * b.r, vWear) * (1. - .25 * lip); }
#endif
#ifdef SHEET
  float leaf = 0.; { vec4 m = texture(uMap, vUv); if (vUv.x > .001 && vUv.x < 1.5) { alb = m.rgb; leaf = (1. - m.a) * 2.; } } // your board's picture. Where it is see-through it is foil
#endif
#ifdef WEAR
  float worn = step(1.5, vUv.x) * step(vUv.x, 3.5), high = 0.; { vec4 m = texture(uWear, vUv - vec2(2., 0.)); if (worn > .5) { alb *= m.rgb; high = m.a; } } // what you have on: the picture of the cloth, and how high it stands (see clothes.js)
  if (vUv.x > 3.5) { // fur, a layer at a time: every hair is a dot, and the further out the layer the fewer and the thinner the dots
    float k = clamp((vC.a - .98) / .018, 0., 1.); vec2 e = (vUv - vec2(4., 0.)) / .0042 + texture(uNoise, vUv * 9.).rg * (1. + 3. * k); vec2 id = floor(e), f = fract(e) - .5; vec4 a = texture(uNoise, (id + .5) / 256.), tuft = texture(uNoise, vUv * 3.1); float px = length(fwidth(vUv)) / .0042, long_ = .35 + .45 * a.a + .55 * (tuft.g - .3), hair = smoothstep(.62, .30, length(f + (a.rg - .5) * .5) + .42 * k);
    float cover = mix(hair, clamp(1.25 - k * 1.15, 0., 1.), smoothstep(.5, 1.6, px)) * step(k, long_ + .12); if (cover < .20 + .6 * smoothstep(.5, 1.6, px) * ${DITHER}) discard; alb *= .86 + .28 * a.a; }
#endif
#ifdef CRAG
  float bedN; int kind = 1;
  { // pale limestone: stained down its length, split by thin black joints
    float ds = 1. - smoothstep(60., 260., dist / CRAG), u = dot(vP.xz, vec2(-G.z, G.x)) + (vP.x - vP.z) * .15; ao = vC.g; vec3 vP = vP / CRAG; u /= CRAG;
#ifdef CLIFFS
    u = vO.x + vO.z * .7 + vC.b * 61.; // a rounded rock turns this way and that, and the stone doesn't turn with it
#endif
    vec4 a = texture(uNoise, vec2(u / 9., vP.y / 9.)), b = texture(uNoise, vec2(u / 2.3, vP.y / 2.3)), e = texture(uNoise, vP.xz / 24. + vP.y / 40.); float dip = vO.y / CRAG + (a.r - .5) * .7, bed = texture(uNoise, vec2(vC.r * .9, dip / 7.)).g, fine = texture(uNoise, vec2(vC.r * .3 + a.g * .02, dip / 2.2)).g;
    float joint = smoothstep(.60, .88, a.b) * .8 + smoothstep(.62, .9, b.b) * .35 * ds, hg = bed * .7 + fine * .28 * ds + b.g * .22 - joint * .5;
    alb = mix(vec3(.36, .335, .315), vec3(.80, .745, .655), clamp(bed * .75 + fine * .35 + (b.r - .5) * .45 - .08, 0., 1.)); alb = mix(alb, vec3(.60, .44, .30), smoothstep(.52, .80, e.r) * .5); alb = mix(alb, vec3(.25, .26, .27), smoothstep(.58, .85, a.g) * .45); alb *= vC.r / max(vC.g, .01) * (1. - .45 * joint);
    vec3 sx = dFdx(vP), sy = dFdy(vP), p1 = cross(sy, G), p2 = cross(G, sx); float dt = dot(sx, p1); vec3 gr = sign(dt) * (dFdx(hg) * p1 + dFdy(hg) * p2); N = unit(abs(dt) * G - gr * .7 * ds, G); gl = .04; ao *= 1. - .4 * joint; bedN = bed;
#ifdef CLIFFS
    // the other kinds of rock (ROCKS in cliffs.js). lo and hi: in its hollows and on its edges; w: how much beds, thin beds, blotches and stains show
    kind = int(vC.a * 17. + .5);
    if (kind > 16) kind = 1; // the first crags (terrain.js): as worked out above
    else if (kind == 0 || kind > 9) { alb = vC.rgb; N = G; ao = .9; bedN = .5; }
    else {
      float run = texture(uNoise, vec2(u / 1.9, vP.y / 27.)).g, q = vC.b * 2., shade = vC.r / max(vC.g, .01), r1 = b.r - .5, grow = 0.; vec3 lo = vec3(.36, .335, .315), hi = vec3(.80, .745, .655), rub = vec3(.60, .44, .30); vec4 w = vec4(.75, .35, .45, .0); float split = joint;
      if (kind == 1) { lo *= mix(vec3(.92, .97, 1.06), vec3(1.10, 1., .86), q); hi *= mix(vec3(.94, .98, 1.05), vec3(1.05, 1., .90), q); }
      else if (kind == 2) { lo = vec3(.070, .078, .098); hi = mix(vec3(.20, .225, .27), vec3(.27, .255, .25), q); rub = vec3(.20, .16, .13); w = vec4(.05, .35, .80, .10); split = max(smoothstep(.66, .9, b.b) * .5, smoothstep(.62, .80, texture(uNoise, vec2(vC.r * 3.1, vO.y / 5.)).r) * .8) * ds; bedN = .5; }
      else if (kind == 3) { lo = vec3(.10, .34, .52); hi = vec3(.50, .78, .92); w = vec4(0., .05, .55, .45); split = 0.; grow = -.6 * smoothstep(.56, .78, a.g * .75 + b.g * .32); bedN = .46; }
      else if (kind == 4) { bool sea = vC.b > .48; float band = vO.y * .8 + vO.z * .55 + (a.r - .5) * 2.1 + (b.g - .5) * .35 + q * 3., s1 = texture(uNoise, vec2(.31, band / 11.)).g, s2 = texture(uNoise, vec2(.77, band / 3.1)).r; lo = sea ? vec3(.045, .17, .21) : vec3(.34, .115, .075); hi = sea ? vec3(.66, .80, .72) : vec3(.88, .66, .44); rub = sea ? vec3(.16, .42, .44) : vec3(.68, .30, .15); bed = smoothstep(.34, .64, s1 * .62 + s2 * .42); fine = s2; w = vec4(.95, .15, .22, .10); split *= .35; e.r = s1 * .9 + .1; bedN = .5; }
      else if (kind == 5) { lo = vec3(.36, .20, .18); hi = mix(vec3(.88, .60, .46), vec3(.90, .72, .60), q); rub = vec3(.52, .24, .20); w = vec4(.62, .22, .42, .25); split *= .6; }
      else if (kind == 6) { lo = vec3(.13, .135, .12); hi = vec3(.42, .42, .37); w = vec4(.12, .10, .85, .30); split *= .5; bedN = .5; grow = smoothstep(.40, .62, a.g * .45 + b.g * .30 + e.g * .30 + G.y * .30 + (q - .5) * .10); }
      else if (kind == 7) { lo = vec3(.52, .48, .42); hi = vec3(.88, .85, .78); rub = vec3(.50, .47, .40); w = vec4(0., .12, .55, .55); float row = vO.y / .62; vec2 st = vec2(vO.x / 1.25 + .5 * floor(row), row), g = abs(fract(st) - .5), pw = fwidth(st) + .001; float keep = clamp(1.3 - pw.y * 3., 0., 1.); split = max(smoothstep(.5 - .035 - pw.y, .5, g.y), smoothstep(.5 - .018 - pw.x, .5, g.x)) * keep * .9 * step(.5, abs(G.z)); bedN = .5; }
      else if (kind == 8) { lo = vec3(.25, .26, .26); hi = vec3(.60, .61, .58); rub = vec3(.34, .25, .17); w = vec4(0., 0., .40, .85); split *= .25; bedN = .42; }
      else { lo = vec3(.20, .21, .23); hi = mix(vec3(.58, .59, .60), vec3(.62, .58, .52), q); rub = vec3(.50, .44, .20); w = vec4(.16, .18, .80, .15); split *= .8; bedN = .5; }
      alb = mix(lo, hi, clamp(bed * w.x + fine * w.y + (r1 + .5) * w.z + (run - .15) * w.w - .08, 0., 1.)); alb = mix(alb, rub, smoothstep(.52, .80, e.r) * (kind == 3 ? 0. : .55)); alb *= shade * (1. - .5 * split) * (.90 + .2 * q * (kind == 4 ? .5 : 1.));
      if (grow > 0.) { vec3 m = mix(vec3(.035, .060, .016), vec3(.165, .225, .058), b.b * b.b + .25 * b.r); alb = mix(alb, m * (.7 + .6 * a.b), grow * .92); }
      if (grow < 0.) { alb = mix(alb, vec3(.80, .90, .95), -grow * .7); grow = 0.; } // where it has gone white
      hg = bed * w.x * .8 + fine * .22 * ds * w.y + b.g * .30 * w.z + run * .5 * w.w - split * .45 + grow * (.25 + .4 * b.r * ds); gr = sign(dt) * (dFdx(hg) * p1 + dFdy(hg) * p2); N = unit(abs(dt) * G - gr * (kind == 3 ? .22 : .7) * ds, G); ao = vC.g * (1. - .4 * split);
      if (kind == 3) gl = .72; else if (kind == 2) gl = .16;
    }
#endif
  }
#elif defined(BOARD) && !defined(MAP) && !defined(JOINTS)
  { float cloth = step(.93, vC.a) * step(vC.a, .945); vec4 q = texture(uNoise, vO.xy * 5. + vO.z * 4.), w = texture(uNoise, vO.zy * 17. + vO.x * 13.); // ripstop: a fine grid in a dull shell, and a taped seam down the outside
    float px = length(fwidth(vO)), fine = 1. - smoothstep(.0008, .0026, px), grid = max(smoothstep(.90, 1., abs(fract(vO.y * 95.) - .5) * 2.), smoothstep(.90, 1., abs(fract(atan(vO.z, vO.x) * 9.) - .5) * 2.)) * fine, seam = exp(-vO.x * vO.x / .000006) * step(0., vO.z);
    alb *= 1. + cloth * (.10 * grid - .40 * seam + (q.r - .5) * .22); N = normalize(N + (vec3(q.r, q.g, q.b) - .5) * .16 * cloth + (vec3(w.r, w.g, w.b) - .5) * mix(.10, .16, cloth) * fine); gl = mix(gl, .10, cloth); }
#elif defined(KUMO)
  { // lacquer that has been out in the weather, with a nap of fine hair, and paper with fibres in it
    vec4 a = texture(uNoise, vO.xz / 5.3 + vO.y / 7.1), b = texture(uNoise, vO.xy / 1.3 + vO.z / 1.7), e = texture(uNoise, vec2(vO.x + vO.z, vO.y) * vec2(1.9, .31)); float near = 1. - smoothstep(60., 190., dist), lampy = step(1.001, vC.a);
    alb *= mix(.72 + .56 * a.r, .80 + .40 * a.g, lampy); alb *= 1. + near * ((b.r - .5) * .5 + (e.g - .5) * .35); N = normalize(N + ((vec3(b.r, b.g, a.r) - .5) * .34 + (vec3(e.r, 0., e.b) - .25) * .10) * near * (1. - .6 * lampy)); gl *= .55 + .7 * a.g;
    alb += (1. - lampy) * vec3(.16, .15, .17) * pow(1. - facing(N, V), 3.) * near; }
#elif defined(ROCK)
  vec4 a = texture(uNoise, vec2(vP.x + vP.z * .6, vP.y) / 5.), b = texture(uNoise, vec2(vP.z - vP.x * .5, vP.y) / 1.44); alb = mix(vec3(.36, .33, .31), vec3(.76, .71, .64), a.r * .7 + b.g * .4) * (1. - .6 * smoothstep(.4, .7, a.b)); N = normalize(N + (vec3(a.r, b.r, b.g) - .5) * .9);
#elif defined(JOINTS) && !defined(HANDS)
  { // shell cloth: soft hollows with creases running between them, and the grid of the weave when you are close enough to see one
    float cloth = step(.72, vC.a) * step(vC.a, .97), fur = step(.97, vC.a) * step(vC.a, 1.), near = 1. - smoothstep(7., 22., dist), px = length(fwidth(vO)), fine = 1. - smoothstep(.0007, .0022, px); vec4 w = texture(uNoise, vO.zy * vec2(.9, .55) + vO.x * .7), q = texture(uNoise, vO.zy * vec2(2.3, 1.5) + vO.x * 1.9 + w.rg * .25);
    float a = 1. - abs(w.g * 2. - 1.), b = 1. - abs(q.r * 2. - 1.), crease = a * a * .0024 + b * b * .0007 * fine, grid = max(smoothstep(.84, 1., abs(fract(vO.y * 110.) - .5) * 2.), smoothstep(.84, 1., abs(fract(vO.z * 110. + vO.x * 60.) - .5) * 2.)) * fine, h = (crease + grid * .00012) * cloth * near;
#ifdef WEAR
    if (worn > .5) { grid *= .35; h = grid * .00012 * cloth * near + high * .0055; w.r = mix(.5, w.r, .5); b = .6; } else if (vUv.x > 3.5) { cloth = 0.; h = 0.; } // its own folds are drawn on it
#endif
   
    vec3 sx = dFdx(vP), sy = dFdy(vP), p1 = cross(sy, G), p2 = cross(G, sx); float dt = dot(sx, p1); vec3 gr = sign(dt) * (dFdx(h) * p1 + dFdy(h) * p2); N = unit(abs(dt) * G - gr * 1.2, G);
    alb *= 1. + ((w.r - .5) * .16 + (b - .6) * .10 - grid * .10) * cloth; alb += (worn > .5 ? alb : vC.rgb) * .55 * pow(1. - facing(N, V), 3.) * cloth;
    if (fur > .5 && vUv.x < 3.5) { vec4 f = texture(uNoise, vO.zy * 7. + vO.x * 5.), e = texture(uNoise, vO.yx * 13. + vO.z * 9.); N = unit(G + (vec3(f.r, f.g, e.r) - .5) * 1.1 * near, G); alb *= .84 + .32 * f.b * near + .08; alb += vC.rgb * .45 * pow(1. - facing(G, V), 2.); } } // fur: every tuft its own way, and bright along the edge
#elif defined(JOINTS)
  { // the glove, cut out and sewn: leather for the palm and over the fingertips, softshell on the back, a stitched seam where they meet
    vec4 q = texture(uNoise, vO.xz * 9. + vO.y * 7.), w = texture(uNoise, vO.xz * 1.7 + vO.y * 1.9); float px = length(fwidth(vO)), fine = 1. - smoothstep(.0006, .0016, px), glove = step(.75, vSewn.w), up = vSewn.x, tip = vSewn.z - .0165;
    float edge = min(up - .0012, max(tip, up - .0065)), lea = (1. - smoothstep(-.0004, .0004, edge)) * glove, seam = exp(-edge * edge / .0000011) * glove, st = edge - .0021, run = abs(tip) < abs(up - .0012) ? atan(up, vO.x) * .009 : vSewn.y > .02 ? vSewn.y * .030 : vO.z * 1.05;
    float dash = smoothstep(.16, .30, abs(fract(run * 300.) - .5)) , sew = exp(-st * st / .00000022) * dash * glove * fine;
    float j = abs(vSewn.y - floor(vSewn.y + .5)) * .026, on = step(.5, vSewn.y) * step(vSewn.y, 2.5) * glove, fold = on * exp(-j * j / .000022);
    float h = -seam * .0011 + sew * .00035 + fold * (lea > .5 ? -.00025 * exp(-j * j / .000004) : .00010 * cos(j * 1400.)) + (lea > .5 ? .00022 * q.b + .0003 * w.r : (.00010 * sin(vO.x * 4200. + vO.y * 2500.) * sin(vO.z * 4200.) + .00012 * q.g) * (1. - smoothstep(.0002, .0006, px))) * glove + .0004 * w.g;
    alb = mix(alb, uLea, lea); alb *= 1. - .55 * seam - .08 * fold * (.5 + .5 * -cos(j * 2100.)) * (1. - lea); alb *= mix(.92 + .16 * q.g, .80 + .55 * smoothstep(.35, .75, q.b), lea); alb += (1. - lea) * glove * .035 * pow(1. - facing(N, V), 3.); alb = mix(alb, vec3(.62, .50, .33), sew * .85);
    vec3 sx = dFdx(vR), sy = dFdy(vR), p1 = cross(sy, G), p2 = cross(G, sx); float dt = dot(sx, p1); vec3 gr = sign(dt) * (dFdx(h) * p1 + dFdy(h) * p2); N = unit(abs(dt) * G - gr * 1.1, G); gl = .02 + .05 * lea; }
#elif defined(HANDS)
  vec4 q = texture(uNoise, vO.xz * 7. + vO.y * 5.), w = texture(uNoise, vO.xz * 1.6 + vO.y * 1.3); float cloth = step(.85, vC.a), skin = step(.45, vC.a) * (1. - cloth); // grain in the leather, a weave in the cloth
  N = normalize(N + (vec3(q.r, q.g, q.b) - .5) * (.20 * skin + .10 * cloth)); alb *= 1. - skin * .30 * smoothstep(.45, .8, q.b) + (w.r - .5) * .16; 
#ifdef WEAR
  if (worn > .5) { float h = high * .0045; vec3 sx = dFdx(vR), sy = dFdy(vR), p1 = cross(sy, G), p2 = cross(G, sx); float dt = dot(sx, p1); vec3 gr = sign(dt) * (dFdx(h) * p1 + dFdy(h) * p2); N = unit(abs(dt) * G - gr * 1.2, G); } // the end of your sleeve: its seams and its padding
#endif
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
#ifdef SHEET
  if (leaf > .01) { // the colours go by where you see it from, so they run along it as you turn
    vec4 n = texture(uNoise, vUv * vec2(1.5, 9.)); float band = dot(V, vec3(1.7, .8, 1.1)) + vUv.y * 2.6 + vUv.x * .35 + n.r * .30; vec3 R = reflect(-V, unit(N + (vec3(n.g, n.b, n.r) - .5) * .22, N)), sheen = mix(vec3(1.), hue(band), .80), e = skyTex(R); float g = fract(texture(uNoise, vUv * vec2(9., 54.)).a * 7.3 + dot(V, vec3(5., 3., 4.)));
    c = mix(c, c * mix(vec3(.50), sheen, .45) + (e * .50 + uSunCol * sh * .08) * sheen * mix(alb, vec3(1.), .30), leaf); c += (uSunCol * sh + uSkyCol) * sheen * smoothstep(.94, 1., g) * leaf * .55; }
#ifdef JOINTS
  if (vC.a < 0.) { vec3 R = reflect(-V, N), e = skyTex(R); e = mix(e, uSnowCol * (uSunCol * .5 + uSkyCol * .5), smoothstep(.05, -.35, R.y)); e *= mix(.30, 1., smoothstep(.02, .42, abs(R.y + .06))); c = alb * .22 * (uSkyCol + uSunCol * sh * max(dot(N, uSun), 0.)) + e * alb * .85 + uSunCol * sh * pow(max(dot(R, uSun), 0.), mix(90., 24., -vC.a * 2.)) * .9; } // metal, or cloth that would like to be
#endif
#endif
#ifdef FOIL
  { vec3 R = reflect(-V, N); float f = .03 + .3 * pow(1. - facing(N, V), 5.); c += rain * shine * (uSkyCol + uSunCol * sh * .6) * ao + skyTex(R) * f * ao + uSunCol * sh * pow(max(dot(R, uSun), 0.), 60.) * .16; }
#endif
#ifdef HANDS
  if (uGlow.w > .001) { vec3 L = uGlow.xyz + vec3(0., .008, 0.) - vR; float d2 = dot(L, L); c += alb * vec3(1., .50, .16) * uGlow.w * (max(dot(N, normalize(L)), 0.) * .8 + .2) * .0016 / (d2 + .0007) * ao; }
#endif
#ifdef ITEM
  if (vC.a < .45) { vec3 R = reflect(-V, N), e = skyTex(R); e = mix(e, uSnowCol * (uSunCol * .5 + uSkyCol * .5), smoothstep(.05, -.35, R.y)); e *= mix(.22, 1., smoothstep(.02, .42, abs(R.y + .06))) * (.86 + .28 * texture(uNoise, vec2(vO.x * 60., vO.y * 1.5)).g); /* a dark line of horizon in it, which is what makes metal look like metal */ float f = pow(1. - facing(N, V), 5.); c = alb * .22 * (uSkyCol + uSunCol * sh * max(dot(N, uSun), 0.)) + e * mix(alb, vec3(1.), f) * .85 + uSunCol * sh * pow(max(dot(R, uSun), 0.), 90.) * 1.6; c *= .35 + .65 * ao; if (uSkin > 3.5 && vC.a < .2) c += alb * mix(.25, .8, uNight); }
#endif
#ifdef SUGAR
  // Dichroic glazing and polished chrome. Reflection bands move with the eye.
  if (vC.a < .3) {
    vec3 R = reflect(-V,N);
    float f = pow(1. - facing(N,V), 3.);
    vec3 film = .66 + .34 * cos(vec3(.3,2.4,4.5) + 9. * R.y + 2. * R.x);
    c = .34*c + film * (skyTex(R) + vec3(.15,.07,.19)) * mix(alb,vec3(1.),.18+.6*f);
    c += vec3(.9,.4,.67) * pow(max(0.,1.-abs(R.y+.18)),30.) * .46;
  }
  c += alb * vec3(.21,.045,.12) * (.55 + uNight);
#endif
#ifdef TIDE
  // Keep grout small at a distance. The suspended pool is continuous
  // across the seams, so sample ripples in world space along the run.
  vec2 tileUV = vec2(abs(G.x) > .7 ? vO.z : vO.x, abs(G.y) > .7 ? vO.z : vO.y) * 4.;
  vec2 px = fwidth(tileUV) + .001;
  vec2 edge = smoothstep(vec2(0.),px+.027,abs(fract(tileUV+.5)-.5));
  if (abs(vC.a-.65) < .01) {
    c *= 1. - .42 * (1.-edge.x*edge.y) * (1.-smoothstep(.15,.8,max(px.x,px.y)));
  }
  if (vC.a < .05) {
    vec2 p = vec2(vO.x,vP.z) * .066;
    vec3 a = texture(uNoise,p+uTime*.016).rgb;
    vec3 b = texture(uNoise,p.yx*1.7-uTime*.022).rgb;
    float line = pow(max(0.,1.-abs(a.r+b.b-1.)),9.);
    c = alb * (.48 + .58*a.g + .33*b.r) + vec3(.53,.98,.88) * line * .58;
  }
  c += alb * vec3(.055,.23,.24) * (.6 + uNight);
#endif
  c += alb * max(vC.a - 1., 0.) * mix(.8, 2.2, uNight);
#ifdef CLIFFS
  if (kind > 9) c = alb * mix(.95, 3.4, uNight); // a light behind it
  else if (kind == 3) { vec3 R = reflect(-V, N); float f = .05 + .55 * pow(1. - facing(N, V), 4.), deep = .35 + .65 * texture(uNoise, vec2(vO.x / 7. + vC.b, vO.y / 19.)).b; c += skyTex(R) * f * ao * .8 + vec3(.03, .26, .40) * deep * (uSkyCol * .55 + uSunCol * .07 * (.4 + .6 * sh) + .05 * uNight) * ao; } // light that has been in the ice and come out again
#endif
#ifdef FAR
  if (vC.a < 1.) c += alb * vec3(1., .86, .56) * (.05 + .10 * pow(1. - facing(N, V), 2.)) * uNight; // there is a light on inside
#endif
#ifdef POOL
  { float h = vO.z < -108. ? vO.y + 27. : vO.y; if (vC.a < 1.) c += alb * vec3(.12, .95, .52) * exp(-max(h, 0.) / 24.) * smoothstep(-4.5, .8, h) * (.62 - .38 * N.y) * mix(.16, 1.7, uNight); } // lit from under the water
#endif
  if (uCap > 0.) {
#ifdef CRAG
    vec4 n = texture(uNoise, (vP.xz / 2.4 + vO.y * .2) / CRAG);
#else
    vec4 n = texture(uNoise, vP.xz / 2.4 + vO.y * .2);
#endif
     float s = smoothstep(.45, .62, G.y * uCap + (n.r - .5) * .6 + (n.g - .5) * .35);
#ifdef CRAG
    s = smoothstep(.30, .46, G.y + (n.r - .5) * .35 + (bedN - .5) * (CRAG > 1. ? .28 : .5) + (CRAG > 1. ? .06 : 0.)); // it lies on every shelf, and clings to the rough beds
#ifdef CLIFFS
    if (kind > 9) s = 0.;
#endif
#endif
    c = mix(c, snowLit(normalize(mix(N, vec3(0., 1., 0.), .35)), V, vP, .95, sh, uSnowCol * .95), s); }
#ifdef HANDS
  gl_FragColor = vec4(sane(c), 1.);
#else
  gl_FragColor = vec4(air(c, vP), 1.);
#endif
#ifdef KEEP
  gl_FragColor.a = 0.; // moves along with the camera, so motion blur leaves it alone
#endif
}` }));

// The water park (see park.js): its water, the steam lying on it, and what comes over the edge. color: for the water, how far in from the side
// and how stirred up; for steam the same and which layer; for a fall, across it, metres down it, how much of the way down, and how far that is
export const waterMaterial = (what, far) => new THREE.ShaderMaterial({ uniforms: U, defines: { [what]: 1, FAR: far.toFixed(1) }, side: THREE.DoubleSide, ...(what === 'WATER' ? {} : { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }),
  vertexShader: `attribute vec4 color; varying vec4 vC; varying vec3 vP, vO; void main() { vC = color; vO = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${LIGHT} varying vec4 vC; varying vec3 vP, vO;
const vec3 GREEN = vec3(.10, .95, .50);
void main() {
  vec3 V = cameraPosition - vP; float dist = length(V), gone = smoothstep(FAR * .82, FAR, dist); V /= max(dist, 1e-4);
#ifdef WATER
  if (gone > 0. && ${DITHER} < gone) discard; float near = 1. - smoothstep(150., 900., dist);
  vec4 a = texture(uNoise, vO.xz / 41. + uTime * vec2(.021, .013)), b = texture(uNoise, vO.zx / 17. - uTime * vec2(.017, .029)), e = texture(uNoise, vO.xz / 90. + a.rg * .10 + uTime * .006);
  vec2 g = (a.rg - .5) * .20 + (b.gr - .5) * .16 * near; g *= 1. + 2.2 * vC.g; vec3 N = normalize(vec3(g.x, 1., g.y)); float sh = sunlight(vP, vec3(0., 1., 0.)), f = .03 + .97 * pow(1. - facing(N, V), 5.);
  vec2 q = vO.xz + g * 26. + V.xz * 5.; vec2 w = fwidth(q) + .001, l = abs(fract(q / 6. - .5) - .5) * 6., line = smoothstep(.22 + w, .22 - w, l) * clamp(1.4 - w / 1.6, 0., 1.); float grid = max(line.x, line.y), lane = smoothstep(.9 + w.x, .9 - w.x, abs(abs(q.x + 8.) - 26.)) * clamp(1.6 - w.x, 0., 1.);
  float ca = 1. - abs(a.b + b.b - 1.) * 2.; ca = pow(clamp(ca, 0., 1.), 5.) * near; vec3 bed = mix(vec3(.16, .62, .55), vec3(.05, .36, .34), smoothstep(.0, .75, 1. - vC.r)); bed *= 1. - .34 * grid - .55 * lane; bed *= .72 + .56 * e.r;
  vec3 c = bed * (uSunCol * max(uSun.y, 0.) * sh * (.55 + .8 * ca) + uSkyCol * .8); c += (bed * .55 + GREEN * .16) * GREEN * mix(.35, 1.45, uNight) * (.16 + 1.5 * pow(vC.r, 3.) + 1.3 * e.r * e.r + 1.1 * ca); // lamps along the sides, under the surface
  vec3 R = reflect(-V, N); R.y = abs(R.y); c = mix(c, skyTex(R) * mix(.9, 1.6, uNight), f * .85) + uSunCol * sh * pow(facing(R, uSun), 180.) * 1.8;
  float foam = smoothstep(.42, .80, vC.g * (.55 + .9 * b.r) + .30 * a.g * step(.05, vC.g)); c = mix(c, vec3(.80, .90, .86) * (uSunCol * max(uSun.y, 0.) * sh + uSkyCol) + GREEN * .55 * uNight, foam * .8);
  gl_FragColor = vec4(air(c, vP), 1.);
#endif
#ifdef STEAM
  vec2 d = uTime * vec2(.011, .007) * (1. + vC.b); float n = texture(uNoise, vO.xz / 118. + d + vC.b * .37).r * .62 + texture(uNoise, vO.zx / 47. - d * 1.7 + vC.b * .71).g * .38;
  float k = smoothstep(.46 + vC.b * .10, .82, n + vC.g * .22) * smoothstep(1., .82, vC.r) * mix(.40, .72, uNight) * smoothstep(25., 120., dist) * (1. - gone); vec3 c = uSkyCol * .95 + uSunCol * .32 * sunlight(vP, vec3(0., 1., 0.)) + GREEN * mix(.03, .62, uNight) * (1.15 - vC.b); gl_FragColor = vec4(air(c, vP), k);
#endif
#ifdef FALL
  float t = vC.g / 34. - uTime * .62, s = texture(uNoise, vec2(vC.r / 23., t * .42)).r * .6 + texture(uNoise, vec2(vC.r / 6.1 + .3, t * .9)).g * .5, k = mix(.80, smoothstep(.36, .74, s), smoothstep(.0, .22, vC.b)); k *= smoothstep(1., .42, vC.b) * .86 * (1. - gone);
  vec3 c = vec3(.86, .95, .93) * (uSunCol * .42 * sunlight(vP, vec3(0., 1., 0.)) + uSkyCol * .9) * (.75 + .5 * s) + GREEN * uNight * .85 * exp(-vC.g / 30.); gl_FragColor = vec4(air(c, vP), k);
#endif
#ifdef STREAM
  // vC: metres across, seconds since it set out, how broken up, how much of it. It is carried along by the seconds, so it stretches as it falls faster
  float t = vC.g - uTime, foam = vC.b, near = 1. - smoothstep(120., 700., dist); vec4 a = texture(uNoise, vec2(vC.r / 9., t * .30)), b = texture(uNoise, vec2(vC.r / 2.6 + a.g * .10, t * .62)), d = texture(uNoise, vec2(vC.r / .9, t * 1.5));
  float s = a.r * .50 + b.g * .38 + mix(.5, d.r, near) * .22, white = smoothstep(.62 - .42 * foam, .92 - .40 * foam, s), rope = smoothstep(.10 + .30 * foam, .42 + .34 * foam, s), k = clamp(vC.a, 0., 1.) * mix(.90, rope, clamp(foam * 1.5 - .12, 0., 1.)) * (1. - gone);
  k *= smoothstep(0., .30, vC.a + (s - .5) * .8 * step(vC.a, .7)); if (k < .012) discard;
  vec3 N = unit(cross(dFdx(vP), dFdy(vP)), vec3(0., 1., 0.)); if (dot(N, V) < 0.) N = -N; N = normalize(N + (vec3(b.r, d.g, a.b) - .5) * .9); float sh = sunlight(vP, vec3(0., 1., 0.)), f = .04 + .96 * pow(1. - facing(N, V), 4.), thru = pow(max(dot(-V, uSun), 0.), 5.); vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 sun = uSunCol * sh, c = mix(vec3(.10, .34, .37), vec3(.26, .60, .60), s) * (sun * (.22 + .5 * max(dot(N, uSun), 0.)) + uSkyCol * .75); c = mix(c, skyTex(R), f * .7); c += sun * pow(max(dot(R, uSun), 0.), 70.) * 1.3 + sun * thru * vec3(.7, .95, .9) * (.35 + .8 * white);
  c = mix(c, vec3(.90, .96, .97) * (sun * (.30 + .42 * max(dot(N, uSun), 0.)) + uSkyCol * .92), white * .92); c += mix(vec3(.10, .42, .50), vec3(.55, .80, .85), white) * uNight * (.05 + .20 * white); // it holds a little light of its own after dark
  gl_FragColor = vec4(air(c, vP), k);
#endif
}` });
// Drops, and puffs of mist. Each corner knows where it was flung from (position), how (fling.xyz) and which corner it is; the rest is sums
export const dropMaterial = far => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: `attribute vec4 fling; attribute vec3 kind; uniform float uTime; varying vec2 q; varying vec3 vP, vI; void main() { float m = step(3.5, fling.w), i = fling.w - m * 4., u = fract(uTime / kind.y + kind.x), t = u * kind.y; q = vec2(i == 1. || i == 2. ? 1. : -1., i > 1.5 ? 1. : -1.);
    vec3 v = fling.xyz - vec3(0., 9.8, 0.) * t * (1. - m), p = position + fling.xyz * t - vec3(0., 4.9, 0.) * t * t * (1. - m); vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vec4 o = viewMatrix * w; float s = kind.z * mix(1., .45 + 1.1 * u, m);
    vec2 d = (viewMatrix * modelMatrix * vec4(v, 0.)).xy; float l = length(d); d = l > .01 ? d / l : vec2(0., 1.); d = mix(d, vec2(0., 1.), m); s = max(s, -o.z * .0011); /* never less than a pixel or so, only fainter */ o.xy += (vec2(d.y, -d.x) * q.x + d * q.y * mix(1. + min(l, 14.) * .11, 1., m)) * s; vI = vec3(m, u, kind.x + position.x * .07); gl_Position = projectionMatrix * o; }`,
  fragmentShader: `${LIGHT} varying vec2 q; varying vec3 vP, vI; void main() { float r = dot(q, q); if (r > 1.) discard; vec3 V = cameraPosition - vP; float dist = length(V), sh = sunlight(vP, vec3(0., 1., 0.)), thru = pow(max(dot(-V / dist, uSun), 0.), 6.), n = texture(uNoise, q * .16 + vI.z + uTime * .01).r, k = vI.x > .5 ? pow(1. - r, 1.6) * smoothstep(.25, .75, n) * .30 * smoothstep(0., .2, vI.y) * (1. - vI.y) : (1. - r) * .85 * smoothstep(1., .6, vI.y); k *= 1. - smoothstep(FAR_ * .7, FAR_, dist) ; vec3 c = vec3(.92, .97, .98) * (uSunCol * sh * (.42 + 1.6 * thru) + uSkyCol * .95) + vec3(.30, .60, .68) * uNight * .22; gl_FragColor = vec4(air(c, vP), k); }`.replaceAll('FAR_', far.toFixed(1)) });
export const flameMaterial = () => new THREE.ShaderMaterial({ uniforms: { uPow: { value: 0 }, uLag: { value: 0 }, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
  vertexShader: `uniform float uPow, uLag; varying vec2 q; void main() { q = vec2(position.x * 2., position.y + .5); vec4 o = modelViewMatrix * vec4(0., 0., 0., 1.); vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), x = normalize(cross(up, vec3(0., 0., 1.))); float h = .044 * (.55 + .45 * uPow); o.xyz += x * (q.x * .013 + uLag * q.y * q.y * h) + up * ((q.y * 1.12 - .06) * h); gl_Position = projectionMatrix * o; gl_Position.z = .08 * (gl_Position.w - .04) - gl_Position.w; }`,
  fragmentShader: `precision highp float; uniform float uPow, uTime; varying vec2 q; void main() { float y = q.y, t = uTime, x = q.x + (sin(y * 7. - t * 13.) * .16 + sin(y * 13. - t * 21.) * .07) * y * y, w = .62 * pow(max(y, 0.), .45) * pow(max(1. - y, 0.), .85) * 1.55, d = 1. - abs(x) / max(w, .001), a = smoothstep(0., .55, d) * smoothstep(0., .07, y); float core = smoothstep(.25, .95, d) * smoothstep(1., .25, y); vec3 c = mix(vec3(1.6, .42, .05), vec3(2.6, 1.9, .85), core); c = mix(vec3(.12, .30, 1.3), c, smoothstep(.05, .30, y + core * .1)); float hollow = 1. - .55 * smoothstep(.35, .0, y) * core; a *= hollow * min(uPow * 1.4, 1.); gl_FragColor = vec4(c * a * 1.25, a * .80); }` });

export const trackMaterial = () => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  vertexShader: `attribute vec3 info; varying vec3 vI, vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vI = info; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z -= .0004 * gl_Position.w; }`,
  fragmentShader: /* glsl */`${LIGHT} ${DEEP} varying vec3 vI, vP; // across -1..1, strength, along
void main() { // a trench with a clean floor, a shaded wall on the sunny side, and crumbs heaped along both edges
  float n = texture(uNoise, vec2(vI.x * .11, vI.z * .16)).g, m = texture(uNoise, vec2(vI.x * .4, vI.z * .5)).r, a = abs(vI.x) + (n - .5) * .22, cut = 1. - smoothstep(.40, .62, a), heap = smoothstep(.46, .66, a) * (1. - smoothstep(.70, 1., a + (m - .5) * .4)); float far_ = 1. - known(vP.xz); if (max(cut, heap) * vI.y * far_ < .01) discard; // close by, the snow itself is bent instead
  vec3 px = dFdx(vP), py = dFdy(vP), U_ = unit(cross(px, py), vec3(0., 1., 0.)); U_ *= sign(U_.y + 1e-5); vec3 X = unit(px * dFdy(vI.z) - py * dFdx(vI.z), vec3(1., 0., 0.)); X *= sign(dot(X, px * dFdx(vI.x) + py * dFdy(vI.x)) + 1e-9);
  float wall = smoothstep(.22, .46, a) * (1. - smoothstep(.52, .70, a)), back = smoothstep(.64, .74, a) * (1. - smoothstep(.85, 1., a)); vec3 V = unit(cameraPosition - vP, vec3(0., 1., 0.)), N = normalize(U_ + X * sign(vI.x) * (back * .8 - wall * 1.5) + vec3(m - .5, 0., n - .5) * (.25 + .9 * heap));
  float sh = sunlight(vP, U_); vec3 alb = uSnowCol * mix(vec3(.60, .69, .79), vec3(.92), heap); vec3 c = snowLit(N, V, vP, mix(.62, 1., heap) + .1 * n, sh, alb);
  gl_FragColor = vec4(air(c, vP), max(cut * .92, heap * .9) * vI.y * far_); }` });

// it travels with you, so it clears the alpha it covers: that is what keeps the ground's motion blur off it
export const sprayMaterial = () => new THREE.ShaderMaterial({ uniforms: { ...U, uPix: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `attribute vec4 dat; varying float vA; varying vec3 vP; varying float vK; uniform float uPix; void main() { vP = position; vA = dat.x; vK = dat.z; vec4 v = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(dat.y * uPix / max(-v.z, .1), 1., uPix * .5); vA *= vK > .5 ? smoothstep(.1, .5, -v.z) : smoothstep(.1 + dat.y * .6, .3 + dat.y * 3.2, -v.z); }`,
  fragmentShader: `${LIGHT} varying float vA; varying vec3 vP; varying float vK; void main() { vec2 q = gl_PointCoord - .5; float r = length(q) * 2.; if (r > 1.) discard; float n = vK > .5 ? 1. : texture(uNoise, gl_PointCoord * .16 + vK).r * 1.5 - .1; float a = vA * (vK > .5 ? smoothstep(1., .2, r) : smoothstep(1., .0, r) * smoothstep(.25, .85, n)); float sh = sunlight(vP, vec3(0., 1., 0.)); vec3 n_ = vec3(q.x * 2., -q.y * 2., sqrt(max(1. - r * r, 0.))); float to = dot(n_, mat3(viewMatrix) * uSun) * .5 + .5; vec3 c = uSnowCol * (uSkyCol * (.62 + .34 * n_.y) + uSunCol * sh * mix(.55, .02 + .80 * to * to, vK > .5 ? 0. : 1.) + uSunCol * sh * pow(facing(unit(vP - cameraPosition, uSun), uSun), 4.) * .30); // round, and lit from one side; bright when the sun is behind it
  c *= vK > .5 ? vec3(1.) : mix(vec3(.60, .70, .86), vec3(1.), smoothstep(.15, .85, fract(vK * 17.3) * .6 + n * .5)); // no two lumps the same, or it is a white smudge on white
  if (vK > 1.) { gl_FragColor = vec4(mix(vec3(2.6, .52, .04), vec3(4.4, 2.1, .45), smoothstep(.6, .1, r) * vA), a); return; } // a spark: white in the middle, and orange as it goes out
  gl_FragColor = vec4(air(c, vP), a); }` });

// Steam, and the smoke in it: each puff is a card turned to face you, worked out as if it were a round, lumpy, solid thing with light
// going some way into it. It wears away from the edges in as it gets older. The matrix it comes with is not a matrix: how big it is,
// a number of its own, and how old (0 to 1); how much of it there is, how sooty, and how much of the fire is on it; and where.
// position is nothing at all, so that it throws no square shadow; corner is where the corners are
export const steamMaterial = () => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: `attribute vec2 corner; varying vec2 q; varying vec3 vP; flat varying vec3 vA, vB; flat varying mat2 vR; void main() { mat4 m = instanceMatrix; vA = m[0].xyz; vB = m[1].xyz; q = corner; vec4 w = modelMatrix * vec4(m[3].xyz, 1.); mat3 e = transpose(mat3(viewMatrix)); w.xyz += (e[0] * corner.x + e[1] * corner.y) * vA.x; vP = w.xyz;
    float a = vA.y * 40. + vA.z * (fract(vA.y * 7.) - .5) * 1.8; vR = mat2(cos(a), sin(a), -sin(a), cos(a)); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${LIGHT} varying vec2 q; varying vec3 vP; flat varying vec3 vA, vB; flat varying mat2 vR;
float lumps(vec2 p) { vec2 u = vR * p * .17 + vA.y * vec2(3.7, 9.1); return texture(uNoise, u + vec2(0., -vA.z * .11)).r * .74 + texture(uNoise, u * 2.3 + vec2(vA.z * .16, .3)).b * .24 + texture(uNoise, u * 3.1 - .2).g * .10; }
void main() {
  float r = length(q); if (r > 1.) discard; vec3 V = cameraPosition - vP; float dist = length(V); V /= max(dist, 1e-4);
  float n = lumps(q), in_ = 1. - r + (n - .52) * 1.15, thr = mix(.10, .62, vA.z * vA.z), a = smoothstep(thr, thr + mix(.20, .55, vA.z), in_) * smoothstep(1., .80, r) * vB.x; a *= smoothstep(vA.x * .35 + .3, vA.x * 1.6 + 1.2, dist); if (a < .008) discard; // it thins out as you go into it, and you never see that it is flat
  vec2 e = vec2(.16, 0.), g = vec2(lumps(q + e) - n, lumps(q + e.yx) - n) / e.x; vec3 N = normalize(vec3(q - g * .8, sqrt(max(1. - r * r, 0.)) * .85 + .22)) * mat3(viewMatrix);
  float sh = sunlight(vP, N), to = dot(N, uSun) * .5 + .5, deep = smoothstep(.25, .72, n), thru = pow(facing(-V, uSun), 5.) * (1. - .75 * a);
  vec3 alb = mix(vec3(.94, .95, .97), vec3(.33, .31, .33), vB.y * (1.15 - .55 * n)); // white steam, greyer the more smoke is in it
  vec3 c = alb * (uSunCol * sh * (.06 + .80 * to * to * to + thru * .8) * mix(.72, 1., smoothstep(-.7, .5, q.y)) + mix(uBounce, uSkyCol, N.y * .5 + .5) * (.78 + .30 * deep)) * mix(.72, 1.04, deep);
  c += vec3(1., .42, .12) * vB.z * (.10 + 1.3 * uNight) * (1. - .6 * r) * (1.2 - n); // lit from underneath, just out of the chimney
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
export const jointDepthMaterial = uB => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uB }, vertexShader: `attribute vec4 skin; uniform mat4 uB[26]; void main() { vec4 p = vec4(position, 1.); vec3 q = mix((uB[int(skin.x + .5)] * p).xyz, (uB[int(skin.y + .5)] * p).xyz, skin.z); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(q, 1.); gl_Position.z = max(gl_Position.z, -1.); }`, fragmentShader: `void main() { gl_FragColor = vec4(1.); }` });
export const depthMaterial = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `${VIN} void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * IM * vec4(position, 1.); gl_Position.z = max(gl_Position.z, -1.); }`, fragmentShader: `void main() { gl_FragColor = vec4(1.); }` });
