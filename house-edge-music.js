// House Edge: the music. Soft pads that sit under the clicks. One tune plays all the way through; the game only changes how bright it
// is. Which tune is up to the jukebox, and how loud to the radio. One player for all of them, because a phone only lets a player start by itself
// once a tap has started it.
// Tracks by Kevin MacLeod, CC BY 4.0. The credit has to stay: audio/house-edge/CREDITS.txt, and the line on the first screen.
const STATIONS = [['soaring', 'Soaring'], ['space', 'Space 1990'], ['infinite', 'Infinite Perspective']], LOUDEST = 0.5;
let quiet = false, player = null, tuneGain = null, tuneTone = null, fuzz = null, tune = -1, loud = 0, station = 0, offAir = 0; const left = [];
try { quiet = localStorage.getItem('house-edge-music') === '0'; } catch (e) {}
const playTune = () => { if (player && !quiet && !muted && !document.hidden && player.paused) player.play().catch(() => {}); };
function wakeMusic() {      // called from a tap
    if (!ac || quiet || muted) return;
    if (!player) {
        player = new Audio(); player.preload = 'auto'; player.loop = true; tuneGain = ac.createGain(); tuneGain.gain.value = 0; tuneTone = ac.createBiquadFilter(); tuneTone.type = 'lowpass'; tuneTone.Q.value = 0.4; tuneTone.frequency.value = 900;
        ac.createMediaElementSource(player).connect(tuneTone); tuneTone.connect(tuneGain).connect(ac.destination);
        // What a radio does between stations.
        const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = 1500; b.Q.value = 0.6; fuzz = ac.createGain(); fuzz.gain.value = 0; s.connect(b).connect(fuzz).connect(ac.destination); s.start(); setTune(station);
    }
    playTune();
}
function setTune(n) { if (tune >= 0) left[tune] = player.currentTime; tune = n; loud = 0; player.src = 'audio/house-edge/' + STATIONS[n][0] + '.mp3'; const at = left[n]; if (at) player.addEventListener('loadedmetadata', () => { if (tune === n) player.currentTime = at; }, { once: true }); playTune(); }
// Muffled while you read and shop, open in a fight, and low and dark when a boss is on the table.
const bright = () => mode === 'finale' ? 9000 : mode === 'fight' ? H.bossOf(g.wave, g.tour) ? 650 : 3200 : mode === 'room' || mode === 'pusher' ? 5000 : 1300;
function moveMusic(dt) {
    if (!player) return; const same = station === tune, off = quiet || muted, k = 1 - Math.exp(-dt * 1.6);
    loud = clamp(loud + (same && !off ? dt / 1.8 : -dt / (offAir ? 0.12 : 0.6)), 0, 1); tuneGain.gain.value = loud * loud * LOUDEST * (dials.music / 0.7) ** 2 * (1 - offAir) ** 2; fuzz.gain.value = off ? 0 : offAir * 0.05;
    tuneTone.frequency.value += (bright() - tuneTone.frequency.value) * k;
    if (loud) return; if (off) { if (!player.paused) player.pause(); } else if (!same) setTune(station);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) player?.pause(); else playTune(); });
for (const e of ['pointerup', 'click', 'keyup']) addEventListener(e, wakeMusic);
