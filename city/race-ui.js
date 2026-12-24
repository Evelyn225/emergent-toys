// ===== the street races on screen (street-races.js). Out in the street at night: lamp posts and a banner where the racers
// meet, the next checkpoint's posts (the one after it dimmer), the drag strip's start and finish, posts round the
// drift zone. On the HUD: the countdown, the drag tree, your place, the clock and the way to the next checkpoint; the
// result (a timeslip for the drag); the drift score. The sounds are the start beeps and a chime per checkpoint.
// a post: a rubber foot, a pole banded in its colour, a lamp on top (flashing, or dim for the checkpoint after next)
const RACE_POST_H = 0.58;
function drawRacePost(x, y, col, flash = false, dim = false) {
  const [vx, vy] = R(x, y), d = Math.hypot(vx, vy);
  if (d > vis || !inView(vx, vy, 0.3)) return;
  const on = !flash || fract(T * 2.5) < 0.6, lamp = C(col, dim ? 7 : on ? 15 : 6);
  if (d < 8 * lodScale()) drawBox(boxAt(vx, vy, 1, 0, 0.035, 0.035, 0, 0.018), (i, t, L) => { BG[i] = C(GRAY, (.5 + L * .08) * shadeFace(HIT.face)); return set(i, ' ', 0), true; });
  drawRod(vx, vy, 0, vx, vy, RACE_POST_H, 0.012, (i, t, L) => { BG[i] = fract(HIT.w / 0.13) < 0.5 ? C(WHITE, dim ? 3 : 7) : C(col, dim ? 3 : 9); // (reflective: they show up in the dark)
    return set(i, ' ', 0), true; });
  dot(vx, vy, RACE_POST_H + 0.02, 0.026, i => { BG[i] = lamp; return set(i, ' ', 0), true; });
}
// the banner strung between a gate's posts, reading the right way round from either side; chequered ends on the finish.
// (hx, hy): the way the road runs through it
function drawRaceBanner(x, y, hx, hy, half, text, col) {
  const [vx, vy] = R(x, y), hl = half - 0.01, z0 = 0.3, z1 = 0.56, zm = (z0 + z1) / 2;
  if (Math.hypot(vx, vy) > vis || !inView(vx, vy, 1.2)) return;
  const c = -hy, s = hx, cw = Math.min(0.24, (text === 'FINISH' ? 1.25 : 1.75) * half / text.length), far = midDepth(vx, vy) + Math.abs(dx * c + dy * s) * cw * text.length / 2;
  drawBox(boxAt(vx, vy, c, s, hl, 0.006, z0, z1), (i, t, L) => {
    BG[i] = C(col, 1.2); // (lit from below, a touch of its colour in the cloth)
    if (HIT.face !== 3 && HIT.face !== 4) return set(i, ' ', 0), true;
    const u = HIT.face === 3 ? HIT.u : -HIT.u, w = HIT.w;
    if (text === 'FINISH' && Math.abs(u) > half * 0.74) { BG[i] = C(WHITE, Math.floor((u + 2) / 0.05) + Math.floor((w - z0) / 0.05) & 1 ? 9 : 0); return set(i, ' ', 0), true; }
    const n = text.length + 2, ch = signLine(text, u / cw + n / 2 - 1, (zm + 0.1 - w) / 0.2, i, zm, midDepth(vx, vy), t, cw, 0.2, far, ...faceDir(c, s));
    if (ch !== null && ch !== ' ') return set(i, ch, C(col, 15)), true;
    if (Math.min(w - z0, z1 - w) < 0.014 && t / projY < 0.04) BG[i] = C(col, 7); // (its hem)
    return set(i, ' ', 0), true;
  });
}
// how far out a gate's posts stand: the full width of a crossing, or at the kerbs where there are walls either side
const raceGateHalf = (x, y, hx, hy) => [-1.05, 1.05].some(s => map[idx(Math.floor(worldCoord(x - hy * s)), Math.floor(worldCoord(y + hx * s)))] > 0) ? 0.82 : 1.05;
// a gate: a post each side of the road at (x, y), the road running (hx, hy)
function drawRaceGate(x, y, hx, hy, col, flash, dim, banner = '') {
  const half = raceGateHalf(x, y, hx, hy);
  for (const s of [-half, half]) drawRacePost(x - hy * s, y + hx * s, col, flash, dim);
  if (banner) drawRaceBanner(x, y, hx, hy, half, banner, banner === 'FINISH' ? WHITE : col);
}
const raceGateDir = (s, k) => raceAt(s.line, Math.max(0, s.gates[k].s - 0.5)).slice(2, 4); // (the way you come into checkpoint k)
function drawRaceMarks() {
  if (mode === 'room' || !worldReady) return;
  const r = race;
  if (!r || r.over) { // the meets, after dark
    if (!raceNight()) return;
    for (const s of raceSpots()) {
      if (Math.hypot(rel(s.x - px), rel(s.y - py)) > vis + 2) continue;
      if (s.kind === 'drift') { const [x0, y0, x1, y1] = s.zone; for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) drawRacePost(x, y, MAG, true); drawRaceGate(s.x, s.y, s.hx, s.hy, MAG, true, false, 'DRIFT'); }
      else drawRaceGate(s.x, s.y, s.hx, s.hy, s.kind === 'drag' ? CYAN : YEL, true, false, s.kind === 'drag' ? 'DRAG' : 'RACE');
    }
    return;
  }
  const s = r.spot;
  if (r.kind === 'drift') { const [x0, y0, x1, y1] = s.zone; for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1]]) drawRacePost(x, y, MAG, true); return; }
  if (r.kind === 'drag') {
    drawRaceGate(s.x, s.y, 1, 0, raceTreeCol(), false, false);
    drawRaceGate(s.finish[0], s.finish[1], 1, 0, WHITE, true, false, 'FINISH');
    return;
  }
  if (r.phase === 'grid') drawRaceGate(s.x, s.y, s.hx, s.hy, YEL, true, false, 'START');
  for (let k = r.cp; k < Math.min(s.gates.length, r.cp + 2); k++) {
    const g = s.gates[k], [hx, hy] = raceGateDir(s, k);
    drawRaceGate(g.x, g.y, hx, hy, g.last ? WHITE : ORANGE, k === r.cp, k > r.cp, k === r.cp ? g.last ? 'FINISH' : 'CHECKPOINT' : '');
  }
}
// the drag tree's colour now: amber as each comes on, green, or red for a jump start
const raceTreeCol = () => !race || race.kind !== 'drag' ? CYAN : race.foul ? RED : (race.lit || 0) >= 4 ? GREEN : (race.lit || 0) ? YEL : GRAY;

