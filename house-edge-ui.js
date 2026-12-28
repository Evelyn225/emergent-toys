'use strict';
// House Edge: what the menus are made of. One pixel frame, used both for the real buttons and for whatever is drawn on the canvas,
// and the small pictures that go with words. Shares its names with house-edge.html.
const INK = '#1d1220', DOT = 2;           // the outline of everything, and how big a pixel is
// Fill, light along the top, dark along the bottom.
const STOCK = {
    gold: ['#ffce54', '#fff0a8', '#b8741a'], dark: ['#4a3358', '#6f5080', '#2c1c38'], red: ['#c22c3c', '#ee6a62', '#74122a'], green: ['#2c8a5c', '#5cc48a', '#14503a'], mint: ['#a8ec8a', '#e4ffd0', '#4f9a4a'],
    paper: ['#f8e8c6', '#fffaea', '#c9a26a'], off: ['#332540', '#3d2d4b', '#281c33'], well: ['#17301f', '#0d2015', '#2f5a40'], night: ['#2a1c36', '#3a2848', '#1c1126'], foil: ['#c5d3ff', '#ffffff', '#7484c4'], holo: ['#8fe9ff', '#e6ffff', '#3a90b8'], prism: ['#ff9fe8', '#ffe0fa', '#b048a0'], sky: ['#7dfcff', '#e6ffff', '#3a9ab0']
};
// A box with stepped corners. Without a lip it is flat, for something pressed in or printed.
function plank(c, x, y, w, h, stock, lip = 2, u = DOT) {
    const [fill, top, low] = Array.isArray(stock) ? stock : STOCK[stock]; x = Math.round(x); y = Math.round(y); w = Math.round(w / u) * u; h = Math.round(h / u) * u; const r = (a, b, d, e, t) => { c.fillStyle = t; c.fillRect(x + a * u, y + b * u, w - (a + d) * u, h - (b + e) * u); };
    r(2, 0, 2, 0, INK); r(1, 1, 1, 1, INK); r(0, 2, 0, 2, INK);
    r(2, 1, 2, 1, low); r(1, 2, 1, 2, low); r(2, 1, 2, 1 + lip, fill); r(1, 2, 1, 2 + lip, fill); r(3, 1, 3, 0, top); c.fillStyle = fill; c.fillRect(x + 2 * u, y + 2 * u, w - 4 * u, h - (4 + lip) * u);
    c.fillStyle = low; c.fillRect(x + 2 * u, y + h - (1 + lip) * u, w - 4 * u, lip * u); c.fillStyle = INK; c.fillRect(x + 2 * u, y + h - u, w - 4 * u, u);
}
// The same box as a frame the style sheet can stretch over a button.
for (const k in STOCK) for (const lip of [2, 0]) { const n = document.createElement('canvas'); n.width = n.height = 128; plank(n.getContext('2d'), 0, 0, 128, 128, k, lip, 8); document.documentElement.style.setProperty('--' + k + (lip ? '' : '-in'), 'url(' + n.toDataURL() + ')'); }

