// ===== the camera behind you, and a wall in its way (the car: main.js chaseCam; a board: skate.js; boats and swans).
// It mustn't go through the wall, so how near it has to be is a hard limit. On its own that made it jump: a corner coming
// between it and you puts the wall suddenly much closer. So it also feels to either side of itself, and starts coming in
// before the corner gets there; and it goes back out slowly.
const CAMWALL = { feel: [.06, .13, .22, .36, .55, .75], fade: .9, inRate: 14, outRate: 2.2 }; // (feel: radians to each side; fade: where a wall stops mattering)
// how far back it can go, up to most: blocked(d) says if it would be in a wall d back. To the millimetre, not the step
function camClear(blocked, most, step = .04) {
  let clear = 0;
  for (let d = Math.min(step, most); ; d = Math.min(d + step, most)) {
    if (blocked(d)) {
      let wall = d; for (let k = 0; k < 6; k++) { const mid = (clear + wall) / 2; if (blocked(mid)) wall = mid; else clear = mid; }
      return clear;
    }
    clear = d; if (d >= most) return most;
  }
}
// where it would like to be, with what's to either side in mind: clearAt(yaw) is camClear that way
function camFeel(clearAt, yaw, most, hard) {
  let soft = hard;
  for (const off of CAMWALL.feel) for (const s of [-1, 1]) { const d = clearAt(yaw + off * s); soft = Math.min(soft, d + (most - d) * off / CAMWALL.fade); }
  return soft;
}
// from where it is, one frame toward soft, never past hard (from: null to go straight there)
function camEase(from, soft, hard, dt) {
  if (from == null) return Math.min(soft, hard);
  return Math.min(hard, from + (soft - from) * (1 - Math.exp(-(soft < from ? CAMWALL.inRate : CAMWALL.outRate) * dt)));
}
const camBoat = { back: null, t: -9 }; // (a boat's and a swan's camera)
function camBoatBack(x, y, yaw, most, least, dt) {
  const clearAt = way => camClear(d => map[idx(Math.floor(x - Math.cos(way) * d), Math.floor(y - Math.sin(way) * d))], most);
  const hard = clearAt(yaw), soft = camFeel(clearAt, yaw, most, hard);
  camBoat.back = camEase(T - camBoat.t > .5 ? null : camBoat.back, soft, hard, dt); camBoat.t = T;
  return Math.max(least, camBoat.back);
}
