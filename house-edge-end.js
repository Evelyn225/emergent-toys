'use strict';
// House Edge: the end of a run. The house coming down when you beat it, your best cards fanned out on the table, what you did
// with them, and the XP it earned. Shares its names with house-edge.html.
let endAt = 0, finest = [], pour = [], heap = new Map(), tower = null, due = 0, rung = 0;
function endScreen() {
    endAt = now; rung = 0; const seen = new Set(); finest = [...g.deck].sort((a, b) => b.finish - a.finish || b.kind - a.kind).filter(c => { const k = H.KEY(c.kind, c.finish); return !seen.has(k) && seen.add(k); }).slice(0, 5);
}
// What there is room for between the words and the buttons.
function endRoom() {
    const low = HH < 480, s = $('say'), top = s.offsetTop + s.offsetHeight, bot = HH - $('do').offsetHeight - (low ? 8 : 18), facts = (low ? 28 : g.gain ? 58 : 66) + (g.gain ? low ? 24 : 38 : 0), room = bot - top - facts, h = Math.min(room * (low ? 0.72 : 0.8), W * 0.42, 290);
    return { h: h < 56 ? 0 : h, y: top + room * 0.5, under: bot - facts, bot };
}
function endCards(put) {
    if (!g.wave) return; const { h, y: mid } = endRoom(), n = finest.length, gap = Math.min(h * 0.5, (W - h * 0.78) / Math.max(1, n - 1)); if (!h) return;
    finest.forEach((c, i) => {
        const k = i - (n - 1) / 2, a = clamp((now - endAt - 0.25 - i * 0.09) / 0.4, 0, 1), e = 1 - (1 - a) ** 3, x = W / 2 + k * gap, y = mid + k * k * h * 0.035 - h * 0.08, dx = (hover[0] - x) / h, near = Math.abs(dx) < gap / h / 2 && Math.abs(hover[1] - y) < h / 2, sway = calm.matches ? 0 : Math.sin(now * 1.2 + i * 0.8) * 0.16;
        put(mix(W / 2, x, e), mix(HH + h, y, e) - (near ? h * 0.06 : 0), i * 4 + (near ? 30 : 0), { q: qm(qm(qz(-k * 0.085 * e), qy(near ? dx * 1.4 : sway)), qx(sway * 0.3)), h, cell: c.kind, finish: c.finish });
    });
}
const bestPair = () => Object.entries(g.pulled).sort((a, b) => b[1] - a[1])[0];
function endOver() {
    if (!g.wave || mode === 'lobby') return; const a = clamp((now - endAt - 0.8) / 0.4, 0, 1), low = HH < 480; if (!a) return; const { under } = endRoom(), pair = bestPair(); let y = under; o2.textAlign = 'center';
    const put = (text, x, y, z, tone) => { o2.font = z + 'px House, Georgia'; o2.fillStyle = tone; o2.fillText(text, x, y); }, box = Math.min(W - 16, 480), tall = endRoom().bot - under; o2.globalAlpha = a; plank(o2, W / 2 - box / 2, under - 6, box, tall, 'dark', 2);
    if (low) { put(g.kills + ' dice down   ' + g.top + ' in a row', W / 2, y + 15, Math.min(18, W / 32), '#ffce54'); y += 24; }
    else {
        [[g.kills, g.kills === 1 ? 'die down' : 'dice down'], [g.top, 'in a row'], pair ? [pair[1], H.COMBOS.find(c => c.id === pair[0]).name] : [g.deck.length, 'cards']].forEach(([n, what], i) => { const x = W / 2 + (i - 1) * Math.min(130, W / 3.4); put(n, x, y + 26, 32, '#ffce54'); put(what, x, y + 45, 18, '#fff3d6'); }); y += 54;
    }
    if (g.gain) xpBar(y + (low ? 12 : 22), low); o2.globalAlpha = 1;
}
// It fills up through each level it passes.
function xpBar(y, low) {
    const { from, to } = g.gain, a = calm.matches ? 1 : clamp((now - endAt - 1.1) / 1.3, 0, 1), xp = from + (to - from) * (1 - (1 - a) ** 2), L = H.levelOf(xp), w = Math.min(W - 48, 436), x = W / 2 - w / 2, was = H.levelOf(from).n; if (L.n - was > rung) { rung = L.n - was; [0, 4, 7, 12].forEach((n, i) => tone(523 * 2 ** (n / 12), 525 * 2 ** (n / 12), 0.35, 0.14, 'triangle', i * 0.06)); buzz([20, 30, 40]); screenBurst(W / 2, y, 34, '#7dfcff', 380); }
    if (a > 0 && a < 1 && often('xp', 0.05)) tone(500 + a * 500, 520 + a * 500, 0.03, 0.06, 'triangle');
    // Ten notches to a level.
    o2.fillStyle = INK; o2.fillRect(x - 2, y - 2, w + 4, 14); const full10 = (L.need ? L.into / L.need : 1) * 10, step = w / 10; for (let i = 0; i < 10; i++) { const k = clamp(full10 - i, 0, 1), sx = Math.round(x + i * step), sw = Math.round(step) - 2; o2.fillStyle = '#2c1c38'; o2.fillRect(sx, y, sw, 10); if (k > 0) { o2.fillStyle = '#7dfcff'; o2.fillRect(sx, y, Math.ceil(sw * k), 10); o2.fillStyle = '#e6ffff'; o2.fillRect(sx, y, Math.ceil(sw * k), 2); } }
    const z = low ? 15 : 17; o2.font = z + 'px House, Georgia'; for (const [t, side, k] of [['Level ' + L.n, 'left', x], ['+' + (to - from) + ' XP', 'right', x + w]]) { o2.textAlign = side; o2.fillStyle = '#fff3d6'; o2.fillText(t, k, y - 5); } o2.textAlign = 'center';
}

