'use strict';
// House Edge: the camera, the shaders, the card art and everything that is drawn with WebGL. Shares its names with house-edge.html.
const H = HouseEdge, $ = id => document.getElementById(id), stage = $('stage'), canvas = $('gl'), over = $('over-canvas'), o2 = over.getContext('2d');
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
const calm = matchMedia('(prefers-reduced-motion: reduce)'), rand = (a, b) => a + Math.random() * (b - a), clamp = (n, a, b) => Math.max(a, Math.min(b, n)), mix = (a, b, k) => a + (b - a) * k;
const COLOR = ['#e8574a', '#ff9a2e', '#5cc9f5', '#f7e04b', '#58cf7c', '#ff7fc4', '#9a6bff', '#9fb0bd', '#35c9b5', '#d9a860', '#c4704f', '#b4e2ee', '#e0602c', '#e6dfcf', '#9ccc2f', '#c3b2f0', '#ff6b81', '#ffc93c', '#a9c9de', '#9aa873', '#7f8cff', '#ffb0f0', '#c8d0dc', '#f2ead8', '#ff7a5a', '#8fb0c8', '#e8ecff', '#ff5fae', '#ffcf3f', '#8fd8ff', '#dff2ff', '#c08aff'];
// Where things are on the sheet of art, 13 to a row: the cards first, then the signs for them six to a cell, then everything else.
const COLS = 13, ROWS = 9, SIGN_AT = H.KINDS.length, PACK = SIGN_AT + Math.ceil(H.KINDS.length / 6), HEART = PACK + H.PACKS.length, PURSE = HEART + 1, CHARM = PURSE + 1, DECK_CELL = CHARM + H.CHARMS.length, BACK = DECK_CELL + H.DECKS.length;
let W = 1, HH = 1, g = null, mode = 'pack', slow = 0, tired = 0, shake = 0, combo = 0, comboAt = -9, now = 0, thrown = 0;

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
            } else if (C.a > 1.5) { vec3 s = floor(L * 11.0); float n = fract(sin(dot(s, vec3(12.9, 78.2, 37.7))) * 43758.5); float m = fract(sin(dot(floor(L * 3.0 + 9.0), vec3(39.3, 11.1, 83.2))) * 9753.5); c *= 0.95 + 0.05 * n; c = mix(c, vec3(0.62, 0.76, 0.95), smoothstep(0.35, -0.8, N.y) * 0.75 + step(0.86, m) * step(0.45, n) * 0.4); } else { float t = atan(L.y, L.x) / 6.2832 * 8.0, r = length(L.xy); float edge = step(0.72, r) * step(fract(t), 0.42); c = mix(c, vec3(1.0, 0.96, 0.86), edge); c = mix(c, vec3(1.0, 0.96, 0.86), step(abs(r - 0.6), 0.03)); }
            c = mix(c, ink, clamp(k, 0.0, 1.0)); vec3 v = normalize(eye - P), n = normalize(N); if (C.a > 0.1 && C.a < 0.5) c *= 0.72 + 0.55 * pow(0.5 + 0.5 * sin(n.y * 5.0 + n.x * 4.0 + P.x * 1.5 + P.z), 2.0); vec3 r = lit(c, n, v, C.a > 0.1 && C.a < 0.5 ? 1.0 : 0.55);
            float rim = pow(1.0 - max(dot(n, v), 0.0), 2.5);
            r = mix(r, vec3(0.45, 0.85, 1.0) * (0.55 + 0.5 * rim) + r * 0.35 + rim * 0.5, max(X.y, 0.0) * 0.8); r = mix(r, r * vec3(0.55, 0.95, 0.25) + vec3(0.04, 0.16, 0.0), max(-X.y, 0.0)); r += rim * vec3(0.2, 0.32, 0.3);
            r = mix(r, vec3(1.0), X.x * 0.85); r = mix(vec3(0.11, 0.063, 0.15), r, far(P.z)); o = vec4(r, 1.0); }`],
    card: [ROT + `in vec2 at; uniform mat4 m; uniform vec3 pos, eye; uniform vec4 q, crop; uniform vec2 size; out vec2 uv; out vec3 V, N, P;
        void main(){ vec2 t = mix(crop.xy, crop.zw, at); uv = t; vec3 l = vec3((t.x - 0.5) * size.x, (0.5 - t.y) * size.y, 0.0); P = pos + rot(q, l); N = rot(q, vec3(0, 0, 1)); V = rot(vec4(-q.xyz, q.w), normalize(eye - P)); gl_Position = m * vec4(P, 1.0); }`,
    LIGHT + `const vec2 SHEET = vec2(${COLS}.0, ${ROWS}.0); const float SIGNS = ${SIGN_AT}.0; in vec2 uv; in vec3 V, N, P; uniform sampler2D art, mask; uniform float cell, back, finish, time, glow, alpha, ui, sign; out vec4 o;
        vec3 hue(float t){ return 0.5 + 0.5 * cos(6.2832 * (t + vec3(0.0, 0.33, 0.67))); }
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
        // Wallpaper, a pixel at a time: a lattice with a suit in every other square.
        vec3 paper(float k){ vec2 s = floor((gl_FragCoord.xy + vec2(time * 6.0 * finish, 0.0)) / back), c = floor(s / 26.0), p = mod(s, 26.0) - 12.5; vec3 lo, hi; if (k < 1.5) { lo = vec3(0.075, 0.27, 0.21); hi = vec3(0.10, 0.33, 0.25); } else if (k < 2.5) { lo = vec3(0.10, 0.21, 0.33); hi = vec3(0.125, 0.255, 0.39); } else if (k < 3.5) { lo = vec3(0.33, 0.075, 0.14); hi = vec3(0.40, 0.10, 0.17); } else if (k < 4.5) { lo = vec3(0.19, 0.125, 0.29); hi = vec3(0.235, 0.16, 0.35); } else if (k < 5.5) { lo = vec3(0.07, 0.25, 0.28); hi = vec3(0.09, 0.305, 0.34); } else { lo = vec3(0.21, 0.09, 0.09); hi = vec3(0.235, 0.105, 0.10); }
            if (k > 5.5) return mod(s.x + s.y, 4.0) < 1.0 ? hi : lo; float m = mod(c.x + c.y, 2.0), a = abs(p.x), d = m < 0.5 ? step(a + abs(p.y) * 0.8, 6.0) : max(step(length(vec2(a - 3.0, p.y - 2.0)), 3.4), step(-5.5, p.y) * step(p.y, 2.0) * step(a, (p.y + 6.5) * 0.76)); return mix(lo, hi, d); }
        void main(){ if (glow < -10.0) { o = vec4(paper(-glow - 10.0), 1.0) * alpha; return; } vec2 t = uv; float id = cell; bool front = V.z > 0.0; if (!front) { id = back; t.x = 1.0 - t.x; }
            vec2 b = abs(t - 0.5) * vec2(0.72, 1.0), e = b - vec2(0.36, 0.5) + 0.045; if (length(max(e, 0.0)) > 0.045) discard;
            vec2 sheet = (vec2(mod(id, SHEET.x), floor(id / SHEET.x)) + clamp(t, 0.004, 0.996)) / SHEET; vec4 a = texture(art, sheet); if (front && sign > 0.5 && t.y > 113.2 / 139.0 && t.y < 134.0 / 139.0 && t.x > 0.045 && t.x < 0.955) a = textureLod(art, (vec2(mod(SIGNS + floor(id / 6.0), SHEET.x), floor((SIGNS + floor(id / 6.0)) / SHEET.x)) + vec2(t.x, (t.y * 139.0 - 113.0 + mod(id, 6.0) * 22.0) / 139.0)) / SHEET, max(0.0, log2(3.0 * fwidth(t.y) * 139.0))); if (a.a < 0.5) discard; vec3 c = a.rgb, m = texture(mask, sheet).rgb; float lum = dot(c, vec3(0.3, 0.6, 0.1)); vec2 s = V.xy;
            // The mask says what is frame (r), background (g) and subject (b). Foil goes on the first two and leaves the subject alone.
            if (front && finish > 0.5) { float d = t.x * 0.9 + t.y * 1.3, bright = smoothstep(0.3, 0.75, max(c.r, max(c.g, c.b))); vec2 px = floor(t * vec2(100.0, 139.0));
                if (finish < 1.5) { float w = d * 1.3 + s.x * 2.6 + s.y * 1.7; vec3 f = hue(w); float g = pow(0.5 + 0.5 * sin(w * 6.2832), 3.0); c = mix(c, c * 0.45 + f * (0.25 + lum * 0.6) + g * 0.28, m.g * 0.85); c = mix(c, mix(c, f * 0.7 + 0.35, 0.75), m.r * bright); c += m.b * g * 0.08; }
                else if (finish < 2.5) { vec2 p = t * vec2(8.0, 11.1); p.x += floor(p.y) * 0.5; vec2 i = floor(p), fr = fract(p); float tri = step(fr.x, fr.y), r = h2(i + tri * 17.0), g = pow(0.5 + 0.5 * sin(r * 40.0 + s.x * 9.0 + s.y * 7.0 + time * 0.7), 4.0); vec3 f = hue(r + s.x + s.y * 0.7); float edge = 1.0 - smoothstep(0.0, 0.05, min(abs(fr.x - fr.y), min(min(fr.x, 1.0 - fr.x), min(fr.y, 1.0 - fr.y)))); c = mix(c, c * 0.55 + f * (0.18 + g * 0.75) + edge * 0.18, m.g * 0.9); c = mix(c, mix(c, f, 0.55) + g * 0.35, m.r * bright); c += f * g * 0.12 * m.b; }
                else if (finish < 3.5) { float w = sin(d * 5.0 + s.x * 7.0 + s.y * 5.0), ray = step(0.86, fract(atan(t.y - 0.48, t.x - 0.5) * 6.4 + 0.07)); vec3 au = mix(vec3(0.16, 0.07, 0.02), vec3(0.85, 0.52, 0.12), clamp(lum * 1.5 + 0.1, 0.0, 1.0)); au = mix(au, vec3(1.0, 0.92, 0.55), clamp(lum * 1.1 - 0.35 + w * 0.2 + ray * 0.35 * m.g, 0.0, 1.0)); au += pow(max(w, 0.0), 10.0) * vec3(1.0, 0.85, 0.5) * 0.55 * (m.g + m.r * bright); c = mix(c, au, m.g + m.r); c += m.b * vec3(0.09, 0.05, 0.0); }
                else { vec2 p = t - vec2(0.5, 0.48); float an = atan(p.y * 1.39, p.x), r = length(p), w = an * 0.955 + r * 2.0 + s.x * 2.0 - s.y * 2.0 + time * 0.12; vec3 f = hue(w); float ra = pow(0.5 + 0.5 * sin(an * 14.0 + s.x * 12.0), 5.0), st = step(0.972, h2(px)) * pow(0.5 + 0.5 * sin(time * 4.0 + h2(px + 3.0) * 60.0 + s.x * 9.0), 3.0), ring = smoothstep(0.03, 0.0, abs(fract(r * 5.0 - time * 0.15 + s.x) - 0.5) - 0.02);
                    c = mix(c, f * (0.42 + lum * 0.6) + ra * 0.4 * f + ring * 0.16 + st, m.g); c = mix(c, f + 0.18, m.r * bright * 0.8); c = mix(c, c * 1.08 + f * 0.1, m.b); }
            }
            vec3 n = front ? N : -N; if (ui < 0.5) { c = lit(c, n, V, 0.0) * 1.15; c = mix(vec3(0.11, 0.063, 0.15), c, far(P.z)); } else c *= 0.82 + 0.2 * abs(V.z); c += pow(max(0.0, 1.0 - abs(d2(t, s))), 12.0) * 0.12; c += glow; o = vec4(c, 1.0) * alpha; }`.replace('void main()', 'float d2(vec2 t, vec2 s){ return (t.x + t.y - 1.0) * 1.4 + s.x * 2.2 - s.y * 1.4; }\n                void main()')],
    flat: [`in vec2 at; in vec4 box; in vec4 tone; uniform mat4 m; out vec2 u; out vec3 P; out vec4 T; void main(){ u = at * 2.0 - 1.0; T = tone; P = vec3(box.x + u.x * box.z, tone.w, box.y + u.y * box.w); gl_Position = m * vec4(P, 1.0); }`,
    `in vec2 u; in vec3 P; in vec4 T; uniform sampler2D art; uniform float table, wide, mood, time; uniform vec3 cloth, print, wood; out vec4 o; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
        void main(){ if (table < 0.5) { float d = length(u);
            if (T.y > 0.5) {      // a slick of oil, or a burning one
                float an = atan(u.y, u.x); d *= 1.06 + 0.07 * sin(an * 3.0 + T.y * 5.0) + 0.05 * sin(an * 5.0 - T.y * 9.0); float e = T.x * (1.0 - smoothstep(0.93, 0.98, d)); vec3 sheen = 0.5 + 0.5 * cos(6.2832 * (d * 1.7 + u.x * 0.4 + time * 0.08 + vec3(0.0, 0.33, 0.67)));
                vec3 c = vec3(0.025, 0.02, 0.035) + sheen * 0.2 * smoothstep(0.25, 0.85, d) + pow(max(0.0, 1.0 - length(u - vec2(-0.35, -0.3)) * 2.4), 2.0) * 0.3; float f = h(floor(u * 9.0) + floor(time * 14.0)); c = mix(c, mix(vec3(0.95, 0.2, 0.02), vec3(1.0, 0.86, 0.3), f * (1.2 - d)), T.z); o = vec4(c * e, e); return; } o = vec4(0.0, 0.0, 0.0, T.x * smoothstep(1.0, 0.15, d)); return; }
            float k = smoothstep(-34.0, -13.0, P.z), edge = abs(P.x) - wide; vec3 bg = vec3(0.11, 0.063, 0.15);
            if (edge > 0.55 || P.z < -24.0 || P.z > 7.0) discard;
            vec3 c; if (edge > 0.0) { float r = edge / 0.55; c = mix(wood, wood * 0.36, abs(r - 0.35) * 1.4); c += pow(1.0 - abs(r - 0.35), 10.0) * 0.22; }
            else { float n = h(floor(P.xz * 46.0)); vec3 felt = cloth * (0.88 + 0.2 * n); vec4 a = texture(art, vec2(P.x / wide * 0.5 + 0.5, (P.z + 24.0) / 30.0)); felt = mix(felt, print, a.a * 0.62); float pool = exp(-dot(P.xz - vec2(0.0, -4.0), P.xz - vec2(0.0, -4.0)) * vec2(0.012, 0.012).x); c = felt * (0.42 + 0.95 * pool); c = mix(c, (c * vec3(1.35, 0.62, 0.55) + vec3(0.05, 0.0, 0.0)) * (0.62 + 0.5 * pool + 0.05 * sin(time * 2.2)), mood); c *= 0.55 + 0.45 * smoothstep(0.0, -0.5, edge);
                float line = smoothstep(0.05, 0.02, abs(P.z - 3.1)); c = mix(c, vec3(0.95, 0.25, 0.2), line * 0.8); }
            o = vec4(mix(bg, c, k), 1.0); }`]
};
let prog = {}, solids = {}, flatVao, flatBuf, cardVao, artTex, maskTex, feltTex;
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
function disc(teeth) {
    const pts = [], tri = [], S = 28, prof = [[0, 0.2, 0, 1], [0.9, 0.2, 0, 1], [0.98, 0.15, 0.7, 0.7], [1, 0, 1, 0], [0.98, -0.15, 0.7, -0.7], [0.9, -0.2, 0, -1], [0, -0.2, 0, -1]], M = prof.length;
    for (let i = 0; i <= S; i++) { const a = i / S * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (const [r0, z0, nr, nz] of prof) { const r = teeth && r0 > 0.5 ? r0 * (i % 2 ? 0.76 : 1) : r0, z = teeth ? z0 * 0.4 : z0; pts.push(c * r, s * r, z, c * nr, s * nr, nz); } }
    for (let i = 0; i < S; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j; tri.push(a, a + 1, a + M, a + 1, a + M + 1, a + M); }
    return [pts, tri];
}
function texture(source) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; }

const CW = 400, CH = 556, FINE = 0.75, ICON = {      // the size a card is painted at, how much of that the sheet keeps, and two drawings the upgrades use
    1: (c) => { c.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r = i % 2 ? 48 : i % 4 ? 82 : 112; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(0, 0, 26, 0, 7); c.fill(); },
    11: (c) => { c.lineWidth = 17; c.lineCap = 'round'; for (const [y, l, r, k] of [[-34, -104, 38, -1], [6, -84, 74, -1], [46, -104, 10, 1]]) { c.beginPath(); c.moveTo(l, y); c.lineTo(r, y); c.arc(r, y + k * 28, 28, -k * Math.PI / 2, k * Math.PI * 0.8, k < 0); c.stroke(); } }
};
let artSheet = null, dim = 0, myBack = BACK;      // the back your cards have
// Every table has a cloth of its own: the cloth, the print on it, the wood, and a pattern worked into it.
const CLOTH = [
    [[0.035, 0.30, 0.225], [0.93, 0.72, 0.32], [0.42, 0.18, 0.09], ''], [[0.045, 0.17, 0.38], [0.80, 0.88, 0.98], [0.30, 0.20, 0.16], 'diamond'], [[0.36, 0.045, 0.10], [0.98, 0.76, 0.38], [0.26, 0.11, 0.05], 'scale'], [[0.20, 0.075, 0.36], [1.0, 0.62, 0.86], [0.22, 0.10, 0.20], 'star'],
    [[0.02, 0.27, 0.33], [1.0, 0.66, 0.36], [0.44, 0.24, 0.10], 'wave'], [[0.13, 0.135, 0.17], [1.0, 0.38, 0.36], [0.20, 0.21, 0.25], 'brick'], [[0.42, 0.20, 0.04], [1.0, 0.92, 0.72], [0.18, 0.08, 0.05], 'ray'], [[0.05, 0.045, 0.06], [1.0, 0.80, 0.30], [0.62, 0.42, 0.12], 'diamond']], DAILY = [[0.36, 0.08, 0.24], [0.72, 0.95, 1.0], [0.16, 0.12, 0.26], 'star'];
const clothOf = () => g.daily ? DAILY : CLOTH[(g.table || 1) - 1] || CLOTH[0]; let laid = null, mood = 0;
const WEAVE = {
    diamond: c => { for (let y = 0; y < 13; y++) for (let x = 0; x < 5; x++) { c.beginPath(); c.moveTo(0, -36); c.lineTo(36, 0); c.lineTo(0, 36); c.lineTo(-36, 0); c.closePath(); c.setTransform(1, 0, 0, 2, 56 + x * 100, 110 + y * 152); c.stroke(); } },
    scale: c => { for (let y = 0; y < 27; y++) for (let x = 0; x < 9; x++) { c.setTransform(1, 0, 0, 2, x * 64 + y % 2 * 32, y * 74 + 60); c.beginPath(); c.arc(0, 0, 32, 0, Math.PI); c.stroke(); } },
    star: c => { for (let y = 0; y < 11; y++) for (let x = 0; x < 5; x++) { c.setTransform(1, 0, 0, 2, x * 116 + y % 2 * 58, y * 182 + 90); bits2.star(c, 0, 0, 22, 5, 4, '#fff'); } },
    wave: c => { for (let y = 0; y < 25; y++) { c.setTransform(1, 0, 0, 2, 0, y * 80 + 60); c.beginPath(); for (let x = 0; x <= 512; x += 8) c.lineTo(x, Math.sin(x / 512 * 6.2832 * 4) * 11); c.stroke(); } },
    brick: c => { for (let y = 0; y < 20; y++) for (let x = -1; x < 5; x++) { c.setTransform(1, 0, 0, 2, x * 116 + y % 2 * 58, y * 100 + 44); c.strokeRect(4, 4, 108, 42); } },
    ray: c => { c.setTransform(1, 0, 0, 2, 256, 1560); for (let i = 0; i < 28; i += 2) { c.beginPath(); c.moveTo(0, 0); for (const k of [i, i + 1]) c.lineTo(Math.cos(k / 28 * 6.2832) * 900, Math.sin(k / 28 * 6.2832) * 900); c.fill(); } }
};
function drawFelt() {
    const f = document.createElement('canvas'); f.width = 512; f.height = 2048; const c = f.getContext('2d'), sq = (30 / 2048) / (g.wide * 2 / 512); laid = clothOf();
    c.strokeStyle = c.fillStyle = '#fff'; if (WEAVE[laid[3]]) { c.save(); c.lineWidth = 3; c.globalAlpha = laid[3] === 'ray' ? 0.09 : 0.17; WEAVE[laid[3]](c); c.restore(); } c.fillStyle = '#fff';
    c.lineWidth = 3; c.strokeRect(16, 40, 480, 1960); c.textAlign = 'center';
    const words = (t, z, size) => { c.save(); c.translate(256, (z + 24) / 30 * 2048); c.scale(sq * 1, 1); c.font = size + 'px HouseBig, Georgia'; const room = 440 / sq, w = c.measureText(t).width; if (w > room) c.scale(room / w, room / w); c.fillText(t, 0, 0); c.restore(); };
    words('House Edge', -4.4, 118); words(g.daily ? 'today only' : g.table > 1 ? 'table ' + g.table : 'the dice are loaded', -3.4, 48); words('House Edge', -14, 118);
    for (const z of [-1, -9, -18]) { c.save(); c.translate(256, (z + 24) / 30 * 2048); c.scale(sq, 1); c.beginPath(); c.ellipse(0, 0, 120, 60, 0, 0, 7); c.stroke(); c.restore(); }
    return f;
}
function build() {
    for (const k in SRC) prog[k] = program(k);
    solids = { die: solidMesh(...cube()), chip: solidMesh(...disc()), saw: solidMesh(...disc(true)), ball: solidMesh(...ballMesh()) };
    const quad = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);
    buildFoil(); cardVao = gl.createVertexArray(); gl.bindVertexArray(cardVao); const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW); let a = prog.card.a('at'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    flatVao = gl.createVertexArray(); gl.bindVertexArray(flatVao); a = prog.flat.a('at'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    flatBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, flatBuf); ['box', 'tone'].forEach((k, i) => { a = prog.flat.a(k); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(a, 1); });
    gl.bindVertexArray(null); artTex = texture(drawArt()); maskTex = texture(maskSheet); feltTex = texture(drawFelt());
}
function flats(list, table) { const P = prog.flat; gl.useProgram(P.p); gl.bindVertexArray(flatVao); gl.bindBuffer(gl.ARRAY_BUFFER, flatBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW); gl.uniformMatrix4fv(P.u.m, false, cam.m); gl.uniform1f(P.u.table, table); gl.uniform1f(P.u.wide, g.wide); if (table) { const k = clothOf(); if (k !== laid) { gl.deleteTexture(feltTex); feltTex = texture(drawFelt()); } gl.uniform3fv(P.u.cloth, k[0]); gl.uniform3fv(P.u.print, k[1]); gl.uniform3fv(P.u.wood, k[2]); mood += ((mode === 'fight' && g.fighting && H.bossOf(g.wave, g.tour) ? 1 : 0) - mood) * 0.02; gl.uniform1f(P.u.mood, mood); gl.uniform1f(P.u.time, now); } gl.bindTexture(gl.TEXTURE_2D, feltTex); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length / 8); }
const D = 900;
function drawCard(c) {       // ui cards are in pixels from the middle of the screen, the rest are on the table
    const u = prog.card.u; gl.uniform3fv(u.pos, c.p); gl.uniform4fv(u.q, c.q); gl.uniform2f(u.size, c.h * 0.72, c.h); gl.uniform4fv(u.crop, c.crop || [0, 0, 1, 1]);
    gl.uniform1f(u.cell, c.cell); gl.uniform1f(u.back, c.back ?? (c.cell >= HEART && c.cell < DECK_CELL ? c.cell : myBack)); gl.uniform1f(u.sign, c.cell < H.KINDS.length && c.h < 190 && c.ui ? 1 : 0); gl.uniform1f(u.finish, c.finish || 0); gl.uniform1f(u.glow, c.glow || 0); gl.uniform1f(u.alpha, c.alpha ?? 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function cards(list, ui) {
    const P = prog.card; gl.useProgram(P.p); gl.bindVertexArray(cardVao); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, artTex); gl.uniform1i(P.u.mask, 1); gl.uniform1f(P.u.time, now); gl.uniform1f(P.u.ui, ui);
    gl.uniformMatrix4fv(P.u.m, false, ui ? [2 * D / W, 0, 0, 0, 0, 2 * D / HH, 0, 0, 0, 0, -1, -1, 0, 0, 0, D] : cam.m); gl.uniform3fv(P.u.eye, ui ? [0, 0, D] : cam.eye); for (const c of list) { c.ui = ui; drawCard(c); }
}
const TINT = { die: [0.98, 0.94, 0.86], chip: [0.85, 0.16, 0.2], big: [0.93, 0.3, 0.22], boss: [0.1, 0.08, 0.13], steel: [0.36, 0.43, 0.54], split: [0.98, 0.56, 0.16], gold: [1, 0.76, 0.2], twin: [0.42, 0.06, 0.2], house: [0.09, 0.2, 0.17], bomb: [0.15, 0.13, 0.19], hop: [1, 0.5, 0.74], bouncer: [0.2, 0.22, 0.3], magician: [0.25, 0.09, 0.5], shark: [0.1, 0.24, 0.38] }, METAL = { steel: 0.25, gold: 0.25 }, CHIPS = [[0.85, 0.16, 0.2], [0.15, 0.35, 0.85], [0.16, 0.16, 0.2], [0.55, 0.2, 0.7]];
const tintOf = e => e.gilt ? TINT.gold : e.type === 'chip' ? CHIPS[e.id % 4] : e.type === 'bomb' && !e.dead ? TINT.bomb.map((n, i) => mix(n, [1, 0.3, 0.1][i], 0.12 + 0.4 * Math.max(0, Math.sin(now * 7 + e.id)) ** 3)) : TINT[e.type];
let behind = 0, hung = 1;
const wallpaper = (k, alpha) => cards([{ p: [0, 0, 0], q: [0, 0, 0, 1], h: Math.max(W * 1.6, HH * 1.3), cell: BACK, back: Math.max(2, Math.round(3 * canvas.width / W)), finish: calm.matches ? 0 : 1, glow: -10 - k, alpha }], 1);
function draw(ui) {
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0.11, 0.063, 0.15, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // Once a menu's wall is all the way in, nothing behind it can be seen, so none of it is drawn.
    if (mode === 'binder' || WALLS[mode] && behind >= 1) { hung = WALLS[mode]; gl.disable(gl.DEPTH_TEST); wallpaper(hung, 1); cards(ui, 1); if (mode !== 'binder') drawFoil(); return; }
    flats([0, -9, 9, 18, 0, 0, 0, 0], 1);
    const shade = []; for (const s of g.slicks) { const k = Math.min(1, s.t * 5), a = clamp((s.life - s.t) * 1.6, 0, 1); shade.push(s.p[0], s.p[2], s.r * k, s.r * k, a * 0.94, 1 + s.seed * 0.1, s.fire ? 1 : 0, 0.011); } for (const r of g.rocks) if (!r.done && r.t > 0) { const k = r.t / r.life; shade.push(r.p[0], r.p[2], r.size * 0.6 * (1.5 - k * 0.6), r.size * 0.6 * (1.5 - k * 0.6), 0.75 * k, 0, 0, 0.013); } for (const e of g.enemies) if (Math.abs(e.p[0]) < g.wide && e.p[1] > 0) { const r = e.h * (1.5 + e.p[1] * 0.12) * (1 - e.gone * 0.5); shade.push(e.p[0] + e.p[1] * 0.12, e.p[2] - e.p[1] * 0.1, r, r, 0.55 / (1 + Math.max(0, e.p[1] - e.h) * 0.7) * (1 - e.gone), 0, 0, 0.012); }
    for (const c of g.cards) if (Math.abs(c.p[0]) < g.wide && c.p[1] > 0) shade.push(c.p[0], c.p[2], 0.6, 0.6, 0.4 / (1 + c.p[1] * 0.6), 0, 0, 0.014);
    gl.depthMask(false); if (shade.length) flats(shade, 0); gl.depthMask(true);
    const sets = { die: [], chip: [], saw: [], ball: [] }; for (const b of g.balls) sets.ball.push(b.p[0], b.r * 0.96, b.p[2], b.r, ...qx(-b.turn), 0.9, 0.95, 1, 2, 0, 0, 0, 0); for (const s of g.saws) sets.saw.push(s.p[0], s.r * 0.45, s.p[2], s.r * 1.25, ...qm(qy(Math.PI / 2 - 0.75), qz(s.t * 22)), 0.62, 0.68, 0.76, 1, 0, 0, 0, 0);
    for (const e of g.enemies) { const s = e.h * (1 - clamp(e.gone, 0, 1)) * (1 + e.flash * 0.12); sets[e.type === 'chip' ? 'chip' : 'die'].push(...e.p, s, ...e.q, ...tintOf(e), e.type === 'chip' ? 1 : e.gilt || e.type === 'bouncer' && e.armour > 0 ? 0.25 : METAL[e.type] || 0, e.dead ? Math.max(0, 0.6 - e.age * 5) : e.flash, e.ice > 0 ? 1 : e.sick ? -1 : 0, e.dead ? 0 : 1, e.boss ? 1 : 0); }
    hats(sets); towerDraw(sets); const P = prog.solid; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.m, false, cam.m); gl.uniform3fv(P.u.eye, cam.eye);
    for (const k in sets) if (sets[k].length) { gl.bindVertexArray(solids[k].vao); gl.bindBuffer(gl.ARRAY_BUFFER, solids[k].inst); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sets[k]), gl.DYNAMIC_DRAW); gl.drawElementsInstanced(gl.TRIANGLES, solids[k].n, gl.UNSIGNED_SHORT, 0, sets[k].length / 16); }
    const props = [];           // walls of three big cards, and the one coming down from the ceiling
    for (const w of g.walls) { const drop = w.fall ? Math.min(1, (w.fall / 0.2) ** 2) : 0, up = w.fall ? 1 : Math.min(1, w.t * 7) * Math.min(1, (w.life - w.t) * 4), sz = w.w * 2 / 3 / 0.72; for (const i of [-1, 0, 1]) props.push({ p: [w.p[0] + i * w.w * 2 / 3, Math.max(0.06, sz * 0.5 * up * Math.cos(drop * 1.57)), w.p[2] + (1 - up) * 0.6 - Math.sin(drop * 1.57) * sz * 0.5], q: qx(-(1 - up) * 1.5 - drop * 1.57 + (w.bump || 0) * 0.07 * Math.sin(now * 40 + i)), h: sz * (0.98 + drop * 0.5), cell: 10, finish: w.finish, alpha: w.fall ? clamp((w.life - w.t) * 5, 0, 1) : 1 }); }
    for (const s of g.traps) props.push({ p: [s.p[0], 0.05 + s.snap * 0.5, s.p[2]], q: qm(qx(-Math.PI / 2 + s.snap * 0.7), qz(s.p[0])), h: 1.9 * s.size * Math.min(1, s.t * 6), cell: 19, finish: s.finish, glow: s.snap * 0.5 });
    for (const r of g.rocks) if (r.light && r.t < 0) continue; else if (!r.done) { const k = r.t / r.life; props.push({ p: [r.p[0], 0.2 + 13 * (1 - k * k), r.p[2]], q: qm(qx(-1.4), qz(r.t * 9)), h: r.size, cell: r.light ? 27 : 12, finish: r.finish }); } else props.push({ p: [r.p[0], 0.05, r.p[2]], q: qm(qx(-Math.PI / 2), qz(r.life * 9)), h: r.size, cell: r.light ? 27 : 12, finish: r.finish, alpha: clamp((r.life + 0.5 - r.t) * 2, 0, 1) });
    cards(props, 0);
    cards(g.cards.flatMap(c => c.dove && !c.down ? doveCards(c) : ({ p: [c.p[0], c.p[1] + (c.lying ? 0 : 0.05), c.p[2]], q: qm(qx(c.lying ? -Math.PI / 2 : -1.25), qz(c.turn)), h: (c.finish === 4 ? H.AIMED.includes(c.kind) ? 1.9 : 1.35 : 1) * (c.ghost || c.extra ? 0.8 : 1), cell: c.kind, finish: c.finish, alpha: c.down > 2 ? clamp((2.6 - c.down) / 0.6, 0, 1) : c.ghost ? 0.75 : 1 })), 0);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
    // A menu has a wall of its own, over the table. The end of a run only dims it.
    const wall = WALLS[mode]; if (wall) hung = wall; behind = clamp(behind + (wall ? 0.14 : -0.14), 0, 1); if (behind > 0) wallpaper(hung, behind);
    dim += ((mode === 'over' ? 0.4 : 0) - dim) * 0.12; if (dim > 0.01 && !behind) cards([{ p: [0, 0, 0], q: [0, 0, 0, 1], h: Math.max(W * 1.6, HH * 1.3), cell: BACK, glow: -9, alpha: dim }], 1);
    cards(ui, 1); drawFoil();
}
