# Driving mechanics plan

Ideas for making the car drive like a car, in the order they should be built. Most of tiers 2 to 5 depend on tier 1:
a model with real tyre forces and a velocity vector. Bolting drift scoring or tuning onto the old kinematic model would
mean redoing it.

Status:
- #1 and #2 done for the player's car (`city/vehicle-physics.js`, PR #589).
  - Drift catch (after play-testing: drifts spun out too easily): the stability control is off while the handbrake
    is held and fades back in over 0.8 s, which was exactly when the tail went. Now the aids also hold the slide
    under a per-car angle (about 43° saloon, 53° sports, 37° van), acting on where the slide is heading 0.3 s out, from
    the moment the handbrake comes off, and partly while it's held above 43 km/h. A long pull at a crawl is still a
    handbrake turn. Scales with the Driving aids slider; at 0 the cars spin as before.
  - Drift hold and catching it yourself (after play-testing: with the aids on, a drift you were steering through a
    turn got pulled straight; with them off the car spun far too easily). With the aids on the stability control
    goes by the stick, not by where the front wheels point (its own counter-steer had read as you asking to go
    straight and killed the rotation). It still helps a car that's pushing wide round and still keeps the tail in
    on the power. Once a drift's been started on the handbrake above 36 km/h, steering into the turn holds the slide
    at an angle set by how much lock and throttle you give it: about 25° in the saloon at full lock and full throttle
    (38° sports car, 22° van). The car goes round far tighter than on the grip: 170° in 3 s from 72 km/h, against
    105°. Half lock, a shallower slide; let go of the wheel or lift off and it straightens up in under a second;
    opposite lock ends it. Aids on or off: counter-steering a slide now turns the wheels as far as the slide needs,
    the usual lock past the way the front's going. The speed-shrunk lock had capped opposite lock at about 7° at
    72 km/h, so you couldn't catch a 30° slide with the keys. A slide also grows less suddenly (`slideDamp`), so
    there's time to catch it. Off, the saloon recovers from a short handbrake flick; a sports car left alone still
    spins.
  - Coming out of a drift (play-testing: it snapped straight and then flicked the other way). In a drift the
    stability control lets the car rotate the way it's already rotating, whichever way the wheel is turned, and no
    longer helps the car round toward the stick: counter-steer had read as asking for a turn the other way, and it
    swung the car at up to 70°/s. The drift hold now covers counter-steer and letting go too. With the wheel
    straight, the slide comes down gently. With opposite lock it comes down faster the more lock you give, damped
    the same throughout, so it settles straight instead of swinging through. A short tap of opposite lock trims the
    angle over about a second; holding full lock ends it in about half a second.
  - Driving aids are off by default (Driving aids slider, pause menu). A saved setting still at the old default,
    full, moves to off once.
  - The bare car retuned for aids off (play-testing: a hard turn at 72-90 km/h, then letting go of the wheel, spun
    nearly every car). Two causes:
    - Lifting off mid-corner threw too much weight forward and the tail snapped round. Weight transfer is halved
      (`DRIVE.transfer` 0.6 to 0.3).
    - Nothing steered into a slide unless you did. Now, aids or not, the front wheels trail round toward the way the
      front's going when the tail steps out (`DRIVE.castor`), unless you hold them into the turn or the handbrake's
      on.
    Results:
    - That turn now slides under 30° and straightens up in every car.
    - A handbrake flick let go of catches itself.
    - The sports car held at full lock on full throttle still spins.
    - Holding a drift with the aids off now takes the rear-drive cars and the throttle; the front-drive saloon's
      handbrake slide dies in under a second.
    - The handbrake bit a little less with less weight transfer, so the locked rear wheels keep less sideways grip
      (`handbrakeGrip` 0.2 to 0.12): an 0.8 s pull at 65 km/h still turns the saloon round.
    - Through a fast bend the sports car is now held at the front, so a rear wing shows mostly as a tail that stays
      in (40% less slide) and about 1.5% more cornering.
- #3 in part: cruisers in close pursuit and rejoining traffic drive on the tyre model above a crawl (`steerCruiser`,
  traffic.js), with an AI driver that steers for its heading and brakes for route corners. At a crawl they still
  manoeuvre the old way, so they can stop on a spot, merge into a lane slot and box you in. Lane traffic and emergency
  vehicles on a call still follow their lanes; they move onto the model when a knock puts them out of lane (#4), or
  when they lose it on ice, oil or a wet road (`traffic-slips.js`). Decided against putting them on the model all the
  time: they already dive, squat and lean on estimated springs (`vehicleLean`), the moments where the physics shows
  (a knock, a slide, a chase) already hand them over to it, and the lane driver's queueing at lights, merging, pulling
  over for sirens, the taxis' and the gas stations' business all rest on exact lane positions. Rewriting that for cars
  that look the same nearly all the time isn't worth the breakage.
- #4 done for car-on-car hits: `carImpulse` (vehicle-physics.js) swaps momentum at the point the bodies touch, with
  per-kind mass, a yaw inertia from the footprint, restitution 0.2 and panel friction, so an off-centre hit spins the
  car and a van shoves a hatch harder than the other way round. A car standing still doesn't move for a nudge under
  0.35 (13 km/h): its brakes hold it. A traffic car knocked harder than 0.15 comes loose (`knockLoose`, traffic.js):
  it rolls and spins on the tyre model with its brakes on, knocks into others, and once stopped waits 3 s and rejoins
  the lane that runs its way. You're pushed out of any car you overlap before each step (`separateCars`), and moving
  away from a car you're already touching isn't a hit, so you can't be stuck inside one. Cruiser contacts (PIT
  included) go through the same impulse; a cruiser that has hit you then sits on your bumper instead of shoving you
  along. Walls: still the grid-axis bounce for where the car goes, with its own spin off the corner that caught
  (`wallSpin`, below).
