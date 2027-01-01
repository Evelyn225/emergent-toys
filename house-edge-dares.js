'use strict';
// House Edge: the challenges (still called dares in the code and in what is saved), pinned up as slips of paper, the stamp that comes down on one you have managed, and the backs for your cards
// that some of them pay with. Shares its names with house-edge.html.
let slips = null, stamping = null, notes = [], looked = 0, darePage = 0;
const prizeOf = d => d.kind != null ? { cell: d.kind, kind: d.kind, name: title(H.KINDS[d.kind].name), does: H.KINDS[d.kind].does, note: 'Card' } : d.charm ? { cell: charmCell(d.charm), name: charmOf(d.charm).name, does: charmOf(d.charm).does, note: 'Charm' }
    : d.deck ? { cell: deckCell(d.deck), name: deckOf(d.deck).name, does: deckOf(d.deck).does, note: 'Deck' } : d.back ? { cell: BACK + backAt(d.back), name: backOf(d.back).name, does: 'A new back for your cards.', note: 'Card back', back: d.back } : { tickets: d.tickets, name: d.tickets + ' tickets', does: '' };
const backAt = id => Math.max(0, H.BACKS.findIndex(b => b.id === id)), backOf = id => H.BACKS[backAt(id)], wearBack = () => { myBack = BACK + backAt(book.back); };
// What something is waiting for: a level, a dare, or nothing.
const lockOn = (what, id) => { if (mine()[what].includes(id)) return null; const d = H.dareFor(what, id); return d ? { tag: 'Challenge', text: 'Locked behind a challenge. ' + d.name + ': ' + d.does } : { tag: 'Level ' + H.levelFor(what, id), text: 'Opens at level ' + H.levelFor(what, id) + '.' }; };

// ---------- noticing one, in the middle of whatever is going on
function watchDares(dt) {
    looked -= dt; if (looked > 0 || !g || mode === 'dares') return; looked = 0.25; const ids = H.daring(g, book); if (!ids.length) return;
    keep(b => { b.met.push(...ids.filter(id => !b.met.includes(id) && !b.dares.includes(id))); }); if (ids.length > 2) notes.push({ text: ids.length + ' challenges done', t: 0 }); else for (const id of ids) notes.push({ text: H.DARES.find(d => d.id === id).name, t: 0 });
}
const lookNow = () => { looked = 0; watchDares(0); notes = []; };       // for a screen that has to know straight away
const noteDrop = () => notes.length && mode === 'fight' ? 58 : 0;
function drawNotes(real) {
    if (mode === 'over' || mode === 'pack' || META.includes(mode)) notes = []; const n = notes[0]; if (!n || mode === 'shop' && HH < 480 || mode === 'finale' || mode === 'dares' || mode === 'over') return; if (n.t === 0) { hiss(1800, 3600, 0.12, 0.5); [0, 5, 9, 12].forEach((k, i) => tone(659 * 2 ** (k / 12), 661 * 2 ** (k / 12), 0.28, 0.13, 'triangle', 0.1 + i * 0.07)); buzz([20, 40, 30]); }
    n.t += real; const T = 2.8, a = calm.matches ? 1 : Math.min(1, n.t / 0.18, (T - n.t) / 0.18), low = HH < 480, boss = mode === 'fight' && g.enemies.some(e => e.boss && !e.dead); if (n.t >= T) { notes.shift(); return; }
    o2.font = '24px HouseBig, Georgia'; const w = Math.max(150, o2.measureText(n.text).width + 78), down = mode === 'fight' ? -1 : 1, y = (mode !== 'fight' ? HH - $('do').offsetHeight - (low ? 62 : 78) : low ? boss ? 60 : 46 : boss ? W > 760 ? 118 : 150 : 92) + down * (1 - clamp(a, 0, 1)) * (mode === 'fight' ? 120 : 260), x = low && mode === 'fight' ? Math.max(262 + w / 2, W / 2) : W / 2; o2.save(); o2.globalAlpha = 1; o2.translate(x, y + 24); o2.rotate(-0.02 + Math.sin(n.t * 9) * 0.03 * Math.exp(-n.t * 3));
    o2.fillStyle = '#0006'; o2.fillRect(-w / 2 + 4, -20, w - 4, 50); plank(o2, -w / 2, -24, w, 50, 'paper', 1); o2.textAlign = 'left'; o2.fillStyle = '#a81c38'; o2.font = '15px House, Georgia'; o2.fillText('Challenge done', -w / 2 + 48, -7); o2.fillStyle = INK; o2.font = '24px HouseBig, Georgia'; o2.fillText(n.text, -w / 2 + 48, 15); tick(-w / 2 + 28, 0, 13); o2.restore();
}
function tick(x, y, r) { o2.fillStyle = '#2c8a5c'; o2.beginPath(); o2.arc(x, y, r, 0, 7); o2.fill(); o2.strokeStyle = '#fffaea'; o2.lineWidth = r * 0.3; o2.lineCap = 'square'; o2.lineJoin = 'miter'; o2.beginPath(); o2.moveTo(x - r * 0.45, y); o2.lineTo(x - r * 0.1, y + r * 0.38); o2.lineTo(x + r * 0.5, y - r * 0.36); o2.stroke(); }

