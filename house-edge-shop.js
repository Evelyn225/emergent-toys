'use strict';
// House Edge: the store between waves, the charms you have bought, and the view of your deck. Shares its names with house-edge.html.
let cutting = false, shelfBot = 140, picked = -1, soldAt = {}, flying = [], charmGlow = {}, deckBack = null, deckPage = 0, camp = false, campBot = 200, chosen = null, landing = null;
const GOODS = { heart: ['A heart', 'One heart back.'], chips: ['Chips', 'For the store.'] };
const charmOf = id => H.CHARMS.find(c => c.id === id), charmCell = id => CHARM + H.CHARMS.findIndex(c => c.id === id);
const fullName = c => (c.finish ? H.FINISHES[c.finish].name + ' ' : '') + title(H.KINDS[c.kind].name), fullDoes = c => H.KINDS[c.kind].does + (c.finish ? ' ' + H.finishDoes(c.kind, c.finish) : '');
const nameOf = it => it.what === 'charm' ? charmOf(it.id).name : it.what === 'card' ? fullName(it.card) : it.what === 'chips' ? it.n + ' chips' : it.what === 'pack' ? packOf(it.id).name : GOODS[it.what][0], doesOf = it => it.what === 'charm' ? charmOf(it.id).does : it.what === 'card' ? fullDoes(it.card) : it.what === 'pack' ? packDoes(it.id) : GOODS[it.what][1];
const full = it => it.what === 'charm' && g.charms.length >= g.slots;

