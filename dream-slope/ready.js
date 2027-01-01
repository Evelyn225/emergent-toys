// Getting everything on to the graphics card before you set off, without the page standing still for it. A shader takes the driver
// up to a second or so to make ready, and there are sixty: asked for one at a time, each when it is first drawn, everything stops
// until the last is done. Asked for early, the driver makes several at once on threads of its own while the towns and the hill are
// still being built, and only what is left has to be waited for at the end.
import * as THREE from './three.module.min.js';

const PLANE = new THREE.PlaneGeometry(2, 2), breathe = ms => new Promise(r => setTimeout(r, ms));

export class Ready {
  constructor(renderer) { this.r = renderer; this.cam = new THREE.PerspectiveCamera(); this.one = new THREE.Scene(); this.one.matrixWorldAutoUpdate = false; }
  // hand over the shaders of all there is in here, drawn or not. wear: as they would be if everything had that on, which is how shadows are drawn
  ask(o, wear) {
    const was = []; if (wear) o.traverse(m => { if (m.isMesh) { was.push([m, m.material]); m.material = wear; } });
    try { return [...this.r.compile(o, this.cam)]; } finally { for (const [m, own] of was) m.material = own; }
  }
  // the same for a material that nothing has on yet. many: it will be on something there are lots of
  soon(m, many) { return this.ask(many ? new THREE.InstancedMesh(PLANE, m, 1) : new THREE.Mesh(PLANE, m)); }
  has(list) { return list.every(m => this.r.properties.get(m).currentProgram?.isReady() ?? true); }
  // wait for every one that was asked for
  async shaders(say) { const all = this.r.info.programs; for (let n = -1, last = 0; ;) { n = all.filter(p => p.isReady()).length; if (n !== last) say((last = n) / all.length); if (n === all.length) return; await breathe(8); } }
  // wait until the card has caught up with what it was given, so that the bar is about what is done and not what was sent
  async caught(most = 8000) {
    const gl = this.r.getContext(), f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return; gl.flush();
    for (const t = performance.now(); performance.now() - t < most && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED;) await breathe(4); gl.deleteSync(f);
  }
  // Three uploads complete buffers even for a partial draw. One triangle per mesh
  // warms the same programs without transforming entire towns behind a 1px scissor.
  prime(list, render) {
    const counts = new Map();
    try {
      for (const m of list) {
        const range = m.geometry?.drawRange;
        if (range && range.count > 3) { counts.set(range, range.count); range.count = 3; }
      }
      render();
    } finally { for (const [range, count] of counts) range.count = count; }
  }
  dot(list, cam, on) {
    const r = this.r, clear = r.autoClear; on.scissor.set(0, 0, 1, 1); on.scissorTest = true; r.setRenderTarget(on); r.autoClear = false; this.one.children = list; this.prime(list, () => r.render(this.one, cam));
    r.autoClear = clear; on.scissorTest = false; on.scissor.set(0, 0, on.width, on.height); r.setRenderTarget(null); this.one.children = [];
  }
  // send one thing over, wherever it is and whether or not it can be seen
  send(m, cam, on) { const cull = m.frustumCulled; m.frustumCulled = false; if (m.matrixWorldNeedsUpdate) m.updateMatrixWorld(); this.dot([m], cam, on); m.frustumCulled = cull; }
  // draw what is showing in here a few things at a time, on to a single dot: sending it all is the point, not the picture. to: what to
  // draw on, asked every time because the window may change size in between
  async draw(scene, cam, to, say) {
    const all = []; scene.updateMatrixWorld(); scene.traverseVisible(o => { if (o.isMesh || o.isPoints) all.push(o); });
    for (let i = 0, n = 4; i < all.length;) { // as many at a time as fit in a frame or so
      const t = performance.now(); this.dot(all.slice(i, i += n), cam, to()); await this.caught(); say(Math.min(1, i / all.length));
      const ms = performance.now() - t; n = ms < 20 ? Math.min(128, n * 2) : ms > 45 ? Math.max(8, n >> 1) : n;
    }
  }
}
