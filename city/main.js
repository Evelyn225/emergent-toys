// Closing a menu recaptures the desktop mouse, including Esc. In a browser, Esc needs a click or another key.
function relock(e) {
  if(typeof CONTROLLER!=='undefined'&&CONTROLLER.dispatching)return;
  if ((e.code === 'Escape' && !NATIVE_MOUSE_APP) || paused || mouseCaptured()) return;
  lockMouse();
}
onkeydown = e => {
  if (netTyping() || netMenuOpen()) return;
  if(netPlayersOpen()&&e.code!=='Tab'){if(e.code==='Escape')closeNetPlayers();return;} // (the chat box and the multiplayer menu keep their keys: net.js)
  if (netPlayersKey(e)) return; // (Tab: the players menu, net.js)
  if (NATIVE_MOUSE_APP && e.code === 'Escape') e.preventDefault();
  if (e.code === 'F11' && ASCII_CITY_DESKTOP_APP) { e.preventDefault(); if (!e.repeat) toggleDesktopFullscreen(); return; }
  if (bustedKey(e)) return; // Arrest owns input even when dev tools were open.
  if (devKey(e)) return; // the dev tools (F2)
  if (devOpen()) { if (e.code === 'Escape') closeDev(); return; } // (typing in them never reaches the game)
  if (freecam) {
    if (e.code === 'Escape' && !e.repeat) { togglePause(); return; }
    if (e.code === 'KeyE' && paused && pauseEl?.style.display === 'flex' && !e.repeat) { closePause(true); return; }
    if (paused) return;
    e.preventDefault(); K[e.code] = 1;
    if (!e.repeat) { audioStart(); if (e.code === 'KeyN') toggleSound(); }
    return;
  }
  if (dream && dreamKey(e)) { e.preventDefault?.(); return; } // (bad-sleep-ui.js: walking, looking and E)
  if (bigMapKey(e, true)) return; // the big map (from the pause menu) has the keys while it's up
  if (gameKey(e)) { if (!game) relock(e); return; } // at a cabinet or on a shift
  if (!e.repeat && prizeKey(e)) return relock(e);
  if (!e.repeat && courierBoardKey(e)) return relock(e); // the courier dispatch board
  if (!e.repeat && panelKey(e)) return relock(e); // a shop or the inventory is open (and may just have closed)
  if(e.code==='KeyM'&&!e.repeat&&!sleep&&!game) {
    e.preventDefault();
    if(e.shiftKey&&!paused)showMap=!showMap;else openBigMap();
    return;
  }
  if(homeFurnishingKey(e))return;
  if (workshopPlacement && !paused && workshopKey(e)) return;
  if (e.code === 'Escape' && !e.repeat) return togglePause();
  if (e.code === 'KeyE' && paused && pauseEl && pauseEl.style.display !== 'none' && !e.repeat) return closePause(true); // E resumes too (and takes the mouse back)
  if (paused) return;
  if (netChatKey(e)) return; // T or Enter in a multiplayer room: the chat box (net.js)
  K[e.code] = 1;
  if (e.repeat) return;
  audioStart(); // sound can only start from a key press or click
  if (e.code === 'KeyN') toggleSound();
  if(mode==='el'&&e.code==='KeyC'){elSeatToggle();return;}
  if(mode==='ferry'&&e.code==='KeyC'){ferrySeatToggle();return;}
  if(mode==='ferry'&&e.code==='Space'){ferryWaitNextPort();return;}
  if (chute && (e.code === 'Space' || e.code === 'KeyE')) return pullCord(); // (in the air, out of an aircraft)
  if (skatingNow() && skateAir() && (e.code === 'KeyQ' || e.code === 'KeyE')) return;
  if (e.code === 'KeyE' && !sleep) { if (firstSteps && promptText()) firstSteps.used = true; interact(); }
  if(e.code==='Space'&&mode==='ladder'){leaveCourierLadder();return;}
  const onFoot = mode === 'walk' || mode === 'room' || mode === 'roof' || mode === 'elplat';
  if ((mode === 'sea' || mode === 'boat') && !sleep) { // out on the water: the quick slots, and Q for a rod (fishing.js)
    const slot = /^Digit([1-8])$/.exec(e.code);
    if (slot) holdQuickSlot(slot[1] - 1);
    if (e.code === 'KeyQ' && heldRod()) useHeldItem();
  }
  if (handheldMode() && !sleep) {
    if (e.code === 'KeyQ') useHeldItem();
    if (e.code === 'KeyR' && heldGun()) reloadKey(); // (the revolver: gun-ui.js)
    else if (e.code === 'KeyR') sprayCycleColour(); // (a spray can: the next colour, spray-paint.js)
    if (e.code === 'KeyI') openInventory();
    const slot = /^Digit([1-8])$/.exec(e.code);
    if (slot && !(mode === 'room' && room.kind === 'train')) holdQuickSlot(slot[1] - 1);
    if (e.code === 'Digit0' || e.code === 'Backquote') held = -1;
    if (e.code === 'KeyB' && radioWheelOwner() === 'box' && !e.repeat) { radioWheelPress(e.timeStamp); return; } // (tapped: the next tape or station; held: the wheel. radio-wheel.js)
  }
  if (onFoot && !sleep) {
    if (e.code === 'Space') { if (skatingNow()) { if (!e.repeat) skateSpace(true); } else jump(); } // (on the board: it pops when you let go, skate.js)
    if (/^Arrow/.test(e.code) && skatingNow() && !e.repeat) skateArrow(); // (a flip trick, in the air)
    if (e.code === 'KeyC' && !skatingNow()) { if (body.seat) standUp(); else sitDown(); } // (held without a seat near: crouch)
    if (e.code === 'KeyX') dropHere();
    if (e.code === 'KeyP') startPee();
    if (e.code === 'KeyK' && !e.repeat && !body.seat) kiss(); // (kiss.js)
    if (e.code === 'KeyG' || e.code === 'KeyL') crimeKey(e.code); // pickpocket / shoplift / lockpick
  }
  if (e.code === 'KeyB' && inRadioCar() && !e.repeat) { radioWheelPress(e.timeStamp); return; } // (tapped: the next station; held: the wheel. radio-wheel.js)
  if (e.code === 'KeyX' && mode === 'drive' && !e.repeat && registerKey()) return; // (a stolen car into your name, at a garage: damage-fx.js)
  if (e.code === 'KeyX' && mode === 'drive' && !e.repeat && typeof raceBetKey === 'function' && raceBetKey()) return; // (a bet at a race meet: race-bets.js)
  if ((e.code === 'KeyQ' || e.code === 'KeyZ') && mode === 'drive' && me && manualGears() && !e.repeat) { shiftGear(me, e.code === 'KeyQ' ? 1 : -1); return; } // (the manual gearbox: vehicle-physics.js)
  if (e.code === 'KeyH' && !toggleEvSiren()) hail(); // (at the wheel of an emergency vehicle: its lights and siren)
  if (e.code === 'KeyG' && mode === 'taxi') tipDriver();
  if (e.code === 'KeyU' && mode === 'walk' && !sleep) { const ac = nearAircraft(); if (ac && !ac.owned) buyAircraft(ac); }
  if (e.code === 'KeyJ' && mode === 'room' && nearKeeper() && !sleep && /\bJ: work/.test(promptText())) { startShift(null); return; } // (from the counter: the shop needn't be open)
  if (e.code === 'KeyJ' && mode === 'walk' && (enterShiftVehicle() || looseHoseUse())) return; // (or the hose off a fire engine you've taken: emergency-jobs.js)
  if (e.code === 'KeyJ' && mode === 'walk') { const c = nearestCar(0.5); if (c && c.body === TAXI && c.v < 0.6) startTaxiShift(c); }
  if (e.code === 'KeyV' && stadiumTVOk()) stadiumTV = !stadiumTV; // (at the football: the TV view, stadium.js)
  else if (e.code === 'KeyV' && me && (mode === 'drive' || mode === 'taxi')) cycleCarView(); // (behind it, the driver's seat, the bumper: car-camera.js)
  else if (e.code === 'KeyV' && (me || mode === 'sea' || mode === 'air' || mode === 'boat' || skatingNow())) third = !third;
  const n = /^Digit([1-6])$/.exec(e.code);
  if (n && mode === 'taxi' && !me.dest && (n[1] !== '6' || owned.homes.length)) setDest(+n[1]);
  if (n && mode === 'room' && room.kind === 'train' && room.dest == null && +n[1] <= room.opts.length) { room.dest = room.opts[n[1] - 1]; room.rideT = 9; transitSubwayDeparted(); }
};
onkeyup = e => { K[e.code] = 0; if (e.code === 'KeyB') radioWheelRelease(e.timeStamp); if (e.code === 'Space' && skatingNow() && !paused) skateSpace(false); };
cv.onclick = () => { audioStart(); if (!paused) lockMouse(); };
// how far you can look down / up; behind the wheel (or in the back of a cab) only a little down, not at your feet
const clampPitch = () => pitch = clamp(pitch, me ? -0.3 : -1.2, 1.6);
// turn your head by (mx, my) mouse pixels' worth (the mouse, or a drag on a touch screen)
function turnBy(mx, my) {
  if (paused || radioWheelMove(mx, my)) return;
  const s = mouseSens();
  if (freecam) {
    freecam.yaw += mx * 0.003 * s;
    freecam.pitch = clamp(freecam.pitch - my * 0.002 * s * (settings.invertY ? -1 : 1), -1.2, 1.6);
    return;
  }
  if (game) return;
  if (fx.yoyo && yoyo.out && onFootMode()) return yoyoSwing(mx * s, my * s); // the yo-yo's out: the mouse swings it, the view holds still
  if (mode === 'drive') { look = driveLook(look + mx * 0.003 * s); lookT = T; } // driving: turn your head (the car keeps going where it's pointed)
  else if (mode === 'taxi' || mode === 'ride') look += mx * 0.003 * s; // (ride: in another player's car, net.js)
  else if (mode === 'sea' || mode === 'boat') look=clamp(look+mx*.003*s,-Math.PI,Math.PI);
  else if (skatingNow()) { SK.look += mx * 0.003 * s; SK.lookT = T; } // on the board: look round (the camera swings back behind you)
  else if (mode !== 'drive' && mode !== 'sea' && !(mode === 'fair' && fairRide.kind === 'carousel')) a += mx * 0.003 * s;
  pitch -= my * 0.002 * s * (settings.invertY ? -1 : 1); clampPitch();
}
// on the board, the right mouse button held is a flick stick for tricks: the view holds still, flick and let go
let flick = null;
onmousemove = e => {
  if (document.pointerLockElement || NATIVE_MOUSE_APP && desktopMouseFallback) moveMouseBy(e.movementX, e.movementY);
  else if (radioWheelOpen()) radioWheelPoint((e.clientX - innerWidth / 2) / 90, (e.clientY - innerHeight * RADIO_WHEEL_Y) / 90); // (the mouse is free: point straight at it)
};
function moveMouseBy(mx, my) {
  if (paused) return;
  if (mode === 'air' && !freecam) { const s = mouseSens(); airMouse[0] = clamp(airMouse[0] + mx * 0.012 * s, -1, 1); airMouse[1] = clamp(airMouse[1] + my * 0.012 * s * (settings.invertY ? -1 : 1), -1, 1); return; } // (the stick)
  if (flick && !freecam) { flick.x += mx; flick.y += my; skateMouseMove(mx, my); return; }
  turnBy(mx, my);
}
if (NATIVE_MOUSE_APP && window.__TAURI__.event?.listen) {
  const lostCapture = () => {
    if (desktopMouseWanted && !paused) openPause();
  };
  desktopMouseReady = Promise.all([
    window.__TAURI__.event.listen('desktop-mouse-delta', e => {
      if (desktopMouseCaptured && !paused) moveMouseBy(e.payload[0], e.payload[1]);
    }),
    window.__TAURI__.event.listen('desktop-mouse-released', lostCapture)
  ]);
  desktopMouseReady.catch(() => {}); // lockMouse handles subscription failure and tries browser capture
  addEventListener('blur', lostCapture);
}
addEventListener('mousedown', e => {
  if (wanted.busted || !mouseCaptured() || paused || freecam || sleep || dream || game || panelOpen() || devOpen()) return;
  if (e.button === 0 && (handheldMode() || (mode === 'sea' || mode === 'boat') && heldRod())) {
    K.MouseUse = 1; audioStart(); useHeldItem();
  }
  if (e.button === 2) {
    if (canAimGun()) gun.aimHeld = true;
    else if (skatingNow()) { flick = { x: 0, y: 0 }; skateMouseBegin(); }
  }
});
addEventListener('mouseup', e => {
  if (e.button === 0) K.MouseUse = 0;
  if (e.button === 2) {
    gun.aimHeld = false;
    if (flick) { const f = flick; flick = null; msgT = 0; if (!freecam && skatingNow() && !paused) { const balancing=!!(SK.grind||SK.manual),played = skateMouseEnd(); if (!played && !balancing && !skateAir()) jump(flickTrick(f.x, f.y)); } }
  }
});
function releaseHeldMouse() { K.MouseUse = 0; gun.aimHeld = false; flick = null; skateInputReset(); }
addEventListener('blur', releaseHeldMouse);
document.addEventListener('pointerlockchange', () => { if (!mouseCaptured()) releaseHeldMouse(); });
addEventListener('contextmenu', e => { if (mouseCaptured() || skatingNow()) e.preventDefault(); });

