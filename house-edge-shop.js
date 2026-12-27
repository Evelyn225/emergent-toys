'use strict';
// House Edge: the store between waves, the charms you have bought, and the view of your deck. Shares its names with house-edge.html.
let shelfBot = 140, picked = -1, soldAt = {}, flying = [], charmGlow = {}, deckBack = null, deckPage = 0;
const GOODS = { pack: ['A pack', 'Five more cards. The last one is always shiny.'], heart: ['A heart', 'One heart back.'], chips: ['Chips', 'For the store.'] };
const charmOf = id => H.CHARMS.find(c => c.id === id), charmCell = id => CHARM + H.CHARMS.findIndex(c => c.id === id);
const fullName = c => (c.finish ? H.FINISHES[c.finish].name + ' ' : '') + title(H.KINDS[c.kind].name), fullDoes = c => H.KINDS[c.kind].does + (c.finish ? ' ' + H.FINISHES[c.finish].does : '');
const nameOf = it => it.what === 'charm' ? charmOf(it.id).name : it.what === 'card' ? fullName(it.card) : it.what === 'chips' ? it.n + ' chips' : GOODS[it.what][0], doesOf = it => it.what === 'charm' ? charmOf(it.id).does : it.what === 'card' ? fullDoes(it.card) : GOODS[it.what][1];
const full = it => it.what === 'charm' && g.charms.length >= g.slots;

