// The light in Paradise Plaza. What is still switched on, and what comes through the roof, is worked out once into a small block of light that every shader
// in there looks things up in, so that a hundred dying tubes cost no more than one. Then what the place is made of, and the light hanging in the air of it
import * as THREE from './three.module.min.js';
import { U, LIGHT } from './shaders.js';
import { clamp, smooth } from './util.js';
import { DECKS, deckY, galleries, roofAt, open, lamps, PANE } from './plaza-plan.js';

export const NX = 24, NY = 14, NQ = 262, WIDE = 48, TALL = 45, FROM = -8, LONG = 784;
const at = { x: i => (i + .5) / NX * WIDE - WIDE / 2, y: j => TALL * ((j + .5) / NY) ** 2, q: k => (k + .5) / NQ * LONG + FROM };
// is there a floor between two places, one above the other?
function shut(x0, y0, q0, x1, y1, q1) {
  const cross = y => { const u = (y - y0) / (y1 - y0); return u > 0 && u < 1 ? u : -1; };
  for (const d of DECKS) { if (Math.max(q0, q1) < d.q0 || Math.min(q0, q1) > d.q1) continue; const u = cross(deckY(d, clamp((q0 + q1) / 2, d.q0, d.q1)) - .3); if (u < 0) continue; const x = x0 + (x1 - x0) * u, q = q0 + (q1 - q0) * u; if (x > d.x0 && x < d.x1 && q > d.q0 && q < d.q1) return true; }
  for (const g of galleries((q0 + q1) / 2)) { const u = cross(g.y - .4); if (u >= 0 && Math.abs(x0 + (x1 - x0) * u) > g.edge) return true; }
  return false;
}
const SKY = []; for (const [el, n] of [[1.45, 1], [1.05, 6], [.68, 8]]) for (let i = 0; i < n; i++) { const a = (i + .5 * (n & 7 ? 1 : 0)) / n * Math.PI * 2; SKY.push([Math.cos(el) * Math.sin(a), Math.sin(el), Math.cos(el) * Math.cos(a), Math.sin(el)]); }
const ALL = SKY.reduce((s, d) => s + d[3], 0);
export function sky(x, y, q) { // how much of it you can see from there, nought to one
  const r = roofAt(clamp(q, 0, 767)); if (!r || q < -1) return 1; let k = 0;
  for (const [dx, dy, dq, w] of SKY) { const s = Math.max(0, ((r.side + r.ridge) / 2 - y) / dy), X = x + dx * s, Q = q + dq * s; if (Q < 0) { if (y + dy * (-q / dq) < 9.4 && Math.abs(x + dx * (-q / dq)) < 15) k += w; continue; } if (Q > 672) { k += w; continue; } if (!r.glass || Math.abs(X) > 21.5) continue; const o = open(X, Q); if (o && !shut(x, y, q, X, y + dy * s, Q)) k += w * o; }
  const door = Math.abs(x) < 17 && y < 12 ? Math.exp(-Math.max(q, 0) / 13) * .6 : 0, out = y < 18 ? Math.exp(-Math.max(0, 672 - q) / 17) * .7 : 0;
  return Math.min(1, k / ALL + door + out);
}
// a slice across it at a time. data: what to put it in
export function* bake(data = new Uint8Array(NX * NY * NQ * 4)) {
  const all = lamps().sort((a, b) => a.q - b.q); const code = v => Math.round(255 * Math.sqrt(clamp(v)));
  for (let k = 0; k < NQ; k++) {
    const q = at.q(k), near = all.filter(l => Math.abs(l.q - q) < l.lq / 2 + 15 + l.k * 2);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const x = clamp(at.x(i), -21, 21), y = at.y(j), o = ((k * NY + j) * NX + i) * 4; let r = 0, g = 0, b = 0;
      for (const l of near) { const X = l.x + clamp(x - l.x, -l.lx / 2, l.lx / 2), Q = l.q + clamp(q - l.q, -l.lq / 2, l.lq / 2), d = (x - X) ** 2 + (y - l.y) ** 2 + (q - Q) ** 2, e = l.k * 3.1 / (2.2 + d) * smooth(1, .55, Math.sqrt(d) / (13 + l.k * 2)); if (e < .004) continue; const f = Math.abs(y - l.y) > .6 && shut(x, y, q, X, l.y, Q) ? e * .05 : e; r += l.c[0] * f; g += l.c[1] * f; b += l.c[2] * f; }
      const t = 1 + .22 * Math.max(r, g, b); data[o] = code(r / t / 5); data[o + 1] = code(g / t / 5); data[o + 2] = code(b / t / 5); data[o + 3] = code(sky(x, y, q)); // near a tube it would be too bright for anything
    }
    yield k;
  }
  return data;
}
export function volume(data) { const t = new THREE.Data3DTexture(data, NX, NY, NQ); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; }

