'use strict';
// House Edge: a page of cards to read, used for choosing the deck a run starts with and for showing what a new level brought.
// Also the pictures for the decks and the different packs. Shares its names with house-edge.html.
let board = null, melt = null;
const PACK_CELL = Object.fromEntries(H.PACKS.map((p, i) => [p.id, PACK + i]));
const packOf = id => H.PACKS.find(p => p.id === id) || H.PACKS[0], deckOf = id => H.DECKS.find(d => d.id === id) || H.DECKS[0], deckCell = id => DECK_CELL + H.DECKS.indexOf(deckOf(id));
const listed = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const packDoes = id => packOf(id).does || 'Five cards from ' + listed(g.inPack(id).map(k => title(H.KINDS[k].name))) + '. The last one is shiny.';
const mine = () => H.openTo(book.xp, book.early, book.dares), myLevel = () => H.levelOf(book.xp).n;

function boardAt(i) {
    const n = board.items.length, reward = board.items[0].reward, low = HH < 480, top = low ? 78 : reward ? 150 : underSign() + 8, bot = low ? 62 : 100, room = HH - top - bot, w = Math.min(W - 16, 1080); let best = null;
    for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols), h = Math.min(w / cols * 0.9 / 0.72, room / rows * (reward ? 0.8 : 0.88), 290); if (!best || h > best.h) best = { cols, rows, h }; }
    const { cols, rows, h } = best, r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols); return [W / 2 + (i % cols - (inRow - 1) / 2) * h * 0.8, top + room / 2 + (r - (rows - 1) / 2) * h * (reward ? 1.24 : 1.12), h];
}
function openBoard(items, words, ask) { mode = 'board'; shown = []; pack = null; pile = null; hover = [-999, -999]; board = { items, on: -1, ask, words }; say(...words); ask(null); layBoard(); }
function layBoard() { layButtons(board.items.map((it, i) => [...boardAt(i), it.name + (it.lock ? ', locked. ' + it.lock.text : ''), () => { board.on = i; hiss(1500, 3000, 0.06, 0.4); buzz(6); boardTell(it); board.ask(it); }, false, () => boardTell(it)])); }
function boardTell(it) { say(it.name, it.lock ? it.lock.text : it.does); if (it.kind != null) pairLine({ kind: it.kind }); }
function boardCards(put, dt) {
    board.items.forEach((it, i) => {
        const [x, y, h] = boardAt(i), dx = (hover[0] - x) / h, dy = (hover[1] - y) / h, animating = it.in > 0, near = !animating && Math.abs(dx) < 0.38 && Math.abs(dy) < 0.52, sway = calm.matches || animating ? 0 : Math.sin(now * 1.2 + i) * 0.12; let turn = 0, pop = 0;
        if (animating) {
            const was = it.in; it.in = Math.max(0, it.in - dt);
            const a = clamp(1 - it.in / 0.35, 0, 1), ease = a * a * (3 - 2 * a);
            turn = (1 - (it.reward ? ease : a)) * Math.PI;
            if (it.reward) pop = Math.sin(a * Math.PI);
            if (was > 0.17 && it.in <= 0.17) { [0, 7, 12].forEach((n, k) => tone(523 * 2 ** ((n + i * 2) / 12), 525 * 2 ** ((n + i * 2) / 12), 0.3, 0.12, 'triangle', k * 0.05)); hiss(1200, 4200, 0.1, 0.4); buzz(15); screenBurst(x, y, 22, SHINE[i % 5], 340); }
        }
        const on = !animating && board.on === i;
        put(x, y - (on ? h * 0.04 : pop * h * 0.03), near || on ? 30 : pop * 24, { q: qm(qy(near ? dx : sway + turn), qx(near ? dy * 0.8 : 0)), h: h * (1 + pop * 0.045), cell: it.cell, back: it.reward ? myBack : undefined, finish: it.finish || 0, glow: (it.lock ? -0.32 : 0) + (near ? LIFT9 : pop * 0.35) });
    });
}
function boardOver() {
    o2.globalAlpha = 1; board.items.forEach((it, i) => {
        const [x, y, h] = boardAt(i), z = clamp(h * 0.11, 15, 24);
        if (it.reward && it.in > 0.17) return;
        if (it.lock) tag(it.lock.tag, x, y, z, 'paper');
        else if (it.reward) {
            // Keep the whole plaque inside its column, even for long card-back names.
            const text = it.back ? it.name : it.note;
            o2.save();
            o2.font = Math.round(z) + 'px House, Georgia';
            const width = o2.measureText(text).width + Math.round(z) * 0.9 + 6;
            const scale = Math.min(1, (h * 0.8 - 4) / width, h / 120);
            o2.translate(x, y + h * (it.back ? 0.36 : -0.57));
            o2.scale(scale, scale);
            tag(text, 0, 0, z);
            o2.restore();
        } else if (it.note) tag(it.note, x + h * 0.2, y - h * 0.5, z);
    });
}
// ---------- what a run starts with
// Given somewhere to go back to, it only sets the deck for next time, so a run that can still go on is not lost.
function openDecks(back) {
    keep(b => { b.deckNews = []; });
    openBoard(H.DECKS.map((d, i) => ({ cell: DECK_CELL + i, name: d.name, does: d.does, id: d.id, lock: lockOn('decks', d.id), note: book.deck === d.id ? 'Selected' : book.beat.includes(d.id) ? 'Beaten' : '' })), ['Starting deck', 'Choose the cards you start a run with.'],
        it => buttons(...(it && !it.lock ? [[back ? running() ? 'Use it next run' : 'Use the ' + it.name : 'Play the ' + it.name, () => { keep(b => { b.deck = it.id; }); [0, 5, 12].forEach((n, i) => tone(494 * 2 ** (n / 12), 496 * 2 ** (n / 12), 0.2, 0.14, 'triangle', i * 0.06)); hiss(900, 3600, 0.16, 0.5); back ? back() : begin(); }, true]] : []), ['Back', () => back ? back() : begin(), !(it && !it.lock)]));
}
// ---------- what the last run opened
function rememberDecks(items) { const ids = items.filter(it => it.note === 'Deck').map(it => H.DECKS.find(d => deckCell(d.id) === it.cell)?.id).filter(Boolean); if (ids.length) keep(b => { b.deckNews = [...new Set([...b.deckNews, ...ids])]; }); }
const newThings = (from, to) => H.LEVELS.slice(from - 1, to - 1).flatMap(l => [...l.decks.map(id => ({ cell: deckCell(id), name: deckOf(id).name, does: deckOf(id).does, note: 'Deck' })), ...l.kinds.filter(k => !book.early.includes(k)).map(k => ({ cell: k, name: title(H.KINDS[k].name), does: H.KINDS[k].does, kind: k })), ...l.charms.map(id => ({ cell: charmCell(id), name: charmOf(id).name, does: charmOf(id).does }))]);
function openNews(back) {
    const items = g.news.slice(0, 12).map((it, i) => ({ ...it, in: calm.matches ? 0 : 0.3 + i * 0.1 })); const words = [g.newer ? 'New in the game' : 'Level ' + myLevel(), g.newer ? 'Added since you last played.' : 'You unlocked these.']; g.news = g.news.slice(12); const more = g.news.length > 0; if (!more) g.newer = false;
    openBoard(items, words, () => buttons(...(more ? [['And ' + g.news.length + ' more', () => openNews(back), true]] : []), [back ? 'Continue' : 'Main menu', () => back ? back() : basement(), !more]));
}

