'use strict';
// House Edge: the basement. Every menu is somewhere in it: the store is a rack against the wall with somebody behind it, your deck lies
// on the card table, upgrades hang on the pegboard, dares are pinned to the cork and the binder is on the carpet. The main menu is the
// whole room, and the things in it are the buttons. Shares its names with house-edge.html.
const PLACE = { lobby: 'den', shop: 'rack', deck: 'table', bet: 'table', tree: 'pegs', board: 'rack', binder: 'rug', dares: 'cork' };
const placeNow = () => mode === 'shop' && g.picking() ? 'table' : mode === 'board' && board.items.length < 2 ? 'table' : PLACE[mode];
// How big a painted pixel is. Held upright the room is 300 of them across, on its side about 590.
const grid = () => W > HH * 0.95 ? Math.min(W / 587, HH / 330) : Math.min(W / 300, HH / 500);
const spots9 = new Map();       // the pictures, already on the graphics card
let hungAt = '', cameFrom = '', arrive = 1, placeVao = null;

// ---------- showing one
SRC.place = [`in vec2 at; uniform vec2 fit; uniform float zoom, up, time; out vec2 uv, s; flat out float f; void main(){ s = at; f = 0.035 * sin(time * 1.7) + 0.02 * sin(time * 7.3) * step(0.93, sin(time * 0.61)); uv = ((at - 0.5) * vec2(1.0, up) / zoom + 0.5) * fit; gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0); }`,
    `in vec2 uv, s; flat in float f; uniform sampler2D art; uniform vec3 lamp; uniform float alpha; out vec4 o; void main(){ vec3 c = texture(art, uv).rgb; vec2 d = (s - lamp.xy) * vec2(lamp.z, 1.0); c *= 1.0 + f * smoothstep(0.9, 0.0, length(d)); o = vec4(c, 1.0) * alpha; }`];
function placeTex(name) {
    // The rack and the boards are built round what is on them, so they are painted again when that moves.
    const at = name === 'rack' ? rackRows().map(r => Math.round(r.y) + '/' + Math.round(r.h)).join() : name === 'den' ? book.perks.length : '', key = [name, W, HH, at].join(); let t = spots9.get(key); if (t) return t;
    if (!(NEEDS[name] ? NEEDS[name]() : ['mats', 'bits']).map(shot).every(Boolean)) { t = spots9.get('blank'); if (!t) { const k = document.createElement('canvas'); k.width = k.height = 4; const c = k.getContext('2d'); c.fillStyle = '#2a170d'; c.fillRect(0, 0, 4, 4); spots9.set('blank', t = { tex: texture(k), fit: [1, 1] }); } return t; }       // still on its way
    for (const [k, v] of spots9) if (k.split(',')[0] === name) { gl.deleteTexture(v.tex); spots9.delete(k); }
    const u = grid(), k = document.createElement('canvas'), w = k.width = Math.ceil(W / u), h = k.height = Math.ceil(HH / u), c = k.getContext('2d'); bits2.seed = 7; SPOT[name](c, w, h, u, W / 2 / u); if (name === 'den') denPic = k;
    const tex = texture(k); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    t = { tex, fit: [W / u / w, HH / u / h] }; spots9.set(key, t); return t;
}
const hang = (name, alpha, zoom = 1) => { const t = placeTex(name); if (name === 'den' && t !== spots9.get('blank')) drawProps(t); sheet9(t, alpha, zoom, name); };
function sheet9(t, alpha, zoom, name, up = 1) {
    const P = prog.place; if (!placeVao) { placeVao = gl.createVertexArray(); gl.bindVertexArray(placeVao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); const a = P.a('at'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); }
    gl.useProgram(P.p); gl.bindVertexArray(placeVao); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform2fv(P.u.fit, t.fit); gl.uniform1f(P.u.up, up); gl.uniform1f(P.u.zoom, zoom); gl.uniform1f(P.u.alpha, alpha); gl.uniform1f(P.u.time, calm.matches || up < 0 ? 0 : now); gl.uniform3f(P.u.lamp, 0.5, name === 'den' ? 0.3 : 0.3, W / HH); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
// Going from one place to another: the new one comes up a step closer, over the old one.
function placeDraw(name, alpha) {
    if (name !== hungAt) { cameFrom = alpha >= 1 && hungAt ? hungAt : ''; hungAt = name; arrive = cameFrom && !calm.matches ? 0 : 1; } arrive = Math.min(1, arrive + 0.11); const e = 1 - (1 - arrive) ** 2;
    if (arrive < 1 && cameFrom) { hang(cameFrom, 1, 1 + e * 0.08); hang(name, e, 0.94 + e * 0.06 < 1 ? 1.08 - e * 0.08 : 1); } else hang(name, alpha);
}
const forgetPlaces = () => { ['den-' + shape9(), 'loose-' + shape9(), 'far-' + shape9(), 'mats', 'bits', 'keeper'].forEach(shot); spots9.clear(); placeVao = pane9 = null; hungAt = cameFrom = ''; arrive = 1; };

// ---------- the fight, in the same big pixels
// The table and everything on it is drawn twice too big for the grid, averaged down so the edges are soft, then blown up hard. The cards in
// your hand go on after, at full size.
let pane9 = null; const grain9 = () => grid() * 0.8;        // a touch finer than the rooms, or the far dice lose their faces
function small() {
    const w = Math.ceil(W / grain9()), h = Math.ceil(HH / grain9()); if (!pane9 || pane9.w !== w || pane9.h !== h) {
        if (pane9) { for (const f of [pane9.big, pane9.out]) { gl.deleteFramebuffer(f.f); gl.deleteTexture(f.tex); } gl.deleteRenderbuffer(pane9.deep); }
        const make = (w2, h2, sharp) => { const tex = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w2, h2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, sharp ? gl.NEAREST : gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { f, tex }; };
        pane9 = { w, h, out: make(w, h, true), big: make(w * 2, h * 2) }; pane9.deep = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, pane9.deep); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w * 2, h * 2); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pane9.deep);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, pane9.big.f); gl.viewport(0, 0, pane9.w * 2, pane9.h * 2); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
}
function large() {
    const { w, h } = pane9; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, pane9.big.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, pane9.out.f); gl.blitFramebuffer(0, 0, w * 2, h * 2, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); sheet9({ tex: pane9.out.tex, fit: [1, 1] }, 1, 1, 'fight', -1); gl.enable(gl.BLEND);
}

