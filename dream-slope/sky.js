// Six skies, painted once each into a panorama, and the country a kilometre below.
import * as THREE from './three.module.min.js';
import { U, LIGHT } from './shaders.js';

const C = (r, g, b) => new THREE.Color(r, g, b);
export const MOODS = [ // light in linear units. from: where it comes from, mostly ahead of you. low, high: what the shadows and the lights lean towards
  { name: '上の街', en: 'the town above', kind: 0, from: [.76, .52, .30], sun: C(2.45, 2.02, 1.50), sky: C(.34, .52, .92), bounce: C(.50, .52, .58), fogA: C(.56, .76, 1.02), fogB: C(.26, .50, .84), fog: 1 / 1750, night: 0, snow: C(.97, .985, 1), exposure: .74, low: C(.94, .99, 1.09), high: C(1.03, 1.0, .965) },
  { name: '枝の森', en: 'the branching wood', kind: 3, from: [.34, .34, -.90], sun: C(3.7, 2.62, 1.50), sky: C(.44, .55, .72), bounce: C(.58, .50, .40), fogA: C(1.16, .84, .46), fogB: C(.42, .46, .46), fog: 1 / 1700, night: 0, snow: C(1, .99, .97), exposure: .70, low: C(.95, 1.0, 1.04), high: C(1.04, 1.0, .94) },
  { name: '白い回廊', en: 'white corridor', kind: 2, from: [.60, .38, -.74], sun: C(4.0, 2.45, 1.75), sky: C(.62, .62, 1.0), bounce: C(.72, .54, .60), fogA: C(1.0, .64, .62), fogB: C(.42, .46, .70), fog: 1 / 1950, night: 0, snow: C(1, .975, .98), exposure: .60, low: C(.96, .97, 1.08), high: C(1.04, .99, .97) },
  { name: '折れた峰', en: 'folded peaks', kind: 4, from: [.40, .27, -.88], sun: C(2.9, 1.35, 1.05), sky: C(.34, .38, .74), bounce: C(.36, .30, .46), fogA: C(.72, .34, .44), fogB: C(.20, .17, .38), fog: 1 / 1850, night: .55, snow: C(.98, .97, 1), exposure: .92, low: C(.95, .96, 1.10), high: C(1.05, .985, .96) },
  { name: '夜の団地', en: 'night estate', kind: 1, from: [-.42, .42, -.92], sun: C(.80, 1.02, 1.55), sky: C(.15, .23, .46), bounce: C(.18, .18, .32), fogA: C(.115, .185, .39), fogB: C(.055, .08, .20), fog: 1 / 1800, night: 1, snow: C(.92, .96, 1), exposure: 1.45, low: C(.95, .98, 1.10), high: C(1.05, 1.0, .93) },
  { name: '渦の海', en: 'spiral sea', kind: 5, from: [.52, .52, -.70], sun: C(2.35, 2.12, 1.65), sky: C(.42, .72, .80), bounce: C(.50, .62, .62), fogA: C(.72, .86, .82), fogB: C(.20, .46, .54), fog: 1 / 2100, night: 0, snow: C(.98, 1, .99), exposure: .72, low: C(.94, 1.01, 1.05), high: C(1.03, 1.0, .96) },
];

const quad = new THREE.PlaneGeometry(2, 2), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export function fullscreen(renderer, mat, target, layer = 0) { fullscreen.scene ||= new THREE.Scene(); fullscreen.mesh ||= (() => { const m = new THREE.Mesh(quad, mat); m.frustumCulled = false; fullscreen.scene.add(m); return m; })(); fullscreen.mesh.material = mat; renderer.setRenderTarget(target, layer); renderer.render(fullscreen.scene, cam); }

for (const m of MOODS) { m.from = new THREE.Vector3(...m.from).normalize(); }

