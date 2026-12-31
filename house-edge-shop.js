'use strict';
// House Edge: the store between waves, the charms you have bought, and the view of your deck. Shares its names with house-edge.html.
let cutting = false, shelfBot = 140, picked = -1, soldAt = {}, flying = [], charmGlow = {}, deckBack = null, deckPage = 0, camp = false, campBot = 200, chosen = null, landing = null;
const GOODS = { heart: ['A heart', 'Heals one heart.'], chips: ['Chips', 'Spend them in the store.'] };
const charmOf = id => H.CHARMS.find(c => c.id === id), charmCell = id => CHARM + H.CHARMS.findIndex(c => c.id === id);
const fullName = c => (c.finish ? H.FINISHES[c.finish].name + ' ' : '') + title(H.KINDS[c.kind].name), fullDoes = c => H.KINDS[c.kind].does + (c.finish ? ' ' + H.finishDoes(c.kind, c.finish) + H.keeps(c) : '');
// What a charm that grows is giving right now.
const growth = id => { const n = !g || !g.own(id) ? 0 : id === 'WALLET' ? g.purse() : id === 'ALBUM' ? Math.floor(g.variety() / 5) : id === 'SHAKER' ? g.shaken() : id === 'CROWN' ? g.crowns : 0; return n ? ' Now +' + n + '.' : ''; };
const nameOf = it => it.what === 'charm' ? charmOf(it.id).name : it.what === 'card' ? fullName(it.card) : it.what === 'chips' ? it.n + ' chips' : it.what === 'pack' ? packOf(it.id).name : GOODS[it.what][0], doesOf = it => it.what === 'charm' ? charmOf(it.id).does : it.what === 'card' ? fullDoes(it.card) : it.what === 'pack' ? packDoes(it.id) : GOODS[it.what][1];
// What it costs to throw a card out. The first one after buying a card or a pack is free.
const cutFor = lead => g.cutCost() ? lead + g.cutCost() + '{c}' : '', freeCut = () => !g.cutCost() && g.deck.length > H.MIN_DECK;
const full = it => it.what === 'charm' && g.charms.length >= g.slots;

