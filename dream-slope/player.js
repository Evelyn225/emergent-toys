// The little music player: a pebble of frosted plastic you can nearly see into, with a blue screen, a drum to roll through the songs and
// buttons that go down when you press them. It lives in the same hand as everything else you hold (see items.js), and you ride on by yourself while it is out.
import * as THREE from './three.module.min.js';
import { sd, mesh, merge, paint, clamp, damp, smooth } from './util.js';
import { U, LIGHT } from './shaders.js';
import { SONGS, ARTIST, Tape } from './songs.js';

const PI = Math.PI, W = .042, H = .055, D = .0105, FRONT = D;
// what a piece is made of, kept where the other things keep their roughness
const SHELL = 0, JELLY = 1, PEARL = 2, CHROME = 3, GLASS = 4, PANEL = 5, DARK = 6;
const BLUE = [.34, .55, 1], LILAC = [.70, .52, 1], ICE = [.55, .86, 1], ROSE = [1, .50, .74], WHITE = [.93, .94, 1], INK = [.10, .07, .34], NONE = [.03, .03, .075];
export const LCD = { w: 136, h: 96, x: 0, y: .0238, hw: .0298, hh: .02104, z: FRONT - .0009 };
// the controls, by where they are on its face: how far each way they reach, how far they stand out and how far they go in
// t: where the thumb goes for it, from its middle. The ones without are out of its way: those move by themselves
export const CONTROLS = {
  play: { x: 0, y: -.0378, w: .0105, h: .0105, up: .0042, go: .0026, t: [.0015, -.002] }, back: { x: -.0225, y: -.0338, w: .0080, h: .0072, up: .0036, go: .0022, t: [.0015, -.002] }, next: { x: .0225, y: -.0338, w: .0080, h: .0072, up: .0036, go: .0022, t: [.0015, -.002] },
  mix: { x: -.0268, y: -.0128, w: .0068, h: .0046, up: .0030, go: .0018 }, away: { x: .0268, y: -.0128, w: .0068, h: .0046, up: .0030, go: .0018 }, roll: { x: 0, y: -.0140, w: .0148, h: .0070, up: .0040, go: 0 },
};
const NOTCH = PI / 7; // how far round the drum goes for one song