export function bakeSkies(renderer, w) {
  const mat = new THREE.ShaderMaterial({ uniforms: { uSun: { value: new THREE.Vector3() }, uKind: { value: 0 }, uA: { value: 0 }, uB: { value: 0 }, uFogA: { value: null }, uFogB: { value: null } }, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: /* glsl */`precision highp float; varying vec2 q; uniform vec3 uSun, uFogA, uFogB; uniform int uKind;
float h(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p, int o) { float s = 0., a = .5; for (int i = 0; i < o; i++) { s += a * n(p); p = p * 2.07 + 3.1; a *= .5; } return s; }
// cumulus: flat undersides, tops piled up in lumps
float dens(vec3 p, int o) { float c = n(vec3(p.xz * .42, 3.)) * .65 + n(vec3(p.xz * .95, 8.)) * .35, t = (p.y - 1.) / 1.35, top = smoothstep(.50, .86, c); float b = fb(p * vec3(2.3, 2.7, 2.3), o); return (top * 1.05 - t * 1.0 + (b - .5) * 1.05 - .16) * smoothstep(0., .07, t); }
void main() {
  float lon = (q.x - .5) * 6.2831853, lat = (q.y - .5) * 3.14159265; vec3 d = vec3(sin(lon) * cos(lat), sin(lat), -cos(lon) * cos(lat)); float y = max(d.y, 0.), s = max(dot(d, uSun), 0.);
  vec3 c, lightc, shade; vec2 st = d.xz / (abs(d.y) + .25);
  if (uKind == 0) { c = mix(vec3(.24, .50, .90), vec3(.035, .15, .52), pow(y, .5)); lightc = vec3(1.55, 1.48, 1.38); shade = vec3(.36, .52, .82); c += vec3(1., .85, .6) * (pow(s, 900.) * 20. + pow(s, 24.) * .28); }
  else if (uKind == 1) {
    c = mix(vec3(.17, .15, .38), vec3(.012, .022, .10), pow(y, .42)); lightc = vec3(.40, .50, .86); shade = vec3(.05, .05, .15);
    vec3 g = floor(d * 170.); float k = h(g + 5.); vec3 f = fract(d * 170.) - .5; c += step(.988, k) * smoothstep(.45, .05, length(f)) * vec3(.9, 1., 1.3) * (k - .988) * 190. * y;
    float cv = fb(vec3(st * 1.3, 2.), 5), au = pow(clamp(1. - abs(cv * 2. - 1.), 0., 1.), 9.) * smoothstep(.05, .3, d.y) * smoothstep(.95, .45, d.y); c += au * mix(vec3(.05, .85, .5), vec3(.6, .16, .85), smoothstep(.2, .7, d.y + cv * .2)) * .75 * (.4 + .6 * n(vec3(st * 22., 1.)));
    vec3 m = normalize(vec3(-.42, .30, -1.)); float mr = acos(clamp(dot(d, m), -1., 1.)); vec3 a1 = normalize(cross(m, vec3(0,1,0))), a2 = cross(a1, m); vec2 mu = vec2(dot(d, a1), dot(d, a2)) / .16; // a moon that is far too large
    float cr = fb(vec3(mu * 2.6, 4.), 6); c = mix(c, vec3(1.35, 1.42, 1.5) * (.50 + .62 * cr) * (1. - .35 * smoothstep(.35, 1., length(mu + vec2(.4, -.2)))), smoothstep(.162, .159, mr)); c += vec3(.28, .36, .62) * exp(-max(mr - .16, 0.) * 9.) * .5;
  } else if (uKind == 3) { // late light through mist, long torn bands of it
    c = mix(vec3(1.18, .84, .46), vec3(.46, .62, .74), smoothstep(0., .40, y)); c = mix(c, vec3(.10, .28, .56), smoothstep(.35, 1., y)); lightc = vec3(1.75, 1.38, .82); shade = vec3(.52, .50, .52); c += vec3(1., .76, .34) * (pow(s, 700.) * 18. + pow(s, 6.) * .42);
    c += lightc * smoothstep(.50, .80, fb(vec3(lon * 1.6, lat * 16., 4.), 5)) * smoothstep(.0, .12, d.y) * smoothstep(.6, .2, d.y) * .22;
  } else if (uKind == 4) { // after the sun has gone, with the first stars and two moons
    c = mix(vec3(1.02, .27, .38), vec3(.33, .12, .46), smoothstep(0., .26, y)); c = mix(c, vec3(.035, .035, .19), smoothstep(.18, .8, y)); lightc = vec3(1.35, .52, .66); shade = vec3(.22, .10, .32); c += vec3(1., .42, .34) * (pow(s, 600.) * 9. + pow(s, 7.) * .32);
    vec3 g = floor(d * 150.); float k = h(g + 9.); c += step(.990, k) * smoothstep(.45, .05, length(fract(d * 150.) - .5)) * vec3(1., .9, 1.1) * (k - .990) * 150. * smoothstep(.12, .5, y);
    vec3 m = normalize(vec3(-.62, .46, -1.)), m2 = normalize(vec3(-.36, .60, -1.)); float mr = acos(clamp(dot(d, m), -1., 1.)), m3 = acos(clamp(dot(d, m2), -1., 1.)); c = mix(c, vec3(1.25, .82, .92) * (.75 + .35 * n(d * 26.)), .85 * smoothstep(.074, .072, mr)); c = mix(c, vec3(1.1, .9, 1.15) * (.8 + .3 * n(d * 44.)), .8 * smoothstep(.030, .0285, m3));
  } else if (uKind == 5) { // early, everything the colour of the inside of a shell; a whirl of thin cloud
    c = mix(vec3(.90, .90, .78), vec3(.26, .62, .72), smoothstep(0., .30, y)); c = mix(c, vec3(.05, .30, .46), smoothstep(.2, 1., y)); lightc = vec3(1.5, 1.44, 1.30); shade = vec3(.42, .66, .70); c += vec3(1., .92, .72) * (pow(s, 800.) * 16. + pow(s, 12.) * .26);
    vec3 e = normalize(vec3(.12, .62, -1.)), e1 = normalize(cross(e, vec3(0., 1., 0.))), e2 = cross(e1, e); vec2 w = vec2(dot(d, e1), dot(d, e2)); float R = length(w) + 1e-3, arm = fb(vec3(vec2(cos(atan(w.y, w.x) + log(R) * 3.4), sin(atan(w.y, w.x) + log(R) * 3.4)) * 1.7 + 4., R * 3.), 5); c = mix(c, lightc * .95, smoothstep(.44, .72, arm) * smoothstep(.95, .25, R) * smoothstep(.02, .16, d.y) * .62 * step(0., dot(d, e)));
  } else { c = mix(vec3(1.05, .50, .42), vec3(.52, .32, .66), smoothstep(0., .34, y)); c = mix(c, vec3(.12, .22, .62), smoothstep(.22, .9, y)); lightc = vec3(1.9, 1.10, .84); shade = vec3(.52, .30, .56); c += vec3(1., .6, .35) * (pow(s, 700.) * 16. + pow(s, 9.) * .35);
    vec3 m = normalize(vec3(.5, .34, -1.)); float mr = acos(clamp(dot(d, m), -1., 1.)); c = mix(c, vec3(1.15, .95, 1.) * (.8 + .25 * n(d * 30.)), .5 * smoothstep(.09, .087, mr)); }
  if (d.y > .004) {
    float cir = fb(vec3(st.x * 1.1, st.y * 3.4, 5.), 5); c += lightc * smoothstep(.52, .85, cir) * .16 * smoothstep(.05, .3, d.y);
    float t0 = 1. / d.y, t1 = min(2.4 / d.y, 26.), T = 1.; vec3 acc = vec3(0.); float ds = (t1 - t0) / 56.;
    if (t0 < 26.) for (int i = 0; i < 56; i++) { vec3 p = d * (t0 + ds * (float(i) + h(vec3(gl_FragCoord.xy, 1.)) )); p.xz += 7.7; float D = dens(p, 5); if (D > 0.) { float a = 1. - exp(-D * ds * 26.), l = exp(-max(dens(p + uSun * .16, 4), 0.) * 3.6 - max(dens(p + uSun * .42, 3), 0.) * 2.2); vec3 cc = mix(shade * (.72 + .4 * clamp((p.y - 1.) * .9, 0., 1.)), lightc, l); cc = mix(cc, c, smoothstep(5., 26., length(p)) * .62); acc += T * a * cc; T *= 1. - a; if (T < .02) break; } }
    c = c * T + acc;
  }
  c = mix(c, mix(uFogB, uFogA, smoothstep(-.35, .25, d.y)), smoothstep(.045, -.03, d.y));
  gl_FragColor = vec4(c, 1.);
}` });
  return MOODS.map((m, i) => { const t = new THREE.WebGLRenderTarget(w, w / 2, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping }); mat.uniforms.uKind.value = m.kind; mat.uniforms.uSun.value.copy(m.from); mat.uniforms.uFogA.value = m.fogA; mat.uniforms.uFogB.value = m.fogB; fullscreen(renderer, mat, t); return t.texture; });
}