- #7 in part: the suspension (`suspensionStep`, vehicle-physics.js). Heave, pitch and roll on damped springs per kind
  (van soft and rolly at 1.2 Hz, sports car stiff at 2.2 Hz), driven by the real braking, pulling-away and cornering
  forces and by the street under each wheel (`roadBump`): pavements up a 12 cm kerb, repair-patch lips, trenches,
  manhole lids, slab joints. Braking hard dips the nose about 2°, a hard corner leans a saloon 2°, a van 3°, the sports
  car 1°; mounting a kerb lifts the nose and compresses the springs. The body drawn (`vehicleLean`, vehicle-parts.js)
  uses it for any car on the tyre model; lane traffic keeps the estimate. The driving-seat view bobs and pitches with
  it (`carRide`, render.js: a row or two of horizon); the chase camera only feels the bounce. Bumps cost grip (`BUMP`):
  an axle whose wheels jump up or drop a kerb's height goes light, 60% of its grip gone for a moment and back over
  about a tenth of a second (each wheel as it goes over), so clipping a kerb at the limit of a corner washes the nose
  out, then kicks the tail; a patch's lip costs a few percent, nothing you'd feel. Every car on the tyre model has it.
  Roll in the view: done (`city/view-roll.js`). The renderer has one horizon row per column, so the drawn scene is
  sheared instead: each column slides up or down by its distance from the middle, after the scene and before the
  dash, your hands and the HUD. From the driving seat or the bumper it follows the body's roll at 1.5 times (a hard
  corner tilts the picture about 3°, 2 to 3 rows at the screen's edges); flying, the chase camera takes 40% of the
  bank (up to 0.3 rad). The car's chase cam stays level, and calm effects turn it off. Not done: the kerb as real
  geometry (the drawn street is flat).
- You can get out of the car at any speed. Moving, it rolls on empty (a loose car with nobody at the controls: no
  brakes, only engine braking, air and tyre drag), about 40 m from 83 km/h, till it stops, hits a wall or another car,
  or knocks down whoever's in the way. You step out beside or behind it, never in front. Loose cars of any kind now
  knock down pedestrians in their path.
- Crash damage softened by about a quarter (after play-testing: cars broke too soon). `crashDamage` is 16 per unit of
  impact speed over 0.6 (was 22), so a flat-out wall hit is 26 rather than 35 and a car takes four or so big hits to
  catch fire; cruiser knocks are scaled the same.
- Softened again: `crashDamage` is 13 per unit over 0.6, so a flat-out wall hit is 21 and five or so big hits burn a
  car. Police roadblocks were brick walls: `callUnits` was putting the parked roadblock cruisers on the chase, and a
  car in pursuit can't be knocked loose. They stay parked now, and ramming one shoves it aside. Pushing: throttle
  against a parked car from a standstill and it slides along ahead of you on its locked tyres (`shoving` in
  `carImpulse`: no bounce and no nudge rule; `shovedT` and `SHOVE_DRAG` in `stepLooseCar`), sideways too, with no damage.
  A car put down inside something solid can always drive out: moves that don't go deeper are let through (`carClearScale`).
