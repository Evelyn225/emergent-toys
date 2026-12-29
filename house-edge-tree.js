'use strict';
// House Edge: the upgrade tree, bought with tickets that last between runs, and trading spare cards in for more of them. Shares
// its names with house-edge.html.
let node = -1, treeBack = null, flips = {}, chipArt = {};
const taught = () => book.runs > 0 || book.tickets > 0 || book.perks.length > 0;      // someone new does not need to know about any of this yet
const ready = () => H.PERKS.filter(p => H.nextIn(book, p) && book.tickets >= p.cost).length;
const treeButton = back => ['Upgrades' + (ready() ? ' (' + ready() + ')' : ''), () => openTree(back)];
const FELT = ['#d8273a', '#e0a02c', '#8a45d6', '#1f8f6d'];

function nodeAt(i) {
    const low = HH < 480, top = low ? 104 : underSign() + 14, bot = low ? 62 : 84, w = Math.min(W - 16, 760), rh = (HH - top - bot) / 4, p = H.PERKS[i];
    return [W / 2 + (p.branch - 1.5) * w / 4, top + (p.step + 0.44) * rh, Math.min(w / 4 * 0.72, rh * 0.66, 104)];
}
function openTree(back) { mode = 'tree'; treeBack = back || treeBack; node = -1; shown = []; pack = null; hover = [-999, -999]; say('Upgrades', 'These last for good.' + (H.spares(book) ? ' Trade your spare cards for more tickets.' : ' You earn tickets every run.')); layTree(); treeButtons(); }
function closeTree() { mode = 'over'; $('pockets').replaceChildren(); const b = treeBack; treeBack = null; b(); }
const tradeButton = after => { const n = H.spares(book); return n ? [['Trade spares, +' + n, () => { const got = keep(H.trade); for (let i = 0; i < 7; i++) tone(900 + i * 130, 900 + i * 130, 0.06, 0.1, 'square', i * 0.05); buzz([10, 20, 10, 20]); screenBurst(W / 2, HH * 0.4, 50, '#ffce54', 480); after('You got ' + got + ' tickets. One of each card stays in your binder.'); }]] : []; };
function treeButtons() {
    const p = H.PERKS[node], list = []; if (p && !book.perks.includes(p.id)) list.push([H.nextIn(book, p) ? 'Get it, ' + p.cost + ' tickets' : 'Get the one above first', getNode, true, !H.nextIn(book, p) || book.tickets < p.cost]);
    if (p && p.id === 'FAVE' && book.perks.includes('FAVE')) list.push(['Choose the card', () => openBinder(() => openTree()), true]);
    buttons(...list, ...(p ? [] : tradeButton(note => { openTree(); say('Upgrades', note); })), ['Back', closeTree, !list.length]);
}
function layTree() { $('pockets').replaceChildren(...H.PERKS.map((p, i) => { const [x, y, d] = nodeAt(i), z = Math.max(d, 44), b = document.createElement('button'); b.style.cssText = 'left:' + (x - z / 2) + 'px;top:' + (y - z / 2) + 'px;width:' + z + 'px;height:' + z + 'px;border-radius:50%'; b.setAttribute('aria-label', p.name + (book.perks.includes(p.id) ? ', yours' : ', ' + p.cost + ' tickets')); b.addEventListener('click', () => { wake(); if (node === i && H.nextIn(book, p) && book.tickets >= p.cost) return getNode(); node = i; hiss(1500, 3000, 0.05, 0.4); tone(700, 760, 0.05, 0.1, 'triangle'); buzz(6); say(p.name, p.does); treeButtons(); }); return b; })); }
function getNode() {
    const p = H.PERKS[node]; if (!p || !keep(b => H.upgrade(b, p.id))) return; const [x, y] = nodeAt(node); flips[node] = 1;
    [0, 4, 7, 12].slice(0, p.step + 2).forEach((n, i) => tone(440 * 2 ** (n / 12), 442 * 2 ** (n / 12), 0.35, 0.16, 'triangle', i * 0.08)); hiss(700, 2400, 0.2, 0.5); buzz([20, 30, 40]); screenBurst(x, y, 40, FELT[p.branch], 420); screenBurst(x, y, 20, '#ffce54', 300); shake = 0.5;
    say(p.name, p.id === 'FAVE' ? 'Now choose the card.' : 'Yours for good.'); layTree(); treeButtons();
}
function cut(c, f) { c.save(); c.globalCompositeOperation = 'destination-out'; f(); c.restore(); }
const QUICKLY = c => { for (const x of [-34, 4]) { c.beginPath(); c.moveTo(x - 12, -52); c.lineTo(x + 38, 0); c.lineTo(x - 12, 52); c.lineTo(x + 8, 0); c.fill(); } c.lineWidth = 8; for (const y of [-26, 0, 26]) { c.beginPath(); c.moveTo(-74, y); c.lineTo(-52, y); c.stroke(); } };
const CLOVER = c => { c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 60, 0, 7); c.stroke(); for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + 0.4); c.beginPath(); c.arc(-11, -25, 14, 0, 7); c.arc(11, -25, 14, 0, 7); c.fill(); c.beginPath(); c.moveTo(-24, -20); c.lineTo(0, 4); c.lineTo(24, -20); c.fill(); c.restore(); } };
const PERK_ART = {
    BLAST: c => { c.save(); c.scale(0.62, 0.62); ICON[1](c); c.restore(); }, QUICK: c => QUICKLY(c), FAVE: c => { c.beginPath(); c.roundRect(-40, -58, 80, 112, 10); c.fill(); cut(c, () => { c.beginPath(); c.moveTo(0, 30); c.bezierCurveTo(-46, -2, -28, -38, 0, -14); c.bezierCurveTo(28, -38, 46, -2, 0, 30); c.fill(); }); },
    SHINE: c => { for (const [x, y, r] of [[-10, 4, 52], [38, -42, 24], [38, 46, 16]]) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, k = i % 2 ? r * 0.26 : r; c.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k); } c.fill(); } },
    MONEY: c => { for (const y of [38, 12, -14, -40]) { c.beginPath(); c.ellipse(0, y, 50, 17, 0, 0, 7); c.fill(); cut(c, () => { c.lineWidth = 5; c.beginPath(); c.ellipse(0, y - 6, 50, 17, 0, 0.1, 3.04); c.stroke(); }); } }, HAGGLE: c => { c.beginPath(); c.moveTo(-58, -10); c.lineTo(-10, -56); c.lineTo(52, -56); c.lineTo(52, 8); c.lineTo(6, 56); c.fill(); cut(c, () => { c.beginPath(); c.arc(32, -36, 10, 0, 7); c.fill(); c.font = '60px House, Georgia'; c.textAlign = 'center'; c.fillText('%', -2, 22); }); },
    REGULAR: c => { c.lineWidth = 15; c.beginPath(); c.arc(0, 0, 46, 0.5, 5.4); c.stroke(); c.beginPath(); c.moveTo(24, -62); c.lineTo(62, -30); c.lineTo(14, -14); c.fill(); }, SIXTH: c => { c.font = '130px House, Georgia'; c.textAlign = 'center'; c.fillText('6', 0, 44); },
    LUCK: c => CLOVER(c), SECOND: c => { for (const [x, r] of [[-20, -0.16], [18, 0.14]]) { c.save(); c.translate(x, 0); c.rotate(r); cut(c, () => { c.beginPath(); c.roundRect(-40, -62, 80, 124, 8); c.fill(); }); c.beginPath(); c.roundRect(-34, -56, 68, 112, 6); c.fill(); cut(c, () => c.fillRect(-34, -38, 68, 5)); c.restore(); } },
    GIFT: c => { c.fillRect(-52, -14, 104, 22); c.fillRect(-45, 14, 90, 46); cut(c, () => c.fillRect(-8, -16, 16, 80)); c.lineWidth = 11; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 21, -33, 22, 13, s * -0.5, 0, 7); c.stroke(); } }, BOW: c => { c.beginPath(); for (const [x, y] of [[-60, 40], [-66, -34], [-28, -2], [0, -56], [28, -2], [66, -34], [60, 40]]) c.lineTo(x, y); c.fill(); c.fillRect(-60, 46, 120, 14); },
    MORE: c => { c.beginPath(); c.moveTo(0, 60); c.bezierCurveTo(-92, 0, -58, -76, 0, -28); c.bezierCurveTo(58, -76, 92, 0, 0, 60); c.fill(); cut(c, () => { c.fillRect(-7, -22, 14, 48); c.fillRect(-24, -5, 48, 14); }); }, LONG: c => { c.beginPath(); c.moveTo(-26, -58); c.lineTo(26, -58); c.lineTo(62, 56); c.lineTo(-62, 56); c.fill(); cut(c, () => { for (const [y, w] of [[-30, 26], [0, 36], [32, 46]]) c.fillRect(-w, y, w * 2, 6); }); },
    AID: c => { c.beginPath(); c.roundRect(-54, -34, 108, 84, 12); c.fill(); c.lineWidth = 11; c.beginPath(); c.arc(0, -36, 20, Math.PI, 0); c.stroke(); cut(c, () => { c.fillRect(-9, -18, 18, 52); c.fillRect(-26, -1, 52, 18); }); }, WIND: c => { c.save(); c.scale(0.62, 0.62); ICON[11](c); c.restore(); }
};
// Poker chips: 0 not yet, 1 can be had next, 2 yours.
function chip(i, state) {
    const key = i + '/' + state; if (chipArt[key]) return chipArt[key]; const k = document.createElement('canvas'); k.width = k.height = 220; const c = k.getContext('2d'), p = H.PERKS[i], tone = state === 2 ? FELT[p.branch] : state ? '#6a5442' : '#3a2c22', pale = state === 2 ? '#fff3d6' : state ? '#fff3d6' : '#8a7a68';
    c.translate(110, 110); c.fillStyle = '#0007'; c.beginPath(); c.arc(0, 6, 102, 0, 7); c.fill(); c.fillStyle = tone; c.beginPath(); c.arc(0, 0, 101, 0, 7); c.fill(); c.fillStyle = pale; for (let n = 0; n < 8; n++) { c.save(); c.rotate(n * Math.PI / 4 + 0.2); c.beginPath(); c.arc(0, 0, 101, -0.17, 0.17); c.arc(0, 0, 80, 0.17, -0.17, true); c.fill(); c.restore(); }
    c.strokeStyle = pale; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 76, 0, 7); c.stroke(); c.fillStyle = state === 2 ? '#1d1216' : state ? '#2c1c38' : '#2a2019'; c.beginPath(); c.arc(0, 0, 72, 0, 7); c.fill();
    const m = document.createElement('canvas'); m.width = m.height = 180; const d = m.getContext('2d'); d.translate(90, 90); d.scale(0.86, 0.86); d.fillStyle = d.strokeStyle = state === 2 ? '#ffce54' : pale; d.lineWidth = 8; d.lineJoin = d.lineCap = 'round'; PERK_ART[p.id](d); c.drawImage(m, -90, -90); return chipArt[key] = k;
}
function treeOver(dt) {
    o2.textAlign = 'center'; const low = HH < 480;
    H.BRANCHES.forEach((b, i) => { const [x, y, d] = nodeAt(i * 4); o2.globalAlpha = 1; o2.font = (low ? 18 : 24) + 'px House, Georgia'; inked(b, x, y - d / 2 - (low ? 6 : 10), '#fff3d6'); });
    H.PERKS.forEach((p, i) => { if (!p.step) return; const [x, y, d] = nodeAt(i), [, y0] = nodeAt(i - 1), on = book.perks.includes(p.id); o2.globalAlpha = 1; o2.strokeStyle = on ? FELT[p.branch] : H.nextIn(book, p) ? '#a89878' : '#1d1216'; o2.lineWidth = on ? 8 : 6; o2.beginPath(); o2.moveTo(x, y0 + d / 2); o2.lineTo(x, y - d / 2); o2.stroke(); });
    H.PERKS.forEach((p, i) => {
        const [x, y, d] = nodeAt(i), on = book.perks.includes(p.id), next = H.nextIn(book, p), can = next && book.tickets >= p.cost, f = flips[i] = Math.max(0, (flips[i] || 0) - dt * 1.6), near = Math.hypot(hover[0] - x, hover[1] - y) < d / 2, z = d * (node === i ? 1.12 : near ? 1.06 : 1) * (can && !calm.matches ? 1 + Math.sin(now * 3.2) * 0.025 : 1), sx = Math.cos(f * f * Math.PI * 6);
        o2.save(); o2.translate(x, y - Math.sin(f * Math.PI) * 26); o2.scale(Math.abs(sx) < 0.06 ? 0.06 : sx, 1); o2.drawImage(chip(i, on && f < 0.75 ? 2 : next || on ? 1 : 0), -z / 2, -z / 2, z, z); if (near) { o2.globalCompositeOperation = 'lighter'; o2.globalAlpha = 0.22; o2.drawImage(chip(i, on && f < 0.75 ? 2 : next || on ? 1 : 0), -z / 2, -z / 2, z, z); } o2.restore();
        if (node === i) { o2.strokeStyle = '#fff3d6'; o2.lineWidth = 2; o2.beginPath(); o2.arc(x, y, z / 2 + 4, 0, 7); o2.stroke(); }
        if (!on) { const s = low ? 15 : 18, ty = y + d / 2 + s * (low ? 0.5 : 0.72); label(String(p.cost), x + (low ? d / 2 + 14 : 0), low ? y : ty - 2, Math.max(15, s), can ? 'gold' : next ? 'dark' : 'off', { tone: can ? INK : next ? '#fff3d6' : '#b0a894', icon: 'ticket' }); }
    });
}
function binderButtons() { buttons(...(taught() ? tradeButton(note => { openBinder(leave); say('Binder', note); }) : []), ...(perLeaf() < H.KINDS.length ? [['Page ' + (leaf + 1) + '/' + Math.ceil(H.KINDS.length / perLeaf()), turnLeaf]] : []), ['Close', shut, true]); }
