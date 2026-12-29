'use strict';
// House Edge: things in the basement to fiddle with. The radio's knob is how loud the music is, the jukebox changes the song, the chain
// works the lamp, and the rest is there because it is there. The panel behind the button at the top does the same with plain sliders.
// Shares its names with house-edge.html.
//
// Where each one is in the picture of the room: left, top, width, height. w is the room on its side, p held upright.
const PROPS = {
    w: { radio: [306, 316, 38, 35], chain: [271, 150, 0, 76], juke: [614, 236, 112, 180], guitar: [420, 284, 42, 90], corn: [292, 370, 48, 52], wash: [146, 318, 78, 86], lava: [417, 240, 22, 46], mug: [200, 384, 46, 40], stack: [470, 398, 68, 60] },
    p: { radio: [203, 426, 40, 38], chain: [229, 183, 0, 30], juke: [270, 332, 90, 132], corn: [305, 447, 38, 46], wash: [134, 407, 58, 58], lava: [214, 312, 18, 40], mug: [62, 459, 34, 32], stack: [264, 465, 56, 50], pane: [148, 124, 104, 42] }
};
const PROP_NAMES = { radio: 'Radio, music volume', chain: 'Lamp chain', juke: 'Jukebox, next song', guitar: 'Guitar', corn: 'Popcorn', wash: 'Washing machine', lava: 'Lava lamp', mug: 'Mug', stack: 'Stack of chips', pane: 'Window' };
// Places that keep shining with the lamp off: across, down, how far, how much, and in what colour.
const GLOWS = {
    w: [[672, 325, 104, 1, '#ff7a4a'], [102, 300, 70, 0.8, '#ffb24a'], [428, 264, 34, 0.9, '#ff9a3a'], [195, 226, 62, 0.6, '#ffd07a'], [549, 226, 66, 0.6, '#ffd07a'], [380, 205, 50, 0.6, '#5a7aff'], ...[[139, 173, '#ff6a5a'], [173, 178, '#ffd04a'], [207, 180, '#5affc0'], [241, 178, '#6ab4ff'], [274, 173, '#e08aff'], [307, 173, '#ff6a5a'], [442, 173, '#e08aff'], [476, 173, '#ff6a5a'], [510, 178, '#ffd04a'], [543, 180, '#5affc0'], [577, 178, '#6ab4ff'], [611, 173, '#e08aff']].map(([x, y, t]) => [x, y, 15, 0.9, t])],
    p: [[321, 410, 78, 1, '#ff7a4a'], [118, 393, 44, 0.8, '#ffb24a'], [223, 331, 28, 0.9, '#ff9a3a'], [103, 220, 54, 0.6, '#ffd07a'], [295, 220, 54, 0.6, '#ffd07a'], [200, 145, 46, 0.6, '#5a7aff'], ...[[51, 193, '#ff6a5a'], [80, 199, '#ffd04a'], [110, 197, '#5affc0'], [140, 191, '#6ab4ff'], [170, 195, '#e08aff'], [230, 195, '#ffd04a'], [260, 191, '#5affc0'], [290, 198, '#6ab4ff'], [319, 199, '#e08aff'], [350, 193, '#ff6a5a']].map(([x, y, t]) => [x, y, 13, 0.9, t])]
};
// Every thing cut out along its own edge, from the sheet that goes with each picture (loose-w and loose-p): where it is on the sheet, its width
// and height, and where that goes in the picture. First the thing, then what is behind it, for something that moves, then what stands in front
// of it. They go from the back of the room to the front. tools/house-edge-loose.py cuts them, and has to be run again if the room is painted again.
const LOOSE = {
    w: { radio: [[48, 401, 38, 35, 306, 316], [236, 401, 38, 4, 306, 347]], juke: [[246, 0, 119, 192, 608, 233], [124, 0, 121, 193, 607, 232], [366, 0, 53, 106, 597, 329]], wash: [[0, 310, 80, 90, 147, 315], [367, 207, 81, 91, 146, 314], [87, 401, 99, 31, 138, 384]], lava: [[388, 310, 19, 45, 419, 239], [366, 310, 21, 46, 418, 238], [187, 401, 35, 9, 409, 283]], guitar: [[325, 207, 41, 96, 421, 283], [281, 207, 43, 98, 420, 282], [223, 401, 12, 9, 432, 283]], mug: [[0, 401, 47, 40, 200, 384], [433, 310, 49, 42, 199, 383]], corn: [[272, 310, 50, 54, 291, 369], [219, 310, 52, 56, 290, 368]], stack: [[151, 310, 67, 57, 472, 399], [81, 310, 69, 59, 471, 398]], room: [[0, 0, 123, 206, 14, 211]], dares: [[145, 207, 135, 99, 136, 205]], today: [[323, 310, 42, 49, 273, 254]], tree: [[0, 207, 144, 102, 470, 204]], binder: [[408, 310, 24, 43, 353, 241]] },
    p: { radio: [[164, 239, 40, 38, 203, 426], [0, 284, 42, 12, 202, 452]], juke: [[188, 0, 92, 137, 270, 330], [93, 0, 94, 138, 269, 329], [271, 239, 111, 30, 259, 448]], wash: [[179, 147, 60, 57, 132, 407], [116, 147, 62, 58, 131, 406], [418, 239, 80, 12, 122, 463]], lava: [[106, 239, 16, 40, 215, 311], [123, 239, 18, 40, 214, 310], [43, 284, 32, 9, 204, 350]], mug: [[383, 239, 34, 30, 63, 459], [234, 239, 36, 32, 62, 458]], corn: [[436, 147, 40, 44, 304, 448], [356, 147, 42, 46, 303, 447], [205, 239, 28, 37, 293, 466]], stack: [[299, 147, 56, 47, 265, 466], [240, 147, 58, 49, 264, 465]], binder: [[142, 239, 21, 38, 157, 312]], room: [[0, 0, 92, 146, 38, 318], 0, [281, 0, 107, 125, 31, 350]], dares: [[389, 0, 114, 91, 50, 202]], today: [[399, 147, 36, 45, 182, 228]], tree: [[0, 147, 115, 91, 236, 202]], pane: [[0, 239, 105, 44, 148, 124]] }
};
// The radio: the middle of its knob, and where the lights on its dial start.
const RADIO = { w: { knob: [25.5, 24.1], dial: [20.5, 14] }, p: { knob: [29, 26.6], dial: [23, 16] } };
let denPic = null, lamps9 = new Map(), night9 = null;           // the room as it was last painted, the light that falls on what you point at, and what it looks like with the lamp off
const toy9 = { wob: {}, bits: [], held: null, turn: 0, chain: { x: 0, y: 0, vx: 0, vy: 0, held: false, armed: true }, strings: [0, 0, 0, 0, 0, 0], chord: 0, wash: 0, lava: 0, flash: 0, over: '', lit: {}, show: 0, song: 0, at: 0, notes: 0, dim: null };
// From the picture of the room to the screen.
function denMap() { const z = denPlan(), full = z.wide ? 760 : 400, k = Math.max(1, W / z.u / full); return { u: z.u * k, X: x => W / 2 + (x - full / 2) * z.u * k, Y: y => (y + z.up) * z.u * k }; }
let sign9 = null;
const signAt = () => { if (!sign9 || sign9.key !== W + 'x' + HH + mode) { const r = $('say').getBoundingClientRect(); sign9 = { key: W + 'x' + HH + mode, left: r.left, right: r.right, bottom: r.bottom }; } return sign9; };
const propBox = id => { const m = denMap(), r = PROPS[shape9()][id]; if (!r) return r; const b = { x: m.X(r[0]), y: m.Y(r[1]), w: r[2] * m.u, h: r[3] * m.u, u: m.u };
    // Where the sign hangs in front of the lamp, the chain is long enough to come out under it.
    if (id === 'chain') { const s = signAt(), low = Math.max(HH < 480 ? 42 : 50, b.x + 20 > s.left && b.x - 20 < s.right ? s.bottom : 0) + 24; b.h = Math.max(b.h, low - b.y); } return b; };