const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
const flat = l => merge(l.map(g => g.index ? g.toNonIndexed() : g)), round = (w, h, r) => { const s = new THREE.Shape(), a = w - r, b = h - r; s.absarc(a, b, r, 0, PI / 2); s.absarc(-a, b, r, PI / 2, PI); s.absarc(-a, -b, r, PI, PI * 1.5); s.absarc(a, -b, r, PI * 1.5, PI * 2); s.closePath(); return s; };
const slab = (shape, depth, bevel, c, kind, m) => { const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-5, depth - bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 8 }); return paint(g, [...c, kind], kind, m); };
const poly = (...p) => { const s = new THREE.Shape(); p.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
const hypot2 = (x, y) => Math.sqrt(x * x + y * y);

// ---- the shell: a pebble with an ear for the strap, and a dip in it for each thing that moves
const outline = (x, y) => { const w = W + .0022 * smooth(.01, -.045, y), r = .034, qx = Math.abs(x) - w + r, qy = Math.abs(y) - H + r, body = hypot2(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; return body; };
const pillow = p => { const d = outline(p[0], p[1]), r = .0088, thick = D * (.62 + .38 * smooth(.004, -.022, d)), a = d + r, b = Math.abs(p[2]) - thick + r * .72; return hypot2(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r * .72; };
function shell() {
  const wells = Object.values(CONTROLS), plate = (x, y, w, h, r) => { const a = Math.abs(x) - w + r, b = Math.abs(y - LCD.y) - h + r; return hypot2(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; },
    f = p => { let d = pillow(p); if (p[2] > -.002) { const e = plate(p[0], p[1], .0370, .0283, .0140) + .0015, z = Math.abs(p[2]) - FRONT - .0002 + .0015; /* the shell comes up to meet the screen all the way round */ d = sd.mix(d, hypot2(Math.max(e, 0), Math.max(z, 0)) + Math.min(Math.max(e, z), 0) - .0015, .0060); d = Math.max(d, -Math.max(plate(p[0], p[1], .0342, .0255, .0104), FRONT - .0028 - p[2])); } /* and it sits down in there */ if (p[2] > 0) for (const c of wells) { const e = hypot2((p[0] - c.x) / (c.w + .0016), (p[1] - c.y) / (c.h + .0016)) - 1; d = Math.max(d, -Math.max(e * Math.min(c.w, c.h), FRONT - .0030 - p[2])); } return d; };
  return mesh(f, [-.054, -.061, -.0145], [.050, .063, .0145], .0016, () => [...WHITE, SHELL], true);
}
const dome = (rx, ry, h, c, n = 20) => { const g = new THREE.SphereGeometry(1, n, 8, 0, PI * 2, 0, PI / 2); g.rotateX(PI / 2); g.scale(rx, ry, h); g.computeVertexNormals(); return paint(g, [...c, JELLY], JELLY); }, stem = (rx, ry, h, c) => { const g = new THREE.CylinderGeometry(1, 1, h, 20, 1, true); g.rotateX(PI / 2); g.scale(rx, ry, 1); g.translate(0, 0, -h / 2); return paint(g, [...c, JELLY], JELLY); };
const mark = (shape, z) => slab(shape, .0011, .0002, INK, DARK, M(0, 0, z));
function moonShape(r) { const s = new THREE.Shape(); s.absarc(0, 0, r, .9, PI * 2 - .3, false); s.absarc(r * .52, r * .34, r * .80, -.95, 1.75, true); s.closePath(); return s; }
const star = p => { const a = Math.atan2(p[1], p[0]), r = hypot2(p[0], p[1]), R = .0076 * (1 + .30 * Math.cos(5 * (a - PI / 2))), d = (r - R) * .82, h = .0048 * smooth(1.15, .1, r / R) + .0008; const x = Math.max(d + .0016, 0), y = Math.max(Math.abs(p[2]) - h + .0016, 0); return hypot2(x, y) + Math.min(Math.max(d + .0016, Math.abs(p[2]) - h + .0016), 0) - .0016; };

// Frosted plastic, jelly and a lit screen. Light goes a little way in and comes out softer, so the board and the battery show as shadows, and the
// screen and the buttons light the plastic round them. What is in P.w: 0 at rest, 1 pressed or lit
const material = caps => new THREE.ShaderMaterial({ uniforms: { ...U, uCaps: { value: caps }, uOn: { value: 0 }, uBeat: { value: 0 }, uLit: { value: 0 } }, side: THREE.DoubleSide,
  vertexShader: `attribute vec4 color; varying vec4 vC; varying vec3 vN, vO, vR, vL; void main() { vC = color; vO = position; vN = mat3(modelMatrix) * normal; vec4 e = modelViewMatrix * vec4(position, 1.); vR = transpose(mat3(viewMatrix)) * e.xyz; vL = transpose(mat3(modelViewMatrix)) * -e.xyz; gl_Position = projectionMatrix * e; gl_Position.z = .08 * (gl_Position.w - .04) - gl_Position.w; }`, // the same squeeze as everything else that is this near (see solidMaterial)
  fragmentShader: `${LIGHT} varying vec4 vC; varying vec3 vN, vO, vR, vL; uniform vec4 uCaps[30]; uniform float uOn, uBeat, uLit;
    float nearby(vec3 p, vec3 n) { float o = 1.; for (int i = 0; i < 15; i++) { vec4 a = uCaps[i * 2], b = uCaps[i * 2 + 1]; vec3 d = b.xyz - a.xyz; float t = clamp(dot(p - a.xyz, d) / max(dot(d, d), 1e-9), 0., 1.); vec3 q = a.xyz + d * t - p; float l = max(length(q), 1e-5), e = max(l - mix(a.w, b.w, t), 0.); o *= 1. - .55 * clamp(dot(q / l, n) * .75 + .35, 0., 1.) * exp(-e * 150.); } return o; }
    vec3 hue(float h) { return clamp(abs(fract(h + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.); }
    float slab(vec2 p, vec2 c, vec2 h, float s) { vec2 q = abs(p - c) - h; return 1. - smoothstep(-s, s, max(q.x, q.y)); }
    vec3 inside(vec2 p, vec3 c) { // out of focus: a board with its chips, a long battery, a coil
      float s = .0011; float board = slab(p, vec2(.002, -.004), vec2(.033, .046), s); c = mix(c, vec3(.13, .20, .60), board * .70); vec2 g = p * 210.; float run = smoothstep(.36, .5, abs(fract(g.x + step(.5, fract(g.y * .11)) * .5) - .5)) * smoothstep(.1, .4, fract(g.y * .07 + floor(g.x) * .37)); c = mix(c, vec3(.60, .74, 1.), run * board * .50);
      c = mix(c, vec3(.05, .05, .20), .80 * max(slab(p, vec2(-.017, -.024), vec2(.007), s), slab(p, vec2(.020, -.021), vec2(.0045, .006), s))); c = mix(c, vec3(.82, .85, .95), .75 * slab(p, vec2(.004, -.0475), vec2(.016, .0032), s)); float r = length(p - vec2(-.021, -.041)); c = mix(c, vec3(.95, .62, .42), .7 * smoothstep(.0018, .0006, abs(r - .0042))); return mix(c, vec3(1., .80, .45), .7 * slab(p, vec2(.027, .034), vec2(.003, .012), s)); }
    void main() {
      vec3 V = unit(-vR, vec3(0., 0., 1.)), N = unit(vN, V); if (!gl_FrontFacing) N = -N; vec3 L = unit(vL, vec3(0., 0., 1.)); int kind = int(vC.a + .5); float nv = facing(N, V), hid = nearby(vR, N), sh = (.55 + .45 * tap(uShadow1, (uSM1 * vec4(cameraPosition + uSun * .8, 1.)).xyz, 1. / 1024.)) * mix(.4, 1., hid), ao = (.80 + .20 * N.y) * hid, wrap = max((dot(N, uSun) + .6) / 1.6, 0.);
      vec4 n = texture(uNoise, vO.xy * 9. + vO.z * 6.); vec3 R = reflect(-V, N), sky = skyTex(R), lamp = uSunCol * sh * wrap + mix(uBounce, uSkyCol, N.y * .5 + .5) * ao, c; float f = pow(1. - nv, 5.), on = uOn * (1. + .8 * uBeat);
      if (kind == 5) { // the screen, down inside its frame: lit from behind, darker towards the edge, with the frame's shadow on it
        vec2 p = vO.xy - vec2(0., ${LCD.y.toFixed(4)}), q = p / vec2(${LCD.hw.toFixed(4)}, ${LCD.hh.toFixed(4)}), h = vec2(.0333, .0246) - .0095, k = abs(p) - h; float in_ = -(length(max(k, 0.)) + min(max(k.x, k.y), 0.) - .0095), lip = smoothstep(0., .0030, in_); vec2 o = abs(p + L.xy / max(L.z, .35) * .0016 + vec2(.0004, .0009)) - h; float shade_ = smoothstep(-.0004, .0022, -(length(max(o, 0.)) + min(max(o.x, o.y), 0.) - .0095));
        c = mix(vec3(.010, .016, .05), vec3(.020, .13, .95) * (.62 + .10 * uBeat) * (1. - .22 * dot(q, q)), uOn) * mix(.30, 1., lip) * mix(.45, 1., shade_) + sky * (.012 + .55 * f) * hid; gl_FragColor = vec4(sane(c), 1.); return; }
      if (kind == 0) { // the shell
        vec3 tint = mix(vec3(.40, .60, .98), vec3(.74, .52, .95), smoothstep(-.05, .055, vO.y + (n.r - .5) * .02)); vec2 in_ = vO.xy - L.xy / max(L.z, .35) * (vO.z + .002); float deep = smoothstep(.35, .95, nv);
        vec3 alb = mix(tint, inside(in_, tint), .85 * deep); c = alb * lamp * .58 + vec3(.80, .86, 1.) * lamp * .08; // most of the light goes in and round
        vec2 d = max(abs(vO.xy - vec2(0., ${LCD.y.toFixed(4)})) - vec2(.027, .018), 0.); float glow = exp(-length(d) / .0085), low = exp(-length((vO.xy - vec2(0., -.026)) * vec2(.8, 1.)) / .017); c += (vec3(.05, .22, 1.) * glow * .55 + vec3(.42, .16, .95) * low * .30) * on * mix(.55, 1.15, uNight);
        c += hue(nv * 1.1 + vO.y * 9. + vO.x * 5.) * pow(1. - nv, 1.8) * .30 * lamp; // mother of pearl, at the edges
        c += (sky * (.05 + .55 * f) + uSunCol * sh * (pow(max(dot(R, uSun), 0.), 90.) * 1.3 + pow(max(dot(R, uSun), 0.), 9.) * .10)) * (.8 + .4 * n.g) * mix(.4, 1., hid); }
      else if (kind == 1) { float thick = pow(nv, .6); vec3 deep = vC.rgb * vC.rgb; c = mix(vC.rgb, deep, thick * .65) * lamp * .95 + vC.rgb * (.10 + .30 * uLit + .14 * uBeat) * uOn * mix(.7, 1.3, uNight) * (.55 + .45 * thick) + deep * uLit * .9 * uOn; c += sky * (.05 + .8 * f) + uSunCol * sh * pow(max(dot(R, uSun), 0.), 140.) * 2.2; c += vC.rgb * smoothstep(.55, .95, dot(N, normalize(vec3(-.4, .75, .5)))) * .12 * lamp; }
      else if (kind == 3) { vec3 e = mix(sky, uSnowCol * (uSunCol * .5 + uSkyCol * .5), smoothstep(.05, -.35, R.y)); e *= mix(.25, 1., smoothstep(.02, .40, abs(R.y + .06))); c = e * mix(vC.rgb, vec3(1.), f) * .95 * (.35 + .65 * ao) + uSunCol * sh * pow(max(dot(R, uSun), 0.), 90.) * 1.6; }
      else if (kind == 4) { c = vec3(.006, .008, .022) * lamp + sky * (.035 + .75 * f) * hid + uSunCol * sh * pow(max(dot(R, uSun), 0.), 260.) * 2.; vec2 d = max(abs(vO.xy - vec2(0., ${LCD.y.toFixed(4)})) - vec2(${LCD.hw.toFixed(4)}, ${LCD.hh.toFixed(4)}), 0.); c += vec3(.02, .10, .75) * exp(-length(d) / .0022) * .30 * uOn; }
      else if (kind == 2) { c = lit(vC.rgb * .92, N, V, cameraPosition + vR, ao, .5, sh) + hue(nv * 1.4 + vO.y * 20.) * .10 * lamp + vec3(.45, .62, 1.) * uOn * (.10 + .55 * uLit); }
      else c = vC.rgb * lamp + vC.rgb * uOn * (.25 + 1.2 * uLit) + sky * .03;
      gl_FragColor = vec4(sane(c), 1.); }` });

// ---- the thing itself, for Held. add: what the others are made with, wanted here for the fingers' shadows
export function make(add) {
  const mats = [], piece = (g, own) => { const m = material(add.caps); mats.push(m); const o = new THREE.Mesh(g, own ? m : mats[0]); if (!own) mats.pop(); o.frustumCulled = false; return o; }; mats.push(material(add.caps));
  const root = new THREE.Group(), ring = round(.0359, .0272, .0119); ring.holes.push(new THREE.Path(round(.0333, .0246, .0095).getPoints(8).reverse()));
  root.add(piece(flat([shell(), slab(round(.0345, .0258, .0107), .0010, 0, WHITE, PANEL, M(0, LCD.y, LCD.z - .0010)), slab(ring, .0040, .0009, WHITE, CHROME, M(0, LCD.y, FRONT - .0030)),
    ...Object.values(CONTROLS).map(c => { const s = new THREE.Shape(); s.absellipse(0, 0, c.w + .0009, c.h + .0009, 0, PI * 2); return slab(s, .0004, 0, NONE, DARK, M(c.x, c.y, FRONT - .0030)); }), ...Object.values(CONTROLS).map(c => { const g = new THREE.TorusGeometry(1, .0014, 8, 36), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), l = hypot2(x, y), a = x / l, b = y / l; p.setXY(i, a * (c.w + .0020 + l - 1), b * (c.h + .0020 + l - 1)); } return paint(g, [...WHITE, SHELL], SHELL, M(c.x, c.y, FRONT - .0006)); }), (() => { const g = new THREE.TorusGeometry(.0056, .0009, 8, 22); return paint(g, [...WHITE, CHROME], CHROME, M(-.0478, .0420, 0, 0, .95, 0)); })(), paint(new THREE.TorusGeometry(.0062, .0023, 10, 24), [...WHITE, SHELL], SHELL, M(-.0405, .0472, 0))])));
  const parts = {}, button = (k, col, shape) => { const c = CONTROLS[k], g = piece(flat([dome(c.w, c.h, c.up, col), stem(c.w, c.h, .0040, col), ...shape.map(s => mark(s, c.up - .0009))]), true); g.position.set(c.x, c.y, FRONT); root.add(g); parts[k] = g; };
  const tri = (x, s, d = 1) => poly([x - .55 * s * d, s], [x - .55 * s * d, -s], [x + .75 * s * d, 0]), bar = (x, w, h) => poly([x - w, h], [x - w, -h], [x + w, -h], [x + w, h]);
  button('play', BLUE, [tri(-.0020, .0036), bar(.0026, .0006, .0034), bar(.0047, .0006, .0034)]); button('back', LILAC, [tri(-.0012, .0026, -1), tri(.0022, .0026, -1)]); button('next', LILAC, [tri(.0012, .0026), tri(-.0022, .0026)]);
  button('mix', ICE, [poly([-.0042, .0016], [-.0024, .0016], [.0012, -.0012], [.0022, -.0012], [.0022, -.0022], [.0042, -.0007], [.0022, .0008], [.0022, -.0001], [.0018, -.0001], [-.0018, .0027], [-.0042, .0027]).clone(), poly([-.0042, -.0016], [-.0024, -.0016], [-.0014, -.0008], [-.0006, -.0014], [-.0018, -.0027], [-.0042, -.0027]), poly([.0006, .0007], [.0012, .0012], [.0022, .0012], [.0022, .0002], [.0042, .0017], [.0022, .0032], [.0022, .0022], [.0008, .0022], [-.0002, .0014])]);
  button('away', ROSE, [moonShape(.0030)]);
  { // the drum: fourteen soft ribs on a barrel
    const c = CONTROLS.roll, l = [], r = c.h + .0012; const core = new THREE.CylinderGeometry(r - .0011, r - .0011, c.w * 2 - .0020, 28); core.rotateZ(PI / 2); l.push(paint(core, [.20, .14, .52, JELLY], JELLY)); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2, g = new THREE.CapsuleGeometry(.0013, c.w * 2 - .0062, 3, 8); g.rotateZ(PI / 2); l.push(paint(g, [...(i % 7 ? ICE : ROSE), JELLY], JELLY, M(0, Math.sin(a) * (r - .0008), Math.cos(a) * (r - .0008)))); } for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(r + .0002, r + .0002, .0012, 28); g.rotateZ(PI / 2); l.push(paint(g, [...WHITE, CHROME], CHROME, M(s * (c.w - .0008), 0, 0))); }
    const g = piece(flat(l), true); g.position.set(c.x, c.y, FRONT + c.up - r - .0008); root.add(g); parts.roll = g; }
  // the strap: beads on a cord, and a star. They hang from the ear and swing
  const beads = [], bead = (r, c, kind) => paint(new THREE.SphereGeometry(r, 12, 8), [...c, kind], kind); for (let i = 0; i < 6; i++) { const o = piece(i === 5 ? mesh(star, [-.012, -.012, -.007], [.012, .012, .007], .0010, () => [...ICE, JELLY]) : bead(i % 2 ? .0021 : .0027, [ROSE, WHITE, BLUE, WHITE, LILAC][i], i % 2 ? PEARL : JELLY), i === 5); beads.push(o); root.add(o); o.matrixAutoUpdate = false; }
  return { node: root, parts, beads, mats, hits: [{ o: root, c: [0, 0, 0], h: [W - .001, H - .002, D - .0008], m: new THREE.Matrix4() }], points: { thumb: [...HOLD.rest] }, move() {} };
}