export function backdrop() {
  const g = new THREE.Group();
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { ...U, uInv: { value: new THREE.Matrix4() } }, depthWrite: false, depthTest: false, vertexShader: `varying vec4 v; uniform mat4 uInv; void main() { v = uInv * vec4(position.xy, 1., 1.); gl_Position = vec4(position.xy, 1., 1.); }`, fragmentShader: `${LIGHT} varying vec4 v; void main() { vec3 d = normalize(v.xyz / v.w); float s = facing(d, uSun); gl_FragColor = vec4(skyTex(d) + uSunCol * (1. - uNight) * (smoothstep(.99955, .99978, s) * 9. + pow(s, 420.) * .8 + pow(s, 40.) * .16), 1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; g.add(sky);
  // Fields, frozen rivers and a coast, seen through a lot of air
  const land = new THREE.Mesh(new THREE.CircleGeometry(16000, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...U, uLand: { value: new THREE.Vector2() } }, vertexShader: `varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: /* glsl */`${LIGHT} varying vec3 vP; uniform vec2 uLand;
float hh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main() { vec2 p = vP.xz + uLand; vec4 a = texture(uNoise, p / 9000.), b = texture(uNoise, p / 1300.), c = texture(uNoise, p / 210.); vec2 w = p + (b.rg - .5) * 260.; float ar = floor(a.r * 5.) * .7; vec2 r = mat2(cos(ar), -sin(ar), sin(ar), cos(ar)) * w / vec2(560., 360.); vec2 id = floor(r), f = fract(r); if (hh(id) > .5) { r.x *= 2.; id = floor(r); f = fract(r); } float k = hh(id + ar);
  vec3 col = mix(vec3(.09, .24, .19), vec3(.50, .68, .72), step(.55, k) * (.25 + .7 * k)); col = mix(col, vec3(.10, .20, .16), step(.86, k)); col *= .8 + .3 * c.r + .14 * sin(f.x * 60.) * step(k, .4);
  float hedge = max(smoothstep(.95, .99, f.x), smoothstep(.94, .985, f.y)); col = mix(col, vec3(.05, .11, .10), hedge * .5); col = mix(col, vec3(.04, .10, .09), smoothstep(.60, .66, b.r + (c.g - .5) * .2));
  float riv = abs(a.g - .5 + (b.r - .5) * .06), water = max(smoothstep(.014, .009, riv), smoothstep(.43, .425, a.r + (b.r - .5) * .06)); vec3 V = normalize(cameraPosition - vP); vec3 ice = mix(vec3(.05, .26, .42), vec3(.55, .80, .90), smoothstep(.46, .56, c.b * .5 + b.g * .5)); col = mix(col, ice, water);
  vec3 cc = col * (uSkyCol * .9 + uSunCol * uSun.y * .8); cc += uSunCol * water * pow(clamp(dot(reflect(-V, vec3(0., 1., 0.)), uSun), 0., 1.), 40.) * .5; float town = step(.985, hh(floor(p / 26.))) * step(.5, b.g); cc += vec3(1., .65, .3) * town * uNight * 1.6;
  float d = max(length(vP - cameraPosition), 1e-3), fz = 1. - exp(-pow(d * uFogD * .42, 1.2)), g = facing(-V, uSun); gl_FragColor = vec4(mix(cc, mix(uFogB, uFogA, smoothstep(.35, 1., fz)) + uSunCol * pow(g, 8.) * .12, max(fz, .35)), 1.); }` }));
  land.frustumCulled = false; g.add(land);
  return { group: g, sky, land };
}
