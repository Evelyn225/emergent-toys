# Lifts and wrongness plan

Five ideas and the thing one of them needs: real lifts, a hidden wrongness value, a shop in the backrooms, a floor
that shouldn't be there, a revival policy sold at the hospital, and bad sleep.

The rule for all of it: the city never admits anything is odd. No glitch filters, jumpscares, gore or explanations.
Every line is written the way the papers and shopkeepers already talk. Most days, nothing happens.

Status: nothing built yet.

## Build order

One PR each. 1 to 3 can ship without the rest.

| # | PR | Needs | Size |
|---|---|---|---|
| 1 | Lift car: call it, ride it, get out at the roof or lobby | - | large |
| 2 | Landings: the floors in between | 1 | medium |
| 3 | `wrong.js`: the hidden value and its first small effects | - | small |
| 4 | Revival policy | 3 | medium |
| 5 | Backrooms shop | 3 | medium |
| 6 | The extra floor | 1, 2, 3 | medium |
| 7 | Bad sleep | 3 | large |

PR #599 (smooth camera) is open and touches `main.js`, `hud.js`, `net.js`, `render.js` and `state.js`. Merge it before
starting 1.

## 1. The lift car

Today `interact()` in `actions.js` checks `nearElevator()` and sets `mode = 'roof'` on the spot. Coming back is as
instant. The tower's floor numbers are painted on and count at random.

**Which buildings.** Lifts: `apts`, `tower`, `freightlobby`, `bellelobby`, `hotel`. Not lifts, unchanged: `walkup` and
the motel and courier depot, which are stairs. A `lift` entry on the room def marks them, not `ex`, which all of them have.

**The ride**
1. E at the doors calls it. The indicator counts to your floor, a bell rings, the doors slide open onto a lit car.
2. Walk in. The car is its own room (`ROOM_DEFS.lift`), about 2 x 2m.
3. E opens the button panel. Click or tap a floor, or type its number and Enter.
4. Doors shut, the car hums and shakes slightly (off with `calmFx`), the indicator counts, the doors open. Walk out.

- Floors: `max(2, round(height * 10 / 3.3))`, ground included, then R.
- Ride time: 2.5s plus 0.25s a floor, capped at 9s. The tallest building is 130m, so uncapped it would drag.
- Three cars, one set of code: steel (apts, tower, hotel), the freight cage, the Belle brass cage. In the cages you see
  the shaft slide past through the bars.
- From the roof, E on the building's own roof calls the lift, and you ride down.

**How it's built.** The room swap happens at the door, the same cut every door in the game makes. A car joined to the
lobby with no cut would mean moving every prop in five lobbies to make space behind the back wall. Not worth it.

- `city/lift.js` (pure): floors, timing, state (`idle, coming, open, shut, moving`). Tested in node.
- `city/lift-render.js` (dom): the car, doors, indicator, panel. It replaces the painted doors in each `liftWall`.
- The car holds its lobby as `room.lobby`, as hotel rooms do. The roof needs that lobby back as `room`, or coming down breaks.
- The train is the model for the ride: a room with a destination and a timer, stepped in `main.js`.

**What it can break**
- **Police.** `notePoliceRoofEntry` uses `roomCops`, and changing room clears them. Swapping into the car first would make
  every lift a free escape. Record the lead when you press the button and time their arrival to the end of the ride.
- **Courier.** A lift is the way back up after a fall. The clock keeps running during the ride.
- **Number keys** pick quick slots. The panel must take them while it's open.
- **Tests.** `ascii-city.browser`, `courier.browser` and `city-hotel-roof-lift.browser` cover the instant trip or the
  painted doors. Give them a `rideLift(floor)` helper and keep what they assert: right building, right height, right lobby.
- **Multiplayer.** First version: everyone rides in their own car, keyed by player, listed in `NET_PRIVATE_ROOMS` so
  nobody teleports into one. Sharing a car needs its position synced. Later.

**Done when** you can call, ride and leave every lift to the roof and back, by keyboard, touch and pad; stairs are
unchanged; and being chased onto a roof still gets you followed.

## 2. Landings

Without these the middle buttons do nothing. One short corridor per building style, in that lobby's materials, with
numbered doors (`4A`, `4B`) and the lift at one end. Doors, lights and clutter come from a seed of building and floor, so
a landing is the same each time.

Doors are locked. E knocks: usually nothing, sometimes a line through the door. That's all they do. Generated flats
behind them would be a much bigger job.