// ---- what is on the screen: 136 dots by 96, each on or off. The words are laid over the picture as dots of their own, so they stay sharp
// however coarse the rest of the picture is made to be
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], clock_ = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, ROW = 16, ROWS = 5;
const RIDER = ['..11.', '..11.', '.111.', '11.1.', '.11..', '1111.', '.1111'];
export class Screen {
  constructor() { const mk = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }); this.K = 4; this.el = mk(LCD.w * this.K, LCD.h * this.K); this.el.id = 'lcd'; this.el.setAttribute('aria-hidden', 'true'); this.x = this.el.getContext('2d'); this.small = mk(LCD.w, LCD.h); this.sx = this.small.getContext('2d'); this.pic = this.sx.createImageData(LCD.w, LCD.h); this.d = new Uint8Array(LCD.w * LCD.h); this.pen = mk(256, 20); this.px = this.pen.getContext('2d', { willReadFrequently: true }); this.words = new Map(); this.hills = new Float32Array(LCD.w); Promise.all(['8px DreamTiny', '16px DreamDot'].map(f => document.fonts?.load(f))).then(() => this.words.clear(), () => {}); this.stars = Array.from({ length: 22 }, (_, i) => [(i * 53 + 7) % LCD.w, 11 + (i * 29) % 30, i]); }
  // a line of words as dots, kept once it has been made
  word(text, tiny) { const k = (tiny ? 1 : 0) + text; let w = this.words.get(k); if (w) return w; const x = this.px; x.clearRect(0, 0, 256, 20); x.font = tiny ? '8px DreamTiny' : '16px DreamDot, monospace'; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.fillText(text, 0, 14); const n = Math.min(256, Math.ceil(x.measureText(text).width)), g = x.getImageData(0, 0, 256, 20).data, on = []; for (let j = 0; j < 20; j++) for (let i = 0; i < n + 1; i++) if (g[(j * 256 + i) * 4 + 3] > 110) on.push(i, j - 14); w = { n, on }; if (this.words.size > 200) this.words.clear(); this.words.set(k, w); return w; }
  dot(x, y, v = 1) { if (x >= 0 && y >= 0 && x < LCD.w && y < LCD.h) this.d[y * LCD.w + x] = v; }
  say(text, x, y, tiny, { v = 1, from = 0, to = LCD.w, top = 0, end = LCD.h } = {}) { const { on, n } = this.word(text, tiny); x = Math.round(x); y = Math.round(y); for (let i = 0; i < on.length; i += 2) { const a = x + on[i], b = y + on[i + 1]; if (a >= from && a < to && b >= top && b < end) this.dot(a, b, v); } return n; }
  box(x, y, w, h, v = 1) { for (let j = Math.max(0, y); j < Math.min(LCD.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(LCD.w, x + w); i++) this.d[j * LCD.w + i] = v; }
  grey(x, y, k) { this.dot(x, y, k * 16 > B4[(y & 3) * 4 + (x & 3)] + .5 ? 1 : 0); }
  draw(s, dt) { // s: { tape, list, top, bands, beat, time, on }
    this.d.fill(0); if (s.on > .02) { if (s.list > .5) this.songs(s); else this.now(s, dt); }
    const p = this.pic.data, boot = s.on < 1 ? Math.floor(s.on * LCD.h) : LCD.h; for (let i = 0; i < this.d.length; i++) { const y = i / LCD.w | 0, k = this.d[i] && y < boot; p[i * 4] = 206; p[i * 4 + 1] = 240; p[i * 4 + 2] = 255; p[i * 4 + 3] = k ? 255 : 0; } this.sx.putImageData(this.pic, 0, 0);
    const x = this.x, K = this.K, w = this.el.width, h = this.el.height; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h); x.imageSmoothingEnabled = false; x.drawImage(this.small, 0, 0, w, h); x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#0006'; for (let i = 0; i < LCD.w; i++) x.fillRect(i * K + K - 1, 0, 1, h); for (let j = 0; j < LCD.h; j++) x.fillRect(0, j * K + K - 1, w, 1); // the gaps between the dots
  }
  top_({ tape }) { const i = tape.i + 1; this.say(`${String(i).padStart(2, '0')}/${SONGS.length}`, 3, 8, true); let x = LCD.w - 13; this.box(x, 2, 9, 6); this.box(x + 1, 3, 7, 4, 0); this.box(x + 9, 4, 1, 2); this.box(x + 2, 4, 5, 2); if (tape.shuffle) this.say('shuffle', x - 32, 8, true); }
  now({ tape, bands, beat, time }, dt) {
    this.top_({ tape }); const w = LCD.w, top = 11, foot = 53;
    // a night over some mountains: the mountains are the music
    for (const [x, y, i] of this.stars) if (Math.sin(time * (1 + i % 3 * .6) + i * 2.1) > -.35) { this.dot(x, y); if (i % 7 === 0 && Math.sin(time * 1.3 + i) > .4) { this.dot(x - 1, y); this.dot(x + 1, y); this.dot(x, y - 1); this.dot(x, y + 1); } }
    { const cx = 101, cy = 28, r = 13 + beat * 1.6; for (let y = Math.floor(cy - r - 7); y <= cy + r + 7; y++) for (let x = Math.floor(cx - r - 7); x <= cx + r + 7; x++) if (y >= top) { const a = hypot2(x - cx, y - cy); if (a < r) this.grey(x, y, a < r - 1.2 ? clamp(.42 + (x - cx) / r * .34 + (cy - y) / r * .30 + ((x * 7 + y * 13) % 11 < 2 ? -.2 : 0), .12, 1) : 1); else if (a < r + 7) this.grey(x, y, .22 * (1 - (a - r) / 7) * (.6 + beat)); } }
    for (let x = 0; x < w; x++) { const u = x / (w - 1) * (bands.length - 1), i = Math.floor(u), f = u - i, b = bands[i] + ((bands[i + 1] ?? bands[i]) - bands[i]) * f * f * (3 - 2 * f), to = 5 + 3 * Math.sin(x * .11 + 1) + 2.4 * Math.sin(x * .31) + b * 25; this.hills[x] = damp(this.hills[x], to, to > this.hills[x] ? 26 : 9, dt); const h = foot - Math.round(this.hills[x]); for (let y = h; y < foot; y++) { const k = (y - h) / (foot - h + 1), side = Math.sin(x * .55 + y * .45) * .16; if (y === h) this.dot(x, y, 1); else this.grey(x, y, clamp(.62 - k * .85 + side)); } }
    this.box(0, foot, w, 1);
    { const n = this.word(tape.song.name).n, room = w - 6; if (n <= room) this.say(tape.song.name, Math.round((w - n) / 2), 69); else { const t = (time * 22) % (n + 24); this.say(tape.song.name, 3 - t, 69); this.say(tape.song.name, 3 - t + n + 24, 69); } }
    { const c = tape.lost ? 'no signal' : `Music by ${ARTIST}`, n = this.word(c, true).n; this.say(c, (w - n) / 2, 79, true); }
    { const at = tape.time, len = tape.length, a = clock_(at), b = clock_(len), n = this.word(b, true).n, x0 = 24, x1 = w - 24, p = x0 + Math.round((x1 - x0) * clamp(at / len)); this.say(a, 3, 93, true); this.say(b, w - 3 - n, 93, true); for (let x = x0; x <= x1; x += x < p ? 1 : 3) this.dot(x, 92); for (let x = x0; x < p; x++) this.dot(x, 93); const hop = tape.on ? Math.round(beat * 2.4) : 0; RIDER.forEach((l, j) => { for (let i = 0; i < 5; i++) if (l[i] === '1') this.dot(p - 2 + i, 85 + j - hop); }); }
    if (!tape.on && !tape.lost && time % 1.2 < .8) { this.box(5, 16, 3, 9); this.box(10, 16, 3, 9); } // stopped
  }
  songs({ tape, pick, top: from, time }) {
    this.top_({ tape: { ...tape, i: pick, shuffle: tape.shuffle } }); const y0 = 11, end = y0 + ROW * ROWS;
    SONGS.forEach((s, i) => { const y = Math.round(y0 + (i - from) * ROW); if (y < y0 - ROW || y > end) return; const me = i === pick, v = me ? 0 : 1, clip = { v, top: y0, end }; if (me) for (let j = Math.max(y0, y); j < Math.min(end, y + ROW); j++) this.box(0, j, LCD.w - 2, 1); if (i === tape.i && tape.on) for (let k = 0; k < 3; k++) { const h = 3 + Math.round(3 * Math.abs(Math.sin(time * (5 + k * 1.7) + k))); for (let j = 0; j < h; j++) { const b = y + 12 - j; if (b >= y0 && b < end) { this.dot(2 + k * 3, b, v); this.dot(3 + k * 3, b, v); } } } else this.say(String(i + 1).padStart(2, '0'), 2, y + 11, true, clip); this.say(s.name, 13, y + 13, false, { ...clip, from: 12, to: LCD.w - 2 }); });
    const h = Math.round((end - y0) * ROWS / SONGS.length); this.box(LCD.w - 1, y0 + Math.round((end - y0 - h) * from / (SONGS.length - ROWS)), 1, h);
  }
  // lay it exactly over the lit part of the thing: a..d are its corners on the page, from the top left and round
  place(q) { const [a, b, c, d] = q, w = this.el.width, h = this.el.height, dx1 = b.x - c.x, dx2 = d.x - c.x, dy1 = b.y - c.y, dy2 = d.y - c.y, sx = a.x - b.x + c.x - d.x, sy = a.y - b.y + c.y - d.y, det = dx1 * dy2 - dx2 * dy1 || 1e-9, g = (sx * dy2 - dx2 * sy) / det, k = (dx1 * sy - sx * dy1) / det; this.el.style.transform = `matrix3d(${[(b.x - a.x + g * b.x) / w, (b.y - a.y + g * b.y) / w, 0, g / w, (d.x - a.x + k * d.x) / h, (d.y - a.y + k * d.y) / h, 0, k / h, 0, 0, 1, 0, a.x, a.y, 0, 1].map(v => +v.toFixed(8)).join(',')})`; }
}

