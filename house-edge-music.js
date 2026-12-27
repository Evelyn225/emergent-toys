// House Edge: the music. One player for every track, because a phone only lets a player start by itself once a tap has started it.
// Tracks by Kevin MacLeod, CC BY 4.0. The credit has to stay: audio/house-edge/CREDITS.txt, and the line on the first screen.
const LOUD = { lounge: 0.34, fight: 0.24, boss: 0.34, win: 0.42 };
let quiet = false, player = null, tuneGain = null, tune = '', loud = 0; const left = {};
try { quiet = localStorage.getItem('house-edge-music') === '0'; } catch (e) {}
// A whole stretch of waves keeps one track, so choosing a card in between does not cut it off.
function wanted() {
    if (mode === 'finale') return 'win'; if (mode === 'fight') return H.bossOf(g.wave) ? 'boss' : 'fight';
    if (mode === 'shop' || mode === 'over' || mode === 'tree' || !g.wave) return tune === 'win' && !player.ended ? 'win' : 'lounge';
    return tune || 'lounge';
}
const playTune = () => { if (player && tune && !quiet && !muted && !document.hidden && player.paused && !(tune === 'win' && player.ended)) player.play().catch(() => {}); };
function wakeMusic() {      // called from a tap
    if (!ac || quiet || muted) return;
    if (!player) { player = new Audio(); player.preload = 'auto'; tuneGain = ac.createGain(); tuneGain.gain.value = 0; ac.createMediaElementSource(player).connect(tuneGain); tuneGain.connect(ac.destination); setTune('lounge'); }
    playTune();
}
function setTune(id) { if (tune) left[tune] = tune === 'win' ? 0 : player.currentTime; tune = id; loud = 0; player.src = 'audio/house-edge/' + id + '.mp3'; player.loop = id !== 'win'; const at = left[id]; if (at) player.addEventListener('loadedmetadata', () => { if (tune === id) player.currentTime = at; }, { once: true }); playTune(); }
function moveMusic(dt) {
    if (!player) return; const next = wanted(), same = next === tune, off = quiet || muted;
    loud = clamp(loud + (same && !off ? dt / 1.2 : -dt / 0.45), 0, 1); tuneGain.gain.value = loud * loud * LOUD[tune];
    if (loud) return; if (off) { if (!player.paused) player.pause(); } else if (!same) setTune(next);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) player?.pause(); else playTune(); });
for (const e of ['pointerup', 'click', 'keyup']) addEventListener(e, wakeMusic);
