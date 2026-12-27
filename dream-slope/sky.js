// Three skies, painted once each into a panorama, and the country a kilometre below.
import * as THREE from './three.module.min.js';
import { U, LIGHT } from './shaders.js';

const C = (r, g, b) => new THREE.Color(r, g, b);
export const MOODS = [ // light in linear units
  { name: '上の街', en: 'the town above', sun: C(1.95, 1.66, 1.28), sky: C(.36, .56, .98), bounce: C(.56, .56, .60), fogA: C(.24, .47, .86), fogB: C(.13, .33, .58), fog: 1 / 2150, night: 0, snow: C(.97, .985, 1), exposure: .74 },
  { name: '夜の団地', en: 'night estate', sun: C(.62, .86, 1.5), sky: C(.17, .25, .50), bounce: C(.24, .20, .36), fogA: C(.075, .125, .30), fogB: C(.085, .075, .21), fog: 1 / 1950, night: 1, snow: C(.90, .95, 1), exposure: 1.45 },
  { name: '白い回廊', en: 'white corridor', sun: C(3.5, 2.1, 1.4), sky: C(.72, .68, 1.08), bounce: C(.78, .52, .56), fogA: C(.92, .50, .54), fogB: C(.30, .50, .74), fog: 1 / 2300, night: 0, snow: C(1, .955, .965), exposure: .60 },
];

const quad = new THREE.PlaneGeometry(2, 2), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export function fullscreen(renderer, mat, target, layer = 0) { fullscreen.scene ||= new THREE.Scene(); fullscreen.mesh ||= (() => { const m = new THREE.Mesh(quad, mat); m.frustumCulled = false; fullscreen.scene.add(m); return m; })(); fullscreen.mesh.material = mat; renderer.setRenderTarget(target, layer); renderer.render(fullscreen.scene, cam); }

export function bakeSkies(renderer, w) {
  const mat = new THREE.ShaderMaterial({ uniforms: { uSun: U.uSun, uKind: { value: 0 }, uA: { value: 0 }, uB: { value: 0 }, uFogA: { value: null }, uFogB: { value: null } }, depthTest: false, depthWrite: false,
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
  return MOODS.map((m, i) => { const t = new THREE.WebGLRenderTarget(w, w / 2, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping }); mat.uniforms.uKind.value = i; mat.uniforms.uFogA.value = m.fogA; mat.uniforms.uFogB.value = m.fogB; fullscreen(renderer, mat, t); return t.texture; });
}

export function backdrop() {
  const g = new THREE.Group();
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { ...U, uInv: { value: new THREE.Matrix4() } }, depthWrite: false, depthTest: false, vertexShader: `varying vec4 v; uniform mat4 uInv; void main() { v = uInv * vec4(position.xy, 1., 1.); gl_Position = vec4(position.xy, 1., 1.); }`, fragmentShader: `${LIGHT} varying vec4 v; void main() { gl_FragColor = vec4(skyTex(normalize(v.xyz / v.w)), 1.); }` }));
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
  float d = max(length(vP - cameraPosition), 1e-3), fz = 1. - exp(-pow(d * uFogD * .30, 1.35)); gl_FragColor = vec4(mix(cc, uFogB, fz), 1.); }` }));
  land.frustumCulled = false; g.add(land);
  return { group: g, sky, land };
}
