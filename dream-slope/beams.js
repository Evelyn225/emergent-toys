// Light through the air outside, the way the cathedral has it: a beam is a round shaft of light coming down from somewhere far overhead,
// with a picture in it, a different one in each place, and where it lands it puts that picture on whatever is there: snow, trees, you
import * as THREE from './three.module.min.js';
import { U, PICTURE } from './shaders.js';
import { hash2, smooth } from './util.js';
import { byway, within } from './byways.js';
import { wide } from './forms.js';
import { centre, height, zoneOf, becoming, nave, streetAt, tram, aside, crossing, seed, ZONE } from './path.js';

const S = 256, TAU = Math.PI * 2, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const dice = n => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; }, wrap = d => d - Math.round(d);
function cloth(r, n) { // noise that joins up with itself
  const g = Array.from({ length: n * n }, r), at = (i, j) => g[((j % n) + n) % n * n + ((i % n) + n) % n]; return (x, y) => { x *= n; y *= n; const i = Math.floor(x), j = Math.floor(y), a = sm(0, 1, x - i), b = sm(0, 1, y - j); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; }
const mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// six of them, each a function from a place in the square to a colour
const MAKE = [
  r => { const a = cloth(r, 4), b = cloth(r, 9), c = cloth(r, 21); return (x, y) => { const n = a(x, y) * .55 + b(x, y) * .3 + c(x, y) * .15, k = sm(.44, .56, n); return mixc([.22, .30, .48], [1.25, 1.02, .66], k); }; },
  r => { const L = Array.from({ length: 150 }, () => [r(), r(), .012 + .045 * r() * r(), .5 + .5 * r(), r()]), a = cloth(r, 3); return (x, y) => { let k = 0, w = 0; for (const [u, v, q, s, h] of L) { const d = Math.hypot(wrap(x - u), wrap(y - v)), e = sm(q, q * .72, d) * s; k = Math.max(k, e); w += e * h; } k = Math.max(k, sm(.58, .74, a(x, y)) * .9); return mixc([.10, .20, .12], mixc([1.35, 1.15, .45], [.85, 1.25, .40], Math.min(1, w)), k); }; },
  r => { const P = [[1.30, .45, .62], [1.20, .95, .70], [.45, .70, 1.35], [1.25, .70, .95], [.70, 1.05, 1.15]]; return (x, y) => { let c = [.16, .15, .24]; for (const [u, v, R, o] of [[.5, .5, .46, 0], [0, 0, .24, 2]]) { const dx = wrap(x - u), dy = wrap(y - v), d = Math.hypot(dx, dy) / R; if (d > 1) continue; const a = Math.atan2(dy, dx) / TAU + .5, ring = d < .24 ? 0 : d < .60 ? 1 : 2, n = [6, 12, 24][ring], q = a * n, f = Math.abs(q - Math.floor(q) - .5) * 2, mid = [.12, .42, .80][ring], wide = [.12, .18, .20][ring]; const cell = Math.hypot(f, (d - mid) / wide) < .93 ? 1 : .0; const lead = ring === 0 && d < .10 ? 1 : cell; const col = P[(Math.floor(q) * (ring + 1) + ring * 2 + o) % 5]; c = mixc(c, col, lead); } return c; }; },
  r => { const w = cloth(r, 5); return (x, y) => { const z = Math.abs(((y * 2) % 1) - .5) * .5, q = ((x + z) * 6 % 1 + 1) % 1, id = Math.floor((x + z) * 6 + 60) % 3, k = sm(.06, .10, q) * sm(.62, .56, q) * (.55 + .7 * w(x, y)); return mixc([.20, .16, .36], [[1.40, .72, .42], [1.02, .55, 1.25], [1.30, .98, .72]][id], Math.min(1, k)); }; },
  r => { const N = 14, M = 9, on = Array.from({ length: N * M }, () => r() < .46 ? .55 + .45 * r() : 0), h = Array.from({ length: N * M }, r); return (x, y) => { const X = x * N, Y = y * M, i = Math.floor(X) % N, j = Math.floor(Y) % M, f = X - Math.floor(X), g = Y - Math.floor(Y), k = sm(.10, .16, f) * sm(.80, .74, f) * sm(.14, .20, g) * sm(.86, .80, g) * (Math.abs(f - .45) < .025 ? .3 : 1) * on[j * N + i]; return mixc([.20, .26, .40], h[j * N + i] < .7 ? [1.55, .98, .46] : [.75, 1.1, 1.35], k); }; },
  r => { const p = Array.from({ length: 46 }, () => [r(), r()]); return (x, y) => { let a = 9, b = 9; for (const [u, v] of p) { const d = Math.hypot(wrap(x - u), wrap(y - v)); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const e = (b - a) * 6.8, k = Math.exp(-e * 7) * 1.5 + Math.exp(-e * 2.2) * .45; return mixc([.20, .42, .50], [.95, 1.45, 1.30], Math.min(1.25, k)); }; },
];
export function* gobos() {
  const D = new Uint8Array(S * S * 4 * 6); for (let l = 0; l < 6; l++) { const f = MAKE[l](dice(77 + l * 13)), A = new Float32Array(S * S * 3); let m = 0; for (let j = 0; j < S; j++) { for (let i = 0; i < S; i++) { const c = f(i / S, j / S); for (let k = 0; k < 3; k++) A[(j * S + i) * 3 + k] = c[k]; m += c[0] * .3 + c[1] * .6 + c[2] * .1; } if (j % 32 === 31) yield; } m /= S * S; for (let i = 0; i < S * S; i++) { for (let k = 0; k < 3; k++) D[(l * S * S + i) * 4 + k] = Math.min(255, Math.sqrt(A[i * 3 + k] / m / 4) * 255); D[(l * S * S + i) * 4 + 3] = 255; } }
  const t = new THREE.DataArrayTexture(D, S, S, 6); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.uGobo.value = t;
}

// each place: how far apart they are, how wide, how far out to the side, how strong in the air and on the ground, how much of the sun is left between
// them by day, how fast the picture turns, and how much of it is left out, so that only the bright parts of it come through
export const STYLE = [
  { gap: 93, r: [11, 21], out: 46, air: 1.05, ground: .90, dim: .46, turn: 0, cut: .45, col: [1.12, 1.0, .74] }, // the town above: gold, through broken cloud
  { gap: 29, r: [2.8, 6.5], out: 30, air: .50, ground: .68, dim: .58, turn: .02, cut: .05, col: [.94, 1.06, .92] }, // the wood: thin and many, through leaves
  { gap: 87, r: [10, 14], out: 17, air: .58, ground: .95, dim: .56, turn: .03, cut: .05, col: [1, 1, 1] }, // the corridor: rose windows
  { gap: 60, r: [7, 12], out: 34, air: .56, ground: .72, dim: .58, turn: 0, cut: .05, col: [1.05, .85, 1.10] }, // the peaks: folds of violet and amber
  { gap: 69, r: [9, 14], out: 26, air: .78, ground: 1.08, dim: .44, turn: 0, cut: .30, col: [1.08, .95, .76] }, // the estate: somebody's windows
  { gap: 36, r: [18, 34], out: 44, air: .42, ground: .86, dim: .46, turn: 0, cut: 0, col: [.74, 1.08, 1.10], sea: 1 }, // the sea: light through water that is moving
];
const SEE = 420, LONG = 210, MANY = 44, SLICES = 5, SHARE = [[3, 2, 220], [6, 3, 320], [6, 5, SEE], [6, 5, SEE]]; // for each level of detail: how many of them light the ground, slices to a beam, and how far off the last one is
const h = (n, q) => hash2(n * 3 + seed * 101, 911 + q);
// the nth beam of a place, or none: not where there is a roof over you, and not through the hill where the railway goes into it
export function beam(zone, z, n) {
  const s = STYLE[zone], key = n + z * 977;
  const t = z * ZONE + (n + .5 + .6 * (h(key, 0) - .5)) * s.gap, out = wide(t); if (h(key, 17) > .42 + .3 * out) return null; // more of them out in a field, and further apart from side to side
  const w = nave(t), y = streetAt(t); if (w && t > w.from - 60 && t < w.to + 60 || y && t > y.from - 40 && t < y.to + 40) return null;
  const u = h(key, 1) * 2 - 1, x = centre(t) + Math.sign(u) * Math.abs(u) ** 1.2 * (s.out + 52 * out), r = s.r[0] + (s.r[1] - s.r[0]) * h(key, 2) ** 1.5, line = tram(t), c = crossing(t, 78);
  if (c && Math.abs(t - c.t) < 44 && Math.abs(x - centre(c.t)) < 55 || line && t > line.from - 80 && t < line.to + 80 && Math.abs(x - centre(t) + aside(line, t)) < r + 12) return null;
  return { t, x, y: height(x, t), r, spin: h(key, 3) * 6.28, k: .38 + .38 * h(key, 4), n: key };
}
const D = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
export class Beams {
  constructor(scene) {
    this.mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor /* the corners behind it are darkened afterwards by what is in alpha (post.js), and that has to let go where there is light in front of them */, vertexShader: VERT, fragmentShader: FRAG });
    const g = new THREE.PlaneGeometry(2, 1, 1, 10); g.translate(0, .5, 0); this.mesh = new THREE.InstancedMesh(g, this.mat, MANY * SLICES); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.visible = false; scene.add(this.mesh); this.known = new Map(); this.power = 1; this.list = [];
  }
  // they come from where the sun or the moon is, but never from low down
  aim(up = 0, out = null) { const s = U.uSun.value, low = Math.max(Math.asin(Math.min(1, s.y)), .80), el = low + (1.36 - low) * (out ? 0 : up), a = Math.atan2(s.x, -s.z); D.set(Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el)); if (out) D.lerp(A.set(...out), up).normalize(); A.crossVectors(Y, D).normalize(); B.crossVectors(D, A); U.uRayD.value.copy(D); U.uRayA.value.copy(A); U.uRayB.value.copy(B); }
  update(S, off, time, dark, level = 1, more = null, own = null) { // more: what the gorge and the ledge have. own: a street with light of its own coming in overhead (annex.js): which of these it is, where each of them stands, and how far in you are
    const deep = more?.length && within(S.x, S.t) ? 1 : 0; this.up = this.seen !== undefined && Math.abs(S.t - this.seen) < 60 ? this.up + Math.max(-.02, Math.min(.02, deep - this.up)) : deep; this.seen = S.t; this.aim(this.up, more?.out); /* down there it comes straight down between the walls, and up on the ledge in through the windows */ const [near, slices, see] = SHARE[level], f = becoming(S.t), z = Math.floor(S.t / ZONE), mine = own?.k > .01, zone = mine ? own.zone : zoneOf(z + (f > .5 ? 1 : 0)), st = mine ? own.style : STYLE[zone], night = U.uNight.value, fade = (mine ? own.k : Math.abs(1 - 2 * f) * (1 - dark)) * this.power, list = this.list; list.length = 0; if (mine) list.push(...own.list); // over the border they fade out, and those of the next place come up
    if (fade > .01 && !mine) for (let n = Math.floor((S.t - 60 - z * ZONE) / st.gap); n * st.gap + z * ZONE < S.t + see; n++) { const key = `${seed} ${zone} ${z} ${n}`; let o = this.known.get(key); if (o === undefined) { if (this.known.size > 300) this.known.clear(); this.known.set(key, o = beam(zone, z, n)); } if (o) list.push(o); } if (fade > .01 && !mine && more?.length) { const in_ = deep; for (let i = list.length - 1; i >= 0; i--) { const r = byway(list[i].t); if (r && (in_ || Math.abs(list[i].x - r.x) < 30)) list.splice(i, 1); } for (const o of more) if (o.t > S.t - 60 && o.t < S.t + see && (in_ || !more.out && o.t < S.t + 190)) list.push(o); } // in the gorge and on the ledge they are their own
    U.uRayK.value.set(1 - (1 - st.dim) * fade * (1 - .5 * night), zone, st.air * fade, st.cut); U.uRayS.value = st.sea ? 1 : 0; this.mesh.visible = list.length > 0; for (const p of U.uRayP.value) p.w = 0; if (!this.mesh.visible) return; const I = this.mesh.instanceMatrix.array; let c = 0, lit = 0; list.sort((p, q) => Math.abs(p.t - S.t - 25) - Math.abs(q.t - S.t - 25));
    for (const o of list) { const X = o.x - off.x + (zone === 1 ? .6 * Math.sin(time * 1.1 + o.n) : st.sea ? 2.5 * Math.sin(time * .35 + o.n) : 0), y = o.y - off.y, Z = -o.t - off.z, turn = o.spin + time * st.turn * 6.28;
      if (lit < near) { U.uRayP.value[lit].set(X, y, Z, o.r); U.uRayC.value[lit].set(...(o.col || st.col)).multiplyScalar(st.ground * o.k * (o.col ? this.up : 1) * fade * (.9 + .1 * night) * (1 - smooth(110, 200, Math.abs(o.t - S.t)))); U.uRayT.value[lit++].set(Math.cos(turn), Math.sin(turn)); }
      for (let q = 0; q < slices && c < MANY * SLICES; q++) { const m = c++ * 16, [c0, c1, c2] = o.col || st.col, k = o.k * (o.col ? this.up : 1) * SLICES / slices * (1 - smooth(see * .7, see, o.t - S.t)); I[m] = X; I[m + 1] = y; I[m + 2] = Z; I[m + 3] = o.r; I[m + 4] = c0 * k; I[m + 5] = c1 * k; I[m + 6] = c2 * k; I[m + 7] = (q + .5) / slices * 2 - 1; I[m + 8] = o.own ? 64 : LONG; I[m + 9] = turn; I[m + 10] = o.own ? 1 : 0; } }
    this.mesh.count = c; this.mesh.instanceMatrix.needsUpdate = true;
  }
  warm(on) { this.mesh.visible = on; this.mesh.count = on ? 1 : 0; }
}
const VERT = `uniform vec3 uRayD, uRayA, uRayB; varying vec3 vW, vC; varying vec3 vQ; varying vec2 vT; varying float vOwn; void main() { mat4 m = instanceMatrix; vec3 foot = m[0].xyz; float r = m[0].w, s = m[1].w, w = sqrt(1. - s * s); vec3 mid = foot + uRayD * 20., side = normalize(cross(uRayD, mid - cameraPosition)), deep = cross(uRayD, side);
  vec3 at = side * position.x * w * r + deep * s * r, P = foot + at + uRayD * (position.y * m[2].x - 6.); float c = cos(m[2].y), n = sin(m[2].y); vec2 u = vec2(dot(at, uRayA), dot(at, uRayB)) / r; vT = vec2(u.x * c - u.y * n, u.x * n + u.y * c); vW = P; vC = m[1].xyz; vQ = vec3(position.xy, w); vOwn = m[2].z; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`;
