# Planner internals

> **In short:** Every user action goes through the same **5 steps**, always in order: Capture → Interpret → Plan → Check → Present. The real map lives in a background **worker**, with **the editor** ([editing](../edit/README.md)). The screen keeps a read-only copy. Nothing changes the map except a committed transaction; the profile's rules only answer "what is wrong?".

## The action pipeline

```mermaid
flowchart LR
    A["1. Capture<br/>raw input → clean event"] --> B["2. Interpret<br/>tool state machine → intent"]
    B --> C["3. Plan<br/>intent → ops"]
    C --> D["4. Check<br/>worker runs transaction,<br/>rules check"]
    D --> E["5. Present<br/>update screen, problems,<br/>autosave, log"]
    B -. "no intent<br/>(e.g. hover)" .-> E
    C -. "plan error" .-> E
```

| Step         | Input                                    | Output                                                                                                              | Can fail with                | Pure?                                |
| ------------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------------------ |
| 1. Capture   | DOM pointer, touch, key events           | `InputEvent` (world point, cell, buttons, keys, gesture)                                                            | —                            | Yes (plus reading the screen)        |
| 2. Interpret | `InputEvent` + tool state                | `Intent` or nothing                                                                                                 | `GLD-INT-*`                  | Yes                                  |
| 3. Plan      | `Intent` + mode + selection + map mirror | `Op[]` + label ("move 3 chairs")                                                                                    | `GLD-PLAN-*`                 | Yes                                  |
| 4. Check     | `Op[]`                                   | `TxResult` (committed / rejected / unchanged) + patch. The editor runs the ops; `validate` checks the changed area. | `GLD-CHECK-*`, worker errors | No (runs in the worker)              |
| 5. Present   | Result of any step                       | Store updates, stage update, problems, announcement, autosave, log                                                  | `GLD-PRES-*`                 | No (the only step with side effects) |

**Rules**

1. Steps run **in order**. No step is skipped. No step calls a later step directly.
2. Each step returns a `Result`: `{ ok: true, value }` or `{ ok: false, error }`. Steps never throw across the boundary.
3. Every run gets an **action id**. Every log line in that run carries it.
4. Only step 5 changes state or the screen.

**What it looks like in code**

```ts
// packages/planner/src/pipeline/run-action.ts
export async function runAction(input: InputEvent, deps: PipelineDeps): Promise<Outcome> {
  const run = startRun(input, deps.log); // new action id, "action.start" log

  const intent = interpret(input, deps.tools.current()); // step 2
  if (!intent.ok || intent.value === null) return present(run, intent, deps);

  const plan = planOps(intent.value, deps.context()); // step 3
  if (!plan.ok) return present(run, plan, deps);

  const checked = await deps.worker.transact(plan.value); // step 4
  return present(run, checked, deps); // step 5
}
```