// ---------- the pictures
// The basement was built in Blender and shot small, so every pixel here is one of the game's big ones. den and far are whole rooms, one held
// upright (p) and one on its side (w). The other places change size with what is in them, so they are put together out of MATS and BITS.
const MATS = {wall: [0, 0, 840, 480], felt: [841, 0, 480, 480], cork: [1322, 0, 480, 480], pegs: [0, 481, 480, 480], rug: [481, 481, 480, 480], floor: [962, 481, 331, 331], leather: [1294, 481, 320, 320], bench: [0, 962, 840, 90]};
const BITS = {posts: [0, 0, 70, 480], saw: [71, 0, 66, 150], pilea: [138, 0, 110, 150], pileb: [249, 0, 110, 150], hammer: [360, 0, 60, 140], bars: [0, 481, 840, 100], pad: [0, 582, 72, 88], pliers: [73, 582, 40, 84], bowl: [114, 582, 80, 80], stockb: [195, 582, 150, 76], stocka: [346, 582, 150, 70], open: [497, 582, 96, 66], mug: [594, 582, 70, 60], cassette: [665, 582, 72, 54], snapa: [738, 582, 40, 46], snapb: [779, 582, 40, 46], dice: [820, 582, 60, 44], tape: [0, 671, 44, 44], tin: [45, 671, 42, 42], note1: [88, 671, 40, 36], note2: [129, 671, 40, 36], note3: [170, 671, 40, 36], ring: [211, 671, 34, 26], pencil: [246, 671, 80, 24], capr: [327, 671, 24, 24], capt: [352, 671, 24, 24], capy: [377, 671, 24, 24], ruler: [402, 671, 126, 20], pinr: [529, 671, 16, 16], pinb: [546, 671, 16, 16], piny: [563, 671, 16, 16]};
const SHOT = { w: {room: [28, 216, 107, 184], dares: [141, 216, 128, 86], today: [274, 254, 40, 50], binder: [321, 240, 122, 61], tree: [473, 215, 132, 88], table: [402, 585, 0], bulb: [380, 189], chips: [[500, 240], [499, 276], [528, 240], [527, 276], [556, 240], [555, 276], [585, 240], [583, 276]], cal: [275, 256, 38, 46], cr: [8]},
    p: {room: [49, 323, 72, 158], dares: [54, 214, 107, 76], today: [182, 226, 35, 48], binder: [129, 309, 107, 58], tree: [239, 214, 107, 76], table: [476, 373, 0], bulb: [200, 181], chips: [[260, 235], [260, 266], [282, 235], [282, 266], [304, 235], [304, 266], [326, 235], [326, 266]], cal: [183, 229, 33, 42], cr: [7]} };         // where things ended up in the picture
