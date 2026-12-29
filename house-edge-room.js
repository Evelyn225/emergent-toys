'use strict';
// House Edge: the back room. Toys standing about on the furniture, to play with between runs. Each one is moved by hand and has a weight of its own.
// Touch one and it says what it does, and can be turned on for your runs. Shares its names with house-edge.html.
//
// Every toy has: draw(c), step(dt), down(x, y) which says whether it was caught, move(x, y), up(). They work in art pixels, from the
// middle of the shelf the toy stands on, so up is negative.
let room = null, roomBack = null, owed = 0, roomArt = null, scene = null;
const roomButton = back => ['Back room' + (book.tokens && hasToy('SLOT') ? ' (' + book.tokens + ')' : ''), () => openRoom(back)];
const UP = 112, SHELF = { LAMP: [-98, 0, -264], RADIO: [2, 0, -168], BOBBLE: [94, 0, -76], SLOT: [92, 1, 34], BELL: [-110, 1, 138], CRADLE: [-18, 1, 236] };     // where each one stands: across, back or front row, and across when they are all in one row
// How the room is laid out. Held upright there is a sideboard at the back with a desk in front of it, and turned sideways they stand in a line.
let planned = null;
function plan() {
    if (planned && planned.W === W && planned.HH === HH) return planned; const low = HH < 480, wide = W > HH * 0.95, top = low ? 74 : HH < 600 ? 146 : 156, bot = low ? 58 : 78, u = wide ? Math.min(W / 640, HH / 345) : Math.min(W / 300, (HH - top - bot) / 262), front = HH - bot - (wide ? low ? 48 : 62 : 32) * u;
    return planned = { W, HH, u, wide, w: Math.ceil(W / u) + 1, h: Math.ceil(HH / u) + 1, front, back: wide ? front : Math.max(top + 108 * u, front - 150 * u) };
}
function toyAt(i) { const z = plan(), [x, row, line] = SHELF[H.TOYS[i].id]; return { x: W / 2 + (z.wide ? line : x) * z.u, y: row ? z.front : z.back, u: z.u, row }; }
const hasToy = id => book.toys.includes(id), toyOf = id => H.TOYS.find(t => t.id === id);

// ---------- pictures: small paintings with a dark outline, the same as the cards
function sprite(w, h, draw, seed = 5) { const p = paint([null, draw], w, h, seed, 0.6), k = document.createElement('canvas'); k.width = w; k.height = h; const c = k.getContext('2d'), d = c.createImageData(w, h); d.data.set(p.out); for (let i = 0; i < p.kind.length; i++) if (!p.kind[i]) d.data[i * 4 + 3] = 0; c.putImageData(d, 0, 0); return k; }
const shade = (c, x0, y0, x1, y1, ...tones) => { const f = c.createLinearGradient(x0, y0, x1, y1); tones.forEach((t, i) => f.addColorStop(i / (tones.length - 1), t)); return f; };
const BRASS = ['#7a4a10', '#ffe9a0', '#e0a02c', '#8a5512'], WOOD = ['#a8582a', '#7a3a1c', '#4f2212'];
const box = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const signs = [
    c => { c.font = '19px House, Georgia'; c.textAlign = 'center'; c.fillStyle = '#d8273a'; c.fillText('7', 9, 16); }, c => { bits2.ball(c, 9, 9, 7, '#ff8090', '#d8273a', '#7a0f1f'); c.strokeStyle = '#fff3d6'; c.lineWidth = 2; c.setLineDash([2.4, 2.4]); c.beginPath(); c.arc(9, 9, 6, 0, 7); c.stroke(); c.setLineDash([]); box(c, 6.5, 6.5, 5, 5, 3, '#fff3d6'); },
    c => { c.fillStyle = '#ff5d7d'; c.beginPath(); c.moveTo(9, 16); c.bezierCurveTo(-3, 8, 2, 0, 9, 5); c.bezierCurveTo(16, 0, 21, 8, 9, 16); c.fill(); }, c => bits2.star(c, 9, 9.5, 8, 3.6, 5, '#ffb02e', -Math.PI / 2), c => bits2.die(c, 9, 10, 11, { look: 5 }), c => { c.fillStyle = '#1f9a5a'; for (const [x, y] of [[6, 6], [12, 6], [6, 11], [12, 11]]) { c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fill(); } c.fillRect(8.2, 10, 1.8, 7); }];
