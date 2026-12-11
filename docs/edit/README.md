# Editing

> **In short:** Profiles describe maps and never change them. **Editing** changes them: `@glade/edit`
> holds the game-free machinery (ops on a draft, patches, transactions, undo) and the ops games
> share (objects and paths). A game's own `edit` package adds what no other game has, including
> its terrain, because each game's terrain is its own model. The real map lives in a background
> **worker**; the screen keeps a read-only copy.

## Shared ops, game settings

Glade's controls are the same in every game ([the idea](../architecture.md#the-idea-consistency-in-differences)),
so the edits behind them are shared too. An op family is written once, game-free, and reads the
facts it needs from the game's profile.

| Op family           | Package                                 | Ops                                                                                                                                        | Reads from the profile                                                                           |
| ------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Objects             | `@glade/edit` (`objects/`)              | place, move, rotate, remove ([object ops](#object-ops)); later copy and things on surfaces                                                 | The map's `objects` (grids, fields, turn steps, what each layer takes); footprints from `locate` |
| Paths and coverings | `@glade/edit` (`paths/`)                | paint, erase and shape corners ([path ops](#path-ops)); later fill                                                                         | The map's `paths` (layer, path entries, corners); where a path may lie: the map's local rules    |
| Terrain             | `@glade/petit-planet-edit` (`terrain/`) | one-layer raise and lower, water brush and eraser, level steps for land and for water, lift and drop, live terraces, corners; later sculpt | Height range, step limit (`maxStepBetweenNeighbors`), which cells can change, waterfall helpers  |
| Other game-only     | `@glade/<id>-edit`                      | Petit Planet: bridges that span a gap                                                                                                      | Whatever that game's rules need                                                                  |

### Object ops

Things placed on a map (items, plants, the test game's things) are edited by four shared ops. They
know no game: a map lists its layers of things in its profile (`objects`, in `@glade/core`'s
`MapDefinition`), and the ops read everything from there.

| A map's `objects` says, per entity layer | Island: `items`                   | Island: `plants`  | Test game: `things`                    |
| ---------------------------------------- | --------------------------------- | ----------------- | -------------------------------------- |
| `grid`: the grid its things sit on       | `minor` (half tiles)              | `major` (tiles)   | `cell`                                 |
| `at`: the fields of a thing's cell       | `mx`, `my`                        | `X`, `Y`          | `x`, `y`                               |
| `turn`: the field and its steps          | `rot`: 0, 90, 180, 270            | none (don't turn) | board `facing`: n, e, s, w; sheet none |
| `takes`: the entries it holds            | kinds `item`, `bridge`, `incline` | kind `plant`      | kind `thing`                           |

A thing's cell is the top-left of its turned footprint. Its footprint is what the map's `locate`
says, so sizes come from the profile and the catalog, and the ops never read a footprint field.

| Op       | Input                            | Does                                                                                                                                                                                                                   |
| -------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `place`  | `type`, `x`, `y`, `turn?`, `id?` | A new thing in the first layer that takes `type`, at cell (x, y) of that layer's grid, `turn` steps clockwise (ignored where things don't turn). Its id is `id`, or the type and a new number (`island-wood-chair-1`). |
| `move`   | `id`, `dx`, `dy`, `grid?`        | Moves it by (dx, dy) cells of `grid` (left out: its own). A step that is part of one of its own cells is refused: a plant can't move half a tile.                                                                      |
| `rotate` | `id`, `turns?`                   | Turns it in place, `turns` steps clockwise (left out: 1; negative: the other way), about the middle of its footprint. A thing that doesn't turn stays as it is.                                                        |
| `remove` | `id`                             | Takes it off the map, from whichever layer holds it, with whatever stands on it (the map's `onTop`). A thing that stands on another can be taken off alone.                                                            |

- **Turning keeps the middle.** A 4 × 2 bench turned once becomes 2 × 4 and its corner moves one
  cell right and one up, so it stays where it was. When the middle needs half a cell (a 2 × 1
  table), the half is dropped, so a turn back, or four turns, put it back exactly.
- **Refused input.** A missing thing, a type no layer takes, an id in use, a cell off the grid, or
  a step that isn't whole is `GLD-CHECK-001`: the transaction stops and nothing is kept. Whether
  the thing may stand there is the rules' job: a chair on a chair is a strict transaction rejected
  by the island's rule I3, the test game's rule F1 rejects a thing on a thing.
- **What stands on a thing goes with it.** A map lists the layers of things that stand on another
  thing in `onTop`, with the field that names it (the island: `onSurfaces`, field `on`: a vase on
  a market stall). `remove` takes them off with the thing, in the same step, so Undo brings them
  all back. Without it the island's rule S1 would refuse deleting any table with a cup on it.
- A game's op table adds them to its own: `{ ...objectOps, ...ownOps }`. Until a game has an
  edit package, the worker's registry (`game-edits.ts`) gives every map that lists `objects` these
  ops alone; the island places items with them (a clicked card). Homes don't list `objects` yet: a
  wall item keeps its place by room and wall, which these ops don't know.

### Path ops

Paths are painted, erased and their corners shaped by three shared ops. They know no game: a map
says where its paths are in its profile (`paths`, in `@glade/core`'s `MapDefinition`), and the
map's own rules say where a path may lie and which corners may take a shape.

| A map's `paths` says                                 | Island                                 |
| ---------------------------------------------------- | -------------------------------------- |
| `layer`: the grid layer, one path type a cell (null) | `paths` (`major`, tiles)               |
| `takes`: the entries that are paths                  | kind `path`                            |
| `corners.layer`: cut or rounded corners, if any      | `pathCorners` (`terrain`: tile points) |
| `corners.shapes`: the shapes a corner can take       | `cut` (Clip), `round`                  |
| `corners.allowed`: the rules' verdict on one shape   | rule P3 (`pathCornerAllowed`)          |

| Op          | Input                     | Does                                                                                                                                              |
| ----------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setPath`   | `cells`, `type`           | Paints the path `type` on every cell of `cells` (`[x, y]` pairs), over any older path.                                                            |
| `clearPath` | `cells`                   | Erases the path on every cell of `cells`.                                                                                                         |
| `setCorner` | `cell`, `corner`, `shape` | Gives corner `corner` (`nw`, `ne`, `sw`, `se`) of path cell `cell` (`[x, y]`) the shape `shape`, one of `corners.shapes`; `null` makes it square. |

- **A stroke is one op.** Brush, Eraser and Fill send their whole stroke as one list, so it is one
  transaction and one undo step. Only the cells that differ change; a stroke that changes nothing
  is no step (`unchanged`).
- **Cells a rule refuses are left out.** The op paints, asks the map's local rules about the area,
  and takes back each cell where the paint made a new problem; the rest are painted. The answer
  names them in `leftOut`: the problems a change there would have made, each with the cells it
  left out for that rule. On the island: the beach and the town centre (P1), water and uneven
  ground (P2), and a plant under a path that takes none (L4). A problem a cell had already is no
  reason: a path on uneven ground may be repainted. Even when every cell is left out, `leftOut`
  says why.
- **No corner shape is left that the rules refuse.** After the paint, each corner shape near the
  stroke (where the rules look: its area and their margin) that the map no longer allows goes
  square, and so does a shape on a corner of a changed cell with no path left around it. A shape
  the map still allows stays: a cut that a new neighbour of the same type straightens comes back
  when the neighbour goes, as in the game. Example: erase three tiles of a four-tile path and the
  last tile's rounded corner goes square (P3: no corner on a lone tile).
- **A corner edit is checked, not trimmed.** `setCorner` writes the one corner (a corner already
  so is no step) and leaves the verdict to the rules: a strict transaction that adds a problem is
  rejected, names the rule in `added`, and keeps the map as it was. On the island that is rule P3:
  only an outer corner of a path at least 2 tiles long, one shaped corner a tile, never on a lone
  tile, an inner corner, between two path types or where no path is. Square is never refused.
  Cut will send it ([`ShapeCorner`](#intents-and-ops-the-island)): one click, one undo step.
- **Refused input** (`GLD-CHECK-001`): no cells, a cell that isn't a whole `[x, y]` on the grid, a
  type the map doesn't take as a path, or a map without `paths`. For `setCorner`: a corner that
  isn't one of the four names, a shape that isn't in `corners.shapes` (or `null`), or a map
  without path corners.
- The worker's registry (`game-edits.ts`) gives every map that lists `paths` these ops, next to the
  object ops.

### Terrain belongs to its game

Petit Planet's terrain is a **heightmap**: one height (0–8) per block, with an optional water block
on top. Overhangs can't exist. Another game will likely store terrain another way (Minecraft has
3D blocks with overhangs), so its terrain ops would be different code, not different settings.

| Shared by every game                                                     | Per game                                       |
| ------------------------------------------------------------------------ | ---------------------------------------------- |
| The tools: Brush and Eraser, Raise / Lower, select and drag              | The terrain ops behind them                    |
| The intents the tools send (`PaintLevel`, `RaiseLower`, `MoveSelection`) | How each intent becomes ops (the mode planner) |
| Draft, patch, transaction, undo                                          | The terrain model and its rules (profile)      |

So the controls stay the same in every game, and each game's terrain is free to be its own model.
If a second game ever uses the same heightmap, the shared parts move to `@glade/edit`.

### Terrain ops

The island's terrain ops are in `@glade/petit-planet-edit` (`terrain/`), and the worker's registry
(`game-edits.ts`) adds them to the island's shared ops. The test game has no terrain, and no
terrain op. Brush and Eraser in Cliffs make `brushLayer` through the island's mode planner
for Cliffs, `landLevels` (its grid, a block's level, the op), which the screens' registry
(`games.ts`) gives the planner as `GamePlanner.levels.cliffs`.

| Op           | Input                   | Does                                                                                                                                        |
| ------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `brushLayer` | `cells`, `level`, `dir` | Raises (`dir` 1) or lowers (`dir` −1) by one level each dry block of `cells` (`[x, y]` terrain blocks) that stands at `level`. No terraces. |

- **One layer.** `level` is the level of the block where the stroke began. A block at another
  level, and a water block, is a border: it never changes. Example: the row 1 2 2 2 3, raised from
  a level-2 block, becomes 1 3 3 3 3; lowered, 1 1 1 1 3.
- **A stroke is one op**, one transaction and one undo step. A block the stroke passes twice is
  in it once, so it moves one level.
- **Blocks a rule refuses are left out**, as with the [path ops](#path-ops): the op moves the
  blocks, asks the island's rules about the area (all of them, waterfalls too), and takes back
  each block where the move made a new problem; the rest move. The answer names them in
  `leftOut`, with the rule: too steep (T3), the beach and the locked ring of land (T2), a landmark
  (T4), past 8 or 0 (T1), under part of an item (I2), under part of a plant or a path (L3, P2), a
  shaped corner (T5). A problem that names no block of the stroke, such as a waterfall (W2) whose
  cliff the stroke cut short, is laid on the stroke's blocks beside it.
- **A problem a block had already is no reason**, except for the rules about its own height (T1
  and T3): a block they still name after the move stays. So after any stroke rule T3 holds where
  it changed.
- An item the stroke covers whole moves with its ground; an item it covers in part keeps it all.
- **Refused input** (`GLD-CHECK-001`): no cells, a cell that isn't a whole `[x, y]` on the terrain
  grid, a `level` that isn't whole, a `dir` other than 1 or −1.

### Live terraces

Terrain changes happen live. There is no "settle" step after a change.

1. While you drag or step, the mode planner runs the ops **and** the terraces they need, as a
   `preview` (at most every 100 ms).
2. The terraces show as purple temporary terrain.
3. Letting go runs the same ops and terraces as one transaction: one undo step.

How terraces are found: [lift and drop](../planner/behaviour.md#lift-and-drop). The one-layer
tools never terrace: blocks they can't change get red stripes instead
([one-layer tools](../planner/behaviour.md#one-layer-tools-brush-and-eraser)).

## The editor

`@glade/edit` is game-free. It has these parts:

| Part          | Does                                                                                                                                                                              |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ops`         | An op table per map type: name → function that changes a draft with the profile's layer accessors (`putItem`, `setTerrain`, ...).                                                 |
| `draft`       | A working copy that copies a layer row or an entity only when an op first writes it, and records before and after as it goes. No full copy, no full diff.                         |
| `patch`       | Before and after of every changed cell or entity. Apply forward (redo) or backward (undo).                                                                                        |
| `transaction` | Run ops on a draft → patch → `map.locate` gives the changed area → `validate(draft, map, { region })`, then the map before for the rules that found something → commit or reject. |
| `history`     | Undo and redo stacks of patches (200 steps).                                                                                                                                      |

**Rules for ops** (code in `packages/edit/src/`):

- An op changes the draft with ordinary writes, the way the profile's writers do:
  `cells[y][x] = value`, `items[id] = entity`, `delete items[id]`. It never replaces a row or a layer.
- An op **replaces** a cell or an entity; it never edits one in place. Committed maps are frozen, so
  `items[id].x += 1` fails at once (`GLD-CHECK-001`) instead of quietly changing the map that the
  screen, the undo history and the 3D view all share. Write `items[id] = { ...items[id], x: x + 1 }`.
- An op returns an error for input it can't use. A missing op, an error or a throw stops the
  transaction (`GLD-CHECK-001`), and nothing is kept: all ops happen, or none do.
- An op that leaves out cells a rule refuses returns them (`OpReport.leftOut`); the transaction
  hands them on in its answer. To ask the rules about its own work, an op validates
  `plainDoc(doc)`, a plain copy of the draft as it is: reading through the draft's proxies is about
  three times slower.

**Strict and lenient.** A strict transaction (the default) is rejected when it adds a problem in the
changed area. A lenient one is kept and its problems are shown. Problems the map already had there
never reject a change, because works in progress are fine.

The recording draft matters for speed. Copying the whole island and diffing it after each change
takes about 20 ms on a fast laptop, too slow to run while dragging. Recording changes as they
happen and checking only the changed area keeps a transaction under 10 ms. The rules are most of
it: on the real-size island (460 items, 600 plants) one check of a move's area takes about 7 ms on
a 2022 laptop (Intel i7-12800H), because each local rule still walks every item and plant. So the
map before the change is checked again only for the rules that found a problem after it: moving
one item takes about 7 ms there, against 14 ms when both were always checked
(`GLADE_PERF=1 pnpm exec vitest run packages/testkit/edit --silent=false` prints it).

## Intents and ops (the island)

The planner turns input into an **intent**; the game's mode planner turns the intent into ops
([planner internals](../planner/internals.md)).

| Intent                                      | Made by                                                        | Ops (the island)                                                                                                         | Profile accessors the ops use                                       |
| ------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `Place { type, cell, rot }`                 | Drawer drag, Place (click, **✓**, `Enter`)                     | `place` (in the first layer of `objects` that takes the type: `items` or `plants`)                                       | `objects`, `locate`                                                 |
| `PlaceOnSurface { type, table, x, y, rot }` | Drop on a table                                                | `placeOnSurface`                                                                                                         | `onSurfaces` (read); a writer is still to come (roadmap T-3)        |
| `MoveSelection { dx, dy, turn }`            | Drag on the selection, **Move**, keyboard move                 | `move` per item (things on tables come along), then `rotate` when it was turned; `transplant` for terrain, with the turn | `objects`, `locate`, `setTerrain`, `setPathAt`, `setCornerAt`       |
| `Rotate { ids, dir }`                       | `R`, selection bar (Items)                                     | `rotate`                                                                                                                 | `objects`, `locate`                                                 |
| `RotateSelection { dir }`                   | `R`, selection bar (Paths, Cliffs, Water)                      | Paths: `setPath` and `setCorner` on the turned cells. Terrain: `transplant` with a 90° turn, plus live terraces          | `setPathAt`, `setCornerAt`, `setTerrain`, `maxStepBetweenNeighbors` |
| `Delete { scope }`                          | `Delete` / `Backspace`, 🗑 on the selection bar, Cut            | `remove`, `clearPath`, `lower` each cell by its selected depth (with terraces), `setWater off`                           | `objects`, `onTop`, `setPathAt`, `setTerrain`                       |
| `PaintPath { cells, type }`                 | Brush stroke                                                   | `setPath` ([path ops](#path-ops))                                                                                        | `paths` (layer, corners)                                            |
| `ErasePath { cells }`                       | Eraser stroke                                                  | `clearPath`                                                                                                              | `paths` (layer, corners)                                            |
| `Fill { cells, type }`                      | Fill tool (Paths)                                              | `setPath`                                                                                                                | `paths` (layer, corners)                                            |
| `ShapeCorner { cell, corner, shape }`       | Cut tool                                                       | `setCorner` (paths, [path ops](#path-ops)); cliffs and water later                                                       | `paths` (corners); `setCornerAt`, `resolveTerrainCorner`            |
| `RaiseLower { cells, delta }`               | Raise / Lower, `Page Up` / `Page Down`                         | `raise` / `lower` (Cliffs) or `raiseWater` / `lowerWater` (Water), with terraces                                         | `setTerrain`, `isEditableTerrain`, `maxStepBetweenNeighbors`        |
| `PaintLevel { cells, level, dir, what }`    | Brush and Eraser (Cliffs)                                      | `brushLayer` (the island's mode planner, `landLevels`): only cells at `level` change, by `dir` (+1 or −1); no terraces   | `setTerrain`, `isEditableTerrain`                                   |
| `PaintWater { cells, level, on }`           | Water Brush, Eraser and Fill                                   | `setWater` on cells at `level`                                                                                           | `setTerrain`                                                        |
| `Paste { fragment, at, turn }`              | Paste, Duplicate                                               | the ops that recreate the fragment, turned; terrain uses `transplant` with live terraces                                 | —                                                                   |
| `Select { shape, combine }`                 | Pointer click and double-click, select tools, the actions menu | none (selection is not a map edit; the planner updates its selection store)                                              | `floodRegion`, `cellsInRect`                                        |

`turn` is how many quarter turns the thing got while it was carried (`R` and `Shift + R`): 0 to 3.
The move, or the paste, and its turn are one transaction, so one undo step. `combine` is Set, Add
or Subtract.

The terrain helpers the terrain ops need (`edgeRun` and `fallSides` for waterfalls,
`isEditableTerrain`) are read-only facts in the profile. How the terrain moves is described in
[how the planner behaves](../planner/behaviour.md#shaping-terrain).

## The editor worker

The worker owns the real map, the bound map type (`bind(map, catalog)`) and the editor with its
undo history. The page holds a read-only copy (the **mirror**) and reaches the worker through the
**worker bridge**.

```text
 page                     worker
┌──────────────┐  ask    ┌──────────────┐
│ bridge       │ ──────► │ host         │
│  + the copy  │ ◄────── │  + real map  │
└──────────────┘  patch  │  + undo      │
                         └──────────────┘
```

| Message                      | From → to   | Does                                                                                                                                            | Today                         |
| ---------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `load(source, catalog)`      | UI → worker | Makes a new map of a map type (and returns it), or takes a map the page holds. Binds the catalog. Undo history starts again                     | ✓                             |
| `load(file, catalog)`        | UI → worker | Reads a map file of a map type (the map kept on this device) with the map type's `read`, binds the catalog, returns the map                     | ✓                             |
| `load(file, packs)`          | UI → worker | Loads a map file (`loadMap`), binds the catalog, returns the map                                                                                | Later, with Open              |
| `transact(ops, label)`       | UI → worker | Runs a strict transaction: one undo step named `label`. Returns status, violations, patch, changed box, cells left out                          | ✓                             |
| `preview(ops, token)`        | UI → worker | Dry run: check only, no commit. Newer tokens cancel older ones                                                                                  | ✓                             |
| `undo()` / `redo()`          | UI → worker | Returns the patch to apply, with the step's label; nothing when there is no step                                                                | ✓                             |
| `validateAll()`              | UI → worker | All violations in the map (on load)                                                                                                             | Later, with the problems chip |
| `export()`                   | UI → worker | Map file text (`serializeMap`)                                                                                                                  | Not needed yet: see below     |
| `setCatalog(entries, kinds)` | UI → worker | New packs loaded; binds again with **new arrays** (a catalog's lookup index is rebuilt only when its arrays are replaced). Undo history is kept | ✓                             |
| `ping()`                     | UI → worker | "Are you there?" The bridge asks a worker that has had nothing to do for 5 s                                                                    | ✓                             |

What the planner draws is the copy the worker sent, never a map the page made: the island
[in the Plan](img/worker-island-plan.png) and [in 3D](img/worker-island-3d.png), as the running
app shows it.

Every request carries an id and gets exactly one answer with that id: a result, or a
`GladeError`. An answer is plain data, and after a change it never holds the map.

**Saving and the worker.** The page saves its own copy (`writeMapFile`), which equals the worker's
map after every change, so a save asks the worker nothing. That also lets the page save on its way
out, after it has stopped the worker. Writing the island's file takes a few milliseconds. Opening a
kept map goes the other way: `load` with a `file` source, read in the worker by the map type's
`read` (each game's reader is in `app/game-edits.ts`), and a file of another map is refused
(`GLD-FILE-001`).

**Where the code is**

| Part                         | File                                       | Does                                                                                      |
| ---------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| The messages                 | `packages/edit/src/messages.ts`            | The requests and answers, as types                                                        |
| The worker's side (the host) | `packages/edit/src/host.ts`                | Holds the editor and answers requests. It knows no thread, so Node tests call it directly |
| The worker                   | `apps/web/src/workers/editor.worker.ts`    | Three lines: the host on the worker's messages, with the app's games                      |
| The worker's games           | `apps/web/src/app/game-edits.ts`           | Each game's maps and ops, with nothing of its look (the worker has no screen)             |
| The bridge                   | `apps/web/src/platform/editor-bridge.ts`   | Starts the worker, keeps the copy, follows patches, replaces a dead worker                |
| The page's copy              | `apps/web/src/app/planner/use-map-copy.ts` | Opens a bridge for the planner page, loads a new map, and hands the page the copy to draw |

**Mirror:** the worker sends back **patches**, not whole maps. The bridge applies each patch to
its mirror with the editor's `applyPatch`, in the order the worker answered. This is cheap. By the
time `transact`, `undo` or `redo` answers its caller, the mirror has followed.

**The mirror never changes in place.** `MapScene.setDoc(next)` compares the new map with the last
one it drew to find the 3D chunks to rebuild. So applying a patch makes a **new** map object that
shares every row and entity that did not change. The old object stays as it was.

**Previews: the newest wins.** Each preview has a token, one higher than the last. The bridge
answers an older preview "superseded" the moment a newer one is asked, and drops the worker's
answer to it if one still comes. The worker runs a preview only after the requests already
waiting, so of a burst of previews it runs one and answers the others "superseded" unrun.

**If the worker dies:**

1. The bridge notices. An `error` event from the worker is a crash (`GLD-WORKER-002`). No answer
   for 5 s while a request waits is a hang or a kill (`GLD-WORKER-001`). A kill makes no event, so
   a worker with nothing to do is pinged every 5 s: a dead one is found before the next edit.
2. It stops that worker, starts a new one and loads the **mirror** into it, with the newest
   catalog (the mirror always equals the last committed map).
3. Undo history is lost for that session. A note in the problems chip says so (when the chip
   exists). Nothing in the map is lost.
4. The error is logged once. Requests that were waiting get the error as their answer. A load
   that was waiting is sent again to the new worker.

Only time the page was awake counts toward the 5 s. After the page was held up (a long 3D build, a
sleeping tab), the worker's answers are still waiting behind the timer, so a jump of the clock
counts as one second at most.

A worker is replaced at most 3 times in a minute. A fourth death in that minute stops the bridge
(`GLD-WORKER-003` is logged): the map stays on screen, and every edit answers `GLD-WORKER-003`
until a map is loaded again. This keeps a worker that can't run from restarting forever.

## Live checks while dragging

1. On every pointer move, the tool updates the **ghost** (the see-through copy) at once. No
   waiting.
2. Cheap checks run right away on the main thread: on the map? off the beach? overlapping another
   item's footprint?
3. Full checks go to the worker as `preview`, at most every 100 ms. Only the newest request
   matters ("latest wins").
4. The ghost turns red or normal when the answer comes back.
5. On drop, a real `transact` runs.

## Undo and redo

- The editor's `history` (in the worker) stores patches. It keeps up to 200 steps.
- The page keeps a matching list with a **label** ("place 1 item"), the **mode**, and, once things
  can be selected, the **selection before and after**. The worker bridge keeps it
  (`history()`, `StepNote`), because it hears every answer in the order the worker gave them:
  a committed `transact` adds a step and empties Redo, an `undo` or `redo` moves one across
  (its answer carries the step's label and mode), and a load, a replaced worker or `close`
  empties both. An undo the worker has nothing for empties the page's list too, so the two never
  drift apart.
- One user action = one transaction = one undo step. A whole drag is one step. A whole brush
  stroke is one step.
- Undo restores the map **and** the selection, and switches back to the mode it happened in. Redo
  goes to that mode too.
- Selection changes alone are not undo steps.
- Loading or creating a map clears the history. So does a replaced worker: its history is gone.

```text
 page               bridge              worker
┌──────────┐ undo  ┌──────────┐ undo  ┌─────────┐
│ use-undo │ ────► │ steps:   │ ────► │ editor  │
│ buttons, │ ◄──── │ label,   │ ◄──── │ history │
│ keys     │ step  │ mode     │ patch │         │
└──────────┘       │ + copy   │       └─────────┘
                   └──────────┘
```

On the page (`apps/web/src/app/planner/use-undo.ts`): the buttons over the map and the keys
(`Ctrl + Z`; `Ctrl + Y` or `Ctrl + Shift + Z`; `⌘` on a Mac, never while typing in a field) ask
the bridge. The copy follows the patch, so the Plan and 3D both show it; the step's mode is picked
again, and a screen reader hears "Undid: place 1 item".

## Testing

- Every op has unit tests: the shared ones on a made-up map in `packages/edit/tests`, and on the
  real games (the real-size island, the test game) in `packages/testkit/edit`.
- The contract tests run place, move, rotate and remove, then undo, on every map that lists
  `objects`, and check they give back the map. On a map with `onTop`, removing each thing that has
  something on it takes those along, and undo gives them back.
- Paths: on a made-up map (`packages/edit/tests/paths.test.ts`) and on the island
  (`packages/testkit/edit/paths.test.ts`), property tests that any strokes, then undo, give back
  the map exactly, and that a stroke changes every cell no rule keeps and leaves no problem, corner
  shapes among them. A profile test checks that the island's `corners.allowed` and rule P3 agree.
- Corners: on a made-up map (`packages/edit/tests/corners.test.ts`) and on the island and the
  real-size island (`packages/testkit/edit/corners.test.ts`), property tests that any corner
  edits, then undo, give back the map exactly and leave no shape the rules refuse. The contract
  runs corner edits on every map with path corners.
- Property tests: "any op, then undo, gives back the map you started with", and "the recording
  draft gives the same patch as a full diff".
- After any terrain op, the profile's rules hold in the changed area (for Petit Planet: rule T3,
  the step limit).
- Terrain: the refused input in `packages/games/petit-planet/edit/tests`, and on the real-size
  island (`packages/testkit/edit/terrain.test.ts`) each reason a block stays, and a property test
  that any strokes keep rule T3 where they changed and undo gives back the island exactly.
