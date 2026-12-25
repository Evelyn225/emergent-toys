// ===== store cameras. Most shops have one over the door (CAMERA_SHARE of them, always the same ones; anywhere with real
// money in it always does). Break into one that has, and the police know it was you, as they always have. Break into one
// that hasn't and all anybody knows is that it was broken into: they come to look, and if you're gone by then that's the
// end of it. Unless a cop saw you, that is. A camera can be got rid of for the night: pay somebody who knows wiring.
const CAMERA_SHARE = 0.8, CAMERA_CUT_TILL = 6; // (until six in the morning, when somebody comes in to open up)
const CAMERA_ALWAYS = new Set(['bank', 'casino', 'museum', 'jeweler', 'jade', 'exchange', 'pawn']);
const CAMERA_PRICE = { bank: 600, casino: 600, jeweler: 180, jade: 140, exchange: 180, pawn: 120 }, CAMERA_PRICE_ELSE = 60;
const cameraCuts = new Map(); // a shop's number -> the hour of the game's life the camera's back on
const storeCalls = []; // somebody's rung about a break-in: { room, x, y, due, kind }
const shopIds = new WeakMap(), shopId = sh => { let id = shopIds.get(sh); if (id === undefined) shopIds.set(sh, id = SHOP.indexOf(sh)); return id; };
const cityHours = () => dayNum * 24 + tod;
const shopRoomKind = sh => ROOM_FOR[sh.word] || 'store';
const shopHasCamera = sh => CAMERA_ALWAYS.has(shopRoomKind(sh)) || hash(shopId(sh), 77, 4409) < CAMERA_SHARE;
const shopCameraCut = sh => (cameraCuts.get(shopId(sh)) || 0) > cityHours();
const shopCameraOn = sh => shopHasCamera(sh) && !shopCameraCut(sh);
const cameraPrice = sh => shopRoomKind(sh) === 'museum' ? 0 : CAMERA_PRICE[shopRoomKind(sh)] || CAMERA_PRICE_ELSE; // (0: nobody will touch it)
const cameraNote = sh => shopHasCamera(sh) ? shopCameraCut(sh) ? 'camera cut' : 'camera' : 'no camera'; // (for the prompt: crime-ui.js)
// at the door of a shop that's shut, after dark, with its camera on: E pays to have it cut
const cameraTarget = () => { const sh = lockTarget(); return sh && nightTime() && shopCameraOn(sh) && cameraPrice(sh) ? sh : null; };
function cutCamera() {
  const sh = cameraTarget(); if (!sh) return false;
  const cost = cameraPrice(sh);
  if (!pay(cost)) return say(`You know somebody who'd cut that camera. They want ${fmt$(cost)}.`, 3), true;
  cameraCuts.set(shopId(sh), Math.floor(cityHours() / 24 + (tod < CAMERA_CUT_TILL ? 0 : 1)) * 24 + CAMERA_CUT_TILL);
  if (actx) { tone(actx.currentTime + .1, 220, .06, .12, 'square'); burst(actx.currentTime + .1, .08, [filt('highpass', 1800)], .1); }
  say(`You text somebody who knows wiring. -${fmt$(cost)}. The little red light over the door goes out.`, 4); saveGame();
  return true;
}
// you've just got a shop's door open (crime-ui.js pickLock). With its camera on it's a burglary with your face on it;
// without, only a cop who saw you knows, and anyone else rings to say a shop's been broken into
function breakInSeen(camera, x = px, y = py) {
  if (camera) return crime('burglary');
  if (copSees(x, y)) { addWanted('burglary', x, y, true); return 'cop'; }
  return '';
}
function ringStore(room_, wait, kind) {
  const [x, y] = room_.ret, due = T + wait, c = storeCalls.find(c => c.room === room_);
  if (c) { if (due < c.due) c.due = due; if (kind === 'bankjob' || c.kind === 'burglary') c.kind = kind; } else storeCalls.push({ room: room_, x, y, due, kind });
}
const storeCallFor = room_ => storeCalls.find(c => c.room === room_) || null;
// they've got there. Still inside, or hanging about outside the door, and it's you they find
function stepStoreCalls() {
  for (let k = storeCalls.length - 1; k >= 0; k--) {
    const c = storeCalls[k]; if (T < c.due) continue;
    storeCalls.splice(k, 1);
    if (wanted.stars) continue; // (they're after you already)
    const inside = mode === 'room' && room === c.room, outside = !inside && (mode === 'walk' || mode === 'drive') && near(px, py, c.x, c.y) < 1;
    if (inside || outside) {
      addWanted(c.kind, c.x, c.y, outside); if (inside) { wanted.responseAt = T; wanted.calledRoom = c.room; }
      say(inside ? 'Torches at the door. Police!' : '"You! What are you doing by that door?"', 3); continue;
    }
    newsEvent(c.kind, c.x, c.y, { anon: true });
    say('The police turn up and find the place empty. No camera, so nobody knows it was you.', 4);
  }
}
const camerasSave = () => { const now = cityHours(), on = [...cameraCuts].filter(([, till]) => till > now); return on.length ? on : undefined; };
function camerasLoad(d) { cameraCuts.clear(); storeCalls.length = 0; if (Array.isArray(d)) for (const c of d) if (Array.isArray(c) && Number.isInteger(c[0]) && Number.isFinite(c[1])) cameraCuts.set(c[0], c[1]); }

// ---- the camera itself: a small white box on a bracket over the door, looking down at you, a red light on the front
// of it that blinks while it's on
function drawStoreCameras() {
  if (mode === 'room' || !worldReady) return;
  forNear(doorsB, d => {
    if (d.sh.base || d.sh.kind === SHOP_APTS || !shopHasCamera(d.sh)) return;
    const nx = Math.sign(d.nx), ny = Math.sign(d.ny), wx = d.x + nx * .055 - ny * .2, wy = d.y + ny * .055 + nx * .2, [vx, vy] = R(wx, wy), dist = Math.hypot(vx, vy); // (n: into the wall)
    if (dist > 3.2 || !inView(vx, vy, .2)) return;
    const on = !shopCameraCut(d.sh), z = CAMERA_Z, put = c => (i => (BG[i] = c, set(i, ' ', 0), true));
    drawRod(vx, vy, z + .012, vx + nx * .06, vy + ny * .06, z + .02, .006, i => put(C(GRAY, 6))(i));
    drawBox(boxAt(vx - nx * .012, vy - ny * .012, -nx, -ny, .032, .014, z - .013, z + .013), (i, t, L) => {
      const f = HIT.face, shade = (6 + L * .8) * shadeFace(f);
      if (f > 2) return put(C(WHITE, shade))(i);
      const v = HIT.v, h = HIT.w - z; // the front: a dark glass, the light beside it
      if (v > .001 && h > -.002) return put(on ? C(RED, fract(T * .8) < .6 ? 15 : 4) : C(GRAY, 2))(i);
      return put(Math.abs(v + .003) < .008 && Math.abs(h) < .008 ? C(BLUE, 1.4) : C(GRAY, shade * .5))(i);
    });
  });
}
const CAMERA_Z = .262;
