'use strict';
// House Edge: opening a pack. The wrapper is a sheet of foil that dents, crinkles and tears where you touch it, and the cards come
// out as a pile to go through one at a time. Shiny ones lie face down, and you turn them over yourself. Shares its names with house-edge.html.
SRC.foil = [ROT + `in vec2 at; uniform mat4 m; uniform vec3 pos, eye, press; uniform vec4 q; uniform vec2 size; uniform float part, tear, side, crush; out vec2 uv; out vec3 N, V, P;
    float bump(vec2 p){ return sin(p.x * 23.0 + sin(p.y * 17.0) * 1.7) * sin(p.y * 19.0 + sin(p.x * 13.0) * 2.1); }
    vec3 shape(vec2 t){
        float flat_ = smoothstep(0.0, 0.17, t.y) * smoothstep(1.0, 0.9, t.y), belly = pow(max(0.0, 1.0 - pow(abs(t.x * 2.0 - 1.0), 2.6)), 0.6) * flat_;
        vec2 d = (t - press.xy) * vec2(0.72, 1.0); float dent = press.z * exp(-dot(d, d) * 26.0);
        vec3 l = vec3((t.x - 0.5) * size.x, (0.5 - t.y) * size.y, 0.0); l.xy *= 1.0 - dent * 0.05; l.z = size.y * (belly * (0.075 + crush * 0.02) - dent * 0.15 + bump(t) * (0.0035 + crush * 0.008 + dent * 0.012) * (0.4 + flat_));
        float from = side > 0.0 ? t.x : 1.0 - t.x, s = max(0.0, tear - from);
        if (part > 0.5) { float a = s * 2.3; l.y += size.y * 0.30 * s * s * (1.0 + s * 0.4); l.z += size.y * (0.34 * s * s + (0.07 - t.y) * sin(a) * 1.6); l.x += side * size.x * 0.10 * s * s; }
        else l.z += size.y * 0.05 * smoothstep(0.0, 0.25, s) * smoothstep(0.32, 0.12, t.y);
        return l;
    }
    void main(){ uv = at; vec3 l = shape(at), a = shape(at + vec2(0.012, 0.0)) - l, b = shape(at - vec2(0.0, 0.012)) - l; N = rot(q, normalize(cross(a, b))); P = pos + rot(q, l); V = normalize(eye - P); gl_Position = m * vec4(P, 1.0); }`,
`in vec2 uv; in vec3 N, V, P; uniform sampler2D art; uniform float part, tear, side, cell, time, light, crush, alpha; uniform vec3 glow; out vec4 o;
    float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
    vec3 hue(float a){ return clamp(abs(fract(a + vec3(0.0, 0.67, 0.33)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
    vec2 facet(vec2 p){ vec2 i = floor(p), f = fract(p); float best = 9.0; vec2 id = i; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), c = g + vec2(h2(i + g), h2(i + g + 7.7)) - f; float d = dot(c, c); if (d < best) { best = d; id = i + g; } } return vec2(h2(id + 3.1), h2(id + 9.4)) - 0.5; }
    void main(){
        float x = uv.x * 34.0, line = 0.128 + (abs(fract(x) - 0.5) - 0.25) * 0.011 + (h2(vec2(floor(x), 2.0)) - 0.5) * 0.006, d = uv.y - line, from = side > 0.0 ? uv.x : 1.0 - uv.x, open = smoothstep(0.0, 0.02, tear - from);
        if (part > 0.5 ? d > 0.0 : d < 0.0) discard; if (abs(uv.x - 0.5) > 0.496 - 0.006 * step(0.5, fract(uv.y * 46.0)) * step(uv.y, 0.09)) discard; if (length((uv - vec2(0.5, 0.043)) * vec2(0.72, 1.0)) < 0.017) discard;
        vec3 c = texture(art, (vec2(mod(cell, ${COLS}.0), floor(cell / ${COLS}.0)) + clamp(uv, 0.004, 0.996)) / vec2(${COLS}.0, ${ROWS}.0)).rgb, n = normalize(N); bool back = !gl_FrontFacing; if (back) { n = -n; c = vec3(0.62, 0.66, 0.74); }
        vec2 k = facet(uv * vec2(9.0, 12.5)) * 0.26 + facet(uv * vec2(21.0, 29.0) + 4.0) * 0.13; n = normalize(n + vec3(k * (0.55 + crush * 1.1), 0.0));
        vec3 v = normalize(V), l = normalize(vec3(-0.6, 0.95, 0.6)); float s = max(dot(n, normalize(l + v)), 0.0), w = n.x * 1.5 + n.y * 1.1;
        c *= 0.50 + 0.62 * max(dot(n, l), 0.0); c += pow(s, 30.0) * 0.2 + pow(s, 160.0) * 0.6; c += hue(w * 1.1 + 0.1) * pow(0.5 + 0.5 * sin(w * 4.0), 3.0) * 0.13; c += pow(1.0 - max(dot(n, v), 0.0), 3.0) * vec3(0.35, 0.4, 0.55);
        float ragged = smoothstep(0.011, 0.004, abs(d)) * open; c = mix(c, vec3(0.93, 0.95, 1.0), ragged); c += glow * light * open * (exp(-abs(d) * 26.0) * 1.1 + 0.12 * exp(-abs(d) * 5.0));
        o = vec4(c, 1.0) * alpha; }`];