// Real buttons laid over what is drawn, so taps, keys and screen readers all work.
function layButtons(list) {
    $('pockets').replaceChildren(...list.map(([x, y, h, label, act, off]) => { const b = document.createElement('button'); b.style.cssText = 'left:' + (x - h * 0.36) + 'px;top:' + (y - h / 2) + 'px;width:' + h * 0.72 + 'px;height:' + h + 'px'; b.setAttribute('aria-label', label); b.disabled = !!off; b.addEventListener('click', () => { wake(); act(); }); return b; }));
}
function shelfAt(i) {
    const n = g.picking() ? 3 : 6, low = HH < 480, wide = W > HH * 1.05, cols = wide ? n : 3, rows = n / cols, top = low ? 66 : 158, bot = shelfBot + (n === 3 && low ? 40 : 10), cw = Math.min(W - (low ? 100 : 16), n === 3 ? 780 : 1080) / cols, rh = Math.min((HH - top - bot) / rows, 330), h = Math.min(rh * (n === 3 ? 0.84 : 0.8), n === 3 ? 330 : rh - 34, cw * 0.92 / 0.72);
    return [W / 2 + (i % cols - (cols - 1) / 2) * cw, top + (HH - top - bot - rh * rows) / 2 + (Math.floor(i / cols) + (n === 3 ? 0.5 : 0.45)) * rh, h];
}
// Between waves: first a free pick of three, then the store if it is open, then on.
const storeText = () => { const n = g.storeIn(); return n === 0 ? 'The store opens next.' : n === 1 ? 'The store opens after the next wave.' : 'The store opens in ' + n + ' waves.'; };
function shop(note) {
    mode = 'shop'; held = null; shown = []; pack = null; combo = 0; picked = -1; hover = [-999, -999]; $('stage').setAttribute('aria-label', 'The store');
    const pick = g.picking(); if (pick) soldAt = { 0: { in: 0.25 }, 1: { in: 0.33 }, 2: { in: 0.41 } };
    say(pick || !g.shelf.length ? 'Wave ' + g.wave + ' cleared' : 'The store', typeof note === 'string' ? note : pick ? 'Pick one to keep. It is free.' : g.shelf.length ? 'Tap something to see what it does.' : 'Ready for the next one?'); fitShop();
}
const keepRun = () => store(() => localStorage.setItem(RUN, g.save())), dropRun = () => store(() => localStorage.removeItem(RUN));
function fitShop() { shopButtons(); if (picked < 0) shelfBot = $('do').offsetHeight + (HH < 480 ? 8 : 18) + (g.picking() && HH >= 480 ? 70 : 0); layShop(); }
function shopButtons() {
    const it = g.shelf[picked], list = [], more = [...(g.charms.length ? [['Charms ' + g.charms.length + '/' + g.slots, openCharms]] : []), ['Deck ' + g.deck.length, openDeck], [g.bet ? 'Bet ' + g.bet.stake + '{c}' : 'Side bet', openBet]];
    if (g.picking()) { buttons(...(it ? [[full(it) ? 'No room for it' : 'Take it', () => purchase(picked), 'big', !g.canBuy(it)]] : []), ['Take none', () => { g.pass(); shop(); }], ...more); keepRun(); return; }
    if (it && !it.sold) list.push([it.what === 'heart' && g.hearts >= g.most ? 'Hearts are full' : full(it) ? 'No room for it' : 'Buy for ' + g.cost(it) + '{c}', () => purchase(picked), g.canBuy(it) ? 'big' : true, !g.canBuy(it)]);
    if (g.shelf.length && g.charms.length < H.CHARMS.length) list.push([g.rerollCost() ? 'Pay ' + g.rerollCost() + '{c} for new charms' : 'New charms, free once', restock, 'price', g.chips < g.rerollCost()]);
    if (it && !it.sold) { list.push(['Next wave', fight, !g.canBuy(it) ? 'big' : false]); buttons(...list); keepRun(); return; }
    list.push(...more, ['Next wave', fight, 'big']);
    buttons(...list); keepRun();
}
function layShop() { layButtons(g.shelf.map((it, i) => [...shelfAt(i), nameOf(it) + (it.sold ? ', sold' : it.free ? ', free' : ', ' + g.cost(it) + ' chips'), () => picked === i ? purchase(i) : pick(i), it.sold])); }
function pick(i) { const it = g.shelf[i]; if (!it || it.sold) return; picked = i; hiss(1500, 3000, 0.06, 0.4); buzz(6); say(nameOf(it), full(it) ? doesOf(it) + ' You can only carry ' + g.slots + '. Sell one first.' : doesOf(it)); shopButtons(); }
function restock() { if (!g.reroll()) return; picked = -1; hiss(900, 3200, 0.2, 0.6); buzz(12); for (let i = 0; i < 3; i++) soldAt[i] = { in: 0.08 * i + 0.25 }; say('New charms', 'Tap one to see what it does.'); fitShop(); }
function purchase(i) {
    const it = g.shelf[i]; if (!g.canBuy(it)) { tone(170, 120, 0.14, 0.3, 'square'); say(nameOf(it), it.what === 'heart' && g.hearts >= g.most ? 'Your hearts are full.' : full(it) ? 'You can only carry ' + g.slots + ' charms. Sell one first.' : 'That costs ' + g.cost(it) + ' chips. You have ' + g.chips + '.'); return; }
    const [x, y, h] = shelfAt(i), got = g.take(it); if (!got) return; keepRun();
    if (it.free) return took(it, got, x, y, h);
    for (let n = 0; n < 5; n++) tone(1150 + n * 170, 1150 + n * 170, 0.07, 0.12, 'square', n * 0.045); buzz([15, 25, 30]); screenBurst(x, y, 26, '#ffce54', 360);
    if (it.what === 'pack') return showPack(got);
    if (it.what === 'charm') flying.push({ cell: charmCell(it.id), id: it.id, x, y, h, t: 0 }); else if (it.what === 'heart') happen({ what: 'heal' }); else { keep(b => H.collect(b, got)); flying.push({ cell: it.card.kind, finish: it.card.finish, x, y, h, t: 0 }); }
    picked = -1; say(nameOf(it), it.what === 'charm' ? 'Yours for the rest of the run.' : it.what === 'card' ? 'It is in your deck.' : 'You have ' + g.hearts + ' hearts.'); layShop(); shopButtons();
}
function took(it, got, x, y, h) {
    [0, 5, 9].forEach((n, i) => tone(620 * 2 ** (n / 12), 622 * 2 ** (n / 12), 0.18, 0.14, 'triangle', i * 0.06)); hiss(1200, 4200, 0.12, 0.5); buzz([15, 25, 30]); screenBurst(x, y, 24, '#ffce54', 340);
    if (it.what === 'charm') flying.push({ cell: charmCell(it.id), id: it.id, x, y, h, t: 0 }); else if (it.what === 'card') { keep(b => H.collect(b, got)); flying.push({ cell: it.card.kind, finish: it.card.finish, x, y, h, t: 0 }); } else { flying.push({ cell: it.what === 'heart' ? HEART : PURSE, x, y, h, t: 0 }); if (it.what === 'heart') happen({ what: 'heal' }); }
    if (g.shelf.length) for (let i = 0; i < 6; i++) soldAt[i] = { in: 0.3 + i * 0.07 }; shop(g.shelf.length ? 'You took ' + nameOf(it) + '. Now spend some chips.' : 'You took ' + nameOf(it) + '.');
}
function shopCards(put, dt, k) {
    g.shelf.forEach((it, i) => {
        if (it.sold) return; const [x, y, h] = shelfAt(i), late = soldAt[i], dx = (hover[0] - x) / h, dy = (hover[1] - y) / h, near = Math.abs(dx) < 0.4 && Math.abs(dy) < 0.52, on = picked === i, sway = calm.matches ? 0 : Math.sin(now * 1.3 + i * 1.1) * 0.12;
        it.lift = mix(it.lift ?? 0, on ? 1 : near ? 0.4 : 0, k); let turn = 0; if (late) { late.in -= dt; turn = clamp(late.in / 0.25, 0, 1) * Math.PI; if (late.in <= 0) delete soldAt[i]; }
        put(x, y - it.lift * h * 0.05, it.lift * Math.min(90, W * 0.045), { q: qm(qy(near ? dx * 1.1 : sway + turn), qx(near ? dy * 0.8 : sway * 0.4)), h, cell: it.what === 'charm' ? charmCell(it.id) : it.what === 'pack' ? PACK : it.what === 'heart' ? HEART : it.what === 'chips' ? PURSE : it.card.kind, finish: it.what === 'pack' ? 1 : it.what === 'card' ? it.card.finish : 0, glow: g.canBuy(it) ? 0 : -0.17 });
    });
    for (const f of flying) { f.t += dt; const a = clamp(f.t / 0.55, 0, 1), e = a * a * (3 - 2 * a), [tx, ty] = f.id ? charmSpot(g.charms.indexOf(f.id)) : [W / 2, HH + 40]; put(mix(f.x, tx, e), mix(f.y, ty, e) - Math.sin(a * Math.PI) * 60, 80, { q: qy(a * Math.PI * 4), h: mix(f.h, 34, e), cell: f.cell, finish: f.finish }); if (a >= 1 && f.id) { charmGlow[f.id] = 1; tone(1050, 2100, 0.2, 0.15, 'triangle'); } }
    flying = flying.filter(f => f.t < 0.55);
}
function shopOver() {
    storeTrack(); if (g.picking()) { g.shelf.forEach((it, i) => { if (it.what !== 'chips') return; const [x, y, h] = shelfAt(i), z = h * 0.16; o2.textAlign = 'center'; o2.globalAlpha = 1; o2.font = z + 'px House, Georgia'; o2.lineWidth = 6; o2.strokeStyle = '#0d1f18'; o2.strokeText('+' + it.n, x - z * 0.4, y - h * 0.2); o2.fillStyle = '#ffce54'; o2.fillText('+' + it.n, x - z * 0.4, y - h * 0.2); coin(x + o2.measureText('+' + it.n).width / 2 + z * 0.1, y - h * 0.2 - z * 0.3, z * 0.36); }); return; }
    g.shelf.forEach((it, i) => {
        const [x, y, h] = shelfAt(i), py = y + h * 0.5 + Math.max(15, h * 0.1), z = Math.max(18, h * 0.12); o2.textAlign = 'center'; o2.globalAlpha = 1;
        if (it.sold) { o2.strokeStyle = '#ffffff2e'; o2.lineWidth = 1.5; o2.setLineDash([6, 6]); o2.beginPath(); o2.roundRect(x - h * 0.36, y - h / 2, h * 0.72, h, h * 0.045); o2.stroke(); o2.setLineDash([]); o2.fillStyle = '#ffffff70'; o2.font = z + 'px House, Georgia'; o2.fillText('Sold', x, py + z * 0.3); return; }
        const can = g.canBuy(it), text = it.what === 'heart' && g.hearts >= g.most ? 'Full' : String(g.cost(it)), r = z * 0.42; o2.font = z + 'px House, Georgia'; const w = o2.measureText(text).width, plain = text === 'Full', x0 = x - (plain ? 0 : r + 3);
        o2.lineWidth = 4; o2.strokeStyle = '#06120e'; o2.strokeText(text, x + (plain ? 0 : r + 2), py + z * 0.3); o2.fillStyle = can ? '#ffce54' : '#a89f8c'; o2.fillText(text, x + (plain ? 0 : r + 2), py + z * 0.3); if (!plain) coin(x0 - w / 2, py, r, can);
    });
}
// How long until the store opens: a chip for every wave still to go.
function storeTrack() {
    const n = g.storeIn(); if (!g.picking() && g.shelf.length) return; const total = H.STORE, r = 9, low = HH < 480, y = g.picking() ? low ? HH - shelfBot - 20 : shelfAt(0)[1] - shelfAt(0)[2] / 2 - 34 : HH * 0.38, big = g.picking() ? 1 : low ? 1.2 : 1.6, text = storeText(); o2.save(); o2.translate(W / 2, y); o2.scale(big, big); o2.globalAlpha = 1; o2.textAlign = 'left'; o2.font = (W < 350 ? 16 : 18) + 'px House, Georgia'; const w = o2.measureText(text).width, room = Math.min(1, (W / big - 24) / (w + total * 24 + 8)); o2.scale(room, room); let x = -(w + total * 24 + 8) / 2;
    for (let i = 0; i < total; i++) { const on = i < total - n; if (on) coin(x + r, 0, r); else { o2.strokeStyle = '#fff3d666'; o2.lineWidth = 1.5; o2.beginPath(); o2.arc(x + r, 0, r - 1, 0, 7); o2.stroke(); } x += 24; } o2.lineWidth = 4; o2.strokeStyle = '#06120e'; o2.strokeText(text, x + 6, 6); o2.fillStyle = '#ffce54'; o2.fillText(text, x + 6, 6); o2.restore();
}
function coin(x, y, r, bright = true) { o2.fillStyle = bright ? '#d8273a' : '#6b4a48'; o2.beginPath(); o2.arc(x, y, r, 0, 7); o2.fill(); o2.strokeStyle = '#fff3d6'; o2.lineWidth = r * 0.34; o2.setLineDash([r * 0.62, r * 0.43]); o2.beginPath(); o2.arc(x, y, r * 0.82, 0, 7); o2.stroke(); o2.setLineDash([]); o2.beginPath(); o2.lineWidth = Math.max(1, r * 0.12); o2.arc(x, y, r * 0.46, 0, 7); o2.stroke(); }