function drawToys() {
    const a = {};
    a.bellBase = sprite(72, 18, c => { box(c, 4, 6, 64, 10, 5, shade(c, 4, 0, 68, 0, '#3a1a10', '#8a4a26', '#5a2a16', '#2a100a')); box(c, 12, 2, 48, 6, 3, shade(c, 12, 0, 60, 0, ...BRASS)); });
    a.dome = sprite(64, 40, c => { c.fillStyle = shade(c, 4, 0, 60, 0, '#8a5512', '#ffd95a', '#fff6c8', '#ffce3a', '#c8811a', '#7a4a10'); c.beginPath(); c.moveTo(4, 36); c.bezierCurveTo(4, 14, 18, 4, 32, 4); c.bezierCurveTo(46, 4, 60, 14, 60, 36); c.closePath(); c.fill(); box(c, 2, 34, 60, 4, 2, shade(c, 2, 0, 62, 0, ...BRASS)); c.fillStyle = '#fffbe6'; c.beginPath(); c.ellipse(20, 17, 3, 8, 0.7, 0, 7); c.fill(); });
    a.plunger = sprite(18, 16, c => { box(c, 7, 5, 4, 10, 1, '#c8811a'); box(c, 2, 2, 14, 6, 3, shade(c, 2, 0, 16, 0, ...BRASS)); });
    a.peek = sprite(34, 34, c => bits2.die(c, 17, 18, 21, { look: 'angry' }));
    a.lampBase = sprite(60, 78, c => { box(c, 8, 64, 44, 9, 4, shade(c, 8, 0, 52, 0, ...BRASS)); box(c, 14, 59, 32, 7, 3, shade(c, 14, 0, 46, 0, ...BRASS)); box(c, 27, 8, 6, 54, 2, shade(c, 27, 0, 33, 0, ...BRASS)); for (const y of [18, 44]) box(c, 25, y, 10, 5, 2, shade(c, 25, 0, 35, 0, ...BRASS)); });
    for (const [k, t] of [['shadeOn', ['#0f6a48', '#9affc0', '#36c98a', '#0f6a48']], ['shadeOff', ['#0a3a2a', '#2f8a64', '#145a40', '#07261c']]]) a[k] = sprite(92, 34, c => { c.fillStyle = shade(c, 4, 0, 88, 0, ...t); c.beginPath(); c.moveTo(4, 27); c.bezierCurveTo(8, 10, 26, 4, 46, 4); c.bezierCurveTo(66, 4, 84, 10, 88, 27); c.closePath(); c.fill(); c.fillStyle = '#ffffff70'; c.beginPath(); c.ellipse(28, 13, 13, 2.6, -0.3, 0, 7); c.fill(); box(c, 3, 26, 86, 4, 2, shade(c, 3, 0, 89, 0, ...BRASS)); box(c, 42, 1, 8, 5, 2, '#e0a02c'); });
    a.radio = sprite(100, 74, c => {
        box(c, 3, 8, 94, 60, 9, shade(c, 0, 8, 0, 68, ...WOOD)); c.strokeStyle = '#ffffff22'; c.lineWidth = 1; for (let y = 14; y < 66; y += 5) { c.beginPath(); c.moveTo(5, y); c.bezierCurveTo(30, y - 3, 60, y + 3, 95, y - 1); c.stroke(); } for (const x of [12, 78]) box(c, x, 67, 10, 5, 2, '#2a100a');
        box(c, 9, 14, 42, 48, 6, '#2a1420'); c.fillStyle = '#c99a5a'; for (let y = 18; y < 60; y += 4) for (let x = 12 + (y / 4 % 2) * 2; x < 49; x += 4) c.fillRect(x, y, 2, 2); box(c, 56, 14, 36, 18, 3, '#e0a02c'); box(c, 58, 16, 32, 14, 2, '#1a0d18'); box(c, 30, 3, 40, 6, 3, '#5a2a16'); });
    a.knob = sprite(34, 34, c => { bits2.ball(c, 17, 17, 15, '#fff6c8', '#e0a02c', '#7a4a10'); c.strokeStyle = '#7a4a10'; c.lineWidth = 1.6; for (let i = 0; i < 20; i++) { const t = i * Math.PI / 10; c.beginPath(); c.moveTo(17 + Math.cos(t) * 12.5, 17 + Math.sin(t) * 12.5); c.lineTo(17 + Math.cos(t) * 15, 17 + Math.sin(t) * 15); c.stroke(); } bits2.ball(c, 17, 17, 10.5, '#4a3040', '#2a1420', '#12080f'); box(c, 15.6, 3, 3, 10, 1, '#fff6e2'); });
    a.frame = sprite(104, 104, c => { box(c, 6, 90, 92, 11, 4, shade(c, 0, 90, 0, 101, ...WOOD)); for (const x of [10, 89]) box(c, x, 8, 5, 84, 2, shade(c, x, 0, x + 5, 0, ...BRASS)); box(c, 7, 5, 90, 6, 3, shade(c, 0, 5, 0, 11, '#fff6c8', '#e0a02c', '#7a4a10')); });
    a.balls = [1, 2, 3, 4, 5].map((n, i) => sprite(30, 30, c => bits2.die(c, 15, 16, 16, { look: n, ...(i === 2 ? { hue: 352, sat: 78, l: 62 } : {}) })));
    a.suit = sprite(62, 42, c => { box(c, 6, 32, 50, 8, 3, shade(c, 0, 32, 0, 40, ...WOOD)); bits2.poly(c, '#1d1a2e', 14, 33, 18, 10, 26, 5, 36, 5, 44, 10, 48, 33); bits2.poly(c, '#fff3d6', 26, 5, 36, 5, 31, 24); bits2.poly(c, '#d8273a', 31, 9, 23, 5, 23, 14); bits2.poly(c, '#d8273a', 31, 9, 39, 5, 39, 14); box(c, 29.5, 7.5, 3, 4, 1, '#ff8090'); bits2.poly(c, '#343052', 18, 10, 26, 5, 30, 25, 25, 33, 20, 33); bits2.poly(c, '#2a2644', 44, 10, 36, 5, 32, 25, 37, 33, 42, 33); });
    for (const look of ['angry', 'scared', 'dead', 'happy']) a[look] = sprite(64, 64, c => { bits2.die(c, 32, 36, 40, { look }); });
    a.cab = sprite(82, 104, c => {
        box(c, 3, 16, 76, 84, 8, shade(c, 3, 0, 79, 0, '#7a0f2a', '#e8405a', '#c0243f', '#6a0c22')); box(c, 9, 3, 64, 20, 9, shade(c, 0, 3, 0, 23, '#fff6c8', '#ffce3a', '#c8811a')); box(c, 13, 7, 56, 12, 5, '#3a0818'); box(c, 7, 27, 68, 36, 5, shade(c, 0, 27, 0, 63, ...BRASS)); box(c, 10, 30, 62, 30, 3, '#1a0d18');
        box(c, 12, 68, 58, 10, 3, '#3a0818'); box(c, 18, 71.5, 46, 3, 1, '#0a0408'); box(c, 5, 88, 72, 12, 4, shade(c, 0, 88, 0, 100, '#e0a02c', '#7a4a10')); });
    a.arm = sprite(18, 46, c => { box(c, 7, 10, 4, 32, 2, shade(c, 7, 0, 11, 0, '#8a94a8', '#f0f6ff', '#6a7488')); bits2.ball(c, 9, 9, 7, '#ffb0b8', '#e02a40', '#7a0f1f'); }); a.hub = sprite(16, 16, c => bits2.ball(c, 8, 8, 6, '#fff6c8', '#e0a02c', '#7a4a10'));
    a.signs = signs.map(f => { const k = document.createElement('canvas'); k.width = k.height = 18; f(k.getContext('2d')); return k; });
    // The renders take the place of the paintings, piece for piece, once they have arrived.
    if (sheet3.ready) { const real = n => { const k = document.createElement('canvas'); [k.width, k.height] = PRINTS[n].slice(6); print3(k.getContext('2d'), n); return k; }; for (const n in a) if (Array.isArray(a[n])) { if (n === 'balls') a.balls = a.balls.map((_, i) => real('ball' + (i + 1))); } else { const m = PRINTS['head_' + n] ? 'head_' + n : n; if (PRINTS[m]) a[n] = real(m); } } return a;
}
const put2 = (c, s, x, y, r = 0, sx = 1, sy = 1) => { c.save(); c.translate(x, y); if (r) c.rotate(r); if (sx !== 1 || sy !== 1) c.scale(sx, sy); c.drawImage(s, -s.width / 2, -s.height / 2); c.restore(); };
// The shadow a toy stands in: a wide soft one thrown to the right, and a tight dark one where it touches.
const under = (c, w, a = 0.34) => { c.save(); c.fillStyle = '#0a0308'; for (const [x, y, k, h, t] of [[7, 1, 1.1, 6.4, 0.55], [4, 0.4, 1.02, 4.6, 0.7], [0.5, -0.6, 0.94, 2.8, 1.5]]) { c.globalAlpha = Math.min(1, a * t); c.beginPath(); c.ellipse(x, y, w * k, h, 0, 0, 7); c.fill(); } c.restore(); };

// ---------- the sounds of things
const ding = (v = 1, up = 1) => { [[1, 0.2, 1.6], [2.02, 0.09, 1.1], [2.74, 0.1, 0.8], [5.4, 0.05, 0.3]].forEach(([k, a, l]) => tone(1480 * up * k, 1478 * up * k, l, a * v)); hiss(6000, 4000, 0.02, 0.4 * v); };
const click = (v = 1, k = 1) => { hiss(2600 * k, 1500 * k, 0.014, 0.8 * v, 3); tone(420 * k, 210 * k, 0.03, 0.24 * v); };
const thunk = (v = 1) => { hiss(700, 240, 0.06, 0.8 * v, 1); tone(150, 62, 0.11, 0.55 * v); click(0.7 * v, 0.8); };
const clack = v => { hiss(3400, 2200, 0.016, 0.9 * v, 2.5); tone(rand(880, 960), 640, 0.045, 0.26 * v, 'triangle'); tone(240, 160, 0.05, 0.25 * v); };
const boing = v => { for (let i = 0; i < 5; i++) tone(i % 2 ? 190 : 300 - i * 14, i % 2 ? 300 - i * 14 : 180, 0.075, 0.24 * v * 0.78 ** i, 'triangle', i * 0.07); };
const rip = () => { for (let i = 0; i < 7; i++) hiss(3800 - i * 260, 2400, 0.022, 0.7, 1.2, 'bandpass', i * 0.017); };
const say2 = (id, small) => { const t = toyOf(id); say(t.name, small || t.does); };