// ---- the HUD
function raceBox(lines, y, font) { // lines: [text, colour, its own font if not this one]
  for (const [s, col, f = font] of lines) {
    g.font = f;
    const w = g.measureText(s).width, x = cv.width / 2 - w / 2, h = parseInt(f) + 6;
    g.fillStyle = 'rgba(0,0,0,0.72)'; g.fillRect(x - 8, y - 3, w + 16, h);
    g.fillStyle = col; g.fillText(s, x, y);
    y += h;
  }
  return y;
}
const raceKmh = v => Math.round(Math.abs(v) * 36) + ' km/h';
function raceArrow(x, y) { // which way the point is from where the car's facing, as an arrow
  const c = me || { hx: Math.cos(a), hy: Math.sin(a), x: px, y: py }, ang = mod(Math.atan2(rel(y - c.y), rel(x - c.x)) - Math.atan2(c.hy, c.hx) + Math.PI, TAU) - Math.PI;
  return ['^', '/>', '>', '\\>', 'v', '</', '<', '<\\'][mod(Math.round(ang / (Math.PI / 4)), 8)];
}
function drawRaceHud() {
  raceSounds();
  const r = race; if (!r || mode === 'room') return;
  const fs = Math.round(FS * 1.15), font = fs + 'px monospace', big = Math.round(FS * 4) + 'px monospace', y0 = Math.max(cv.height * 0.12, hudBottom + 8, navCompassBottom + 8); // (under the waypoint tracker too: map-directory.js)
  const t = T - (r.goT ?? r.t0), s = r.spot;
  if (r.over) {
    const res = r.result || {};
    let lines;
    if (res.lost) lines = [[{ left: 'You left the race.', wrecked: 'Wrecked. Race over.', lost: 'Off the route: race lost.' }[res.lost] || 'Race over.', '#f86']];
    else if (r.kind === 'sprint') lines = [[`${raceOrd(res.place)}   ${raceClock(res.time)}${res.prize ? '   +' + fmt$(res.prize) : ''}${res.record ? '   NEW BEST' : ''}`, res.place === 1 ? '#ff4' : '#fff'],
      ...(res.vs ? [[res.vs.beat ? `You beat ${res.vs.name}` : `${res.vs.name} beat you`, res.vs.beat ? '#4f4' : '#f86']] : [])];
    else if (r.kind === 'drag') {
      const sp = res.splits || {}, sp_ = (k, m) => sp[k] ? `${m} ${(sp[k].t - (res.react ?? 0)).toFixed(2)}` : '';
      lines = [[res.foul ? 'RED LIGHT: jumped the start' : res.won ? `WIN   +${fmt$(res.prize)}` : 'LOST', res.foul ? '#f44' : res.won ? '#4f4' : '#f86'],
        [`R/T ${res.react != null ? res.react.toFixed(3) : '-'}   ${sp_('sixty', '18 m')}   ${sp_('eighth', '201 m')} @ ${raceKmh(sp.eighth?.v || 0)}`, '#fff'],
        [`402 m  ${res.et.toFixed(2)} s @ ${raceKmh(sp.quarter?.v || 0)}${res.rival != null ? `   ${res.vs ? res.vs.name : 'them'} ${res.rival.toFixed(2)}` : ''}${res.record ? '   NEW BEST' : ''}`, '#fff'],
        ...(res.vs ? [[res.vs.beat ? `You beat ${res.vs.name}${res.vs.foul ? ': they jumped the start' : ''}` : `${res.vs.name} beat you`, res.vs.beat ? '#4f4' : '#f86']] : [])];
    } else {
      lines = [[`DRIFT ${Math.round(res.score).toLocaleString()}${res.medal ? '   ' + ['', 'BRONZE', 'SILVER', 'GOLD'][res.medal] : ''}${res.pay ? '   +' + fmt$(res.pay) : ''}${res.record ? '   NEW BEST' : ''}`, res.medal ? '#ff4' : '#fff']];
      const vs = res.vs, n = x => Math.round(x).toLocaleString();
      if (vs) lines.push(vs.out ? [`${vs.name} dropped out: you win`, '#4f4'] : vs.score == null ? [`waiting for ${vs.name}'s score...`, '#aef']
        : vs.beat ? [`You beat ${vs.name}: ${n(res.score)} to ${n(vs.score)}`, '#4f4'] : [`${vs.name} beat you: ${n(vs.score)} to ${n(res.score)}`, '#f86']);
    }
    if (res.series) lines.push(...raceSeriesLines(res.series));
    { const b = typeof raceBetLine === 'function' && raceBetLine(r.bet, res.vs?.name); if (b) lines.push(b); } // (money on it: race-bets.js)
    raceBox(lines, y0, font);
    return;
  }
  if (r.kind === 'drift') {
    const left = Math.max(0, RACE.drift.secs - (T - r.t0)), lost = r.lostT && T - r.lostT < 1.2, bank = r.bankT && T - r.bankT < 1.2;
    const lines = [[`DRIFT ${Math.round(r.score).toLocaleString()}   0:${String(Math.ceil(left)).padStart(2, '0')}`, '#f6f']];
    if (r.pending) lines.push([`+${Math.round(r.pending).toLocaleString()}  x${r.combo}   ${Math.round(r.angle)}°`, '#ff4']);
    else if (lost) lines.push([r.lostWhy.toUpperCase(), '#f44']);
    else if (bank) lines.push([`+${Math.round(r.banked).toLocaleString()}`, '#4f4']);
    if (r.outT > 0) lines.push(['back into the yard', '#f86']);
    raceBox(lines, y0, font);
    return;
  }
  if (r.phase === 'grid') { const n = Math.ceil(RACE.countdown - (T - r.t0)); raceBox([[n > 0 ? String(n) : 'GO', '#ff4']], cv.height * 0.3, big); return; }
  if (r.kind === 'drag') {
    const lit = r.lit || 0, lamp = k => k < lit ? (k === 3 ? 'O' : 'o') : '.';
    const lines = [[`${lamp(0)} ${lamp(1)} ${lamp(2)}   ${lamp(3)}`, r.foul ? '#f44' : lit >= 4 ? '#4f4' : '#fb3']];
    if (r.phase === 'tree') lines.push(['hold it on the brakes: throttle on green', '#fff', font]);
    else lines.push([`${Math.max(0, t).toFixed(2)} s   ${raceKmh(me?.v || 0)}   ${Math.max(0, Math.round(rel((me?.x ?? s.x) - s.x) * 10))} / 402 m`, '#fff']);
    if (r.foul) lines.push(['RED LIGHT', '#f44', font]);
    if (r.waitT != null) lines.push([`over the line: waiting for ${r.rivals[0]?.name ? r.rivals[0].name + "'s" : 'their'} time...`, '#aef', font]);
    else if (r.phase === 'go') { const g = ghostGapLine(); if (g) lines.push([...g, font]); } // (your best run: ghosts.js)
    raceBox(lines, y0, r.phase === 'tree' ? big : font);
    return;
  }
  const g_ = s.gates[r.cp], n = s.gates.length, place = racePlace_();
  const to = g_ ? Math.round(Math.max(0, g_.s - (r.s || 0)) * 10) : 0;
  raceBox([[`${raceOrd(place)} of ${r.rivals.length + 1}   CP ${Math.min(r.cp + 1, n)}/${n}   ${raceClock(Math.max(0, t))}`, place === 1 ? '#ff4' : '#fff'],
    ...(g_ ? [[`${g_.last ? 'FINISH' : 'NEXT'} ${raceArrow(g_.x, g_.y)}  ${to} m`, '#fb3']] : []),
    ...(r.offT > 1 ? [['back on the route', '#f86']] : []), ...[ghostGapLine()].filter(Boolean)], y0, font);
}
// the night series under a sprint's result: the table, and at the last one who took it
function raceSeriesLines(q) {
  const table = q.table.map(([n, p]) => `${n} ${p}`).join(' · ');
  return [[`Night series ${q.round}/${q.of}:  ${table}`, '#aef'],
    ...(q.last ? [[q.champ ? `SERIES WON   +${fmt$(q.bonus)}` : `Series: ${raceOrd(q.place)}. ${q.table[0][0]} takes it.`, q.champ ? '#ff4' : '#f86']] : [])];
}
// the minimap: the meets after dark (R), and in a sprint the next two checkpoints
function raceMapMarks(mark) {
  const r = race;
  if (r && !r.over && r.kind === 'sprint') {
    const s = r.spot;
    for (let k = r.cp; k < Math.min(s.gates.length, r.cp + 2); k++) mark(s.gates[k].x, s.gates[k].y, s.gates[k].last ? 'F' : k === r.cp ? '!' : 'o', k === r.cp && fract(T * 2) < 0.5 ? '#ff4' : '#fb3');
    return;
  }
  if (r && !r.over && r.kind === 'drag') { mark(r.spot.finish[0], r.spot.finish[1], 'F', '#fff'); return; }
  if (!raceNight() || mode === 'room') return;
  for (const s of raceSpots()) mark(s.x, s.y, 'R', s.kind === 'drift' ? '#f6f' : s.kind === 'drag' ? '#6ff' : '#ff4');
}
// the race's cues, as sounds
function raceSounds() {
  const r = race; if (!r) return;
  if (typeof actx !== 'undefined' && actx) raceShotsReady(); // (travel-sounds.js)
  if (!r.cues.length) return;
  const cues = r.cues.splice(0);
  if (typeof actx === 'undefined' || !actx) return;
  const at = actx.currentTime;
  for (const k of cues) {
    if (raceShot(k)) continue;
    if (k === 'beep') tone(at, 660, 0.18, 0.09, 'square');
    else if (k === 'go') tone(at, 1320, 0.45, 0.1, 'square');
    else if (k === 'gate') { tone(at, 990, 0.12, 0.07); tone(at + 0.08, 1320, 0.16, 0.06); }
    else if (k === 'finish' || k === 'win') { tone(at, 784, 0.2, 0.08); tone(at + 0.12, 988, 0.2, 0.08); tone(at + 0.24, 1319, 0.4, 0.08); }
    else if (k === 'foul') tone(at, 180, 0.6, 0.1, 'sawtooth');
    else if (k === 'bank') tone(at, 1175, 0.12, 0.05);
    else if (k === 'lose') tone(at, 220, 0.3, 0.07, 'triangle');
    else if (k === 'end') tone(at, 330, 0.4, 0.06, 'triangle');
  }
}
