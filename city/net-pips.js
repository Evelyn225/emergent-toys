// ===== where the other players are, always on screen in multiplayer: a coloured pip each along the GPS strip
// (map-directory.js), and a row under it of who's how far off. Everyone has a colour of their own in the room, the same
// one on every player's screen, for their pip, their name and the maps: their shirt's, unless somebody has it already.
const netColIds = () => [net.selfId, ...net.peers.keys()].filter(Boolean).sort();
function netColours() {
  const ids = netColIds(), shirt = id => id === net.selfId ? net.look?.top : net.peers.get(id)?.hello?.look.top, key = ids.map(id => id + shirt(id)).join();
  if (net.colKey === key) return net.cols;
  const out = new Map(), used = new Set();
  for (const id of ids) { const c = NET_CSS[shirt(id)]; if (c && !used.has(c)) { used.add(c); out.set(id, c); } }
  for (const id of ids) if (!out.has(id)) { const c = NET_CSS.find(c => !used.has(c)) || '#eee'; used.add(c); out.set(id, c); }
  net.colKey = key; return net.cols = out;
}
const netColOf = id => netColours().get(id) || '#eee';
// everyone for the strip, nearest first: { name, color, x, y, distance (m), here (in the same room), gone (not heard from) }
function netPipTargets() {
  if (!net.on || !net.peers.size) return [];
  const p = mapPlayerLocation(), rk = netRoomKey();
  return netMapPlayers().map(q => { const s = net.peers.get(q.id)?.view; return { ...q, color: q.col, here: rk !== 'out' && s?.rk === rk, distance: mapDistance(p, q) * 10 }; })
    .sort((m, n) => (n.here - m.here) || m.distance - n.distance);
}
const netPipWhere = t => t.here ? 'here' : t.gone ? 'lost' : mapMetres(t.distance);
// the row of names: as many as fit in w px, centred on cx
function drawNetPipRow(pips, cx, y, w) {
  const fs = readFS(), gap = fs * .9, r = fs * .28; g.font = fs + 'px monospace';
  const cells = []; let used = 0;
  for (const t of pips) { const label = `${t.name} ${netPipWhere(t)}`, cw_ = g.measureText(label).width + r * 2 + 5; if (used + cw_ + (cells.length ? gap : 0) > w) break; used += cw_ + (cells.length ? gap : 0); cells.push([t, label, cw_]); }
  let x = cx - used / 2;
  for (const [t, label, cw_] of cells) {
    g.globalAlpha = t.gone ? .5 : 1; g.fillStyle = t.color; g.beginPath(); g.arc(x + r, y + fs * .5, r, 0, Math.PI * 2); g.fill();
    g.fillText(label, x + r * 2 + 5, y); x += cw_ + gap;
  }
  g.globalAlpha = 1;
}
// a player in a car: they're where the car is drawn, not where they last said they were (a passenger's own word for it
// comes by way of the driver, so it's late twice over, and their name trailed along behind the car)
function netInCar(s) {
  const id = s && (s.ride || s.veh?.id); if (!id) return s;
  const c = net.cars.get(id) || (netMyVehicleId() === id ? me : null);
  return c && Number.isFinite(c.x) ? { ...s, x: c.x, y: c.y, z: roadGroundHeight(c.x, c.y), rk: 'out' } : s;
}
