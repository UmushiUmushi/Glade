# The item builder

> **In short:** The builder makes custom items in three steps: **Define** (what it is and how big),
> **Build** (add parts) and **Save**. You start from an empty item. Building is four moves: **drop**
> a part onto the item, **pull** its handles, **repeat** it, **paint** it. A few general parts do
> most of the work: draw an outline and **spin** or **push** it, or use a smart part (a case with
> shelves, a draped cloth) that fills in its own detail by fixed rules, with no AI. The result is a
> normal model, saved in a **pack**. On the full page the parts sit on a shelf at the right, the
> selected part's panel sits at the bottom left, and problems sit in one bar along the bottom. In
> the window and on a phone these three are the tabs of a bottom sheet.

## What is shared and what is the game's

The builder is one engine for every game. Each game lays its own things over it.

| Shared (`@glade/builder`)                             | The game's (`@glade/<id>-builder`)                                    |
| ----------------------------------------------------- | --------------------------------------------------------------------- |
| The recipe, the part tree and the layout of each part | Templates: what an item can be in the game, and their fields          |
| Basic shapes, Spin and Push, catalog items as parts   | Smart parts (legs, cushion, case, roof…) and which shapes it offers   |
| Compiling to a model, the part limit, the checklist   | Its checks of the finished entry                                      |
| Undo, the steps, the screens, the 3D view             | Materials and colours, the backdrop and footprint colours             |
| Footprint handles, steppers, marks as a list          | Its grid: footprint steps, block height, the unit's words ("tiles")   |
| A preview hook for templates with no model            | How a recipe becomes a catalog entry (a path's preview, water decor…) |

Example: Petit Planet's **Water decor** switch is a field on its Item template. The shared Save
step shows every template field; it doesn't know what water is.

## Where it opens

| Way in                                                     | What happens                                                                           |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `/<game>/builder`                                          | Full page builder. Its [title bar](#the-title-bar-and-the-step-bar) has a game picker. |
| The **New Item** tile, first in the planner's item drawer  | Builder window opens on Define, empty, over the planner.                               |
| **Create New** in an item's menu (drawer card or map item) | Builder window opens on Build with a copy of that item.                                |
| Phones                                                     | Builder always opens full screen ([the builder on a phone](#the-builder-on-a-phone)).  |

The row under Create New in the same menu is **Search Similar**. Search Similar searches the
catalog for items of the same kind. It does not open the builder.

A Home button in the full page's title bar comes later.

## The three steps

A step bar runs along the top: **Define → Build → Save**. A step unlocks only when the one before it
is done.

| Step       | You do                                                       | Done when                                                            |
| ---------- | ------------------------------------------------------------ | -------------------------------------------------------------------- |
| **Define** | Pick a template (a kind or a trait), then draw the footprint | Both are set                                                         |
| **Build**  | Add and shape parts                                          | The item has at least one part, and every part the template requires |
| **Save**   | Name it, pick a pack and a category                          | Saved                                                                |

You can go back to any earlier step. Going back to Define and changing the template **converts**
the item ([switching templates](#switching-templates)).

Every item starts empty. Deleting every part gives you an empty item again, so there is no separate
"blank" template.

### The title bar and the step bar

The full page has a title bar along the top. The title bar holds, left to right:

| Piece       | Detail                                                                   |
| ----------- | ------------------------------------------------------------------------ |
| Logo        | The Glade leaf on a dark disc                                            |
| Game picker | A dark pill with the game's name and a small down arrow ("Petit Planet") |
| Item name   | The item's name, for example "Lounge Chair"                              |
| Unsaved dot | A yellow dot after the name, while there are unsaved changes             |
| **Close**   | A dark round button with an X, at the far right ([dialogs](#dialogs))    |

The step bar is one dark pill, centred in the title bar. The step bar holds the three steps with a
small arrow between them. Each step is a disc and the step's name. The disc shows the step's
state:

| State   | Looks like                                                                                                                 |
| ------- | -------------------------------------------------------------------------------------------------------------------------- |
| Open    | The step's number (1, 2 or 3) on a faint disc                                                                              |
| Done    | A tick on a green disc                                                                                                     |
| Active  | The whole step is a sun-yellow pill. The step's number is on a dark disc.                                                  |
| Locked  | A lock on the disc. The step is dimmed, and a click does nothing.                                                          |
| Skipped | A dash on the disc. The step's name is struck through. The step is dimmed, and a click does nothing. Only Build, for Path. |

Example of a locked step: Save on a Building with no marked door. Its tooltip is **Mark a door
first**.

Example of a skipped step: Build, when the template is Path. Its tooltip is **Paths don't need a
model**.

In the window and on a phone the step bar is smaller. There the step bar sits under the header,
centred over the 3D view.

## Define

### The Define panel

On the page, the Define panel is a card at the left. The 3D view with the footprint is at its
right. The panel holds, top to bottom:

1. The heading **What are you making?**
2. The line **Pick a template. It sets how the item behaves in the game.**
3. Twelve template tiles, three across. Each tile has an icon, the template's name and one line
   under the name. The picked tile is yellow.
4. For Path only: the path's settings ([Path](#path)).
5. At the bottom, one wide yellow button with an arrow: **Next: Build**. For Path the button reads
   **Next: Save**.

| Tile               | Line under the name  | Option pills (and how each starts) |
| ------------------ | -------------------- | ---------------------------------- |
| **Item**           | Furniture and things | None                               |
| **Fence / hedge**  | Links up in a line   | **Joins up** (on), **Leafy** (off) |
| **Building**       | Has a door to go in  | **Needs a door** (on)              |
| **Tree**           | Tall, with a trunk   | **Sways** (on)                     |
| **Shrub / flower** | Small plants         | **Blooms** (on)                    |
| **Crop**           | Grows in stages      | **3 stages** (on)                  |
| **Bridge**         | Crosses water        | **Walk on top** (on)               |
| **Incline**        | Slopes and stairs    | **Steps** (off)                    |
| **Path**           | Painted on tiles     | None                               |
| **Placeable**      | Sits on tables       | **Snaps on** (on)                  |
| **Wall item**      | Hangs on walls       | **Inside only** (off)              |
| **Ceiling item**   | Hangs from above     | **On a chain** (on)                |

Where a template's rule fixes an option, the pill shows the rule and can't be switched.
Example: **Needs a door** on a Building is always on, because a Building needs a door.

An option pill is a small on/off pill next to the footprint steppers
([the footprint](#the-footprint)). A pill that is on is yellow with a dark dot. A pill that is off
is cream with a ring. Each pill has a tooltip with its long name and one line:

| Pill         | Tooltip                                                          |
| ------------ | ---------------------------------------------------------------- |
| Joins up     | Joins its neighbours: Connects across, down and corner to corner |
| Leafy        | Leafy: Grows like a hedge                                        |
| Needs a door | Needs a door: You mark one part as the door in Build             |
| Sways        | Sways in the wind: A gentle wobble on breezy days                |
| Blooms       | Blooms in spring: Swaps to its flower colours                    |
| 3 stages     | Three growth stages: Seedling, young, ready                      |
| Walk on top  | Walk on top: The deck is a surface                               |
| Steps        | Steps instead of a ramp: Chunky stairs                           |
| Snaps on     | Snaps to surfaces: Lands on tables and shelves                   |
| Inside only  | Inside walls only: Shows in rooms, not outside                   |
| On a chain   | Hangs on a chain: Adds a little chain above it                   |

In the window and on a phone the Define panel is in the bottom sheet
([the bottom sheet](#the-bottom-sheet)). The sheet holds the heading, the twelve tiles and the
Next button. The sheet leaves out the line under the heading.

### Templates (Petit Planet)

A template is a game **kind** or a **trait**. It sets the footprint limits, what the item must have,
and what the preview shows. Templates live in the game's builder package
(`@glade/petit-planet-builder`).

| Template           | Kind + fields                               | Footprint                         | Must have / special                                                                                              |
| ------------------ | ------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Item**           | `item`                                      | 0.5 × 0.5 to 4 × 4 tiles          | Option: mark a **surface**.                                                                                      |
| **Fence / hedge**  | `item` + `connects`                         | Always 1 × 1 tile; body 0.5 to 1  | Connection preview                                                                                               |
| **Building**       | `building` (a sort of `item`)               | 2 × 2 to 6 × 6 tiles              | **A door is required** ([markings](#markings-surface-and-door)). Things you can enter: houses, shops, galleries. |
| **Tree**           | `tree` (a sort of `plant`)                  | Whole tiles                       | Tree spacing (L6) shown as a ring                                                                                |
| **Shrub / flower** | `shrub` or `flower`                         | Whole tiles                       | —                                                                                                                |
| **Crop**           | `crop` (a sort of `plant`)                  | 1 × 1 or 2 × 2 tiles              | —                                                                                                                |
| **Bridge**         | `bridge` + `majorSize`                      | 1 or 2 wide, 4 to 7 long          | Footprint must match `majorSize`                                                                                 |
| **Incline**        | `incline`                                   | 1 × 3 or 2 × 3                    | Climbs one level                                                                                                 |
| **Path**           | `path` + `color`, `pattern`, `allowsPlants` | —                                 | No model, so no Build step: pick colours, a pattern, "plants allowed"                                            |
| **Placeable**      | `item` + `placeable`                        | 0.5 × 0.5 to 1 × 1                | Also its size on a table top. Preview on a sample table. Can't have a surface (nothing stacks).                  |
| **Wall item**      | `item` + `mount: "wall"` (homes)            | Half cells across and up the wall | Faces south, back on the wall. Preview on a wall.                                                                |
| **Ceiling item**   | `item` + `mount: "ceiling"` (homes)         | Like floor items                  | Preview from below                                                                                               |

Big furniture is an **Item**, not a Building. A windmill you can't walk into is an item.

Wallpaper and flooring (homes, after 1.0) are 2D sheets: colours and a pattern, no model.

### The footprint

The footprint is a yellow dashed outline on the grid in the 3D view. Each corner of the footprint
has a round handle. The handle in use is yellow. Drag a corner to resize the footprint. The
footprint snaps to the template's grid and stays inside its limits. A dark readout pill under the
footprint says its size ("1.5 × 2 tiles").
Example: a Crop snaps to 1 × 1 or 2 × 2 tiles and nothing else.

The width and depth steppers are one row of floating pills (the theme's map buttons; cream in
Petit Planet) **in the 3D view**, never in the template panel: bottom left of the view on the
page, just above the sheet in the window and on a phone. The stepper pill reads, for example,
"− 1.5 + × − 2 +". Its four buttons are **Narrower**, **Wider**, **Shallower** and **Deeper**. Any
on/off options a template has sit in the same row as small pills
([the Define panel](#the-define-panel)). A fixed footprint (Path, Tree) shows its size but no
handles or steppers.

### Path

**Path** has no model, so it skips Build. On the page, the Define panel shows the path's settings
under the template tiles:

| Row                | Detail                                                                               |
| ------------------ | ------------------------------------------------------------------------------------ |
| **Base colour**    | A row of round colour swatches. The picked swatch has a yellow ring.                 |
| **Edge colour**    | A second row of the same swatches                                                    |
| **Pattern**        | Chips: Stones, Bricks, Planks, Gravel, Tiles, Flagstones. The picked chip is yellow. |
| **Plants allowed** | A switch, with the line "Flowers and grass can grow on it"                           |
| A note             | "Paths are painted on tiles, so there's no Build step. Next goes straight to Save."  |

The 3D view shows a 2 × 2 tile sample of the path. The sample is painted in the base colour, with
the pattern in the edge colour. The readout under the sample says "2 × 2 tiles".

In the window and on a phone the path's settings are compact pills in the footprint row: **Base**,
**Edge**, the pattern's name ("Stones") and **Plants**. Tap Base or Edge for the next colour. Tap
the pattern's name for the next pattern. Plants is an on/off pill.

### Switching templates

Changing the template after building **converts** the item. Glade keeps every part and changes
only what the new template needs.

| From → to                    | What happens                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------ |
| Item → Placeable             | Works if the footprint fits 1 × 1. A marked surface is dropped (nothing stacks); a hint says so. |
| Item → Building              | Works. Build is not done until you mark a door.                                                  |
| Building → Item              | Works. The door marking is dropped; the door part stays as a plain part.                         |
| Item → Fence / hedge         | Works if the footprint is 1 × 1.                                                                 |
| Tree ↔ Shrub ↔ Flower ↔ Crop | Works if the footprint fits the new template.                                                    |
| Item → Wall or Ceiling item  | Works. The parts turn to face the wall, or to hang down.                                         |
| Anything ↔ Path              | Can't convert: a path has no model.                                                              |

When a footprint no longer fits, Glade first offers to **fit** it (shrink the footprint and scale
the parts). The offer is the dialog **Fit the footprint?** with the buttons **Cancel** and
**Fit**. When the item can't convert at all, Glade asks in the dialog **This item can't become a
Path**. Its buttons are, left to right: **Cancel**, **Clear and switch**, **Save first**. Both
dialogs are described under [dialogs](#dialogs).

## Build

### The screen

This is the full page. The window and the phone put the shelf, the part panel and the problems
into a bottom sheet ([the bottom sheet](#the-bottom-sheet)).

| Part               | Detail                                                                                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Step bar           | Define → Build → Save, centred in the title bar along the top                                                                                                             |
| 3D view            | The item, with the footprint grid under it. Click a part to select it: the selected part gets a yellow outline. [View controls](#view-controls) as in the planner.        |
| View buttons       | Top left of the view: **Undo**, **Redo** and **Fit view**, with the extra view buttons. After them the pill **Drag to turn · scroll to zoom**.                            |
| Hint               | Top middle of the view, when Glade has a tip ([hints and toasts](#hints-and-toasts))                                                                                      |
| Shelf              | Right side. A search field, then the parts by group ([the shelf](#the-shelf-parts)). Search with `/`. Drag a part onto the item, or click to add it to the selected part. |
| Handles            | On the selected part, in the 3D view. Pull them to shape it.                                                                                                              |
| Part panel         | Bottom left, just above the problems bar, when a part is selected ([the part panel](#the-part-panel))                                                                     |
| Outline editor     | A card at the left, above the part panel, while a drawn outline is open ([the shelf](#the-shelf-parts))                                                                   |
| Problems           | One bar along the bottom, from the left edge to the shelf: the part count, the problems, the checks ([problems](#problems))                                               |
| Connection preview | Fences only: the card **How it links up**, bottom left above the problems bar ([fences](#fences-how-it-links-up))                                                         |

**The empty item.** When the item has no part yet, a card sits in the lower middle of the view.
The card shows a box icon, the title **Drag a part onto the grid** and the line "Start with a
basic shape, or a smart part like legs or a cushion." An arrow on a yellow disc at the card's
right points at the shelf. The problems bar reads "0 of 256 parts" and shows the yellow check
"Add at least one part".

### View controls

The builder's inputs do the same jobs as the planner's ([controls](../planner/behaviour.md#controls)).
Two differences. A right click, a long press and a double-click have no job here: a part's actions
are in the part panel. And the builder shows one item, so a drag on empty space **turns** the view, where the
planner slides the map.

| Input                                                                                                                   | Does                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Click · tap a part                                                                                                      | Selects it. A click on empty space clears the selection.                                                         |
| Drag on the selected part (with a mouse: on any part)                                                                   | Slides it on its face.                                                                                           |
| Drag on empty space · right drag                                                                                        | Turns and tilts the view.                                                                                        |
| Two-finger twist                                                                                                        | Turns the view.                                                                                                  |
| Middle drag · two-finger drag · hold `Space` + drag · `W` `A` `S` `D` · arrows                                          | Slides the view.                                                                                                 |
| Wheel · pinch · `+` `-`                                                                                                 | Zoom.                                                                                                            |
| The buttons at the top left of the view: zoom **+** **−**, turn **◀** **▶**, tilt **▲** **▼**, **Fit view**, **Camera** | The same, without a wheel, a pinch, a twist or a key. While **Camera** is on, a one-finger drag slides the view. |
| `Q` / `E`                                                                                                               | Turn the view left / right.                                                                                      |
| `F`                                                                                                                     | Fit the item.                                                                                                    |
| `Shift + R` / `R` · **⟲** **⟳** in the part panel                                                                       | Turn the selected part one step left / right. A step is 15° here (90° in the planner).                           |
| `Esc`                                                                                                                   | Steps back: cancels a drag, else clears the selection.                                                           |

On the page, three round buttons sit at the top left of the view: Undo, Redo and Fit view. Their
tooltips are "Undo (Ctrl+Z)", "Redo (Ctrl+Y)" and "Fit view (F)". The extra view buttons sit with
these three: zoom + −, turn ◀ ▶, tilt ▲ ▼ and Camera (the planner's hand icon). After the buttons comes a small dark pill that
reads "Drag to turn · scroll to zoom".

On touch a drag moves a part only when the part is selected, as in the planner; any other
one-finger drag turns the view.

Nothing needs a drag. A click on a shelf tile adds the part to the selected part. Every handle's
value is also a slider on the part panel's Shape tab, and a slider works by keyboard. Sliding a
part on its face works without a drag too: the Shape tab starts with the part's position as two
fields ([the part panel](#the-part-panel)).

### Four moves

| Move       | You do                                                                  | Example                                                    |
| ---------- | ----------------------------------------------------------------------- | ---------------------------------------------------------- |
| **Drop**   | Drag a part from the shelf onto the item                                | Drop **Legs** under a tabletop: they snap to its underside |
| **Pull**   | Drag a handle on the selected part, or move its slider on the Shape tab | Pull the legs' height handle down to make a low table      |
| **Repeat** | On the Repeat tab: mirror it, or copy it in a row or a circle           | Repeat a sail 4 times in a circle                          |
| **Paint**  | On the Paint tab: pick a material, a colour and maybe a pattern         | Fabric, blue, pattern Stripes                              |

**Dropping:** while a part is dragged in, a see-through ghost shows where it will land and the face
it lands on lights up. It lands on the face under the cursor, sized to fit it, facing out. Where the
cursor is between parts, Glade picks in this order: a seat, then a surface, then any box, then the
floor. On a curved
face (a tower, a dome) it stays flat and is sunk into the face so its edges touch it
([curved faces](#curved-faces)). A dropped part becomes a child of the part it lands on: move the
parent and the child comes along.

During the drag you see four things:

| Thing            | Looks like                                                                                                        |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| The ghost        | The part in see-through blue, with a dashed outline                                                               |
| The target face  | The face the part will land on, in yellow with a dashed outline                                                   |
| The drag chip    | A dark chip next to the ghost: a hand icon, the part's name and the target ("Cushion · drop on the seat cushion") |
| The shelf's tile | The dragged part's tile on the shelf is dimmed and has a yellow outline                                           |

**Mirror is on by default** across the footprint's centre lines. Drop one leg near a corner and the
other three appear. The **Mirror** switch on the Repeat tab turns mirroring off for that part
([repeat](#repeat)).

**Handles** replace move, turn and scale tools. A part shows only the handles it has: a box shows
width, depth, height and corner rounding; legs show height, thickness and inset; a spin shape shows
its outline's points. Drag a part's middle to slide it on its face. Every selected part also has a
round **turn handle** just outside one corner: drag it around the part to turn the part. Turning
snaps every 15°. `R` and `Shift + R`, and **⟲** **⟳** in the part panel, turn it one step.

A handle is a small cream shape with a dark outline. A handle for one size is round. The handle on
a corner is a diamond. Example: a selected box shows three round handles, one each on its top, its
side and its front, and one diamond on a top corner. The handle in use turns yellow, and a dark
label next to it names the setting and its value ("Width 1.3").

### Curved faces

A flat part on a round wall touches the wall only in its middle; its edges stand off a little. So
Glade **sinks** the part into the wall until its edges touch. The middle goes slightly inside the
wall, where nobody sees it.

How far it sinks depends on how wide the part is next to how round the wall is. For small parts on
a big curve it is tiny.

| On a tower of radius 0.9 tiles (a 2 × 2 windmill) | Part width | Edge gap before sinking |
| ------------------------------------------------- | ---------- | ----------------------- |
| Round window                                      | 0.35 tiles | 0.02 tiles              |
| Arched door                                       | 0.5 tiles  | 0.035 tiles             |
| A sign half the tower's width                     | 0.9 tiles  | 0.12 tiles              |

The door and window look like they sit on the curve. A part as wide as the sign looks flat, so
Glade shows a hint when the gap passes 0.1 tiles: "This part is wide for this curve."
([hints and toasts](#hints-and-toasts)). Bending a part to follow the curve is [later](#later).

### The shelf: parts

On the page the shelf is a card at the right. At its top is a search field with the placeholder
**Search parts**. Under the field are four groups: **Basic shapes**, **Draw a shape**, **Smart
parts** and **Catalog items**. Each part is a tile with an icon and the part's name, three tiles
across. A tile's tooltip is "Drag Box onto the item", with the part's own name. When no part
matches the search, the shelf shows one line. Example: a search for "zzz" shows: No parts match
"zzz".

**Basic shapes**

| Part     | Settings                                                   |
| -------- | ---------------------------------------------------------- |
| Box      | Size, corner rounding, cut corners (for angled fronts)     |
| Cylinder | Radius, height, top radius (a tapered tower), sides (3–32) |
| Sphere   | Radius, squash, half (a dome)                              |
| Cone     | Radius, height, sides                                      |
| Wedge    | Size                                                       |
| Ring     | Radius, thickness, arc                                     |

**Draw a shape.** Two parts take an outline you draw in a small 2D card, the outline editor: click
to add points, click a point to make it round or sharp. Points snap to a fine grid, and the outline
can mirror itself (for arches).

| Part     | Draw                                    | It makes                                                                                                                                                                      | Examples                                                                    |
| -------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **Spin** | Half an outline, next to an axis        | A round shape: the outline spun around the axis. The **Smoothness** slider sets its number of sides, from 6 to 48 in steps of 2. The Style chip **Faceted** gives flat faces. | Lamp base and column, a faceted lamp shade, a tower, a bottle, a pot        |
| **Push** | An outline, from the side or from above | The outline pushed out to a thickness                                                                                                                                         | Bookshelf sides, arched legs, an arched door, a 5-sided corner cabinet body |

The outline editor opens from the button **Edit outline** on the part's Shape tab. The button is
hidden while the editor is open. The editor is a card with these pieces:

| Piece       | Detail                                                                                                                             |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Title       | **Spin outline** for a Spin, **Push outline** for a Push                                                                           |
| Mirror chip | A chip that reads "Mirror". While it is on, the other half of the outline shows as a dashed line.                                  |
| **Done**    | A yellow button. Closes the editor.                                                                                                |
| The grid    | The outline as a dark line. A round point is a circle. A sharp point is a square. The picked point is yellow.                      |
| The axis    | For a Spin only: a yellow dashed line down the middle of the grid                                                                  |
| The caption | "Click to add a point. Click a point for round ● or sharp ■. Yellow line: spin axis." For a Push the caption ends after "sharp ■." |

**Smart parts.** You set a few numbers; rules work out the rest.

| Part           | Settings                                                                                        | Rules fill in                                                                                |
| -------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| **Legs**       | Style (straight, tapered, arched, ball feet, cantilever, sled), count, height, thickness, inset | Spread evenly on the parent's underside: corners of a rectangle, around a circle             |
| **Case**       | Outline (the footprint, or a drawn one), open sides, shelves, drawers, doors, inside colour     | Panels, shelves, drawer fronts, the back. No holes needed: open sides are just left out.     |
| **Drawer**     | Count, handle style                                                                             | Drawer fronts in a column, each with a handle                                                |
| **Drape**      | How far it falls, flare, hem (straight, wavy, scalloped, lace), lining colour                   | Cloth over the parent's edges: flat on top, hanging down the sides                           |
| **Sling**      | The two parts it hangs between, sag                                                             | Cloth stretched between them: a deck-chair seat, a hammock                                   |
| **Cushion**    | Width, depth, height, corner rounding, puffiness, style (plain, tufted, piped)                  | A soft rounded pad that fills the face it is dropped on                                      |
| **Tube frame** | Points (clicked on a side view), thickness, sharp or round bends                                | A bent pipe through the points; mirrored like any part                                       |
| **Book row**   | Fullness, colours, lean                                                                         | Books of varied height, width and colour along a shelf                                       |
| **Handle**     | Style (knob, bar, ring, pull chain)                                                             | Sits at the middle of the face it is dropped on                                              |
| **Trim**       | Thickness, style (line, beads, bricks)                                                          | Runs along an edge or an outline: the gold lines on a lamp shade, a brick arch around a door |
| **Roof**       | Shape (cone, dome, gable), overhang                                                             | A roof sized to the part below it                                                            |

**Items as parts.** The shelf's last group is **Catalog items**: drop any item (base or from your
packs) into a build. A bottle and a cup on a cabinet shelf are just two placeables dropped in. The
item's model is copied in, so later changes to the original don't change your build.

### The part panel

The part panel shows while a part is selected. The part panel has a header and four tabs.

The header holds, left to right:

| Piece         | Detail                                                                                                                                                    |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Icon          | The part's icon, as on the shelf                                                                                                                          |
| Name          | The part's name, for example "Seat Cushion"                                                                                                               |
| Type line     | A small line under the name: the part's type, a dot, then its sort or its material. Examples: "Cushion · smart part", "Box · wood", "Spin · drawn shape". |
| **Duplicate** | Copies the part. A toast says "Duplicated Seat Cushion".                                                                                                  |
| **Delete**    | A red bin. Deletes the part. A toast says "Deleted Seat Cushion".                                                                                         |
| **Deselect**  | An X. Clears the selection, so the part panel closes.                                                                                                     |

Under the header is one row of four tabs. The open tab is yellow.

| Tab        | Holds                                                                       |
| ---------- | --------------------------------------------------------------------------- |
| **Shape**  | The part's settings as sliders, then its Style chips                        |
| **Repeat** | The Mirror switch, the Repeat chips and the count ([repeat](#repeat))       |
| **Paint**  | Material, colour, pattern and Glow ([paint](#paint-materials-and-patterns)) |
| **Mark**   | The Surface and Door switches ([markings](#markings-surface-and-door))      |

**The Shape tab.** The first row is **Position**: two number fields, **Left / right** and
**Front / back**, each with a **−** and a **+** button. They say where the part stands on its
face, in tiles from the middle of the face. One press moves the part one snap step, and a typed
number moves the part there.
Example: a lamp in the middle of a table reads 0 and 0. Press **+** on Left / right twice: the
lamp stands two steps to the right.

Under Position, every setting is one row: the setting's name, a slider, and the value as a
number at the right ("1.3"). The settings have no text fields and no steppers. Under the sliders
is the label **Style** with a row of chips. One chip is picked, and the picked chip is yellow.

| Selected part        | Sliders                                                              | Style chips                         |
| -------------------- | -------------------------------------------------------------------- | ----------------------------------- |
| A Cushion            | **Width**, **Depth**, **Height**, **Corner rounding**, **Puffiness** | **Plain**, **Tufted**, **Piped**    |
| A Spin               | Height, Smoothness. Under them the button Edit outline.              | **Smooth**, **Faceted**             |
| A Box used as a door | Width, Height                                                        | **Plank**, **Panel**, **Round top** |

Every part's Shape tab has Style chips. A smart part lists its own styles as chips (Legs:
straight, arched). A part with no styles of its own has Smooth and Faceted.

The turn buttons **⟲** **⟳** are in the part panel too.

### Repeat

The Repeat tab has two controls. Mirror is not a kind of Repeat: the switch and the chips are set
separately.

| Control    | Looks like                                                                              | Does                                                                             | Example                     |
| ---------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------- |
| **Mirror** | A switch, with the line "Copies the part to the other side". On for a new part.         | Copies across the footprint's centre lines                                       | 4 legs from 1               |
| **Repeat** | Three chips under the label "Repeat": **Off**, **Row**, **Circle**. Off for a new part. | Row: N copies along a direction, evenly spaced. Circle: N copies around an axis. | 3 shelves; 4 windmill sails |

When Row or Circle is picked, a count row shows under the chips. The count row's label is **In a
row** for Row and **Around a circle** for Circle. The buttons **Fewer** (−) and **More** (+)
change the count. The count goes from 2 to 12.
Example: pick Circle and press More until the count reads 8, for 8 shade panels.

A repeat stays one part: change the original and every copy follows. It compiles to one group with
`mirror` or `repeat`, which keeps models small ([item models](../profiles/models.md#groups)).

### Paint: materials and patterns

**Material** sets how a part looks; **colour** tints it; **pattern** adds a design on top. All of
them are made by rules from a few colours (procedural): no pictures, no game assets, no AI.

The Paint tab holds, top to bottom:

| Row                 | Detail                                                                                                                                                                                  |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Material            | Nine tiles, five across. Each tile is a swatch and the material's name. The picked tile is yellow.                                                                                      |
| **Colour**          | One row of ten round colour swatches. The picked swatch has a yellow ring. A part has one colour. There is no wider colour picker.                                                      |
| Pattern             | Chips: **None** first, then the patterns. The picked chip is yellow.                                                                                                                    |
| **Pattern colours** | Shows only while a pattern is on: two square swatches. The first swatch is the part's colour. A tap on the second swatch opens the same ten colours to pick the pattern's other colour. |
| **Glow**            | A switch, with the line "Shines softly at night"                                                                                                                                        |

| Material | Look                 |
| -------- | -------------------- |
| Wood     | Grain lines          |
| Marble   | Soft veins           |
| Stone    | Speckles             |
| Plaster  | Flat, slightly rough |
| Fabric   | Soft weave           |
| Metal    | Shiny                |
| Ceramic  | Glossy               |
| Glass    | See-through          |
| Leaves   | Clumps               |

| Pattern | Seen on                  |
| ------- | ------------------------ |
| Stripes | Beach lounger            |
| Plaid   | Cabinet cloth            |
| Waves   | Kotatsu blanket          |
| Dots    | —                        |
| Flowers | Bedding                  |
| Scales  | Windmill roof tiles      |
| Bricks  | Door arches, bases       |
| Panels  | Stained-glass lamp shade |

A pattern has no settings of its own: the chip turns the pattern on, and the Pattern colours row
shows its two colours.

**Glow** (any material): lit at night in the planner. A glass shade with Glow is a lamp.

### Markings: surface and door

Some parts mean something to the game. You **mark** them on the part panel's Mark tab.

| Marking     | Templates     | Mark                         | Then                                                                                                                       |
| ----------- | ------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Surface** | Item, Fence   | The top face of a part       | Placeable things can stand on it. Glade lays the top's half-cell grid on that face (a 2 × 2 table's top might be 12 × 12). |
| **Door**    | Building only | A part (or a group of parts) | The door's wall is the building's **front**, where the hover marker points. Required: Build isn't done without it.         |

A building needs exactly one door. Glade doesn't add one of its own when the entry has a marked
door.

The Mark tab has two rows. Each row is a name, one line under the name, and a switch.

| Row     | Line under the name                                                                     |
| ------- | --------------------------------------------------------------------------------------- |
| Surface | "Things can stand on it"                                                                |
| Door    | On a Building, with the door part selected: "Villagers walk in through this part"       |
| Door    | On a Building, with another part selected: "Pick the door part to mark it"              |
| Door    | On every other template: "Only on buildings". The switch is off and can't be turned on. |

While a Building has no marked door, four things show it:

- The hint "Mark a door so villagers can walk in." ([hints and toasts](#hints-and-toasts)).
- The yellow check "Door: not marked yet" in the problems bar. After marking, the check reads
  "Door: marked" with a green tick.
- A lock on the Save step, with the tooltip "Mark a door first".
- The locked Save button on the Save step ([save](#save)).

### Problems

Problems and checks are chips in one bar along the bottom of the page. The bar holds, left to
right:

| Piece         | Detail                                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Part count    | The text "14 of 256 parts", with a small green progress bar under the text                                                           |
| Problem chips | One red chip per problem, with a warning icon and the problem's text. The tooltip is **Select the part**. A click selects that part. |
| Check chips   | At the right end of the bar. A passed check has a tick on a green disc. A failed check is a yellow chip with an exclamation mark.    |

Example of a problem chip: "Pillow floats above the seat". A click on this chip selects the
Pillow.

| Check chip            | Example item                                                                      |
| --------------------- | --------------------------------------------------------------------------------- |
| Add at least one part | An empty item. The check has failed, so yellow.                                   |
| Fits the footprint    | A lounge chair, a vase                                                            |
| Surface: seat         | A lounge chair whose seat is marked as a surface. The chip names the marked part. |
| Stands upright        | A vase                                                                            |
| Door: not marked yet  | A Building with no marked door. The check has failed, so yellow.                  |
| Door: marked          | A Building with a marked door                                                     |
| Joins on both ends    | A fence                                                                           |

### Fences: how it links up

For a Fence / hedge, a card sits at the bottom left, above the problems bar. The card's title is
**How it links up**. Under the title is the line "Your fence joined to itself: in a line, round a
corner, and across the tiles." Under the line are three small 3D previews, each on a 3 × 3 tile
floor: **Straight**, **L-angle** and **Diagonal**. The Diagonal preview is posed so it reads as
diagonal. The problems bar shows the check "Joins on both ends".

### Hints and toasts

**A hint** is a pill at the top middle of the view. The pill holds a bulb icon, one line of text
and an X that dismisses the hint.

| Hint text                             | Shows when                                                              |
| ------------------------------------- | ----------------------------------------------------------------------- |
| This part is wide for this curve.     | A flat part's edge gap passes 0.1 tiles ([curved faces](#curved-faces)) |
| Mark a door so villagers can walk in. | A Building has no marked door                                           |

**A toast** is a dark pill with a tick at the bottom middle of the builder. A toast goes away by
itself after a few seconds.

| Toast                   | Shows after                          |
| ----------------------- | ------------------------------------ |
| Saved to Cozy Café Set  | A save. The toast names the pack.    |
| Duplicated Seat Cushion | Duplicate. The toast names the part. |
| Deleted Seat Cushion    | Delete. The toast names the part.    |

### How "smart without AI" works

1. **A tree of parts.** Each part sits on one face of its parent: `top`, `bottom`, `sides`,
   `edges`, or a point on a curve.
2. **Layout rules.** Each part type has one function: given its parent's face and its own
   settings, work out where it goes and how big it is.
   - Legs on a rectangle: at the corners, inset. Legs on a circle: evenly around the edge.
   - A drape: flat on the parent's top, then down each side by its fall, flaring out.
   - A case: one panel per closed side of its outline, shelves evenly spaced, drawers at the bottom.
3. **Rebuild in order.** After any change Glade rebuilds top-down: footprint → parts on the
   footprint → parts on those. Always the same order, so the same settings always give the same
   item.
4. **Compile.** The tree becomes plain model parts: boxes, wedges, cylinders, cones, spheres,
   rings, tubes, groups, and **meshes** for spin, push, drape, sling and cushion. Mirrors and
   repeats stay groups. Limit: 256 solids.
5. **Check.** The profile's `entryProblems(planet, entry)` checks the entry: its fields, its model
   against its footprint, the game's limits, the required markings. Problems name the part, so a
   click on a problem's chip selects that part ([problems](#problems)).
6. **Draw.** The 3D view uses `modelMesh(model, { blockSize })` from `@glade/render`. Each vertex
   knows its part, so a click picks a part.

**Recipe vs model:** a model stores only the finished parts, so the builder keeps its own settings.
Each saved item has:

- `entry`: the catalog entry with the compiled `model` (what the planner uses),
- `recipe`: the builder's part tree, settings and outlines (what the builder edits).

## Save

On the page, the Save form is a card at the left. The card starts with the heading **Name it and
save** and the line "It goes into a catalog pack, ready to use in your maps." Under them are the
fields:

| Field       | Required               | Looks like                                                                                                                                 | Example                         |
| ----------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| Name        | Yes                    | A text field                                                                                                                               | Beach lounger                   |
| Pack        | Yes (pick or create)   | One chip per pack, then a dashed chip **+ New pack**. + New pack adds a pack and picks it.                                                 | Cozy Café Set                   |
| Category    | Yes                    | The game's categories as chips. The chips wrap onto several lines.                                                                         | Basic Furniture                 |
| Water decor | A switch, always shown | A switch, with the line "Can be placed on water, like ponds and the sea"                                                                   | On for a boat                   |
| Tags        | No                     | Each tag is a chip with a remove X. After the chips is a field with the placeholder **Add a tag**. Type a tag and press `Enter` to add it. | striped, outdoor                |
| Description | No                     | A text box, three lines high                                                                                                               | A folding lounger with a pillow |

Kind, fields and markings come from Define and Build. Saving puts the item in its pack, and it
appears in the planner's item drawer under its category. Water decor items get the wavy water badge in
the planner and can be filtered.

On the page, the preview is at the right of the form. The preview is the item in a frame. Under the
frame, on one line, are the item's name and its size and part count ("1.5 × 2 tiles · 14 parts").
Under that line is the Save button. The Save button is wide and yellow, with a tick. The Save
button reads **Save to** and the pack's name, for example "Save to Cozy Café Set". After a save, a
toast says "Saved to Cozy Café Set".

The Save button is locked until Build is done (a building needs its door). While Save is locked,
two things replace the Save button. Example: a Building with no marked door.

- A dimmed button that reads **Save is locked**, with a lock icon. Its tooltip is "Mark a door
  first".
- Under the button, the line **Mark a door before saving.** and the link **Back to Build**. The
  link opens the Build step.

An item with no parts locks Save the same way. The Save step's tooltip and the button's tooltip
read "Add a part first", and the line reads **Add a part before saving.**

In the window and on a phone the Save fields are in the bottom sheet
([the bottom sheet](#the-bottom-sheet)). The sheet has no heading and no preview card. The Save
button, or the locked button with its line, is at the bottom of the sheet.

## Dialogs

A dialog is a card in the middle of the builder, over a dark veil. The card holds a title, one
paragraph and a row of buttons at the right. The main button is yellow. A button that throws work
away is red. Cancel is plain.

| Dialog              | Shows when                                       | Title                             | Body (example: a Lounge Chair with 14 parts)                                               | Buttons, left to right               |
| ------------------- | ------------------------------------------------ | --------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------ |
| Fit                 | A template switch needs a smaller footprint      | Fit the footprint?                | "Switching to Building keeps your 14 parts and scales them to fit its 2 × 2 footprint."    | Cancel, Fit                          |
| Can't become a Path | An item with parts is switched to Path           | This item can't become a Path     | "Paths are painted on tiles and don't have a 3D model, so your 14 parts can't come along." | Cancel, Clear and switch, Save first |
| Close               | Close is pressed while there are unsaved changes | **Save changes to Lounge Chair?** | "You have changes that aren't saved yet. If you don't save, they're gone."                 | **Don't save**, Cancel, **Save**     |

| Button           | Does                                                               |
| ---------------- | ------------------------------------------------------------------ |
| Cancel           | Closes the dialog. Nothing changes.                                |
| Fit              | Switches the template. Shrinks the footprint and scales the parts. |
| Clear and switch | Deletes every part, then switches to Path. Red.                    |
| Save first       | Opens the Save step                                                |
| Don't save       | Closes the builder and drops the changes. Red.                     |
| Save             | Saves the item. A toast says "Saved to Cozy Café Set".             |

The Fit dialog's body names the new template, the part count and the new footprint. The Close
dialog's title names the item.

## Test items

Seven real items from the game, from simple to hard. Each recipe is also an end-to-end test: it
must work with no more steps than listed.

### 1. Marble square table

1. **Define:** Item, footprint 1 × 1.
2. **Drop** a Box on the footprint. Pull its height handle to make a thick top; pull **Corner
   rounding** up.
3. **Paint:** Marble, cream. **Mark → Surface.**
4. **Drop** Legs under the top. Style **Arched**: the legs flare into the top's underside. Mirror
   makes 4.
5. **Paint** the legs: Metal, bronze. **Save.**

### 2. Kotatsu

1. **Define:** Item, footprint 2 × 2.
2. **Drop** a Box: a low frame, painted dark green.
3. **Drop** a Drape on it. Fall: to the floor. Flare: a little. Hem: wavy. Lining: white.
4. **Paint** the drape: Fabric, light green, pattern **Waves**.
5. **Drop** a Box on the drape: the tabletop. Pull Corner rounding up. **Paint:** Wood, honey.
   **Mark → Surface. Save.**

### 3. Beach lounger

1. **Define:** Item, footprint 1.5 × 2.
2. **Drop** a Tube frame. On the side view, click 5 points: foot, seat, hip, back, top. Round
   bends. Mirror makes the other side. **Paint:** Metal, white.
3. **Drop** a Tube frame for the legs: a loop under the seat, and one under the back.
4. **Drop** a Sling between the two side frames. **Paint:** Fabric, blue, pattern **Stripes**.
5. **Drop** a Cushion at the top of the sling: the pillow, same colour and pattern.
6. **Drop** a Box on each side frame: the armrests. Round them. **Paint:** Wood, yellow. **Save.**

### 4. Lamp

1. **Define:** Item, footprint 1 × 1.
2. **Drop** a Spin. Draw the base and column outline: a wide foot, a thin stem. Style **Smooth**.
   **Paint:** Metal, gold.
3. **Drop** a Spin on top: the shade. Draw a bell outline. Pull **Smoothness** down. Style
   **Faceted**: the shade has flat faces.
4. **Paint** the shade: Glass, blue, pattern **Panels**, **Glow**. **Drop** Trim on its edges:
   gold lines.
5. **Drop** a Handle on the shade's rim, style **pull chain**. **Drop** a Cone on top: the
   finial. **Save.**

### 5. Bookshelf

1. **Define:** Item, footprint 1 × 1.
2. **Drop** a Case. Open side: front. Shelves: 3. Drawers: 1. Inside colour: darker wood.
3. Select the Case's side panel. **Push** outline: draw the stepped curve of the top. Both sides
   follow (mirror).
4. **Drop** a Book row on each of the top 2 shelves. **Drop** Legs: style **Ball feet**.
5. **Drop** items from the catalog onto the top and the shelves: a clock, a plant pot.
6. **Paint:** Wood, red-brown. Handles: Metal, gold. **Save.**

### 6. Corner cabinet

1. **Define:** Item, footprint 1 × 1.
2. **Drop** a Case. Outline: **draw** a 5-sided shape from above (a corner unit with an angled
   front). Open: the upper front. Shelves: 1. Drawers: 2. Inside colour: dark red.
3. **Drop** a Box on the drawers' top: the counter. **Paint:** Stone, grey.
4. **Drop** a Drape under the upper shelf's top edge: falls a little, hem **lace**. **Paint:**
   Fabric, pattern **Plaid**. **Drop** a small flower decoration on it.
5. **Drop** a bottle and a cup from the catalog on the shelf. **Drop** Legs: short, 4.
6. **Paint:** Wood, yellow. **Save.**

### 7. Windmill or silo (farm furniture)

1. **Define:** Item, footprint 2 × 2.
2. **Drop** a Cylinder. Pull the **top radius** smaller: a tapered tower. **Paint:** Plaster,
   yellow.
3. **Drop** a Ring at its foot. **Paint:** Stone, pattern **Bricks**.
4. **Drop** a Roof on top: cone. **Paint:** pattern **Scales**, red.
5. **Drop** a Box on the tower's front: one sail. **Drop** a Cylinder at its centre: the hub.
   **Repeat → Circle**, 4: four sails.
6. **Drop** a Push on the tower: draw an arched door. **Paint:** Wood. **Drop** Trim around it,
   style **bricks**. **Drop** a Spin for the round window, and a Box cross on it.
7. **Save.**

The door and window are flat parts on a round tower. Glade sinks each one into the wall just far
enough that its edges touch the curve, so nothing floats ([curved faces](#curved-faces)).

## Later

- **Bend to a curve:** a part follows a curved face instead of sitting flat against it (a band
  around a tower). This needs Glade to bend its own triangles (Phase 9).
- **Soft blend:** parts melt smoothly into each other, for blobby, cushiony shapes.
- More patterns and materials, and patterns you draw yourself.

## The builder window (inside the planner)

| Action         | Result                                                                                                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Opens          | Small window (420 × 540) at the top right of the planner (96 px in from the right and top).                                                                                                |
| Header         | Left to right: the builder's wrench, the item's name, the unsaved dot. At the right end: **Minimise**, **Maximise**, Close.                                                                |
| Drag title bar | Moves the window.                                                                                                                                                                          |
| Drag corner    | Resizes it.                                                                                                                                                                                |
| Minimise       | Becomes a small chip in the bottom-right corner (24 px in): the builder's wrench, the item's name, the unsaved dot, **Restore** and Close. The chip shows the wrench, not the item's icon. |
| Maximise       | Its tooltip is **Open full page**. Opens the full page builder, which fills the planner. The full page has no button that goes back to the window: its title bar has only Close.           |
| Close          | If not saved: the dialog "Save changes to Lounge Chair?" with Don't save, Cancel, Save ([dialogs](#dialogs)).                                                                              |
| Keyboard       | `F6` steps through the regions of the screen; the builder window is one of them.                                                                                                           |

Under the header is the step bar, centred over the 3D view
([the step bar](#the-title-bar-and-the-step-bar)).

### The bottom sheet

The window has no shelf at its side and no panel in its corner. A sheet at the bottom of the
window holds them. The 3D view fills the space between the header and the sheet. The phone has
the same sheet.

| Step   | The sheet holds                                                                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Define | The heading "What are you making?", the twelve template tiles, the Next button. The footprint pills float just above the sheet. |
| Build  | Three tabs: **Parts**, **Edit**, **Problems**                                                                                   |
| Save   | The Save fields, then the Save button. No heading and no preview card.                                                          |

In Build, the sheet's three tabs are one row at the top of the sheet. The open tab is yellow.

| Tab      | Holds                                                                                                                         |
| -------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Parts    | A search field ("Search parts") at the top, so that `/` has a field to go to. Under it the shelf's groups, four tiles across. |
| Edit     | The part panel: its header and its four tabs. With no part selected, the Edit tab shows one line: **Tap a part to edit it.**  |
| Problems | The part count with its progress bar, the problem chips and the check chips. The chips wrap onto several lines.               |

The sheet opens on Edit when a part is selected. With no part selected the sheet opens on Parts.

In Build, a small dark pill at the top right of the view shows the part count ("14 of 256
parts").

What the page shows beside the view has these places in the window and on a phone:

| On the page                       | In the window and on a phone                                                                    |
| --------------------------------- | ----------------------------------------------------------------------------------------------- |
| The view buttons                  | At the top left of the view, as on the page. The phone has Undo and Redo in its header instead. |
| The outline editor                | Opens over the view, as wide as the view                                                        |
| The card of an item with no parts | In the middle of the view                                                                       |
| The hint and the fence card       | Not shown: they are on the page only                                                            |

## The builder on a phone

On a phone the builder always opens full screen. The layout is the window's: a header, the step
bar, the 3D view and the bottom sheet ([the bottom sheet](#the-bottom-sheet)). The sheet is taller
than in the window.

The phone's header holds, left to right:

| Piece       | Detail                                        |
| ----------- | --------------------------------------------- |
| Close       | At the far left ([dialogs](#dialogs))         |
| Wrench      | The builder's wrench                          |
| Item name   | The item's name                               |
| Unsaved dot | A yellow dot, while there are unsaved changes |
| Undo, Redo  | Two buttons at the right end                  |

The phone's header has no Minimise and no Maximise.

## Builder keys

Where the planner has the same action, the key is the same ([full key map](../planner/behaviour.md#full-key-map)).

| Key                                           | Action                                                     |
| --------------------------------------------- | ---------------------------------------------------------- |
| `Ctrl + Z` / `Ctrl + Y` or `Ctrl + Shift + Z` | Undo / redo (builder's own history)                        |
| `Ctrl + S`                                    | Save                                                       |
| `Delete` / `Backspace`                        | Delete part                                                |
| `Ctrl + D`                                    | Duplicate part                                             |
| `.` / `,`                                     | Select next / previous part (`Tab` stays for moving focus) |
| `Q` / `E`                                     | Turn the view                                              |
| `W` `A` `S` `D` · arrows                      | Slide the view                                             |
| `+` / `-`                                     | Zoom                                                       |
| `R` / `Shift + R`                             | Turn the selected part right / left                        |
| `Esc`                                         | Step back                                                  |
| `F`                                           | Fit the item                                               |
| `/`                                           | Search the shelf                                           |
