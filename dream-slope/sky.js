// Six skies, painted once each into a panorama, and the country a kilometre below.
import * as THREE from './three.module.min.js';
import { U, LIGHT } from './shaders.js';
import { clamp, smooth } from './util.js';

const C = (r, g, b) => new THREE.Color(r, g, b);
// Every place has its own day, dusk and night: the colours of the air (fogA high, fogB low), of straight up (zen), and what tint
// the light has there. In linear units. low, high: what the shadows and the lights lean towards on screen.
const place = (name, en, fog, o) => ({ name, en, fog: 1 / fog, tint: C(1.08, .985, .89), mist: 0, whirl: 0, aurora: 0, snow: C(.975, .985, 1), low: C(.95, .985, 1.07), high: C(1.03, 1, .965), exposure: .74, ...o });
export const MOODS = [
  place('上の街', 'the town above', 1450, { day: [C(.56, .76, 1.02), C(.26, .50, .84), C(.04, .17, .55)], dusk: [C(1.12, .43, .17), C(.62, .30, .36), C(.26, .17, .48)], night: [C(.115, .19, .40), C(.05, .08, .21), C(.010, .022, .10)] }),
  place('枝の森', 'the branching wood', 1700, { day: [C(1.02, .86, .58), C(.42, .48, .48), C(.12, .30, .56)], dusk: [C(1.16, .46, .14), C(.64, .30, .22), C(.34, .20, .38)], night: [C(.10, .21, .30), C(.04, .09, .15), C(.008, .028, .085)], tint: C(1.10, 1, .84), mist: 1, high: C(1.04, 1, .94), exposure: .70 }),
  place('白い回廊', 'white corridor', 1900, { day: [C(.90, .72, .78), C(.42, .48, .74), C(.14, .24, .62)], dusk: [C(1.12, .41, .24), C(.62, .30, .44), C(.32, .17, .50)], night: [C(.17, .18, .40), C(.075, .075, .21), C(.018, .020, .11)], tint: C(1.06, .97, .95), low: C(.96, .97, 1.08), exposure: .66 }),
  place('折れた峰', 'folded peaks', 2150, { day: [C(.62, .68, .92), C(.28, .36, .66), C(.06, .12, .46)], dusk: [C(1.10, .37, .17), C(.54, .24, .34), C(.24, .13, .43)], night: [C(.17, .14, .36), C(.065, .05, .18), C(.018, .012, .09)], tint: C(1.04, .97, 1) }),
  place('団地', 'the estate', 1750, { day: [C(.68, .80, .92), C(.32, .46, .62), C(.08, .22, .50)], dusk: [C(1.14, .44, .16), C(.62, .31, .30), C(.25, .18, .44)], night: [C(.12, .17, .37), C(.055, .07, .19), C(.010, .018, .095)], aurora: 1 }),
  place('渦の海', 'spiral sea', 2000, { day: [C(.74, .90, .86), C(.22, .50, .58), C(.05, .28, .44)], dusk: [C(1.10, .47, .23), C(.54, .34, .40), C(.22, .20, .46)], night: [C(.08, .22, .32), C(.035, .10, .17), C(.006, .035, .10)], tint: C(.98, 1.02, 1), whirl: 1, low: C(.95, 1.01, 1.04) }),
];
// The light itself is the same everywhere: [sun or moon, sky, reflected, lit cloud, cloud in shade], and how far the film is opened
export const DAY = [C(2.5, 2.08, 1.55), C(.36, .55, .93), C(.50, .52, .58), C(1.55, 1.48, 1.38), C(.36, .52, .82)], DUSK = [C(4.1, 1.62, .52), C(.56, .43, .72), C(.60, .38, .38), C(2.0, .80, .32), C(.56, .28, .44)], NIGHT = [C(.30, .43, .74), C(.095, .155, .34), C(.10, .11, .22), C(.26, .34, .60), C(.045, .055, .14)];