**Where it is:** `packages/planner/src/pipeline/`. `steps.ts` holds the pure steps (`capture`,
`interpret`, `planOps`), `run-action.ts` the runner (`runAction`: Check is the editor worker's
`transact`, Present the screen's part and the last log line), and `place-tool.ts` the Place tool: a
card in hand knows its layer, grid and footprint once, and `placeCell` puts the footprint's middle
under the pointer, snapped to the layer's grid. Each step logs one line, `planner.action.captured`,
`interpreted`, `planned`, then `committed`, `rejected` or `unchanged`, then `presented`, under the
action id (its `trace`) with the step as its `span`. An action that stops early (no intent, no
plan) still ends with `presented`. The page wires it in `apps/web/src/app/planner/use-placing.ts`:
the copy under the pointer asks the worker's `preview` whether the spot is free (newest wins), and a
click runs the action. With the Pointer in a mode that selects things (`ModeDef.selects`), Capture
also reads the thing the click picks (`viewport.thingAt`), Interpret makes `Select { thing,
combine }` (`Shift` adds, `Alt` takes out, else the options bar's Set, Add or Subtract), and Plan
works out the selection after it (`combineSelection` in `packages/planner/src/selection.ts`, no
ops). A selection is not a map edit, so Check has nothing to run: a Select run logs four lines,
the last one `presented` with `selected`. The page wires it in
`apps/web/src/app/planner/use-selecting.ts`. The selection bar's buttons and their keys (`R`,
`Shift + R`, `Delete`, `Backspace`) are actions too: Capture logs the command and where it came
from (`input` is `key` or `button`), Interpret makes `Rotate { things, dir }` or
`Delete { things }` from the selection (nothing selected: no intent), Plan makes a `rotate` op for
each selected thing whose layer turns, or a `remove` op for each, labelled "rotate 2 items" or
"delete 1 item", and Check runs them as one strict transaction. A turn the rules refuse is
`rejected`: the map is unchanged, and the page hands the rules that refused it to the problems
chip. A drag that moves things ends in an action too, when it is let go: Capture logs a `drop`
(`input` is `drop`) and finds the map point under it, Interpret makes `Move { things, dx, dy, grid }`
from the Move tool in hand (`move-tool.ts`: what moves, the coarsest grid among them, and the steps
the pointer has made from where it grabbed; none for no steps or off the grid), Plan makes a `move`
op for each thing, labelled "move 1 item", and Check runs them as one strict transaction. A move
the rules refuse is `rejected`. The page wires it in `apps/web/src/app/planner/use-moving.ts`: the
viewport asks it, once a left press has moved 4 px, whether the drag carries things
(`onThingDrag`); while it does, the copy follows the pointer and asks the worker's `preview`
whether the spot is free, as placing does. A paint stroke ends in an action when it is let go, or
with a click: Capture logs a `stroke` (`input` is `stroke`, with how many cells it covered),
Interpret makes `PaintPath { cells, type }` from Brush and the palette's picked type, or
`ErasePath { cells }` from Eraser (the paint tool in hand, `paint-tool.ts`: its grid, its size and
the square of cells a point covers; none for another tool or no cells), Plan makes one `setPath` or
`clearPath` op, labelled "paint paths" or "erase paths", and Check runs it. Cells a local rule
refuses are left out, not the whole stroke: `committed` (or `unchanged`, when every cell was left
out) logs how many (`leftOut`), and the page hands their rules to the problems chip. The page wires
it in `apps/web/src/app/planner/use-painting.ts`: the outline under the pointer and the stroke under
way are the viewport's `cells` (drawn on the marks canvas, in 3D at the ground's height), and the
stroke is a drag the tool takes (`onThingDrag`), so the view never moves. In a mode whose Brush
raises and whose Eraser lowers (`ModeDef.paint.raises`: Cliffs), the paint tool works on the grid
of the game's `LevelPaint` for that mode (`GamePlanner.levels`, from the game's edit package: the
island's `landLevels`), the stroke carries the level of the block where it began (`MapStroke.level`,
read on the page's copy), Interpret makes `PaintLevel { cells, level, dir, what }`, and Plan asks
the game's `LevelPaint.op` for the one op (`brushLayer`), labelled "raise land" or "lower land"
(`pipeline/level-paint.ts`). The outline shows only the blocks at the level under the pointer, and
the page puts a label by the pointer ("Level 2 → 3"). A select tool's shape (Rectangle, Circle,
Freehand) ends in an action when it is let go: the shape is in world units on the ground
(`select-shape.ts`), the viewport finds the things whose footprints it touches (`thingsIn`,
`shape-marks.ts`: never one on a hidden layer), Capture logs a `shape` (which, and how many
things), Interpret makes `SelectShape { things, combine }` (Set, Add or Subtract, or the keys held
at the press), and Plan works out the new selection, which Present shows: no map change. The page
wires it in `apps/web/src/app/planner/use-shaping.ts`: the shape under way is the viewport's
`shape` (dashed on the marks canvas, in 3D on the ground), and it is a drag the tool takes, so the
view never moves. Place, Select, SelectShape, Rotate, Delete, Move, PaintPath, ErasePath and
PaintLevel are the intents so far.

## Intents and ops

Step 3 asks the game's mode planner for ops, and step 4 runs them in the editor worker. Both are
described in [editing](../edit/README.md): the intents and their ops, the worker, live checks
while dragging, and undo.

## State

