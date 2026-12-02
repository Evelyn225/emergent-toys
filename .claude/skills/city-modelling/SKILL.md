---
name: city-modelling
description: How to build and change 3D things in ASCII City (props, furniture, street fixtures, building details, room models) so they render cleanly in its cell renderer. Use before adding or editing any model, shading function, LOD/distance cut-off or thin part (wires, poles, cords, rails) in city/*.js, and when something flickers, goes dashed, vanishes at a distance or faces the wrong way.
---

# Modelling in ASCII City

The city is drawn into a grid of character cells, not pixels: each cell has a glyph `CH`, glyph colour `COL`,
background `BG`, depth `ZB` and flags. Models are ray-cast per cell. Most visual bugs come from forgetting that a cell
is big: a whole cell is one ray, one colour, one depth.

To check the whole city against these rules, run `node tools/audit-models.cjs out.json [rooms|street]` (see its header).

After any change: `node tools/build-city.cjs` (the bundle `ascii-city.bundle.js` is committed and tests check it is
current), then look at it with the `city-visual-check` skill, then run the browser tests nearest the change
(`ls test/browser | grep -i <topic>`) plus `node --test test/city-bundle-current*.cjs test/bundle-parses*.cjs
test/city-render-costs*.cjs`.

## Building blocks

- `boxAt(x, y, c, s, hl, hw, z0, z1)`: a box centred at (x, y), long axis along (c, s), half-length `hl`, half-width
  `hw`, from height z0 to z1. Positions inside a draw callback are camera-relative (`vx, vy`); `(1, 0)` and `(0, 1)`
  are the usual headings.
- `drawBox(box, shade, intersect = rayBox)`: ray-casts the box. Other intersectors: `rayRod` (capsule; box carries
  `ax..bz, r`), `rayCopperDrum` (upright cylinder, via `drum(vx, vy, r, z0, z1, shade)`), `coveRayLathe` (a turned
  profile `[[height, radius], ...]`), `coveRayCapsule`, `homeRayEllipsoid`, `rayBeveledBay`.
- `drawRod(ax, ay, az, bx, by, bz, r, shade)`: a rod between two points.
- `drawShape(vx, vy, z0, hw, h, fn)`: a flat camera-facing billboard (`fn(i, u, z, du, dz, L)` per cell). Cheap; used
  for the far versions of things.
- `ROOM_MODEL(x, y, draw, [hl, hw, h])`: a prop in a room. `draw(vx, vy)` does the drawing; the array is its collision
  footprint.
- **Shade functions** `(i, t, L) => { BG[i] = C(base, level); set(i, ' ', 0); return true; }`. `HIT` holds the face
  (`HIT.face`), the hit position (`HIT.u, v, w`) and normal (`HIT.nx, ny, nz`). `L` is the light at that cell.
  `coveLight(nx, ny, nz)` is the standard shading from the normal; `coveMetal(i, L, nx, ny, nz, base)` is ready-made
  metal; `solid(base)` is a plain painted fill.
- **Colours:** `C(base, level)` with base one of `GRAY YEL RED BLUE WHITE TAXI GREEN SKIN WARM CYAN MAG BRICK ORANGE
  BLACK STONE WET` and level 0-15. `C(WET, 15)` is 255, which is `NONE` (no colour): stop WET at 14.
  `hazeTint(bg, target, alpha)` blends towards a palette colour.
- The bloom glows by palette base (`POSTFX_BASE_GLOW` in `post-fx.js`): WARM, YEL, RED, CYAN and similar glow fully,
  GRAY, BRICK, STONE and SKIN hardly at all. Pick the base with that in mind: a lit lamp in WARM glows, the same
  brightness in GRAY doesn't. Don't paint fake halos round lights (a drawn circle of glow); the bloom does that.

## Rules that prevent the usual bugs

1. **No shared faces with different shading.** Hits are worked out in double precision, so faces even a millimetre
   apart are fine: the nearer one always wins. Faces in exactly the same plane are not: which one shows comes down to
   rounding, cell by cell, and changes as you move, so if the two parts are shaded differently the surface speckles
   and flickers. This happens when parts overlap (two boxes sized to the same edge, back-to-back units placed closer
   than their depth, a side panel running up into a top that is as wide as it). Butt parts together instead of
   overlapping them, or nudge one face in by a millimetre. Two pieces painted with the same shade function (trim rails
   crossing) are harmless.
2. **Anything that can get thinner than a cell needs a line under it.** A ray only finds a part if it crosses the
   cell's single ray, so a cord, pole, rail or leg thinner than a cell comes out dashed, faint or missing. `drawBox`
   now handles this itself (`thinAxisOf` / `drawThinAxis` in `render.js`): any long thin box (both short sides under a
   third of the long one) that is thinner than a cell at its far end gets a solid one-cell line down its middle,
   painted by its own shade function with `HIT` set as `rayBox` would set it, before the part itself is drawn.
   `drawRod`/`rayRod` never get thinner than a cell anyway. The fallback skips shapes defined by `planes`, capsules
   carrying their own ends (`b.ax`), and anything with `b.noAxisLine`; give those a line yourself
   (`wireLine(...)`, or `cord()` in `city-sprites.js`). Don't decide per part from the midpoint's thickness: a long
   part can be thick at its near end and thin at its far end.
3. **Face the room.** Check which side of a model is its front against where the player stands. A cupboard or locker
   facing the wall shows only its back. In rooms built with `boxRoom(W, H)` the walls are the edge cells, so the
   inside runs about 1..W-1 by 1..H-1: something at y = H - 0.4 is inside the wall.
4. **Keep text on surfaces you will actually see.** Signs and numbers drawn with `wallText` are tested per cell. If
   something else decides whether the text should show (the apartment number moves onto the entrance canopy up close),
   make the decision once per object with the same distance test the other object uses, not per cell, or an oblique
   view shows half of each.
5. **Detail scales with distance.** Use `coveDetail(t, size)` / `coveGroove` for fine surface detail (flutes,
   panelling) so it fades out instead of aliasing into noise far off.

## Distance and LOD

- `lodScale()` is the player's Detail distance setting (0.5-3). Multiply every detail cut-off distance by it, or
  the slider won't affect that thing.
- Hand-overs dither rather than pop: `const keep = lodNear(d, D)` (1 near, 0 past the band, 18% of D wide), then
  `lodDraw(keep, () => near())` and `lodDrawRest(keep, () => far())`. The two draw complementary cells of a 4x4
  ordered pattern. Inside the band **both halves must fill their cells**: if the near model is thinner than a cell
  there (rule 2), its half draws almost nothing and the thing looks dashed. The street lamp's pole did this.
- Thin things that should read at a distance (wires) shouldn't fade at all: draw them out to `vis` and let the depth
  shading in `wireLine` darken them.
- Cull before building anything: `inView(vx, vy, r)` and a distance check against `vis`, and iterate spatial buckets
  with `forNear(bucket, fn)`.

## Where things live

- `city/render.js`: `drawBox`, `drawShape`, `drawArt`, LOD helpers (`lodDraw`, `lodDrawRest`, `lodNear`, `lodSkip`).
- `city/core.js`: palette (`BASES`, `C`, `NONE`), `HIT`. `city/screen.js`: `set`, `BAYER`.
- `city/post-fx.js`: bloom, rain streaks, colour grade, fog rays.
- `city/rooms.js`: `ROOM_MODEL`, `drum`, `solid`, `ROOM_DEFS`. Rooms by theme in their own files
  (`emergency-stations.js`, `dining.js`, ...).
- Outdoors: `city-sprites.js` (most street props), `street-lamps.js`, `kerb-fixtures-render.js` (poles and wires),
  `architecture*.js` and `residential*.js` (building details, canopies, signs), `cabin-cove.js` (the `cove*` helpers).
- Load order is `tools/city-manifest.json` (read by `tools/build-city.cjs`); a new file has to be added there.