// what each part is made of
export const K = { paint: 0, tile: 1, ceiling: 2, room: 3, shutter: 4, glow: 5, metal: 6, plastic: 7, cloth: 8, ice: 9, board: 10, snow: 11, concrete: 12, tank: 13, back: 14, glass: 15, roof: 16, poster: 17, glaze: 18, stone: 19, floor: 20, water: 21, wave: 22 };
// mall: where it is in the mall, before the run bends it. info: which of those, and a number of its own. tex: across and up a pane, and how big it is; for a light, how strong, and whether it is steady
U.uFeet = { value: 0 }; // how high your board is over the mall's floor
// annex: for what stands out in the streets (annex.js). It has none of the mall's light, windows, tiles or roof to work out, and the mall has none of the water: a phone pays for what is in a
// shader whether or not any of the picture uses it
export const mallMaterial = annex => new THREE.ShaderMaterial({ uniforms: U, defines: annex ? { OUT: 1, ANNEX: 1 } : { OUT: 1, MALL: 1 }, side: THREE.DoubleSide,
  vertexShader: /* glsl */`attribute vec3 mall, lamp; attribute vec4 color, tex; attribute vec2 info; varying vec3 vP, vN, vM, vL; varying vec4 vC, vT; flat varying vec2 vI; uniform vec4 uTide;
void main() { vec4 w = modelMatrix * vec4(position, 1.); if (info.y == 777.) { float q = (mall.z - uTide.y) / 13.; w.y -= uTide.x * 4.2 * exp(-q * q) * (1. - mall.x * mall.x / 160.); if (info.x < 21. && length(vec2(mall.x * 1.5, mall.z - uTide.y)) < uTide.z) w.y -= 900.; } /* the water that is about to come down (wave.js), and what was floating on it */ vP = w.xyz; vN = normal; vM = mall; vL = lamp; vC = color; vT = tex; vI = info; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`${LIGHT}
uniform float uClear, uFeet; varying vec3 vP, vN, vM, vL; varying vec4 vC, vT; flat varying vec2 vI; uniform vec4 uTide;
vec4 nz(vec2 p) { return texture(uNoise, p); }
float sq(float x) { return x * x; }
#ifdef ANNEX
#define GLASSLIGHT (own * .5 + uSkyCol * .3)
#define UNDERFOOT false
float mh1(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.55); }
#else
#define GLASSLIGHT mallLight(inMall(vP), N, .5)
#define UNDERFOOT (F.y > .8 && inMall(vP).y < uFeet + .25 + .14 * dist)
#endif
// behind a shop window: a room, worked out from which way you look into it. Some of it is still on the shelves
vec3 room(vec3 r, vec2 uv, vec2 wh, float id, vec3 hue, float on, vec3 E) {
  float D = 5.; vec3 p = vec3(uv * wh, 0.), B = vec3(wh.x, wh.y, D), d = vec3(abs(r.x) < 1e-3 ? 1e-3 : r.x, abs(r.y) < 1e-3 ? 1e-3 : r.y, max(r.z, .04)), t3 = (step(0., d) * B - p) / d; float t = min(t3.x, min(t3.y, t3.z)); vec3 h = p + d * t; float back = step(t3.z, t + 1e-4), lie = step(t3.y, t + 1e-4) * (1. - back);
  vec3 wall = mix(vec3(.50, .46, .44), hue, .35) * (.6 + .5 * nz(vec2(h.x + h.z, h.y) / 2.7).r), al = wall; vec2 a = back > .5 ? h.xy : vec2(h.z * 1.01 + 3., h.y);
  if (lie > .5) al = d.y < 0. ? mix(vec3(.30, .27, .28), vec3(.48, .45, .43), step(.5, fract((floor(h.x / .6) + floor(h.z / .6)) * .5))) : vec3(.55);
  else { float row = floor(a.y / .62), f = fract(a.y / .62), bay = floor(a.x / 1.5), u = a.x * mix(2.2, 6., mh1(vec2(row + bay, id))), it = mh1(vec2(floor(u), row + id)), tall = .30 + .5 * mh1(vec2(floor(u) + 3., row + id)), has = step(mh1(vec2(bay, row + id * 3.)), .55) * step(a.y, 2.5); vec3 g = .5 + .5 * cos(6.283 * (it * 3. + vec3(0., .33, .67))); g = mix(g, hue, .35) * (.35 + .6 * fract(it * 9.)); al = mix(al, al * .35, step(a.y, 2.5) * .8); al = mix(al, g, step(f, tall) * step(.14, fract(u)) * has); al = mix(al, vec3(.40, .38, .42), step(.92, f) * step(a.y, 2.5)); }
  vec3 n = back > .5 ? vec3(0., 0., -1.) : lie > .5 ? vec3(0., -sign(d.y), 0.) : vec3(-sign(d.x), 0., 0.), to = vec3(wh.x * .5, wh.y - .15, D * .42) - h; float l = dot(to, to); vec3 lamp = mix(hue, vec3(1., .92, .85), .45);
  float buzz = step(.86, fract(id * 7.31)) > .5 ? .25 + .75 * step(.35, fract(sin(floor(uTime * 9.) * 12.9 + id * 31.) * 4375.5)) : 1.; vec3 c = al * (lamp * on * buzz * (.20 + 3.4 * max(dot(n, to) * inversesqrt(l), .15) / (1.2 + l)) + E * exp(-h.z * .55) * .8 + vec3(.006, .006, .010));
  if (lie > .5 && d.y > 0.) c += lamp * on * buzz * 2.6 * step(abs(fract(h.z / 2.) - .5), .06) * step(abs(h.x - wh.x * .5), wh.x * .34); return c; }
#ifdef MALL
// the tanks: a long way in, weed moving, and whatever is left going round
vec3 deep(vec2 p, vec3 r, float id) {
  vec3 c = vec3(0.); float T = uTime; vec2 g = p + r.xy / max(r.z, .2) * 1.2; float top = smoothstep(0., 9., p.y); c = mix(vec3(.004, .045, .07), vec3(.03, .42, .50), top * top); float ray = nz(vec2(g.x / 7. + g.y * .05 + T * .008, .3)).r * nz(vec2(g.x / 2.3 - T * .012, .7)).g; c += vec3(.10, .75, .72) * smoothstep(.20, .42, ray) * top * .55;
  float ca = 1. - abs(nz(g / 5. + T * .015).r + nz(g.yx / 4.1 - T * .02).g - 1.) * 2.; c += vec3(.05, .40, .38) * pow(clamp(ca, 0., 1.), 6.) * .5;
  for (int i = 0; i < 2; i++) { float z = float(i); vec2 w = p + r.xy / max(r.z, .2) * (.5 + z * 1.6); float cx = floor(w.x / .9), k = mh1(vec2(cx, id + z)), hgt = 1.2 + 4.6 * k, x = (fract(w.x / .9) - .5) * .9 + sin(w.y * 1.1 + T * .7 + k * 20.) * .11 * w.y * .4; float leaf = smoothstep(.05, .02, abs(x) - .10 * (1. - w.y / hgt) * (.6 + .5 * sin(w.y * 7. + k * 9.))) * step(w.y, hgt); c = mix(c, vec3(.004, .035, .030) * (1. + z), leaf * .92); }
  for (int i = 0; i < 4; i++) { float f = float(i), k = mh1(vec2(f, id + 5.)), sp = mix(.5, 1.5, k) * (k > .5 ? 1. : -1.); vec2 w = p + r.xy / max(r.z, .2) * (1. + f * .5), o = vec2(mod(f * 9.7 + T * sp + id * 5., 40.) - 4., 2.4 + 5. * fract(k * 7.) + .4 * sin(T * .6 + f * 2.)), q = w - o; q.x = (mod(q.x + 20., 40.) - 20.) * sign(sp); float s = .55 + .6 * k; q /= s; float body = length(q * vec2(1., 2.3)) - .5, tail = max(abs(q.y) - (-q.x - .38) * .62, max(-q.x - .95, q.x + .38)); float m = smoothstep(.04, -.04, min(body, tail)); c = mix(c, mix(vec3(.95, .36, .16), vec3(.9, .85, .7), step(.25, fract(q.x * 2.2 + k))) * (.10 + .5 * top), m); }
  vec2 b = vec2(fract(p.x / 1.7) - .5, fract(p.y / 2.1 - T * .22 - mh1(vec2(floor(p.x / 1.7), 3.))) - .5); c += vec3(.25, .8, .8) * smoothstep(.055, .03, length(b * vec2(1.7, 2.1))) * step(.55, mh1(vec2(floor(p.x / 1.7), id))) * .5; return c; }
#endif
void main() {
  vec3 V = cameraPosition - vP; float dist = length(V); V /= max(dist, 1e-4); int k = int(vI.x + .5); float id = vI.y; vec3 F = unit(cross(dFdx(vP), dFdy(vP)), vec3(0., 1., 0.)); F *= sign(dot(F, V) + 1e-6); vec3 N = unit(vN, F); if (dot(N, F) < 0.) N = -N; vec3 G = N;
  float reach = uClear * (k == 7 && id > 899. ? mix(.32, .6, smoothstep(.90, .97, dot(V, vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])))) : .6); /* gumballs: only the ones in front of you */ if (k != 22 && k != 20 && dist < reach && !UNDERFOOT && bayer(gl_FragCoord.xy) > smoothstep(reach * .42, reach, dist) && !(abs(vM.x + 3.) < .12 && vM.y < 1.1 && abs(vM.z - 384.) < 49.)) discard; // what comes between you and the chase view, but never the floor you are riding on, nor the rail by the fountain: with a length of it gone it looks broken
  vec3 q = vM, alb = vC.rgb * vC.rgb, add = vec3(0.), c; float ao = vC.a, gloss = .05, snow = 0., hgt = 0., near = 1. - smoothstep(5., 40., dist), mid = 1. - smoothstep(40., 190., dist); vec3 A = abs(vN); vec2 p = A.y > max(A.x, A.z) ? q.xz : A.x > A.z ? q.zy : q.xy;
  vec3 T = unit(vec3(-N.z, 0., N.x), vec3(1., 0., 0.)), r = vec3(dot(-V, T), -V.y, max(dot(V, N), 0.)); // r: which way you look in through a pane
  if (k == 5) { // tubes. tex.x: how bright. tex.y: nought for a steady one, one for one that can't hold it, two for one that has gone
    float on = vT.y > 1.5 ? 0. : vT.y > .5 ? .08 + .92 * step(.28, fract(sin(floor(uTime * 11.) * 12.9 + id * 311.) * 4375.5)) * step(.20, fract(sin(floor(uTime * .8) * 7.7 + id * 97.) * 917.3)) : 1.; c = mix(vC.rgb, vec3(1.), .30 * pow(facing(N, V), 2.)) * vC.rgb * vT.x * on * mix(1.35, 1.75, uNight) + lit(vec3(.10, .10, .11), N, V, vP, 1., .5, 0.) * (1. - on); gl_FragColor = vec4(air(c, vP), 1.); return; }
  vec3 own = vL * vL * 4. * mix(.75, 1.4, uNight) * (1. - uTide.w * step(.5, fract(sin(floor(uTime * 13.) + floor(vM.z / 8.) * 3.7) * 437.5))); // what the lamps in a street put on it (Kit.shone). In the mall there are none of these
  if (k > 20 && id == 777. && length(vec2(q.x * 1.5, q.z - uTide.y)) + (nz(q.xz / 7.).r - .5) * 9. + (nz(q.xz / 2.3).g - .5) * 3. < uTide.z) discard;
