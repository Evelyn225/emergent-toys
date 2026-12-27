// Scene to screen: motion blur from depth, a soft glow, tone and grain.
import * as THREE from './three.module.min.js';
import { fullscreen } from './sky.js';

const V = `varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }`, sh = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: `precision highp float; varying vec2 q; ${f}`, depthTest: false, depthWrite: false });
export class Post {
  constructor(r) {
    this.r = r; const v = x => ({ value: x });
    // corners and undersides: how much of the sky a point can't see, from depth alone
    this.ao = sh({ dep: v(null), proj: v(new THREE.Matrix4()), px: v(new THREE.Vector2()), haze: v(0), seed: v(0) }, `uniform sampler2D dep; uniform mat4 proj; uniform vec2 px; uniform float haze, seed;
      vec3 at(vec2 u) { vec4 p = proj * vec4(vec3(u, texture2D(dep, u).r) * 2. - 1., 1.); return p.xyz / p.w; }
      void main() { float d = texture2D(dep, q).r; if (d < .0402 || d > .99999) { gl_FragColor = vec4(1.); return; } vec3 P = at(q), a = at(q + vec2(px.x, 0.)) - P, b = P - at(q - vec2(px.x, 0.)), c = at(q + vec2(0., px.y)) - P, e = P - at(q - vec2(0., px.y)); vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(e.z) ? c : e));
      float z = -P.z, R = clamp(z * .055, .5, 16.), rs = min(R / z * .62, .16), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + seed * 5.588, vec2(.06711056, .00583715)))), o = 0.; float asp = px.y / px.x;
      for (int i = 0; i < 12; i++) { float k = (float(i) + j) / 12., t = k * 6.2831853 * 3. + j * 6.2831853; vec3 D = at(q + vec2(cos(t) / asp, sin(t)) * rs * (k * .95 + .05)) - P; float l = length(D); o += max(dot(D / max(l, 1e-4), N) - .10, 0.) * smoothstep(1., .2, l / (R * 1.6)); }
      float s = clamp(1. - o / 12. * 2.7, 0., 1.); gl_FragColor = vec4(vec3(mix(1., s, exp(-pow(z * haze, 1.25)))), 1.); }`);
    // each frame is a slightly different sampling of the scene; carry the average along with the surfaces
    this.taa = sh({ tex: v(null), dep: v(null), ao: v(null), old: v(null), inv: v(new THREE.Matrix4()), prev: v(new THREE.Matrix4()), px: v(new THREE.Vector2()), keep: v(.9) }, `uniform sampler2D tex, dep, ao, old; uniform mat4 inv, prev; uniform vec2 px; uniform float keep;
      vec3 sq(vec3 c) { return c / (1. + max(c.r, max(c.g, c.b))); } vec3 un(vec3 c) { return c / max(1. - max(c.r, max(c.g, c.b)), 1e-3); }
      vec3 get(vec2 u) { return sq(texture2D(tex, u).rgb); }
      void main() { vec4 c0 = texture2D(tex, q); float o = 0.; for (int i = 0; i < 4; i++) o += texture2D(ao, q + (vec2(i & 1, i >> 1) * 2. - 1.) * px * 1.0).r; o = o * .25; float ok = c0.a; vec3 c = sq(c0.rgb * mix(1., o, ok)); vec3 m = vec3(0.), m2 = vec3(0.); float best = 1.; vec2 bq = q;
      for (int i = 0; i < 9; i++) { vec2 u = q + (vec2(i % 3, i / 3) - 1.) * px; vec3 k = get(u) * mix(1., o, ok); m += k; m2 += k * k; float d = texture2D(dep, u).r; if (d < best) { best = d; bq = u; } } m /= 9.; vec3 sd = sqrt(max(m2 / 9. - m * m, 0.));
      float d = texture2D(dep, bq).r; vec2 u = q; if (d > .0402 && c0.a > .5) { vec4 w = inv * vec4(vec3(bq, d) * 2. - 1., 1.), p = prev * vec4(w.xyz / w.w, 1.); u = q + (p.xy / p.w * .5 + .5) - bq; }
      if (keep <= 0. || u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) { gl_FragColor = vec4(un(c), c0.a); return; }
      vec2 S = u / px, f1 = floor(S - .5) + .5, f = S - f1, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w12 = w1 + w2, a = (f1 - 1.) * px, b = (f1 + w2 / w12) * px, e = (f1 + 2.) * px;
      vec3 h = sq(texture2D(old, vec2(b.x, a.y)).rgb) * w12.x * w0.y + sq(texture2D(old, vec2(a.x, b.y)).rgb) * w0.x * w12.y + sq(texture2D(old, b).rgb) * w12.x * w12.y + sq(texture2D(old, vec2(e.x, b.y)).rgb) * w3.x * w12.y + sq(texture2D(old, vec2(b.x, e.y)).rgb) * w12.x * w3.y; h /= w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
      vec3 r = h - m, lim = sd * 1.25 + .002; float over = max(max(abs(r.x) / lim.x, abs(r.y) / lim.y), max(abs(r.z) / lim.z, 1.)); h = max(m + r / over, 0.); gl_FragColor = vec4(un(mix(c, h, c0.a > .5 ? keep : keep * .6)), c0.a); }`);
    this.frame = 0; this.blur = sh({ tex: v(null), dep: v(null), inv: v(new THREE.Matrix4()), prev: v(new THREE.Matrix4()), amt: v(1), seed: v(0) }, `uniform sampler2D tex, dep; uniform mat4 inv, prev; uniform float amt, seed;
      void main() { vec4 c = texture2D(tex, q); float d = texture2D(dep, q).r; vec2 one = 1.5 / vec2(textureSize(dep, 0)); float nh = min(min(texture2D(dep, q + vec2(one.x, 0.)).r, texture2D(dep, q - vec2(one.x, 0.)).r), min(texture2D(dep, q + vec2(0., one.y)).r, texture2D(dep, q - vec2(0., one.y)).r)); if (min(d, nh) < .0402 || amt <= 0.) { gl_FragColor = vec4(c.rgb, 1.); return; } vec4 w = inv * vec4(vec3(q, d) * 2. - 1., 1.); vec4 p = prev * vec4(w.xyz / w.w, 1.); vec2 v = (q - (p.xy / p.w * .5 + .5)) * amt * c.a; float l = length(v); v *= min(1., .05 / max(l, 1e-5)); if (p.w <= 0. || l < .0006) { gl_FragColor = vec4(c.rgb, 1.); return; }
      float j = fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.55) - .5; vec3 s = vec3(0.); float n = 0.; for (int i = 0; i < 10; i++) { vec2 u = q + v * ((float(i) + j + .5) / 10. - .5); float e = texture2D(dep, u).r; float k = step(.0402, e); vec4 t = texture2D(tex, u); k *= .1 + .9 * t.a; s += min(t.rgb, 12.) * k; n += k; } gl_FragColor = vec4(n > 0. ? s / n : c.rgb, 1.); }`);
    this.down = sh({ tex: v(null), px: v(new THREE.Vector2()), cut: v(0) }, `uniform sampler2D tex; uniform vec2 px; uniform float cut; void main() { vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; s += min(texture2D(tex, q + o * px).rgb, 24.); } s += min(texture2D(tex, q).rgb, 24.) * 2.; s /= 6.; if (cut > 0.) { float m = max(s.r, max(s.g, s.b)); s *= max(m - cut, 0.) / max(m, 1e-4); } gl_FragColor = vec4(s, 1.); }`);
    this.up = sh({ tex: v(null), px: v(new THREE.Vector2()) }, `uniform sampler2D tex; uniform vec2 px; void main() { vec3 s = texture2D(tex, q).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; s += texture2D(tex, q + o * px).rgb * 2.; vec2 e = i < 2 ? vec2(o.x, 0.) : vec2(0., o.x); s += texture2D(tex, q + e * px * 2.).rgb; } gl_FragColor = vec4(s / 16., 1.); }`); this.up.blending = THREE.AdditiveBlending;
    this.final = sh({ tex: v(null), glow: v(null), exposure: v(1), white: v(0), seed: v(0), asp: v(1), night: v(0) }, `uniform sampler2D tex, glow; uniform float exposure, white, seed, asp, night;
      vec3 tone(vec3 x) { x *= .92; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main() { vec2 e = q - .5; float r2 = dot(e, e); vec2 k = e * r2 * .010; vec3 c = vec3(texture2D(tex, q - k).r, texture2D(tex, q).g, texture2D(tex, q + k).b); c += texture2D(glow, q).rgb * .11; c *= exposure; c = mix(c, vec3(2.2), white * (.7 + .3 * white)); c = tone(c * .82); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.13); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .16); c *= 1. - r2 * .5 * (1. - white); c += (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.55) - .5) * .016; gl_FragColor = vec4(c, 1.); }`);
  }
  size(w, h, samples) {
    for (const t of this.all || []) { t.depthTexture?.dispose(); t.dispose(); } const mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.scene = mk(w, h, { depthBuffer: true, samples, depthTexture: d }); this.a = mk(w, h); this.occ = mk(w, h, { type: THREE.UnsignedByteType }); this.hist = [mk(w, h), mk(w, h)]; this.chain = [1, 2, 3, 4, 5].map(i => mk(w >> i, h >> i)); this.all = [this.scene, this.a, this.occ, ...this.hist, ...this.chain]; this.w = w; this.h = h;
  }
  render(o) {
    const r = this.r, b = this.blur.uniforms, ac = r.autoClear; r.autoClear = false; const px = [1 / this.w, 1 / this.h], A = this.ao.uniforms, H = this.taa.uniforms; A.dep.value = this.scene.depthTexture; A.proj.value.copy(o.proj); A.px.value.set(...px); A.haze.value = o.haze; A.seed.value = this.frame; fullscreen(r, this.ao, this.occ);
    this.hist.reverse(); H.tex.value = this.scene.texture; H.dep.value = this.scene.depthTexture; H.ao.value = this.occ.texture; H.old.value = this.hist[1].texture; H.inv.value.copy(o.inv); H.prev.value.copy(o.prev); H.px.value.set(...px); H.keep.value = o.fresh ? 0 : .9; fullscreen(r, this.taa, this.hist[0]);
    b.tex.value = this.hist[0].texture; b.dep.value = this.scene.depthTexture; b.inv.value.copy(o.inv); b.prev.value.copy(o.prev); b.amt.value = o.blur; b.seed.value = o.seed; fullscreen(r, this.blur, this.a);
    let src = this.a; for (const [i, t] of this.chain.entries()) { const u = this.down.uniforms; u.tex.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.cut.value = i ? 0 : o.cut; fullscreen(r, this.down, t); src = t; }
    for (let i = this.chain.length - 1; i > 0; i--) { const u = this.up.uniforms, s = this.chain[i]; u.tex.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); fullscreen(r, this.up, this.chain[i - 1]); }
    const f = this.final.uniforms; f.tex.value = this.a.texture; f.glow.value = this.chain[0].texture; f.exposure.value = o.exposure; f.white.value = o.white; f.seed.value = o.seed; fullscreen(r, this.final, null); r.autoClear = ac;
  }
}