| Store (Zustand slice) | Holds                                                                                                         | Written by                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `mapMirror`           | Read-only copy of the map                                                                                     | Step 5 only, by applying patches from the worker |
| `selection`           | Selection mask + derived things per mode                                                                      | Step 5                                           |
| `tools`               | The tool in hand, the last select shape, how selections combine, brush sizes, path type and cut type per mode | Step 5 (from UI and keys)                        |
| `view`                | The view (Plan, Iso, Walk), preview, layers, always-on flags                                                  | Step 5                                           |
| `environment`         | Time (hour), snow                                                                                             | Step 5                                           |
| `history`             | Labels and selections for undo/redo                                                                           | Step 5                                           |
| `problems`            | Messages in the problems chip and tray                                                                        | Step 5                                           |
| `catalog`             | Base items + loaded packs, search index                                                                       | Library actions                                  |
| `library`             | My drafts and packs (from the server, cached in IndexedDB)                                                    | Library actions                                  |

React components **read** stores. They never write them directly; they send events into the pipeline.

Today the map mirror is held by the worker bridge (`apps/web/src/platform/editor-bridge.ts`); the
planner page reads it with `useMapCopy` and draws it. The page shows no map until the worker has
sent one. The bridge also holds the `history` labels and modes (`history()`), which the page reads
with `useUndo` (`apps/web/src/app/planner/use-undo.ts`). The selection is, for now, the things
selected one by one (a list of `ThingRef`, layer and id), held by `use-selecting.ts`; only the ones
on the map copy whose layer shows count. The mask arrives with the select tools. The other stores
arrive with the pipeline.

## The selection mask

