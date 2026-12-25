// ===== the business on screen: the books at the counter (E), the page that sells you the place, who's actually stood in
// there, and word reaching you when something's gone wrong (business.js has the rules).
const bizRoomShop = () => mode === 'room' && room?.cell && !dream ? SHOP[idx(...room.cell)] : null;
const bizHere = () => { const sh = bizRoomShop(); return sh && !room.burgled ? bizOf(sh) : ''; };
const bizMoney = v => fmt$(v).replace('.00', '');
const bizDeeIn = () => bizDee('garage') && !regularOut('dee') && !(regulars.dee.shot != null && dayNum <= regulars.dee.shot);

// ---- who's in: your own people behind the counter, by name; and as many customers as the place deserves
const BIZ_SPOTS = { cafe: [10.3, 5, -1, 0], garage: [10, 7.4, -1, -.3], dee: [3.2, 6.4, .6, -1] };
const BIZ_CHAIRS = [[2.2, 4.4], [5, 3.7], [7.8, 4.4], [2.2, 6.4], [7.8, 6.4]];
const bizLook = name => { const n = BIZ_NAMES.indexOf(name); return staffLook(room, figStreetLook(n * 977 + 13, [RED, BLUE, GREEN, MAG, ORANGE, WHITE, YEL, CYAN][n % 8], GRAY, seasonIdx())); };
function bizDress() { // (actions.js enterRoom)
  const kind = bizHere(); if (!kind || !room.def.keeper) return;
  const b = biz[kind], [kx, ky] = room.def.keeper, open = openAt(bizRoomShop(), tod), at = room.props.findIndex(p => p.staff), was = room.props[at], crew = open ? b.staff.map(s => ({ name: s.name, fig: bizLook(s.name) })) : [];
  if (open && kind === 'garage' && bizDeeIn()) crew.push({ name: 'Dee', fig: SCENE_LOOKS.dee });
  if (at >= 0) room.props.splice(at, 1);
  crew.forEach((c, k) => { const s = k === 0 ? null : c.name === 'Dee' ? BIZ_SPOTS.dee : BIZ_SPOTS[kind]; room.props.push({ ...(was || standing(kx, ky, BLUE)), ...(s && { x: s[0], y: s[1], face: [s[2], s[3]] }), fig: c.fig, staff: k === 0, biz: c.name }); });
  if (kind !== 'cafe') return;
  room.props = room.props.filter(p => !p.fig || p.biz || open && Math.random() < .35 + b.rep / 80);
  if (open) for (const [x, y] of BIZ_CHAIRS) for (const e of [1, -1]) if (Math.random() < (b.rep - 55) / 60 && !room.props.some(p => p.fig && Math.hypot(p.x - x - e * .7, p.y - y) < .3)) room.props.push({ ...sitting(x + e * .7, y, shirt(), .48), face: [-e, 0] });
}
const BIZ_TALK = { quick: ['"Can\'t stop. Two on five, one on three. Hi."', '"I\'ve done the floor. I\'ve done the floor twice."'], steady: ['"All fine. I\'d tell you."', '"Same as yesterday. That\'s good, in this."'], charm: ['"That one by the window\'s getting married. Don\'t say I said."', '"They asked for you. I said you were in Lisbon."'],
  clumsy: ['"There were eight of those. There are seven of those."', '"It was like that. Mostly."'], fingers: ['"Till\'s fine. Why, did somebody say something about the till?"', '"Slow day. Don\'t count it, I counted it."'], green: ['"I did one all by myself. They drank it."', '"What does this button do? I pressed it. I\'m asking after."'] };
function bizTalk(p) { // a word with one of your own (interactions.js)
  if (p.biz === 'Dee') return say(pick(['"Hand me the thing. No. The other thing."', '"Half of this is yours. You can have the half that\'s on fire."', '"I like it in here by day. Nobody wants anything stolen."']), 4);
  const s = biz[bizHere()]?.staff.find(s => s.name === p.biz); say(s ? `${s.name}: ${pick(BIZ_TALK[s.id])}` : '"I was just leaving, actually."', 4);
}
function bizShot(name) { // (gun-ui.js: somebody who works for you)
  if (name === 'Dee') { regulars.dee.shot = dayNum; return; }
  const kind = bizHere(); if (kind && bizLetGo(kind, name)) { bizRep(biz[kind], -30); saveGame(); }
}

