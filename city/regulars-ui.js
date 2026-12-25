// ===== the regulars on screen: stood by their doors (drawn, hit and mourned like the rest of the street's people:
// street-scenes-render.js), the word you have with them, and the pins on your map (regulars.js has who they are).
for (const id of REGULAR_IDS) { SCENE_LOOKS[id] = figLook(REGULARS[id].look); SCENE_ACTORS[id] = {}; }
let regularSeen = {}; // id -> when they last put a hand up as you came by
function regularActors(add) {
  for (const id of REGULAR_IDS) {
    const s = regularSpot(id); if (!s) continue;
    const d = near(px, py, s.x, s.y); if (d > vis + 1 && !SCENE_ACTORS[id].dead) { SCENE_ACTORS[id].hidden = true; continue; }
    const out = regularOut(id), close = out && d < .5, r = regulars[id]; SCENE_ACTORS[id].hidden = false;
    if (close && r.met && T - (regularSeen[id] ?? -99) > 60) regularSeen[id] = T;
    const wave = close && T - (regularSeen[id] ?? -99) < 1.6, hx = close ? rel(px - s.x) / d : s.nx, hy = close ? rel(py - s.y) / d : s.ny; // (they turn to whoever's talking to them)
    add(id, out, s, REGULARS[id].h, d < .02 ? s.nx : hx, d < .02 ? s.ny : hy, wave ? 'wave' : fract(T * .05 + s.x) < .7 ? 'ease' : 'stand');
  }
}
function regularNear(facing = .5) {
  if (mode !== 'walk' || body.z > .15 || freecam) return '';
  let best = '', bd = .27;
  for (const id of REGULAR_IDS) { const s = regularSpot(id); if (!s || SCENE_ACTORS[id].dead || !regularOut(id)) continue; const vx = rel(s.x - px), vy = rel(s.y - py), d = Math.hypot(vx, vy); if (d < bd && (Math.cos(a) * vx + Math.sin(a) * vy) / d > facing) { bd = d; best = id; } }
  return best;
}
const regularPrompt = id => !regulars[id].met ? 'E: say hello' : id === 'ruiz' && !tieCold('ruiz') && ruizTreat() >= 0 && ruiz.fed !== dayNum ? `E: give Ruiz the ${ITEMS[inv[ruizTreat()].id].name}` : `E: talk to ${REGULARS[id].name.replace('Officer ', '')}`;
function regularUse(facing) {
  const id = regularNear(facing); if (!id) return false;
  const treat = id === 'ruiz' && !tieCold('ruiz') && ruizTreat() >= 0 && ruiz.fed !== dayNum, tied = id === 'ruiz' && regulars.ruiz.met && !treat ? tieLine('ruiz') : ''; // (the donut first)
  if (tied) { regulars.ruiz.day = dayNum; if (tieChoices('ruiz').length) openRegular('ruiz', tied); else say(tied, clamp(tied.length / 16, 3, 9)); saveGame(); return true; }
  if (id === 'ruiz') {
    const met = regulars.ruiz.met, today = regulars.ruiz.day === dayNum, line = met && feedRuiz() || (met && today && regularFriend('ruiz') ? ruizTip() : regularTalk('ruiz'));
    saveGame(); say(line, clamp(line.length / 16, 3, 9)); return true;
  }
  openRegular(id, regularSays(id)); saveGame(); return true;
}
// (something between them and the others, if there is: ties.js; or else what they'd say anyway)
function regularSays(id) { const line = tieLine(id); if (!line) return regularTalk(id); regulars[id].day = dayNum; return line; }