// ---------- three cards made into one
function fuse(d) {
    const c = d.card, from = c.finish; if (!g.merge(c)) return; keepRun(); keep(b => H.collect(b, [c])); melt = { t: 0, card: c, from, x: d.x, y: d.y, h: d.h }; $('pockets').replaceChildren(); say(''); buttons(); hiss(500, 2600, 0.5, 0.6); tone(180, 720, 0.55, 0.25, 'triangle');
}
function meltCards(put, dt) {
    const m = melt, was = m.t; m.t += dt * (calm.matches ? 3 : 1); const T = 0.62, big = Math.min(HH * 0.46, W * 0.8, 340), cx = W / 2, cy = HH * 0.52;
    if (m.t < T) { const a = m.t / T, e = a * a * (3 - 2 * a), out = Math.sin(Math.min(1, a * 1.6) * Math.PI) * big * 0.5; for (const i of [-1, 1, 0]) put(mix(m.x, cx, e) + i * out, mix(m.y, cy, e), 40 + i, { q: qm(qz(-i * out / big * 0.5), qy(e * Math.PI * 2)), h: mix(m.h, big * 0.8, e), cell: m.card.kind, finish: m.from, glow: a * a * 0.6 }); return; }
    if (was < T) { const n = m.card.finish; shake = 0.9; tone(120, 50, 0.3, 0.7); [0, 4, 7, 12, 16].slice(0, n + 2).forEach((x, i) => tone(587 * 2 ** (x / 12), 589 * 2 ** (x / 12), 0.45, 0.14, 'triangle', i * 0.07)); buzz([30, 20, 25 * n]); for (let i = 0; i < 3; i++) screenBurst(cx, cy, 26 + n * 8, [COLOR[m.card.kind], lightOf(n), '#fff'][i], 440 + i * 80); say(fullName(m.card), H.finishDoes(m.card.kind, n)); }
    const a = m.t - T, pop = 1 + Math.exp(-a * 9) * 0.35; put(cx, cy, 60, { q: qy(Math.exp(-a * 4) * 2.4), h: big * pop, cell: m.card.kind, finish: m.card.finish, glow: Math.exp(-a * 5) });
    if (a > 1.15) { const c = m.card; melt = null; layDeck(); const d = deckSpots().list.find(x => x.card === c); if (d) work({ ...d, card: c }); }
}

