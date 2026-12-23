// ===== Continuance on screen (policy.js has the plans and what each does to you): the kiosk by the desk in every
// hospital, its panel, the letters, and coming round at home.
function POLICY_KIOSK(x, y) { // a white post with a screen on it, back to the wall
  const parts = [], body = (i, t, L) => { BG[i] = C(WHITE, 3 + L * .5 * coveLight(HIT.nx, HIT.ny, HIT.nz)); set(i, ' ', 0); return true; };
  const box = (role, u, v, hl, hw, z0, z1, r, shade) => { const p = hotelLobbyRound(parts, role, hl, hw, z0, z1, r, shade); p.box.x = u; p.box.y = v; return p; };
  box('foot', 0, 0, .3, .2, 0, .06, .02, body);
  box('post', 0, -.04, .16, .09, .06, 1.02, .03, body);
  box('head', 0, -.04, .56, .06, 1, 1.66, .03, body);
  const half = .515;
  box('screen', 0, .024, half, .004, 1.05, 1.61, .005, (i, t, L) => {
    const bg = C(GREEN, 2.4); BG[i] = bg;
    if (HIT.face === 3) for (const [text, z, size] of [['STAY', 1.44, .12], ['COVERED', 1.21, .12]]) {
      const w = Math.min(size, (half - .03) * 2 / text.length);
      if (hotelFittingText(i, HIT.u, HIT.w, t, text, 0, z, w, w * 1.3, C(WHITE, 14), bg)) return true;
    }
    set(i, ' ', 0); return true;
  });
  return { ...ROOM_MODEL(x, y, hotelLobbyDraw(parts)), box: boxAt(x, y, 1, 0, .56, .2, 0, 1.66), radius: .5, policyKiosk: true };
}
const POLICY_HOSPITAL_PROPS = ROOM_DEFS.hospital.props;
ROOM_DEFS.hospital.props = r => [...POLICY_HOSPITAL_PROPS(r), POLICY_KIOSK(8.65, 1.3)];

// ---- the panel
let policyEl = null;
const policyTerms = () => ({
  basic: netClockShared() ? 'No bill. You come back as whoever was available.' : 'No bill. You come back the next day, as whoever was available.',
  plus: 'No bill. You come back as yourself, nearly.',
  premium: 'No bill. You wake at home, as yourself. Terms apply to others.' });
function openPolicy(note = '') {
  if (!policyEl) {
    policyEl = panel('continuance');
    policyEl.addEventListener('click', e => { const b = e.target.closest('[data-plan]'); if (b && !b.disabled) policyChoose(b.dataset.plan); });
  }
  const terms = policyTerms(), rows = Object.entries(POLICY_PLANS).map(([id, p], k) => {
    const mine = policy.plan === id;
    return `<button class="item" data-plan="${id}" ${mine || money < p.price ? 'disabled' : ''}${mine ? ' aria-current="true"' : ''}><span class="k">${k + 1}</span><span>${p.name}</span><span class="lead"></span><span class="v">${mine ? 'yours' : fmt$(p.price) + ' a week'}</span></button><p class="hint" style="margin:0 0 10px;text-align:left">${terms[id]}</p>`; }).join('');
  const have = policy.plan ? `Covered. ${fmt$(POLICY_PLANS[policy.plan].price)} is due on ${WEEKDAYS[mod(policy.due, 7)]}.` : `Not covered. A stay is ${fmt$(MEDICAL_BILL)}.`;
  showPanel(policyEl, `<h1>Continuance</h1><p class="hint" role="status">${note || have}</p>${rows}${policy.plan ? '<button class="item" data-plan="cancel"><span class="k">4</span><span>Cancel the plan</span><span class="lead"></span><span class="v">no refund</span></button>' : ''}`);
}
function policyChoose(id) {
  if (id === 'cancel') { if (policyCancel()) { saveGame(); openPolicy('Cancelled. They understand.'); } return; }
  const [ok, line] = policySign(id);
  if (ok) { saveGame(); if (actx) sfxUse('chime'); }
  openPolicy(line);
}
// keys while it's up (goods-ui.js panelKey asks); true if handled
function policyPanelKey(e) {
  if (policyEl?.style.display !== 'flex') return false;
  const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
  if (e.code === 'Escape' || e.code === 'KeyE') hidePanel(policyEl);
  else if (n) policyChoose([...Object.keys(POLICY_PLANS), 'cancel'][n[1] - 1]);
  return true;
}