const chainEnd = () => { const b = propBox('chain'), c = toy9.chain; return [b.x + c.x * b.u, b.y + b.h + c.y * b.u]; };

// ---------- how loud things are, in one place
const musicNow = () => quiet || muted ? 0 : dials.music;
const keepDials = () => store(() => { localStorage.setItem('house-edge-dials', JSON.stringify(dials)); localStorage.setItem('house-edge-mute', muted ? '1' : '0'); localStorage.setItem('house-edge-music', quiet ? '0' : '1'); });
function setMusic(v) { v = clamp(Math.round(v * 20) / 20, 0, 1); quiet = v === 0; if (v) { dials.music = v; if (muted) { muted = false; dials.sound ||= 1; } } wake(); setMute(); keepDials(); wakeMusic(); showDials(); }
function setSound(v) { v = clamp(Math.round(v * 20) / 20, 0, 1); dials.sound = v; if (v && muted) muted = false; wake(); setMute(); keepDials(); showDials(); }
function nextSong() { station = (station + 1) % STATIONS.length; keep(b => { b.station = station; }); if (!musicNow()) setMusic(dials.music || 0.7); toy9.song = 2.6; showDials(); }
const setDark = on => { keep(b => { b.dark = on; }); click(1.2, 0.8); tone(on ? 300 : 500, on ? 180 : 700, 0.07, 0.2, 'square'); buzz([18, 10, 8]); showDials(); };

