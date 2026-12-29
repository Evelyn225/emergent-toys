'use strict';
// House Edge: stopping for a moment, and the lobby you can go back to with a run still going. Shares its names with house-edge.html.
let breath = 0;          // after a pause the dice hold still a moment longer, so you can find your place
const stopped = () => $('pause').open || breath > 0, going = () => g && g.wave > 0 && !META.includes(mode) && mode !== 'over' && mode !== 'finale' && !(mode === 'fight' && !g.fighting);
const soundName = () => 'Sound: ' + (muted ? 'off' : quiet ? 'no music' : 'on'), togo = () => g.enemies.filter(e => !e.dead).length + g.queue.filter(q => q.at < 1e8).length;
const wherever = () => g.fighting ? 'Wave ' + g.wave + ', ' + togo() + (togo() === 1 ? ' die' : ' dice') + ' to go' : 'Wave ' + g.wave + ' cleared';
function openPause() { if ($('pause').open || !going()) return; held = null; if (mode === 'pack' || mode === 'reveal') stage.dispatchEvent(new PointerEvent('pointercancel')); $('sound').textContent = soundName(); $('where').textContent = wherever() + '.'; $('pause').showModal(); click(1, 0.75); buzz(8); }
$('stop').addEventListener('click', () => { wake(); openPause(); });
$('pause').addEventListener('close', () => { if (mode === 'fight') breath = 0.8; });
$('resume').addEventListener('click', () => { wake(); $('pause').close(); });
$('sound').addEventListener('click', () => { $('mute').click(); $('sound').textContent = soundName(); });
$('leave').addEventListener('click', () => { wake(); $('pause').close(); lobby(); });
addEventListener('keydown', e => { if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && !e.repeat && !$('pause').open && going()) { e.preventDefault(); openPause(); } });
// Looking away in the middle of a wave does not cost you hearts.
document.addEventListener('visibilitychange', () => { if (document.hidden && g && mode === 'fight') openPause(); });

// The run stays in g exactly as it was, dice and all, while you look round.
function lobby(title = 'House Edge') {
    if (mode !== 'lobby') { held = melt = pack = null; flying = []; landing = null; shown = []; pour = []; } mode = 'lobby'; breath = 0; zoom = null; hover = [-999, -999]; $('pockets').replaceChildren(); $('stage').setAttribute('aria-label', 'The lobby'); endScreen();
    if (!running()) { const fresh = latestButton(); say(title, fresh.length ? 'There is something new down here.' : 'Tap anything in the room, or sit down and play.'); buttons(...fresh, ['Play', () => begin(), 'big']); layDen(); return; }
    say(title, (g.daily ? 'Your daily run is waiting: ' : 'Your run is waiting: ') + wherever().toLowerCase() + '.'); buttons(['End run', giveUp], ['Carry on', carryOn, 'big']); layDen();
}
// The same room with no run going on.
function basement() { newRun(); size(); lobby(); }
function carryOn() {
    $('pockets').replaceChildren(); $('stage').setAttribute('aria-label', 'A fight'); if (!g.fighting) return camp ? breather() : shop();
    mode = 'fight'; hover = [-999, -999]; breath = 0.8; say(''); buttons();
}
function giveUp() {
    $('pockets').replaceChildren();
    say('End this run?', 'It pays out as if you had lost on wave ' + g.wave + '. You cannot go back to it.');
    buttons(['Keep it', () => lobby(), 'big'], ['End it', () => { g.enemies = []; g.queue = []; g.fighting = false; lost(); }]);
}
