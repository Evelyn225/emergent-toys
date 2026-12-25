// ===== K: a kiss. Whoever's in front of you has an opinion about it, and it isn't usually a good one: most step back or
// tell you off, some slap you, a few run. Now and then somebody's charmed. Make a habit of it and the police get a call.
// Never a child. In multiplayer it's for another player: they're told, and K gives it back.
const KISS = { again: 1.2, hearts: 1.6, habit: 3, habitT: 60, back: 10 }; // seconds: between two; how long the hearts last; (habit: this many unwanted ones in habitT); how long they have to kiss you back
const kisses = []; // hearts going up: { x, y, z, rk, t, warm (or it went badly) }
const kissLog = []; let kissT = -9;
const kissAdult = p => !p.noKiss && !p.fig?.kid && !p.look?.kid && (p.h ?? 1.75) >= 1.5; // (a room's people are in metres)
function kissFront(x, y, reach) { const ex = rel(x - px), ey = rel(y - py), d = Math.hypot(ex, ey); return d <= reach && (d < .01 || (ex * Math.cos(a) + ey * Math.sin(a)) / d > .6) ? d : Infinity; }
function kissTarget() {
  const inside = mode === 'room', reach = inside ? 1.5 : .3; let best = null, bd = Infinity;
  const offer = (kind, who, x, y) => { const d = kissFront(x, y, reach); if (d < bd) { bd = d; best = { kind, who, x, y }; } };
  if (net.on) for (const p of net.peers.values()) { const s = netViewOf(p); if (p.hello && !p.mismatch && !p.stale && s && s.rk === netRoomKey() && !s.veh && !s.craft) offer('player', p, s.x, s.y); }
  if (best) return best; // (a friend before a stranger)
  if (inside) { for (const p of room.props) if (isRoomPerson(p) && !p.roomFlee && kissAdult(p)) offer('room', p, p.x, p.y); }
  else if (mode === 'walk') {
    const dog = nearWalkedDog(); if (dog) return { kind: 'dog', who: dog, x: dog.x, y: dog.y };
    for (const p of people) if (!p.hidden && !p.dead && !p.down && !p.flee && kissAdult(p)) offer('person', p, p.x, p.y);
    for (const c of footCops) if (!c.dead && !c.chase) offer('cop', c, c.x, c.y);
    const b = !SCENE_ACTORS.bernie.dead && owned.homes.length && bernieOut() && bernieSpot(); if (b) offer('bernie', SCENE_ACTORS.bernie, b.x, b.y);
  }
  return best;
}
function kissHearts(x, y, z, warm) { kisses.push({ x, y, z, rk: netRoomKey(), t: T, warm }); if (kisses.length > 12) kisses.shift(); }
function sfxKiss() { if (!actx) return; const at = actx.currentTime; burst(at, .035, [filt('highpass', 2200)], .07); tone(at + .03, 900, .05, .05); }
const KISS_LINES = {
  no: ['"Whoa. No. Absolutely not."', '"Do I KNOW you?"', '"Personal space! It\'s a whole thing!"', '"I\'m married." They aren\'t wearing a ring.', '"Ew. Your breath smells like a food cart."',
    'They lean so far back they nearly fall over.', '"Try hello first. Hello is free."', 'They hold up a hand and you kiss that instead. Nobody\'s happy.'],
  slap: ['*SLAP* "Not even slightly."', '*SLAP* You had that coming.', 'They hit you with their bag. Twice.'],
  run: ['They say nothing and leave. Quickly.', '"HELP. No. Bye."', 'They\'ve remembered they need to be anywhere else.'],
  again: ['"AGAIN?"', '"I said no the first time!"', '"You\'re that kissing person. Everybody\'s talking about you."'],
  yes: ['They go bright red. "Well. Hello."', '"Ha! That\'s made my week, that has."', 'They laugh and kiss you on the cheek.', '"...Do you come here often?"'],
  seated: ['They keep looking at their drink. "No."', '"I\'m eating."', '"Can I just have one evening?"'],
};
function kiss(roll = Math.random()) {
  if (T - kissT < KISS.again) return;
  kissT = T;
  const t = kissTarget(), inside = mode === 'room', up = inside ? 1.75 : .175;
  if (!t) return say(pick(['You blow a kiss at nobody in particular.', 'You pucker up. The city looks away.']), 2);
  sfxKiss();
  const floor = inside ? 0 : walkGround(t.x, t.y), hearts = warm => kissHearts(t.x, t.y, floor + up, warm);
  if (t.kind === 'player') return kissPlayer(t.who, hearts);
  if (t.kind === 'dog') { t.who.talk = 3; hearts(true); return say('You kiss the dog on the head. Best decision you\'ve made all day.', 3); }
  if (t.kind === 'bernie') { hearts(true); return say(bernie.met ? 'Bernie pats your cheek. "Careful. At my age that\'s a proposal."' : 'The woman on the chair raises an eyebrow. "Buy me a coffee first."', 4); }
  if (t.kind === 'cop') { hearts(false); say('"Sir. Ma\'am. Whatever this is. You\'re under arrest."', 4); return addWanted('harass', px, py, true); }
  const p = t.who, before = p.kissed || 0; p.kissed = before + 1;
  if (!before && roll < .14) { hearts(true); p.talk = Math.max(p.talk || 0, 3); return say(pick(KISS_LINES.yes), 3); }
  hearts(false);
  while (kissLog.length && kissLog[0] < T - KISS.habitT) kissLog.shift();
  kissLog.push(T);
  const slap = roll > (before ? .5 : .74), runs = t.kind === 'person' && (before || !slap && roll > .5);
  if (slap) { needs.health = Math.max(1, needs.health - 2); gun.hurtT = T; if (actx) burst(actx.currentTime + .1, .05, [filt('bandpass', 1500, 1)], .3); }
  if (t.kind === 'person') {
    const ex = rel(p.x - px), ey = rel(p.y - py), d = Math.hypot(ex, ey) || 1;
    if (runs) { p.talk = 0; p.flee = { x: ex / d, y: ey / d, t: 2.5 + Math.random() * 1.5 }; } else p.talk = Math.max(p.talk || 0, 2);
  }
  say(pick(before && !slap ? KISS_LINES.again : slap ? KISS_LINES.slap : runs ? KISS_LINES.run : t.kind === 'room' && /^sit/.test(p.pose) ? KISS_LINES.seated : KISS_LINES.no), 3);
  if (kissLog.length >= KISS.habit) { kissLog.length = 0; crime('harass', ...crimePos()); }
}
// another player: everybody hears of it, so whoever's watching sees the hearts too
function kissPlayer(p, hearts) {
  const back = net.kissFrom && net.kissFrom.id === p.id && netNow() < net.kissFrom.until; net.kissFrom = null;
  net.tx.send('kiss', { to: p.id, back: !!back }); hearts(true);
  say(back ? `You kiss ${p.name} back.` : `You kiss ${p.name}.`, 3);
}
function netKissMessage(type, data, from, p, now) {
  if (type !== 'kiss') return false;
  if (!data || typeof data.to !== 'string' || !netAllow(p.kissBucket ||= {}, now, 1, 3)) return true;
  const mine = data.to === net.selfId, to = mine ? null : net.peers.get(data.to), s = to && netViewOf(to), by = netViewOf(p);
  if (mine) {
    if (!by || by.rk !== netRoomKey() || near(by.x, by.y, px, py) > (mode === 'room' ? 4 : 1)) return true; // (not from across town)
    sfxKiss(); kissHearts(by.x, by.y, (by.z || 0) + (mode === 'room' ? 1.75 : .175), true);
    if (!data.back) net.kissFrom = { id: from, until: now + KISS.back };
    say(data.back ? `${p.name} kisses you back.` : `${p.name} kisses you. K: kiss them back`, 4);
  } else if (s && s.rk === netRoomKey()) kissHearts(s.x, s.y, (s.z || 0) + (mode === 'room' ? 1.75 : .175), true);
  return true;
}
// a few small hearts going up off them; one broken one if it wasn't welcome. (Written over the picture, like the names)
function kissOverlay() {
  if (!kisses.length) return;
  const unit = mode === 'room' ? 1 : .1, rk = netRoomKey();
  g.save(); g.textBaseline = 'top';
  for (let k = kisses.length - 1; k >= 0; k--) {
    const h = kisses[k], q = (T - h.t) / KISS.hearts;
    if (q > 1 || q < 0) { kisses.splice(k, 1); continue; }
    if (h.rk !== rk) continue;
    const vx = mode === 'room' ? h.x - px : rel(h.x - px), vy = mode === 'room' ? h.y - py : rel(h.y - py), at = netProject(vx, vy, h.z);
    if (!at) continue;
    const big = clamp(projY * .14 * unit / at.depth * FS, 9, 64), x = at.c * cw, y = smoothRow(at.c, at.r) * FS;
    for (let n = 0; n < (h.warm ? 3 : 1); n++) {
      const f = q * 1.5 - n * .22; if (f < 0 || f > 1) continue;
      const fs = Math.round(big * (h.warm ? 1 - n * .16 : 1) * Math.min(1, .3 + f * 5)), word = h.warm ? '<3' : '</3';
      g.font = `bold ${fs}px monospace`; g.globalAlpha = 1 - f * f;
      const w = g.measureText(word).width, left = x - w / 2 + (h.warm ? ((n + 1) % 3 - 1) * big * .9 + Math.sin(f * 7 + n * 2) * big * .2 : 0), top = y - big * (h.warm ? 1.2 + f * 2.6 : 1.2 + f * .8);
      g.fillStyle = '#000'; g.fillText(word, left + Math.max(1, fs / 14), top + Math.max(1, fs / 14)); g.fillStyle = h.warm ? n & 1 ? '#f8a' : '#f45' : '#aab'; g.fillText(word, left, top);
    }
  }
  g.restore();
}
