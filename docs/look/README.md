# The 3D look

> **In short:** In Iso and Walk a map should look and feel exactly like its game: the same colours,
> the same light, the same behaviour by hour and by distance. Glade gets there with fixed rules,
> written on this page, and with its own shapes and pictures; it uses no game files. "Good" is judged
> side by side with the game. This page says how the picture is made, what good looks like, how it is
> checked, and what it may cost on target devices.

**Status: draft.** Being decided; see [Open](#open).

## What it is for

A person plans an island in Glade and then builds it in the game. The 3D views answer "how will
this look when I stand there?". The closer Glade's picture is to the game's, the more the plan can
be trusted.

## The yardstick

- The goal is the game's exact look and feel. A Glade picture next to a game picture of the same
  spot, in the same season, at the same hour and from the same camera, should read as the same
  place: the same greens, the same light, the same shadows.
- **Walk** is the game's own camera, so every reference shot can be matched from it.
- **Iso** is judged next to reference 15, a game picture from high up, with about as much of the
  island in view.
- Painted and modelled parts (the cut of a leaf, the bands of a cliff, items) are Glade's own. They
  are drawn to match, and they are the one place where "very close" is the target instead of "the
  same".

## The reference set

Fifteen pictures of Petit Planet. They are the game side of every comparison. They are kept outside
the repository and never go into it. This page and the roadmap name a picture by its number.

Shots 1 to 14 are calibration screenshots from the beta, taken on one test lawn with the figure
close and the sun low. They are the witness for shapes and sizes: how a leaf is cut, how round a
cliff's cap is, how tall a block stands beside the figure. Reference 15 is a spring picture from
high up, in full sun. It is the witness for colour and light.

| #   | File                                               | What it shows                                                                                                         |
| --- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 1   | `shot-01-fence-post-grid-calibration.jpg`          | Lawn, a fence, two raised blocks, by day, from the default distance                                                   |
| 2   | `shot-02-wooden-fence-posts-grass.jpg`             | The same, zoomed in: leaf shapes and a shadow's edge                                                                  |
| 3   | `shot-03-character-beside-grass-blocks.jpg`        | Zoomed out: deep lawn near the camera, light lawn far away, far cliffs in haze, the sky, the sun                      |
| 4   | `shot-04-terrain-calibration-field.jpg`            | From high up: soft lighter and deeper areas on the lawn, a river, a road                                              |
| 5   | `shot-05-log-fence-calibration-plot.jpg`           | A fence from the front, a pit in the lawn                                                                             |
| 6   | `shot-06-character-beside-raised-grass-blocks.jpg` | Raised blocks from the default distance, with the game's menus                                                        |
| 7   | `shot-07-grass-terrain-with-fence-posts.jpg`       | A pit, a paved path, a road                                                                                           |
| 8   | `shot-08-character-beside-terrain-pit.jpg`         | A pit with water, from above                                                                                          |
| 9   | `shot-09-grass-terrain-blocks-by-road.jpg`         | Raised blocks beside a paved path and a road, with the game's menus                                                   |
| 10  | `shot-10-character-behind-hedge-cliff.jpg`         | A raised block from the front: its grass cap and its face                                                             |
| 11  | `shot-11-stylized-grass-ground-texture.jpg`        | The lawn from very close: leaf shapes only                                                                            |
| 12  | `shot-12-stylised-foliage-tree-trunk.jpg`          | The lawn from very close, with a shadow across it                                                                     |
| 13  | `shot-13-character-beside-log-fences.jpg`          | As 1, from a little higher                                                                                            |
| 14  | `shot-14-fence-post-grid-calibration.jpg`          | As 13, at night                                                                                                       |
| 15  | `bright-lawn-farm-overview.webp`                   | A farm in spring from high up, on an even lawn in full sun. The yellow flower shapes on its lawn are paint, not lawn. |

## How the picture is made

These are Glade's rules for Petit Planet's look. They hold in Iso and in Walk, on every quality
step unless [what it may cost](#what-it-may-cost) says otherwise. Distances are in tiles and are
measured along the ground from the camera, not from the figure and not on the screen.

### The chain

```
 base colour   (the lawn's green)
   × light     (sun × shadow + fill)
   + haze      (by distance)
   + glow      (bright parts spread)
   → tone curve
   = the colour on screen
```

- Every step works in light values, not in screen values. A colour written as `#rrggbb` on this
  page is a screen value; it is turned into a light value before it is used, and the picture is
  turned back at the very end.
- The tone curve is the only step that shapes the whole picture. Nothing after it changes colour:
  no added contrast, no added saturation, no warm or cool cast, no dark corners.
- Example: the spring lawn's light green `#88b943`, in noon sun, comes out of the chain as
  `#bfe756`. That is the lawn of reference 15.

### The lawn's two greens

The lawn has two base colours, a light green and a deep green. Both change with the season and
with the hour.

| Season | Night, 00:00 to 05:00 | Day, 06:00 to 18:00   | Dusk, 19:00           |
| ------ | --------------------- | --------------------- | --------------------- |
| Spring | `#57c8a9` / `#41a09a` | `#88b943` / `#67963c` | `#57c8a9` / `#41a09a` |
| Summer | `#5ba65b` / `#358535` | `#81b247` / `#458c2d` | `#69be5e` / `#45983c` |
| Autumn | `#76a65b` / `#528535` | `#a8b247` / `#678c2d` | `#8cbe5e` / `#66983c` |
| Winter | `#65a773` / `#2f724d` | `#6cb052` / `#287a3a` | `#66b86f` / `#34834f` |

Each cell is light / deep. Between two columns the colours blend evenly with the hour: from 05:00
to 06:00, from 18:00 to 19:00, and from 19:00 to midnight. Spring's night and dusk greens are
Glade's, fitted on shot 14 (see [night](#night)); they are one blue-green, so at 21:00 the lawn
shows it whole although the table is still on its way from dusk to night.

- **The two greens mix by place.** A soft, cloud-like pattern lies on the ground and says, for
  every spot, how much of each green shows. The pattern is fixed to the ground: it does not move
  with the camera or with the hour. In spring the two greens are close, so the lawn is nearly
  even; in summer and winter they are far apart, so lighter and deeper areas show (shot 4).
- **Near the camera the lawn is deeper.** Close to the camera the lawn's colour is multiplied by a
  tint; with distance the tint fades to nothing. Example: in shot 3 the lawn at the figure's feet
  is deep green, and the lawn beyond the fence is light green.
- **One formula for everything that is grass.** The ground, every tuft on it, and the grass on a
  cliff's cap take their colour from the same two greens, the same pattern and the same tint. So
  there is no seam between them.
- **Rain deepens the lawn.** A wet lawn is darker and more saturated. Later; see [Open](#open).

- **The pattern's grain.** The pattern is soft-edged, like clouds seen from above: large areas,
  with smaller wisps inside them. It has no straight line, no repeat that the eye can find, and no
  hard step between the two greens.

Not yet settled: how large the pattern's areas are. Drawn now: about 8 tiles across, with wisps
of about 2 tiles, from shot 4; the [pattern sheet](media/look-2.8-pattern.png) shows 4, 8 and 12
tiles to pick from.

- **Far off the lawn is even.** Along the ground from 40 tiles from the camera to 75 the pattern
  fades, and past that the two greens are one even blend, as light as the lawn is on average.
  Example: the whole island in Iso is one calm green, while close in and round the figure in Walk
  the lighter and deeper areas show whole. The game shows its lawn light and even far away.
- **Snow keeps its white lawn.** Under snow the lawn's two colours are the snow's two whites, not
  the table's greens.
- **Handed over in the noon sun.** The land's colours are written as they look in the noon sun
  (the chain's asLit). The lawn's two greens are handed over that way: each is worked through the
  chain for a flat lawn in the noon sun, so `#88b943` goes in as `#bfe756`. The chain works such a
  colour back to its base colour with the same noon light, so it lights the table's greens at
  every hour. The flat test lawn of the [check values](#check-values) takes base colours, and its
  green goes in as it is.

The tint, measured on shot 3: the lawn up to 10 tiles from the camera is about 0.7 as bright as 20
tiles off, and greener; between 12 and 20 tiles it turns light; by 22 tiles the tint is gone. Its
colour is not settled: the [tint sheet](media/look-2.8-tint.png) shows a fainter tint, today's
`#adc29e` and a deeper one from the spot of shot 3.

### Grass detail by distance

The lawn's texture is not a painting. It is the flat lawn plus many small tufts, so it is set by
rules.

**What a tuft is**

- A tuft is a small flat card, about a fifth of a tile wide, cut in a leaf shape with rounded
  lobes. The cut is Glade's own picture, drawn to match shot 11.
- A tuft always faces the camera, and each one is turned by its own chance angle, like a leaf
  dropped on a table. So no two neighbours line up, and no row or grid shows.
- A tuft has one flat colour: the lawn's colour at the spot where it stands, at most 3.5 % lighter
  or darker, by chance. It has no shading of its own inside.
- A tuft takes light like the ground under it, tilted by a small chance amount. So two neighbours
  in the same sun differ a little in brightness, and that is all that tells them apart (shot 11).
- A tuft catches shadows and casts none.
- The [creases](#shadows-cloud-shadows-and-creases) rule holds between tufts too. Seen from close,
  the gaps between tufts are a little darker than their tops, which gives the lawn its soft depth
  (shot 2).

**Where tufts stand**

- Tufts are scattered, not placed on a grid: each sits at a chance spot inside its patch of
  ground, a hair above the lawn.
- Near the camera there are enough tufts to cover the lawn about one and a half times over, so
  they overlap and the flat ground hardly shows between them.
- No tuft stands under an item, on a path, on a road or in water. The lawn is flat there. Under an
  item means under a part of it that stands on the ground: a post, a foot, a trunk. Round it the
  grass grows up to its foot and its leaves overlap it (shot 12).
- **Tufts depend on the distance from the camera, and on nothing else.** Up to 15 tiles from the
  camera they stand at full number. From there they thin out in steps: three quarters, a half, a
  quarter, an eighth. Beyond 42 tiles there are none, and the lawn is the flat ground alone.
- A tuft that is thinned out shrinks away; it does not pop.
- The rule is the same for the whole picture, in Iso and in Walk, at every zoom. Zooming the lens
  does not move the camera, so zooming does not change where tufts stand.
- Example: from Iso zoomed out, the camera is more than 42 tiles from every part of the lawn, so
  the whole lawn is even from edge to edge. From Walk, the lawn around the figure, 10 tiles from
  the camera, shows its leaves, and the lawn far behind the figure does not.

Not yet measured: the full number of tufts (proposed: 32 on a tile, from shots 2 and 11).

### Movement

- **Cloud shadows drift.** They move slowly over the island in one direction, all day. This is
  the movement a person sees most.
- **The lawn stands still on a calm day.** Tufts do not sway, and they do not bend under the
  figure's feet.
- **In strong wind, light runs over the lawn.** Bands of slightly brighter grass travel across the
  lawn with the wind, one after another, and the tufts' light ripples as they pass. The tufts
  themselves still do not move. Later, with weather; see [Left out](#left-out).

Not yet measured: how fast cloud shadows drift (proposed: two thirds of a tile a second).

### Light by hour

The sun rises at 06:00 and sets at 18:00. From 19:00 to 05:00 the moon is the light. Colours blend
evenly between the hours of the table.

| Hour           | Sun or moon | Fill from the sky | Fill from the side | Fill from below |
| -------------- | ----------- | ----------------- | ------------------ | --------------- |
| 19:00 to 05:00 | `#8f9bb2`   | `#7d8fb2`         | `#7d8fb2`          | `#293d66`       |
| 06:00          | `#b2a66b`   | `#8ea6b2`         | `#8fa6b2`          | `#335566`       |
| 07:00          | `#e6ca73`   | `#b8cfe6`         | `#a3becc`          | `#66583d`       |
| 10:00 to 14:00 | `#e6dab8`   | `#a1bee6`         | `#a3b7cc`          | `#525f66`       |
| 17:00          | `#e6c9a1`   | `#e6ad73`         | `#ccad8f`          | `#66553d`       |
| 18:00          | `#e6b08a`   | `#e6a15c`         | `#cca37a`          | `#664833`       |

- **The sun.** A surface that faces the sun takes the sun's colour times 2.23. A surface turned
  away takes less, in proportion to how far it is turned; a surface that faces away takes none.
  There are no steps in this: the light falls off smoothly. The strength is the same at every
  hour, for the moon too; only the colour changes. Daylight is a warm cream, not white.
- **The fill.** Every surface also takes fill light, times 1.2: the sky's colour when it faces up,
  the side colour when it stands upright, the colour from below when it faces down, and a smooth
  blend between. The fill is what lights a shadow.
- A base colour takes the sum of the two.

### Night

At night the island stands in blue moonlight, as in shot 14. Nothing new is drawn for it: the
chain lights night colours with the moon. The rules are tested in Petit Planet's
`tests/planet/night.test.ts` and, for the faces, `tests/planet/cliff-face.test.ts`.

- **The moon** is the light of the table from 19:00 to 05:00: `#8f9bb2`, a blue-grey, at the
  sun's strength. As light it is 0.46 as bright as the noon sun's cream.
- **The lawn is blue-green.** In spring its two greens at night are the sea greens of the
  table, `#57c8a9` and `#41a09a`. In the moonlight they show as a blue-green with as much green
  as blue and little red: `#3fc4c4` and `#29a0b6` on a flat lawn, about 0.6 as bright as at noon.
  Near the camera the near tint makes the lawn deeper and greener, as by day. The ground, its
  tufts and a cliff's cap share it, as at every hour.
- **Cliff faces are purple.** The night has its own face colours, written as they would look in
  the noon sun, like the day's. They are the day's, all turned by one grade, fitted so that the
  low block's face of shot 14 shows as there: `#2f3065` in the moonlight, under its cap (shot 14:
  `#2e3261`). So a tall face keeps its stripes, in the same order of lightness, as a blue-violet,
  as the far cliffs of shot 14 are.
- **Shadows stay.** A shadow at night takes the moon away and keeps the fill, as by day: on the
  lawn a deeper blue-green (`#1c7c84` under the light green), never near black.
- **Dawn, noon and dusk do not change.** The night's colours belong to the Night stop (21:00)
  and the lawn's dusk and night columns. The Dawn (07:00), Day (12:00) and Dusk (16:30) stops
  show none of them; between Dusk and Night the colours blend with the hour.

### Shadows, cloud shadows and creases

- **A shadow takes away the sun and nothing else.** A shadowed spot keeps its fill light. So a
  shadow has no colour of its own: on the lawn by day it is the lawn's green lit by the blue sky,
  which is a deeper, cooler green, never grey and never near black. Example: the spring lawn's
  light green in noon shadow is `#569d35`.
- A shadow's rim is soft, and softer the farther the shadow falls from the thing that casts it.
- Shadows are drawn up to 67 tiles from the camera. Near that distance they fade out.
- **Cloud shadows.** Large, soft cloud shadows drift over the island with the wind, one pattern
  about 83 tiles across. Under one, the sunlight is a little weaker; between them the ground is a
  little brighter. They fall on everything alike: lawn, cliffs, paths and items. They are weakest
  at dawn and at dusk. These are the "areas of slightly brighter light" on the lawn of reference 15.
- **Creases.** Where two surfaces meet, up to 1.3 tiles around the corner, the fill light is
  dimmed. Sunlight is not. So a crease in full sun stays bright, and a crease in shade goes
  darker.
- **Under a cliff's cap** the face is in the cap's shade. The cap holds off part of the sun, as
  far down as its overhang's shadow reaches; its leaves let the rest through, so the face keeps
  its colour (shot 13). Just under the cap the fill is a little dimmed, as in a crease.

Not yet measured: how much a cloud shadow dims the sun (proposed: enough that open lawn in sun
varies by about 6 % in brightness, as in reference 15).

### Haze

- Nothing is blurred by distance, in Iso or in Walk. Far things lose contrast and take on the
  haze's colour instead.
- Up to 42 tiles from the camera there is no haze. From there it grows with distance, more for
  low ground than for high ground.
- The haze's colour changes with distance through three stops, at 50, 67 and 100 tiles. The first
  stop can cover at most half of what lies behind it.

| Hour           | At 50 tiles | At 67 tiles | At 100 tiles and beyond |
| -------------- | ----------- | ----------- | ----------------------- |
| 19:00 to 05:00 | `#003366`   | `#001933`   | `#003366`               |
| 07:00          | `#00331a`   | `#003322`   | `#1e986f`               |
| 10:00 to 14:00 | `#00274c`   | `#004080`   | `#1a8cff`               |
| 17:00 to 18:00 | `#7f2000`   | `#7f2000`   | `#ff4000`               |

- A second, thin haze lies low over the ground and is seen only far away and toward the horizon.
  It is ten times thicker at dusk than by day, and its colour differs toward the sun and away
  from the sun.
- The sky itself takes only the second haze. Until that haze is built, the sky takes this haze's
  far colour low down at dusk ([the sky](#the-sky)).

Not yet measured: how fast the haze thickens. Proposed, from shot 3: about 40 % at 67 tiles, 55 %
at 83 tiles and 90 % at 167 tiles, by day.

### The sky

Glade draws the sky's stars, sun and clouds as its own shapes, made by formulas: no pictures. The
formulas are in `packages/render/src/sky.ts`, and the sky's shader is the same, line for line.
Angles are degrees, up from the horizon the viewer sees (on the curved world it lies a little below
level) and round it by the compass. The numbers are Petit Planet's (`look/planet.json`, each
preset's `sky`).

- **Colour.** From the horizon up, the sky goes from a pale cyan through a middle blue to a deep
  blue, each shown as written: the chain leaves the sky's own colours as they are.

  | Stop of the day        | At the horizon | Middle             | Top                         |
  | ---------------------- | -------------- | ------------------ | --------------------------- |
  | 07:00, 12:00 and 16:30 | `#b5e7f1`      | `#2893c9`, 9.5° up | `#1a6fb0`, 30° up and above |
  | 21:00                  | `#4dacf6`      | `#2887dd`, 4° up   | `#0e153f`, 22° up and above |

  Between the stops the colours blend by the hour, as the rest of the look does.

- **Haze on the sky, by the hour.** Low down the sky takes the far colour of the
  [haze](#haze) (its last stop), all of it at the horizon and none 10° up. How much goes by the
  hour: none from 19:00 to 14:00, then more each hour to all of it from 17:00 to 18:00, and none
  again by 19:00. So at dusk far land in the haze and the sky over it meet in one orange, and there
  is no orange rim under a blue sky.
- **In Iso the sky is the same sky.** It shows only when the view is tilted low. Under the
  horizon lies the sea, which takes the sky's colour toward the horizon
  ([the sea is the backdrop](#the-sea-is-the-backdrop-iso)).
- **Stars.** Small gold four-pointed stars, `#f6d38a`, by day and night. The sky is cut into
  patches 6° on a side, in rows up from the horizon; 45 % of them hold a star, at a chance place
  in the patch, a little turned. A star is 0.35° to 0.9° across, most of them small. Its four
  points are straight up, down and to the sides; between them its sides curve in, to about a
  third of the points' reach on the diagonals.
- **The sun.** A round disc 2.4° across, from `#fff7dc` in its middle to `#ffd48f` at its rim. A
  glow of `#ffe9b8` is added to the sky round it: 0.55 of that colour at the rim, a twentieth of
  it 3.5° past the rim. It stands at 13° by the compass, 9° up: the sky's own place for it, not
  where the light comes from (see [the sun's path](#open)). It shows from 06:00 to 18:00, and
  fades out between 18:00 and 19:00 and in between 05:00 and 06:00.
- **The sun's shape** is one setting, `sky.sun.shape`. It is `round`, the only shape today. In
  the game the paw of shot 10 is a cosmetic option; it can be added as one more shape.
- **Clouds.** Twelve small flat clouds round the sky, one in each slice of 30°, at a chance place
  in it, 8° to 14° up: over the far cliffs. Each is 1.4° to 2.6° across and about a third as tall,
  flat underneath with two puffs on top, `#eef6fa` at 60 % cover (by night `#8a96cc` at 50 %).
  They drift round the sky 3° a minute.

### Glow and the tone curve

- **Glow.** Bright parts of the picture spread a soft glow around them. The glow is what makes
  the air of the picture look soft and warm.
  - **What glows.** For each of red, green and blue, the part of a light value above 0.8 gives
    0.4 of itself: `0.4 × max(0, x − 0.8)`. A light value above 13.6 counts as 13.6.
  - **How far it spreads.** That glow is blurred four times, each time on a smaller copy of the
    picture: 256, 128, 64 and 32 rows tall. The four blurs are added with the shares 0.3, 0.3, 0.2
    and 0.2. So a third of the glow hugs the bright thing, and a fifth of it is a wide soft veil,
    about a tenth of the picture across. Proposed: each blur is a soft one of a few pixels on its
    copy ([open](#open)).
  - **Where it goes.** The sum is added to the picture at full strength, before the tone curve.
  - Examples at noon. A white wall in the sun has a light value near 1.76, so it sheds a glow of
    0.38: the lawn beside it is visibly lifted. Dry sand in the sun reaches 1.43 in red, so the
    beach glows warm, 0.25 in red and nothing in blue. The sunlit spring lawn is near 0.95 in
    green and glows by 0.06, about 3 %. Foam and the sun glow most.
  - Glade today draws a fainter glow than this. On [Step 1](#what-it-may-cost) there is none.
- **The tone curve.** Each of red, green and blue goes through the same curve. For a light value
  `x`, the value on screen is

  `(1.3·x² + 0.05·x) / (x² + 0.5·x + 0.15)`

  The curve darkens the darkest tones a little, leaves the middle almost alone and flattens the
  brightest. Points on it: 0.05 gives 0.03; 0.18 gives 0.19; 0.5 gives 0.54; 1 gives 0.82; 1.78
  gives 1, which is white.

### Water

Ponds, rivers and the water in a pit (line 9). Inland water takes its colour from its depth, by
the same sum as [the sea](#the-sea-and-the-shore), with its own numbers. Depths are in tiles (a
tile is two units).

Not built yet. Until Look 4.5 is built, Glade draws the water that was fitted by eye to shots 4
and 8: a see-through green with a dark slate deep colour. Shots 4 and 8 stay the test: the rebuilt
water replaces today's only when a person finds it closer to them.

```
 the bed, as lit   × let-through
 + water's light   × cloudiness
 = the water's own colour
   then reflection, haze, glow, tone curve
```

- **The way through the water** is the sea's: `way = depth × (1 + 1 / s)`, in tiles, with `s` the
  sine of the angle at which the view meets the water.
- **Let-through.** For each of red, green and blue it is `e^(−k × way)`, with `k` 1.13 for red and
  0.57 for green and for blue. The water takes red out twice as fast, so a bed under water turns
  green, then deep green, then dark teal. Example from Iso: half a tile of water lets through 27 %
  of the red and 52 % of the green and blue; 1 tile lets through 7 % and 27 %; 2 tiles 1 % and
  7 %.
- **Cloudiness** is `(1 − let-through) × c`, with `c` 0 for red, 0.305 for green and 0.266 for
  blue.
- **The water's light.** Unlike the sea's, it is the real light of the hour:
  `0.08 × the sun's colour × the sine of the sun's height + 0.19 × the fill from the sky`, with
  the colours of [light by hour](#light-by-hour). In a shadow the sun part falls away.
- **The bed** is whatever lies under the water, lit as ground is, with the shadows that fall on
  it. A cliff's face that goes down into the water is seen through more and more water, so it
  darkens downward by the same rule.
- **Deep water is a dark teal.** Past about 4 tiles of depth nothing of the bed is left: at noon
  the water is `#002e32`. A pond is rarely that deep, so a pond is mostly its bed's colour, made
  greener and deeper.

What a person sees at noon, over a bed of the lawn's light green (`#bfe756` in the sun):

| Depth        | From Iso  | From Walk | From Iso, bed in shadow |
| ------------ | --------- | --------- | ----------------------- |
| 0.25 tiles   | `#90d74d` | `#79ce49` | `#368832`               |
| Half a tile  | `#63c446` | `#41b041` | `#217430`               |
| 1 tile       | `#279a3c` | `#0e7537` | `#0a542d`               |
| 2 tiles      | `#035835` | `#003c32` | `#01322b`               |
| 4 and deeper | `#003232` | `#002f32` | `#00232b`               |

- **Seen from low down the water is darker.** The way through it is longer, so less of the bed
  shows: the table's Walk column. No other rule is needed for it.
- **The sky in the water.** As on the sea, with a power of 8: the share of the mirrored sky is
  `0.02 + 0.98 × (1 − s)⁸`. That is 2 % from Iso, 3 % from 25°, 11 % from 15°, 23 % from 10° and
  49 % from 5°.
- **The surface is level.** There are no waves. Two layers of fine ripples drift over it, one with
  a pattern 6.7 tiles across at 0.13 tiles a second, one 16.7 tiles across at 0.8 tiles a second,
  the other way. They tilt the surface by at most 8° and show only in the mirrored sky: from a low
  view the sky in the water wavers between 2 % and 8 %. On a river the ripples run with the
  river, at most 0.8 tiles a second.
- **Soft round lighter patches** on the bed, where the water is 0.42 to 1 tile deep, and whole
  from 0.56 to 0.85. So they show on the sloping banks and on a face under the water, as on the
  band under a pit's face in shot 8, and not on a level bed a full tile down. The pattern is 4.4
  tiles across and changes fully about every 2 seconds. At its brightest a patch adds 0.8 × the
  sun's light on the bed, seen through the water as the bed is. There are none in a shadow.
- **No foam, no lines.** Inland water has no foam, no light lines, no glints and no sparkles.
- **The edge is soft.** Where the view passes through less than 0.17 tiles of water, the water is
  see-through in proportion. So water meets its bank without a line.
- **Wet banks.** The bed and the bank, up to a third of a tile above the water, are wet: deeper
  and richer, as [wet sand](#the-beach) is. Proposed strength: 0.8 of the wet sand's
  ([open](#open)).
- **In a pit, the cliff's face shows above the water.** Over water a cliff's cap is cut short, so
  that its lowest leaves end 0.25 units over the surface. It is never cut to less than a sixth of
  a whole cap. A pit one level deep with water at the lawn's level, as in shot 8, shows a strip
  of face 0.25 units tall.

### The sea and the shore

The sea round the island, and the beach where the two meet. Distances are in tiles from the
waterline, the line where still water meets the sand: "out" is toward the open sea, "in" is toward
the land. Depths are in tiles too (a tile is two units). On Glade's map the waterline is the map's
edge, where the beach ends.

Built (issue #125), but for the open sea's slow swell ([waves](#the-sea-and-the-shore), below).
The rules are Petit Planet's `render3d/sea-look.ts`, the numbers its look's `shared.sea`; the
lace's pattern and the crests' profile are Glade's own.

**The sea's colour comes from its depth.** Nothing is painted by the distance from the shore. Each
spot of the sea is worked out from how much water the view passes through there:

```
 the bed, as lit   × let-through
 + water's light   × cloudiness
 = the sea's own colour
   then reflection, glow, tone curve
```

- **The way through the water.** `way = depth × (1 + 1 / s)`, in tiles, and never more than 83.
  `s` is the sine of the angle at which the view meets the water: 1 from straight above, 0.77 from
  Iso's 50°, 0.41 from Walk's 24.5°. So from a low view the same water looks deeper.
- **Let-through** is how much of the bed's colour the water lets pass. It is read from a strip of
  nine evenly spaced colours, at the place `1 − e^(−0.1875 × way)` along the strip, blended as
  light values: `#ffffff`, `#d5ffff`, `#a4fefe`, `#72eaf5`, `#41c7e1`, `#1999c0`, `#036995`,
  `#003958`, `#000203`. The water takes the red out first, so sand under shallow water turns mint,
  then turquoise. Example from Iso: under 1 tile of water the bed keeps `#7eeef7` of its colour,
  under 3 tiles `#08749e`, under 5 tiles almost nothing.
- **Cloudiness** is how much of the water's own light shows. It is read the same way, at the place
  `1 − e^(−0.225 × way)`, from nine greys: `#000000`, `#444444`, `#777777`, `#9b9b9b`, `#b7b7b7`,
  `#cccccc`, `#dedede`, `#ececec`, `#f1f1f1`. As a light value the last one is 0.88. Example from
  Iso: 0.16 under half a tile of water, 0.62 under 2 tiles, 0.86 under 5.
- **The water's light** is `0.56 × the water's sky colour + 0.05 × the water's sun colour`, both of
  the hour, from the table below. It is a light value as it stands: the sun and the fill of
  [light by hour](#light-by-hour) do not multiply it. In a shadow the sun part falls away, and
  under a cloud's shadow as much of it as the cloud takes.
- **The bed** is wet sand ([the beach](#the-beach) below), lit as the beach is: the sun, the fill,
  and the shadows that fall on it.

| Hour           | The water's sun colour | The water's sky colour | Deep sea, on screen |
| -------------- | ---------------------- | ---------------------- | ------------------- |
| 23:00 to 01:00 | `#00d9d9`              | `#00687d`              | `#005162`           |
| 05:00          | `#00bccb`              | `#00687d`              | `#004d60`           |
| 06:00          | `#69da9a`              | `#008995`              | `#086d70`           |
| 07:00          | `#bbff00`              | `#00cbcb`              | `#1aa69b`           |
| 10:00 to 14:00 | `#00ff70`              | `#00a5e0`              | `#0089ae`           |
| 17:00          | `#ff7300`              | `#265858`              | `#353731`           |
| 18:00          | `#ff8800`              | `#405a5a`              | `#403a32`           |
| 19:00          | `#00cbcb`              | `#00677d`              | `#004f60`           |

Colours blend evenly between the hours of the table.

- **Deep sea.** Where the water is deeper than about 6 tiles the bed is gone and the cloudiness is
  full. So the open sea is one colour, 0.88 × the water's light: the last column. It is a teal blue
  by day, a green teal at dawn, a dark warm grey at dusk and a dark teal at night. A shadow on deep
  sea is faint: at noon `#007aac` beside `#0089ae`.
- **The bed's shape.** From the waterline the sand runs on under the water and falls away:
  `depth = 0.12 × d + 0.033 × d²` for a spot `d` tiles out, to 6.2 tiles deep at 12 tiles out, and
  level from there. Proposed: the game's own slope is not known ([open](#open)).

What a person sees from Iso, by the two rules together:

| Tiles out  | Depth | At 12:00  | At 16:30  |
| ---------- | ----- | --------- | --------- |
| 1          | 0.15  | `#ebbc83` | `#e49547` |
| 2          | 0.37  | `#dbbf8d` | `#d3974c` |
| 3          | 0.66  | `#bdc39b` | `#b59954` |
| 4          | 1.0   | `#90bfa6` | `#8c935a` |
| 5          | 1.4   | `#59b6ad` | `#5e865d` |
| 6          | 1.9   | `#2aabaf` | `#3d775d` |
| 8          | 3.1   | `#0396b1` | `#2c5c5b` |
| 10         | 4.5   | `#008eb0` | `#2d5057` |
| 12 and out | 6.2   | `#008bae` | `#2e4c55` |

So at noon the sand shows through the first 3 tiles, the water is mint and turquoise from 4 to 6,
and teal blue from 8 tiles out to the horizon. No band has an edge: the colour changes smoothly
because the depth does.

**The sky in the sea.** The sea mirrors the sky, a little from above and wholly at the horizon.

- The share of the mirrored sky is `0.02 + 0.98 × (1 − s)⁹`, with `s` as above. That is 2 % from
  30° up to straight above, 3 % at 25°, 9 % at 15°, 20 % at 10°, 45 % at 5°, 73 % at 2° and all of
  it at 0°.
- The sea's colour is its own colour and the sky's, mixed by that share. The sky's colour is taken
  where the mirrored view points: the sky's colours of [the sky](#the-sky), without its sun, stars
  and clouds.
- So at the horizon the sea is exactly the sky's colour at the horizon. There is no line where the
  sea ends, at any hour.

**How the sea is lit.** Only as above: the water's light is its own, the bed takes the sun, the
fill and shadows, and the sky is mirrored. The sea has no shading of its own and no sparkles.
After that the sea goes through the chain as everything does: [haze](#haze) in Walk (none in Iso,
see below), [glow](#glow-and-the-tone-curve), tone curve.

**Waves.**

- **The open sea is nearly flat.** Not built yet: Glade's open sea is flat. A slow swell, at
  most 0.07 tiles high near the shore and half that from 25 tiles out. Its pattern is 8 tiles across and takes 20 seconds to come round. It
  bends the mirrored sky a little and shows only from a low view.
- **Shore waves.** Within 14 tiles of the waterline, and at full strength within 11, waves roll
  in. Their crests follow the shore's outline, 3.4 tiles apart, and move in at half a tile a
  second: one reaches the sand every 6.8 seconds. A crest is at most 0.2 tiles high. Crest lines
  bend gently, by up to 2.7 tiles over a stretch of about 90 tiles, so they are never ruled lines.
- **The water's edge moves.** Each wave pushes the water's edge up the sand, at most 1.2 tiles in
  from the waterline, and lets it fall back to at most half a tile out.
- **A soft shadow under each crest.** Where the water is deeper than half a tile, the bed under a
  crest is up to half as bright.

**Foam.** Foam is a white, `#f3f3f3`, lit as the ground is (sun, shadows, fill) and with 1.25 ×
the water's light added, so foam in shade is a pale blue, never grey. In the noon sun it is white;
in noon shade `#b0def5`; at 16:30 in the sun `#fbefdd`. There are three kinds, all within 10
tiles of the waterline:

- **On the crests:** a thin broken line on the front tenth of each wave.
- **The run-up:** a sheet of foam that each wave carries up the sand. It breaks into lace and
  thins as it climbs, and it reaches as far as the water's edge does.
- **Along the waterline:** a band of lace that is always there, thickest from the waterline to 1.5
  tiles out and gone by 7 tiles out.
- Foam lies on water only. Where the water is thinner than 0.08 tiles the foam fades out with it.
- The bed under foam is up to three quarters darker: foam casts a shadow down.
- The lace is Glade's own pattern, with holes from half a tile to 2 tiles across. It drifts with
  the wave that carries it.

**Light patches on the bed.** The soft round lighter patches of [water](#water), on the sea's bed.

- They show where the water is 0.25 to 2.1 tiles deep, and whole from 0.7 to 1.6. So they form a
  ring in the shallows, about 1.5 to 6 tiles out, and never show on the open sea.
- The pattern is 4.6 tiles across and shimmers: it changes fully about every 2 seconds.
- A patch is sunlight (or moonlight) gathered on the bed: at its brightest it adds 1.3 × the sun's
  light on the bed. It is seen through the water, so it takes the let-through as the bed does.
  There are none in a shadow.

**The water's edge is soft.** Water thinner than 0.08 tiles is see-through in proportion: half as
thin, half as visible. At the very edge there is nothing, so the edge is never a line.

#### The beach

- **Sand is one colour**, `#de9e75`, a warm peach, at every hour and in every season. The light
  does the rest: in the noon sun it shows as `#f8d5a5`, in noon shade as `#a08374`, at 16:30 in
  the sun as `#f2b162`. Proposed: the exact peach is checked on a picture of the game
  ([open](#open)).
- **Wet sand is deeper and richer.** For each of red, green and blue, as a light value `c`, wet
  sand is `c × (0.5 + 0.5 × c)`. For the sand's peach that is `#d0845b`: in the noon sun
  `#f2bb7e`.
- **Where the sand is wet.** Dry from 2.1 tiles in from the waterline; evenly wetter from there to
  1.1 tiles in; fully wet from there out, and under the water. This band does not move with the
  waves.
- **The shine follows the water.** Where the water's edge has just been, the sand shines: it
  mirrors the sky faintly, 3 % from above and more from a low view, as the sea does. The shine
  follows the edge up and down the sand and fades within a second after the water leaves. Sand
  under water does not shine; the water over it does.
- **Grain.** The sand's fine grain is Glade's own and fades out over the wet band.
- **No step, no wall.** The beach runs on under the water as the bed. At the waterline the water
  has no depth and shows the wet sand under it, so the two meet without a line.
- **Glade's beach is flat.** In the game the beach slopes down into the sea, and sand is wet by
  its height over the water. Glade's beach is flat, because the map is, so the sand is wet by its
  distance from the waterline instead; the numbers above are the game's on its own slope.

#### The sea is the backdrop (Iso)

In Iso the island stands in open sea, and the sea is all there is behind it.

- **To every edge.** The sea runs out to every edge of the view, at every zoom and every tilt
  Iso goes to. Nothing else lies behind the island: no backdrop colour, no fade to white or to any
  pale colour, no fade toward the view's edges and no dark corners.
- **Deeper with distance, by its depth.** From the waterline the sea goes from sand through mint
  and turquoise to the deep sea's colour of the hour by 12 tiles out, as in the table above. From
  there it is that one colour to the edges of the view.
- **No haze on the sea in Iso.** The island takes haze past the map as before; the sea takes none.
- **At Fit no sky shows in the sea.** Iso opens looking 50° down through a lens of 35°, so the
  view meets the water at 32° or more everywhere, and the mirrored sky is 2 % of the sea's colour.
  Example: at noon all four corners of the view are the deep sea's `#0089ae`.
- **Tilted low, the sea meets the sky without a band.** Lower than about 28°, the top of the view
  meets the water at under 10°, and the far sea takes more and more of the sky's colour, by the
  rule above. At Iso's lowest tilt (15°) the horizon is in view: the sea there is exactly the
  sky's colour at the horizon, and above it is the sky of [the sky](#the-sky), as in Walk. No row
  of the picture differs from the next by a step.
- **Calm from far.** Seen from far, a foam line or a patch thinner than a pixel and a half blends
  into an even, fainter tone. Nothing flickers when the view moves.
- **Clouds' shadows are faint on the sea**, as any shadow on deep water is.

Walk has the same sea. There the world is curved, so the sea turns away toward the horizon and
takes the sky sooner; it takes the [haze](#haze) as the land does.

### Items

Items and plants are built from simple parts, each in one colour. Their shaded side is a deeper
tone of their own colour, at every hour: never grey and never near black. Shot 5's posts show it:
pale tops, brown sides, a deeper brown on the side away from the sun, about two thirds as light as
the side in the sun.

- **Colour strips.** Each colour has its own strip, from the colour itself in the sun down to its
  deep end in the shade. The deep end is the colour with its lightness times 0.65 and its
  colourfulness times 0.8, its hue kept (in OKLab). So the deep end is darker and, for its
  lightness, more colourful than the colour: wood `#b07d52` ends in `#664121`, stone `#b9b2a6` in
  `#676259`, leaf `#62a34c` in `#2b5b19`.
- **The sun** lights an item as the chain lights everything: its colour at the hour, shadows and
  cloud shadows.
- **The fill** lights the deep end with its brightness only, not its colour. Taken whole, its blue
  turned a grey stone blue-grey (`#525b62` at noon) and bark near black at night (`#181313`).
- Both are set so that at noon an item's top shows its colour as written, and its side away from
  the sun its deep end. At other hours both follow the light: at night the deep end is about four
  fifths as light as at noon.
- Haze and glow come after, as on everything else.
- The two numbers are the look's `objects.shade`. Tests: Petit Planet's
  `tests/planet/item-light.test.ts` (a wood, a stone and a leaf at the four stops, and shot 5's
  posts), the catalog's tests (every colour of every base item) and
  `packages/testkit/three/items.browser.test.ts` (the same, as the graphics card draws it).

### Check values

Worked through the chain by hand, for a flat lawn at noon with no haze, no glow and no tint. A
build that follows the rules lands on these within a small margin.

| Lawn                | Sun 45° up, in sun | Sun 60° up, in sun | In shadow |
| ------------------- | ------------------ | ------------------ | --------- |
| Spring, light green | `#b5e150`          | `#bfe756`          | `#569d35` |
| Spring, deep green  | `#89c545`          | `#94ce4a`          | `#387b2d` |
| Summer, light green | `#acdc57`          | `#b7e35c`          | `#4f973a` |
| Summer, deep green  | `#52bb2e`          | `#5bc432`          | `#1e711d` |

Reference 15 shows `#b0d858` on its open lawn and `#c2e75e` on its sunlit plateau.

The sand and the sea, worked the same way: a flat beach and the sea seen from Iso's 50°, with no
haze, no glow, no foam, no patches and no mirrored sky (which adds 2 % of the sky's colour). At
12:00 the sun is 60° up; at 16:30, Glade's Dusk stop, 28° up.

| Part                   | At 12:00  | At 16:30  |
| ---------------------- | --------- | --------- |
| Dry sand, in sun       | `#f8d5a5` | `#f2b162` |
| Dry sand, in shadow    | `#a08374` | `#d17739` |
| Wet sand, in sun       | `#f2bb7e` | `#ec9444` |
| Water half a tile deep | `#d0c194` | `#c8984f` |
| Water 1 tile deep      | `#92bfa6` | `#8d9359` |
| Water 2 tiles deep     | `#24a8b0` | `#39745d` |
| Water 4 tiles deep     | `#0191b1` | `#2d5459` |
| Deep sea               | `#0089ae` | `#2e4a54` |
| Deep sea, in a shadow  | `#007aac` | `#0a4153` |

At 17:30 the deep sea is `#3b3832` and at 21:00 `#005061`. No picture of the game's sea is on the
shelf yet, so these are the rules' own values and not yet a match with the game ([open](#open)).

## Five checks

Read from reference 15. The rules above produce all five; a picture that misses one has broken a
rule.

| #   | Check               | What a person sees in reference 15                                                                                                       | Which rule gives it                                               |
| --- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Q1  | Calm inside         | The lawn is almost one green. The only change is a few areas of slightly brighter light. No dark patches.                                | Two close greens in spring; no tufts and no tint from far away.   |
| Q2  | Detail on the edges | The eye finds detail where the lawn ends: a sharp, small leaf edge at a cliff top, leaves at the foot of a post, at the rim of a shadow. | A tuft has the lawn's own colour, so only its edge shows.         |
| Q3  | Grounded things     | A small shadow under each thing, soft at its rim, a deeper green than the lawn.                                                          | A shadow takes away the sun only; the sky's fill lights the rest. |
| Q4  | Sharp all over      | Nothing in the picture is blurred, near or far.                                                                                          | Distance adds haze, never blur.                                   |
| Q5  | Alive               | Light, vivid colours in warm light.                                                                                                      | Cream sunlight, a strong sun, the tone curve, a little glow.      |

What a machine can check, as a guide; the eye decides:

- **Q1.** On open lawn in sun, seen from Iso, the brightness varies by about 6 % in reference 15.
  In Glade it varied by 9 to 10 %; since Look 2.5, by 3.5 to 5 %. Since Look 2.8 by about 5.5 %
  in spring at noon: its two greens by about 4.5 %, the cloud shadows of Look 2.7 over them by 3
  to 4 %.
- **Q3.** A shadow on grass is 20 to 33 % darker than the lit lawn beside it in reference 15. In
  Glade it was up to 43 % darker; since Look 2.5, about 26 %. The check values above give 34 to
  37 %, a little more than the reference; see [Open](#open). Since Look 2.7 a shadow follows the
  chain. On Glade's lawn green before Look 2.8 it was 46 to 51 % darker: that green was darker than
  the game's, so its shadow fell where the tone curve darkens most. On the game's greens (Look 2.8)
  it is 35 to 45 % darker, the most where the pattern shows the deep green.
- **Q4.** No part of the picture is softened by distance. Since Look 2.5 that holds in Iso, since
  Look 2.7 in Walk too.

Petit Planet's tests for these: `tests/planet/lawn-look.test.ts`, `tests/planet/lawn-greens.test.ts`
(the two greens and the pattern) and `tests/planet/light.test.ts` (the light table, the check
values, shadows, creases, cloud shadows, haze) in its profile, "a look lit by the chain ends with
its glow and its tone curve" in `packages/testkit/three/post.test.ts`, and
`packages/testkit/three/chain.browser.test.ts`, which draws the flat test lawn and reads the check
values off the picture. Brightness there is the luma of the colour, the spread its standard
deviation over its mean.

## What good terrain looks like

Each line is what the game shows, with the reference pictures that show it. Glade's picture of the
same spot passes a line when a person can see the same thing in it.

| #   | Part            | The game shows                                                                                                                                                                                                                         | Pictures      | Glade today                                                                                                                                                                                                                                       |
| --- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Lawn            | Two greens by season and hour, mixed in soft areas. Deeper near the camera, light and even far away. Leaf tufts near the camera only, in the lawn's own colour.                                                                        | 2, 3, 11, 15  | Two greens by season and hour, mixed in soft areas about 8 tiles across, one even green far off (from 40 to 75 tiles). Tufts by distance from the camera: all to 15 tiles, none past 42. Deeper near the camera.                                  |
| 2   | Light patches   | Soft cloud shadows drift over everything; between them the ground is slightly brighter. No dark patches.                                                                                                                               | 15            | Soft cloud shadows drift over lawn, cliffs, paths, items and the sea. Their strength is proposed.                                                                                                                                                 |
| 3   | Top of a cliff  | A thick, rounded cap of grass, like a trimmed hedge. Big round leaves hang over the face. The cap is dark underneath. From far its edge is a sharp, small leaf line. Cap and lawn are one green.                                       | 6, 10, 13, 15 | A thick, round cap, its leaves over the face, dark low down. The face is in its shade under it. From far a small leaf line. Cap and lawn are one green.                                                                                           |
| 4   | Foot of a cliff | Leaves of the lawn stand in front of the foot of the face.                                                                                                                                                                             | 1, 10         | Two rows of the lawn's leaves stand over the foot of the face. Compared with shot 13.                                                                                                                                                             |
| 5   | Shadows         | The lit colour without the sun: on grass a deeper, cooler green, never grey and never near black. Small, at the foot of the thing. Soft at the rim.                                                                                    | 2, 8, 12, 15  | The lit colour without the sun, on everything. On grass soft at the rim from far. The rim is not softer far from its thing yet.                                                                                                                   |
| 6   | Face of a cliff | A low cliff: light salmon with soft bands. A tall cliff: stripes of pink, lavender and purple. The bands have clean edges.                                                                                                             | 3, 10, 15     | A low cliff: light salmon, one soft band low down, no hard lines. A tall cliff: stripes of pink, rose, lavender and purple, clean edges. Compared with 3, 10, 13.                                                                                 |
| 7   | Distance        | Sharp all over, in Iso and in Walk. Far cliffs fade into haze: blue by day, orange at dusk.                                                                                                                                            | 1, 3, 15      | Sharp all over. Far things fade into the haze of the table. At dusk the sky takes the haze's orange low down. The thin low haze is not built.                                                                                                     |
| 8   | Sky             | A few small gold stars with four points. A glowing sun in the shape of a paw. Small flat clouds.                                                                                                                                       | 3, 10         | A few small gold stars with four points. A round sun that glows; the paw is a cosmetic option in the game, not drawn. Small flat clouds over the far cliffs. Deep blue above, light at the horizon, orange there at dusk. Compared with 3 and 10. |
| 9   | Water           | Green and see-through, with soft round lighter patches. In a pit, the cliff's face shows above the water.                                                                                                                              | 4, 8          | Green and see-through, with soft round lighter patches and no lines. In a pit the face shows above the water, a dark band under it. Compared with 4 and 8.                                                                                        |
| 10  | Night           | Moonlight is blue-grey and about half as bright as the sun. The lawn turns blue-green. Cliff faces turn purple. Shadows stay.                                                                                                          | 14            | Blue-grey moonlight, about half as bright as the noon sun. The lawn blue-green, a little greener near the camera than in shot 14. Cliff faces purple. Shadows deeper than the lawn, never near black. Compared with shot 14.                      |
| 11  | Sea and shore   | Peach sand, deeper and richer where it is wet. Water see-through at its edge, mint and turquoise over the shallows, one deep teal blue beyond, out to the horizon. Waves roll in with lace foam. The sea meets the sky without a line. | None yet      | The sea of #112: colours by distance from the map's edge, fading into a pale backdrop. Rebuilt in Look 4.5.                                                                                                                                       |

How the lawn got here. Lines 1, 2 and 5 were first built to shots 2, 4, 11 and 12 alone (Look 2),
and compared near the spots of those shots: shot 2 ([picture](media/look-2-shot-02.png), the "Shot
2" story, at noon), shot 4 ([picture](media/look-2-shot-04.png), from high up behind the figure, at
noon), shot 11 ([picture](media/look-2-shot-11.png), the lawn from very close, at noon) and shot 12
([picture](media/look-2-shot-12.png), a post of the row of three and its shadow, at 15:00). They
matched those shots, and from Iso the lawn looked patchy and muddy. Look 2.5 calmed the lawn and
took the blur out of Iso. It was compared from Iso next to reference 15
([picture](media/look-2.5-iso.png), at noon), and from the spot of shot 2
([picture](media/look-2.5-shot-02.png), the lawn sample, at noon); the Storybook story Petit
Planet / Lawn shows the same Iso view. Look 2.5 also drew a [sheet](media/look-2.5-lightness.png)
of the lawn at three levels of lightness. None of the three is right: all three are the same
blue-ish green, only lighter, and the lawn's light green is a yellower green. The two greens above
take the place of the lightness level. Look 2.6 made the lawn's tufts stand by their distance from
the camera, and the lawn deeper near it. It was compared from Iso ([picture](media/look-2.6-iso.png),
the Petit Planet / Lawn story) and from Iso zoomed out ([picture](media/look-2.6-iso-out.png)),
and from the spots of shot 3 ([picture](media/look-2.6-shot-03.png)) and shot 2
([picture](media/look-2.6-shot-02.png)), the "Shot 3" and "Shot 2" stories. Look 2.8 gave the lawn
its two greens by season and hour, mixed by a pattern on the ground, one colour for the ground, its
tufts and a cliff's cap, and took the lightness level out. It was compared from Iso in spring at
noon ([picture](media/look-2.8-iso.png)) and at 19:00 ([picture](media/look-2.8-iso-19.png)), the
Petit Planet / Lawn story, and from the spot of shot 3 ([picture](media/look-2.8-shot-03.png)),
all on the light of Look 2.6, before Look 2.7's chain. Two sheets, the "Tint" and "Pattern" stories of Petit Planet / Lawn, are there to settle the near
tint ([sheet](media/look-2.8-tint.png)) and the pattern's size
([sheet](media/look-2.8-pattern.png)).

Look 2.7 put the whole picture on [the chain](#the-chain). Each picture shows before on the left
and after on the right: the calibration lawn from above, with the flat test lawn of the
[check values](#check-values) on the right ([picture](media/look-2.7-test-lawn.png)); Iso at noon
([picture](media/look-2.7-iso.png)); Walk from the spot of shot 3 at noon
([picture](media/look-2.7-shot-03.png)); and the same spot at the hours of the light table, 06:00,
07:00, 12:00, 17:00, 18:00 and 21:00 ([sheet](media/look-2.7-hours.png)). Cliffs 58 tiles from
the camera, at noon and at 17:30, show the haze ([picture](media/look-2.7-haze.png)); on the
calibration lawn the ground curves out of sight before most things are that far. What these pictures do
not show yet: the lawn's own two greens (Look 2.8), and a sky that follows the hour. At dusk the
far sea takes the haze's orange while the sky above it is still blue.

Look 3 began with the cap and the foot of a cliff (lines 3 and 4). Each picture shows before on
the left and after on the right, at noon in spring: the spot of shot 10 on the calibration lawn,
the camera low behind the figure ([picture](media/look-3-shot-10.png)); the spot of shot 13, from
above behind the figure ([picture](media/look-3-shot-13.png)); and Iso, the Petit Planet / Lawn
story ([picture](media/look-3-iso.png)). The cap is about as tall as the face left under it, as in
shot 10. From Iso it keeps the lawn's green over its top and darkens only low down, so its edge is
a thin leaf line.

Then Look 3 gave a cliff's face the game's colours (line 6). Before on the left and after on the
right, at noon in spring: the spot of shot 10 ([picture](media/look-3-face-shot-10.png)) and the
block's face nearer, without the figure ([picture](media/look-3-face-close.png)); the spot of
shot 13 ([picture](media/look-3-face-shot-13.png)); the spot of shot 3
([picture](media/look-3-face-shot-03.png)); and the tall wall north of the lawn
([picture](media/look-3-face-tall.png)). A face one level tall is a low cliff: salmon, with one
soft darker band about a third of the way up, broken up a little along the face. A face two levels
tall or more is a tall cliff. Its stripes go by height, the same on every tall face: a set every two
levels up from the lawn, top down pink, rose deepening to mauve, a thin light line, lavender, then
purple. Below the lawn, down to a river, it is purple. Like the lawn, the colours are written as
they look in the noon sun. A face turned from the sun is deeper and a little cooler, never grey.

Look 4 began with water (line 9). Each picture shows before on the left and after on the right,
at noon in spring, on the calibration lawn, whose pit now holds water at the lawn's level, as in
shot 8. Both sides draw that pit. From the spot of shot 8 ([picture](media/look-4-water-shot-08.png),
and the pit nearer, [picture](media/look-4-water-shot-08-close.png)), the pit shows its face above
the water, a dark band under the face, and soft round lighter patches. From the spot of shot 4
([picture](media/look-4-water-shot-04.png)), the river is the same green, see-through water. The
river in Walk ([picture](media/look-4-water-river-walk.png)) and the pit from Iso
([picture](media/look-4-water-pit-iso.png)) have no light lines. Before, the water was a solid
teal with a net of sharp light lines, and the pit's cap came down to the water. Seen from low down
the water turns dark, as in shots 5 and 7; that is not compared on a pair yet.

Then Look 4 drew the sky (line 8, [the sky](#the-sky)). Before on the left and after on the
right: the spot of shot 10 at noon in spring, the camera low behind the figure and level
([picture](media/look-4-sky-shot-10.png), the calibration lawn's `LAWN_SHOT_10` pose); the spot of
shot 3 at noon ([picture](media/look-4-sky-shot-03.png)); and Iso at 17:30, the Petit Planet / Lawn
story with its hour at 17.5 ([picture](media/look-4-sky-iso-1730.png)). The grey five-pointed
stars, the blurred cloud and the blue sky over an orange rim are gone.

Then Look 4 drew night (line 10, [night](#night)). Before on the left and after on the right, in
spring at 21:00: the calibration lawn from shot 14's spot, the figure on its slab and the camera
above behind it ([picture](media/look-4-night-shot-14.png), the calibration lawn's `LAWN_SHOT_14` pose); and the real-size island from Iso
([picture](media/look-4-night-iso.png)). Before, the night lawn was the day's green in a blue-grey
light, a dark green near the camera and a yellow-green from Iso, and the faces a dull pink. Now
the lawn is blue-green, deepest near the camera, and the faces purple, as in shot 14. Still as
by day: water, paths, sand and items, and the thin low haze; from Iso the lawn is a light
blue-green, lighter than the ponds.

Then Look 5 gave items their shade ([items](#items)). Before on the left and after on the right, in
spring: the calibration lawn from shot 5's spot at 16:30, the sun low in the west
([picture](media/look-5-items-shot-05.png), the calibration lawn's `LAWN_SHOT_5` pose); and the
real-size island from Iso, close over the pond by the village (the render page's `sample=large`,
tiles 82 to 102 across and 100 to 114 down) at noon ([picture](media/look-5-items-iso-noon.png))
and at 17:30 ([picture](media/look-5-items-iso-1730.png)). Before, the posts were orange all over
with orange tops, and a shaded side took the sky's colour: at 17:30 the blue shed's roof turned
grey and the stones orange-brown. Now the posts have pale cut tops and a deeper brown on the side
away from the sun, as in shot 5, and every item's shaded side is its own colour: the roof stays
blue, the stones grey, the trees green. At 17:30 the trees now look cooler than the golden lawn
round them; a pair picture at that hour decides whether that is right. Not built yet: the ink
line, the soft dark in creases, and rim lights.

Not compared yet: paths and roads.

## Walk is the game's camera

- In Walk a plain figure, made by Glade, stands on the map. The view sits close behind it, at the
  game's distance, angle and narrow width of view.
- The figure gives the scale. Example: in reference shot 10 a raised block is as tall as the
  character's shoulders, and the same block beside Glade's figure is as tall as its shoulders.
- The zoom moves the view nearer to the figure or farther from it, as the game does. Example:
  reference shot 2 is shot 1 zoomed in. `W` `S` walk the figure.
- A person can stand the figure where a reference shot was taken, at the same hour, and see the
  same picture.
- Measured from shots 1, 2 and 3: the game's camera stays about 10 tiles behind the figure and
  looks 24.5° down. The game zooms its lens, not its camera: the view narrows to zoom in (shot 2)
  and widens to zoom out (shot 3), and the camera does not move. Glade's Walk zooms the same way.
- Where to see it: Storybook, Petit Planet / Walk. "Shot 1" stands the figure on the calibration
  lawn (a made-up copy of the test lawn) where shot 1 was taken; "Shot 2" is the same spot zoomed
  in. Its controls pick the tile, the facing, the hour and the zoom.

## How close each part can get

| Part                                                           | How Glade makes it                   | How close to the game                                                     |
| -------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------- |
| Shape: cliff outline, corner rounding, grass overhang, heights | Rules                                | The same                                                                  |
| Colour and light: greens, light by hour, shadows, haze, tone   | The rules and numbers of this page   | The same                                                                  |
| Grass and leaves                                               | Glade's own leaf shape, set by rules | Very close: the game's grass is a repeated leaf shape too, not a painting |
| Other painted detail: rock strokes, wood grain                 | Formulas today                       | Close, never equal, without the game files                                |
| Fine edges and shadow rims                                     | A lighter method than the game's own | Very close on a fast device, close on a slow one                          |

## What it may cost

The look gives way before the smoothness does. A planner that stutters is hard to use; a planner
with fewer tufts still shows the plan.

| Step   | What is drawn                                                         | Example of what a person sees                      |
| ------ | --------------------------------------------------------------------- | -------------------------------------------------- |
| Full   | Everything                                                            | As the game                                        |
| Step 1 | No glow; three quarters as many tufts, full to 10 tiles, none past 30 | In Walk, leaves stop a little nearer to the figure |
| Step 2 | Step 1, and simpler shadows                                           | Shadows have a rougher edge                        |
| Step 3 | Step 2, and fewer pixels                                              | The whole picture is a little less sharp           |

- Every colour, the light, the haze and the tone curve are the same on every step. The sea's
  colour by depth, its mirrored sky and its foam are too.
- The sea may cost no more than it does today: in Iso a frame takes at most 10 % longer than
  before Look 4.5. Proposed: from Step 2 down the sea drops its light patches and the shadow under
  its crests, and from Step 3 the sand's shine.
- Glade picks the step by itself. It starts at Full, and steps down when the frame rate stays under
  30 frames a second.
- A person can pick a step in Settings instead. Glade then leaves the step alone.
- When Step 3 is still under 30 frames a second, Glade says so and offers the Plan.

Proposed, not decided: how long the frame rate must stay low before a step down (3 seconds); that
Glade steps up again only when the map is next opened, so the picture does not flicker between
steps; the names of the steps in Settings (Auto, High, Medium, Low, Lowest).

## Left out

- The game's own files (models, pictures, light data). See the decision below.
- Weather: rain, wind and snow on the lawn. Paint on the lawn, such as the flower shapes of
  reference 15. Later.
- Summer and autumn as seasons a person can pick. Their lawn colours are in the table for the day
  they are added.
- On the sea and on inland water: the sun's own glint (a small mirror image of the sun, seen only
  along its mirror line), trees and cliffs mirrored in the water, light shafts from the sun, and
  rings where a figure wades. Later.
- Water that changes with the weather: under rain the game's inland water turns cloudier.
- A sloped beach, and sand that is wet from rain.

## Decisions

| Decision                                                                                                                                                                                                                  | Reason                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The game is the yardstick for the 3D look, and its exact look and feel is the goal.                                                                                                                                       | Each planner looks like its game, and a plan can be trusted only as far as its picture matches.                                                                                                                                                                                                                                                               |
| No game files. Painted and modelled parts are Glade's own, drawn to match.                                                                                                                                                | The live site sends its files to every visitor, so the risk is the site itself. Rules and numbers carry the colour and the light without any file.                                                                                                                                                                                                            |
| Glade may copy how others light such models, with its own data.                                                                                                                                                           | A way of lighting is a method, not a file: colour strips for light, ink lines, soft dark in creases, rim and fill lights.                                                                                                                                                                                                                                     |
| The fourteen beta calibration screenshots are the reference set for shapes and sizes; reference 15 is it for colour and light.                                                                                            | The beta shots were taken close, with a low sun. Reference 15 is in full sun, and the rules of this page land on its colours.                                                                                                                                                                                                                                 |
| The terrain lines are worked in the order of the table, the lawn first.                                                                                                                                                   | The lawn covers most of every picture, so fixing it changes the most.                                                                                                                                                                                                                                                                                         |
| On a slow device the look gives way in fixed steps, and 30 frames a second holds.                                                                                                                                         | A planner that stutters is hard to use. This answers roadmap Q-30 for graphics quality and shadows.                                                                                                                                                                                                                                                           |
| Walk is the game's camera, with a plain figure made by Glade. The zoom moves the view nearer or farther, and no longer walks.                                                                                             | Every reference shot is taken from that camera, and the figure gives the scale. Zooming as the game does lets a person match a zoomed shot.                                                                                                                                                                                                                   |
| Walk zooms the lens, as the game does: the camera stays where it is.                                                                                                                                                      | One camera place with a lens per shot fits shots 1, 2 and 3 better than a camera that moves nearer, and only that way does shot 2 line up.                                                                                                                                                                                                                    |
| The picture is made by one chain: base colour, light, haze, glow, tone curve. Nothing changes colour after the tone curve.                                                                                                | Worked by hand, the chain turns the spring lawn's green into the lawn colour of reference 15. Hand-tuned contrast and saturation cannot do that every hour.                                                                                                                                                                                                   |
| The lawn has two greens per season and hour, mixed by a pattern on the ground. The lightness level is gone.                                                                                                               | One green made lighter stays blue-ish; the lawn's light green is yellower. No level on the sheet could match.                                                                                                                                                                                                                                                 |
| Grass detail, the lawn's near tint and how much of its pattern shows depend on the distance from the camera along the ground, and on nothing else.                                                                        | Fading leaves by their size on screen left the middle of the lawn smooth and its edges textured. One rule for the whole picture cannot do that.                                                                                                                                                                                                               |
| A shadow takes away the sun only. Its colour comes from the fill light.                                                                                                                                                   | That is why a shadow on the lawn is a deeper, cooler green at noon and a warmer one at dusk, with no tint to tune per hour.                                                                                                                                                                                                                                   |
| The brighter areas on the lawn are gaps between drifting cloud shadows, and they fall on everything.                                                                                                                      | Painted on the lawn alone, they stop at a cliff or a path, which reads as a stain.                                                                                                                                                                                                                                                                            |
| Nothing is blurred by distance, in Iso or in Walk. Distance adds haze.                                                                                                                                                    | Nothing in the reference pictures is blurred, and a blurred far half reads as mud.                                                                                                                                                                                                                                                                            |
| "Quality before exact colour" was a step on the way, not a rule. The five qualities stay as checks.                                                                                                                       | The fault at the time was quality, so colour waited. The goal was always the game's exact look, quality included.                                                                                                                                                                                                                                             |
| Until a part has its base colours, Glade reads its colour as how the part looks in the noon sun, and works the base colour out.                                                                                           | Glade's colours for cliffs, sand, water, paths and items were picked off pictures taken in the sun. Read this way they stay as they are at noon, and every shadow and every other hour follows the chain.                                                                                                                                                     |
| An item's shade is a deeper tone of its own colour: the deep end of its colour strip, lit by the fill's brightness only.                                                                                                  | Lit by the chain's fill, a shaded side took the sky's colour: a grey stone turned blue-grey at noon, and bark near black at night. The game's posts in shot 5 are a deeper brown on the side away from the sun. Each colour's own strip keeps its hue at every hour.                                                                                          |
| Iso keeps the ground flat and looks through a gentle lens (35° from top to bottom), north up and square to the screen, 50° down.                                                                                          | With no lens every tile was the same size near and far, so nothing told the eye which side was far: from a corner the island read as a skewed board. A mild lens makes the far side a little narrower and the view calm, as a tabletop looks, and rows stay straight on flat ground (Q-61). Haze, grass detail and the sky go by the real camera, as in Walk. |
| In Iso the haze begins past the map, at its corner farthest from the camera, and never nearer than behind what the camera looks at.                                                                                       | Iso's camera stands far from the island. Measured from the camera, the whole island would lie in haze; begun past the map, the island is clear. The sea takes no haze in Iso: toward the horizon it takes the sky's colour by mirroring it.                                                                                                                   |
| From far off the clouds' shadows are faint: a quarter of their strength once the view takes in a cloud and a half.                                                                                                        | Over the whole island in Iso a few big cloud shadows blotch the lawn. In Walk and close in they are whole, as in the game.                                                                                                                                                                                                                                    |
| Far off the lawn is one even green: its pattern fades from 40 tiles from the camera to 75, along the ground.                                                                                                              | The game shows its lawn light and even far away. Over the whole island in Iso the pattern's light and deep areas, 8 tiles across, blotched the lawn more than the clouds' shadows did.                                                                                                                                                                        |
| The sky's stars, sun and clouds are Glade's own shapes, made by formulas. The sun is round, and its shape is one setting.                                                                                                 | No game files. The game's paw sun is a cosmetic option: a later shape is one more name for the setting, not a new sky.                                                                                                                                                                                                                                        |
| Until the thin low haze is built, the sky takes the haze's far colour low down, as much as the hour says.                                                                                                                 | Far land fades into that colour. A sky of another colour over it draws a rim the game does not show (Iso at 17:30).                                                                                                                                                                                                                                           |
| In Iso the sea is the backdrop. It runs to every edge of the view at every zoom and tilt, with no backdrop colour, no fade to a pale colour and no fade toward the view's edges. This replaces the pale backdrop of #112. | The owner found the pale backdrop read as a white cloud round the island. The game shows its island in open sea, and its sea has no far colour to fade into: it is one deep colour out to the horizon.                                                                                                                                                        |
| Tilted low in Iso, the sea meets the sky by mirroring it: 2 % of the sky from above, all of it at the horizon. Iso's tilt limit stays at 15°.                                                                             | It is how the game's own sea meets its sky, so there is no line and no band at any hour, with no rule made for Iso alone. Keeping the horizon out of view would need a new tilt limit and would hide the sky.                                                                                                                                                 |
| The sea's colour comes from its depth over a bed of sand: what the water lets through of the bed, and the water's own light. Nothing is painted by the distance from the shore.                                           | One rule gives the see-through edge, the mint and turquoise shallows, the deep sea and the dark band at a low view, with no line where sand and sea meet. The colours of #112 were picked off another builder's picture; these are worked out as the game works its sea out.                                                                                  |
| The sea's own light is two colours of the hour, not the sun and the fill.                                                                                                                                                 | That is why the deep sea is teal by day and warm grey at dusk whatever the sun's angle, and why a shadow on the sea is faint.                                                                                                                                                                                                                                 |
| Inland water is worked out as the sea is, from its depth, with its own numbers and the real light of the hour. The water fitted by eye to shots 4 and 8 goes.                                                             | One rule then gives the green over a shallow bed, the dark band on a face going down into the water and the darker water from a low view. Fitted by eye, each of those needed its own rule and its own colour.                                                                                                                                                |
| Sand is one peach at every hour and season; wet sand is the same sand made deeper by one rule.                                                                                                                            | The light of the hour already turns the beach gold at dusk and blue at night. A second set of sand colours by hour would count the light twice.                                                                                                                                                                                                               |
| Glade's beach stays flat, with the waterline at the map's edge. The sand is wet by its distance from the waterline, and the bed falls away only outside the map.                                                          | In the game the beach slopes into the sea. A sloped beach would change where the map ends and what stands level on it; that belongs to the island's real outline (roadmap, Rethink 4).                                                                                                                                                                        |
| The glow uses the game's numbers: the part of a light value above 0.8, times 0.4, blurred at four widths.                                                                                                                 | The glow is much of what makes the game's air look soft. It is a method and five numbers, not a game file. It is added before the tone curve, as the chain says, and it is the first thing dropped on a slow device.                                                                                                                                          |

## Open

- **Four lawn numbers.** The size of the pattern that mixes the two greens, the near tint's
  colour, where the tint fades, and how many tufts stand on a tile. Proposed values are in
  [the lawn's two greens](#the-lawns-two-greens) and
  [grass detail by distance](#grass-detail-by-distance). Each is settled on a pair picture: shot 3
  for the tint, shot 4 for the pattern, shots 2 and 11 for the tufts. The sheets for the tint and
  the pattern are drawn (Look 2.8); a person picks on them.
- **Haze strength and cloud-shadow strength.** Proposed values are in [haze](#haze) and
  [shadows](#shadows-cloud-shadows-and-creases), and Glade draws them since Look 2.7. Also
  proposed there: high ground takes half the haze 8 tiles up, and at dawn and dusk the cloud
  shadows are 0.4 times as strong. Settled on pair pictures with shot 3 and reference 15.
- **The thin low haze.** Not built. Until it is, the sky takes the first haze's far colour low
  down at dusk ([the sky](#the-sky)), so there is no orange rim under a blue sky in Iso.
- **How deep a shadow is.** The rules give a shadow on the spring lawn 34 to 37 % darker than the
  lawn in sun; reference 15 shows 20 to 33 %. Proposed: keep the rules, and look at the fill's
  strength on a pair picture with reference 15. Glade's shadows on the lawn are 35 to 45 % darker
  since Look 2.8: as the rules on its light green, deeper on its deep green.
  A second reading of the fill's three colours fits better: taken as light values as they
  are written, not as screen colours, they are brighter (the sky's fill by day is then `#cfdff3`
  as a screen colour, not `#a1bee6`). A shadow on the spring lawn is then 21 to 30 % darker,
  inside the reference's range, and the lawn in sun comes out as `#c1e854`, the plateau of
  reference 15. Proposed: draw one pair picture with reference 15, shadows as now beside shadows
  by this reading, and change the table of [light by hour](#light-by-hour) if a person picks the
  second. The haze's colours would change the same way.
- **The sun's path.** How high the sun stands at each hour, and from which side it shines.
  Proposed: keep Glade's angles of today until the path is measured from the shadows in the
  reference shots. The sun drawn on the sky stands in one place until then, where shots 3 and 10
  show it.
- **Which evening.** Two sets of dusk colours are known for the island; this page holds the warmer
  one. A pair picture at 17:30 decides. With the warmer one, the spring lawn turns golden from
  17:30 to 18:00: in the sun `#bfbe1e`, in shadow an olive `#8a8209`, its red level with its green.
- **How wide each of the glow's four blurs is.** What glows, how much and the four shares are
  known ([glow](#glow-and-the-tone-curve)). Proposed for the width: a soft blur of a few pixels on
  each small copy. Settled on a pair picture with reference 15.
- **A picture of the game's sea and beach.** None is on the shelf, so the sea and the sand are not
  yet compared with the game. Wanted: the beach and the open sea in one picture at noon, and the
  same at dusk. Three things are settled on it:
  - The deep sea's blue. The rules give `#0089ae` at noon. If the game shows a deeper blue, toward
    `#005392`, the water's two colours of the hour are darker than the table says; nothing else
    changes.
  - The sand's peach, `#de9e75`, which is the beach's colour as seen from far.
  - The bed's slope, and with it how wide the turquoise band is: about 3 tiles as proposed.
- **The sea at dusk.** The rules give a dark warm grey open sea from 17:00 to 18:00, under an
  orange sky. Whether the game's shallows also turn from turquoise to gold then is not known.
  Proposed: they do not. A picture of the game's beach at 17:30 decides.
- **The sand's pattern.** The game's sand has soft tone bands and fine ripples that follow the
  shore, about 1.7 tiles apart. Their exact shape is not known. Proposed: Glade's grain of today,
  until a close picture of the game's beach is on the shelf.
- **The shapes of the foam and of the waves' crests.** Where foam lies, how wide and how fast is
  known; the lace and the crest's exact profile are Glade's own. Settled on a pair picture.
- **Where lawn meets sand.** The game blends grass into sand over a low bank of earth. Not written
  yet.
- **Inland water.** How deep Glade's ponds and rivers are decides their colour: the table in
  [water](#water) is by depth. Proposed: a pond's bed lies 1 tile down, with banks that slope over
  the last tile. How strongly a wet bank deepens is proposed too. Both are settled on a pair
  picture with shot 8.
- **Hours between the presets.** Glade shows four fixed hours today. Whether a person can pick any
  hour is not decided; the tables above cover every hour.
- **Tilt in Walk.** Whether a drag tilts the view in Walk, or the zoom alone sets the tilt as the
  test pictures do today. Proposed: the zoom sets it.
- **The pass mark.** Proposed: a person who knows the game judges. A builder who works on a line
  hands in a pair: the reference picture and Glade's picture from the same spot, hour and camera.
  The line passes on a yes. Tests guard what a machine can check, such as the check values.
- **Cliffs by the same method.** Their rules are not written yet; lines 3, 4 and 6 still stand
  on the reference shots alone.
- **Other painted detail.** Whether people paint Glade's own pictures for rock and wood, or formulas stay.
- **Items.** Their shade is built ([items](#items)). Still open: whether 0.65 and 0.8 hold for
  every item, on pair pictures beyond shot 5's posts; the ink line, the soft dark in creases and
  rim lights.
- **Cost on real devices.** No phone is measured yet (risk R2). Until one is, nobody knows which
  step a 2021 mid phone lands on, or what tufts cost there.
- **Paths, roads and edge lines.** Not compared yet.