// ---------- the charms you own, small, under the hearts
const charmSpot = i => { const per = Math.max(6, Math.floor((Math.min(W, 520) - 90) / 34)); return HH < 480 ? [28 + Math.floor(i / 7) * 34, 78 + i % 7 * 34] : [28 + i % per * 34, 76 + Math.floor(i / per) * 34]; };
function charmRow(dt) {
    if (mode !== 'fight' && mode !== 'shop') return; if (mode === 'shop' && HH >= 480 && W < 700) return;
    g.charms.forEach((id, i) => {
        if (flying.some(f => f.id === id)) return; const [x, y] = charmSpot(i), a = charmGlow[id] = Math.max(0, (charmGlow[id] || 0) - dt * 2.4), s = 30 * (1 + a * 0.6), c = charmCell(id);
        const off = id === 'FEATHER' && g.deck.length > 10 || id === 'HOARD' && g.deck.length < 20 || id === 'INSURE' && g.saved && mode === 'fight' || id === 'LONER' && !g.alone && mode === 'fight';
        o2.globalAlpha = off ? 0.35 : 1; if (a > 0) { o2.shadowColor = '#ffce54'; o2.shadowBlur = 22 * a; } o2.drawImage(artSheet, c % COLS * CW + 53, Math.floor(c / COLS) * CH + 96, 294, 294, x - s / 2, y - s / 2, s, s); o2.shadowBlur = 0;
    }); o2.globalAlpha = 1;
}