// ---------- the board they are pinned to
const waiting = () => book.met.length;
// Ones to collect come first, then the ones still open, then the ones that are over with.
const dareList = () => { const rank = d => book.met.includes(d.id) ? 0 : book.dares.includes(d.id) ? 2 : 1; return H.DARES.map((d, i) => ({ d, i })).sort((a, b) => rank(a.d) - rank(b.d) || a.i - b.i).map(x => x.d); };
function openDares(back, keepPage) {
    if (back) leave = back; mode = 'dares'; shown = []; pack = pile = null; stamping = null; hover = [-999, -999]; if (!keepPage) darePage = 0; const n = waiting(); slips = { list: dareList(), on: null };
    say('Challenges', n ? n === 1 ? 'One is done. Collect its reward.' : n + ' are done. Collect all their rewards.' : book.dares.length + ' of ' + H.DARES.length + ' done.'); layDares();
}
let dareFoot = 0;      // how much of the screen the buttons take: a second row when there is something to collect on a narrow phone
function dareGrid() {
    const low = HH < 480, cols = W >= 1060 ? 3 : W >= 640 ? 2 : 1, snug = low || cols < 2, top = low ? 58 : cols < 2 ? 158 : underSign() - 4, bot = low ? 62 : Math.max(dareFoot, cols < 2 ? 70 : 92), room = HH - top - bot, gap = snug ? 8 : 12, tall = snug ? 74 : 92, h = clamp(room / Math.max(1, Math.floor(room / (tall + gap))) - gap, tall, tall + 12), rows = Math.max(1, Math.floor((room + gap) / (h + gap))), w = Math.min((W - 16 - (cols - 1) * gap) / cols, 400), per = rows * cols;
    return { snug, cols, rows, w, h, gap, per, pages: Math.ceil(H.DARES.length / per), top: top + (room - rows * (h + gap) + gap) / 2 };
}
function slipSpots() { const G = dareGrid(); darePage = Math.min(darePage, G.pages - 1); return slips.list.slice(darePage * G.per, darePage * G.per + G.per).map((d, i) => ({ d, x: W / 2 + (i % G.cols - (G.cols - 1) / 2) * (G.w + G.gap), y: G.top + Math.floor(i / G.cols) * (G.h + G.gap) + G.h / 2, w: G.w, h: G.h, tilt: (((i * 7 + darePage * 3) % 5) - 2) * 0.004 })); }
function layDares() {
    // Twice, because the room that is left decides whether there are more pages, and so which buttons there are.
    for (let i = 0; i < 2; i++) {
        const G = dareGrid(); darePage = Math.min(darePage, G.pages - 1);
        buttons(...(waiting() ? [['Collect all', collectAll, true]] : []), ...(G.pages > 1 ? [['More ' + (darePage + 1) + '/' + G.pages, () => { darePage = (darePage + 1) % G.pages; hiss(1500, 3200, 0.1, 0.5); layDares(); }]] : []), ['Card backs', () => openBacks()], ['Back', () => { const b = leave; $('pockets').replaceChildren(); b(); }, !waiting()]);
        dareFoot = Math.ceil(HH - $('do').getBoundingClientRect().top) + 6;
    }
    $('pockets').replaceChildren(...slipSpots().map(s => { const b = document.createElement('button'), prize = prizeOf(s.d); b.style.cssText = 'left:' + (s.x - s.w / 2) + 'px;top:' + (s.y - s.h / 2) + 'px;width:' + s.w + 'px;height:' + s.h + 'px'; b.setAttribute('aria-label', s.d.name + '. ' + s.d.does + ' Pays ' + prize.name + '. ' + (book.met.includes(s.d.id) ? 'Done, tap to collect' : book.dares.includes(s.d.id) ? 'Collected' : 'Not done yet')); b.addEventListener('click', () => { wake(); tapDare(s); }); return b; }));
}
function collectAll() {
    if (mode !== 'dares' || stamping || !waiting()) return;
    const done = H.DARES.filter(d => book.met.includes(d.id)), prizes = done.map(prizeOf);
    keep(b => { for (const d of done) H.claim(b, d.id); });
    rememberDecks(prizes);
    const tickets = prizes.reduce((n, p) => n + (p.tickets || 0), 0), unlocks = prizes.filter(p => !p.tickets);
    // Turn every new thing over in sequence, keeping even a large batch short.
    const gap = Math.min(0.14, 0.85 / Math.max(1, unlocks.length - 1));
    const items = unlocks.map((p, i) => ({ ...p, reward: true, in: calm.matches ? 0 : 0.48 + i * gap }));
    [0, 4, 7, 12].forEach((n, i) => tone(587 * 2 ** (n / 12), 589 * 2 ** (n / 12), 0.25, 0.13, 'triangle', i * 0.06));
    if (items.length && !calm.matches) screenBurst(W / 2, HH * 0.42, 36, '#ffce54', 280);
    const back = leave, doneButton = () => buttons(['Done', back, 'big']);
    if (items.length) {
        const count = items.length + (items.length === 1 ? ' new unlock.' : ' new unlocks.');
        openBoard(items, ['Rewards collected', (tickets ? '+' + tickets + ' tickets. ' : '') + count], doneButton);
    } else {
        slips.list = dareList(); slips.on = null; layDares();
        say('Rewards collected', '+' + tickets + ' tickets.'); doneButton();
        if (!calm.matches) {
            // The challenge slips cover particles in the middle of the board.
            const sign = $("say").getBoundingClientRect();
            for (const x of [sign.left, sign.right]) screenBurst(x, sign.bottom - 12, 22, '#ffce54', 300);
        }
    }
}
function tapDare(s) {
    if (stamping) return; const prize = prizeOf(s.d); slips.on = s.d.id; if (!book.met.includes(s.d.id)) { hiss(1500, 3000, 0.06, 0.4); buzz(6); return say(prize.name, (prize.tickets ? 'Spend them on upgrades.' : prize.does) + (book.dares.includes(s.d.id) ? ' Collected.' : '')); }
    stamping = { id: s.d.id, t: 0, hit: false, prize }; $('do').replaceChildren(); say(s.d.name, 'Done.'); hiss(500, 1600, 0.16, 0.4);
}
// The stamp lands, and then what it was for turns over.
function moveStamp(dt) {
    const s = stamping; if (!s) return; s.t += dt * (calm.matches ? 2 : 1); const at = slipSpots().find(x => x.d.id === s.id);
    if (!s.hit && s.t > 0.2) { s.hit = true; keep(b => H.claim(b, s.id)); rememberDecks([s.prize]); shake = 1.2; tone(120, 42, 0.22, 1); hiss(900, 200, 0.1, 1.2, 0.7, 'lowpass'); hiss(2600, 1200, 0.03, 0.8, 3); buzz(45); if (at) screenBurst(at.x, at.y, 26, '#ee3e4e', 360); if (s.prize.tickets) { [0, 4, 7, 12].forEach((n, i) => tone(587 * 2 ** (n / 12), 589 * 2 ** (n / 12), 0.25, 0.13, 'triangle', 0.12 + i * 0.06)); if (at) screenBurst(at.x - at.w * 0.38, at.y, 30, '#ffce54', 420); } }
    if (s.t < 0.55) return; stamping = null; const p = s.prize; if (p.tickets) { say('+' + p.name, 'You have ' + book.tickets + ' tickets.'); slips.list = dareList(); return layDares(); }
    const more = () => { openDares(null, true); }; openBoard([{ ...p, in: calm.matches ? 0 : 0.55 }], [p.name, p.does], () => buttons(...(p.back ? [['Use it now', () => { keep(b => { b.back = p.back; }); wearBack(); clay(2); more(); }, true]] : []), [waiting() ? 'Next one' : 'Back to the challenges', more, !p.back], ));
}
const wrapped = (text, room) => { const out = ['']; for (const w of text.split(' ')) { const t = (out[out.length - 1] + ' ' + w).trim(); if (o2.measureText(t).width > room && out[out.length - 1]) out.push(w); else out[out.length - 1] = t; } return out; };
// The small pictures are shrunk once and kept. Shrinking a big one well, for every picture in every frame, is slow and takes a lot of memory.
const thumbs = new Map(); let thumbsOf = 0;
function thumbOf(cell, x, y, w, k, h) {
    if (thumbsOf !== inkRound) { thumbsOf = inkRound; thumbs.clear(); } const tall = Math.min(k, Math.round(h * 2 * over.width / W)), key = cell + '/' + tall; let t = thumbs.get(key); if (t) return t; const cut = (a, b) => { const c = document.createElement('canvas'); c.width = a; c.height = b; return [c, c.getContext('2d')]; };
    const [one, c] = cut(w, k); c.imageSmoothingEnabled = false; c.drawImage(artOf(cell), x, y, w, k, 0, 0, w, k); const [two, d] = cut(Math.max(1, Math.round(w * tall / k)), Math.max(1, tall)); d.imageSmoothingQuality = 'high'; d.drawImage(one, 0, 0, two.width, two.height); thumbs.set(key, two); return two;
}
function thumb(cell, x, y, h, turn) { const w = CW * FINE, k = CH * FINE; o2.save(); o2.translate(x, y); o2.rotate(turn); o2.imageSmoothingEnabled = true; if (cell >= HEART && cell < DECK_CELL) { o2.beginPath(); o2.arc(0, 0, h * 0.44, 0, 7); o2.clip(); o2.drawImage(thumbOf(cell, 15, 48, 270, 270, h * 0.9), -h * 0.45, -h * 0.45, h * 0.9, h * 0.9); } else { o2.fillStyle = '#0004'; o2.fillRect(-h * 0.36 + 3, -h / 2 + 3, h * 0.72, h); o2.beginPath(); o2.roundRect(-h * 0.36, -h / 2, h * 0.72, h, h * 0.045); o2.clip(); o2.drawImage(thumbOf(cell, 0, 0, w, k, h), -h * 0.36, -h / 2, h * 0.72, h); } o2.restore(); }
function daresOver(real) {
    moveStamp(real); if (mode !== 'dares') return; const low = dareGrid().snug;
    for (const s of slipSpots()) {
        const d = s.d, ready = book.met.includes(d.id), done = book.dares.includes(d.id), hit = stamping && stamping.id === d.id, far = clamp(d.far(g, book) || 0, 0, d.of), { x, y, w, h } = s, prize = prizeOf(d), near = Math.abs(hover[0] - x) < w / 2 && Math.abs(hover[1] - y) < h / 2, beat = ready && !calm.matches ? Math.sin(now * 5) * 0.012 : 0;
        o2.save(); o2.globalAlpha = 1; o2.translate(x, y - (near ? 2 : 0)); o2.rotate(s.tilt + (slips.on === d.id ? 0.006 : 0)); o2.scale(1 + beat, 1 + beat); o2.fillStyle = '#0007'; o2.fillRect(-w / 2 + 6, -h / 2 + 6, w - 6, h); plank(o2, -w / 2, -h / 2, w, h, ready ? near ? ['#ffe07c', '#fff8cc', '#c8862a'] : 'gold' : done && !hit ? ['#cdb994', '#dccba8', '#a08a64'] : near ? ['#fffbe9', '#ffffff', '#d8b47c'] : 'paper', 1); if (done && !hit) o2.globalAlpha = 0.6;
        const px = -w / 2 + h * 0.42; if (prize.tickets) { o2.fillStyle = '#24464f'; o2.beginPath(); o2.arc(px, 0, h * 0.36, 0, 7); o2.fill(); stamp('ticket', px, -h * 0.12, h * 0.3); o2.textAlign = 'center'; o2.fillStyle = '#fff3d6'; o2.font = Math.round(h * 0.22) + 'px HouseBig, Georgia'; o2.fillText(prize.tickets, px, h * 0.24); } else thumb(prize.cell, px, 0, h * 0.8, -0.05);
        const left = -w / 2 + h * 0.84, room = w - h * 0.84 - 14, count = d.of > 1 && !ready && !done && low ? 62 : 0; o2.textAlign = 'left'; o2.fillStyle = INK; let z = low ? 22 : 25; o2.font = z + 'px HouseBig, Georgia'; const tw = o2.measureText(d.name).width; if (tw > room - count) o2.font = Math.floor(z * (room - count) / tw) + 'px HouseBig, Georgia'; const bar = d.of > 1 && !ready && !done, q = low ? 16 : 18; o2.fillText(d.name, left, -h / 2 + z + (low ? 1 : 4));
        o2.font = q + 'px House, Georgia'; o2.fillStyle = '#4a3040'; wrapped(d.does, room).slice(0, 2).forEach((t, i) => o2.fillText(t, left, -h / 2 + z + (low ? 14 : 23) + i * (q - 1)));
        if (bar) { const by = h / 2 - (low ? 13 : 18), num = far.toLocaleString('en') + '/' + d.of.toLocaleString('en'), nw = o2.measureText(num).width, bw = low ? room : room - nw - 10; o2.fillStyle = INK; o2.fillRect(left, by, bw, 8); o2.fillStyle = '#c9a26a'; o2.fillRect(left + 2, by + 2, bw - 4, 4); o2.fillStyle = '#c22c3c'; o2.fillRect(left + 2, by + 2, (bw - 4) * far / d.of, 4); o2.fillStyle = INK; o2.fillText(num, low ? left + room - nw : left + bw + 8, low ? -h / 2 + z : by + 9); }
        if (ready && !hit) { o2.globalAlpha = 1; label('Collect', w / 2 - 48, h / 2 - 15, low ? 17 : 19, 'red'); }
        if (done && (!hit || stamping.hit) || hit) { const a = hit ? clamp(stamping.t / 0.2, 0, 1) : 1, k = hit ? 2.6 - 1.6 * a * a : 1; o2.globalAlpha = hit ? a : 0.85; o2.translate(w / 2 - (low ? 58 : 66), hit ? 2 : h * 0.18); o2.rotate(-0.2); o2.scale(k, k); o2.strokeStyle = o2.fillStyle = '#b8182c'; o2.lineWidth = 3; o2.font = (low ? 24 : 28) + 'px HouseBig, Georgia'; o2.textAlign = 'center'; const sw = o2.measureText('Done').width + 18; o2.strokeRect(-sw / 2, -16, sw, 32); o2.fillText('Done', 0, 9); }
        o2.restore(); o2.fillStyle = '#7a1020'; o2.beginPath(); o2.arc(x + 2, y - h / 2 + 4, 5, 0, 7); o2.fill(); o2.fillStyle = '#ee3e4e'; o2.beginPath(); o2.arc(x, y - h / 2 + 2, 5, 0, 7); o2.fill(); o2.fillStyle = '#ffc2b8'; o2.fillRect(x - 3, y - h / 2 - 1, 2, 2);
    }
}

