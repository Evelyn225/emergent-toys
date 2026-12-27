'use strict';
// House Edge: the camera, the shaders, the card art and everything that is drawn with WebGL. Shares its names with house-edge.html.
const H = HouseEdge, $ = id => document.getElementById(id), stage = $('stage'), canvas = $('gl'), over = $('over-canvas'), o2 = over.getContext('2d');
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
const calm = matchMedia('(prefers-reduced-motion: reduce)'), rand = (a, b) => a + Math.random() * (b - a), clamp = (n, a, b) => Math.max(a, Math.min(b, n)), mix = (a, b, k) => a + (b - a) * k;
const COLOR = ['#e8574a', '#ff9a2e', '#5cc9f5', '#f7e04b', '#58cf7c', '#ff7fc4', '#9a6bff', '#9fb0bd', '#35c9b5', '#d9a860', '#c4704f', '#b4e2ee', '#e0602c', '#e6dfcf', '#9ccc2f', '#c3b2f0', '#ff6b81', '#ffc93c', '#a9c9de', '#9aa873'], BACK = 24, PACK = 25, CHARM = 26, HEART = 46;   // where things are on the sheet of art, seven to a row
let W = 1, HH = 1, g = null, mode = 'pack', slow = 0, shake = 0, combo = 0, comboAt = -9, now = 0, thrown = 0;

// ---------- small maths
const qx = a => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)], qy = a => [0, Math.sin(a / 2), 0, Math.cos(a / 2)], qz = a => [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const cam = { eye: [0, 9, 13], pitch: 0.5, f: 1, m: null };
function look() {                          // the camera only ever pitches, so this is short
    const tall = HH > W, fov = tall ? 0.87 : 0.72; cam.eye = tall ? [0, 9.5, 13] : [0, 6.6, 10.4]; cam.pitch = tall ? 0.485 : 0.44; cam.f = 1 / Math.tan(fov / 2);
    const c = Math.cos(cam.pitch), s = Math.sin(cam.pitch), a = cam.f * HH / W, f = cam.f, n = 0.5, z = 90, A = (z + n) / (n - z), B = 2 * z * n / (n - z), [ex, ey, ez] = cam.eye;
    const jx = shake * rand(-1, 1) * 0.12, jy = shake * rand(-1, 1) * 0.12, X = -ex + jx, Y = -(c * ey - s * ez) + jy, Z = -(s * ey + c * ez);
    cam.m = [a, 0, 0, 0, 0, f * c, A * s, -s, 0, -f * s, A * c, -c, a * X, f * Y, A * Z + B, -Z];
}
function toScreen(p) { const m = cam.m, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w) + 1) / 2 * W, (1 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) / 2 * HH, HH * cam.f / 2 / w]; }
function ray(x, y) { const u = (x / W * 2 - 1) * W / HH / cam.f, v = (1 - y / HH * 2) / cam.f, c = Math.cos(cam.pitch), s = Math.sin(cam.pitch); return [u, v * c - s, -v * s - c]; }
function ground(x, y) { const d = ray(x, y); if (d[1] > -0.12) d[1] = -0.12; const t = -cam.eye[1] / d[1]; return [clamp(d[0] * t, -g.wide * 1.5, g.wide * 1.5), 0, Math.max(H.FAR, cam.eye[2] + d[2] * t)]; }

