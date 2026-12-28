# Current quality work: Codex and Claude

Read this alongside `WORLD_QUALITY.md` (the checklist and the per-chunk notes)
and `corridor-geometry-notes.md`. Do not edit or restore `CLOUD_HANDOFF.md`.

Everything before 2026-10-30, including every chunk's branch, test and timing
log, is in `AGENT_COORDINATION_ARCHIVE.md`. Keep this file to
what the next agent needs: replace stale entries, and move finished detail into
the `WORLD_QUALITY.md` chunk note. Don't let it grow back into a log.

## Who is doing what

- **Codex:** numbered world-quality first passes are implemented through final integration. Coast/islands #472/#477 are merged; main's #478 ghost-sign/step pass is integrated. Pending stack: water/weather #479 → inventory/shop previews #480 → abandoned-ground extension #481 → final tour/cabin weather #482. Merge in order only after each current full CI head is green; do not force-push. The extension leaves main's dressed shops alone and covers 51 other sites. Final coverage and native/timing evidence are in `WORLD_QUALITY.md`. Keep the user's original ASCII hand/rod, yo-yo orientation and restored light fishing splashes. Skating remains separate. UI review (pass34) has all five implementation chunks checked in `UI_REVIEW.md`: shared menus #485 → map #486 → minigames #487 → specialist panels #488 → final notes on `codex/ui-review-integration`. Every branch now includes main9fb23c6 (#483/#484); canonical bundles were regenerated. All56 affected current-tree browser checks and four Node files pass. All updated heads require fresh full green CI before merging in order; old green heads were superseded. Preserve the existing world and skating work.

- **Skating follow-up (Codex):** #467 is merged. `codex/skate-mouse-manual`
  tunes mouse-only manual entry/range and verifies real mouse motion gestures
  as well as simple fallback tricks. Controller pressure, raw gesture samples,
  other world work and reserved files are preserved; see `SKATE_IMPLEMENTATION.md`.
- **Half-pipe handling (Codex):** `codex/halfpipe-air-control` levels return-air
  posture between takeoff and catch, and removes the popped return's extra spin
  boost. Bowls and deliberate exits retain their existing behavior. Validation
  and the native half-pipe matrix are in `SKATE_IMPLEMENTATION.md`.