// ---- the word itself: what they've to say, and what they're offering
let regularEl = null, regularAt = null; // { id, line, rows }
const metres = d => `${Math.round(d) * 10} m`;
function regularPage(id) { // (what's between them and the others first, or in place of what they'd offer: ties.js)
  const ask = tieChoices(id).map(c => ({ name: c.name, note: c.note, v: '', swap: c.swap, run: () => { const line = c.say(); saveGame(); if (c.later) { closeRegular(); return say(line, 4); } openRegular(id, line); } }));
  if (id === 'ruiz') return { rows: ask, foot: '' };
  if (id === 'priya' && tieCold('priya')) return { rows: [], foot: tieDone('priya') ? '' : `She'll be herself again in ${ties.off.priya - dayNum === 1 ? 'a day' : `${ties.off.priya - dayNum} days`}.` };
  const P = regularOffers(id), swap = ask.some(c => c.swap); return { ...P, rows: [...ask, ...(swap ? P.rows.filter(r => !r.in) : P.rows)] };
}
function regularOffers(id) { // -> { sub, rows: [{ name, note, v, off, run }], foot }
  if (id === 'dee') {
    fenceDay(); fence.seen = true;
    const c = deeHere() ? me : null, no = c && fenceRefusal(c), rows = [];
    if (c) rows.push({ name: no ? 'Sell it to Dee' : rareCarOf(c) ? `Sell her ${rareCarOf(c).name.replace('The ', 'the ')}` : `Sell her the ${garageCol(c.body)} ${FENCE_NAMES[carKindOf(c)]}`, note: no || (rarePays(c) ? (c.dmg || 0) > 15 ? 'worth more without the dents' : 'there\'s only one' : '') || (fenceOrderFor(c) >= 0 ? 'on the list' : (c.dmg || 0) > .15 ? 'worth more without the dents' : (fence.sold[carKindOf(c)] || 0) ? 'she has had one of these today' : ''), v: no ? '' : fmt$(fencePrice(c)), off: !!no, run: () => { closeRegular(); const w = startFence(); if (w) say(w, 3); } },
      { name: 'Respray and repair it instead', note: 'and nobody\'s looking for it', v: fmt$(SPRAY_FEE), off: !!sprayRefusal(c), run: () => { closeRegular(); startRespray(); } });
    return { rows, list: ['On today\'s list', fenceOrders().map((o, k) => [`${garageCol(o.body)} ${FENCE_NAMES[o.type]}`, fence.got.includes(k) ? 'got it' : `about ${fmt$(Math.round(ITEMS[Object.keys(CAR_MODELS).find(m => CAR_MODELS[m].type === o.type)].price * FENCE_SHARE * FENCE_WANTED / 5) * 5).replace('.00', '')}`])],
      foot: `All three in a day is another ${fmt$(FENCE_BONUS).replace('.00', '')}. ${c ? '' : 'Pull up at the shutter in it. '}Cars on the list are the $ on your minimap.` };
  }
  if (id === 'priya') {
    const share = oddShareDue(), rows = oddOffers().map(o => ({ name: `${ODD_KINDS[o.kind].name}: ${o.thing}`, note: o.kind === 'round' ? `${o.stops.length} doors, ${metres(o.way)} in all` : `to ${o.stops[0].name}, ${metres(o.way)}${o.limit ? `, ${o.limit} seconds` : ''}`, v: o.done ? 'done' : fmt$(o.pay), off: o.done || !!odd || !!job || !!emergencyJob, run: () => {
      if (!startOdd(o.k)) return; closeRegular(); say({ fragile: '"Don\'t run with it. Don\'t drop it. Don\'t tell me if you do."', rush: `"${o.limit} seconds, starting before I finish this sentence."`, round: '"Nearest first. They all think they\'re first."', move: '"Keys are in it. So is somebody\'s gym bag. Leave the gym bag."' }[o.kind], 5); } }));
    if (odd) rows.push({ name: 'Give back the one you\'ve got', note: 'no pay, no hard feelings', v: '', run: () => { failOdd(); openRegular(id, '"Fine. I\'ll find somebody. I always find somebody."'); } });
    if (share) rows.push({ name: 'Your share of the firm', note: 'since you last asked', v: fmt$(share), run: () => { takeOddShare(); saveGame(); openRegular(id, '"Partners. I had cards printed. They spelled us both wrong."'); } });
    const work = Object.keys(CAREERS).filter(k => careers[k]).map(k => [`${CAREERS[k].name}: ${careerOf(k).title}`, `${careerLine(k)}${careerOf(k).bonus ? `, +${Math.round(careerOf(k).bonus * 100)}%` : ''}`]);
    return { rows, list: work.length ? ['How your work\'s going', work] : null, foot: oddDay.share == null && careerOf('odd').n ? `${Math.max(1, ODD_FIRM - careerOf('odd').n)} more and she says she'll make it a proper firm.` : 'Three a day. Any way you like to get there.' };
  }
  const p = score.plan, offer = scoreOffer(), S = offer && SCORES[offer.k], rows = [];
  if (heist) return { rows: [], foot: '"Not here. Not with THAT. To the unit, and then I\'ve never met you."' };
  if (!offer) return { rows: [], foot: 'He\'s got nothing for you yet. Come back in a day or so.' };
  const d = scoreDoorOf(offer), at = streetBy(d.x, d.y);
  if (!p) rows.push({ in: true, name: 'I\'m in', note: `${S.word.toLowerCase()} on ${at}, any night after ${clock12(S.from)}`, v: '', run: () => { takeScore(); saveGame(); openRegular(id, net.on && net.peers.size ? '"Good. Bring somebody if you like. One in there, one out in the street who can whistle. Buy what makes you comfortable."' : '"Good. You go in on your own, so buy what makes you comfortable. Or don\'t. I admire that. From here."'); } });
  else {
    for (const q of netScoreAskable()) rows.push({ name: `Bring ${netEsc(q.name)}`, note: 'they meet you at the door, and what gets out is split evenly', v: p.asked?.has(q.id) ? 'asked' : '', off: !!p.asked?.has(q.id), run: () => { netScoreAsk(q); openRegular(id, '"A friend. Good. Two people can be quiet in two places."'); } });
    for (const k in SCORE_HELP) { const h = SCORE_HELP[k], cost = h.cost[p.k]; rows.push({ name: h.name, note: h.note, v: p.help[k] ? 'sorted' : fmt$(cost), off: !!p.help[k] || money < cost, run: () => { buyScoreHelp(k); saveGame(); openRegular(id, '"Consider it seen to."'); } }); }
    rows.push({ name: 'Call it off', note: 'what you\'ve spent is spent', v: '', run: () => { netScoreCallOff(); tieKeyBack(); score.plan = null; scorePin(); saveGame(); openRegular(id, '"No shame in it. Well. A little."'); } });
  }
  return { rows, list: [`${S.title}, ${at}`, [['He takes', `${Math.round(scoreCut() * 100)}%`], ['When', `${clock12(S.from)} to ${clock12(S.to)}`], ['If it stays quiet', `+${Math.round(SCORE_CLEAN * 100)}%`]]],
    foot: p ? 'Go to the door after dark. E lets you in. Take what you can carry, keep still when the light comes, and get out before the meter\'s full.' : S.pitch };
}
// a page of it, in any panel: what's said, what you can do (keys 1-9), and what there is to know (business-ui.js uses it too)
let wordStyle = null;
function wordPanel(el, title, line, P) {
  if (!wordStyle) { wordStyle = document.createElement('style'); wordStyle.textContent = '.word .item small{display:block;font-size:.8em;line-height:1.15;color:#a1ada8} .word .item[disabled]{opacity:.55} .word .say{font-size:1.05em;margin:2px 0 12px} .word .fact{display:flex;justify-content:space-between;gap:18px;padding:1px 6px;color:#c9d2cd} .word h2{margin:14px 0 4px} .word .v{white-space:nowrap} .word input{width:100%;box-sizing:border-box;margin:0 0 10px;padding:8px 10px;font:inherit;color:#eef4f1;background:#0b1110;border:1px solid #4b5a54;text-transform:uppercase}'; document.head.append(wordStyle); }
  el.classList.add('word');
  showPanel(el, `<h1>${title}</h1><p class="say" role="status">${line}</p>${P.field == null ? '' : `<input maxlength="14" aria-label="What the sign says" autocomplete="off" spellcheck="false" value="${P.field.replace(/&/g, '&amp;')}">`}${P.rows.map((r, k) => `<button class="item" data-reg="${k}" ${r.off ? 'disabled' : ''}><span class="k">${k + 1}</span><span>${r.name}${r.note ? `<small>${r.note}</small>` : ''}</span><span class="lead"></span><span class="v">${r.v}</span></button>`).join('')}
    ${P.list ? `<h2>${P.list[0]}</h2>${P.list[1].map(([n, v]) => `<div class="fact"><span>${n}</span><span>${v}</span></div>`).join('')}` : ''}<p class="hint">${P.foot ? P.foot + '<br>' : ''}${P.rows.length ? `1${P.rows.length > 1 ? '-' + P.rows.length : ''} choose &middot; ` : ''}E / Esc close</p>`);
}
function openRegular(id, line) {
  if (!regularEl) { regularEl = panel('regular'); regularEl.onclick = e => { const b = e.target.closest('[data-reg]'); if (b && !b.disabled) regularAt.rows[+b.dataset.reg].run(); }; }
  const P = regularPage(id); regularAt = { id, rows: P.rows };
  wordPanel(regularEl, REGULARS[id].name, line, P);
}
function closeRegular() { if (regularEl) hidePanel(regularEl); }
function regularPanelKey(e) {
  if (regularEl?.style.display !== 'flex') return false;
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (e.code === 'Escape' || e.code === 'KeyE') { if (!e.repeat) closeRegular(); } else if (n && !e.repeat) regularEl.querySelector(`[data-reg="${n[1] - 1}"]`)?.click();
  return true;
}

