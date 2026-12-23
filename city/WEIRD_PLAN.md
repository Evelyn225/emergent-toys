# Lifts and wrongness plan

Six ideas and the thing one of them needs: real lifts, a hidden wrongness value, a shop in the backrooms, a floor
that shouldn't be there, a revival policy sold at the hospital, bad sleep, and a street indoors.

The rule for all of it: the city never admits anything is odd. No glitch filters, jumpscares, gore or explanations.
Every line is written the way the papers and shopkeepers already talk. Most days, nothing happens.

Status: all built.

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
| 8 | The street in the backrooms | 3 | small |

## 1. The lift car (built)

`city/lift.js` is the machine: floors, timing, doors. `city/lift-render.js` is the car, the riding and the drawing.

- **Which.** `apts`, `tower`, `freightlobby`, `bellelobby` and `hotel`, listed in `LIFT_KINDS`, which gives the room def
  its `lift`. The `walkup`, the motel and the courier depot are stairs and work as before.
- **The ride.** E calls it, the floor shows over the doors, a bell, they open. Walk in (or E). E opens the buttons:
  click a floor, or type it. Walk out. On the roof the lift has a little house of its own, and you go down the same way.
- **The doorway** (`city/lift-view.js`). You walk over the sill and nothing on the screen moves: the car's laid out metre for metre
  with what's outside it, you keep facing the way you were, and what you see through the open doors is the real lobby,
  landing or roof.
- **Time.** 2.5s plus 0.25s a floor, capped at 9s. Called, it comes in 3.5s at most, and the doors take 0.8s.
- **The cars.** Steel (apts, tower, hotel), the freight cage, the Belle's brass cage. The shaft goes by through the bars.
- **The cut.** The car is a room of its own, `room.lobby` is the lobby object it belongs to, and that one comes back as
  `room` on the roof and on the way down.
- **Police.** If they were in the lobby with you they follow you to the roof or a landing, and after five seconds
  sitting in the car with the doors open you're put out to them.
- **Multiplayer.** Built: one car a building, shared (`city/net-lift.js`). You ride together and see each other over the sill.
  A ride to the extra floor is still yours alone, and its button doesn't show while somebody's in there with you.
- **Dev tools.** Places > Lifts: the nearest lobby with each kind.

## 2. Landings (built)

`city/landings.js` has what's on each floor and `city/landings-render.js` draws it, one kind for each lobby with a lift.

- A corridor with the lift at one end, a window at the other and numbered doors down both sides: `4A`, or `401` in the
  hotel. Doormats, parcels, shoes, trays and a dead lamp come from a seed of building and floor, so a landing is the same
  each time. At night there's light under the doors of anyone who's in.
- Doors are locked. E knocks: often nothing, sometimes a line through the door. That's all they do.
- The buttons list every floor. A number goes as soon as it can't be the start of a longer one; Enter if it could.
- Flats you own still open straight off the street. Making you ride a lift home every time would be worse.
- Multiplayer: players on the same floor see each other. You can teleport to a friend on one.

## 3. The wrongness value (built)

`city/wrong.js` (pure) has the value, the day's budget, the talk, the paper and the shop. `city/wrong-ui.js` has the figure,
the stare and the dev tools. Saved as one optional field, no version bump. So far the backrooms and being revived
wake it, and those and the watch raise it: the other rows come with their own steps (add them to `WRONG_UP` and `WRONG_WAKES`).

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
| 35+ | A figure in a long coat, 8 to 13m behind (further is too small to see). Gone round a corner, or after three looks |
| 50+ | Two people in a row say the same line. A shop knows your order |
| 70+ | One day in five, everyone on one street is facing you. They carry on when you move |

**One oddity a day, at most two above 50.** `wrongPlan` picks them each morning, and plenty of days have none. All of
them ask `wrongMay(kind)`, which holds the budget. It says no during
a chase, race, shift, courier run or minigame. This limit is what keeps it from turning into wallpaper.

- Never shown, hinted at or explained. Dev tools, under Other, has "Wake it", a level slider, "Back to dormant" and a button
  for each oddity that ignores the level and the daily limit.
- Hooks: `talkLine`, `roomTalkLine`, `newsLines`. The figure is one extra person, not a change to the crowd.
- Multiplayer: yours alone. Other players don't see your figure. That's better anyway.

The figure and the watch came from `IDEAS.md` ("The watch's curse"), which keeps only what isn't done.

## 4. The revival policy (built)

`city/policy.js` (pure) and `city/policy-ui.js`.

A company called **Continuance** has a kiosk beside the hospital desk. Every death goes through `passOut(why)`, so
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
  The only name the game knows is the multiplayer one, so without that it's always the footsteps.
- **Premium.** The next day's paper has a two-line death notice for a stranger, at the minute you were revived.
- Charged weekly. Can't pay, it lapses, and the letter is very polite.
- With no home, Premium wakes you in a hotel room.

**Build notes**
- The face must be a temporary layer over `playerAppearance`. That's saved in its own `localStorage` entry across games,
  so writing to it would destroy the character the player made.
