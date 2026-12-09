# Roadmap

> **In short:** 11 phases. Foundations and logging come first, then the shell, then editing,
> selection, paths, terrain, sharing, the builder, polish, and finally the research features.
> Phases 0–6 give a usable, shareable planner. Phases 7–8 add the builder and make it 1.0. Homes
> come after 1.0, in Phase 10. The game profiles already exist, so most phases build on them.

```mermaid
flowchart TB
    P0["Phase 0<br/>Foundations + editor"] --> P1["Phase 1<br/>Viewport + shell"]
    P1 --> P2["Phase 2<br/>Core editing"]
    P2 --> P3["Phase 3<br/>Selection + things on tables"]
    P3 --> P4["Phase 4<br/>Paths"]
    P3 --> P5["Phase 5<br/>Terrain"]
    P2 --> P6["Phase 6<br/>Library + sharing"]
    P2 --> P7["Phase 7<br/>Builder MVP"]
    P4 & P5 & P6 & P7 --> P8["Phase 8<br/>Release prep + polish → 1.0"]
    P8 --> P9["Phase 9<br/>Research features"]
    P8 --> P10["Phase 10<br/>Homes"]
```

Sizes: **S** = about 1 week, **M** = 2–3 weeks, **L** = 4–6 weeks (one person, part-time guesses).

## Done

- The repo, the pnpm workspace, TypeScript, ESLint, Prettier, the boundary and references tests,
  and CI (lint, typecheck, tests).
- The shared profile packages: `@glade/core`, `@glade/render`, `@glade/three`, `@glade/testkit`.
- Petit Planet's profile: the island and two home layouts, every rule with a test, the look, and
  render goldens.
- From Phase 0: the code style enforced (lint, file headers, coverage per package, property tests);
  `@glade/errors`, `@glade/logging`, `@glade/formats`, `@glade/edit`; `@glade/ui` with Storybook and
  story tests in Chromium; `@glade/petit-planet-ui` (theme, fonts, icons); the skeletons of
  `apps/web` and `apps/server` (`/api/v1/health`); a real-size island and its made-up catalog,
  made by a seeded generator. Phase 0 is done, apart from Docker and deploy (moved to Phase 8).

## Phase 0: Foundations (M)

| Deliverables                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------- |
| `packages/errors`: `Result`, the error shape, the error registry                                                      |
| `packages/logging`: event registry, logger, IndexedDB sink, `.gladelog` writer, redaction tests                       |
| `packages/ui`: design tokens, Button, IconButton, Toggle, Toolbar, Tooltip, Menu, Slider, Dialog in Storybook         |
| `packages/edit`: draft, patch, transaction, history, with the recording draft ([editing](edit/README.md)). Game-free. |
| CI jobs that apply so far ([CI](engineering/ci-and-deploy.md))                                                        |
| App skeletons: `apps/web` and `apps/server` (with `/health`)                                                          |
| Fixtures: a real-size island map and catalog                                                                          |
| ESLint import rules for the catalog, edit and ui packages, as they are added                                          |

**Exit:** CI green. Storybook builds. Editor tests pass, including "op then undo = start".