#ifdef ANNEX
  if (k == 22) { // the wave. tex: how thin it is there, how much foam, and a place on it that the water runs along
    vec2 f = vT.zw; float a = nz(vec2(f.x / 2.3, f.y / 13.)).r, b = nz(vec2(f.x / .9 + 4., f.y / 6.)).g, d = nz(vec2(f.x / 5.1, f.y / 4.3) + uTime * .05).b; vec3 day = uSkyCol * 1.35 + uSunCol * mix(.20, .5, uNight);
    if (vT.x < 0. && a * .40 + b * .42 + d * .18 + (bayer(gl_FragCoord.xy) - .5) * .08 < -vT.x) discard; // still falling, and in rags
    N = unit(N + (vec3(a, b, d) - .5) * .55, G); vec3 R = reflect(-V, N); float fr = .05 + .75 * pow(1. - facing(N, V), 3.), thin = clamp(abs(vT.x) + (a - .5) * .7, 0., 1.);
    c = mix(alb * (.36 + .34 * b), alb * 1.5 + vec3(.04, .10, .07), smoothstep(.22, .8, a * .6 + d * .4)) * (day * .75 + own * .5) + mix(vec3(.10, .42, .30), vec3(.62, 1., .74), thin) * thin * thin * (day * .62 + vec3(.05, .09, .07) * uNight); // the light comes through where there is least of it
    float lamp = smoothstep(.02, .10, R.y) * smoothstep(.62, .30, R.y) * smoothstep(.25, .6, abs(R.x)) * smoothstep(.55, .95, fract(vM.z / 4. + R.z * 2.5 + b * .6)) * smoothstep(.40, .62, b); c += fr * (mix(vec3(1., .66, .34) * mix(.55, 1.3, uNight) * lamp, vec3(.50, .80, .66) * day, smoothstep(.35, .7, R.y)) * 1.2); // and it has the lamps and the roof in it
    float fm = vT.y, lace = a * .45 + b * .40 + d * .25, foam = smoothstep(.80 - .62 * fm, .90 - .55 * fm, lace + (bayer(gl_FragCoord.xy) - .5) * .06); if (foam > 0.) { float e = nz(vec2(f.x / .85 + a * .5, f.y / 1.3)).r, up = smoothstep(.30, .68, e * .55 + b * .45) * (.45 + .55 * smoothstep(.0, .22, lace - .80 + .62 * fm)); c = mix(c, mix(vec3(.24, .47, .41), vec3(.95, 1., .97), up) * (day * .74 + own * .5 + vec3(.02)), foam * min(1., .25 + fm * 1.2)); } // froth: thick in the middle of it, thin and green where it runs out
    gl_FragColor = vec4(air(c, vP), 1.); return; }
  if (k == 21) { // water, from underneath: straight up you see the sky through it, and further along only what is in the pool
    vec2 w = q.xz * .075; vec3 a = nz(w + uTime * .014).rgb, b = nz(w.yx * 1.7 - uTime * .021).rgb; float line = pow(max(0., 1. - abs(a.r + b.b - 1.)), 9.), win = smoothstep(.22, .85, facing(N, V) + (a.g - .5) * .7); vec3 day = uSkyCol * 1.5 + uSunCol * mix(.22, .5, uNight);
    c = mix(alb * (.45 + .7 * a.g) * (day * .8 + own * 1.3), mix(alb, vec3(.9, 1., .92), .45) * day, win) + line * (day * .55 + own * .5) * vec3(.9, 1.05, .92); gl_FragColor = vec4(air(c, vP), 1.); return; }