// ---------- the plain panel
const percent = v => Math.round(v * 100) + '%', ON = v => v ? 'on' : 'off';
function showDials() {
    $('vol-music').value = musicNow() * 100; $('vol-sound').value = (muted ? 0 : dials.sound) * 100; $('at-music').textContent = percent(musicNow()); $('at-sound').textContent = percent(muted ? 0 : dials.sound);
    $('set-song').textContent = 'Song: ' + STATIONS[station][1]; $('set-lamp').textContent = 'Lamp: ' + ON(!book.dark); $('set-buzz').textContent = 'Vibration: ' + ON(dials.buzz); $('set-shake').textContent = 'Screen shake: ' + ON(dials.shake);
}
function openDials() { if ($('settings').open) return; wake(); showDials(); $('settings').showModal(); click(1, 0.75); buzz(8); }
$('mute').addEventListener('click', openDials); $('dials').addEventListener('click', openDials);
$('vol-music').addEventListener('input', e => { setMusic(e.target.value / 100); if (often('dial', 0.03)) click(0.4, 1.4); });
$('vol-sound').addEventListener('input', e => { setSound(e.target.value / 100); if (often('dial', 0.06)) clay(1, 0.8); });
$('set-song').addEventListener('click', () => { nextSong(); click(1); });
$('set-lamp').addEventListener('click', () => setDark(!book.dark));
$('set-buzz').addEventListener('click', () => { dials.buzz = !dials.buzz; keepDials(); showDials(); click(1); buzz(20); });
$('set-shake').addEventListener('click', () => { dials.shake = !dials.shake; keepDials(); showDials(); click(1); });
$('set-done').addEventListener('click', () => { click(0.8); $('settings').close(); });