const FRAG = `precision highp float; precision highp sampler2DArray; uniform float uTime, uNight; uniform sampler2D uNoise; ${PICTURE} uniform vec3 uSunCol;
uniform highp sampler2DShadow uShadow0, uShadow1, uShadow2;
uniform mat4 uSM0, uSM1, uSM2;
float visibility(vec3 p) {
  vec3 q = (uSM0 * vec4(p, 1.)).xyz;
  if (all(lessThan(abs(q - .5), vec3(.49)))) return texture(uShadow0, q);
  q = (uSM1 * vec4(p, 1.)).xyz;
  if (all(lessThan(abs(q - .5), vec3(.49)))) return texture(uShadow1, q);
  q = (uSM2 * vec4(p, 1.)).xyz;
  return all(lessThan(abs(q - .5), vec3(.49))) ? texture(uShadow2, q) : 1.;
}
varying vec3 vW, vC; varying vec3 vQ; varying vec2 vT; varying float vOwn; void main() { vec3 g = picture(vT, 1.6); float d = distance(vW, cameraPosition), dust = texture(uNoise, vec2(vW.x + vW.z * .6, vW.y - uTime * .4) / 13.).r * .7 + texture(uNoise, vec2(vW.z - uTime * .2, vW.y) / 3.6).g * .5, a = 1. - vQ.x * vQ.x; a *= a * vQ.z * smoothstep(0., .06, vQ.y) * pow(1. - vQ.y, 1.4) * smoothstep(3., 22., d) * smoothstep(420., 330., d) * dust * (.25 + .75 * dust) * uRayK.z * (vOwn > .5 ? 1.5 : visibility(vW));
  // against a bright sky, light on light would not show: so a beam also hides a little of what is behind it, and more by day
  float lum = dot(uSunCol, vec3(.3, .6, .1)), day = 1. - uNight; vec3 c = g * vC * (mix(vec3(lum), uSunCol, .22) + .10) * a * mix(.24, .44, uNight); gl_FragColor = vec4(c, clamp(dot(g * vC, vec3(.3, .6, .1)) * a * mix(.38, .34, day), 0., .6)); }`;
