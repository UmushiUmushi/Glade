# The 3D look

> **In short:** In Iso and Walk a map should look like its game. "Good" is judged side by side with
> the game, not by taste. Glade rebuilds the look with its own shapes, colours and pictures; it uses
> no game files. This page says what good looks like, how it is checked, and what it may cost on
> target devices.

**Status: draft.** Being decided; see [Open](#open).

## What it is for

A person plans an island in Glade and then builds it in the game. The 3D views answer "how will
this look when I stand there?". The closer Glade's picture is to the game's, the more the plan can
be trusted.

## The yardstick

- **Walk** is the game's own camera. A Walk picture next to a game screenshot of the same spot, at
  the same hour, should read as the same place.
- **Iso** has no game picture to match: the game has no such camera. Iso uses the same materials
  and light as Walk, and is judged on how clearly a person can plan in it.

## The reference set

Fourteen calibration screenshots of Petit Planet, taken on one test lawn during the beta. They are
the game side of every comparison. They are kept outside the repository and never go into it. This
page and the roadmap name a shot by its number.

| #   | File                                               | What it shows                                                       |
| --- | -------------------------------------------------- | ------------------------------------------------------------------- |
| 1   | `shot-01-fence-post-grid-calibration.jpg`          | Lawn, a fence, two raised blocks, by day, from the default distance |
| 2   | `shot-02-wooden-fence-posts-grass.jpg`             | The same, zoomed in: leaf shapes and a shadow's edge                |
| 3   | `shot-03-character-beside-grass-blocks.jpg`        | Zoomed out: far cliffs in haze, the sky, the sun                    |
| 4   | `shot-04-terrain-calibration-field.jpg`            | From high up: light and dark patches on the lawn, a river, a road   |
| 5   | `shot-05-log-fence-calibration-plot.jpg`           | A fence from the front, a pit in the lawn                           |
| 6   | `shot-06-character-beside-raised-grass-blocks.jpg` | Raised blocks from the default distance, with the game's menus      |
| 7   | `shot-07-grass-terrain-with-fence-posts.jpg`       | A pit, a paved path, a road                                         |
| 8   | `shot-08-character-beside-terrain-pit.jpg`         | A pit with water, from above                                        |
| 9   | `shot-09-grass-terrain-blocks-by-road.jpg`         | Raised blocks beside a paved path and a road, with the game's menus |
| 10  | `shot-10-character-behind-hedge-cliff.jpg`         | A raised block from the front: its grass cap and its face           |
| 11  | `shot-11-stylized-grass-ground-texture.jpg`        | The lawn from very close: leaf shapes only                          |
| 12  | `shot-12-stylised-foliage-tree-trunk.jpg`          | The lawn from very close, with a shadow across it                   |
| 13  | `shot-13-character-beside-log-fences.jpg`          | As 1, from a little higher                                          |
| 14  | `shot-14-fence-post-grid-calibration.jpg`          | As 13, at night                                                     |

## What good terrain looks like

Each line is what the game shows, with the reference shots that show it. Glade's picture of the same
spot passes a line when a person can see the same thing in it.

| #   | Part            | The game shows                                                                                                        | Shots     | Glade today                                                                     |
| --- | --------------- | --------------------------------------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------- |
| 1   | Lawn            | Overlapping leaf shapes with clear edges, each one flat green, in three or four greens. No soft blur between them.    | 2, 11, 12 | Leaf shapes with clear edges, four flat greens; neighbours often share a green. |
| 2   | Light patches   | Large lighter and darker areas across the lawn, made of the same leaf shapes.                                         | 3, 4      | Large lighter and darker areas of the same leaves.                              |
| 3   | Top of a cliff  | A thick, rounded cap of grass, like a trimmed hedge. Big round leaves hang over the face. The cap is dark underneath. | 6, 10, 13 | A thin edge with a fine fringe.                                                 |
| 4   | Foot of a cliff | Leaves of the lawn stand in front of the foot of the face.                                                            | 1, 10     | Not compared yet.                                                               |
| 5   | Shadows         | Dark green, not grey. A clear edge, cut in leaf shapes where it falls on grass.                                       | 2, 8, 12  | On grass: dark green, its edge cut in leaf shapes. Elsewhere: grey-green, soft. |
| 6   | Face of a cliff | A low cliff: light salmon with soft bands. A tall cliff: stripes of pink, lavender and purple.                        | 3, 10     | A low cliff: dark red-brown with hard dark lines.                               |
| 7   | Distance        | Near and middle ground are sharp. Only far cliffs soften, into blue haze.                                             | 1, 3      | The blur starts close: things in mid view are soft.                             |

| 8 | Sky | A few small gold stars with four points. A glowing sun in the shape of a paw. Small flat clouds. | 3, 10 | Many grey stars with five points. No sun. One large blurred cloud. |
| 9 | Water | Green and see-through, with soft round lighter patches. In a pit, the cliff's face shows above the water. | 4, 8 | The colour is close. A net of sharp light lines instead of soft patches. |
| 10 | Night | The lawn turns blue-green and keeps its leaf shapes. Cliff faces turn purple. Shadows stay. | 14 | The colours are close. Cliff faces turn dark blue, not purple. |

Lines 1, 2 and 5 were compared near the spots of their shots, before and after Look 2: shot 2
([picture](media/look-2-shot-02.png), the "Shot 2" story, at noon), shot 4
([picture](media/look-2-shot-04.png), from high up behind the figure, at noon), shot 11
([picture](media/look-2-shot-11.png), the lawn from very close, at noon) and shot 12
([picture](media/look-2-shot-12.png), a post of the row of three and its shadow, at 15:00). The
rest were drawn in Iso, before Walk was the game's camera.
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

| Step   | What is drawn               | Example of what a person sees            |
| ------ | --------------------------- | ---------------------------------------- |
| Full   | Everything                  | As the game                              |
| Step 1 | No far blur, no glow        | Far cliffs are sharp instead of soft     |
| Step 2 | Step 1, and simpler shadows | Shadows have a rougher edge              |
| Step 3 | Step 2, and fewer pixels    | The whole picture is a little less sharp |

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

## Decisions

| Decision                                                                                                                      | Reason                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The game is the yardstick for the 3D look.                                                                                    | Each planner looks like its game.                                                                                                                         |
| No game files, for now. Look again after the lighting work.                                                                   | The live site sends its files to every visitor, so the risk is the site itself. The lighting work is needed either way, and shows how far a rebuild gets. |
| Glade may copy how others light such models, with its own data.                                                               | A way of lighting is a method, not a file: colour strips for light, ink lines, soft dark in creases, rim and fill lights.                                 |
| The fourteen beta calibration screenshots are the reference set.                                                              | The game looks much the same now, and one fixed set keeps every comparison the same.                                                                      |
| The seven terrain lines above are the list, worked in that order, the lawn first.                                             | The lawn covers most of every picture, so fixing it changes the most.                                                                                     |
| On a slow device the look gives way in fixed steps, and 30 frames a second holds.                                             | A planner that stutters is hard to use, and the far blur is the part the game shows least. This answers roadmap Q-30 for graphics quality and shadows.    |
| Walk is the game's camera, with a plain figure made by Glade. The zoom moves the view nearer or farther, and no longer walks. | Every reference shot is taken from that camera, and the figure gives the scale. Zooming as the game does lets a person match a zoomed shot.               |
| Walk zooms the lens, as the game does: the camera stays where it is.                                                          | One camera place with a lens per shot fits shots 1, 2 and 3 better than a camera that moves nearer, and only that way does shot 2 line up.                |

## Open

- **Tilt in Walk.** Whether a drag tilts the view in Walk, or the zoom alone sets the tilt as the
  test pictures do today. Proposed: the zoom sets it.
- **The pass mark.** Proposed: a person who knows the game judges. A builder who works on a line
  hands in a pair: the reference shot and Glade's picture from the same spot, hour and camera. The
  line passes on a yes. Tests guard only what a machine can check, such as the measured colours.
- **Other painted detail.** Whether people paint Glade's own pictures for rock and wood, or formulas stay.
- **Items.** How far the lighting work lifts items built from simple parts.
- **Cost on real devices.** No phone is measured yet (risk R2). Until one is, nobody knows which
  step a 2021 mid phone lands on.
- **Paths, roads and edge lines.** Not compared yet.