// A whole day passes in seven minutes. The sun comes up behind you, quickly, and takes its time going down ahead of you; then the moon hangs there
// Late on it all goes redder: what that does to the low air, the high air, straight up, and the sun
export const EMBER = [C(1.06, .74, .62), C(1.05, .78, .82), C(1.15, .92, .92), C(1, .74, .50)];
export const DAYLONG = 420, RISE = 5, SET = 19.4;
const RAD = Math.PI / 180, aim = (v, az, el) => v.set(Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), -Math.cos(az * RAD) * Math.cos(el * RAD));
export function sky(hour) { // where everything is, and how much of the day, the dusk and the night there is
  const u = (hour - RISE) / (SET - RISE), p = u < 0 ? u : u < 1 ? u + .7 * u * (1 - u) : 1 + .3 * (u - 1) + 8 * (u - 1) ** 2, el = Math.sin(Math.PI * clamp(p, -.3, 1.3)) * 34, s = Math.sin(el * RAD), q = (((hour - SET - .1) % 24 + 24) % 24) / (24 - SET + RISE - .3);
  const day = smooth(.04, .42, s), night = smooth(.10, -.15, hour > SET + 2.5 || hour < RISE - 2.5 ? -1 : s), sunny = smooth(-.038, hour < 12 ? .15 : .055, s), moony = hour > SET + 2.5 || hour < RISE - 2.5 ? 1 : smooth(-.04, -.16, s), up = q < 1 ? q : q > 2 ? 0 : 1; // sunny and moony are never both there: the light changes hands in the dark between them
  return { day, night, dusk: Math.max(0, 1 - day - night), sun: aim(new THREE.Vector3(), 150 - 128 * clamp(p, -.1, 1.1), Math.max(el, 7)), sunAt: aim(new THREE.Vector3(), 150 - 128 * clamp(p, -.1, 1.1), hour > SET + 2.5 || hour < RISE - 2.5 ? -20 : el), sunny, moony, ember: smooth(.30, .04, s) * (1 - night), glow: aim(new THREE.Vector3(), 28, 43),
    moon: aim(new THREE.Vector3(), 13 - 6 * up, 21 - 10 * smooth(0, .92, up) - 45 * smooth(.93, 1, up)), size: (6 + 3.2 * smooth(0, .9, up)) * RAD, open: smooth(.05, .35, up) };
}

const quad = new THREE.PlaneGeometry(2, 2), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export function fullscreen(renderer, mat, target, layer = 0) { fullscreen.scene ||= new THREE.Scene(); fullscreen.mesh ||= (() => { const m = new THREE.Mesh(quad, mat); m.frustumCulled = false; fullscreen.scene.add(m); return m; })(); fullscreen.mesh.material = mat; renderer.setRenderTarget(target, layer); renderer.render(fullscreen.scene, cam); }


// The sky is painted a few rows a frame into a panorama that is always being replaced, so the clouds are lit by wherever the sun is
// now. alpha is how much of what is behind them they let through.
const GRADE = 'vec3 grad(float y) { vec3 m = mix(uSkyH, uSkyZ, .60); return mix(mix(uSkyH, m, smoothstep(0., .34, y)), uSkyZ, smoothstep(.22, .95, y)); }\n';
export class Skies {
  constructor(renderer, w) {
    this.r = renderer; this.w = w; this.t = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(w, w / 2, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping })); this.row = 0; this.fade = 1; this.cold = true;
    const u = this.u = { uSun: { value: new THREE.Vector3() }, uSkyH: { value: C(0, 0, 0) }, uSkyZ: { value: C(0, 0, 0) }, uLow: { value: C(0, 0, 0) }, uCl: { value: C(0, 0, 0) }, uCs: { value: C(0, 0, 0) }, uHow: { value: new THREE.Vector4() } };
    this.mat = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: `varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: /* glsl */`precision highp float; varying vec2 q; uniform vec3 uSun, uSkyH, uSkyZ, uLow, uCl, uCs; uniform vec4 uHow; // how misty, whirling, streaked with green, dark