// ---------- drawing: one shader for dice and chips, one for cards, one for the table and shadows
const ROT = 'vec3 rot(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }\n';
const LIGHT = 'vec3 lit(vec3 c, vec3 n, vec3 v, float gloss){ vec3 l = normalize(vec3(-0.35, 1.0, 0.55)); float d = max(dot(n, l), 0.0); float s = pow(max(dot(n, normalize(l + v)), 0.0), 60.0); return c * (0.36 + 0.72 * d) + vec3(1.0, 0.93, 0.8) * s * gloss; }\nfloat far(float z){ return smoothstep(-34.0, -13.0, z); }\n';
const SRC = {
    solid: [ROT + `in vec3 at; in vec3 nor; in vec4 ps; in vec4 q; in vec4 col; in vec4 ex; uniform mat4 m; out vec3 L, N, P; out vec4 C, X;
        void main(){ L = at; N = rot(q, nor); P = ps.xyz + rot(q, at * ps.w); C = col; X = ex; gl_Position = m * vec4(P, 1.0); }`,
    LIGHT + `in vec3 L, N, P; in vec4 C, X; uniform vec3 eye; out vec4 o;
        float dot2(vec2 p, vec2 c, float r){ float d = length(p - c), w = fwidth(d) + 0.001; return 1.0 - smoothstep(r - w, r + w, d); }
        void main(){ vec3 a = abs(L), c = C.rgb, ink = X.w > 0.5 ? vec3(1.0, 0.78, 0.25) : vec3(0.09, 0.05, 0.07); float k = 0.0;
            if (C.a < 0.5) { vec2 p; float n;
                if (a.y > a.x && a.y > a.z) { p = L.xz; n = L.y > 0.0 ? 1.0 : 6.0; } else if (a.z > a.x) { p = L.xy; n = L.z > 0.0 ? 2.0 : 5.0; } else { p = L.zy; n = L.x > 0.0 ? 3.0 : 4.0; }
                if (n == 2.0 && X.z > 0.5) {      // awake: the two is a pair of eyes
                    k = max(dot2(p, vec2(-0.36, 0.05), 0.23), dot2(p, vec2(0.36, 0.05), 0.23)); k *= step(p.y, 0.02 + abs(p.x) * 0.52);
                    float s = max(dot2(p, vec2(-0.30, 0.06), 0.06), dot2(p, vec2(0.42, 0.06), 0.06)); k = max(k - s, dot2(vec2(p.x * 0.3, p.y + 0.5), vec2(0.0), 0.075));
                } else {
                    if (mod(n, 2.0) == 1.0) k = dot2(p, vec2(0.0), 0.19);
                    if (n > 1.0) k = max(k, max(dot2(p, vec2(-0.5, 0.5), 0.17), dot2(p, vec2(0.5, -0.5), 0.17)));
                    if (n > 3.0) k = max(k, max(dot2(p, vec2(0.5, 0.5), 0.17), dot2(p, vec2(-0.5, -0.5), 0.17)));
                    if (n > 5.0) k = max(k, max(dot2(p, vec2(-0.5, 0.0), 0.17), dot2(p, vec2(0.5, 0.0), 0.17)));
                }
            } else { float t = atan(L.y, L.x) / 6.2832 * 8.0, r = length(L.xy); float edge = step(0.72, r) * step(fract(t), 0.42); c = mix(c, vec3(1.0, 0.96, 0.86), edge); c = mix(c, vec3(1.0, 0.96, 0.86), step(abs(r - 0.6), 0.03)); }
            c = mix(c, ink, clamp(k, 0.0, 1.0)); vec3 v = normalize(eye - P), n = normalize(N); if (C.a > 0.1 && C.a < 0.5) c *= 0.72 + 0.55 * pow(0.5 + 0.5 * sin(n.y * 5.0 + n.x * 4.0 + P.x * 1.5 + P.z), 2.0); vec3 r = lit(c, n, v, C.a > 0.1 && C.a < 0.5 ? 1.0 : 0.55);
            float rim = pow(1.0 - max(dot(n, v), 0.0), 2.5);
            r = mix(r, vec3(0.45, 0.85, 1.0) * (0.55 + 0.5 * rim) + r * 0.35 + rim * 0.5, max(X.y, 0.0) * 0.8); r = mix(r, r * vec3(0.55, 0.95, 0.25) + vec3(0.04, 0.16, 0.0), max(-X.y, 0.0)); r += rim * vec3(0.2, 0.32, 0.3);
            r = mix(r, vec3(1.0), X.x * 0.85); r = mix(vec3(0.02, 0.05, 0.045), r, far(P.z)); o = vec4(r, 1.0); }`],
    card: [ROT + `in vec2 at; uniform mat4 m; uniform vec3 pos, eye; uniform vec4 q, crop; uniform vec2 size; out vec2 uv; out vec3 V, N, P;
        void main(){ vec2 t = mix(crop.xy, crop.zw, at); uv = t; vec3 l = vec3((t.x - 0.5) * size.x, (0.5 - t.y) * size.y, 0.0); P = pos + rot(q, l); N = rot(q, vec3(0, 0, 1)); V = rot(vec4(-q.xyz, q.w), normalize(eye - P)); gl_Position = m * vec4(P, 1.0); }`,
    LIGHT + `in vec2 uv; in vec3 V, N, P; uniform sampler2D art; uniform float cell, back, finish, time, glow, alpha, ui; out vec4 o;
        vec3 hue(float t){ return 0.5 + 0.5 * cos(6.2832 * (t + vec3(0.0, 0.33, 0.67))); }
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
        void main(){ vec2 t = uv; float id = cell; bool front = V.z > 0.0; if (!front) { id = back; t.x = 1.0 - t.x; }
            vec2 b = abs(t - 0.5) * vec2(0.72, 1.0), e = b - vec2(0.36, 0.5) + 0.045; if (length(max(e, 0.0)) > 0.045) discard;
            vec4 a = texture(art, (vec2(mod(id, 7.0), floor(id / 7.0)) + clamp(t, 0.004, 0.996)) / vec2(7.0, 8.0)); if (a.a < 0.5) discard; vec3 c = a.rgb; float lum = dot(c, vec3(0.3, 0.6, 0.1)); vec2 s = V.xy; float ink = mix(0.12, 1.0, smoothstep(0.1, 0.45, lum)), band = max(step(t.y, 0.158), step(0.823, t.y));
            if (front && finish > 0.5) { float d = t.x * 0.9 + t.y * 1.3;
                if (finish < 1.5) { float w = d * 1.5 + s.x * 2.4 + s.y * 1.6; vec3 f = hue(w); float g = pow(0.5 + 0.5 * sin(w * 6.0), 3.0); c = mix(c, c * 0.65 + f * 0.6 * ink, 0.5) + g * 0.22 * ink; }
                else if (finish < 2.5) { vec2 p = t * vec2(9.0, 12.5); vec2 i = floor(p); vec2 fr = fract(p); float tri = step(fr.x, fr.y); float r = h2(i + tri * 17.0); float g = pow(0.5 + 0.5 * sin(r * 40.0 + s.x * 9.0 + s.y * 7.0 + time * 0.7), 4.0); c = c * 0.72 + hue(r + s.x + s.y * 0.7) * (0.16 + g * 0.8) * ink; }
                else if (finish < 3.5) { float w = sin(d * 5.0 + s.x * 7.0 + s.y * 5.0); vec3 au = mix(vec3(0.45, 0.24, 0.04), vec3(1.0, 0.86, 0.42), clamp(lum * 1.15 + w * 0.18, 0.0, 1.0)); c = au + pow(max(w, 0.0), 14.0) * vec3(1.0, 0.9, 0.6) * mix(0.8, 0.12, band); }
                else { vec2 p = t - 0.5; float an = atan(p.y * 1.39, p.x), r = length(p); float w = an * 0.955 + r * 2.0 + s.x * 2.0 - s.y * 2.0 + time * 0.12; vec3 f = hue(w); float ra = pow(0.5 + 0.5 * sin(an * 14.0 + s.x * 12.0), 5.0); c = mix(vec3(0.05, 0.03, 0.1), f, mix(0.08, 0.35 + lum * 0.75, smoothstep(0.1, 0.4, lum))) + ra * 0.45 * f * ink; float st = step(0.986, h2(floor(t * vec2(50.0, 70.0)))); c = mix(c, a.rgb * (0.62 + 0.5 * f), band); c += st * pow(0.5 + 0.5 * sin(time * 4.0 + h2(floor(t * vec2(50.0, 70.0)) + 3.0) * 60.0), 3.0); }
            }
            vec3 n = front ? N : -N; if (ui < 0.5) { c = lit(c, n, V, 0.0) * 1.15; c = mix(vec3(0.02, 0.05, 0.045), c, far(P.z)); } else c *= 0.82 + 0.2 * abs(V.z); c += pow(max(0.0, 1.0 - abs(d2(t, s))), 12.0) * 0.12; c += glow; o = vec4(c, 1.0) * alpha; }`.replace('void main()', 'float d2(vec2 t, vec2 s){ return (t.x + t.y - 1.0) * 1.4 + s.x * 2.2 - s.y * 1.4; }\n                void main()')],
    flat: [`in vec2 at; in vec4 box; in vec4 tone; uniform mat4 m; out vec2 u; out vec3 P; out vec4 T; void main(){ u = at * 2.0 - 1.0; T = tone; P = vec3(box.x + u.x * box.z, tone.w, box.y + u.y * box.w); gl_Position = m * vec4(P, 1.0); }`,
    `in vec2 u; in vec3 P; in vec4 T; uniform sampler2D art; uniform float table, wide; out vec4 o; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
        void main(){ if (table < 0.5) { float d = length(u); o = vec4(0.0, 0.0, 0.0, T.x * smoothstep(1.0, 0.15, d)); return; }
            float k = smoothstep(-34.0, -13.0, P.z), edge = abs(P.x) - wide; vec3 bg = vec3(0.02, 0.05, 0.045);
            if (edge > 0.55 || P.z < -24.0 || P.z > 7.0) discard;
            vec3 c; if (edge > 0.0) { float r = edge / 0.55; c = mix(vec3(0.42, 0.18, 0.09), vec3(0.16, 0.06, 0.03), abs(r - 0.35) * 1.4); c += pow(1.0 - abs(r - 0.35), 10.0) * 0.22; }
            else { float n = h(floor(P.xz * 46.0)); vec3 felt = vec3(0.035, 0.30, 0.225) * (0.88 + 0.2 * n); vec4 a = texture(art, vec2(P.x / wide * 0.5 + 0.5, (P.z + 24.0) / 30.0)); felt = mix(felt, vec3(0.93, 0.72, 0.32), a.a * 0.62); float pool = exp(-dot(P.xz - vec2(0.0, -4.0), P.xz - vec2(0.0, -4.0)) * vec2(0.012, 0.012).x); c = felt * (0.42 + 0.95 * pool); c *= 0.55 + 0.45 * smoothstep(0.0, -0.5, edge);
                float line = smoothstep(0.05, 0.02, abs(P.z - 3.1)); c = mix(c, vec3(0.95, 0.25, 0.2), line * 0.8); }
            o = vec4(mix(bg, c, k), 1.0); }`]
};
let prog = {}, solids = {}, flatVao, flatBuf, cardVao, artTex, feltTex;
function program(name) {
    const p = gl.createProgram();
    SRC[name].forEach((src, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
    gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
    return { p, u, a: k => gl.getAttribLocation(p, k) };
}
function solidMesh(points, tris) {
    const vao = gl.createVertexArray(), P = prog.solid; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    for (const [k, o] of [['at', 0], ['nor', 12]]) { const a = P.a(k); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 24, o); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tris), gl.STATIC_DRAW);
    const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    ['ps', 'q', 'col', 'ex'].forEach((k, i) => { const a = P.a(k); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(a, 1); });
    return { vao, inst, n: tris.length };
}
function cube() {
    const pts = [], tri = [], N = 8, R = 0.24;
    for (let f = 0; f < 6; f++) { const ax = f >> 1, sg = f & 1 ? 1 : -1, base = pts.length / 6;
        for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const v = [0, 0, 0]; v[ax] = sg; v[(ax + 1) % 3] = Math.sin((i / N * 2 - 1) * Math.PI / 2) * sg; v[(ax + 2) % 3] = Math.sin((j / N * 2 - 1) * Math.PI / 2); const c = v.map(n => clamp(n, R - 1, 1 - R)), d = v.map((n, k) => n - c[k]), l = Math.hypot(...d) || 1; pts.push(...c.map((n, k) => n + d[k] / l * R), ...d.map(n => n / l)); }
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = base + i * (N + 1) + j; tri.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } }
    return [pts, tri];
}
function disc() {
    const pts = [], tri = [], S = 28, prof = [[0, 0.2, 0, 1], [0.9, 0.2, 0, 1], [0.98, 0.15, 0.7, 0.7], [1, 0, 1, 0], [0.98, -0.15, 0.7, -0.7], [0.9, -0.2, 0, -1], [0, -0.2, 0, -1]], M = prof.length;
    for (let i = 0; i <= S; i++) { const a = i / S * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (const [r, z, nr, nz] of prof) pts.push(c * r, s * r, z, c * nr, s * nr, nz); }
    for (let i = 0; i < S; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j; tri.push(a, a + 1, a + M, a + 1, a + M + 1, a + M); }
    return [pts, tri];
}
function texture(source) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; }