let foilVao = null, foilCount = 0, pile = null;
const PACK_LIGHT = ['#ffffff', '#9fe4ff', '#ff9df2', '#ffce54'], lightOf = f => f === 4 ? `hsl(${now * 160 % 360} 100% 72%)` : PACK_LIGHT[f] || '#fff';
const rgbOf = f => { if (f === 4) return [0, 2, 4].map(k => 0.6 + 0.5 * Math.sin(now * 3 + k)); const n = parseInt((PACK_LIGHT[f] || '#ffffff').slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(x => x / 255); };
function buildFoil() {
    const X = 36, Y = 50, pts = [], tri = []; for (let y = 0; y <= Y; y++) for (let x = 0; x <= X; x++) pts.push(x / X, y / Y); for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const a = y * (X + 1) + x; tri.push(a, a + X + 1, a + 1, a + 1, a + X + 1, a + X + 2); }
    foilVao = gl.createVertexArray(); gl.bindVertexArray(foilVao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW); const a = prog.foil.a('at'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tri), gl.STATIC_DRAW); gl.bindVertexArray(null); foilCount = tri.length;
}
function drawFoil() {
    const p = pack; if (!p || mode !== 'pack' && mode !== 'reveal' || p.gone) return; const P = prog.foil, u = P.u; gl.useProgram(P.p); gl.bindVertexArray(foilVao); gl.bindTexture(gl.TEXTURE_2D, artTex); gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(u.m, false, [2 * D / W, 0, 0, 0, 0, 2 * D / HH, 0, 0, 0, 0, -1, -1, 0, 0, 0, D]); gl.uniform3f(u.eye, 0, 0, D); gl.uniform2f(u.size, p.h * 0.72, p.h); gl.uniform1f(u.cell, PACK_CELL[p.id]); gl.uniform1f(u.tear, p.tear); gl.uniform1f(u.side, p.side); gl.uniform1f(u.crush, p.crush); gl.uniform1f(u.light, p.open ? 1.3 : 0.35 + p.tear * 0.9); gl.uniform3fv(u.glow, rgbOf(p.best)); gl.uniform1f(u.alpha, 1);
    for (const part of [0, 1]) { const b = part ? p.strip : p.body; gl.uniform1f(u.part, part); gl.uniform3f(u.press, p.at[0], p.at[1], part && p.open ? 0 : p.press); gl.uniform3f(u.pos, b.x - W / 2, HH / 2 - b.y, b.z || 0); gl.uniform4fv(u.q, b.q); if (Math.abs(b.y - HH / 2) < HH + p.h) gl.drawElements(gl.TRIANGLES, foilCount, gl.UNSIGNED_SHORT, 0); }
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null);
}
const crinkle = (v = 0.3) => { hiss(rand(3200, 8000), rand(1800, 4200), rand(0.012, 0.045), v * rand(0.5, 1), rand(1, 5)); if (Math.random() < 0.3) hiss(rand(700, 1500), 500, 0.03, v * 0.7, 2); };

