---
name: city-visual-check
description: Screenshot ASCII City from a chosen spot (place, room, camera, time of day, weather) and compare it with another commit side by side. Use after any visual change to the city (models, shading, LOD, post-effects, signs) to see it before reporting it done, and to find what is drawing a given cell when something looks wrong.
---

# ASCII City visual check

One script does it: `.claude/skills/city-visual-check/shoot.cjs`. It rebuilds `ascii-city.bundle.js`, renders through
WebGL in headless Chromium (software GL, so post-effects such as bloom are in the picture), and writes PNGs.
`--compare REF` also builds REF in a throwaway git worktree, so it never stashes or touches your working tree.

Write outputs to the session scratchpad, then `Read` the PNG to look at it.

```bash
S=<scratchpad>
# a place from the dev menu, at night in the rain, before/after against HEAD
node .claude/skills/city-visual-check/shoot.cjs --out $S/market --place "Night market" --tod 22 --weather rain --compare
# a room, camera placed by hand (x, y, heading, pitch), cropped
node .claude/skills/city-visual-check/shoot.cjs --out $S/fire --room firestation --word "FIRE DEPT" \
  --at 11.8,7.6,1.5708,0 --compare HEAD~1 --crop 0.1,0,0.9,0.8
# several views in one run
node .claude/skills/city-visual-check/shoot.cjs --out $S/lamp --place "Grand Hotel" --views '[[100,100,0,0.2],{"eval":"a+=0.5"}]'
```

The header comment of `shoot.cjs` lists every option.

## Getting the camera where you want it

- **World units are 10 m.** `px, py` position, `a` heading in radians (0 = +x, pi/2 = +y), `pitch` up/down
  (about -1 to 1). Distances in code (`vis`, `LAMP_3D`, `detailDistance`) are in the same units.
- **`--place REGEX`** matches a `devPlaces()` label (the dev menu): "Night market", "Grand Hotel", "Stadium",
  "Airport", "Casino", and so on. This is the most reliable way to land outdoors somewhere sensible.
- **`--room KIND`** calls `enterRoom(KIND, {word, ret}, spawn)`. Room coordinates are metres-ish grid cells from 0;
  `boxRoom(W, H)` puts the walls on the edge cells, so the inside runs about 1..W-1 by 1..H-1 (not 0..W).
- **Finding a thing in the world:** use `--eval` to search the data and stand by it, for example
  `ARCH_DETAILS.filter(o => o.kind === 'entrance-canopy')`, `poleSpans`, `STREET_ENTRANCES.zones`,
  `extras.filter(o => o.lantern)`. Then `shot.openSpot(x, y, nx, ny, dist)` gives open ground that distance away on
  the side the face looks out to (or null), and `shot.look(x, y)` turns to face it. Without that you often end up
  standing inside a building.
- Rendering in a room uses room coordinates; in the street, world coordinates. `mode` in the output says which.

## When something looks wrong: who drew that cell?

`--dump R0,R1,C0,C1` prints the glyph grid and depth (`ZB`) for a block of cells. A dashed or alternating depth
pattern in a column usually means an LOD dither or a model thinner than a cell. To find the drawer, wrap the draw
functions in the page and record which call changes that cell's depth:

```js
const i = ROW * cols + COL, hits = [];
for (const name of ['drawBox', 'drawShape', 'drawArt', 'drawRod', 'wireLine']) {
  const f = globalThis[name];
  globalThis[name] = function (...z) { const b = ZB[i], r = f.apply(this, z);
    if (ZB[i] !== b) hits.push([name, ZB[i], lodDither, new Error().stack.split('\n').slice(2, 5).join(' < ')]); return r; };
}
render(0); hits
```

## Habits

- Look at a before/after for every visual change and say what you saw. Without a comparison, "it looks fine" is a guess.
- Check the cases that change things: night (`--tod 22`), rain, fog, and both near and far for anything with an LOD.
- Crop to the area of interest. Full frames at this size shrink the detail away.
- If a shot shows nothing useful (the camera is inside a wall, or the wrong thing is in view), fix the camera before
  drawing any conclusion, and don't report a fix as verified from a shot that doesn't show it.