#endif
  vec4 big = nz(p / 11.), sm = nz(p / 2.3), fi = dist < 50. ? nz(p / .41) : vec4(.5); // the smallest of it has run together by then
  if (k == 15) { // glass, a grain at a time: you see through the gaps
    vec2 wh = vT.zw, m = min(vT.xy, 1. - vT.xy) * wh; float fr = pow(1. - facing(N, V), 3.), dirt = smoothstep(.42, .75, big.r * .5 + sm.g * .5 + .18 * smoothstep(.9, 0., vT.y * wh.y)), edge = smoothstep(.035, .0, min(m.x, m.y)), streak = smoothstep(.05, .0, abs(fract((vT.x * wh.x + vT.y * wh.y * .6) / 2.6) - .5) - .06) * .35; if (vC.a < .5) edge = max(edge, .5);
    float a = clamp(.07 + .55 * fr + .42 * dirt + .8 * edge + streak, 0., .96) * (1. - .85 * smoothstep(22., 70., dist)); if (bayer(gl_FragCoord.xy) > a) discard; c = lit(mix(vec3(.16, .24, .25), vec3(.45, .44, .40), dirt) * .7, N, V, vP, 1., .9, sunlight(vP, G)); gl_FragColor = vec4(air(c + (1. - dirt) * edge * vec3(.10, .22, .22) * GLASSLIGHT, vP), 1.); return; }
  if (k == 3) { vec3 E = GLASSLIGHT; c = room(r, vT.xy, vT.zw, id, vC.rgb, vC.a, E) * 1.1; vec2 m = min(vT.xy, 1. - vT.xy) * vT.zw; c *= smoothstep(.0, .25, min(m.x, m.y)) * .5 + .5; gl_FragColor = vec4(air(c, vP), 1.); return; }