- You're in first person, so you only see the face from the chase camera, on a board, or in multiplayer (and the skin on your own hands). The height and
  how people treat you carry this in single player.
- In multiplayer the clock is shared, so Basic can't skip a day. There it wakes you in hospital the same day.

Tests: each plan, no policy unchanged, lapsing, a save made before this, and the player's own look intact afterwards.

## 5. The backrooms shop (built)

`city/backroom-shop.js` is what it sells and when; `city/backroom-shop-ui.js` is the counter, the clerk and the sound. It's
not behind a door: you come round a corner and there's a shop, lit like everywhere else, with a clerk and a till.

- Fixed spot: the bottom of a blind corridor on the west side, about 50m of walking from the seam. Tested reachable.
- You find it by sound: a till and faint shop music, louder the fewer metres there are to walk. Silent when it's shut.
- A visit you buy something on adds the 5, however much you buy.
- Open 9 to 5, Monday to Friday. Outside that the clerk is still there, facing the wall. "We're closed."
- The clerk is ordinary and a bit bored. No menace.

| Item | Price | Does |
|---|---|---|
| Your umbrella | $4 | An umbrella. The tag has your name on it |
| Tin, no label | $2 | Fills food completely. You don't find out what it was |
| Quiet, 1 jar | $15 | Open it: every sound stops for a minute |
| Lift button | $60 | One use. Your next ride has the extra floor |
| Tuesday | $200 | Skips to next Tuesday, 9:00. Not sold in multiplayer |

There's also a lost property shelf: the three dearest things the police took off you when you were last jailed, at half
price (`seized` in `crime.js`, now in the save).

It uses `def.keeper`, `nearKeeper` and the shop screen as they are. It isn't in `STOCK_ROOM`, so there's no shoplifting
or working a shift there.

## 6. The extra floor (built)

`city/extra-floor.js` is when it turns up, what differs, what they say and the save. `city/extra-floor-ui.js` is the flat.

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

## 7. Bad sleep (built)

`city/bad-sleep.js` has the odds, the signs, the doors and the save. `city/bad-sleep-ui.js` is the dream itself.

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
shouldn't take more than a few minutes: after three, any bed works, and after five you wake up anyway. Dying in there
also wakes you, with no bill. The door back is 100 to 300m from where you came out, and the sign over it is the name of
wherever you went to bed (HOME, HOTEL). Your own bed won't have you until you've been outside once.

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

- As built, `stepSleep` passes the ordinary night first and the dream starts after it, so waking only has to put you back
  in the room. While `dream` is set, main.js skips the world's own steps, and the cars and people are taken out of their
  lists and put back at the end.
- Dev tools, under Other: "Bad dream now", from anywhere, at any level, ignoring the week's gap, and "Wake up".

Tests: the odds at each level (seeded), the week's gap, the save byte for byte the same after quitting mid-dream, and
every way out.

## 8. The street in the backrooms (built)

`city/backrooms-street.js`. From wrongness 60, if you own a home on a street, there's a gap in the backrooms' south wall
that isn't there otherwise. Through it is one room, 24m by 8m: the street outside your home, painted on the walls and
the floor. The ceiling's the same height as everywhere else in there, with the same strip lights, so the buildings stop at
2.6m.

- The shops on both sides are the real ones, in order, with their names. Yours is opposite the gap. The road goes on at each
  end, in paint.
- Your front door says "E: enter your apartment". "It's painted on."
- The maze doesn't change: it's ten more rows on the bottom, for that visit (`room.street`). It's there every visit while
  the level holds. It doesn't raise wrongness, and there's nothing else in it.
- With several homes, it's the one nearest the seam. Fern House has no street, so it has no room.
- Dev tools, under Other: "Take me there", at any level.

## Decided

1. **It stays hidden until something triggers it.** The backrooms, a revival policy or bad sleep.
2. **It fades but never completely.** It settles at `base`. No cure is sold anywhere.
3. **Basic's new face clears your notoriety.** All of it. If people start dying on purpose to use it, raise the price
   before weakening it.

## 9. Something in the backrooms, and places to find

Built (`city/backrooms-peek.js`, `city/backrooms-places.js`). The places take their cue from the 2026 film's sinking furniture and
melting dummies. The one looking at you is our own.

- **It looks at you.** From 8 to 19m off, round the end of a wall: its head, a shoulder, half its chest. It always starts completely
  hidden and leans out, so it never pops up. It shifts as you move to keep half of itself behind the wall.
- **Look away and it's gone.** Off your screen for a tenth of a second is enough, the ceiling included. Look at it as long as you like
  and it stays. Come close and it goes back in, and there's nobody round the corner. If it can't, the lights go out for a moment.
- The first is 14 to 30 seconds in, then 25 to 65 seconds after each one you see. Each is nearer, down to 8m. It never touches you.
- The lights stop humming while you're looking at it.
- **The showroom:** the further in, the further into the carpet the furniture's sunk. The tags can be read.
- **The dummies:** eleven, sinking the same way. They turn to face you, but only the ones you can't see.
- **The chairs:** a stack up to the ceiling. Best left.
- Multiplayer: everyone sees their own, and the places are the same for all.
