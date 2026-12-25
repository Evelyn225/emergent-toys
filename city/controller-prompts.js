// ===== the prompts, for whatever you're holding. Every prompt is written for the keyboard ("E: talk"); with a controller in
// use the keys in it become that controller's own buttons, drawn as they look on it, and the moment you touch a key or
// the mouse they're keys again (CONTROLLER.active: controller.js). In a line of text a button is one private-use character,
// PAD_AT + its number in the standard layout (0 is the bottom face button, whatever's printed on it).
const PAD_AT = 0xE100, PAD_MARK = /[\uE100-\uE110]/, padMark = k => String.fromCharCode(PAD_AT + k);
const PAD_XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→', 'Xbox'];
const PAD_BRANDS = {
  xbox: { name: PAD_XBOX, col: ['#5fbf4a', '#e2523f', '#4a93e6', '#f0b932'], ink: '#10141c' },
  playstation: { name: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '↑', '↓', '←', '→', 'PS'], say: ['Cross', 'Circle', 'Square', 'Triangle'], col: ['#8fb4f0', '#f08a86', '#e79ad0', '#79d6b4'], shapes: true },
  nintendo: { name: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '-', '+', 'L3', 'R3', '↑', '↓', '←', '→', 'Home'], col: ['#e6e8ee', '#e6e8ee', '#e6e8ee', '#e6e8ee'], ink: '#10141c' },
};
// whose it is, from what the browser calls it (its maker's number, or its name). Anything else is drawn as an Xbox one: so is
// a PlayStation or Nintendo one that Steam or a driver is passing off as an Xbox controller, as there's no telling
function controllerBrand(id) {
  const s = String(id || '').toLowerCase();
  if (/054c|playstation|dualshock|dualsense|sony/.test(s)) return 'playstation';
  if (/057e|nintendo|joy-?con|switch pro/.test(s)) return 'nintendo';
  return /^(\d+:)?wireless controller\b/.test(s) && !/xbox|045e/.test(s) ? 'playstation' : 'xbox'; // (a DualShock 4 gives no other name in some browsers)
}
const padBrand = () => PAD_BRANDS[CONTROLLER.brand] || PAD_BRANDS.xbox;

// which button does a key's job just now (controller.js, the same ways about), or null: it stays the key
function padButtonFor(key) {
  const k = key.toUpperCase(), skate = skatingNow(), wheels = ['drive', 'sea', 'boat', 'air'].includes(mode);
  if (furnishingPlacement && k === 'ESC') return 1;
  if (k === 'ESC') return 9;
  if (k === 'SPACE') return 0;
  if (k === 'E') return skate ? 5 : 2;
  if (k === 'I') return 12;
  if (k === 'M') return 8;
  if (k === 'V') return 11;
  if (skate) return k === 'C' ? 1 : k === 'Q' ? 10 : 3;
  if (inRadioCar() && k === 'B') return 13;
  if (wheels) return mode === 'drive' && k === 'H' ? 4 : k === 'W' ? 7 : k === 'S' ? 6 : k === 'Q' || k === 'SHIFT' || k === 'R' || k === 'F' ? null : 3;
  return k === 'Q' ? 7 : k === 'C' ? 1 : k === 'SHIFT' ? 10 : k === 'W' || k === 'A' || k === 'S' || k === 'D' ? null : 3; // (the rest are in the actions Y opens)
}
const PAD_PHRASES = [[/W\/S gas & brake/g, () => padMark(7) + ' gas   ' + padMark(6) + ' brake'], [/W throttle/g, () => padMark(7) + ' throttle'], [/S brake/g, () => padMark(6) + ' brake'],
  [/W\/S pedal/g, () => padMark(7) + ' pedal'], [/A\/D steer/g, () => 'Left stick steer'], [/mouse: look around/g, () => 'Right stick look around'], [/WASD: /g, () => 'Left stick '], [/W\/S: climb/g, () => 'Left stick climb'],
  [/E or Space:/g, () => padMark(2) + ' or ' + padMark(0)], [/Shift: cruise \| /g, () => '']];