#ifdef MALL
  if (k == 16) { // the roof
    vec2 t = q.xz / vec2(2.75, 2.6666667), ce = floor(t), f = abs(fract(t) - .5) * vec2(2.75, 2.6666667); float pid = paneId(ce); if (pid < .15 && max(f.x - 1.3, f.y - 1.26) < nz(q.xz / 1.1).r * .12 - .12) discard; float over = step(vP.y, cameraPosition.y), lie = smoothstep(.34, .62, sm.r * .5 + big.g * .5 + (pid > .80 ? .5 : pid < .4 ? -.12 : .06) - .11 * over); vec3 tint = tintOf(ce); float in_ = step(0., -V.y * 1. + (cameraPosition.y < vP.y ? 1. : -1.) * .5);
    vec3 day = uSkyCol * 1.15 + uSunCol * mix(.16, .30, uNight) + uSunCol * pow(facing(-V, uSun), 12.) * 1.6; c = cameraPosition.y < vP.y ? mix(tint * day * (.55 + .5 * sm.g), vec3(.20, .24, .32) * day, lie) : mix(litOut(tint * .18, N, V, vP, 1., .8, sunlight(vP, G)), snowOut(N, V, vP, .95, sunlight(vP, G), uSnowCol * .92), lie); if (over > .5) { vec3 m = inMall(vP), on = mallAir(m - vec3(0., 3., 0.)).rgb + mallAir(m - vec3(0., 9., 0.)).rgb; c += tint * (on * .8 + .035) * mix(.5, 1.7, uNight) * (1. - .8 * lie) * step(.2, pid); } /* what is still on in there shows through it */ gl_FragColor = vec4(air(c, vP), 1.); return; }
  if (k == 13) { float grime = smoothstep(.40, .70, big.g * .5 + sm.r * .4 + .35 * smoothstep(3., 0., vT.y * vT.w)); c = deep(vT.xy * vT.zw, r, id) * mix(1.25, 2., uNight); c = mix(c, lit(vec3(.05, .10, .07), N, V, vP, 1., .1, 0.) + c * .25, grime * .85); vec2 m = vT.xy * vT.zw; float cr = abs(nz(m / 9. + id).r - .5); c += vec3(.35, .6, .6) * smoothstep(.006, .001, cr) * step(.62, mh1(vec2(id, 4.))) * .5; c += lit(vec3(0.), N, V, vP, 1., .75, 0.); gl_FragColor = vec4(air(c, vP), 1.); return; }
#endif
  float frost = 0.; if (k == 20) { // a floor lying on the snow, where the wind has swept it. tex.x: how much more snow there is than elsewhere
    float lies = nz(q.xz / vec2(13., 29.)).r * .55 + nz(q.xz / 5.1).g * .30 + sm.r * .12 + vT.x; if (lies + (bayer(gl_FragCoord.xy) - .5) * .012 > .52) discard; frost = smoothstep(.42, .52, lies) * .4; }
  vec4 wide = k == 0 || k == 6 || k == 14 ? nz(p / vec2(61., 37.)) : vec4(.5); float gone = smoothstep(.52, .64, sm.r * .45 + big.g * .42 + fi.g * .14 + (wide.g - .5) * .5), run = nz(vec2(p.x / 1.3, p.y / 17.)).g;
  if (k == 0 || k == 10) { // painted plaster, and it is coming off. Or plywood
    if (k == 10) { float g = nz(vec2(p.x / .5, p.y / 3.1)).r; alb = mix(vec3(.30, .20, .11), vec3(.46, .33, .19), g) * (.7 + .5 * big.r); vec2 t = fract(p / vec2(2.4, 1.2)); alb *= 1. - .6 * smoothstep(.03, .01, min(t.x * 2.4, t.y * 1.2)); float tag = nz(p / 3.3 + id * .37).r; alb = mix(alb, mix(vec3(.75, .10, .32), vec3(.06, .42, .45), step(.5, fract(id * .37))), smoothstep(.030, .012, abs(tag - .53)) * .8 * step(.35, big.b)); gloss = .06; }
    else { alb = mix(alb, vec3(.34, .32, .31) * (.75 + .4 * fi.r), gone * .9); hgt = -gone * .006 + fi.r * .001; gloss = .16 * (1. - gone); }
    alb *= 1. - .50 * smoothstep(.50, .80, run * .8 + big.b * .25) * step(A.y, .6); alb = mix(alb, alb * vec3(.34, .36, .28), smoothstep(1.6, 0., q.y) * .6 * step(A.y, .6)); snow = smoothstep(.70, .9, G.y + (sm.r - .5) * .5) * .85; }