// ---- the counter: yours, it's the books; the garage Dee works out of, it's a word about buying it
const bizSale = () => { const sh = bizRoomShop(); return sh && !room.burgled ? bizOffer(sh) : null; };
function bizCounter() {
  const kind = bizHere(); if (kind) return `${biz[kind].trouble ? 'Something\'s wrong.   ' : ''}${openAt(bizRoomShop(), tod) && shiftHere(null) ? 'J: work a shift   ' : ''}E: the books`;
  const o = bizSale(); return o?.kind === 'garage' ? 'E: ask about buying the place' : '';
}
function bizUse() { const kind = bizHere(); if (kind) { settleBiz(); openBiz(kind, biz[kind].trouble ? 'trouble' : 'main'); return true; } if (bizSale()?.kind !== 'garage') return false; openBiz('garage', 'offer'); return true; }
const bizDoorNote = sh => bizOf(sh) ? ' (yours)' : sh.word === 'AUTO REPAIR' && tieGone('dee') && bizOffer(sh) ? ' (for sale)' : ''; // (hud.js)
const bizOpen = sh => openAt(sh, tod) || !!bizOf(sh); // (you've a key)

let bizEl = null, bizAt = null; // { kind, page, rows }
const bizHow = r => r < 25 ? 'People cross the road' : r < 42 ? 'Quiet' : r < 58 ? 'Getting by' : r < 78 ? 'Busy' : 'There\'s a queue';
function bizPage(kind, page) { // -> { title, line, rows, list, foot, field }
  const b = biz[kind], K_ = BIZ[kind], go = (p, line) => () => openBiz(kind, p, line), back = { name: 'Back', note: '', v: '', run: go('main') };
  if (page === 'offer') {
    const o = bizSale(); if (!o) return null; const dee = kind === 'garage' && !tieGone('dee');
    return { title: `The ${K_.name}`, line: o.no || (kind === 'cafe' ? '"For sale? Everything\'s for sale. My back\'s for sale. Nine thousand, and you keep the plant."' : dee ? '"You want IN?" Dee puts down the wrench. "Fourteen thousand buys you half of the mess and all of the paperwork."' : 'The bank has it. Eight thousand, as seen. There are gloves on the bench, still the shape of hands.'),
      rows: [{ name: 'Sign for it', note: dee ? 'Dee stays, and does the cars' : 'it needs somebody behind the counter', v: bizMoney(o.cost), off: !!o.no || money < o.cost, run: () => { const [ok, line] = buyBiz(bizRoomShop()); if (ok) { saveGame(); bizDress(); } openBiz(kind, ok ? 'main' : 'offer', line); } }],
      list: ['What you\'d be getting', [['A middling day, with a full crew', `about ${bizMoney(bizRound(K_.base * 1.1))}`], ['Wages', '$20 to $70 a day each'], ['If you sell it on', `${Math.round(BIZ_SELL * 100)}% back`]]], foot: 'It takes money while you\'re elsewhere, into a safe you empty here. A bad day makes nothing. It never costs you.' };
  }
  if (!b) return null;
  const title = b.name ? b.name[0] + b.name.slice(1).toLowerCase() : `Your ${K_.name}`;
  if (page === 'trouble' && b.trouble) return { title, line: bizTroubleText(kind), rows: [...bizWays(kind).map((w, n) => ({ name: w.name, note: w.can && !w.can(b) ? 'you\'ve had today\'s go' : w.note || '', v: w.cost ? bizMoney(w.cost) : '', off: !!(w.can && !w.can(b)) || !!w.cost && money < w.cost, run: () => { const line = bizSettle(kind, n); saveGame(); openBiz(kind, b.trouble ? 'trouble' : 'main', line); } })), { name: 'Not now', note: 'it\'ll keep, at half the takings', v: '', run: go('main') }], foot: '' };
  if (page === 'people') return { title: 'Who works here', line: b.staff.length < BIZ_STAFF ? 'Three people have left their names this week. This is what they said.' : 'You\'ve room for two, and you\'ve got two.',
    rows: [...b.staff.map(s => ({ name: `Let ${s.name} go`, note: bizKnown(s), v: `${bizMoney(BIZ_PEOPLE[s.id].wage)} a day`, run: () => { bizLetGo(kind, s.name); saveGame(); bizDress(); openBiz(kind, 'people', `${s.name} hands back the key. "It was all right, this."`); } })),
      ...(b.staff.length < BIZ_STAFF ? bizApplicants(kind).map(o => ({ name: `Take on ${o.name}`, note: o.say, v: `${bizMoney(o.wage)} a day`, run: () => { bizHire(kind, o.name); saveGame(); bizDress(); openBiz(kind, 'people', `${o.name} starts now. ${o.name} is already behind the counter.`); } })) : []), back], foot: 'You find out what somebody\'s like by having them for three days. New names every Monday.' };
  if (page === 'better') return { title: 'Make it better', line: 'It could always be better. That\'s what the catalogue\'s for.', rows: [...Object.entries(K_.better).map(([id, u]) => ({ name: u.name, note: b.better.includes(id) ? 'in, and paying for itself' : u.note, v: b.better.includes(id) ? 'done' : bizMoney(u.cost), off: b.better.includes(id) || money < u.cost, run: () => { bizImprove(kind, id); saveGame(); openBiz(kind, 'better', 'It comes in a crate. Everybody has an opinion about where it goes.'); } })), back], foot: 'Each one brings in more, every day from now on.' };
  if (page === 'sign') return { title: 'A new sign', line: '"Fourteen letters," says the sign painter. "After that it\'s a mural."', field: b.name || K_.word, rows: [{ name: 'Paint it', note: 'over the door by the time you\'re outside', v: bizMoney(BIZ_SIGN), off: money < BIZ_SIGN, run: () => { const ok = bizRename(kind, bizEl.querySelector('input').value); if (ok) saveGame(); openBiz(kind, ok ? 'main' : 'sign', ok ? 'The painter stands back. "I\'d have gone bigger."' : '"That\'s what it says already. Or it says nothing. I can\'t paint nothing."'); } }, back], foot: '' };
  if (page === 'sell') { const got = bizMoney(bizSellFor(kind)); return { title: 'Sell it', line: `${got}, what's in the safe included. ${b.staff.length ? `${b.staff.map(s => s.name).join(' and ')} would have to find something else.` : 'It\'d be somebody else\'s mop.'}`, rows: [{ name: 'Sell it', note: 'today, for good', v: got, run: () => { sellBiz(kind); saveGame(); closeBiz(); leaveRoom(); say('You leave the key on the counter. On the way out you straighten a chair.', 5); } }, back], foot: '' }; }
  const full = b.days >= BIZ_SAFE, next = (b.price + 1) % 3;
  return { title, line: b.staff.length || bizDee(kind) ? pick(['The books are open. So is a window, somewhere.', 'It smells like work in here. Yours, technically.', 'Somebody\'s left you a note: "all fine". It\'s underlined.']) : 'Nobody\'s behind the counter. People come in, look, and leave a coin out of pity.',
    rows: [...(b.trouble ? [{ name: 'Deal with what\'s gone wrong', note: 'takings are halved till you do', v: '!', run: go('trouble') }] : []),
      { name: 'Empty the safe', note: full ? 'it\'s full: nothing more goes in till you do' : b.till ? `${b.days} day${b.days === 1 ? '' : 's'}' worth`.replace("day' ", "day's ") : 'nothing in it yet', v: bizMoney(b.till), off: !b.till, run: () => { const got = bizCollect(kind); saveGame(); openBiz(kind, 'main', `${bizMoney(got)}. It's heavier than it looks, honest money.`); } },
      { name: 'Who works here', note: b.staff.length ? b.staff.map(s => `${s.name}, ${bizKnown(s)}`).join('; ') : 'people have left their names', v: b.staff.length ? `${b.staff.length} of ${BIZ_STAFF}` : 'nobody', run: go('people') },
      { name: `Prices: ${BIZ_PRICES[b.price].name.toLowerCase()}`, note: ['less a time, and word gets round', 'what everybody else charges', 'more a time, and word gets round'][b.price], v: `make it ${BIZ_PRICES[next].name.toLowerCase()}`, run: () => { b.price = next; saveGame(); openBiz(kind, 'main', ['You chalk it up smaller. Somebody outside stops.', 'You chalk up what everybody else charges.', 'You chalk it up bigger. The chalk squeaks.'][next]); } },
      { name: 'Make it better', note: Object.keys(K_.better).every(id => b.better.includes(id)) ? 'you have, twice' : 'things that bring in more', v: '', run: go('better') }, { name: 'A new sign', note: 'call it what you like', v: bizMoney(BIZ_SIGN), run: go('sign') },
      ...(kind === 'cafe' ? [{ name: 'Buy something', note: 'the till doesn\'t know who you are', v: '', run: () => { closeBiz(); openShop(room.word, stockFor(room.kind, room.word)); } }] : []), { name: 'Sell the place', note: '', v: bizMoney(bizSellFor(kind)), run: go('sell') }],
    list: [`${bizHow(b.rep)}`, b.book.length ? b.book.slice(0, 4).map(e => [`${WEEKDAYS[mod(e.day, 7)]}: took ${bizMoney(e.took)}, wages ${bizMoney(e.wages)}`, `+${bizMoney(e.net)}`]) : [['The first day\'s takings go in the safe at midnight', '']]], foot: '' };
}
function openBiz(kind, page = 'main', line) {
  if (!bizEl) { bizEl = panel('business'); bizEl.onclick = e => { const b = e.target.closest('[data-reg]'); if (b && !b.disabled) bizAt.rows[+b.dataset.reg].run(); }; }
  const P = bizPage(kind, page); if (!P) return closeBiz(); bizAt = { kind, page, rows: P.rows };
  wordPanel(bizEl, P.title, line || P.line, P);
}
function closeBiz() { if (bizEl) hidePanel(bizEl); }
function bizPanelKey(e) { // (goods-ui.js)
  if (bizEl?.style.display !== 'flex') return false;
  const typing = e.target?.tagName === 'INPUT', n = !typing && /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (e.code === 'Escape' || e.code === 'KeyE' && !typing) { if (!e.repeat) { if (['main', 'offer'].includes(bizAt.page) || e.code === 'KeyE') closeBiz(); else openBiz(bizAt.kind, 'main'); } }
  else if (typing ? e.code === 'Enter' : n && !e.repeat) bizEl.querySelector(`[data-reg="${typing ? 0 : n[1] - 1}"]`)?.click();
  return true;
}
// the line in a cafe's shop panel that says you could own it (goods-ui.js openShop)
const bizShopRow = () => bizSale()?.kind === 'cafe' ? `<h2>the place itself</h2><button class="item" data-biz><span class="k"></span><span>Ask about buying the cafe</span><span class="lead"></span><span class="v">${bizMoney(BIZ.cafe.price)}</span></button>` : '';

