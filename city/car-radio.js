// ===== the radio: real internet radio stations, by genre, from three places. A car's radio (at the wheel, or in the back
// of a cab: B steps through the genres and then off, held it's a wheel of them all: radio-wheel.js), a boombox tuned to the radio (goods.js), and the shops and cafes
// that play music (a station to suit each one, in place of the recorded beds: audio-mix.js). The stations come from
// Radio Browser (radio-browser.info), a free, community-run directory of public station streams: the most-played
// working ones in each genre, over HTTPS (an http stream won't play on an https page), in a codec a browser plays (not an
// HLS playlist). If the directory can't be reached, a few long-running listener-supported stations stand in. A stream
// that fails moves on to the next station in its genre.
// The radio is in the world: get out of the car and you still hear it from the car, muffled, fading as you walk away;
// step out of a shop and its music follows you out of the door the same way. That takes Web Audio (a filter, a panner),
// which a stream only allows if its server says so (CORS): most do (Icecast's default). A stream that won't is played
// plain instead, which can still fade with distance but not muffle or pan. One stream plays at a time: the car you're
// in if its radio is on, then your boombox, then the shop you're in, then a parked car or a shop door you've left.
// settings.radio: the car genre last on, or -1 for off; settings.venueRadio: false for the recorded beds in shops.
const RADIO_GENRES = [['Jazz', 'jazz'], ['Hip hop', 'hiphop'], ['Rock', 'rock'], ['Electronic', 'electronic'], ['Lo-fi', 'lofi'],
  ['Classical', 'classical'], ['Soul', 'soul'], ['Talk', 'news']];
// (the directory's own round-robin name first, then two of its servers)
const RADIO_DIRECTORY = ['https://all.api.radio-browser.info', 'https://de1.api.radio-browser.info', 'https://de2.api.radio-browser.info'];
const RADIO_PER_GENRE = 6;
// if the directory's down: SomaFM, listener-supported and streaming since 2000. [genre tag, name, stream]
const RADIO_FALLBACK = [['jazz', 'SomaFM Sonic Universe', 'https://ice2.somafm.com/sonicuniverse-128-mp3'],
  ['electronic', 'SomaFM Groove Salad', 'https://ice2.somafm.com/groovesalad-128-mp3'],
  ['lofi', 'SomaFM Fluid', 'https://ice2.somafm.com/fluid-128-mp3'],
  ['rock', 'SomaFM Underground 80s', 'https://ice2.somafm.com/u80s-128-mp3'],
  ['soul', 'SomaFM Seven Inch Soul', 'https://ice2.somafm.com/7soul-128-mp3']];