// The shopkeeper is got ready a little at a time once the picture is in, so that no one frame waits for it.
const shots = {}; const shot = name => { if (!shots[name]) { const i = shots[name] = new Image(); i.onload = () => { i.ok = true; for (const t of spots9.values()) gl.deleteTexture(t.tex); spots9.clear(); if (name === 'keeper') Object.keys(HEADS).forEach((pose, n) => setTimeout(() => surface(pose), n * 30)); }; i.onerror = () => setTimeout(() => { delete shots[name]; }, 4000); i.src = 'images/house-edge/' + name + '.webp'; } return shots[name].ok ? shots[name] : null; };
const shape9 = () => W > HH * 0.95 ? 'w' : 'p', NEEDS = { den: () => ['den-' + shape9(), 'loose-' + shape9()], far: () => ['far-' + shape9()] };
// Lay a material over an area. Every other piece is turned over, so the edges meet.
function lay(c, name, x, y, w, h, flip = true) {
    const [sx, sy, sw, sh] = MATS[name], art = shots.mats; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); if (w <= 0 || h <= 0) return; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    for (let j = 0; j * sh < h; j++) for (let i = 0; i * sw < w; i++) { const fx = flip && i % 2, fy = flip && j % 2; c.save(); c.translate(x + i * sw + (fx ? sw : 0), y + j * sh + (fy ? sh : 0)); c.scale(fx ? -1 : 1, fy ? -1 : 1); c.drawImage(art, sx, sy, sw, sh, 0, 0, sw, sh); c.restore(); } c.restore();
}
const bit = (c, name, x, y) => { const [a, b, w, h] = BITS[name]; c.drawImage(shots.bits, a, b, w, h, Math.round(x - w / 2), Math.round(y - h / 2), w, h); };       // x and y are its middle
// The props on the lower shelves have transparent margins and slightly different
// baselines in the atlas. Align the painted bottoms, not the sprite rectangles.
// Let the steel front lip cover the last two pixels so nothing floats above it.
function shelfStock(c, name, x, y) {
    const [sx, sy, w] = BITS[name], left = Math.round(x - w / 2);
    const parts = name === 'stockb' ? [[0, 65, 66], [65, 85, 69]] : [[0, 150, 62]];
    for (const [offset, width, bottom] of parts) c.drawImage(shots.bits, sx + offset, sy, width, bottom, left + offset, y + 2 - bottom, width, bottom);
}
// Lengths of rail: how far down the strip each one is, and how thick.
const RAIL = { wood: [4, 16, 4, 16], pad: [27, 20, 25, 20], steel: [54, 16, 51, 15], pipe: [79, 14] };
function across(c, kind, x, y, w) { const [a, b] = BITS.bars, [o, t] = RAIL[kind]; x = Math.round(x); y = Math.round(y); for (let i = 0; i < w; i += 780) { const n = Math.min(780, Math.round(w) - i); c.drawImage(shots.bits, a + 20, b + o, n, t, x + i, y, n, t); } return t; }
function down(c, kind, x, y, h) { const [a, b] = BITS.posts, [, , o, t] = RAIL[kind]; x = Math.round(x); y = Math.round(y); for (let i = 0; i < h; i += 450) { const n = Math.min(450, Math.round(h) - i); c.drawImage(shots.bits, a + o, b + 10, t, n, x, y + i, t, n); } return t; }
const dusk = (c, x, y, w, h, r = 8) => { for (let i = r; i > 0; i -= 2) { c.fillStyle = '#0c060420'; c.fillRect(x - i + 3, y - i + 5, w + i * 2, h + i * 2); } };
// One lamp, and what it does not reach goes blue. On a wall the light comes down from above it (wall), on a table it is a pool.
function lamplight(c, w, h, x, y, r, dark = 0.8, wall = false) {
    const pool = (px, py, wide, tall, stops) => { c.save(); c.translate(px, py); c.scale(wide, tall); const f = c.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [k, t] of stops) f.addColorStop(k, t); c.fillStyle = f; c.fillRect(-px / wide - 1, -py / tall - 1, w / wide + 2, h / tall + 2); c.restore(); };
    c.save(); c.globalCompositeOperation = 'multiply'; const far = Math.max(w, h) * dark; pool(x, y, Math.min(far, w * (wall ? 0.68 : 0.8)), Math.min(far, h * (wall ? 0.88 : 1)), [[0, '#fff8ea'], [0.35, wall ? '#e6ccbe' : '#f2d8bd'], [0.7, '#87769c'], [1, '#2e2a5c']]);
    c.globalCompositeOperation = 'lighter'; pool(x, y, r * 1.15, r * 0.95, [[0, '#ffc06a30'], [0.45, '#ffae5a16'], [1, '#ff9a3c00']]);
    if (wall) { pool(x, 0, w * 0.46, h * 0.62, [[0, '#ffd08a3c'], [0.5, '#ffb86a18'], [1, '#ff9a3c00']]); for (const [k, t] of [[0.30, '#ffdca009'], [0.2, '#ffdca00c'], [0.11, '#ffdca010']]) bits2.poly(c, t, x - 10, 0, x + 10, 0, x + w * k, h, x - w * k, h); } c.restore();
}
function board9(c, name, x, y, w, h) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); dusk(c, x - 12, y - 12, w + 24, h + 24); lay(c, name, x, y, w, h); c.fillStyle = '#0c060450'; c.fillRect(x, y, w, 4); c.fillRect(x, y, 3, h); down(c, 'wood', x - 13, y - 8, h + 16); down(c, 'wood', x + w - 3, y - 8, h + 16); across(c, 'wood', x - 13, y - 13, w + 26); across(c, 'wood', x - 13, y + h - 3, w + 26); }
const tape = (c, x, y, w, h, r = 0) => { c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = '#0c060430'; c.fillRect(-w / 2, -h / 2 + 1, w, h); c.fillStyle = '#e6d5a2'; c.fillRect(-w / 2, -h / 2, w, h); c.fillStyle = '#f6eac2'; c.fillRect(-w / 2, -h / 2, w, 1); c.fillStyle = '#c4ae74'; for (let i = -h / 2; i < h / 2; i += 2) { c.fillRect(-w / 2, i, 1, 1); c.fillRect(w / 2 - 1, i + 1, 1, 1); } c.restore(); };
// A rack with goods on it: one board to every row.
let racked = [{ y: 300, h: 100, l: 40, r: 300 }];
function rackRows() {
    const at = mode === 'board' && board ? board.items.map((_, i) => boardAt(i)) : mode === 'shop' ? g.shelf.map((_, i) => shelfAt(i)) : []; if (!at.length) return racked; const rows = new Map(); for (const [x, y, h] of at) { const k = Math.round(y), r = rows.get(k) || { y, h, l: 1e9, r: -1e9 }; r.l = Math.min(r.l, x - h * 0.44); r.r = Math.max(r.r, x + h * 0.44); rows.set(k, r); } return racked = [...rows.values()];
}
const rackTop = () => { const r = rackRows()[0]; return r ? r.y - r.h / 2 - (HH < 480 ? 8 : 14) : 200; };
const SPOT = {
    rack(c, w, h, u, cx) {
        lay(c, 'wall', 0, 0, w, h); const rows = rackRows(), l = Math.round(Math.max(11, Math.min(...rows.map(r => r.l)) / u - 6)), r = Math.round(Math.min(w - 11, Math.max(...rows.map(k => k.r)) / u + 6)), top = Math.round(rackTop() / u);
        c.fillStyle = '#0c060450'; c.fillRect(0, 46 / u + 20, w, 5); across(c, 'pipe', 0, 46 / u + 8, w); if (l > 90) { bit(c, 'pilea', l - 58, h - 66); bit(c, 'pileb', r + 58, h - 66); }
        dusk(c, l - 4, top, r - l + 8, h, 12); c.fillStyle = '#24150e'; c.fillRect(l, top, r - l, h); c.save(); c.globalAlpha = 0.32; lay(c, 'wall', l, top, r - l, h); c.restore(); const lit = [];
        // The boards stop inside the posts, and the posts stand a little proud of the top board, with a plastic cap on each.
        const post = x => { down(c, 'steel', x, top - 13, h); c.fillStyle = INK; c.fillRect(x - 1, top - 17, 17, 6); c.fillStyle = '#4a4640'; c.fillRect(x, top - 16, 15, 4); c.fillStyle = '#7d776c'; c.fillRect(x, top - 16, 15, 1); }, bolt = (x, y) => { c.fillStyle = INK; c.fillRect(x + 5, y + 5, 5, 5); c.fillStyle = '#c9c2a4'; c.fillRect(x + 6, y + 6, 3, 3); c.fillStyle = '#fff6d8'; c.fillRect(x + 6, y + 6, 1, 1); }, boards = [];
        const lip = y => { c.fillStyle = shade(c, 0, y + 14, 0, y + 34, '#0c0604b8', '#0c060400'); c.fillRect(l, y + 14, r - l, 20); across(c, 'steel', l - 6, y, r - l + 12); boards.push(y); }; lip(top - 9); for (const k of rows) { const y = Math.round((k.y + k.h * 0.5) / u); c.fillStyle = shade(c, 0, y - 12, 0, y, '#0c060400', '#0c060490'); c.fillRect(l, y - 12, r - l, 12); c.fillStyle = '#0c060480'; for (const [x, cy, ch] of (mode === 'shop' ? g.shelf.map((_, i) => shelfAt(i)) : [])) { if (Math.round(cy) !== Math.round(k.y)) continue; c.beginPath(); c.ellipse(x / u, y - 1, ch * 0.32 / u, 3, 0, 0, 7); c.fill(); } lip(y - 1); }
        // Below what is for sale: shelves of what is not.
        const last = rows[rows.length - 1], mid = Math.round(cx), clip = Math.round((last.y + last.h * 0.5) / u) + 14; c.save(); c.beginPath(); c.rect(l, clip, r - l, h); c.clip(); for (let y = Math.round((last.y + last.h * 0.5) / u) + 82, n = 0; y < h + 60; y += 84, n++) {
            const count = Math.max(0, Math.floor((r - l - 18) / 150));
            // A narrow painted top surface connects the props to the front of the shelf.
            c.fillStyle = '#555047'; c.fillRect(l, y - 4, r - l, 4); c.fillStyle = '#736c5c'; c.fillRect(l, y - 1, r - l, 1);
            for (let i = 0; i < count; i++) { const name = (i + n) % 2 ? 'stockb' : 'stocka'; shelfStock(c, name, mid + (i - (count - 1) / 2) * 150, y); } c.fillStyle = '#1a0c0870'; c.fillRect(l, y - 68, r - l, 68); lip(y); } c.restore();
        c.fillStyle = '#0c0604'; for (const x of [l - 9, r - 6]) { c.globalAlpha = 0.45; c.fillRect(x + 15, top + 6, 5, h); c.globalAlpha = 1; } for (const x of [l - 9, r - 6]) { post(x); for (const y of boards) bolt(x, y); }
        const roof = 46 / u + 24; if (w > 420 && top - roof > 62) { const x = Math.min(w - 62, r - 58), y = Math.round(roof + 30); bit(c, 'open', x, y); lit.push([x, y]); }
        lamplight(c, w, h, cx, h * 0.4, Math.min(w, h) * 0.62, 0.9, true);
        for (const [x, y] of lit) { c.save(); c.globalCompositeOperation = 'lighter'; const f = c.createRadialGradient(x, y, 4, x, y, 90); f.addColorStop(0, '#ff4a7a50'); f.addColorStop(1, '#ff4a7a00'); c.fillStyle = f; c.fillRect(x - 90, y - 90, 180, 180); c.restore(); bit(c, 'open', x, y); }
    },
    table(c, w, h, u, cx) {
        lay(c, 'floor', 0, 0, w, h, false); c.fillStyle = '#0c0604a0'; c.fillRect(0, 0, w, h); const low = HH < 480, wide = w > 420, top = Math.round((low ? 44 : 54) / u), half = Math.round(wide ? Math.min(w / 2 - 14, 282) : w / 2 + 20), x = Math.round(cx - half), z = half * 2;
        dusk(c, x, top, z, h, 14); lay(c, 'felt', x + 10, top + 10, z - 20, h); c.fillStyle = '#0c060448'; c.fillRect(x + 10, top + 18, z - 20, 5); c.fillRect(x + 17, top + 18, 5, h); down(c, 'pad', x - 1, top + 8, h); down(c, 'pad', x + z - 19, top + 8, h); across(c, 'pad', x - 1, top, z + 2);
        // Printed on the cloth: a line just inside the rail, and the house's mark where the cards are not.
        c.save(); c.strokeStyle = c.fillStyle = '#d8b84a'; c.globalAlpha = 0.34; c.lineWidth = 1.5; const e = wide ? 34 : 27, q = 46; c.beginPath(); c.moveTo(x + e, h); c.lineTo(x + e, top + e + q); c.quadraticCurveTo(x + e, top + e, x + e + q, top + e); c.lineTo(x + z - e - q, top + e); c.quadraticCurveTo(x + z - e, top + e, x + z - e, top + e + q); c.lineTo(x + z - e, h); c.stroke();
        if (!low) { const y = Math.round(wide ? h * 0.56 : h * 0.72), k = wide ? 1 : 0.82; c.beginPath(); c.ellipse(cx, y, 96 * k, 40 * k, 0, 0, 7); c.stroke(); c.beginPath(); c.ellipse(cx, y, 90 * k, 35 * k, 0, 0, 7); c.stroke(); c.font = Math.round(25 * k) + 'px HouseBig, Georgia'; c.textAlign = 'center'; c.fillText('House Edge', Math.round(cx), y + 8 * k | 0); for (const n of [-1, 1]) bits2.poly(c, '#d8b84a', cx + n * 96 * k, y - 6, cx + n * 96 * k + 5, y, cx + n * 96 * k, y + 6, cx + n * 96 * k - 5, y); } c.restore();
        const L = (k, a, b) => bit(c, k, a, b); if (wide && !low) { L('bowl', x + z - 62, top + 62); L('mug', x + 62, top + 56); L('capr', x + 104, top + 42); L('pad', x + 62, h - 66); L('pencil', x + 128, h - 30); L('cassette', x + z - 66, h - 44); L('capt', x + z - 116, h - 26); L('dice', x + z - 92, h - 92); } else if (!low) { L('capr', 14, top + 34); L('capt', 30, top + 28); L('pencil', w - 40, top + 32); L('dice', 46, h * 0.88); L('capy', w - 38, h * 0.66); }
        lamplight(c, w, h, cx, h * 0.42, Math.min(w, h) * 0.66);
    },
    pegs(c, w, h, u, cx) {
        lay(c, 'wall', 0, 0, w, h); const low = HH < 480, a = nodeAt(0), b = nodeAt(H.PERKS.length - 1), x0 = Math.max(12, (a[0] - a[2] * 0.5) / u - 22), x1 = Math.min(w - 12, (b[0] + b[2] * 0.5) / u + 22), y0 = Math.max((low ? 54 : 64) / u, (a[1] - a[2] / 2 - (low ? 30 : 42)) / u), bench = Math.round((HH - (low ? 58 : 74)) / u);
        board9(c, 'pegs', x0, y0, x1 - x0, h - y0); if (x0 > 76) { bit(c, 'saw', x0 - 50, h * 0.42); bit(c, 'hammer', x1 + 52, h * 0.42); bit(c, 'pliers', x0 - 52, h * 0.42 + 122); bit(c, 'tape', x1 + 50, h * 0.42 + 104); }
        c.fillStyle = '#0c060470'; c.fillRect(0, bench - 6, w, 8); lay(c, 'bench', 0, bench, w, h - bench); c.fillStyle = '#1a0c06'; c.fillRect(0, bench - 1, w, 1); c.fillStyle = '#ffd09050'; c.fillRect(0, bench, w, 2); if (w > 480 && !low) { bit(c, 'ruler', 68, bench + 18); bit(c, 'tin', w - 40, bench + 14); } lamplight(c, w, h, cx, h * 0.42, Math.min(w, h) * 0.7, 0.9, true);
    },
    cork(c, w, h, u, cx) {
        lay(c, 'wall', 0, 0, w, h); const G = dareGrid(), low = HH < 480, y = (low ? 54 : 62) / u, wide = Math.min(w - 24, (G.cols * (G.w + G.gap)) / u + 26), x = cx - wide / 2, hh = (HH - (low ? 62 : 70)) / u - y; board9(c, 'cork', x, y, wide, hh);
        for (let i = 0; i < 12; i++) bit(c, i < 2 ? 'snap' + 'ab'[i] : i < 6 ? 'note' + (i % 3 + 1) : ['pinr', 'pinb', 'piny'][i % 3], x + 20 + bits2.r() * (wide - 40), y + 18 + bits2.r() * (hh - 36)); lamplight(c, w, h, cx, h * 0.42, Math.min(w, h) * 0.7, 0.9, true);
    },
    rug(c, w, h, u, cx) {
        lay(c, 'rug', 0, 0, w, h); const low = HH < 480, y = Math.round((low ? 50 : 62) / u), b = Math.round((HH - (low ? 56 : 70)) / u), wide = w > 420, half = Math.round(wide ? Math.min(w / 2 - 6, 1130 / u / 2) : w / 2 - 3), x = Math.round(cx - half); dusk(c, x, y, half * 2, b - y, 14); edged(c, x, y, half * 2, b - y, 6, '#256472');
        c.save(); c.beginPath(); c.roundRect(x, y, half * 2, b - y, 6); c.clip(); lay(c, 'leather', x, y, half * 2, b - y); c.fillStyle = '#a8dce080'; c.fillRect(x, y, half * 2, 1); c.fillRect(x, y, 1, b - y); c.fillStyle = '#0c060470'; c.fillRect(x, b - 3, half * 2, 3); c.fillRect(x + half * 2 - 2, y, 2, b - y); c.restore();
        const page = (a, z) => { c.fillStyle = '#0c060470'; c.fillRect(a + 2, y + 8, z, b - y - 12); edged(c, a, y + 6, z, b - y - 13, 2, shade(c, a, y, a + z, b, '#56707a', '#3b515a', '#2c3e47')); bits2.poly(c, '#ffffff0e', a + z * 0.5, y + 6, a + z * 0.8, y + 6, a + z * 0.45, b - 8, a + z * 0.15, b - 8); };
        if (wide) { page(x + 6, half - 12); page(cx + 6, half - 12); for (const k of [0.2, 0.5, 0.8]) bit(c, 'ring', cx, y + (b - y) * k); } else { page(x + 8, half * 2 - 13); for (const k of [0.25, 0.5, 0.75]) bit(c, 'ring', x + 7, y + (b - y) * k); } lamplight(c, w, h, cx, h * 0.45, Math.min(w, h) * 0.6, 1.2);
    },
    // Behind the card table while you play: dark, so the dice keep all the light. It was shot from where the game looks.
    far(c, w, h, u, cx) { const i = shots['far-' + shape9()], k = Math.max(h / i.height, w / i.width); c.drawImage(i, cx - i.width * k / 2, 0, i.width * k, i.height * k); c.fillStyle = '#100c1c22'; c.fillRect(0, 0, w, h); },
    den(c, w, h, u, cx) {
        const z = denPlan(), i = shots['den-' + shape9()], S = SHOT[shape9()], ox = Math.round(cx - i.width / 2), oy = z.up, k = Math.max(1, w / i.width); c.save(); c.translate(cx, 0); c.scale(k, k); c.translate(-cx, 0); c.fillStyle = '#1a0c06'; c.fillRect(0, 0, w, h); c.drawImage(i, ox, oy); if (oy + i.height < h) c.drawImage(i, 0, i.height - 60, i.width, 60, ox, oy + i.height - 1, i.width, h - oy - i.height + 1);
        // The chips you have not earned yet are only outlines on the board.
        S.chips.forEach(([x, y], n) => { if (book.perks.includes(H.PERKS[Math.floor(n / 2) * 4 + n % 2].id)) return; c.save(); c.beginPath(); c.arc(ox + x, oy + y, S.cr[0] + 0.5, 0, 7); c.clip(); c.globalCompositeOperation = 'saturation'; c.fillStyle = '#777'; c.fillRect(ox + x - 12, oy + y - 12, 24, 24); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#8a705e'; c.fillRect(ox + x - 12, oy + y - 12, 24, 24); c.restore(); });
        const [x, y, a, b] = S.cal, d = new Date(); c.textAlign = 'center'; c.font = '10px House, Georgia'; c.fillStyle = '#fff3d6'; c.fillText(d.toLocaleDateString('en', { weekday: 'short' }), ox + x + a / 2, oy + y + b * 0.27 - 2); c.fillStyle = '#4a2a20'; c.font = Math.round(b * 0.58) + 'px HouseBig, Georgia'; c.fillText(d.getDate(), ox + x + a / 2, oy + y + b - 5); c.restore();
    }
};

// ---------- the main menu
function denPlan() {
    const u = grid(), low = HH < 480, S = SHOT[shape9()], wide = shape9() === 'w', foot = (HH - (low ? 60 : 82)) / u, w = wide ? 760 : 400, head = (W < 350 ? 146 : 138) / u;
    // Slide the picture up or down until the table is just above the buttons, with everything you can tap under the sign.
    const t = Math.round(wide ? foot - (low ? 52 : 66) : Math.min(foot - 58, Math.max(head + 6 + S.table[0] - S.dares[1], foot - 140))), up = t - S.table[0], at = {}; for (const id of ['dares', 'today', 'tree', 'room', 'binder']) { const [x, y, a, b] = S[id]; at[id] = [x - w / 2, y + up, a, b]; } return { u, wide, foot, up, table: [t, S.table[1] - w / 2], at };
}
const running = () => g.wave > 0;
let denFoot = 1e9;       // where the buttons start, when there are two rows of them
function denSpots() {
    const z = denPlan(), px = id => { const [x, y, w, h] = z.at[id]; return { x: W / 2 + x * z.u, y: y * z.u, w: w * z.u, h: h * z.u }; }, list = [], n = waiting(), on = running(), ty = onTable(), back = () => lobby(); if (taught() || n) list.push({ ...px('dares'), id: 'dares', text: n ? n + ' to collect' : 'Challenges', hot: n > 0, act: () => openDares(back) });
    if (book.wins || book.shown) list.push({ ...px('room'), id: 'room', text: 'Back room' + (book.shown && book.caps + book.tokens ? ' (' + (book.caps + book.tokens) + ')' : ''), hot: !book.shown, act: () => openPusher(back) });
    if (taught()) list.push({ ...px('tree'), id: 'tree', text: 'Upgrades' + (ready() ? ' (' + ready() + ')' : ''), hot: ready() > 0, act: () => openTree(back) });
    list.push({ ...px('binder'), id: 'binder', text: 'Binder ' + H.found(book) + '/' + H.POCKETS(), act: () => openBinder(back) });
    if (!on && myLevel() >= H.DAILY_LEVEL) list.push({ ...px('today'), id: 'today', text: "Today's run", act: () => begin({ daily: today() }) });
    const side = Math.min(W * 0.34, z.table[1] * 0.86 * z.u), dh = denCard() * 0.72, dy = Math.min(ty - dh * 0.55, denFoot - dh * 1.1 - 12); if (!on) { const h = denCard() * 1.08, y = Math.min(ty - denCard() * 0.08, denFoot - h / 2 - 16); list.push({ x: W / 2 - h * 0.36, y: y - h / 2, w: h * 0.72, h, id: 'deck', text: book.deckNews.length ? 'New deck!' : deckOf(book.deck).name, hot: book.deckNews.length > 0, act: () => openDecks(back) }); }
    if (!on && book.table > 1) list.push({ x: W / 2 + side - dh * 0.4, y: dy, w: dh * 0.8, h: dh * 1.1, id: 'level', text: 'Table ' + g.table, act: nextTable });
    // Only what is on the screen, above the buttons, and clear of whatever stands in front of it.
    const foot = Math.min(z.foot * z.u, denFoot - 10), near = list.filter(s => s.id === 'deck' || s.id === 'level'); return list.map(s => {
        let x0 = Math.max(0, s.x), x1 = Math.min(W, s.x + s.w), y1 = Math.min(foot, s.y + s.h); if (!near.includes(s)) for (const n of near) if (n.x < x1 && n.x + n.w > x0 && n.y > s.y) y1 = Math.min(y1, n.y - 4); return { ...s, x: x0, w: x1 - x0, h: y1 - s.y };
    });
}
const denCard = () => { const z = denPlan(); return Math.min((z.foot - z.table[0]) * z.u * (z.wide ? 1.45 : 1), z.wide ? 190 : 130); }, onTable = () => { const z = denPlan(); return (z.wide ? z.table[0] - (running() ? 14 : 0) : mix(z.table[0], z.foot, running() ? 0 : 0.3)) * z.u; };
function nextTable() { tableAt = g.table % book.table + 1; newRun(); size(); lobby(); tone(500 + tableAt * 60, 560 + tableAt * 60, 0.08, 0.14, 'triangle'); clay(1, 0.8); say('Table ' + g.table, g.table === 1 ? 'The standard rules.' : H.TABLES[g.table - 1] + (g.table > 2 ? ' All the earlier rules apply too.' : '') + ' ' + (g.table - 1) * 25 + '% more tickets.'); }
function layDen() { toy9.over = ''; denFoot = $('do').getBoundingClientRect().top || 1e9; const sign = $('say').getBoundingClientRect(), foot = Math.min(denPlan().foot * grid(), denFoot); $('pockets').replaceChildren(...denSpots().map(s => { const b = document.createElement('button'), w = Math.max(44, s.w), x = clamp(s.x + s.w / 2 - w / 2, 0, W - w), over = x < sign.right && x + w > sign.left, top = over ? Math.max(s.y, Math.min(sign.bottom + 2, s.y + s.h - 32)) : s.y; b.style.cssText = `left:${x}px;top:${top}px;width:${w}px;height:${Math.max(44, Math.min(foot, s.y + s.h + 12) - top)}px`; b.dataset.spot = s.id; b.setAttribute('aria-label', s.text); b.addEventListener('click', () => { wake(); knock(s.id); s.act(); }); return b; })); const main = [...$('pockets').children]; $('pockets').prepend(...propButtons(main.map(b => Object.assign(b.getBoundingClientRect(), { spot: b.dataset.spot })))); }
// Each thing sounds like what it is.
const knock = id => { buzz(10); if (id === 'room') { tone(150, 95, 0.09, 0.5); tone(720, 420, 0.22, 0.05, 'sawtooth', 0.05); } else if (id === 'dares') { hiss(2600, 1400, 0.05, 0.6, 2); hiss(3800, 2200, 0.05, 0.4, 2, 'bandpass', 0.05); } else if (id === 'tree') { tone(330, 250, 0.06, 0.4, 'square'); clay(1, 0.8); } else if (id === 'binder') { tone(130, 80, 0.08, 0.5); hiss(900, 2800, 0.14, 0.4); } else if (id === 'today') hiss(1400, 5200, 0.16, 0.7, 1.5); else clay(2, 0.9); };
// What stands on the table: your best cards if there is a run waiting, and a pack if there is not.
function denCards(put) {
    const z = denPlan(), h = denCard(), y = Math.min(onTable() - h * 0.08, denFoot - h * 0.54 - 16), sway = calm.matches ? 0 : Math.sin(now * 1.1) * 0.16;
    if (running()) { const n = finest.length, gap = h * 0.42; finest.forEach((c, i) => { const k = i - (n - 1) / 2, a = calm.matches ? 1 : clamp((now - endAt - i * 0.06) / 0.35, 0, 1), e = 1 - (1 - a) ** 3; put(W / 2 + k * gap * e, mix(HH + h, y + k * k * h * 0.03, e), i * 4, { q: qm(qz(-k * 0.09 * e), qy(sway * 0.8 + Math.sin(now + i) * 0.05)), h, cell: c.kind, finish: c.finish }); }); return; }
    put(W / 2, y, 20, { q: qy(sway), h: h * 1.08, cell: PACK_CELL[deckOf(book.deck).pack] ?? PACK, finish: 1 });
}
function denOver() {
    o2.globalAlpha = 1; nightOver(); const low = HH < 480; for (const s of denSpots()) {
        const near = pointedAt() === s.id, x = s.x + s.w / 2, big = low ? 15 : W < 700 ? 16 : 21, y = s.id === 'room' ? s.y + s.h * 0.5 : s.y + s.h + (s.id === 'binder' ? 4 : s.id === 'today' ? big * 0.55 : 1);
        if (s.id === 'level') { const w = s.w * 0.92, h = s.h * 0.62, t = s.y + s.h * 0.3; plank(o2, x - w / 2, t, w, h, near ? ['#e24a4a', '#ff9a86', '#8e1a30'] : 'red', 2); o2.textAlign = 'center'; o2.fillStyle = '#fff3d6'; o2.font = Math.round(h * 0.8) + 'px HouseBig, Georgia'; o2.fillText(g.table, x, t + h * 0.68); }
        const lift = near ? 2 : s.hot && !calm.matches ? Math.max(0, Math.sin(now * 4)) * 2 : 0; o2.font = big + 'px House, Georgia'; const half = o2.measureText(s.text).width / 2 + 10; label(s.text, clamp(x, half + 3, W - half - 3), y - lift, big, s.hot ? 'gold' : 'paper');
    }
    propWords();
}

// ---------- who runs the store
let keeper = { mood: 0, blink: 2, look: [0, 0.3], talk: 0, reach: 0, way: 'ahead', flip: false }, paying = [], gaze = null;
const QUIPS = ['No refunds.', 'Chips only. No credit.', 'I am not a rat.', "Keep it down. Mom's asleep.", 'You break it, you buy it.', 'Nice hat. Want another?'];
let quipAt = Math.floor(Math.random() * QUIPS.length); const quip = () => QUIPS[quipAt++ % QUIPS.length];
// The picture is 104 across and 104 down, and row 90 of it is the edge of the shelf: the arms lie over that, and the rest is behind it.
const KEEP = 104, SILL = 90, HEADS = { left: 1, ahead: 2, right: 3, blink: 4, talk: 5, glad: 6 }, TAKE = 7;
const shelfEdge = () => (Math.round(rackTop() / grid()) - 8) * grid();
const keeperAt = () => { const low = HH < 480, u = grid(), y = shelfEdge(), k = Math.min(u, (y - (low ? 2 : 54)) / 83); return { x: low ? 300 : W < 700 ? 56 : W / 2 - 300, y, k }; };
function pay(n) { const from = $('chips').getBoundingClientRect(), many = Math.min(9, 3 + Math.floor(n / 40)); for (let i = 0; i < many; i++) paying.push({ x: from.left + 20, y: from.top + 16, t: -i * 0.05, dx: rand(-14, 14) }); keeper.mood = 1; keeper.reach = 1.1; }
for (const k of ['pointermove', 'pointerdown']) addEventListener(k, e => { gaze = [e.clientX, e.clientY]; });
// What they look at: the pointer, or on a phone the thing you tapped. Across and down, from -1 to 1.
function watching(z) {
    const at = picked >= 0 && !matchMedia('(hover: hover)').matches ? shelfAt(picked) : gaze; if (!at) return [0.1, 0.35];
    return [clamp((at[0] - z.x - 3 * z.k) / clamp(W * 0.34, 130, 380), -1, 1), clamp((at[1] - z.y + 50 * z.k) / clamp(HH * 0.36, 110, 260), -1, 1)];
}
// The three renders cover different parts of the turn. Give the front views a shallow
// rounded skull and a projecting muzzle, then rotate their surface about the neck.
// In profile the nod is already in the picture plane, so rotate the whole silhouette.
const MIDDLE = 100, CHIN9 = 72, faces = new Map(), turns = new Map();
const headCanvas = document.createElement('canvas');
headCanvas.width = KEEP; headCanvas.height = CHIN9;
const headCtx = headCanvas.getContext('2d', { willReadFrequently: true });
function surface(name) {
    if (faces.has(name)) return faces.get(name);
    headCtx.clearRect(0, 0, KEEP, CHIN9);
    headCtx.drawImage(shot('keeper'), HEADS[name] * KEEP, 0, KEEP, CHIN9, 0, 0, KEEP, CHIN9);
    const pixels = new Uint32Array(headCtx.getImageData(0, 0, KEEP, CHIN9).data.buffer);
    const points = [], colors = [], side = name === 'left' || name === 'right';
    // Sample inside each texel so rotation leaves no gaps between neighbouring pixels.
    for (let i = 0; i < pixels.length; i++) if (pixels[i] >>> 24) {
        const sx = i % KEEP, sy = Math.floor(i / KEEP);
        // Long silhouette whiskers on the source plane detach when the face turns. Keep the fur and muzzle, omit the outer strands.
        if (!side && sy >= 32 && sy <= 62 && (sx < 20 || sx > 75)) continue;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
            const x = i % KEEP - 50 + a / 3, y = Math.floor(i / KEEP) - 37 + b / 3;
            const skull = Math.max(0, 1 - (x / 29) ** 2 - (y / 28) ** 2);
            const muzzle = Math.exp(-((x - 6) ** 2 + (y - 5) ** 2) / 180);
            points.push(x, y, side ? 12 * skull + 14 * Math.exp(-((Math.abs(x) - 28) ** 2 + (y - 5) ** 2) / 300) : 18 * skull + 14 * muzzle);
            colors.push(pixels[i]);
        }
    }
    const mesh = { xyz: new Float32Array(points), colors: new Uint32Array(colors) };
    faces.set(name, mesh); return mesh;
}
// The depth projection can separate short whisker tips from the silhouette.
// Keep the largest 8-connected opaque component, including diagonal pixel-art
// edges. Do this only on a cache miss, not on every frame.
function keepHeadSilhouette(pixels, w, h) {
    const seen = new Uint16Array(pixels.length), queue = new Uint16Array(pixels.length);
    let group = 0, largest = 0, size = 0;
    for (let i = 0; i < pixels.length; i++) {
        if (seen[i] || !(pixels[i] >>> 24)) continue;
        group++; seen[i] = group; queue[0] = i; let end = 1;
        for (let start = 0; start < end; start++) {
            const at = queue[start], x = at % w, y = Math.floor(at / w);
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                const nx = x + dx, ny = y + dy, j = ny * w + nx;
                if (nx < 0 || nx >= w || ny < 0 || ny >= h || seen[j] || !(pixels[j] >>> 24)) continue;
                seen[j] = group; queue[end++] = j;
            }
        }
        if (end > size) { largest = group; size = end; }
    }
    if (group > 1) for (let i = 0; i < pixels.length; i++) if (seen[i] !== largest) pixels[i] = 0;
}
function turnedHead(name, yaw, pitch, flip = false) {
    const side = name === 'left' ? -1 : name === 'right' ? 1 : 0;
    const turn = Math.round(yaw * 24) / 24, nod = Math.round(pitch * 6) / 6 * 0.19;
    const key = [name, turn, nod, flip].join('/');
    let frame = turns.get(key);
    if (!frame) {
        const { xyz, colors } = surface(name);
        frame = headCtx.createImageData(KEEP, CHIN9);
        const to = new Uint32Array(frame.data.buffer), depth = new Float32Array(to.length).fill(-Infinity);
        const c = Math.cos(turn), s = Math.sin(turn), cp = Math.cos(nod), sp = Math.sin(nod);
        for (let i = 0, j = 0; i < colors.length; i++, j += 3) {
            const x = xyz[j], y = xyz[j + 1], z = xyz[j + 2];
            const u = c * x + s * z, w = c * z - s * x;
            const px = Math.round(MIDDLE / 2 + (flip ? -1 : 1) * (side ? cp * u - side * sp * y : u));
            const py = Math.round(37 + cp * y + sp * (side ? side * u : w));
            const d = cp * w - sp * y, at = py * KEEP + px;
            if (px >= 0 && px < KEEP && d >= depth[at]) { depth[at] = d; to[at] = colors[i]; }
        }
        keepHeadSilhouette(to, KEEP, CHIN9);
        if (turns.size >= 96) turns.delete(turns.keys().next().value);
        turns.set(key, frame);
    }
    headCtx.putImageData(frame, 0, 0); return headCanvas;
}
function keeperFace(dt, z) {
    const k = keeper, [x, y] = watching(z), e = 1 - Math.exp(-dt * 11); k.mood = Math.max(0, k.mood - dt * 0.6); k.reach = Math.max(0, k.reach - dt); k.talk = Math.max(0, k.talk - dt); k.blink -= dt; if (k.blink < -0.13) k.blink = rand(1.5, 5); k.look[0] += (x - k.look[0]) * e; k.look[1] += (y - k.look[1]) * e;
    // It takes a bit more to turn all the way round than to stay there, or they would flicker between the two.
    const u = k.look[0], v = k.look[1], far = k.way === 'ahead' ? 0.69 : 0.61; k.way = u < -far ? 'left' : u > far ? 'right' : 'ahead'; if (k.way !== 'ahead') return [k.way, (Math.abs(u) - 1) * Math.sign(u), v];
    if (Math.abs(u) > 0.04) k.flip = u < 0; return [k.mood > 0.2 ? 'glad' : k.talk > 0 && !calm.matches && Math.sin(now * 24) > 0 ? 'talk' : k.blink < 0 ? 'blink' : 'ahead', Math.abs(u) * 0.95 - 0.27, v, k.flip];
}
function keeperOver(dt) {
    const z = keeperAt(), art = shot('keeper'), was = o2.imageSmoothingEnabled, face = keeperFace(Math.min(dt, 0.05), z), x = Math.round(z.x - 47 * z.k), top = z.y - SILL * z.k; o2.imageSmoothingEnabled = false; o2.globalAlpha = 1;
    if (art && z.k > 0.35) {
        const take = keeper.reach > 0.25, cell = (take ? TAKE : 0) * KEEP, bob = calm.matches ? 0 : Math.round(Math.sin(now * 1.8) * 0.6 - keeper.mood * 2), part = (a, b, w, h) => o2.drawImage(art, cell + a, b, w, h, x + a * z.k, top + b * z.k, w * z.k, h * z.k);
        part(0, 0, KEEP, SILL); if (!take) { const h = turnedHead(...face); if (h) o2.drawImage(h, x, top + bob * z.k, KEEP * z.k, CHIN9 * z.k); }
        for (const a of take ? [10] : [10, 71]) { for (const [rx, ry, color] of [[10, 2.8, '#0c060432'], [8, 1.6, '#0c06045c']]) { o2.fillStyle = color; o2.beginPath(); o2.ellipse(x + (a + 10) * z.k, top + 94 * z.k, rx * z.k, ry * z.k, 0, 0, 7); o2.fill(); } part(a, SILL, 19, 4); }
    } o2.imageSmoothingEnabled = was;
    for (const p of paying) { p.t += dt; const a = clamp(p.t / 0.42, 0, 1), e = a * a * (3 - 2 * a); if (p.t < 0) continue; if (a >= 1) { clay(1, rand(0.7, 1)); p.done = true; } coin(mix(p.x, z.x + 31 * z.k, e) + p.dx * Math.sin(a * 3.14), mix(p.y, z.y - 30 * z.k, e) - Math.sin(a * 3.14) * 34, 9); } paying = paying.filter(p => !p.done);
}
