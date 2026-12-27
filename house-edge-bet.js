'use strict';
// House Edge: side bets on the next wave. Shares its names with house-edge.html.
let betAt = null, stack = [];                 // the last bet settled, for the tag in the corner; and the chips on the table

function openBet(note) {
    mode = 'bet'; hover = [-999, -999]; $('pockets').replaceChildren(); const t = g.terms();
    say(t.text, g.bet ? 'Do it in wave ' + (g.wave + 1) + ' and get ' + g.wins(g.bet.stake) + ' chips back.' : 'A side bet on wave ' + (g.wave + 1) + '. ' + (t.pays < 2 ? 'An easy one, so it pays a quarter on top.' : 'Win and it pays double.'));
    if (g.bet) buttons(['Take it back', () => { g.unbet(); hiss(1200, 500, 0.15, 0.4); openBet(); }], ['Done', () => shop('The bet is on.'), true]);
    else buttons(...[0.25, 0.5, 1].map(k => t.limit * k).map((n, i) => ['Bet ' + n + ', win ' + g.wins(n) + '{c}', () => place(n), i === 0, g.chips < n]), ['Back', () => shop()]);
}
function place(n) {
    if (!g.wager(n)) return; const count = Math.min(24, Math.max(3, Math.round(n / 5)));
    stack = Array.from({ length: count }, (_, i) => ({ col: i % 3, up: Math.floor(i / 3), at: -i * 0.035, tilt: Math.random() * 6 })); stack.forEach((c, i) => clay(1, rand(0.6, 0.95), 0.2 + i * 0.035)); buzz([10, 15, 10, 15, 10]); openBet();
}
// The stake, in stacks on the felt.
function betOver(dt) {
    const r = Math.min(HH * 0.1, W * 0.105, 58), y0 = HH * (HH < 480 ? 0.52 : 0.6), tone1 = ['#d8273a', '#2f6fd6', '#1f8f6d'];
    if (g.bet && !stack.length) stack = Array.from({ length: Math.min(24, Math.max(3, Math.round(g.bet.stake / 5))) }, (_, i) => ({ col: i % 3, up: Math.floor(i / 3), at: 1, tilt: i })); if (!g.bet) stack = [];
    o2.globalAlpha = 1; o2.strokeStyle = '#ffce5466'; o2.lineWidth = 2; o2.beginPath(); o2.ellipse(W / 2, y0, r * 4.1, r * 1.5, 0, 0, 7); o2.stroke(); o2.textAlign = 'center';
    if (!g.bet) { o2.fillStyle = '#ffce5499'; o2.font = Math.round(r * 0.6) + 'px House, Georgia'; o2.fillText('Place your bet', W / 2, y0 + r * 0.2); return; }
    for (const c of stack) {
        c.at += dt * 3.4; if (c.at < 0) continue; const a = clamp(c.at, 0, 1), x = W / 2 + (c.col - 1) * r * 2.35, y = y0 - c.up * r * 0.27 - (1 - a) * (1 - a) * HH * 0.5 + (c.col === 1 ? r * 0.35 : 0);
        o2.globalAlpha = Math.min(1, a * 3); o2.fillStyle = '#0005'; o2.beginPath(); o2.ellipse(x, y + r * 0.3, r, r * 0.42, 0, 0, 7); o2.fill(); o2.fillStyle = '#6e1420'; if (c.col) o2.fillStyle = c.col === 1 ? '#17386e' : '#0e4a38'; o2.beginPath(); o2.ellipse(x, y + r * 0.22, r, r * 0.42, 0, 0, 7); o2.fill();
        o2.fillStyle = tone1[c.col]; o2.beginPath(); o2.ellipse(x, y, r, r * 0.42, 0, 0, 7); o2.fill(); o2.save(); o2.translate(x, y); o2.scale(1, 0.42); o2.rotate(c.tilt); o2.strokeStyle = '#fff3d6'; o2.lineWidth = r * 0.2; for (let n = 0; n < 6; n++) { o2.beginPath(); o2.arc(0, 0, r * 0.9, n * Math.PI / 3 - 0.17, n * Math.PI / 3 + 0.17); o2.stroke(); } o2.lineWidth = r * 0.05; o2.beginPath(); o2.arc(0, 0, r * 0.62, 0, 7); o2.stroke(); o2.restore();
    }
    o2.globalAlpha = 1; o2.fillStyle = '#ffce54'; o2.font = Math.round(r * 0.72) + 'px House, Georgia'; o2.fillText(g.bet.stake + ' to win ' + g.wins(g.bet.stake), W / 2, y0 + r * (HH < 480 ? 2.25 : 2.4));
}
// How the bet is going, in the corner during a fight.
function betTag(dt) {
    if (mode !== 'fight') { if (mode !== 'over') betAt = null; return; } const b = g.bet; let text, color = '#fff3d6', a = 1; if (b) betAt = null; if (b && $('say').textContent && HH >= 480 && W < 700) return;
    if (b) { const t = H.BETS.find(x => x.id === b.id); text = t.short + (b.need ? ' ' + b.n + '/' + b.need : ''); if (t.under && b.need && b.n > b.need * 0.8) color = '#ff8d7a'; } else if (betAt) { betAt.t += dt; a = clamp(3 - betAt.t, 0, 1); text = betAt.won ? 'Bet won, +' + betAt.n : 'Bet lost'; color = betAt.won ? '#ffce54' : '#ff8d7a'; } if (!text || !a) return;
    const z = 17, x = W - 16, y = 82; o2.font = z + 'px House, Georgia'; const w = o2.measureText(text).width; o2.globalAlpha = a * 0.62; o2.fillStyle = '#030a08'; o2.beginPath(); o2.roundRect(x - w - 34, y - 15, w + 42, 30, 15); o2.fill(); o2.globalAlpha = a; o2.textAlign = 'right'; o2.fillStyle = color; o2.fillText(text, x, y + 5); coin(x - w - 16, y, 9); o2.globalAlpha = 1;
}