const RADIO_CODECS = new Set(['MP3', 'AAC', 'AAC+', 'OGG']);
// stations picked by hand for each genre: no ad breaks (public or listener-funded; KEXP has short sponsor credits) and
// each sends CORS, so it plays through Web Audio (heard in the world, the shop speakers' filtering). Checked Dec 2026.
// They play first; the directory's come after them, for if none of these will. [name, stream]
const RADIO_FR = k => `https://icecast.radiofrance.fr/${k}-midfi.mp3`, RADIO_SOMA = k => `https://ice2.somafm.com/${k}-128-mp3`;
const RADIO_CURATED = {
  jazz: [['FIP Jazz', RADIO_FR('fipjazz')], ['France Musique La Jazz', RADIO_FR('francemusiquelajazz')], ['SomaFM Sonic Universe', RADIO_SOMA('sonicuniverse')]],
  hiphop: [['FIP Hip-Hop', RADIO_FR('fiphiphop')], ['FIP Groove', RADIO_FR('fipgroove')]],
  rock: [['Radio Paradise Rock Mix', 'https://stream.radioparadise.com/rock-192'], ['FIP Rock', RADIO_FR('fiprock')], ['KEXP', 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3'],
    ['SomaFM Underground 80s', RADIO_SOMA('u80s')]],
  electronic: [['FIP Electro', RADIO_FR('fipelectro')], ['Nightride FM', 'https://stream.nightride.fm/nightride.mp3'], ['SomaFM Groove Salad', RADIO_SOMA('groovesalad')],
    ['Nightride Datawave', 'https://stream.nightride.fm/datawave.mp3']],
  lofi: [['Radio Paradise Mellow Mix', 'https://stream.radioparadise.com/mellow-192'], ['Nightride Chillsynth', 'https://stream.nightride.fm/chillsynth.mp3'],
    ['Nightwave Plaza', 'https://radio.plaza.one/mp3'], ['SomaFM Fluid', RADIO_SOMA('fluid')]],
  classical: [['France Musique Classique Plus', RADIO_FR('francemusiqueclassiqueplus')], ['France Musique Baroque', RADIO_FR('francemusiquebaroque')],
    ['France Musique Opera', RADIO_FR('francemusiqueopera')], ['France Musique Easy Classique', RADIO_FR('francemusiqueeasyclassique')]],
  soul: [['SomaFM Seven Inch Soul', RADIO_SOMA('7soul')], ['FIP Groove', RADIO_FR('fipgroove')], ['FIP', RADIO_FR('fip')]],
  // talk: public broadcasters with no commercials (StreamTheWorld's redirect, as its numbered servers change)
  news: [['CBC Radio One', 'https://playerservices.streamtheworld.com/api/livestream-redirect/CBLAFM_CBC.mp3'],
    ['ABC Radio National', 'https://abc.streamguys1.com/live/rnnsw/icecast.audio'],
    ['C-SPAN Radio', 'https://playerservices.streamtheworld.com/api/livestream-redirect/CSPANRADIO.mp3']],
};
const radio = { genre: -1, stations: new Map(), loading: new Map(), tried: 0, audio: null, spatialEl: null, graph: null, el: null, playing: null, want: false, label: '', cur: null, live: false, car: null, door: null, static: null, staticLoading: false };
// the stations for a genre tag: [{name, url, uuid}], kept once found: the curated ones at once (list.curated: how
// many), the directory's joining the end when they come; with none curated, the directory's (the fallback ones if it fails)
function radioStations(tag) {
  if (radio.stations.has(tag)) return Promise.resolve(radio.stations.get(tag));
  const picked = (RADIO_CURATED[tag] || []).map(([name, url]) => ({ name, url, uuid: null }));
  if (picked.length) {
    picked.curated = picked.length; radio.stations.set(tag, picked);
    radioDirectory(tag).then(list => { for (const s of list) if (!picked.some(p => p.url === s.url)) picked.push(s); });
    return Promise.resolve(picked);
  }
  return radioDirectory(tag).then(list => { radio.stations.set(tag, list); return list; });
}
function radioDirectory(tag) {
  if (radio.loading.has(tag)) return radio.loading.get(tag);
  const query = `/json/stations/search?tag=${encodeURIComponent(tag)}&order=clickcount&reverse=true&hidebroken=true&is_https=true&limit=100`;
  const tryServer = k => k >= RADIO_DIRECTORY.length ? Promise.resolve([]) : fetch(RADIO_DIRECTORY[k] + query, { cache: 'no-store' })
    .then(r => r.ok ? r.json() : Promise.reject(r.status)).catch(() => tryServer(k + 1));
  const job = tryServer(0).then(rows => {
    const list = radioPickStations(Array.isArray(rows) ? rows : [], tag);
    const fallback = RADIO_FALLBACK.filter(f => f[0] === tag).map(([, name, url]) => ({ name, url, uuid: null }));
    const out = list.length ? list : fallback;
    radio.loading.delete(tag);
    return out;
  });
  radio.loading.set(tag, job);
  return job;
}
// what a genre tag can be spelled as in the directory's own tags
const RADIO_TAG_ALIASES = { hiphop: ['hiphop', 'hip hop', 'hip-hop'], lofi: ['lofi', 'lo-fi'], news: ['news', 'talk'] };
// the directory's search matches inside tags ("xmas rock" for rock) and tag-stuffers list every genre there is,
// so a station must carry the genre as a whole tag, among a short list, and not be a holiday station
function radioTagsFit(tags, tag) {
  if (typeof tags !== 'string') return true;
  const list = tags.toLowerCase().split(',').map(t => t.trim()).filter(Boolean);
  if (list.length > 10 || list.some(t => /christmas|xmas|holiday|advent|weihnacht|noel|noël/.test(t))) return false;
  const want = RADIO_TAG_ALIASES[tag] || [tag];
  return list.some(t => want.includes(t));
}
// the directory's rows down to the playable ones, best first, one per stream (some stations are listed twice)
// the player's own language as the directory spells it ("english"), or '' if the browser can't say
function radioLanguage() {
  try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(String(navigator.language || 'en').slice(0, 2)).toLowerCase(); }
  catch (e) { return ''; }
}
function radioPickStations(rows, tag = '', lang = radioLanguage()) {
  const seen = new Set(), out = [];
  // stations in the player's language first, the rest after, each part still most-played first
  const speaks = s => lang && String(s.language || '').toLowerCase().split(',').some(l => l.trim() === lang);
  rows = rows.filter(speaks).concat(rows.filter(s => !speaks(s)));
  for (const s of rows) {
    if (tag && !radioTagsFit(s.tags, tag)) continue;
    const url = String(s.url_resolved || s.url || '');
    if (!url.startsWith('https://') || s.hls || /\.m3u8(\?|$)/i.test(url) || s.lastcheckok === 0) continue;
    if (s.codec && !RADIO_CODECS.has(String(s.codec).toUpperCase())) continue;
    const name = String(s.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name || seen.has(url)) continue;
    seen.add(url); out.push({ name, url, uuid: s.stationuuid || null });
    if (out.length >= RADIO_PER_GENRE) break;
  }
  return out;
}
const inRadioCar = () => mode === 'drive' || mode === 'taxi';
// B in a car: the next genre, and after the last, off
function radioNext() {
  const next = radio.genre + 1 >= RADIO_GENRES.length ? -1 : radio.genre + 1;
  radioTune(next);
  return next;
}
// the car radio to a genre (-1: off). Heard from whichever car you're in, and the one you've just got out of
function radioTune(genre, quiet = false) {
  radio.genre = genre;
  settings.radio = genre; saveSettings();
  if (genre < 0) { if (radio.cur?.who === 'car') radioStop(); radio.label = ''; if (!quiet) say('Radio off.', 2); return; }
  radio.label = RADIO_GENRES[genre][0];
  if (inRadioCar()) radio.car = me;
  if (!quiet) say(`Radio: ${radio.label}. Tuning...`, 2);
  const w = radioWanted();
  if (w && w.who === 'car') radioLoad(w, quiet);
}
// what each kind of shop has on, when it has music on at all (ROOM_AUDIO's bossa or coffee bed); cafes play jazz
const VENUE_GENRE = { bar: 'soul', diner: 'rock', burgerjoint: 'rock', stripclub: 'electronic', hotel: 'jazz', grandhotel: 'classical', hotelroom: 'jazz',
  florist: 'classical', store: 'lofi', laundry: 'soul', barber: 'hiphop', petshop: 'lofi', grocer: 'soul', deli: 'jazz', hardware: 'rock', skate: 'hiphop',
  sports: 'hiphop', toys: 'lofi', thrift: 'soul', records: 'rock', tattoo: 'rock', pizzeria: 'soul', taqueria: 'soul', sushibar: 'lofi', icecream: 'lofi',
  bakery: 'jazz', chickenshop: 'hiphop', kebabshop: 'electronic', bento: 'lofi', takoyaki: 'lofi', donutshop: 'soul', juicebar: 'electronic', bagelshop: 'jazz',
  thai: 'lofi', kissaten: 'jazz', izakaya: 'jazz', bodega: 'hiphop', markethall: 'soul', fruitshop: 'lofi', motel: 'rock', welding: 'rock', tireshop: 'rock',
  tailor: 'classical', antiques: 'classical', drugstore: 'lofi', delicatessen: 'jazz', gacha: 'electronic', roastery: 'jazz', pharmacy: 'lofi', tobacco: 'jazz',
  video: 'electronic', herbs: 'lofi', phones: 'electronic', pawn: 'soul', liquor: 'rock', jeweler: 'classical', gas: 'rock', terminal: 'lofi' };
