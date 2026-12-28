// Every surface is painted here at load: 24 facade and material tiles (4 bays by 4 floors each) with a matching relief
// map, plus a tiling noise texture the shaders use instead of computing noise.
import * as THREE from './three.module.min.js';
import { rng, clamp } from './util.js';

const S = 512, B = S / 4;
export const L = { shutters: 0, timber: 1, stone: 2, grand: 3, brick: 4, baroque: 5, arcade: 6, danchi: 7, office: 8, tiled: 9, machiya: 10, shops: 11, corrugated: 12, signs: 13, whiteArch: 14, pool: 15, round: 16, doors: 17, columns: 18, roofTile: 19, slate: 20, masonry: 21, concrete: 22, planks: 23, lancet: 24, rose: 25, portal: 26, neon: 27, tubes: 28, clock: 29, plastic: 30, reading: 31 };

const SIGNS = ['夢', 'カラオケ', '喫茶', 'ホテル', '待ってますね', 'たばこ', '薬', '麻雀', 'ラーメン', '起きてください', '酒', '時計店', '銭湯', '出口→', '質', 'ここにいます'];

// lettering in glass tube, all from what the two typefaces have in them
const NEON = ['ラーメン', 'カラオケ', 'ホテル', '喫茶', '夢の湯', '銭湯', '麻雀', '珈琲館', '白夜', '薬局', '終夜営業', '起きて', '電話', '星の声', '眠り', '時計店'];

function painter() {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true }); };
  const a = mk(), h = mk(), g = mk(); // colour, relief, glass
  // rectangles go to all three at once; relief is 0..255 with 128 the wall face
  const both = (x, y, w, H, col, z, glass = 0) => {
    if (col) { a.fillStyle = col; a.fillRect(x, y, w, H); }
    if (z !== undefined && z !== null) { h.fillStyle = `rgb(${z},${z},${z})`; h.fillRect(x, y, w, H); }
    g.fillStyle = glass ? `rgb(${glass},${glass},${glass})` : '#000'; g.fillRect(x, y, w, H);
  };
  const shape = (f, col, z, glass = 0) => { for (const [c, s] of [[a, col], [h, `rgb(${z},${z},${z})`], [g, `rgb(${glass},${glass},${glass})`]]) { c.fillStyle = s; c.beginPath(); f(c); c.fill(); } };
  return { a, h, g, both, shape };
}
const grey = v => `rgb(${v | 0},${v | 0},${v | 0})`;

