// House Edge: the music. The basement, ordinary waves, bosses, the shop and the House each have a song, and the game changes it when you get there.
// Between waves outside the store the song carries on, quieter and muffled. How loud it all is, is up to the radio, and the jukebox plays any of the songs in the
// basement. Nothing is fetched before your first tap, and then only the song you need and the ones coming up.
// Composed by Elektrobear. The credit has to stay: audio/house-edge/CREDITS.txt, and the line on the first screen.
// loop: the song runs straight back into its start after this many seconds, so it is decoded and joined up to the sample. The others die away
// at the end, so an ordinary player will do, and minutes of sound stay out of memory. from: where a new boss starts it, past a slow start.
const MENU = 0, WAVES = 1, BOSS = 2, HOUSE = 3, LOUDEST = 0.32;
const STORE = 4;
const SONGS = [
    { file: 'lobby-time', name: 'Lobby Time', rise: 1.8 },
    { file: 'bobo-b-sides', name: 'Bobo B Sides', rise: 1.8 },
    { file: 'bobo-c-sides', name: 'Bobo C Sides to Be Honest', from: 5.16, rise: 0.3 },
    { file: 'capricornian-foe', name: 'Fight with a Capricornian Foe', loop: 96, rise: 0.05 },
    { file: 'crystallize', name: 'Crystallize', rise: 1.2 },
    { file: 'felt-and-flick', name: 'Felt and Flick', rise: 0.45 },
    { file: 'loaded-groove', name: 'Loaded Groove', rise: 0.45 }
];
let quiet = false, tuneGain = null, tuneTone = null, fuzz = null, tune = -1, station = MENU, offAir = 0;
try { quiet = localStorage.getItem('house-edge-music') === '0'; } catch (e) {}
const hushed = () => quiet || muted, inMenus = () => META.includes(mode);
// The song for right now. The end of a run keeps the one it ended with.
function songNow() {
    if (inMenus()) return station; station = MENU; if (mode === 'over' || mode === 'finale') return tune < 0 ? WAVES : tune;
    if (mode === 'fight') return songFor(g.wave);
    if (mode === 'shop') return g.picking() ? ordinary(g.wave) : STORE;
    return g.wave && tune === STORE ? STORE : ordinary(g.wave);  // keep the store music through its deck and packs
}
const ordinary = wave => [WAVES, 5, 6][Math.floor(Math.max(0, wave - 1) / 2) % 3];
function songFor(wave) { const boss = H.bossOf(wave, g.tour); return !boss ? ordinary(wave) : boss[0] === 'house' ? HOUSE : BOSS; }
function fetchSong(s) {
    if (s.asked) return; s.asked = true; s.level = s.at = 0; s.gain = ac.createGain(); s.gain.gain.value = 0; s.gain.connect(tuneTone); const url = 'audio/house-edge/' + s.file + '.mp3';
    if (s.loop) fetch(url).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)).then(b => { s.sound = b; }).catch(() => { s.asked = false; s.retry = now + 5; });
    else { s.player = new Audio(); s.player.preload = 'auto'; s.player.loop = true; s.player.src = url; ac.createMediaElementSource(s.player).connect(s.gain); }
}
const sounds = s => s.on && (s.sound || s.player && s.player.readyState > 2 && !s.player.paused);
// The first moments of a loop are there twice, at the start and after the end, so the join can be anywhere in them.
const JOIN = 0.1;
function playSong(s) {
    if (s.on || document.hidden) return;
    if (s.player) { s.on = true; s.player.play().catch(e => { if (e.name === 'NotAllowedError') { s.on = false; s.stuck = true; } }); }       // a phone may want another tap first
    else if (s.sound) { s.on = true; s.source = ac.createBufferSource(); s.source.buffer = s.sound; s.source.loop = true; s.source.loopStart = JOIN; s.source.loopEnd = JOIN + s.loop; s.source.connect(s.gain); s.source.start(0, s.at); s.since = ac.currentTime - s.at; }
}
function stopSong(s) {
    if (!s.on) return; s.on = false; if (s.player) return s.player.pause();
    s.at = (ac.currentTime - s.since) % s.loop; s.source.stop(); s.source.disconnect(); s.source = null;
}
function rewind(s) { stopSong(s); s.level = 0; s.at = s.from || 0; if (s.player) s.player.currentTime = s.at; }
function wakeMusic() {      // called from a tap
    if (!ac || !g || hushed()) return;
    if (!tuneTone) {
        tuneGain = ac.createGain(); tuneGain.gain.value = 0; tuneTone = ac.createBiquadFilter(); tuneTone.type = 'lowpass'; tuneTone.Q.value = 0.4; tuneTone.frequency.value = bright(); tuneTone.connect(tuneGain).connect(ac.destination);
        // What a radio does between stations.
        const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = 1500; b.Q.value = 0.6; fuzz = ac.createGain(); fuzz.gain.value = 0; s.connect(b).connect(fuzz).connect(ac.destination); s.start();
    }
    for (const s of SONGS) { s.stuck = false; if (s.player && s.player.error) { s.on = false; s.player.load(); } } pickSong();
}
// The next song is ready before it is needed: the waves while you are in the basement, a boss from two waves before.
function pickSong() {
    const n = songNow(), s = SONGS[n]; if (!(s.retry > now)) fetchSong(s);
    if (n !== tune) { const boss = n === BOSS || n === HOUSE; if (boss && !inMenus() && (s.game !== g || s.wave !== g.wave)) { rewind(s); s.game = g; s.wave = g.wave; } tune = n; }
    if (!s.stuck) playSong(s); if (!sounds(s)) return s;
    if (inMenus()) fetchSong(SONGS[WAVES]); else for (const w of [1, 2]) fetchSong(SONGS[songFor(g.wave + w)]); return s;
}
// Open in the basement, in a fight and in the store. Muffled during rewards.
const inFront = () => inMenus() || mode === 'fight' || mode === 'finale' || tune === STORE, bright = () => inFront() ? 20000 : 1500, howFar = () => inFront() ? 1 : 0.7;
let push = 1;
function moveMusic(dt) {
    if (!tuneTone) return; const off = hushed(), on = off ? null : pickSong(), k = 1 - Math.exp(-dt * 1.6), here = on && sounds(on);
    // The old song waits for the new one, however long that takes to arrive. A boss cuts it short.
    for (const s of SONGS) if (s.asked) { if (s === on) { if (here) s.level = Math.min(1, s.level + dt / s.rise); } else if (off || here) s.level = Math.max(0, s.level - dt / (off ? 0.6 : on.rise < 1 ? 0.4 : 1.2)); s.gain.gain.value = s.level * s.level; if (!s.level && s !== on) stopSong(s); }
    push += (howFar() - push) * k; tuneGain.gain.value = LOUDEST * push * (dials.music / 0.7) ** 2 * (1 - offAir) ** 2; fuzz.gain.value = off ? 0 : offAir * 0.05; tuneTone.frequency.value *= (bright() / tuneTone.frequency.value) ** k;
}
document.addEventListener('visibilitychange', () => { if (document.hidden) SONGS.forEach(stopSong); else if (tuneTone && !hushed()) pickSong(); });
for (const e of ['pointerup', 'click', 'keyup']) addEventListener(e, wakeMusic);
