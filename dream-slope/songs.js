// What is on the little player, and what decides which song is next.
// The names are ours and only for show: change one here and it changes everywhere. The numbers are the file names, and how long each is in seconds.
export const ARTIST = 'Hazard Pay';
export const SONGS = [
  ['First Chair', 108], ['Black Diamond', 135.5], ['Vending Machine', 74.3], ['Night Train', 54.9], ['Fogline', 72], ['Memory Card', 54.9], ['Avalanche', 48],
  ['Last Lift', 113.8], ['Whiteout', 90.4], ['Loop Line', 55.7], ['Edge Control', 87.8], ['Cathedral', 102.4], ['Powder Day', 96], ['Sleeper Car', 144],
  ['Undertow', 54.9], ['Drop In', 59.1], ['Stadium Lights', 102.4], ['Quick Save', 45.2], ['Sub Zero', 105.2],
].map(([name, len], i) => ({ name, len, file: `music/${String(i + 1).padStart(2, '0')}.mp3` }));

const KEEP = 'dream-slope-player', N = SONGS.length;
// One song at a time, fetched when it is wanted: nothing is loaded until you ride. Near the end of one the next is fetched, so that it follows on.
// el: something that plays, made once (a phone only lets the one you touched go on by itself)
export class Tape {
  i = 0; shuffle = false; on = false; napping = false; lost = false; waiting = false; bad = new Set(); order = []; at = 0; ready = null; heard = () => {}; // heard(): it started, stopped or changed
  constructor(el, { store = globalThis.localStorage, rnd = Math.random, base = import.meta.url } = {}) {
    this.el = el; this.store = store; this.rnd = rnd; this.base = base; try { const k = JSON.parse(store.getItem(KEEP)); if (Number.isInteger(k?.i) && SONGS[k.i]) this.i = this.had = k.i; this.shuffle = !!k?.shuffle; } catch { /* from the top, then */ } this.deal();
    el.addEventListener('ended', () => { if (this.on) this.next(); }); el.addEventListener('timeupdate', () => { if (this.on && this.length - this.time < 20) this.fetch(); });
    el.addEventListener('error', () => { if (this.loaded === undefined) return; this.loaded = undefined; this.bad.add(this.i); if (!this.on) return; if (this.bad.size < N) this.next(); else { this.lost = true; this.set(false); } }); // one that won't load is passed over, and if none will it is quiet
    el.addEventListener('pause', () => { if (this.on && !this.napping && el.paused && !el.ended) this.set(false); }); el.addEventListener('play', () => { if (!this.on && !this.napping) this.set(true); }); // the keys on a keyboard or a headset can do it too
  }
  get song() { return SONGS[this.i]; }
  get time() { return this.loaded === this.i ? this.el.currentTime || 0 : 0; }
  get length() { const d = this.loaded === this.i ? this.el.duration : 0; return d > 0 && d < 1e4 ? d : this.song.len; }
  keep() { try { this.store.setItem(KEEP, JSON.stringify({ i: this.i, shuffle: this.shuffle })); } catch { /* it just won't be remembered */ } }
  set(on) { this.on = on; this.heard(); }
  // every song once before any comes round again. What you are on goes first
  deal(first = this.i) { this.order = SONGS.map((_, i) => i); if (this.shuffle) { for (let a = N - 1; a > 0; a--) { const b = Math.floor(this.rnd() * (a + 1)); [this.order[a], this.order[b]] = [this.order[b], this.order[a]]; } const q = this.order.indexOf(first); [this.order[0], this.order[q]] = [this.order[q], this.order[0]]; } this.at = this.order.indexOf(first); }
  get following() { if (this.at + 1 < N) return this.order[this.at + 1]; if (!this.shuffle) return 0; if (this.again === undefined) { do this.again = Math.floor(this.rnd() * N); while (this.again === this.i); } return this.again; }
  // each ride starts on any song but the one you had on last
  surprise() { let i; do i = Math.floor(this.rnd() * N); while (i === this.had); this.i = this.had = i; this.again = undefined; this.deal(); this.keep(); }
  mix() { this.shuffle = !this.shuffle; this.again = undefined; this.deal(); this.keep(); this.heard(); }
  url(i) { return new URL(SONGS[i].file, this.base).href; }
  play(i = this.i) {
    if (i !== this.i) { this.i = i; this.at = this.order.indexOf(i); this.again = undefined; this.keep(); }
    if (this.loaded !== i) { const r = this.ready; this.ready = null; if (this.blob) URL.revokeObjectURL(this.blob); this.blob = null; this.el.src = r?.i === i && r.blob ? this.blob = URL.createObjectURL(r.blob) : this.url(i); this.loaded = i; }
    if (this.lost) { this.lost = false; this.bad.clear(); } this.on = true; this.waiting = false; if (!this.napping) this.go(); this.heard();
  }
  go() { const i = this.i; this.el.play()?.catch?.(e => { if (e?.name === 'NotAllowedError' && this.i === i && this.on && !this.napping) { this.waiting = true; this.set(false); } }); } // it wasn't allowed to
  stop() { this.on = this.waiting = false; this.el.pause(); this.heard(); }
  toggle() { if (this.on) this.stop(); else this.play(); }
  skip(i) { if (this.on) this.play(i); else { this.i = i; this.keep(); this.heard(); } }
  next() { let i; for (let k = 0; k < 2 * N; k++) { i = this.following; if (this.at + 1 < N) this.at++; else { this.deal(i); this.again = undefined; } if (!this.bad.has(i)) break; } this.skip(i); }
  back() { if (this.on && this.time > 3) { this.el.currentTime = 0; return; } if (this.at > 0) this.at--; else if (!this.shuffle) this.at = N - 1; else { if (this.on) this.el.currentTime = 0; return; } this.skip(this.order[this.at]); } // well into a song, back is the start of it
  nap(on) { if (this.napping === on) return; this.napping = on; if (!this.on) return; if (on) this.el.pause(); else this.go(); } // while the page is out of sight
  fetch() { const i = this.following; if (this.ready?.i === i || typeof fetch !== 'function') return; const r = this.ready = { i }; fetch(this.url(i)).then(q => q.ok ? q.blob() : null).then(b => { r.blob = b; }).catch(() => { /* then it is fetched when it is its turn */ }); }
}