// ---------- the toys
const makeToy = {
    BELL() {
        let p = 0, v = 0, held = false, tilt = 0, vt = 0, ringing = 0, times = [], peek = 0;
        const ring = (x, hard) => { ding(0.5 + hard * 0.5, 1 + Math.min(times.length, 8) * 0.012); buzz(12); ringing = 1; vt += clamp(-x / 30, -1, 1) * 3.4 + rand(-0.4, 0.4); times = times.filter(t => now - t < 3); times.push(now); if (times.length > 7) { times = []; peek = 1.7; tone(210, 130, 0.22, 0.2, 'square'); tone(190, 110, 0.3, 0.2, 'square', 0.2); } };
        return {
            draw(c) { under(c, 38); if (peek > 0) { const k = Math.sin(clamp(peek / 1.7, 0, 1) * Math.PI) ** 0.4; put2(c, roomArt.peek, 27, -18 - k * 20, 0.2 + Math.sin(now * 30) * 0.03 * k); } const j = ringing * Math.sin(now * 90) * 0.9; put2(c, roomArt.plunger, tilt * 26 + j * 0.3, -54 + p * 6, tilt); put2(c, roomArt.dome, tilt * 8 + j, -31, tilt); put2(c, roomArt.bellBase, 0, -9); if (ringing > 0.15) { c.strokeStyle = '#fff3a0'; c.lineWidth = 1.4; for (const s of [-1, 1]) for (const r of [0, 1]) { c.globalAlpha = ringing * (0.8 - r * 0.35); c.beginPath(); c.arc(s * 14, -36, 27 + r * 6 + (1 - ringing) * 9, s > 0 ? -0.75 : Math.PI - 0.1, s > 0 ? 0.1 : Math.PI + 0.75); c.stroke(); } c.globalAlpha = 1; } },
            step(dt) { v += ((held ? 1 : 0) - p) * 900 * dt - v * 26 * dt; p = clamp(p + v * dt, -0.3, 1.1); vt += -tilt * 190 * dt - vt * 6 * dt; tilt += vt * dt; ringing = Math.max(0, ringing - dt * (held ? 5 : 1.5)); peek = Math.max(0, peek - dt); },
            down(x, y) { if (y < -66 || y > 4 || Math.abs(x) > 42) return false; held = true; v += 16; click(0.6); ring(x, y < -38 ? 1 : 0.6); return true; }, move() {}, up() { if (held) click(0.4, 1.3); held = false; }
        };
    },
    LAMP() {
        const N = 9, GAP = 4.2, ax = 24, ay = -76, pts = Array.from({ length: N }, (_, i) => ({ x: ax, y: ay + i * GAP, px: ax, py: ay + i * GAP })); let held = null, armed = true, sway = 0, vs = 0, tight = 0, ticked = 0;
        const end = pts[N - 1];
        return {
            draw(c) {
                under(c, 30); const on = !book.dark; put2(c, roomArt.lampBase, 0, -38);
                if (on) { c.save(); c.globalCompositeOperation = 'lighter'; const f = c.createLinearGradient(0, -72, 0, 0); f.addColorStop(0, '#ffdf9088'); f.addColorStop(1, '#ffc86000'); c.fillStyle = f; bits2.poly(c, f, -36, -73, 36, -73, 58, 0, -58, 0); c.restore(); }
                c.strokeStyle = '#5a3a10'; c.lineWidth = 1; c.beginPath(); pts.forEach(p => c.lineTo(p.x, p.y)); c.stroke(); c.fillStyle = '#ffdf80'; for (const p of pts) { c.beginPath(); c.arc(p.x, p.y, 1.3, 0, 7); c.fill(); }
                bits2.ball(c, end.x, end.y + 3, 4.6, '#fff6c8', '#e0a02c', '#7a4a10'); c.save(); c.translate(0, -72); c.rotate(sway); put2(c, on ? roomArt.shadeOn : roomArt.shadeOff, 0, -13); c.restore();
            },
            step(dt) {
                for (const p of pts.slice(1)) { const vx = (p.x - p.px) * 0.988, vy = (p.y - p.py) * 0.988; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + 520 * dt * dt; }
                if (held) { const dx = held[0] - ax, dy = held[1] - ay, l = Math.hypot(dx, dy) || 1, k = Math.min(1, (N * GAP + 13) / l); end.x = ax + dx * k; end.y = ay + dy * k; }
                pts[0].x = ax + sway * 30; pts[0].y = ay; for (let n = 0; n < 9; n++) for (let i = 1; i < N; i++) { const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, e = (d - GAP) / d, wa = i === 1 ? 0 : 0.5, wb = i === N - 1 && held ? 0 : 1 - wa; if (d < GAP) continue; const k = held ? 0.7 : 1; a.x += dx * e * wa * k; a.y += dy * e * wa * k; b.x -= dx * e * wb * k; b.y -= dy * e * wb * k; }
                tight = Math.hypot(end.x - ax, end.y - ay) - (N - 1) * GAP; const n = Math.floor(clamp(tight, 0, 9) / 2.6); if (held && n !== ticked && armed) { if (n > ticked) click(0.3, 1.5 + n * 0.12); ticked = n; }
                if (held && armed && tight > 9) { armed = false; keep(b => { b.dark = !b.dark; }); click(1.2, 0.8); tone(book.dark ? 300 : 500, book.dark ? 180 : 700, 0.07, 0.2, 'square'); buzz([18, 10, 8]); vs += rand(1.5, 2.2) * (end.x > ax ? 1 : -1); } if (tight < 3) armed = true;
                vs += -sway * 160 * dt - vs * 5 * dt; sway += vs * dt; if (held && tight > 0) vs += tight * 0.12 * dt * 60 * 0.02;
            },
            down(x, y) { if (Math.hypot(x - end.x, y - end.y - 2) < 17 || Math.abs(x - end.x) < 9 && y > ay && y < end.y) { held = [x, y - 3]; click(0.4, 1.6); return true; } if (y < -68 && y > -102 && Math.abs(x) < 46) { vs += clamp(-x / 40, -1, 1) * 3; hiss(3000, 2000, 0.03, 0.4, 6); tone(1150, 1140, 0.25, 0.09); buzz(8); return true; } return false; },
            move(x, y) { if (held) held = [x, y - 3]; }, up() { if (held && tight > 0) click(0.5, 1.2); held = null; ticked = 0; }
        };
    },
    RADIO() {
        const STEP = 0.24, MOST = 4.8, spot = i => 0.8 + i * 1.6, kx = 25, ky = -23; let a = spot(station), va = 0, held = null, notch = Math.round(a / STEP), beat = 0;
        return {
            draw(c) {
                under(c, 46); put2(c, roomArt.radio, 0, -37); const live = !quiet && !muted, near = 1 - offAir; c.save(); c.beginPath(); c.rect(8, -58, 32, 14); c.clip(); c.fillStyle = `rgba(255,176,60,${live ? 0.35 + near * 0.55 : 0.12})`; c.fillRect(8, -58, 32, 14); c.fillStyle = '#5a2a10'; for (let i = 0; i < 16; i++) c.fillRect(10 + i * 1.9, -58, 0.8, i % 5 ? 3 : 6); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(10 + spot(i) / MOST * 28, -48, 1.7, 0, 7); c.fill(); } c.fillStyle = '#d8273a'; c.fillRect(9.4 + a / MOST * 28, -58, 1.4, 14); c.restore();
                if (live) for (let i = 0; i < 3; i++) { const k = (beat + i / 3) % 1; c.globalAlpha = (1 - k) * 0.5 * near; c.strokeStyle = '#ffce54'; c.lineWidth = 1.2; c.beginPath(); c.arc(-20, -36, 4 + k * 17, 0, 7); c.stroke(); } c.globalAlpha = 1; put2(c, roomArt.knob, kx, ky, a - MOST / 2);
            },
            step(dt) {
                beat += dt * 0.55; const best = [0, 1, 2].reduce((m, i) => Math.abs(spot(i) - a) < Math.abs(spot(m) - a) ? i : m, 0); if (!held) { va += (spot(best) - a) * 70 * dt - va * 11 * dt; a += va * dt; }
                const n = Math.round(a / STEP); if (n !== notch) { notch = n; click(0.55, 1.25 + (n % 2) * 0.12); buzz(4); } offAir = clamp((Math.abs(spot(best) - a) - 0.16) / 0.45, 0, 1);
                if (best !== station && offAir < 0.6) { station = best; keep(b => { b.station = best; }); say2('RADIO', 'Now playing ' + STATIONS[best][1] + '.'); }
            },
            down(x, y) { if (Math.hypot(x - kx, y - ky) < 24) { held = Math.atan2(y - ky, x - kx); va = 0; click(0.5); return true; } if (Math.abs(x) < 48 && y > -70 && y < 0) { thunk(0.5); offAir = 0.8; return true; } return false; },
            move(x, y) { if (held == null) return; const t = Math.atan2(y - ky, x - kx); let d = t - held; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; if (Math.hypot(x - kx, y - ky) > 5) { const was = a; a = clamp(a + d, 0.3, MOST - 0.3); if (was !== a && (a === 0.3 || a === MOST - 0.3)) thunk(0.4); } held = t; }, up() { held = null; }
        };
    },
    CRADLE() {
        const L = 54, GAP = 15.5, th = [0, 0, 0, 0, 0], v = [0, 0, 0, 0, 0], top = -95, px = i => (i - 2) * GAP; let held = null, to = 0;
        const at = i => [px(i) + Math.sin(th[i]) * L, top + Math.cos(th[i]) * L];
        return {
            draw(c) { under(c, 44); put2(c, roomArt.frame, 0, -51); c.strokeStyle = '#e8dcc0'; c.lineWidth = 0.9; for (let i = 0; i < 5; i++) { const [x, y] = at(i); c.beginPath(); c.moveTo(px(i) - 3, top); c.lineTo(x, y - 6); c.lineTo(px(i) + 3, top); c.stroke(); } for (let i = 0; i < 5; i++) { const [x, y] = at(i); put2(c, roomArt.balls[i], x, y, -th[i]); } },
            step(dt) {
                const n = 6, h = dt / n; for (let s = 0; s < n; s++) {
                    for (let i = 0; i < 5; i++) { v[i] += -Math.sin(th[i]) * 62 * h; v[i] *= 1 - 0.09 * h; th[i] += v[i] * h; }
                    if (held != null) { const was = th[held]; th[held] += (to - th[held]) * Math.min(1, h * 34); v[held] = clamp((th[held] - was) / h, -9, 9); }
                    for (let k = 0; k < 5; k++) for (let i = 0; i < 4; i++) if (th[i] > th[i + 1]) {
                        const hit = v[i] - v[i + 1], m = (th[i] + th[i + 1]) / 2; if (held === i) th[i + 1] = th[i]; else if (held === i + 1) th[i] = th[i + 1]; else th[i] = th[i + 1] = m;
                        if (hit > 0) { if (held === i) v[i + 1] = v[i]; else if (held === i + 1) v[i] = v[i + 1]; else { const a = v[i], b = v[i + 1]; v[i] = b * 0.99 + a * 0.01; v[i + 1] = a * 0.99 + b * 0.01; } if (hit > 0.35 && often('clack', 0.045)) { clack(clamp(hit / 6, 0.08, 1)); if (hit > 2) buzz(6); } }
                    }
                }
            },
            down(x, y) { let best = -1, d = 15; for (let i = 0; i < 5; i++) { const p = at(i), e = Math.hypot(x - p[0], y - p[1]); if (e < d) { d = e; best = i; } } if (best < 0) return false; held = best; to = th[best]; click(0.4, 1.3); return true; },
            move(x, y) { if (held != null) to = clamp(Math.atan2(x - px(held), Math.max(4, y - top)), -0.82, 0.82); }, up() { if (held != null && Math.abs(th[held]) > 0.2) hiss(900, 1800, 0.1, 0.25); held = null; }
        };
    },
    BOBBLE() {
        let x = 0, y = 0, vx = 0, vy = 0, r = 0, vr = 0, held = null, grab = [0, 0], dizzy = 0, still = 0; const R = [0, -62];
        return {
            draw(c) {
                under(c, 28); put2(c, roomArt.suit, 0, -21); const hx = R[0] + x, hy = R[1] + y; c.strokeStyle = '#1a0d18'; for (const [w, t] of [[3.6, '#1a0d18'], [1.8, '#c9d2e0']]) { c.strokeStyle = t; c.lineWidth = w; c.beginPath(); for (let i = 0; i <= 24; i++) { const k = i / 24, bx = mix(0, hx, k * k), by = mix(-36, hy + 14, k); c.lineTo(bx + Math.sin(k * 25) * 5, by + Math.cos(k * 25) * 1.4); } c.stroke(); }
                const far = Math.hypot(x, y), sp = Math.hypot(vx, vy); put2(c, roomArt[held ? far > 15 ? 'scared' : 'angry' : dizzy > 0.5 ? 'dead' : still > 6 ? 'happy' : 'angry'], hx, hy - 3, r, 1 + clamp(Math.abs(vx) - Math.abs(vy), -200, 200) / 2200, 1 - clamp(Math.abs(vx) - Math.abs(vy), -200, 200) / 2200);
                if (dizzy > 0.5) for (let i = 0; i < 3; i++) { const t = now * 5 + i * 2.1; bits2.star(c, hx + Math.cos(t) * 25, hy - 26 + Math.sin(t) * 5, 4, 1.8, 5, '#ffce54', t); }
            },
            step(dt) {
                const n = 4, h = dt / n; for (let i = 0; i < n; i++) { if (held) { const dx = held[0] - R[0], dy = held[1] - R[1], d = Math.hypot(dx, dy) || 1, k = 36 * (1 - Math.exp(-d / 36)) / d, px = x, py = y; x += (dx * k - x) * Math.min(1, h * 30); y += (dy * k - y) * Math.min(1, h * 30); vx = (x - px) / h; vy = (y - py) / h; } else { vx += -x * 210 * h - vx * 2.1 * h; vy += -y * 260 * h - vy * 2.4 * h; x += vx * h; y += vy * h; } vr += ((x * 0.016 - r) * 150 - vr * 2.4) * h; r += vr * h; }
                y = Math.min(y, 14); const far = Math.hypot(x, y) + Math.hypot(vx, vy) * 0.05; dizzy = held ? 0 : clamp(dizzy + (far > 16 ? dt * 1.6 : -dt * 0.45), 0, 1.6); still = held || far > 3 ? 0 : still + dt;
            },
            down(px, py) { if (Math.abs(px - x) > 28 || Math.abs(py - R[1] - y) > 32) return false; grab = [px - x - R[0], py - y - R[1]]; held = [px - grab[0], py - grab[1]]; click(0.5, 0.7); buzz(6); room.poke = [px, py, now]; return true; },
            move(px, py) { if (held) { held = [px - grab[0], py - grab[1]]; const n = Math.floor(Math.hypot(x, y) / 5); if (n > (room.creak || 0)) { hiss(500 + n * 130, 700 + n * 150, 0.03, 0.3, 9); tone(160 + n * 22, 170 + n * 22, 0.04, 0.09, 'triangle'); } room.creak = n; } },
            up() { if (!held) return; const far = Math.hypot(x, y); held = null; room.creak = 0; if (far < 5 && now - room.poke[2] < 0.3) { vx += grab[0] > 0 ? -190 : 190; vy += 60; vr += grab[0] > 0 ? -6 : 6; boing(0.6); buzz(10); } else { boing(clamp(far / 26, 0.2, 1)); buzz(14); hiss(700, 2600, 0.12, 0.3); } }
        };
    },
    SLOT() {
        const reels = [0, 1, 2].map(i => ({ at: i * 2, v: 0, to: null, stop: 0 })), REST = -0.5, DOWN = 2.0; let a = REST, va = 0, held = null, notch = 0, pulled = false, t = 0, spin = null, strip = 0, shown = 0, ripped = null, flash = 0, grabY = null, tug = 0;
        const ax = 34, ay = -42, hand = () => [ax + Math.sin(a) * 9 + 6, ay - Math.cos(a) * 32];
        const start = () => { if (spin || strip) return false; const r = keep(b => H.lever(b, Math.random)); owed = r.pays; spin = r; t = 0; reels.forEach((e, i) => { e.v = 15 + i * 2; e.to = null; e.stop = 0.65 + i * (i === 2 && r.reels[0] === r.reels[1] ? 0.75 : 0.42); }); if (r.paid) { clay(1, 1); tone(1900, 2100, 0.12, 0.14, 'triangle', 0.05); tone(2500, 2700, 0.2, 0.12, 'triangle', 0.1); } say2('SLOT', r.paid ? 'One token in.' : 'No token, so this one is just for fun.'); return true; };
        const tear = () => { const n = strip; ripped = { y: 0, v: -30, r: 0, w: rand(-3, 3), n, x: 0 }; strip = shown = tug = 0; owed = 0; grabY = null; rip(); buzz([8, 6, 8, 6, 14]); const s = roomSpot('SLOT', -6, -20); screenBurst(s[0], s[1], 18 + n * 2, '#ffce54', 340); for (let i = 0; i < Math.min(n, 8); i++) tone(780 + i * 110, 790 + i * 110, 0.07, 0.1, 'triangle', 0.06 + i * 0.05); say2('SLOT', 'You got ' + n + (n === 1 ? ' ticket.' : ' tickets.')); treasure(); };
        const paper = (c, n, y) => { for (let i = 0; i < n; i++) { box(c, -17, y + i * 10, 22, 10, 1, i % 2 ? '#ffd98a' : '#ffe9b8'); c.fillStyle = '#d8273a'; c.fillRect(-14, y + i * 10 + 3, 16, 1.4); c.fillRect(-14, y + i * 10 + 6, 10, 1.2); c.fillStyle = '#1a0d18'; for (let x = -16; x < 5; x += 3) c.fillRect(x, y + i * 10 + 9.4, 1.4, 0.8); } };
        return {
            draw(c) {
                under(c, 42); const [hx, hy] = hand(); c.save(); c.translate(ax, ay); c.scale(1, Math.max(0.12, Math.abs(Math.cos(a * 0.8)))); if (a > 0.95) c.scale(1, -1); put2(c, roomArt.arm, 7, -18, 0); c.restore(); put2(c, roomArt.hub, ax + 5, ay); put2(c, roomArt.cab, -6, -51);
                c.save(); c.translate(-6, 0); for (let i = 0; i < 3; i++) { const x = -29 + i * 20; c.save(); c.beginPath(); c.rect(x, -71, 18, 28); c.clip(); c.fillStyle = shade(c, 0, -71, 0, -43, '#a89c88', '#fff8e6', '#fff8e6', '#9a8e7c'); c.fillRect(x, -71, 18, 28); const e = reels[i], n = Math.floor(e.at); for (let k = -1; k < 3; k++) { const s = ((n + k) % H.REEL + H.REEL) % H.REEL, y = -57 + (e.at - n - k) * 21; c.globalAlpha = Math.abs(e.v) > 8 ? 0.6 : 1; c.drawImage(roomArt.signs[s], x, y - 9 - (Math.abs(e.v) > 8 ? 3 : 0), 18, Math.abs(e.v) > 8 ? 25 : 18); } c.restore(); }
                c.globalAlpha = 1; c.fillStyle = '#d8273a99'; c.fillRect(-31, -57.4, 62, 0.9); c.font = '9px House, Georgia'; c.textAlign = 'center'; c.fillStyle = flash > 0 && Math.sin(now * 26) > 0 ? '#fff' : '#ffce54'; c.fillText(flash > 0 ? 'WINNER' : book.tokens ? book.tokens + (book.tokens === 1 ? ' TOKEN' : ' TOKENS') : 'NO TOKENS', 0, -86); for (let i = 0; i < 8; i++) { c.fillStyle = (Math.floor(now * (spin || flash > 0 ? 9 : 1.6)) + i) % 2 ? '#fff6c8' : '#a5640a'; c.beginPath(); c.arc(-28 + i * 8, -78, 1.6, 0, 7); c.fill(); } c.restore();
                if (shown > 0) { c.save(); c.beginPath(); c.rect(-30, -29, 60, 90); c.clip(); const n = Math.min(4, strip); paper(c, n, -29 - n * 10 + shown * 10 + tug); c.restore(); } if (ripped) { c.save(); c.translate(ripped.x - 6, ripped.y - 8); c.rotate(ripped.r); c.translate(6, 0); paper(c, Math.min(4, ripped.n), -10); c.restore(); }
            },
            step(dt) {
                if (held == null) { va += (REST - a) * 240 * dt - va * 9 * dt; a += va * dt; if (a < REST - 0.12) { a = REST - 0.12; if (va < -3) thunk(0.5); va *= -0.35; } if (a < 0) pulled = false; }
                if (spin) { t += dt; reels.forEach((e, i) => {
                    if (e.to == null) { const was = Math.floor(e.at); e.at += e.v * dt; if (Math.floor(e.at) !== was && often('reel', 0.045)) click(0.3, 1.5); if (t > e.stop) { let to = Math.ceil(e.at); while (((to % H.REEL) + H.REEL) % H.REEL !== spin.reels[i]) to++; e.to = to; e.at = to - 0.75; } }
                    else if (!e.set) { e.v += (e.to - e.at) * 520 * dt - e.v * 17 * dt; e.at += e.v * dt; if (e.at >= e.to) { e.set = true; thunk(0.8); buzz(16); tone(392 * 2 ** (i * 4 / 12), 392 * 2 ** (i * 4 / 12), 0.14, 0.12, 'triangle'); } }
                    else { e.v += (e.to - e.at) * 520 * dt - e.v * 17 * dt; e.at += e.v * dt; }
                }); if (t > reels[2].stop + 0.75) { const n = spin.pays, r = spin.reels; for (const e of reels) { e.at = ((e.to % H.REEL) + H.REEL) % H.REEL; e.v = 0; e.to = null; e.set = false; } spin = null; if (n) { strip = n; shown = 0; if (n > 1) { flash = n > 3 ? 3 : 1.4; [0, 4, 7, 12, 16, 19, 24].slice(0, n > 8 ? 7 : n > 3 ? 5 : 3).forEach((x, i) => tone(523 * 2 ** (x / 12), 525 * 2 ** (x / 12), 0.22, 0.15, 'square', i * 0.08)); if (n > 3) { shake = 1; const s = roomSpot('SLOT', -6, -50); for (const k of ['#ffce54', '#fff', '#ff5d7d']) screenBurst(s[0], s[1], n > 8 ? 60 : 26, k, 560); } } say2('SLOT', 'Tear off your tickets.'); } else if (new Set(r).size === 1) { flash = 1.4; say2('SLOT', 'That would have paid, with a token in.'); } } }
                if (shown < Math.min(4, strip)) { const was = Math.floor(shown * 3); shown = Math.min(Math.min(4, strip), shown + dt * 4.5); if (Math.floor(shown * 3) !== was) { hiss(2400, 1700, 0.02, 0.5, 2); tone(250, 230, 0.02, 0.1, 'square'); } }
                if (grabY == null) tug *= Math.exp(-dt * 16); if (ripped) { ripped.v += 560 * dt; ripped.y += ripped.v * dt; ripped.r += ripped.w * dt; ripped.x += ripped.w * 8 * dt; if (ripped.y > 400) ripped = null; } flash = Math.max(0, flash - dt);
            },
            down(x, y) {
                if (strip && shown > 0.4 && Math.abs(x + 6) < 24 && y > -34 && y < 28) { grabY = y; room.pulled = 0; hiss(3000, 2400, 0.03, 0.4); return true; }
                const [hx, hy] = hand(); if (Math.hypot(x - hx, y - hy) < 21 || x > 28 && x < 56 && y > -92 && y < -20) { held = y - hy; notch = 0; click(0.6, 0.8); return true; } if (Math.abs(x + 6) < 40 && y > -102 && y < 0) { thunk(0.4); return true; } return false;
            },
            move(x, y) {
                if (grabY != null) { const d = Math.max(0, y - grabY); tug = 11 * (1 - Math.exp(-d / 18)); const n = Math.floor(d / 4); if (n > room.pulled) hiss(2600 + n * 200, 2000, 0.02, 0.35, 4); room.pulled = n; if (d > 20) tear(); return; }
                if (held == null) return; a = clamp(Math.acos(clamp((ay - (y - held)) / 32, -1, 1)), REST, DOWN); if (y - held < ay - 30) a = Math.max(REST, Math.min(a, 0)); const n = Math.floor(clamp(a, 0, 2) / 0.22); if (n > notch) { click(0.5, 0.75 + n * 0.07); buzz(5); } notch = n; if (a > 1.75 && !pulled) { pulled = true; thunk(1); buzz(24); start(); }
            },
            up() { if (grabY != null) { if (room.pulled < 1) tear(); grabY = null; } if (held != null) { hiss(600, 2200, 0.14, 0.3); held = null; } }
        };
    }
};


