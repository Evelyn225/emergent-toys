// Steering by tipping the phone. It reads which way is down rather than any one angle, so it works flat, upright or on its side.
import { clamp, damp } from './util.js';

const D = Math.PI / 180, DEAD = 2.5, FULL = 23; // degrees: nothing, and all the way over
// how many degrees the right-hand edge of the picture is lower than the left. beta and gamma as the browser gives them, turned: how far round the picture is
export function lean(beta, gamma, turned = 0) {
  const b = beta * D, g = gamma * D, a = turned * D, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b); return -Math.asin(clamp(x * Math.cos(a) - y * Math.sin(a), -1, 1)) / D;
}
export const steer = deg => { const a = Math.abs(deg); return a < DEAD ? 0 : Math.sign(deg) * Math.pow(clamp((a - DEAD) / (FULL - DEAD)), 1.2); }; // fine near the middle

export class Tilt {
  on = false; seen = false; now = 0; level = 0; axis = 0; fresh = true;
  constructor() { this.hear = e => { if (e.beta === null || e.gamma === null) return; this.now = lean(e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0); this.seen = true; if (this.fresh) { this.level = clamp(this.now, -12, 12); this.fresh = false; } }; }
  // iPhones ask you first, and only straight after a tap. True once the phone has actually said something
  async start() {
    const E = window.DeviceOrientationEvent; if (!E) return false; try { if (E.requestPermission && await E.requestPermission() !== 'granted') return false; } catch { return false; }
    this.seen = false; this.fresh = true; this.on = true; addEventListener('deviceorientation', this.hear); for (let i = 0; i < 15 && !this.seen; i++) await new Promise(r => setTimeout(r, 100)); if (!this.seen) this.stop(); return this.seen;
  }
  stop() { this.on = false; this.axis = 0; removeEventListener('deviceorientation', this.hear); }
  settle() { this.fresh = true; } // however you are holding it now is straight ahead
  read(dt) { return this.axis = damp(this.axis, steer(this.now - this.level), 18, dt); }
}