// ---------- hands. Each one is a button over the thing itself, so a keyboard can reach it too.
const jolt9 = (id, much = 1) => { toy9.wob[id] = Math.min(1.6, (toy9.wob[id] || 0) * 0.5 + much); };
const pluck = (f, v = 1) => { tone(f, f * 0.998, 1.3, 0.2 * v, 'triangle'); tone(f * 2, f * 1.997, 0.6, 0.07 * v); tone(f * 3, f * 2.99, 0.25, 0.03 * v); hiss(3400, 2200, 0.012, 0.3 * v, 3); };
const CHORDS = [[98, 123.5, 147, 196, 247, 392], [82.4, 123.5, 164.8, 196, 247, 329.6], [130.8, 164.8, 196, 261.6, 329.6, 392], [146.8, 220, 293.7, 370, 440, 587.3]];
function strum(n) { if (toy9.strings[n] > 0.85) return; toy9.strings[n] = 1; pluck(CHORDS[toy9.chord][n]); buzz(5); jolt9('guitar', 0.12); }
const spray = (id, n, kind, up = 90) => { const r = PROPS[shape9()][id], low = calm.matches ? 0.3 : 1; for (let i = 0; i < n * low; i++) toy9.bits.push({ kind, x: r[0] + r[2] * rand(0.3, 0.7), y: r[1] + r[3] * 0.2, vx: rand(-34, 34), vy: -rand(0.5, 1) * up, t: 0, life: rand(0.8, 1.4), turn: rand(0, 6), s: rand(0.7, 1.2) }); };
const DOES = {
    juke() { nextSong(); jolt9('juke', 0.7); thunk(0.9); clay(2, 0.7, 0.05); [0, 4, 7].forEach((n, i) => tone(392 * 2 ** (n / 12), 392 * 2 ** (n / 12), 0.16, 0.12, 'square', 0.08 + i * 0.06)); buzz([12, 30, 16]); spray('juke', 5, 'note', 70); },
    corn() { const n = 4 + Math.floor(Math.random() * 4); jolt9('corn', 1); spray('corn', n, 'corn', 120); for (let i = 0; i < n; i++) { hiss(rand(1400, 2600), 700, 0.03, 0.7, 2, 'bandpass', i * rand(0.03, 0.07)); tone(rand(500, 800), 260, 0.03, 0.2, 'square', i * 0.05); } buzz(12); },
    wash() { toy9.wash = toy9.wash > 0 ? 0 : 6; jolt9('wash', 0.5); click(1.2, 0.8); if (toy9.wash) tone(70, 120, 0.7, 0.35, 'sawtooth'); else { tone(120, 50, 0.5, 0.3, 'sawtooth'); thunk(0.6); } buzz(14); },
    lava() { toy9.lava = 1; jolt9('lava', 0.6); for (let i = 0; i < 4; i++) tone(rand(180, 260), rand(380, 520), 0.14, 0.2, 'sine', i * 0.11); spray('lava', 4, 'drop', 40); buzz(8); },
    mug() { jolt9('mug', 1); tone(1900, 1860, 0.3, 0.16, 'triangle'); tone(3150, 3100, 0.16, 0.07); hiss(3000, 2400, 0.02, 0.5, 3); spray('mug', 5, 'steam', 26); buzz(8); },
    stack() { jolt9('stack', 1); clay(5, 0.9, 0.12); buzz([6, 14, 6, 14, 6]); },
    pane() { toy9.flash = 1; hiss(260, 60, 1.6, 0.7, 0.5, 'lowpass', 0.35); tone(70, 38, 1.1, 0.4, 'sine', 0.35); buzz([0, 350, 40, 30, 60]); },
    guitar() { toy9.chord = (toy9.chord + 1) % CHORDS.length; for (let i = 0; i < 6; i++) setTimeout(() => { if (mode === 'lobby') strum(i); }, i * 32); },
    chain() { const c = toy9.chain; c.vy += 260; c.vx += rand(-60, 60); setDark(!book.dark); },
    radio() {}
};
function radioTo(v) { const was = musicNow(); setMusic(v); toy9.show = 1.4; if (musicNow() === was) return; click(musicNow() ? 0.6 : 1.1, musicNow() ? 1.2 + musicNow() * 0.3 : 0.7); buzz(musicNow() ? 4 : 14); }
function propHands(b, id) {
    const from = {}; let held = null;
    b.addEventListener('pointerdown', e => {
        wake(); held = e.pointerId; try { b.setPointerCapture(held); } catch (x) {} from.x = e.clientX; from.y = e.clientY; from.v = musicNow(); from.n = null;
        if (id === 'radio') { toy9.show = 1.4; jolt9('radio', 0.15); click(0.5); } else if (id === 'chain') { toy9.chain.held = [e.clientX, e.clientY]; const [x, y] = chainEnd(); from.dx = x - e.clientX; from.dy = y - e.clientY; click(0.4, 1.6); } else if (id === 'guitar') { toy9.chord = (toy9.chord + 1) % CHORDS.length; from.did = false; }
    });
    b.addEventListener('pointermove', e => {
        if (held !== e.pointerId) return;
        if (id === 'radio') radioTo(from.v + (e.clientX - from.x - (e.clientY - from.y)) / 150);
        if (id === 'chain') toy9.chain.held = [e.clientX + from.dx, e.clientY + from.dy];
        // Your finger goes over the strings one by one.
        if (id === 'guitar') { const r = b.getBoundingClientRect(), n = clamp(Math.floor((e.clientX - r.left) / r.width * 6), 0, 5); if (from.n == null) from.n = n; if (n !== from.n) { const s = Math.sign(n - from.n); for (let i = from.n + s; ; i += s) { strum(i); if (i === n) break; } from.n = n; from.did = true; } }
    });
    const up = e => { if (held !== e.pointerId) return; held = null; if (id === 'chain') { const c = toy9.chain; if (c.held && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6 && c.armed && e.type === 'pointerup') { c.held = false; DOES.chain(); } c.held = false; c.armed = true; click(0.4, 1.2); } };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    // A press of a key, or a tap that did not turn into anything else.
    b.addEventListener('click', e => { wake(); if (id === 'chain' && e.detail) return; if (id === 'guitar' && from.did && e.detail) { from.did = false; return; } DOES[id](); });
    if (id === 'radio') {
        b.setAttribute('role', 'slider'); b.setAttribute('aria-valuemin', 0); b.setAttribute('aria-valuemax', 100); const told = () => { b.setAttribute('aria-valuenow', Math.round(musicNow() * 100)); b.setAttribute('aria-valuetext', percent(musicNow())); }; told();
        b.addEventListener('keydown', e => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); radioTo(musicNow() + d * 0.05); told(); } }); b.addEventListener('pointermove', told);
    }
}
// Only what can be seen, and nothing in the way of the buttons that matter. The chain, the lava lamp and the mug are small and lie over bigger ones, so they go on top.
function propButtons(taken) {
    sign9 = null;
    const sign = $('say').getBoundingClientRect(), foot = Math.min(denPlan().foot * grid(), denFoot) - 2, out = [];
    for (const id in PROPS[shape9()]) {
        const r = propBox(id), chain = id === 'chain'; let x0 = chain ? r.x - 20 : r.x, x1 = chain ? r.x + 20 : r.x + r.w, y0 = chain ? r.y + r.h - 22 : r.y, y1 = chain ? r.y + r.h + 26 : r.y + r.h; x0 = Math.max(0, x0); x1 = Math.min(W, x1); y0 = Math.max(y0, HH < 480 ? 42 : 50); y1 = Math.min(y1, foot);
        if (x0 < sign.right && x1 > sign.left) y0 = Math.max(y0, sign.bottom + 2); const cut = s => { if (s.x < x1 && s.x + s.width > x0 && s.y < y1 && s.y + s.height > y0) { const sides = [[s.x - x0, () => { x1 = s.x; }], [x1 - s.x - s.width, () => { x0 = s.x + s.width; }], [(s.y - y0) * (x1 - x0) / Math.max(1, y1 - y0), () => { y1 = s.y; }], [(y1 - s.y - s.height) * (x1 - x0) / Math.max(1, y1 - y0), () => { y0 = s.y + s.height; }]].sort((a, b) => b[0] - a[0]); sides[0][1](); } }, small = chain || id === 'lava'; const near = small ? [] : id === 'mug' ? taken.filter(s => s.spot !== 'room') : taken; for (const s of near) cut(s);
        if (x1 - x0 < 18 || y1 - y0 < 18) continue; const w = Math.max(40, x1 - x0), h = Math.max(40, y1 - y0), x = clamp((x0 + x1) / 2 - w / 2, 0, W - w), y = Math.min((y0 + y1) / 2 - h / 2, foot - h), b = document.createElement('button'); if (near.some(s => x + w / 2 > s.x && x + w / 2 < s.x + s.width && y + h / 2 > s.y && y + h / 2 < s.y + s.height)) continue;
        b.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;touch-action:none`; b.dataset.prop = id; if (small || id === 'mug') b.style.zIndex = 1; b.setAttribute('aria-label', PROP_NAMES[id]); propHands(b, id); out.push(b);
    } return out;
}

// ---------- drawing them into the picture of the room, so the cards on the table stay in front of them
const piece = (c, [a, b, w, h, x, y]) => c.drawImage(shots['loose-' + shape9()], a, b, w, h, x, y, w, h);
// Light on the thing itself: its own shape, brighter towards the top, and a little of it spilling onto what is behind.
function lampOn(id) {
    const key = shape9() + id; let k = lamps9.get(key); if (k) return k; const [cut, , front] = LOOSE[shape9()][id], [, , w, h, x, y] = cut, pad = 10, make = () => { const n = document.createElement('canvas'); n.width = w + pad * 2; n.height = h + pad * 2; const c = n.getContext('2d'); c.translate(pad - x, pad - y); return [n, c]; }, [on, c] = make(), [spill, d] = make();
    piece(c, cut); if (front) { c.globalCompositeOperation = 'destination-out'; piece(c, front); } c.globalCompositeOperation = 'source-in'; const f = c.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, '#8a7450'); f.addColorStop(1, '#4e3c28'); c.fillStyle = f; c.fillRect(x, y, w, h);
    d.shadowColor = '#ffc46a'; d.shadowBlur = 9; piece(d, cut); d.shadowColor = '#0000'; d.globalCompositeOperation = 'destination-out'; piece(d, cut); if (front) piece(d, front);
    lamps9.set(key, k = { on, spill, x: x - pad, y: y - pad }); return k;
}
function lightUp(c, id, a) { const k = lampOn(id); c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'color-dodge'; c.drawImage(k.on, k.x, k.y); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * 0.55; c.drawImage(k.spill, k.x, k.y); c.restore(); }
const pointedAt = () => { const b = document.activeElement; return toy9.over || b && b.closest('#pockets') && b.matches(':focus-visible') && (b.dataset.spot || b.dataset.prop) || ''; };
$('pockets').addEventListener('pointerover', e => { const b = e.target.closest('button'); toy9.over = b && (b.dataset.spot || b.dataset.prop) || ''; }); $('pockets').addEventListener('pointerout', () => { toy9.over = ''; });
function nightTime() {
    const z = denPlan(), key = [W, HH, z.up].join(); if (night9 && night9.key === key) return night9; const w = Math.ceil(W / z.u), h = Math.ceil(HH / z.u), full = z.wide ? 760 : 400, ox = W / 2 / z.u - full / 2, make = () => { const k = document.createElement('canvas'); k.width = w; k.height = h; return [k, k.getContext('2d')]; }, [dark, c] = make(), [warm, d] = make();
    c.fillStyle = 'rgba(9,8,38,0.76)'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-out'; d.globalCompositeOperation = 'lighter';
    for (const [x, y, r, a, t] of GLOWS[shape9()]) { const X = ox + x, Y = z.up + y; let f = c.createRadialGradient(X, Y, 0, X, Y, r); f.addColorStop(0, `rgba(0,0,0,${a})`); f.addColorStop(0.45, `rgba(0,0,0,${a * 0.6})`); f.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = f; c.fillRect(X - r, Y - r, r * 2, r * 2); const q = r * 1.5; f = d.createRadialGradient(X, Y, 0, X, Y, q); f.addColorStop(0, t + '38'); f.addColorStop(1, t + '00'); d.fillStyle = f; d.fillRect(X - q, Y - q, q * 2, q * 2); }
    return night9 = { key, dark, warm, w: w * z.u, h: h * z.u };
}
function stepProps(dt) {
    const t = toy9, c = t.chain, m = denMap(); for (const id in t.wob) { t.wob[id] *= Math.exp(-dt * 5); if (t.wob[id] < 0.01) delete t.wob[id]; } const at = pointedAt(); if (at) t.lit[at] ||= 0; for (const id in t.lit) { t.lit[id] += ((id === at ? 1 : 0) - t.lit[id]) * (1 - Math.exp(-dt * (id === at ? 22 : 12))); if (id !== at && t.lit[id] < 0.02) delete t.lit[id]; }
    t.show = Math.max(0, t.show - dt); t.song = Math.max(0, t.song - dt); t.lava = Math.max(0, t.lava - dt * 0.4); t.flash = Math.max(0, t.flash - dt * 1.7); t.strings = t.strings.map(s => Math.max(0, s - dt * 1.1)); const v = musicNow(); t.turn += (v - t.turn) * (1 - Math.exp(-dt * 18));
    if (t.wash > 0) { t.wash = Math.max(0, t.wash - dt); if (often('wash', 0.24)) { tone(rand(68, 84), 46, 0.12, 0.3); hiss(500, 260, 0.1, 0.25, 0.8, 'lowpass'); if (!calm.matches && Math.random() < 0.6) spray('wash', 1, 'bubble', 26); } }
    // The chain: a weight on a line that only gives a little.
    const b = propBox('chain'); if (c.held) { let x = (c.held[0] - b.x) / b.u, y = (c.held[1] - b.y - b.h) / b.u, far = Math.hypot(x, y); const most = 17, k = far > 0 ? most * (1 - Math.exp(-far / most)) / far : 0; const was = Math.floor(Math.hypot(c.x, c.y) / 4); c.vx = c.vy = 0; c.x = x * k; c.y = Math.max(-6, y * k); const n = Math.floor(Math.hypot(c.x, c.y) / 4); if (n > was && c.armed) click(0.35, 1.4 + n * 0.12); if (c.armed && c.y > 9) { c.armed = false; setDark(!book.dark); } }
    else for (let i = 0; i < 4; i++) { const h = dt / 4; c.vx += (-c.x * 60 - c.vx * 2.2) * h; c.vy += (-c.y * 420 - c.vy * 12) * h; c.x += c.vx * h; c.y += c.vy * h; }
    if (v && !calm.matches && (t.notes += dt) > 1.6) { t.notes = 0; const r = PROPS[shape9()].radio; t.bits.push({ kind: 'note', x: r[0] + 12, y: r[1] + 14, vx: rand(-9, -2), vy: -rand(13, 20), t: 0, life: 1.7, turn: rand(0, 6), s: 0.8 }); }
    for (const p of t.bits) { p.t += dt; const g = { corn: 260, drop: -10 }[p.kind] || 0; p.vy += g * dt; if (p.kind === 'bubble' || p.kind === 'steam') { p.vx *= Math.exp(-dt * 2); p.vy *= Math.exp(-dt * 0.8); } p.x += (p.vx + (p.kind === 'note' ? Math.sin(p.t * 6 + p.turn) * 10 : 0)) * dt; p.y += p.vy * dt; } t.bits = t.bits.filter(p => p.t < p.life);
}
function drawBit(c, p) {
    const k = p.t / p.life, x = Math.round(p.x), y = Math.round(p.y), dot = (a, b, r, t) => { c.fillStyle = t; c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); }; c.globalAlpha = Math.min(1, (1 - k) * 3);
    if (p.kind === 'corn') { for (const [r, t] of [[1, INK], [0, '#fff3d0']]) for (const [a, b, q] of [[-1.8, 0, 2.2], [1.6, -1, 2.4], [0.4, 1.8, 2]]) dot(x + a, y + b, q + r, t); dot(x + 0.4, y + 0.8, 0.9, '#e8b04a'); }
    else if (p.kind === 'note') { for (const [r, t] of [[1, INK], [0, '#ffe27a']]) { c.fillStyle = t; dot(x - 2, y + 3, 2.2 + r, t); c.fillRect(x - 1 - r, y - 5 - r, 1.6 + r * 2, 8 + r * 2); c.fillRect(x - 1 - r, y - 5 - r, 5 + r * 2, 2 + r * 2); } }
    else if (p.kind === 'bubble') { c.strokeStyle = '#dff0ff'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 2.6 * p.s, 0, 7); c.stroke(); c.fillStyle = '#fff'; c.fillRect(x - 1, y - 2, 1, 1); }
    else if (p.kind === 'drop') { dot(x, y, 3 * p.s, INK); dot(x, y, 2.1 * p.s, '#ff9a3a'); }
    else { c.globalAlpha *= 0.4; dot(x + Math.sin(p.t * 5 + p.turn) * 2, y, 2 + k * 3, '#fff6ea'); }
    c.globalAlpha = 1;
}
let live9 = null;
// The radio stands on its cardboard box: its shadow stays there, whatever the music does to the rest of it.
function drawRadio(c, cut, shadow, glow) {
    const t = toy9, v = t.turn, [, , w, h, x, y] = cut, { knob: [kx, ky], dial: [dx, dy] } = RADIO[shape9()], j = (t.wob.radio || 0) * Math.sin(now * 40), pump = v && !calm.matches ? Math.max(0, Math.sin(now * 7)) * v * 0.012 : 0;
    piece(c, shadow); c.save(); c.translate(x + w / 2, y + h); c.rotate(j * 0.05); c.scale(1 - pump, 1 + pump * 2); c.translate(-x - w / 2, -y - h); piece(c, cut);
    for (let i = 0; i < 6; i++) { c.fillStyle = v > (i + 0.2) / 6.4 ? i > 3 ? '#ff7a4a' : '#ffce54' : '#4a3040'; c.fillRect(x + dx + i * 2, y + dy, 1, 3); } const a = -2.3 + v * 4.6, X = x + kx, Y = y + ky; c.strokeStyle = '#3a140c'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(X + Math.sin(a), Y - Math.cos(a)); c.lineTo(X + Math.sin(a) * 4, Y - Math.cos(a) * 4); c.stroke(); if (glow) lightUp(c, 'radio', glow); c.restore();
}
function drawProps(t9) {
    if (!denPic || !sheet3.ready) return; const dt = clamp(now - toy9.at, 0, 0.05); toy9.at = now; toy9.dt = dt; stepProps(dt); if (!live9 || live9.width !== denPic.width || live9.height !== denPic.height) { live9 = document.createElement('canvas'); live9.width = denPic.width; live9.height = denPic.height; }
    const c = live9.getContext('2d'), m = denMap(), one = 1 / denPlan().u; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.drawImage(denPic, 0, 0); const P = PROPS[shape9()], t = toy9;
    c.save(); c.imageSmoothingEnabled = false; c.translate(Math.round(m.X(0) * one), Math.round(m.Y(0) * one)); c.scale(m.u * one, m.u * one);
    if (t.flash > 0 && P.pane) { const [x, y, w, h] = P.pane; c.save(); c.beginPath(); c.rect(x + 4, y + 4, w - 8, h - 6); c.clip(); c.globalAlpha = (t.flash > 0.72 || t.flash < 0.6 && t.flash > 0.4 ? 0.8 : 0.15) * Math.min(1, t.flash * 2); c.fillStyle = '#d6e2ff'; c.fillRect(x, y, w, h); c.restore(); }
    const front = denSpots().filter(q => q.id === 'deck' || q.id === 'level');       // cards standing in front of something: that stays still behind them
    // Only the thing itself moves: what is behind it is put back first, and what stands in front of it goes on again after.
    for (const id in LOOSE[shape9()]) {
        const [cut, back, over] = LOOSE[shape9()][id], glow = t.lit[id] || 0; let a = back && P[id] ? (t.wob[id] || 0) + (id === 'wash' && t.wash ? 0.35 : 0) : 0; if (id === 'radio') { drawRadio(c, cut, back, glow); continue; } if (a) { const [x, y, w, h] = P[id]; if (front.some(q => q.x < m.X(x + w) && q.x + q.w > m.X(x) && q.y < m.Y(y + h) && q.y + q.h > m.Y(y))) a = 0; }
        if (a < 0.02 || calm.matches) { if (glow) lightUp(c, id, glow); continue; } const [, , w, h, x, y] = cut, s = Math.sin(now * (id === 'wash' ? 42 : 30)) * a, bx = x + w / 2, by = y + h;
        piece(c, back); c.save(); c.translate(bx, by); c.transform(1, 0, id === 'stack' || id === 'guitar' ? s * 0.05 : s * 0.02, 1, id === 'wash' ? s * 1.6 : 0, 0); c.scale(1 + s * 0.045, 1 - s * 0.06); c.translate(-bx, -by); piece(c, cut); if (glow) lightUp(c, id, glow); c.restore(); if (over) piece(c, over);
    }
    // The beam under the lamp falls on all of it, and is gone before it gets to the table.
    { const [x, y] = SHOT[shape9()].bulb, f = tone => { const g = c.createLinearGradient(0, y + 4, 0, y + 236); g.addColorStop(0, tone); g.addColorStop(0.4, tone); g.addColorStop(1, tone.slice(0, 7) + '00'); return g; }; c.globalCompositeOperation = 'lighter'; for (const [a, tone] of [[150, '#ffd8960a'], [112, '#ffd8960c'], [76, '#ffd89610']]) bits2.poly(c, f(tone), x - 20, y + 4, x + 20, y + 4, x + a, y + 236, x - a, y + 236); c.globalCompositeOperation = 'source-over'; }
    // The jukebox lights chase each other while it changes the record, and the lava lamp swells.
    c.globalCompositeOperation = 'lighter'; const shine = (x, y, r, tone, a) => { const f = c.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, tone); f.addColorStop(1, tone.slice(0, 7) + '00'); c.globalAlpha = a; c.fillStyle = f; c.fillRect(x - r, y - r, r * 2, r * 2); };
    if (t.song > 0) { const [x, y, w, h] = P.juke, q = t.song * 5; shine(x + w / 2 + Math.cos(q) * w * 0.4, y + h * 0.4 + Math.sin(q) * h * 0.34, w * 0.42, ['#ff5a9a', '#ffd04a', '#5affc0'][Math.floor(q) % 3], Math.min(0.6, t.song)); } if (t.lava > 0) { const [x, y, w, h] = P.lava; shine(x + w / 2, y + h / 2, h * (0.8 + Math.sin(now * 7) * 0.1), '#ff9a3a', t.lava * 0.7); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    // Strings that are still ringing.
    if (P.guitar && t.strings.some(Boolean)) { const [x, y] = P.guitar; t.strings.forEach((s, i) => { if (!s) return; c.strokeStyle = '#fff3d0'; c.globalAlpha = s; c.lineWidth = 0.7; c.beginPath(); for (let k = 0; k <= 10; k++) { const e = Math.sin(k / 10 * Math.PI) * Math.sin(now * 70 + i) * s * 2.4; c.lineTo(x + 28.5 - k * 0.55 + (i - 2.5) * 0.8 + e, y + 12 + k * 5.4); } c.stroke(); }); c.globalAlpha = 1; }
    // The chain.
    { const [x, y] = P.chain, h = propBox('chain').h / m.u, q = t.chain, ex = x + q.x, ey = y + h + q.y, n = Math.round(h / 3.4), at = i => { const k = i / n; return [mix(x, ex, k * k * 0.5 + k * 0.5), mix(y, ey, k)]; }; for (const [r, tone] of [[1.9, INK], [1.1, '#ffdf80']]) { c.fillStyle = tone; for (let i = 0; i <= n; i++) { const [a, b] = at(i); c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); } } bits2.ball(c, ex, ey + 3, 5.4, INK, INK, INK); bits2.ball(c, ex, ey + 3, 4.4, ...(t.lit.chain > 0.4 ? ['#ffffff', '#ffd45e', '#b87a20'] : ['#fff6c8', '#e0a02c', '#7a4a10'])); }
    for (const p of t.bits) drawBit(c, p); c.restore(); gl.bindTexture(gl.TEXTURE_2D, t9.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, live9);
}
function nightOver() {
    const c = o2, t = toy9, dt = t.dt || 0;
    // Lamp off: blue, except round what has a light of its own.
    t.dim ??= book.dark ? 1 : 0; t.dim += ((book.dark ? 1 : 0) - t.dim) * (calm.matches ? 1 : 1 - Math.exp(-dt * 16)); if (t.dim > 0.01) { const n = nightTime(); c.save(); c.imageSmoothingEnabled = false; c.globalAlpha = t.dim; c.drawImage(n.dark, 0, 0, n.w, n.h); c.globalCompositeOperation = 'lighter'; c.drawImage(n.warm, 0, 0, n.w, n.h); c.restore(); }
}
function propWords() {
    const say2 = (id, text, a, more) => { const b = propBox(id); if (!b) return; const z = HH < 480 ? 14 : W < 700 ? 15 : 19; o2.globalAlpha = Math.min(1, a * 3); o2.font = z + 'px House, Georgia'; const half = o2.measureText(text).width / 2 + 14; label(text, clamp(b.x + b.w / 2, half, W - half), Math.max(b.y - z * 0.4, 70), z, 'gold', more); o2.globalAlpha = 1; };
    if (toy9.show > 0) say2('radio', musicNow() ? 'Music ' + percent(musicNow()) : 'Music off', toy9.show); if (toy9.song > 0) say2('juke', STATIONS[station][1], toy9.song);
}