// ---- the weekly charge, and the post: read out once there's nothing else going on
function stepPolicy() {
  policySettle();
  if (policy.letter && !sleep && !(wakeT > 0) && !wanted.stars && !(msgT > 0)) { say(policy.letter, 5); policy.letter = null; }
}
// what people call you, if you've ever told anybody (the multiplayer name)
const policyYourName = () => net.on ? net.name : netLoadPrefs().name || '';
// your look's changed under you, or changed back: the skateboard's rider, and the other players
function policyLookChanged() {
  skaterLookMemo = null;
  if (net.on) { net.look = { ...(playerLook() || netLookFor(net.name)) }; net.tx.send('hello', { name: net.name, ver: netBuildId(), look: net.look }); }
}

// your homes, nearest first, each with the bit of street outside it; and into one, just inside the door (house-door.js too)
const homeStreet = h => h.door || h.kind === 'home_island' && FERN_HOUSE.door || homeKerb(h.cell % N, Math.floor(h.cell / N));
function homesNearest() {
  const from = crimePos(), far = p => near(p[0], p[1], from[0], from[1]);
  return owned.homes.map(h => ({ h, at: homeStreet(h) })).sort((p, q) => far(p.at) - far(q.at));
}
function enterOwnHome(h) {
  const at = homeStreet(h), cell = [h.cell % N, Math.floor(h.cell / N)], kind = homeRoomKind(h.kind), def = ROOM_DEFS[kind];
  enterRoom(kind, { word: 'HOME', ret: [at[0], at[1], Math.atan2(rel(cell[1] + 0.5 - at[1]), rel(cell[0] + 0.5 - at[0]))], cell }, def.entry);
  return def;
}
// ---- Premium: your own bed (the nearest, if there's a choice), or a hotel's
function wakeAtHome() {
  const from = crimePos(), far = p => near(p[0], p[1], from[0], from[1]);
  const homes = homesNearest();
  if (homes.length) {
    const def = enterOwnHome(homes[0].h);
    const bed = def.bedBounds || def.spots?.bed && [...def.spots.bed, 0.6, 0.6]; // beside it, looking into the room
    if (bed) for (const [sx, sy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const x = bed[0] + sx * (bed[2] + 0.4), y = bed[1] + sy * (bed[3] + 0.4);
      if (roomOpen(x, y)) { px = x; py = y; a = Math.atan2(def.entry[1] - y, def.entry[0] - x); break; }
    }
    return 'Home.';
  }
  const d = doors.filter(d => d.sh?.word === 'HOTEL' && !d.sh.grandHotel).sort((p, q) => far([p.x, p.y]) - far([q.x, q.y]))[0]; if (!d) return '';
  const cell = [Math.floor(worldCoord(d.x + Math.sign(d.nx) * 0.5)), Math.floor(worldCoord(d.y + Math.sign(d.ny) * 0.5))];
  enterRoom('hotelroom', { lobby: { ...d.sh, cell, district: districtAt(cell[0] + 0.5, cell[1] + 0.5), ret: [d.x, d.y, Math.atan2(rel(cell[1] + 0.5 - d.y), rel(cell[0] + 0.5 - d.x))] }, suite: false }, ROOM_DEFS.hotelroom.entry);
  return 'A hotel room.';
}
// dev tools (dev.js, Other)
function policyDev(act) {
  const left = [policy.face && `somebody else (${policy.face.name}, ${policy.face.tall > 0 ? 'taller' : 'shorter'})`, policy.off && { name: 'name a letter out', steps: 'late footsteps' }[policy.off], policy.notice && `notice on day ${policy.notice.day}`].filter(Boolean);
  return `<div class="grp">revival policy</div><p class="note">${policy.plan ? `${POLICY_PLANS[policy.plan].name}, due day ${policy.due} (today is ${dayNum})` : 'no plan'}${left.length ? `; ${left.join(', ')}` : ''}</p>
    <div class="bar">${act('No plan', () => { policy.plan = null; })}${Object.entries(POLICY_PLANS).map(([id, p]) => act(p.name, () => { policy.plan = id; policy.due = dayNum + POLICY_WEEK; })).join('')}${act('Die now', () => { closeDev(); passOut('Dev tools.'); })}${act('A week passes', () => { dayNum += 7; })}</div>`;
}