// ---------- the wrapper
function showPack(got, id = 'ANY') {
    mode = 'pack'; $('pockets').replaceChildren(); shown = []; pile = null; const order = got.slice().sort((a, b) => a.finish - b.finish);      // the best one is always at the bottom
    pack = { id, got: order, best: order[order.length - 1].finish, x: W / 2, y: 0, ox: 0, oy: -HH * 0.7, vx: 0, vy: 0, h: 300, t: 0, open: 0, tear: 0, side: 1, tx: 0, ty: 0, press: 0, crush: 0, at: [0.5, 0.5], grab: null, auto: false, gone: false, body: { x: W / 2, y: -999, q: [0, 0, 0, 1] }, strip: { x: W / 2, y: -999, q: [0, 0, 0, 1] } };
    say(g.wave ? packOf(id).name : !g.first ? 'Second pack' : g.daily ? "Today's run" : g.start === 'HOUSE' ? '' : deckOf(g.start).name, g.first && g.daily ? 'Everyone plays the ' + deckOf(g.start).name + ' with the same cards today, and no upgrades.' + (book.day === g.daily ? ' Your best is wave ' + book.dayBest + '.' : '') : 'Pull a finger across the top to tear it open.');
    buttons(['Tear it open', tear, true], ...(g.first ? homeButtons([got, id]) : [])); fitPack();
}
function fitPack() { if (pack && !pack.open) { const [a, b] = packRoom(); pack.x = W / 2; pack.h = packH(); pack.y = (a + b) / 2; } }
// As big as fits between the words and the buttons, however many rows of those there are.
const packRoom = () => { const low = HH < 480, top = low ? 74 : 150, bot = HH - ($('do').offsetHeight || 60) - (low ? 14 : 32); return [top, bot]; }, packH = () => { const [a, b] = packRoom(); return Math.min(400, b - a, W * 1.05); };
function tear() { if (pack && !pack.open && mode === 'pack') { pack.auto = true; pack.grab = null; } }
function ripped() {
    const p = pack; g.first = false; p.open = 0.001; p.tear = 1; p.grab = null; p.auto = false; p.fresh = keep(b => H.collect(b, p.got)); p.strip = { ...p.strip, vx: p.side * 420, vy: -760, a: 0, z: 40 }; p.crush = 1;
    hiss(5200, 900, 0.22, 1, 0.8); tone(190, 52, 0.22, 0.9); tone(500, 1500, 0.3, 0.12, 'triangle', 0.05); if (p.best > 2) for (let i = 0; i < 6; i++) tone(1300 + i * 260, 1320 + i * 260, 0.4, 0.05, 'sine', 0.08 + i * 0.05); buzz([30, 30, 60]); shake = Math.max(shake, 0.7);
    const y = p.body.y - p.h * 0.37; for (let i = 0; i < 5; i++) screenBurst(p.body.x + (i - 2) * p.h * 0.15, y, 9, ['#ff6a2c', '#a3195c', '#fff', '#ffce54', lightOf(p.best)][i], 460); say(''); buttons();
}
function pull(x) {           // the tear follows the finger, and stays where it is let go of
    const p = pack, w = p.h * 0.72, at = clamp((x - p.body.x) / w + 0.5, 0, 1), d = (x - p.grab.last) / w; if (!d) return; if (!p.tear) p.side = Math.sign(d); const way = p.side > 0 ? at : 1 - at, was = p.tear;
    if (d * p.side > 0) p.tear = Math.max(p.tear, Math.min(way + 0.03, p.tear + Math.abs(d) * 2.4)); p.grab.last = x; torn(was);
}
function torn(was) {         // one small rip for every bit of the way
    const p = pack, w = p.h * 0.72, step = 0.022, n = Math.floor(p.tear / step) - Math.floor(was / step), x = p.body.x + p.side * (p.tear - 0.5) * w, y = p.body.y - p.h * 0.37;
    if (n > 0) { hiss(rand(2200, 5200) + p.tear * 1800, 1500, 0.045, 0.55, 1.4); if (Math.random() < 0.6) hiss(rand(600, 1100), 400, 0.03, 0.5, 1.5); buzz(6); p.crush = Math.min(1, p.crush + 0.12); screenBurst(x, y, 2, Math.random() < 0.5 ? '#fff' : lightOf(p.best), 200); p.oy += rand(-1.4, 1.4); }
    if (p.tear > 0.93 && !p.open) ripped();
}
function packDown(e) {
    const p = pack; if (p.open || p.auto) return; const x = e.clientX, y = e.clientY, w = p.h * 0.72, u = (x - p.body.x) / w + 0.5, v = (y - p.body.y) / p.h + 0.5; if (u < -0.35 || u > 1.35 || v < -0.16 || v > 1.05) return;
    p.grab = { id: e.pointerId, tear: v < 0.27, last: x, lx: x, ly: y, x0: x - p.ox, y0: y - p.oy, run: 0 }; if (!p.grab.tear) p.at = [clamp(u, 0.12, 0.88), clamp(v, 0.25, 0.9)]; for (let i = 0; i < 3; i++) crinkle(0.35); p.crush = Math.min(1, p.crush + 0.3); buzz(8);
}
function packMove(e) {
    const p = pack, q = p.grab; if (!q || q.id !== e.pointerId || p.open) return; const x = e.clientX, y = e.clientY, far = Math.hypot(x - q.lx, y - q.ly); q.lx = x; q.ly = y; if (q.tear) return pull(x);
    q.run += far; while (q.run > 9) { q.run -= 9; crinkle(0.26); buzz(3); p.crush = Math.min(1, p.crush + 0.05); if (q.run > 60) q.run = 0; } const w = p.h * 0.72; p.at = [clamp((x - p.body.x) / w + 0.5, 0.12, 0.88), clamp((y - p.body.y) / p.h + 0.5, 0.25, 0.9)];
}
function packUp() { const p = pack; if (p && p.grab) { p.grab = null; if (!p.open) crinkle(0.2); } }
function movePack(dt) {
    const p = pack; if (!p || p.gone) return; p.t += dt; const still = calm.matches, hold = p.grab && !p.grab.tear, tx = hold ? (p.grab.lx - p.grab.x0) * 0.75 : 0, ty = hold ? (p.grab.ly - p.grab.y0) * 0.75 : 0, k = 1 - Math.exp(-dt * 12);
    // A spring, so it swings back and wobbles when let go of.
    for (let i = 0; i < 2; i++) { const h = dt / 2; p.vx += ((tx - p.ox) * 230 - p.vx * 15) * h; p.vy += ((ty - p.oy) * 230 - p.vy * 15) * h; p.ox += p.vx * h; p.oy += p.vy * h; }
    if (still && !hold) p.ox = p.oy = p.vx = p.vy = 0; p.press += ((hold ? 1 : 0) - p.press) * (hold ? k : k * 0.7); p.crush *= Math.exp(-dt * 1.6);
    if (p.auto) { const was = p.tear; p.tear = Math.min(1, p.tear + dt * (still ? 6 : 1.7)); torn(was); }
    const look = p.grab ? [p.at[0] - 0.5, p.at[1] - 0.5] : [clamp((hover[0] - W / 2) / W, -0.5, 0.5), clamp((hover[1] - p.y) / HH, -0.5, 0.5)]; if (hover[0] < -900) look[0] = look[1] = 0;
    const idle = still || p.grab ? 0 : Math.sin(p.t * 1.7) * 0.07, pulling = p.grab && p.grab.tear || p.auto ? 1 : 0; p.ty += (look[0] * (hold ? 0.95 : 0.7) + idle + clamp(p.vx / 1400, -0.5, 0.5) - p.ty) * k; p.tx += (look[1] * (hold ? 0.8 : 0.5) + pulling * 0.12 + clamp(p.vy / 1600, -0.5, 0.5) - p.tx) * k;
    const q = qm(qz(idle * 0.3 - clamp(p.vx / 5000, -0.2, 0.2) - pulling * p.side * 0.035 * (0.4 + p.tear)), qm(qy(p.ty), qx(p.tx))), x = W / 2 + p.ox, y = p.y + p.oy;
    if (!p.open) { p.body = { x, y, q }; p.strip = { x, y, q, z: 2 }; return; }
    p.open += dt; const o = p.open, fall = Math.max(0, o - (still ? 0 : 0.3)); p.body = { x, y: y + fall * fall * 3400, q: qm(q, qx(fall * 0.8)) }; const s = p.strip; s.vy += 1900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += dt * 9; s.q = qm(qz(-p.side * s.a), qx(s.a * 0.7));
    if (o > 0.12 && !pile) deal(); if (o > 1.6) p.gone = true;
}