Docker, deploy and rollback wait for [release prep](#phase-8-release-prep-polish-and-audit-m--10).

## Phase 1: Viewport and the shell (M)

| Deliverables                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/viewport`: 2D host (canvas + `plan.draw`), 3D host (`MapScene`), render loop, FPS counter, look from time and season                                                                                                                                                                                                                                      |
| Shell layout: side panel, rail, phone top bar, viewport chrome, toolbox frame, viewport menu, preview, FPS/coords                                                                                                                                                                                                                                                   |
| Routing `/<game>/planner`, the game registry, game picker, theming, a generic home page stub at `/`                                                                                                                                                                                                                                                                 |
| The `_fixture` game's UI (both its maps) and Petit Planet's `ui` package with the island's UI (theme, modes, layers, environment)                                                                                                                                                                                                                                   |
| Camera tool, WASD, Q/E, zoom, the view key (`Z`), touch gestures; time slider + sky dome; snow; layers                                                                                                                                                                                                                                                              |
| The view controls of Q-33: a drag slides the ground in the Plan and in 3D, right drag turns and tilts, hold `Space` for the Camera, `N` for north up, zoom and tilt limits                                                                                                                                                                                          |
| Where the controls live (Q-39): the mode buttons at the top left of the map; the Camera in the side panel's Tools section, on the rail and in the phone's top bar; the toolbox with the mode's name and no tools of its own yet. The View control (Plan, Iso, Walk), zoom buttons and the compass in the viewport menu; a tap uses a control, a long press names it |
| Settings window (skeleton), Menu (skeleton)                                                                                                                                                                                                                                                                                                                         |

**Exit:** a real-size island opens in the Plan and in 3D on desktop and a real phone. The fixture's Plan-only
map opens with no View control. Every panel control works by keyboard. No axe errors. FPS and first 3D
build time measured on target devices (decides T-4).

The tool row that was built for Q-35 (the modes, the Pointer and the hand tool in the toolbox's top row;
the picture `planner-toolbox-mode-row.webp` on the reference shelf shows it) is taken out again:
[where the controls live](planner/screen.md) replaces it (Q-39). Nothing else of Q-35 changes: the
keys and what each input does stay as they are.

What is already built catches up with the design (Q-42): the hand tool is named **Camera**; the
Menu button shows who is logged in, and the Menu has the "View Profile" row, the share pill and the
names "Report Issue", "Log In" and "Log Out"; the Settings window has icons on its tabs, Theme as
three picture cards, a line of quiet text under each option, the log in the Debugging tab and the
links of the About tab; the pill at the bottom left reads "60 FPS · X 12 · Y 8"; the save status
reads "Saved", "Saving…" or "Not saved"; a failed save adds the problem "Couldn't save your changes"; a problem message has Details, Report issue and Dismiss
([the planner screen](planner/screen.md), [differences on purpose](ui/design-reference.md#differences-on-purpose)).
**Exit:** side by side with the design's screens, a person finds no control of the built planner
with another name, place or text, except the differences listed on that page.

## The 3D look

Runs beside Phases 2 to 8. The goal is the game's exact look and feel. The rules for the picture,
the reference shots and the numbered lines are in [the 3D look](look/README.md).

### Look 1: Walk is the game's camera

- In Walk a plain figure stands on the map, and the view sits close behind it as the game's camera does.
- The zoom moves the view nearer to the figure or farther from it; `W` `S` walk the figure.
- A person can stand the figure where a reference shot was taken, at the same hour.
- The frame rate of the island in Iso and Walk is measured on a real phone and written down.

**Exit:** a person stands the figure where reference shot 1 was taken and sees the same framing:
the fence, the two raised blocks and the far cliffs sit where they sit in the shot.

### Look 2: The lawn and its shadows

Built. It matched shots 2, 4, 11 and 12, and from Iso the lawn looked patchy and muddy. Look 2.5
puts that right.

- The lawn is made of leaf shapes with clear edges, in three or four flat greens.
- Large lighter and darker areas cross the lawn.
- Shadows are dark green with a clear edge, cut in leaf shapes where they fall on grass.

**Exit:** next to reference shots 2, 11 and 12, a person sees the same leaf shapes and the same
shadow edge in Glade's picture of the lawn.

### Look 2.5: The calm lawn

Built. Its sheet of three lightness levels has no right answer: the lawn needs two greens, not one
green made lighter (Look 2.8). Its leaves faded by their size on screen, which left the lawn's
edges textured and its middle smooth from Iso; Look 2.6 replaced that. The five checks of
[the 3D look](look/README.md#five-checks), on the lawn.

- From Iso the open lawn is one even green, with a few areas of slightly brighter light and no dark
  patches (Q1, lines 1 and 2).
- Leaf shapes inside the lawn show only when the figure stands close, and softly. The detail a
  person sees from Iso sits on the edges: where the lawn ends at a cliff top, at the foot of a
  post, at the rim of a shadow (Q2).
- A shadow on grass is a slightly deeper green, small and soft at its rim, never near black (Q3,
  line 5).
- Nothing is blurred by distance in Iso (Q4, line 7).
- The lawn and the top of a cliff are one green: no seam between them.
- One sheet shows the lawn at three levels of lightness, from today's to reference 15's, for a
  person to pick (Q5).

**Exit:** next to reference 15, with about as much of the island in view, a person calls Glade's
lawn calm and clean: no dark patches, no blur, a small soft shadow under each thing. From the spot
of reference shot 2, the lawn near the figure still shows its leaves.

### Look 2.6: One rule for grass detail

Built. The near tint, measured on shot 3, is full to 10 tiles from the camera and gone by 22.

[Grass detail by distance](look/README.md#grass-detail-by-distance), and the near tint of
[the lawn's two greens](look/README.md#the-lawns-two-greens).

- Leaf tufts stand by their distance from the camera along the ground, and by nothing else: full
  to 15 tiles, thinning from there, none past 42 tiles.
- A tuft has the lawn's own colour where it stands, at most 3.5 % lighter or darker.
- Tufts are scattered and turned by chance, overlap near the camera, and keep clear of items,
  paths, roads and water.
- A tuft catches shadows and casts none; the gaps between tufts are a little darker than their
  tops.
- Near the camera the lawn is deeper; the tint fades out with the same distance.
- The rule is the same in Iso and in Walk, at every zoom.

**Exit:** from Iso zoomed out, a person sees one even lawn from edge to edge, with no band of
leaves at any side. From the spot of reference shot 3, the lawn at the figure's feet shows leaves
and is deeper, and the lawn beyond the fence is light and smooth, as in the shot. Next to
reference shots 2 and 11, the lawn's leaves read as the same lawn.

### Look 2.7: Light, shade and the tone curve

Built. Cliffs, sand, water, paths and items have no base colours yet: their colours are read as
they look in the noon sun, so they are unchanged at noon. The lawn kept its one green until Look
2.8. Not built: the thin low haze and haze on the sky (Look 4), a shadow rim that is softer far
from its thing, and the quality steps.

[The chain](look/README.md#the-chain), [light by hour](look/README.md#light-by-hour),
[shadows, cloud shadows and creases](look/README.md#shadows-cloud-shadows-and-creases) and
[glow and the tone curve](look/README.md#glow-and-the-tone-curve).

- The picture is made by the chain: base colour, light, glow, tone curve. Nothing changes colour
  after the tone curve.
- The sun, the moon and the fill light take their colours from the table, hour by hour.
- A shadow takes away the sun only, so its colour comes from the fill light.
- Soft cloud shadows drift over everything; the fixed brighter areas on the lawn are gone.
- Creases dim the fill light only.
- Nothing is blurred by distance in Walk.

**Exit:** a flat test lawn in the spring lawn's light green lands on the
[check values](look/README.md#check-values), in sun and in shadow. A person steps through the hours
of a day and sees the light turn from blue-grey to cream to orange and back, with no hour that
looks grey or flat.

### Look 2.8: The lawn's two greens

Built, and lit by Look 2.7's chain: the greens go in as they look in the noon sun, and the chain
works them back to the table's greens. The sheets for the tint and the pattern's size wait for a
person to pick.

[The lawn's two greens](look/README.md#the-lawns-two-greens).

- The lawn takes its light green and its deep green from the table, by season and by hour.
- A soft pattern on the ground mixes the two.
- The ground, the tufts and the grass on a cliff's cap share one colour.
- The lightness level is gone.

**Exit:** next to reference 15, with about as much of the island in view, in spring at noon, a
person calls the lawn the same green. On the pair sheet for shot 3 and shot 4 a person settles the
tint and the size of the pattern.

### Look 3: Cliffs

- The top of a cliff is a thick, rounded cap of grass with big leaves that hang over the face, dark
  underneath (line 3).
- Lawn leaves stand in front of the foot of a cliff (line 4).
- A low cliff's face is light salmon with soft bands; a tall cliff has stripes of pink, lavender
  and purple (line 6).

**Exit:** next to reference shots 10 and 13, a person sees the same raised block: its cap, its face
and its foot.

### Look 4: Distance, sky, water and night

- Far things fade into [haze](look/README.md#haze) by their distance from the camera: blue by day,
  orange at dusk. Nothing is blurred (line 7).
- The sky has a few small gold stars with four points, a glowing sun in the shape of a paw, and
  small flat clouds (line 8).
- Water shows soft round lighter patches, and a pit shows the cliff's face above its water (line 9).
- At night cliff faces turn purple (line 10).

**Exit:** next to reference shots 3, 8 and 14, a person sees the same sky, the same pond and the
same night.

### Look 5: Light on items

- Items take their light from colour strips: the shade has its own colour, not a darker grey.
- Items have a thin ink line, soft dark in their creases, and rim and fill lights.

**Exit:** a fence of logs beside the figure, next to reference shot 5, reads as the same fence.
After this phase, the decision on game files is looked at again.

### Look 6: Quality steps

- Full, Step 1, Step 2 and Step 3, as in [what it may cost](look/README.md#what-it-may-cost).
- Glade steps down by itself when the frame rate stays under 30 frames a second.
- A person can pick a step in Settings.
- When Step 3 is still too slow, Glade says so and offers the Plan.

**Exit:** on a 2021 mid phone the island holds 30 frames a second in Iso and in Walk, and the step
that it lands on is written down.

## Phase 2: Core editing (L)

| Deliverables                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Editor worker, worker bridge, mirror (new map object per patch), crash recovery                                                                                 |
| The pipeline ([planner internals](planner/internals.md)) with log events for each step                                                                          |
| Shared object ops in `packages/edit` (place, move, rotate, remove) used by the island                                                                           |
| Profile tasks T-1 (houses and furniture layers) and T-2 (split the items chunk)                                                                                 |
| Pointer tool (picks what you see; one rule for a drag), hover/select highlights, drag move with live checks, the selection bar (rotate, delete, ✓ / ✕)          |
| Item drawer: tabs, cards, thumbnails, search; Place by card drag, by click, on touch (mid-view with ✓ / ✕) and by keyboard (the keyboard cursor: move, `Enter`) |
| `@glade/petit-planet-catalog`: base items with categories, bound with `bind`                                                                                    |
| Problems chip and tray + rule text for every rule                                                                                                               |
| Undo/redo, autosave, New/Open/Save locally                                                                                                                      |

**Exit:** journeys J1 and J2 pass in e2e. Transaction < 10 ms on an Apple M4. Worker crash
recovery tested.

## Phase 3: Selection, and things on tables (M)

| Deliverables                                                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rect, circle, lasso (by drag or by clicks), magic and double-click; set/add/subtract; selection mask; mode switching keeps it                                                                                                                |
| Selection and spotlight overlays in the viewport; screen-to-ground with `MapScene.pick`                                                                                                                                                      |
| Actions menu (all modes) with **Move** without a drag; copy/cut/paste/duplicate; Paste in the actions menu; Clear selection and the ways to combine in the side panel's Select section, on the rail and in the phone's top bar; ruler on `U` |
| Keyboard cursor with every tool (select shapes, pick up and move); Settings → Keybindings and the `?` key map                                                                                                                                |
| Things on tables: drop on a table, move with the table, rules S1–S3 text; a few base tables and small things. Profile task T-3.                                                                                                              |

**Exit:** property tests for set maths pass. Keyboard-only selection e2e passes. J7 passes on a
phone. A cup dropped on a table moves with the table.

## Phase 4: Paths (S–M)

Brush, Eraser, Fill, Cut, each a pill with its name, with the size or the cut type and a hint right of them; hold `Alt` to flip, `Shift` for a straight stroke, `[` `]` for the size; move, rotate, delete, copy and paste for path selections; palette; brush settings; see-through items in Paths mode. **Exit:** J4
passes.

## Phase 5: Terrain (L)

| Deliverables                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cliffs and Water tools: the one-layer Brush and Eraser in both modes, Fill in Water, with the shared paint rules (`Alt`, `Shift`, `[` `]`), a preview, red stripes for blocked blocks, Cut for corners                                                               |
| **Raise / Lower** (a row of the actions menu that opens a slider, and `Page Down` / `Page Up`) for land **and water**, with live terraces and skipped-block display                                                                                                  |
| Lift and drop with live terraces (temporary terrain overlay), last-good-position snap back; rotate, delete, copy and paste for terrain selections. In the base release, no flag.                                                                                     |
| Terrain ops in `@glade/petit-planet-edit`: `brushLayer`, `raise` / `lower`, `raiseWater` / `lowerWater`, `transplant`, terraces, live waterfall checks. Built on the profile's `setTerrain`, `isEditableTerrain`, `edgeRun`, `fallSides`, `maxStepBetweenNeighbors`. |
| Layer precedence rules ([moving things](planner/behaviour.md#moving-things))                                                                                                                                                                                         |

**Exit:** J3, J5 and J6 pass. Property test: after any terrain op, rule T3 holds in the changed
area.

## Phase 6: Library and sharing (L)

| Deliverables                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accounts: Better Auth with anonymous users and Google, sessions, moving ownership on sign-in, Settings → Account, privacy page                                       |
| Server: API, SQLite, drafts, snapshot blobs, upload checks, limits, clean-up, metrics                                                                                |
| Draft autosave to the server, IndexedDB edit buffer, reload on a newer revision (no conflict dialog)                                                                 |
| Library window, login screen                                                                                                                                         |
| The Share window (Private / Public cards, update shared map) and the share pill in the Menu, links, draft URLs and the private-map page, view-only maps, make a copy |
| `glade-admin` CLI on the server: stats, abuse cases, hide, ban, delete user                                                                                          |
| Abuse reports: Report button, cases, auto-hide, ntfy alerts, `glade-triage` with Claude Code                                                                         |
| Pack publishing and loading                                                                                                                                          |
| Bug reports + `glade-log` CLI (show, filter, timeline, replay)                                                                                                       |

**Exit:** these pass e2e: save anonymously → share → open on another device → make a copy;
log in on two devices and see the same maps; a stale device reloads the latest version; making a map
private leaves copies working. A report round trip works.

**Milestone: Planner 1.0 beta** (Phases 0–6).

## Phase 7: Builder (L)

| Deliverables                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/builder`: part tree, faces, layout rules, compile to a model, recipe format                                                                                        |
| Builder window + standalone route; the Define → Build → Save step bar                                                                                                        |
| Templates: Item, Fence / hedge, Building, Tree, Shrub / flower, Crop, Bridge, Incline, Path, Placeable; switching templates converts                                         |
| Basic shapes; Spin and Push with the outline panel; smart parts: Legs, Case, Drawer, Drape, Sling, Cushion, Tube frame, Book row, Handle, Trim, Roof; catalog items as parts |
| Drop onto faces (flat against curves), handles, mirror by default, row and circle repeat                                                                                     |
| Materials and patterns (T-5); markings: Surface and Door (T-7)                                                                                                               |
| Problems panel, save dialog, open from planner, connection preview                                                                                                           |

**Exit:** the seven test items ([builder](builder/README.md#test-items)) pass as e2e tests, each in
no more steps than its recipe. Every compiled recipe passes `entryProblems` (property test).

## Phase 8: Release prep, polish and audit (M) → 1.0

**Release prep** comes first. Until then, CI runs the tests on every push, and nothing is deployed.

| Deliverables                                                                                            |
| ------------------------------------------------------------------------------------------------------- |
| Docker image (the web app and the server), compose file ([CI and deploy](engineering/ci-and-deploy.md)) |
| CI jobs: build, Docker smoke test, bundle size, licence and audit                                       |
| Deploy with automatic rollback, and a **rollback drill**                                                |
| Backups and monitoring                                                                                  |

**Then polish and audit:** real phone testing, manual VoiceOver and NVDA pass, guide content,
performance pass, release checklist, first public release.

## Phase 9: Research features (L, ongoing)

Sculpt (terrain merge, dent, push/pull faces), builder parts that bend to a curve, soft blend,
patterns you draw yourself.

## Phase 10: Homes (L)

| Deliverables                                                                                  |
| --------------------------------------------------------------------------------------------- |
| Home UI: Floor, Walls, Ceiling, Decor modes, layers, rule text, screen reader text            |
| Home ops: floor, wall and ceiling items, coverings, things on tables (shared with the island) |
| New map dialog with map types; library cards show the map type                                |
| Base catalog: wall items, ceiling items, wallpaper, flooring                                  |
| Builder templates: Wall item, Ceiling item, Wallpaper, Flooring                               |

**Exit:** make a home, hang a picture, lay a floor, set a cup on a table, share it, open it on
another device.

## Phase 11: AI apps (MCP) (M)

Needs Phase 6 (accounts and the server). Can move earlier once Phase 6 is done. Pack tools need
Phase 7.

| Deliverables                                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------- |
| Better Auth MCP plugin: app registration, the Allow page, tokens, Settings → Account → MCP section (connected apps, how to connect) |
| `/mcp` (Streamable HTTP) with the fixed tool list, relaying calls to the newest focused tab                                         |
| The live socket (`/api/v1/live`): hello, focus, heartbeat, calls and results                                                        |
| `AppCall` events in the pipeline, the "Claude placed 14 items · Undo" note, the working badge                                       |
| `describe` and `view` text from each game's `ui` package; `get_picture` with an off-screen `MapScene`                               |
| Pack tools, once the builder exists                                                                                                 |

**Exit:** from Claude Code, with Glade open: place 20 items in one `transaction`, see them appear in
the tab at once, undo them with ⌘Z. With Glade closed, every tool answers "Glade isn't open".
([AI apps (MCP)](server/mcp.md))

## Later

The real home page (needs a design) · first-time tutorial overlay · live co-editing · Palworld · Stardew Valley ·
translations · invite editors to a map (signed-in users) · Discord sign-in (Q-27) · custom home layouts (Q-24) · link a house on the island to its
home (Q-25) · item states, like an open window (`itemModel`) · terrain for other games (likely a new terrain model
per game), when they arrive.

## Profile and engine tasks

Changes to the shared profile packages and Petit Planet's profile that the phases above need.
Each keeps the profile rules: shared packages stay game-free, rules stay customizable, every change
has tests.

| Id  | Change                                                                                                                                                                                                                                             | Why                                                                                        | Size | Phase          |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---- | -------------- |
| T-1 | **Split the island's `items` layer toggle** into buildings and other items (2D and 3D). Done: `buildings` and `items`. In 3D a hidden item still leaves its cut in the lawn's leaves (the lawn is built round items, and hiding rebuilds nothing). | Separate Buildings and Furniture layers.                                                   | S    | 2              |
| T-2 | **Split the island's items chunk** by area, so changing one item rebuilds only the items near it.                                                                                                                                                  | Today any item change rebuilds all 914 items and plants in 3D (15.6 ms on an Apple M4).    | S–M  | 2              |
| T-3 | **A writer for things on tables** (`putOnSurface`), and `surfaceOf` in the public API.                                                                                                                                                             | Every other layer has a typed writer; this one has only a reader.                          | S    | 3              |
| T-4 | **Build 3D chunks off the main thread** (let `MapScene` take chunks built in a worker).                                                                                                                                                            | The first 3D build of the island takes 0.65 s on an Apple M4. Only if phones are too slow. | M    | 1–2, if needed |
| T-5 | **Materials and patterns on model parts** (wood, marble, glass…; stripes, waves, scales…), made by rules from colours.                                                                                                                             | The builder's Paint. Patterns exist for wallpaper, flooring and paths, which is a start.   | M    | 7              |
| T-6 | **A `crop` kind** under `plant`, with a 1 × 1 or 2 × 2 tile footprint (plants are one tile today).                                                                                                                                                 | The builder's Crop template.                                                               | S–M  | 7              |
| T-7 | **A `door` field on buildings**: a marked part of the model. The item formula skips its own door when it is set, and the hover marker reads the front from it.                                                                                     | The builder's Building template.                                                           | S    | 7              |

### Measured speed

Apple M4, Node, a real-size island (375 items, 539 plants, 0 violations, 147 KB file):

| Task                                                                                           | Time    | Meaning                                                                |
| ---------------------------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------- |
| Load the map file                                                                              | 5.1 ms  | 🟢 Instant.                                                            |
| Check the whole map                                                                            | 8.7 ms  | 🟢 Fine on load.                                                       |
| Check only the area around one item (`region`)                                                 | 3.4 ms  | 🟢 Good for live drag checks.                                          |
| Copy the whole map                                                                             | 6.4 ms  | 🟡 Avoid on every change: the editor records changes instead.          |
| Save to text                                                                                   | 2.3 ms  | 🟢 Autosave is cheap.                                                  |
| Move one item with a full copy and diff                                                        | ~20 ms  | 🟡 Too slow for every frame; the recording draft aims for under 5 ms.  |
| 3D: rebuild after moving one item                                                              | 15.6 ms | 🟡 All items sit in one chunk (T-2).                                   |
| 3D: build the whole island the first time                                                      | 0.65 s  | 🟡 Once, on load. Phones may be 3–5 times slower; show a progress bar. |
| In Chrome (Apple M4 GPU), the real-size fixture island (460 items, 730 plants): first 3D build | 0.36 s  | 🟢 Under the 1 s budget.                                               |
| In Chrome (Apple M4 GPU), the same island in 3D, iso and walk                                  | 60 fps  | 🟢 Meets the desktop budget. Phones not measured yet.                  |

## Risks

| #   | Risk                                                                | Chance | Impact | What we do                                                                                 |
| --- | ------------------------------------------------------------------- | ------ | ------ | ------------------------------------------------------------------------------------------ |
| R1  | Sculpt (merging terrain) is harder than hoped                       | High   | Medium | Ship lift and drop with live terraces first. Sculpt is research behind a flag.             |
| R2  | 3D is slow on phones                                                | Medium | High   | Measure in Phase 1. Quality settings. Worker. 2D default on weak devices.                  |
| R3  | Making enough base items takes long                                 | Medium | Medium | Start small, with the kinds every map needs. Community packs.                              |
| R4  | Legal: fonts, names, look-alike items                               | Low    | High   | Open fonts only. Original models. No game assets. "Fan project, not affiliated" note.      |
| R5  | Abuse of free accounts and sharing                                  | Medium | Medium | Limits per IP and per user, abuse reports, `glade-admin` hide and ban, no HTML in content. |
| R6  | The server goes down                                                | Medium | Medium | Edits wait in IndexedDB; recent maps are cached. Backups. Clear "saving paused" message.   |
| R7  | Scope creep                                                         | High   | Medium | Phases with exit criteria. "Later" list.                                                   |
| R8  | A 3D canvas is hard for screen reader users                         | Medium | Medium | Keyboard cursor, text descriptions, testing with real users.                               |
| R9  | A log leaks content by mistake                                      | Low    | High   | Registry with allowed fields only, redaction tests, review of every new event.             |
| R10 | The builder doesn't feel "smart"                                    | Medium | Medium | Prototype layout rules in Storybook early; test with users before Phase 7.                 |
| R11 | Editing is a lot of code to keep right                              | Medium | High   | Small game-free core with property tests: any op, then undo, gives back the start.         |
| R12 | Shared code bends to fit one game                                   | Medium | Medium | Build for the games that exist; move code up only when a second game needs it.             |
| R13 | 3D is slow to update after edits on big islands (all items rebuild) | Medium | Medium | T-2. Until then, wait for the drag to end before calling `setDoc`.                         |
| R14 | An anonymous user loses their account (cleared cookies, new device) | Medium | Medium | Nudges to log in after the first share and the 3rd map.                                    |
| R15 | A connected AI app makes changes you didn't want                    | Medium | Low    | Every call is one undo step with a note. Tools can't share or delete. Disconnect at once.  |

## Open questions

Each has a proposed answer.

| #    | Question                                                                                                                                                                                                                                                                                                                                                                                                            | Proposed answer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-1  | What does **Home** do before the homepage exists?                                                                                                                                                                                                                                                                                                                                                                   | Decided: a generic stub that lists the games and uses no game's look.                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Q-2  | Which domain?                                                                                                                                                                                                                                                                                                                                                                                                       | One domain. All URLs in these docs are placeholders.                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Q-3  | Does Items mode include plants, houses and bridges?                                                                                                                                                                                                                                                                                                                                                                 | Yes: it covers everything from the catalog drawer.                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Q-4  | Are the key choices OK: Shift = swap tools, Ctrl = add, Alt = subtract, `[` `]` = rotate, `1`–`4` = modes?                                                                                                                                                                                                                                                                                                          | No: replaced by Q-33. `1`–`4` stay the modes. All keys can be changed, except `Tab`.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Q-5  | Petit Planet item categories?                                                                                                                                                                                                                                                                                                                                                                                       | Decided: the game's own categories, one level: Basic Furniture, Functional, Interior Fixtures, Decorations, Greenery, Outdoor, Facilities, Plants, Other.                                                                                                                                                                                                                                                                                                                                                |
| Q-6  | Live co-editing (two people at once)?                                                                                                                                                                                                                                                                                                                                                                               | Not in 1.0. Each map has one owner; others make a copy. Later: invite editors who are logged in.                                                                                                                                                                                                                                                                                                                                                                                                         |
| Q-7  | How does a library move to another device?                                                                                                                                                                                                                                                                                                                                                                          | Log in with Google (optional).                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Q-8  | How long are shared maps kept?                                                                                                                                                                                                                                                                                                                                                                                      | Snapshots: until the owner stops sharing, then 30 days. Drafts: kept. Pack versions: while a map uses them. Review at 10 GB.                                                                                                                                                                                                                                                                                                                                                                             |
| Q-9  | Fonts for Petit Planet?                                                                                                                                                                                                                                                                                                                                                                                             | Decided: Baloo 2 for titles, Nunito for the UI.                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Q-10 | Licence for the base catalog data?                                                                                                                                                                                                                                                                                                                                                                                  | CC BY 4.0 (the code is MIT).                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Q-11 | Where do bug reports go?                                                                                                                                                                                                                                                                                                                                                                                            | Stored on the server. A maintainer reviews them with `glade-log`, then one command opens a GitHub issue. Nothing posts by itself.                                                                                                                                                                                                                                                                                                                                                                        |
| Q-12 | Must a map follow all rules to be shared?                                                                                                                                                                                                                                                                                                                                                                           | No. Works in progress can be shared.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Q-13 | Fences: fixed 1 × 1 footprint with a 0.5–1 tile body. OK?                                                                                                                                                                                                                                                                                                                                                           | Yes (linking pieces must be exactly one tile).                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Q-14 | Patterns in the builder for 1.0?                                                                                                                                                                                                                                                                                                                                                                                    | Decided: yes. Most real items need them (stripes, waves, bricks).                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Q-15 | What does raising and lowering water do?                                                                                                                                                                                                                                                                                                                                                                            | Decided: water moves with the land under it and stays one block deep. It can't rise above the land around it; lowering adds terraces to the banks.                                                                                                                                                                                                                                                                                                                                                       |
| Q-16 | Any usage analytics?                                                                                                                                                                                                                                                                                                                                                                                                | None. Only bug reports (opt-in) and server metrics.                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Q-17 | Is 200 undo steps enough?                                                                                                                                                                                                                                                                                                                                                                                           | Yes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Q-18 | Keep local save points (version history) per map?                                                                                                                                                                                                                                                                                                                                                                   | Left out of the first version (Q-50): the Menu has no Save entry. Later: the last 20 named saves, on this device.                                                                                                                                                                                                                                                                                                                                                                                        |
| Q-19 | Show the time slider range only from 7:00 to 21:00?                                                                                                                                                                                                                                                                                                                                                                 | Yes, it matches Petit Planet's 4 presets.                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Q-20 | Default drag check rate (10 per second) and how long a problem stays (8 s)?                                                                                                                                                                                                                                                                                                                                         | Yes. Both can be changed in Settings.                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Q-21 | Homes (inside houses) in 1.0?                                                                                                                                                                                                                                                                                                                                                                                       | No. The shell supports many map types from Phase 1 (cheap), but the Home planner is Phase 10, after 1.0.                                                                                                                                                                                                                                                                                                                                                                                                 |
| Q-22 | Things on tables in 1.0?                                                                                                                                                                                                                                                                                                                                                                                            | Yes, on the island, in Phase 3. It is small, and the base catalog will have tables.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Q-23 | Wallpaper and flooring with the user's own pictures?                                                                                                                                                                                                                                                                                                                                                                | Not at first: colours and shapes only. Pictures mean storing images, size limits and checking content.                                                                                                                                                                                                                                                                                                                                                                                                   |
| Q-24 | Let users design their own home layouts (rooms, doors)?                                                                                                                                                                                                                                                                                                                                                             | Not at first. Only the game's layouts. The profile can make a map for any layout, so this is possible later.                                                                                                                                                                                                                                                                                                                                                                                             |
| Q-25 | Link a house on the island to its home design?                                                                                                                                                                                                                                                                                                                                                                      | Later. Maps don't link to each other, so Glade would keep the link in its own map file.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Q-26 | Are the words OK: **map type** (island, home) and **map** (one design you make)?                                                                                                                                                                                                                                                                                                                                    | Yes. The UI never says "map type"; it says "Island" or "Home".                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Q-27 | Discord sign-in as well as Google?                                                                                                                                                                                                                                                                                                                                                                                  | Later, if people ask. One config block in Better Auth.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Q-28 | Show an author name on shared maps?                                                                                                                                                                                                                                                                                                                                                                                 | Not in 1.0. Later: an optional display name, never the Google name by default.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Q-29 | Can anonymous accounts connect AI apps?                                                                                                                                                                                                                                                                                                                                                                             | Decided: no. AI apps need a logged-in account, so they work across browsers and devices. The Allow page asks to log in first.                                                                                                                                                                                                                                                                                                                                                                            |
| Q-30 | Where do the settings the docs need but the design doesn't show go? Dyslexia-friendly font, high contrast, colour-blind highlight colours, tooltip delay, layout (Auto, Desktop, Phone), mouse and touch speed, invert zoom, wheel zooms or slides, two-finger tap to undo, graphics quality, shadows.                                                                                                              | Graphics quality and shadows: decided, one setting with fixed steps ([the 3D look](look/README.md#what-it-may-cost)). The rest: not decided. Each gets a place in a Settings tab, or is dropped.                                                                                                                                                                                                                                                                                                         |
| Q-31 | Who owns `Tab`, and which key switches between the Plan and 3D?                                                                                                                                                                                                                                                                                                                                                     | Decided: `Tab` always moves the keyboard between controls, on the map too, so no one is stuck on the map. `Z` switches the view.                                                                                                                                                                                                                                                                                                                                                                         |
| Q-32 | Does the keyboard cursor turn on when `Tab` moves the keyboard onto the map?                                                                                                                                                                                                                                                                                                                                        | Decided: yes. It turns on whenever the map gets the keyboard by a key (`Tab` or `F6`).                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Q-33 | Which mouse, key and touch controls move the view, add to a selection and rotate?                                                                                                                                                                                                                                                                                                                                   | Decided: a drag slides the ground, right drag turns, `Space` = Camera, `Shift` = more, `Alt` = less, `R` = rotate, `U` = ruler ([controls](planner/behaviour.md#controls)).                                                                                                                                                                                                                                                                                                                              |
| Q-34 | What is "empty ground" for the Pointer in Cliffs and Water mode, where every block is land or water?                                                                                                                                                                                                                                                                                                                | Decided: Cliffs: land at the map's most common height. Water: dry land. A click there selects nothing and clears the selection ([the Pointer](planner/behaviour.md#the-pointer)).                                                                                                                                                                                                                                                                                                                        |
| Q-35 | Are all the planner's controls one consistent set, usable with a mouse, a finger and a keyboard?                                                                                                                                                                                                                                                                                                                    | Decided: yes, as written in [controls](planner/behaviour.md#controls), with [the reasons](planner/behaviour.md#why-these-controls). Where the controls sit on screen changed afterwards: Q-39.                                                                                                                                                                                                                                                                                                           |
| Q-36 | Should a drag while placing lay a row of the item (a fence line, a row of trees)?                                                                                                                                                                                                                                                                                                                                   | Not decided. Yes: one copy per footprint along a straight line, as one undo step. Until then a click places one.                                                                                                                                                                                                                                                                                                                                                                                         |
| Q-37 | Does a problem message close by itself after 8 s ([screen](planner/screen.md#problems)), or wait in the tray ([accessibility](ui/accessibility.md))? The two pages disagree.                                                                                                                                                                                                                                        | Not decided. The peek closes by itself; the message waits in the tray until it is dismissed.                                                                                                                                                                                                                                                                                                                                                                                                             |
| Q-38 | Builder: how does a keyboard-only person draw an outline (Spin, Push) and move or resize the builder window?                                                                                                                                                                                                                                                                                                        | Not decided. Outline points as a list of fields. The window is not moved or resized: **Open full page** gives the room.                                                                                                                                                                                                                                                                                                                                                                                  |
| Q-39 | Where do the planner's controls live?                                                                                                                                                                                                                                                                                                                                                                               | Decided, for now: the mode buttons at the top left of the map; the Camera, the Pointer and the select tools in the side panel (the rail, the phone's top bar); the paint tools and their options in the toolbox, on desktop and on the phone ([the planner screen](planner/screen.md), [the reasons](planner/behaviour.md#why-these-controls)). One row for every tool was built and taken out. Looked at again once Glade is built (Q-42).                                                              |
| Q-40 | Do **Select all** and **Paste** get buttons in the side panel's Select section?                                                                                                                                                                                                                                                                                                                                     | Decided: no. Paste is in the actions menu (right click, long press, **•••** on the selection bar). Select all is left out of the first version: a Rectangle dragged over the map does the same.                                                                                                                                                                                                                                                                                                          |
| Q-41 | What does the phone's toolbox sheet show when it is closed?                                                                                                                                                                                                                                                                                                                                                         | Decided: one line, as in the first design: the mode's name, the name of the tool in hand (in Items: the item count) and an arrow. The tools are hidden until the sheet is opened.                                                                                                                                                                                                                                                                                                                        |
| Q-42 | Does what a person sees follow the design?                                                                                                                                                                                                                                                                                                                                                                          | Decided: yes. Names, places, looks and texts are the design's; the keys and gestures of Q-33 and Q-35 stay. Every difference on purpose is in one table ([the design is the reference](ui/design-reference.md#differences-on-purpose)). In the Menu and in Settings, what is better than the design stays (names under the Menu's icons, Interface size). Looked at again once Glade is built.                                                                                                           |
| Q-43 | Where does the owner write the note that visitors read under "Version note"? The design shows the note and no place to write it.                                                                                                                                                                                                                                                                                    | Decided: a field "Version note" in the Share dialog, optional, up to 200 characters. The note goes with the next version shared ([the Share dialog](server/sharing.md#the-share-dialog)).                                                                                                                                                                                                                                                                                                                |
| Q-44 | What does "View Profile" in the Menu open? The design has the row and no profile screen.                                                                                                                                                                                                                                                                                                                            | Decided: Settings → Account, until there are profiles (Q-28).                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Q-45 | The Report Map dialog takes files. How many, how big, and where are they kept? The design also names `.glade` files, and Glade has no map files.                                                                                                                                                                                                                                                                    | Decided: up to 3 files, images or video, 10 MB each, kept with the report and deleted with it. No `.glade` files: Glade has no map files.                                                                                                                                                                                                                                                                                                                                                                |
| Q-46 | What does unticking "Include the map link and version" in the Report Map dialog do? Reports are grouped by map and version.                                                                                                                                                                                                                                                                                         | Decided: the box is left out. A report about a map always carries its link and version.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Q-47 | The report reasons are now Inappropriate, Spam or ads, Copied without credit, Broken, Something else. Does "Broken" count toward hiding a map, and where does a report about personal information go?                                                                                                                                                                                                               | Decided: "Broken" never counts toward hiding a map. Personal information goes under "Inappropriate".                                                                                                                                                                                                                                                                                                                                                                                                     |
| Q-48 | Deleting a shared map in the Library asks nothing and shows Undo. Does its link keep working?                                                                                                                                                                                                                                                                                                                       | Decided: no. Undo is offered for 10 seconds. After that the link shows the private-map page.                                                                                                                                                                                                                                                                                                                                                                                                             |
| Q-49 | Is a map that was shared and then made Private a draft again in the Library?                                                                                                                                                                                                                                                                                                                                        | Decided: yes. Drafts are the maps that have no public link now.                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Q-50 | The design's Menu has New, Save As and Share only. Do named save points (Q-18) still exist, and where?                                                                                                                                                                                                                                                                                                              | Decided: save points are left out of the first version. Save As makes a copy, and Undo covers the rest.                                                                                                                                                                                                                                                                                                                                                                                                  |
| Q-51 | Does **Clear** in Settings → Debugging delete the stored log, or only empty the list on screen?                                                                                                                                                                                                                                                                                                                     | Decided: it deletes the log stored in this browser.                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Q-52 | Builder: how does a person slide a part on its face without a drag? The design's part panel has sliders for the settings and nothing for the position.                                                                                                                                                                                                                                                              | Decided: position fields. The Shape tab starts with **Position**: two number fields with − and +, **Left / right** and **Front / back** ([the part panel](builder/README.md#the-part-panel)).                                                                                                                                                                                                                                                                                                            |
| Q-53 | Builder: the design's sample items differ from the rules. A Fence starts 2 × 0.5 with steppers (rule: always 1 × 1), a Shrub is 0.5 × 0.5 (rule: whole tiles), a Bridge is 1 × 3 (rule: 4 to 7 long), Path and Tree show footprint handles (rule: fixed), a Building's doorstep is a surface (rule: Item and Fence only), and "Needs a door" can be switched off (rule: a Building needs a door). Which side holds? | Decided: the rules hold; the design's numbers are sample values. An option pill that a rule fixes shows the rule and can't be switched.                                                                                                                                                                                                                                                                                                                                                                  |
| Q-54 | Builder: what does a Spin's **Smoothness** count, and are flutes (the old Ribs) gone?                                                                                                                                                                                                                                                                                                                               | Decided: Smoothness is the number of sides, 6 to 48 in steps of 2. **Faceted** shows the sides flat. No flutes in the first version.                                                                                                                                                                                                                                                                                                                                                                     |
| Q-55 | Builder: the design draws the hint, the outline editor, the fence card, the empty-item card and the shelf's search field on the page only. Where are they in the builder window and on a phone?                                                                                                                                                                                                                     | Decided: the search field at the top of the Parts tab; the outline editor over the view; the empty-item card in the view; the hint and the fence card on the page only. The view buttons sit at the top left of the view everywhere ([the bottom sheet](builder/README.md#the-bottom-sheet)).                                                                                                                                                                                                            |
| Q-56 | Builder: the design has ten colour swatches and shows the two pattern colours without a way to change them. Is there a wider choice?                                                                                                                                                                                                                                                                                | Decided: the ten swatches only. A tap on the second pattern swatch picks the pattern's other colour from the same ten.                                                                                                                                                                                                                                                                                                                                                                                   |
| Q-57 | Builder: texts the design does not give. The title of the outline card for a Push part; what the Save step says while the item has no parts; the Style chips of Legs, Handle, Trim and Roof.                                                                                                                                                                                                                        | Decided: "Push outline"; the Save step shows a lock with "Add a part first"; each smart part lists its own styles as chips.                                                                                                                                                                                                                                                                                                                                                                              |
| Q-58 | Does the planner become a full view: the map fills the window and every control floats on it?                                                                                                                                                                                                                                                                                                                       | Open. Today's three cards (side panel, map, toolbox) feel blocky and stuffy, and the map gets about 62 % of a 1440 × 900 window. The wish: a cosy builder with the feel of an art program. Directions are drawn on a separate canvas; the design canvas stays the reference until one is picked ([the design is the reference](ui/design-reference.md)). Reference pictures on the shelf: `petitmaker-full-view-island-map-planet-prompt.png`, `petitmaker-flat-3d-island-terrain-mountains-editor.png`. |
| Q-59 | Do Select, Brush and Eraser share one way to say what shape a drag makes?                                                                                                                                                                                                                                                                                                                                           | Decided, to try: one **Shape** row (Freehand, Line, Rectangle, Circle) that Select, Brush and Eraser all use, so it is learnt once. Select keeps **Magic** too: a click selects everything connected (a block of terrain, connected paths). With no tool in hand a person has the Pointer. This replaces "select with Rectangle, then Fill" as the way to paint a shape. Reference: `petitmaker-brush-shape-auto-trim-road-brush-texture-palette.png`.                                                   |
| Q-60 | Can a stroke trim its own corners?                                                                                                                                                                                                                                                                                                                                                                                  | Wanted; the form is proposed: Brush has a **Trim** choice (None, Clip, Round) that cuts the corners of what was just drawn, with Cut's rules. Cut stays for one corner at a time.                                                                                                                                                                                                                                                                                                                        |
| Q-61 | Is the island flat while building?                                                                                                                                                                                                                                                                                                                                                                                  | Proposed: the Plan and Iso are flat, Walk keeps the planet's curve. The curve is hard to work on and reads well when walking. Open.                                                                                                                                                                                                                                                                                                                                                                      |
| Q-62 | How does the island get the game's exact outline (where the lawn meets the beach) and its landmarks' places?                                                                                                                                                                                                                                                                                                        | Open. Today the island is a square. Proposed: one traced outline per planet, taken from the owner's own top-down screenshots, as the calibration shots were. No other planner's data is copied.                                                                                                                                                                                                                                                                                                          |
| Q-63 | Smart tools (spray a hill, drag a river, grow a wood)?                                                                                                                                                                                                                                                                                                                                                              | Proposed: later, as an advanced option, after shapes and trim exist. Open.                                                                                                                                                                                                                                                                                                                                                                                                                               |