// ---- taking it out, working it and putting it away
const spring = (s, to, k, d, dt) => { const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; for (let i = 0; i < n; i++) { s.v += ((to - s.x) * k - s.v * d) * h; s.x += s.v * h; } return s.x; }, still = () => ({ x: 0, v: 0 });
const Y = new THREE.Vector3(0, 1, 0), T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), T3 = new THREE.Vector3(), T4 = new THREE.Vector3(), EU = new THREE.Euler(0, 0, 0, 'YXZ'), Q1 = new THREE.Quaternion(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4();
export const HOLD = { turn: 1.24, at: [-.056, -.027, -.074], rest: [.034, -.044, .030], grip: [.90, .56, .62, .74] }; // how it lies in the hand: turned that far from straight across the fingers
const basis = ({ turn: a, at }) => [at, [-Math.sin(a), 0, Math.cos(a)], [-Math.cos(a), 0, -Math.sin(a)]];
// One notch of a wheel is one song. Wheels say a notch in very different ways: one big step, a few in a row, or lines instead of dots; and a trackpad
// sends a stream of tiny ones, which count as a notch once there is a notch's worth of them
export class Wheel {
  sum = 0; last = -1e9; went = -1e9;
  turn({ deltaY: y, deltaMode = 0, wheelDeltaY: w = 0, timeStamp: t }) {
    if (!y) return 0; const d = Math.sign(y), notch = deltaMode > 0 || Math.abs(y) >= 50 || w && w % 120 === 0; if (t - this.last > 250 || d !== Math.sign(this.sum)) this.sum = 0; this.last = t;
    if (t - this.went < 60) { this.sum = 0; return 0; } this.sum += y; if (!notch && Math.abs(this.sum) < 80) return 0; this.sum = 0; this.went = t; return d;
  }
}
export class Deck {
  // held: the hand. sound: the game's own (for clicks, and what the songs go through). say(open): when it is taken out or put away
  constructor(held, sound, { audio = () => new Audio(), say = () => {} } = {}) {
    this.held = held; this.sound = sound; this.say = say; this.open = false; this.audio = audio; this.w = 0; this.time = 0; this.list = 0; this.pick = 0; this.top = 0; this.power = 0; this.bands = new Float32Array(20); this.beat = 0; this.low = 0; this.rolled = 0; this.drum = still(); this.tx = still(); this.ty = still(); this.frame = 1; this.rope = null;
    this.keys = Object.fromEntries(Object.keys(CONTROLS).map(k => [k, { s: still(), down: 0, land: 0, in: 0, until: 0, lit: 0 }])); this.thumb = { at: 'rest', until: 0 };
    this.thing = { name: 'music player', make: add => this.it = make(add), rest: {}, hold: HOLD.grip, at: basis(HOLD), idle: [[.1, -.1, -.3], [0, 0, 0]], clips: [], thumb: 'thumb', pose: (o, dt, where) => this.pose(o, dt, where), splay: 1 };
    this.screen = new Screen(); document.body.append(this.screen.el); held.also(this.thing);
  }
  get tape() { return this.tape_ ??= (() => { const el = this.el = this.audio(); el.preload = 'none'; const t = new Tape(el); t.heard = () => this.tell(); this.pick = t.i; return t; })(); }
  // the ride has begun, so a song comes on
  begin() { this.tape.surprise(); this.pick = this.tape.i; this.join(); this.tape.play(); }
  // ---- out and away
  take() { if (this.open) return; this.open = true; this.tape; this.pick = this.tape.i; this.list = 0; this.sound.touch('rustle', .7); this.held.bring(this.thing); this.say(true); }
  away() { if (!this.open) return; this.open = false; this.leaving = 0; for (const k in this.keys) this.keys[k].down = this.keys[k].land = this.keys[k].in = 0; this.held.bring(null); this.say(false); }
  toggle() { if (this.open) this.away(); else this.take(); }
  // ---- the controls. Down is what does it: a button that waits until you let go feels slow
  down(k) {
    const c = this.keys[k], C = CONTROLS[k]; if (!this.open || c.down) return; c.down = 1; c.land = this.time + (!C.t || this.thumb.at === k && this.time < this.thumb.until ? .02 : .07 - C.x); c.until = c.land + .10; if (C.t) this.thumb = { at: k, until: this.time + .60 }; const t = this.tape;
    if (k === 'play') { this.join(); if (!this.list) t.toggle(); else if (this.pick !== t.i || !t.on) t.play(this.pick); this.list = 0; } else if (k === 'next' || k === 'back') { this.join(); if (k === 'next') t.next(); else t.back(); this.pick = t.i; this.list = 0; } else if (k === 'mix') t.mix(); else if (k === 'away') this.leaving = this.time + .16;
  }
  up(k) { const c = this.keys[k]; if (c.down) c.down = 2; } // it comes back once it has been all the way
  roll(n) { if (!this.open || !n) return; const to = clamp(this.pick + n, 0, SONGS.length - 1), by = to - this.pick; this.list = this.time + 4; if (!by) { this.drum.v += Math.sign(n) * 3; this.sound.touch('stop', 1); return; } /* the end of the list: it gives a little and springs back */ this.pick = to; this.rolled += by; this.tx.v += Math.sign(by) * .35; for (let i = 0; i < Math.min(3, Math.abs(by)); i++) this.sound.touch('notch', 1.3 - i * .3); }
  settle() { if (this.leaving) return; this.down('play'); this.up('play'); this.leaving = this.time + .32; } // play the one that is lit and go: you hear and see it go in first
  choose(row) { const i = Math.round(this.top) + row; if (SONGS[i]) { this.pick = i; this.join(); this.tape.play(i); this.sound.touch('tap', .5); this.list = this.time + .5; } }
  join() { this.sound.start(); if (this.tape && !this.joined) this.joined = this.sound.plug?.(this.el); }
  tell() { const m = globalThis.navigator?.mediaSession, t = this.tape_; if (!m || !t || !globalThis.MediaMetadata) return; try { m.playbackState = t.on ? 'playing' : 'paused'; if (t.on) m.metadata = new MediaMetadata({ title: t.song.name, artist: ARTIST }); if (!this.told) { this.told = true; for (const [k, f] of [['play', () => t.play()], ['pause', () => t.stop()], ['nexttrack', () => t.next()], ['previoustrack', () => t.back()]]) m.setActionHandler(k, f); } } catch { /* some browsers know fewer of these */ } }
  // ---- where it is held: near enough to read whatever the shape of the window, off to one side so you can see the hill
  pose(o, dt, where) {
    const asp = innerWidth / innerHeight, tall = asp < 1, tan = .601 * 1.6 * (tall ? 1.15 : 1) / where.zoom, w = smooth(0, 1, this.w), big = tall ? Math.min(.36, .50 * asp * (H * 2) / (W * 2)) : innerHeight < 480 ? .56 : .42, z = H * 2 / (2 * tan * big), cx = tall ? .34 : clamp(.64, 0, 1 - .74 * big / asp * 1.25), cy = tall ? -.42 : innerHeight < 480 ? -.26 : -.42;
    const sx = where.x - (tall ? .13 : .235) * where.wide, sy = where.y - (tall ? -.02 : -.062); const T = this.time, tx = spring(this.tx, 0, 260, 17, dt), ty = spring(this.ty, 0, 260, 17, dt);
    T1.set(cx * tan * asp * z + sx * .35, cy * tan * z + sy * .35 + .0012 * Math.sin(T * 1.5), -z); EU.set(-.10 + tx + .012 * Math.sin(T * 1.1), (tall ? -.24 : -.34) + ty + .014 * Math.sin(T * .7 + 1), .12 + sx * .8 + .010 * Math.sin(T * .9 + 2)); M1.compose(T1, Q1.setFromEuler(EU), T2.set(1, 1, 1)); M1.multiply(M2.copy(this.held.G).invert()); M1.decompose(o.pos, o.quat, T2); this.w = clamp(this.w + dt * 4); return o;
  }
  // every frame, after the camera and the hand. cam: to know where on the page the screen is
  update(dt, cam, white = 0) {
    this.time += dt; const it = this.it, out = this.held.extra === this.thing, el = this.screen.el, T = this.time; if (this.leaving && T > this.leaving) { this.leaving = 0; this.away(); }
    this.hear(dt); if (!it || !out) { if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'; this.power = 0; this.w = 0; this.rope = this.hung = null; return; }
    const t = this.tape; this.power = clamp(this.power + (this.open ? dt * 2.6 : -dt * 7)); if (this.list && T > this.list) { this.list = 0; } if (!this.list) this.pick = t.i;
    // buttons go down fast and come back past where they were; the drum catches on each notch
    for (const k in this.keys) { const c = this.keys[k], C = CONTROLS[k]; if (c.land && T >= c.land) { c.land = 0; c.in = 1; this.sound.touch('press', k === 'play' ? 1.6 : 1.3); this.tx.v += C.y * 40; this.ty.v += C.x * 50; } /* the thumb is on it: it goes in, it clicks and the whole thing gives a little, all at once */ if (c.down === 2 && T > c.until) { c.down = c.in = 0; this.sound.touch('lift', k === 'play' ? 1.3 : 1); } const latched = k === 'mix' && t.shuffle ? .45 : 0; spring(c.s, c.in ? 1 : latched, c.in ? 3800 : 1500, c.in ? 95 : 34, dt); c.lit = damp(c.lit, c.in ? 1 : latched || (k === 'play' && t.on ? .35 + .4 * this.beat : 0), c.in ? 40 : 7, dt); const m = it.parts[k]; if (k !== 'roll') m.position.z = FRONT - clamp(c.s.x, -.12, 1.1) * C.go; m.material.uniforms.uLit.value = c.lit; }
    spring(this.drum, this.rolled * NOTCH, 900, 34, dt); it.parts.roll.rotation.x = this.drum.x; it.parts.roll.material.uniforms.uLit.value = clamp(Math.abs(this.drum.v) * .06 + (this.list ? .25 : 0));
    this.reach(dt); this.hang(dt); const on = smooth(0, .6, this.power); for (const m of it.mats) { m.uniforms.uOn.value = on; m.uniforms.uBeat.value = this.beat; }
    { const to = clamp(this.pick - 2, 0, SONGS.length - ROWS); this.top = Math.abs(to - this.top) > 6 ? to : damp(this.top, to, 18, dt); if (Math.abs(to - this.top) < .02) this.top = to; }
    const root = it.node; this.held.root.updateWorldMatrix(true, true); cam.updateMatrixWorld(); /* both have moved since the last picture */ M3.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(root.matrixWorld); (this.seen ??= new THREE.Matrix4()).copy(M3); const q = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => { T1.set(LCD.x + a * LCD.hw, LCD.y + b * LCD.hh, LCD.z).applyMatrix4(M3); return { x: (T1.x * .5 + .5) * innerWidth, y: (.5 - T1.y * .5) * innerHeight }; }); this.screen.place(q); el.style.visibility = 'visible'; el.style.opacity = clamp(1 - white * 1.2);
    this.frame += dt; if (this.frame > 1 / 24) { this.screen.draw({ tape: t, list: this.list, pick: this.pick, top: this.top, bands: this.bands, beat: this.beat, time: T, on: this.power }, this.frame); this.frame = 0; }
  }
  // the hand never lets go or slides about: only the thumb moves. It waits just over the buttons, goes down on the one you press and follows it in
  reach(dt) {
    const th = this.thumb, busy = this.time < th.until || this.keys[th.at]?.down, k = busy ? th.at : 'rest', C = CONTROLS[k], c = this.keys[k], p = this.it.points.thumb, to = C ? [C.x + C.t[0], C.y + C.t[1], FRONT + C.up + .0104 - clamp(c.s.x, 0, 1) * C.go + (c.down ? 0 : .0050)] : HOLD.rest; for (let i = 0; i < 3; i++) p[i] = damp(p[i], to[i], C ? 42 : 11, dt);
  }
  // the strap: each bead a fixed way from the last, and all of them falling
  hang(dt) {
    const it = this.it, root = it.node, G = this.held.root.matrixWorld, gap = [.0050, .0056, .0056, .0056, .0056, .0112]; M1.copy(G).invert().multiply(root.matrixWorld); T1.set(-.0478, .0364, 0).applyMatrix4(M1); // all in the hand's own space, where only the hand's moving is felt
    if (!this.rope) this.rope = gap.map((_, i) => { const y = gap.slice(0, i + 1).reduce((a, b) => a + b, 0); return { p: T1.clone().addScaledVector(Y, -y), was: T1.clone().addScaledVector(Y, -y) }; });
    if (this.hung) { T2.subVectors(T1, this.hung).multiplyScalar(.88); for (const b of this.rope) { b.p.add(T2); b.was.add(T2); } } (this.hung ??= new THREE.Vector3()).copy(T1); // the hand moves fast behind it when a thumb goes over: only some of that gets to the beads
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, sway = this.swing || 0; for (let s = 0; s < n; s++) { for (const b of this.rope) { T2.subVectors(b.p, b.was).multiplyScalar(Math.exp(-1.7 * h)); b.was.copy(b.p); b.p.add(T2); b.p.y -= 2.6 * h * h; b.p.x += sway * h * h; } for (let r = 0; r < 6; r++) { let from = T1; this.rope.forEach((b, i) => { T3.subVectors(b.p, from); const l = T3.length() || 1e-6, e = (l - gap[i]) / l; if (i) { b.p.addScaledVector(T3, -e * .5); this.rope[i - 1].p.addScaledVector(T3, e * .5); } else b.p.addScaledVector(T3, -e); from = b.p; }); } }
    M2.copy(root.matrixWorld).invert().multiply(G); let from = T1; const spin = Math.sin(this.time * .9) * .7; this.rope.forEach((b, i) => { T3.subVectors(from, b.p).normalize(); const m = it.beads[i]; Q1.setFromUnitVectors(Y, T3); M3.makeRotationY(i === 5 ? spin : 0); m.matrix.compose(b.p, Q1, T2.set(1, 1, 1)).multiply(M3).premultiply(M2); from = b.p; });
  }
  // ---- keys, pointers and pads, while it is out. live(): whether you are riding and not stopped
  listen({ canvas, live }) {
    this.live = live; const KEYS = { ArrowLeft: 'back', ArrowRight: 'next', Enter: 'play', NumpadEnter: 'play', KeyR: 'mix', Escape: 'away', Backspace: 'away' }, eat = e => { e.preventDefault(); e.stopImmediatePropagation(); }, fingers = new Map();
    for (const k of ['keydown', 'pointerdown']) addEventListener(k, () => { if (this.tape_?.waiting) { this.join(); this.tape.play(); } }, true); // a browser may want a key or a tap before it lets a song on, and a controller's buttons are neither
    addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || !live()) return; if (e.code === 'KeyT') { eat(e); if (!e.repeat) this.toggle(); return; } if (!this.open || e.target.closest?.('button, input')) return; if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { eat(e); this.roll(e.code === 'ArrowUp' ? -1 : 1); } else if (KEYS[e.code]) { eat(e); if (!e.repeat) this.down(KEYS[e.code]); } else if (/^Key[FQE]$/.test(e.code)) eat(e); }, true);
    addEventListener('keyup', e => { const k = KEYS[e.code]; if (k && this.keys[k].down) { this.up(k); eat(e); } else if (this.open && /^Arrow/.test(e.code)) eat(e); }, true);
    // with a mouse the wheel and a click are all of it: it goes on looking around, as it does without the player. A finger taps the parts themselves
    addEventListener('pointerdown', e => { if (!this.open || !live() || e.target !== canvas) return; if (e.pointerType === 'mouse') { if (e.button) return; if (this.list || this.leaving) { eat(e); this.settle(); } else this.away(); return; } const u = this.under(e.clientX, e.clientY, 2.4); if (!u) return; /* a finger there steers */ eat(e); try { canvas.setPointerCapture(e.pointerId); } catch { /* it has gone already */ } fingers.set(e.pointerId, { k: u.k, y: u.y, from: u.y, moved: 0 }); if (u.k === 'screen') { if (this.list) this.choose(u.row); else { this.list = this.time + 6; this.sound.touch('tap', .4); } } else if (u.k !== 'roll' && u.k !== 'shell') this.down(u.k); }, true);
    addEventListener('pointermove', e => { if (!this.open) return; const f = fingers.get(e.pointerId); if (!f) return; e.stopImmediatePropagation(); if (f.k === 'roll' || f.k === 'screen' && this.list) { const y = this.plane(e.clientX, e.clientY)[1], step = f.k === 'roll' ? .0042 : -LCD.hh * 2 * ROW / LCD.h, n = Math.trunc((f.from - y) / step); if (n) { this.roll(n); f.from -= n * step; f.moved = 1; } } }, true);
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); e.stopImmediatePropagation(); if (f.k === 'roll') { if (!f.moved && n === 'pointerup') this.roll(f.y > CONTROLS.roll.y ? -1 : 1); } else if (this.keys[f.k]) this.up(f.k); }, true);
    const wheel = new Wheel(); addEventListener('wheel', e => { if (!this.open || !live()) return; e.preventDefault(); const n = wheel.turn(e); if (n) this.roll(n); }, { passive: false, capture: true });
  }
  // a controller. now: which of its buttons are down. What this uses it takes out of there, until you let go of it
  // the d-pad is the player's whether it is out or not: up or down takes it out and then goes through the songs, and the sides skip
  pad(now, at = performance.now()) {
    const raw = [...now], was = this.padWas || [], hit = i => raw[i] && !was[i], used = this.used ??= new Set(); this.padWas = raw; if (this.live?.()) { for (const i of [12, 13, 14, 15]) if (raw[i]) used.add(i); if (raw[8] && !was[8]) { this.toggle(); used.add(8); } else if (!this.open) { if (hit(12) || hit(13)) { this.take(); this.held_ = at + 360; } else if (hit(14) || hit(15)) { this.join(); if (hit(15)) this.tape.next(); else this.tape.back(); this.pick = this.tape.i; } } else { const B = { 2: 'play', 4: 'mix', 14: 'back', 15: 'next' }; /* what you ride with stays what you ride with */ for (const i in B) { if (hit(i)) { if (+i === 2 && this.list) this.settle(); /* as a click does */ else this.down(B[i]); used.add(+i); } else if (!raw[i] && was[i]) this.up(B[i]); } const d = raw[13] ? 1 : raw[12] ? -1 : 0; if (!d) this.held_ = 0; else { if (!this.held_ || at > this.held_) { this.held_ = at + (this.held_ ? 130 : 360); this.roll(d); } } if (raw[5]) used.add(5); } }
    for (const i of used) { if (raw[i]) now[i] = false; else used.delete(i); }
  }
  // the music as the screen sees it: how much there is of each pitch, and the beat
  hear(dt) { const a = this.sound.ear, on = this.tape_?.on && a && this.open; if (on) { const d = this.bins ??= new Uint8Array(a.frequencyBinCount); a.getByteFrequencyData(d); const B = this.bands, n = B.length; for (let i = 0; i < n; i++) { const lo = Math.floor(2 * 2 ** (i / n * 7)), hi = Math.max(lo + 1, Math.floor(2 * 2 ** ((i + 1) / n * 7))); let s = 0; for (let j = lo; j < hi; j++) s = Math.max(s, d[j]); B[i] = clamp((s / 255 - .30) * 1.5) * (.75 + .5 * i / n); } const l = (d[1] + d[2] + d[3]) / 765; this.low = damp(this.low, l, 3, dt); this.beat = Math.max(damp(this.beat, 0, 7, dt), clamp((l - this.low) * 7)); } else { for (let i = 0; i < this.bands.length; i++) this.bands[i] = damp(this.bands[i], 0, 4, dt); this.beat = damp(this.beat, 0, 5, dt); } }
  plane(px, py) { M1.copy(this.seen).invert(); const a = px / innerWidth * 2 - 1, b = 1 - py / innerHeight * 2; T1.set(a, b, -.9).applyMatrix4(M1); T2.set(a, b, .9).applyMatrix4(M1).sub(T1); const u = (FRONT + .003 - T1.z) / (T2.z || 1e-9); return [T1.x + T2.x * u, T1.y + T2.y * u]; } // a place on the page, on its face
  // ---- what is under a place on the page: one of the controls, a row of the list, the screen, the thing itself, or nothing. slack: for a finger, which is wider than an arrow
  under(px, py, slack = 1) {
    if (!this.it || this.held.extra !== this.thing || !this.seen) return null; const [x, y] = this.plane(px, py);
    let best = null, d = 1; for (const k in CONTROLS) { const c = CONTROLS[k], e = hypot2((x - c.x) / (c.w + .0012 * slack), (y - c.y) / (c.h + .0012 * slack)); if (e < d) { d = e; best = k; } } if (best) return { k: best, x, y }; if (Math.abs(x) < LCD.hw && Math.abs(y - LCD.y) < LCD.hh) return { k: 'screen', x, y, row: Math.floor((((LCD.y + LCD.hh - y) / LCD.hh / 2) * LCD.h - 11) / ROW) }; return outline(x, y) < .002 ? { k: 'shell', x, y } : null;
  }
}
