// The closet: every outfit you have had on, kept, so that going back to it only means hanging it on you again. While the pause menu is up the next
// ones are made as well, out of the way in tailor.js, so that what you tap next is there already. Without that (an old browser, or it
// can't be fetched) it is all made here instead, when it is asked for.
// One choice is three numbers: which outfit, which board, which charm. An outfit is kept with the board and charm it was last asked for with
import * as THREE from './three.module.min.js';
import { riderGeometry, blank } from './rider.js';
import { OUTFITS, BOARDS, CHARMS } from './wardrobe.js';
import { sleeve } from './sleeve.js';
import { cloth } from './legs.js';
import { Piece, picture } from './clothes.js';

// how each part is made. rider: you from behind. legs: you looking down. arm: the sleeve behind the glove. The picture on the cloth is on the outfit itself
export const CUT = {
  rider: (o, b, c) => riderGeometry(OUTFITS[o], { board: BOARDS[b], charm: CHARMS[c] }),
  legs: o => { const P = new Piece(); OUTFITS[o].lower(P); return P.geometry(); },
  arm: o => sleeve(OUTFITS[o]),
};
const PATIENCE = 8000; // ms without a word from the tailor, and it gets done here
// a shape as plain numbers, to be handed from one thread to the other, and back
export const pack = g => { g.computeBoundingSphere(); const { center: c, radius } = g.boundingSphere; return { ball: [c.x, c.y, c.z, radius], index: g.index.array, parts: Object.entries(g.attributes).map(([k, a]) => [k, a.array, a.itemSize]) }; };
export const unpack = ({ ball: [x, y, z, r], index, parts }) => { const g = new THREE.BufferGeometry(); for (const [k, a, n] of parts) g.setAttribute(k, new THREE.BufferAttribute(a, n)); g.setIndex(new THREE.BufferAttribute(index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), r); return g; };
function drop() { this.array = null; } // once the card has it nobody here needs it

export class Closet {
  constructor() { this.made = OUTFITS.map(() => ({})); this.old = []; this.list = []; this.busy = this.now = this.tailor = null; this.deaf = typeof Worker === 'undefined'; this.blind = false; }
  send() { } // (part, thing): somewhere to put it on the card before it is worn. See main.js
  // the first part of a choice that isn't here yet
  lacks([o, b, c], sewn = false) { const m = this.made[o]; return m.as !== `${b} ${c}` ? 'rider' : !m.legs ? 'legs' : !m.arm ? 'arm' : !OUTFITS[o].cloth && !sewn ? 'cloth' : null; }
  has(w) { return !this.lacks(w); }
  put([o, b, c], part, thing) {
    const m = this.made[o]; if (part === 'cloth') { OUTFITS[o].cloth ??= thing; return; }
    if (part === 'rider') { if (m.own) this.old.push(m.rider); m.as = `${b} ${c}`; m.own = !thing.shared; }
    if (!thing.shared) { if (!thing.boundingSphere) thing.computeBoundingSphere(); /* while there is still something to measure */ for (const a of [thing.index, ...Object.values(thing.attributes)]) a.onUpload(drop); }
    thing.shared = true; m[part] = thing; // it is thrown away here or not at all
  }
  // all of a choice, and whatever is missing is made on the spot
  get(w) { for (let k; (k = this.lacks(w));) this.put(w, k, k === 'cloth' ? cloth(OUTFITS[w[0]]) : CUT[k](...w)); return this.made[w[0]]; }
  // what has been replaced, once nobody has it on
  sweep() { for (const g of this.old.splice(0)) g.dispose(); }

  // ---- ahead of time. want: have these made, the first one first. An empty list is enough for now
  want(list) { this.list = list; this.next(); }
  // this one before anything else, somebody is waiting for it
  fetch(w) { return new Promise(done => { this.now = { w, done }; if (this.deaf) setTimeout(() => this.next(), 60); /* time for the word for it to be seen */ else this.next(); }); }
  next() {
    if (this.busy) return; const plain = ([o, b, c]) => !o && !b && !c; /* whoever rides ahead has that on, so it is always here */ for (const w of [this.now?.w, ...this.list]) if (w && plain(w) && this.lacks(w) === 'rider') this.put(w, 'rider', CUT.rider(...w));
    if (this.now && (this.deaf || !this.lacks(this.now.w, this.blind))) { const { w, done } = this.now; this.now = null; this.get(w); done(); }
    const w = !this.deaf && [this.now?.w, ...this.list].find(w => w && this.lacks(w, this.blind));
    if (!w) { if (!this.list.length || this.list.length >= OUTFITS.length - 1) this.stop(); return; }
    try { if (!this.tailor) { this.tailor = new Worker(new URL('./tailor.js', import.meta.url), { type: 'module' }); this.tailor.onmessage = e => this.hear(e.data); this.tailor.onerror = this.tailor.onmessageerror = e => { e.preventDefault?.(); this.fail(); }; this.tailor.postMessage({ blank: pack(blank()) }); }
      const part = this.lacks(w, this.blind), [o, b, c] = w; this.busy = { w, part }; this.tailor.postMessage({ part, names: [OUTFITS[o].name, BOARDS[b].name, CHARMS[c].name] }); clearTimeout(this.timer); this.timer = setTimeout(() => this.fail(), PATIENCE); } catch { this.fail(); }
  }
  hear({ shape, sheet }) {
    const { w, part } = this.busy; clearTimeout(this.timer); this.busy = null; if (part === 'cloth' && !sheet) this.blind = true; /* it can't paint */
    else { const thing = sheet ? picture(sheet) : unpack(shape); this.put(w, part, thing); this.send(part, thing); } this.next();
  }
  stop() { clearTimeout(this.timer); this.tailor?.terminate(); this.tailor = this.busy = null; }
  fail() { this.stop(); this.deaf = true; this.next(); }
  // the menu has gone: nothing is made while you ride, unless it was asked for
  rest() { this.list = []; if (!this.now) this.stop(); }
}