Flats you own still open straight off the street. Making you ride a lift home every time would be worse.

## 3. The wrongness value

`city/wrong.js` (pure). `wrong = { level: 0..100, base, woke, day }`, saved as one optional field, no version bump.

**It starts dormant.** At `woke: false` nothing in this plan shows. Three things wake it: walking into the backrooms,
being revived on a policy, or a night of bad sleep. The first two are the player's doing. Bad sleep is a 1% chance a
night, so someone who only fishes and cooks could still meet it eventually, but only rarely.

| Raises it | By |
|---|---|
| First visit to the backrooms | 10 |
| Each later visit (once a day) | 3 |
| Buying from the shop there | 5 |
| Revived on Basic / Plus / Premium | 12 / 6 / 9 |
| Leaning on the cursed watch, per 6 hours skipped | 2 |
| The extra floor | 10 |
| A night of bad sleep | 8 |

It falls 4 a day. `base` rises by a quarter of everything added, up to 30, and the level never falls below it. So it
fades, but once woken it never goes away completely. Nothing in the game resets it except starting over.

| Level | What can happen |
|---|---|
| 10+ | A passer-by's line is slightly off. "You were taller on Tuesday." |
| 20+ | The papers run a small notice that's true about you. The extra floor becomes possible |
| 35+ | A figure in a long coat, a block behind. Gone when you turn a corner toward it |
| 50+ | Two people in a row say the same line. A shop knows your order |
| 70+ | One day in five, everyone on one street is facing you. They carry on when you move |

**One oddity a day, at most two above 50.** All of them ask `wrongMay(kind)`, which holds the budget. It says no during
a chase, race, shift, courier run or minigame. This limit is what keeps it from turning into wallpaper.

- Never shown, hinted at or explained. The dev menu gets a slider and a "fire this one" list, for testing only.
- Hooks: `talkLine`, `roomTalkLine`, `newsLines`. The figure is one extra person, not a change to the crowd.
- Multiplayer: yours alone. Other players don't see your figure. That's better anyway.

The figure and the watch are already wanted in `IDEAS.md` ("The watch's curse"). Take that entry out when this lands.

## 4. The revival policy

A company called **Continuance** has a terminal beside the hospital desk. Every death goes through `passOut(why)`, so
there is one place to change. With no policy, today's $80 bill and nothing else changes.

| | None | Basic | Plus | Premium |
|---|---|---|---|---|
| A week | - | $5 | $40 | $150 |
| Bill | $80 | $0 | $0 | $0 |
| You wake | in hospital | in hospital, the next day | in hospital | in your own bed |
| You come back | as you | as whoever was available | as you, nearly | as you |
| The catch | - | new face, new height | one small thing is off | somebody else didn't |

- **Basic.** A different face and a view 12cm higher or lower, until your next death. The new face clears your notoriety,
  so it's a real reason to buy the bad plan. People you know greet you as someone else for a day.
- **Plus.** One thing until the next death: you're called by a name one letter out, or your footsteps come half a beat late.
- **Premium.** The next day's paper has a two-line death notice for a stranger, at the minute you were revived.
- Charged weekly. Can't pay, it lapses, and the letter is very polite.
- With no home, Premium wakes you in a hotel room.

**Build notes**
- The face must be a temporary layer over `playerAppearance`. That's saved in its own `localStorage` entry across games,
  so writing to it would destroy the character the player made.
- You're in first person, so you only see the face from the chase camera, on a board, or in multiplayer. The height and
  how people treat you carry this in single player.
- In multiplayer the clock is shared, so Basic can't skip a day. There it wakes you in hospital the same day.

Tests: each plan, no policy unchanged, lapsing, a save made before this, and the player's own look intact afterwards.

## 5. The backrooms shop

The backrooms are finished and empty (`props: r => []`). Put a counter in one of the rooms, not behind a door: you come
round a corner and there's a shop, lit like everywhere else, with a clerk and a till.

- Fixed spot, at least 40m of walking from the seam. The maze is seeded, so choose it once and test that it's reachable.
- You find it by sound: a till and faint shop music, louder as you get near.
- Open 9 to 5, Monday to Friday. Outside that the clerk is still there, facing the wall. "We're closed."
- The clerk is ordinary and a bit bored. No menace.

| Item | Price | Does |
|---|---|---|
| Your umbrella | $4 | An umbrella. The tag has your name on it |
| Tin, no label | $2 | Fills food completely. You don't find out what it was |
| Quiet, 1 jar | $15 | Open it: every sound stops for a minute |
| Lift button | $60 | One use. Your next ride has the extra floor |
| Tuesday | $200 | Skips to next Tuesday, 9:00. Not sold in multiplayer |