// ---------- the house comes down: one enormous die lands on the table, cracks, and turns out to be full of chips
const POUR = 330;
function finale() {
    mode = 'finale'; held = null; hand = []; combo = 0; pour = []; heap = new Map(); say(''); buttons(['Skip', () => triumph()]); $('pockets').replaceChildren(); if (calm.matches) return triumph();
    const wide = W > HH, h = Math.min(g.wide * (wide ? 0.5 : 0.72), 2.7); tower = { t: 0, h, p: [0, 14, wide ? -13 : -7.5], q: [0, 0, 0, 1], flash: 0, stage: 0 }; due = 0; tone(700, 60, 0.45, 0.4); hiss(2400, 200, 0.45, 0.5);
}
function chipIn(p, v) { pour.push({ p, v, a: rand(0, 6.3), b: rand(0, 6.3), w: rand(-9, 9), u: rand(-9, 9), h: 0.42, c: CHIPS[Math.floor(Math.random() * 4)], hops: 0, q: [0, 0, 0, 1], rest: false }); }
const rainOne = () => chipIn([rand(-1, 1) * (g.wide - 0.5), rand(10, 17), -14 + 15.5 * Math.sqrt(Math.random())], [rand(-1, 1), rand(-6, 0), rand(-1, 1)]);
function movePour(dt) {
    if (mode === 'finale' && tower) {
        const w = tower; w.t += dt; w.flash = Math.max(0, w.flash - dt * 4);
        if (w.stage === 0) { w.p[1] = Math.max(w.h, 14 - 95 * w.t * w.t); if (w.p[1] === w.h) { w.stage = 1; w.t = 0; shake = 2.8; w.flash = 0.5; tone(70, 22, 0.9, 1); hiss(500, 60, 0.6, 1.2, 0.5, 'lowpass'); clay(6, 1); buzz(80); rings.push({ p: [0, 0, w.p[2]], r: w.h * 3, t: 0, life: 0.6, color: '#ffce54', fill: true }); } }
        else if (w.stage < 8) {      // every crack is louder than the last
            const k = w.t / 1.75, n = 1 + Math.floor(k * k * 7); w.q = qm(qz(Math.sin(now * 47) * 0.05 * k), qx(Math.sin(now * 39) * 0.04 * k)); w.p[0] = Math.sin(now * 61) * 0.09 * k; w.p[1] = w.h * (1.02 + 0.03 * k);
            if (n > w.stage && w.stage < 7) { w.stage++; w.flash = 0.7; shake = 0.7 + w.stage * 0.2; hiss(1700 - w.stage * 90, 400, 0.09, 1.1, 1.2); tone(140 + w.stage * 45, 60, 0.13, 0.6, 'square'); puff([rand(-1, 1) * w.h, w.h * 1.6, w.p[2] + w.h], 14, '#ffce54', 7, 8); buzz(20); }
            if (k >= 1) { w.stage = 8; w.t = 0; shake = 3.4; slow = 0.22; hiss(1400, 40, 1.4, 1.5, 0.4, 'lowpass'); tone(110, 20, 1.3, 1); [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone(330 * 2 ** (n / 12), 330 * 2 ** (n / 12), 0.8, 0.14, 'triangle', 0.1 + i * 0.09)); buzz([60, 40, 60, 40, 160]);
                for (let i = 0; i < 90; i++) { const a = rand(0, 6.3), f = rand(2, 9); chipIn([Math.cos(a) * w.h * 0.6, rand(0.6, w.h * 2), w.p[2] + Math.sin(a) * w.h * 0.6], [Math.cos(a) * f, rand(5, 17), Math.sin(a) * f + 3]); } puff([0, w.h, w.p[2]], 90, '#ffce54', 15, 17); rings.push({ p: [0, 0, w.p[2]], r: g.wide * 2, t: 0, life: 0.8, color: '#fff3d6' }); }
        } else { due += dt * 85; while (due > 1 && pour.length < POUR) { due--; rainOne(); } if (w.stage === 8 && w.t > 1.15) { w.stage = 9; say('You beat the house'); } if (w.t > 3.6) triumph(); }
    }
    const S = 0.55, key = (x, z) => Math.round(x / S) + '/' + Math.round(z / S), high = (x, z) => heap.get(key(x, z)) || 0, edge = g.wide - 0.35;
    for (const c of pour) {
        if (c.rest) continue; c.v[1] -= 22 * dt; for (let i = 0; i < 3; i++) c.p[i] += c.v[i] * dt; c.a += c.w * dt; c.b += c.u * dt; c.q = qm(qz(c.a), qx(c.b)); if (Math.abs(c.p[0]) > edge) { c.p[0] = Math.sign(c.p[0]) * edge; c.v[0] *= -0.5; } if (c.p[2] > 2.4) { c.p[2] = 2.4; c.v[2] *= -0.4; }
        const floor = high(c.p[0], c.p[2]); if (c.p[1] > floor + 0.09 || c.v[1] > 0) continue; if (often('pour', 0.028)) clay(1, 0.6);
        if (c.v[1] < -4 && c.hops < 1) { c.hops++; c.p[1] = floor + 0.09; c.v = [c.v[0] * 0.6 + rand(-1, 1), -c.v[1] * 0.26, c.v[2] * 0.6 + rand(-1, 1)]; continue; }
        // Off the side of the pile, if there is somewhere lower to go.
        const low = c.hops < 5 && [[S, 0], [-S, 0], [0, S], [0, -S]].filter(([x, z]) => Math.abs(c.p[0] + x) < edge && c.p[2] + z < 2.4 && high(c.p[0] + x, c.p[2] + z) < floor - 0.32); if (low && low.length) { const [x, z] = low[Math.floor(Math.random() * low.length)]; c.hops++; c.p[1] = floor + 0.09; c.v = [x * 5, 1.6, z * 5]; continue; }
        c.rest = true; c.p[1] = floor + 0.085; heap.set(key(c.p[0], c.p[2]), floor + 0.15); c.q = qm(qy(c.a), qx(Math.PI / 2 + rand(-0.06, 0.06)));
    }
}
function towerDraw(sets) { for (const c of pour) sets.chip.push(...c.p, c.h, ...c.q, ...c.c, 1, 0, 0, 0, 0); if (mode === 'finale' && tower && tower.stage < 8) sets.die.push(...tower.p, tower.h, ...tower.q, ...TINT.house, 0, tower.flash, 0, 1, 1); }
function finaleOver() {
    const w = tower; if (!w) return; const [x, y, k] = toScreen([w.p[0], w.h, w.p[2]]), r = k * w.h;
    if (w.stage > 0 && w.stage < 8) {          // light gets out through the cracks
        o2.save(); o2.translate(x, y); o2.globalCompositeOperation = 'lighter'; for (let i = 0; i < w.stage * 2; i++) { const a = i * 2.4 + 0.5 + Math.sin(now * 2 + i) * 0.06, l = r * (2.2 + (i * 0.37 % 1) * 1.8) * (0.7 + w.stage * 0.09), t = 0.035 + 0.02 * Math.sin(now * 9 + i * 2), f = o2.createRadialGradient(0, 0, r * 0.2, 0, 0, l); f.addColorStop(0, '#fff0b0'); f.addColorStop(0.35, '#ffce5488'); f.addColorStop(1, '#ffce5400'); o2.globalAlpha = 0.75; o2.fillStyle = f; o2.beginPath(); o2.moveTo(0, 0); o2.lineTo(Math.cos(a - t) * l, Math.sin(a - t) * l); o2.lineTo(Math.cos(a + t) * l, Math.sin(a + t) * l); o2.fill(); } o2.restore();
    }
    if (w.stage >= 8 && w.t < 0.5) { o2.globalAlpha = (1 - w.t / 0.5) ** 2 * 0.9; o2.fillStyle = '#fff6dc'; o2.fillRect(0, 0, W, HH); }
}
function triumph(revisit = false) {
    if (mode !== 'finale') return; mode = 'over'; tower = null; if (!calm.matches) while (pour.length < POUR) rainOne(); if (!revisit) endScreen();
    say('You beat the house', 'You earned ' + g.earned + ' tickets.' + tokensGot() + (g.opened ? ' Table ' + g.opened + ' is open: ' + H.TABLES[g.opened - 1].replace(/^./, c => c.toLowerCase()) : ''));
    resultActions(true);
}
// Back at the end of a won run, after looking at something else.
function triumphed() { mode = 'finale'; tower = null; triumph(true); }
// Results have one destination instead of a chain of submenus. Unlocks are shown right here.
function resultActions(won) {
    lookNow();
    const items = g.news || [], names = [...new Set(items.map(it => it.name))], prizes = waiting();
    const p = document.createElement('p'); p.className = 'pairs';
    const parts = [];
    if (names.length) parts.push('Unlocked: ' + listed(names) + '.');
    if (won && !book.shown) parts.push('Back room unlocked! Find it in the main menu.');
    if (g.earned) parts.push(book.runs <= 1 ? 'Tickets buy permanent upgrades. Your binder saves cards as you find them; trade duplicates for tickets.' : 'Tickets buy permanent upgrades.');
    p.textContent = parts.join(' '); if (parts.length) $('say').append(p);
    const back = () => { g.news = []; basement(); };
    buttons(...(prizes ? [['Collect all ' + prizes + ' challenge' + (prizes === 1 ? '' : 's'), () => collectResults(won), true]] : []),
        ...(won ? [['Keep going', () => { g.news = []; pour = []; shop(); }, true]] : []),
        ['Main menu', back, 'big']);
}
function collectResults(won) {
    const done = H.DARES.filter(d => book.met.includes(d.id)), prizes = done.map(prizeOf);
    keep(b => { for (const d of done) H.claim(b, d.id); });
    rememberDecks(prizes);
    g.news.push(...prizes.filter(p => !p.tickets));
    const tickets = prizes.reduce((n, p) => n + (p.tickets || 0), 0);
    g.earned += tickets;
    screenBurst(W / 2, HH * 0.44, 44, '#ffce54', 380); tone(660, 880, 0.25, 0.2, 'triangle');
    if (won) triumphed(); else end(g.record);
}