// ---------- your deck: to look at, or to cut one out of
const deckRows = () => { const m = new Map(); for (const c of [...g.deck].sort((a, b) => b.finish - a.finish || a.kind - b.kind)) { const k = c.kind + '/' + c.finish; if (m.has(k)) m.get(k).n++; else m.set(k, { card: c, n: 1 }); } return [...m.values()]; };
function deckGrid(n) {
    const low = HH < 480, top = low ? 62 : 130, bot = low ? 60 : 84, w = Math.min(W - 16, 1100), room = HH - top - bot; let best = null;
    for (let cols = 3; cols <= 14; cols++) { const cw = w / cols; if (cw < 52) break; const h = Math.min(cw * 0.9 / 0.72, 230), rows = Math.max(1, Math.floor(room / (h * 1.16))); if (!best || cols * rows > best.cols * best.rows && best.cols * best.rows < n) best = { cols, rows, h, cw, top, room }; }
    return best;
}
function deckSpots() { const all = deckRows(), G = deckGrid(all.length), per = G.cols * G.rows, pages = Math.ceil(all.length / per); deckPage = Math.min(deckPage, pages - 1); const some = all.slice(deckPage * per, deckPage * per + per), rows = Math.ceil(some.length / G.cols); return { pages, list: some.map((d, i) => ({ ...d, x: W / 2 + (i % G.cols - (Math.min(G.cols, some.length) - 1) / 2) * G.cw, y: G.top + (G.room - rows * G.h * 1.16) / 2 + (Math.floor(i / G.cols) + 0.5) * G.h * 1.16, h: G.h })) }; }
// A free charm before the first wave.
function openGift() { mode = 'deck'; deckBack = 'charms'; hover = [-999, -999]; say('A gift from the house', 'Choose one to start with.'); layCharms(); buttons(); }
function openDeck() { mode = 'deck'; deckPage = 0; deckBack = null; hover = [-999, -999]; say('Your deck', g.deck.length + ' cards. Tap one to change it.'); layDeck(); }
function layDeck() {
    if (deckBack === 'charms') return layCharms(); const { pages, list } = deckSpots();
    layButtons(list.map(d => [d.x, d.y, d.h, fullName(d.card) + (d.n > 1 ? ', ' + d.n + ' of them' : ''), () => work(d)]));
    buttons(...(pages > 1 ? [['More', () => { deckPage = (deckPage + 1) % pages; layDeck(); }]] : []), ['Back', shop, true]);
}
// One card out of the deck, and what can be done with it.
function work(d) {
    const c = d.card, next = H.FINISHES[c.finish + 1]; describe(c); hiss(1500, 3000, 0.06, 0.4);
    buttons(...(next ? [['Make it ' + next.name.toLowerCase() + ' for ' + g.polishCost(c) + '{c}', () => shine(d), true, !g.canPolish(c)]] : []), [g.deck.length <= H.MIN_DECK ? 'Deck is too small to cut' : 'Cut it for ' + g.cutCost() + '{c}', () => snip(d), false, !g.canCut()], ['Back', shop]);
}
function snip(d) { if (!g.cut(d.card)) return; hiss(5200, 2400, 0.09, 0.9, 2); hiss(3600, 1500, 0.14, 0.7, 2); buzz([20, 30, 20]); screenBurst(d.x, d.y, 30, COLOR[d.card.kind], 340); openDeck(); say('Cut', 'That one is gone. ' + g.deck.length + ' cards left.'); }
function shine(d) {
    if (!g.polish(d.card)) return; const n = d.card.finish; keep(b => H.collect(b, [d.card])); [0, 4, 7, 11, 14].slice(0, n + 1).forEach((x, i) => tone(660 * 2 ** (x / 12), 662 * 2 ** (x / 12), 0.35, 0.13, 'triangle', i * 0.07)); buzz(20 * n); screenBurst(d.x, d.y, 24 + n * 14, n === 3 ? '#ffce54' : SHINE[n], 400); layDeck();
    const now2 = deckSpots().list.find(x => x.card.kind === d.card.kind && x.card.finish === n); if (now2) work({ ...now2, card: d.card }); say(fullName(d.card), H.FINISHES[n].does);
}
// The charms you carry, to read or to sell.
function openCharms() { mode = 'deck'; deckBack = 'charms'; hover = [-999, -999]; say('Your charms', 'You can carry ' + g.slots + '. Tap one to read it or sell it.'); layCharms(); }
const charmSpots = () => { const ids = g.gift || g.charms, n = ids.length, cols = W > HH * 1.05 ? n : Math.min(3, n), rows = Math.ceil(n / cols), low = HH < 480, top = low ? 66 : 150, room = HH - top - (low ? 64 : 100), h = Math.min(room / rows * 0.86, Math.min(W - 16, 1080) / Math.max(3, cols) * 0.88 / 0.72, 270); return ids.map((id, i) => { const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols); return { id, x: W / 2 + (i % cols - (inRow - 1) / 2) * h * 0.82, y: top + room / 2 + (r - (rows - 1) / 2) * h * 1.12, h }; }); };
function layCharms() {
    layButtons(charmSpots().map(d => [d.x, d.y, d.h, charmOf(d.id).name, () => { say(charmOf(d.id).name, charmOf(d.id).does); hiss(1500, 3000, 0.06, 0.4); if (g.gift) return buttons(['Take it', () => { g.choose(d.id); [0, 7, 12].forEach((n, i) => tone(660 * 2 ** (n / 12), 662 * 2 ** (n / 12), 0.3, 0.13, 'triangle', i * 0.07)); screenBurst(d.x, d.y, 30, '#ffce54', 380); charmGlow[d.id] = 1; onward(); }, true]); buttons(['Sell, ' + g.worthOf(d.id) + ' chips', () => { if (!g.sell(d.id)) return; for (let n = 0; n < 3; n++) tone(1500 - n * 200, 1500 - n * 200, 0.07, 0.12, 'square', n * 0.05); screenBurst(d.x, d.y, 20, '#ffce54', 300); shop('Sold. You have ' + g.chips + ' chips.'); }], ['Back', shop, true]); }]));
    if (!g.gift) buttons(['Back', shop, true]);
}
function deckCards(put) { if (deckBack === 'charms') { charmSpots().forEach((d, i) => { const dx = (hover[0] - d.x) / d.h, dy = (hover[1] - d.y) / d.h, near = Math.abs(dx) < 0.38 && Math.abs(dy) < 0.52, sway = calm.matches ? 0 : Math.sin(now * 1.2 + i) * 0.12; put(d.x, d.y, near ? 26 : 0, { q: qm(qy(near ? dx : sway), qx(near ? dy * 0.8 : 0)), h: d.h, cell: charmCell(d.id) }); }); return; } for (const [i, d] of deckSpots().list.entries()) { const dx = (hover[0] - d.x) / d.h, dy = (hover[1] - d.y) / d.h, near = Math.abs(dx) < 0.38 && Math.abs(dy) < 0.52, sway = calm.matches ? 0 : Math.sin(now * 1.2 + i * 0.7) * 0.1; put(d.x, d.y, near ? 26 : 0, { q: qm(qy(near ? dx : sway), qx(near ? dy * 0.8 : sway * 0.4)), h: d.h, cell: d.card.kind, finish: d.card.finish }); } }
function deckOver() { if (deckBack === 'charms') return; for (const d of deckSpots().list) if (d.n > 1) tag('x' + d.n, d.x + d.h * 0.28, d.y - d.h * 0.44, Math.max(15, d.h * 0.12)); }

