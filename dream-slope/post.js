// Scene to screen: motion blur from depth, a soft glow, tone and grain.
import * as THREE from './three.module.min.js';
import { fullscreen } from './sky.js';

const V = `varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }`, sh = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: `precision highp float; varying vec2 q; ${f}`, depthTest: false, depthWrite: false });
export class Post {
  constructor(r) {
    this.r = r; const v = x => ({ value: x });
    this.blur = sh({ tex: v(null), dep: v(null), inv: v(new THREE.Matrix4()), prev: v(new THREE.Matrix4()), amt: v(1), seed: v(0) }, `uniform sampler2D tex, dep; uniform mat4 inv, prev; uniform float amt, seed;
      void main() { vec4 c = texture2D(tex, q); float d = texture2D(dep, q).r; if (d < .0402 || amt <= 0.) { gl_FragColor = vec4(c.rgb, 1.); return; } vec4 w = inv * vec4(vec3(q, d) * 2. - 1., 1.); vec4 p = prev * vec4(w.xyz / w.w, 1.); vec2 v = (q - (p.xy / p.w * .5 + .5)) * amt * c.a; float l = length(v); v *= min(1., .05 / max(l, 1e-5)); if (p.w <= 0. || l < .0006) { gl_FragColor = vec4(c.rgb, 1.); return; }
      float j = fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.55) - .5; vec3 s = vec3(0.); float n = 0.; for (int i = 0; i < 10; i++) { vec2 u = q + v * ((float(i) + j + .5) / 10. - .5); float e = texture2D(dep, u).r; float k = step(.0402, e); vec4 t = texture2D(tex, u); k *= .1 + .9 * t.a; s += min(t.rgb, 12.) * k; n += k; } gl_FragColor = vec4(n > 0. ? s / n : c.rgb, 1.); }`);
    this.down = sh({ tex: v(null), px: v(new THREE.Vector2()), cut: v(0) }, `uniform sampler2D tex; uniform vec2 px; uniform float cut; void main() { vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; s += min(texture2D(tex, q + o * px).rgb, 24.); } s += min(texture2D(tex, q).rgb, 24.) * 2.; s /= 6.; if (cut > 0.) { float m = max(s.r, max(s.g, s.b)); s *= max(m - cut, 0.) / max(m, 1e-4); } gl_FragColor = vec4(s, 1.); }`);
    this.up = sh({ tex: v(null), px: v(new THREE.Vector2()) }, `uniform sampler2D tex; uniform vec2 px; void main() { vec3 s = texture2D(tex, q).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; s += texture2D(tex, q + o * px).rgb * 2.; vec2 e = i < 2 ? vec2(o.x, 0.) : vec2(0., o.x); s += texture2D(tex, q + e * px * 2.).rgb; } gl_FragColor = vec4(s / 16., 1.); }`); this.up.blending = THREE.AdditiveBlending;
    this.final = sh({ tex: v(null), glow: v(null), exposure: v(1), white: v(0), seed: v(0), asp: v(1), night: v(0) }, `uniform sampler2D tex, glow; uniform float exposure, white, seed, asp, night;
      vec3 tone(vec3 x) { x *= .92; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main() { vec2 e = q - .5; float r2 = dot(e, e); vec2 k = e * r2 * .010; vec3 c = vec3(texture2D(tex, q - k).r, texture2D(tex, q).g, texture2D(tex, q + k).b); c += texture2D(glow, q).rgb * .11; c *= exposure; c = mix(c, vec3(2.2), white * (.7 + .3 * white)); c = tone(c * .82); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.13); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .16); c *= 1. - r2 * .5 * (1. - white); c += (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.55) - .5) * .016; gl_FragColor = vec4(c, 1.); }`);
  }
  size(w, h, samples) {
    for (const t of this.all || []) { t.depthTexture?.dispose(); t.dispose(); } const mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.scene = mk(w, h, { depthBuffer: true, samples, depthTexture: d }); this.a = mk(w, h); this.chain = [1, 2, 3, 4, 5].map(i => mk(w >> i, h >> i)); this.all = [this.scene, this.a, ...this.chain]; this.w = w; this.h = h;
  }
  render(o) {
    const r = this.r, b = this.blur.uniforms, ac = r.autoClear; r.autoClear = false; b.tex.value = this.scene.texture; b.dep.value = this.scene.depthTexture; b.inv.value.copy(o.inv); b.prev.value.copy(o.prev); b.amt.value = o.blur; b.seed.value = o.seed; fullscreen(r, this.blur, this.a);
    let src = this.a; for (const [i, t] of this.chain.entries()) { const u = this.down.uniforms; u.tex.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.cut.value = i ? 0 : o.cut; fullscreen(r, this.down, t); src = t; }
    for (let i = this.chain.length - 1; i > 0; i--) { const u = this.up.uniforms, s = this.chain[i]; u.tex.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); fullscreen(r, this.up, this.chain[i - 1]); }
    const f = this.final.uniforms; f.tex.value = this.a.texture; f.glow.value = this.chain[0].texture; f.exposure.value = o.exposure; f.white.value = o.white; f.seed.value = o.seed; fullscreen(r, this.final, null); r.autoClear = ac;
  }
}