// Real buttons laid over what is drawn, so taps, keys and screen readers all work.
function layButtons(list) {
    $('pockets').replaceChildren(...list.map(([x, y, h, label, act, off]) => { const b = document.createElement('button'); b.style.cssText = 'left:' + (x - h * 0.36) + 'px;top:' + (y - h / 2) + 'px;width:' + h * 0.72 + 'px;height:' + h + 'px'; b.setAttribute('aria-label', label); b.disabled = !!off; b.addEventListener('click', () => { wake(); act(); }); return b; }));
}
function shelfAt(i) {
    const n = g.picking() ? 3 : 6, low = HH < 480, wide = W > HH * 1.05, cols = wide ? n : 3, rows = n / cols, top = low ? n === 6 ? 100 : 66 : n === 6 && !wide ? 178 : 158, bot = shelfBot + (n === 3 && low ? 40 : 10), cw = Math.min(W - (low ? 100 : 16), n === 3 ? 780 : 1080) / cols, rh = Math.min((HH - top - bot) / rows, 330), h = Math.min(rh * (n === 3 ? 0.84 : 0.8), n === 3 ? 330 : rh - 34, cw * 0.92 / 0.72);
    return [W / 2 + (i % cols - (cols - 1) / 2) * cw, top + (HH - top - bot - rh * rows) / 2 + (Math.floor(i / cols) + (n === 3 ? 0.5 : 0.45)) * rh, h];
}
// Between waves: first a free pick of three, then the store if it is open, then on.
const storeText = () => { const n = g.storeIn(); return n === 0 ? 'The store opens next.' : n === 1 ? 'The store opens after the next wave.' : 'The store opens in ' + n + ' waves.'; };
function shop(note) {
    if (!g.shelf.length) return breather(note);
    mode = 'shop'; camp = false; landing = chosen = null; pour = []; held = null; shown = []; pack = null; combo = 0; picked = -1; hover = [-999, -999]; $('stage').setAttribute('aria-label', 'The store');
    const pick = g.picking(); if (pick) soldAt = { 0: { in: 0.25 }, 1: { in: 0.33 }, 2: { in: 0.41 } };
    say(pick ? 'Wave ' + g.wave + ' cleared' : 'The store', typeof note === 'string' ? note : pick ? 'Pick one to keep. It is free.' : 'Tap something to see what it does.'); fitShop();
}
const keepRun = () => store(() => localStorage.setItem(RUN, g.save())), dropRun = () => store(() => localStorage.removeItem(RUN));
function fitShop() { shopButtons(); if (picked < 0) shelfBot = $('do').offsetHeight + (HH < 480 ? 8 : 18) + (g.picking() && HH >= 480 ? 70 : 0); layShop(); }
function shopButtons() {
    const it = g.shelf[picked], list = [], more = [...(g.charms.length ? [['Charms ' + g.charms.length + '/' + g.slots, openCharms]] : []), ['Deck ' + g.deck.length + (g.merges() ? ', merge' : ''), openDeck, g.merges() ? 'price' : false]];
    if (g.picking()) { buttons(...(it ? [[full(it) ? 'No room for it' : 'Take it', () => purchase(picked), 'big', !g.canBuy(it)]] : []), ['Take none', () => { g.pass(); shop(); }], ...more); keepRun(); return; }
    if (it && !it.sold) list.push([it.what === 'heart' && g.hearts >= g.most ? 'Hearts are full' : full(it) ? 'No room for it' : 'Buy for ' + g.cost(it) + '{c}', () => purchase(picked), g.canBuy(it) ? 'big' : true, !g.canBuy(it)]);
    if (g.shelf.length && !(it && !it.sold)) list.push([g.deck.length <= H.MIN_DECK ? 'Deck too small to cut' : 'Remove a card, ' + g.cutCost() + '{c}', () => openDeck(true), 'price', !g.canCut()]);
    if (g.shelf.length) list.push(['New stock, ' + (g.rerollCost() ? g.rerollCost() + '{c}' : 'free'), restock, 'price', g.chips < g.rerollCost()]);
    if (it && !it.sold) { list.push(['Leave the store', () => breather(), !g.canBuy(it) ? 'big' : false]); buttons(...list); keepRun(); return; }
    list.push(...more, ['Leave the store', () => breather(), 'big']);
    buttons(...list); keepRun();
}
function layShop() { layButtons(g.shelf.map((it, i) => [...shelfAt(i), nameOf(it) + (it.sold ? ', sold' : it.free ? ', free' : ', ' + g.cost(it) + ' chips'), () => picked === i ? purchase(i) : pick(i), it.sold])); }
function pick(i) { const it = g.shelf[i]; if (!it || it.sold) return; picked = i; hiss(1500, 3000, 0.06, 0.4); buzz(6); say(nameOf(it), full(it) ? doesOf(it) + ' You can only carry ' + g.slots + '. Sell one first.' : doesOf(it)); if (it.what === 'card') pairLine(it.card); shopButtons(); }
function restock() { if (!g.reroll()) return; picked = -1; hiss(900, 3200, 0.2, 0.6); buzz(12); for (let i = 0; i < 6; i++) soldAt[i] = { in: 0.06 * i + 0.25 }; say('New stock', 'Tap one to see what it does.'); fitShop(); }
function purchase(i) {
    const it = g.shelf[i]; if (!g.canBuy(it)) { tone(170, 120, 0.14, 0.3, 'square'); say(nameOf(it), it.what === 'heart' && g.hearts >= g.most ? 'Your hearts are full.' : full(it) ? 'You can only carry ' + g.slots + ' charms. Sell one first.' : 'That costs ' + g.cost(it) + ' chips. You have ' + g.chips + '.'); return; }
    const [x, y, h] = shelfAt(i), got = g.take(it); if (!got) return; keepRun();
    if (it.free) return took(it, got, x, y, h);
    clay(5); buzz([15, 25, 30]); screenBurst(x, y, 26, '#ffce54', 360);
    if (it.what === 'pack') return showPack(got, it.id);
    if (it.what === 'charm') flying.push({ cell: charmCell(it.id), id: it.id, x, y, h, t: 0 }); else if (it.what === 'heart') happen({ what: 'heal' }); else { keep(b => H.collect(b, got)); flying.push({ cell: it.card.kind, finish: it.card.finish, x, y, h, t: 0 }); }
    picked = -1; say(nameOf(it), it.what === 'charm' ? 'Yours for the rest of the run.' : it.what === 'card' ? 'It is in your deck.' : 'You have ' + g.hearts + ' hearts.'); layShop(); shopButtons();
}
function took(it, got, x, y, h) {
    [0, 5, 9].forEach((n, i) => tone(620 * 2 ** (n / 12), 622 * 2 ** (n / 12), 0.18, 0.14, 'triangle', i * 0.06)); hiss(1200, 4200, 0.12, 0.5); buzz([15, 25, 30]); screenBurst(x, y, 24, '#ffce54', 340);
    if (it.what === 'charm') flying.push({ cell: charmCell(it.id), id: it.id, x, y, h, t: 0 }); else if (it.what === 'card') { keep(b => H.collect(b, got)); flying.push({ cell: it.card.kind, finish: it.card.finish, x, y, h, t: 0 }); } else { flying.push({ cell: it.what === 'heart' ? HEART : PURSE, x, y, h, t: 0 }); if (it.what === 'heart') happen({ what: 'heal' }); }
    if (g.shelf.length) { for (let i = 0; i < 6; i++) soldAt[i] = { in: 0.3 + i * 0.07 }; return shop('You took ' + nameOf(it) + '. Now spend some chips.'); }
    if (it.what === 'card') { flying = []; landing = { card: it.card, x, y, h, t: 0 }; } breather();
}
function shopCards(put, dt, k) {
    g.shelf.forEach((it, i) => {
        if (it.sold) return; const [x, y, h] = shelfAt(i), late = soldAt[i], dx = (hover[0] - x) / h, dy = (hover[1] - y) / h, near = Math.abs(dx) < 0.4 && Math.abs(dy) < 0.52, on = picked === i, sway = calm.matches ? 0 : Math.sin(now * 1.3 + i * 1.1) * 0.12;
        it.lift = mix(it.lift ?? 0, on ? 1 : near ? 0.4 : 0, k); let turn = 0; if (late) { late.in -= dt; turn = clamp(late.in / 0.25, 0, 1) * Math.PI; if (late.in <= 0) delete soldAt[i]; }
        put(x, y - it.lift * h * 0.05, it.lift * Math.min(90, W * 0.045), { q: qm(qy(near ? dx * 1.1 : sway + turn), qx(near ? dy * 0.8 : sway * 0.4)), h, cell: it.what === 'charm' ? charmCell(it.id) : it.what === 'pack' ? PACK_CELL[it.id] : it.what === 'heart' ? HEART : it.what === 'chips' ? PURSE : it.card.kind, finish: it.what === 'pack' ? 1 : it.what === 'card' ? it.card.finish : 0, glow: g.canBuy(it) ? 0 : -0.17 });
    });
    flyBy(put, dt);
}
function flyBy(put, dt) {
    for (const f of flying) { f.t += dt; const a = clamp(f.t / 0.55, 0, 1), e = a * a * (3 - 2 * a), [tx, ty] = f.id ? charmSpot(g.charms.indexOf(f.id)) : [W / 2, HH + 40]; put(mix(f.x, tx, e), mix(f.y, ty, e) - Math.sin(a * Math.PI) * 60, 80, { q: qy(a * Math.PI * 4), h: mix(f.h, 34, e), cell: f.cell, finish: f.finish }); if (a >= 1 && f.id) { charmGlow[f.id] = 1; tone(1050, 2100, 0.2, 0.15, 'triangle'); } }
    flying = flying.filter(f => f.t < 0.55);
}
function shopOver() {
    g.shelf.forEach((it, i) => { if (it.what !== 'card' || it.sold || soldAt[i] || picked === i) return; const have = new Set(g.deck.map(c => c.kind)); if (it.card.finish < 4 && g.alike(it.card).length > 1) { const [x, y, h] = shelfAt(i); tag('Makes three', x + h * 0.14, y - h * 0.56, clamp(h * 0.1, 12, 22), '#b6ff9d'); } else if (H.partners(it.card.kind).some(k => have.has(k))) { const [x, y, h] = shelfAt(i); tag('Combo', x + h * 0.2, y - h * 0.56, clamp(h * 0.1, 12, 22), '#7dfcff'); } });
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
    const n = g.storeIn(); if (!g.picking() && (g.shelf.length || !$('do').children.length)) return; const total = H.STORE, r = 9, low = HH < 480, y = g.picking() ? low ? HH - shelfBot - 20 : shelfAt(0)[1] - shelfAt(0)[2] / 2 - 34 : HH * 0.38, big = g.picking() ? 1 : low ? 1.2 : 1.6, text = storeText(); o2.save(); o2.translate(W / 2, y); o2.scale(big, big); o2.globalAlpha = 1; o2.textAlign = 'left'; o2.font = (W < 350 ? 16 : 18) + 'px House, Georgia'; const w = o2.measureText(text).width, room = Math.min(1, (W / big - 24) / (w + total * 24 + 8)); o2.scale(room, room); let x = -(w + total * 24 + 8) / 2;
    for (let i = 0; i < total; i++) { const on = i < total - n; if (on) coin(x + r, 0, r); else { o2.strokeStyle = '#fff3d666'; o2.lineWidth = 1.5; o2.beginPath(); o2.arc(x + r, 0, r - 1, 0, 7); o2.stroke(); } x += 24; } o2.lineWidth = 4; o2.strokeStyle = '#06120e'; o2.strokeText(text, x + 6, 6); o2.fillStyle = '#ffce54'; o2.fillText(text, x + 6, 6); o2.restore();
}
function coin(x, y, r, bright = true) { o2.fillStyle = bright ? '#d8273a' : '#6b4a48'; o2.beginPath(); o2.arc(x, y, r, 0, 7); o2.fill(); o2.strokeStyle = '#fff3d6'; o2.lineWidth = r * 0.34; o2.setLineDash([r * 0.62, r * 0.43]); o2.beginPath(); o2.arc(x, y, r * 0.82, 0, 7); o2.stroke(); o2.setLineDash([]); o2.beginPath(); o2.lineWidth = Math.max(1, r * 0.12); o2.arc(x, y, r * 0.46, 0, 7); o2.stroke(); }

