// Getting dressed: one choice of outfit, board and charm, put on everywhere you can see yourself. From behind that is the rider; through
// your own eyes it is the board, your legs and boots, the glove, and the charm again, hung from your wrist.
import * as THREE from './three.module.min.js';
import { OUTFITS, BOARDS, CHARMS, Swing, boardMap, charmParts } from './wardrobe.js';
import { MITT } from './hand.js';
import { cloth } from './legs.js';
import { merge, paint, clamp, damp } from './util.js';
import { hang } from './sleeve.js';
import { Closet } from './closet.js';
import { solidMaterial } from './shaders.js';

export const RAILS = { outfit: OUTFITS, board: BOARDS, charm: CHARMS };
const WRIST = [-.012, -.022, .074], KEY = 'dream-slope-dress', AT = new THREE.Vector3(), PUSH = new THREE.Vector3(), OUT = new THREE.Vector3(), Q = new THREE.Quaternion();
const mitt = o => o.mitt || MITT, sheet = cloth;

export class Dress {
  constructor(self, vm, held) { Object.assign(this, { self, vm, held, closet: new Closet() }); this.on = { outfit: -1, board: -1, charm: -1 }; /* nothing, until somebody calls wear, so that only what you have on is ever sewn */ this.swing = new Swing(.080); this.beads = new THREE.Mesh(new THREE.BufferGeometry(), held.mat); this.beads.matrixAutoUpdate = this.beads.frustumCulled = this.beads.visible = false; held.root.add(this.beads);
    this.arm = new THREE.Mesh(new THREE.BufferGeometry(), solidMaterial({ hands: true, wear: true })); this.arm.matrixAutoUpdate = this.arm.frustumCulled = false; held.root.add(this.arm); this.lean = this.drop = 0; }
  // say which by name, as many as you like. What isn't said stays on, or is the first if nothing was yet, and a name nobody knows is the first
  pick(names) { return Object.keys(RAILS).map(k => Math.max(0, names[k] !== undefined ? RAILS[k].findIndex(q => q.name === names[k]) : this.on[k])); }
  wear(names) {
    const was = this.on, want = this.pick(names), [outfit, board, charm] = want; if (outfit === was.outfit && board === was.board && charm === was.charm) return; this.on = { outfit, board, charm };
    const o = OUTFITS[outfit], b = BOARDS[board], c = CHARMS[charm], map = b.draw ? boardMap(board) : null, { rider, legs, arm } = this.closet.get(want);
    this.self.wear({ outfit: o, board: b, charm: c, shape: rider }); Object.assign(this.self.material.uniforms.uMap, { value: map }); this.self.material.uniforms.uWear.value = sheet(o); this.vm.wear(o, b, map, sheet(o), legs); this.held.hand.wear(mitt(o));
    this.arm.geometry = arm; this.arm.material.uniforms.uWear.value = sheet(o); this.closet.sweep();
    this.beads.visible = !!c.what; if (c.what && charm !== was.charm) { this.beads.geometry.dispose(); this.beads.geometry = merge(charmParts(c.what, .62).map(([g, k]) => { const q = typeof k === 'number' ? c.beads[k] : c[k] || [.9, .88, .92]; return paint(g.index ? g.toNonIndexed() : g, q, .47); })); }
  }
  // the outfit so many along from this one, with the board and the charm that were made to go with it
  along(n) { const l = OUTFITS.length, o = OUTFITS[((this.on.outfit + n) % l + l) % l]; return { outfit: o.name, board: o.goes?.board || 'classic', charm: o.goes?.charm || 'none' }; }
  // have the next two made while there is time. way: which way you are going through them, and then it is all the rest, in that order
  stock(way) { this.closet.want(Array.from({ length: way ? OUTFITS.length - 1 : 2 }, (_, i) => this.pick(this.along((i + 1) * (way || 1))))); }
  ready(names) { return this.closet.has(this.pick(names)); }
  fetch(names) { return this.closet.fetch(this.pick(names)); }
  get names() { return Object.fromEntries(Object.entries(this.on).map(([k, i]) => [k, RAILS[k][i].name])); }
  remember() { try { localStorage.setItem(KEY, JSON.stringify(this.names)); } catch { /* until the page closes */ } }
  recall() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
  // the one on your wrist hangs in front of your eyes, so what it feels is your head turning and the board coming up to meet it
  update(dt, S, cam) {
    if (this.held.root.visible) { hang(this.arm.matrix, this.held.hand.node); this.arm.matrixWorldNeedsUpdate = true; }
    if (!this.beads.visible || !this.held.root.visible || dt <= 0) return; const h = this.held.hand.node; AT.set(...WRIST).applyQuaternion(h.quaternion).add(h.position); PUSH.set(0, -9.8, 0).applyQuaternion(Q.copy(cam.quaternion).invert());
    const side = clamp(S.lean, -1, 1) * Math.min(S.v, 34) * .16, up = clamp((S.vy - (this.vy ?? S.vy)) / dt, -30, 30); this.vy = S.vy; this.lean = damp(this.lean, side, 9, dt); this.drop = damp(this.drop, up, 20, dt); PUSH.x -= this.lean; PUSH.y -= this.drop * .5; PUSH.z += Math.min(S.v, 40) * .07; PUSH.x += Math.sin(this.held.time * 6.1) * S.v * .022; PUSH.z += Math.sin(this.held.time * 8.3 + 1) * S.v * .016;
    this.swing.step(dt, AT, PUSH); this.beads.matrix.copy(this.swing.pose(AT, OUT.set(.25, 0, 1))); this.beads.matrixWorldNeedsUpdate = true;
  }
}