// ---------- the pile
function pileSpot() { const low = HH < 480, top = low ? 82 : underSign() + 6, small = Math.min(W / 5 * 1.2, HH * 0.17, 130), bot = (low ? 58 : 84) + small + 14; return { h: Math.min(HH - top - bot, W * 1.02, 420), y: top + (HH - top - bot) / 2, small, ty: HH - (low ? 58 : 84) - small / 2 }; }
function deal() {
    mode = 'reveal'; hover = [-999, -999]; const z = pileSpot(); pile = { at: 0, grab: null, done: false, pulse: 0 };
    shown = pack.got.map((card, i) => ({ card, isNew: pack.fresh?.includes(card), h: pack.h * 0.9, x: pack.body.x, y: pack.body.y + pack.h * 0.03, vx: 0, vy: 0, tx: 0, ty: 0, th: z.h, face: card.finish ? 0 : 1, up: !card.finish, lean: rand(-0.035, 0.035), spin: 0, a: 0, b: 0, glow: 0, off: 0 })); topCard();
}
const front = () => pile && !pile.done ? shown[pile.at] : null;
function topCard() {
    const s = front(); if (!s) return finishPile(); if (s.up) describe(s.card, s.isNew); else say(s.card.finish > 2 ? 'Something is glowing' : 'A shiny one', 'Drag it over to turn it.');
    const lastOne = pile.at === shown.length - 1; buttons([s.up ? lastOne ? 'See all five' : 'Next card' : 'Turn it over', () => s.up ? toss(s, rand(-1, 1), -1) : turnOver(s), true], ...(lastOne && s.up ? [] : [['Skip', finishPile]]));
}
function toss(s, dx = 0, dy = -1) {
    if (front() !== s || !s.up) return; const l = Math.hypot(dx, dy) || 1; s.vx = dx / l * 1500; s.vy = dy / l * 1500; s.loose = 0.16; s.spin = clamp(dx / l, -1, 1) * 9; pile.grab = null; pile.at++; hiss(900, 3800, 0.13, 0.7, 1.1); hiss(5200, 3000, 0.03, 0.4, 3); tone(300 + pile.at * 70, 420 + pile.at * 70, 0.06, 0.16, 'triangle'); buzz(12); topCard();
}
function turnOver(s) { if (!s.up && !s.auto) { s.auto = true; pile.grab = null; } }
function shone(s) {          // the moment a shiny one is over
    const n = s.card.finish; s.up = true; s.auto = false; s.glow = 0.75; pile.pulse = 1; shake = Math.max(shake, 0.25 * n); for (let i = 0; i < n + 1; i++) screenBurst(s.x, s.y, 12 + n * 9, n === 3 ? ['#ffce54', '#fff0a8'][i % 2] : SHINE[(i + n) % 5], 420 + n * 110);
    tone(110, 50, 0.3, 0.5); [0, 4, 7, 11, 14, 19].slice(0, n + 2).forEach((x, i) => tone(587 * 2 ** (x / 12), 589 * 2 ** (x / 12), 0.5, 0.14, 'triangle', i * 0.075)); buzz([20, 20, 25 * n]); topCard();
}
function finishPile() { if (!pile || pile.done) return; pile.done = true; pile.grab = null; const best = shown[shown.length - 1], unseen = shown.some(s => !s.up); shown.forEach(s => { s.up = true; s.auto = false; s.loose = 0; }); if (unseen) { screenBurst(W / 2, HH / 2, 30 + best.card.finish * 12, lightOf(best.card.finish), 460); tone(660, 670, 0.35, 0.13, 'triangle'); tone(990, 1000, 0.4, 0.12, 'triangle', 0.09); } layReveal(); describe(best.card, best.isNew); revealed(); }
function layReveal() {
    const z = pileSpot(), wide = W > HH * 1.05, top = HH < 480 ? 74 : underSign() + 8, bot = HH < 480 ? 66 : 96, room = HH - top - bot, h = wide ? Math.min(room * 0.86, W / 5 * 1.2, 330) : Math.min(room / 2 * 0.92, W / 3 * 1.27);
    shown.forEach((s, i) => {
        if (pile.done) { const row = wide || i < 3 ? 0 : 1, n = wide ? 5 : row ? 2 : 3, k = row ? i - 3 : i; s.th = h; s.tx = W / 2 + (k - (n - 1) / 2) * h * 0.72 * 1.07; s.ty = top + (wide ? room / 2 : room * (row ? 0.75 : 0.25)); }
        else if (i < pile.at) { s.th = z.small; s.tx = W / 2 + (i - 2) * z.small * 0.78; s.ty = z.ty; } else { const under = i - pile.at; s.th = z.h; s.tx = W / 2 + under * 2; s.ty = z.y + under * 5; }
    });
}
function pileDown(e) {
    if (!pile) return; const x = e.clientX, y = e.clientY; if (pile.done) { const s = shown.find(s => Math.abs(x - s.tx) < s.th * 0.37 && Math.abs(y - s.ty) < s.th * 0.51); if (s) { describe(s.card, s.isNew); hiss(1500, 3000, 0.05, 0.3); s.glow = 0.12; } return; }
    const s = front(); if (!s || s.auto) return; if (Math.abs(x - s.x) > s.h * 0.45 || Math.abs(y - s.y) > s.h * 0.6) return; pile.grab = { id: e.pointerId, x, y, x0: s.x - x, y0: s.y - y, sx: x, sy: y, path: [[x, y, e.timeStamp]], gy: clamp((y - s.y) / s.h, -0.5, 0.5), tick: Math.round(s.face * 12), from: s.face }; hiss(2600, 3800, 0.04, 0.25, 2); buzz(5);
}
function pileMove(e) {
    if (pile && pile.done) { if (e.pointerType === 'touch') return; const s = shown.find(s => Math.abs(e.clientX - s.tx) < s.th * 0.36 && Math.abs(e.clientY - s.ty) < s.th * 0.5); if (s) peek(s, () => describe(s.card, s.isNew)); else unpeek(); return; }
    const q = pile && pile.grab, s = front(); if (!q || !s || q.id !== e.pointerId) return; q.x = e.clientX; q.y = e.clientY; q.path.push([q.x, q.y, e.timeStamp]); while (q.path.length > 2 && e.timeStamp - q.path[0][2] > 90) q.path.shift(); if (s.up) return;
    // Turned by hand, with a click for every notch of the way.
    q.way ||= Math.sign(q.x - q.sx); s.way = q.way || 1; s.face = clamp(q.from + (q.x - q.sx) * s.way / (s.h * 0.62), 0, 1); const n = Math.floor(s.face * 12); if (n !== q.tick) { q.tick = n; tone(420 + n * 60, 440 + n * 60, 0.03, 0.12, 'square'); buzz(5 + n); } if (s.face > 0.8) { pile.grab = null; shone(s); }
}
function pileUp(e) {
    const q = pile && pile.grab, s = front(); if (!q || !s || q.id !== e.pointerId) return; pile.grab = null; const far = Math.hypot(q.x - q.sx, q.y - q.sy); if (e.type !== 'pointerup') return;
    if (!s.up) { if (far < 9 || s.face > 0.42) turnOver(s); return; } const a = q.path[0], t = Math.max(8, e.timeStamp - a[2]), vx = (e.clientX - a[0]) / t, vy = (e.clientY - a[1]) / t; if (far < 9) toss(s, rand(-0.4, 0.4), -1); else if (Math.hypot(vx, vy) > 0.35 || far > s.h * 0.3) toss(s, Math.hypot(vx, vy) > 0.2 ? vx : q.x - q.sx, Math.hypot(vx, vy) > 0.2 ? vy : q.y - q.sy); else hiss(1800, 900, 0.05, 0.25);
}
function pileCards(put, dt) {
    if (!pile) return; layReveal(); const k = 1 - Math.exp(-dt * 13), topOne = front(), draws = []; pile.pulse *= Math.exp(-dt * 3); pile.gleam = topOne && !topOne.up ? topOne.card.finish : 0;
    shown.forEach((s, i) => {
        const q = s === topOne && pile.grab, mine = q && s.up; s.h += (s.th - s.h) * k;
        if (s.loose > 0) { s.loose -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.off += s.spin * dt; } else { const gx = mine ? q.x + q.x0 : s.tx, gy = mine ? q.y + q.y0 : s.ty, kk = mine ? 1 - Math.exp(-dt * 45) : k, px = s.x, py = s.y; s.x += (gx - s.x) * kk; s.y += (gy - s.y) * kk; s.vx = (s.x - px) / Math.max(dt, 0.004); s.vy = (s.y - py) / Math.max(dt, 0.004); s.off += -s.off * k * 0.8; }
        if (s.auto) { s.way ||= 1; const was = s.face; s.face = Math.min(1, s.face + dt * (calm.matches ? 8 : 0.55 + s.face * 3.2)); if (Math.floor(was * 12) !== Math.floor(s.face * 12)) tone(420 + s.face * 720, 440 + s.face * 720, 0.03, 0.12, 'square'); if (s.face > 0.8) shone(s); }
        else if (s.up) s.face += (1 - s.face) * k; else if (!q) s.face += -s.face * k;
        s.glow *= Math.exp(-dt * 3.4); const near = (pile.done || s === topOne) && !q && Math.abs(hover[0] - s.x) < s.h * 0.4 && Math.abs(hover[1] - s.y) < s.h * 0.55, sway = calm.matches || !(pile.done || s === topOne) ? 0 : Math.sin(now * 1.4 + i * 1.7) * 0.09, tense = !s.up && s === topOne && !calm.matches ? s.card.finish * (0.004 + s.face * 0.03) : 0;
        s.a += ((mine ? clamp(s.vx / 1100, -0.75, 0.75) : near ? (hover[0] - s.x) / s.h * 1.1 : sway) - s.a) * k; s.b += ((mine ? clamp(s.vy / 1100, -0.6, 0.6) + q.gy * 0.3 : near ? (hover[1] - s.y) / s.h * 0.8 : sway * 0.6) - s.b) * k;
        const lean = pile.done || i < pile.at ? 0 : s === topOne ? (mine ? clamp(s.vx / 4000, -0.25, 0.25) * -(q.gy * 2 || 0.3) : 0) : s.lean, z = Math.sin(clamp(s.face, 0, 1) * Math.PI) * (s === topOne ? 130 : 0) + (mine ? 40 : 0);
        draws.push([i < pile.at || pile.done ? i : 20 - i, () => put(s.x + rand(-1, 1) * tense * 60, s.y + rand(-1, 1) * tense * 60, z, { q: qm(qz(lean + s.off), qm(qy(-(1 - s.face) * Math.PI * (s.way || 1) + s.a), qx(s.b))), h: s.h, cell: s.card.kind, finish: s.card.finish, glow: s.glow + (i > pile.at && !pile.done ? -0.1 * Math.min(2, i - pile.at) : 0) })]);
    });
    draws.sort((a, b) => a[0] - b[0]).forEach(d => d[1]());
}