// ---------- the charms you own, small, under the hearts
const charmSpot = i => { const per = Math.max(6, Math.floor((Math.min(W, 520) - 90) / 34)); return HH < 480 ? [28 + Math.floor(i / 7) * 34, 78 + i % 7 * 34] : [28 + i % per * 34, 76 + Math.floor(i / per) * 34]; };
function charmRow(dt) {
    if (mode !== 'fight' && mode !== 'shop') return; if (mode === 'shop' && HH >= 480 && W < 700) return;
    g.charms.forEach((id, i) => {
        if (flying.some(f => f.id === id)) return; const [x, y] = charmSpot(i), a = charmGlow[id] = Math.max(0, (charmGlow[id] || 0) - dt * 2.4), s = 32 * (1 + a * 0.6), c = charmCell(id);
        const off = id === 'FEATHER' && g.deck.length > 10 || id === 'HOARD' && g.deck.length < 20 || id === 'INSURE' && g.saved && mode === 'fight' || id === 'ALLIN' && g.hearts > 1 && mode === 'fight' || id === 'LONER' && !g.alone && mode === 'fight';
        o2.globalAlpha = off ? 0.35 : 1; if (a > 0) { o2.shadowColor = '#ffce54'; o2.shadowBlur = 22 * a; } o2.save(); o2.beginPath(); o2.arc(x, y, s * 0.49, 0, 7); if (a > 0) o2.fill(); o2.shadowBlur = 0; o2.clip(); o2.drawImage(artSheet, c % COLS * CW + 20, Math.floor(c / COLS) * CH + 64, 360, 360, x - s / 2, y - s / 2, s, s); o2.restore(); o2.shadowBlur = 0;
    }); o2.globalAlpha = 1;
}