- Spinning off walls. A wall hit now puts its own spin on the car from where it landed (`wallSpin`, vehicle-physics.js:
  the rigid-body impulse at the corner furthest in, two level corners sharing it, so square on there's none). A corner
  catching at a glancing angle swings the car round along the wall; nearly square on it squares the car up to it. And
  a turn that swings the tail into the wall no longer stops the car dead: the turn's stopped there, the spin comes
  back off the wall a little, and the car carries on where it was going. At 45 degrees and 90 km/h you now keep
  0.72 u/s (26 km/h) along the wall where you kept 0.31, swung round about 40 degrees.
- #5 done: damage by where you were hit (`carWound` in damage.js, fed by `carImpulse` for every car-on-car knock and
  by the wall code; damage-fx.js for what you see). 10 damage to the front, all told, holes the radiator: steam out of
  the grille and 88% of the power. A knock of 7 on either end leaves that bumper hanging, dragging sparks (and a scrape
  in the driving seat) till another knock or 300 m tears it off into the road; the car drawn then shows the bare
  crossmember. A hit near a wheel bends it toward that side (0.004 rad a knock, at most 0.011: about 5°/s of pull at
  72 km/h) and from 4 knocks its hubcap off, rolling away down the street and falling flat. Anything along a side
  above 18 km/h snaps that mirror off. You're told what went. Saved with an owned car; the respray puts it right.
  A hanging bumper's drawn hanging (come away at one corner, that end down on the road, `drawHangingBumpers` in
  vehicle-parts.js) and a wheel that's lost its hubcap shows the bare hub and its nuts. Other players see it all on
  your car, driving or parked (`netWounds` / `netCheckWounds` in damage.js: the mirrors, bumpers hanging or gone,
  bare hubs, a holed radiator's steam, the tyres flat to a twentieth; a dragging bumper sparks for them too). Their
  game leaves it as you sent it: no leaks or tearing off by their clock.
  Through the windscreen (`city/car-eject.js`): nose first into a wall or another car at 76 km/h or more (an impact
  of 2.1, the hit within about 30° of dead ahead) and you go out over the bonnet: the car stops where it hit, you fly
  on at three quarters of the speed and a couple of metres up, land hard (30 health, up to 85 the faster it was),
  skid along the road, lie there flat for a moment with the view at the tarmac, and get up. If that's the last of
  you, it's the hospital. A police car on duty keeps its driver belted in, and so does an ambulance on a call.
- #6 done: tyres with state (the tyre section of vehicle-physics.js). Each of the four has heat, wear and how flat it
  is. They sit at full grip just driving; sliding past 30% of the tyre's peak slip heats them (about 7 s of continuous
  drifting to cook them, 82% grip at worst) and wears them (7 minutes of donuts to bald, 85% grip); they cool in a
  minute or so. A gunshot low on a wheel (`tyreShot`, gun.js) flattens it in half a second; a cop's bullet hitting
  your car has an 8% chance of taking a tyre. Roadblocks lay a spike strip in front of one gap (both at five stars,
  `stepSpikes`, crime.js): each wheel that crosses it goes down over 1.2 s. On the rim: 55% grip on that axle, rolling
  drag (a saloon's top speed 83 to 67 km/h on one), a pull toward it (about 7°/s at the front at 72 km/h), that corner
  dropped 10 cm on the springs, sparks off the rim and a slap from the driving seat. Lane traffic just limps
  (`laneTyreCap`). The dash shows FLAT TYRE, TYRES WORN or TYRES HOT. Saved with an owned car; the respray fits new
  ones. A flat's drawn with the rim sat down 30% of the radius into the tyre (`TYRE_SQUASH`, vehicle-parts.js). Not
  done: the strip retracted for a cruiser, temperatures by side in
  a long corner, other players seeing it.
- #8 in part: airtime (`carVertical`, vehicle-physics.js). Every car on the tyre model has a height and a vertical
  speed. It rides the ground's rise and fall, and where the ground falls away faster than gravity can pull it after
  (v^2 x curvature > g), it flies: the road bridges' 8° ramps meet the deck in a sharp crest, so flat out (83 km/h)
  you leave the road for about 0.5 s and 11 m, 27 cm up, and 0.7 s and 20 m on the boost; the same going over the far
  crest down onto the ramp. Hill brows off-road do it too. In the air the tyres do nothing (no steering, throttle or
  brakes, still turning as it was) and the car is drawn at its height with its nose along its path (`carAirFrame` in
  drawVehicle); the driving seat's eye goes up with it. Landing kicks the springs; past 3.5 m/s (a 60 cm drop) it
  dents the car (40 a unit past that). You're told "Airborne 0.5 s, 12 m". The far side of a dip only presses the
  springs. Not done: the skate park's kickers (they're solids among the ledges and rails, and the park isn't laid out
  for cars), garage ramps (no drivable garages exist). Hidden stunt jumps: done (`stunt-jumps.js`, `stunt-ui.js`):
  twelve wooden kicker ramps (6 m long, 1.5 m lip, a yellow and black band along it), on no map. Nine sit in a lot
  beside a street facing across it, with 50 m of clear run-up and clear ground past the street's far side; three are
  out on open ground past the edge of town. The ramp is part of the ground for every car on the tyre model
  (`carGroundSample`), so the flight is the same airtime physics as a bridge's crest. Off the lip fast enough to make
  it, time slows to 0.3 for about two seconds, with bars top and bottom (not with other players on; off in the pause
  menu: Slow motion off a stunt jump). Down 4 m past the street's far side (22 m out on open ground), on its wheels
  and within 60° of the way it took off: it counts once, $100, and $2000 more for the set; short or sideways, you're
  told by how much. The ones done are in the save. A shadow under a flying car: done (`drawAirShadows`): the ground
  under it darkened in the car's shape, fainter and wider the higher it is, drawn before the sprites so the car's over it.