// With a mouse, or the Tab key, the sign says what something does as soon as you are on it, and goes back to what it said when you leave.
// A finger has nothing to point with, so there it takes a tap.
let peeked = null, peeking = false;
function unpeek() { if (!peeked) return; const { was } = peeked; peeked = null; $('say').replaceChildren(...was); }
function peek(id, tell) { if (peeked && peeked.id === id) return; const was = peeked ? peeked.was : [...$('say').childNodes]; peeking = true; tell(); peeking = false; peeked = { id, was }; }
function peeks(b, id, tell) { b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') peek(id, tell); }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) peek(id, tell); }); for (const k of ['pointerleave', 'blur']) b.addEventListener(k, () => { if (peeked && peeked.id === id) unpeek(); }); }
// Real buttons laid over what is drawn, so taps, keys and screen readers all work.
function layButtons(list) {
    unpeek(); $('pockets').replaceChildren(...list.map(([x, y, h, label, act, off, tell]) => { const b = document.createElement('button'); b.style.cssText = 'left:' + (x - h * 0.36) + 'px;top:' + (y - h / 2) + 'px;width:' + h * 0.72 + 'px;height:' + h + 'px'; b.setAttribute('aria-label', label); b.disabled = !!off; b.addEventListener('click', () => { wake(); act(); }); if (tell) peeks(b, label + x, tell); return b; }));
}
function shelfAt(i) {
    const n = g.picking() ? 3 : 6, low = HH < 480, wide = W > HH * 1.05, cols = wide ? n : 3, rows = n / cols, slim = HH >= 480 && W < 700, top = low ? n === 3 ? 100 : 84 : underSign() + (n === 3 ? 36 : slim ? -14 : 4), bot = shelfBot + (slim ? 44 : 10), cw = Math.min(W - (low ? 100 : 16), n === 3 ? 780 : 1080) / cols, rh = Math.min((HH - top - bot) / rows, 330), h = Math.min(rh * (n === 3 ? 0.84 : 0.8), n === 3 ? 330 : rh - 36, cw * 0.92 / 0.72);
    return [W / 2 + (i % cols - (cols - 1) / 2) * cw, top + (HH - top - bot - rh * rows) / 2 + (Math.floor(i / cols) + (n === 3 ? 0.5 : 0.45)) * rh, h];
}
// Between waves: first a free pick of three, then the store if it is open, then on.
const storeText = () => { const n = g.storeIn(); return n === 0 ? 'The store opens next.' : n === 1 ? 'The store opens in 1 wave.' : 'The store opens in ' + n + ' waves.'; };
function shop(note) {
    if (!g.shelf.length) return breather(note);
    mode = 'shop'; camp = false; landing = chosen = null; pour = []; held = null; shown = []; pack = null; combo = 0; picked = -1; hover = [-999, -999]; $('stage').setAttribute('aria-label', 'The store');
    const pick = g.picking(); if (pick) soldAt = { 0: { in: 0.25 }, 1: { in: 0.33 }, 2: { in: 0.41 } };
    say(pick ? 'Wave ' + g.wave + ' cleared' : 'The store', typeof note === 'string' ? note : pick ? 'Pick one, free.' : quip()); if (!pick) keeper.talk = 0.9; fitShop();
}
const keepRun = () => store(() => localStorage.setItem(RUN, g.save())), dropRun = () => store(() => localStorage.removeItem(RUN));
function fitShop() { shopButtons(); if (picked < 0) shelfBot = $('do').offsetHeight + (HH < 480 ? 8 : 18) + (g.picking() && HH >= 480 ? 70 : 0); layShop(); }
function shopButtons() {
    const it = g.shelf[picked], list = [], more = [...(g.charms.length ? [['Charms ' + g.charms.length + '/' + g.slots, openCharms]] : []), ['See your deck', openDeck, g.merges() ? 'price' : false]];
    if (g.picking()) { buttons(...(it ? [[full(it) ? 'No room for it' : 'Take it', () => purchase(picked), 'big', !g.canBuy(it)]] : []), ['Take none', () => { g.pass(); shop(); }], ...more); keepRun(); return; }
    if (it && !it.sold) list.push([it.what === 'heart' && g.hearts >= g.most ? 'Hearts are full' : full(it) ? 'No room for it' : 'Buy for ' + g.cost(it) + '{c}', () => purchase(picked), g.canBuy(it) ? 'big' : true, !g.canBuy(it)]);
    if (g.shelf.length && !(it && !it.sold)) list.push([g.deck.length <= H.MIN_DECK ? 'Deck too small to cut' : 'Remove a card, ' + (cutFor('') || 'free'), () => openDeck(true), 'price', !g.canCut()]);
    if (g.shelf.length) list.push(['New stock, ' + (g.rerollCost() ? g.rerollCost() + '{c}' : 'free'), restock, 'price', g.chips < g.rerollCost()]);
    if (it && !it.sold) { list.push(['Deselect', () => { picked = -1; say('The store', quip()); fitShop(); }], ...more, ['Leave the store', () => breather(), !g.canBuy(it) ? 'big' : false]); buttons(...list); keepRun(); return; }
    list.push(...more, ['Leave the store', () => breather(), 'big']);
    buttons(...list); keepRun();
}
function layShop() { layButtons(g.shelf.map((it, i) => [...shelfAt(i), nameOf(it) + (it.sold ? ', sold' : it.free ? ', free' : ', ' + g.cost(it) + ' chips'), () => picked === i ? purchase(i) : pick(i), it.sold, it.sold ? null : () => tellOf(it)])); }
function tellOf(it) { say(nameOf(it), full(it) ? doesOf(it) + ' Your charms are full, so sell one first.' : doesOf(it)); if (it.what === 'card') pairLine(it.card); }
function pick(i) { const it = g.shelf[i]; if (!it || it.sold) return; picked = i; hiss(1500, 3000, 0.06, 0.4); buzz(6); tellOf(it); shopButtons(); }
function restock() { if (!g.reroll()) return; picked = -1; hiss(900, 3200, 0.2, 0.6); buzz(12); for (let i = 0; i < 6; i++) soldAt[i] = { in: 0.06 * i + 0.25 }; say('New stock'); fitShop(); }
function purchase(i) {
    const it = g.shelf[i]; if (!g.canBuy(it)) { tone(170, 120, 0.14, 0.3, 'square'); say(nameOf(it), it.what === 'heart' && g.hearts >= g.most ? 'Your hearts are full.' : full(it) ? 'Your charms are full, so sell one first.' : 'That costs ' + g.cost(it) + ' chips. You have ' + g.chips + '.'); return; }
    const [x, y, h] = shelfAt(i), cost = g.cost(it), got = g.take(it); if (!got) return; keepRun();
    if (it.free) return took(it, got, x, y, h);
    pay(cost); clay(5); buzz([15, 25, 30]); screenBurst(x, y, 26, '#ffce54', 360);
    if (it.what === 'pack') return showPack(got, it.id);
    if (it.what === 'charm') flying.push({ cell: charmCell(it.id), id: it.id, x, y, h, t: 0 }); else if (it.what === 'heart') happen({ what: 'heal' }); else { keep(b => H.collect(b, got)); flying.push({ cell: it.card.kind, finish: it.card.finish, x, y, h, t: 0 }); }
    picked = -1; say(nameOf(it), it.what === 'charm' ? 'Added to your charms.' : it.what === 'card' ? 'Added to your deck.' + (freeCut() ? ' You can remove a card for free.' : '') : 'You have ' + g.hearts + ' hearts.'); layShop(); shopButtons();
}
function took(it, got, x, y, h) {
    [0, 5, 9].forEach((n, i) => tone(620 * 2 ** (n / 12), 622 * 2 ** (n / 12), 0.18, 0.14, 'triangle', i * 0.06)); hiss(1200, 4200, 0.12, 0.5); buzz([15, 25, 30]); screenBurst(x, y, 24, '#ffce54', 340);
    if (it.what === 'charm') flying.push({ cell: charmCell(it.id), id: it.id, x, y, h, t: 0 }); else if (it.what === 'card') { keep(b => H.collect(b, got)); flying.push({ cell: it.card.kind, finish: it.card.finish, x, y, h, t: 0 }); } else { flying.push({ cell: it.what === 'heart' ? HEART : PURSE, x, y, h, t: 0 }); if (it.what === 'heart') happen({ what: 'heal' }); }
    if (g.shelf.length) { for (let i = 0; i < 6; i++) soldAt[i] = { in: 0.3 + i * 0.07 }; return shop('You took ' + nameOf(it) + '.'); }
    if (it.what === 'card') { flying = []; landing = { card: it.card, x, y, h, t: 0 }; } breather();
}
function shopCards(put, dt, k) {
    g.shelf.forEach((it, i) => {
        if (it.sold) return; const [x, y, h] = shelfAt(i), late = soldAt[i], dx = (hover[0] - x) / h, dy = (hover[1] - y) / h, near = Math.abs(dx) < 0.4 && Math.abs(dy) < 0.52, on = picked === i, sway = calm.matches ? 0 : Math.sin(now * 1.3 + i * 1.1) * 0.12;
        it.lift = mix(it.lift ?? 0, on ? 1 : near ? 0.4 : 0, k); let turn = 0; if (late) { late.in -= dt; turn = clamp(late.in / 0.25, 0, 1) * Math.PI; if (late.in <= 0) delete soldAt[i]; }
        put(x, y - it.lift * h * 0.05, it.lift * Math.min(90, W * 0.045), { q: qm(qy(near ? dx * 1.1 : sway + turn), qx(near ? dy * 0.8 : sway * 0.4)), h, cell: it.what === 'charm' ? charmCell(it.id) : it.what === 'pack' ? PACK_CELL[it.id] : it.what === 'heart' ? HEART : it.what === 'chips' ? PURSE : it.card.kind, finish: it.what === 'pack' ? 1 : it.what === 'card' ? it.card.finish : 0, glow: (g.canBuy(it) ? 0 : -0.17) + (near ? LIFT9 : 0) });
    });
    flyBy(put, dt);
}
function flyBy(put, dt) {
    for (const f of flying) { f.t += dt; const a = clamp(f.t / 0.55, 0, 1), e = a * a * (3 - 2 * a), [tx, ty] = f.id ? charmSpot(g.charms.indexOf(f.id)) : [W / 2, HH + 40]; put(mix(f.x, tx, e), mix(f.y, ty, e) - Math.sin(a * Math.PI) * 60, 80, { q: qy(a * Math.PI * 4), h: mix(f.h, 34, e), cell: f.cell, finish: f.finish }); if (a >= 1 && f.id) { charmGlow[f.id] = 1; tone(1050, 2100, 0.2, 0.15, 'triangle'); } }
    flying = flying.filter(f => f.t < 0.55);
}
function shopOver(real) {
    if (!g.picking()) keeperOver(real);
    g.shelf.forEach((it, i) => { if (it.what !== 'charm' || it.sold || soldAt[i] || picked === i || !g.goes(it.id)) return; const [x, y, h] = shelfAt(i); tag('Fits', x + h * 0.2, y - h * 0.46, clamp(h * 0.1, 15, 22), 'mint'); });
    g.shelf.forEach((it, i) => { if (it.what !== 'card' || it.sold || soldAt[i] || picked === i) return; const have = new Set(g.deck.map(c => c.kind)); if (it.card.finish < 4 && g.alike(it.card).length > 1) { const [x, y, h] = shelfAt(i); tag('Makes 3', x + h * 0.14, y - h * 0.54, clamp(h * 0.1, 15, 22), 'mint'); } else if (H.partners(it.card.kind).some(k => have.has(k))) { const [x, y, h] = shelfAt(i); tag('Combo', x + h * 0.18, y - h * 0.54, clamp(h * 0.1, 15, 22), 'sky'); } });
    storeTrack(); if (g.picking()) { g.shelf.forEach((it, i) => { if (it.what !== 'chips') return; const [x, y, h] = shelfAt(i), z = h * 0.16; label('+' + it.n, x, y - h * 0.26, Math.max(18, z), 'gold', { chip: 'chip' }); }); return; }
    g.shelf.forEach((it, i) => {
        const [x, y, h] = shelfAt(i), z = clamp(h * 0.12, 18, 24), py = y + h * 0.5 + z * 0.66; o2.globalAlpha = 1;
        if (it.sold) { plank(o2, x - h * 0.34, y - h * 0.47, h * 0.68, h * 0.94, 'well', 1); o2.fillStyle = '#a39c78'; o2.textAlign = 'center'; o2.font = z + 'px House, Georgia'; o2.fillText('Sold', x, y + z * 0.3); return; }
        const plain = it.what === 'heart' && g.hearts >= g.most, can = g.canBuy(it); label(plain ? 'Full' : String(g.cost(it)), x, py, z, can ? 'dark' : 'off', { chip: plain ? '' : can ? 'chip' : 'dull', tone: can ? '#ffce54' : '#b0a894' });
    });
}
// How long until the store opens: a chip for every wave still to go.
function storeTrack() {
    const n = g.storeIn(); if (!g.picking() && (g.shelf.length || !$('do').children.length)) return; const total = H.STORE, r = 9, low = HH < 480, y = g.picking() ? low ? Math.max(74, $('say').getBoundingClientRect().bottom + 17) : Math.max(underSign() - 34, $('say').getBoundingClientRect().bottom + 18) : HH * 0.38, text = storeText(); o2.save(); o2.globalAlpha = 1; o2.font = '18px House, Georgia'; const w = o2.measureText(text).width, wide = w + total * 22 + 6; let x = W / 2 - wide / 2;
    for (let i = 0; i < total; i++) { stamp(i < total - n ? 'chip' : 'dull', x + r, y, 18); x += 22; } o2.textAlign = 'left'; inked(text, x + 6, y + 6, '#ffe08a'); o2.restore();
}

// ---------- the charms you own, small, under the hearts
// In the store on a phone they get a row of their own over the buttons, with the empty places showing.
const charmLine = () => mode === 'shop' && HH >= 480 && W < 700;
const charmSpot = i => { if (charmLine()) return [W / 2 + 46 + (i - (g.slots - 1) / 2) * 38, HH - shelfBot - 12]; const per = Math.max(6, Math.floor((Math.min(W, 520) - 90) / 34)); return HH < 480 ? [26 + Math.floor(i / 7) * 34, 70 + i % 7 * 34] : [26 + i % per * 34, 80 + Math.floor(i / per) * 34]; };
function charmSockets() {
    const full = g.charms.length >= g.slots, line = charmLine(), low = HH < 480; o2.save(); o2.globalAlpha = 1;
    for (let i = g.charms.length; i < g.slots; i++) { const [x, y] = charmSpot(i); o2.beginPath(); o2.arc(x, y, 14, 0, 7); o2.fillStyle = '#0c0604a0'; o2.fill(); o2.setLineDash([5, 4]); o2.lineWidth = 2; o2.strokeStyle = '#b8a888'; o2.stroke(); }
    o2.setLineDash([]); o2.font = '18px House, Georgia'; const [x, y] = charmSpot(line ? 0 : g.slots - 1), text = low ? g.charms.length + '/' + g.slots : 'Charms ' + g.charms.length + '/' + g.slots, tone = full ? '#ffb09a' : '#ffe08a'; o2.textAlign = line ? 'right' : low ? 'center' : 'left'; inked(text, line ? x - 24 : low ? x : x + 24, low ? y + 36 : y + 6, tone); o2.restore();
}
function charmRow(dt) {
    if (mode !== 'fight' && mode !== 'shop') return; if (mode === 'shop') charmSockets();
    g.charms.forEach((id, i) => {
        if (flying.some(f => f.id === id)) return; const [x, y] = charmSpot(i), a = charmGlow[id] = Math.max(0, (charmGlow[id] || 0) - dt * 2.4), s = 32 * (1 + a * 0.6), c = charmCell(id);
        const off = id === 'FEATHER' && g.deck.length > 10 || id === 'HOARD' && g.deck.length < 15 || id === 'WALLET' && !g.purse() || id === 'ALBUM' && g.variety() < 5 || id === 'SHAKER' && !g.shaken() || id === 'INSURE' && g.saved && mode === 'fight' || id === 'ALLIN' && g.hearts > 1 && mode === 'fight' || id === 'LONER' && !g.alone && mode === 'fight' || id === 'GLASS' && !g.fresh && mode === 'fight' || id === 'STOP' && g.next >= 6 && mode === 'fight' || id === 'CROWN' && !g.crowns && mode === 'fight';
        o2.globalAlpha = off ? 0.35 : 1; if (a > 0) { o2.shadowColor = '#ffce54'; o2.shadowBlur = 22 * a; } o2.save(); o2.beginPath(); o2.arc(x, y, s * 0.49, 0, 7); if (a > 0) o2.fill(); o2.shadowBlur = 0; o2.clip(); o2.drawImage(artOf(c), 20 * FINE, 64 * FINE, 360 * FINE, 360 * FINE, x - s / 2, y - s / 2, s, s); o2.restore(); o2.shadowBlur = 0;
    }); o2.globalAlpha = 1;
}

// ---------- your deck: to look at, or to cut one out of
// Every card on its own, with the different versions of one kind side by side.
const deckRows = () => [...g.deck].sort((a, b) => a.kind - b.kind || b.finish - a.finish).map(card => ({ card }));
function deckGrid(n) {
    const low = HH < 480, top = low ? 78 : underSign() - (cutting ? 20 : 8), bot = camp ? campBot : low ? cutting ? 60 : 112 : cutting ? 84 : W < 700 ? 238 : 150, w = Math.min(W - 16, 1100), room = HH - top - bot; let best = null;
    for (let cols = 3; cols <= 14; cols++) { const cw = w / cols; if (cw < 52) break; let h = Math.min(cw * 0.9 / 0.72, 230); const rows = Math.max(1, Math.floor(room / (h * 1.16) + 0.32)); h = Math.min(h, room / rows / 1.16); if (!best || cols * rows > best.cols * best.rows && best.cols * best.rows < n) best = { cols, rows, h, cw, top, room }; }
    return best;
}
function deckSpots() { const all = deckRows(), G = deckGrid(all.length), per = G.cols * G.rows, pages = Math.ceil(all.length / per); deckPage = Math.min(deckPage, pages - 1); const some = all.slice(deckPage * per, deckPage * per + per), rows = Math.ceil(some.length / G.cols); return { pages, list: some.map((d, i) => ({ ...d, x: W / 2 + (i % G.cols - (Math.min(G.cols, some.length - Math.floor(i / G.cols) * G.cols) - 1) / 2) * G.cw, y: G.top + (G.room - rows * G.h * 1.16) / 2 + (Math.floor(i / G.cols) + 0.5) * G.h * 1.16, h: G.h })) }; }
// A free charm before the first wave.
function openGift() { mode = 'deck'; deckBack = 'charms'; hover = [-999, -999]; say('House gift', 'Pick one charm to start with.'); layCharms(); buttons(); }
// The last stop before a wave: the whole deck laid out to merge and upgrade, the side bet, and the button that starts it.
function breather(note) {
    mode = 'deck'; camp = true; cutting = false; deckBack = chosen = null; shown = []; pour = []; held = null; pack = null; combo = 0; picked = -1; hover = [-999, -999]; keepRun(); $('stage').setAttribute('aria-label', 'Your deck');
    const n = g.wave + 1, boss = H.bossOf(n, g.tour); say('Wave ' + n + ' is next', typeof note === 'string' ? note : g.heads(n) + ' dice' + (boss ? ', and ' + boss[1] : '') + '. ' + (boss ? '' : H.NEWS[n] || ''));
    const p = document.createElement('p'); p.className = 'pairs'; p.textContent = g.merges() ? 'You can merge three matching cards.' : g.ups ? 'Upgrades cost ' + Math.round(g.ups * H.MONEY.rush * 100) + '% more until the next store.' : 'Pick a card to upgrade it.'; $('say').append(p); layDeck();
}
const home = note => camp ? breather(note) : shop(note);
function openDeck(toCut) { mode = 'deck'; camp = false; chosen = null; cutting = toCut === true; deckPage = 0; deckBack = null; hover = [-999, -999]; if (cutting) say('Remove a card', freeCut() ? 'This one is free, because you bought something.' : 'Costs ' + g.cutCost() + ' chips. The price goes up each time.'); else say('Your deck', g.deck.length + ' cards.' + (g.merges() ? ' You can merge three matching cards.' : '')); layDeck(); }
function layDeck() {
    if (deckBack === 'charms') return layCharms(); if (camp) { const more = Math.ceil(deckRows().length / (deckGrid(deckRows().length).cols * deckGrid(deckRows().length).rows)) > 1; campButtons(more); campBot = Math.max($('do').offsetHeight + (HH < 480 ? 12 : 30), HH >= 480 && W < 700 ? 238 : 0); if (landing && !landing.t) { const all = deckRows(), G = deckGrid(all.length); deckPage = Math.max(0, Math.floor(all.findIndex(d => d.card === landing.card) / (G.cols * G.rows))); } } const { pages, list } = deckSpots();
    layButtons(list.map(d => [d.x, d.y, d.h, fullName(d.card) + (g.canMerge(d.card) ? ', can be merged' : ''), () => work(d), false, () => describe(d.card)]));
    if (camp) campButtons(pages > 1); else buttons(...(pages > 1 ? [moreCards] : []), ['Back', () => shop(), true]);
}
const moreCards = ['More cards', () => { deckPage++; const n = deckRows().length, G = deckGrid(n); deckPage %= Math.ceil(n / (G.cols * G.rows)); layDeck(); }];
function campButtons(more) { buttons(...(more ? [moreCards] : []), ...(g.charms.length ? [['Charms ' + g.charms.length + '/' + g.slots, openCharms]] : []), ...(g.shelf.length ? [['Store', () => shop()]] : []), ['Next wave', fight, 'big']); $('do').prepend(betPanel()); }
// One card out of the deck, and what can be done with it.
function work(d) {
    const c = d.card, next = H.FINISHES[c.finish + 1]; chosen = c; describe(c); hiss(1500, 3000, 0.06, 0.4);
    if (cutting) return buttons(['Remove it' + (cutFor(' for ') || ', free'), () => snip(d), true, !g.canCut()], ['Back', () => shop()]);
    const three = g.canMerge(c); buttons(...(three ? [['Merge three into one ' + next.name.toLowerCase(), () => fuse(d), true]] : []), ...(next ? [['Upgrade to ' + next.name.toLowerCase() + ', ' + g.polishCost(c) + '{c}', () => shine(d), three ? 'price' : true, !g.canPolish(c)]] : []), [g.deck.length <= H.MIN_DECK ? 'Deck too small to cut' : 'Remove it' + (cutFor(' for ') || ', free'), () => snip(d), false, !g.canCut()], ['Back', () => home()]);
    if (next) { const p = document.createElement('p'); p.className = 'next'; p.textContent = H.upgradeDoes(c); $('do').prepend(p); }
}
function snip(d) { if (!g.cut(d.card)) return; const again = cutting; keepRun(); hiss(5200, 2400, 0.09, 0.9, 2); hiss(3600, 1500, 0.14, 0.7, 2); buzz([20, 30, 20]); screenBurst(d.x, d.y, 30, COLOR[d.card.kind], 340); if (camp) breather(); else openDeck(again); say(fullName(d.card) + ' removed', g.deck.length + ' cards left.' + (g.canCut() ? ' The next one ' + (g.cutCost() ? 'costs ' + g.cutCost() : 'is free') + '.' : '')); }
function shine(d) {
    if (!g.polish(d.card)) return; keepRun(); const n = d.card.finish; keep(b => H.collect(b, [d.card])); [0, 4, 7, 11, 14].slice(0, n + 1).forEach((x, i) => tone(660 * 2 ** (x / 12), 662 * 2 ** (x / 12), 0.35, 0.13, 'triangle', i * 0.07)); buzz(20 * n); screenBurst(d.x, d.y, 24 + n * 14, n === 3 ? '#ffce54' : SHINE[n], 400); layDeck();
    const now2 = deckSpots().list.find(x => x.card === d.card); if (now2) work({ ...now2, card: d.card }); say(fullName(d.card), H.finishDoes(d.card.kind, n));
}
// The charms you carry, to read or to sell.
function openCharms() { mode = 'deck'; deckBack = 'charms'; hover = [-999, -999]; say('Your charms', g.charms.length + ' of ' + g.slots + '. Pick one to sell it.'); layCharms(); }
const charmSpots = () => { const ids = g.gift || g.charms, n = ids.length, cols = W > HH * 1.05 ? n : Math.min(3, n), rows = Math.ceil(n / cols), low = HH < 480, top = low ? 74 : underSign(), room = HH - top - (low ? 64 : 100), h = Math.min(room / rows * 0.86, Math.min(W - 16, 1080) / Math.max(3, cols) * 0.88 / 0.72, 270); return ids.map((id, i) => { const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols); return { id, x: W / 2 + (i % cols - (inRow - 1) / 2) * h * 0.82, y: top + room / 2 + (r - (rows - 1) / 2) * h * 1.12, h }; }); };
function layCharms() {
    layButtons(charmSpots().map(d => [d.x, d.y, d.h, charmOf(d.id).name, () => { say(charmOf(d.id).name, charmOf(d.id).does + growth(d.id)); hiss(1500, 3000, 0.06, 0.4); if (g.gift) return buttons(['Take it', () => { g.choose(d.id); [0, 7, 12].forEach((n, i) => tone(660 * 2 ** (n / 12), 662 * 2 ** (n / 12), 0.3, 0.13, 'triangle', i * 0.07)); screenBurst(d.x, d.y, 30, '#ffce54', 380); charmGlow[d.id] = 1; onward(); }, true]); buttons(['Sell for ' + g.worthOf(d.id) + '{c}', () => { if (!g.sell(d.id)) return; clay(4); screenBurst(d.x, d.y, 20, '#ffce54', 300); home('Sold. You have ' + g.chips + ' chips.'); }], ['Back', () => home(), true]); }, false, () => say(charmOf(d.id).name, charmOf(d.id).does + growth(d.id))]));
    if (!g.gift) buttons(['Back', () => home(), true]);
}
function deckCards(put, dt) { if (melt) return meltCards(put, dt); if (deckBack === 'charms') { charmSpots().forEach((d, i) => { const dx = (hover[0] - d.x) / d.h, dy = (hover[1] - d.y) / d.h, near = Math.abs(dx) < 0.38 && Math.abs(dy) < 0.52, sway = calm.matches ? 0 : Math.sin(now * 1.2 + i) * 0.12; put(d.x, d.y, near ? 26 : 0, { q: qm(qy(near ? dx : sway), qx(near ? dy * 0.8 : 0)), h: d.h, cell: charmCell(d.id), glow: near ? LIFT9 : 0 }); }); return; } if (camp) flyBy(put, dt); if (landing && (landing.t += dt / 0.5) >= 1) { const at = deckSpots().list.find(d => d.card === landing.card); landing = null; if (at) { clay(1, 0.8); thunk(0.5); buzz(18); screenBurst(at.x, at.y, 16, COLOR[at.card.kind], 260); } }
    for (const [i, d] of deckSpots().list.entries()) { const on = chosen === d.card; if (landing && landing.card === d.card) { const a = clamp(landing.t, 0, 1), e = a * a * (3 - 2 * a); put(mix(landing.x, d.x, e), mix(landing.y, d.y, e) - Math.sin(a * Math.PI) * 40, 80, { q: qy(e * Math.PI * 2), h: mix(landing.h, d.h, e), cell: d.card.kind, finish: d.card.finish }); continue; } const dx = (hover[0] - d.x) / d.h, dy = (hover[1] - d.y) / d.h, near = Math.abs(dx) < 0.38 && Math.abs(dy) < 0.52, sway = calm.matches ? 0 : Math.sin(now * 1.2 + i * 0.7) * 0.1; put(d.x, d.y - (on ? d.h * 0.05 : 0), on ? 34 : near ? 26 : 0, { q: qm(qy(near ? dx : sway), qx(near ? dy * 0.8 : sway * 0.4)), h: d.h * (on ? 1.08 : 1), cell: d.card.kind, finish: d.card.finish, glow: (chosen && !on ? -0.3 : 0) + (near ? LIFT9 : 0) }); } }
