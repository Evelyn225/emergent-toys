'use strict';
// House Edge: the coin pusher in the back room. Slide a token along the rail and let go: it lands on the shelf, the shelf shoves it, and in
// the end something goes over the front. Capsules that fall are twisted open by hand, and each one leaves a small upgrade that lasts.
// How it all moves is in house-edge-push.js. Shares its names with house-edge.html.
let pusher = null, pusherBack = null, parkedPusher = null;
const persistPusher = m => keep(b => { b.bed = m.save(); b.bedSaved = true; b.since = m.fed; });
addEventListener('pagehide', () => { if (pusher && book.shown) persistPusher(pusher.m); });
const tokensGot = () => g.gave && (book.shown || book.wins) ? ' And ' + g.gave + (g.gave === 1 ? ' token' : ' tokens') + ' for the coin pusher.' : '';
const roomButton = back => ['Back room' + (book.caps + book.tokens ? ' (' + (book.caps + book.tokens) + ')' : ''), () => openPusher(back)];
// After your first run there is only one way to go: through the back room door, to find out what is under the sheet.

const DOWN = 0.77, RISE = 0.64, SHEET = [268, 352], ORIGIN = [134, 112], PEG = [16, 64], TRAY = -50, GAP = 0.24;       // how the picture leans: a step towards you is .77 down the screen, a step up is .64 up it
const onTray = (x, y, z) => [ORIGIN[0] + x, ORIGIN[1] + y * DOWN - z * RISE];
function openPusher(back = basement) {
    if (!book.wins && !book.shown) return; pusherBack = back; pour = []; const el = document.createElement('canvas'); [el.width, el.height] = SHEET; const bed = Push.bedOf(book.bed);
    mode = 'pusher'; shown = []; pack = null; hover = [-999, -999]; owed = 0; $('pockets').replaceChildren(); thunk(0.5);
    pusher = { m: parkedPusher && parkedPusher.fed === book.since && JSON.stringify(Push.bedOf(parkedPusher.save())) === JSON.stringify(bed) ? parkedPusher : Push.create({ bed: book.bedSaved || bed.length ? bed : null, fed: book.since }), el, c: el.getContext('2d'), aim: 0, at: 0, tick: 0, arm: false, wait: 0, hold: 0, poured: false, quiet: 0, chain: 0, chainAt: -9, time: 0, tray: [], float: [], cheer: 0, next: 0, run: 0, runAt: 0, egg: null, list: false, sheet: book.shown ? null : sheetOver(-1, { id: 'PUSHER', fine: 1, line: 0.65, sharp: Math.ceil(COVER * pusherFit().u), tug: 20, reveal: unveil }) };
    pusher.next = pusher.m.next();
    for (let i = 0; i < Math.min(book.caps, 8); i++) pusher.tray.push({ k: Push.BALL + i % 3, x: -70 + i * 20, y: 212, z: TRAY, vx: 0, vy: 0, vz: 0, t: 0, r: 12 });
    pusherSay(); pusherButtons(); if (book.shown && book.caps) openEgg();
}
// The first time, it is under a sheet. Pull that off and the first tokens are yours.
const COVER = 3, underSheet = e => { const f = pusherFit(); return [(e.clientX - W / 2) / f.u / COVER, (e.clientY - f.y - 346 * f.u) / f.u / COVER]; };
function unveil() { const f = pusherFit(); keep(b => { b.shown = true; b.tokens = Math.min(H.TOKENS, b.tokens + H.GIFTED); }); pusher.cheer = 2.4; pusher.pop = 1; [0, 5, 9, 12, 17].forEach((n, k) => tone(523 * 2 ** (n / 12), 525 * 2 ** (n / 12), 0.35, 0.13, 'triangle', 0.12 + k * 0.07)); clay(6, 0.7, 0.5); for (const k of ['#ffce54', '#fff', '#ff5d7d']) screenBurst(W / 2, f.y + 160 * f.u, 34, k, 560); pusherSay(); pusherButtons(); }
// The first few tokens come with a word about how it works.
const lesson = () => { const n = pusher.m.fed; return wonSoFar() ? '' : n < 3 ? 'Slide to aim. Let go to drop a token.' : n < 9 ? 'Hold to pour them in. Tokens that fall out come back; gold also pays tickets.' : n === 13 ? 'Bombs explode where they land.' : 'Push a capsule off the edge to win it.'; };
const pusherSay = () => pusher.sheet && !book.shown ? say('Back room', 'Pull the sheet off.') : book.caps ? say('You won a capsule', 'Open it for a permanent upgrade.') : book.tokens ? say(pusher.m.fed < 3 && !wonSoFar() ? 'You get ' + book.tokens + ' tokens' : 'Coin pusher', pusher.told = lesson() || 'Let go to drop one, or hold to pour.') : say('Out of tokens', 'Play runs to earn more tokens.');
function closePusher() { const p = pusher; persistPusher(p.m); parkedPusher = p.m; pusher = null; document.body.classList.remove('beside'); owed = 0; const b = pusherBack; pusherBack = null; b(); }
function pusherButtons() {
    const p = pusher; if (!p) return; const f = pusherFit(), main = f.beside ? true : 'big'; document.body.classList.toggle('beside', !!f.beside && !p.list); document.body.style.setProperty('--half', Math.round(ORIGIN[0] * f.u + 22) + 'px'); if (p.egg) return buttons(p.egg.prize ? ['Take it', shutEgg, main] : ['Open capsule', () => twist(1), main]); if (p.list) return buttons(['Close', () => { p.list = false; click(0.7); pusherSay(); pusherButtons(); }, true]);
    if (!book.shown) return buttons(['Pull the sheet off', () => p.sheet.pull(), main], ['Back', closePusher]);
    const fresh = !wonSoFar(); buttons(book.caps ? ['Open capsule', () => { openEgg(); twist(1); }, main] : ['Drop a token', dropToken, main, !book.tokens], ...(!untilShake() ? [['Shake it', shakeIt]] : []), ...(fresh ? [] : [['Prizes', () => { p.list = true; click(0.8); say('Prizes', wonSoFar() + ' of ' + H.BOOSTS.reduce((n, t) => n + t.most, 0) + ' won. They are permanent.'); pusherButtons(); }]]), ['Back', closePusher]);
}
const wonSoFar = () => H.BOOSTS.reduce((n, t) => n + book.boosts[t.id], 0);
// ---------- where it stands on the screen
// Turned sideways there is more room beside it than above it, so the words go there and it can be bigger.
function pusherFit() {
    const low = HH < 480, fit = (top, bot) => { const u = Math.min((W - 6) / SHEET[0], (HH - top - bot) / 334); return { u, x: W / 2 - ORIGIN[0] * u, y: top - 12 * u + Math.max(0, (HH - top - bot - 334 * u) / 2), low }; }; if (low) return fit(W < 600 ? 60 : 48, 62);
    const big = fit(64, 84); return W / 2 - ORIGIN[0] * big.u > 260 ? { ...big, beside: true } : fit(W < 350 ? 150 : HH < 640 ? 144 : 158, 136);
}
const pusherAt = e => { const f = pusherFit(); return [(e.clientX - f.x) / f.u - ORIGIN[0], (e.clientY - f.y) / f.u]; };
// ---------- hands
function pusherDown(e) {
    const p = pusher; if (!p || p.list) return; if (!book.shown) { if (p.sheet.down(...underSheet(e))) { p.sheet.loose = true; p.pulls = e.pointerId; } return; } const [x, y] = pusherAt(e); if (p.egg) { p.egg.held = [e.pointerId, e.clientX, e.clientY]; p.egg.moved = 0; if (!p.egg.prize) twist(0.06); return; }
    if (book.caps && p.tray.some(i => i.k >= Push.BALL && Math.hypot(onTray(i.x, i.y, i.z + 10)[0] - ORIGIN[0] - x, onTray(i.x, i.y, i.z + 10)[1] - y) < 20)) return openEgg();
    p.arm = e.pointerId; p.hold = 0; p.poured = false; aimAt(x); click(0.4, 1.4);
}
function pusherMove(e) {
    const p = pusher; if (!p) return; if (p.pulls === e.pointerId) return p.sheet && p.sheet.move(...underSheet(e)); if (!book.shown) return; if (p.egg) { const h = p.egg.held; if (h && h[0] === e.pointerId && !p.egg.prize) { const d = Math.hypot(e.clientX - h[1], e.clientY - h[2]); h[1] = e.clientX; h[2] = e.clientY; p.egg.moved += d; twist(d / 420); } return; }
    if (p.arm === e.pointerId || e.pointerType === 'mouse' && !p.list) aimAt(pusherAt(e)[0]);
}
function pusherUp(e) { const p = pusher; if (!p) return; if (p.pulls === e.pointerId) { p.pulls = null; if (p.sheet) p.sheet.up(); return; } if (p.egg) { const h = p.egg.held; p.egg.held = null; if (h && !p.egg.prize && p.egg.moved < 8 && e.type === 'pointerup') twist(0.3); return; } if (p.arm !== e.pointerId) return; p.arm = false; if (e.type === 'pointerup' && !p.poured) dropToken(); }
const aimAt = x => { pusher.aim = clamp(x, -91, 91); };
addEventListener('keydown', e => { if (mode !== 'pusher' || !pusher || pusher.egg || pusher.list) return; const d = e.key === 'ArrowLeft' ? -9 : e.key === 'ArrowRight' ? 9 : 0; if (d) { aimAt(pusher.aim + d); e.preventDefault(); } });
// Hold on and they keep coming.
function pourOn(dt) { const p = pusher; if (p.arm === false) return; p.hold += dt; if (p.hold < 0.38 || p.wait > 0 || !book.tokens) return; p.poured = true; dropToken(); p.wait = GAP * 0.62; }
// Every so many tokens it can be given a good shake.
const untilShake = () => Math.max(0, Push.REST_UP - Math.max(0, pusher.m.fed - book.shook));
function shakeIt() { const p = pusher; if (untilShake()) return; const m = p.m; m.shake(); p.quiet = 1.4; p.jolt = 1; shake = 1; keep(b => { b.shook = m.fed; b.bed = m.save(); b.bedSaved = true; }); thunk(1); thunk(0.8); clay(10, 0.8, 0.05); hiss(400, 120, 0.4, 0.6, 0.7, 'lowpass'); buzz([40, 20, 40, 20, 60]); pusherButtons(); }
function dropToken() {
    const p = pusher; if (p.wait > 0) return; if (!book.tokens) { thunk(0.6); buzz(10); pusherSay(); return; } if (!p.m.drop(p.aim, p.next)) return;
    p.at = p.aim; p.wait = GAP; click(1, 1.15); tone(980, 620, 0.05, 0.12, 'triangle'); buzz(8); const m = p.m; p.next = m.next(); keep(b => { b.tokens = Math.max(0, b.tokens - 1); b.bed = m.save(); b.bedSaved = true; b.since = m.fed; }); pusherButtons(); if (!book.caps && (lesson() || 'x') !== p.told && lesson()) pusherSay();
}
// ---------- what goes over the edge
function pusherNews() {
    const p = pusher, won = p.m.events.filter(e => e.what === 'won');
    for (const e of p.m.events.splice(0)) {
        if (e.what === 'land') { if (e.k >= Push.BALL) { thunk(0.4 + e.hard * 0.5); buzz(12); } else if (often('pland', 0.035)) clay(1, 0.35 + e.hard * 0.65); }
        else if (e.what === 'tower') { p.towerAt = now; hiss(300, 1400, 0.25, 0.4); [0, 5, 9].forEach((n, i) => tone(392 * 2 ** (n / 12), 392 * 2 ** (n / 12), 0.12, 0.12, 'square', i * 0.06)); clay(8, 0.8, 0.3); buzz([10, 160, 40]); }
        else if (e.what === 'bang') { const f = pusherFit(), [x, y] = onTray(e.x, e.y, e.z + 8); p.bang = { x: e.x, y: e.y, t: 0 }; p.cheer = Math.max(p.cheer, 1.2); shake = 0.9; buzz([40, 20, 60]); tone(120, 38, 0.4, 0.8); hiss(900, 120, 0.4, 0.9, 0.5, 'lowpass'); clay(9, 0.9, 0.35); if (!calm.matches) for (const [k, n, v] of [['#fff3d6', 26, 420], ['#ffce54', 34, 340], ['#ff7a2e', 30, 260], ['#6f6489', 18, 150]]) screenBurst(f.x + x * f.u, f.y + y * f.u, n, k, v); }
        else if (e.what === 'nudge') { if (often('pnudge', 0.05)) hiss(rand(2400, 3400), 1800, 0.012, 0.14, 4); }
        else { p.run = now - p.runAt < 0.8 ? p.run + 1 : 1; p.runAt = now; if (p.run > 2) { p.chain = p.run; p.chainAt = now; } if (p.run % Push.CHAIN === 0 && p.quiet <= 0) { p.free = 3; p.cheer = 1.6; [0, 7, 12, 19].forEach((n, i) => tone(660 * 2 ** (n / 12), 662 * 2 ** (n / 12), 0.16, 0.13, 'square', i * 0.05)); } p.tray.push({ k: e.k, turn: e.turn, x: clamp(e.x, -96, 96), y: Push.EDGE + 7, z: e.z, vx: rand(-14, 14), vy: rand(26, 60), vz: 0, t: 0, r: Push.size(e.k), n: p.run }); }
    }
    if (p.free) { p.m.shower(p.free); p.free = 0; }
    if (!won.length) return; const m = p.m, count = f => won.filter(f).length, caps = count(e => e.k >= Push.BALL && e.k < Push.KINDS), gold = count(e => e.k === Push.GOLD);
    keep(b => { b.tokens = Math.min(H.TOKENS, b.tokens + won.length - caps); b.tickets = Math.min(1e6, b.tickets + gold * H.GILT); b.caps = Math.min(50, b.caps + caps); b.bed = m.save(); b.bedSaved = true; b.since = m.fed; });
    owed += gold * H.GILT; if (caps) { p.cheer = 2.2; shake = 0.7; buzz([20, 30, 20, 30, 40]); [0, 4, 7, 12, 16].forEach((n, i) => tone(523 * 2 ** (n / 12), 525 * 2 ** (n / 12), 0.24, 0.15, 'square', 0.1 + i * 0.08)); pusherSay(); p.autoEgg = 0.22; p.arm = false; }
    if (won.length > 2) p.cheer = Math.max(p.cheer, 1); pusherButtons();
}
const sparkle = (x, y, n, tone) => { const f = pusherFit(), [a, b] = onTray(x, y, TRAY + 6); if (!calm.matches) screenBurst(f.x + a * f.u, f.y + b * f.u, n, tone, 170); };
function trayStep(dt) {
    const p = pusher, f = pusherFit();
    for (const i of p.tray) {
        i.t += dt; if (i.go != null) { i.go += dt * 2.8; continue; }
        i.vz -= 620 * dt; i.x += i.vx * dt; i.y += i.vy * dt; i.z += i.vz * dt; const ball = i.k >= Push.BALL;
        if (i.z < TRAY) { i.z = TRAY; if (i.vz < -60) { if (ball) thunk(0.7); else { clay(1, 0.9); if (!i.rung) { const n = [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, (i.n || 1) - 1)]; tone((i.k === Push.GOLD ? 784 : 523) * 2 ** (n / 12), 523 * 2 ** (n / 12), 0.09, 0.13, 'triangle'); } } if (!i.rung) sparkle(i.x, i.y, i.k === Push.GOLD ? 9 : 4, i.k === Push.GOLD ? '#ffe27a' : '#fff3d6'); i.rung = true; buzz(7); } i.vz *= -0.32; if (Math.abs(i.vz) < 30) i.vz = 0; i.vx *= 0.6; i.vy *= 0.6; }
        if (i.z === TRAY) { i.vx *= Math.exp(-dt * 5); i.vy *= Math.exp(-dt * 5); } i.x = clamp(i.x, i.r - 106, 106 - i.r); i.y = clamp(i.y, 198, 226);
        if (!ball && i.t > 0.95) i.go = 0;
    }
    for (const a of p.tray) for (const b of p.tray) if (a !== b && a.go == null && b.go == null && a.k >= Push.BALL && Math.abs(a.z - b.z) < 16) { const x = b.x - a.x, y = b.y - a.y, d = Math.hypot(x, y) || 1, r = a.r + b.r; if (d < r) { const k = (r - d) / d * (b.k >= Push.BALL ? 0.25 : 0.5); b.x += (x || 1) * k; b.y += y * k; if (b.k >= Push.BALL) { a.x -= x * k; a.y -= y * k; } } }
    p.tray = p.tray.filter(i => {
        if (!(i.go >= 1)) return true; const [x, y] = onTray(i.k === Push.GOLD ? 88 : 0, 247, -58); if (i.k === Push.GOLD) { owed = Math.max(0, owed - H.GILT); p.pop = 1; ding(0.5, 1.2); p.float.push({ t: 0, x: f.x + x * f.u, y: f.y + y * f.u - 14, text: '+' + H.GILT, chip: 'ticket' }); } else { click(0.7, 1.3); clay(1, 0.45); p.pop = 1; } return false;
    });
    for (const i of p.float) i.t += dt; p.float = p.float.filter(i => i.t < 1);
}
// ---------- opening one
function openEgg() { const p = pusher; if (p.egg || !book.caps) return; const i = p.tray.findIndex(i => i.k >= Push.BALL), k = i < 0 ? 0 : p.tray[i].k - Push.BALL; const source = i >= 0 ? p.tray.splice(i, 1)[0] : null; p.egg = { k, source, crack: 0, spin: 0, in: 0, t: 0, prize: null, held: null, notch: 0 }; p.arm = false; hiss(500, 2400, 0.16, 0.5); thunk(0.5); say('Capsule', 'Open it for a permanent upgrade.'); pusherButtons(); }
function twist(n) {
    const e = pusher.egg; if (!e || e.prize) return; e.crack += n; e.spin += n * 9; const k = Math.floor(e.crack * 9); if (k > e.notch) { e.notch = k; click(0.8, 0.7 + k * 0.08); hiss(900 + k * 160, 700, 0.03, 0.5, 5); buzz(8); e.jolt = 1; } if (e.crack < 1) return;
    e.prize = keep(b => { b.caps = Math.max(0, b.caps - 1); return H.prize(b, Math.random); }); e.t = 0; e.held = null; thunk(1); tone(180, 900, 0.09, 0.4, 'square'); hiss(3000, 5200, 0.2, 0.7); buzz([10, 20, 40]); shake = 0.8; [0, 4, 7, 11, 14, 19].forEach((n, i) => tone(523 * 2 ** (n / 12), 524 * 2 ** (n / 12), 0.5, 0.12, 'triangle', 0.08 + i * 0.07));
    const [x, y] = eggAt(); for (const c of ['#ffce54', '#fff', ['#ff7a88', '#7dc0ff', '#ffd97a'][e.k]]) screenBurst(x, y, 26, c, 520); const t = H.BOOSTS.find(t => t.id === e.prize.id); if (t) say(t.name, t.does(e.prize.n * t.each)); else { owed = 0; say('A full set', 'You have every prize, so this one is ' + e.prize.tickets + ' tickets.'); } pusherButtons();
}
function shutEgg() { const p = pusher; p.egg = null; click(0.8); clay(2, 0.6); pusherSay(); pusherButtons(); if (book.caps) openEgg(); }
const eggAt = () => { const f = pusherFit(); return [W / 2, f.y + ORIGIN[1] * f.u + 62 * f.u]; };
// ---------- drawing it
// The renders, or plain shapes until they arrive.
const PLAIN = { pt0: '#e8344a', pt1: '#2f78e0', pt2: '#25a86a', pga: '#ffc22e', pgb: '#ffc22e', pc0: '#ff9aa4', pc1: '#a8d0ff', pc2: '#ffe2a0', pt3: '#ffc22e', pbomb: '#3a3560' };
function pic(c, name, x = 0, y = 0) {
    if (name === 'pzCHIPS') return pocketsPrize(c, x, y);
    if (sheet3.ready) return print3(c, name, x, y); const tone = PLAIN[name.replace('ptf', 'pt').replace(/^(pt\d).$/, '$1')], round = (a, b, r, t) => { c.fillStyle = INK; c.beginPath(); c.arc(a, b, r + 2, 0, 7); c.fill(); c.fillStyle = t; c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); };
    if (tone) round(x + (name[1] === 'c' ? 16 : 14), y + 14, 10, tone); else if (name === 'pback') { box(c, 4, 18, 260, 330, 4, '#7a1428'); box(c, 16, 60, 236, 268, 2, '#241a40'); box(c, 30, 112, 208, 142, 1, '#2f8a5a'); } else if (name === 'pshelf') box(c, 31, y + 0, 206, 112, 1, '#7a55c8'); else if (name === 'ptop') { box(c, 4, 18, 260, 42, 4, '#c22c3c'); box(c, 16, 26, 236, 28, 2, '#2a0a26'); } else if (name === 'pfront') box(c, 16, 322, 236, 26, 3, '#c22c3c'); else if (name === 'pct') round(x + 62, y + 46, 40, '#fff8ea'); else if (name.startsWith('pcb')) round(x + 62, y + 70, 40, PLAIN['pc' + name[3]]); else if (name.startsWith('pz')) round(x + 45, y + 44, 30, '#ffce54');
}
// Three separate stacks, each built from solid chips, rather than intersecting cylinders.
function pocketsPrize(c, x, y) {
    const oval = (a, b, rx, ry, color) => { c.fillStyle = color; c.beginPath(); c.ellipse(a, b, rx, ry, 0, 0, 7); c.fill(); };
    c.save(); c.translate(x, y);
    for (const [a, h, top, edge] of [[18, 4, '#e36a68', '#99343c'], [45, 7, '#75a5e8', '#355492'], [72, 5, '#f3c656', '#ad792b']]) {
        oval(a, 74, 13, 5, '#170e1460');
        for (let i = 0; i < h; i++) {
            const b = 68 - i * 7;
            oval(a, b + 4, 13, 5, '#271822'); c.fillStyle = edge; c.fillRect(a - 12, b, 24, 4);
            oval(a, b, 13, 5, '#271822'); oval(a, b - 1, 11, 4, top);
            oval(a, b - 1, 6, 2.5, edge); oval(a, b - 1, 4, 1.5, top);
            c.fillStyle = '#ffedc7'; for (const dx of [-9, 7]) c.fillRect(a + dx, b + 1, 3, 3);
        }
    } c.restore();
}
const NAMES = i => i.k === Push.BOMB ? 'pbomb' : i.k >= Push.BALL ? 'pc' + (i.k - Push.BALL) : i.k === Push.GOLD ? i.turn % 2 ? 'pga' : 'pgb' : 'pt' + i.k + (i.turn % 2 ? 'a' : 'b');
function stampAt(c, name, x, y, z, ox = 14, oy = 15) { const [a, b] = onTray(x, y, z); pic(c, name, Math.round(a) - ox, Math.round(b) - oy); }
function heapUp(c, items) {          // lower ones first, then the capsules worked in among them
    const flat = items.filter(i => i.k < Push.BALL).sort((a, b) => Math.round(a.z) - Math.round(b.z) || a.y - b.y); for (const b of items.filter(i => i.k >= Push.BALL).sort((a, c) => a.y - c.y)) { let at = 0; flat.forEach((i, n) => { if (Math.abs(i.x - b.x) < 26 && Math.abs(i.y - b.y) < 44 && (i.z + i.h <= b.z + 2 || i.z < b.z + b.h - 2 && i.y < b.y)) at = n + 1; }); flat.splice(at, 0, b); }
    for (const i of flat) { if (i.k >= Push.BALL) { if (i.z < 60) shadowOn(c, i.x, i.y, i.on || i.z < Push.STEP - 1 ? i.z : Math.min(i.z, Push.STEP), 11); stampAt(c, NAMES(i), i.x, i.y, i.z, 16, i.k === Push.BOMB ? 30 : 24); } else if (i.k <= Push.GOLD && i.fresh) stampAt(c, 'ptf' + i.k, i.x, i.y, i.z, 14, 21); else stampAt(c, NAMES(i), i.x, i.y, i.z); }
}
const shadowOn = (c, x, y, z, r) => { const [a, b] = onTray(x, y, z); c.fillStyle = '#0a030855'; c.beginPath(); c.ellipse(Math.round(a) + 3, Math.round(b) + 1, r, r * 0.7, 0, 0, 7); c.fill(); };
function drawPusher(real) {
    const p = pusher, c = p.c, s = o2, dt = Math.min(real, 0.034), f = pusherFit();
    if (p.sheet) { p.cloth = (p.cloth || 0) + dt; let n = 0; while (p.cloth >= 1 / 120 && n++ < 5) { p.cloth -= 1 / 120; p.sheet.step(1 / 120); } if (p.sheet.done) p.sheet = null; }
    if (!p.egg && !p.list && book.shown) { p.time += dt; let n = 0; while (p.time >= 1 / 60 && n++ < 3) { p.time -= 1 / 60; p.m.step(1 / 60); const way = Math.sign(p.m.lip - (p.lip ?? p.m.lip)); p.lip = p.m.lip; if (way && way !== p.way) { if (p.way) thunk(0.14); p.way = way; } } pourOn(dt); pusherNews(); if (mode !== 'pusher') return; trayStep(dt); if (book.caps) { p.autoEgg = (p.autoEgg ?? 0.22) - dt; if (p.autoEgg <= 0) { p.autoEgg = null; openEgg(); } } }
    p.wait = Math.max(0, p.wait - dt); p.quiet = Math.max(0, p.quiet - dt); p.jolt = Math.max(0, (p.jolt || 0) - dt * 2); p.cheer = Math.max(0, p.cheer - dt); p.pop = Math.max(0, (p.pop || 0) - dt * 6); p.at += (p.aim - p.at) * (1 - Math.exp(-dt * 26)); const tick = Math.round(p.at / 9); if (tick !== p.tick) { p.tick = tick; if (often('prail', 0.03)) click(0.18, 1.7); }
    c.clearRect(0, 0, ...SHEET); c.imageSmoothingEnabled = false; pic(c, 'pback');
    c.save(); c.beginPath(); c.rect(0, 102, SHEET[0], 200); c.clip(); pic(c, 'pshelf', 0, Math.round(p.m.lip * DOWN)); c.restore();
    const [, foot] = onTray(0, p.m.lip, 0); c.fillStyle = '#0a030850'; c.fillRect(30, Math.round(foot), 208, 3);
    const items = p.m.items, aloft = items.filter(i => i.z > 58); for (const i of aloft) if (i.k < Push.BALL) shadowOn(c, i.x, i.y, Push.STEP, 8); heapUp(c, items.filter(i => i.z <= 58));
    for (const i of p.tray.slice().sort((a, b) => a.y - b.y)) if (i.go == null) { shadowOn(c, i.x, i.y, TRAY, i.r - 1); stampAt(c, NAMES(i), i.x, i.y, i.z + (i.k >= Push.BALL && i.z === TRAY ? Math.max(0, Math.sin(now * 5 + i.x)) * 3 : 0), ...(i.k >= Push.BALL ? [16, 24] : [])); }
    pic(c, 'pfront'); for (const i of p.tray) if (i.go != null) { const [x, y] = onTray(i.x, i.y, i.z), [a, b] = onTray(i.k === Push.GOLD ? 88 : 0, 247, -58), k = Math.min(1, i.go) ** 2; pic(c, NAMES(i), Math.round(mix(x, a, k)) - 14, Math.round(mix(y, b, k) - Math.sin(k * Math.PI) * 22) - 15); }
    // The blast: a flash, then a ring spreading along the bed.
    if (p.bang) { p.bang.t += dt; const k = p.bang.t / 0.34, [x, y] = onTray(p.bang.x, p.bang.y, Push.STEP + 6); if (k >= 1) p.bang = null; else { const e = 1 - (1 - k) ** 3; c.save(); c.beginPath(); c.rect(12, 60, 244, 262); c.clip(); c.globalAlpha = (1 - k) * (calm.matches ? 0.4 : 0.95); c.fillStyle = '#fff3d6'; c.beginPath(); c.ellipse(x, y, 34 * (1 - k * 0.5), 28 * (1 - k * 0.5), 0, 0, 7); c.fill(); for (const [t, w, more] of [[INK, 12, 0], ['#ff7a2e', 8, 0], ['#ffe27a', 3, 2]]) { c.strokeStyle = t; c.lineWidth = w * (1 - k); c.beginPath(); c.ellipse(x, y, 10 + 58 * e + more, (10 + 58 * e + more) * DOWN, 0, 0, 7); c.stroke(); } c.restore(); } }
    heapUp(c, aloft); pic(c, 'ptop');
    // The one on the rail, and a dotted line to where it will land.
    if (book.tokens && !p.egg) { const [x, y] = onTray(p.at, ...PEG), up = p.wait > 0 ? (p.wait / GAP) ** 2 * 26 : 0; if (p.wait <= 0) { c.fillStyle = '#fff3d6'; for (let i = 0; i < 6; i++) { const q = y + 6 + (i * 7 + now * 22 % 7); if (q < 112) c.fillRect(Math.round(x) - 1, Math.round(q), 2, 3); } } c.save(); c.beginPath(); c.rect(0, 60, SHEET[0], 200); c.clip(); if (p.next === Push.BOMB) { c.globalAlpha = calm.matches ? 0.5 : 0.45 + 0.3 * Math.sin(now * 9); c.fillStyle = '#ff9a2e'; c.beginPath(); c.arc(Math.round(x), Math.round(y - up) - 7, 21, 0, 7); c.fill(); c.globalAlpha = 1; } if (p.next === Push.BOMB) pic(c, 'pbomb', Math.round(x) - 16, Math.round(y - up) - 26); else pic(c, 'ptf' + p.next, Math.round(x) - 14, Math.round(y - up) - 21); c.restore(); }
    const fast = p.cheer > 0 ? 12 : 2.2; for (let i = 0; i < 19; i++) for (const q of [0, 1]) { const on = (Math.floor(now * fast) + i + q) % 3 === 0 || p.cheer > 0 && Math.floor(now * 8) % 2; c.fillStyle = '#3a1408'; c.fillRect(17 + i * 13 - 1, q ? 59 : 30, 4, 4); c.fillStyle = on ? '#fff6c0' : '#c06a1c'; c.fillRect(17 + i * 13, q ? 60 : 31, 2, 2); }
    // Then all of it goes up on the screen at once, so every pixel is the same size.
    const jog = shake > 0.02 ? [rand(-1, 1) * shake * 5, rand(-1, 1) * shake * 5] : [0, 0]; s.save(); s.globalAlpha = 1; s.imageSmoothingEnabled = false; if (p.jolt > 0 && !calm.matches) { jog[0] += Math.sin(now * 55) * p.jolt * 9; jog[1] += Math.sin(now * 71) * p.jolt * 4; } pusherWall(s, f); s.translate(...jog);
    s.drawImage(p.el, f.x, f.y, SHEET[0] * f.u, SHEET[1] * f.u); s.globalCompositeOperation = 'lighter'; for (const [x, y, r, t, a] of [[0, 46, 150, '#ffb850', p.cheer > 0 ? 0.3 : 0.13], [0, 180, 130, '#ffe0a0', 0.1]]) { const X = f.x + (ORIGIN[0] + x) * f.u, Y = f.y + y * f.u, R = r * f.u, z = s.createRadialGradient(X, Y, 0, X, Y, R); z.addColorStop(0, t); z.addColorStop(1, t + '00'); s.globalAlpha = a; s.fillStyle = z; s.fillRect(X - R, Y - R, R * 2, R * 2); } s.globalCompositeOperation = 'source-over'; s.globalAlpha = 1;
    // How many you have left, on the front of the machine.
    const [lx, ly] = onTray(0, 248, -55.5), z = Math.round(11 * f.u * (1 + (p.pop || 0) * 0.16)), left = Math.max(0, book.tokens); s.font = z + 'px House, Georgia'; s.textAlign = 'center'; s.fillStyle = left ? '#ffce54' : '#ff6a5e'; s.fillText(left + (left === 1 ? ' TOKEN' : ' TOKENS'), f.x + lx * f.u, f.y + ly * f.u + z * 0.34);
    for (const i of p.float) { s.globalAlpha = Math.min(1, (1 - i.t) * 3); label(i.text, i.x - 10, i.y - i.t * 34, 20, 'gold', { chip: i.chip }); } s.globalAlpha = 1;
    if (p.sheet) { s.save(); s.translate(W / 2, f.y + 346 * f.u); s.scale(f.u * COVER, f.u * COVER); p.sheet.draw(s); s.restore(); }
    // How many have gone over in a row. Ten brings a few more down for nothing.
    const age = now - p.chainAt; if (age < 1.1 && !p.egg && !p.list) { const big = Math.round((26 + Math.min(12, p.chain) * 2) * f.u * 0.72 * (1 + Math.max(0, 0.16 - age) * 2.4)), more = Push.CHAIN, x = W / 2, y = f.y + (ORIGIN[1] + 172) * f.u; s.globalAlpha = Math.min(1, (1.1 - age) * 4); s.textAlign = 'center'; s.font = big + 'px HouseBig, Georgia'; inked(p.chain + ' in a row', x, y, p.chain >= more ? '#ffce54' : '#fff3d6', 6); if (p.chain % more < 2 && p.chain >= more) { s.font = Math.round(16 * f.u) + 'px House, Georgia'; inked('Free gold!', x, y + 20 * f.u, '#ffce54'); } s.globalAlpha = 1; }
    if (p.egg) drawEgg(s, f, dt); if (p.list) drawPrizes(s, f); s.restore(); s.globalAlpha = 1; s.imageSmoothingEnabled = true;
}
// The room behind it, with the lights down.
function pusherWall(s, f) {
    const p = pusher; if (!p.wall || p.wall.w !== W || p.wall.h !== HH || p.wall.ok !== sheet3.ready) { const k = Math.max(1, Math.round(f.u)) , el = document.createElement('canvas'); el.width = Math.ceil(W / k); el.height = Math.ceil(HH / k); const c = el.getContext('2d'), foot = Math.min(el.height - 26, Math.round((f.y + 322 * f.u) / k)); for (let y = 0; y < foot; y += 264) for (let x = 0; x < el.width; x += 264) pic(c, 'paper', x, y); for (let x = 0; x < el.width; x += 264) pic(c, 'wains', x, foot - 96); if (f.beside && sheet3.ready) { const m = Math.round(134 * f.u / k), mid = el.width / 2; for (const [n, x, y] of [['neon', m + 62, 0.2], ['poster', m + 38, 0.46], ['clockf', m + 118, 0.44], ['seven', -m - 96, 0.2]]) if (mid + x + 66 < el.width && mid + x > 0) pic(c, n, Math.round(mid + x), Math.round(foot * y)); } c.fillStyle = '#4a2a2c'; c.fillRect(0, foot, el.width, el.height); c.fillStyle = '#1a0a12'; c.fillRect(0, foot, el.width, 2); for (let y = foot + 12; y < el.height; y += 14) c.fillRect(0, y, el.width, 1);
        const g2 = c.createRadialGradient(el.width / 2, el.height * 0.42, 30, el.width / 2, el.height * 0.45, Math.max(el.width, el.height) * 0.7); g2.addColorStop(0, '#1a0a2466'); g2.addColorStop(1, '#0c0414ee'); c.fillStyle = g2; c.fillRect(0, 0, el.width, el.height); c.fillStyle = '#06020acc'; c.fillRect(Math.round((f.x + 10 * f.u) / k), foot + 4, Math.round(262 * f.u / k), 10); p.wall = { el, w: W, h: HH, k, ok: sheet3.ready }; }
    s.drawImage(p.wall.el, 0, 0, p.wall.el.width * p.wall.k, p.wall.el.height * p.wall.k);
}
const shadeAll = (s, a) => { s.globalAlpha = a; s.fillStyle = '#0c0414'; s.fillRect(-20, -20, W + 40, HH + 40); s.globalAlpha = 1; };
function drawEgg(s, f, dt) {
    const e = pusher.egg, target = eggAt(), u = f.u * (f.low ? 0.9 : 1.05); e.in = Math.min(1, e.in + dt * 5); e.t += dt; e.jolt = Math.max(0, (e.jolt || 0) - dt * 7); shadeAll(s, 0.72 * e.in); const start = e.source && onTray(e.source.x, e.source.y, e.source.z + 10), travel = 1 - (1 - e.in) ** 2, x = start ? mix(f.x + start[0] * f.u, target[0], travel) : target[0], y = start ? mix(f.y + start[1] * f.u, target[1], travel) : target[1];
    const beam = e.prize ? Math.min(1, e.t * 3) : e.crack * 0.5; s.save(); s.translate(x, y); s.globalCompositeOperation = 'lighter'; const r = 150 * f.u, z = s.createRadialGradient(0, 0, 0, 0, 0, r); z.addColorStop(0, '#ffe39a'); z.addColorStop(1, '#ffb04000'); s.fillStyle = z; s.globalAlpha = 0.55 * beam; s.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + (calm.matches ? 0 : now * 0.35); s.moveTo(0, 0); s.arc(0, 0, r, a, a + 0.3); } s.fill(); s.globalAlpha = 0.4 * beam; s.fillRect(-r, -r, r * 2, r * 2); s.restore();
    const half = (name, dx, dy, a) => { s.save(); s.translate(Math.round(x + dx * u), Math.round(y + dy * u)); s.rotate(a); s.scale(u, u); pic(s, name, -62, -58); s.restore(); }, big = 1 + (1 - e.in) ** 2 * -0.7;
    if (!e.prize) { const w = Math.sin(e.spin) * 0.16 + Math.sin(now * 60) * e.jolt * 0.05; s.save(); s.translate(x, y); s.scale(big, big); s.translate(-x, -y); half('pcb' + e.k, 0, 0, w * 0.5); half('pct', e.jolt * Math.sin(now * 70) * 2, -e.crack * 7, -w); s.restore(); return; }
    const fly = Math.min(1, e.t / 0.5), k = 1 - (1 - fly) ** 3; s.globalAlpha = 1 - fly * 0.55; half('pcb' + e.k, 0, k * 74, 0.1 * k); if (fly < 1) { s.globalAlpha = 1 - fly; half('pct', k * 46, -k * 150, k * 2.2); } s.globalAlpha = 1;
    const t = H.BOOSTS.find(t => t.id === e.prize.id), grow = clamp((e.t - 0.06) / 0.34, 0, 1), q = u * 1.35 * (grow < 1 ? Math.sin(grow * Math.PI * 0.62) * 1.08 : 1), bob = calm.matches ? 0 : Math.sin(now * 2.2) * 3; if (grow > 0) { s.save(); s.translate(x, y - 14 * u + bob); s.scale(q, q); pic(s, t ? 'pz' + t.id : 'pzSTUBS', -45, -44); s.restore(); }
    if (t && e.t > 0.35) pips(s, x, y + 58 * u, t, e.prize.n, Math.max(8, Math.round(9 * u)), Math.floor(now * 5) % 2 && e.t < 2.4);
}
// One square for each time it can be won.
function pips(s, x, y, t, n, z, blink) { const gap = Math.max(2, Math.round(z * 0.3)), w = t.most * (z + gap) - gap; for (let i = 0; i < t.most; i++) { const a = Math.round(x - w / 2 + i * (z + gap)); s.fillStyle = INK; s.fillRect(a - 2, Math.round(y) - 2, z + 4, z + 4); s.fillStyle = i < n - (blink ? 1 : 0) ? '#ffce54' : '#4a3a52'; s.fillRect(a, Math.round(y), z, z); if (i < n - (blink ? 1 : 0)) { s.fillStyle = '#fff0a8'; s.fillRect(a, Math.round(y), z, 2); } } }
function drawPrizes(s, f) {
    shadeAll(s, 0.8); const cols = W > HH * 1.05 ? f.low && W > 700 ? 3 : 2 : 1, rows = Math.ceil(H.BOOSTS.length / cols), top = f.low ? W < 600 ? 60 : 48 : 164, h = Math.min(74, (HH - top - (f.low ? 58 : 84)) / rows), w = Math.min((W - 16) / cols, 400), k = Math.min(1, (h - 8) / 62);
    H.BOOSTS.forEach((t, i) => { const n = book.boosts[t.id], x = W / 2 + (i % cols - cols / 2) * w + 4, y = top + Math.floor(i / cols) * h; plank(s, x, y, w - 8, h - 6, n ? 'paper' : 'off', 1); s.save(); s.beginPath(); s.rect(x + 4, y + 2, w - 16, h - 10); s.clip(); const z = 0.62 * k; s.globalAlpha = n ? 1 : 0.35; s.translate(x + 8, y + (h - 6) / 2 - 44 * z); s.scale(z, z); pic(s, 'pz' + t.id); s.restore();
        const a = x + 16 + 90 * z, room2 = w - 32 - 90 * z, big = Math.round(clamp(h * 0.34, 15, 21)), text = n ? t.does(n * t.each) : 'Not won yet.'; const small = Math.round(clamp(h * 0.29, 13, 18)); s.font = small + 'px House, Georgia'; const lines2 = s.measureText(text).width > room2; s.textAlign = 'left'; s.fillStyle = n ? '#8a1c2c' : '#d8ccb8'; s.font = big + 'px House, Georgia'; s.fillText(t.name, a, y + h * (lines2 ? 0.31 : 0.36)); const tw = s.measureText(t.name).width; s.fillStyle = n ? INK : '#b0a898'; s.font = small + 'px House, Georgia';
        const lines = ['']; for (const word of text.split(' ')) { const l = lines.length - 1, more = (lines[l] + ' ' + word).trim(); if (s.measureText(more).width > room2 && lines[l]) lines.push(word); else lines[l] = more; } lines.forEach((l, k) => s.fillText(l, a, y + h * (lines.length > 1 ? 0.55 : 0.7) + k * (small - 1)));
        const pw = Math.max(3, Math.min(7, Math.floor((room2 - tw - 14) / t.most) - 2)); if (room2 - tw > t.most * 5 + 8) { const full = t.most * (pw + 2); pips(s, x + w - 18 - full / 2, y + h * 0.2, t, n, pw, false); } });
}