function paintLayer(k, r) {
  const P = painter(), { a, h, g, both, shape } = P;
  const cells = f => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) f(i * B, j * B, i, j); };
  // weathering: blotches, streaks under sills and grain
  const weather = (n, dark) => {
    for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, q = 10 + r() * 60; for (const ox of [0, -S, S]) { const gr = a.createRadialGradient(x + ox, y, 0, x + ox, y, q); const v = r() < .6 ? 60 : 255; gr.addColorStop(0, `rgba(${v},${v * .97},${v * .9},${dark})`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); a.fillStyle = gr; a.fillRect(x + ox - q, y - q, q * 2, q * 2); } }
  };
  const drips = n => { for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, l = 20 + r() * 90, gr = a.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, `rgba(50,45,40,${.1 + r() * .16})`); gr.addColorStop(1, 'rgba(50,45,40,0)'); a.fillStyle = gr; a.fillRect(x, y, 1 + r() * 4, l); } };
  const pane = (x, y, w, H, nx, ny, frame = '#f2efe6', sill = true) => { // a window: reveal, glass, glazing bars
    both(x - 5, y - 5, w + 10, H + 10, null, 165); a.fillStyle = 'rgba(255,255,255,.35)'; a.fillRect(x - 5, y - 5, w + 10, H + 10);
    both(x - 1, y - 1, w + 2, H + 2, frame, 90);
    const gr = a.createLinearGradient(x, y, x + w * .5, y + H); gr.addColorStop(0, '#1c2733'); gr.addColorStop(.5, '#31435a'); gr.addColorStop(1, '#121a24');
    both(x + 2, y + 2, w - 4, H - 4, gr, 40, 255);
    if (r() < .55) { const c = ['#cfc6b4', '#a8b2ba', '#d9d2c5', '#b5907c'][r.int(0, 3)], cw = w * (.12 + r() * .2); a.globalAlpha = .75; a.fillStyle = c; a.fillRect(x + 2, y + 2, cw, H - 4); a.fillRect(x + w - 2 - cw, y + 2, cw, H - 4); a.globalAlpha = 1; }
    for (let i = 1; i < nx; i++) both(x + w * i / nx - 1.5, y, 3, H, frame, 80); for (let i = 1; i < ny; i++) both(x, y + H * i / ny - 1.5, w, 3, frame, 80);
    a.fillStyle = 'rgba(0,0,0,.42)'; a.fillRect(x + 2, y + 2, w - 4, 6);
    if (sill) { both(x - 8, y + H + 3, w + 16, 6, '#e6e1d4', 205); a.fillStyle = 'rgba(0,0,0,.33)'; a.fillRect(x - 7, y + H + 9, w + 14, 5); }
  };
  const course = (y, H, c = '#ece7da', z = 200) => { both(0, y, S, H, c, z); a.fillStyle = 'rgba(0,0,0,.3)'; a.fillRect(0, y + H, S, 5); a.fillStyle = 'rgba(255,255,255,.35)'; a.fillRect(0, y, S, 1.5); };
  const blocks = (w, H, jit, line, col, z = 128) => { // coursed stone or brick, tiling
    for (let j = 0; j * H < S; j++) for (let i = -1; i * w < S; i++) { const x = i * w + (j & 1 ? w / 2 : 0), v = 1 - r() * jit; a.fillStyle = `rgb(${col[0] * v | 0},${col[1] * v | 0},${col[2] * v | 0})`; a.fillRect(x + line, j * H + line, w - line, H - line); h.fillStyle = grey(z - 6 + r() * 14); h.fillRect(x + line, j * H + line, w - line, H - line); }
  };
  const arch = (c, x, y, w, H) => { c.moveTo(x, y + H); c.lineTo(x, y + w / 2); c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y + H); c.closePath(); };

  // gothic: a pointed arch, and glass in many colours held together with lead
  const ogive = (c, x, y, w, H) => { const k = w * .866; c.moveTo(x, y + H); c.lineTo(x, y + k); c.arc(x + w, y + k, w, Math.PI, Math.PI * 4 / 3); c.arc(x, y + k, w, -Math.PI / 3, 0); c.lineTo(x + w, y + H); c.closePath(); };
  const JEWEL = ['#c4202e', '#1f55c8', '#f0aa1e', '#1f9a60', '#7a35b8', '#2ab0dc', '#e8d9a0', '#2443a8'];
  const stain = (f, x0, y0, w, H, q) => { shape(f, '#241c2c', 40, 255); a.save(); a.beginPath(); f(a); a.clip(); for (let y = y0; y < y0 + H; y += q) for (let x = x0; x < x0 + w; x += q) { a.fillStyle = r.pick(JEWEL); a.globalAlpha = .7 + r() * .3; const m = q / 2; a.beginPath(); a.moveTo(x + m, y + .8); a.lineTo(x + q - .8, y + m); a.lineTo(x + m, y + q - .8); a.lineTo(x + .8, y + m); a.fill(); a.fillStyle = r.pick(JEWEL); a.beginPath(); a.arc(x, y, q * .24, 0, 7); a.fill(); } a.restore(); a.globalAlpha = 1; };
  const line = (f, w, col, z) => { for (const [c, s] of [[a, col], [h, grey(z)], [g, '#000']]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); f(c); c.stroke(); } };

  both(0, 0, S, S, '#e9e4d8', 128);
  switch (k) {
    case 0: weather(40, .07); cells((x, y) => { pane(x + 42, y + 26, 44, 74, 2, 3); const c = r.pick(['#3f5f58', '#48607a', '#7a4238', '#4e5b3f']); for (const s of [x + 13, x + 91]) { both(s, y + 23, 25, 80, c, 185); for (let q = 0; q < 12; q++) { a.fillStyle = 'rgba(0,0,0,.34)'; a.fillRect(s + 3, y + 28 + q * 6, 19, 2); h.fillStyle = grey(160); h.fillRect(s + 3, y + 28 + q * 6, 19, 2); } } }); for (let j = 0; j < 4; j++) course(j * B + 121, 6); drips(50); break;
    case 1: weather(50, .06); cells((x, y) => { const w = '#4d3627'; const beam = (X, Y, W, H) => { both(X, Y, W, H, w, 185); a.fillStyle = 'rgba(255,220,180,.14)'; a.fillRect(X, Y, W, 2); a.fillStyle = 'rgba(0,0,0,.35)'; a.fillRect(X, Y + H - 2, W, 2); };
      for (const q of [0, 1]) for (const [c, s] of [[a, w], [h, grey(182)]]) { c.strokeStyle = s; c.lineWidth = 9; c.beginPath(); const X = x + (q ? 92 : 0); c.moveTo(X + (q ? 34 : 2), y + 118); c.lineTo(X + (q ? 4 : 32), y + 12); c.stroke(); }
      beam(x - 5, y, 10, B); beam(x + 31, y, 8, B); beam(x + 89, y, 8, B); beam(x, y, B, 11); beam(x, y + 104, B, 8); beam(x + 32, y + 58 + 40, 62, 7); pane(x + 42, y + 20, 44, 72, 2, 4, '#e8dcc6', false); }); drips(30); break;
    case 2: blocks(43, 21.33, .3, 1.6, [214, 203, 182]); weather(60, .09); cells((x, y) => { shape(c => arch(c, x + 34, y + 12, 60, 100), '#d8ccb4', 195); shape(c => arch(c, x + 42, y + 20, 44, 88), '#22303f', 30, 255); both(x + 62, y + 20, 5, 88, '#cfc3ab', 120); both(x + 42, y + 64, 44, 4, '#cfc3ab', 120); shape(c => { c.arc(x + 64, y + 36, 9, 0, 7); }, '#cfc3ab', 120); both(x + 28, y + 110, 72, 8, '#e2d8c2', 210); a.fillStyle = 'rgba(0,0,0,.4)'; a.fillRect(x + 28, y + 118, 72, 5); }); drips(80); break;
    case 3: weather(30, .06); cells((x, y, i, j) => { both(x, y, 6, B, '#d9d3c4', 100); pane(x + 32, y + 18, 64, 88, 2, 3); if (j & 1) shape(c => { c.moveTo(x + 22, y + 13); c.lineTo(x + 64, y - 6); c.lineTo(x + 106, y + 13); }, '#f5f1e6', 215); else both(x + 22, y + 6, 84, 8, '#f5f1e6', 215); for (let q = 0; q < 10; q++) both(x + 20 + q * 9.4, y + 92, 4, 27, '#2b2d30', 225); both(x + 16, y + 89, 98, 4, '#1f2124', 240); both(x + 14, y + 118, 102, 9, '#ece6d8', 240); }); drips(40); break;
    case 4: blocks(21.33, 8, .34, 1.1, [196, 128, 104]); weather(50, .1); cells((x, y) => { pane(x + 38, y + 24, 52, 78, 3, 4, '#f7f4ec'); both(x + 30, y + 10, 68, 12, '#e8dfcd', 195); both(x + 58, y + 6, 12, 18, '#f2ead9', 225); }); for (let j = 0; j < 4; j += 2) course(j * B, 6, '#e8dfcd'); drips(50); break;
    case 5: weather(30, .07); cells((x, y, i, j) => { both(x, y, 22, B, '#f3efe4', 205); for (let q = 0; q < 3; q++) both(x + 4 + q * 6, y + 14, 2, B - 24, '#cfc9ba', 175); both(x - 2, y, 26, 10, '#faf6ec', 225); both(x - 2, y + B - 8, 26, 8, '#faf6ec', 225); shape(c => arch(c, x + 42, y + 14, 64, 98), '#f8f4ea', 200); shape(c => arch(c, x + 50, y + 22, 48, 88), '#1e2b3a', 40, 255); both(x + 72, y + 22, 4, 88, '#efe9da', 100); both(x + 50, y + 58, 48, 4, '#efe9da', 100); }); course(0, 9); course(256, 9); drips(30); break;
    case 6: blocks(64, 32, .2, 2.2, [222, 212, 192]); weather(50, .08); cells((x, y) => { shape(c => arch(c, x + 12, y + 8, 104, 122), '#e8dec8', 200); shape(c => arch(c, x + 22, y + 18, 84, 112), '#141519', 8, 90); const gr = a.createLinearGradient(0, y + 20, 0, y + B); gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(170,120,70,.3)'); a.fillStyle = gr; a.fillRect(x + 22, y + 60, 84, 68); shape(c => { c.moveTo(x + 57, y + 2); c.lineTo(x + 71, y + 2); c.lineTo(x + 68, y + 24); c.lineTo(x + 60, y + 24); }, '#f3ead6', 230); }); break;
    case 7: weather(50, .09); cells((x, y) => { // danchi: a sliding door behind a balcony
      both(x + 6, y + 10, 116, 76, '#8b8d88', 40); pane(x + 14, y + 14, 74, 70, 2, 1, '#c9ccc9', false); both(x + 96, y + 52, 24, 30, '#dcdcd4', 120); shape(c => c.arc(x + 108, y + 67, 9, 0, 7), '#6f7472', 90);
      if (r() < .6) for (let q = 0; q < 4; q++) { const c = r.pick(['#f1efe8', '#7f9cbc', '#c98b86', '#d8c98f', '#56616e', '#e9b9c4']); both(x + 12 + q * 19, y + 30, 14, 26 + r() * 16, c, 170); }
      both(x, y + 76, B, 44, '#e4e2d8', 225); for (let q = 0; q < 16; q++) both(x + q * 8 + 2, y + 82, 3, 28, '#b5b4ab', 195); both(x, y + 74, B, 4, '#f6f4ec', 245); a.fillStyle = 'rgba(0,0,0,.5)'; a.fillRect(x, y + 120, B, 8); both(x, y, 7, B, '#d2d0c6', 215); }); drips(120); break;
    case 8: blocks(64, 32, .1, 1.5, [200, 202, 200]); weather(40, .09); cells((x, y) => { pane(x + 6, y + 30, 116, 62, 4, 1, '#54595d', false); both(x, y + 98, B, 7, '#b2b5b3', 170); if (r() < .5) { a.globalAlpha = .8; a.fillStyle = '#d6d6cd'; for (let q = 0; q < 8; q++) a.fillRect(x + 9, y + 33 + q * 4, 52, 2.5); a.globalAlpha = 1; } }); drips(110); break;
    case 9: blocks(10.66, 5.33, .22, .9, [214, 196, 178]); weather(40, .07); cells((x, y) => { pane(x + 24, y + 26, 50, 58, 2, 1, '#3a3d40'); both(x + 86, y + 58, 30, 24, '#d8d8d0', 210); shape(c => c.arc(x + 101, y + 70, 9, 0, 7), '#50565a', 150); both(x + 119, y, 4, B, '#8d8f8c', 215); both(x + 100, y + 82, 3, 46, '#a5a6a2', 200); }); drips(130); break;
    case 10: cells((x, y, i, j) => { both(x, y, B, B, '#5c4431', 110); for (let q = 0; q < 16; q++) both(x + q * 8, y + 18, 4, 92, r() < .5 ? '#6f5239' : '#4a3525', 180); if ((i + j) % 2) { both(x + 14, y + 26, 100, 76, '#efe3c4', 90, 170); for (let q = 0; q < 6; q++) both(x + 14 + q * 19, y + 26, 4, 76, '#4a3525', 150); for (let q = 0; q < 4; q++) both(x + 14, y + 26 + q * 24, 100, 3, '#4a3525', 150); } both(x, y, B, 16, '#7c5d41', 205); both(x, y + 110, B, 18, '#d8cdb5', 130); }); weather(30, .1); break;
    case 11: cells((x, y, i, j) => { const c = r.pick(['#c23b34', '#2f6f8f', '#d49a2a', '#3c7d55', '#8a4a86', '#e07a4e']); both(x, y, B, 34, c, 210); a.fillStyle = '#fffbe9'; a.font = '25px DreamSign'; a.textAlign = 'center'; a.fillText(r.pick(['喫茶', '酒店', '花屋', '本', '薬局', '写真館', '電気屋', '寿司', '質屋', '眠り']).replace('局', '').replace('り', ''), x + 64, y + 27); for (let q = 0; q < 8; q++) both(x + q * 16, y + 36, 16, 14, q & 1 ? '#f6f0e2' : c, 235); both(x + 4, y + 52, 120, 72, '#e9c37d', 60, 200); for (let q = 0; q < 16; q++) both(x + 8 + q * 7, y + 88 + r() * 6, 5, 20, r.pick(['#a33', '#396', '#36a', '#ca3', '#eee', '#734']), 80, 140); both(x + 62, y + 50, 4, 76, '#444', 130); both(x, y + 122, B, 6, '#666', 180); }); break;
    // red is the tube itself, green the light round it; the colour comes from the sign that wears it
    case 27: case 28: { a.fillStyle = '#000'; a.fillRect(0, 0, S, S); a.lineCap = a.lineJoin = 'round'; a.globalCompositeOperation = 'lighter'; a.textAlign = 'center'; a.textBaseline = 'middle';
      const glow = f => { for (const [w, c] of [[22, 'rgb(0,34,0)'], [14, 'rgb(0,60,0)'], [8, 'rgb(30,100,0)'], [3.4, 'rgb(255,120,0)']]) { a.lineWidth = w; a.strokeStyle = a.fillStyle = c; f(w); } };
      if (k === 27) NEON.forEach((t, n) => { const x = n % 8 * 64, y = (n >> 3) * 256, c = [...t], q = Math.min(54, 214 / c.length); a.save(); a.beginPath(); a.rect(x, y, 64, 256); a.clip(); glow(() => a.strokeRect(x + 6, y + 6, 52, 244)); a.font = `${q * .94 | 0}px DreamSign`; c.forEach((s, m) => { const Y = y + 128 + (m - (c.length - 1) / 2) * q; glow(w => { if (w < 4) a.fillText(s, x + 32, Y); else { a.lineWidth = w * .5; a.strokeText(s, x + 32, Y); } }); }); a.restore(); });
      else cells((x, y, i, j) => { const n = j * 4 + i, X = x + 64, Y = y + 64, P = q => { a.beginPath(); q.forEach(([u, v], m) => a[m ? 'lineTo' : 'moveTo'](X + u, Y + v)); a.stroke(); }, O = (u, v, r, f = 0, e = 7) => { a.beginPath(); a.arc(X + u, Y + v, r, f, e); a.stroke(); }; a.save(); a.beginPath(); a.rect(x, y, B, B); a.clip();
        glow(() => [
          () => { a.beginPath(); a.moveTo(X + 34, Y - 44); a.bezierCurveTo(X - 50, Y - 44, X - 40, Y + 6, X - 12, Y + 34); a.stroke(); P([[-38, 26], [-6, 40], [-2, 6]]); }, () => P([0, 1, 2, 3, 4, 5].map(m => [Math.sin(m * 2.5133) * 46, -Math.cos(m * 2.5133) * 46])), () => { a.beginPath(); a.ellipse(X - 8, Y, 34, 20, 0, 0, 7); a.stroke(); P([[24, 0], [46, -20], [46, 20], [24, 0]]); O(-24, -5, 3); }, () => { a.beginPath(); a.moveTo(X - 48, Y); a.quadraticCurveTo(X, Y - 46, X + 48, Y); a.quadraticCurveTo(X, Y + 46, X - 48, Y); a.stroke(); O(0, 0, 15); O(0, 0, 4); },
          () => { P([[-34, -36], [34, -36], [0, 6], [-34, -36]]); P([[0, 6], [0, 40]]); P([[-20, 42], [20, 42]]); O(12, -26, 5); }, () => { for (const v of [-26, 0, 26]) { a.beginPath(); a.moveTo(X - 46, Y + v); a.bezierCurveTo(X - 22, Y + v - 26, X - 6, Y + v + 26, X + 14, Y + v); a.quadraticCurveTo(X + 30, Y + v - 18, X + 46, Y + v); a.stroke(); } }, () => { a.beginPath(); for (let m = 0; m < 60; m++) { const w = m * .3, r = 4 + m * .72; a[m ? 'lineTo' : 'moveTo'](X + Math.cos(w) * r, Y + Math.sin(w) * r); } a.stroke(); }, () => { O(0, 0, 44, .6, 5.2); O(18, 0, 34, 1.05, 5.23); },
          () => { O(0, -4, 40, Math.PI, 2 * Math.PI); P([[-40, -4], [40, -4]]); P([[-13, -2], [-11, 40], [11, 40], [13, -2]]); O(-14, -22, 6); O(14, -18, 7); }, () => { P([[-32, 44], [-32, -44], [30, -44], [30, 44]]); P([[-32, -44], [6, -30], [6, 50], [-32, 44]]); O(-3, 10, 3); P([[18, 44], [46, 44]]); }, () => { P([[-44, -6], [44, -6]]); O(0, -6, 40, 0, Math.PI); for (const u of [-18, 0, 18]) { a.beginPath(); a.moveTo(X + u, Y - 14); a.bezierCurveTo(X + u - 10, Y - 26, X + u + 10, Y - 32, X + u, Y - 46); a.stroke(); } }, () => { P([[-46, 30], [-46, -18], [-22, 6], [0, -34], [22, 6], [46, -18], [46, 30], [-46, 30]]); },
          () => { for (const v of [-34, -8, 18]) P([[-30, v], [0, v + 24], [30, v]]); }, () => { P([[-46, 0], [40, 0]]); P([[18, -24], [44, 0], [18, 24]]); }, () => { O(0, 0, 44); O(-15, -8, 5); O(15, -8, 5); P([[-20, 18], [20, 18]]); }, () => { for (let m = 0; m < 6; m++) { const w = m * Math.PI / 3; P([[0, 0], [Math.cos(w) * 46, Math.sin(w) * 46]]); P([[Math.cos(w - .3) * 40, Math.sin(w - .3) * 40], [Math.cos(w) * 28, Math.sin(w) * 28], [Math.cos(w + .3) * 40, Math.sin(w + .3) * 40]]); } },
        ][n]()); a.restore(); });
      a.globalCompositeOperation = 'source-over'; a.textBaseline = 'alphabetic'; h.fillStyle = grey(128); h.fillRect(0, 0, S, S); break; }
    case 12: for (let i = 0; i < 64; i++) { const v = 150 + 50 * Math.sin(i * Math.PI / 2); a.fillStyle = grey(v + 30); a.fillRect(i * 8, 0, 8, S); h.fillStyle = grey(v); h.fillRect(i * 8, 0, 8, S); } for (let i = 0; i < 90; i++) { a.fillStyle = `rgba(${120 + r() * 50},${60 + r() * 20},30,${r() * .3})`; a.fillRect(r() * S, r() * S, 4 + r() * 24, 10 + r() * 60); } drips(90); break;
    case 13: cells((x, y, i, j) => { const n = j * 4 + i, bg = ['#d92b3a', '#1277c9', '#f0b51f', '#14a06a', '#f4f0e4', '#e0459a', '#16a3b8', '#7a3bd0'][n % 8], dark = n % 8 === 4 || n % 8 === 2; both(x, y, B, B, bg, 128, 255); a.strokeStyle = dark ? '#c22' : '#fff'; a.lineWidth = 4; a.strokeRect(x + 6, y + 6, B - 12, B - 12); a.fillStyle = dark ? '#1b1b22' : '#fffdf2'; a.textAlign = 'center'; const t = SIGNS[n], c = [...t], cols = c.length > 4 ? 2 : 1, rows = Math.ceil(c.length / cols), q = Math.min(100 / rows, cols > 1 ? 46 : 92); a.font = `${q | 0}px DreamSign`; a.textBaseline = 'middle'; c.forEach((s, m) => a.fillText(s, x + (cols > 1 ? (m < rows ? 88 : 40) : 64), y + 66 + (m % rows - (rows - 1) / 2) * q)); a.textBaseline = 'alphabetic'; }); break;
    case 14: weather(30, .05); cells((x, y) => { // arches inside arches
      for (let q = 0; q < 5; q++) { const s = 108 * Math.pow(.72, q), v = 250 - q * 17; shape(c => arch(c, x + 64 - s / 2, y + 122 - s * 1.06, s, s * 1.06), `rgb(${v},${v - 6 - q * 3},${v - 8 - q})`, 150 - q * 30, q === 4 ? 255 : 0); } both(x, y + 121, B, 7, '#fff8f0', 205); }); break;
    case 15: blocks(16, 16, .16, 1.2, [150, 226, 226]); cells((x, y, i, j) => { if ((i * 3 + j) % 4 === 0) shape(c => c.arc(x + 64, y + 64, 26, 0, 7), '#0f5a70', 30, 120); }); for (let i = 0; i < 40; i++) { a.strokeStyle = 'rgba(255,255,255,.13)'; a.lineWidth = 2; a.beginPath(); a.arc(r() * S, r() * S, 10 + r() * 40, r() * 6, r() * 6 + 2); a.stroke(); } break;
    case 16: weather(20, .05); cells((x, y, i, j) => { shape(c => c.arc(x + 64, y + 62, 44, 0, 7), '#fffaf2', 205); shape(c => c.arc(x + 64, y + 62, 36, 0, 7), '#35506a', 20, 255); shape(c => c.arc(x + 70, y + 70, 27, 0, 7), '#e9b7ae', 60, 60); }); break;
    case 17: weather(20, .05); cells((x, y) => { const c = r.pick(['#f0a6a0', '#8ec9c0', '#f2d58b', '#a9b6e6', '#e8e2d4', '#c9a3d8']); both(x + 32, y + 18, 64, 108, '#fffaf0', 200); both(x + 38, y + 24, 52, 102, c, 110); for (const [X, Y, W, H] of [[44, 30, 18, 34], [66, 30, 18, 34], [44, 72, 18, 44], [66, 72, 18, 44]]) { both(x + X, y + Y, W, H, 'rgba(0,0,0,.13)', 85); both(x + X + 3, y + Y + 3, W - 6, H - 6, 'rgba(255,255,255,.2)', 118); } shape(q => q.arc(x + 84, y + 78, 3.5, 0, 7), '#c9a24a', 220); }); course(0, 5, '#fffaf0'); course(256, 5, '#fffaf0'); break;
    case 18: cells((x, y, i, j) => { both(x, y, B, B, '#4b4a5c', 15); const gr = a.createLinearGradient(x + 38, 0, x + 90, 0); gr.addColorStop(0, '#b9aeb4'); gr.addColorStop(.35, '#fffaf4'); gr.addColorStop(1, '#a89ba6'); both(x + 40, y, 48, B, gr, 190); for (let q = 0; q < 5; q++) both(x + 45 + q * 9, y, 3, B, 'rgba(90,70,90,.25)', 160); if (j % 2 === 0) { both(x, y, B, 26, '#fff6ee', 215); both(x + 32, y + 26, 64, 9, '#fffaf4', 235); } else both(x + 32, y + B - 12, 64, 12, '#fffaf4', 235); }); break;
    case 19: case 20: { const w = k === 19 ? 16 : 21.33, H = k === 19 ? 21.33 : 14.2, c = k === 19 ? [226, 214, 206] : [206, 210, 218]; both(0, 0, S, S, '#5a5250', 60); for (let j = 0; j * H < S; j++) for (let i = -1; i * w < S; i++) { const x = i * w + (j & 1 ? w / 2 : 0), v = .66 + r() * .34, gr = h.createLinearGradient(0, j * H, 0, j * H + H); a.fillStyle = `rgb(${c[0] * v | 0},${c[1] * v | 0},${c[2] * v | 0})`; gr.addColorStop(0, grey(80)); gr.addColorStop(1, grey(190 + r() * 40)); h.fillStyle = gr; for (const q of [a, h]) { q.beginPath(); if (k === 19) { q.rect(x + .7, j * H, w - 1.4, H - 7); q.arc(x + w / 2, j * H + H - 8, w / 2 - .7, 0, Math.PI); } else q.rect(x + .7, j * H, w - 1.4, H - 1.3); q.fill(); } } weather(40, .1); break; }
    case 21: blocks(51.2, 25.6, .34, 2.2, [205, 194, 176]); weather(90, .12); drips(100); break;
    case 22: weather(120, .06); for (let i = 0; i < 4; i++) { both(0, i * B, S, 2, '#8f8c84', 80); both(i * B, 0, 2, S, '#8f8c84', 80); } drips(70); break;
    case 24: blocks(42.67, 21.33, .2, 1.6, [222, 214, 198]); weather(50, .09); drips(60); for (let i = 0; i < 4; i++) { const x = i * B; // four tall windows
      both(x - 7, 0, 14, S, '#e6dfcf', 220); both(x - 11, 40, 22, 9, '#f2ecdd', 235); both(x - 11, 470, 22, 14, '#f2ecdd', 235); for (const q of [0, 1, 2]) shape(c => ogive(c, x + 16 + q * 5, 34 + q * 8, 96 - q * 10, 452 - q * 8), ['#efe8d9', '#c9c0ae', '#8f8778'][q], [215, 150, 95][q]);
      stain(c => ogive(c, x + 31, 58, 66, 424), x + 31, 58, 66, 424, 13); const F = '#ddd5c4', cx = x + 64; line(c => { ogive(c, x + 31, 150, 33, 332); ogive(c, x + 64, 150, 33, 332); }, 4.5, F, 170); line(c => c.arc(cx, 118, 17, 0, 7), 4.5, F, 170); for (let q = 0; q < 4; q++) line(c => c.arc(cx + Math.cos(q * 1.571 + .785) * 8, 118 + Math.sin(q * 1.571 + .785) * 8, 6, 0, 7), 2.4, F, 160); for (const y of [230, 300, 370, 430]) both(x + 31, y, 66, 3, F, 150); both(x + 14, 484, 100, 10, '#f2ecdd', 225); a.fillStyle = 'rgba(0,0,0,.35)'; a.fillRect(x + 14, 494, 100, 6); } break;
    case 25: { blocks(42.67, 21.33, .2, 1.6, [222, 214, 198]); weather(30, .08); const o = S / 2, F = '#e2dac9'; for (const [q, v, z] of [[250, '#efe8d9', 215], [238, '#b9b09e', 150], [228, '#ece4d4', 200], [216, '#857d70', 90]]) shape(c => c.arc(o, o, q, 0, 7), v, z); stain(c => c.arc(o, o, 208, 0, 7), 40, 40, 440, 440, 17); // a rose, and round it roses
      const ring = (n, R, q, w, off = 0) => { for (let i = 0; i < n; i++) { const t = (i + off) / n * 6.28318; line(c => c.arc(o + Math.cos(t) * R, o + Math.sin(t) * R, q, 0, 7), w, F, 180); } }; for (let i = 0; i < 12; i++) { const t = i / 12 * 6.28318; line(c => { c.moveTo(o + Math.cos(t) * 46, o + Math.sin(t) * 46); c.lineTo(o + Math.cos(t) * 150, o + Math.sin(t) * 150); }, 6, F, 185); }
      ring(12, 172, 34, 6, .5); for (let i = 0; i < 12; i++) { const t = (i + .5) / 12 * 6.28318, X = o + Math.cos(t) * 172, Y = o + Math.sin(t) * 172; for (let k = 0; k < 6; k++) line(c => c.arc(X + Math.cos(k * 1.0472 + t) * 18, Y + Math.sin(k * 1.0472 + t) * 18, 10, 0, 7), 2.6, F, 165); } ring(12, 92, 22, 4, .5); line(c => c.arc(o, o, 46, 0, 7), 7, F, 190); ring(6, 24, 16, 3.5); line(c => c.arc(o, o, 209, 0, 7), 8, F, 200); break; }
    case 26: { blocks(51.2, 25.6, .2, 1.8, [222, 214, 198]); weather(40, .09); for (let q = 0; q < 7; q++) shape(c => ogive(c, 26 + q * 21, 18 + q * 27, 460 - q * 42, S), [`#efe8d9`, '#a89f8e'][q & 1], 235 - q * 24); // a door inside doors
      for (let q = 0; q < 6; q++) for (let i = 0; i < 9; i++) for (const s of [0, 1]) { const y = 498 - i * 27, x = s ? 512 - 36 - q * 21 : 36 + q * 21; if (y > 250 + q * 14) shape(c => { c.arc(x, y - 9, 4.2, 0, 7); c.rect(x - 4.5, y - 6, 9, 17); }, '#d3c9b6', 225 - q * 20); }
      stain(c => ogive(c, 173, 207, 166, 150), 173, 207, 166, 150, 16); both(170, 352, 172, 14, '#ece4d4', 205); for (const x of [178, 260]) { both(x, 366, 76, 146, '#5a2f1d', 60); for (let q = 0; q < 6; q++) both(x + 3 + q * 12.4, 369, 9.5, 143, '#6d3a24', 80); for (const y of [392, 452]) both(x, y, 76, 6, '#1e1c1e', 110); } both(254, 366, 6, 146, '#ece4d4', 190); break; }
    case 29: { const o = S / 2, N = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']; blocks(51.2, 25.6, .2, 1.8, [120, 112, 100]); // a clock. They don't agree on the time, but they are all sure
      for (const [q, c, z] of [[250, '#3a3226', 200], [240, '#c79a45', 235], [226, '#2a241d', 150], [216, '#f6e8c4', 120]]) shape(k => k.arc(o, o, q, 0, 7), c, z, q === 216 ? 200 : 0); line(k => k.arc(o, o, 150, 0, 7), 4, '#a8813c', 130); line(k => k.arc(o, o, 206, 0, 7), 3, '#2a241d', 130);
      for (let i = 0; i < 60; i++) { const t = i / 60 * 6.28318; line(k => { k.moveTo(o + Math.cos(t) * (i % 5 ? 200 : 194), o + Math.sin(t) * (i % 5 ? 200 : 194)); k.lineTo(o + Math.cos(t) * 206, o + Math.sin(t) * 206); }, i % 5 ? 2 : 6, '#2a241d', 140); }
      a.fillStyle = '#231d18'; a.font = '46px serif'; a.textAlign = 'center'; a.textBaseline = 'middle'; N.forEach((s, i) => { const t = i / 12 * 6.28318; a.save(); a.translate(o + Math.sin(t) * 172, o - Math.cos(t) * 172); a.rotate(t); a.fillText(s, 0, 0); a.restore(); }); a.textBaseline = 'alphabetic';
      for (let i = 0; i < 12; i++) { const t = i / 12 * 6.28318; line(k => k.arc(o + Math.cos(t) * 96, o + Math.sin(t) * 96, 36, 0, 7), 3, '#c79a45', 140); } for (const [t, l, w] of [[-.9, 120, 15], [.42, 186, 10]]) { const X = Math.sin(t), Y = -Math.cos(t); shape(k => { k.moveTo(o - Y * w, o + X * w); k.lineTo(o + X * l, o + Y * l); k.lineTo(o + Y * w, o - X * w); k.lineTo(o - X * 34, o - Y * 34); }, '#1d1814', 190); } shape(k => k.arc(o, o, 15, 0, 7), '#c79a45', 220); break; }
    case 30: both(0, 0, S, S, '#f6f4f0', 128); cells((x, y, i, j) => { both(x, y, B, 4, '#cfccc6', 60); both(x, y, 4, B, '#cfccc6', 60); both(x + 4, y + 4, B - 6, 5, '#ffffff', 165); if ((i + j) & 1) { both(x + 34, y + 30, 60, 66, '#ffffff', 175); both(x + 42, y + 38, 44, 50, '#24364a', 60, 255); } }); break; // toy bricks, with a window in every other one
    case 31: blocks(42.67, 21.33, .14, 1.4, [206, 196, 178]); weather(40, .08); for (let i = 0; i < 2; i++) { const x = i * 256; // a reading room seen through its windows: books to the ceiling
      for (const [q, c, z] of [[0, '#efe6d2', 225], [10, '#bfb39b', 160]]) shape(k => arch(k, x + 22 + q, 18 + q, 212 - q * 2, 470 - q), c, z); const f = k => arch(k, x + 44, 40, 168, 440); shape(f, '#2a1a10', 40, 220); a.save(); a.beginPath(); f(a); a.clip(); for (let y = 40; y < 480; y += 44) { for (let X = x + 44; X < x + 212;) { const w = 5 + r() * 9, H = 24 + r() * 13; if (r() < .94) { a.fillStyle = r.pick(['#8c2f26', '#2f4f74', '#3b6b47', '#b98a3a', '#5e3560', '#d8c79c', '#3a3230', '#a5552b']); a.fillRect(X, y + 40 - H, w - 1, H); a.fillStyle = 'rgba(255,225,150,.55)'; a.fillRect(X, y + 46 - H, w - 1, 2); } X += w; } a.fillStyle = '#6b4526'; a.fillRect(x + 44, y + 40, 168, 5); } a.restore();
      const F = '#e9dfc9'; for (const q of [1, 2, 3]) both(x + 44 + q * 42 - 3, 60, 6, 420, F, 175); for (const y of [148, 258, 368]) both(x + 44, y, 168, 6, F, 175); both(x + 12, 482, 232, 14, '#f4ecda', 235); a.fillStyle = 'rgba(0,0,0,.35)'; a.fillRect(x + 12, 496, 232, 7); } course(0, 10, '#f0e8d6'); break;
    case 23: for (let i = 0; i < 24; i++) { const x = i * S / 24, v = .6 + r() * .4; both(x, 0, S / 24 - 1.5, S, `rgb(${190 * v | 0},${146 * v | 0},${104 * v | 0})`, 128 + r() * 30); a.strokeStyle = 'rgba(60,35,20,.25)'; for (let q = 0; q < 4; q++) { a.beginPath(); a.moveTo(x + r() * 20, 0); a.lineTo(x + r() * 20, S); a.stroke(); } both(x + S / 24 - 1.5, 0, 1.5, S, '#2b1c12', 40); } weather(40, .1); break;
  }
  return [a, h, g].map(c => c.getImageData(0, 0, S, S).data);
}

export async function buildFacades(progress) {
  const n = 32, col = new Uint8Array(S * S * 4 * n), rel = new Uint8Array(S * S * 4 * n);
  for (let k = 0; k < n; k++) {
    const [a, h, g] = paintLayer(k, rng(k * 7 + 3)), o = k * S * S * 4, H = (x, y) => h[((y & S - 1) * S + (x & S - 1)) * 4];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const s = (y * S + x) * 4, d = o + ((S - 1 - y) * S + x) * 4; // canvases are top down, textures bottom up
      const grain = k > 26 ? 0 : (((x * 73 ^ y * 151) * 2654435761 >>> 24) / 255 - .5) * 9;
      col[d] = clamp(a[s] + grain, 0, 255); col[d + 1] = clamp(a[s + 1] + grain, 0, 255); col[d + 2] = clamp(a[s + 2] + grain, 0, 255); col[d + 3] = g[s];
      const dx = H(x - 1, y) - H(x + 1, y) + .5 * (H(x - 2, y) - H(x + 2, y)), dy = H(x, y + 1) - H(x, y - 1) + .5 * (H(x, y + 2) - H(x, y - 2));
      rel[d] = clamp(128 + dx * .62, 0, 255); rel[d + 1] = clamp(128 + dy * .62, 0, 255);
      // relief shade: how far a point sits below what surrounds it
      const here = H(x, y), around = (H(x - 7, y) + H(x + 7, y) + H(x, y - 7) + H(x, y + 7) + H(x - 3, y - 9) + H(x + 3, y - 9)) / 6; rel[d + 2] = clamp(255 - Math.max(0, around - here) * 1.7, 0, 255); rel[d + 3] = here;
    }
    progress((k + 1) / n); if (k % 3 === 2) await new Promise(q => setTimeout(q));
  }
  const tex = (d, srgb) => { const t = new THREE.DataArrayTexture(d, S, S, n); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  return { facade: tex(col, true), relief: tex(rel, false) };
}

// r smooth fbm, g fine fbm, b ridged cracks, a white noise. All tile.
export function buildNoise() {
  const N = 256, d = new Uint8Array(N * N * 4), r = rng(5), lat = {};
  const grid = q => lat[q] ||= Float32Array.from({ length: q * q }, () => r());
  const vn = (x, y, q, key) => { const g = lat[key + q] ||= Float32Array.from({ length: q * q }, () => r()), X = x * q, Y = y * q, i = Math.floor(X), j = Math.floor(Y); let u = X - i, v = Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const G = (a, b) => g[((b % q + q) % q) * q + (a % q + q) % q]; return (G(i, j) * (1 - u) + G(i + 1, j) * u) * (1 - v) + (G(i, j + 1) * (1 - u) + G(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, o = (y * N + x) * 4; let a = 0, b = 0, c = 0, w = .5;
    for (let k = 0; k < 5; k++) { const q = 4 << k; a += w * vn(u, v, q, 'a'); if (k < 4) b += w * vn(u, v, q * 4, 'b'); c += w * (1 - Math.abs(vn(u, v, q, 'c') * 2 - 1)); w *= .5; }
    d[o] = clamp((a - .5) * 1.5 + .5) * 255; d[o + 1] = clamp((b / .94 - .5) * 1.6 + .5) * 255; d[o + 2] = clamp(Math.pow(c, 2.2) * 1.1) * 255; d[o + 3] = r() * 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
