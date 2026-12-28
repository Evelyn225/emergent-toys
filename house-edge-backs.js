'use strict';
// House Edge: the prize card backs. Same recipe as the card pictures, only on the whole card: a background, a subject that gets
// a black outline, and a shine on top. Index 0 is the House back, which house-edge-art.js paints itself.
const BACK_ART = (() => {
    const { poly, die, star, r } = bits2, W = 90, H = 129, INK = [16, 6, 18], T = Math.PI * 2;
    const GILT = ['#fff0a0', '#e9ac34', '#8c5212'], BONE = ['#fffbe8', '#e6d5b0', '#9c8078'], STEEL = ['#ffffff', '#b9c0d6', '#626a8c'];
    const hex = t => [1, 3, 5].map(i => parseInt(t.slice(i, i + 2), 16));
    const flat = (c, tone) => { c.fillStyle = tone; c.fillRect(0, 0, W, H); };
    const down = (c, ...tones) => { const f = c.createLinearGradient(0, 0, 0, H); tones.forEach((t, i) => f.addColorStop(i / (tones.length - 1), t)); flat(c, f); };
    const halo = (c, x, y, d, tone) => { const f = c.createRadialGradient(x, y, 0, x, y, d); f.addColorStop(0, tone); f.addColorStop(1, tone.slice(0, 7) + '00'); flat(c, f); };
    const S = (c, tone, p) => { c.fillStyle = tone; c.fill(new Path2D(p), 'evenodd'); };
    const L = (c, tone, w, p) => { c.strokeStyle = tone; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(p)); };
    const O = (c, tone, x, y, a, b = a, turn = 0) => { c.fillStyle = tone; c.beginPath(); c.ellipse(x, y, a, b, turn, 0, 7); c.fill(); };
    const both = (c, f) => { f(c); c.save(); c.translate(W, 0); c.scale(-1, 1); f(c); c.restore(); };
    const four = (c, f) => { both(c, f); c.save(); c.translate(0, H); c.scale(1, -1); both(c, f); c.restore(); };
    const inside = (c, f) => { c.save(); c.globalCompositeOperation = 'source-atop'; f(c); c.restore(); };
    // Cuts a shape out with hard edges, lights it from the top left and inks round it, so that shapes can overlap and stay apart.
    // tones: light, middle, dark. Without them the shape keeps its own colours. n is how wide the lit edge is.
    const cut = (c, f, tones, n = 1, ink = INK) => {
        const k = document.createElement('canvas'); k.width = W; k.height = H; const q = k.getContext('2d', { willReadFrequently: true }); q.fillStyle = '#fff'; f(q);
        const p = q.getImageData(0, 0, W, H), d = p.data, on = new Uint8Array(W * H), at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && on[y * W + x], t = tones && tones.map(hex); for (let i = 0; i < W * H; i++) on[i] = d[i * 4 + 3] > 120;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const o = (y * W + x) * 4; if (!at(x, y)) { if (ink && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) d.set([...ink, 255], o); else d[o + 3] = 0; continue; }
            const e = !n ? 1 : !at(x - n, y - n) ? 0 : !at(x + n, y + n) ? 2 : 1; d[o + 3] = 255; if (t) d.set(t[e], o); else if (e !== 1) for (let i = 0; i < 3; i++) d[o + i] = e ? d[o + i] * 0.62 : d[o + i] + (255 - d[o + i]) * 0.4;
        }
        q.putImageData(p, 0, 0); c.drawImage(k, 0, 0);
    };
    // A box i in from the edge, its corners q big: round, scoop, chop or step.
    const box = (i, q, kind) => {
        const a = i, b = W - i, t = i, u = H - i, turn = (x, y, mx, my) => kind === 'round' ? `A${q} ${q} 0 0 1 ${x} ${y}` : kind === 'scoop' ? `A${q} ${q} 0 0 0 ${x} ${y}` : kind === 'step' ? `L${mx} ${my}L${x} ${y}` : `L${x} ${y}`;
        return `M${a + q} ${t}H${b - q}${turn(b, t + q, b - q, t + q)}V${u - q}${turn(b - q, u, b - q, u - q)}H${a + q}${turn(a, u - q, a + q, u - q)}V${t + q}${turn(a + q, t, a + q, t + q)}Z`;
    };
    const border = (c, i, w, q, kind, tones) => { S(c, '#120a18', `M0 0H${W}V${H}H0Z` + box(i, q, kind)); cut(c, k => S(k, '#fff', box(i, q, kind) + box(i + w, q, kind)), tones); };
    const disc = (c, x, y, d, tones, n = 2) => cut(c, k => O(k, '#fff', x, y, d), tones, n);
    const cube = (c, x, y, s, o) => cut(c, k => die(k, x, y, s, o), null, 0);
    const glint = (c, ...p) => { for (let i = 0; i < p.length; i += 3) star(c, p[i], p[i + 1], p[i + 2], 1.3, 4, '#fff'); };

    const GOLD = ['#ffd24a',
        c => { flat(c, '#05140f'); for (let i = 0; i < 24; i++) { const a = (i - 0.5) / 24 * T, b = (i + 0.5) / 24 * T, d = 110, f = c.createRadialGradient(45, 64.5, 20, 45, 64.5, 76); f.addColorStop(0, '#fff0a0'); f.addColorStop(0.5, '#f0b236'); f.addColorStop(1, '#c88420'); if (i % 2) poly(c, '#0d3a2a', 45, 64.5, 45 + Math.cos(a) * 110, 64.5 + Math.sin(a) * 110, 45 + Math.cos(b) * 110, 64.5 + Math.sin(b) * 110); else poly(c, f, 45, 64.5, 45 + Math.cos(a) * d, 64.5 + Math.sin(a) * d, 45 + Math.cos(b) * d, 64.5 + Math.sin(b) * d); } },
        c => {
            for (const [d, t] of [[27, GILT], [23, ['#17503a', '#0b2e22', '#061a13']], [18, GILT], [14, ['#17503a', '#0b2e22', '#061a13']], [9, GILT]]) cut(c, k => four(k, q => O(q, '#fff', 3, 3, d)), t);
            for (const [w, h, t] of [[14, 23, GILT], [11, 20, ['#17503a', '#0b2e22', '#061a13']], [8, 17, GILT], [4.6, 13, ['#17503a', '#0b2e22', '#061a13']]]) cut(c, k => { for (const v of [0, 1]) { if (v) { k.translate(0, H); k.scale(1, -1); } S(k, '#fff', `M${45 - w} 2H${45 + w}V${h - w * 0.8}L45 ${h}L${45 - w} ${h - w * 0.8}Z`); } }, t);
            border(c, 1, 3, 6, 'step', GILT);
            cut(c, k => star(k, 45, 64.5, 37, 32, 16, '#fff', T / 32), GILT, 2); disc(c, 45, 64.5, 29, ['#061a13', '#0b2e22', '#1a5a42'], 2); cut(c, k => { for (let i = 0; i < 20; i++) k.fillRect(Math.round(44 + Math.cos((i + 0.5) / 20 * T) * 25.5), Math.round(63.5 + Math.sin((i + 0.5) / 20 * T) * 25.5), 2, 2); }, GILT, 1, null);
            cube(c, 44, 66, 31, { hue: 47, sat: 96, l: 68 }); S(c, '#1a0d18', 'M30 83L34 77H45L49 83H45L43 80H36L34 83Z');
        },
        c => glint(c, 66, 38, 6, 23, 92, 5)];

    const PRISM = ['#7fe0ff',
        c => {
            const pane = (tone, ...p) => { const xs = p.filter((_, i) => !(i % 2)), ys = p.filter((_, i) => i % 2), f = c.createLinearGradient(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)), [a, b, d] = hex(tone); f.addColorStop(0, `rgb(${a + 80},${b + 80},${d + 80})`); f.addColorStop(0.45, tone); f.addColorStop(1, `rgb(${a * 0.6},${b * 0.6},${d * 0.6})`); poly(c, f, ...p); };
            const at = (a, d) => [45 + Math.sin(a * T / 12) * d, 64.5 - Math.cos(a * T / 12) * d], arc = (a, b, d) => [0, 1, 2, 3, 4].flatMap(i => at(a + (b - a) * i / 4, d));
            flat(c, '#101a4a'); for (let i = 0; i < 12; i++) { pane(['#e0a020', '#8a2ae0'][i % 2], ...arc(i, i + 1, 56), ...at(i + 1, 92), ...at(i, 92)); pane(['#1d5cf0', '#10a864', '#0aa8c8'][i % 3], ...arc(i, i + 1, 40), ...arc(i, i + 1, 57).reduce((a, v, n, l) => n % 2 ? a : [l[n], l[n + 1], ...a], [])); pane(['#e01c40', '#c4228a'][i % 2], ...arc(i, i + 1, 41), ...at(i + 1, 25), ...at(i, 25)); }
            O(c, '#182a78', 45, 64.5, 30); const h = i => at(i * 2, 28); pane('#ffe88a', ...h(0), ...h(1), 45, 64.5, ...h(5)); pane('#ffb02e', ...h(5), 45, 64.5, ...h(3), ...h(4)); pane('#e8602a', 45, 64.5, ...h(1), ...h(2), ...h(3));
        },
        c => {
            const at = (a, d) => (45 + Math.sin(a * T / 12) * d).toFixed(1) + ' ' + (64.5 - Math.cos(a * T / 12) * d).toFixed(1), ring = d => `M45 ${64.5 - d}A${d} ${d} 0 0 1 45 ${64.5 + d}A${d} ${d} 0 0 1 45 ${64.5 - d}`, lead = '#7d7894';
            let p = ring(41) + ring(30); for (let i = 0; i < 12; i++) p += `M${at(i, 30)}L${at(i, 110)}`; L(c, lead, 1.3, p + ring(57)); p = 'M' + [0, 2, 4, 6, 8, 10, 0].map(i => at(i, 28)).join('L'); for (const i of [2, 6, 10]) p += `M45 64.5L${at(i, 28)}`; L(c, lead, 1.6, p);
            cut(c, k => { O(k, '#fff', 45, 50.5, 6, 3.4); for (const [x, y] of [[27, 62], [33, 71.5], [39, 81], [51, 81], [63, 62]]) O(k, '#fff', x, y, 2.6, 3.6); }, ['#ff5a6a', '#b0122e', '#6a0820']);
            border(c, 1, 3, 5, 'round', STEEL);
        }, c => glint(c, 22, 40, 5, 68, 90, 4)];

    const CHIPS = ['#ff5d5d',
        c => { flat(c, '#071a18'); const kinds = ['#1f8a70', '#2c56b4', '#7f3a92']; for (let y = -1; y < 13; y++) for (let x = -1; x < 6; x++) { const X = x * 26 + (y & 1 ? 13 : 0) + 6, Y = y * 13 + 4, t = kinds[(x + (y >> 1) + 9) % 3]; O(c, '#05100f', X, Y, 15.5); O(c, t, X, Y, 14); for (let i = 0; i < 6; i++) { const a = i / 6 * T + 0.26, b = a + 0.5; poly(c, '#e8dcc0', X, Y, X + Math.cos(a) * 14, Y + Math.sin(a) * 14, X + Math.cos(b) * 14, Y + Math.sin(b) * 14); } O(c, '#05100f', X, Y, 9.4); O(c, t, X, Y, 8); } },
        c => {
            const red = ['#ff8a7a', '#d8273a', '#7a1026'], x = 45, y = 62, R = 34, spots = k => { for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * T - 0.17, b = a + 0.34; poly(k, '#fff3d8', 0, 0, Math.cos(a) * 60, Math.sin(a) * 60, Math.cos(b) * 60, Math.sin(b) * 60); } };
            const face = (dy, tone) => cut(c, k => { O(k, tone, x, y + dy, R); inside(k, q => { q.translate(x, y + dy); spots(q); }); }, null, 2);
            face(9, '#8c1530'); face(4.5, '#8c1530'); face(0, '#d8273a'); disc(c, x, y, 24, GILT); disc(c, x, y, 21.5, ['#3a0716', '#5c0d22', '#a01c34']);
            cut(c, k => S(k, '#fff', `M${x - 9} ${y - 12}H${x + 9}L${x + 17} ${y - 3}L${x} ${y + 15}L${x - 17} ${y - 3}Z`), ['#ffffff', '#6fd8f4', '#2a78b8'], 1);
            poly(c, '#eafcff', x - 9, y - 11, x - 1, y - 11, x - 7, y - 4, x - 16, y - 4); poly(c, '#b4f0ff', x, y - 11, x + 7, y - 4, x - 7, y - 4); poly(c, '#4aa8dc', x + 9, y - 11, x + 16, y - 4, x + 7, y - 4); poly(c, '#d4f8ff', x - 7, y - 3, x + 7, y - 3, x, y + 12); poly(c, '#2a78b8', x + 7, y - 3, x + 15, y - 3, x, y + 13);
            border(c, 1, 3, 5, 'round', GILT);
        }, c => glint(c, 36, 50, 5, 70, 40, 5)];

    const MOON = ['#8fb4ff',
        c => { down(c, '#0a1038', '#1b2a78', '#3f5cc0', '#8a9cf0'); halo(c, 40, 58, 58, '#a8c4ffcc'); for (let i = 0; i < 46; i++) { c.fillStyle = i % 3 ? '#cfe0ff' : '#ffffff'; const k = i % 7 ? 1 : 2; c.fillRect(r() * 90 | 0, r() * 96 | 0, k, k); } },
        c => {
            for (const [x, y, d] of [[17, 22, 6], [73, 19, 7], [76, 72, 6], [13, 88, 4]]) { cut(c, k => star(k, x, y, d, d * 0.45, 5, '#fff', -T / 4), ['#ffffff', '#ffe07a', '#d8962e']); }
            cut(c, k => S(k, '#fff', 'M58 27C22 20 4 56 20 82C32 102 60 101 72 82C64 88 55 87 51 82C54 80 54 78 50 76C54 75 54 73 51 71C56 71 62 69 61 66C58 61 51 58 50 53C48 44 50 34 58 27Z'), ['#fffde0', '#ffe9a0', '#e0a850'], 3);
            L(c, '#5a3050', 2, 'M30 60Q36 66 43 60M31 64L29 67M36 66V69M41 64L43 67'); L(c, '#5a3050', 2, 'M41 79Q45 81 50 78'); O(c, '#ffab84', 35, 74, 4, 2.6); L(c, '#c88a48', 2, 'M31 52Q36 49 42 52');
            cut(c, k => S(k, '#fff', 'M22 40C24 18 44 8 60 14C74 20 80 34 78 50L72 51C70 40 64 34 56 32Z'), ['#d0a8ff', '#8a4ae0', '#4a2496'], 3); for (const [x, y] of [[40, 21], [54, 20], [66, 26], [73, 38]]) star(c, x, y, 3.4, 1.6, 5, '#ffe07a', -T / 4); cut(c, k => L(k, '#fff', 7, 'M23 42Q36 27 57 29'), ['#ffffff', '#e4ecff', '#93a4dc'], 2); cube(c, 74, 55, 10, { look: 1, r: 0.2 });
            cut(c, k => { for (const [x, y, w] of [[6, 100, 7], [19, 107, 6], [32, 103, 6], [45, 109, 7], [58, 104, 6], [70, 99, 6], [83, 95, 7]]) k.fillRect(x - w, y, w * 2, 30); k.fillRect(69, 94, 2, 6); k.fillRect(5, 95, 2, 6); }, ['#5a6ad0', '#242c74', '#161a4c']);
            for (const [x, y] of [[8, 104], [8, 109], [16, 111], [28, 107], [33, 111], [43, 113], [55, 108], [60, 112], [66, 103], [71, 108], [66, 111], [80, 99], [80, 105]]) { c.fillStyle = '#ffd860'; c.fillRect(x, y, 3, 2); }
            cut(c, k => { for (const [x, y, w] of [[4, 123, 9], [18, 121, 7], [31, 125, 9], [46, 123, 8], [60, 125, 9], [73, 121, 8], [86, 123, 9]]) O(k, '#fff', x, y, w); }, ['#ffffff', '#c4d4ff', '#7e92dc'], 2);
            border(c, 1, 3, 6, 'round', STEEL);
        }, null];

    const MOTH = ['#e89a6a',
        c => { down(c, '#14203c', '#2a3a5c', '#5a4a78', '#a85c70'); halo(c, 45, 52, 60, '#ffd8a0bb'); O(c, '#ffe0a8', 45, 40, 29); O(c, '#fff0c8', 45, 40, 25); for (let i = 0; i < 26; i++) { c.fillStyle = '#ffe6c0'; c.fillRect(r() * 90 | 0, r() * 129 | 0, 1, 1); } },
        c => {
            const wing = (p, base, marks) => cut(c, k => { both(k, q => S(q, base, p)); inside(k, a => both(a, marks)); }, null, 2);
            wing('M43 64C32 60 14 66 11 80C9 86 11 90 13 92Q16 91 17 95Q20 95 21 99C24 106 19 111 23 119C31 115 32 106 32 100Q35 98 35 95Q39 94 39 89C42 84 44 78 44 70Z', '#e8a058', q => { L(q, '#5a2038', 5, 'M8 90Q26 96 46 72'); L(q, '#ffe8b0', 2.2, 'M8 84Q24 90 46 66'); O(q, '#4a1830', 24, 81, 7.5); O(q, '#ff9a8a', 24, 81, 5.4); O(q, '#4a1830', 24, 81, 2.8); O(q, '#5a2038', 24, 116, 5, 4); });
            wing('M43 46C38 36 26 27 13 24C8 23 6 27 9 31C11 35 8 40 9 46Q7 49 10 53Q8 57 12 60Q12 65 17 67C26 72 37 68 44 62Z', '#c0603a', q => { S(q, '#6a2438', 'M46 48C38 36 26 27 13 24L4 20V34L20 38C30 42 38 48 40 54Z'); L(q, '#ffe8b0', 2.6, 'M19 72Q22 48 11 28'); L(q, '#5a2038', 2.4, 'M14 70Q17 48 7 28'); L(q, '#ffb060', 2, 'M36 68Q32 58 38 44'); O(q, '#4a1830', 27, 53, 7, 8); O(q, '#ffe8b0', 27, 53, 5, 6); O(q, '#4a1830', 27, 53, 2.6, 3.4); });
            cut(c, k => both(k, q => S(q, '#fff', 'M44 48C41 40 36 34 29 30C22 26 18 20 17 14C24 16 32 20 37 26C42 32 44 40 46 48Z')), ['#ffe0a8', '#d8925a', '#8a4038'], 2); both(c, q => L(q, '#5a2038', 1.4, 'M43 44C40 35 32 26 22 19'));
            cut(c, k => S(k, '#fff', 'M45 58C53 60 54 74 51 86C50 94 47 99 45 103C43 99 40 94 39 86C36 74 37 60 45 58Z'), ['#ffe0a8', '#d0844a', '#7a3438'], 2); for (const [y, x] of [[83, 40], [89, 41], [95, 43]]) { c.fillStyle = '#5a2038'; c.fillRect(x, y, 90 - x * 2, 2); }
            cut(c, k => S(k, '#fff', 'M34 66L33 71L37 71L37 76L42 75L45 81L48 75L53 76L53 71L57 71L56 66Z'), ['#ffffff', '#ffe6bc', '#c08a60'], 2);
            cube(c, 44, 57, 19, { hue: 34, sat: 60, l: 88 });
            border(c, 1, 3, 7, 'chop', ['#ffd8b0', '#c8784e', '#5e2a3e']);
        }, null];
    const COMET = ['#ff8a3c',
        c => { down(c, '#070a26', '#15205c', '#3a2a80', '#8a3a8a'); halo(c, 32, 86, 52, '#ff9a5add'); for (let i = 0; i < 60; i++) { c.fillStyle = i % 4 ? '#c8d8ff' : '#fff'; const k = i % 6 ? 1 : 2; c.fillRect(r() * 90 | 0, r() * 129 | 0, k, k); } },
        c => {
            cut(c, k => O(k, '#fff', 20, 25, 11), ['#b4fff0', '#38b8b0', '#17606e'], 4); cut(c, k => { k.lineWidth = 3; k.strokeStyle = '#fff'; k.beginPath(); k.ellipse(20, 25, 17, 4.5, -0.35, -0.35, 3.5); k.stroke(); }, ['#fff0c0', '#f0b45a', '#a05a3a']);
            cut(c, k => S(k, '#fff', 'M12 78C16 62 30 60 40 46C38 56 42 54 46 48C56 34 66 24 90 4C86 20 80 30 72 40C78 38 82 36 88 34C82 48 72 58 62 68C68 68 72 66 78 64C70 80 60 88 56 96C50 112 24 116 14 102C8 94 9 86 12 78Z'), ['#ff7a4a', '#d8302c', '#7a1440'], 2);
            cut(c, k => S(k, '#fff', 'M17 82C20 68 36 64 44 56C52 44 64 34 80 16C74 32 66 42 60 52C64 50 68 50 72 48C64 60 56 68 54 76C54 100 24 110 17 96C14 92 15 88 17 82Z'), ['#ffc05a', '#ff8a24', '#e05a1a'], 2, null);
            cut(c, k => S(k, '#fff', 'M20 84C24 72 40 70 48 58C54 48 60 42 68 34C64 48 56 56 54 66C54 90 36 104 24 98C18 94 18 90 20 84Z'), ['#fffbd8', '#ffe05a', '#ffb42e'], 2, null);
            cube(c, 32, 87, 26, { r: -0.22 });
            cut(c, k => O(k, '#fff', 74, 146, 40), ['#6af0d0', '#1f8a90', '#14506e'], 3);
            border(c, 1, 3, 6, 'scoop', ['#ffe0a0', '#ff9a3c', '#a03a2a']);
        }, c => glint(c, 74, 90, 6, 58, 18, 4, 14, 58, 4)];

    const BONES = ['#e9dcc0',
        c => { flat(c, '#2c0e36'); for (let y = -1; y < 12; y++) for (let x = -1; x < 9; x++) { const X = x * 14 + (y & 1 ? 7 : 0) + 3, Y = y * 12 + 4; poly(c, '#481a56', X, Y - 11, X + 6, Y, X, Y + 11, X - 6, Y); O(c, '#2c0e36', X, Y, 1.6); } halo(c, 45, 60, 52, '#d04a9acc'); },
        c => {
            for (const s of [1, -1]) cut(c, k => { k.translate(45, 66); k.scale(s, 1); k.rotate(1); k.fillRect(-50, -4, 100, 8); for (const a of [-50, 50]) for (const b of [-5.4, 5.4]) O(k, '#fff', a, b, 6.4); }, BONE, 2);
            cut(c, k => S(k, '#fff', 'M26 76C27 84 28 90 31 95C35 101 39 102 45 102C51 102 55 101 59 95C62 90 63 84 64 76Z'), BONE, 2);
            cut(c, k => S(k, '#fff', 'M45 23C64 23 74 35 73 51C73 60 70 63 69 68C70 75 66 78 60 78L58 84H32L30 78C24 78 20 75 21 68C20 63 17 60 17 51C16 35 26 23 45 23Z'), BONE, 3);
            both(c, q => { S(q, '#c4a890', 'M22 68L30 72L28 77C24 77 21 74 22 68Z'); S(q, '#2a0c2c', 'M22 49C28 47 36 50 42 55C42 62 40 69 32 69C24 69 20 62 22 49Z'); });
            S(c, '#2a0c2c', 'M45 63L50 73L46 72H44L40 73Z');
            for (const x of [31.5, 58.5]) { cut(c, k => k.fillRect(x - 5.5, 54, 11, 11), ['#ffb0a0', '#e8304a', '#8a1238'], 1); c.fillStyle = '#fff'; c.fillRect(x - 1.5, 58, 3, 3); }
            S(c, '#2a0c2c', 'M26 76C36 81 54 81 64 76C63 88 56 95 45 95C34 95 27 88 26 76Z'); cut(c, k => { for (const [x, a, b] of [[30, 79, 85], [35, 81, 87], [40, 82, 88], [45, 82, 88], [50, 82, 88], [55, 81, 87], [60, 79, 85]]) k.fillRect(x - 2, a, 4, b - a); for (const [x, a] of [[35, 89], [40, 90], [45, 90], [50, 90], [55, 89]]) k.fillRect(x - 2, a, 4, 5); }, ['#ffffff', '#fff3d4', '#c8b094'], 1);
            L(c, '#9c8078', 2, 'M53 26L56 32L52 36L56 42');
            border(c, 1, 3, 6, 'scoop', BONE);
        }, null];
    const ROYAL = ['#c86aff',
        c => { flat(c, '#5a20b0'); for (let y = -1; y < 9; y++) for (let x = -1; x < 6; x++) { const X = x * 20 + (y & 1 ? 10 : 0) + 5, Y = y * 16 + 0.5; poly(c, y & 1 ? '#3a1280' : '#6a2ac8', X, Y - 16, X + 10, Y, X, Y + 16, X - 10, Y); star(c, X, Y, 5, 1.8, 4, y & 1 ? '#7a3ad8' : '#4a1a98'); } for (let i = -9; i < 10; i++) for (const s of [1, -1]) L(c, '#ffb83a', 1.2, `M${i * 20 + 5} 0.5l${s * 90} 144`); halo(c, 45, 62, 60, '#d070ff66'); },
        c => {
            for (const s of [1, -1]) { cut(c, k => { k.translate(45, 76); k.scale(s, 1); k.rotate(0.82); k.fillRect(-2.5, -40, 5, 80); k.fillRect(-5, -38, 10, 4); O(k, '#fff', 0, 40, 5); }, GILT); disc(c, 45 + s * 32, 46, 5.6, s > 0 ? ['#ffc0d0', '#e8305a', '#7a1030'] : ['#c0f0ff', '#3a8af0', '#1a3a8a'], 3); }
            cut(c, k => S(k, '#fff', 'M19 60H71V86C71 101 58 109 45 116C32 109 19 101 19 86Z'), GILT, 2); cut(c, k => S(k, '#fff', 'M23 64H67V86C67 98 56 105 45 111C34 105 23 98 23 86Z'), ['#6a0c26', '#c01e3c', '#e8505f'], 2);
            cube(c, 44, 85, 24, { look: 5 });
            cut(c, k => S(k, '#fff', 'M26 50C20 36 32 28 45 28C58 28 70 36 64 50Z'), ['#ff7a8a', '#c81e40', '#6a0c2c'], 3);
            cut(c, k => S(k, '#fff', 'M22 54L16 27L30 39L45 17L60 39L74 27L68 54Z M29 52L28 44L37 45L45 32L53 45L62 44L61 52Z'), GILT, 2); cut(c, k => k.fillRect(19, 51, 52, 10), GILT, 2);
            for (const [x, y] of [[16, 26], [45, 16], [74, 26]]) disc(c, x, y, 4, ['#ffffff', '#ffe9c0', '#c89a6a'], 2); for (const [x, t] of [[28, '#3ad08a'], [45, '#ff3a5c'], [62, '#3ad08a']]) cut(c, k => S(k, t, `M${x} 52L${x + 5} 56L${x} 60L${x - 5} 56Z`), null, 1);
            border(c, 5, 2, 3, 'round', GILT); cut(c, k => S(k, '#fff', box(2, 5, 'round') + box(4, 3, 'round')), ['#ff6a7a', '#b81c3a', '#6a0c26'], 1); border(c, 1, 2, 5, 'round', GILT);
        }, c => glint(c, 33, 38, 5, 71, 66, 4)];
    const DRAGON = ['#4fe0a0',
        c => { down(c, '#7a0c1c', '#c02424', '#8a1020'); for (let y = 0; y < 12; y++) for (let x = -1; x < 6; x++) { const X = x * 18 + (y & 1 ? 9 : 0) + 9, Y = y * 11 + 8; for (const [d, t] of [[10, '#e0503a'], [8.4, '#8e1220'], [5.6, '#d0402e'], [4, '#8e1220']]) O(c, t, X, Y, d); } halo(c, 45, 66, 40, '#ffc060cc'); },
        c => {
            // The body is a tube along a curve, tail first: spines outside, belly inside, scales between.
            const P = [[72, 13], [62, 10], [44, 13], [26, 24], [17, 44], [17, 72], [25, 95], [45, 105], [64, 97], [73, 76], [72, 54], [62, 40], [46, 38]], pts = [];
            for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 12; j++) { const [a, b, d, e] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]], t = j / 12, f = n => 0.5 * (2 * b[n] + (d[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * d[n] - e[n]) * t * t + (3 * b[n] - a[n] - 3 * d[n] + e[n]) * t ** 3); pts.push([f(0), f(1)]); }
            const N = pts.length, wide = i => 2 + 6 * Math.min(1, i / N * 1.8), at = (i, off, on = 0) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = (b[0] - a[0]) / l, v = (b[1] - a[1]) / l; return [pts[i][0] + v * off + u * on, pts[i][1] - u * off + v * on]; };
            cut(c, k => { for (let i = 6; i < N - 6; i += 7) { const w = wide(i); poly(k, '#fff', ...at(i, -w * 0.6, -5), ...at(i, -w * 0.6, 5), ...at(i, -w - 5.5, -4)); } }, ['#ffe27a', '#f08a2a', '#a03a1a']);
            cut(c, k => S(k, '#fff', 'M68 15C76 18 82 16 84 9C80 11 79 9 80 6C74 8 70 7 66 10Z'), ['#ffe27a', '#f08a2a', '#a03a1a']);
            cut(c, k => { for (let i = 0; i < N; i++) O(k, '#fff', ...pts[i], wide(i)); }, ['#8af4b8', '#1fa56c', '#0c5a4a'], 2);
            cut(c, k => { for (let i = 14; i < N; i++) O(k, '#fff', ...at(i, wide(i) * 0.62), wide(i) * 0.34); }, ['#fff0b0', '#f0c060', '#b87a30'], 1, null);
            for (let i = 18, n = 0; i < N; i += 4, n++) { const w = wide(i); L(c, '#9a5a20', 1, `M${at(i, w * 0.4)}L${at(i, w * 0.95)}`); L(c, '#0c5a4a', 1.3, `M${at(i, n % 2 ? -w * 0.75 : -w * 0.4, 1.5)}Q${at(i, n % 2 ? -w * 0.45 : -w * 0.1, -2.5)} ${at(i, n % 2 ? -w * 0.15 : w * 0.2, 1.5)}`); }
            cube(c, 44, 74, 27, { look: 'scared' });
            const leg = (p, claws) => { cut(c, k => L(k, '#fff', 6, p), ['#8af4b8', '#1fa56c', '#0c5a4a'], 2); cut(c, k => L(k, '#fff', 2, claws), GILT); };
            leg('M72 74L64 83L60 82', 'M58 79L53 78M58 82L52 83M59 85L54 88'); leg('M18 66L24 60L28 63', 'M30 61L34 59M31 64L36 65M29 66L32 70');
            // The head looks left.
            const head = (f, ...o) => cut(c, k => { k.translate(36, 37); f(k); }, ...o), JADE = ['#8af4b8', '#1fa56c', '#0c5a4a'];
            head(k => S(k, '#fff', 'M4 -12L14 -20L14 -14L24 -18L21 -11L31 -10L24 -4L32 1L23 3L28 10L18 8L18 16L10 10L2 4Z'), ['#ffe27a', '#f08a2a', '#a03a1a'], 2);
            head(k => S(k, '#fff', 'M5 -9C11 -10 15 -13 18 -18C20 -23 26 -26 33 -24C28 -22 27 -17 24 -13C19 -7 11 -5 5 -9Z'), ['#ffffff', '#fff0c8', '#c09a70'], 1);
            head(k => S(k, '#fff', 'M15 0L-2 5L-20 4L-21 9L-10 13L6 13L15 8Z'), ['#c02040', '#7a0c24', '#4a0818'], 1);
            head(k => S(k, '#fff', 'M15 2L6 9L-8 10L-19 7C-23 9 -20 15 -13 16C0 18 11 15 17 8Z'), JADE, 2);
            head(k => { for (const x of [-16, -10, -4]) poly(k, '#fff', x, 10.5, x + 4, 10.5, x + 2, 6); }, ['#ffffff', '#fff3d4', '#d8c0a0'], 1);
            head(k => S(k, '#fff', 'M16 -7C12 -14 3 -16 -3 -11C-7 -8 -12 -7 -15 -10C-18 -15 -26 -13 -26 -6C-27 1 -20 3 -14 1C-8 0 -3 3 3 5L12 7L18 2Z'), JADE, 2);
            head(k => { for (const x of [-20, -13]) poly(k, '#fff', x - 2, 2, x + 3, 1, x, 7); }, ['#ffffff', '#fff3d4', '#d8c0a0'], 1);
            c.save(); c.translate(36, 37); S(c, '#10241c', 'M-23 -6L-19 -7L-20 -3L-23 -3Z'); S(c, '#10241c', 'M-3 -7L10 -9L9 -2L2 -1Z'); S(c, '#ffe85a', 'M-1 -6L8 -7L7 -3L2 -2.5Z'); c.fillStyle = '#c01020'; c.fillRect(2, -6, 2, 4); c.restore();
            head(k => L(k, '#fff', 2.6, 'M-5 -8Q3 -13 12 -11'), ['#ffe27a', '#f08a2a', '#a03a1a'], 1); head(k => L(k, '#fff', 1.6, 'M-22 1C-30 6 -24 14 -29 22'), GILT, 1);
            for (const s of [1, -1]) cut(c, k => { for (const [x, y, d] of [[3, 121, 8], [13, 123, 6], [21, 126, 5], [4, 112, 5]]) O(k, '#fff', s > 0 ? x : 90 - x, y, d); }, ['#fff6d0', '#f0c060', '#b06a2a'], 2);
            border(c, 1, 3, 5, 'step', GILT);
        }, null];
    return [null, GOLD, PRISM, CHIPS, MOON, MOTH, COMET, BONES, ROYAL, DRAGON];
})();
