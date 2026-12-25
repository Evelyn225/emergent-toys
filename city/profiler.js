// ===== what's making it slow (dev tools, Speed). Record while you play, on your own machine, and it writes down how long
// each frame took, where you were, and which parts of the game took the time, as a page of text to copy.
// Nothing's timed when it isn't recording: the functions a frame is made of are swapped for ones with a stopwatch in,
// and put back after. Which those are is read out of the code itself, so new ones are in it without being told.
const PROFILER = { on: false, parts: [], put: [], inner: 0, frames: [], spots: [], spot: null, bad: [], last: 0, heap: 0, start: 0, end: 0, seen: 0, text: '', el: null, shownT: 0 };
const PROFILE_FROM = ['loop', 'renderCameraView', 'renderViewFrom', 'render', 'citySpritesDraw', 'gridCity', 'gridPaint', 'hud', 'present'];
const PROFILE_MOST = 80; // called more than this a frame, a stopwatch would cost more than what it's timing: it's counted in with whatever called it
const PROFILE_SPOT = 2000, PROFILE_MAX = 15 * 60 * 1000; // ms: how long one place is, and when it stops by itself
// the names of the game's own functions that a frame calls, and the ones those call, a few deep
function profileNames(deep = 4) {
  const names = new Set(), own = n => { const f = window[n]; return typeof f === 'function' && f.constructor === Function && !/\{\s*\[native code\]\s*\}\s*$/.test(f.toString()); };
  let next = PROFILE_FROM.filter(own);
  for (let d = 0; d <= deep && next.length; d++) {
    const found = new Set();
    for (const n of next) { names.add(n); if (d < deep) for (const m of window[n].toString().matchAll(/([A-Za-z_$][\w$]*)\s*\(/g)) if (!names.has(m[1]) && !/^profile/.test(m[1]) && own(m[1])) found.add(m[1]); }
    next = [...found];
  }
  names.delete('loop'); return [...names]; // (loop: whatever's left over)
}
function profileTimed(name, fn) {
  const P = PROFILER, part = { name, ms: 0, now: 0, calls: 0, most: 0 };
  const timed = function (...args) {
    const outer = P.inner, t = performance.now(); P.inner = 0;
    try { return fn.apply(this, args); } finally { const took = performance.now() - t; part.now += took - P.inner; part.calls++; P.inner = outer + took; }
  };
  timed.toString = () => fn.toString(); // (the workers are sent some of the game's code as text, and are told apart by it: render-workers.js)
  P.parts.push(part); P.put.push({ name, fn, timed, part }); window[name] = timed;
}
function profileStart() {
  const P = PROFILER; if (P.on) return;
  Object.assign(P, { on: true, parts: [], put: [], inner: 0, frames: [], spots: [], spot: null, bad: [], last: 0, heap: 0, seen: 0, text: '', shownT: 0, start: performance.now() });
  for (const n of profileNames()) profileTimed(n, window[n]);
  if (!P.el) { P.el = document.createElement('div'); P.el.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:900;font:12px monospace;color:#fff;background:rgba(0,0,0,.6);padding:4px 8px;pointer-events:none'; document.body.appendChild(P.el); }
  P.el.textContent = 'Recording'; P.el.style.display = '';
}
function profileStop() {
  const P = PROFILER; if (!P.on) return P.text;
  P.on = false; P.end = performance.now(); if (P.el) P.el.style.display = 'none';
  for (const o of P.put) if (window[o.name] === o.timed) window[o.name] = o.fn;
  profileSpotDone(); P.put = []; return P.text = profileReport();
}
const profileMid = (list, q = .5) => { const s = [...list].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
function profileWhere() {
  if (mode === 'room' && room) return 'inside: ' + room.kind;
  const at = wildIslandAt(px, py)?.name || (onFair(px, py) ? 'the Sunset Pier' : [streetName(px, py), DISTRICT_TITLE[districtAt(px, py)]].filter(Boolean).join(', '));
  return `${at || 'out in the open'} (${px.toFixed(1)}, ${py.toFixed(1)}, facing ${Math.round(mod(a, TAU) * 360 / TAU)}, ${mode})`;
}
function profileSpotDone() {
  const P = PROFILER, s = P.spot; P.spot = null; if (!s || s.ms.length < 5) return;
  P.spots.push({ where: s.where, ms: profileMid(s.ms), gap: profileMid(s.gaps), high: profileMid(s.ms, .95), top: P.parts.map((p, k) => [p.name, (p.ms - (s.from[k] || 0)) / s.ms.length]).sort((x, y) => y[1] - x[1]).slice(0, 4) });
}
// the end of a frame: ms of the game's work it took (main.js)
function profileFrame(ms) {
  const P = PROFILER; if (!P.on) return;
  const now = performance.now(), gap = P.last ? now - P.last : 0; P.last = now; P.inner = 0;
  if (!(gap > 0 && gap < 1500)) { for (const p of P.parts) { p.now = 0; p.calls = 0; } return; } // (the first, or back from a menu)
  P.seen++;
  if (P.seen < 6) { // the first few find which ones are called too often to be worth it
    for (const o of P.put) if (o.part.calls > PROFILE_MOST && window[o.name] === o.timed) { window[o.name] = o.fn; o.part.off = true; }
    for (const p of P.parts) { p.now = 0; p.calls = 0; } return;
  }
  if (P.spot && now - P.spot.t > PROFILE_SPOT) profileSpotDone();
  const s = P.spot ??= { t: now, where: profileWhere(), ms: [], gaps: [], from: P.parts.map(p => p.ms) };
  const usual = P.usual = P.frames.length % 30 ? P.usual : profileMid(P.frames.slice(-120).map(f => f[0])) || ms, heap = performance.memory?.usedJSHeapSize || 0;
  if (gap > Math.max(34, usual * 2.2) && P.frames.length > 30) P.bad.push({ gap, ms, wait: GRID.live ? GRID.wait || 0 : 0, where: profileWhere(), at: (now - P.start) / 1000, swept: P.heap - heap > 2e6, top: P.parts.map(p => [p.name, p.now]).sort((x, y) => y[1] - x[1]).slice(0, 3) });
  if (P.bad.length > 200) P.bad.sort((x, y) => y.gap - x.gap).length = 100;
  P.heap = heap; P.frames.push([ms, gap, GRID.live ? GRID.wait || 0 : 0]); s.ms.push(ms); s.gaps.push(gap);
  for (const p of P.parts) {
    if (p.calls > PROFILE_MOST && !p.off) { const o = P.put.find(o => o.part === p); if (window[p.name] === o.timed) window[p.name] = o.fn; p.off = true; }
    p.ms += p.now; if (p.now > p.most) p.most = p.now; p.now = 0; p.calls = 0;
  }
  if (now - P.shownT > 500) { P.shownT = now; const l = P.frames.slice(-30), g_ = l.reduce((t, f) => t + f[1], 0) / l.length; P.el.textContent = `Recording · ${(1000 / g_).toFixed(0)} fps · ${profileMid(l.map(f => f[0])).toFixed(1)} ms · F2 to stop`; }
  if (now - P.start > PROFILE_MAX) { profileStop(); say('Recording stopped. The report is in dev tools, Speed.', 4); }
}
function profileCard() { // what's drawing it
  try { const c = document.createElement('canvas').getContext('webgl'), x = c?.getExtension('WEBGL_debug_renderer_info'), name = c && c.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : c.RENDERER); c?.getExtension('WEBGL_lose_context')?.loseContext(); return name || 'none'; } catch { return 'unknown'; }
}
const PROFILE_SAYS = { gridColumns: 'the city, or the room: walls, ground, sky', gridFinish: 'putting the other cores\' columns in', gridGather: 'telling the other cores what to paint', forNear: 'things near you: finding and drawing them',
  present2D: 'onto the screen, without the graphics card', glPresent: 'onto the screen', citySpritesDraw: 'things in the street', stepTraffic: 'cars driving', stepPeople: 'people walking', reflect: 'reflections', fogSteps: 'fog' };
function profileReport() {
  const P = PROFILER, n = P.frames.length; if (n < 30) return 'Too short to say anything. Record for half a minute or more, somewhere that feels slow.';
  const col = k => P.frames.map(f => f[k]), ms = col(0), gap = col(1), f1 = v => v.toFixed(1), top = l => l.filter(p => p[1] >= .05).map(p => `${p[0]} ${f1(p[1])}`).join(', ');
  const work = profileMid(ms), shown = profileMid(gap), wait = profileMid(col(2));
  const why = work > shown * .75 ? 'Most of each frame is the game\'s own work: see the parts below.' : shown > 18 ? 'The game\'s work is done well inside the frame: the rest is the graphics card, the browser or a frame limit.' : 'Keeping up.';
  const spots = [...P.spots].sort((x, y) => y.ms - x.ms), kinds = []; for (const s of spots) if (kinds.length < 8 && !kinds.some(k => k.where.split(' (')[0] === s.where.split(' (')[0])) kinds.push(s); // (the worst of each street)
  return [`ASCII City speed report · ${Math.round((P.end - P.start) / 1000)}s, ${n} frames`,
    `${(1000 / (gap.reduce((t, v) => t + v, 0) / n)).toFixed(0)} fps on average. A frame every ${f1(shown)} ms (1 in 20: ${f1(profileMid(gap, .95))}, 1 in 100: ${f1(profileMid(gap, .99))})`,
    `Game's work ${f1(work)} ms a frame (1 in 20: ${f1(profileMid(ms, .95))}), ${f1(wait)} of it waiting for the other cores`, why, '',
    `Detail ${settings.detail}${DYN_RES.step ? ` (+${DYN_RES.step}px)` : ''}, ${cols}x${rows} characters, ${cv.width}x${cv.height}, field of view ${settings.fov}, ahead ${settings.overlap !== false ? 'on' : 'off'}`,
    `${navigator.hardwareConcurrency || '?'} cores, ${GRID.live} helping, graphics: ${GLP_OFF ? 'not used' : profileCard()}`,
    `${cars.length} cars, ${people.length} people, ${weather}, ${Math.floor(tod)}:00`, '',
    'WHERE THE TIME GOES (ms a frame, each without the parts it calls)', ...P.parts.map(p => [p.name, p.ms / n, p.most]).sort((x, y) => y[1] - x[1]).slice(0, 25).filter(p => p[1] >= .02).map(p => `${f1(p[1]).padStart(6)}  worst ${f1(p[2]).padStart(6)}  ${p[0]}${PROFILE_SAYS[p[0]] ? ` (${PROFILE_SAYS[p[0]]})` : ''}`), '',
    'SLOWEST PLACES', ...kinds.map(s => `${f1(s.ms).padStart(6)}  ${s.where}\n        ${top(s.top)}`), '',
    `HITCHES: ${P.bad.length}`, ...[...P.bad].sort((x, y) => y.gap - x.gap).slice(0, 10).map(b => `${f1(b.gap).padStart(6)}  ${f1(b.ms)} of it the game${b.swept ? ', memory cleaned up' : ''}, ${b.at.toFixed(0)}s in, ${b.where}\n        ${top(b.top)}`)].join('\n');
}
function profileDev(act) {
  const P = PROFILER, esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<p class="note">Records what each frame spends its time on while you play. Go somewhere slow, look about for half a minute, then press F2.</p>
    <div class="bar">${act('Start recording', () => { profileStart(); closeDev(); })}${P.text ? act('Copy the report', () => { Promise.resolve(navigator.clipboard?.writeText(P.text)).then(() => say('Report copied.', 2), () => say('Could not copy. Select the text instead.', 3)); }) : ''}</div>
    ${P.text ? `<pre class="report" style="user-select:text;-webkit-user-select:text;white-space:pre-wrap;font-size:11px;line-height:1.45;max-height:50vh;overflow:auto">${esc(P.text)}</pre>` : ''}`;
}
