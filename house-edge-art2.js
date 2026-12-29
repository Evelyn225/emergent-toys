'use strict';
// House Edge: the pictures and small signs for cards 24 to 31, painted the same way as the first 24 in house-edge-art.js.
(() => {
    const { sky, glow, rays, stars, table, poly, ball, die, card, star, r } = bits2, INK = '#0e0712';
    // Paints f on its own layer and lays it down with a dark edge, so things that overlap inside a subject stay apart.
    const cut = (c, f, tone = INK) => { const [k, q] = [0, 1].map(() => { const e = document.createElement('canvas'); e.width = 90; e.height = 88; return e; }), a = k.getContext('2d'), b = q.getContext('2d'); f(a); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.drawImage(k, x, y); b.globalCompositeOperation = 'source-in'; b.fillStyle = tone; b.fillRect(0, 0, 90, 88); c.drawImage(q, 0, 0); c.drawImage(k, 0, 0); };
    const at = (c, x, y, a, s, f) => { c.save(); c.translate(x, y); c.rotate(a); if (s.length) c.scale(...s); else c.scale(s, s); f(c); c.restore(); };
    const oval = (c, tone, x, y, a, b, t = 0) => { c.fillStyle = tone; c.beginPath(); c.ellipse(x, y, a, b, t, 0, 7); c.fill(); };
    const box = (c, tone, x, y, w, h, k) => { c.fillStyle = tone; c.beginPath(); c.roundRect(x, y, w, h, k); c.fill(); };
    const path = (c, tone, d) => { c.fillStyle = tone; c.fill(new Path2D(d)); };
    const fade = (c, x, y, a, b, ...tones) => { const f = c.createLinearGradient(x, y, a, b); tones.forEach((t, i) => f.addColorStop(i / (tones.length - 1), t)); return f; };
    // A pair of legs in mid stride with boots on, hung under a die.
    const legs = (c, x, y, s, tone = '#c4814a', boot = '#4a2030') => { c.lineJoin = c.lineCap = 'round'; for (const p of [[-0.2, 0, -0.42, 0.26, -0.72, 0.18], [0.2, 0, 0.28, 0.36, 0.58, 0.38]]) { c.strokeStyle = tone; c.lineWidth = s * 0.15; c.beginPath(); c.moveTo(x + p[0] * s, y); c.lineTo(x + p[2] * s, y + p[3] * s); c.stroke(); c.strokeStyle = boot; c.lineWidth = s * 0.2; c.beginPath(); c.moveTo(x + p[2] * s, y + p[3] * s); c.lineTo(x + p[4] * s, y + p[5] * s); c.stroke(); } };
    const chip = (c, x, y, k, light, tone, dark) => { ball(c, x, y, k, light, tone, dark); c.save(); c.beginPath(); c.arc(x, y, k, 0, 7); c.clip(); for (let i = 0; i < 6; i++) at(c, x, y, i * 1.047, 1, () => { c.fillStyle = '#fff4dc'; c.fillRect(-k * 0.2, -k, k * 0.4, k * 0.36); }); c.restore(); oval(c, '#fff4dc', x, y, k * 0.56, k * 0.56); oval(c, '#ffce3a', x, y, k * 0.36, k * 0.36); };
    const SUITS = ['M0 9C-3 4-10 1-10-4C-10-10-2-11 0-5C2-11 10-10 10-4C10 1 3 4 0 9Z', 'M0-10C3-5 10-2 9 3C8 8 2 7 1 4L4 10H-4L-1 4C-2 7-8 8-9 3C-10-2-3-5 0-10Z', 'M0-11L8 0L0 11L-8 0Z', 'M-4-6A4.6 4.6 0 1 1 4-6L4-3A4.6 4.6 0 1 1 1.6 4L4 10H-4L-1.6 4A4.6 4.6 0 1 1-4-3Z'];
    // A playing card from the front, or from the back when suit is -1.
    const leaf = (c, x, y, h, a, suit, flat = 1) => cut(c, k => at(k, x, y, a, [flat, 1], () => { const w = h * 0.72; box(k, '#fff8e6', -w / 2, -h / 2, w, h, h * 0.1); if (suit < 0) { k.fillStyle = '#2f62d8'; k.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4); poly(k, '#a8d0ff', 0, -h * 0.26, w * 0.24, 0, 0, h * 0.26, -w * 0.24, 0); } else { poly(k, '#dccbb8', w / 2, h * 0.1, w / 2, h / 2, -w * 0.1, h / 2); at(k, 0, 0, 0, h / 34, () => path(k, suit % 2 ? '#1c1222' : '#e0243c', SUITS[suit])); } }));
    // A dove side on, facing right, wings up.
    const dove = (c, x, y, s, a, flip = 1) => cut(c, k => at(k, x, y, a, [s * flip, s], () => {
        path(k, '#8fa4dc', 'M2-4Q4-20 20-31L20-24L25-23L21-17L24-13L18-9L10-2Z'); path(k, '#d4e0fc', 'M-10 0L-27 1L-24 5L-28 8L-22 10L-23 14L-6 8Z');
        path(k, '#ffffff', 'M-14 3Q-4-7 8-7Q9-14 16-14Q22-13 22-7Q21 8 4 10Q-8 11-14 3Z'); path(k, '#b4c4ee', 'M-14 3Q2 9 20 0Q17 9 4 10Q-8 11-14 3Z');
        path(k, '#6f84c4', 'M9 0Q8-20-7-33L-9-26L-15-27L-14-20L-20-19L-17-13L-21-10Q-14 2-2 4Z'); path(k, '#f4f8ff', 'M7-1Q6-19-6-31L-8-24L-13-24L-12-18L-17-17L-14-12L-18-9Q-12 1-2 2Z');
        path(k, '#ff9a2e', 'M21-10L28-7L21-5Z'); oval(k, '#1a1030', 17, -9, 1.7, 1.9);
    }));
    SCENES.push(
        // Skip: a card skimming off the table.
        [c => { sky(c, '#3a0f40', '#c83a54', '#ffb060'); glow(c, 62, 34, 44, '#ffe2a0', 0.9); table(c, 44, '#1c946a', '#0a3f3a'); for (const [x, y, k] of [[7, 51, 5], [27, 60, 9], [53, 74, 14]]) for (const [n, t] of [[1.8, '#4fd0a0'], [1.15, '#b8ffe0']]) { c.strokeStyle = t; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, k * n, k * n * 0.36, 0, 0, 7); c.stroke(); } },
            c => { const arc = (p, a, b) => { for (const [k, t] of [[1, '#c42a3a'], [0.66, '#ff7a5a'], [0.28, '#fff0d8']]) { c.fillStyle = t; for (let i = 0; i <= 60; i++) { const u = i / 60, v = 1 - u, w = (a + (b - a) * u) * k; c.beginPath(); c.arc(v * v * p[0] + 2 * u * v * p[2] + u * u * p[4], v * v * p[1] + 2 * u * v * p[3] + u * u * p[5], w, 0, 7); c.fill(); } } }; arc([7, 51, 16, 24, 27, 60], 1.2, 2.2); arc([27, 60, 38, 8, 53, 74], 1.8, 3.2); arc([53, 74, 56, 44, 68, 28], 2.4, 5); cut(c, k => at(k, 65, 22, 0, [1, 0.88], () => card(k, 0, 0, 42, 1, '#e8364a'))); },
            c => { for (const [x, y, k] of [[7, 51, 5], [27, 60, 8], [53, 74, 13]]) { star(c, x, y, k, k * 0.36, 8, '#ffb52e', 0.2); star(c, x, y, k * 0.6, k * 0.26, 8, '#fff', 0.2); } }],
        // Drill: a steel bit going into the top of a die.
        [c => { sky(c, '#0a1420', '#1f3c58', '#5d86a4'); for (let i = 0; i < 5; i++) { c.fillStyle = '#0a182860'; c.fillRect(i * 20, 0, 3, 88); } glow(c, 44, 44, 46, '#ffb04a', 0.75); table(c, 78, '#3a4450', '#141b24'); },
            c => { cut(c, k => { die(k, 45, 66, 37, { look: 'scared', hue: 212, sat: 16, l: 78 }); oval(k, '#120c1a', 49, 46, 12, 4); }); poly(c, INK, 47, 48, 57, 48, 54, 53, 58, 57, 53, 61, 55, 55, 50, 53); poly(c, INK, 40, 48, 46, 48, 40, 53, 37, 58, 37, 52);
                cut(c, k => { k.beginPath(); k.rect(0, 0, 90, 48); k.clip(); at(k, 49, 52, 0.14, 1, () => { for (let i = 0; i < 5; i++) { const t = -9 - i * 7.6, b = 5.4 + i * 4.2, a = i * 4.2 - 1.4, B = t + 9; poly(k, '#2c3a4a', -b, t + 5, b, t, Math.max(1, a), B, -Math.max(1, a), B + 4); poly(k, '#8fa6ba', -b, t + 4, b * 0.4, t + 1, a * 0.4, B - 2, -Math.max(1, a), B); poly(k, '#f2f8fc', -b, t + 4, -b * 0.35, t + 2, -a * 0.35, B - 2, -Math.max(1, a), B); } k.fillStyle = fade(k, -23, 0, 23, 0, '#ff8a80', '#d8273a', '#6e0f24'); k.fillRect(-23, -56, 46, 14); }); });
                for (const [x, y, q, a] of [[13, 36, 5, 0.4], [79, 28, 5, 1], [22, 18, 4, 1.3], [80, 52, 4, 0.2], [11, 58, 3.4, 0.9]]) cut(c, k => at(k, x, y, a, q / 5, () => { poly(k, '#dfeaf2', -5, -3, 3, -5, 1, 1, -4, 4); poly(k, '#6f8496', 3, -5, 6, 2, -4, 4, 1, 1); })); },
            c => { for (const [a, d, l] of [[0.05, 17, 14], [0.42, 17, 16], [0.82, 20, 12]]) for (const s of [-1, 1]) at(c, 49, 45, s < 0 ? 3.14 + a : -a, 1, () => { poly(c, '#ff8a1c', d, -2.6, d + l, 0, d, 2.6); poly(c, '#fff3b0', d - 2, -1.6, d + l * 0.5, 0, d - 2, 1.6); }); }],
        // Doves: out of a top hat.
        [c => { sky(c, '#0c1040', '#2c3f9c', '#7a8cf0'); rays(c, 45, 70, 18, '#a8c4ff44', 0.1); glow(c, 45, 66, 44, '#ffe9b0', 0.85); stars(c, 24, '#fff', 40); },
            c => { cut(c, k => { path(k, fade(k, 24, 0, 68, 0, '#5a5478', '#2c2640', '#120c1e'), 'M24 66L29 90H61L66 66Z'); path(k, '#d8273a', 'M25 70L27 78H63L65 70Z'); path(k, '#ff7a80', 'M25 70L27 78H34L33 70Z'); }); cut(c, k => { oval(k, '#6a6488', 45, 66, 29, 7); oval(k, '#322a48', 46, 67, 28, 6); oval(k, '#0a0610', 45, 65, 21, 4); }); dove(c, 16, 52, 0.62, 0.3, -1); dove(c, 75, 52, 0.62, -0.3); dove(c, 44, 38, 1, -0.3); },
            c => { for (const [x, y, k] of [[12, 12, 6], [79, 14, 5]]) star(c, x, y, k, 1.3, 4, '#fff'); }],
        // Pickup: a deck coming down on some dice.
        [c => { sky(c, '#3a0a40', '#b0247c', '#ff7ab4'); glow(c, 45, 30, 50, '#ffb0d8', 0.5); for (const [x, y, h] of [[8, 0, 24], [30, 0, 14], [52, 0, 20], [70, 0, 12], [84, 0, 30]]) { c.fillStyle = '#ffd0e860'; c.fillRect(x, y, 2, h); } table(c, 74, '#6a1450', '#2c0824'); },
            c => { leaf(c, 44, 6, 22, 1.1, -1, 0.8); leaf(c, 7, 50, 21, 0.35, 2); for (const [x, y, s, a] of [[16, 74, 19, -0.15], [75, 74, 19, 0.15], [45, 70, 25, 0]]) cut(c, k => die(k, x, y, s, { look: 'scared', r: a })); for (const p of [[18, 20, 34, -0.45, 0], [70, 21, 36, 0.35, 1], [42, 37, 27, 1.2, -1], [79, 50, 22, -0.7, -1]]) leaf(c, ...p); },
            null],
        // Midas: a gold finger, and the gold spreading from it.
        [c => { sky(c, '#1c0a3c', '#5a1e84', '#b04aa8'); rays(c, 42, 46, 14, '#ffce3f30'); glow(c, 42, 46, 40, '#ffe27a', 0.8); table(c, 78, '#4a1c6a', '#1e0a34'); },
            c => { const edge = 'M20 20H68L66 38L59 47L56 54L59 60L55 67L64 71L65 82L57 86L60 92H20Z'; die(c, 63, 62, 38, { look: 'scared', hue: 32, sat: 42, l: 88 }); c.save(); c.clip(new Path2D(edge)); die(c, 63, 62, 38, { look: 'scared', hue: 46, sat: 100, l: 56 }); c.globalAlpha = 0.6; poly(c, '#fffbd0', 38, 78, 48, 70, 52, 70, 38, 82); c.globalAlpha = 1; c.restore(); c.save(); c.clip(new Path2D('M39 47L49 37H86L77 47V86H39Z')); c.strokeStyle = '#fff8c0'; c.lineWidth = 2; c.stroke(new Path2D(edge)); c.restore();
                cut(c, k => at(k, 46, 43, 0.5, 1.12, () => { const g = '#ffc62e', d = '#8a4a08'; box(k, '#7a2ac0', -80, -12, 34, 38, 2); box(k, '#b46aff', -80, -12, 34, 9, 2); box(k, '#fff4dc', -49, -9, 8, 32, 2); const f = (t, x, y, w, h, q) => { box(k, d, x - 1, y - 1, w + 2, h + 2, q + 1); box(k, t, x, y, w, h, q); }; f(g, -41, -7, 24, 27, 7); box(k, '#d08a14', -40, 12, 20, 8, 5); f(g, -28, -7, 28, 9, 4.5); box(k, '#fff3a0', -37, -6, 34, 3, 1.5); for (let i = 0; i < 3; i++) f(['#f6b826', '#e4a01c', '#c07a10'][i], -29, 3 + i * 5.6, 15 - i * 1.5, 5, 2.5); })); },
            c => { star(c, 47, 45, 12, 2.4, 4, '#fff'); star(c, 80, 18, 7, 1.4, 4, '#fff3a0'); star(c, 18, 72, 5, 1.4, 4, '#fff3a0'); }],
        // Clock: everything behind the watch has stopped.
        [c => { sky(c, '#071a34', '#1a5688', '#7cc8ea'); c.lineWidth = 3; c.strokeStyle = '#bfeaff30'; for (const k of [36, 46, 56]) { c.beginPath(); c.arc(45, 48, k, 0, 7); c.stroke(); } glow(c, 45, 48, 48, '#c8f4ff', 0.5); table(c, 78, '#17507a', '#0a2644'); },
            c => { for (const [x, y, s, a] of [[11, 63, 21, -0.12], [78, 61, 21, 0.12]]) cut(c, k => { legs(k, x, y + s * 0.5, s, '#7fb0cc', '#1c3a5c'); die(k, x, y, s, { r: a, look: 'scared', hue: 205, sat: 45, l: 74 }); });
                cut(c, k => { k.strokeStyle = '#d89a24'; k.lineWidth = 3.4; k.beginPath(); k.arc(45, 9, 6, 0, 7); k.stroke(); box(k, fade(k, 40, 0, 51, 0, '#fff0a8', '#e0a02c', '#8a5410'), 40, 13, 10, 8, 2); });
                cut(c, k => { ball(k, 45, 47, 27.5, '#fff6b8', '#f0b433', '#8a5410'); oval(k, '#7a4a0c', 45, 47, 23, 23); ball(k, 45, 47, 21.5, '#ffffff', '#f4f8ff', '#a8c0dc'); k.fillStyle = '#2a3a5c'; for (let i = 0; i < 12; i++) at(k, 45, 47, i * 0.5236, 1, () => k.fillRect(-1, -19.5, i % 3 ? 2 : 3, i % 3 ? 3 : 6)); k.strokeStyle = '#1a2440'; k.lineCap = 'round'; k.lineWidth = 4; k.beginPath(); k.moveTo(36, 42); k.lineTo(45, 48); k.lineTo(55, 34); k.stroke(); oval(k, '#e8364a', 45, 48, 3.4, 3.4); }); },
            null],
        // Snowball: it takes the dice along.
        [c => { sky(c, '#1a2a74', '#4a80cc', '#a8dcff'); stars(c, 24, '#fff', 30); for (const [x, y, h] of [[8, 66, 30], [22, 62, 20]]) for (let i = 0; i < 3; i++) poly(c, ['#2c6488', '#1f5074', '#163c5c'][i], x, y - h + i * h * 0.24, x + h * (0.2 + i * 0.08), y - h * 0.5 + i * h * 0.25, x - h * (0.2 + i * 0.08), y - h * 0.5 + i * h * 0.25); poly(c, '#f0faff', 0, 70, 90, 36, 90, 88, 0, 88); poly(c, '#bfe0f8', 90, 58, 90, 88, 30, 88); poly(c, '#4f86c8', -2, 84, 26, 56, 72, 66, 6, 90); poly(c, '#8cbcec', 2, 86, 32, 62, 72, 66, 8, 90); },
            c => { const on = (x, y, s, a) => cut(c, k => at(k, x, y, a, 1, () => { legs(k, 0, s * 0.5, s); die(k, 0, 0, s, { look: 'scared' }); })); on(15, 30, 22, -0.45); on(79, 38, 18, 0.7);
                cut(c, k => at(k, 57, 24, 0.42, 1, () => { for (const [x, a] of [[-5, -0.22], [5, 0.3]]) at(k, x, 0, a, 1, () => { box(k, '#e0a068', -2.5, -17, 5, 22, 1); box(k, '#e8364a', -3, -22, 6, 8, 2); box(k, '#ff7a80', -3, -22, 9, 4, 2); }); }));
                cut(c, k => { const f = k.createRadialGradient(37, 34, 4, 46, 46, 30); ['#ffffff', '#ffffff', '#e6f4ff', '#b4d4f4', '#6f9cd6'].forEach((t, i) => f.addColorStop([0, 0.45, 0.62, 0.84, 1][i], t)); k.fillStyle = f; k.beginPath(); for (let i = 0; i < 80; i++) { const a = i * 0.0785, d = 28.4 + Math.abs(Math.sin(a * 6.5 + 0.6)) * 1.3; k.lineTo(47 + Math.cos(a) * d, 47 + Math.sin(a) * d); } k.fill();
                    k.lineCap = 'round'; for (const [x, y, q, a, b] of [[30, 48, 7, 0.6, 2.4], [38, 64, 7, 0.4, 2]]) { k.strokeStyle = '#8fb8e6'; k.lineWidth = 2.4; k.beginPath(); k.arc(x, y, q, a, b); k.stroke(); } });
                cut(c, k => die(k, 57, 48, 20, { look: 'scared', r: 0.25 })); cut(c, k => { for (const [x, y, q] of [[45, 58, 4], [51, 61, 4.4], [58, 63, 4.6], [65, 60, 4]]) ball(k, x, y, q, '#fff', '#f4fbff', '#a8caf0'); }, '#8fb8e6'); },
            null],
        // Charmer: a cobra with a chip round its neck.
        [c => { sky(c, '#1e0a44', '#6a2a9c', '#ff8a6a'); oval(c, '#ffd27a', 45, 36, 33, 33); glow(c, 45, 36, 44, '#ffb060', 0.5); c.fillStyle = '#34125c'; for (const [x, w] of [[8, 11], [80, 12]]) { c.beginPath(); c.arc(x, 66, w, 3.14, 0); c.fill(); c.fillRect(x - w, 66, w * 2, 22); poly(c, '#34125c', x - 3, 57, x, 46, x + 3, 57); } table(c, 80, '#6a2a5c', '#2a0e34'); },
            c => { cut(c, k => { k.lineCap = 'round'; for (const [w, t, o] of [[15, '#0f6a4c', 0], [10, '#2fc47a', -1.5], [3, '#a8f0a0', -4]]) { k.strokeStyle = t; k.lineWidth = w; k.beginPath(); k.moveTo(43 + o, 44); k.bezierCurveTo(44 + o, 58, 70 + o, 50, 62 + o, 62); k.bezierCurveTo(58 + o, 67, 48 + o, 64, 46 + o, 76); k.stroke(); } });
                cut(c, k => { path(k, fade(k, 16, 0, 72, 0, '#7af09a', '#24a868', '#0a4c40'), 'M44 6C54 6 56 12 61 15C78 24 72 42 52 52H36C16 42 10 24 27 15C32 12 34 6 44 6Z'); path(k, '#127050', 'M35 20H53Q60 36 51 52H37Q28 36 35 20Z'); k.strokeStyle = '#ffce3a'; k.lineWidth = 2.6; k.stroke(new Path2D('M28 17Q32 28 44 34Q56 28 60 17')); });
                cut(c, k => { path(k, fade(k, 32, 0, 57, 0, '#a0f8b0', '#36cc80', '#128058'), 'M44 2C54 2 58 8 56 14C54 21 49 24 44 24C39 24 34 21 32 14C30 8 34 2 44 2Z'); poly(k, INK, 33, 8, 42, 12, 42, 17, 36, 17); poly(k, INK, 55, 8, 46, 12, 46, 17, 52, 17); k.fillStyle = '#ffe14d'; k.fillRect(37, 12, 3, 3); k.fillRect(48, 12, 3, 3); }); cut(c, k => { k.strokeStyle = '#ff4a5e'; k.lineWidth = 2; k.beginPath(); k.moveTo(44, 22); k.lineTo(44, 26); k.lineTo(41, 29); k.moveTo(44, 26); k.lineTo(47, 29); k.stroke(); }); cut(c, k => chip(k, 44, 40, 10.5, '#e0b8ff', '#9a4af0', '#4a1a98'));
                cut(c, k => { path(k, fade(k, 24, 0, 68, 0, '#ffa060', '#c4582c', '#6a2420'), 'M32 70C20 76 22 90 28 92H62C68 90 70 76 58 70Z'); path(k, '#ffce54', 'M24 80L30 76L36 80L42 76L48 80L54 76L60 80L66 76V81L60 85L54 81L48 85L42 81L36 85L30 81L24 85Z'); }); cut(c, k => box(k, fade(k, 28, 0, 62, 0, '#ffc08a', '#d86a38', '#7a2c24'), 28, 66, 34, 6, 3)); },
            null]
    );
    const F = (c, d) => c.fill(new Path2D(d)), S = (c, w, d) => { c.lineWidth = w; c.stroke(new Path2D(d)); }, O = (c, x, y, k) => { c.beginPath(); c.arc(x, y, k, 0, 7); c.fill(); }, hole = (c, f) => { c.globalCompositeOperation = 'destination-out'; f(); c.globalCompositeOperation = 'source-over'; };
    SIGNS.push(
        c => { S(c, 3, 'M-27 7Q-21-7-15 7Q-7-13 1 7Q8-10 17-5'); F(c, 'M15-10L27-1L13 3Z'); },
        c => { F(c, 'M-24-9H-14V9H-24ZM-12-8L26 0L-12 8Z'); hole(c, () => S(c, 2.2, 'M-7-10L-3 10M1-10L5 10M9-10L13 10')); },
        c => F(c, 'M24-3L17-6Q12-8 9-2L4-1Q2-9-10-10Q-8-7-9-5L-14-5Q-12-2-12 0L-24 0L-20 3L-24 7L-9 5Q4 10 13 5Q18 2 18-2Z'),
        c => { for (const [x, y, a] of [[-19, -2, -0.5], [0, 1, 0.25], [18, -1, 0.9]]) at(c, x, y, a, 1, () => c.fillRect(-4.5, -6.5, 9, 13)); },
        c => { F(c, 'M-24-8H-16V9H-24ZM-14-8H-4L18-7Q21-4 18-2H2V0H4V3H2V6H0V9H-10L-14 7Z'); bits2.star(c, 25, -3, 5, 1.6, 4, c.fillStyle); },
        c => { c.lineWidth = 2.6; c.beginPath(); c.arc(0, 1, 7.4, 0, 7); c.stroke(); S(c, 2.4, 'M0-4V1H4'); c.fillRect(-2.5, -10, 5, 3); },
        c => { O(c, -23, 5, 2.6); O(c, -10, 2.4, 5); O(c, 11, -1.5, 8.6); c.fillRect(-28, 7.4, 53, 2.4); },
        c => { S(c, 4.6, 'M-27 5Q-20-13-12 0T2 0Q7-9 13-3'); F(c, 'M9-7L18-7L24-2L18 4L10 3Z'); S(c, 1.8, 'M23-2H26L29-5M26-2L29 1'); hole(c, () => O(c, 17, -3, 1.4)); }
    );
    RIM.push('#ff7a5a', '#8fb0c8', '#e8ecff', '#ff5fae', '#ffcf3f', '#8fd8ff', '#dff2ff', '#c08aff');
})();