// ---------- light, over the top
function packOver(real) {
    const p = pack; if (p && !p.gone && (mode === 'pack' || mode === 'reveal')) {
        const w = p.h * 0.72, b = p.body, color = lightOf(p.best), strong = 0.35 + p.best * 0.16;
        if (p.tear > 0.01 && p.open < 0.5) { // light comes out of the part that is open
            const a = p.side > 0 ? -w / 2 : w / 2, z = a + p.side * p.tear * w, tall = p.h * (0.18 + p.tear * 0.5 + (p.open ? 0.5 : 0)); o2.save(); o2.translate(b.x, b.y - p.h * 0.365); o2.globalCompositeOperation = 'lighter'; const f = o2.createLinearGradient(0, 0, 0, -tall); f.addColorStop(0, color); f.addColorStop(1, 'transparent'); o2.fillStyle = f;
            for (let i = 0; i < 7; i++) { const c = mix(a, z, (i + 0.5) / 7), t = Math.abs(z - a) / 9, lean = (c / w) * p.h * 0.55 + Math.sin(now * 1.7 + i * 2) * 14; o2.globalAlpha = strong * (0.35 + 0.3 * Math.sin(now * 5 + i * 1.9)) * (p.open ? clamp(1 - p.open * 2, 0, 1) : 1); o2.beginPath(); o2.moveTo(c - t, 0); o2.lineTo(c + t, 0); o2.lineTo(c + lean + t * 2.4, -tall); o2.lineTo(c + lean - t * 2.4, -tall); o2.fill(); }
            o2.restore();
        }
        if (p.open > 0 && p.open < 0.35 && !calm.matches) { const r = p.h * (0.4 + p.open * 3), f = o2.createRadialGradient(b.x, b.y - p.h * 0.36, 0, b.x, b.y - p.h * 0.36, r); f.addColorStop(0, color); f.addColorStop(1, 'transparent'); o2.globalAlpha = (1 - p.open / 0.35) * 0.55; o2.fillStyle = f; o2.fillRect(0, 0, W, HH); }
        if (!p.open && !p.tear && !p.grab && p.t > 0.7) { // where to pull
            const t = calm.matches ? 0.5 : (p.t * 0.55) % 1.4, x = b.x + (clamp(t, 0, 1) - 0.5) * w * 1.02, y = b.y - p.h * 0.372; o2.globalAlpha = calm.matches ? 0.8 : clamp(Math.min(t * 6, (1.15 - t) * 6), 0, 0.95); o2.strokeStyle = '#fff'; o2.lineWidth = 3; o2.lineCap = 'round'; o2.setLineDash([2, 8]); o2.beginPath(); o2.moveTo(b.x - w * 0.51, y); o2.lineTo(x - 12, y); o2.stroke(); o2.setLineDash([]); o2.fillStyle = '#fff'; o2.beginPath(); o2.moveTo(x + 13, y); o2.lineTo(x - 5, y - 11); o2.lineTo(x - 5, y + 11); o2.fill(); o2.lineCap = 'butt';
        }
    }
    if (mode === 'reveal' && pile) { const s = pile.at < shown.length ? shown[pile.at] : null; if (pile.gleam && s) rim(s, 0.35 + 0.15 * Math.sin(now * 5) + s.face * 0.7); if (pile.pulse > 0.02 && s) rim(s, pile.pulse * 1.2); for (const s of shown) if (s.isNew && s.up && s.face > 0.6 && (pile.done || shown.indexOf(s) <= pile.at)) tag('New', s.x + s.h * 0.27, s.y - s.h * 0.5, clamp(s.h * 0.09, 13, 24)); }
}
function rim(s, a) { // a glow round the outside of a card
    const c = lightOf(s.card.finish), h = s.h, w = Math.max(6, Math.abs(Math.cos(s.face * Math.PI)) * h * 0.72); a *= clamp((Math.abs(Math.cos(s.face * Math.PI)) - 0.55) * 4, 0, 1); if (a < 0.02) return; o2.save(); o2.globalAlpha = clamp(a, 0, 1); o2.shadowColor = c; o2.shadowBlur = h * (0.08 + s.card.finish * 0.035); o2.strokeStyle = c; o2.lineWidth = 3; o2.beginPath(); o2.roundRect(s.x - w / 2, s.y - h / 2, w, h, Math.min(w / 2, h * 0.045)); o2.stroke(); o2.stroke(); o2.restore();
}