// ---- every frame: the days go by; word of trouble once, when you've a moment; and where it is on the map
function stepBiz() {
  if (!BIZ_KINDS.some(k => biz[k]) || dream) return;
  settleBiz(); if (sleep || game || wanted.stars || msgT > 0 || panelOpen()) return;
  for (const kind of BIZ_KINDS) { const b = biz[kind]; if (!b?.trouble || b.told) continue; b.told = true; if (bizHere() !== kind) say(`A message from ${bizTitle(kind)}: ${bizTroubleText(kind)} It'll keep.`, 7); saveGame(); return; }
}
function bizPlaces(add) { // (map-directory.js)
  for (const kind of BIZ_KINDS) { const b = biz[kind], d = bizDoor(kind); if (!d) continue;
    add({ id: `business:${kind}`, name: b.name || `Your ${BIZ[kind].name}`, x: d.x, y: d.y, category: 'shops', kind: 'business', description: b.trouble ? bizTroubleText(kind) : `${bizHow(b.rep)}. ${b.staff.length ? `${b.staff.map(s => s.name).join(' and ')} on.` : bizDee(kind) ? 'Dee\'s on her own.' : 'Nobody behind the counter.'}`, status: `Yours · ${bizMoney(b.till)} in the safe` }); }
}
function bizMarks(mark) { for (const kind of BIZ_KINDS) { const d = bizDoor(kind); if (d) mark(d.x, d.y, biz[kind].trouble ? '!' : '#', '#8fe0b8'); } } // (hud.js, the minimap)