function padPrompt(s) {
  if (!s || !CONTROLLER.active) return s;
  for (const [re, to] of PAD_PHRASES) s = s.replace(re, to);
  if (/(^|\s)\d: /.test(s)) s = padMark(3) + ' ' + s.replace(/(^|\s)\d: /g, '$1'); // (a stop to pick: they're in Y's list)
  return s.replace(/(^|\s)(Esc|Shift|SPACE|Space|[A-Z])( \([^)]*\))?: /g, (m, gap, key, note) => { const k = padButtonFor(key); return k === null ? m : gap + padMark(k) + (note || '') + ' '; });
}
// the controller's own help lines name an Xbox one's buttons: those as marks
const PAD_WORDS = new Map([...PAD_XBOX.slice(0, 12).map((n, k) => [n, k]), ['Start', 9]]);
const padWords = s => String(s).replace(/\b(LB|RB|LT|RT|L3|R3|View|Start|[ABXY])\b(?!')/g, (m, n) => padMark(PAD_WORDS.get(n)));

// ---- drawn on the canvas. A mark takes up as many letters as it needs, so a line still measures and wraps
const padLetters = k => { const n = padBrand().name[k]; return k < 4 || k > 11 ? 2 : n.length + 1; };
const padFiller = s => s.replace(/[\uE100-\uE110]/g, c => 'M'.repeat(padLetters(c.charCodeAt(0) - PAD_AT)));
const hudWidth = s => g.measureText(PAD_MARK.test(s) ? padFiller(s) : s).width;
function hudText(s, x, y) {
  if (!PAD_MARK.test(s)) return g.fillText(s, x, y);
  const col = g.fillStyle;
  for (const part of s.split(/([\uE100-\uE110])/)) {
    if (!part) continue;
    if (PAD_MARK.test(part)) padDraw(part.charCodeAt(0) - PAD_AT, x, y, hudWidth(part)); else { g.fillStyle = col; g.fillText(part, x, y); }
    x += hudWidth(part);
  }
  g.fillStyle = col;
}
function padDraw(k, x, y, w) {
  const b = padBrand(), cx = x + w / 2, cy = y + FS * .5, r = Math.min(w * .5, FS * .56), n = b.name[k], font = g.font, align = g.textAlign, base = g.textBaseline;
  g.save(); g.lineJoin = g.lineCap = 'round';
  if (k < 4) {
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = b.shapes ? '#232936' : b.col[k]; g.fill();
    if (b.shapes) {
      const q = r * .46; g.strokeStyle = b.col[k]; g.lineWidth = Math.max(1.3, FS * .11); g.beginPath();
      if (k === 0) { g.moveTo(cx - q, cy - q); g.lineTo(cx + q, cy + q); g.moveTo(cx + q, cy - q); g.lineTo(cx - q, cy + q); }
      else if (k === 1) g.arc(cx, cy, q * 1.12, 0, Math.PI * 2);
      else if (k === 2) g.rect(cx - q, cy - q, q * 2, q * 2);
      else { g.moveTo(cx, cy - q * 1.15); g.lineTo(cx + q * 1.1, cy + q * .8); g.lineTo(cx - q * 1.1, cy + q * .8); g.closePath(); }
      g.stroke();
    }
  } else if (k > 11 && k < 16) { // the D-pad, the way to press it lit
    const t = r * .36, on = [[0, -1], [0, 1], [-1, 0], [1, 0]][k - 12];
    g.fillStyle = '#7d8798'; g.fillRect(cx - t, cy - r, t * 2, r * 2); g.fillRect(cx - r, cy - t, r * 2, t * 2);
    g.fillStyle = '#fff'; g.fillRect(cx - t + on[0] * (r + t) / 2 - (on[0] ? (r - t) / 2 - t : 0), cy - t + on[1] * (r + t) / 2 - (on[1] ? (r - t) / 2 - t : 0), on[0] ? r - t : t * 2, on[1] ? r - t : t * 2);
  } else { // shoulders, triggers, sticks and the little ones in the middle: a rounded key
    const h = FS * .54, e = w / 2 - 1; g.beginPath(); if (g.roundRect) g.roundRect(cx - e, cy - h, e * 2, h * 2, FS * .28); else g.rect(cx - e, cy - h, e * 2, h * 2);
    g.fillStyle = '#dfe4ee'; g.fill();
  }
  if (!(k < 4 && b.shapes) && !(k > 11 && k < 16)) {
    g.font = 'bold ' + font.replace(/^bold /, '').replace(/^[\d.]+/, m => (m * (k < 4 ? .86 : .8)).toFixed(1)); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = b.ink || '#10141c'; g.fillText(n, cx, cy + FS * .05);
  }
  g.restore(); g.font = font; g.textAlign = align; g.textBaseline = base;
}

// ---- and in the menus: the same, as little badges. Only made again when it's changed
function padFill(el, text) {
  const want = (CONTROLLER.brand || 'xbox') + '|' + text; if (el.padShown === want) return;
  el.padShown = want; el.replaceChildren();
  for (const part of padWords(text).split(/([\uE100-\uE110])/)) {
    if (!part) continue;
    if (!PAD_MARK.test(part)) { el.append(part); continue; }
    const k = part.charCodeAt(0) - PAD_AT, b = padBrand(), s = document.createElement('span'), round = k < 4;
    s.textContent = b.name[k]; s.className = 'pad-button'; if (b.say?.[k]) s.setAttribute('aria-label', b.say[k]);
    s.style.cssText = `display:inline-block;box-sizing:border-box;min-width:1.45em;height:1.45em;padding:0 ${round ? 0 : '.35em'};line-height:1.45em;text-align:center;font-weight:bold;font-size:.9em;border-radius:${round ? '50%' : '.4em'};background:${round ? b.shapes ? '#232936' : b.col[k] : '#dfe4ee'};color:${round && b.shapes ? b.col[k] : '#10141c'}`;
    el.append(s);
  }
}
function padControlsPage(root) { // the pause menu's page of them
  for (const el of root.querySelectorAll('[data-controls-section="controller"] b, [data-controls-section="controller"] span:not(.pad-button)')) { el.padText ??= el.textContent; padFill(el, el.padText); }
}
