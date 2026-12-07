# The 3D look

> **In short:** In Iso and Walk a map should look like its game. "Good" is judged side by side with
> the game, not by taste, and quality comes before exact colour: a calm lawn, detail on the edges,
> small soft shadows, a sharp picture, light and vivid colours. Glade rebuilds the look with its own
> shapes, colours and pictures; it uses no game files. This page says what good looks like, how it
> is checked, and what it may cost on target devices.

**Status: draft.** Being decided; see [Open](#open).

## What it is for

A person plans an island in Glade and then builds it in the game. The 3D views answer "how will
this look when I stand there?". The closer Glade's picture is to the game's, the more the plan can
be trusted.

## The yardstick

- **Walk** is the game's own camera. A Walk picture next to a game screenshot of the same spot, at
  the same hour, should read as the same place.
- **Iso** is judged next to reference 15, a game picture from high up. Glade's picture, with about
  as much of the island in view, should have the same [qualities](#quality-first). Its exact
  colours are not copied.
- Where a numbered line and a quality disagree, the quality wins.

## The reference set

Fifteen pictures of Petit Planet from the beta. They are the game side of every comparison. They
are kept outside the repository and never go into it. This page and the roadmap name a picture by
its number.

Shots 1 to 14 are calibration screenshots, taken on one test lawn with the figure close. They are
the witness for shapes and sizes: how a leaf is cut, how round a cliff's cap is, how tall a block
stands beside the figure. Reference 15 is the witness for quality.

| #   | File                                               | What it shows                                                                                                   |
| --- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 1   | `shot-01-fence-post-grid-calibration.jpg`          | Lawn, a fence, two raised blocks, by day, from the default distance                                             |
| 2   | `shot-02-wooden-fence-posts-grass.jpg`             | The same, zoomed in: leaf shapes and a shadow's edge                                                            |
| 3   | `shot-03-character-beside-grass-blocks.jpg`        | Zoomed out: far cliffs in haze, the sky, the sun                                                                |
| 4   | `shot-04-terrain-calibration-field.jpg`            | From high up: light and dark patches on the lawn, a river, a road                                               |
| 5   | `shot-05-log-fence-calibration-plot.jpg`           | A fence from the front, a pit in the lawn                                                                       |
| 6   | `shot-06-character-beside-raised-grass-blocks.jpg` | Raised blocks from the default distance, with the game's menus                                                  |
| 7   | `shot-07-grass-terrain-with-fence-posts.jpg`       | A pit, a paved path, a road                                                                                     |
| 8   | `shot-08-character-beside-terrain-pit.jpg`         | A pit with water, from above                                                                                    |
| 9   | `shot-09-grass-terrain-blocks-by-road.jpg`         | Raised blocks beside a paved path and a road, with the game's menus                                             |
| 10  | `shot-10-character-behind-hedge-cliff.jpg`         | A raised block from the front: its grass cap and its face                                                       |
| 11  | `shot-11-stylized-grass-ground-texture.jpg`        | The lawn from very close: leaf shapes only                                                                      |
| 12  | `shot-12-stylised-foliage-tree-trunk.jpg`          | The lawn from very close, with a shadow across it                                                               |
| 13  | `shot-13-character-beside-log-fences.jpg`          | As 1, from a little higher                                                                                      |
| 14  | `shot-14-fence-post-grid-calibration.jpg`          | As 13, at night                                                                                                 |
| 15  | `bright-lawn-farm-overview.webp`                   | A farm from high up, on an even lawn in warm light. The target for quality. Its star patterns are not the lawn. |

## Quality first

Five qualities, read from reference 15. They hold in Iso and in Walk, at every hour, and they come
before any single colour.

| #   | Quality             | What a person sees in reference 15                                                                                                       | Glade before this page changed                                                  |
| --- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Q1  | Calm inside         | The lawn is almost one green. The only change is a few areas of slightly brighter light. No dark patches.                                | Dark patches all over the lawn: it looks patchy and muddy.                      |
| Q2  | Detail on the edges | The eye finds detail where the lawn ends: a sharp, small leaf edge at a cliff top, leaves at the foot of a post, at the rim of a shadow. | Leaf shapes with strong contrast everywhere inside. The cliff-top edge is soft. |
| Q3  | Grounded things     | A small shadow under each thing, soft at its rim, a slightly deeper green than the lawn.                                                 | Big, heavy shadows, close to black-green.                                       |
| Q4  | Sharp all over      | Nothing in the picture is blurred, near or far.                                                                                          | In Iso the far half of the picture is blurred.                                  |
| Q5  | Alive               | Light, vivid colours in warm light, whatever the exact green.                                                                            | Dark and dull.                                                                  |

What a machine can check, as a guide; the eye decides:

- **Q1.** On open lawn in light, seen from Iso, the brightness varies by about 6 % in reference 15.
  In Glade it varied by 9 to 10 %; since Look 2.5, by 3.5 to 5 %.
- **Q3.** A shadow on grass is 20 to 33 % darker than the lit lawn beside it in reference 15. In
  Glade it was up to 43 % darker; since Look 2.5, about 26 %.
- **Q4.** In Iso no part of the picture is softened by distance. Since Look 2.5 only Walk softens
  the distance.

Petit Planet's tests for these: `tests/planet/lawn-look.test.ts` in its profile, and "only Walk
softens the distance" in `packages/testkit/three/post.test.ts`. Brightness there is the luma of the
colour, the spread its standard deviation over its mean.

Leaf shapes are not gone. Inside the lawn they show only when the figure stands close, as in shots
2 and 11, and softly: a leaf differs only a little from its neighbour. From farther away they melt
into one even green.

## What good terrain looks like

Each line is what the game shows, with the reference pictures that show it. Glade's picture of the
same spot passes a line when a person can see the same thing in it.

| #   | Part            | The game shows                                                                                                                                                                                   | Pictures      | Glade today                                                                                                        |
| --- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | Lawn            | From Iso: one even green. Close to the figure: overlapping leaf shapes, each one flat green, a leaf only a little lighter or darker than its neighbour.                                          | 2, 11, 15     | From Iso: one even green. Close to the figure: soft leaf shapes, which melt away with distance.                    |
| 2   | Light patches   | A few large areas of slightly brighter light. No darker areas.                                                                                                                                   | 15            | A few large areas of slightly brighter light. No darker areas.                                                     |
| 3   | Top of a cliff  | A thick, rounded cap of grass, like a trimmed hedge. Big round leaves hang over the face. The cap is dark underneath. From far its edge is a sharp, small leaf line. Cap and lawn are one green. | 6, 10, 13, 15 | A thin edge with a fine fringe, soft from far. Cap and lawn are one green.                                         |
| 4   | Foot of a cliff | Leaves of the lawn stand in front of the foot of the face.                                                                                                                                       | 1, 10         | Not compared yet.                                                                                                  |
| 5   | Shadows         | A deeper green of the lawn, not grey and not near black. Small, at the foot of the thing. Soft at the rim from far; close to the figure the rim is cut in leaf shapes.                           | 2, 8, 12, 15  | On grass: a deeper green, soft at the rim from far, cut in leaf shapes close to the figure. Elsewhere: grey-green. |
| 6   | Face of a cliff | A low cliff: light salmon with soft bands. A tall cliff: stripes of pink, lavender and purple. The bands have clean edges.                                                                       | 3, 10, 15     | A low cliff: dark red-brown with hard dark lines.                                                                  |
| 7   | Distance        | Iso: sharp all over. Walk: near and middle ground are sharp, and only far cliffs soften, into blue haze.                                                                                         | 1, 3, 15      | Iso: sharp all over. Walk: the blur starts close, things in mid view are soft.                                     |
| 8   | Sky             | A few small gold stars with four points. A glowing sun in the shape of a paw. Small flat clouds.                                                                                                 | 3, 10         | Many grey stars with five points. No sun. One large blurred cloud.                                                 |
| 9   | Water           | Green and see-through, with soft round lighter patches. In a pit, the cliff's face shows above the water.                                                                                        | 4, 8          | The colour is close. A net of sharp light lines instead of soft patches.                                           |
| 10  | Night           | The lawn turns blue-green. Cliff faces turn purple. Shadows stay.                                                                                                                                | 14            | The colours are close. Cliff faces turn dark blue, not purple.                                                     |

Lines 1, 2 and 5 were first built to shots 2, 4, 11 and 12 alone (Look 2), and compared near the
spots of those shots: shot 2 ([picture](media/look-2-shot-02.png), the "Shot 2" story, at noon),
shot 4 ([picture](media/look-2-shot-04.png), from high up behind the figure, at noon), shot 11
([picture](media/look-2-shot-11.png), the lawn from very close, at noon) and shot 12
([picture](media/look-2-shot-12.png), a post of the row of three and its shadow, at 15:00). They
matched those shots, and from Iso the lawn looked patchy and muddy. The lines above are the new
ones. The rest were drawn in Iso, before Walk was the game's camera.

Look 2.5 calmed the lawn: lines 1, 2 and 5, the cap's green in line 3, and Iso in line 7. It was
compared from Iso next to reference 15, with about as much of the island in view
([picture](media/look-2.5-iso.png), at noon), and from the spot of shot 2
([picture](media/look-2.5-shot-02.png), the lawn sample, at noon). The Storybook story Petit Planet /
Lawn shows the same Iso view.

Not compared yet: paths and roads, items.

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

| Part                                                           | How Glade makes it                | How close to the game                                                     |
| -------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------- |
| Shape: cliff outline, corner rounding, grass overhang, heights | Rules                             | The same                                                                  |
| Colour and light: colours per hour, shade, shadows, haze       | Numbers measured from screenshots | Very close                                                                |
| Grass and leaves                                               | One leaf shape, repeated by rules | Very close: the game's grass is a repeated leaf shape too, not a painting |
| Other painted detail: rock strokes, wood grain                 | Formulas today                    | Close, never equal, without the game files                                |

## What it may cost

The look gives way before the smoothness does. A planner that stutters is hard to use; a planner
with sharp far cliffs still shows the plan.

| Step   | What is drawn               | Example of what a person sees                 |
| ------ | --------------------------- | --------------------------------------------- |
| Full   | Everything                  | As the game                                   |
| Step 1 | No far haze blur, no glow   | In Walk, far cliffs are sharp instead of soft |
| Step 2 | Step 1, and simpler shadows | Shadows have a rougher edge                   |
| Step 3 | Step 2, and fewer pixels    | The whole picture is a little less sharp      |

- The lawn, the cliffs, the water, the sky and every colour are the same on every step.
- Glade picks the step by itself. It starts at Full, and steps down when the frame rate stays under
  30 frames a second.
- A person can pick a step in Settings instead. Glade then leaves the step alone.
- When Step 3 is still under 30 frames a second, Glade says so and offers the Plan.

Proposed, not decided: how long the frame rate must stay low before a step down (3 seconds); that
Glade steps up again only when the map is next opened, so the picture does not flicker between
steps; the names of the steps in Settings (Auto, High, Medium, Low, Lowest).

## Left out

- The game's own files (models, pictures, light data). See the decision below.
- The exact colours of reference 15, its star patterns and its cliff colours.

## Decisions

| Decision                                                                                                                      | Reason                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The game is the yardstick for the 3D look.                                                                                    | Each planner looks like its game.                                                                                                                         |
| No game files, for now. Look again after the lighting work.                                                                   | The live site sends its files to every visitor, so the risk is the site itself. The lighting work is needed either way, and shows how far a rebuild gets. |
| Glade may copy how others light such models, with its own data.                                                               | A way of lighting is a method, not a file: colour strips for light, ink lines, soft dark in creases, rim and fill lights.                                 |
| The fourteen beta calibration screenshots are the reference set for shapes and sizes.                                         | The game looks much the same now, and one fixed set keeps every comparison the same.                                                                      |
| The terrain lines are worked in the order of the table, the lawn first.                                                       | The lawn covers most of every picture, so fixing it changes the most.                                                                                     |
| On a slow device the look gives way in fixed steps, and 30 frames a second holds.                                             | A planner that stutters is hard to use, and the far blur is the part the game shows least. This answers roadmap Q-30 for graphics quality and shadows.    |
| Walk is the game's camera, with a plain figure made by Glade. The zoom moves the view nearer or farther, and no longer walks. | Every reference shot is taken from that camera, and the figure gives the scale. Zooming as the game does lets a person match a zoomed shot.               |
| Walk zooms the lens, as the game does: the camera stays where it is.                                                          | One camera place with a lens per shot fits shots 1, 2 and 3 better than a camera that moves nearer, and only that way does shot 2 line up.                |
| Quality comes before exact colour. Reference 15 is the target for quality, and the yardstick for Iso.                         | Glade's lawn matched the greens of the close-up shots and still looked patchy and muddy. The fault was quality, not colour.                               |
| Detail on the edges, calm inside. A trial: it is judged on a picture next to reference 15 once it is built.                   | That is the difference between reference 15 and Glade in every one of the five qualities.                                                                 |
| Iso has no blur by distance.                                                                                                  | Nothing in reference 15 is blurred, and a blurred far half reads as mud.                                                                                  |
| Leaf shapes inside the lawn show when a lawn leaf is at least 5 % of the picture's height, and are gone below 3 %.            | At shot 1's and shot 2's zoom a leaf is about 7 %; from Iso it is 3 % or less, so Iso is one even green.                                                  |

## Open

- **How light the lawn is.** Reference 15's lawn is much lighter and yellower than the lawn of the
  close-up shots, and its exact colour is not the target. The [sheet](media/look-2.5-lightness.png)
  (Storybook, Petit Planet / Lawn, "Lightness") shows the lawn from Iso at three levels of
  `land.lightness` in Petit Planet's look: 0 is as light as before Look 2.5, 0.41 as light as
  reference 15's lawn, 0.2 between. Glade draws 0.2 until a person who knows the game picks one.
  Winter keeps 0: its snow is not the lawn.
- **Tilt in Walk.** Whether a drag tilts the view in Walk, or the zoom alone sets the tilt as the
  test pictures do today. Proposed: the zoom sets it.
- **The pass mark.** Proposed: a person who knows the game judges. A builder who works on a line
  hands in a pair: the reference picture and Glade's picture from the same spot, hour and camera.
  The line passes on a yes. Tests guard only what a machine can check, such as the measured
  numbers.
- **Other painted detail.** Whether people paint Glade's own pictures for rock and wood, or formulas stay.
- **Items.** How far the lighting work lifts items built from simple parts.
- **Cost on real devices.** No phone is measured yet (risk R2). Until one is, nobody knows which
  step a 2021 mid phone lands on.
- **Paths, roads and edge lines.** Not compared yet.