// ---------- the room
const roomSpot = (id, x, y) => { const s = toyAt(H.TOYS.findIndex(t => t.id === id)); return [s.x + x * s.u, s.y + y * s.u]; };
function openRoom(back) {
    mode = 'room'; roomBack = back || roomBack; shown = []; pack = null; pile = null; hover = [-999, -999]; roomArt ||= drawToys(); owed = 0; scene = null;
    room = { on: -1, held: null, flash: 0, pop: H.TOYS.map(() => 0), lit: H.TOYS.map(() => 0), toys: H.TOYS.map((t, i) => makeToy[t.id]()), sheets: H.TOYS.map((t, i) => hasToy(t.id) ? null : sheetOver(i)), dark: book.dark ? 1 : 0,
        reveal(i) { room.pop[i] = 1; const s = toyAt(i); [0, 5, 9, 12].forEach((n, k) => tone(523 * 2 ** (n / 12), 525 * 2 ** (n / 12), 0.35, 0.13, 'triangle', 0.12 + k * 0.07)); for (const k of ['#ffce54', '#fff', '#cbbfe0']) screenBurst(s.x, s.y - 50 * s.u, 22, k, 380); if (!book.toy) keep(b => { b.toy = H.TOYS[i].id; }); if (room.on === i) chooseToy(i, true); layRoom(); } };
    roomSay(); roomButtons(); layRoom();
}
const roomSay = () => say('The back room', book.toys.length < H.TOYS.length ? 'Touch a sheet to see what is under it.' : 'Touch a toy to see what it does.');
function closeRoom() { mode = 'over'; owed = 0; offAir = 0; room = null; $('pockets').replaceChildren(); const b = roomBack; roomBack = null; b(); }
const treasure = () => { roomButtons(); }, covered = i => room.sheets[i] && !room.sheets[i].off;
function roomButtons() {
    const i = room.on, t = H.TOYS[i], list = [];
    if (t && !hasToy(t.id)) list.push(['Buy it for ' + t.cost + ' tickets', () => buyToy(i), true, book.tickets - owed < t.cost]); else if (t && covered(i)) list.push(['Pull the sheet off', () => room.sheets[i].pull(), true]); else if (t) list.push([book.toy === t.id ? 'Turn off' : 'Turn on', () => switchToy(i), true]);
    buttons(...list, ['Back', closeRoom, !list.length]);
}
// Touching a toy anywhere tells you about it.
function chooseToy(i, again) { if (room.on === i && !again) return; room.on = i; const t = H.TOYS[i]; say(t.name, hasToy(t.id) && covered(i) ? 'Grab the sheet and pull it off.' : t.does); roomButtons(); }
function buyToy(i) { const t = H.TOYS[i]; if (!keep(b => H.buyToy(b, t.id))) return; room.sheets[i].loose = true; clay(3, 1); tone(880, 1320, 0.16, 0.16, 'triangle', 0.1); buzz([10, 20, 14]); const s = toyAt(i); screenBurst(s.x, s.y + 12 * s.u, 20, '#ffce54', 300); chooseToy(i, true); layRoom(); }
function switchToy(i) { const t = H.TOYS[i], on = book.toy === t.id; keep(b => { b.toy = on ? '' : t.id; }); click(1, 0.75); buzz(14); tone(on ? 520 : 390, on ? 300 : 780, 0.12, 0.16, 'triangle', 0.03); if (!on) room.pop[i] = 0.6; chooseToy(i, true); layRoom(); }
// Real buttons along the foot of each toy, for keys and screen readers.
function layRoom() {
    if (!room) return; $('pockets').replaceChildren(...H.TOYS.map((t, i) => { const s = toyAt(i), b = document.createElement('button'), mine = hasToy(t.id); b.style.cssText = `left:${s.x - 40 * s.u}px;top:${s.y + 5 * s.u}px;width:${80 * s.u}px;height:${20 * s.u}px`; b.setAttribute('aria-label', t.name + (mine ? book.toy === t.id ? ', on' : ', off' : ', ' + t.cost + ' tickets')); b.addEventListener('click', () => { wake(); click(0.5); chooseToy(i); }); return b; }));
}
const roomLocal = (i, e) => { const s = toyAt(i); return [(e.clientX - s.x) / s.u, (e.clientY - s.y) / s.u]; };
function roomDown(e) {
    if (!room || room.held) return; let best = -1, d = 1e9; H.TOYS.forEach((t, i) => { const [x, y] = roomLocal(i, e), wide = Math.max(...BODY[t.id].map(b => Math.abs(b[0]) + b[2])) + 12, k = Math.abs(x) / wide - toyAt(i).row * 0.3; if (k < d && Math.abs(x) < wide && y < 30 && y > -UP) { d = k; best = i; } });
    if (best < 0) return pokeRoom(e.clientX, e.clientY); const at = roomLocal(best, e), it = covered(best) ? room.sheets[best] : room.toys[best]; chooseToy(best); if (it.down(...at)) room.held = { it, i: best, id: e.pointerId };
}
function roomMove(e) { const h = room && room.held; if (h && h.id === e.pointerId) h.it.move(...roomLocal(h.i, e)); }
function roomUp(e) { const h = room && room.held; if (h && h.id === e.pointerId) { room.held = null; h.it.up(); } }
// The window and the clock are there to be poked as well.
function pokeRoom(x, y) {
    if (!scene) return; const k = scene.u, inside = ([a, b, w, h]) => x > a * k && x < (a + w) * k && y > b * k && y < (b + h) * k;
    if (inside(scene.glass)) { room.flash = 1; hiss(260, 60, 1.6, 0.7, 0.5, 'lowpass', 0.35); tone(70, 38, 1.1, 0.4, 'sine', 0.35); buzz([0, 350, 40, 30, 60]); } else if (inside(scene.clock)) { ding(0.5, 0.62); ding(0.4, 0.5); room.tock = 1; buzz(8); }
}

