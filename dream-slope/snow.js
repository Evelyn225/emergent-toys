// Snow that gives. A map of how far the surface has been pressed down or heaped up, 48 m square, that travels with you. It is
// drawn into, never simulated: each frame adds only what a board did in that frame, so it costs next to nothing. The map
// wraps round like a tape: a place in the world always lands on the same texel, so nothing swims as it moves along, and the
// strip that comes into view is wiped first. A finer piece of ground under you is really bent by it, and the light follows.
import * as THREE from './three.module.min.js';
import { height, centre, halfWidth, lane } from './path.js';
import { U, terrainMaterial } from './shaders.js';

export const SPAN = 48, AHEAD = 13; // the origin of the world moves by whole numbers of these
const N = 1024, HALF = SPAN / 2, Q = .6, B = 64, PX = 15, PZ = 30, NX = 170, NZ = 180, AT = 7; // the base grid, and the patch: how big, how fine, how far ahead its middle is

// kind 0 cuts down (the lower of the two stays), kind 1 heaps up (the higher stays)
const stampMaterial = up => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendEquation: up ? THREE.MaxEquation : THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uNoise: U.uNoise },
  vertexShader: 'attribute vec4 a, b; varying vec4 vA, vB; void main() { vA = a; vB = b; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `precision highp float; uniform sampler2D uNoise; varying vec4 vA, vB; // a: across in metres, half width, depth, heap on the +side; b: heap on the -side, along in metres, end (0 none, 1 rounded nose, 2 a crater), radius