// ---------- the cards themselves, drawn once into a sheet: eight kinds, then the back, then the pack
const CW = 300, CH = 417, ICON = [
    (c) => { for (let i = 0; i < 3; i++) { c.save(); c.translate(0, i * 46 - 46); c.rotate(-0.42); c.beginPath(); c.moveTo(-105, 0); c.quadraticCurveTo(0, -30, 108, 0); c.quadraticCurveTo(0, -7, -105, 0); c.fill(); c.restore(); } },
    (c) => { c.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r = i % 2 ? 48 : i % 4 ? 82 : 112; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(0, 0, 26, 0, 7); c.fill(); },
    (c) => { c.lineWidth = 13; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -104); c.moveTo(-28, -88); c.lineTo(0, -62); c.lineTo(28, -88); c.moveTo(-20, -52); c.lineTo(0, -34); c.lineTo(20, -52); c.stroke(); c.restore(); } },
    (c) => { c.beginPath(); for (const [x, y] of [[26, -112], [-66, 14], [-10, 14], [-30, 112], [68, -26], [10, -26]]) c.lineTo(x, y); c.fill(); },
    (c) => { for (const i of [-1, 1, 0]) { c.save(); c.translate(i * 46, Math.abs(i) * 18); c.rotate(i * 0.36); c.lineWidth = 14; c.beginPath(); c.roundRect(-36, -84, 72, 150, 10); c.globalCompositeOperation = 'destination-out'; c.fill(); c.stroke(); c.globalCompositeOperation = 'source-over'; c.lineWidth = 7; c.fill(); c.restore(); } },
    (c) => { c.lineWidth = 24; c.beginPath(); c.arc(0, 0, 74, -0.5, Math.PI * 1.5); c.stroke(); c.beginPath(); c.moveTo(-8, -118); c.lineTo(56, -74); c.lineTo(-8, -30); c.fill(); },
    (c) => { c.lineCap = 'round'; for (let k = 0; k < 3; k++) { c.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, a = k * 2.094 + t * 4.4, r = 14 + t * 98; c.lineWidth = 16; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); } c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); },
    (c) => { c.beginPath(); for (const [x, y] of [[-112, -58], [104, -58], [104, -14], [44, 2], [32, 42], [74, 66], [74, 94], [-74, 94], [-74, 66], [-32, 42], [-44, 2], [-96, -20]]) c.lineTo(x, y); c.fill(); },
    (c) => { c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); for (const [x, y] of [[-92, 104], [70, 58], [-74, -4], [66, -62]]) c.lineTo(x, y); c.stroke(); c.beginPath(); for (const [x, y] of [[10, -106], [104, -84], [40, -14]]) c.lineTo(x, y); c.fill(); },
    (c) => { c.beginPath(); c.arc(-16, 28, 74, 0, 7); c.fill(); c.save(); c.translate(38, -34); c.rotate(0.75); c.fillRect(-22, -26, 44, 34); c.restore(); c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(46, -46); c.quadraticCurveTo(62, -96, 90, -78); c.stroke(); for (let i = 0; i < 8; i++) { c.save(); c.translate(98, -80); c.rotate(i * Math.PI / 4); c.fillRect(-3, 10, 6, 17); c.restore(); } },
    (c) => { for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) { const l = Math.max(-104, -104 + x * 72 + y % 2 * 36), r = Math.min(104, -104 + (x + 1) * 72 + y % 2 * 36 - 8); if (r > l + 8) c.fillRect(l, -92 + y * 47, r - l, 39); } },
    (c) => { c.lineWidth = 17; c.lineCap = 'round'; for (const [y, l, r, k] of [[-34, -104, 38, -1], [6, -84, 74, -1], [46, -104, 10, 1]]) { c.beginPath(); c.moveTo(l, y); c.lineTo(r, y); c.arc(r, y + k * 28, 28, -k * Math.PI / 2, k * Math.PI * 0.8, k < 0); c.stroke(); } },
    (c) => { c.beginPath(); c.arc(-34, 40, 60, 0, 7); c.fill(); for (const [a, b, l] of [[-86, -8, 0], [-52, -22, 1], [-8, 0, 2]]) { c.beginPath(); c.moveTo(a, b + 6); c.lineTo(66 + l * 18, -112 + l * 34); c.lineTo(a + 42, b + 22); c.fill(); } c.globalCompositeOperation = 'destination-out'; for (const [x, y, r] of [[-52, 26, 14], [-18, 58, 18], [-10, 20, 8]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } },
    (c) => { c.save(); c.rotate(-0.16); c.beginPath(); c.roundRect(-84, -84, 168, 168, 30); c.fill(); c.globalCompositeOperation = 'destination-out'; for (const x of [-42, 42]) for (const y of [-48, 0, 48]) { c.beginPath(); c.arc(x, y, 17, 0, 7); c.fill(); } c.restore(); },
    (c) => { c.beginPath(); c.arc(0, -18, 74, 0, 7); c.fill(); c.beginPath(); c.roundRect(-40, 30, 80, 66, 12); c.fill(); c.globalCompositeOperation = 'destination-out'; for (const x of [-30, 30]) { c.beginPath(); c.arc(x, -14, 21, 0, 7); c.fill(); } c.beginPath(); c.moveTo(0, 14); c.lineTo(-11, 36); c.lineTo(11, 36); c.fill(); for (const x of [-17, 0, 17]) c.fillRect(x - 3, 58, 6, 38); },
    (c) => { c.lineWidth = 15; c.beginPath(); c.ellipse(0, -26, 62, 82, 0, 0, 7); c.stroke(); c.fillRect(-11, 56, 22, 58); c.beginPath(); c.roundRect(-34, 98, 68, 18, 8); c.fill(); c.lineCap = 'round'; c.lineWidth = 11; c.beginPath(); c.moveTo(-28, -18); c.lineTo(14, -72); c.moveTo(-8, 8); c.lineTo(32, -44); c.stroke(); },
    (c) => { c.beginPath(); c.moveTo(-58, 44); c.quadraticCurveTo(-70, -20, -104, -22); c.quadraticCurveTo(-70, -72, -30, -18); c.quadraticCurveTo(-26, -76, 0, -96); c.quadraticCurveTo(26, -76, 30, -18); c.quadraticCurveTo(70, -72, 104, -22); c.quadraticCurveTo(70, -20, 58, 44); c.fill(); c.beginPath(); c.roundRect(-64, 56, 128, 24, 10); c.fill(); for (const [x, y] of [[-104, -10], [0, -102], [104, -10]]) { c.beginPath(); c.arc(x, y, 15, 0, 7); c.fill(); } },
    (c) => { c.font = '190px House, Georgia'; c.textAlign = 'center'; c.fillText('7', 0, 66); c.lineWidth = 9; c.lineCap = 'round'; for (const s of [-1, 1]) for (const a of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(s * Math.cos(a) * 74, Math.sin(a) * 74); c.lineTo(s * Math.cos(a) * 106, Math.sin(a) * 106); c.stroke(); } },
    (c) => { c.beginPath(); c.arc(0, -22, 68, Math.PI, 0); c.lineTo(68, 88); for (let i = 0; i < 4; i++) { const x = 68 - i * 34; c.quadraticCurveTo(x - 8.5, 60, x - 17, 60); c.quadraticCurveTo(x - 25.5, 60, x - 34, 88); } c.closePath(); c.fill(); c.globalCompositeOperation = 'destination-out'; for (const x of [-26, 26]) { c.beginPath(); c.ellipse(x, -24, 13, 19, 0, 0, 7); c.fill(); } c.beginPath(); c.ellipse(0, 18, 11, 14, 0, 0, 7); c.fill(); },
    (c) => { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-100, s * 14); c.quadraticCurveTo(0, s * 140, 100, s * 14); for (let i = 0; i < 6; i++) { const x = 100 - i * 33.3; c.lineTo(x - 16.6, s * (i % 5 ? 52 : 34) - s * 40); c.lineTo(x - 33.3, s * (i > 0 && i < 4 ? 56 : 30)); } c.closePath(); c.fill(); } for (const x of [-104, 104]) { c.beginPath(); c.arc(x, 0, 15, 0, 7); c.fill(); } }];