// ---- at Dee's door in a car, and at anybody else's garage in one you stole (damage-fx.js sprayPrompt)
function deePrompt() { const s = deeDoor(); if (!s || me.owned && !me.wrecked) return ''; return regularOut('dee') ? fenceRefusal(me) ? '' : `DEE'S GARAGE   E: sell it (${fmt$(fencePrice(me))})${registrable(me) ? `   X: register it (${fmt$(registerFee(me))})` : ''}` : ''; }
function deeUse() { if (!deePrompt()) return false; openRegular('dee', regularSays('dee')); return true; }

// ---- every frame: anybody who was shot is back in a day; word gets round about who to see
let regularStoleT = 0;
function stepRegulars(dt) {
  for (const id of REGULAR_IDS) { const who = SCENE_ACTORS[id], r = regulars[id]; if (who.dead) { if (r.shot == null) { r.shot = dayNum; r.heard = r.met = true; } else if (dayNum > r.shot && who.down) for (const k in who) delete who[k]; } }
  tieDay(); if (dream || sleep || wanted.stars || msgT > 0) return;
  if (mode === 'walk') { const news = tieNews(px, py); if (news) { say(news, 6); return saveGame(); } }
  if (mode === 'drive' && registrable(me) && !me.errand && !me.getaway) { if (!regulars.dee.heard && (regularStoleT += dt) > 12 && regularSpot('dee')) { hearOf('dee'); say(`There's a card in the visor: "DEE. CARS BOUGHT, NO QUESTIONS." The garage on ${streetBy(regularSpot('dee').x, regularSpot('dee').y)}, ${regularHours('dee')}. It's on your map.`, 8); saveGame(); } }
  else if ((fence.total >= 2 || noto.log.some(e => ['burglary', 'alarm', 'bankjob', 'heist'].includes(e.kind))) && regularSpot('marlow') && nightTime() && hearOf('marlow')) { say('A text from a number you don\'t know: "Heard about your evening. I\'m outside the bar most nights. - Marlow." It\'s on your map.', 7); saveGame(); }
}
function regularPlaces(add) { // (map-directory.js)
  for (const id of REGULAR_IDS) {
    const r = regulars[id], s = regularSpot(id), w = REGULARS[id]; if (!s || tieGone(id) || !(r.met || r.heard || id === 'priya')) continue;
    add({ id: `regular:${id}`, name: `${w.name} · ${w.what}`, x: s.x, y: s.y, category: 'contacts', kind: 'regular', description: w.about, status: r.shot != null && dayNum <= r.shot ? 'In hospital' : tieAway(id) ? 'Keeping their head down' : regularOut(id) ? `Here now, until ${clock12(w.hours[1])}` : `Here ${regularHours(id)}` });
  }
}
function regularMarks(mark) { // (hud.js, the minimap)
  for (const id of REGULAR_IDS) { const r = regulars[id]; if ((r.met || r.heard) && regularOut(id)) { const s = regularSpot(id); mark(s.x, s.y, REGULARS[id].name.replace('Officer ', '')[0], '#ffd98a'); } }
  fenceMarks(mark); const o = oddTarget(); if (o && fract(T * 2) < .7) mark(o.x, o.y, '!', '#8f8'); const h = scoreTarget(); if (h && fract(T * 2) < .7) mark(h.x, h.y, 'X', '#fb6');
}