#ifdef MALL
  else if (k == 1) { float gl, dent, px = max(fwidth(q.x), fwidth(q.z) * .35); alb = mallTile(q.xz, px, gl, dent); gloss = gl; hgt = dent; snow = smoothstep(.50, .62, sm.r * .35 + big.g * .55 + .16 * smoothstep(13., 20., abs(q.x)) + .12 * smoothstep(5.5, 4.2, abs(q.x))); }
  else if (k == 2) { // a false ceiling: some of it is on the floor by now
    vec2 t = p / vec2(1.2, .6), ce = floor(t), f = fract(t); vec2 e = min(f, 1. - f) * vec2(1.2, .6); float u = mh1(ce + id), bar = smoothstep(.035, .02, min(e.x, e.y)), wet = smoothstep(.50, .66, big.r * .5 + sm.g * .5 + (wide.r - .5) * .5); alb = mix(vec3(.62, .60, .55), vec3(.42, .33, .22), wet * .7) * (.82 + .25 * u); alb *= 1. - .25 * step(.55, fi.b) * near; if (u < .04 + .12 * wet) { alb = vec3(.025, .022, .025) * (1. + sm.r); ao *= .5; } else if (u > .955) { float b = .3 + .7 * step(.4, fract(sin(floor(uTime * 8.) * 9.1 + u * 999.) * 437.)); add = vec3(.75, .92, 1.) * 1.1 * (u > .985 ? b : 1.) * (1. - bar); } alb = mix(alb, vec3(.42, .42, .44), bar); hgt = bar * .004; gloss = .05; }
  else if (k == 4) { float f = fract(p.y / .19); hgt = -smoothstep(.72, .98, f) * .016 - nz(p / 1.9).b * .012; alb *= (.55 + .45 * smoothstep(.02, .3, f)) * (.7 + .45 * sm.r); float rust = smoothstep(.55, .70, run * .6 + sm.g * .5); alb = mix(alb, vec3(.20, .085, .035) * (.6 + .8 * fi.r), rust * .8); vec2 g = (vT.xy - .5) * vT.zw; float tag = nz(g / 3.4 + id * .37).r, tag2 = nz(g / 2.1 + id * .71).g; vec3 ink = .5 + .5 * cos(6.283 * (mh1(vec2(id, 2.)) + vec3(0., .33, .67))); alb = mix(alb, ink * .6, smoothstep(.040, .015, abs(tag - .52)) * step(abs(g.y), 1.1) * .85); alb = mix(alb, ink.brg * .5, smoothstep(.030, .012, abs(tag2 - .50)) * step(abs(g.y + .3), .8) * step(.5, mh1(vec2(id, 8.))) * .85); gloss = .30 * (1. - rust); }
#endif
  else if (k == 6) { float rust = smoothstep(.56, .70, sm.r * .55 + big.g * .42 + fi.b * .08 + (wide.g - .5) * .4); alb = mix(alb * (.75 + .4 * fi.r), mix(vec3(.16, .060, .025), vec3(.30, .13, .05), fi.g), rust); gloss = .75 * (1. - rust); hgt = rust * fi.r * .002; snow = smoothstep(.8, .95, G.y) * smoothstep(.5, .6, sm.g) * .7; }
  else if (k == 7 && id > 899.) { alb *= .92 + .16 * big.r; gloss = .95; } // a gumball (gum.js): a clean one
  else if (k == 7) { float fade = smoothstep(.35, .8, big.r); alb = mix(alb, mix(vec3(dot(alb, vec3(.33))), vec3(.55), .2), .22 * fade); alb *= 1. - .40 * smoothstep(.50, .78, sm.g * .6 + run * .45); alb *= 1. - .25 * step(.985, nz(p * vec2(.3, 7.)).r + .35 * fi.b) ; gloss = .42; snow = smoothstep(.75, .95, G.y) * smoothstep(.42, .60, sm.r * .5 + big.g * .5); }
  else if (k == 8) { alb *= .65 + .6 * nz(vec2(p.x / .5, p.y / 3.)).r; gloss = .03;
#ifdef MALL
    add = alb * mallLight(inMall(vP), -N, .6) * .45;
#else
    add = alb * own * .30;
#endif
  }
  else if (k == 9) { vec4 w = nz(q.xz / 3. + q.y * .2); alb = mix(vec3(.30, .48, .56), vec3(.72, .84, .90), smoothstep(.35, .7, w.r)); gloss = .95; hgt = w.g * .012 + fi.r * .002; float cr = abs(nz(q.xz / 4.7 + q.y * .3).b - .5); alb = mix(alb, vec3(.95), smoothstep(.02, .004, cr) * .8); }
  else if (k == 11) { snow = 1.; }
  else if (k == 12) { alb *= (.72 + .5 * big.r) * (.86 + .28 * sm.g); vec2 t = p / vec2(3.2, 2.4), f = min(fract(t), 1. - fract(t)) * vec2(3.2, 2.4); float j = smoothstep(.03, .012, min(f.x, f.y)) * mid; alb *= 1. - .55 * j; float hole = smoothstep(.07, .05, length((fract(t * 2.) - .5) * vec2(1.6, 1.2))) * mid * step(A.y, .6); alb *= 1. - .6 * hole; alb *= 1. - .45 * smoothstep(.52, .8, run); alb = mix(alb, vec3(.42, .41, .38), smoothstep(.66, .8, run + .12 * sm.g) * .35); gloss = .08 + .3 * smoothstep(.6, .8, big.b); hgt = -j * .004; }