There's also a lost property shelf: up to three things the police took off you, at half price (`seized` in
`crime.js`, which isn't saved today, so it needs adding to the save).

It uses `def.keeper`, `nearKeeper` and `STOCK_ROOM`, so the shop screen works as it is.

## 6. The extra floor

Above level 20, a ride can have one more button: blank, unlit, between two real floors. The chance is 4% a ride at 20,
rising to 15% at 80, never twice in a week. The Lift button from the shop guarantees it. If you don't press it, it's
gone next time. Nobody mentions it.

Press it and the indicator goes blank. The doors open on an ordinary landing with one door, ajar.

**Inside is your flat.** Your furniture, where you put it, with the lights on. Someone who looks like you is living
there: washing up, watching TV, asleep. They aren't surprised. They talk to you the way you'd talk to a neighbour who
walked in, then go back to what they were doing.

- You can't use anything. The fridge is full of what's in yours.
- One thing differs: a photo, a plant, a pet you don't have.
- When you leave, the lift goes to the lobby whatever you press.
- The next time you go home, that one thing has changed there too. Only something cosmetic. Never take or move the
  player's belongings.
- With no home, it's the hotel room.

**Build notes**
- `room.guestHome` already draws a home from a copy, for multiplayer visits. Pass it a deep copy.
- For a guest, `homeSpot()` already blocks the bed, closet and fridge but still allows the TV, stove, workshop and
  terrace, and some of those message the host. Block those four here too, and test that the save is identical before
  and after a visit.
- The resident uses your look from `playerAppearance`, not the face Basic gave you. That's the joke if you have both.

## 7. Bad sleep

Every night's sleep, at home, in a hotel or in a capsule, has a small chance of going wrong. You close your eyes, the
screen fades, and you wake at 7:00 in the same bed. It takes a minute to notice this isn't the real morning.

| Wrongness | Chance a night |
|---|---|
| Dormant | 1% |
| 10 | 3% |
| 40 | 9% |
| 80 | 17% |
| 100 | 21% |

Once woken that's 1% plus a fifth of the level. Never twice in a week, and never on your first three nights in a new
game. It uses up the day's oddity. Bad sleep raises wrongness and wrongness raises bad sleep, so the week's gap and the
4-a-day fade are what stop it running away: the most it can add is 8 a week against 28 lost.

**The city in it**
- No traffic, no police, no sound but your footsteps and the lights.
- Signs are nearly right: letters swapped, a shop called the name of another.
- A few people, standing still, facing you wherever you are. They never move while you're looking.
- Doors go to the wrong place. The grocery is the aquarium. The bank is your hallway.
- The sun doesn't move.

**Getting out.** Go to sleep again in the bed you started in. The doors have moved, so finding it again is the game. It
shouldn't take more than a few minutes: after five, any bed works, and after eight you wake up anyway. Dying in there
also wakes you, with no bill.

You then wake properly at 7:00, rested, with the usual line. Now and then there's one thing in your bag you picked up
in there. That's the only thing that comes back with you.

**Build notes**
- `stepSleep` is the one place a night passes, and the hotel, the Grand and the capsule all go through it. Roll there.
  The gym and the respray also borrow the sleep fade and return early, so roll after those.
- **Nothing done in there may reach the save.** Block `saveGame` for the whole dream: it runs on a timer, and closing
  the tab in the middle must leave the save from before you lay down. The morning's save happens when you really wake.
- Don't snapshot and restore the whole game. Allow only walking, looking, doors and beds: no buying, selling, driving,
  crime, lifts or picking things up. Then there's nothing to undo except position, room, time and weather.
- Hide traffic and people rather than delete them, so the real morning has them back.
- The wrong signs are a lookup when a sign is drawn, not a change to `SHOP`. Saves and homes find buildings by it.
- Multiplayer: off in the first version. The clock and street are shared, so your empty city would have friends in it.

Tests: the odds at each level (seeded), the week's gap, the save byte for byte the same after quitting mid-dream, and
every way out.

## Decided

1. **It stays hidden until something triggers it.** The backrooms, a revival policy or bad sleep.
2. **It fades but never completely.** It settles at `base`. No cure is sold anywhere.
3. **Basic's new face clears your notoriety.** All of it. If people start dying on purpose to use it, raise the price
   before weakening it.
