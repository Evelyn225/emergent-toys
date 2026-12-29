'use strict';
// House Edge: side bets on the next wave. Shares its names with house-edge.html.
let betAt = null, stack = [];                 // the last bet settled, for the tag in the corner; and the chips on the table
const HARDER = ['A bit harder', 'Harder', 'Much harder'], betBit = (tag, text, cls = '') => { const n = document.createElement(tag); if (cls) n.className = cls; return chipped(n, text); };

// The way in, on the screen before a wave.
function betPanel() {
    const t = g.terms(), b = document.createElement('button'), top = t.levels[2]; b.className = 'stakes' + (g.bet ? ' on' : '');
    b.append(...(g.bet ? [betBit('strong', 'Your bet: ' + g.bet.stake + '{c}'), betBit('span', g.bet.text + '. Lose no hearts and get ' + g.bet.win + '.')] : [betBit('strong', 'Side bet: ' + t.name.toLowerCase()), betBit('span', 'A harder wave, for up to ' + top.win + '{c} back.')]));
    b.addEventListener('click', () => { wake(); openBet(); }); return b;
}
function openBet() {
    mode = 'bet'; hover = [-999, -999]; const t = g.terms(); say(t.name, 'Win by losing no hearts in wave ' + (g.wave + 1) + '. The more you bet, ' + t.more + '.');
    buttons([g.bet ? 'Done' : 'No bet', () => breather(), 'big']); layBet();
}
// Three boxes on the felt, a bigger bet in each.
function betSpots() {
    const low = HH < 480, wide = W > HH * 1.05, top = low ? 84 : underSign(), room = HH - top - $('do').offsetHeight - (low ? 14 : 28), gap = low ? 8 : 12;
    if (wide) { const w = Math.min((W - 40) / 3, 300), h = Math.min(room, 290); return [0, 1, 2].map(i => ({ x: W / 2 + (i - 1) * w - w / 2 + gap / 2, y: top + (room - h) / 2, w: w - gap, h, cx: W / 2 + (i - 1) * w, cy: top + (room - h) / 2 + h * (low ? 0.33 : 0.4), r: Math.min(h * 0.17, 40), wide })); }
    const h = Math.min((room - gap * 2) / 3, 128), w = Math.min(W - 24, 520), y0 = top + (room - h * 3 - gap * 2) / 2; return [0, 1, 2].map(i => ({ x: (W - w) / 2, y: y0 + i * (h + gap), w, h, cx: (W - w) / 2 + h * 0.46, cy: y0 + i * (h + gap) + h * 0.66, r: Math.min(h * 0.29, 32), wide }));
}
function layBet() {
    const t = g.terms(), purse = g.chips + (g.bet ? g.bet.stake : 0);
    $('pockets').replaceChildren(...betSpots().map((s, i) => {
        const l = t.levels[i], b = document.createElement('button'), on = !!g.bet && g.bet.level === i; b.className = 'spot' + (s.wide ? ' tall' : '') + (s.h > 220 ? ' roomy' : ''); b.style.cssText = 'left:' + s.x + 'px;top:' + s.y + 'px;width:' + s.w + 'px;height:' + s.h + 'px;' + (s.wide ? 'padding-top:' + (s.cy - s.y + s.r * 0.8) + 'px' : 'padding-left:' + (s.h * 0.92) + 'px'); b.disabled = l.stake > purse; b.setAttribute('aria-pressed', on);
        b.append(betBit('i', HARDER[i], 'l' + i), betBit('b', l.text), betBit('span', l.stake > purse ? 'Needs ' + l.stake + '{c}' : 'Bet ' + l.stake + '{c}, get ' + l.win + '{c} back')); b.addEventListener('click', () => { wake(); place(i); }); return b;
    }));
}
// Tap a box to put the chips down, tap it again to take them back, or tap another to move them.
function place(i) {
    const had = g.bet && g.bet.level; if (g.bet) g.unbet(); if (had === i) { stack = []; hiss(1200, 500, 0.15, 0.4); clay(2, 1.1); keepRun(); return openBet(); }
    if (!g.wager(i)) return; stack = betPile(i, true); stack.forEach((c, n) => clay(1, rand(0.6, 0.95), 0.2 + n * 0.045)); buzz([10, 15, 10, 15, 10 + i * 12]); keepRun(); openBet();
}
const PILE = [3, 6, 11], TONES = [['#d8273a', '#6e1420'], ['#2f6fd6', '#17386e'], ['#1f8f6d', '#0e4a38']];
const betPile = (i, fresh) => Array.from({ length: PILE[i] }, (_, n) => ({ tone: (n >> 1) % 3, at: fresh ? -n * 0.15 : 1, tilt: n * 2.4, dx: Math.sin(n * 7.3) * 0.07 }));
function clayChip(x, y, r, tone, tilt) {
    o2.fillStyle = tone[1]; o2.beginPath(); o2.ellipse(x, y + r * 0.2, r, r * 0.44, 0, 0, 7); o2.fill(); o2.fillStyle = tone[0]; o2.beginPath(); o2.ellipse(x, y, r, r * 0.44, 0, 0, 7); o2.fill();
    o2.save(); o2.translate(x, y); o2.scale(1, 0.44); o2.rotate(tilt); o2.strokeStyle = '#fff3d6'; o2.lineWidth = r * 0.2; for (let n = 0; n < 6; n++) { o2.beginPath(); o2.arc(0, 0, r * 0.9, n * Math.PI / 3 - 0.17, n * Math.PI / 3 + 0.17); o2.stroke(); } o2.lineWidth = r * 0.05; o2.beginPath(); o2.arc(0, 0, r * 0.62, 0, 7); o2.stroke(); o2.restore();
}
// A box marked out on the felt with tape. The one your chips are in is lit.
function taped(x, y, w, h, on, off, near) {
    const t = Math.max(7, Math.min(11, h * 0.09)); o2.globalAlpha = 1; o2.fillStyle = on ? '#8fd06a4d' : near && !off ? '#ffd8902e' : '#0c060452'; o2.fillRect(x, y, w, h); o2.globalAlpha = off ? 0.45 : 1; const strip = (a, b, c, d) => { o2.fillStyle = '#0c060440'; o2.fillRect(a, b + 2, c, d); o2.fillStyle = on ? '#ffe08a' : '#e6d5a2'; o2.fillRect(a, b, c, d); o2.fillStyle = on ? '#fff6cc' : '#f6eac2'; if (c > d) o2.fillRect(a, b, c, 2); else o2.fillRect(a, b, 2, d); };
    strip(x - 3, y, w + 5, t); strip(x + 1, y + h - t, w + 3, t); strip(x, y - 4, t, h + 6); strip(x + w - t, y - 1, t, h + 5); o2.globalAlpha = 1;
}
function betOver(dt) {
    const purse = g.chips + (g.bet ? g.bet.stake : 0), t = g.terms(); if (g.bet && !stack.length) stack = betPile(g.bet.level); if (!g.bet) stack = [];
    betSpots().forEach((s, i) => {
        const on = !!g.bet && g.bet.level === i, near = hover[0] > s.x && hover[0] < s.x + s.w && hover[1] > s.y && hover[1] < s.y + s.h, off = t.levels[i].stake > purse; o2.globalAlpha = 1;
taped(s.x, s.y, s.w, s.h, on, off, near); o2.fillStyle = INK; o2.globalAlpha = 0.35; o2.beginPath(); o2.ellipse(s.cx, s.cy + s.r * 0.2, s.r * 1.3, s.r * 0.58, 0, 0, 7); o2.fill();
        const list = on ? stack : betPile(i), up = s.r * Math.min(0.2, (s.cy - s.y - s.r * 0.7) / s.r / PILE[2]); if (!on) o2.globalAlpha = off ? 0.15 : near ? 1 : 0.55;
        list.forEach((c, n) => { if (on) { c.at += dt * 4; if (c.at < 0) return; } const a = clamp(c.at, 0, 1); if (on) o2.globalAlpha = Math.min(1, a * 3); clayChip(s.cx + c.dx * s.r, s.cy - n * up - (1 - a) * (1 - a) * HH * 0.4, s.r, TONES[c.tone], c.tilt); });
    }); o2.globalAlpha = 1;
}
// The bet in the corner during a fight: what it is doing to the wave, and what it is worth.
function betTag(dt) {
    if (mode !== 'fight') { if (mode !== 'over') betAt = null; return; } const b = g.bet; let lines, color = '#fff3d6', a = 1; if (b) betAt = null; if ($('say').textContent && HH >= 480 && W < 700) return;
    if (b) lines = [b.text, 'No hearts lost wins ' + b.win]; else if (betAt) { betAt.t += dt; a = clamp(3 - betAt.t, 0, 1); lines = [betAt.won ? 'Bet won, +' + betAt.n : 'Bet lost']; color = betAt.won ? '#ffce54' : '#ff8d7a'; } if (!lines || !a) return; if (b && HH >= 480 && W < 700 && H.bossOf(g.wave, g.tour)) lines = lines.slice(1);
    const z = 16, x = W - 16, y = HH >= 480 && W < 700 && H.bossOf(g.wave, g.tour) ? 166 : 88, h = lines.length * 20 + 10; o2.font = z + 'px House, Georgia'; const w = Math.max(...lines.map(l => o2.measureText(l).width)); o2.globalAlpha = a; plank(o2, x - w - 38, y - 18, w + 46, h + 8, 'dark', 1); o2.textAlign = 'right'; lines.forEach((l, i) => { o2.fillStyle = i ? '#ffce54' : b ? '#ffb27a' : color; o2.fillText(l, x, y + 5 + i * 20); }); coin(x - w - 18, y + (lines.length - 1) * 10, 9); o2.globalAlpha = 1;
}