// ---------- the art: black cards with a gold rim, and a picture in a round frame
const CHARM_ART = {
    POCKET: c => { c.beginPath(); c.moveTo(-62, -34); c.lineTo(62, -34); c.lineTo(56, 42); c.quadraticCurveTo(0, 84, -56, 42); c.fill(); for (const [r, x] of [[-0.3, -30], [0, 0], [0.3, 30]]) { c.save(); c.translate(x, -40); c.rotate(r); c.strokeRect(-17, -34, 34, 40); c.restore(); } },
    SHOE: c => { c.lineWidth = 25; c.beginPath(); c.arc(0, -8, 48, 2.3, 0.84); c.stroke(); c.fillRect(-54, 30, 34, 20); c.fillRect(20, 30, 34, 20); },
    SNAKE: c => { for (const x of [-34, 34]) { c.beginPath(); c.roundRect(x - 29, -29, 58, 58, 11); c.stroke(); c.beginPath(); c.arc(x, 0, 10, 0, 7); c.fill(); } },
    ROLLER: c => { c.beginPath(); c.roundRect(-46, -26, 82, 82, 15); c.fill(); c.beginPath(); for (const [x, y] of [[-70, -34], [-52, -76], [-26, -46], [0, -80], [22, -46], [52, -74], [62, -34]]) c.lineTo(x, y); c.closePath(); c.fill(); cut(c, () => { for (const x of [-24, 14]) for (const y of [-6, 15, 36]) { c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); } }); },
    HANDS: c => { for (const x of [-34, 4]) { c.beginPath(); c.moveTo(x - 12, -52); c.lineTo(x + 38, 0); c.lineTo(x - 12, 52); c.lineTo(x + 8, 0); c.fill(); } c.lineWidth = 8; for (const y of [-26, 0, 26]) { c.beginPath(); c.moveTo(-74, y); c.lineTo(-52, y); c.stroke(); } },
    SHARP: c => { c.save(); c.rotate(-0.7); c.beginPath(); c.moveTo(-14, 34); c.lineTo(-14, -52); c.lineTo(0, -82); c.lineTo(14, -52); c.lineTo(14, 34); c.fill(); c.fillRect(-34, 38, 68, 11); c.fillRect(-9, 50, 18, 30); c.restore(); },
    WIDE: c => { c.beginPath(); c.ellipse(0, 28, 76, 19, 0, 0, 7); c.fill(); c.beginPath(); c.roundRect(-39, -48, 78, 74, 14); c.fill(); cut(c, () => c.fillRect(-42, 0, 84, 9)); },
    CAT: c => { c.beginPath(); c.moveTo(-50, -62); c.lineTo(-22, -36); c.lineTo(22, -36); c.lineTo(50, -62); c.lineTo(54, 6); c.quadraticCurveTo(40, 56, 0, 58); c.quadraticCurveTo(-40, 56, -54, 6); c.fill(); cut(c, () => { for (const x of [-23, 23]) { c.beginPath(); c.ellipse(x, -4, 12, 8, 0, 0, 7); c.fill(); } c.beginPath(); c.moveTo(-8, 20); c.lineTo(8, 20); c.lineTo(0, 30); c.fill(); }); },
    DOMINO: c => { for (const [x, r] of [[-42, 0.05], [-2, 0.3], [44, 0.62]]) { c.save(); c.translate(x, 6); c.rotate(r); c.beginPath(); c.roundRect(-15, -50, 30, 100, 6); c.fill(); cut(c, () => { c.fillRect(-11, -2, 22, 4); for (const y of [-26, 24]) { c.beginPath(); c.arc(0, y, 6, 0, 7); c.fill(); } }); c.restore(); } },
    INSURE: c => { c.beginPath(); c.moveTo(0, -70); c.quadraticCurveTo(30, -50, 58, -50); c.quadraticCurveTo(62, 30, 0, 72); c.quadraticCurveTo(-62, 30, -58, -50); c.quadraticCurveTo(-30, -50, 0, -70); c.fill(); cut(c, () => { c.lineWidth = 13; c.beginPath(); c.moveTo(-26, 0); c.lineTo(-6, 22); c.lineTo(28, -22); c.stroke(); }); },
    PENNY: c => { c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 60, 0, 7); c.stroke(); for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + 0.4); c.beginPath(); c.arc(-11, -25, 14, 0, 7); c.arc(11, -25, 14, 0, 7); c.fill(); c.beginPath(); c.moveTo(-24, -20); c.lineTo(0, 4); c.lineTo(24, -20); c.fill(); c.restore(); } },
    COLD: c => { c.beginPath(); for (const [x, y] of [[-64, -44], [64, -44], [46, -30], [38, 34], [24, -20], [10, 72], [-8, -18], [-24, 46], [-36, -24], [-48, 14]]) c.lineTo(x, y); c.fill(); c.fillRect(-68, -58, 136, 15); },
    PIGGY: c => { c.beginPath(); c.ellipse(-4, 4, 58, 42, 0, 0, 7); c.fill(); c.fillRect(-40, 34, 18, 28); c.fillRect(16, 34, 18, 28); c.beginPath(); c.roundRect(44, -8, 28, 27, 7); c.fill(); c.beginPath(); c.moveTo(14, -38); c.lineTo(42, -60); c.lineTo(44, -24); c.fill(); cut(c, () => { c.fillRect(-24, -32, 32, 7); c.beginPath(); c.arc(32, -8, 6, 0, 7); c.fill(); }); },
    RUBBER: c => { c.lineWidth = 12; c.beginPath(); c.ellipse(-14, 8, 48, 30, -0.5, 0, 7); c.stroke(); c.beginPath(); c.ellipse(20, -8, 42, 26, 0.7, 0, 7); c.stroke(); },
    WEIGHT: c => { c.beginPath(); c.moveTo(-34, -24); c.lineTo(34, -24); c.lineTo(62, 58); c.lineTo(-62, 58); c.fill(); c.lineWidth = 12; c.beginPath(); c.arc(0, -40, 19, 0, 7); c.stroke(); },
    STREAK: c => { c.beginPath(); c.moveTo(4, -78); c.quadraticCurveTo(58, -20, 50, 24); c.quadraticCurveTo(40, 70, 0, 72); c.quadraticCurveTo(-46, 68, -50, 20); c.quadraticCurveTo(-48, -10, -26, -30); c.quadraticCurveTo(-18, -8, -6, -14); c.quadraticCurveTo(10, -40, 4, -78); c.fill(); cut(c, () => { c.beginPath(); c.moveTo(0, 8); c.quadraticCurveTo(26, 34, 0, 58); c.quadraticCurveTo(-26, 36, 0, 8); c.fill(); }); },
    FEATHER: c => { c.beginPath(); c.moveTo(-50, 58); c.quadraticCurveTo(-54, -30, 58, -74); c.quadraticCurveTo(56, 22, -30, 44); c.closePath(); c.fill(); cut(c, () => { c.lineWidth = 6; c.beginPath(); c.moveTo(-52, 62); c.quadraticCurveTo(-10, 0, 40, -52); c.stroke(); }); c.lineWidth = 9; c.beginPath(); c.moveTo(-64, 76); c.lineTo(-40, 44); c.stroke(); },
    LONER: c => { c.beginPath(); for (const [x, y] of [[-56, -66], [-26, -36], [26, -36], [56, -66], [54, -4], [28, 26], [12, 66], [-12, 66], [-28, 26], [-54, -4]]) c.lineTo(x, y); c.fill(); cut(c, () => { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 36, -14); c.lineTo(s * 12, 0); c.lineTo(s * 32, 4); c.fill(); } c.beginPath(); c.arc(0, 54, 7, 0, 7); c.fill(); }); },
    HOARD: c => { c.beginPath(); c.arc(28, -34, 24, 0, 7); c.fill(); c.beginPath(); c.moveTo(48, -44); c.lineTo(80, -28); c.lineTo(46, -22); c.fill(); c.beginPath(); c.moveTo(44, -20); c.quadraticCurveTo(38, 44, -20, 40); c.lineTo(-76, 62); c.lineTo(-38, 4); c.quadraticCurveTo(-6, -30, 16, -46); c.fill(); c.lineWidth = 7; for (const x of [-4, 14]) { c.beginPath(); c.moveTo(x, 34); c.lineTo(x, 66); c.stroke(); } cut(c, () => { c.beginPath(); c.arc(32, -38, 6, 0, 7); c.fill(); }); },
    LEECH: c => { c.beginPath(); c.ellipse(-32, -14, 33, 21, 0.5, 0, 7); c.fill(); c.beginPath(); c.ellipse(32, -14, 33, 21, -0.5, 0, 7); c.fill(); c.beginPath(); c.arc(0, -4, 15, 0, 7); c.fill(); c.beginPath(); for (const [x, y] of [[-8, 4], [-44, 66], [-22, 58], [-14, 74], [0, 18], [14, 74], [22, 58], [44, 66], [8, 4]]) c.lineTo(x, y); c.fill(); }
};
function cut(c, f) { c.save(); c.globalCompositeOperation = 'destination-out'; f(); c.restore(); }
function drawCharms(cell, rays) {
    const icon = (c, tone, f, y = 182, s = 1) => { const k = document.createElement('canvas'); k.width = k.height = 240; const d = k.getContext('2d'); d.translate(120, 120); d.scale(s, s); d.fillStyle = d.strokeStyle = tone; d.lineWidth = 8; d.lineJoin = d.lineCap = 'round'; f(d); c.drawImage(k, 30, y - 120); };
    const frame = (c, dark, rim, name) => {
        c.fillStyle = rim; c.fillRect(0, 0, 300, 417); c.fillStyle = dark; c.beginPath(); c.roundRect(9, 9, 300 - 18, 417 - 18, 14); c.fill(); c.strokeStyle = rim; c.lineWidth = 2; c.beginPath(); c.roundRect(18, 18, 300 - 36, 417 - 36, 9); c.stroke();
        c.fillStyle = rim; c.textAlign = 'center'; let z = 50; do c.font = --z + 'px House, Georgia'; while (c.measureText(name).width > 244); c.fillText(name, 150, 362);
    };
    H.CHARMS.forEach((k, i) => cell(CHARM + i, () => { const c = drawCharms.on, dear = k.cost > 50, tone = dear ? '#c58bff' : k.cost > 30 ? '#ffce54' : '#e3ddcf'; frame(c, '#17121f', tone, k.name); c.save(); c.beginPath(); c.arc(150, 182, 104, 0, 7); c.fillStyle = dear ? '#3b1f5c' : k.cost > 30 ? '#4a2a14' : '#2c3440'; c.fill(); c.clip(); rays(150, 182, 16, '#ffffff10'); c.restore(); c.strokeStyle = tone; c.lineWidth = 7; c.beginPath(); c.arc(150, 182, 104, 0, 7); c.stroke(); icon(c, tone, CHARM_ART[k.id]); }));
    cell(HEART, () => { const c = drawCharms.on; frame(c, '#4d0f1c', '#ffb3b3', 'A heart'); icon(c, '#ff5d5d', d => { d.beginPath(); d.moveTo(0, 74); d.bezierCurveTo(-110, 0, -70, -84, 0, -32); d.bezierCurveTo(70, -84, 110, 0, 0, 74); d.fill(); }, 180, 1.25); });
    cell(PURSE, () => { const c = drawCharms.on; frame(c, '#0f3a2c', '#ffce54', 'Chips'); for (const [x, y, t] of [[96, 236, '#2f6fd6'], [96, 214, '#d8273a'], [96, 192, '#2f6fd6'], [204, 236, '#d8273a'], [204, 214, '#2b2b34'], [150, 256, '#2b2b34'], [150, 234, '#d8273a'], [150, 212, '#2f6fd6'], [150, 190, '#d8273a'], [150, 168, '#e0a02c']]) { c.fillStyle = '#0008'; c.beginPath(); c.ellipse(x, y + 16, 54, 24, 0, 0, 7); c.fill(); c.fillStyle = t; c.beginPath(); c.ellipse(x, y + 8, 54, 24, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(x, y, 54, 24, 0, 0, 7); c.fill(); c.save(); c.translate(x, y); c.scale(1, 24 / 54); c.strokeStyle = '#fff3d6'; c.lineWidth = 12; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(0, 0, 46, i * 1.047, i * 1.047 + 0.4); c.stroke(); } c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 27, 0, 7); c.stroke(); c.restore(); } });
}