// ---------- your deck: to look at, or to cut one out of
// Every card on its own, with the different versions of one kind side by side.
const deckRows = () => [...g.deck].sort((a, b) => a.kind - b.kind || b.finish - a.finish).map(card => ({ card }));
function deckGrid(n) {
    const low = HH < 480, top = low ? camp ? 78 : 66 : camp ? W < 350 ? 178 : 166 : cutting ? 130 : 160, bot = camp ? campBot : low ? cutting ? 60 : 112 : cutting ? 84 : W < 700 ? 238 : 150, w = Math.min(W - 16, 1100), room = HH - top - bot; let best = null;
    for (let cols = 3; cols <= 14; cols++) { const cw = w / cols; if (cw < 52) break; let h = Math.min(cw * 0.9 / 0.72, 230); const rows = Math.max(1, Math.floor(room / (h * 1.16) + 0.25)); h = Math.min(h, room / rows / 1.16); if (!best || cols * rows > best.cols * best.rows && best.cols * best.rows < n) best = { cols, rows, h, cw, top, room }; }
    return best;
}
function deckSpots() { const all = deckRows(), G = deckGrid(all.length), per = G.cols * G.rows, pages = Math.ceil(all.length / per); deckPage = Math.min(deckPage, pages - 1); const some = all.slice(deckPage * per, deckPage * per + per), rows = Math.ceil(some.length / G.cols); return { pages, list: some.map((d, i) => ({ ...d, x: W / 2 + (i % G.cols - (Math.min(G.cols, some.length - Math.floor(i / G.cols) * G.cols) - 1) / 2) * G.cw, y: G.top + (G.room - rows * G.h * 1.16) / 2 + (Math.floor(i / G.cols) + 0.5) * G.h * 1.16, h: G.h })) }; }
// A free charm before the first wave.
function openGift() { mode = 'deck'; deckBack = 'charms'; hover = [-999, -999]; say('A gift from the house', 'Choose one to start with.'); layCharms(); buttons(); }
// The last stop before a wave: the whole deck laid out to merge and upgrade, the side bet, and the button that starts it.
function breather(note) {
    mode = 'deck'; camp = true; cutting = false; deckBack = chosen = null; shown = []; pour = []; held = null; pack = null; combo = 0; picked = -1; hover = [-999, -999]; keepRun(); $('stage').setAttribute('aria-label', 'Your deck');
    const n = g.wave + 1, boss = H.bossOf(n); say('Wave ' + n + ' is next', typeof note === 'string' ? note : g.heads(n) + ' dice' + (boss ? ', and ' + boss[1] : '') + '. ' + (boss ? '' : H.NEWS[n] || ''));
    const p = document.createElement('p'); p.className = 'pairs'; p.textContent = g.merges() ? 'Three the same can be merged. Tap them.' : 'Tap a card to upgrade it.'; $('say').append(p); layDeck();
}
const home = note => camp ? breather(note) : shop(note);
function openDeck(toCut) { mode = 'deck'; camp = false; chosen = null; cutting = toCut === true; deckPage = 0; deckBack = null; hover = [-999, -999]; if (cutting) say('Remove a card', 'It costs ' + g.cutCost() + ' chips, and more each time.'); else say('Your deck', g.deck.length + ' cards. ' + (g.merges() ? 'Three the same can be merged into a shinier one.' : 'Tap one to change it.')); layDeck(); }
function layDeck() {
    if (deckBack === 'charms') return layCharms(); if (camp) { const more = Math.ceil(deckRows().length / (deckGrid(deckRows().length).cols * deckGrid(deckRows().length).rows)) > 1; campButtons(more); campBot = Math.max($('do').offsetHeight + (HH < 480 ? 12 : 30), HH >= 480 && W < 700 ? 238 : 0); if (landing && !landing.t) { const all = deckRows(), G = deckGrid(all.length); deckPage = Math.max(0, Math.floor(all.findIndex(d => d.card === landing.card) / (G.cols * G.rows))); } } const { pages, list } = deckSpots();
    layButtons(list.map(d => [d.x, d.y, d.h, fullName(d.card) + (g.canMerge(d.card) ? ', can be merged' : ''), () => work(d)]));
    if (camp) campButtons(pages > 1); else buttons(...(pages > 1 ? [moreCards] : []), ['Back', () => shop(), true]);
}
const moreCards = ['More cards', () => { deckPage++; const n = deckRows().length, G = deckGrid(n); deckPage %= Math.ceil(n / (G.cols * G.rows)); layDeck(); }];
function campButtons(more) { buttons(...(more ? [moreCards] : []), ...(g.charms.length ? [['Charms ' + g.charms.length + '/' + g.slots, openCharms]] : []), ...(g.shelf.length ? [['Back to the store', () => shop()]] : []), ['Next wave', fight, 'big']); $('do').prepend(betPanel()); }
// One card out of the deck, and what can be done with it.
function work(d) {
    const c = d.card, next = H.FINISHES[c.finish + 1]; chosen = c; describe(c); hiss(1500, 3000, 0.06, 0.4);
    if (cutting) return buttons(['Remove it for ' + g.cutCost() + '{c}', () => snip(d), true, !g.canCut()], ['Back', () => shop()]);
    const three = g.canMerge(c); buttons(...(three ? [['Merge three into one ' + next.name.toLowerCase(), () => fuse(d), true]] : []), ...(next ? [['Upgrade to ' + next.name.toLowerCase() + ', ' + g.polishCost(c) + '{c}', () => shine(d), three ? 'price' : true, !g.canPolish(c)]] : []), [g.deck.length <= H.MIN_DECK ? 'Deck too small to cut' : 'Remove it for ' + g.cutCost() + '{c}', () => snip(d), false, !g.canCut()], ['Back', () => home()]);
    if (next) { const p = document.createElement('p'); p.className = 'next'; p.textContent = H.upgradeDoes(c); $('do').prepend(p); }
}
function snip(d) { if (!g.cut(d.card)) return; const again = cutting; keepRun(); hiss(5200, 2400, 0.09, 0.9, 2); hiss(3600, 1500, 0.14, 0.7, 2); buzz([20, 30, 20]); screenBurst(d.x, d.y, 30, COLOR[d.card.kind], 340); if (camp) breather(); else openDeck(again); say('Removed', fullName(d.card) + ' is gone. ' + g.deck.length + ' cards left.' + (g.canCut() ? ' The next costs ' + g.cutCost() + '.' : '')); }
function shine(d) {
    if (!g.polish(d.card)) return; keepRun(); const n = d.card.finish; keep(b => H.collect(b, [d.card])); [0, 4, 7, 11, 14].slice(0, n + 1).forEach((x, i) => tone(660 * 2 ** (x / 12), 662 * 2 ** (x / 12), 0.35, 0.13, 'triangle', i * 0.07)); buzz(20 * n); screenBurst(d.x, d.y, 24 + n * 14, n === 3 ? '#ffce54' : SHINE[n], 400); layDeck();
    const now2 = deckSpots().list.find(x => x.card === d.card); if (now2) work({ ...now2, card: d.card }); say(fullName(d.card), H.finishDoes(d.card.kind, n));
}
// The charms you carry, to read or to sell.
function openCharms() { mode = 'deck'; deckBack = 'charms'; hover = [-999, -999]; say('Your charms', 'You can carry ' + g.slots + '. Tap one to read it or sell it.'); layCharms(); }
const charmSpots = () => { const ids = g.gift || g.charms, n = ids.length, cols = W > HH * 1.05 ? n : Math.min(3, n), rows = Math.ceil(n / cols), low = HH < 480, top = low ? 66 : 150, room = HH - top - (low ? 64 : 100), h = Math.min(room / rows * 0.86, Math.min(W - 16, 1080) / Math.max(3, cols) * 0.88 / 0.72, 270); return ids.map((id, i) => { const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols); return { id, x: W / 2 + (i % cols - (inRow - 1) / 2) * h * 0.82, y: top + room / 2 + (r - (rows - 1) / 2) * h * 1.12, h }; }); };
function layCharms() {
    layButtons(charmSpots().map(d => [d.x, d.y, d.h, charmOf(d.id).name, () => { say(charmOf(d.id).name, charmOf(d.id).does); hiss(1500, 3000, 0.06, 0.4); if (g.gift) return buttons(['Take it', () => { g.choose(d.id); [0, 7, 12].forEach((n, i) => tone(660 * 2 ** (n / 12), 662 * 2 ** (n / 12), 0.3, 0.13, 'triangle', i * 0.07)); screenBurst(d.x, d.y, 30, '#ffce54', 380); charmGlow[d.id] = 1; onward(); }, true]); buttons(['Sell, ' + g.worthOf(d.id) + ' chips', () => { if (!g.sell(d.id)) return; clay(4); screenBurst(d.x, d.y, 20, '#ffce54', 300); home('Sold. You have ' + g.chips + ' chips.'); }], ['Back', () => home(), true]); }]));
    if (!g.gift) buttons(['Back', () => home(), true]);
}
function deckCards(put, dt) { if (melt) return meltCards(put, dt); if (deckBack === 'charms') { charmSpots().forEach((d, i) => { const dx = (hover[0] - d.x) / d.h, dy = (hover[1] - d.y) / d.h, near = Math.abs(dx) < 0.38 && Math.abs(dy) < 0.52, sway = calm.matches ? 0 : Math.sin(now * 1.2 + i) * 0.12; put(d.x, d.y, near ? 26 : 0, { q: qm(qy(near ? dx : sway), qx(near ? dy * 0.8 : 0)), h: d.h, cell: charmCell(d.id) }); }); return; } if (camp) flyBy(put, dt); if (landing && (landing.t += dt / 0.5) >= 1) { const at = deckSpots().list.find(d => d.card === landing.card); landing = null; if (at) { clay(1, 0.8); thunk(0.5); buzz(18); screenBurst(at.x, at.y, 16, COLOR[at.card.kind], 260); } }
    for (const [i, d] of deckSpots().list.entries()) { const on = chosen === d.card; if (landing && landing.card === d.card) { const a = clamp(landing.t, 0, 1), e = a * a * (3 - 2 * a); put(mix(landing.x, d.x, e), mix(landing.y, d.y, e) - Math.sin(a * Math.PI) * 40, 80, { q: qy(e * Math.PI * 2), h: mix(landing.h, d.h, e), cell: d.card.kind, finish: d.card.finish }); continue; } const dx = (hover[0] - d.x) / d.h, dy = (hover[1] - d.y) / d.h, near = Math.abs(dx) < 0.38 && Math.abs(dy) < 0.52, sway = calm.matches ? 0 : Math.sin(now * 1.2 + i * 0.7) * 0.1; put(d.x, d.y - (on ? d.h * 0.05 : 0), on ? 34 : near ? 26 : 0, { q: qm(qy(near ? dx : sway), qx(near ? dy * 0.8 : sway * 0.4)), h: d.h * (on ? 1.08 : 1), cell: d.card.kind, finish: d.card.finish, glow: chosen && !on ? -0.3 : 0 }); } }