#ifdef MALL
  else if (k == 14) { // the back of it: cladding, the stripes they painted round it, and a few windows with somebody's light left on
    float f = abs(fract(p.x / .9) - .5), y = q.y - 9. - 3. * smoothstep(200., 240., q.z); hgt = smoothstep(.20, .30, f) * .05; alb *= (.72 + .5 * wide.r) * (.75 + .25 * smoothstep(.2, .3, f)); vec3 band = y > 0. && y < 2.1 ? vec3(.58, .13, .28) : y > 2.5 && y < 3.7 ? vec3(.60, .30, .12) : y > 4.1 && y < 4.8 ? vec3(.07, .33, .36) : vec3(-1.); if (band.x > 0.) alb = mix(alb, band * (.8 + .4 * wide.r), .85 - .5 * smoothstep(.5, .7, big.g));
    vec2 t = vec2(p.x / 4., (q.y - 15.4) / 7.), ce = floor(t); t = (fract(t) - .5) * vec2(4., 7.); float u = mh1(ce + 3.), win = step(abs(t.x), 1.25) * step(abs(t.y), .8) * step(0., ce.y) * step(.35, u) * step(q.y, mallTop(vec3(20., 0., q.z)) - 1.5), bar = step(abs(t.x), .05) + step(1.14, abs(t.x)) + step(.70, abs(t.y)); if (win > .5) { alb = mix(vec3(.03, .05, .06), vec3(.24), min(1., bar)); hgt = 0.; gloss = .8; if (u > .86) add = mix(vec3(1., .52, .22), vec3(.30, .80, .85), step(.94, u)) * (1. - min(1., bar)) * mix(.55, 1.3, uNight) * (.5 + .7 * sm.r); }
    float rust = smoothstep(.56, .74, nz(vec2(p.x / 2.9, p.y / 31.)).r * .55 + wide.g * .28 + sm.r * .17 + .10 * smoothstep(8., 0., q.y)) * (1. - win); alb = mix(alb, vec3(.24, .10, .04) * (.6 + .8 * fi.r), rust * .8); gloss = max(gloss * win, .2 * (1. - rust)); snow = smoothstep(.55, .75, G.y + (sm.r - .5) * .4); }