- The selection is a grid of on/off bits over the **minor grid** (half tiles): 320 × 288 cells = 92,160 bits ≈ 11 KB.
- Why minor: tiles start on even minor lines, and terrain blocks start on odd ones. So the minor grid lines up with **every** Petit Planet grid.
- Set = replace bits. Add = OR. Subtract = AND NOT. All are fast.
- Each mode turns the mask into "what is selected here":
  - Items: the things that were selected one by one; for an area drawn by a select tool or brought from another mode, items and plants whose footprint touches the mask.
  - Paths: major cells covered by the mask.
  - Cliffs / Water: terrain cells covered by the mask, then filtered (cliff faces, water). Each cell also gets a **depth**: how many blocks from the top are selected ([selected blocks](behaviour.md#selected-blocks-cliffs-mode)).
- The mask outline is drawn with marching squares and sent to the stage as an overlay.

## Drawing

> **In short:** The viewport (`packages/viewport`) shows the map. For 3D it mounts `MapScene` on a canvas. For 2D it calls the map's `plan.draw` on a canvas. The viewport owns the cameras, the input and the highlights; the profile only says what to draw.

```mermaid
flowchart LR
    subgraph VP["packages/viewport"]
        Cam["Camera controller<br/>Camera tool, WASD, Q/E, gestures"]
        Ov["Overlays<br/>hover, selection, ghost,<br/>invalid, spotlight"]
        P2["2D host<br/>canvas, pan, zoom"]
    end
    subgraph Prof["Profile and @glade/three"]
        MS["MapScene<br/>(@glade/three)"]
        Plan["map.views.plan.draw"]
        UI["map.ui<br/>grids, hover, layers"]
    end
    Cam --> MS
    Ov -- "three.js objects in<br/>MapScene.overlays" --> MS
    P2 --> Plan
    Ov -- "drawn after plan.draw" --> P2
    UI --> VP
```

| Need                     | How                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Show a map in 3D         | `new MapScene(canvas)`, `setMap(bound)`, `setDoc(doc)`, `setLook(look, { flat, curvature })`, `setLayers(...)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Time of day and snow     | `resolveLookAt(style, hour, season)` → `setLook`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Draw each frame          | The viewport's loop calls `scene.render(dt)` and counts frames for the FPS readout.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Cameras                  | `scene.stage`: `frame`, `switchPreset("top" \| "iso" \| "walk", at?)`, `panBy`, `dragBy`, `orbitBy`, `northUp`, `zoomAt`, `zoomAtPoint`, and `zoomLimits` (the viewport sets them, the same as the plan's). The viewport turns off the stage's own orbit controls: it drives the camera itself. Iso and the top are the flat views: the world never bends in them. Iso looks through a real, gentle lens (`ISO_FOV`, 35°), north up at 50° when it opens; `lensFit` frames the whole map in it, so the look's haze, grass detail and sky go by the real camera, as in Walk. Each frame `stage.fitAir()` starts Iso's haze past the map (`isoHazeBegins`) and fades the clouds' shadows as the view takes in more of them (`cloudShare`). In the flat views it shows the look's backdrop (`showBackdrop`), fading the view's edges into it as much as the view takes in the whole map (`edgeFadeShare`). Walk bends the world. `stage.lookedAt()` is the ground in the middle of the view: Walk stands the figure on its tile, and `switchPreset(kind, at)` brings a flat view back to it. |
| Screen point → map point | `scene.pick(x, y)` (on the ground) or `scene.pickPlane(x, y, height)`; `scene.pickAt(x, y)` from a point of the canvas, on the ground as drawn (bent by the world's curve, `rayBentGround`); `viewport.pointAt(at)` in either view                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| See-through copy         | `<MapViewport ghost>` (`viewport.setGhost`): in 2D `map.views.plan.drawThing` at 60 %, its footprint outlined, filled red where it can't go; in 3D `scene.setGhost`, built by `map.views.scene.buildThing`, with the overlays, all in the danger colour where it can't go. A map without them shows the footprint in 2D, nothing in 3D.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Picking a thing          | The Pointer takes what the pointer touches on screen (a thing's body before the ground), not the ground cell behind it. The paint tools look through items and plants to the land, water or path. Hidden layers are skipped ([the Pointer](behaviour.md#the-pointer)). `viewport.setPicking({ layers })` says which entity layers the tool picks, `viewport.thingAt(at, pointerType)` gives the thing (`packages/viewport/src/pick-things.ts`). In the Plan a thing is its footprint, the smaller on top. In 3D `scene.thingShapes(things, near)` gives each thing's triangles as `buildThing` builds it, bent and projected as drawn, and `scene.inFront` leaves out what the ground hides. The one under the pointer nearest the eye, else the nearest within 8 px (22 px for a finger). `map.ui.thingLayer` says which toggle hides a thing.                                                                                                                                                                                                                                           |
| Highlights               | `<MapViewport picking selected onHover>`: the thing under a mouse is outlined in yellow and heard by `onHover` (for its name), the selected ones in blue with a soft glow, on a canvas of their own over either view (`marks`), round the same shapes the pointer picks by. Redrawn when they, the document, the layers or the view change.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Overlays in 3D           | The viewport adds three.js objects to `scene.overlays`, draped on the ground with `scene.groundAt`. They stay out of captures.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2D                       | The viewport's canvas, moved to world units, then `map.views.plan.draw(ctx, doc, map, layers, visible, pxPerUnit)`, then the overlays on top                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Grids and hover text     | `map.ui.grids()`, `map.ui.hover(doc, map, point)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Hover marks in 2D        | `map.views.plan.drawHover(ctx, doc, map, point, pxPerUnit)`, on a layer over the plan, after the grid and area lines, redrawn only when the pointer moves (Petit Planet: an arrow out of a building's front)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Grid and area lines      | `<MapViewport lines>` (`viewport.setLines`): the grid whose cell lines show, and every area, the pointer's or none. The planner's `hostLines` picks them from the Grid and Area rows and the mode's `grid`. See the list below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| After each commit        | `scene.setDoc(newMap)`. `MapScene` rebuilds only the touched chunks (all island items are one chunk today; roadmap task T-2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Screenshots              | `scene.capture({ rect, camera, size, time, season }, looks)` for library cards and bug reports (`looks` tells it how to draw another time of day)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

- **Camera input** has four parts in `packages/viewport`. `camera-input.ts` says what each event
  means, as pure functions: which button drags what (a left drag with the Camera and a middle drag
  slide the ground, a right drag turns), when a press is a drag (4 px) and when a click, whether a
  wheel event is a mouse wheel, a pinch or a two-finger move, which keys move the camera.
  `fingers.ts` does the same for fingers on a touch screen, as plain state with no screen: one
  finger with the Camera slides after 8 px, and two fingers ask for a slide of their middle, a
  zoom by their spread and, past 10°, a turn by their twist, each at their middle.
  `camera-drive.ts` does the move to the plan's camera or the 3D stage, whichever shows; the plan
  never turns, and a twist turns the stage round the ground under the fingers (`turnAtPoint`).
  `camera-glide.ts` makes a zoom, a turn and Fit glide, as plain numbers: the viewport keeps what
  is left of a zoom (with the point it zooms on) and of a turn, and each frame moves the same share
  of it (`glideShare`), so the view eases out, a notch that comes while it glides moves the target
  on, and a zoom's target stays within the limits (`addZoom`, with the stage's `zoomRoom()` or the
  plan's). Fit blends from where the view is to where it goes in 350 ms (`blendPlan`, or
  `blendPose` between the stage's `pose()` and `framed(kind, bounds)`, set with `setPose`),
  zooming about the spot both views show in the same place. Fingers, a pinch and a drag move the
  view at once; a drag stops Fit where it is. With `reduceMotion` (Settings, or the system's)
  they all jump.
  `use-camera-input.ts` wires the map's pointer and wheel events and the window's keys to them for
  `<MapViewport>`: a pointer whose `pointerType` is `touch` goes to the fingers, a mouse or a pen
  to the drag. `<MapViewport>` takes `handDrag` (a left drag or one finger slides the map: the
  Camera is in hand, `Space` is held, or Preview is on) and `onRightClick` (a right press under 4
  px). Its box has `touch-action: none`, so the page behind never scrolls or zooms with a touch.
- **The planner's keys** are `packages/planner/src/keys.ts`, also pure: tool and mode keys, `N`,
  `F`, `Esc` stepping back, and `Space` held for the Camera. `apps/web` listens for them on the window.
  `Space` is heard first (capture), so a button that was only clicked doesn't take it, while one
  reached by keyboard does (`watchKeyboardFocus` notes how each control got the focus); a drag
  under way takes `Esc` first, and the planner skips a key something already took
  (`defaultPrevented`).
- **Zoom and tilt limits:** out to the whole map with 10 % of the view round it, in to 4 tiles
  across (a tile is a cell of the map's first snap grid), the same in 2D and 3D; the 3D view tilts
  from straight down to 15° above the ground.
- In 3D a drag and a zoom hold on to the ground under the pointer. The world may be drawn bent
  (curvature), so the stage finds that ground with `rayCurvedGround`, not a flat plane.
- **Grid and area lines** (Layers rows Grid and Area, [screen.md](screen.md#layers)).
  Their geometry is `@glade/render`'s `lines.ts`, the same for 2D and 3D: a grid's lines in a
  box, the areas, lines laid on the ground, and the names along the map's edges. Every area
  shows as one thin, faint line in the grid's ink; each row and column is named once, on the
  ground just outside the map (`edgeLabels`, `placeEdgeLabels`): rows down the west side,
  columns along the south side. In 3D they take an ink that reads on what lies round the map at
  that hour (`edgeInk`, from the game's `surround`): a soft dark slate on light ground, else
  white, as in the Plan and on Iso's deep sea. A name is about the same size on screen at every zoom but never more than a share of its
  row or column, however it turns, so names can't meet: each keeps to its own strip of ground,
  and shapes apart on the ground stay apart in any view. The faint
  lines and the names fade out as the view closes in to a few areas across (`areaFade`); the
  area under the pointer (dashed in the theme's selected colour, with its full name in a pill)
  doesn't. Fit frames the map and its names while they show (`labelledBox`), and then, in both
  views, in the part of the map that the page's parts floating over it leave free: the page
  measures them as Fit runs (`fitRoom`, which the planner gives as `mapRoom`: the largest
  rectangle that no part with `data-covers-map` overlaps), and Iso frames into that part of the
  picture (`lensFit`'s `part`). With the names hidden, Fit takes the whole view. A zoom step
  never goes the other way past a limit, as Fit can be. In 2D, `viewport/map-lines.ts`
  draws them on the layer over the plan, one pixel wide at every zoom and fainter on small
  cells. In 3D, `three/ground-lines.ts` lays them on the ground (`scene.setLines`), climbing
  each step beside its face so they lie on cliffs too, bent with the world; each name is a flat
  picture on the ground, turned with the view to read upright, so it takes the lens. Their
  colours make up for the look's grade, and the pointer's pill is drawn over the finished
  frame, hidden past the horizon. The lines are laid again only when the ground under them
  changed: before the next frame, while lines show, the ground is compared cell by cell (a few
  ms for the island; laying its grid takes tens of ms). Unticked, the Area row shows the area
  under the pointer (in 3D, `scene.pickAt` once a frame while the pointer moves). The grid
  spotlight (Grid unticked) is still to come. Pictures: [screen.md](screen.md#layers).
- 3D code loads only when first needed (it is split into its own bundle).
- The frame loop draws the 3D scene every frame, and the 2D plan only when something changed
  (the map, layers, the camera, the size). It counts frames for the FPS readout either way.
- If 3D can't start, or the GPU drops it (`webglcontextlost`), the viewport reports
  `GLD-STAGE-001` and shows the plan.
- `<MapViewport>` (`@glade/viewport`) is the React side: it fills its parent and passes the map,
  document, view, camera, environment and layers on to the viewport. Storybook's
  **Viewport → Maps** shows it with the real-size island.
- **Item pictures** on the drawer's cards are painted on a 2D canvas by `paintModel` (`@glade/render`), with no 3D scene: the triangles of `modelMesh`, far to near, lit from above, as the Iso view sees them. The game's `ui` package gives each card its model through the game's item formula (`itemModel(catalog, type)`, which adds what the game adds, like a door on a house). Each picture is painted once per size while the page is open, a few each frame (`item-picture.tsx` in `@glade/planner`).
- The builder's **connection preview** is a second `MapScene` on a tiny map with a few fence pieces. The map formula links them.

## The catalog at runtime

```mermaid
flowchart LR
    Base["Base catalog<br/>(@glade/petit-planet-catalog)"] --> Merge
    Packs["Loaded packs<br/>(server, cached in IndexedDB)"] --> Merge
    Merge["Merge + check<br/>(catalogProblems)"] --> Bind["bind(map type, { entries, kinds })"]
    Bind --> W["Worker (rules)"]
    Bind --> St["Viewport (drawing)"]
    Bind --> Drawer["Drawer: hide what the map<br/>doesn't take (excludedBy)"]
    Merge --> Search["Drawer search<br/>(drawer-items.ts)"]
```

- Item types are namespaced so they never clash: `glade:chair` (base), `pack:<packId>:<slug>` (packs).
- Packs may add **kinds** of their own, each under a kind the game knows (an `oak` under `tree` keeps tree spacing). `catalogProblems` checks them.
- Every merge makes **new** `entries` and `kinds` arrays, so the catalog's lookup index refreshes.
- If a map uses a type that is not loaded, the viewport draws a grey stub and rule O1 reports it. Glade shows a banner: "3 items need pack 'Garden Set'. [Find pack]".

## Performance budgets

| What                                | Budget                                                                          | How we check                          |
| ----------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------- |
| Frame rate, desktop, full island 3D | 60 fps on a 2020 mid laptop                                                     | Playwright perf test with FPS counter |
| Frame rate, phone                   | 30 fps on a 2021 mid phone                                                      | Manual test each release              |
| Reply to a click                    | < 100 ms                                                                        | Pipeline timing in logs               |
| Transaction in worker               | < 10 ms on an Apple M4, with the recording draft (a full copy + diff is ~20 ms) | Benchmark test in CI                  |
| 3D update after one edit            | < 16 ms on an Apple M4 (15.6 ms today, all items in one chunk; T-2)             | Benchmark test in CI                  |
| First 3D build of the island        | < 1 s on an Apple M4, with a progress bar (0.65 s today)                        | Benchmark test in CI                  |
| First load (broadband)              | < 3 s to a usable map                                                           | Lighthouse CI                         |
| JS on first load                    | < 400 KB gzip (3D loads later)                                                  | Bundle size check in CI               |
| Autosave                            | < 20 ms, off the main thread                                                    | Benchmark test                        |