// What each card is and what can be done with it, on the card itself: its finish at the top, green to merge, gold to upgrade.
function deckOver() {
    if (deckBack === 'charms' || melt) return;
    for (const d of deckSpots().list) {
        const c = d.card; if (landing && landing.card === c) continue; const on = !chosen || chosen === c, z = clamp(d.h * 0.115, 13, 20), y = d.y + d.h * 0.5 - z * 0.2; if (c.finish && on) tag(H.FINISHES[c.finish].name, d.x + d.h * 0.24, d.y - d.h * 0.5, Math.max(13, d.h * 0.1), SHINE[c.finish]);
        const three = g.canMerge(c), next = H.FINISHES[c.finish + 1]; if (cutting || !on || !three && (!next || !g.canPolish(c))) continue;
        const r = z * 0.42, cost = String(g.polishCost(c)); o2.font = z + 'px House, Georgia'; o2.textAlign = 'left'; o2.globalAlpha = 1; let text = three ? 'Merge 3' : 'Upgrade ' + cost, up = 0; if (!three && o2.measureText(text).width + z + r * 2 + 4 > d.h * 0.74) { text = cost; up = z * 0.85; }
        const tw = o2.measureText(text).width, w = tw + z + up + (three ? 0 : r * 2 + 4), x = d.x - w / 2; o2.fillStyle = '#0008'; o2.beginPath(); o2.roundRect(x, y - z * 0.72 + 3, w, z * 1.5, z * 0.4); o2.fill(); o2.fillStyle = three ? '#b6ff9d' : '#1d130a'; o2.beginPath(); o2.roundRect(x, y - z * 0.72, w, z * 1.5, z * 0.4); o2.fill(); o2.strokeStyle = three ? '#eaffdf' : '#ffce54'; o2.lineWidth = 1.5; o2.stroke();
        o2.fillStyle = three ? '#12300a' : '#ffce54'; if (up) { const ax = x + z * 0.5 + up * 0.38, k = z * 0.36; o2.beginPath(); o2.moveTo(ax, y - k); o2.lineTo(ax + k, y + k * 0.15); o2.lineTo(ax + k * 0.4, y + k * 0.15); o2.lineTo(ax + k * 0.4, y + k * 1.1); o2.lineTo(ax - k * 0.4, y + k * 1.1); o2.lineTo(ax - k * 0.4, y + k * 0.15); o2.lineTo(ax - k, y + k * 0.15); o2.fill(); }
        o2.fillText(text, x + z * 0.5 + up, y + z * 0.36); if (!three) coin(x + z * 0.5 + up + tw + 4 + r, y + z * 0.03, r);
    } o2.globalAlpha = 1;
}