#endif
  else if (k == 17) { // an advertisement, lit from behind or not: somewhere warm
    vec2 u = vT.xy; float z = mh1(vec2(id, 1.)); vec3 a = mix(vec3(1., .42, .30), vec3(.95, .25, .55), z), b = mix(vec3(.20, .12, .55), vec3(.05, .45, .60), fract(z * 7.)); c = mix(a, b, smoothstep(.25, .95, u.y)); vec2 s = (u - vec2(.5, .52)) * vec2(vT.z / vT.w, 1.); float sun = smoothstep(.005, -.005, length(s) - .20) * (1. - step(.55, fract(u.y * 22.)) * step(u.y, .50)); c = mix(c, vec3(1., .85, .45), sun); if (u.y < .36) { float l = .36 - u.y, g = smoothstep(.08, .02, abs(fract(s.x / (l + .05) * .8) - .5) - .42 + .08) ; c = mix(b * .35, a, .5 * step(.8, fract(1.2 / (l + .06))) + .25 * (1. - g)); } float palm = smoothstep(.012, .004, abs(s.x + .20 - .05 * sin(u.y * 3.)) ) * step(u.y, .72) * step(.2, u.y); for (int i = 0; i < 5; i++) { float w = float(i) * .7 - .3; vec2 d = s - vec2(-.20 + .05 * sin(2.16), .20), ax = vec2(cos(w), sin(w)); float l = dot(d, ax), e = abs(dot(d, vec2(-ax.y, ax.x)) + l * l * 1.3); palm = max(palm, step(0., l) * step(l, .17) * smoothstep(.022, .010, e)); } c = mix(c, vec3(.03, .01, .06), palm); c = mix(c, vec3(1., .96, .9), step(.905, u.y) * step(u.y, .945) * step(abs(u.x - .5), .30)); c *= c; c *= .55 + .55 * sm.r; c = mix(c, vec3(.30, .27, .25), smoothstep(.60, .66, sm.g * .5 + big.b * .5)); gl_FragColor = vec4(air(lit(c * .8, N, V, vP, 1., .5, sunlight(vP, G)) + c * vC.a * 1.3, vP), 1.); return; }
  else if (k == 18 || k == 20) { float z = k == 20 ? .46 : .30; if (k == 20 && id > .5) { vec2 d = q.xz / .92, e = abs(fract(d) - .5); float w = fwidth(q.z) / .92; alb = mix(alb, vec3(.34, .055, .075), mix(mod(floor(d.x) + floor(d.y), 2.), .5, smoothstep(.35, 1.1, w)) * .86 * step(abs(q.x), 7.36)); alb = mix(alb, vec3(.80, .46, .06), step(abs(abs(q.x) - 7.82), .18)); } /* a platform, and the line to stand behind */ else if (k == 20) alb = mix(alb, vec3(.030, .115, .10), smoothstep(.22, .17, abs(abs(q.x) - 2.5))); /* the lines they swam along */ vec2 t = p / z, ce = floor(t), f = abs(fract(t) - .5); float u = mh1(ce), px = fwidth(p.y) / z, j = smoothstep(.5 - .03 - px * .5, .5 - .01, max(f.x, f.y)) * (1. - smoothstep(.2, .9, px)); alb *= .82 + .3 * u; alb = mix(alb, vec3(.20, .19, .18), max(j * .7, step(.94, u) * (1. - smoothstep(.3, 1., px)) * .9)); hgt = -j * .003 + (u - .5) * .002; gloss = .7 * (1. - j) * step(u, .94); alb *= 1. - .45 * smoothstep(.5, .8, run * .7 + big.b * .35); snow = k == 20 ? frost : smoothstep(.8, .95, G.y) * smoothstep(.4, .6, sm.r); }
  else if (k == 19) { alb = mix(alb, alb * mix(vec3(.45), vec3(1.5), step(.5, fi.g)), smoothstep(.56, .66, fi.r) * .5 * near); alb *= .8 + .35 * big.r; gloss = .45; snow = smoothstep(.75, .95, G.y) * smoothstep(.40, .58, sm.r * .5 + big.g * .5); }
  if (near > .01 && hgt != 0.) { vec3 sx = dFdx(vP), sy = dFdy(vP), p1 = cross(sy, G), p2 = cross(G, sx); float dt = dot(sx, p1); vec3 gr = sign(dt) * (dFdx(hgt) * p1 + dFdy(hgt) * p2); N = unit(abs(dt) * G - gr * near, G); }
  float sh = sunlight(vP, G); c = k != 11 ? lit(alb, N, V, vP, ao, gloss, sh) : vec3(0.);
  if (snow > 0.) {
#ifdef MALL
    vec3 m = inMall(vP); float in_ = mallIn(m); snow *= k == 11 || in_ < .01 ? 1. : smoothstep(.06, .22, mallAir(m + vec3(0., 1., 0.)).a);
#endif
    if (snow > 0.) c = mix(c, snowLit(unit(G + (vec3(sm.r, 0., sm.g) - vec3(.5, 0., .5)) * .5 + vec3(0., .25, 0.), G), V, vP, ao, sh, uSnowCol * (.78 + .14 * big.r)), snow); }
  c += own * ao * mix(alb + gloss * .10 * pow(1. - facing(N, V), 3.), uSnowCol * .8, snow);
  gl_FragColor = vec4(air(c + add, vP), 1.);
}` });

// Light coming down through the roof, as sheets across the mall, one for each row of panes, leaning the way the sun does. Where there is a coloured pane that is the colour of it
export const shaftMaterial = () => new THREE.ShaderMaterial({ uniforms: U, defines: { MALL: 1 }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: /* glsl */`uniform vec3 uSun; varying vec3 vW; varying vec2 vR; varying float vD; void main() { float high = instanceMatrix[1][0], q = instanceMatrix[1][1], s = position.y * high / max(uSun.y - .25 * uSun.z, .25) * 1.05; vec3 p = vec3(position.x * 11., 0., 0.) + instanceMatrix[3].xyz - uSun * s; vR = vec2(position.x * 11., q); vW = (modelMatrix * vec4(p, 1.)).xyz; vD = s; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragmentShader: /* glsl */`${LIGHT} varying vec3 vW; varying vec2 vR; varying float vD;
void main() { vec3 q = inMall(vW); if (q.y < 0. || abs(q.x) > 21.4) discard; vec2 g = vec2(vR.x / 2.75, vR.y / 2.6666667); vec3 c = paneOf(vR, .16 + vD * .004); float d = distance(vW, cameraPosition), sky = mallAir(q).a, dust = nz_(vec2(q.x + q.z * .6, q.y - uTime * .22) / 9.).r * .75 + nz_(vec2(q.z * .8 - uTime * .1 + q.x, q.y) / 2.7).g * .5;
  float look = .35 + .65 * pow(max(dot(normalize(vW - cameraPosition), normalize(vec3(uSun.x, uSun.y * .3, uSun.z))) * .5 + .5, 0.), 2.); gl_FragColor = vec4(c * uSunCol * mix(.105, .22, uNight) * dust * dust * look * smoothstep(0., .22, sky) * smoothstep(2., 11., d) * smoothstep(118., 60., d) * smoothstep(0., 1.5, q.y) * exp(-vD * .012), 0.); }`.replace('void main() {', 'vec4 nz_(vec2 p) { return texture(uNoise, p); }\nvoid main() {') });