// ---------- painting it. Everything is on one grid of big pixels, the same size as the toys'.
const edged = (c, x, y, w, h, r, fill) => { box(c, x - 1.5, y - 1.5, w + 3, h + 3, r + 1.5, '#1a0a12'); box(c, x, y, w, h, r, fill); };
function grain(c, x, y, w, h, tone) { c.fillStyle = tone; for (let i = 0; i < w * h / 60; i++) c.fillRect(x + bits2.r() * (w - 14) | 0, y + bits2.r() * h | 0, 5 + bits2.r() * 14 | 0, 1); }
function sideboard(c, x, y, w, deep) {
    c.fillStyle = '#0a030a66'; c.fillRect(x - 6, y + deep - 2, w + 12, 7); for (const k of [x + 8, x + w - 18]) edged(c, k, y + deep - 12, 10, 14, 2, '#4a2212'); edged(c, x + 2, y + 6, w - 4, deep - 14, 2, shade(c, 0, y, 0, y + deep, '#8a4422', '#5a2814')); grain(c, x + 4, y + 9, w - 8, deep - 20, '#a4562c55');
    const n = 3, dw = (w - 16) / n; for (let i = 0; i < n; i++) { const a = x + 8 + i * dw; edged(c, a + 3, y + 14, dw - 6, deep - 30, 2, shade(c, 0, y + 12, 0, y + deep - 12, '#a85a2c', '#75371a')); c.fillStyle = '#ffc98a40'; c.fillRect(a + 4, y + 15, dw - 8, 1); grain(c, a + 5, y + 17, dw - 10, deep - 36, '#5a281480'); edged(c, a + dw / 2 - 7, y + 14 + (deep - 30) / 2 - 2, 14, 3, 1.5, shade(c, a + dw / 2 - 7, 0, a + dw / 2 + 7, 0, ...BRASS)); }
    edged(c, x - 4, y - 3, w + 8, 9, 2, '#b8683a'); c.fillStyle = '#e8a068'; c.fillRect(x - 3, y - 3, w + 6, 1); c.fillStyle = '#7a3a1c'; c.fillRect(x - 3, y + 4, w + 6, 2);
}
function desk(c, x, y, w, deep) {
    c.fillStyle = '#0a030a66'; c.fillRect(x - 6, y + deep - 2, w + 12, 7); for (const k of [x + 5, x + w - 17]) edged(c, k, y + 20, 12, deep - 18, 2, shade(c, k, 0, k + 12, 0, '#3f6a5a', '#20443a')); edged(c, x + 2, y + 6, w - 4, 21, 2, shade(c, 0, y + 6, 0, y + 27, '#3f7a64', '#245044'));
    for (const k of [x + 12, x + w / 2 + 4]) { edged(c, k, y + 11, w / 2 - 16, 11, 1.5, '#357060'); c.fillStyle = '#8fd0b040'; c.fillRect(k + 1, y + 12, w / 2 - 18, 1); bits2.ball(c, k + w / 4 - 8, y + 17, 2.6, '#fff6c8', '#e0a02c', '#7a4a10'); }
    edged(c, x - 4, y - 3, w + 8, 9, 2, '#5a9a80'); c.fillStyle = '#a8e0c4'; c.fillRect(x - 3, y - 3, w + 6, 1); c.fillStyle = '#20443a'; c.fillRect(x - 3, y + 4, w + 6, 2);
}
function stand(c, x, y, w, deep) {
    c.fillStyle = '#0a030a66'; c.fillRect(x - 5, y + deep - 2, w + 10, 7); edged(c, x + 4, y + 5, w - 8, deep - 6, 2, shade(c, x, 0, x + w, 0, '#4a1030', '#8a2450', '#3a0c26')); const m = x + w / 2, k = y + deep / 2 + 3; bits2.poly(c, '#1a0a12', m, k - 13, m + 11, k, m, k + 13, m - 11, k); bits2.poly(c, '#ffce54', m, k - 10, m + 8, k, m, k + 10, m - 8, k); bits2.poly(c, '#fff0b0', m, k - 10, m, k, m - 8, k);
    edged(c, x, y - 3, w, 9, 2, shade(c, x, 0, x + w, 0, ...BRASS)); edged(c, x, y + deep - 7, w, 8, 2, shade(c, x, 0, x + w, 0, ...BRASS));
}
function picture2(c, x, y, w, h, draw, tilt = 0) { c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(tilt); c.translate(-w / 2, -h / 2); c.fillStyle = '#0a030a55'; c.fillRect(-1, 3, w + 6, h + 3); edged(c, -3, -3, w + 6, h + 6, 1, '#b07a34'); c.fillStyle = '#f0c878'; c.fillRect(-3, -3, w + 6, 1); c.beginPath(); c.rect(0, 0, w, h); c.clip(); draw(w, h); c.restore(); }
function paintRoom() {
    const z = plan(), { w, h, u } = z, cx = W / 2 / u, back = Math.round(z.back / u), front = Math.round(z.front / u), sheet = () => { const k = document.createElement('canvas'); k.width = w; k.height = h; return [k, k.getContext('2d')]; }, [far, c] = sheet(), [near, f] = sheet(), deep = 66, floor = back + deep - 12, real = sheet3.ready; let neon = null; bits2.seed = 11;
    const tiles = (name, y0, y1) => { const [, , tw, th] = PRINTS[name], x0 = Math.round(cx) % tw - tw; c.save(); c.beginPath(); c.rect(0, y0, w, y1 - y0); c.clip(); for (let y = y0; y < y1; y += th) for (let x = x0; x < w; x += tw) print3(c, name, x, y); c.restore(); }, shadow = (c, x, y, a, b) => { c.fillStyle = '#14040c70'; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); };
    // Paper on the wall, boards on the floor, panels between.
    const rail = back - 34;
    if (real) { tiles('paper', 0, rail + 2); c.fillStyle = '#2a0a3040'; c.fillRect(0, 0, w, rail); tiles('boards', floor, h); tiles('wains', floor - 95, floor + 1); const k = c.createLinearGradient(0, floor, 0, floor + 34); k.addColorStop(0, '#1a060c90'); k.addColorStop(1, '#1a060c00'); c.fillStyle = k; c.fillRect(0, floor, w, 34); c.fillStyle = '#1a060c55'; c.fillRect(0, rail + 8, w, 3); }
    else {
    c.fillStyle = shade(c, 0, 0, 0, floor, '#2e1230', '#4c1f40', '#5a2744'); c.fillRect(0, 0, w, floor); for (let y = -4; y < floor; y += 22) for (let x = 0; x < w + 22; x += 22) { const o = (Math.round(y / 22) % 2) * 11 + (cx % 22); bits2.poly(c, '#6a2f4e', x + o, y - 7, x + o + 5, y, x + o, y + 7, x + o - 5, y); bits2.poly(c, '#84405a', x + o, y - 3, x + o + 2, y, x + o, y + 3, x + o - 2, y); }
    c.fillStyle = shade(c, 0, rail, 0, floor, '#4a2030', '#371626'); c.fillRect(0, rail, w, floor - rail); c.fillStyle = '#1a0a12'; c.fillRect(0, rail - 1, w, 7); c.fillStyle = '#8a4a34'; c.fillRect(0, rail, w, 5); c.fillStyle = '#c07a50'; c.fillRect(0, rail, w, 1); for (let x = cx % 44 - 44; x < w; x += 44) { c.strokeStyle = '#1f0c16'; c.lineWidth = 1; c.strokeRect(Math.round(x) + 5.5, rail + 11.5, 33, floor - rail - 22); c.fillStyle = '#6a3040'; c.fillRect(Math.round(x) + 6, rail + 12, 32, 1); }
    c.fillStyle = shade(c, 0, floor, 0, h, '#5a2f1e', '#8a4e2c', '#6a3820'); c.fillRect(0, floor, w, h - floor); let y = floor, gap = 7; while (y < h) { c.fillStyle = '#2f150e'; c.fillRect(0, Math.round(y), w, 1); c.fillStyle = '#b4703f55'; c.fillRect(0, Math.round(y) + 1, w, 1); for (let x = bits2.r() * 60; x < w; x += 50 + bits2.r() * 60) { c.fillStyle = '#2f150e'; c.fillRect(x | 0, y | 0, 1, gap); } grain(c, 0, y + 2, w, Math.max(1, gap - 3), '#3f1d1255'); y += gap; gap *= 1.28; } c.fillStyle = '#1a0a12'; c.fillRect(0, floor - 7, w, 8); c.fillStyle = '#7a4030'; c.fillRect(0, floor - 6, w, 5); c.fillStyle = '#b06a48'; c.fillRect(0, floor - 6, w, 1);
    }
    // A rug.
    const ry = z.wide ? front + 74 : floor + 62; if (real) print3(c, z.wide ? 'rugw' : 'rugp', Math.round(cx) - (z.wide ? 254 : 169), Math.round(ry) - (z.wide ? 38 : 56)); else for (const [k, t] of [[1, '#1a0a12'], [0.985, '#c89a3c'], [0.94, '#7a1a34'], [0.8, '#c89a3c'], [0.785, '#9a2440']]) { c.fillStyle = t; c.beginPath(); c.ellipse(cx, ry, (z.wide ? 250 : 165) * k, (z.wide ? 34 : 52) * k, 0, 0, 7); c.fill(); }
    // The window, over the radio. The rest of it is drawn as it happens.
    const rx = Math.round(cx + (z.wide ? SHELF.RADIO[2] : SHELF.RADIO[0])), gh = 78, gw = 92, glass = [rx - gw / 2, back - 84 - gh, gw, gh]; if (real) print3(c, 'winf', glass[0] - 18, glass[1] - 11); else { edged(c, glass[0] - 6, glass[1] - 6, gw + 12, gh + 12, 2, '#8a4a2c'); c.fillStyle = '#d08a5a'; c.fillRect(glass[0] - 6, glass[1] - 6, gw + 12, 1); edged(c, glass[0] - 11, glass[1] + gh + 4, gw + 22, 6, 1, '#a45c36'); } const [city, v] = sheet(); city.width = gw; city.height = gh;
    v.fillStyle = shade(v, 0, 0, 0, gh, '#0c1236', '#23306a', '#6a4a8a', '#c86a7a'); v.fillRect(0, 0, gw, gh); bits2.ball(v, gw - 20, 17, 8, '#fffbe6', '#f4e6b4', '#d8c078'); v.fillStyle = '#e0cc8c'; v.fillRect(gw - 23, 15, 3, 2); v.fillRect(gw - 18, 20, 2, 2); v.fillStyle = '#fff'; for (let i = 0; i < 24; i++) v.fillRect(bits2.r() * gw | 0, bits2.r() * 34 | 0, 1, 1);
    const lights = []; for (const [t, low, tall] of [['#2a2a5c', 34, 18], ['#15153a', 50, 20]]) for (let x = -4; x < gw;) { const bw = 9 + bits2.r() * 9 | 0, by = low + bits2.r() * tall | 0; v.fillStyle = t; v.fillRect(x, by, bw, gh); v.fillStyle = '#4a4a8a55'; v.fillRect(x, by, bw, 1); for (let a = x + 2; a < x + bw - 2; a += 3) for (let b = by + 3; b < gh; b += 5) if (bits2.r() < 0.42) lights.push([a, b, bits2.r() * 9]); x += bw; }
    // Pictures, and a clock that tells the right time.
    const px = z.wide ? cx + 200 : cx - 118, py = z.wide ? back - 172 : back - 158; if (real) print3(c, 'poster', Math.round(px) - 6, Math.round(py) - 7); else picture2(c, px, py, 34, 44, (a, b) => { c.fillStyle = shade(c, 0, 0, 0, b, '#e8b04a', '#d8573a'); c.fillRect(0, 0, a, b); bits2.rays?.(c, 17, 24, 10, '#ffe08a44'); bits2.die(c, 17, 23, 19, { look: 'happy' }); c.fillStyle = '#3a0c1a'; c.fillRect(0, b - 9, a, 9); c.fillStyle = '#ffce54'; c.font = '8px House, Georgia'; c.textAlign = 'center'; c.fillText('LUCKY', 17, b - 2); }, -0.03);
    if (z.wide && real) print3(c, 'seven', Math.round(cx) + 252, back - 164); else if (z.wide) picture2(c, cx + 258, back - 158, 26, 34, (a, b) => { c.fillStyle = '#f8e8c6'; c.fillRect(0, 0, a, b); c.font = '22px House, Georgia'; c.textAlign = 'center'; c.fillStyle = '#c22c3c'; c.fillText('7', 13, 24); }, 0.05);
    const clock = z.wide ? [cx - 92, back - 162, 34, 34] : [cx + 82, back - 148, 34, 34], kx = clock[0] + 17, ky = clock[1] + 17; if (real) print3(c, 'clockf', Math.round(kx) - 23, Math.round(ky) - 23); else { c.fillStyle = '#0a030a55'; c.beginPath(); c.arc(kx + 2, ky + 4, 18, 0, 7); c.fill(); for (const [r, t] of [[18.5, '#1a0a12'], [17, '#e0a02c'], [14, '#7a4a10'], [13, '#fff6e2']]) { c.fillStyle = t; c.beginPath(); c.arc(kx, ky, r, 0, 7); c.fill(); } c.fillStyle = '#5a2a30'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, l = i % 3 ? 1.4 : 2.4; c.fillRect(kx + Math.sin(a) * 10.8 - l / 2, ky - Math.cos(a) * 10.8 - l / 2, l, l); } }
    if (real) { const m = Math.round(cx), put = (c, n, x, y, wide) => { shadow(c, x + PRINTS[n][6] / 2, y + PRINTS[n][7] - 7, wide, 7); print3(c, n, x, y); }; if (z.wide) { put(c, 'side', m - 334, back - 30, 158); put(f, 'records', m + 156, front + 4, 0); put(f, 'pedw', m - 34, front - 30, 66); put(f, 'deskw', m + 84, front - 30, 114); } else { put(c, 'side', m - 162, back - 30, 158); put(f, 'records', m - 96, front + 32, 0); put(f, 'deskp', m - 170, front - 32, 106); put(f, 'pedp', m + 32, front - 32, 56); } }
    else if (z.wide) { sideboard(c, cx - 318, back, 288, deep); stand(f, cx - 22, front, 116, deep); desk(f, cx + 96, front, 210, deep); } else { sideboard(c, cx - 148, back, 292, deep); desk(f, cx - 158, front, 198, deep + 30); stand(f, cx + 44, front, 98, deep + 30); }
    const up = Math.round((z.wide ? 48 : 58) / u), strip = (n, y) => { const tw = 264, x0 = Math.round(cx) % tw - tw; for (let x = x0; x < w; x += tw) print3(c, n, x, y); };
    if (real) {
        // What else has ended up in here.
        const m = Math.round(cx), at = (n, x, y) => { c.save(); c.shadowColor = '#0a030870'; c.shadowOffsetX = 3; c.shadowOffsetY = 4; print3(c, n, x, y); c.restore(); }, foot = (n, x, y, wide) => { const [, , , b, , dy] = PRINTS[n]; shadow(f, x + PRINTS[n][6] / 2 + 3, y + dy + b - 3, wide, 5); print3(f, n, x, y); };
        strip('cornice', up);
        if (z.wide) { at('dart', m - 304, back - 172); neon = [m + 4, back - 186]; at('trophies', m + 74, back - 132); foot('plant', Math.max(-6, m - 318), h - 116, 20); foot('cat', m + 186, h - 50, 42); }
        else { const room3 = back - 175 - up; if (room3 > 70) at('trophies', m - 140, back - 238); if (room3 > 70) neon = [m + 62, back - 232]; }
        if (neon) print3(c, 'neon', ...neon);
    }
    // The corners are in shadow.
    const dim2 = c.createRadialGradient(cx, back - 30, 60, cx, back, Math.max(w, h) * 0.72); dim2.addColorStop(0, '#0c083000'); dim2.addColorStop(1, '#0c0830c8'); c.fillStyle = dim2; c.fillRect(0, 0, w, h);
    if (real) {
        // The desk lamp warms its end of the wall, and the moon comes in at the window and lies across the floor.
        c.save(); c.globalCompositeOperation = 'lighter'; const lx = Math.round(cx + (z.wide ? SHELF.LAMP[2] : SHELF.LAMP[0])), wash = (x, y, r0, tone, n) => { const q = c.createRadialGradient(x, y, 0, x, y, r0); q.addColorStop(0, tone + n); q.addColorStop(1, tone + '00'); c.fillStyle = q; c.fillRect(x - r0, y - r0, r0 * 2, r0 * 2); }; if (hasToy('LAMP')) wash(lx, back - 40, 130, '#ff9a48', '58');
        const [gx, gy] = glass; bits2.poly(c, '#7f9cff14', gx, gy, gx + gw, gy, gx + gw + 150, h, gx + 20, h); const fy = floor + 8, fh = Math.max(30, Math.min(70, h - floor - 14)); for (const n of [0, 1]) for (const m of [0, 1]) { const y0 = fy + m * (fh / 2 + 2), y1 = y0 + fh / 2 - 2, sl = y => (y - fy) * 0.7, x0 = gx + 44 + n * 50; bits2.poly(c, '#8fa8ff38', x0 + sl(y0), y0, x0 + 45 + sl(y0), y0, x0 + 47 + sl(y1), y1, x0 + 2 + sl(y1), y1); } c.restore();
    } if (real) strip('garland', up + 17);
    return { far, near, city, lights, glass, clock, neon, u, w: W, h: HH, back, front, floor };
}
const drops = Array.from({ length: 26 }, (_, i) => [i * 37 % 92, i * 53 % 78, 70 + i * 29 % 60]);
function drawWindow(c, dt) {
    const [x, y, w, h] = scene.glass; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.drawImage(scene.city, x, y); room.flash = Math.max(0, room.flash - dt * 1.7); for (const [a, b, t] of scene.lights) { if (Math.sin(now * 0.35 + t * 5) < -0.55) continue; c.fillStyle = t > 7 ? '#ff9d6a' : '#ffd98a'; c.fillRect(x + a, y + b, 1, 2); }
    if (room.flash > 0) { c.fillStyle = `rgba(214,226,255,${(room.flash > 0.72 || room.flash < 0.6 && room.flash > 0.4 ? 0.75 : 0.15) * Math.min(1, room.flash * 2)})`; c.fillRect(x, y, w, h); if (room.flash > 0.5) { c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); [[24, 0], [30, 14], [22, 20], [33, 36], [27, 40], [34, 58]].forEach(([a, b]) => c.lineTo(x + a, y + b)); c.stroke(); } }
    c.fillStyle = '#bcd0ff77'; for (const d of drops) { if (!calm.matches) d[1] = (d[1] + d[2] * dt) % 90; c.fillRect(x + d[0], y + d[1] - 8 | 0, 1, 5); } c.fillStyle = '#ffffff14'; bits2.poly(c, '#ffffff12', x + 8, y + h, x + 40, y, x + 54, y, x + 22, y + h); c.restore(); c.fillStyle = '#1a0a12'; c.fillRect(x + w / 2 - 2.5, y, 5, h); c.fillRect(x, y + h / 2 - 2.5, w, 5); c.fillStyle = '#b06a38'; c.fillRect(x + w / 2 - 1.5, y, 3, h); c.fillRect(x, y + h / 2 - 1.5, w, 3); c.fillStyle = '#d8935a'; c.fillRect(x + w / 2 - 1.5, y, 1, h); c.fillRect(x, y + h / 2 - 1.5, w, 1);
}
function drawWallClock(c, dt) {
    const d = new Date(), x = scene.clock[0] + 17, y = scene.clock[1] + 17, s = d.getSeconds(), m = d.getMinutes() + s / 60, hand = (a, l, w, t) => { c.strokeStyle = t; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); c.stroke(); }; room.tock = Math.max(0, (room.tock || 0) - dt); const j = Math.sin(now * 60) * room.tock * 0.12; hand((d.getHours() % 12 + m / 60) * Math.PI / 6 + j, 6, 2.2, '#2a1420'); hand(m * Math.PI / 30 - j, 9.5, 1.6, '#2a1420'); hand(s * Math.PI / 30, 10, 0.8, '#d8273a'); c.fillStyle = '#d8273a'; c.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
}
function drawRoom(dt) {
    const step = Math.min(dt, 0.034), c = o2; if (!scene || scene.w !== W || scene.h !== HH) scene = paintRoom(); const u = scene.u, off = shake > 0.02 ? [rand(-1, 1) * shake * 4, rand(-1, 1) * shake * 4] : [0, 0];
    room.time = (room.time || 0) + step; let n = 0; while (room.time >= 1 / 120 && n++ < 5) { room.time -= 1 / 120; room.toys.forEach((t, i) => { if (!covered(i)) t.step(1 / 120); }); room.sheets.forEach((s, i) => { if (s) { s.step(1 / 120); if (s.done) room.sheets[i] = null; } }); }
    c.save(); c.translate(...off); c.imageSmoothingEnabled = false; c.globalAlpha = 1; const flat = f => { c.save(); c.scale(u, u); f(); c.restore(); }, glow = (x, y, r, tone, a) => { c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; const f = c.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, tone); f.addColorStop(1, tone.slice(0, 7) + '00'); c.fillStyle = f; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; };
    const each = f => H.TOYS.forEach((t, i) => { const s = toyAt(i); c.save(); c.translate(s.x, s.y); c.scale(s.u, s.u); f(t, i, s); c.restore(); });
    const stood = row => each((t, i, s) => {
        if (s.row !== row) return; const has = hasToy(t.id), on = book.toy === t.id && !covered(i); room.pop[i] = Math.max(0, room.pop[i] - dt * 1.8); room.lit[i] += ((room.on === i ? 1 : 0) - room.lit[i]) * (1 - Math.exp(-dt * 14)); if (room.lit[i] > 0.02) glow(0, -46, 82, '#ffe0a0', 0.3 * room.lit[i]);
        if (covered(i)) { room.sheets[i].draw(c); if (!has) { const w = t.cost > 9 ? 33 : 27; c.save(); c.translate(0, 9); c.rotate(Math.sin(i * 7) * 0.04); label(String(t.cost), 0, 4, 13, book.tickets - owed >= t.cost ? 'gold' : 'off', { chip: 'ticket' }); c.restore(); } return; }
        const k = Math.sin(room.pop[i] * Math.PI * 3) * room.pop[i] * 0.12; c.save(); c.scale(1 - k, 1 + k); room.toys[i].draw(c); c.restore();
        // A little lamp set into the wood in front of it shows whether it is on.
        box(c, -9, 6.5, 18, 6, 3, '#1a0a12'); box(c, -7.5, 8, 15, 3, 1.5, on ? '#7dffb0' : '#4a3440');
    });
    flat(() => { c.drawImage(scene.far, 0, 0); drawWindow(c, dt); drawWallClock(c, dt); }); stood(0); flat(() => c.drawImage(scene.near, 0, 0)); stood(1);
    // Lights out: everything goes blue and dim, and what has a bulb in it stays bright.
    room.dark += ((book.dark ? 1 : 0) - room.dark) * (1 - Math.exp(-dt * 26)); if (room.dark > 0.01) { c.globalCompositeOperation = 'multiply'; c.globalAlpha = room.dark; c.fillStyle = '#2b2450'; c.fillRect(-20, -20, W + 40, HH + 40); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; flat(() => { const [x, y, w, h] = scene.glass; glow(x + w / 2, y + h / 2, 110, '#8fa8ff', 0.28 * room.dark); if (room.flash > 0.4) glow(x + w / 2, y + h / 2, 260, '#dfe8ff', room.flash * 0.6); }); }
    if (scene.neon) flat(() => glow(scene.neon[0] + 33, scene.neon[1] + 40, 74, '#ff4f9a', (Math.sin(now * 0.9) > 0.985 ? 0.12 : 0.36) + room.dark * 0.3));
    each((t, i) => { if (covered(i)) return; if (t.id === 'LAMP') glow(0, -58, 170, '#ffb850', 0.34 * (1 - room.dark)); if (t.id === 'RADIO') glow(24, -51, 34, '#ffa030', 0.25 + room.dark * 0.45); if (t.id === 'SLOT') glow(-6, -72, 58, '#ff6a50', 0.12 + room.dark * 0.4); if (book.toy === t.id) glow(0, 9, 40, '#7dffb0', 0.4 + room.dark * 0.25); });
    each((t, i) => { const s = room.sheets[i]; if (s && s.off) s.draw(c); });
    c.restore(); c.globalAlpha = 1; c.imageSmoothingEnabled = true;
}