- #9 done: surfaces (`wheelSurface` / `carSurface`, vehicle-physics.js). Each wheel finds its own ground, using the
  footstep sound's map of it (`surfaceAt`, audio-mix.js): grass (62% grip, down to 47% in the wet, rolling drag),
  gravel (72%), sand (55%, the most drag), a pier's boards, a bridge's steel deck (85% wet). An axle's grip is its two
  wheels'; the brakes are held to it too. Off the road a saloon takes 2.8 s (gravel), 4.1 s (grass) and 5.8 s (sand)
  to 60 km/h against 1.8 s, and tops out at 84 to 97 km/h. In the wet the painted centre lines and zebra bars drop to
  72%, and a puddle above 54 km/h lifts the tyre off (25% grip by 90 km/h, AQUAPLANING on the dash) and throws the
  spray it already did. On a frosty day (snow out or lying) about a third of the road under the el, where the snow
  never settles so it looks clear, is black ice in 2 m patches (25%), and the same on the bridge decks; drawn as a
  glassy teal sheen with glints, ICE on the dash. A car past `DMG_SMOKE` leaks oil from under its engine: drops
  scattered behind it on the move, a pool spreading to 1.4 m where it stands, fading over two minutes (faster in the
  rain), drawn as a dark stain with a faint film on it in the wet, 42% grip, OIL on the dash. One side on ice or oil
  and the other gripping, braking slews the car toward the gripping side. Gravel and sand throw dust when it's dry,
  grass throws turf. Tram rails: there are no trams in the city, so nothing to do. Gravel at the cabin cove: the
  islands can't be driven to. Other players: the black ice is the same for everyone (fixed spots, and the weather
  comes from whoever keeps the clock), and a smoking car of theirs leaks oil on your road like any other (its damage
  goes out with it; the drops land where they land in each game). The traffic on the slick (`traffic-slips.js`): a
  lane car on black ice or oil above 29 km/h, turning or braking, loses the back end 45% of the time it looks (every
  0.25 s), straight on and steady 4%: it comes off its lane with a twitch the way it was turning and slides on the
  tyre model, then rejoins once stopped. Only within 140 m of you. On a frosty day under the el, about three cars in a
  minute and a half. In the rain and on snow, no slick needed: a lane car going 32 km/h or more that stops hard
  (locking up and sliding on instead) or swings round a corner may lose it, the wetter the likelier, about one car in
  two minutes near you in a downpour, none in a drizzle. Lane traffic still never leaves the road, so grass and sand
  don't apply to it. Tyre noise by surface: done (`carRollMix`, car-audio.js): a low hum on the road,
  a buzz on a bridge's steel deck, a drum on boards, a crackling crunch on gravel, a swish on grass, a hiss on sand,
  louder with speed; on loose ground a slide scrabbles (louder roll, where on the road it squeals); a wet road hisses
  with spray; nothing in the air. Other cars' tyres sing too (`trafficSqueal`, traffic-audio.js): a knocked car
  sliding, a cruiser in a chase, a burnout, another player drifting. Other players' slides and burnouts go out with
  their car (`sk` in the tick, net.js), so their stand-in smokes and lays rubber in your game as well.