- **Claude:** finished pass 33 (abandoned shopfronts: ghost signs and step dressing on top of Codex's rust, boards and graffiti, `city/abandoned-shop-dressing.js`). Earlier: passes 7 to 13 closed; pass 16's first chunk (road and pavement surfaces, #374) is in. Next: pass 14
  (market streets and the Shotengai's roofs, stalls and frontage), then 15 and the rest of 16. The user cleared Claude to edit facades and lettering. One branch and PR per chunk. Merging after green CI is
  authorised by the user. Another Claude session is working on skate parks, grinding and then ocean waves: check
  open PRs before touching `city/skate*.js`, `city/skatepark*.js` or the sea.
- **Multiplayer (Claude):** branch `multiplayer`, see `MULTIPLAYER_PLAN.md`. Owns `city/net-core.js`, `city/net.js`, `vendor/`; small hooks in `main.js`, `render.js`, `pause.js`, `state.js` (env) and `actions.js` (sleep). Phases 0-3 merged in #509; phases 4-6 (guns, rod hooks, police) on the branch, PR #510.
- Boxing punches: `sfxBoxing` in `city/gym.js`, called first by `sfxGame` (minigame-ui.js) for the boxing game only.
  Files are `audio/ascii-city/punch-1..5.mp3`, from Kenney's Impact Sounds (kenney.nl, CC0), so they can stay in the repo.
- **Rented room (Claude):** merged. New games start in a room of your own (`city/rented-room.js`), with rent by the week and a
  neighbour, Bernie (`city/lodgings.js`, `city/lodgings-ui.js`).
  Under test automation a new game still starts on the old corner; `?spawn=room` asks for the room. `spawn-points.js` now loads last.
- **Shared street (Claude):** in multiplayer, players within 20 cells of each other see the same traffic, people and lights
  (`city/net-street.js`): one of them runs the street and the others' cars and people are moved to match. A traffic car with
  `c.street` and not `c.street.mine` isn't driven locally.
- **Regulars, careers, fencing cars, scores (Claude):** done, on `claude/hopeful-mccarthy-3kwfys`. Four people with fixed spots and
  hours (`city/regulars.js`, panels in `regulars-ui.js`): Dee buys stolen cars (`fence.js`), Priya hands out errands
  (`odd-jobs.js`), Marlow plans heists (`scores.js`), Officer Ruiz can get you off a small charge. Job ranks are in `careers.js`
  (call `careerPaid(id, amount)` when a job pays) and what a taxi passenger wants is in `taxi-fares.js`.
- **How the traffic drives (Claude):** `city/drivers.js`, loaded before `traffic.js`. `stepTraffic` finds what's in a car's way and
  says so with `driveStop` (stopped by there), `driveBehind` (somebody in front, and their speed), `driveSlow` (a corner), `driveRound`
  (already steering past it) or `driveCap` (no faster than); `drivePedals` takes the slowest and gets there smoothly. Don't set
  `c.v` straight from a gap. Each driver comes from `c.id` (`driverOf`). Cars sit up to 0.05 off the middle of their lane, so don't
  test `c.off` against 0. A car out of range (`c.asleep`) keeps its old `c.v`: read `speedOf(o)`.
  Steering is `city/car-steer.js`, before `drivers.js`. A car has a nose angle (`c.psi`) and wheels (`c.steer`), and
  `steerToward` moves it across its lane only by rolling: set `offTarget`, never `c.off`, or it slides sideways. `steerRound`
  rolls the path ahead first, so a car only sets off round something it can clear. Corners follow `TURN_CURVE`. The city
  drives on the left: +`c.off` is toward the kerb, and the turn across the traffic is a right (`turnSide` +1). For the way a
  car points use `carYaw(c)`, not `c.hx`/`c.hy`, which is its lane.
- **Driving physics (Claude):** branch `claude/relaxed-fermat-iwh8e1`, plan in `city/DRIVING_PLAN.md`. Owns
  `city/vehicle-physics.js` and the handling core of `drive()` in `main.js` (from `const H = ...` down to the move).
  Car visuals (PR #588, another Claude) own `vehicle-parts.js`, `city-sprites.js` and the car lines in `city-render.js`;
  the physics doesn't touch them. Shared fields: `c.v`, `c.travelA`, `a` keep their meaning; `c.steerA` is the road
  wheels' real angle; new `c.yawV`, `c.latA`, `c.lonA`, `c.slide` for lean, squeal and marks. Also owns
  `steerCruiser` in traffic.js (cruisers on the tyre model above a crawl), and car-on-car collisions: `carImpulse`,
  `separateCars`, `knockLoose`/`stepLooseCar`/`rejoinLane` in traffic.js, and the suspension (`suspensionStep`,
  `roadBump`, `carSprung`, `carRide`). One-line hooks into the car-visuals files: `vehicleLean` returns `carSprung(m)`
  when a car has it, `drawVehicle` lifts the body by its bounce, and render.js adds `carRide` to the eye and horizon.
  Damage by where it was hit (`carWound`, damage.js; props, steam and sparks in damage-fx.js): `drawMirrors` takes a
  `gone` bitmask (callers pass `m.wounds?.mirrors`), and `drawVehicleBody`'s bumper band goes grey when
  `m.wounds.bumpers` says it's torn off. Airtime: `drawVehicle` wraps its ground frame in `carAirFrame(m, ...)` (unchanged
  unless the car's flying), and render.js's driving eye uses `carEyeZ(me, ...)`. Surfaces: `floorCell` (city-render.js)
  calls `slickFloor` for oil and black ice. Drivetrain and its sound: owns `city/car-audio.js`; audio.js hands the
  engine level for the car you're in to `tickCarAudio` (the old engine oscillator stays for boats and aircraft); the
  dash's km/h line in hud.js shows `gearDash(c)`; Q and Z shift the manual gearbox in main.js's keydown. Camera:
  owns `city/car-camera.js`; main.js's `renderCameraView` wraps the old body (now `renderViewFrom`) to widen the FOV,
  shake and move to the bumper; `chaseCam` reads `carCam` for its lag and swing, and `chasePostBack` for posts and trees behind the car; V at the wheel calls
  `cycleCarView`; `bumperOn` (state.js) lowers the eye in render.js and leaves the bonnet off in hud.js and the roof
  off in rainFx; `carImpulse` and the wall crash call `carCamKick`. View roll: owns `city/view-roll.js` (dom list after render.js); render.js calls `rollView(roll)` in the city after `drawShots` and the `sceneOnly` return, before the dash (it reads `carSprung`, `chaseOn`, `pilot.roll`, `wreckCam`, `calmFx`). Smooth view: owns `city/smooth-view.js` (dom list before render.js); render.js's `smoothAim` snaps `a` to whole cells for the scene only, `smoothSceneDone` puts it back before `drawFishing`, and anything drawn into the grid after that stays still on screen; the grid and post-fx shaders look cells up through `viewCell`, and code 127 (not 255) is a blank cell. Something drawn in pixels over the world must place itself with `smoothRow` (net.js names do), and the crosshair's slope is `aimSlope()`. Walking speed eases through `walkEase` (movement.js). Comfort: pause.js has its own heading, and new camera motion should check `calmFx()`. Mirror: owns `city/car-mirror.js`; hud.js's
  `dash()` calls `carMirror()` first (a masked scene pass into its own buffers, like the cabin-cove windows); the
  `mirror` setting (state.js, pause.js). Rumble: owns `city/car-rumble.js`; controller-core.js gains
  `controllerPlay(weak, strong, ms)` (`controllerRumble`'s cues now go through it); `renderCameraView` calls
  `stepCarRumble`. Tuning and looks: owns `city/car-tuning.js`, `city/car-dyno.js` (the rolling road, pure list after car-tuning.js), `city/car-kits.js` (body kits, drawn; dom list after vehicle-parts.js) and `city/garage-ui.js`. Small hooks: vehicle-physics
  reads `carTune(c)` (grip, wet, brake bias, LSD cap, turbo, engine, gear ratios, spoiler and body-kit downforce and drag, springs,
  tyre heat and wear, winter tyres on ice); city-sprites.js's `drawCarWing` draws `m.look.wing`, and drawVehicleBody calls `drawCarKit` after `drawHangingBumpers` for `m.look.kit`;
  city-sprites.js draws `stripeCol(m, sport)` stripes on any car and tinted glass from `m.look`; vehicle-parts.js's
  `rimFor` and `carGlowAdd` take `m.look.rims` / `m.look.glow` (and a `chrome` rim); crime.js's `applyRespray` takes
  `c.sprayCol`; damage-fx.js's `sprayPrompt` offers the garage to an owned car, and to a stolen street car offers X
  (`registerKey`; main.js calls it before `raceBetKey`, touch.js labels the button 'Register') to put it in your name
  (property.js `registerCar`, `registrable`, `registerFee`; CAR_MODELS and ITEMS gain `car_suv`/`car_pickup`/`car_van`,
  not on the lot, with keys); actions.js opens it; goods-ui.js's
  `panelOpen` / `panelKey` know `garageEl`; save.js keeps `tune` and `look`. net.js / net-core.js send and check `hurt` (damage.js's
  `netWounds` / `netCheckWounds`) beside `look`; stepWounds skips remote cars. Impounds: owns `city/impound.js`. Small hooks:
  main.js calls `stepImpound()` and adds `impoundLost()` to "You lost them."; crime-ui.js's `bustedChoice` calls
  `impoundBusted` / `impoundTow`; actions.js and hud.js hand a clamped car (`c.impound`) to `impoundUse` /
  `impoundPrompt`; property.js's `summonCar` skips clamped cars; save.js keeps `impound`; vehicle-parts.js's
  `drawWheels` calls `drawWheelClamp`. map-directory.js lists race meets (`raceSpots`), speed cameras (`speedCams`) and an
  impounded car's status. Street races: owns `city/street-races.js` and
  `city/race-ui.js`. Hooks: main.js's `drive()` calls `raceHold` after `vehicleStep` and the loop calls `stepRace`;
  traffic.js leaves `c.racer` cars alone (not lane traffic, not rejoined, not entered); actions.js joins with E;
  hud.js's prompt, minimap (`raceMapMarks`) and HUD (`drawRaceHud`); city-sprites.js calls `drawRaceMarks`; save.js
  keeps `races`; props.js lays the Docks container yard out with no containers (`driftPadBlock`, `driftYardAt`), so
  that yard's skate loading dock (skate-street-spots.js, unchanged) now sits 3 units further in. Races against
  other players: owns `city/net-race.js`; net.js adds `raceAsk` / `raceGo` / `raceDone` / `raceOut` to NET_TYPES
  and hands them to `netRaceMessage`; actions.js tries `netRaceUse` before `raceJoin`. Horns: owns `city/car-horn.js`; main.js calls
  `stepCarHorns`, audio.js `tickHorns`, and main.js's car-on-car hit `hornBumped`; net.js / net-core.js carry `horn` with the car,
  and `sk` (sliding 1, a burnout 2), which their stand-in turns into smoke (damage-fx.js) and rubber (`leaveTireMarks`). Ghost replays: owns
  `city/ghosts.js` and `city/ghost-ui.js` (their own localStorage key, `ascii-city-ghosts`, not the save). Hooks: the
  main loop calls `stepGhosts` after `stepRace`; courier.js's `finishCourier` and street-races.js's `raceFinish` call
  `ghostDone`; render.js calls `drawGhosts` after `drawPeers`; `settings.ghosts` (state.js) with a pause-menu toggle.
  Other players' ghosts: `netGhostAsk` / `netGhostMessage` at the end of net-race.js; net.js has `ghostAsk` and
  `ghost` in NET_TYPES and calls `netGhostMessage` after `netRaceMessage`.
  Speed cameras: owns `city/speed-cameras.js` and `city/speed-camera-ui.js`. Hooks: the main loop calls
  `stepSpeedCams` after `stepGhosts`; city-sprites.js calls `drawSpeedCams`; hud.js calls `drawSpeedCamFlash` before
  the HUD text; save.js keeps `speedCams`. A car inside a solid can always drive out: main.js's wall check uses
  `carClearScale` (traffic.js) when the car starts the step overlapping something. Tow truck job: owns
  `city/tow-job.js` and `city/tow-ui.js`. Hooks: the main loop calls `stepTowJob` after `stepSpeedCams`; actions.js
  `towUse` on E in a car, `towDoorUse` on foot (last, just before a shop door, so a car or a person at the garage
  comes first) and `towEnd` in `leaveCar`; hud.js's prompts (`towPromptText`, and `towDoorPrompt` just before the
  shop-door prompt) and minimap T;
  map-directory.js's `navigationTargets` (`towTarget`); traffic.js's `carContact` ignores a truck and what it tows,
  and the parked-car clean-up skips `towCall` / `towed` cars; city-sprites.js's `drawVehicle` calls `drawTowRig`
  for `towTruck` cars and `hazardsOn` lights a broken-down `towCall` car. Stunt jumps: owns `city/stunt-jumps.js` and
  `city/stunt-ui.js`. Hooks: vehicle-physics.js's `carGroundSample` takes `stuntRampHeight` too; the main loop scales
  its `dt` by `stuntTimeScale()` (dynamic resolution still gets the real one) and calls `stepStuntJumps` before
  `stepSpeedCams`; render.js calls `drawAirShadows` after `drawPuddles`; city-sprites.js calls `drawStuntRamps`;
  hud.js calls `drawStuntSlow`; `settings.stuntSlow` with a pause-menu toggle; save.js keeps `stunts`.
  Street races also add `racing` to crime.js's `CRIMES` and `CALL_RESPONSE`, and its line to notoriety.js's `NEWS`.
  Recorded crashes, doors, engine starts and horns: owns `city/car-shots.js` (after car-samples.js). A crash is heard through
  `carCrashSound(c, impact, 'car' | 'wall' | 'body', nx, ny)` (main.js, traffic.js, net.js); getting in and out is noticed each frame
  by `tickCarShots` (audio.js), so new ways into a car need no hook.
  Recorded road, wind, turbo, trains, aeroplanes, race countdown and auto shop: owns `city/travel-sounds.js` (after car-shots.js).
  A sound that goes on is `soundLoop(key, name, gain, now, opts)`, said every tick; it returns false until its recording is in, and
  one nobody spoke for fades out by itself (`tickSoundLoops`, the end of audioTick).
  Recorded engines and tyres: owns `city/car-samples.js` (before car-audio.js), used by car-audio.js and traffic-audio.js; the
  files are bought, so they live in file storage and must never be committed (`audio/ascii-city/vehicles/README.txt`).
  Traffic heard: owns `city/traffic-audio.js`. Hook: audio.js's `audioTick` calls `tickTrafficAudio` after `tickCarAudio`.
  People diving out of a car's way: owns `city/ped-dodge.js` (pure list, after people.js). Hook: traffic.js's
  `stepTraffic` calls `stepPedDodge` before `stepPeople`; a dive is a `p.down` with `dive: true`.
  Traffic on ice and oil: owns `city/traffic-slips.js` (pure list, after traffic.js); `stepTraffic` calls `stepTrafficSlips`.
  Race betting: owns `city/race-bets.js` (pure list, after street-races.js). Hooks: street-races.js's `raceJoin`
  (`raceBetPlace`), `raceEnd`, `stepDrift`, `raceDriftVs` and `stepRace` (`raceBetSettle`), `racePromptText`
  (`raceBetPrompt`); race-ui.js's result box (`raceBetLine`); net-race.js's ask carries `bet`; main.js KeyX in a car
  (`raceBetKey`); touch.js's drive buttons get Bet when the prompt offers X.
  Through the windscreen: owns `city/car-eject.js` (dom list, after actions.js). Hooks: main.js's `drive` calls
  `carEjectNote` in the car-hit and wall branches and `carEjectNow` at its end; the walk branch runs `carEjectStep`
  while `body.down`; moves.js's `eyeLift` takes off `carEjectEyeDrop()` and `stepBody` clears `body.down`.
- **Lifts (Claude):** plan in `city/WEIRD_PLAN.md`. Owns `city/lift.js` (pure list) and `city/lift-render.js` (dom list, after
  the lobbies' own files: it wraps each `liftWall`). Hooks: actions.js's `interact` calls `callLift`, `liftUse` and
  `enterLift`, `leaveRoom` hands the car to `exitLift`, and `roofFromLobby` is the way onto any roof; main.js's `move`
  calls `liftWalkIn` / `liftWalkOut` and the loop `stepLift`; hud.js's prompts; crime.js's `notePoliceRoofEntry` takes
  `chased`; net-core.js's `netRoomKey`. A new lobby gets a lift by going in `LIFT_KINDS`. In tests, ride one with
  `test/browser/helpers/ride-lift.cjs`: E no longer goes straight to the roof. The floors between: owns `city/landings.js`
  (pure list) and `city/landings-render.js` (rooms `landing_<lobby>`, and the lift's buttons). A landing has
  `room.floorNo`, which `placeKey` and `netRoomKey` add to the building's; goods-ui.js's `panelOpen` / `panelKey` know `liftEl`.
- **Owning a business (Claude):** owns `city/business.js` (pure, after ties.js) and `city/business-ui.js`: a cafe (any one) or the
  garage Dee works out of. Two staff, prices, two improvements each, a name over the door, takings by the day into a safe, and
  trouble one at a time. A day never loses money. Names go through `signWord` (bad-sleep.js) from `bizSigns`, which
  render-workers.js sends to the drawing threads: use `signWord(sh)` for anything drawn, `sh.word` for what a shop is.
  `wordPanel` (regulars-ui.js) draws the page for both the regulars and the books.
- **The regulars and each other (Claude):** owns `city/ties.js` (pure, after scores.js): three questions with answers that stick
  (`ties.at`, saved with the regulars). Ask `tieAway(id)` before drawing or pinning somebody, `tieCold(id)` before they do you a
  favour, `scoreCut()` for Marlow's share. A choice is a line in `tieChoices`; what the others say after is in `TIE_NOTICES`.
- **Marlow's jobs together (Claude):** owns `city/net-scores.js` (dom list, after net-lift.js); messages `scoreAsk`, `scoreMe`,
  `scoreNow`, `scoreEv`; protocol 15. `scores.js` holds the rules for one or several: `scoreReferee` decides (guard, noise, clock,
  what comes loose), `scoreEvent` is what you see of it. In a crew only the host (`heist.crew.host`) runs the referee; each player's
  bag belongs to their own game. `heist.mine` is false on somebody else's job. A new spot or rule goes in scores.js and works for both.
- **Cars left outside:** stepTraffic's left-behind sweep measures from the shop's door while you're indoors, not from `px, py`
  (the room's own coordinates). Anything else in traffic.js that asks how far off you are needs the same.
- **Shared lifts (Claude):** owns `city/net-lift.js` (dom list, after net-teleport.js). A lobby's car comes from `lobbyLift`, which in
  multiplayer hands out the building's; anything that sends a car somewhere calls `liftPress`, not `liftSend`. Hooks: net.js's
  `lift` message, `drawPeers` / `netOverlay` (`liftAcross`: somebody the other side of the open doors), join and leave
  (`netLiftReset`); net-core.js's `netRoomKey` (`lift:<car.key>`); lift-render.js's `stepLift`.
- **Wrongness (Claude):** plan in `city/WEIRD_PLAN.md`. Owns `city/wrong.js` (pure list, after notoriety.js) and
  `city/wrong-ui.js` (dom list). Anything odd asks `wrongMay(kind)` first and calls `wrongSpend(kind)` once it's happened.
  Hooks: talk.js's `talkLine` / `roomTalkLine`, `enterBackrooms`, goods-ui.js's `shopBuy` and the newspaper, save.js's
  `wrong`, main.js's loop (`stepWrong`), city-sprites.js (`drawWrong`), dev.js's Other tab (`wrongDev`).
- **Continuance, the revival policy (Claude):** owns `city/policy.js` (pure list, after wrong.js) and `city/policy-ui.js` (dom
  list, after the hospital's files: it wraps `ROOM_DEFS.hospital.props`). Your look at the moment is `playerLook()`, not
  `playerAppearance`: read the first, write only the second. Hooks: `passOut`, `hospitalised(charge)`, `eyeLift`, talk.js,
  the newspaper, `panelOpen` / `panelKey`, interactions.js (`policy-kiosk`), `sfxStep(.., late)`, save.js's `policy`, dev.js.
- **The backrooms shop (Claude):** owns `city/backroom-shop.js` (pure list, after policy.js; adds its own `ITEMS`) and
  `city/backroom-shop-ui.js` (dom list; sets `ROOM_DEFS.backrooms.keeper` and `.props`). Test for either umbrella with
  `isUmbrella(it)`. An item's `label` is what a shop's list calls it. Hooks: goods.js's `buy` (kind `day`) and `useHeld`,
  goods-ui.js's `openShop` / `shopBuy` / `panelKey`, `enterBackrooms` (`lostSort`), audio.js and car-radio.js (`quietNow`),
  audio-mix.js (`backshop`), pee.js, save.js's `seized`, main.js's loop (`stepBackshop`), dev.js's Places.
- **The lifts' doorway (Claude):** owns `city/lift-view.js` (dom list, after landings-render.js). The car's room is the lobby's
  (or the landing's) metre for metre, shifted, so walking over the sill (`liftThrough`, first thing in `move`) changes nothing
  on the screen; `a` and `pitch` are yours throughout. What's outside the open doors is the real place, drawn again into
  buffers of its own (`liftViewDone`), so whatever you add to a lobby or a roof shows from the car without doing anything. On the
  roof the lift is `liftHut`, by the middle of the building: solid (`roofFree`), and the only way back down in it. Light
  and view distance for a place are `viewLight()` in state.js, split out of `env`.
- **Bad sleep (Claude):** owns `city/bad-sleep.js` (pure list) and `city/bad-sleep-ui.js` (dom list). `dream` is set while
  you're in one: `saveGame` refuses, main.js runs `stepDream` instead of the world's steps, and `interact`, `promptText`,
  `leaveRoom` and `passOut` go to it first. A new way to act on the world with a key belongs behind `dreamKey`, and a new
  thing that moves in the street should draw nothing while `dream` is set. Shop signs are drawn with `signWord(sh)`, not
  `sh.word`. Hooks: `stepSleep`, figures.js, `drawVehicle`, `elTrains`, audio.js (`dreamMix`), save.js's `badSleep`, dev.js.
- **What's in the backrooms (Claude):** owns `city/backrooms-peek.js` (pure list: when and where the one looking at you is, and
  when it's gone; `room.peek` is its state for this visit) and `city/backrooms-places.js` (dom list, after the shop and the
  street, whose `ROOM_DEFS.backrooms.props` it wraps: the showroom, the dummies, the chairs, and drawing all of it). Hooks:
  main.js's loop (`stepPlaces`), `backroomsWall` (`placesWall`) and its ceiling, hud.js and `interact` (`placePrompt` / `placeUse`),
  audio.js (`peekHushed`), dev.js. Anything new you put in the maze mustn't block a way through: its browser test walks it all.
- **The street in the backrooms (Claude):** owns `city/backrooms-street.js` (dom list). `room.street` is set for a visit that
  has it, with `room.grid` ten rows longer than `BACKROOMS`. Hooks: `enterBackrooms`, `backroomsWall`, `interact`, dev.js.
- **The extra floor (Claude):** owns `city/extra-floor.js` (pure list, after policy.js) and `city/extra-floor-ui.js` (dom
  list). `car.extra` is the half floor a lift can stop at; `room.extra` marks the flat, which is a copy in
  `room.guestHome` (or a hotel room). E in there goes to `extraUse` before anything else in `interact`: something new
  that's used some other way has to check `room.extra` itself. `home.odd` (saved) lists what's turned up at home since;
  `extraProps` draws it, never solid. Hooks: lift.js, lift-render.js, landings-render.js, `enterRoom`, `leaveRoom`,
  `refreshFurnishedRoom`, `homeSpot`, `placeKey`, `netRoomKey`, `netHomeCell`, `netTeleportRoomData`, save.js, dev.js.
- Drawing costs: owns `city/warm-up.js` (last in the manifest: town lists that were built the first time they came into
  view are built at load; add yours there). core.js's `mod` skips the `%` round whole numbers and must stay the same as
  it to the last bit (steering and crash ties hang on it); `drawBox` works out a plain box's sides once a column, so a
  change to `rayBox` goes in both. `test/city-fast-paths.test.cjs` holds both to the plain versions.
- **Shop doors (Claude):** owns `city/shop-doors.js`. `makeRoom` gives any room with a pair of 'D' cells in its front or back
  wall glazed doors (`r.shopDoors`), and `roomWall` shows the street through them (`shopDoorGlass`). A room with an entrance
  of its own sets `def.doorWall`, or goes in `SHOP_DOOR_OWN`; the frame's colour is in `SHOP_DOOR_LOOK`. The models still
  needing work are listed at the end of `city/3D-MODELS-TODO.md`: tick one there when you take it.
- **Painted room walls (Claude):** `solidCell(i, base, level)` and `brickCell(...)` in `city/rooms.js` paint one solid cell and
  brickwork. Use them, with `coveGroove` for joints, in place of typed characters; `test/browser/city-solid-rooms.browser.test.cjs`
  holds the reworked rooms to 3% typed cells.
- **Aircraft, van, el stairs:** wings and fins are `craftPlate` (`aircraft-render.js`), anything with turning blades uses `bladeShade`, and what's behind a helicopter's glass is `HELI_INSIDE` / `HELI_PILOT`. A van's panels and doors are `vanShade` (`vehicle-parts.js`), painted on its body and its load space alike.
- **Things beside the road:** a street's walls start 1 cell out from its middle, so posts go at the kerb (0.75, `SPEEDCAM.side`) or use `raceGateHalf`. Dropped and held items are flat pictures on purpose; leave them.
- **Shop lamps:** hanging lamps in shops and restaurants come in eight styles (`SHOP_LAMPS` in `city/interior-ceiling-lamps.js`).
  A new room with a hanging-lamp ceiling gets a line in `SHOP_LAMP_ROOMS`, or it hangs plain green ones. Homes keep `HOME_PENDANT`.
- **Fish:** each kind's shape is a line in `FISH_FORMS` (`city/fish-forms.js`), or a picture in `ISLAND_FISH_ART` for the strange
  ones. A new fish needs one of the two, and a build in `LINE_FISH_BUILD` if it isn't fish-shaped.
- **Cooked meals:** each recipe needs an entry in `MEALS` (`city/held-meals.js`): `food` and the `dish` it sits on.
- **Car keys:** a new car model needs an entry in `CAR_KEYS` (`city/held-small-items.js`): fob, colours, the car's outline.
- **B in a car:** `radio-wheel.js`. A tap acts when the key comes up (`radioWheelRelease`), a hold opens the station wheel, and
  while it's open `turnBy`, the scroll wheel and LB/RB belong to it.
- **Barber, lighthouse ground floor, tower lobby:** fittings and walls are in `bare-rooms.js`, added on top of their `ROOM_DEFS`.
- **Dim rooms:** `fill` on a `ROOM_DEFS` entry is how bright the room stays away from its lamps (`room-light.js`; 0.38 if it has none).
- **Views through windows and faces up close:** `homeCityView` (`rooms.js`) finds the buildings; `viewGround` and `viewSky`
  (`window-view.js`) paint the rest. The sky's colour and clouds are `skyFill` (`city-render.js`), shared with outdoors. An
  animal or plant look with `fine = true` is cast finer up close, like people.
- **Street hits (parked emergency vehicles, cars against you on foot, police and solid things):**
  `city/station-bays.js` (pure, after traffic.js) puts the vehicle outside a station among `cars` (`c.bay`, `b.real`)
  while something on wheels is near; test `!b.out || bayReady(b)` for "it's at home" and call `bayTake(b)` before
  sending it anywhere. `city/car-hits-you.js` (dom) runs after `stepTraffic` in main.js. `parkedCarAt` now covers every
  car. Police movement goes through `streetOpen` / `cruiserSpotClear` (traffic.js) and `footStep` (crime.js): add new
  street obstacles to `streetOpen` as well as to main.js `free`. `carLightsGather` (vehicle-parts.js) runs in render.js
  before `gridCity`, so car light pools are never a frame behind. No screen shake: `BLASTS[].inside` is the only cause.
- **Being noticed:** `city/police-sight.js` (pure): each of the police has `spot`, 0 to 1, how sure they are it's you. Ask `c.spot >= 1`, not
  `lineOfSight`, for "this one has you"; put anyone new who can look at you through `notice()` and they get an arrow. `forgetYou()` clears it.
- **Police chases:** `stepPursuitCar` (traffic.js) keeps its look down the line to you in `c.direct`, taken again ten times a
  second when far off, and only one cruiser a frame works out a new route (`routedT`). One wedged against a wall (`wedged`) reverses.
- **Car fires:** `tickFireSounds` (audio.js) plays `car-fire.wav`; `soundLoop` takes a `buf` for a recording in the repository.
- **First looks:** anything worked out the first time it's seen needs a limit per frame. `paintMask(..., true)` stops after
  `PAINT_MASK_MS` and carries on next frame; `figWarmUp` (figures.js) runs the figure code before the first frame, as it's
  about ten times slower until the browser has compiled it.
- **The one-off car:** `city/rare-car.js` (pure): one of twelve a real UTC day (`rareOf(rareNow())`), in the traffic as a car
  with `c.look.rare` (what it is, saved and sent with any look) and `c.rareDay` (this day's, still to be had). `rareTaken`
  when it's sold or registered. Paint is `RARE_COATS`, what's on the roof `drawRareParts` (`rare-car-draw.js`); `drawVehicleBody`
  asks `rareCoat` for each cell in place of the body colour. Adding one: a line in `RARE`, a coat, its parts. Dev menu has them all.
- **`c.dmg` runs 0 to `DMG_FIRE` (100)**, not 0 to 1.
- **Reserved, don't edit without agreement:** `city/bathroom-quality.js`, DINER,
  `city/world-bootstrap.js`. (Facades and lettering: released to Claude by the user, 2 November.)

## Working rules

- One branch and PR per chunk, from current `origin/main`. `main` itself is
  checked out in another worktree.
- Native geometry and interaction checks, plus isolated mutations that make them
  fail. Review close, wide, oblique and night views. Time serial ABAB against
  exact main at 177x66 (viewport width 1170); record it as local observations,
  not an FPS guarantee.
- Preserve both agents' `WORLD_QUALITY.md` notes and manifest entries. Rebuild
  with `node tools/build-city.cjs`, never hand-merge `ascii-city.bundle.js`.