// ---------- pictures
function drawPack(small, place, id, tones, light, subject, name, line, c) {
    small(s => { const p = paint([b => { const f = b.createLinearGradient(0, 0, 100, 139); tones.forEach((t, i) => f.addColorStop([0, 0.3, 0.62, 1][i], t)); b.fillStyle = f; b.fillRect(0, 0, 100, 139); b.save(); b.translate(5, 26); bits2.rays(b, 45, 40, 18, light + '3a'); b.restore(); const g2 = b.createRadialGradient(50, 64, 4, 50, 64, 52); g2.addColorStop(0, light); g2.addColorStop(1, light + '00'); b.fillStyle = g2; b.fillRect(0, 0, 100, 139); }, subject,
        b => { for (const [x, y, k] of [[16, 34, 6], [84, 38, 5], [80, 84, 6], [19, 86, 4]]) bits2.star(b, x, y, k, 1.1, 4, '#fff'); }], PW, PH, 21); place(s, PACK_CELL[id], p, 0, 0);
        for (const [y, h] of [[0, 13], [130, 9]]) for (let x = 0; x < PW; x += 2) { s.fillStyle = x % 4 ? '#ffffff3a' : '#00000040'; s.fillRect(x, y, 2, h); } s.fillStyle = '#0d0a14'; s.beginPath(); s.arc(50, 6, 2.6, 0, 7); s.fill(); s.fillStyle = '#ffffffb0'; for (let x = 2; x < PW; x += 5) s.fillRect(x, 19, 3, 1); });
    c.textAlign = 'center'; c.font = '92px HouseBig, Georgia'; c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = '#1d0a24'; c.strokeText(name, 200, 452, 370); c.fillStyle = '#fff3d6'; c.fillText(name, 200, 452, 370); c.font = '38px HouseBig, Georgia'; c.fillStyle = '#ffe9b0'; c.fillText(line, 200, 502);
}
const flameOn = (c, x, y, k) => { for (const [s, t] of [[1, '#d8321a'], [0.74, '#ff7a1c'], [0.48, '#ffc53d'], [0.24, '#fff3b0']]) { c.fillStyle = t; c.save(); c.translate(x, y); c.scale(k * s, k * s); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-26, 0, -26, -24, -13, -36); c.bezierCurveTo(-13, -28, -8, -26, -6, -26); c.bezierCurveTo(-8, -42, 0, -52, 8, -60); c.bezierCurveTo(6, -44, 24, -34, 22, -16); c.bezierCurveTo(21, -4, 12, 0, 0, 0); c.fill(); c.restore(); } };
const flakeOn = (c, x, y, r, tone, w) => { c.strokeStyle = tone; c.lineWidth = w; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { c.save(); c.translate(x, y); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r); c.moveTo(-r * 0.28, -r * 0.86); c.lineTo(0, -r * 0.58); c.lineTo(r * 0.28, -r * 0.86); c.stroke(); c.restore(); } };
const ICE_DIE = { hue: 200, sat: 85, l: 80 }, GOLD_DIE = { look: 6, hue: 44, sat: 92, l: 74 };
function drawBoard(cell, small, place, write, c) {
    const packs = [
        ['COLD', ['#0a1a4a', '#1f5fb8', '#6fd0f0', '#1a3a8a'], '#e8fbff', b => { bits2.die(b, 24, 72, 25, { ...ICE_DIE, look: 'scared', r: -0.2 }); bits2.die(b, 77, 72, 25, { ...ICE_DIE, look: 'scared', r: 0.2 }); bits2.die(b, 50, 62, 38, { ...ICE_DIE, look: 'dead' }); for (const [x, h] of [[8, 20], [36, 12], [64, 13], [92, 22]]) bits2.poly(b, '#e8fbff', x - 6, 92, x, 92 - h, x + 6, 92); }, 'Cold pack'],
        ['HOT', ['#3a0614', '#b81f1a', '#ff8a2e', '#7a1030'], '#ffe27a', b => { flameOn(b, 50, 88, 1.12); bits2.die(b, 50, 71, 30, { look: 'angry', r: -0.08 }); }, 'Hot pack'],
        ['TRICK', ['#0a3a34', '#128a6a', '#9ae04a', '#0d5a5a'], '#f4ffb0', b => { [[-34, -0.75, '#d8273a'], [-18, -0.38, '#2f6fd6'], [34, 0.75, '#a678ff'], [18, 0.38, '#ff7fc4'], [0, 0, '#ffb02e']].forEach(([x, r, t]) => bits2.card(b, 50 + x, 62 + Math.abs(x) * 0.34, 46, r, t)); }, 'Trick pack'],
        ['HEAVY', ['#14161f', '#3f4a5c', '#8c98a8', '#232836'], '#e8d8b0', b => { bits2.die(b, 50, 82, 30, { look: 'dead', squash: 0.66 }); const f = b.createLinearGradient(0, 32, 0, 74); f.addColorStop(0, '#dfe8f0'); f.addColorStop(0.4, '#7d8b9a'); f.addColorStop(1, '#39434f'); b.fillStyle = f; b.beginPath(); b.moveTo(14, 36); b.lineTo(86, 36); b.lineTo(86, 46); b.quadraticCurveTo(66, 48, 63, 58); b.lineTo(72, 70); b.lineTo(28, 70); b.lineTo(37, 58); b.quadraticCurveTo(32, 50, 14, 42); b.fill(); b.fillStyle = '#ffffffb0'; b.fillRect(16, 36, 69, 1.4); }, 'Heavy pack'],
        ['LUCKY', ['#3a2406', '#b8780f', '#ffe07a', '#7a4a0a'], '#fff8d0', b => { for (const [x, y] of [[20, 84], [35, 87], [65, 87], [80, 84], [28, 76], [73, 76]]) bits2.coinAt(b, x, y, 9, 0.62); bits2.die(b, 50, 60, 42, { ...GOLD_DIE, r: -0.1 }); }, 'Lucky pack']];
    packs.forEach(([id, tones, light, subject, name], n) => cell(PACK_CELL[id], () => drawPack(small, place, id, tones, light, solid('pk' + (n + 1), subject), name, id === 'LUCKY' ? '5 cards, 2 shiny' : '5 cards, 1 shiny', c)));
    // A deck is a stack of cards with its sign on the top one.
    const stack = (s, a, b, n, sign) => { for (let i = n; i >= 0; i--) { s.fillStyle = i ? i % 2 ? '#fff4dc' : '#c9b48c' : '#fff4dc'; s.beginPath(); s.roundRect(17 + i * 0.9, 5 + i * 1.7, 50, 68, 4); s.fill(); } const f = s.createLinearGradient(0, 8, 0, 70); f.addColorStop(0, a); f.addColorStop(1, b); s.fillStyle = f; s.fillRect(20, 8, 44, 62); s.strokeStyle = '#ffce54'; s.lineWidth = 1.2; s.strokeRect(22.6, 10.6, 38.8, 56.8); sign(s); };
    const decks = [
        ['#e9b949', ['#1a0d2a', '#4a2a5c', '#c4704f'], '#8f1f3c', '#4a0c22', 8, s => bits2.die(s, 41, 41, 26, { r: -0.08 })],
        ['#7fd4ff', ['#071a3a', '#1f4f8a', '#8fd4f0'], '#2f7fd0', '#123a7a', 8, s => { flakeOn(s, 42, 39, 19, '#0d2a5a', 5); flakeOn(s, 42, 39, 19, '#eafaff', 2.4); }],
        ['#ff9a4a', ['#1f0508', '#7a1a14', '#ff8a2e'], '#5a1420', '#2a0810', 8, s => flameOn(s, 42, 65, 0.86)],
        ['#ffd95a', ['#0c2a18', '#1f6a3a', '#c8d060'], '#1f8f5a', '#0c4a30', 8, s => { for (const y of [58, 52, 46, 40, 34]) { bits2.coinAt(s, 42, y, 15, 0.42); } bits2.star(s, 42, 23, 6, 2.6, 5, '#fff3a0', -0.31); }],
        ['#f0a8ff', ['#160a2e', '#5a2a8a', '#ff9ad8'], '#8a45d6', '#3f1a7a', 1, s => { s.save(); s.translate(42, 40); s.rotate(0.6); s.fillStyle = '#fff'; s.beginPath(); s.moveTo(0, -26); s.quadraticCurveTo(14, -10, 6, 14); s.lineTo(0, 18); s.lineTo(-6, 14); s.quadraticCurveTo(-14, -10, 0, -26); s.fill(); s.strokeStyle = '#8a6ab8'; s.lineWidth = 1.6; s.beginPath(); s.moveTo(0, -20); s.lineTo(0, 27); s.stroke(); s.lineWidth = 1; for (const y of [-8, 0, 8]) { s.beginPath(); s.moveTo(-8, y - 4); s.lineTo(0, y + 2); s.lineTo(8, y - 4); s.stroke(); } s.restore(); }]];
    decks.push(...DECK_ART.map(d => [d[0], d[1], d[2], d[3], d[4], d[5]])); const lines = ['The usual', 'Freezes', 'Burns', '25 chips', 'Five cards', ...DECK_ART.map(d => d[6])];
    decks.forEach(([rim, tones, a, b, n, sign], i) => cell(DECK_CELL + i, () => { small(s => { frameOf(s, rim); place(s, DECK_CELL + i, paint([k => { bits2.sky(k, ...tones); bits2.rays(k, 45, 42, 14, '#ffffff14'); bits2.table(k, 74); }, solid('dk' + i, k => stack(k, a, b, n, sign)), k => bits2.star(k, 78, 14, 6, 1.2, 4, '#fff')], 90, 88, 40 + i), ART[0], ART[1]); }); write(H.DECKS[i].name, 71, 64, '#fff6e2'); write(lines[i], 515, 52, rim); }));
}