// Small pictures, a letter to a pixel.
const TINY = {
    heart: ['.kk...kk.', 'kaak.kaak', 'kabakaaak', 'kbaaaaaak', 'kaaaaaack', '.kaaaack.', '..kaack..', '...kck...', '....k....'],
    gone: ['.kk...kk.', 'keek.keek', 'keeekeeek', 'keeeeeeek', 'keeeeeeek', '.keeeeek.', '..keeek..', '...kek...', '....k....'],
    chip: ['..kkkkk..', '.kawwwak.', 'kaaaaaaak', 'kwaawaawk', 'kwawwwawk', 'kwaawaawk', 'kaaaaaaak', '.kawwwak.', '..kkkkk..'],
    dull: ['..kkkkk..', '.kefffek.', 'keeeeeeek', 'kfeefeefk', 'kfefffefk', 'kfeefeefk', 'keeeeeeek', '.kefffek.', '..kkkkk..'],
    ticket: ['...........', 'kkkkkkkkkkk', 'kyyyyyykyyk', 'kkyyyyyyykk', '.kyyyyykyk.', 'kkyyyyyyykk', 'kyyyyyykyyk', 'kkkkkkkkkkk', '...........'],
    both: ['...wwwwww', '...wwwwww', '...w....w', '...w....w', '...w....w', '.www..www', 'wwww.wwww', 'wwww.wwww', '.ww...ww.'],
    plain: ['...w.....', '..ww...w.', 'wwww.w..w', 'wwww..w.w', 'wwww..w.w', 'wwww..w.w', 'wwww.w..w', '..ww...w.', '...w.....'],
    none: ['...w.....', '..ww.....', 'wwww.r..r', 'wwww.r..r', 'wwww..rr.', 'wwww..rr.', 'wwww.r..r', '..ww.r..r', '...w.....'],
    stop: ['.........', '.www.www.', '.www.www.', '.www.www.', '.www.www.', '.www.www.', '.www.www.', '.www.www.', '.........'],
    up: ['....k....', '...kyk...', '..kyyyk..', '.kyyyyyk.', 'kyyyyyyyk', 'kkkyyykkk', '..kyyyk..', '..kyyyk..', '..kkkkk..']
}, TINT2 = { k: INK, a: '#ee3e4e', b: '#ffc2b8', c: '#a81c38', w: '#fff3d6', d: '#b8243a', e: '#5a4560', f: '#8c7a8c', y: '#ffce54', r: '#ff6a5e' }, tinies = {};
function tiny(name) {
    if (tinies[name]) return tinies[name]; const rows = TINY[name], k = document.createElement('canvas'); k.width = rows[0].length; k.height = rows.length; const c = k.getContext('2d'); rows.forEach((r, y) => [...r].forEach((p, x) => { if (TINT2[p]) { c.fillStyle = TINT2[p]; c.fillRect(x, y, 1, 1); } })); return tinies[name] = k;
}
for (const k in TINY) document.documentElement.style.setProperty('--i-' + k, 'url(' + tiny(k).toDataURL() + ')');
function stamp(name, x, y, size) { const k = tiny(name), z = size / 9, w = Math.round(k.width * z), h = Math.round(k.height * z), was = o2.imageSmoothingEnabled; o2.imageSmoothingEnabled = false; o2.drawImage(k, Math.round(x - w / 2), Math.round(y - h / 2), w, h); o2.imageSmoothingEnabled = was; }
const coin = (x, y, r, bright = true) => stamp(bright ? 'chip' : 'dull', x, y, r * 2.2);

const inked = (text, x, y, tone, thick = 5) => { o2.lineJoin = 'round'; o2.lineWidth = thick; o2.strokeStyle = INK; o2.strokeText(text, x, y); o2.fillStyle = tone; o2.fillText(text, x, y); };
// A tag stuck on something: words on a small plank, with a chip after them if they are a price. The middle of it is at x, y.
function label(text, x, y, z, stock = 'gold', { chip = '', icon = '', tone = stock === 'dark' || stock === 'off' || stock === 'red' || stock === 'night' ? '#fff3d6' : INK, lip = 1, pad = 0.45 } = {}) {
    z = Math.round(z); o2.font = z + 'px House, Georgia'; o2.textAlign = 'left'; const tw = o2.measureText(text).width, c = chip ? z * 0.95 + 3 : 0, i = icon ? z + 3 : 0, w = tw + c + i + z * pad * 2 + 6, h = z * 1.12 + 8, a = o2.globalAlpha; o2.globalAlpha = a * 0.35; o2.fillStyle = '#000'; o2.fillRect(Math.round(x - w / 2) + 4, Math.round(y + h / 2), Math.round(w) - 8, 3); o2.globalAlpha = a;
    plank(o2, x - w / 2, y - h / 2, w, h, stock, lip); let at = x - (tw + c + i) / 2; if (icon) { stamp(icon, at + z * 0.48, y - 1, z * 0.82); at += i; } o2.fillStyle = tone; o2.fillText(text, at, y + z * 0.31 - 1); if (chip) stamp(chip, at + tw + 3 + z * 0.48, y - 1, z * 0.95); return w;
}
const tag = (text, x, y, z, stock = 'gold') => label(text, x, y, z, stock);
// Where the pictures can start: under the sign with the words on it.
const underSign = () => HH < 480 ? 92 : W < 350 ? 178 : 190;
// Which wallpaper is behind each screen, by its number in the card shader. Nothing means the table is on show.
const WALLS = { lobby: 4, shop: 1, deck: 2, bet: 3, tree: 4, board: 5, binder: 6, dares: 6 };
