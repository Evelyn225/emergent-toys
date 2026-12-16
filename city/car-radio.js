// ===== the car radio: real internet radio stations, by genre. In a car (at the wheel, or in the back of a cab) B steps
// through the genres and then off. The stations come from Radio Browser (radio-browser.info), a free, community-run
// directory of public station streams: the most-played working ones in each genre, over HTTPS (an http stream won't
// play on an https page), in a codec a browser plays (not an HLS playlist). If the directory can't be reached, a few
// long-running listener-supported stations stand in. A stream that fails moves on to the next station in its genre.
// It plays through a plain <audio> element (a station's stream rarely allows the cross-origin reads Web Audio needs),
// at the Master and Music volumes; silent out of the car, paused, with the sound off or the tab hidden, and back
// where you left it when you get in again. settings.radio: the genre last on, or -1 for off.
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
const radio = { genre: -1, stations: new Map(), loading: new Map(), tried: 0, audio: null, playing: null, want: false, fails: 0, label: '' };
// the stations for a genre tag: [{name, url, uuid}], fetched once and kept (the fallback ones if the directory fails)
function radioStations(tag) {
  if (radio.stations.has(tag)) return Promise.resolve(radio.stations.get(tag));
  if (radio.loading.has(tag)) return radio.loading.get(tag);
  const query = `/json/stations/search?tag=${encodeURIComponent(tag)}&order=clickcount&reverse=true&hidebroken=true&is_https=true&limit=100`;
  const tryServer = k => k >= RADIO_DIRECTORY.length ? Promise.resolve([]) : fetch(RADIO_DIRECTORY[k] + query, { cache: 'no-store' })
    .then(r => r.ok ? r.json() : Promise.reject(r.status)).catch(() => tryServer(k + 1));
  const job = tryServer(0).then(rows => {
    const list = radioPickStations(Array.isArray(rows) ? rows : [], tag);
    const fallback = RADIO_FALLBACK.filter(f => f[0] === tag).map(([, name, url]) => ({ name, url, uuid: null }));
    const out = list.length ? list : fallback;
    radio.stations.set(tag, out); radio.loading.delete(tag);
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
function radioTune(genre, quiet = false) {
  radio.genre = genre; radio.tried = 0; radio.fails = 0;
  settings.radio = genre; saveSettings();
  if (genre < 0) { radioStop(); radio.label = ''; if (!quiet) say('Radio off.', 2); return; }
  const [label, tag] = RADIO_GENRES[genre], ask = genre;
  radio.label = label;
  if (!quiet) say(`Radio: ${label}. Tuning...`, 2);
  radioStations(tag).then(list => { if (radio.genre === ask) radioPlayFrom(list, quiet); });
}
// start the genre's station number radio.tried, or the next that works
function radioPlayFrom(list, quiet) {
  const genre = radio.genre;
  if (radio.tried >= list.length) { radioStop(); if (!quiet) say(`Radio: ${radio.label}. No signal.`, 3); return; }
  const s = list[radio.tried];
  radio.playing = s;
  const el = radioAudio();
  el.src = s.url;
  radio.want = true;
  radioApply(true);
  if (!quiet) say(`Radio: ${radio.label} - ${s.name}`, 3);
  if (s.uuid) fetch(`${RADIO_DIRECTORY[0]}/json/url/${encodeURIComponent(s.uuid)}`, { cache: 'no-store' }).catch(() => {}); // (the directory counts a play: how it ranks stations)
  el.onerror = () => { if (radio.genre !== genre || radio.playing !== s) return; radio.tried++; radioPlayFrom(list, quiet); };
}
function radioAudio() {
  if (!radio.audio) { radio.audio = new Audio(); radio.audio.preload = 'none'; }
  return radio.audio;
}
function radioStop() {
  radio.want = false; radio.playing = null;
  if (radio.audio) { radio.audio.onerror = null; radio.audio.pause(); radio.audio.removeAttribute('src'); radio.audio.load(); } // (stop downloading the stream)
}
// should it be heard right now?
const radioAudible = () => radio.want && inRadioCar() && soundOn && !paused && !document.hidden;
// every frame: the volume, and playing or not. force: start it even if it looked like it already was
function radioApply(force = false) {
  const el = radio.audio;
  if (!el || !radio.playing) return;
  el.volume = clamp(settings.master * settings.music, 0, 1) ** 1.5;
  const on = radioAudible();
  if (on && (el.paused || force)) { const p = el.play(); if (p && p.catch) p.catch(() => {}); } // (refused before any click: the next frame after one)
  else if (!on && !el.paused) el.pause();
}
let radioWasIn = false;
function radioTick() {
  const inCar = inRadioCar();
  if (inCar && !radioWasIn && radio.genre < 0 && (settings.radio ?? -1) >= 0) radioTune(settings.radio, true); // (back in a car: the station you had on)
  radioWasIn = inCar;
  radioApply();
}