${GRADE}float h(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p, int o) { float s = 0., a = .5; for (int i = 0; i < o; i++) { s += a * n(p); p = p * 2.07 + 3.1; a *= .5; } return s; }
// cumulus: flat undersides, tops piled up in lumps
float dens(vec3 p, int o) { float c = n(vec3(p.xz * .42, 3.)) * .65 + n(vec3(p.xz * .95, 8.)) * .35, t = (p.y - 1.) / 1.35, top = smoothstep(.50, .86, c); float b = fb(p * vec3(2.3, 2.7, 2.3), o); return (top * 1.05 - t * 1.0 + (b - .5) * 1.05 - .16) * smoothstep(0., .07, t); }
void main() {
  float lon = (q.x - .5) * 6.2831853, lat = (q.y - .5) * 3.14159265; vec3 d = vec3(sin(lon) * cos(lat), sin(lat), -cos(lon) * cos(lat)); float y = max(d.y, 0.), T_ = 1., deep = abs(d.y); vec2 st = d.xz / (deep + .25); vec3 lightc = uCl, shade = uCs, c = mix(uLow, grad(y), smoothstep(-.80, 0., d.y)); // level with you the colour is the same from above and from below, and it turns slowly either way, so there is no line anywhere
  if (uHow.x > .01) { float a = smoothstep(.50, .80, fb(vec3(sin(lon) * 1.6 + 4., lat * 16., cos(lon) * 1.6 + 4.), 5)) * smoothstep(.0, .12, d.y) * smoothstep(.6, .2, d.y) * .22 * uHow.x; c += lightc * a; T_ *= 1. - a * 1.5; }
  if (uHow.y > .01) { vec3 e = normalize(vec3(.12, .62, -1.)), e1 = normalize(cross(e, vec3(0., 1., 0.))), e2 = cross(e1, e); vec2 w = vec2(dot(d, e1), dot(d, e2)); float R = length(w) + 1e-3, arm = fb(vec3(vec2(cos(atan(w.y, w.x) + log(R) * 3.4), sin(atan(w.y, w.x) + log(R) * 3.4)) * 1.7 + 4., R * 3.), 5), a = smoothstep(.44, .72, arm) * smoothstep(.95, .25, R) * smoothstep(.02, .16, d.y) * .62 * step(0., dot(d, e)) * uHow.y; c = mix(c, lightc * .95, a); T_ *= 1. - a; }
  if (uHow.z * uHow.w > .01) { float cv = fb(vec3(st * 1.3, 2.), 5), au = pow(clamp(1. - abs(cv * 2. - 1.), 0., 1.), 9.) * smoothstep(.05, .3, d.y) * smoothstep(.95, .45, d.y); c += au * mix(vec3(.05, .85, .5), vec3(.6, .16, .85), smoothstep(.2, .7, d.y + cv * .2)) * .6 * (.4 + .6 * n(vec3(st * 22., 1.))) * uHow.z * uHow.w; }
  if (deep > .004) { // the clouds overhead, and a thinner lot of them a long way under you
    float cir = fb(vec3(st.x * 1.1, st.y * 3.4, 5.), 5); c += lightc * smoothstep(.52, .85, cir) * .16 * smoothstep(.05, .3, d.y);
    float t0 = 1. / deep, t1 = min(2.4 / deep, 26.), T = 1., under = step(d.y, 0.); vec3 acc = vec3(0.); float n_ = mix(56., 32., under), ds = (t1 - t0) / n_;
    if (t0 < 26.) for (int i = 0; i < int(n_); i++) { vec3 p = d * (t0 + ds * (float(i) + h(vec3(gl_FragCoord.xy, 1.)) )); p += vec3(7.7, 3.4, 7.7) * vec3(1. + 3. * under, under, 1. + 5. * under); float D = dens(p, 5) - .10 * under; if (D > 0.) { float a = (1. - exp(-D * ds * 26.)) * (1. - .45 * under), l = exp(-max(dens(p + uSun * .16, 4), 0.) * 3.6 - max(dens(p + uSun * .42, 3), 0.) * 2.2); vec3 cc = mix(shade * (.72 + .4 * clamp((p.y - 1.) * .9, 0., 1.)), lightc, l); cc = mix(cc, c, max(smoothstep(5., 26., length(p)) * .62, .55 * under)); acc += T * a * cc; T *= 1. - a; if (T < .02) break; } }
    float far = smoothstep(.02, .15, deep + .08 * (n(vec3(d.xz * 5., 9.)) - .7)); c = mix(c, c * T + acc, far); T = mix(1., T, far); // far off they melt into it, here sooner and there later, or all their flat undersides add up to a line
    T_ *= T * (1. - smoothstep(.52, .85, cir) * .3 * smoothstep(.05, .3, d.y));
  }
  gl_FragColor = vec4(c, T_);
}` });
  }
  paint(t, from, to) { t.scissorTest = true; t.scissor.set(0, from, this.w, to - from); fullscreen(this.r, this.mat, t); t.scissorTest = false; }
  // one step a frame; all of it at once the first time, and when you come out somewhere else altogether
  step(set, all) {
    const H = this.w / 2, u = this.u; if (all || this.cold) { set(u); this.paint(this.t[0], 0, H); this.row = 0; this.fade = 1; this.cold = false; this.one = true; }
    else { if (!this.row) set(u); const n = Math.ceil(H / 128), to = Math.min(H, this.row + n); this.paint(this.t[2], this.row, to); this.row = to; this.fade = Math.min(1, this.fade + 1 / 128); if (to === H) { this.row = 0; const [a, b, c] = this.t; this.t = [c, a, b]; this.fade = 0; this.one = false; } }
    U.uSkyA.value = this.t[this.one ? 0 : 1].texture; U.uSkyB.value = this.t[0].texture; U.uSkyMix.value = this.fade;
  }
}

// ---- the moon: a ball of rock with a face worn into it, carved once into a map of its slopes, hollows and stains
const FACE = /* glsl */`
#define sm smoothstep
float mh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float mn(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mh(i), mh(i + vec2(1, 0)), f.x), mix(mh(i + vec2(0, 1)), mh(i + 1.), f.x), f.y); } float mf(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * mn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 5.3; a *= .5; } return s; }
float ell(vec2 p, vec2 c, vec2 r) { return length((p - c) / r); } float bell(float x) { return exp(-x * x); } float seg(vec2 p, vec2 a, vec2 b) { vec2 q = b - a; return length(p - a - q * clamp(dot(p - a, q) / dot(q, q), 0., 1.)); }
vec2 eyeAt(float s) { return vec2(.30 * s, .11 - .0135 * s); }
float hgt(vec2 p) {
  vec2 a = vec2(abs(p.x), p.y + p.x * .045); float e = ell(a, vec2(.30, .12), vec2(.205, .16)), eb = length(a - vec2(.30, .11)) / .128; a += (vec2(mf(p * 3. + 7.), mf(p * 3. + 31.)) - .5) * .10 * sm(.9, 1.5, e); float h = 0., side = p.x < 0. ? 1. : 0.;
  h += .10 * bell(ell(a, vec2(0., .52), vec2(.55, .22))) + .17 * bell(ell(a, vec2(.47, -.07), vec2(.20, .085))) - .20 * bell(ell(a, vec2(.52, -.33), vec2(.15, .19))) - .08 * bell(ell(a, vec2(.70, .28), vec2(.14, .25)));
  float yb = .262 + .060 * sm(0., .30, a.x) - .17 * sm(.34, .74, a.x) - side * .025; h += .24 * bell((a.y - yb) / .070) * sm(.76, .50, a.x) * mix(.55, 1., sm(.0, .14, a.x));
  float up = a.y - yb; h -= .030 * pow(abs(sin(up * 33. + mf(p * 3.) * 5.)), 5.) * sm(.07, .14, up) * sm(.46, .30, up) * sm(.62, .25, a.x); // the forehead, drawn up in folds
  h -= .09 * bell((a.x - .050 - .10 * (a.y - .25)) / .016) * sm(.13, .22, a.y) * sm(.45, .34, a.y);
  h -= .40 * sm(1.25, .50, e); if (eb < 1.) h = max(h, -.27 + .17 * sqrt(1. - eb * eb)); h += .055 * bell((e - 1.10) / .10); for (int i = 0; i < 2; i++) h -= .035 * bell((ell(a, vec2(.30, .06), vec2(.24, .20)) - 1.05 - float(i) * .22) / .05) * sm(.08, -.02, a.y);
  float nw = mix(.034, .080, sm(.20, -.12, a.y)); h += .19 * bell(a.x / nw) * sm(.32, .12, a.y) * sm(-.155 - .05 * mn(p * 40.), -.11, a.y); h -= .20 * sm(1.05, .55, ell(a, vec2(.043, -.165), vec2(.034, .058))); // the end of the nose has gone
  h -= .065 * bell(seg(a, vec2(.115, -.14), vec2(.555, -.40)) / .022) + .03 * bell(seg(a, vec2(.20, -.13), vec2(.66, -.34)) / .018);
  float mx = a.x / .50, my = a.y + .475 - .075 * mx * mx, hf = .128 * sqrt(max(1. - mx * mx, 0.)) * (1. + .10 * sin(p.x * 11.)), in_ = sm(.016, -.012, abs(my) - hf) * step(mx, 1.); h += .085 * bell((abs(my) - hf - .034) / .030) * sm(1.16, .96, mx);
  float gap = my - .012 * sin(p.x * 13.), low = step(gap, 0.), tw = .070 + .018 * sin(p.x * 5. + low * 2.), u = p.x / tw + low * .45, id = floor(u) + low * 40., f = fract(u) - .5, tall = hf + .02, v = (abs(gap) - tall * .5) / (tall * .5), r = mh(vec2(id, 3.)); float tooth = (1. - pow(abs(f) * 2., 5.)) * (1. - pow(min(abs(v), 1.), 8.)); h = mix(h, -.22 + (.15 + .05 * r) * tooth * (1. - .35 * mx * mx) + (r - .5) * .02, in_);
  h += .11 * bell(ell(a, vec2(0., -.76), vec2(.20, .085))) - .05 * bell(ell(a, vec2(0., -.665), vec2(.16, .03)));
  float keep = 1. - .92 * max(in_, sm(1.35, 1.0, eb)); for (int o = 0; o < 4; o++) { float z = 2.3 * pow(2.1, float(o)); vec2 g = floor(p * z + float(o) * 7.); for (int k = 0; k < 9; k++) { vec2 n = g + vec2(k % 3, k / 3) - 1.; float t = mh(n + 9.); if (t < .52) continue; vec2 c = (n + .25 + .5 * vec2(mh(n), mh(n + 5.)) - float(o) * 7.) / z; float R = (.16 + .30 * mh(n + 2.)) / z, x = length(p - c) / R; h += R * keep * (o < 1 ? .75 : 1.05) * (x < 1. ? (x * x - 1.) * .55 + .16 * sm(.75, 1., x) : .16 * exp(-(x - 1.) * 5.)); } }
  { float x = length(p - vec2(-.52, .47)) / .155; h += .155 * (x < 1. ? (x * x - 1.) * .8 + .24 : .24 * exp(-(x - 1.) * 4.)); } // something hit it, once
  return h + (mf(p * 7.) - .5) * .11 * mix(.25, 1., keep) + (mf(p * 30.) - .5) * .030 * mix(.4, 1., keep);
}`;
export function carveMoon(renderer, n = 1024) {
  const pass = f => new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, vertexShader: `varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: `precision highp float; varying vec2 q; uniform sampler2D t; ${f}` });
  const a = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter }), out = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const A = pass(`${FACE} void main() { gl_FragColor = vec4(hgt(q), 0., 0., 1.); }`), B = pass(`${FACE} float H(vec2 p) { return texture2D(t, p * .5 + .5).r; }
    void main() { float e = 2.2 / ${n}., h = H(q); vec2 g = vec2(H(q + vec2(e, 0.)) - H(q - vec2(e, 0.)), H(q + vec2(0., e)) - H(q - vec2(0., e))) / (2. * e); float o = 0.; for (int i = 0; i < 48; i++) { float r = (float(i) + .5) / 48., k = float(i) * 2.39996; r = .012 + r * r * .20; o += clamp((H(q + vec2(cos(k), sin(k)) * r) - h) / (r + .03), 0., 1.3); } o = clamp(1. - o / 48. * 1.9, 0., 1.);
    float stain = sm(.42, .66, mf(q * 2.1 + 3.)), alb = .72 - .30 * stain + .34 * (mf(q * 16.) - .5); gl_FragColor = vec4(clamp(g * .16 + .5, 0., 1.), o, alb); }`);
  return { mats: [A, B], draw() { fullscreen(renderer, A, a); B.uniforms.t.value = a.texture; fullscreen(renderer, B, out); renderer.setRenderTarget(null); a.dispose(); A.dispose(); B.dispose(); return out.texture; } };
}