- #10 done: a drivetrain you can hear (`stepDrivetrain`, vehicle-physics.js; `car-audio.js`). Five engines (a four
  for the saloon, taxi and hatch, a V6 SUV, V8 pickup and police car, a diesel van, ambulance and fire engine, a
  turbo six in the sports car), each with its idle, redline and 4 to 6 gears, geared to be near the top of top gear
  flat out. The automatic changes up between half and 92% of the redline (later the harder you press), kicks down,
  holds its gear mid-slide; its changes are seamless (heard as the revs dropping; a gap in the pull made the
  ambulance lose its launch to the police car). The manual's clutch costs 30% of the pull through a change.
  Manual in the pause menu (Q up, Z down): torque peaks at two thirds of the redline, lugs low down, and the rev
  limiter holds each gear to its top speed (the needle bouncing off it). A burnout: W and S together in a rear-drive
  car (sports car, pickup, van, police car, ambulance, fire engine): the fronts hold, the backs spin at the limiter (squeal,
  smoke, rubber laid down, both back tyres cooked in about 5 s), and steering swings the tail round the front wheels
  at 1.6 rad/s. In the air the revs go free. The dash shows the gear ('3rd', 'rev', 'manual') and a rev counter of lit cells, green to red, flashing on the limiter. The sound, all
  synthesised: three sawtooths at the firing rate, half and double, through a lowpass opened by throttle and revs;
  the V8's burble, the diesel's clatter, the four's buzz, the sports car's rasp, turbo whistle and blow-off, pops
  lifting off high in the revs (the sports car, sometimes the V8); tyre squeal from the real slip (only on hard
  ground); wind rising with the speed squared. Other cars' engines: done (`city/traffic-audio.js`): the four nearest
  running cars within 40 m each get a lighter build of the same voice, their own engine at their own revs, with their
  tyres' rumble; placed where they are (quieter and duller with distance, panned, muffled behind a building), with a
  doppler a little stronger than real, so a car going by at 72 km/h sweeps down about 10%. Parked cars are silent,
  ones at the lights idle, and from inside your own car the rest come through the body (60%, under 1.5 kHz). Horns:
  done (`city/car-horn.js`): yours on H at the wheel (LB on a controller, Horn in the touch sheet), as long as you
  hold it (an emergency vehicle's H stays its siren), and other players hear it on your car. A car stuck behind you while you sit in its lane, not at a red,
  taps its horn after about two seconds and leans on it longer each time; one you cut up (in front of it, slower)
  or come at on its side of the road lets you have it; one stopped in your way may answer yours; one you knock into
  leans on it at you a moment later (1.2 to 2.2 s), and half the time there's a word through the window. Two notes a third
  apart, pitched by kind (a van lower, a sports car higher, a fire engine's air horn), placed in the world. Not
  done: recorded engine loops (would sound better than the synth), a controller burnout (the triggers are one axis), a clutch.
- **People diving out of the way** (done: `ped-dodge.js`). Somebody in the path of a car that won't stop for them
  (yours, one rolling loose, a cruiser or racer on the tyres, another player's) notices it under 1.8 s out, takes 0.6
  to 1.1 s to react, then dives clear of its line, away from it (the other way with a wall there): flat a moment, up
  again, and a shout at you if you were driving. Too little time left to get clear and they freeze, and it hits them
  as before. Driving at somebody 25 m off, everyone gets out of the way at town speeds; at 80 km/h about four in ten
  don't. Officers on foot dive too. A car up on the pavement above 29 km/h sends the people beside its way (within
  7 m of its line, 1.4 s off) running, away from it, as from a gunshot. Lane traffic already stops for people.
- #11 done: the camera at the wheel (`city/car-camera.js`). V at the wheel goes behind the car, the driver's seat,
  the bumper (half a metre up at the front, no bonnet), round again; in the back of a cab it only swaps the first two.
  The view widens with speed from 22 km/h to all of it at 150 (14 degrees behind, 9 in the seat, 16 on the bumper),
  eased in. Behind the car the camera hangs back up to 0.16 of a cell pulling away and closes up to 0.12 braking,
  and in a turn it's thrown out up to 0.12 to the outside and aims back at a spot just ahead of the car, so the view
  swings into the bend (less of it when a wall's pulled it in). Shake: from the body's heave speed jumping (kerbs,
  potholes, landings: suspensionStep) and from a crash's closing speed (carImpulse, the walls in main.js), up and
  down and a little side to side, gone in under a second; none with calm effects on. The chase cam doesn't roll (the
  lean is the swing and aim); the driving seat does (view-roll.js).
  Done since: the chase cam pulls in past lamp posts, traffic lights, tree trunks and the el's pillars behind the car
  as well as walls (`chasePostBack` in car-camera.js), quickly coming in, never inside one, and easing back out over
  about a second once it's clear (walls too, where it used to snap back).
- #12 done: a rear-view mirror (`city/car-mirror.js`). From the driver's seat and on the bumper cam, a strip a third
  of the screen wide and six rows deep across the top, on a stalk, shows what's behind: the city drawn a second time
  from the driver's head looking back, with a lens 1.3 times wider, every other column, only the cells the strip needs,
  into buffers of its own (as the cabin-cove windows do), then turned left for right. Drawn afresh every other frame:
  about 1 ms a frame on average. Off in the pause menu (Rear-view mirror). Not done: the wing mirrors (they're drawn
  on the car, and a crash can knock them off, but there's no view in them), a mirror in the chase view.
- #13 done: controller rumble (`city/car-rumble.js`, through `controllerPlay` in controller-core.js). The small motor
  buzzes with the tyres sliding (from just under the squeal's slip), harder in a burnout, on gravel, grass and sand
  (more the faster you go) and on the rev limiter; the big one thumps for kerbs, potholes and landings (the body's
  heave speed jumping, as the camera shake reads it) and for crashes by their closing speed. A 120 ms effect renewed
  every 60 ms so it runs without gaps; stops when you get out; only with a controller in use and Controller
  vibration on, never paused. An ordinary street (slab joints, patches) stays still.

## Where it started (December 2026)

`drive()` in `main.js` was a kinematic arcade model: one scalar speed `c.v`, the heading `a` turned directly by the
steering, and the travel direction `c.travelA` chasing the heading at an exponential rate (a fake slip angle).

- Yaw rate didn't depend on speed: full lock was 1.8 rad/s above 5 m/s whatever the speed, about 4 g of cornering at
  top speed. Turning at 80 km/h was as twitchy as at 20. No understeer.
- Grip never ran out. The travel direction always caught up at 10 x traction a second, so the car only slid with the
  handbrake or on a wet road. No power oversteer, no lift-off oversteer.
- Keyboard steering went to full lock at once, with no ramp and no self-centring.
- Hitting a car didn't push it (`hitCar.v *= 0.5`). Wall hits split speed along the grid axes, so nothing spun. The PIT
  spin is a scripted timer (`spunT`).
- Engine sound: one sawtooth whose pitch follows speed. No gears, no RPM.
- Rolling resistance linear in speed, no aero drag.

## Tier 1: the foundation

1. **Two-axle physics model with tyre slip** (`vehicle-physics.js`, fixed sub-steps). Each axle has a slip angle and a
   simple tyre curve; braking and throttle use up part of the grip available for cornering (friction circle). Weight
   shifts forward under braking and back under throttle. Per-car mass, wheelbase (from the footprint), centre-of-gravity
   height and drive layout: rear-wheel drive for sports and police, front-wheel drive for hatch and taxi, all-wheel drive
   for the SUV. Lift-off oversteer, trail braking, power slides and understeer come out of the model.
2. **Driving aids** so it stays approachable: counter-steer help, stability control per car (high on the van, low on
   the sports car), traction control, and a sim/arcade setting. Keyboard steering ramps in and self-centres; full lock
   shrinks with speed.
3. **One model for everyone.** Cop cruisers (`steerCruiser`), traffic and other players (`net.js`) on the same physics,
   so NPCs skid in the rain, lose it in chases and pile into each other.

## Tier 2: the car as a physical object

4. **Crashes with real momentum and spin.** Impulse collisions with angular momentum. Clip a parked car's rear corner
   and it spins. The PIT becomes physics, so the player can do it to cops.
5. **Damage by where you were hit**, on top of `vehicle-parts.js`: a front hit steams the radiator and cuts power, a hit
   near a wheel knocks the alignment out so it pulls to one side, mirrors snap off and lie in the road as props, a bumper
   hangs and drags sparks, a hubcap rolls away down the street.
6. **Tyres with state**: temperature and wear, shot out with `gun.js`, spike strips at police roadblocks, running on the
   rim with sparks and a pull to one side, fixed at the auto repair.
7. **Suspension**: a spring and damper at each of `vehicleGroundFrame`'s four contacts. Body roll, dive and squat in the
   chase cam and on the first-person horizon. The repair patches and trenches in `road-surface.js` become real bumps;
   kerbs jolt; the pavement is rough.
8. **Airtime**: hill crests, garage ramps and the skate ramps (cars are blocked from them now by
   `skateRampCarClear`). Landings compress the suspension; hard ones cause damage. Hidden stunt jumps as collectibles.

## Tier 3: surfaces and sound

9. **Surfaces beyond wet and snow**: grass in the gardens, gravel at the cabin cove, sand on the beach, tram rails that
   go slippery in the rain, painted lines slick when wet, puddles that make you aquaplane and throw spray, ice under
   bridges, oil from cars leaking past `DMG_SMOKE`.
10. **A drivetrain you can hear**: gears and RPM (automatic, manual optional); engine sound built from RPM with a
    character per kind (police V8 burble, hatch buzz, van diesel clatter); turbo whistle and backfire pops on the sports
    car; rev-limiter bounce; burnouts on rear-wheel-drive cars (throttle and brake) with smoke and rubber; tyre squeal
    from actual slip rather than the `drifting` flag; wind noise rising with speed squared.

## Tier 4: feel and presentation

11. **Camera**: FOV widens with speed, the chase cam lags and leans into turns, shake from kerbs and impacts, a bumper
    cam.
12. **A working rear-view mirror**: a second, low-resolution ASCII view in a strip of the HUD. The mirrors are already
    modelled on the car.
13. **Controller rumble** from tyre slip, kerbs and impacts (Gamepad `vibrationActuator`).

## Tier 5: things to do with it

- **Tuning and looks** (done: `car-tuning.js`, `garage-ui.js`). Not at the apartment workshop (that's the Neon lab):
  at any AUTO REPAIR, pulled up at its door in a car you own, E opens the garage. Tyres (street; sport $180: grip
  +7%, worse wet, wear 1.8x; semi-slicks $320: +14% dry, much worse wet, wear 3x; winter $150: lose half as much in
  rain and snow, better on ice, -4% dry), suspension (comfort $120, sport $250, lowered $300: stiffer, rolls less,
  lower centre of gravity, a little more grip; lowered takes kerbs harder), brake balance ($40: forward stops 13%
  shorter and keeps the car straight braking into a wet corner, but turns in a little less; rearward rotates the car
  braking into a corner), a limited-slip diff ($280: 8% more drive where the
  tyres are the limit, and holds a drift on the throttle), a turbo kit ($600: 0-100 km/h 35% quicker in the saloon,
  5.7 s to 4.2 s, about 0.7 s of lag, 6% more top speed, the whistle). Looks: the respray in the colour you choose ($100, still ten
  minutes, still clears the stars), stripes in nine colours ($60; the sports car's white ones can go), wheels (silver,
  ten-spoke, dark, steelies, chrome: $140), tinted windows ($80: nobody seen inside), neon underglow in eight colours
  ($150, lit at night, parked too). Going back to how it came is free. Kept with the car in the save. Other players
  see the looks (stripes, wheels, tint, neon) on your car, driving or parked; the paint already went with it. A stolen car
  gets only the old quick respray. Engine and gearbox (one page with the turbo): a remap ($350: 0-100 km/h 5.7 s to
  4.7 s, top 112 to 117 km/h), a race engine ($900: 4.05 s, 119 km/h), short gears ($260: 4.7 s, but it runs out of
  revs sooner), long gears ($260: slower off the line, top 116 km/h). Spoilers on the windows page: a ducktail lip
  ($180) and a wing on posts ($320), pressing the back tyres down as the square of speed (more rear grip fast, a
  touch more drag); other players see them. The rolling road (`car-dyno.js`): the garage's first page shows the car's
  Speed, Acceleration, Braking and Grip as bars out of ten (with its top speed and 0-100 time), and every part on the
  tuning pages says what it would change (0-100 -1.5 s, top +10 km/h, in green or red). The figures come from a copy
  of the car run on the same tyre model you drive: flat out on Shift till the speed levels off, a stop from 100, a
  steady corner at 72 km/h, dry road, fresh tyres, the aids on; worked out once per set of parts (about 90 ms). The
  game's braking and cornering are arcade-strong (14 m from 100, 1.5 g), so those two are bars without figures. Not
  done: tuning for the traffic (other players' parts only matter to their own game), a test drive. Body kits
  (`KITS` in car-tuning.js, drawn by `car-kits.js`), on the windows and spoiler page: a street kit ($380, looks only:
  a lip under the front bumper, skirts between the wheels, a valance under the back, all in the body's colour) and a
  race kit ($760: a carbon splitter with endplates, two canards a side, deeper skirts, a diffuser with four fins, the
  arches flared out over the wheels). The race kit's splitter presses the front tyres down as the square of speed
  (10% more weight on them at 100 km/h; the diffuser 3% on the back; 2% more drag): the saloon corners about 11%
  harder at 110 km/h, Grip 5 to 6 bars on the rolling road, top speed 112 to 111 km/h. It stacks with a wing. A
  bumper torn off or hanging takes its end of the kit with it. Other players see it. The garage now shows the four
  bars on every page as well as the first (they move as you fit things), each part's rolling-road change on its own
  row, and fits on the screen without scrolling down to a 640 px tall window.
- **Registering a stolen car** (done: property.js `registerCar`, damage-fx.js `registerKey`). Pull up at an AUTO
  REPAIR in a street car you took and the prompt offers X: put it in your name, for 40% of what the model costs new
  (hatchback $180, saloon $600, sports car $1,600, SUV $960, pickup $720, van $440). Not while you're wanted (respray
  first), not with a cop watching, and not for a cab, an emergency vehicle, a race rival's car, the tow truck or a
  tow call. After that it's a car you own: keys, C on the map, kept in the save in its colour, and the full garage
  instead of the quick respray. The SUV, pickup and van are models you can only get this way.
- **Night street races** (done: `street-races.js`, `race-ui.js`). From 21:00 to 05:00, pull up at a meet in a car,
  stopped, and press E. Three checkpoint sprints ($100 in; $500 to win, $150 for second), each a walk of 170 to 215 units (1.7 to 2.2 km)
  through the street grid with at least five turns, found from whatever streets exist when the world's built, with a
  checkpoint at every corner, every four blocks on a straight and the finish. Three rivals in cars about as fast as
  yours (a sports car races sports cars), each with neon and wheels, held on the grid through a 3 s countdown with you,
  then driven by an AI on the same tyre model: it brakes for the corners it can see, picks a line round traffic and
  parked cars, and gives a little either way so the field stays close. Leave the route for 8 s, leave the car or wreck it
  and it's over. The drag strip ($100 in, $250 to win) is on WATERFRONT DR in the Docks: a tree (three ambers, then
  green at 2.5 s), a jump start is a red light and a loss, and the timeslip gives reaction time, 18 m, 201 m with its
  speed, and 402 m with the trap speed. The drift run is free: 60 s in the Docks container yard (laid out with no
  containers and only the fence round it, 135 m a side; the city's parking garages are only facades, so not there),
  points for the slide angle and speed, a combo that grows every 2 s of sliding (up to x5), banked when you straighten
  up, lost to a knock or a spin. Bronze, silver and gold at 4,000, 12,000 and 25,000 pay $60, $150 and $300 once each. A
  wandering donut in the sports car makes bronze; a near-perfect minute is about 45,000. Best times, wins, the drag
  record and the drift best are in the save. The police (sprints and the drag): a cruiser that sees you racing above
  43 km/h joins in, and three races in ten somebody calls it in, 15 to 45 s after the off in a sprint (6 to 12 s in
  the drag), with units there in 10 s. One star for street racing either way; the race goes on and still pays at the
  finish, but you've then got them to lose, and nobody races with the police after you (the drift pad is a private
  yard: no police). Against another player (`net-race.js`): two of you
  at a sprint meet, one presses E and flashes their lights, the other presses E to take them on, and both games start
  the sprint with two AI racers and the two of you on the grid (the one who asked at the back). Each game drives its
  own AI racers; the other player is their real car, placed in the order by how far along the route it is, and the
  finish, or dropping out, goes over the wire. The result says who beat whom. The night series:
  the three sprints run in one night (21:00 to 05:00) score points by place (10, 6, 4, 2, 1) against the same three
  regulars, Dex, Marisol and Kofi, one to each grid slot with the same look every night (Kofi the quickest); a sprint
  you don't finish scores nothing, a sprint run twice counts once, and the table is under each result. Whoever leads
  once all three are run takes it (level on points: more wins, then more seconds); if it's you, $1,000 on top. The
  meet's prompt says where you stand. Tonight's table and the titles won are in the save. The drag against another
  player: the same ask and E at the strip, the two of you in the two lanes (the one who asked on the left) and no AI.
  Each game runs its own tree; your time from your own green goes over the wire as you cross the line, and it's
  decided once both times are in (8 s at most, then the one over the line wins), so the lag between the two games
  doesn't pick the winner. A jumped start loses. The drift pad the same way: a drift-off, both of you on the pad
  for the same 60 s from the off, the scores swapped at the end, the higher wins (nothing's paid for it; the medals
  are as ever). Betting (`race-bets.js`): at a sprint or drag meet X puts money on yourself with Lou, who runs the
  book at the meets, a step at a time ($100, $250, $500, $1,000, $2,500, as far as you can cover on top of the
  entry, then round to nothing). His odds come from how often you've won that kind of race (a new face is about one
  in four at a sprint, one in two at the drag: 5/2 and 4/5 after his cut), quoted as a bookie would, so they shorten
  as you win; every sprint and drag counts, bet or not, and the record is saved. Win and he pays the stake and the
  winnings; lose, leave or wreck and he keeps it. Against another player it's a stake a side: the one who asks sets
  it with X and it goes with the ask, the one taking them on has to cover it, and the winner takes both (each game
  pays its own player by its own result; a drift-off too, and a score that never comes hands the stake back). The
  stake stays set for the next race. Touch and the controller get a Bet button at a meet. (Ghosts of your best
  run: done, below.)
- **Ghost replays** (done: `ghosts.js`, `ghost-ui.js`). Your best courier rooftop run and your best time on each
  night sprint are recorded (a sample every 0.2 s, played back on a Catmull-Rom curve) and run again beside you next
  time: a pale cyan see-through mesh of you on foot, or of the car you drove, that hides nothing and nothing hits.
  In a sprint it waits with you on the grid and the HUD shows GHOST +/- seconds, from when it was where you are along
  the line. Kept in their own storage entry (`ascii-city-ghosts`), checked on load, dropped if the route has moved.
  Off in the pause menu (Ghost of your best run). The drag too: your best run on the strip (best by elapsed time, kept
  with the record) waits on the line through the tree and goes from the green, in your own lane rather than the next
  (the AI or the other player is in that one), with GHOST +/- on the way down; against another player it ends where
  you crossed, not where you'd rolled to by the time their time came. Other players' ghosts: in a room, starting a
  sprint, a drag or a courier run asks everyone else for their best on it (`ghostAsk`, net-race.js); each sends
  theirs if they have one on the same streets and it's under 5 minutes (`ghost`, checked as a save's ghost is, the
  car's looks as a save's). The quickest anyone's sent is kept for the visit (not stored), and if it beats yours it's
  the one that runs: you're told ("Robin's best is on the line with you: 52.40 s") and the HUD reads ROBIN'S GHOST
  +/-. A few asks a player, then one every 3 s.
- **Speed cameras** (done: `speed-cameras.js`, `speed-camera-ui.js`). 18 round town, mid-block on named streets,
  at least 3 blocks apart: a yellow box with its lens on a pole at the kerb. Through one over 60 km/h (a 50 limit,
  10 of grace) and it flashes (the lens and the whole view; soft with Reduce flashing on) with a shutter click. The
  fine is $40 and $4 a km/h over 50, up to $400. In your own car it's posted home: the next time you're in one of your
  homes, the letters are on the mat and paid in order while your money lasts (the rest waits for the next visit).
  With no home, it's taken from your account at once. In a car that isn't yours the fine goes to its owner; an
  emergency vehicle with its lights on isn't fined. No stars. Fines owed are in the save. A letter still unpaid a
  week after it came has a late fee when you open it (half as much again, once: a final notice). The cameras are on
  the map (Transport), and so are the street races (Things to do, with their hours). Average-speed checks: three
  400 m straight stretches of one street (a different street each), a camera each side of the road at each end.
  Through the first gantry heading in, AVERAGE SPEED CHECK and your average so far go up on the screen (red over 60);
  through the other, an average over 60 km/h is fined like any camera, the far gantry flashing. Either way along;
  slowing down for the last camera doesn't help. Turn off the street, or take over 2.5 minutes, and it's forgotten.
  On the map with the cameras.
- **Tow truck job** (done: `tow-job.js`, `tow-ui.js`). On foot at any AUTO REPAIR's door, E takes the garage's tow
  truck out (a yellow pickup with an A-frame boom, a wheel-lift bar and an amber light bar), parked at the kerb out
  front: that's the yard. Calls come over the radio: your own wrecked car if there is one, else a burnt-out wreck in
  the street, else a breakdown 120-400 m off (smoking, hazards on). Back up to either end and stop, E hooks it: it
  follows on the hitch as a trailer (the wheels on the road roll straight on, so it swings in on a turn). It never
  goes into a wall: the truck's held where it was instead. Swung into a car, it shoves it out of the way
  (`towShove`: the impulse at the speed it's swinging, the car knocked loose, the truck slowed by what it gave); one
  that won't be knocked loose (another player's, a cruiser on a chase) holds the truck like a wall. With a car on, the truck tops out at 58 km/h.
  Stopped at the yard, E drops it off: $60 and $3 a unit (10 m) from where it was hooked; your own car comes back
  mended for nothing (the garage's `TOW_FEE` is for fetching it). Out of the truck, the shift's over; the truck stays
  a tow truck in the traffic. Calls and towed cars are left alone by the traffic clean-up. The hooked end's drawn up on
  the wheel-lift (50 cm, `towLiftSample` in tow-ui.js), the other end's wheels on the road. Not done: the towed
  wheels sliding on a wet road or ice (they always roll true, as a trailer's; at the truck's 58 km/h with a car on
  it, the grip it would take is well inside even the wet).
- **Police impounds** (done: `impound.js`). A car of yours goes to the pound, towed to the kerb in front of the nearest
  police station with a yellow clamp on its kerb-side front wheel (`drawWheelClamp`, vehicle-parts.js), two ways: you
  go to jail from its driving seat, or you got out of it while wanted and lose the police more than 30 m from it (they
  found it, the way GTA's police tow a car you ditch in a chase). Paying the fine still leaves the car where they
  stopped you. E at the clamped car pays the $250 release fee; the key fob won't fetch it and says where it is. Kept
  in the save. (Going to jail from your own car used to hand it to the traffic, which drove it off.)
- **Fuel**: decided against (December 2026). GTA IV and V have none, and this plan already said it gets tedious fast;
  the fuel flap stays a detail on the car. Revisit only as an opt-in setting if someone asks for it.

## Order and risks

Build #1 and #2 (player only), then #3, then #4 and #7. The biggest risk is collision: walls are axis-split against the
grid (`carSpotClear`), and a car with sideways momentum will find cases the old model never reached. Keep the
rotated-footprint wall tests (`test/browser/road-traction.browser.test.cjs`) passing at every step.

Coordination: car visuals (PR #588, `vehicle-parts.js`) read `c.v`, the change in heading, and `c.steerA`. The physics
keeps those meaning what they did and adds `c.yawV` (yaw rate), `c.latA` / `c.lonA` (sideways and forward acceleration,
units/s^2) so body lean can follow the real forces.