// (headless test runs keep the recorded beds, so the audio tests don't hang on a real stream; a test can opt in)
const venueRadioOn = () => settings.venueRadio !== false && (!navigator.webdriver || !!window.__venueRadioTest);
// the shop you're in, if it has music on: { tag, level (the bed it replaces), key (one station per shop) }
function venueRadio() {
  if (mode !== 'room' || !room || room.burgled || !venueRadioOn()) return null;
  const sh = room.cell && SHOP[idx(room.cell[0], room.cell[1])];
  return venueMusic(room.kind, room.word, sh ? shopRadioCell(sh, room.cell) : room.cell || audioWorldPosition(mode, room, px, py).map(Math.floor), room.suite);
}
// what a kind of place has on, if anything, at a level to stand in for its recording; one station per shop (cell)
function venueMusic(k, word, cell, suite) {
  const [, bossa, coffee] = ROOM_AUDIO[k] || [0, 0, 0], cafe = CAFE_WORDS.has(word);
  const level = cafe ? 0.8 : k === 'hotelroom' ? (suite ? 0.2 : 0) : Math.max(bossa, coffee);
  if (level <= 0) return null;
  const tag = cafe ? 'jazz' : VENUE_GENRE[k] || (bossa >= coffee ? 'jazz' : 'lofi');
  return { who: 'venue', tag, level, key: `venue:${tag}:${cell[0]},${cell[1]}`, pick: Math.floor(hash(cell[0], cell[1], 91) * 997) };
}
// a shop across several cells is one shop: the same station from the street as inside, whichever door you go in by
const shopRadioCell = (sh, cell) => sh.radioCell ||= [...cell];
// walking past a shop with music on: you hear it through its walls, and the stream's loading from the moment you're in
// earshot, so it's already playing when you go in. The nearest one (the one already on, by a little)
const RADIO_STREET_R = 2.5; // cells: as far as a shop's music carries (its door's range)
const RADIO_STREET_LOAD = 4; // cells: from here a shop's stream starts, silent, so it's playing by the time you hear it
// heard from outside: through a glass front and an open door, so clear enough to make out, fading to nothing by 30m
const RADIO_SHOP_OUT = { range: RADIO_STREET_R, ref: 1, muffle: 1800, shell: 0.9 };
const radioStreet = { t: -Infinity, w: null };
function streetRadio() {
  if (mode !== 'walk' || !venueRadioOn() || typeof SHOP === 'undefined') return null;
  const now = performance.now();
  if (now - radioStreet.t < 250) return radioStreet.w; // (a few times a second is plenty)
  radioStreet.t = now;
  let best = null, bd = Infinity;
  const cx = Math.floor(px), cy = Math.floor(py);
  for (let dy = -RADIO_STREET_LOAD; dy <= RADIO_STREET_LOAD; dy++) for (let dx = -RADIO_STREET_LOAD; dx <= RADIO_STREET_LOAD; dx++) {
    const x = worldCoord(cx + dx), y = worldCoord(cy + dy), sh = SHOP[idx(x, y)];
    if (!sh || sh.kind === SHOP_SHUT || sh.kind === SHOP_APTS || sh.base || sh.islandCabin || sh.stadium || !openAt(sh, tod) || homeAt(sh)) continue;
    const v = venueMusic(ROOM_FOR[sh.word] || 'store', sh.word, shopRadioCell(sh, [x, y]));
    if (!v) continue;
    const dist = Math.hypot(rel(x + 0.5 - px), rel(y + 0.5 - py));
    if (dist > RADIO_STREET_LOAD) continue;
    const w = { ...v, at: [x + 0.5, y + 0.5], ...RADIO_SHOP_OUT };
    w.preload = radioHeard(w).gain <= 0.002; // (not heard yet: loading, playing silent)
    const d = dist * (v.key === radio.cur?.key ? 0.8 : 1);
    if (d < bd) { bd = d; best = w; }
  }
  return radioStreet.w = best;
}
const BOOMBOX_RADIO = 'radio:'; // a boombox song that's a radio genre: 'radio:jazz' (goods.js)
const radioSong = song => typeof song === 'string' && song.startsWith(BOOMBOX_RADIO);
const CAR_RADIO_OUT = { range: 4, ref: 0.8, muffle: 1100, shell: 0.4 }; // (a car stereo through shut doors, gone by 40m)
const carRadioOf = c => ({ who: 'car', tag: RADIO_GENRES[c.radio][1], key: `car:${c.radio}`, level: 1 });
// another player going by with theirs on: the nearest (net.js has what each of them's tuned to)
function netCarRadio() {
  if (!net.on || !net.cars) return null;
  const [lx, ly] = audioWorldPosition(mode, room, px, py); let best = null, bd = CAR_RADIO_OUT.range;
  for (const c of net.cars.values()) if (c.radio >= 0 && !c.wrecked) { const d = Math.hypot(rel(c.x - lx), rel(c.y - ly)); if (d < bd) { bd = d; best = c; } }
  return best && { ...carRadioOf(best), at: [best.x, best.y], ...CAR_RADIO_OUT };
}
// which stream should be on now, or null: [who, tag, key, level, and where it is]
function radioWanted() {
  if (dream) return null;
  const inCar = inRadioCar();
  if (inCar && radio.genre >= 0) return { who: 'car', tag: RADIO_GENRES[radio.genre][1], key: `car:${radio.genre}`, level: 1, inside: true };
  if (mode === 'ride' && me?.radio >= 0) return { ...carRadioOf(me), inside: true }; // (in another player's car: whatever they've got on)
  if (fx.boombox && radioSong(fx.song)) { const tag = fx.song.slice(BOOMBOX_RADIO.length); return { who: 'box', tag, key: `box:${tag}`, level: 0.8, inside: true }; }
  const v = venueRadio();
  if (v) { radio.door = { key: v.key, at: audioWorldPosition(mode, room, px, py), level: v.level }; return { ...v, inside: true }; }
  // out of earshot of these, the stream stops (or for a car, waits: you'll be back)
  const parked = !inCar && radio.genre >= 0 && radio.car && !radio.car.wrecked && cars.includes(radio.car) ? { who: 'car', tag: RADIO_GENRES[radio.genre][1], key: `car:${radio.genre}`, level: 1, at: [radio.car.x, radio.car.y], range: 4, ref: 0.8, muffle: 1100, shell: 0.4 } : null;
  if (!parked || radioHeard(parked).gain <= 0.002) { const theirs = netCarRadio(); if (theirs) return theirs; const st = streetRadio(); if (st) return st; } // (your car's out of earshot: the shops you're passing)
  if (parked) return parked; // (cells are 10m: a car stereo through shut doors, gone by 40m)
  if (radio.door && radio.cur?.key === radio.door.key && mode !== 'room') return { who: 'venue', key: radio.door.key, level: radio.door.level, at: radio.door.at, ...RADIO_SHOP_OUT }; // (a shop's music out of its door: gone by 25m)
  return null;
}
// tune the stream to a source (a car's genre, the boombox, a shop)
function radioLoad(w, quiet = true) {
  radio.cur = { key: w.key, who: w.who, tag: w.tag, t0: performance.now() }; radio.live = false; radio.tried = 0;
  const cur = radio.cur;
  radioStations(w.tag).then(list => { if (radio.cur === cur) radioPlayFrom(list, quiet, (w.pick || 0) % Math.max(1, list.curated || list.length)); }); // (a shop's pick among the curated)
}
// start station number (start + radio.tried) of the list, or the next that works
function radioPlayFrom(list, quiet, start = 0) {
  const cur = radio.cur;
  if (!cur) return;
  if (radio.tried >= list.length && cur.who === 'venue') { radioGiveUp(); return; } // (the shop keeps its recording)
  if (radio.tried >= list.length) { radioStop(); if (!quiet) say(`Radio: ${RADIO_GENRES.find(g => g[1] === cur.tag)?.[0] || 'radio'}. No signal.`, 3); return; }
  const s = list[(start + radio.tried) % list.length];
  // in the world through Web Audio if the station allows it (and the sound's started); plain if not
  const spatial = !s.plain && radioCanSpatial();
  const el = radioAudio(spatial), other = el === radio.spatialEl ? radio.audio : radio.spatialEl;
  if (other) radioRelease(other);
  radio.playing = s; radio.el = el; radio.live = false;
  el.src = s.url;
  radio.want = true;
  el.onplaying = () => { if (radio.playing === s && !radio.live) { radio.live = true; radio.liveAt = performance.now(); } };
  el.onerror = () => {
    if (radio.cur !== cur || radio.playing !== s) return;
    if (el === radio.spatialEl) s.plain = true; else radio.tried++; // (refused to Web Audio: the same station plain; plain too: the next one)
    radioPlayFrom(list, quiet, start);
  };
  radioApply(true);
  if (!quiet) say(`${cur.who === 'box' ? 'Boombox' : 'Radio'}: ${RADIO_GENRES.find(g => g[1] === cur.tag)?.[0] || ''} - ${s.name}`, 3);
  if (s.uuid) fetch(`${RADIO_DIRECTORY[0]}/json/url/${encodeURIComponent(s.uuid)}`, { cache: 'no-store' }).catch(() => {}); // (the directory counts a play: how it ranks stations)
}
const radioCanSpatial = () => !radio.noSpatial && typeof actx !== 'undefined' && !!actx && actx.state === 'running' && !!musicBus && typeof actx.createMediaElementSource === 'function';
// the plain element, or the one wired through Web Audio (once wired, an element stays wired: so two)
function radioAudio(spatial = false) {
  if (!spatial) { if (!radio.audio) { radio.audio = new Audio(); radio.audio.preload = 'none'; } return radio.audio; }
  if (!radio.spatialEl) {
    try {
      const el = new Audio(); el.preload = 'none'; el.crossOrigin = 'anonymous';
      const src = actx.createMediaElementSource(el), f = t => { const b = actx.createBiquadFilter(); b.type = t; return b; };
      const hp = f('highpass'), pk = f('peaking'), lp = f('lowpass'), pan = actx.createStereoPanner(), gain = actx.createGain();
      const echo = actx.createDelay(0.2), fb = actx.createGain(), wet = actx.createGain();
      hp.frequency.value = 20; pk.frequency.value = 2000; pk.Q.value = 0.9; pk.gain.value = 0; lp.frequency.value = 18000;
      echo.delayTime.value = 0.045; fb.gain.value = 0.3; wet.gain.value = 0; gain.gain.value = 0;
      src.connect(hp); hp.connect(pk); pk.connect(lp); lp.connect(pan); pan.connect(gain); gain.connect(musicBus);
      lp.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(pan); // (a shop's echo off its walls)
      radio.spatialEl = el; radio.graph = { hp, pk, lp, wet, pan, gain };
    } catch (e) { radio.noSpatial = true; return radioAudio(false); } // (the browser won't wire it up: plain it is, from now on)
  }
  return radio.spatialEl;
}
function radioRelease(el) { el.onerror = el.onplaying = null; el.pause(); el.removeAttribute('src'); el.load(); } // (stop downloading the stream)
function radioStop() {
  radio.want = false; radio.playing = null; radio.cur = null; radio.live = false;
  for (const el of [radio.audio, radio.spatialEl]) if (el) radioRelease(el);
}
// a shop's station that didn't come in in time (or at all): this visit, the shop's own recording, and no switching over
// halfway through a song once the stream does turn up
function radioGiveUp() {
  if (radio.cur) radio.cur.gaveUp = true;
  radio.want = false; radio.playing = null; radio.live = false;
  for (const el of [radio.audio, radio.spatialEl]) if (el) radioRelease(el);
}
// where you hear it from: in the car, holding the boombox, in the shop, all of it; from outside, through the car's body or
// the shop's walls, by distance and muffled
function radioHeard(w) {
  if (!w || w.inside) return { gain: w ? 1 : 0, cutoff: 18000, pan: 0 };
  const [lx, ly] = audioWorldPosition(mode, room, px, py), p = soundDistanceProfile(rel(w.at[0] - lx), rel(w.at[1] - ly), 0, a, w.range, w.ref, mode === 'room');
  return { gain: p.gain * (w.shell ?? 1), cutoff: Math.min(p.cutoff, w.muffle), pan: p.pan }; // (shell: the car's body, the shop's walls)
}
// how loud each source is at full volume (streams are mastered louder than the recorded beds)
const RADIO_LEVEL = { car: 0.55, box: 0.45, venue: 0.4 };
// once the stream's playing, how long it takes to come up (ms): in a car, at once, over the static; in a shop, as if
// it had been on all along and you'd walked in to it
const RADIO_FADE_IN = { car: 250, box: 250, venue: 1500 };
// how long a shop sits quiet (its chatter, no recording) for its station to come in, before it puts the recording on
const RADIO_VENUE_WAIT = 4000;
const radioFade = () => radio.live ? clamp((performance.now() - (radio.liveAt ?? 0)) / (RADIO_FADE_IN[radio.cur?.who] || 250), 0, 1) : 0;
// should it be heard right now? (the car radio test reads this)
const radioAudible = () => { const w = radioWanted(); return radio.want && !!radio.cur && !radio.cur.gaveUp && soundOn && !paused && !document.hidden && (radioHeard(w).gain > 0.002 || !!w?.preload) && w?.key === radio.cur.key; }; // (preload: playing, silent, coming up on a shop)
// every frame: the volume, the muffling, and playing or not. force: start it even if it looked like it already was
function radioApply(force = false) {
  const el = radio.el;
  if (!el || !radio.playing) return;
  const w = radioWanted(), heard = radioHeard(w && w.key === radio.cur?.key ? w : null), level = (RADIO_LEVEL[radio.cur?.who] || 0.5) * (w?.who === 'venue' ? w.level / 0.8 : w?.who === 'car' || w?.who === 'box' ? radioVolume() ** 1.5 : 1) * radioFade();
  if (el === radio.spatialEl && radio.graph) { // through the music bus: the master and music volumes are already on it
    const now = actx.currentTime, g = radio.graph, shop = radio.cur?.who === 'venue';
    g.gain.gain.setTargetAtTime(level * heard.gain, now, 0.08); g.pan.pan.setTargetAtTime(heard.pan, now, 0.15);
    // a shop's ceiling speakers: no bass, no air, a honk in the middle, the room ringing a little
    g.lp.frequency.setTargetAtTime(Math.min(heard.cutoff, shop ? 5500 : 18000), now, 0.15);
    g.hp.frequency.setTargetAtTime(shop ? 280 : 20, now, 0.15); g.pk.gain.setTargetAtTime(shop ? 5 : 0, now, 0.15); g.wet.gain.setTargetAtTime(shop ? 0.2 : 0, now, 0.15);
  } else el.volume = clamp(clamp(settings.master * settings.music, 0, 1) ** 1.5 * level * heard.gain * 1.6 * (quietNow() ? 0 : 1), 0, 1);
  const on = radioAudible();
  if (on && (el.paused || force)) { const p = el.play(); if (p && p.catch) p.catch(() => {}); } // (refused before any click: the next frame after one)
  else if (!on && !el.paused) el.pause();
}
// the recorded beds a live shop station stands in for (audio.js zeroes them)
// from the moment you walk in: while it's coming in, the shop's quiet but for its chatter, then the station fades up.
// A crossfade from the recording would still be one song cut off for another; if it doesn't come, the recording
function radioCovers(mix) {
  const cur = radio.cur;
  if (cur?.who === 'venue' && !cur.gaveUp && mode === 'room' && (radio.live || performance.now() - cur.t0 < RADIO_VENUE_WAIT)) mix.bossa = mix.coffee = 0;
}
// tuning in: a recording of a dial swept through static (audio/ascii-city/radio-tuning.mp3), from a random point in it,
// while a car's or a boombox's station loads, gone the moment the stream starts playing. Not in shops: there the
// recording they had on carries on until their station's up
const RADIO_STATIC = 0.35;
const radioCanStatic = () => !radio.noStatic && typeof actx !== 'undefined' && !!actx && actx.state === 'running' && !!musicBus && typeof clipBuffer === 'function';
function radioStaticTick() {
  const cur = radio.cur, w = cur ? radioWanted() : null;
  const on = !!cur && cur.who !== 'venue' && !radio.live && w?.key === cur.key && soundOn && !paused && !document.hidden && radioCanStatic();
  const gain = on ? RADIO_STATIC * (RADIO_LEVEL[cur.who] || 0.5) * (cur.who === 'car' || cur.who === 'box' ? radioVolume() ** 1.5 : 1) * radioHeard(w).gain : 0;
  if (gain > 0.001 && !radio.static && !radio.staticLoading) {
    radio.staticLoading = true;
    clipBuffer('radio-tuning').then(buf => {
      radio.staticLoading = false;
      if (!buf) { radio.noStatic = true; return; } // (couldn't load: tuning's silent, as before)
      const src = actx.createBufferSource(), g = actx.createGain();
      src.buffer = buf; src.loop = true; g.gain.value = 0;
      src.connect(g); g.connect(musicBus);
      src.start(0, Math.random() * buf.duration); // (a different stretch of the dial each time)
      radio.static = { src, g, off: 0 };
    });
  }
  const st = radio.static;
  if (!st) return;
  st.g.gain.setTargetAtTime(gain, actx.currentTime, gain > 0 ? 0.05 : 0.03); // (out at once when the station comes in)
  if (gain > 0.001) st.off = 0;
  else if ((st.off += 1) > 20) { try { st.src.stop(); } catch (e) { /* already stopped */ } st.src.disconnect(); st.g.disconnect(); radio.static = null; } // (faded: let it go; next time, a new spot)
}
let radioWasIn = false;
function radioTick() {
  const inCar = inRadioCar();
  if (inCar) radio.car = me;
  if (inCar && !radioWasIn && radio.genre < 0 && (settings.radio ?? -1) >= 0) radioTune(settings.radio, true); // (back in a car: the station you had on)
  radioWasIn = inCar;
  let w = radioWanted();
  if (w && w.who === 'venue' && !w.inside && !w.preload && radioHeard(w).gain < 0.002) { radio.door = null; w = radioWanted(); } // (walked off out of earshot of the shop)
  const cur = radio.cur;
  if (cur?.who === 'venue' && !cur.gaveUp && !radio.live && mode === 'room' && performance.now() - cur.t0 > RADIO_VENUE_WAIT) radioGiveUp(); // (too slow: the recording)
  if (w && w.key !== radio.cur?.key) radioLoad(w, true);
  else if (!w && radio.cur && radio.cur.who !== 'car') radioStop(); // (a shop out of earshot, a boombox off: let the stream go. A car's waits)
  radioApply();
  radioStaticTick();
}