// What each card is and what can be done with it, on the card itself: its finish at the top, green to merge, gold to upgrade.
function deckOver() {
    if (deckBack === 'charms' || melt) return;
    for (const d of deckSpots().list) {
        const c = d.card; if (landing && landing.card === c) continue; const on = !chosen || chosen === c, z = clamp(d.h * 0.115, 13, 20), y = d.y + d.h * 0.5 - z * 0.1; if (c.finish && on) label(H.FINISHES[c.finish].name, d.x + d.h * 0.2, d.y - d.h * 0.49, d.h < 90 ? 13 : Math.max(15, d.h * 0.1), [null, 'foil', 'holo', 'gold', 'prism'][c.finish], d.h < 90 ? { pad: 0.1 } : {});
        const three = g.canMerge(c), next = H.FINISHES[c.finish + 1]; if (cutting || !on || !three && (!next || !g.canPolish(c))) continue;
        const cost = String(g.polishCost(c)); o2.globalAlpha = 1; const slim = d.h < 90; if (three) label(slim ? 'x3' : 'Merge 3', d.x, y, Math.max(15, z), 'mint'); else label(slim ? '' : cost, d.x, y, Math.max(15, z), 'dark', { icon: 'up', chip: slim ? '' : 'chip', tone: '#ffe08a' });
    } o2.globalAlpha = 1;
}