// ---------- the backs
function openBacks() {
    openBoard(H.BACKS.map((b, i) => { const lock = lockOn('backs', b.id); return { cell: BACK + i, name: b.name, does: '', id: b.id, lock, note: book.back === b.id ? 'In use' : '' }; }), ['Card backs', 'You win these from challenges.'],
        it => buttons(...(it && !it.lock && it.id !== book.back ? [['Use this back', () => { keep(b => { b.back = it.id; }); wearBack(); clay(2); hiss(900, 3600, 0.16, 0.5); buzz(15); openBacks(); }, true]] : []), ['Back', () => openDares(null, true), !(it && !it.lock && it.id !== book.back)]));
}

// ---------- what came with a new version, for somebody already past the levels it came in at
function latestThings() {
    const all = mine(), L = H.LATEST, had = (what, id) => all[what].includes(id) && H.levelFor(what, id) <= book.late; if (book.seen >= L.v) return [];
    return [...L.decks.filter(id => had('decks', id)).map(id => ({ cell: deckCell(id), name: deckOf(id).name, does: deckOf(id).does, note: 'Deck' })), ...L.kinds.filter(k => had('kinds', k)).map(k => ({ cell: k, name: title(H.KINDS[k].name), does: H.KINDS[k].does, kind: k })), ...L.charms.filter(id => had('charms', id)).map(id => ({ cell: charmCell(id), name: charmOf(id).name, does: charmOf(id).does }))];
}
const latestButton = () => { const list = book.runs ? latestThings() : []; return list.length ? [['New in the game', () => { keep(b => { b.seen = H.LATEST.v; }); g.news = list; g.newer = true; openNews(); }, true]] : []; };
// Remembers the level they were at when they first saw this version. Anything after that is announced as it opens.
function meetLatest() { if (book.seen >= H.LATEST.v || book.late) return; keep(b => { b.late = H.levelOf(b.xp).n; }); if (book.runs && !latestThings().length) keep(b => { b.seen = H.LATEST.v; }); }
