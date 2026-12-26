# Mothing: design and build plan

Status: proposed, not approved. Working title "Mothing". Starts from `foil-card.html`.

A daily collecting game. Each night you hang a lantern, watch which moths come, and keep one as a foil card. Two minutes a night, about three weeks to fill the first field guide.

## What the stats mean

Every number on a card has two jobs: it describes how the moth behaves when you are trying to catch it, and what it does for you once you own it.

| On the card | While it is wild | Once it is on your lantern |
|---|---|---|
| **Flame** (1-9) | How bold it is. Bold moths come early and circle close; shy ones sit at the edge of the light and are harder to spot. | Brightens the lantern. Every 7 flame brings one more visitor. |
| **Moon** (NEW, HALF, FULL, ANY) | The phase it flies in. Triple the odds in its own phase, about a seventh outside it. | Its flame and stay count double on nights that match. |
| **Stay** (0:06-0:30) | How long it rests before leaving. This is your time to decide. | Calms the others. Every visitor stays longer. |
| **Stars** (1-4) | How rare it is. | Nothing. Rarity is for the shelf, not for power. |
| **# number** | The individual. Sets its foil pattern and small variations in its markings. | Lets anyone rebuild that exact card from a link. |

You hang three owned moths on the lantern frame. Flame and stay pull against each other: bold species leave quickly, calm ones are dim. So the choice is more visitors or more time, and it changes with the moon.

The current card breaks these rules (stay is `0:52`), so ACTIAS becomes flame 7, FULL, 0:16, two stars.

## One night

1. The screen shows tonight's real moon phase and your three hung moths.
2. Pick a lure: **warm light, UV or sugar**. Each species prefers one, which triples its odds.
3. The night runs for 60 seconds. Five to ten moths arrive one by one, and each leaves when its stay runs out.
4. Tap one to keep it. That ends the night. Waiting might bring something better, or lose what is there.
5. The last visitor always stays until dawn, so a night is never empty. If you do nothing, you get that one.
6. The card turns over, tilts and goes in the guide.

An unmet species shows as a silhouette with its flame and stay hidden. Those fill in after the first catch, so the guide is useful knowledge as well as a checklist.

**Fairness rules**
- Tonight's visitors come from the date, the night's number and the lure. Reloading cannot reroll them.
- The lighting time is saved. Reloading resumes the same night with the clock still running.
- A new night opens at local midnight. Unused nights save up, to a maximum of three. There are no streaks.

## Progression

- **Guide:** 12 species at first.
- **Finish:** plain, foil frame, foil sky, cosmos. A species moves up at 2, 4 and 7 copies. A fresh catch also has a 1 in 8, 1 in 25 or 1 in 100 chance of arriving in a better finish. The guide shows the best finish you own.
- **After the guide is full:** finishes, then new species in later batches.

## First 12 species

Names are placeholders. The numbers are the ones simulated below.

| Species | Stars | Lure | Moon | Flame | Stay |
|---|---|---|---|---|---|
| Ember | 1 | Warm | ANY | 6 | 0:20 |
| Dusk | 1 | Sugar | ANY | 2 | 0:30 |
| Ash | 1 | UV | ANY | 4 | 0:24 |
| Pine | 1 | Warm | NEW | 4 | 0:26 |
| Actias | 2 | UV | FULL | 7 | 0:16 |
| Honey | 2 | Sugar | HALF | 3 | 0:24 |
| Lantern | 2 | Warm | HALF | 8 | 0:14 |
| Frost | 2 | UV | NEW | 5 | 0:18 |
| Silk | 3 | Sugar | FULL | 2 | 0:18 |
| Comet | 3 | UV | HALF | 9 | 0:08 |
| Veil | 3 | Warm | NEW | 6 | 0:10 |
| Eclipse | 4 | Sugar | NEW | 9 | 0:06 |

Rarity weights by star: 10, 5, 2.2, 0.9.

### Do the stats matter?

Simulated, 1,500 players per row, one night a day. Median day on which each count was reached:

| How they play | 6 species | 10 species | All 12 | Slowest tenth |
|---|---|---|---|---|
| Random lure, random moth | 9 | 26 | 89 | 221 |
| Good lure and timing, nothing hung | 6 | 12 | 23 | 36 |
| Same, hanging flame | 6 | 11 | 18 | 26 |
| Same, hanging stay | 6 | 11 | 19 | 28 |

Lure and timing matter most, hanging moths saves about five nights, and flame and stay are balanced. The simulated player knows every species' stats from day one, so real players will be slower. The simulation does not cover finishes.

## Build

Two files in the repo root, no bundler:

- `mothing-rules.js`: pure logic, no DOM. Species table, moon phase, night generation, hung-moth effects, catching, finishes, save validation.
- `mothing.html`: rendering, input and screens. The card renderer moves here from `foil-card.html`.

They must sit in the root. `vercel.json` only serves root-level `*.js`, so a subfolder would work locally and 404 in production.

Saves go in `localStorage` under one versioned key, with export and import as a text code. Imported codes and shared links are untrusted, so both go through the same validator.

### Steps

Each step ends with something you can check.

1. **Rules.** Write `mothing-rules.js` and `test/mothing-rules.test.cjs`. Tests: same date and lure give the same visitors; more flame never removes a visitor; the last moth lasts until dawn; moon phase matches known dates; nights cap at three; a clock moved backwards grants nothing; bad saves are rejected without wiping a good one. Keep the simulation as a test that fails if the median guide takes under 14 or over 30 nights.
2. **Moths as data.** Turn the hard-coded luna moth into a function of wing outline, bands, palette, eyespots, body and antennae. Design all 12 and view them on one contact sheet, at card size and as silhouettes. **Stop here for your review.** If they look like recolours, the game does not work, and this is the cheapest point to find out.
3. **Finishes.** Split the foil into four levels. The plain card has to look good with no foil at all.
4. **The night.** Lantern scene, lure choice, arrivals, resting, leaving, catching, reveal. Drawn at the card's pixel scale. Bold moths circle close, shy ones stay dim.
5. **Guide and lantern frame.** Silhouettes, best finish, copies, and choosing the three to hang, with the effect on tonight shown in plain words.
6. **Saves and sharing.** Export, import, and a link that shows one card.
7. **Finish.** Keyboard control, reduced motion, phone layout, and a slower-night option that stretches the clock without changing the odds. One browser test plays a full night and reloads halfway through.
8. **Ship.** Home page link, `PROJECTS` entry in `sleep-os.html`, preview image, `docs/projects/mothing.md`, and links in both doc indexes. Then play it for a week before adding species.

Work on its own branch from `main`, not on `claude/fireworks-sound`.

## Left out on purpose

- **Accounts, trading and leaderboards.** They need a server and cheat protection. A changed clock can cheat this version, which is fine for a solo game.
- **Seasons.** Good for the second batch of species, but the guide would take a year to fill and the hemispheres disagree.
- **Notifications, streaks and anything paid.**

## Risks

- **Twelve moths that look alike.** The biggest one. Step 2 exists to catch it.
- **Sixty seconds may drag or rush.** Length is one constant, to be tuned by playing.
- **Lost saves.** Clearing browser data wipes a collection. The export code helps only people who use it, so the game should prompt for it once the guide reaches six species.
