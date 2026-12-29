'use strict';
// House Edge: sound, and the sparks, rings, numbers and lightning drawn over the table. Shares its names with house-edge.html.
// ---------- sound: everything is made here, there are no files
let ac = null, out = null, noise = null, muted = false;
try { muted = localStorage.getItem('house-edge-mute') === '1'; } catch (e) {}
// Set in the panel, or on the radio.
const dials = { music: 0.7, sound: 1, buzz: true, shake: true };
try { const d = JSON.parse(localStorage.getItem('house-edge-dials')) || {}; for (const k of ['music', 'sound']) if (typeof d[k] === 'number' && d[k] >= 0 && d[k] <= 1) dials[k] = d[k]; for (const k of ['buzz', 'shake']) if (typeof d[k] === 'boolean') dials[k] = d[k]; } catch (e) {}
const loudness = () => muted ? 0 : 0.55 * dials.sound ** 2;
function wake() { if (ac) { if (ac.state !== 'running') ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); const lim = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = loudness(); out.connect(lim).connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
const heard = {};
function env(v, t, len) { const n = ac.createGain(); n.gain.setValueAtTime(v, t); n.gain.exponentialRampToValueAtTime(0.0008, t + len); n.connect(out); return n; }
function tone(f, to, len, v, type = 'sine', wait = 0) { if (!ac || muted) return; const t = ac.currentTime + wait, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len); o.connect(env(v, t, len)); o.start(t); o.stop(t + len); }
function hiss(f, to, len, v, q = 1, type = 'bandpass', wait = 0) { if (!ac || muted) return; const t = ac.currentTime + wait, s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len); s.connect(b).connect(env(v, t, len)); s.start(t, Math.random() * 0.4); s.stop(t + len); }
const often = (k, gap) => { if (now - (heard[k] ?? -9) < gap) return false; heard[k] = now; return true; };
// Time all but stops for a moment on a big hit. Small ones do not, and big ones only every so often: with a crowd on the table it would
// happen all the time, and look like the game was skipping. The rare ones that are meant to be long ask for it.
const FREEZE_GAP = 2.5; let frozeAt = -9; const freeze = (n, long) => { if (!long && (n < 0.1 || now - frozeAt < FREEZE_GAP)) return; frozeAt = now; slow = Math.max(slow, n); };
// Clay chips: a click with some weight under it, and another as they settle.
function clay(n = 1, v = 1, wait = 0) { for (let i = 0; i < n; i++) { const t = wait + i * 0.042 + (i ? rand(0, 0.012) : 0), k = rand(0.92, 1.08); hiss(2100 * k, 1200, 0.018, 0.85 * v, 3.5, 'bandpass', t); hiss(820 * k, 520, 0.035, 0.7 * v, 5, 'bandpass', t); tone(330 * k, 190, 0.045, 0.3 * v, 'sine', t); v *= 0.72; } }
const buzz = n => { try { if (!muted && dials.buzz) navigator.vibrate?.(n); } catch (e) {} };