const OPEN_EXITS = new Set(['station', 'fallscave', 'backrooms']); // (ways out with no door in them. A lift's, and the French doors: lift-view.js, home-balcony.js)
const free = (x, y) => {
  if (mode === 'room') return x >= 0 && y >= 0 && x < room.W && y < room.H && !ROOMW.cell(Math.floor(x), Math.floor(y)) && !(room.def.block && room.def.block(x, y)) &&
    !room.props.some(s => s.box && !s.walk && !(s.furnishingKey != null && s.furnishingKey === furnishingPlacement?.part?.key) && s.box.z0 < 1.2 && s.box.z1 > 0.05 && inBox(s.box, x, y, 0.2) || s.bench && Math.hypot(x - s.x, y - s.y) < 0.5); // furniture (not rugs and mats: you walk on those)
  if (mode === 'roof') return roofFree(x, y); // on the roofs (moves.js)
  if (mode === 'elplat') return roofFree(x,y,EL_TOP);
  if (mode === 'walk') {
    const feet=walkGround(px,py)+body.z/10;
    if(elPlatformRailAt(x,y,feet))return false;
    const st = elStairStep(px, py, x, y, elPass,feet,.17-body.crouch*.07);
    if (st !== null) return !st && !map[idx(Math.floor(x), Math.floor(y))];
  } // (the el stairs: elevated.js)
  if (overRoof(x, y)) return true; // falling from a roof, above the next building: you'll come down on it
  if (body.z > 3) return !map[idx(Math.floor(x), Math.floor(y))] && !islandSightBlocked(x,y,walkGround(px,py)+body.z/10); // (high above the lamps, booths and fences)
  return !map[idx(Math.floor(x), Math.floor(y))] && (!isWater(x, y) || mode === 'walk' && oceanIceAt(x,y)) && !winterShopBlocked(x,y) && !roadBridgeRailAt(x,y,walkGround(px,py)+body.z/10) && !(mode === 'walk' && machineAt(x, y, 0.02)) && !(mode === 'walk' && kerbAt(x, y, 0.02)) && !(mode === 'walk' && parkedCarAt(x, y, 0.04)) && !(skatingNow()&&skateBowlEntryBlocked(x,y,walkGround(px,py)+body.z/10)) && !solidAt(x, y, 0.03, walkGround(px, py) + body.z / 10) && !(mode === 'walk' && benchAt(x, y, 0.02, walkGround(px, py) + body.z / 10)) && !fairBlocked(x, y, 0.03) && !airportBlocked(x, y, 0.03) && !aircraftAt(x, y, 0.03) && !(mode === 'walk' && gateShutHere(x, y)) &&
    !architectureBlocked(x, y, 0.03, skatingNow() ? walkGround(px,py)+body.z/10 : -Infinity) && !landmarkBlocked(x, y, 0.03) && !streetSceneBlocked(x,y,.03,walkGround(px,py)+body.z/10) && !islandSightBlocked(x,y,walkGround(px,py)+body.z/10) && Math.hypot(rel(x - LIGHTHOUSE.x), rel(y - LIGHTHOUSE.y)) > LIGHTHOUSE.r; // you walk round the lighthouse
};
// Blocked by an edge that isn't square to the grid (a curving shoreline, a round planter): feel round you for which way the
// edge faces and slide along it with what's left of the step, instead of sticking or juddering one axis at a time.
function slideAlong(fx, fy, n, m) {
  let nx = 0, ny = 0;
  for (let k = 0; k < 16; k++) { const t = k * Math.PI / 8, c = Math.cos(t), s = Math.sin(t); if (!free(px + c * (m + n + .01), py + s * (m + n + .01))) { nx -= c; ny -= s; } }
  const nl = Math.hypot(nx, ny);
  if (nl < 1e-6) return false;
  nx /= nl; ny /= nl;
  const into = fx * nx + fy * ny;
  if (into >= 0) return false; // (moving away from it already)
  const tx = fx - into * nx, ty = fy - into * ny, tl = Math.hypot(tx, ty);
  if (tl < n * .05) return false; // (walking straight into it: stay put)
  const sx = tx, sy = ty; // (what's left of the step, along the edge)
  // (keeping a little off it, and clear of what's ahead)
  for (const f of [1, .5, .25]) if (free(px + sx * f - nx * m * .4, py + sy * f - ny * m * .4) && free(px + sx * f + Math.sign(sx) * m * .5, py + sy * f + Math.sign(sy) * m * .5)) { px += sx * f; py += sy * f; return true; }
  return false;
}
function move(fx, fy) {
  const oldStair=mode==='walk'?elStairAt(px,py):null;
  const m = mode === 'room' ? 0.25 : skatingNow() ? .01 : 0.05;
  // walking into a way out that's open (the top of the subway stairs) takes you through it. A door you open: E
  const n = Math.hypot(fx, fy);
  if (liftThrough(fx, fy)) return; // (over a lift's sill, either way: lift-view.js)
  const exitReach = mode === 'room' && room.kind === 'station' ? Math.max(.31,n+.03) : .45; // reach the final subway tread before stepping out
  if (mode === 'room' && n > 0 && roomAt(Math.floor(px + fx / n * exitReach), Math.floor(py + fy / n * exitReach)) === 'D' && OPEN_EXITS.has(room.kind)) return leaveRoom();
  if (mode === 'walk' && n > 0 && !dream && backroomsSeamAt(px + fx / n * 0.1, py + fy / n * 0.1)) return enterBackrooms(); // (backrooms.js)
  if (mode === 'walk' && n > 0 && !dream && fallsGapAt(px + fx / n * 0.1, py + fy / n * 0.1)) return enterFallsCave(); // (falls-cave.js)
  const stuck = !free(px, py); // (somewhere you shouldn't be, a teleport or a gate shutting on you: you can always walk out)
  const x0 = px, y0 = py;
  if (stuck || free(px + fx + Math.sign(fx) * m, py)) px += fx;
  if (stuck || free(px, py + fy + Math.sign(fy) * m)) py += fy;
  if (!stuck && n > 1e-6 && Math.hypot(px - x0, py - y0) < n * .95) { // (a curved edge, the coast's: slide along it, if that gets you further)
    const ax = px, ay = py; px = x0; py = y0;
    if (!slideAlong(fx, fy, n, m) || Math.hypot(px - x0, py - y0) < Math.hypot(ax - x0, ay - y0)) { px = ax; py = ay; }
  }
  if(mode==='walk') {
    const stair=elStairAt(px,py);
    if(!stair) {
      if(elStairOn&&oldStair?.g>=EL_TOP-.01&&elDeckHeight(px,py)) {
        mode='roof';roofH=EL_TOP;roofLot=new Set();room=null;elPass=null;
      }
      elStairOn=null;
    }
    else if(!elStairOn&&stair.g<=EL_TREAD*.6&&elPass?.st===stair.st&&(!oldStair||oldStair.g<=EL_TREAD*.6))elStairOn=stair.st;
  } else elStairOn=null;
  stepHomeBalcony(fx);
}
const FATAL_V = 1.6; // 58 km/h: hit somebody faster than this and they don't get up (gun.js sees to the body)
// Short, bounded skid segments remain on the road for two minutes.
const tireMarks = [];
function leaveTireMarks(c, hx, hy, oldX, oldY) {
  const mx = rel(c.x - oldX), my = rel(c.y - oldY), length = Math.hypot(mx, my);
  if (length < 0.008 || length > 0.2) return;
  for (const side of [-1, 1]) tireMarks.push({
    x: worldCoord(oldX + mx / 2 - hx * 0.13 - hy * side * 0.085),
    y: worldCoord(oldY + my / 2 - hy * 0.13 + hx * side * 0.085),
    c: mx / length, s: my / length, hl: length / 2 + 0.005, t: T
  });
  if (tireMarks.length > 256) tireMarks.splice(0, tireMarks.length - 256);
}
function drawTireMarks() {
  while (tireMarks.length && T - tireMarks[0].t > 120) tireMarks.shift();
  if (!['walk', 'drive', 'taxi'].includes(mode)) return;
  for (const q of tireMarks) {
    const x = rel(q.x - px), y = rel(q.y - py);
    if (Math.hypot(x, y) > vis) continue;
    drawBox(boxAt(x, y, q.c, q.s, q.hl, 0.008, 0.0002, 0.0005), (i, t, L) => {
      set(i, '-', C(GRAY, L * 0.2)); BG[i] = C(GRAY, L * 0.08); return true;
    });
  }
}
// can the car be at (x, y) facing (hx, hy), rolling forwards (sg 1) or back (-1)? Its body clear, no other car, the bumper clear
const carSpotClear = (c, x, y, hx, hy, sg) => carBodyClear(x, y, hx, hy) && free(x + hx * 0.22 * sg, y + hy * 0.22 * sg) && !cars.some(o => o !== c && carContact(c, o, x, y, hx, hy));
const WALL_SPIN = 1, WALL_SPIN_MAX = 5; // (of the spin a rigid knock would give: the rest goes into the crumple; rad/s at most)
const CAR_SCRAPE = 1.2, CAR_BOUNCE = 0.15; // (speed lost scraping along something, per second; how much of a hit comes back as a bounce)
function drive(dt) {
  const oldA = a;
  // A wreck disables controls but need not have the PIT manoeuvre's spin timer.
  const c = me, spun = c.spunT > T, disabled = spun || c.wrecked;
  const f = disabled ? 0 : controllerAxis((K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0),'throttle'), s = disabled ? 0 : controllerAxis((K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0),'steer');
  const H = c.handling || vehicleStats(c); // (each kind of car drives like what it is: VEHICLE_STATS, traffic.js)
  const traction = roadTraction(c.x, c.y), braking = (0.55 + traction * 0.45) * H.brake, acceleration = (0.75 + traction * 0.25) * H.accel * woundPower(c);
  const handbrake = !!K.Space && !spun, top = (K.ShiftLeft || K.ShiftRight ? c.boost || H.boost : c.top || H.top) * carPower(c); // (as fast as its kind goes; a smoking one doesn't)
  c.travelA ??= oldA;
  separateCars(c); // (pressed into another car: pushed apart first, so you're never stuck inside one: traffic.js)
  if (c.wrecked) { c.v = 0; c.yawV = 0; c.travelA = a; }
  else a = vehicleStep(c, a, { f, s, hand: handbrake, top, H, brake: braking, accel: acceleration, traction, burn: !disabled && !!(K.KeyW || K.ArrowUp) && !!(K.KeyS || K.ArrowDown), ...spun && { assist: 0 } }, dt); // (the tyres, the weight, the grip: vehicle-physics.js; spun, nobody's in control)
  if (raceHold(c, f)) { c.v = 0; c.yawV = 0; c.travelA = a; } // (on a race's grid or the drag tree: held on the brakes, the engine revving: street-races.js)
  const drifting = Math.abs(c.v) > 0.6 && c.slide > 0.05;
  const oldX = c.x, oldY = c.y, hx = Math.cos(a), hy = Math.sin(a);
  const nx = c.x + Math.cos(c.travelA) * c.v * dt, ny = c.y + Math.sin(c.travelA) * c.v * dt;
  const fx = nx + hx * 0.22 * Math.sign(c.v), fy = ny + hy * 0.22 * Math.sign(c.v); // bumper
  let hitCar = null, hitK = 0;
  // cars you're already touching (pushed apart couldn't quite clear it): moving out of them isn't hitting them
  const pressed = new Map(cars.filter(o => o !== c).map(o => [o, carContact(c, o, oldX, oldY, Math.cos(oldA), Math.sin(oldA))]).filter(e => e[1]).map(([o, h]) => [o, h.depth]));
  let hitPerson = people.find(p => !p.hidden && !p.down && Math.hypot(rel(p.x - fx), rel(p.y - fy)) < 0.15);
  const samples = Math.max(1, Math.ceil(Math.abs(c.v * dt) / 0.04), Math.ceil(Math.abs(a - oldA) / 0.08));
  let bodyHit = false;
  // already inside something solid (put down there, or knocked into it): any move that doesn't go in deeper is let
  // through, so you can always drive out (carClearScale: how much of the car's footprint is clear, traffic.js)
  const room0 = carBodyClear(oldX, oldY, Math.cos(oldA), Math.sin(oldA)) ? 1 : carClearScale(oldX, oldY, Math.cos(oldA), Math.sin(oldA));
  const wallOk = (x, y, ang) => room0 === 1 ? carBodyClear(x, y, Math.cos(ang), Math.sin(ang)) : carClearScale(x, y, Math.cos(ang), Math.sin(ang)) >= room0;
  let turnStopped = false;
  for (let k = 1; k <= samples; k++) {
    const f = k / samples, sx = oldX + (nx - oldX) * f, sy = oldY + (ny - oldY) * f;
    let angle = turnStopped ? oldA : oldA + (a - oldA) * f;
    if (!wallOk(sx, sy, angle)) {
      // only the turn takes it in (the tail swinging round into the wall): the turn's stopped there, the tail slaps
      // the wall and the spin comes back off it a little, and the car still goes where it was going
      if (!turnStopped && a !== oldA && wallOk(sx, sy, oldA)) { turnStopped = true; a = angle = oldA; c.yawV = -(c.yawV || 0) * 0.25; }
      else { bodyHit = true; break; }
    }
    hitCar = cars.find(o => { if (o === c) return false; const h = carContact(c, o, oldX + (nx - oldX) * f, oldY + (ny - oldY) * f, Math.cos(angle), Math.sin(angle)); return h && h.depth > (pressed.get(o) ?? 0) + 1e-6; });
    if (hitCar) { hitK = k; break; }
    const officer=footCops.find(p=>{
      if(p.down)return false; // (already on the ground: you go over them)
      const overlap=carPersonOverlap(c,p,oldX+(nx-oldX)*f,oldY+(ny-oldY)*f,Math.cos(angle),Math.sin(angle));
      // An officer may walk into a stopped car. Let it move away or slide clear of that existing overlap.
      return overlap>0 && overlap>carPersonOverlap(c,p,oldX,oldY,Math.cos(oldA),Math.sin(oldA))+1e-9;
    });
    if(officer){hitPerson=officer;break;}
  }
  if (!hitPerson && !bodyHit && !hitCar && Math.abs(c.v) > 0.4 && netCarHitsPlayer(c, fx, fy)) c.v *= 0.6; // (another player in the road: net.js)
  if (hitPerson && !bodyHit && !hitCar && free(fx, fy) && Math.abs(c.v) > 0.4) { // someone in the road: knocked flat, and you plough on, slower
    const sp = Math.abs(c.v), sg = Math.sign(c.v), cop = footCops.includes(hitPerson), fatal = sp > FATAL_V && !hitPerson.dead;
    if (fatal) { // too fast to survive: thrown down the road and still, as a shooting's victim (gun.js)
      knockDown(hitPerson, Math.cos(c.travelA) * sg, Math.sin(c.travelA) * sg, sp); killFigure(hitPerson, Math.cos(c.travelA) * sg, Math.sin(c.travelA) * sg, cop);
      panicAt(hitPerson.x, hitPerson.y);
      say(pick(cop ? ['*CRUNCH* You ran over an officer.', 'You ran over an officer.'] : ['*CRUNCH* Over the hood.', 'At that speed, nobody gets up.', '*CRUNCH* Somebody screams.']), 3);
    } else {
      knockDown(hitPerson, Math.cos(c.travelA) * sg, Math.sin(c.travelA) * sg, sp); hitPerson.talk = 0;
      const saw = gawkAt(hitPerson); // (the people about: staring, and one running over to them)
      say(pick(cop ? ['*THUMP* The officer goes flying.', 'You knock the cop clean off their feet.'] : ['*THUMP* Somebody goes down hard.', 'You knock someone flying.', '*THUMP* "AAH!"'])
        + (saw ? ' ' + pick(cop ? ['"Officer down!"', '"You just hit a COP!"'] : ['"Oh my God!"', '"Somebody call an ambulance!"', '"Did you SEE that?"', '"Hey! HEY! Stop!"']) : ''), 3);
    }
    crime(fatal ? cop ? 'copkill' : 'roadkill' : cop ? 'hitcop' : 'hit', c.x, c.y);
    if (typeof carCrashSound === 'function') carCrashSound(c, sp, 'body'); // (car-shots.js)
    if (sp > CRASH_V) damageCar(c, crashDamage(sp) * 0.2);
    c.v *= 0.6; hitPerson = null;
  }
  if (hitCar && !bodyHit) { // into another car: the two swap momentum where they touch (vehicle-physics.js) and it's knocked out of its lane
    const fk = hitK / samples, ak = oldA + (a - oldA) * fk, kx = oldX + (nx - oldX) * fk, ky = oldY + (ny - oldY) * fk;
    const touch = carContact(c, hitCar, kx, ky, Math.cos(ak), Math.sin(ak)), sp = Math.abs(c.v);
    // on the throttle into it (or reversing into it), it's shoved along on its brakes: a roadblock's cruiser pushed out of the way
    c.shoving = f * Math.sign(c.v || f) > 0.3;
    const [wasX, wasY] = carVelocity(c), impact = carImpulse(c, hitCar, kx, ky, Math.cos(ak), Math.sin(ak), touch.nx, touch.ny, !!hitCar.remote);
    if (impact > 0.15 || c.shoving && impact > 0.005) { knockLoose(hitCar); if (c.shoving) hitCar.shovedT = T;
      if (hitCar.roadblock && impact > CRASH_V) { // (slammed: skidding off, and spun round off your nose, the way it was turning or whichever side of you it's on)
        hitCar.shovedT = T + 0.6; const side = -touch.ny * rel(hitCar.x - kx) + touch.nx * rel(hitCar.y - ky), spin = hitCar.yawV || 0;
        hitCar.yawV = (Math.abs(spin) > 0.5 ? Math.sign(spin) : Math.sign(side) || 1) * Math.max(Math.abs(spin), 2 + impact * 1.5);
      } }
    if (impact > 0.06 && typeof hornBumped === 'function') hornBumped(hitCar, impact); // (they lean on the horn at you: car-horn.js)
    c.shoving = false;
    const back = (hitK - 1) / samples; c.x = worldCoord(oldX + (nx - oldX) * back); c.y = worldCoord(oldY + (ny - oldY) * back); a = oldA + (a - oldA) * back; // (as far as it got)
    // (the heavier car hits the harder: VEHICLE_STATS strength, traffic.js)
    if (typeof carEjectNote === 'function') { const [isX, isY] = carVelocity(c); carEjectNote(c, (wasX - isX) * touch.nx + (wasY - isY) * touch.ny, touch.nx, touch.ny); } // (by the speed you lost, not how hard you met: a car that's knocked out of your way leaves you in your seat)
    // (nose first, hard enough: through the windscreen, car-eject.js)
    if (typeof carCrashSound === 'function') carCrashSound(c, impact, 'car', touch.nx, touch.ny); // (car-shots.js)
    if (impact > CRASH_V) { damageCar(c, crashDamage(impact) * vehicleStats(hitCar).strength); damageCar(hitCar, crashDamage(impact) * 0.8 * vehicleStats(c).strength); say('*CRUNCH*', 1); taxiCrash(); if (!hitCar.player) { if (hitCar.patrol) crime('ram', c.x, c.y); else crashCrime(c.x, c.y, impact); } }
    else if (impact <= 0.2 && sp > 0.6) carScrapeSound(sp);
    hitCar = null;
  }
  const hit = bodyHit || !free(fx, fy) || hitPerson;
  if (hit) { // a real crash only above CRASH_V; anything slower is a bump
    const sp = Math.abs(c.v);
    if (hitPerson && sp > 0.4) { hitPerson.talk = 3; say(pick(['"Watch it!"', '"Are you CRAZY?"', '"Hey! You hit me!"']), 2); const cop = footCops.includes(hitPerson); if (copSees(c.x, c.y)) addWanted(cop ? 'hitcop' : 'hit', c.x, c.y, true); } // you bump someone who stays up: only a cop watching makes anything of it (an officer: worse)
    if (bodyHit) { a = oldA; c.yawV = (c.yawV || 0) * 0.3; } // (the knock takes most of the spin out of it, and puts its own on: below)
    // what you hit takes the part of your speed going into it (and gives a little back); the part along it you keep,
    // less some scrape: a glancing blow slides you along the wall, a head-on one stops you. (Walls run along the
    // grid, so the axis you can still move along is the one along the wall.)
    const ahx = Math.cos(a), ahy = Math.sin(a), sg = Math.sign(c.v) || 1, ox = Math.cos(c.travelA) * c.v, oy = Math.sin(c.travelA) * c.v;
    let vx = ox, vy = oy;
    if (hitPerson) vx = vy = 0;
    else {
      const okX = carSpotClear(c, oldX + vx * dt, oldY, ahx, ahy, sg), okY = carSpotClear(c, oldX, oldY + vy * dt, ahx, ahy, sg);
      if (okX && !okY) vy = 0; else if (okY && !okX) vx = 0; else if (okX && okY) { if (Math.abs(vx) >= Math.abs(vy)) vy = 0; else vx = 0; } else vx = vy = 0;
    }
    const nX = ox - vx, nY = oy - vy, impact = Math.hypot(nX, nY), keep = Math.exp(-CAR_SCRAPE * dt);
    if (bodyHit && impact > 0.05) c.yawV = clamp(c.yawV + wallSpin(c, ahx, ahy, nX / impact, nY / impact, impact, CAR_BOUNCE) * WALL_SPIN, -WALL_SPIN_MAX, WALL_SPIN_MAX); // (a corner caught: vehicle-physics.js)
    const bounce = hitPerson ? 0 : CAR_BOUNCE; // (a car doesn't bounce off somebody: it just stops)
    vx = vx * keep - nX * bounce; vy = vy * keep - nY * bounce;
    // (the heavier car hits the harder: VEHICLE_STATS strength, traffic.js)
    carCamKick(c, hitPerson ? impact * 0.4 : impact); // (felt in the controller: car-camera.js)
    if (impact > 1e-3 && !hitPerson) carWoundToward(c, nX / impact, nY / impact, crashDamage(impact), sp, ahx, ahy); // (the part of it that hit: damage.js)
    if (bodyHit && impact > 1e-3 && typeof carEjectNote === 'function') carEjectNote(c, impact, nX / impact, nY / impact); // (into a wall nose first: car-eject.js)
    if (typeof carCrashSound === 'function') carCrashSound(c, impact, hitPerson ? 'body' : 'wall', nX / impact, nY / impact); // (car-shots.js)
    if (impact > CRASH_V) { damageCar(c, crashDamage(impact)); say('*CRUNCH*', 1); taxiCrash(); }
    else if (impact <= 0.2 && sp > 0.6) carScrapeSound(sp); // metal on the wall
    const nsp = Math.hypot(vx, vy);
    if (nsp < 1e-3) { c.v = 0; c.travelA = a; }
    else {
      const along = vx * ahx + vy * ahy >= 0; // (still rolling the way it faces, or knocked back)
      c.travelA = along ? Math.atan2(vy, vx) : Math.atan2(-vy, -vx); c.v = along ? nsp : -nsp;
      const tx = oldX + vx * dt, ty = oldY + vy * dt;
      if (carSpotClear(c, tx, ty, ahx, ahy, Math.sign(c.v))) { c.x = worldCoord(tx); c.y = worldCoord(ty); }
      // scraping along, the wall swings the car round parallel to it
      if (impact > 0.02 && nsp > 0.2) {
        const d = mod(c.travelA - a + Math.PI, Math.PI * 2) - Math.PI, na = a + d * (1 - Math.exp(-4 * dt));
        if (carSpotClear(c, c.x, c.y, Math.cos(na), Math.sin(na), Math.sign(c.v))) a = na;
      }
    }
  } else if (!hitK) { c.x = worldCoord(nx); c.y = worldCoord(ny); if (drifting) leaveTireMarks(c, hx, hy, oldX, oldY); }
  c.hx = Math.cos(a); c.hy = Math.sin(a); c.ex = c.x; c.ey = c.y; c.brake = f < 0 || handbrake; px = c.x; py = c.y;
  carVertical(c, dt); // (over a crest at speed: airtime, vehicle-physics.js)
  c.off = 0; c.ex = c.x; c.ey = c.y; // where it's drawn and where traffic sees it: right here
  if (typeof ejectPending !== 'undefined' && ejectPending) carEjectNow(c); // (thrown out by this step's crash: car-eject.js)
}