void main() { float n = texture2D(uNoise, vec2(vA.x * .9, vB.y * .8)).r - .5, m = texture2D(uNoise, vec2(vA.x * 2.1 + .3, vB.y * 2.3)).g - .5, d = vB.z > 1.5 ? length(vec2(vA.x, vB.y)) - vA.y : abs(vA.x) - vA.y; d += n * .05 * step(.03, vA.z);
${up ? `  float h = vB.z > 1.5 ? vA.w : vA.x > 0. ? vA.w : vB.x, w = .05 + h * 1.5; if (h < .004 || d < -.10) discard; float u = (d - w * .55) / w; float r = h * exp(-u * u * 1.6) * (.75 + n * .9 + m * .8); if (r < .003) discard; gl_FragColor = vec4(r);`
    : `  float t = clamp(-d / (vB.z > 1.5 ? vA.y : .035 + vA.z * .45), 0., 1.); t = t * t * (3. - 2. * t); if (t <= .004) { if (d > .03) discard; } gl_FragColor = vec4(-vA.z * t * (.94 + .12 * m) + max(d, 0.) * 2. + (1. - t) * .02);`} }` });

export class Snow {
  constructor(renderer, scene) {
    this.r = renderer; const ok = !!(renderer.extensions.get('EXT_color_buffer_half_float') || renderer.extensions.get('EXT_color_buffer_float')); this.ok = ok; this.c = null; this.last = [null, null]; this.jobs = [];
    U.uDeep.value = null; if (!ok) return;
    this.map = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    U.uDeep.value = this.map.texture; this.cam = new THREE.Camera(); const max = 256;
    this.draws = [1, 0].map(up => { const g = new THREE.BufferGeometry(), P = new Float32Array(max * 18), A = new Float32Array(max * 24), C = new Float32Array(max * 24); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('a', new THREE.BufferAttribute(A, 4)); g.setAttribute('b', new THREE.BufferAttribute(C, 4)); const m = new THREE.Mesh(g, stampMaterial(up)), s = new THREE.Scene(); m.frustumCulled = false; s.add(m); return { g, P, A, C, s, n: 0, max }; });
    // the shape of the hill under the patch: height, metres across from the middle of the run, half width of the run
    this.D = new Float32Array(B * B * 4); this.tag = new Float64Array(B * B).fill(NaN); this.base = new THREE.DataTexture(this.D, B, B, THREE.RGBAFormat, THREE.FloatType); this.base.minFilter = this.base.magFilter = THREE.NearestFilter; this.base.needsUpdate = true; U.uBase.value = this.base;
    const g = new THREE.BufferGeometry(), P = new Float32Array((NX + 1) * (NZ + 1) * 3), I = []; for (let j = 0, o = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++, o += 3) { P[o] = (i / NX - .5) * PX; P[o + 2] = (j / NZ - .5) * PZ; if (i < NX && j < NZ) { const q = j * (NX + 1) + i; I.push(q, q + NX + 1, q + 1, q + 1, q + NX + 1, q + NX + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); this.patch = new THREE.Mesh(g, terrainMaterial(true)); this.patch.frustumCulled = false; scene.add(this.patch);
  }
  clear(x0, x1, z0, z1) { // wipe part of the tape, given in whole texels of the world
    const r = this.r, wrap = (a, b, f) => { const w = Math.min(b - a, N); let s = ((a % N) + N) % N; if (w <= 0) return; if (s + w > N) { f(s, N - s); f(0, s + w - N); } else f(s, w); };
    wrap(x0, x1, (x, w) => wrap(z0, z1, (z, h) => { this.map.scissor.set(x, z, w, h); this.map.scissorTest = true; r.setRenderTarget(this.map); r.clear(true, false, false); })); this.map.scissorTest = false;
  }
  // a quad lying on the snow. c is its middle, d the way it runs, [from, to] along and [-out, out] across
  quad(x, t, dx, dt, from, to, out, a, b, turnFrom = null) {
    const uv = (X, T) => [(X - this.cx) / HALF, (-T - this.cz) / HALF], nx = dt, nt = -dx, [px, pt] = turnFrom || [nx, nt];
    const v = [[from, -out, px, pt], [from, out, px, pt], [to, -out, nx, nt], [to, out, nx, nt]].map(([l, s, ax, at]) => ({ p: uv(x + dx * l + ax * s, t + dt * l + at * s), s, l }));
    for (const up of [0, 1]) { const D = this.draws[up]; if (D.n + 6 > D.max * 6) return; for (const i of [0, 1, 2, 1, 3, 2]) { const q = v[i], o = D.n++; D.P[o * 3] = q.p[0]; D.P[o * 3 + 1] = q.p[1]; D.A.set([q.s, a[0], a[1], a[2]], o * 4); D.C.set([a[3], b[1] + q.l, b[2], b[3]], o * 4); } }
  }
  // the board went from where it was to here. w half the width it sweeps, deep how far down, right and left what it heaps up on each side
  sweep(k, x, t, on, w, deep, right, left, nose = .5) {
    if (!this.ok) return; const l = this.last[k]; if (!on || deep < .004) { this.last[k] = null; return; } if (!l) { this.last[k] = { x, t, run: 0 }; return; }
    const dx = x - l.x, dt = t - l.t, q = Math.hypot(dx, dt); if (q < .02) return; if (q > 6) { this.last[k] = { x, t, run: 0 }; return; } this.jobs.push([l.x, l.t, dx / q, dt / q, q, w, deep, right, left, nose, l.n, l.run]); this.last[k] = { x, t, run: (l.run + q) % 1000, n: [dt / q, -dx / q] };
  }
  crater(x, t, r, deep) { if (this.ok) this.jobs.push([x, t, r, deep]); }
  // once a frame. off is where the drawn world's origin is
  update(x, t, off) {
    if (!this.ok) { return; } const r = this.r, tx = SPAN / N, ix = Math.round(x / tx), iz = Math.round((-t - AHEAD) / tx), was = r.getRenderTarget(), c = this.c, col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.setClearColor(0, 0); const H = N / 2;
    if (!c || Math.abs(ix - c[0]) >= N || Math.abs(iz - c[1]) >= N) { this.clear(0, N, 0, N); this.last = [null, null]; } else {
      const [ox, oz] = c; if (ix > ox) this.clear(ox + H, ix + H, 0, N); else if (ix < ox) this.clear(ix - H, ox - H, 0, N); if (iz > oz) this.clear(0, N, oz + H, iz + H); else if (iz < oz) this.clear(0, N, iz - H, oz - H);
    }
    this.c = [ix, iz]; this.cx = ix * tx; this.cz = iz * tx; U.uDeepAt.value.set(this.cx - off.x, this.cz - off.z, 1, 0);
    // the tape is drawn as up to four copies, so that what crosses its join is not cut off
    for (const j of this.jobs) if (j.length === 4) { const [X, T, R, deep] = j; this.quad(X, T, 0, 1, -R * 2.2, R * 2.2, R * 2.2, [R, deep, deep * .7, deep * .7], [0, 0, 2, R]); } else { const [X, T, dx, dt, q, w, deep, ri, le, nose, n0, run] = j; this.quad(X, T, dx, dt, -.01, q + nose, w + .1 + Math.max(ri, le) * 4, [w, deep, ri, le], [0, run, 0, 0], n0); }
    this.jobs.length = 0; if (this.draws[0].n) {
      const auto = r.autoClear; r.autoClear = false; const fx = ((ix % N) + N) % N / N * 2, fz = ((iz % N) + N) % N / N * 2; // where the middle of the window falls on the tape
      for (const D of this.draws) { D.g.setDrawRange(0, D.n); for (const k of ['position', 'a', 'b']) { D.g.attributes[k].clearUpdateRanges(); D.g.attributes[k].addUpdateRange(0, D.n * D.g.attributes[k].itemSize); D.g.attributes[k].needsUpdate = true; } }
      r.setRenderTarget(this.map); const home = [...this.draws.map(D => D.P.slice(0, D.n * 3))], seen = [];
      const span = this.draws[0].P, xs = [], zs = []; for (let i = 0; i < this.draws[0].n; i++) { xs.push(span[i * 3]); zs.push(span[i * 3 + 1]); } const lo = [Math.min(...xs), Math.min(...zs)], hi = [Math.max(...xs), Math.max(...zs)];
      for (const a of [-1, 1, 3]) for (const b of [-1, 1, 3]) { const sx = fx - a, sz = fz - b; if (lo[0] + sx < 1 && hi[0] + sx > -1 && lo[1] + sz < 1 && hi[1] + sz > -1) seen.push([sx, sz]); }
      for (const [sx, sz] of seen) for (const [q, D] of this.draws.entries()) { for (let i = 0; i < D.n; i++) { D.P[i * 3] = home[q][i * 3] + sx; D.P[i * 3 + 1] = home[q][i * 3 + 1] + sz; } D.g.attributes.position.addUpdateRange(0, D.n * 3); D.g.attributes.position.needsUpdate = true; r.render(D.s, this.cam); }
      for (const D of this.draws) D.n = 0; r.autoClear = auto;
    }
    r.setRenderTarget(was); r.setClearColor(col, al);
    // the ground under the patch, a few new points at a time
    const gx = PX / NX, gz = PZ / NZ, mx = Math.round(x / gx / 2) * gx * 2, mz = Math.round((-t - AT) / gz / 2) * gz * 2, i0 = Math.floor((mx - PX / 2) / Q) - 1, i1 = Math.ceil((mx + PX / 2) / Q) + 2, j0 = Math.floor((mz - PZ / 2) / Q) - 1, j1 = Math.ceil((mz + PZ / 2) / Q) + 2; let fresh = false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const o = (((j % B) + B) % B) * B + ((i % B) + B) % B, id = j * 4096 + i; if (this.tag[o] === id) continue; const X = i * Q, T = -j * Q; this.tag[o] = id; this.D[o * 4] = height(X, T); this.D[o * 4 + 1] = X - centre(T); this.D[o * 4 + 2] = halfWidth(T); this.D[o * 4 + 3] = lane(X, T); fresh = true; }
    if (fresh) this.base.needsUpdate = true; this.patch.position.set(mx - off.x, -off.y, mz - off.z); U.uPatch.value.set(mx - off.x, mz - off.z, PX / 2, PZ / 2);
  }
}