// ---------- effects on the second canvas
let bits = [], rings = [], bolts = [], nums = [], cuts = [];
const puff = (p, n, color, speed = 5, up = 4) => { for (let i = 0; i < n && bits.length < 380; i++) bits.push({ p: [p[0], p[1] + 0.2, p[2]], v: [rand(-1, 1) * speed, rand(0.2, 1) * up, rand(-1, 1) * speed], life: rand(0.3, 0.75), t: 0, color, s: rand(0.05, 0.13) }); };
const screenBurst = (x, y, n, color, speed = 420) => { for (let i = 0; i < n; i++) { const a = rand(0, 6.3), s = rand(0.2, 1) * speed; bits.push({ flat: true, p: [x, y], v: [Math.cos(a) * s, Math.sin(a) * s], life: rand(0.4, 1), t: 0, color, s: rand(2, 6) }); } };
const SHINE = ['#fff', '#8fe9ff', '#ff9df2', '#ffd447', '#b6ff9d'];
function happen(e) {
    const w = e.what;
    if (w === 'throw') { hiss(700, 3200, 0.16, 0.5, 1.2); if (e.finish) tone(1400, 2600, 0.18, 0.05, 'triangle'); buzz(8); }
    if (w === 'thock') { if (often('thock', 0.02)) { hiss(e.heavy ? 500 : 2100, 260, 0.07, 0.9, 0.8); tone(e.heavy ? 130 : 260, 60, 0.12, 0.6); } puff(e.p, 5, '#fff3d6', 4, 4); freeze(e.heavy ? 0.09 : 0.045); shake = Math.max(shake, e.heavy ? 0.9 : 0.35); buzz(e.heavy ? 30 : 14); }
    if (w === 'pierce') { const l = Math.hypot(e.v[0], e.v[2]) || 1; cuts.push({ p: e.p, d: [e.v[0] / l, e.v[2] / l], t: 0 }); nums = nums.filter(n => !n.cut); nums.push({ p: [e.p[0], e.p[1] + 0.9, e.p[2]], n: e.n === 1 ? 'Pierce' : 'Pierce x' + e.n, t: 0, cut: true, big: e.n > 1 }); tone(1300 + e.n * 380, 700 + e.n * 200, 0.12, 0.16, 'sawtooth'); hiss(4200 + e.n * 900, 7000, 0.09, 0.5, 2); }
    if (w === 'kill') { if (now - comboAt > 1.1) combo = 0; combo++; comboAt = now; puff(e.p, 7, '#fff', 5, 5); if (often('kill', 0.03)) tone(330 * 2 ** (Math.min(combo, 16) * 2 / 12), 340 * 2 ** (Math.min(combo, 16) * 2 / 12), 0.12, 0.1, 'triangle'); if (e.type === 'big') { freeze(0.12); shake = 1.4; } if (H.BOSS.includes(e.type)) { freeze(0.32, true); shake = 2.4; puff(e.p, 60, '#ffce54', 9, 12); puff(e.p, 40, '#fff', 7, 10); hiss(700, 40, 1.1, 1.2, 0.5, 'lowpass'); tone(98, 26, 1.2, 1); buzz([60, 40, 120]); } if (e.type === 'steel') hiss(4200, 2600, 0.12, 0.4, 6); }
    if (w === 'knock' && often('knock', 0.04)) tone(420, 180, 0.06, 0.25, 'square');
    if (w === 'clack' && often('clack', 0.025)) { hiss(rand(2400, 3800), 1500, 0.035, clamp(e.hard / 12, 0.1, 0.6), 5); }
    if (w === 'pay') { nums.push({ p: e.p, n: '+' + e.n, t: 0, gold: e.gold, big: e.n >= 6, chip: true }); if (e.loaded) { puff(e.p, 14, '#ffce54', 5, 8); rings.push({ p: e.p, r: 1.6, t: 0, life: 0.45, color: '#ffce54' }); } if (often('pay', 0.035)) { clay(e.n >= 6 ? 4 : e.n >= 3 ? 3 : 2, 0.9); tone(392 + e.n * 22, 400 + e.n * 22, 0.09, 0.07, 'triangle', 0.02); buzz(6); } }
    if (w === 'blast' && e.rock) { shake = 1.7; freeze(0.11); tone(70, 24, 0.7, 1); puff(e.p, 20, '#ffd447', 9, 10); }
    if (w === 'blast') { rings.push({ p: e.p, r: e.r, t: 0, life: 0.4, color: e.well ? '#b18bff' : '#ffb04a', fill: true }); puff(e.p, 26, '#ffb04a', 8, 9); puff(e.p, 12, '#ff5d3a', 6, 7); hiss(900, 60, 0.5, 1.3, 0.5, 'lowpass'); tone(120, 32, 0.45, 0.9); shake = Math.max(shake, 1.1); freeze(0.07); buzz(40); }
    if (w === 'frost') { rings.push({ p: e.p, r: e.r, t: 0, life: 0.6, color: '#8fe4ff', fill: true }); puff(e.p, 24, '#c9f5ff', 6, 5); for (let i = 0; i < 4; i++) tone(1800 + i * 420, 1700 + i * 420, 0.3, 0.07, 'sine', i * 0.03); hiss(5200, 7000, 0.25, 0.3, 2); }
    if (w === 'spark') { bolts.push({ path: e.path, t: 0 }); for (const p of e.path) puff(p, 4, '#fff27a', 5, 5); hiss(3000, 900, 0.2, 0.6, 3); tone(880, 110, 0.18, 0.2, 'sawtooth'); }
    if (w === 'well') { rings.push({ p: e.p, r: e.r, t: 0, life: 1.5, color: '#9a6bff', pull: true }); tone(60, 240, 1.4, 0.4); }
    if (w === 'combo') {
        nums = nums.filter(n => !n.pair && !n.cut); nums.push({ p: [e.p[0], Math.max(0.6, e.p[1]) + 0.6, e.p[2]], n: e.name + '!', t: -0.55, big: true, pair: true }); rings.push({ p: [e.p[0], 0, e.p[2]], r: 2.8, t: 0, life: 0.5, color: '#7dfcff' }); puff(e.p, 16, '#7dfcff', 7, 8); shake = Math.max(shake, 1); freeze(0.1); buzz([20, 15, 40]);
        hiss(1500, 700, 0.03, 1, 3); tone(140, 60, 0.18, 0.7); [0, 7, 12].forEach((n, i) => tone(494 * 2 ** (n / 12), 497 * 2 ** (n / 12), 0.16, 0.16, 'triangle', 0.03 + i * 0.05));
    }
    if (w === 'oil') { for (let i = 0; i < 5; i++) tone(rand(110, 190), rand(260, 380), 0.09, 0.35, 'sine', i * 0.05); hiss(700, 220, 0.3, 0.7, 1.2, 'lowpass'); puff(e.p, 18, '#1a1630', 5, 5); puff(e.p, 6, '#8f9bff', 4, 5); }
    if (w === 'fire') { hiss(500, 1500, 0.5, 1.1, 0.6); hiss(1800, 700, 0.9, 0.35, 0.8); tone(90, 50, 0.4, 0.7); rings.push({ p: e.p, r: e.r, t: 0, life: 0.4, color: '#ff8a2e', fill: true }); puff(e.p, 24, '#ff9a2e', 7, 9); buzz(30); }
    if (w === 'echo') { [0, 0].forEach((n, i) => { tone(587, 590, 0.14, 0.16 / (i + 1), 'triangle', i * 0.13); hiss(1600, 900, 0.03, 0.6 / (i + 1), 3, 'bandpass', i * 0.13); }); }
    if (w === 'saw') { hiss(1900, 2600, 0.9, 0.45, 4); tone(180, 320, 0.7, 0.16, 'sawtooth'); shake = Math.max(shake, 0.5); buzz(25); }
    if (w === 'grind') { if (often('grind', 0.05)) { hiss(rand(2600, 3600), 1400, 0.08, 0.8, 3); tone(210, 120, 0.07, 0.3, 'square'); } puff(e.p, 9, '#ffd447', 7, 7); shake = Math.max(shake, 0.5); buzz(12); }
    if (w === 'shards') { rings.push({ p: [e.p[0], 0, e.p[2]], r: e.r, t: 0, life: 0.35, color: '#d8f6ff', fill: true }); puff(e.p, 34, '#d8f6ff', 11, 7); for (let i = 0; i < 7; i++) hiss(rand(3500, 7000), rand(2500, 4000), 0.03, 0.55, 9, 'bandpass', i * 0.022 + rand(0, 0.015)); hiss(1800, 500, 0.08, 0.9, 1); }
    if (w === 'timber') { shake = Math.max(shake, 1.8); freeze(0.1); tone(95, 32, 0.4, 1); hiss(700, 120, 0.2, 1.1, 0.6, 'lowpass'); clay(4, 0.8, 0.03); for (let i = -2; i <= 2; i++) puff([e.p[0] + i * e.w * 0.45, 0, e.p[2]], 8, i % 2 ? '#c4704f' : '#e8c9a0', 6, 6); buzz(50); }
    if (w === 'charm') { charmGlow[e.id] = 1; if (often('charm' + e.id, 0.12)) tone(1050, 1580, 0.12, 0.09, 'triangle'); }
    if (w === 'wind') { gusts = 1.4; hiss(300, 2200, 0.9, 1.1, 0.8); tone(90, 360, 0.8, 0.5); shake = 2; freeze(0.2, true); screenBurst(W / 2, HH * 0.8, 60, '#e9fbff', 700); say('Second wind', 'One heart left.'); setTimeout(() => { if (mode === 'fight') say(''); }, 1600); }
    if (w === 'trap') { tone(420, 300, 0.05, 0.2, 'square'); tone(600, 580, 0.06, 0.14, 'square', 0.08); }
    if (w === 'snap') { hiss(3200, 900, 0.07, 0.9); tone(260, 90, 0.09, 0.6, 'square'); puff(e.p, 10, '#dfe6c8', 6, 6); buzz(18); shake = Math.max(shake, 0.5); }
    if (w === 'jackpot') { for (let i = 0; i < e.n; i++) tone(660 * 2 ** (i * 2 / 12), 660 * 2 ** (i * 2 / 12), 0.09, 0.14, 'square', i * 0.045); hiss(900, 90, 0.4, 0.4 + e.n * 0.12, 0.5, 'lowpass'); rings.push({ p: e.p, r: e.r, t: 0, life: 0.45, color: '#ffce54', fill: true }); puff(e.p, 8 + e.n * 7, '#ffce54', 4 + e.n, 7); nums.push({ p: e.p, n: e.n === 6 ? 'Jackpot!' : 'Rolled ' + e.n, t: -0.4, gold: true, big: true }); shake = Math.max(shake, 0.4 + e.n * 0.25); if (e.n === 6) { freeze(0.2, true); buzz([30, 30, 60]); } }
    if (w === 'spill') { for (let i = 0; i < 12; i++) clay(1, rand(0.6, 1), i * 0.04 + rand(0, 0.02)); hiss(2500, 600, 0.35, 0.8); puff(e.p, 40, '#ffce54', 9, 11); rings.push({ p: [e.p[0], 0, e.p[2]], r: 3.6, t: 0, life: 0.55, color: '#ffce54' }); shake = Math.max(shake, 1.6); buzz([20, 20, 40]); }
    if (w === 'crack') { tone(1900, 700, 0.12, 0.22, 'square'); hiss(5200, 1800, 0.1, 0.8, 2); tone(160, 70, 0.1, 0.4); puff(e.p, 14, '#dfe9f5', 9, 7); puff(e.p, 6, '#ffce54', 7, 6); buzz(14); }
    if (w === 'clink') { tone(2300, 2250, 0.16, 0.16, 'triangle'); tone(3470, 3400, 0.12, 0.09, 'triangle'); puff(e.p, 9, '#dfe9f5', 6, 5); }
    if (w === 'gold') { [0, 4, 7, 12, 16].forEach((n, i) => tone(1320 * 2 ** (n / 12), 1320 * 2 ** (n / 12), 0.14, 0.09, 'triangle', i * 0.06)); }
    if (w === 'stomp') { tone(75, 30, 0.35, 0.9); hiss(300, 80, 0.25, 0.7, 0.5, 'lowpass'); shake = Math.max(shake, 1.1); rings.push({ p: [e.p[0], 0, e.p[2]], r: 2.4, t: 0, life: 0.45, color: '#ffce54' }); }
    if (w === 'rage') { tone(180, 420, 0.5, 0.5, 'sawtooth'); rings.push({ p: [e.p[0], 0, e.p[2]], r: 2.6, t: 0, life: 0.6, color: '#ff5d5d', fill: true }); shake = Math.max(shake, 1.2); nums.push({ p: e.p, n: 'Angry!', t: -0.6, big: true }); }
    if (w === 'rolled') { tone(110, 40, 0.4, 0.9); shake = 1.8; rings.push({ p: [e.p[0], 0, e.p[2]], r: 3.2, t: 0, life: 0.5, color: '#ffce54', fill: true }); nums.push({ p: e.p, n: 'Rolled ' + e.n, t: -0.8, gold: true, big: true }); }
    if (w === 'heal') { tone(520, 1040, 0.3, 0.2, 'triangle'); screenBurst(70, 40, 16, '#ff5d5d', 200); }
    if (w === 'fuse') { hiss(3800, 5200, 0.95, 0.22, 3); }
    if (w === 'wall') { hiss(700, 300, 0.12, 0.8); tone(110, 70, 0.2, 0.7); puff(e.p, 10, '#c4704f', 5, 3); shake = Math.max(shake, 0.6); buzz(25); }
    if (w === 'gust') { hiss(400, 1800, 0.55, 0.9, 0.9); gusts = 1; for (let i = 0; i < 40; i++) puff([rand(-g.wide, g.wide), rand(0, 1), rand(-6, 3)], 1, '#dff6ff', 1, 1); for (const b of bits.slice(-40)) if (!b.flat) b.v[2] = -rand(12, 24); }
    if (w === 'rock') tone(1500, 180, 0.62, 0.22, 'sine');
    if (w === 'sick') { for (let i = 0; i < 4; i++) tone(rand(170, 260), rand(420, 620), 0.07, 0.28, 'sine', i * 0.06); puff(e.p, 14, '#9ccc2f', 3, 4); }
    if (w === 'plague') { if (often('plague', 0.05)) { tone(rand(200, 300), rand(460, 640), 0.06, 0.3); hiss(900, 400, 0.04, 0.4, 2); } puff(e.p, 8, '#9ccc2f', 4, 4); }
    if (w === 'split') { tone(700, 1400, 0.08, 0.15, 'triangle'); puff(e.p, 6, '#8dffb0', 4, 2); }
    if (w === 'bounce') { tone(1200, 2000, 0.09, 0.15, 'triangle'); puff(e.p, 8, '#fff', 4, 3); }
    if (w === 'land') hiss(1400, 500, 0.05, 0.3); if (w === 'caught') hiss(1800, 900, 0.05, 0.5);
    if (w === 'bite') { shake = 2; tone(150, 42, 0.45, 1); hiss(500, 90, 0.25, 0.9, 0.7, 'lowpass'); tone(233, 156, 0.28, 0.22, 'square', 0.03); puff(e.p, 16, '#ff5d5d', 6, 7); hurt = 1; buzz([40, 30, 60]); rings.push({ p: [e.p[0], 0, 3], r: 6, t: 0, life: 0.45, color: '#ff5d5d' }); }
    if (w === 'bet') { betAt = { won: e.won, n: e.n, t: 0 }; if (e.won) { clay(8, 1); [0, 4, 7].forEach((n, i) => tone(440 * 2 ** (n / 12), 442 * 2 ** (n / 12), 0.2, 0.12, 'triangle', i * 0.08)); buzz([15, 25, 15, 25, 40]); screenBurst(W - 60, 88, 34, '#ffce54', 380); } else { tone(300, 140, 0.35, 0.3, 'square'); tone(220, 90, 0.4, 0.3, 'square', 0.12); } }
    if (w === 'clear') { [0, 4, 7, 12].forEach((n, i) => tone(440 * 2 ** (n / 12), 440 * 2 ** (n / 12), 0.25, 0.16, 'triangle', i * 0.08)); setTimeout(() => { if (mode === 'fight' && !g.fighting) (e.won ? beaten : shop)(); }, H.PACE.gap * 1000); }
    if (w === 'over') { tone(110, 30, 1.2, 0.9); hiss(400, 50, 0.9, 0.8, 0.5, 'lowpass'); [7, 3, 0, -5].forEach((n, i) => tone(220 * 2 ** (n / 12), 218 * 2 ** (n / 12), 0.4, 0.2, 'triangle', i * 0.17)); lost(); }
    happenMore(e);
    if (w === 'deal') { hiss(2600, 1500, 0.05, 0.3); hiss(1100, 700, 0.025, 0.4, 3); }
}
// The boss's name and how much of it is left. Two of them share the bar.
let barAt = 1;
function bossBar() {
    const all = g.enemies.filter(e => e.boss), who = H.bossOf(g.wave, g.tour); if (mode !== 'fight' || !who || !all.some(e => !e.dead) || $('say').textContent) { barAt = 1; return false; }
    const pair = who[0] === 'twin' ? 2 : 1, left = clamp(all.reduce((n, e) => n + (e.dead ? 0 : e.hp / e.full), 0) / pair, 0, 1); barAt += (left - barAt) * 0.12;
    const low = HH < 480, w = low ? Math.min(W - 380, 460) : Math.min(W * 0.72, 460), mid = low ? 290 + (W - 370) / 2 : W / 2, x = mid - w / 2, y = low ? 40 : W > 760 ? 96 : 128; o2.globalAlpha = 1; o2.textAlign = 'center'; o2.font = (low ? 22 : 30) + 'px HouseBig, Georgia'; o2.lineWidth = 5; o2.strokeStyle = '#1d1216'; o2.strokeText(who[1], mid, y - 8); o2.fillStyle = '#ffce54'; o2.fillText(who[1], mid, y - 8);
    o2.fillStyle = INK; o2.fillRect(x - 4, y - 2, w + 8, 14); o2.fillRect(x - 2, y - 4, w + 4, 18); o2.fillStyle = '#5a4232'; o2.fillRect(x, y, w, 10); o2.fillStyle = '#fff3d6'; o2.fillRect(x, y, w * Math.max(0.02, barAt), 10); o2.fillStyle = '#ee3e4e'; o2.fillRect(x, y, w * Math.max(0.005, left), 10); o2.fillStyle = '#ff9a8a'; o2.fillRect(x, y, w * Math.max(0.005, left), 3); return true;
}
let hurt = 0, gusts = 0;
// An empty place in the hand fills up as its next card is dealt.
function refills() {
    const h = cardH() * 0.86, w = h * 0.72; g.hand.forEach((card, i) => {
        if (card || !g.fighting) return; const [x, y] = slotAt(i), a = clamp(1 - (g.wait[i] - g.time) / (g.took[i] || 1), 0, 1); o2.save(); o2.translate(x, y); o2.rotate(-(middle() - i) * 0.09); o2.globalAlpha = 1; o2.beginPath(); o2.roundRect(-w / 2, -h / 2, w, h, h * 0.06); o2.fillStyle = '#0006'; o2.fill(); o2.save(); o2.clip(); o2.fillStyle = '#ffce5438'; o2.fillRect(-w / 2, h / 2 - h * a, w, h * a); o2.fillStyle = '#ffce54cc'; if (a < 1) o2.fillRect(-w / 2, h / 2 - h * a, w, 2.5); o2.restore(); o2.strokeStyle = '#fff3d655'; o2.lineWidth = 2; o2.stroke(); o2.restore();
    });
}
// A card that would set off a pair right now is lit up, with the name of the pair over it.
let lit = [];
function primedCards(real) {
    const h = cardH(), w = h * 0.72; g.hand.forEach((card, i) => {
        const pair = card && g.fighting && !(held && held.i === i) ? g.primed(card.kind) : null; let l = lit[i]; if (!l || l.card !== card) l = lit[i] = { card, a: 0, name: '' }; if (pair) l.name = pair.name; l.a = clamp(l.a + (pair ? real * 7 : -real * 5), 0, 1);
        const c = hand[i]; if (!l.a || !c || held && held.i === i) return; const beat = calm.matches ? 0.8 : 0.75 + 0.25 * Math.sin(now * 7), z = clamp(h * 0.13, 14, 22);
        o2.save(); o2.translate(c.x, c.y); o2.save(); o2.rotate(-(middle() - i) * 0.09); o2.strokeStyle = '#7dfcff'; o2.shadowColor = '#7dfcff'; o2.shadowBlur = 20 * beat; o2.beginPath(); o2.roundRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, h * 0.05); for (const [n, a] of [[7, 0.35], [3, 1]]) { o2.globalAlpha = l.a * beat * a; o2.lineWidth = n; o2.stroke(); } o2.restore();
        o2.globalAlpha = l.a; o2.font = z + 'px House, Georgia'; o2.textAlign = 'center'; o2.lineWidth = 5; o2.strokeStyle = '#1d1216'; o2.strokeText(l.name, 0, -h / 2 - z * 0.7); o2.fillStyle = '#7dfcff'; o2.fillText(l.name, 0, -h / 2 - z * 0.7); o2.restore();
    });
}
function drawOver(dt, real) {
    const k = over.width / W; o2.setTransform(k, 0, 0, k, 0, 0); o2.clearRect(0, 0, W, HH); if (mode === 'room') drawRoom(real); if (mode === 'pusher') drawPusher(real); if (mode === 'fight') { refills(); primedCards(real); }
    for (const s of g.traps) { const [x, y, k] = toScreen([s.p[0], 0.1, s.p[2]]); o2.globalAlpha = 0.9; o2.fillStyle = '#fff3d6'; o2.textAlign = 'center'; o2.font = '18px House, Georgia'; o2.lineWidth = 4; o2.strokeStyle = '#1d1216'; const at = toScreen([s.p[0], 0, s.p[2] + s.r + 0.35]); o2.strokeText(s.left, at[0], at[1]); o2.fillText(s.left, at[0], at[1]); } o2.globalAlpha = 1;
    for (const c of g.cards) { c.trail ||= []; if (!c.down) c.trail.push(c.p.slice()); else c.trail.shift(); if (c.trail.length > (c.kind === 0 && c.hits.size ? 34 : 9)) c.trail.shift(); const pts = c.trail.map(toScreen); for (let i = 1; i < pts.length; i++) { o2.strokeStyle = c.finish ? SHINE[(i + c.card.id) % 5] : COLOR[c.kind]; o2.globalAlpha = i / pts.length * 0.5; o2.lineWidth = pts[i][2] * 0.34 * i / pts.length; o2.beginPath(); o2.moveTo(pts[i - 1][0], pts[i - 1][1]); o2.lineTo(pts[i][0], pts[i][1]); o2.stroke(); if (c.kind === 0 && c.hits.size) { o2.globalAlpha = i / pts.length * 0.9; o2.strokeStyle = '#fff'; o2.lineWidth *= 0.35; o2.stroke(); } } if (c.finish && !c.down && Math.random() < 0.5) puff(c.p, 1, SHINE[Math.floor(rand(0, 5))], 1, 1); }
    for (const s of g.slicks) if (s.fire && bits.length < 300) for (let i = 0; i < 2; i++) { const a = rand(0, 6.3), d = Math.sqrt(Math.random()) * s.r * 0.85; bits.push({ p: [s.p[0] + Math.cos(a) * d, 0.1, s.p[2] + Math.sin(a) * d], v: [0, rand(3, 6), 0], life: rand(0.25, 0.5), t: 0, color: ['#ff5d1a', '#ff9a2e', '#ffe27a'][i + (Math.random() < 0.4 ? 1 : 0)], s: rand(0.12, 0.26) }); }
    drawClock(dt); for (const b of g.balls) puff([b.p[0], 0.1, b.p[2] + b.r * 0.7], 1, '#ffffff', 2, 3); for (const e of g.enemies) if (e.type === 'bomb' && !e.dead && Math.random() < 0.25) puff([e.p[0], e.p[1] + 0.4, e.p[2]], 1, '#ffb04a', 1, 2);
    for (const s of g.saws) puff([s.p[0], 0.1, s.p[2] + s.r * 0.5], 1, '#ffd447', 3, 5);
    if (mode === 'fight') for (const c of g.cards) if (c.mark && !c.down && !c.dove) { const [x, y, k] = toScreen(c.mark.p), z = k * c.mark.h * 1.7; o2.globalAlpha = 0.9; o2.strokeStyle = '#ff3b4e'; o2.lineWidth = 2.5; o2.beginPath(); o2.arc(x, y, z, 0, 7); o2.stroke(); o2.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + now * 3; o2.moveTo(x + Math.cos(a) * z * 0.7, y + Math.sin(a) * z * 0.7); o2.lineTo(x + Math.cos(a) * z * 1.3, y + Math.sin(a) * z * 1.3); } o2.stroke(); }
    if (mode === 'fight' && g.echo) { const z = 20, y = slotAt(0)[1] - cardH() * 0.5 - 44; o2.globalAlpha = 1; o2.textAlign = 'center'; o2.font = z + 'px House, Georgia'; o2.lineWidth = 5; o2.strokeStyle = '#1d1216'; const text = 'The next one goes ' + (g.echo > 1 ? 'three times' : 'twice'); o2.strokeText(text, W / 2, y); o2.fillStyle = '#ffa8ec'; o2.fillText(text, W / 2, y); }
    for (const f of g.fuses) { puff([f.p[0], f.p[1] + 0.3, f.p[2]], 1, SHINE[Math.random() < 0.5 ? 0 : 3], 2, 5); if (often('tick', 0.06 + f.t * 0.12)) tone(1500, 1400, 0.03, 0.12, 'square'); }
    for (const r of rings) { r.t += dt; const a = r.t / r.life, s = toScreen(r.p), rr = r.r * s[2] * (r.pull ? 1 - (a * 3 % 1) : 1 - (1 - a) ** 3); o2.globalAlpha = r.pull ? 0.7 * (a * 3 % 1) : 1 - a; o2.strokeStyle = o2.fillStyle = r.color; o2.lineWidth = r.pull ? 4 : 9 * (1 - a) + 1; o2.beginPath(); o2.ellipse(s[0], s[1], Math.max(0, rr), Math.max(0, rr * 0.5), 0, 0, 7); o2.stroke(); if (r.fill) { o2.globalAlpha *= 0.35; o2.fill(); } }
    for (const b of bolts) { b.t += dt; o2.globalAlpha = 1 - b.t / 0.26; for (const [w, c] of [[9, '#fff27a88'], [3, '#fff']]) { o2.strokeStyle = c; o2.lineWidth = w; o2.beginPath(); b.path.forEach((p, i) => { const s = toScreen([p[0], p[1] + 0.2, p[2]]); if (i) { const q = toScreen([b.path[i - 1][0], b.path[i - 1][1] + 0.2, b.path[i - 1][2]]); for (const j of [0.25, 0.5, 0.75]) o2.lineTo(mix(q[0], s[0], j) + rand(-11, 11), mix(q[1], s[1], j) + rand(-11, 11)); } o2.lineTo(s[0], s[1]); }); o2.stroke(); } }
    for (const b of bits) { const d = b.flat ? real : dt; b.t += d; o2.fillStyle = b.color; o2.globalAlpha = clamp((1 - b.t / b.life) * 1.6, 0, 1); if (b.flat) { b.p[0] += b.v[0] * d; b.p[1] += b.v[1] * d; b.v[1] += 700 * d; o2.fillRect(b.p[0], b.p[1], b.s, b.s); } else { b.v[1] -= 16 * d; for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * d; if (b.p[1] < 0.03) { b.p[1] = 0.03; b.v[1] *= -0.4; } const s = toScreen(b.p), z = b.s * s[2]; o2.fillRect(s[0] - z / 2, s[1] - z / 2, z, z); } }
    // Where a Slice went in one side of a die and out of the other.
    for (const c of cuts) { c.t += real; const a = c.t / 0.38, k = 1 - (1 - Math.min(1, a * 3)) ** 2, from = toScreen([c.p[0] - c.d[0] * 1.1, c.p[1] + 0.15, c.p[2] - c.d[1] * 1.1]), to = toScreen([c.p[0] + c.d[0] * 2.6 * k, c.p[1] + 0.15, c.p[2] + c.d[1] * 2.6 * k]), wide = from[2] * 0.34 * (1 - a), nx = -(to[1] - from[1]), ny = to[0] - from[0], n = Math.hypot(nx, ny) || 1; o2.globalAlpha = clamp((1 - a) * 1.6, 0, 1); for (const [m, tint] of [[1, '#ff4d63'], [0.45, '#fff']]) { o2.fillStyle = tint; o2.beginPath(); o2.moveTo(from[0], from[1]); o2.lineTo(mix(from[0], to[0], 0.6) + nx / n * wide * m, mix(from[1], to[1], 0.6) + ny / n * wide * m); o2.lineTo(to[0], to[1]); o2.lineTo(mix(from[0], to[0], 0.6) - nx / n * wide * m, mix(from[1], to[1], 0.6) - ny / n * wide * m); o2.fill(); } } cuts = cuts.filter(c => c.t < 0.38);
    o2.textAlign = 'center'; for (const n of nums) { n.t += dt; n.age = (n.age || 0) + real; const s = toScreen([n.p[0], n.p[1] + 0.8 + Math.max(0, n.t) * 1.3, n.p[2]]); const z = (n.pair ? Math.min(46, W * 0.11) : n.big ? 34 : 24) * Math.min(1.1, 0.6 + n.age * 5); o2.globalAlpha = clamp(3 - n.t * 3, 0, 1); o2.lineJoin = 'round'; o2.font = z + 'px HouseBig, Georgia'; if (n.pair) { const half = o2.measureText(n.n).width / 2 + 8; s[0] = clamp(s[0], half, W - half); } o2.lineWidth = 5; o2.strokeStyle = '#1d1216'; o2.strokeText(n.n, s[0], clamp(s[1], 70, HH - 20)); o2.fillStyle = n.pair ? '#7dfcff' : n.cut ? '#ff9aa6' : n.gold ? '#ffce54' : n.big ? '#8dffb0' : '#fff3d6'; o2.fillText(n.n, s[0], clamp(s[1], 70, HH - 20)); if (n.chip) coin(s[0] + o2.measureText(n.n).width / 2 + z * 0.5, clamp(s[1], 70, HH - 20) - z * 0.32, z * 0.36); }
    charmRow(real); betTag(real); if (mode === 'bet') betOver(real); if (mode === 'over') endOver(); if (mode === 'lobby') denOver(); if (mode === 'board') boardOver(); if (mode === 'finale') finaleOver();
    const bosses = bossBar();
    for (const e of g.enemies) if (e.type === 'gold' && !e.dead && Math.random() < 0.4) puff(e.p, 1, '#ffe08a', 1, 3);
    if (combo > 2 && now - comboAt < 1.1) { const a = now - comboAt, z = Math.min(76, 34 + combo * 3) * (1 + Math.max(0, 0.12 - a) * 3); o2.globalAlpha = clamp((1.1 - a) * 3, 0, 1); o2.font = Math.round(z) + 'px HouseBig, Georgia'; o2.lineJoin = 'round'; o2.lineWidth = 9; o2.strokeStyle = '#1d1216'; const y = HH < 480 ? bosses ? 104 : 72 : bosses ? 216 : 128; const down = y + noteDrop(); o2.strokeText(combo + ' hits', W / 2, down); o2.fillStyle = combo > 9 ? '#ffce54' : '#fff3d6'; o2.fillText(combo + ' hits', W / 2, down); }
    if (gusts > 0) { gusts -= real * 2.2; o2.strokeStyle = '#e9fbff'; o2.lineWidth = 3; for (let i = 0; i < 9; i++) { const x = W * (0.12 + 0.76 * ((i * 0.37) % 1)), y = HH * (0.25 + gusts * 0.6 + (i * 0.61 % 1) * 0.2); o2.globalAlpha = clamp(gusts, 0, 1) * 0.6; o2.beginPath(); o2.moveTo(x, y); o2.lineTo(mix(x, W / 2, 0.12), y - 70); o2.stroke(); } }
    packOver(real); if (mode === 'dares') daresOver(real); drawNotes(real);
    if (mode === 'binder') binderOver();
    if (mode === 'shop') shopOver(real);
    if (mode === 'deck') deckOver();
    if (mode === 'tree') treeOver(real);
    if (hurt > 0) { hurt -= real * 1.6; o2.globalAlpha = clamp(hurt, 0, 1) * 0.4; o2.fillStyle = '#e02020'; o2.fillRect(0, 0, W, HH); }
    o2.globalAlpha = 1; rings = rings.filter(r => r.t < r.life); bolts = bolts.filter(b => b.t < 0.26); bits = bits.filter(b => b.t < b.life); nums = nums.filter(n => n.t < 1);
}