export function backdrop(face) {
  const g = new THREE.Group(), v = x => ({ value: x }), own = { uInv: v(new THREE.Matrix4()), uSkyH: v(C(0, 0, 0)), uSkyZ: v(C(0, 0, 0)), uSunAt: v(new THREE.Vector3()), uSunny: v(0), uMoon: v(new THREE.Vector3(0, 0, -1)), uMoonR: v(.2), uGaze: v(new THREE.Vector3()), uFace: v(face) };
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { ...U, ...own }, depthWrite: false, depthTest: false, vertexShader: `varying vec4 v; uniform mat4 uInv; void main() { v = uInv * vec4(position.xy, 1., 1.); gl_Position = vec4(position.xy, 1., 1.); }`, fragmentShader: /* glsl */`${LIGHT} varying vec4 v; uniform vec3 uSkyH, uSkyZ, uSunAt, uMoon, uGaze; uniform float uSunny, uMoonR; uniform sampler2D uFace; ${GRADE}
float sh1(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 d = normalize(v.xyz / v.w); vec2 q = vec2(atan(d.x, -d.z) / TAU + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5); vec4 t = mix(textureLod(uSkyA, q, 0.), textureLod(uSkyB, q, 0.), uSkyMix); vec3 c = sane(t.rgb); float T = clamp(t.a, 0., 1.) * smoothstep(-.03, .045, d.y); // the sun and the moon go down into the haze
  float s = facing(d, uSunAt); c += uSunCol * uSunny * (T * (smoothstep(.99955, .99978, s) * 9. + pow(s, 420.) * .8) + pow(s, 40.) * .16 + pow(s, 7.) * .10);
  { vec3 h = normalize(vec3(.27, .23, -1.)), a = normalize(cross(h, vec3(.25, 1., 0.))), b = cross(a, h); vec2 m = vec2(dot(d, a) * 1.0, dot(d, b) * 2.1); m += .010 * vec2(sin(uTime * .11), cos(uTime * .09)); float r = length(m), g = texture(uNoise, vec2(atan(m.y, m.x) * .16, r * .5)).r; /* a halo, with nobody under it */ c += (bell(vec3((r - .205) / .016)).x * .55 + bell(vec3((r - .205) / .05)).x * .16) * (.55 + .6 * g) * T * step(0., dot(d, h)) * mix(vec3(.62, .66, .72), vec3(.16, .20, .34), uNight) * .85; }
  if (uBow.w > 0.) c = bowed(c, bow(d));
  if (uWarp.w > 0.) { // the paper goes up behind everything, the moon and the stars in front of it
    float in_ = smoothstep(-300., 300., uWarp.w - 700. - 900. * d.y) * (1. - smoothstep(-300., 300., uBack.w - 700. - 900. * d.y));
    if (in_ > 0.) { vec3 k = print_(vec2(atan(d.x, -d.z) / TAU * 140., asin(clamp(d.y, -1., 1.)) * 22.3 + uTime * .12), d * 42.); float l = max(dot(c, vec3(.2126, .7152, .0722)), .035); c = mix(c, k * pow(l, .55) * .95, in_ * .96 * (1. - smoothstep(.80, .97, abs(d.y)))); }
  }
  if (uNight > .01) {
    vec3 p = d * 210., g = floor(p); float k = sh1(g + 5.), st = step(.984, k) * smoothstep(.42, .05, length(fract(p) - .5)) * (k - .984) * 80. * (.65 + .35 * sin(uTime * (2. + k * 900.) + k * 99.)); vec3 far = mix(vec3(.75, .85, 1.3), vec3(1.2, .9, .7), step(.996, k));
    vec3 e = normalize(cross(uMoon, vec3(0., 1., 0.))), f = cross(e, uMoon); vec2 m = vec2(dot(d, e), dot(d, f)) / sin(uMoonR); float r = length(m), front = step(0., dot(d, uMoon)); m = mat2(.993, .122, -.122, .993) * m;
    float ang = acos(clamp(dot(d, uMoon), -1., 1.)); c += (st * far * T * smoothstep(.02, .3, d.y) + vec3(.20, .27, .46) * (exp(-max(ang - uMoonR, 0.) * 7.) * .42 + exp(-max(ang - uMoonR, 0.) * 26.) * .35)) * uNight * (1. - step(r, 1.) * front);
    if (r < 1.003 && front > .5) {
      vec4 F = textureLod(uFace, m * .5 + .5, max(0., log2(1024. * length(fwidth(m)) * .5))); float z = sqrt(max(1. - r * r, 0.)); vec3 N = normalize(vec3(m, z) + vec3(-(F.rg - .5) / .16, 0.) * 1.05 * smoothstep(1., .80, r)), L = normalize(vec3(-.70, .58, .34)); float nl = max(dot(N, L), 0.), ball = max(dot(vec3(m, z), L) + .22, 0.) / 1.22;
      float ao = F.b, alb = F.a; vec3 col = alb * (vec3(1.50, 1.40, 1.18) * nl * smoothstep(.0, .35, ball) * mix(.25, 1., ao) + vec3(.050, .075, .15) * ao);
      for (int i = 0; i < 2; i++) { float sd = i < 1 ? -1. : 1.; vec2 c0 = vec2(.30 * sd, .11 - .0135 * sd), a = (m - c0) / .128; float R = length(a); if (R > 1.) continue; // a stone eye, wet, with something moving in it
        vec3 E = vec3(a, sqrt(1. - R * R)); vec3 G = normalize(vec3(uGaze.xy * .62, 1.)); float o = acos(clamp(dot(E, G), -1., 1.)), lid = mix(-.95, .40, uGaze.z) - .30 * sd * -a.x * .5 - .16 * a.x * a.x; float vein = smoothstep(.55, .8, texture(uNoise, a * .23 + sd).b) * smoothstep(.45, 1., o);
        vec3 w = vec3(.92, .89, .80) * mix(1., .62, vein) * (.13 + .72 * max(dot(E, L), 0.)) * smoothstep(1.02, .55, R) * smoothstep(lid + .02, lid - .75, a.y) ; w = mix(w, vec3(.20, .20, .19) * (.35 + .9 * max(dot(E, L), 0.)), smoothstep(.43, .38, o) * .8); w *= 1. - smoothstep(.185, .15, o); w += pow(max(dot(E, normalize(L + vec3(0., 0., 1.))), 0.), 160.) * 1.5;
        col = mix(col, w, smoothstep(lid + .03, lid - .03, a.y) * smoothstep(1., .94, R)); }
      col = mix(col, grad(max(d.y, 0.)) + vec3(.03, .04, .08), .07 + .22 * smoothstep(.22, .0, d.y)); c = mix(c, c + mix(T, 1., .45) * (col - grad(max(d.y, 0.))), smoothstep(1.003, .990, r) * smoothstep(.0, .6, uNight)); }
  }
  gl_FragColor = vec4(max(c, 0.), 1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; g.add(sky);
  // Fields, frozen rivers and a coast, a long way straight down. The sky goes on behind them and they only ever show through it, less and less the further off they are, so they have no edge
  const land = new THREE.Mesh(new THREE.CircleGeometry(16000, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...U, uLand: { value: new THREE.Vector2() } }, transparent: true, depthWrite: false, vertexShader: `varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: /* glsl */`${LIGHT} varying vec3 vP; uniform vec2 uLand;
float hh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main() { vec2 p = vP.xz + uLand; vec4 a = texture(uNoise, p / 9000.), b = texture(uNoise, p / 1300.), c = texture(uNoise, p / 210.); vec2 w = p + (b.rg - .5) * 260.; float ar = floor(a.r * 5.) * .7; vec2 r = mat2(cos(ar), -sin(ar), sin(ar), cos(ar)) * w / vec2(560., 360.); vec2 id = floor(r), f = fract(r); if (hh(id) > .5) { r.x *= 2.; id = floor(r); f = fract(r); } float k = hh(id + ar);
  vec3 col = mix(vec3(.09, .24, .19), vec3(.50, .68, .72), step(.55, k) * (.25 + .7 * k)); col = mix(col, vec3(.10, .20, .16), step(.86, k)); col *= .8 + .3 * c.r + .14 * sin(f.x * 60.) * step(k, .4);
  float hedge = max(smoothstep(.95, .99, f.x), smoothstep(.94, .985, f.y)); col = mix(col, vec3(.05, .11, .10), hedge * .5); col = mix(col, vec3(.04, .10, .09), smoothstep(.60, .66, b.r + (c.g - .5) * .2));
  float riv = abs(a.g - .5 + (b.r - .5) * .06), water = max(smoothstep(.014, .009, riv), smoothstep(.43, .425, a.r + (b.r - .5) * .06)); vec3 V = normalize(cameraPosition - vP); vec3 ice = mix(vec3(.05, .26, .42), vec3(.55, .80, .90), smoothstep(.46, .56, c.b * .5 + b.g * .5)); col = mix(col, ice, water);
  vec3 cc = col * (uSkyCol * .9 + uSunCol * uSun.y * .8); cc += uSunCol * water * pow(clamp(dot(reflect(-V, vec3(0., 1., 0.)), uSun), 0., 1.), 40.) * .5; float town = step(.985, hh(floor(p / 26.))) * step(.5, b.g); cc += vec3(1., .65, .3) * town * uNight * 1.6;
  vec2 q = vec2(atan(-V.x, V.z) / TAU + .5, asin(clamp(-V.y, -1., 1.)) / 3.14159265 + .5); float d = length(vP - cameraPosition), gap = mix(textureLod(uSkyA, q, 0.).a, textureLod(uSkyB, q, 0.).a, uSkyMix), see = exp(-pow(d * uFogD * .42, 1.2)) * smoothstep(.15, .75, V.y); // gap: the clouds under you are in front of it
  gl_FragColor = vec4(cc, clamp(see * mix(.22, .9, town * uNight) * gap, 0., 1.)); }` }));
  land.frustumCulled = false; land.renderOrder = -9; g.add(land);
  return { group: g, sky, land };
}