let artSheet = null, dim = 0;
function drawArt() {
    const sheet = document.createElement('canvas'); sheet.width = CW * 7; sheet.height = CH * 8; const c = sheet.getContext('2d');
    const cell = (i, f) => { c.save(); c.translate(i % 7 * CW, Math.floor(i / 7) * CH); c.beginPath(); c.rect(0, 0, CW, CH); c.clip(); f(); c.restore(); };
    const rays = (x, y, n, tone) => { c.fillStyle = tone; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 400, y + Math.sin(a) * 400); c.lineTo(x + Math.cos(a + Math.PI / n) * 400, y + Math.sin(a + Math.PI / n) * 400); c.fill(); } };
    H.KINDS.forEach((k, i) => cell(i, () => {
        c.fillStyle = '#fbf1dc'; c.fillRect(0, 0, CW, CH); c.save(); c.beginPath(); c.roundRect(16, 70, CW - 32, 268, 14); c.clip(); c.fillStyle = COLOR[i]; c.fillRect(0, 0, CW, CH); rays(150, 204, 14, '#ffffff2e');
        const ic = document.createElement('canvas'); ic.width = ic.height = 260; const d = ic.getContext('2d'); d.translate(130, 130); d.fillStyle = d.strokeStyle = '#1d1220'; d.lineJoin = 'round'; ICON[i](d);
        c.globalAlpha = 0.3; c.drawImage(ic, 28, 84); c.globalAlpha = 1; c.drawImage(ic, 20, 74); c.restore();
        c.fillStyle = '#1d1220'; c.textAlign = 'center'; c.font = '56px House, Georgia'; c.fillText(k.name[0] + k.name.slice(1).toLowerCase(), 150, 56); c.font = '37px House, Georgia'; c.fillText(k.tag[0] + k.tag.slice(1).toLowerCase(), 150, 384);
    }));
    cell(BACK, () => { c.fillStyle = '#fbf1dc'; c.fillRect(0, 0, CW, CH); c.fillStyle = '#8c1f2f'; c.beginPath(); c.roundRect(14, 14, CW - 28, CH - 28, 14); c.fill(); c.strokeStyle = '#e9b949'; c.lineWidth = 2; for (let i = -12; i < 24; i++) { c.beginPath(); c.save(); c.beginPath(); c.roundRect(24, 24, CW - 48, CH - 48, 8); c.clip(); c.beginPath(); c.moveTo(i * 26, 0); c.lineTo(i * 26 + CH, CH); c.moveTo(i * 26, 0); c.lineTo(i * 26 - CH, CH); c.stroke(); c.restore(); } c.fillStyle = '#8c1f2f'; c.beginPath(); c.arc(150, 208, 62, 0, 7); c.fill(); c.lineWidth = 5; c.stroke(); c.fillStyle = '#e9b949'; c.font = '76px House, Georgia'; c.textAlign = 'center'; c.fillText('H', 150, 234); });
    cell(PACK, () => { const f = c.createLinearGradient(0, 0, CW, CH); [['0', '#3a1465'], ['0.35', '#c2255c'], ['0.7', '#f08c2e'], ['1', '#5b1a8b']].forEach(([a, b]) => f.addColorStop(+a, b)); c.fillStyle = f; c.fillRect(0, 0, CW, CH); rays(150, 220, 18, '#ffffff18'); c.fillStyle = '#ffffff2b'; for (let x = 0; x < CW; x += 9) { c.fillRect(x, 0, 4, 40); c.fillRect(x, CH - 26, 4, 26); } c.strokeStyle = '#fff8'; c.setLineDash([9, 8]); c.lineWidth = 2; c.beginPath(); c.moveTo(0, 58); c.lineTo(CW, 58); c.stroke(); c.setLineDash([]);
        c.save(); c.translate(150, 205); for (const i of [-1, 0, 1]) { c.save(); c.rotate(i * 0.3); c.fillStyle = '#fbf1dc'; c.strokeStyle = '#1d1220'; c.lineWidth = 5; c.beginPath(); c.roundRect(-42, -92, 84, 118, 9); c.fill(); c.stroke(); c.restore(); } c.restore(); c.fillStyle = '#fff3d6'; c.textAlign = 'center'; c.font = '66px House, Georgia'; c.fillText('House', 150, 304); c.fillText('Edge', 150, 356); });
    drawCharms.on = c; drawCharms(cell, rays);
    return artSheet = sheet;
}
function drawFelt() {
    const f = document.createElement('canvas'); f.width = 512; f.height = 2048; const c = f.getContext('2d'), sq = (30 / 2048) / (g.wide * 2 / 512);
    c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 3; c.strokeRect(16, 40, 480, 1960); c.textAlign = 'center';
    const words = (t, z, size, bend = 0) => { c.save(); c.translate(256, (z + 24) / 30 * 2048); c.scale(sq * 1, 1); c.font = size + 'px House, Georgia'; const room = 440 / sq, w = c.measureText(t).width; if (w > room) c.scale(room / w, room / w); c.fillText(t, 0, 0); c.restore(); };
    words('House Edge', -4.4, 118); words('the dice are loaded', -3.4, 48); words('House Edge', -14, 118);
    for (const z of [-1, -9, -18]) { c.save(); c.translate(256, (z + 24) / 30 * 2048); c.scale(sq, 1); c.beginPath(); c.ellipse(0, 0, 120, 60, 0, 0, 7); c.stroke(); c.restore(); }
    return f;
}
function build() {
    for (const k in SRC) prog[k] = program(k);
    solids = { die: solidMesh(...cube()), chip: solidMesh(...disc()) };
    const quad = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);
    cardVao = gl.createVertexArray(); gl.bindVertexArray(cardVao); const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW); let a = prog.card.a('at'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    flatVao = gl.createVertexArray(); gl.bindVertexArray(flatVao); a = prog.flat.a('at'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    flatBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, flatBuf); ['box', 'tone'].forEach((k, i) => { a = prog.flat.a(k); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(a, 1); });
    gl.bindVertexArray(null); artTex = texture(drawArt()); feltTex = texture(drawFelt());
}
function flats(list, table) { const P = prog.flat; gl.useProgram(P.p); gl.bindVertexArray(flatVao); gl.bindBuffer(gl.ARRAY_BUFFER, flatBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW); gl.uniformMatrix4fv(P.u.m, false, cam.m); gl.uniform1f(P.u.table, table); gl.uniform1f(P.u.wide, g.wide); gl.bindTexture(gl.TEXTURE_2D, feltTex); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length / 8); }
const D = 900;
function drawCard(c) {       // ui cards are in pixels from the middle of the screen, the rest are on the table
    const u = prog.card.u; gl.uniform3fv(u.pos, c.p); gl.uniform4fv(u.q, c.q); gl.uniform2f(u.size, c.h * 0.72, c.h); gl.uniform4fv(u.crop, c.crop || [0, 0, 1, 1]);
    gl.uniform1f(u.cell, c.cell); gl.uniform1f(u.back, c.back ?? BACK); gl.uniform1f(u.finish, c.finish || 0); gl.uniform1f(u.glow, c.glow || 0); gl.uniform1f(u.alpha, c.alpha ?? 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function cards(list, ui) {
    const P = prog.card; gl.useProgram(P.p); gl.bindVertexArray(cardVao); gl.bindTexture(gl.TEXTURE_2D, artTex); gl.uniform1f(P.u.time, now); gl.uniform1f(P.u.ui, ui);
    gl.uniformMatrix4fv(P.u.m, false, ui ? [2 * D / W, 0, 0, 0, 0, 2 * D / HH, 0, 0, 0, 0, -1, -1, 0, 0, 0, D] : cam.m); gl.uniform3fv(P.u.eye, ui ? [0, 0, D] : cam.eye); for (const c of list) drawCard(c);
}
const TINT = { die: [0.98, 0.94, 0.86], chip: [0.85, 0.16, 0.2], big: [0.93, 0.3, 0.22], boss: [0.1, 0.08, 0.13], steel: [0.36, 0.43, 0.54], split: [0.98, 0.56, 0.16], gold: [1, 0.76, 0.2], twin: [0.42, 0.06, 0.2], house: [0.09, 0.2, 0.17] }, METAL = { steel: 0.25, gold: 0.25 }, CHIPS = [[0.85, 0.16, 0.2], [0.15, 0.35, 0.85], [0.16, 0.16, 0.2], [0.55, 0.2, 0.7]];
function draw(ui) {
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0.02, 0.05, 0.045, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (mode === 'binder') { gl.clearColor(0.13, 0.055, 0.075, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); cards(ui, 1); return; }
    flats([0, -9, 9, 18, 0, 0, 0, 0], 1);
    const shade = []; for (const r of g.rocks) if (!r.done) { const k = r.t / r.life; shade.push(r.p[0], r.p[2], r.size * 0.6 * (1.5 - k * 0.6), r.size * 0.6 * (1.5 - k * 0.6), 0.75 * k, 0, 0, 0.013); } for (const e of g.enemies) if (Math.abs(e.p[0]) < g.wide && e.p[1] > 0) { const r = e.h * (1.5 + e.p[1] * 0.12) * (1 - e.gone * 0.5); shade.push(e.p[0] + e.p[1] * 0.12, e.p[2] - e.p[1] * 0.1, r, r, 0.55 / (1 + Math.max(0, e.p[1] - e.h) * 0.7) * (1 - e.gone), 0, 0, 0.012); }
    for (const c of g.cards) if (Math.abs(c.p[0]) < g.wide && c.p[1] > 0) shade.push(c.p[0], c.p[2], 0.6, 0.6, 0.4 / (1 + c.p[1] * 0.6), 0, 0, 0.014);
    gl.depthMask(false); if (shade.length) flats(shade, 0); gl.depthMask(true);
    const sets = { die: [], chip: [] };
    for (const e of g.enemies) { const s = e.h * (1 - clamp(e.gone, 0, 1)) * (1 + e.flash * 0.12); sets[e.type === 'chip' ? 'chip' : 'die'].push(...e.p, s, ...e.q, ...(e.type === 'chip' ? CHIPS[e.id % 4] : TINT[e.type]), e.type === 'chip' ? 1 : METAL[e.type] || 0, e.dead ? Math.max(0, 0.6 - e.age * 5) : e.flash, e.ice > 0 ? 1 : e.sick ? -1 : 0, e.dead ? 0 : 1, e.boss ? 1 : 0); }
    const P = prog.solid; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.m, false, cam.m); gl.uniform3fv(P.u.eye, cam.eye);
    for (const k in sets) if (sets[k].length) { gl.bindVertexArray(solids[k].vao); gl.bindBuffer(gl.ARRAY_BUFFER, solids[k].inst); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sets[k]), gl.DYNAMIC_DRAW); gl.drawElementsInstanced(gl.TRIANGLES, solids[k].n, gl.UNSIGNED_SHORT, 0, sets[k].length / 16); }
    const props = [];           // walls of three big cards, and the one coming down from the ceiling
    for (const w of g.walls) { const up = Math.min(1, w.t * 7) * Math.min(1, (w.life - w.t) * 4), sz = w.w * 2 / 3 / 0.72; for (const i of [-1, 0, 1]) props.push({ p: [w.p[0] + i * w.w * 2 / 3, sz * 0.5 * up, w.p[2] + (1 - up) * 0.6], q: qx(-(1 - up) * 1.5 + w.bump * 0.07 * Math.sin(now * 40 + i)), h: sz * 0.98, cell: 10, finish: w.finish }); }
    for (const s of g.traps) props.push({ p: [s.p[0], 0.05 + s.snap * 0.5, s.p[2]], q: qm(qx(-Math.PI / 2 + s.snap * 0.7), qz(s.p[0])), h: 1.9 * s.size * Math.min(1, s.t * 6), cell: 19, finish: s.finish, glow: s.snap * 0.5 });
    for (const r of g.rocks) if (!r.done) { const k = r.t / r.life; props.push({ p: [r.p[0], 0.2 + 13 * (1 - k * k), r.p[2]], q: qm(qx(-1.4), qz(r.t * 9)), h: r.size, cell: 12, finish: r.finish }); } else props.push({ p: [r.p[0], 0.05, r.p[2]], q: qm(qx(-Math.PI / 2), qz(r.life * 9)), h: r.size, cell: 12, finish: r.finish, alpha: clamp((r.life + 0.5 - r.t) * 2, 0, 1) });
    cards(props, 0);
    cards(g.cards.map(c => ({ p: [c.p[0], c.p[1] + (c.lying ? 0 : 0.05), c.p[2]], q: qm(qx(c.lying ? -Math.PI / 2 : -1.25), qz(c.turn)), h: (c.finish === 4 ? 1.35 : 1) * (c.ghost || c.extra ? 0.8 : 1), cell: c.kind, finish: c.finish, alpha: c.down > 2 ? clamp((2.6 - c.down) / 0.6, 0, 1) : c.ghost ? 0.75 : 1 })), 0);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
    dim += ((mode === 'shop' || mode === 'deck' ? 0.62 : mode === 'tree' || mode === 'bet' ? 0.7 : mode === 'over' ? 0.4 : 0) - dim) * 0.12; if (dim > 0.01) cards([{ p: [0, 0, 0], q: [0, 0, 0, 1], h: Math.max(W * 1.6, HH * 1.3), cell: BACK, glow: -9, alpha: dim }], 1);
    cards(ui, 1);
}
