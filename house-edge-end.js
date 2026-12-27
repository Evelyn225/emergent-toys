'use strict';
// House Edge: the end of a run. Your best cards fanned out on the table, what you did with them, and chips raining down if you
// won. Shares its names with house-edge.html.
let endAt = 0, finest = [], rain = [];
function endScreen(won) {
    endAt = now; const seen = new Set(); finest = [...g.deck].sort((a, b) => b.finish - a.finish || b.kind - a.kind).filter(c => { const k = H.KEY(c.kind, c.finish); return !seen.has(k) && seen.add(k); }).slice(0, 5);
    rain = won && !calm.matches ? Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: -40 - Math.random() * HH * 1.6, v: rand(150, 330), r: rand(9, 20), spin: rand(3, 8), t: Math.random() * 6 })) : [];
}
const endH = () => Math.min(HH < 480 ? HH * 0.37 : HH * 0.36, W * 0.44, 290), endY = () => HH * (HH < 480 ? 0.48 : 0.53);
function endCards(put) {
    if (!g.wave) return; const h = endH(), n = finest.length, gap = Math.min(h * 0.5, (W - h * 0.78) / Math.max(1, n - 1));
    finest.forEach((c, i) => {
        const k = i - (n - 1) / 2, a = clamp((now - endAt - 0.25 - i * 0.09) / 0.4, 0, 1), e = 1 - (1 - a) ** 3, x = W / 2 + k * gap, y = endY() + k * k * h * 0.035, dx = (hover[0] - x) / h, near = Math.abs(dx) < gap / h / 2 && Math.abs(hover[1] - y) < h / 2, sway = calm.matches ? 0 : Math.sin(now * 1.2 + i * 0.8) * 0.16;
        put(mix(W / 2, x, e), mix(HH + h, y, e) - (near ? h * 0.06 : 0), i * 4 + (near ? 30 : 0), { q: qm(qm(qz(-k * 0.085 * e), qy(near ? dx * 1.4 : sway)), qx(sway * 0.3)), h, cell: c.kind, finish: c.finish });
    });
}
function endOver(dt) {
    if (!g.wave) return; for (const c of rain) { c.t += dt * c.spin; c.y += c.v * dt; if (c.y > HH + 30) { if (now - endAt > 7) { c.y = Infinity; continue; } c.y = -30; } if (c.y < HH + 30) { o2.save(); o2.translate(c.x, c.y); o2.scale(1, Math.max(0.12, Math.abs(Math.cos(c.t)))); coin(0, 0, c.r); o2.restore(); } }
    const a = clamp((now - endAt - 0.8) / 0.4, 0, 1), low = HH < 480, facts = [[g.kills, g.kills === 1 ? 'die down' : 'dice down'], [g.top, 'in a row'], [g.deck.length, 'cards']], y = endY() + endH() * 0.5 + (low ? 36 : 52), gap = Math.min(130, W / 3.4); if (!a) return; o2.textAlign = 'center';
    facts.forEach(([n, what], i) => { const x = W / 2 + (i - 1) * gap; o2.globalAlpha = a; o2.fillStyle = '#ffce54'; o2.font = (low ? 20 : 30) + 'px House, Georgia'; if (low) { o2.textAlign = 'right'; o2.fillText(n, x - 4, y); o2.textAlign = 'left'; } else o2.fillText(n, x, y); o2.fillStyle = '#e8dcc0'; o2.font = (low ? 16 : 17) + 'px House, Georgia'; o2.fillText(what, low ? x + 2 : x, low ? y : y + 22); }); o2.globalAlpha = 1;
}
