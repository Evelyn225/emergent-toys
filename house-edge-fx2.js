'use strict';
// House Edge: what the later cards, charms and bosses look and sound like when they happen. Shares its names with house-edge.html.
function happenMore(e) {
    const w = e.what, ring = (p, r, life, color, fill) => rings.push({ p: [p[0], 0, p[2]], r, t: 0, life, color, fill });
    if (w === 'skip') { const k = 1 + Math.max(0, 3 - e.n) * 0.16; ring(e.p, e.r, 0.3, '#ff9a6a', true); puff(e.p, 14, '#ffb48a', 7, 6); puff(e.p, 8, '#fff3d6', 5, 7); hiss(1500 * k, 200, 0.16, 0.9, 0.8); tone(230 * k, 90, 0.14, 0.7); tone(900 * k, 500, 0.04, 0.2, 'square'); shake = Math.max(shake, 0.6); freeze(0.035); buzz(18); }
    if (w === 'drill') { hiss(rand(3000, 4200), 1900, 0.09, 0.6, 5); tone(150 + (8 - e.n) * 26, 190 + (8 - e.n) * 26, 0.1, 0.22, 'sawtooth'); puff(e.p, 7, '#ffd447', 7, 6); puff(e.p, 3, '#dfe9f5', 5, 5); shake = Math.max(shake, 0.45); buzz(10); }
    if (w === 'doves') { for (let i = 0; i < 8; i++) hiss(rand(700, 1300), 400, 0.045, 0.55, 1.6, 'bandpass', i * 0.05); tone(880, 1320, 0.12, 0.08, 'triangle'); puff(e.p, 16, '#ffffff', 4, 4); }
    if (w === 'pickup') { hiss(900, 3800, 0.3, 0.6, 1); for (let i = 0; i < 6; i++) hiss(rand(2000, 3200), 1500, 0.025, 0.35, 3, 'bandpass', i * 0.03); puff(e.p, 12, '#ff7fc4', 4, 12); }
    if (w === 'patter') { puff(e.p, 5, '#ffc2e0', 4, 4); ring(e.p, 0.8, 0.2, '#ff7fc4'); if (often('patter', 0.018)) { hiss(rand(1700, 2600), 600, 0.04, 0.6, 2); tone(rand(230, 320), 120, 0.05, 0.3); } shake = Math.max(shake, 0.25); }
    if (w === 'gild') { ring(e.p, e.r, 0.6, '#ffce54', true); puff(e.p, 30, '#ffce54', 5, 7); puff(e.p, 10, '#fff6b8', 4, 9); [0, 4, 7, 11, 14].forEach((n, i) => tone(988 * 2 ** (n / 12), 990 * 2 ** (n / 12), 0.35, 0.09, 'triangle', i * 0.045)); clay(3, 0.7); buzz([10, 15, 20]); }
    if (w === 'clock') { tone(1400, 140, 0.55, 0.3, 'triangle'); hiss(3000, 200, 0.6, 0.5, 0.8, 'lowpass'); clockAt = { p: e.p, all: e.t, t: 0 }; ring(e.p, 9, 0.7, '#8fd8ff'); buzz([30, 40, 30]); }
    if (w === 'ball') { tone(90, 55, 0.35, 0.7); hiss(500, 1100, 0.6, 0.5, 0.6, 'lowpass'); puff(e.p, 16, '#ffffff', 4, 4); }
    if (w === 'bowl') { puff(e.p, 9, '#ffffff', 6, 6); if (often('bowl', 0.03)) { tone(300 + Math.min(e.n, 12) * 24, 110, 0.09, 0.5); hiss(900, 300, 0.06, 0.7, 1); } shake = Math.max(shake, 0.4 + Math.min(e.n, 12) * 0.05); buzz(12); }
    if (w === 'pus') { ring(e.p, e.r, 0.35, '#9ccc2f', true); puff(e.p, 18, '#9ccc2f', 7, 7); tone(260, 90, 0.12, 0.5); hiss(700, 200, 0.12, 0.7, 1.4); }
    if (w === 'guard') { tone(700, 720, 0.25, 0.2, 'triangle'); tone(1050, 1070, 0.3, 0.14, 'triangle', 0.05); hiss(4000, 2500, 0.08, 0.5, 4); ring(e.p, 2.4, 0.45, '#c5d3ff'); nums.push({ p: e.p, n: 'Guard up', t: -0.4, big: true }); }
    if (w === 'vanish') { for (const p of [e.from, e.p]) { puff([p[0], 0.6, p[2]], 26, '#b48aff', 7, 7); puff([p[0], 0.6, p[2]], 12, '#ffffff', 5, 6); } hiss(1200, 4200, 0.2, 0.8, 0.8); tone(500, 1500, 0.18, 0.2, 'triangle'); shake = Math.max(shake, 0.6); }
    if (w === 'skim') { if (!often('skim', 0.4)) return; const [x, y] = toScreen(e.p); nums.push({ p: e.p, n: '-' + e.n, t: 0, chip: true }); clay(1, 0.5); tone(300, 220, 0.08, 0.15, 'square'); }
    if (w === 'hop' && often('hop', 0.05)) { tone(260, 620, 0.12, 0.16, 'sine'); puff(e.p, 3, '#ff9ac4', 2, 2); }
}
// While the clock is stopped its face lies on the table, and runs down.
let clockAt = null;
function drawClock(dt) {
    if (!clockAt) return; const left = g.clock - g.time; clockAt.t += dt; if (left <= 0 || !g.fighting) { clockAt = null; tone(500, 1200, 0.12, 0.15, 'triangle'); return; } if (left > clockAt.all) clockAt.all = left;
    const [x, y, k] = toScreen([0, 0, -5.5]), r = k * Math.min(g.wide * 0.86, 3.6) * Math.min(1, clockAt.t * 7), flat = 0.5, a = Math.min(1, left * 3); if (often('tock', 0.5)) { hiss(2600, 1800, 0.02, 0.6, 5); tone(1100, 900, 0.03, 0.12, 'square'); }
    o2.save(); o2.globalAlpha = 0.16 * a; o2.fillStyle = '#5fb8ff'; o2.fillRect(0, 0, W, HH); o2.translate(x, y); o2.scale(1, flat); o2.globalAlpha = 0.42 * a; o2.fillStyle = '#0c2438'; o2.beginPath(); o2.arc(0, 0, r, 0, 7); o2.fill(); o2.globalAlpha = 0.5 * a; o2.fillStyle = '#8fd8ff'; o2.beginPath(); o2.moveTo(0, 0); o2.arc(0, 0, r * 0.94, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(left / clockAt.all, 0, 1)); o2.fill();
    o2.globalAlpha = 0.95 * a; o2.strokeStyle = '#e8f8ff'; o2.lineWidth = Math.max(3, r * 0.045); o2.beginPath(); o2.arc(0, 0, r, 0, 7); o2.stroke(); for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6, q = i % 3 ? 0.88 : 0.78; o2.beginPath(); o2.moveTo(Math.cos(t) * r * q, Math.sin(t) * r * q); o2.lineTo(Math.cos(t) * r * 0.95, Math.sin(t) * r * 0.95); o2.stroke(); }
    const t = -Math.PI / 2 + Math.PI * 2 * clamp(left / clockAt.all, 0, 1); o2.lineCap = 'round'; o2.lineWidth *= 1.6; o2.beginPath(); o2.moveTo(0, 0); o2.lineTo(Math.cos(t) * r * 0.72, Math.sin(t) * r * 0.72); o2.stroke(); o2.restore(); o2.globalAlpha = 1;
}
// A dove is a card folded down the middle, flapping.
function doveCards(c) {
    const flap = 0.25 + Math.sin(c.t * 26 + c.flap) * 0.85, way = Math.atan2(-c.v[0], -c.v[2]), lie = qm(qy(way), qx(-Math.PI / 2 + 0.35)), h = (c.finish === 4 ? 1.7 : 1.05) * (c.ghost ? 0.85 : 1), p = [c.p[0], c.p[1] + 0.15, c.p[2]];
    return [[0, 0.5, flap], [0.5, 1, -flap]].map(([a, b, f]) => ({ p, q: qm(lie, qy(f)), h, cell: c.kind, finish: c.finish, crop: [a, 0, b, 1] }));
}
function ballMesh() {
    const pts = [], tri = [], A = 18, B = 12; for (let i = 0; i <= B; i++) for (let j = 0; j <= A; j++) { const t = i / B * Math.PI, f = j / A * Math.PI * 2, v = [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)], r = 1 + 0.035 * Math.sin(f * 4 + t * 5) * Math.sin(t); pts.push(...v.map(n => n * r), ...v); }
    for (let i = 0; i < B; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j; tri.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1); } return [pts, tri];
}
// What some of the bosses have on their heads. A bowler, a top hat, and everything the Loan Shark has had off you.
function hats(sets) {
    for (const e of g.enemies) {
        if (e.gone || !['bouncer', 'magician', 'shark'].includes(e.type)) continue; const lie = qm(e.q, qx(Math.PI / 2)), at = up => H.turn(e.q, [0, up, 0]).map((n, i) => n + e.p[i]), f = e.dead ? 0 : e.flash, put = (set, up, s, c, a) => sets[set].push(...at(e.h * up), e.h * s, ...(set === 'ball' ? e.q : lie), ...c, a, f, e.ice > 0 ? 1 : 0, 0, 0);
        if (e.type === 'bouncer') { const c = [0.09, 0.07, 0.1]; put('chip', 1.02, 0.86, c, 0.3); put('ball', 1.02, 0.62, c, 0.3); }
        else if (e.type === 'magician') { const c = [0.07, 0.05, 0.1]; put('chip', 1.02, 0.95, c, 0.3); for (let i = 0; i < 5; i++) put('chip', 1.16 + i * 0.2, 0.62, i ? c : [0.85, 0.12, 0.25], 0.3); }
        else for (let i = 0; i < Math.min(9, Math.ceil((e.took || 0) / 2)); i++) put('chip', 1.08 + i * 0.17, 0.46, CHIPS[i % 4], 1);
    }
}