let t0 = performance.now();
function loop(t,fromTimer=false,draw=true) {
  const workStart=performance.now();
  radioTick(); // (the car radio: in or out of the car, paused or not: car-radio.js)
  netFrame(t,fromTimer); // (multiplayer: sent and received whatever else is going on, the menus and cabinets included: net.js)
  stepFirstSteps();
  if(!game){hideMinigamePresentation();if(gameMouse&&!paused&&!panelOpen()){gameMouse=false;lockMouse();}} // (a game had the pointer: back to looking round)
  if(!fromTimer)controllerTick(clamp((t-t0)/1000,0,.05));
  if (paused&&!net.on) { skateFixedReset();t0=t;hushSirens();transitSync();if(!fromTimer)requestAnimationFrame(loop);return; }
  // Multiplayer menus stop input, not gravity, momentum or the rest of the city.
  if(paused||fromTimer||netPlayersOpen()||netTyping()||netMenuOpen()){
    for(const key in K)K[key]=0;for(const axis in CONTROLLER.motion)CONTROLLER.motion[axis]=0;gun.aimHeld=false;
  }
  // The first RAF timestamp can precede the performance.now() baseline taken during startup.
  const realDt = clamp((t - t0) / 1000, 0, 0.05), dt = realDt * stuntTimeScale(); t0 = t; // (time slowed off a stunt ramp's lip: stunt-jumps.js)
  if (freecam) { skateFixedReset();transitSync(); env(0); stepFreecam(dt); renderFreecam(); audioTick(0); if(!fromTimer)requestAnimationFrame(loop); return; }
  transitSync(); // establish the current state before a first frame after pause/unlock can cross a departure
  T += dt;CONTROLLER.sampleT=T; msgT -= dt;
  const worldDt = dream ? 0 : dt; // (a bad dream: the clock, the sky and everything else you've got going hold still, bad-sleep-ui.js)
  stepWorkshop(worldDt); stepDrugEffects(worldDt);
  const fishingCompetitionLine=stepFishingCompetition(worldDt);
  if(fishingCompetitionLine){say(fishingCompetitionLine,8);saveGame();}
  updateMapNavigation(); comfortTip();
  env(worldDt);
  stepWinterOcean();
  if (stepCourier(dt)) say('On the street: speed bonus lost.', 4);
  stepCourierEncore();
  if (!game && FS !== worldFontSize()) { FS = worldFontSize(); resize(); } // a game shrank the text to fit, or auto resolution changed it (dynamic-resolution.js)
  if (game) { skateFixedReset(); // a cabinet or a shift has the screen; the world carries on behind it
    stepTraffic(dt, T); stepGame(dt); if(draw){if (game) drawGame(); else hideMinigamePresentation();} if(!fromTimer)audioTick(dt);
    if(!fromTimer)requestAnimationFrame(loop); return;
  }
  if (sleep) stepSleep(dt);
  if (mode !== 'air') { pitch += ((K.KeyR && !(heldGun() && handheldMode()) ? 1 : 0) - (K.KeyF ? 1 : 0)) * dt; clampPitch(); if (mode === 'drive' && (K.KeyR || K.KeyF)) lookT = T; } // (in the air R/F are the collective; with the revolver in your hand, R reloads)
  stepBathroomDoors(dt);
  const elStart=onFootMode()&&mode!=='room'?outdoorFeet():null;
  let skateStepped=false;if(!skatingNow()||sleep||chute)skateFixedReset();
  if (chute) stepChute(dt); // (hanging under a parachute, or falling before it opens: flight.js)
  else if (!sleep && skatingNow()) skateStepped=skateFixedFrame(dt); // (on the board: skate.js)
  else if (!sleep && (mode === 'walk' || mode === 'room' || mode === 'roof' || mode === 'elplat')) {
    if (!yoyo.out) a += ((K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0)) * 2 * dt; else yoyo.angV = clamp(yoyo.angV + ((K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0)) * 7 * dt, -14, 14); // (arrows swing it too)
    const run = K.ShiftLeft || K.ShiftRight, sp = (mode === 'room' ? (run ? 2.5 : 1.6) : run ? 0.8 : 0.5) * dt * (fx.caffeine > 0 ? 1.25 : 1); // sprint 29 km/h (the board: skate.js), cars top out at 79
    let f = controllerAxis((K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0),'forward'), s = controllerAxis((K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0),'side');
    { const m = Math.hypot(f, s); if (m > 1) { f /= m; s /= m; } } // (W and D together: no faster than straight ahead)
    const cx = Math.cos(a), cy = Math.sin(a);
    const lurch = (f || s) ? Math.sin(T * 1.7) * 0.35 * Math.min(1, fx.booze) : 0; // drunk: you weave as you walk
    if (body.seat && (f || s)) standUp(); // walking gets you up
    if (body.down && typeof carEjectStep === 'function' && carEjectStep(dt)) {} // (thrown from a car: flying, skidding, flat on the road; car-eject.js)
    else if (!body.seat) {
      const scale = sp * footSlow() * needsMood().pace * (body.hop || 1), ix = (cx * f - cy * (s + lurch)) * scale, iy = (cy * f + cx * (s + lurch)) * scale;
      const airborne = body.z > 0 || body.vz > 0;
      const ice = mode === 'walk' && oceanIceAt(px,py);
      if (!airborne && ice) stepIceMotion(f,s,run,dt);
      else if (!airborne && dt > 0) {
        const wx = ix / dt, wy = iy / dt, vx = body.mx || 0, vy = body.my || 0, v = Math.hypot(vx, vy), w = Math.hypot(wx, wy);
        if (body.hop > 1.001 && v > 1e-6 && w > 0) { // carrying speed from hopping: at that speed, but swinging round to where you're going (not snapping), and a sharp turn costs the speed
          body.hop = 1 + (body.hop - 1) * Math.max(0, 1 - (1 - (vx * wx + vy * wy) / (v * w)) * 4 * dt);
          const va = Math.atan2(vy, vx), turn = clamp(mod(Math.atan2(wy, wx) - va + Math.PI, Math.PI * 2) - Math.PI, -10 * dt, 10 * dt);
          body.mx = Math.cos(va + turn) * w; body.my = Math.sin(va + turn) * w;
        } else walkEase(wx, wy, dt); // (walking: you go where you're going: movement.js)
      } else if (airborne && dt > 0) { airStrafe(f, s + lurch, scale / dt, dt); if (body.hop > 1.001) airSteer(ix, iy, HOP_TURN_RATE, dt); }
      body.walkT = T; body.walkMode = mode;
      if(ice)moveOnIce(dt);
      else move(dt > 0 ? body.mx * dt : ix, dt > 0 ? body.my * dt : iy); // (air keeps its horizontal momentum; see moves.js)
    }
  } else if(mode==='ladder')stepCourierLadder(dt);
  else if (mode === 'drive') { if (!sleep) drive(dt); stepDriveLook(dt); } // (not while the respray's under way) // (eyes back on the road a moment after you stop looking about)
  else if (mode === 'fair') stepFair(dt);
  else if (mode === 'boat') stepBoat(dt);
  else if (mode === 'sea') stepSea(dt);
  else if (mode === 'air') { if (!sleep) stepFlight(dt); } // (flight.js)
  else if (mode === 'el') stepElRide(dt);
  else if (mode === 'ferry') stepFerryRide(dt);
  if(!skateStepped){stepBody(dt);stepRoof();}stepElImpact(elStart,T-dt,T);
  if (dream) { stepDream(dt); if (draw) renderView(dt); if (!fromTimer) { audioTick(dt); requestAnimationFrame(loop); } return; }
  stepTraffic(dt, T); stepCarHitsYou(dt); stepTrafficFlow(dt); // (car-hits-you.js, traffic-flow.js)
  stepRace(dt); // (a night street race under way, and its rivals: street-races.js)
  stepGhosts(); // (your best runs, recorded and played back: ghosts.js)
  stepStuntJumps(); // (off a stunt ramp, and down again: stunt-jumps.js)
  stepSpeedCams(); // (flashed going too fast; the fines in the post: speed-cameras.js)
  stepImpound(); // (a car of yours left on the street while wanted: impound.js)
  stepCarHorns(dt); // (H at the wheel; the traffic leaning on theirs: car-horn.js)
  stepTowJob(dt); // (a tow truck shift: what's on the hook follows you: tow-job.js)
  if ((leagueTickT -= dt) <= 0) { leagueTickT = 2; updateLeague(); } // (results from the matches played: league.js)
  stepCityFires(dt);stepEmergencyWater(dt);stepEmergencyJob(dt);
  stepCarDamage(dt); // (smoke, fire, the bang: damage-fx.js)
  stepAirTraffic(dt); // (the airliners: aircraft.js)
  fighterNews(stepFighters(mode === 'air' && !wreckCam ? pilot : null, dt)); // (the interceptors after a stolen aircraft: fighters.js, flight.js)
  stepAirWrecks(dt); // (burning and sinking aircraft: flight.js)
  stepWakes(); // (boat wakes: marina.js)
  stepWash(); // (rotor wash on the water: marina.js)
  stepTask(dt);
  stepLaundry();
  stepEvents(dt);
  stepStreetScenes(dt);
  stepGardens(dt);
  stepHaze(dt); stepWorldSmoke(dt);
  stepPee(dt);
  stepSteam(dt);
  stepPigeons(dt);
  stepParticles(dt); // moths, rain splashes and drips, leaves, sparks, cold breath (particles.js)
  stepFairFolk(dt);
  stepJadeIncense(dt);
  stepExchange();
  stepMuseum(dt);
  stepGrandHotel();
  stepTaxiJob(dt);
  const law = stepCrime(dt);
  stepNewsUI(dt); // (being known, and the news: notoriety.js, news-ui.js)
  if (law === 'busted') openBusted();
  else if (law === 'lost') { const pound = impoundLost(); say('You lost them.' + pound, pound ? 6 : 3); } // (and a car of yours they found: impound.js)
  else if (law === 'pullover') say('"PULL OVER!"', 3);
  else if (law === 'pit') { say('The cruiser spins you out.', 3); carCrashSound(me, 1.4, 'car', me.hy, -me.hx); }
  else if (law === 'cab' && wanted.stars > 0) jailWithCabbie(); // and you were wanted already: you both go down
  else if (law === 'cab') { // your cabbie, pulled over for it: he's cuffed, you're out on the sidewalk
    const c = me; c.stopT = T + 25; leaveCar(); c.v = 0; // (the driver's cuffed: no fare)
    say(pick(['Police pull the cab over and cuff your driver.', 'Your driver is arrested. You walk from here.']), 5);
  }
  if (fract(T / 2) < dt / 2) tidyPolice();
  if (stepGoods(dt) === 'lost') say('Splash. The ball floats away.');
  stepSprayPaint(dt); // (holding Q with a spray can: spray-paint.js)
  stepLookoutScope(); // (the lookout's telescope: islands-content.js)
  updateDrugBuyer();
  stepFishing(dt); stepFishingUI(); // (fishing.js, fishing-render.js)
  if (stepGun(dt) === 'down') shotDown(); stepGunUI(); // (the revolver, and the police shooting back: gun.js, gun-ui.js)
  const need = stepNeeds(dt, onFootMode() && !game && !sleep); // (at the wheel or mid-shift you hang on till you stop)
  if (need) say(need, 4);
  stepWake(dt);
  if (mode === 'taxi') {
    stepTaxiCamera(dt);
    if (me.arrived && me.v < 0.02) leaveCar();
  }
  if (mode === 'room' && room.kind === 'train' && room.dest != null) { // the ride: speed up, cruise, slow down, arrive
    room.rideT -= dt;
    room.track += dt * 2.5 * clamp(room.rideT / 2, 0, 1) * clamp((9 - room.rideT) / 2, 0, 1);
    if (room.rideT <= 0) arriveAt(room.dest);
  }
  stepLift(dt);
  stepWrong(dt); // (wrong-ui.js)
  stepPolicy(); // (policy-ui.js)
  stepLodgings(); // (lodgings-ui.js)
  stepOdd(dt); stepScores(dt); stepRegulars(dt); stepBiz(); stepRare(dt); stepCareers(); // (odd-jobs.js, scores.js, regulars-ui.js, careers.js)
  stepBackshop(dt); // (backroom-shop-ui.js)
  stepHouseDoor(dt); // (house-door.js)
  stepPlaces(dt); // (backrooms-places.js)
  stepIslandGifts(dt); // (island-gifts-ui.js)
  stepTransitAnnouncements();
  if(draw)renderView(dt);
  if(!fromTimer){audioTick(dt); stepChopperSound(dt); stepFighterSound(dt);}
  if(!fromTimer&&draw){const ms=performance.now()-workStart;dynResSample(ms,realDt);stepAutoDetail(ms,realDt);profileFrame(ms);} // (how long the world took: dynamic-resolution.js, auto-detail.js)
  if(!fromTimer)requestAnimationFrame(loop);
}
// the view from wherever the camera is this frame (behind the car, the plane, the board; the TV at the football; or your
// own eyes, swaying if you've had a drink), drawn with render(). Also run with dt 0 for a screenshot (screenshots.js)
function renderView(dt) {
  // GPS, map distances and arrival prompts use the player, even while the world
  // is temporarily rendered from a chase, aircraft, boat or TV camera.
  const previous=mapRenderPosition;mapRenderPosition=mapPlayerLocation();
  try{return renderCameraView(dt);}finally{mapRenderPosition=previous;}
}
// at the wheel (car-camera.js): the view widened with speed; on the bumper, from there
function renderCameraView(dt) {
  stepCarCam(dt); stepCarRumble(dt); // (and the controller's rumble: car-rumble.js)
  if (!carViewOn()) { bumperOn = false; return renderViewFrom(dt); }
  const saved = [px, py, a, pitch], baseFOV = FOV;
  bumperOn = bumperCamOn();
  try {
    FOV += calmFx() ? 0 : carCam.fov;
    if (bumperOn) [px, py] = bumperCamSpot(me, a);
    renderViewFrom(dt);
  } finally { [px, py, a, pitch] = saved; FOV = baseFOV; carCam.tip = 0; bumperOn = false; }
}
function renderViewFrom(dt) {
  if (mode === 'air') { // from behind it, or from its cockpit; then put the real position back
    const saved = [px, py, a, pitch], [cx, cy, yaw, cz, vp] = airCam(dt);
    px = cx; py = cy; a = yaw; pitch = vp; airEye = cz; chaseOn = third || !!wreckCam; render(dt); [px, py, a, pitch] = saved;
  } else if ((chaseOn = (!!me || mode === 'sea' || mode === 'boat') && third) || mode === 'sea' || mode === 'boat') { // render from behind the car (or boat, or at its helm; or your swan), then put the real position back
    const saved = [px, py, a], [cx, cy, yaw] = mode === 'sea' ? seaCam(dt, chaseOn) : mode === 'boat' ? (chaseOn?swanCam(dt):[px,py,a+look]) : chaseCam(dt);
    groundFootprintNear = chaseOn ? Math.hypot(cx - saved[0], cy - saved[1]) * .9 : 0; // (the ground as detailed behind the car as at it: home-balcony-deck.js)
    try { px = cx; py = cy; a = yaw; render(dt); } finally { [px, py, a] = saved; groundFootprintNear = 0; }
  } else if (stadiumTVOn()) { // at the football with the TV view on: from the gantry, following the ball (stadium.js)
    const saved = [px, py, a, pitch], baseFOV = FOV, cam = stadiumCam(dt);
    try { FOV = cam.fov; stadiumView = { eye: cam.z }; px = cam.x; py = cam.y; a = cam.a; pitch = cam.pitch; render(dt); }
    finally { [px, py, a, pitch] = saved; stadiumView = null; FOV = baseFOV; }
  } else if (skateCamOn()) { // on the board: from behind your skater (skate.js), then put the real position back
    skateFixedRender(camera=>{
      const saved = [px, py, a], [cx, cy, yaw, cz] = camera||skateCam(dt), baseFOV = FOV;
      try {
        if (!calmFx()) FOV += Math.min(1, Math.hypot(...SKB.v) / 1.4) * 12 * Math.PI / 180;
        skateView = { x: px, y: py, a, eye: cz }; px = cx; py = cy; a = yaw; render(dt);
      } finally { [px, py, a] = saved; skateView = null; FOV = baseFOV; }
    });
  } else { // a drink or two and the world sways; more and you're seeing double
    const draw=()=>{
    camYaw = a; const wob = Math.min(1.3, fx.booze), lk = mode === 'drive' ? look : skatingNow() ? SK.look : 0; // (and at the wheel, wherever you're looking)
    a += lk;
    const sway = wob * (calmFx() ? 0.25 : 1), sa = (Math.sin(T * 0.9) * 0.07 + Math.sin(T * 2.3) * 0.02) * sway, sp_ = (Math.sin(T * 1.3) * 0.04 + Math.sin(T * 3.1) * 0.01) * sway;
    a += sa; pitch += sp_; carCam.tip += sp_; render(dt); a -= sa + lk; pitch -= sp_; carCam.tip -= sp_;
    if (wob > 0.08) drunkVision(wob);
    };if(skatingNow())skateFixedRender(draw);else draw();
  }
}
// double vision: a ghost of the frame laid over itself, drifting apart and back, stronger the more you've had
function drunkVision(wob) {
  const k = Math.min(1, wob), ox = Math.sin(T * 0.7) * 18 * k + 4 * k, oy = Math.cos(T * 0.53) * 6 * k;
  g.save(); g.globalAlpha = 0.18 + 0.22 * k; g.drawImage(frameCanvas(), ox, oy); g.restore(); // (the whole picture, frame and all)
}
// third person: behind and above the car, easing round corners; pulled in if a wall, a lamp post or a tree is in the way. It hangs back as
// the car pulls away and closes up under braking, and in a turn it's thrown out wide, looking back in at a spot just
// ahead of the car, so the view swings into the bend (carCam: car-camera.js)
function chaseCam(dt) {
  const taxi = mode === 'taxi', target = carYaw(me) + look;
  camYaw += (mod(target - camYaw + Math.PI, 2 * Math.PI) - Math.PI) * (1 - Math.exp(-5 * dt));
  const cx = taxi ? me.ex : me.x, cy = taxi ? me.ey : me.y;
  const bx = Math.cos(camYaw), by = Math.sin(camYaw), reach = 1.1 + carCam.lag;
  const blocked = (x, y) => [-0.07, 0.07].some(ox => [-0.07, 0.07].some(oy => map[idx(Math.floor(x + ox), Math.floor(y + oy))] > 0.28 || architectureBlocked(x + ox, y + oy) || landmarkBlocked(x + ox, y + oy)));
  // a wall stops it, and one just round a corner draws it in beforehand (camera-wall.js); a lamp post or a tree pulls it in
  // fast; out again it eases back (car-camera.js chasePostBack)
  const clearAt = yaw => { const ux = Math.cos(yaw), uy = Math.sin(yaw); return camClear(d => blocked(cx - ux * d, cy - uy * d), reach); };
  const wall = clearAt(camYaw), feel = camFeel(clearAt, camYaw, reach, wall), [soft, hard] = chasePostBack(cx, cy, bx, by, reach);
  const wantPost = reach - soft, wantWall = reach - feel, want = Math.max(wantPost, wantWall);
  carCam.pin += (want - carCam.pin) * (1 - Math.exp(-(want <= carCam.pin ? CAMPOST.outRate : wantPost >= wantWall ? CAMPOST.inRate : CAMWALL.inRate) * dt));
  const back = Math.max(0, Math.min(reach - carCam.pin, wall, hard));
  let side = carCam.swing * back / reach; // (out to the side: less of it when a wall's pulled the camera in, none if that's in a wall)
  if (side && blocked(cx - bx * back - by * side, cy - by * back + bx * side)) side = 0;
  return [cx - bx * back - by * side, cy - by * back + bx * side, camYaw + Math.atan2(-side, back + CARCAM.aim)];
}
function stepTaxiCamera(dt) {
  px = me.ex; py = me.ey;
  const target = carYaw(me) + look;
  a += (mod(target - a + Math.PI, 2 * Math.PI) - Math.PI) * (1 - Math.exp(-8 * dt));
}
// ?goto=ARCADE (any shop sign: HOSPITAL, PAWN, KARAOKE...) starts you on the sidewalk outside the nearest one, facing
// its door: for finding things, and for trying them out
function gotoShop(word) {
  let best = null, bd = Infinity;
  for (let k = 0; k < N * N; k++) {
    const sh = SHOP[k];
    if (!sh || sh.word !== word || sh.kind === SHOP_SHUT) continue;
    const x = k % N, y = k / N | 0;
    for (const [ox, oy, ang] of [[0, 1, -Math.PI / 2], [0, -1, Math.PI / 2], [1, 0, Math.PI], [-1, 0, 0]]) { // a street cell beside it
      const nx = x + ox, ny = y + oy;
      if (map[idx(nx, ny)] || !ROAD[idx(nx, ny)]) continue;
      const d = Math.hypot(rel(x - px), rel(y - py));
      if (d < bd) { bd = d; best = { x: nx + 0.5 - ox * 0.3, y: ny + 0.5 - oy * 0.3, a: ang, sh }; }
    }
  }
  if (!best) return say(`No ${word} in town.`);
  px = worldCoord(best.x); py = worldCoord(best.y); a = best.a; pitch = 0;
  if (!free(px, py)) { // (a hydrant, a bin, a parked fire engine on that spot: the nearest clear one along the pavement)
    const tx = Math.abs(Math.sin(best.a)) > .5 ? 1 : 0, ty = 1 - tx, ox = px, oy = py;
    search: for (let r = .05; r <= .6; r += .05) for (const s of [1, -1]) for (const out of [0, .1, .2]) {
      const x = worldCoord(ox + tx * r * s - Math.cos(best.a) * out), y = worldCoord(oy + ty * r * s - Math.sin(best.a) * out);
      if (free(x, y)) { px = x; py = y; break search; }
    }
  }
  say(`Outside ${word}. ${openAt(best.sh, tod) ? 'Walk up and press E.' : `Closed, opens at ${best.sh.hours[0]}:00.`}`, 5);
}
{ const w = new URLSearchParams(location.search).get('goto'); if (w) gotoShop(w.toUpperCase()); }
figWarmUp();
requestAnimationFrame(loop);

// the mouse wheel cycles what's in your hand
addEventListener('wheel', e => { if (radioWheelScrolled(e)) return; if (!paused && inv.length) cycleQuickSlot(Math.sign(e.deltaY)); }, { passive: true }); // quick slots, with empty hands between them
