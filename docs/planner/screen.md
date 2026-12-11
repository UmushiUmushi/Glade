# The planner screen

> **In short:** The map fills the window, and every control floats on it. Top: one bar with the Menu, the game, the map's name, the modes, Undo, Redo and Share. Left: one rail with every tool. Beside the rail: a bar with the options of the tool in hand, and only those. Right: panels that fold to their heading: the item drawer or the path palette, Layers, Environment. Bottom: the view controls. On phones: a top bar, and the toolbox as a bottom sheet.

The layout and the controls are the same in every game. What a person sees follows the design
([the design is the reference](../ui/design-reference.md)): the names, places and texts on this
page are the design's, and each difference is listed there. The look (colours, fonts, icons) and some
contents (modes, layers, categories) come from the game's `ui` package. The examples on this page
are Petit Planet's.

## Layouts

### Desktop

The desktop uses the **Studio layout** (Q-58 in the [roadmap](../roadmap.md#open-questions)). No
card frames the map: the sea runs to the window's edges, under every control.

```
┌─────────── top bar ────────────┐
├──┬─────────────────────┬───────┤
│  │ options bar         │ Items │
│T │                     │  or   │
│o │                     │ Paths │
│o │        map          ├───────┤
│l │                     │ Layers│
│s │ hint                ├───────┤
│  │ coords [view]       │ Envir.│
└──┴─────────────────────┴───────┘
```

| Part                                    | Where                               | Section                                                                |
| --------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------- |
| Menu, game picker                       | Top bar, left                       | [Menu, game picker, settings, guide](#menu-game-picker-settings-guide) |
| The map's name, save status             | Top bar, after the game picker      | [Save status and sharing](#save-status-and-sharing)                    |
| Modes                                   | Top bar, middle                     | [Modes](#modes)                                                        |
| Undo and redo                           | Top bar, right                      | [Undo and redo](#undo-and-redo)                                        |
| Problems chip and tray                  | Top bar, right                      | [Problems](#problems)                                                  |
| Preview, Share                          | Top bar, right end                  | [Top bar](#top-bar)                                                    |
| Pointer, Select, the mode's paint tools | Tool rail, left                     | [Tools](#tools)                                                        |
| Options of the tool in hand             | Options bar, right of the tool rail | [Options bar](#options-bar)                                            |
| Item drawer (Items), palette (Paths)    | First panel on the right            | [Panels](#panels)                                                      |
| Layers                                  | Panel on the right                  | [Layers](#layers)                                                      |
| Environment: time and snow              | Panel on the right                  | [Environment](#environment)                                            |
| View, zoom, compass, Fit                | View controls, bottom centre        | [View controls](#view-controls-bottom-centre)                          |
| Hint, FPS and coordinates               | Bottom left                         | [Hint, FPS and coordinates](#hint-fps-and-coordinates-bottom-left)     |
| Selection bar                           | Above the selection                 | [Selection bar and actions menu](#selection-bar-and-actions-menu)      |
| Hovered item                            | On the map                          | [Highlights](#highlights)                                              |

**Rules for every floating part**

- Each part is a rounded card in the theme's paper colour with a soft shadow, 12 px from the
  window's edge and from its neighbours. No part has a frame line.
- The map shows between the parts and behind them. A drag that starts on the map and passes under
  a part keeps going.
- Each group of buttons is a **toolbar**: `Tab` enters it, arrow keys move inside it.
- Preview hides every part ([Top bar](#top-bar)).
- `Tab` goes through the parts in this order: the top bar, the tool rail, the options bar, the map
  and its view controls, the panels.

Built so far: the top bar with the Menu, the game picker, the map's name, the save status, the
modes, Undo, Redo, the problems chip and Preview; the tool rail with Pointer and Select, and in
Paths Brush and Eraser, which paint paths; the options bar for the Pointer, Select, Place, the Camera, and Brush and
Eraser with their Size; the Items, Paths, Layers and Environment panels; the view controls; the
hint, FPS and the coordinates. Not yet: Share in the top bar, Fill and Cut, the paint tools in
Cliffs and Water, Shape and Trim, the zoom number between **−** and **+**, and someone else's map.
FPS and the coordinates are two pills.

At 1440 × 900, in Items with the Pointer in hand, light and dark:

| Light                                                    | Dark                                              |
| -------------------------------------------------------- | ------------------------------------------------- |
| ![The Studio layout at 1440 × 900](img/studio-light.png) | ![The Studio layout in dark](img/studio-dark.png) |

Every panel folded to its heading, in Cliffs with Select in hand:

![Every panel folded; the options bar with the four shapes and Set, Add, Subtract](img/studio-folded.png)

### Screen sizes

| Screen                | How Glade decides                                       | Layout                                                                               |
| --------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Desktop               | Width ≥ 1280 px                                         | The Studio layout                                                                    |
| Tablet / small laptop | Width 900–1279 px, or a large touch screen in landscape | The Studio layout; the panels start folded and only the selected mode shows its name |
| Phone                 | Width < 900 px, or height < 500 px                      | Top bar and bottom sheet, as before. Redrawn later (Q-65)                            |

The user can force a layout in Settings: **Auto**, **Desktop**, **Phone portrait**, **Phone landscape**.

At 1100 px wide: every panel folded, and only the selected mode named.

![The Studio layout at 1100 px wide](img/studio-1100.png)

### Phone

The phone keeps its own layout. Its tools are still the earlier set (a Camera button, four select
tools, paint tools in the sheet) until the phone is redrawn (Q-65).

| Part           | Where                                                                                                                                                                                                                                                                                              |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Top bar        | Along the top. Menu and game picker stay pinned on the left. The rest scrolls sideways, the tools first: tools, select, clear, ruler, time, snow, layers, always-on. Its items are listed under [Phone top bar](#phone-top-bar).                                                                   |
| Viewport menu  | On the right, upright: Preview, the View button (Plan, Iso, Walk), zoom **+** **−**, the compass with its turn arrows, Fit, and Collapse, which folds the menu into a slim tag. The same controls as the desktop's [view controls](#view-controls-bottom-centre) and Preview.                      |
| Undo and redo  | Under the viewport menu, with the save status under them.                                                                                                                                                                                                                                          |
| Modes          | A row of buttons riding just above the toolbox sheet, on the left.                                                                                                                                                                                                                                 |
| FPS and coords | A small pill just above the toolbox sheet, on the right.                                                                                                                                                                                                                                           |
| Toolbox        | A bottom sheet over the viewport. It can collapse: tap or drag its top line. Open, in Items: the item drawer (search, the tabs and Sort, then the cards). In Paths, Cliffs and Water: the paint tools at its top, then the palette (Paths), then the options of the tool in hand (size, cut type). |

- A tap uses a control. A long press on a control (500 ms) shows its name.
- A long press on the map, with the Pointer or the Camera, opens the actions menu.
- Portrait and landscape use the same parts. Held sideways, the screen is too short for the
  viewport menu and Undo, Redo and the save status in one column: they stand left of the menu,
  and a menu taller than the room above the sheet scrolls inside its card.
- The page is exactly the screen and never scrolls, with the sheet open or closed.

| Upright (390 × 844), sheet open               | Upright, sheet closed                                     |
| --------------------------------------------- | --------------------------------------------------------- |
| ![The planner on a phone](img/phone-open.png) | ![The sheet closed to its top line](img/phone-closed.png) |

Sideways (844 × 390), sheet open, then closed:

![The planner on a phone held sideways](img/phone-sideways-open.png)

![Sideways, the sheet closed to its top line](img/phone-sideways-closed.png)

## Top bar

One bar along the top, 56 px high. Left to right:

| Control        | Looks like                                                                                                  | Does                                                                                                                                                                                                |
| -------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Menu           | Round button. Logged out: dark, with three dots. Logged in: lagoon blue with a dark ring and a person icon. | Opens the main menu ([Menu, game picker, settings, guide](#menu-game-picker-settings-guide)). Its name reads "Menu, not logged in" or "Menu, logged in as" and the username.                        |
| Game picker    | Dark pill with the game's title in its title font, ▾                                                        | Lists games, each title in its own font. Games not ready yet show "Soon". Picking one saves the map and opens that game's planner.                                                                  |
| The map's name | Plain text                                                                                                  | Shows which map is open. It is not a button.                                                                                                                                                        |
| Save status    | A cream pill                                                                                                | [Save status and sharing](#save-status-and-sharing)                                                                                                                                                 |
| Modes          | A group of tabs in the middle of the bar                                                                    | [Modes](#modes)                                                                                                                                                                                     |
| Undo, Redo     | Two round buttons                                                                                           | [Undo and redo](#undo-and-redo)                                                                                                                                                                     |
| Problems chip  | An alert disc and a count; hidden when there are no messages                                                | [Problems](#problems)                                                                                                                                                                               |
| **Preview**    | A round button with an eye                                                                                  | Hides every control. The map fills the screen. Only a closed-eye button stays, top right. Click it (or `Esc`) to come back. The Camera is in hand: the view moves, nothing can be changed. Key `P`. |
| **Share**      | A dark pill with the share icon and the word "Share", at the right end                                      | Opens the Share dialog ([sharing](../server/sharing.md#share-a-map-step-by-step)). The Menu's share pill and Share tile stay.                                                                       |

On someone else's map the bar changes ([view only](#someone-elses-map-view-only)).

### Modes

Each game sets its own modes, per map, in its `ui` package
([what each game gives Glade](../architecture.md#what-each-game-gives-glade)). The modes always sit
in the middle of the top bar and work the same way. These are Petit Planet's island modes:

| Mode       | Grid used                            | Scope (what tools touch)                     | Other things                                                  |
| ---------- | ------------------------------------ | -------------------------------------------- | ------------------------------------------------------------- |
| **Items**  | Base: half-tile snapping, tile lines | Houses, furniture, plants, bridges, inclines | —                                                             |
| **Paths**  | Base: tiles                          | Paths only                                   | Items and plants turn see-through, so you can see under them. |
| **Cliffs** | Terrain: blocks                      | Land (heights) and what stands on it         | —                                                             |
| **Water**  | Terrain: blocks                      | Water and what stands on it                  | —                                                             |

Keys: `1` Items, `2` Paths, `3` Cliffs, `4` Water.

The modes are tabs in one group: each tab shows the mode's icon and its name, always. The selected
tab is filled with the theme's selected colour (Petit Planet: sun yellow). On phones the mode
buttons ride in a row just above the toolbox sheet, on the left, and only the selected one shows
its name.

The word **mode** means Items, Paths, Cliffs or Water (a home: Floor, Walls, Ceiling, Decor), and
nothing else.

**Home modes (after 1.0).** A home has its own modes. Same keys, same places.

| Mode        | Key | Grid used                       | Scope (what tools touch)                                                             |
| ----------- | --- | ------------------------------- | ------------------------------------------------------------------------------------ |
| **Floor**   | `1` | Half tiles on the floor         | Floor items, and things on their tables                                              |
| **Walls**   | `2` | Half cells across and up a wall | Wall items. The camera turns to face the wall you work on.                           |
| **Ceiling** | `3` | Half tiles on the ceiling       | Ceiling items. The view is from below.                                               |
| **Decor**   | `4` | Rooms                           | Wallpaper and flooring for each room. A panel shows swatches, like the path palette. |

### Undo and redo

- Desktop: in the top bar, right of the modes.
- Phone: on the right, under the viewport menu. The save status sits under them. A tap uses them.
- Each is named after the step it would take back or bring again, and its tooltip says so, with
  its key: "Undo: place 1 item" `Ctrl+Z`, "Redo: place 1 item" `Ctrl+Y`. On a Mac the keys read
  `⌘Z` and `⇧⌘Z`.
- Disabled (greyed) when there is nothing to undo or redo: "Nothing to undo", "Nothing to redo".
  A new change empties Redo. After the editor worker was replaced both are greyed: its history
  is gone, the map is not.
- Undo and Redo switch back to the mode the step was made in.
- Keys: `Ctrl + Z` undoes, `Ctrl + Y` or `Ctrl + Shift + Z` redo (`⌘` on a Mac); never while typing
  in a field (the field's own undo) and not in Preview. A screen reader hears "Undid: place 1 item".

On a phone, one chair undone, so both are lit:

![Undo and Redo on a phone](img/undo-phone.png)

## Tool rail

One upright rail at the left edge, under the top bar, 56 px wide. Every tool of the planner is on
it, as a round 44 px button with an icon; the tool's name shows as a tooltip. Top to bottom:

| Button      | In which modes       | Key                            |
| ----------- | -------------------- | ------------------------------ |
| **Pointer** | All                  | `V`                            |
| **Select**  | All                  | `L` `M` `O` `Y`, one per shape |
| A thin line | Paths, Cliffs, Water | —                              |
| **Brush**   | Paths, Cliffs, Water | `B`                            |
| **Eraser**  | Paths, Cliffs, Water | `X`                            |
| **Fill**    | Paths, Water         | `G`                            |
| **Cut**     | Paths, Cliffs, Water | `C`                            |

- In Items the rail holds the Pointer and Select only: items are placed from the
  [item drawer](#items-mode-the-item-drawer).
- **Select** is one button. It takes the select shape used last (on a new map: Rectangle). The
  shapes are in the [options bar](#select). `L`, `M`, `O` and `Y` still take a shape directly.
- The rail has no Camera button on the desktop (Q-64): a drag on empty ground with the
  Pointer slides the map, and holding `Space` gives the Camera from any tool.
- What each paint tool does: [Paths mode](#paths-mode), [Cliffs and Water modes](#cliffs-and-water-modes).

### Tools

| Control        | Does                                                                                                                                                                                                                                                  | Key     |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| **Pointer**    | A click selects what the pointer touches; what that is depends on the mode. A double-click selects everything connected. A drag moves what is selected; any other drag slides the map ([the Pointer](behaviour.md#the-pointer)).                      | `V`     |
| **Camera**     | Left-drag slides the map: the ground under the pointer follows the pointer, in every view. No button on the desktop (Q-64); the phone's top bar has one.                                                                                              | `H`     |
| Right-click    | With any tool. On the selection: opens its actions menu. On a thing outside the selection: selects that thing, then opens its menu. On empty ground: a menu with Paste. While something is under way (a drag, a stroke, a carried thing): cancels it. | —       |
| Right-drag     | In Iso and Walk, turns and tilts the view, with any tool. A right press that moves less than 4 px is a right-click.                                                                                                                                   | —       |
| Hold **Space** | The Camera while held, from any tool. Let go to go back.                                                                                                                                                                                              | `Space` |

**One tool at a time.** The Pointer, the Camera, Select, the paint tools (Brush, Eraser, Fill, Cut)
and Place (a clicked item card) share one place: the tool in hand.
Taking one puts the last one down. What a second click on a tool does, what a mode change does and
what `Esc` does are in [the tool in hand](behaviour.md#the-tool-in-hand). In short: a mode change
never arms a tool, and `Esc` always ends at the Pointer with nothing selected.

**The tool in hand is highlighted where it lives:** on the tool rail, or, for a card, in the item
drawer. With a card in hand, or the Camera, no button on the rail is highlighted.

| Where       | Idle                                        | In hand                                                 |
| ----------- | ------------------------------------------- | ------------------------------------------------------- |
| Tool rail   | A round 44 px button with the icon, no fill | The same button filled with the theme's selected colour |
| Item drawer | A card on a cream tile                      | The same card on a tile in the selected colour          |

Petit Planet's selected colour is sun yellow. Example: with the Pointer in hand, click **Brush** on
the rail: the Brush button turns yellow and the Pointer's button loses its fill. Click Brush
again: the Pointer has the fill back. The button's tooltip says so: "Brush: click again to go back
to the pointer".

**Cursors** show what a press will do. The hand always means "the view moves"; four arrows always
mean "this thing moves" ([the full table](behaviour.md#the-tool-in-hand)). The Pointer, the Camera
and the select tools use the browser's own cursors; Glade draws the small **+** or **−** beside the
select cursor. Browsers have no cursors for the paint tools, so those are drawn, in the game's `ui`
package: 32 × 32 px, the hot spot at the tool's tip, a light outline so they show on dark and light
ground, and `crosshair` as the fallback (`cursor: url(brush.svg) 3 29, crosshair`).

## Options bar

One bar right of the tool rail, at the rail's top. It starts with the name of the tool in hand, in
the title font, and then shows what that tool needs and nothing else. The bar is as wide as what
it holds. It changes the moment another tool is taken.

| Tool in hand   | The bar shows, left to right                                                                                     |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| Pointer        | "Pointer" · **Clear Selection** · **Ruler**                                                                      |
| Select         | "Select" · **Shape** (Freehand, Rectangle, Circle, Magic) · Set, Add, Subtract · **Clear Selection** · **Ruler** |
| Brush          | "Brush" · **Shape** (Freehand, Line, Rectangle, Circle) · **Trim** (None, Clip, Round) · **Size**                |
| Eraser         | "Eraser" · **Shape** (Freehand, Line, Rectangle, Circle) · **Size**                                              |
| Fill           | "Fill"                                                                                                           |
| Cut            | "Cut" · **Cut type** (Round, Clip)                                                                               |
| Place (a card) | "Place" and the item's name (not drawn in the design)                                                            |
| Camera         | "Camera" (`H`, or `Space` held; not drawn in the design)                                                         |

The groups are split by short upright lines. **Shape** and **Trim** have their word before their
buttons; the buttons are round icon buttons with their names as tooltips.

Example: in Paths, press `B`. The bar reads "Brush", then Shape, Trim and Size. Press `C`: the bar
reads "Cut", then Round and Clip, and Shape, Trim and Size are gone.

### Select

| Control                    | Does                                                                                                                           | Key              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Shape: **Freehand**        | Draw any shape, or click point after point and close it on the first point. Selects what is inside. (Earlier name: Lasso.)     | `L`              |
| Shape: **Rectangle**       | Drag a box, or click one corner and then the opposite one.                                                                     | `M`              |
| Shape: **Circle**          | Drag a circle from its centre, or click the centre and then the edge.                                                          | `O`              |
| Shape: **Magic**           | Click to select everything connected (flood). The same as a double-click with the Pointer.                                     | `Y`              |
| **Set**                    | New selection replaces the old one.                                                                                            | —                |
| **Add**                    | New selection joins the old one.                                                                                               | hold `Shift`     |
| **Subtract**               | New selection is removed from the old one.                                                                                     | hold `Alt` / `⌥` |
| **Clear Selection** (pill) | Clears the selection.                                                                                                          | `Esc`            |
| **Ruler** (tick box)       | Shows measure bars on the selection: width above it, height on its left. Tiles in Items and Paths, blocks in Cliffs and Water. | `U`              |

- Set, Add and Subtract show with Select in hand. With the Pointer, `Shift` and `Alt` do the same
  for one click.
- **Clear Selection** and **Ruler** show with the Pointer and with Select.

The bar has no Paste button and no Select all. **Paste** is in the
[actions menu](#selection-bar-and-actions-menu), which a right click, a long press and **•••** on
the selection bar all open (`Ctrl + V`). There is no Select all: a Rectangle dragged over the map
selects as much as is wanted.

What each tool selects depends on the mode ([Selecting](behaviour.md#selecting)).

Built so far: in Items, a drag with Rectangle, Circle or Freehand draws the shape with a dashed edge
in the selected blue (`#2F7DF6`) over a pale line, and a faint blue fill, in the Plan and in 3D,
and letting go selects what it touches; Set, Add and Subtract, and `Shift` and `Alt`, combine it
with the selection ([Selecting](behaviour.md#selecting), Built so far). Magic does nothing yet.

### Brush and Eraser

| Part      | Looks like                                                                           | Does                                                                                                    |
| --------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| **Shape** | Four round buttons: Freehand, Line, Rectangle, Circle. One is selected.              | Says what a drag paints or erases: the stroke itself, a straight line, a filled box or a filled circle. |
| **Trim**  | Brush only. Three round buttons, each with a corner drawn on it: None, Clip, Round   | Says what happens to the outer corners of what was just painted: left square, clipped or rounded.       |
| **Size**  | The word "Size", a slider from 1 to 5 and its number. Keys: `[` smaller, `]` bigger. | The width of the stroke, for Freehand and Line.                                                         |

While a shape is dragged, the map shows it with a dashed edge in the colour of what is painted,
and a small dark chip under it names its size and its trim: "6 × 4 tiles · Round" in Paths,
"3 × 2 blocks" in Cliffs and Water. Letting go paints it.

The same Shape row serves Select, Brush and Eraser, so a person learns it once. Brush and Eraser
share one shape, as they share one size; Select keeps its own (it has no Line, and they have no
Magic). The rules are in [paint tools](behaviour.md#paint-tools).

### Cut

**Cut type**: two small pills, each with a corner drawn on it: **Round** and **Clip**. One is
selected.

## Panels

A column on the right, under the top bar, 348 px wide. Each panel is its own card.

| Panel           | Shows in   | Its heading line                                   | Open at the start          |
| --------------- | ---------- | -------------------------------------------------- | -------------------------- |
| **Items**       | Items      | "Items", then the item count ("19 items")          | Yes                        |
| **Paths**       | Paths      | "Paths", then the name of the picked path type     | Yes                        |
| **Layers**      | Every mode | "Layers", then "5 of 6 visible"                    | In Paths, Cliffs and Water |
| **Environment** | Every mode | "Environment", then the time ("Day", "Day · Snow") | In Cliffs and Water        |

- A click on a heading line folds the panel to that line, or opens it again. A small arrow at the
  line's right end shows which. Folded, a panel still says the most important thing in its line.
- Once a person has folded or opened a panel, it stays that way in every mode.
- The Items panel takes the height that is left. When the window is too short for the open
  panels, the column scrolls.
- Cliffs and Water have no first panel: their tools need no palette.
- The panels can't be dragged, undocked or resized.
- Each heading is a real heading for screen readers (`h2`) with a button that says whether the
  panel is open.

### Items mode: the item drawer

The Items panel holds the drawer. First row: search and the category tabs. Second row, at the
right: Sort and Filter. Under them: the **New Item** tile, then the item cards, three to a row.
The item count is in the panel's heading line. On a phone the drawer is in the toolbox sheet: one
row with search, the tabs and Sort; the count is on the sheet's top line, and the tiles are a
little smaller (76 px, not 96).

Built so far: search, the tabs, Sort, the count, and the cards with their pictures, names and
footprints. **New Item** shows greyed until the builder exists. Filter, the card's `•••`, Search
Similar come later. Petit Planet's drawer offers its base catalog's 20 items
(`@glade/petit-planet-catalog`); Storybook's **Petit Planet → Base catalog** shows them, and
**Petit Planet → Item drawer** shows the drawer with the sample island catalog's 80 made-up items.

On a phone:

![The item drawer on a phone](img/item-drawer-phone.png)

| Part           | Detail                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Search         | A round button; click (or `/`) and it grows into a field that takes the whole row, with the placeholder "Search by name, kind or ID"; the tabs hide until the field closes. Matches name, kind, id, category and tags, ignoring tabs. Each word typed must match the start of a word, or a word with one typo (two in words of 8 letters or more; none under 4). When something matches exactly, near misses are left out. `Esc` clears the field, then closes it. |
| Tabs           | **All**, then the game's own categories, one level (Petit Planet: Basic Furniture, Functional, Interior Fixtures, Decorations, Greenery, Outdoor, Facilities, Plants, Other). The row scrolls sideways, by a mouse wheel too, and fades at an edge while more tabs lie past it: at the right until the last tab shows, at the left once scrolled. When the tabs all fit, the wheel over them does nothing.                                                         |
| Sort           | A menu that opens downward: Name A–Z, Newest first, Biggest first, Pack.                                                                                                                                                                                                                                                                                                                                                                                           |
| Filter         | A 288 px panel that opens downward, with no dimmed backdrop: a **Water decor** switch, chip groups for **Trait**, **Material** and **Pack** (from the game's `ui` package), and a pinned footer with **Clear all** and **Show N items**. Changes are drafts until **Show N items**. With filters on, the button turns sun yellow and shows how many.                                                                                                               |
| Item count     | In the panel's heading line: "19 items", or "3 items match" when filtered.                                                                                                                                                                                                                                                                                                                                                                                         |
| **New Item**   | The first tile. Opens a blank builder.                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Cards          | A picture drawn from the item's model, as the Iso view sees it, and its name. Items that can go on water have a small sky-blue badge with three wavy lines in the top-left corner. Footprint shown on hover ("1 × 2 tiles"). Three cards to a row; the list scrolls down.                                                                                                                                                                                          |
| Drag a card    | With a mouse: drag it into the viewport. A see-through copy follows the pointer and snaps to the grid. It turns red if it can't go there. `R` and `Shift + R` rotate while dragging. Letting go places it and selects it; the Pointer is in hand. Letting go on a red spot places nothing: the card stays in hand.                                                                                                                                                 |
| Click a card   | Puts the card in hand (**Place**): it is highlighted in the drawer. A see-through copy follows the pointer. Each click on the map places one. `Esc`, a right click, or a click on the card again stops ([placing](behaviour.md#placing-pasting-and-move)).                                                                                                                                                                                                         |
| On touch       | Tap a card: a see-through item appears in the middle of the view. Tap where it should go, or drag it there. **✓** on its bar places it, **✕** cancels. A drag on the drawer scrolls it.                                                                                                                                                                                                                                                                            |
| Card `•••`     | Shows on the card under the pointer, on the card that has the keyboard, and on the card in hand. **Create New** (open in builder as a copy) · **Search Similar**.                                                                                                                                                                                                                                                                                                  |
| Keyboard       | `/` puts the keyboard in the search field. `↓` from the field moves to the first item card; the arrows move between cards (**New Item** is left of the first card). `Enter` takes the card in hand and moves the keyboard to the map, where the keyboard cursor carries the item. `Shift + F10` opens the card's `•••` menu.                                                                                                                                       |
| Search Similar | Puts the item's kind or category into the bar as a chip, like `kind: fence`, and searches. A kind chip also finds sub-kinds: `kind: plant` finds trees, shrubs and flowers.                                                                                                                                                                                                                                                                                        |
| What shows     | Only items the open map type takes. The island hides wall and ceiling items, wallpaper and flooring. Glade asks the profile (`excludedBy`), so no item needs an "indoor" or "outdoor" tag.                                                                                                                                                                                                                                                                         |

There is no tag filter: tags are free words, so search covers them.

### Paths mode

The Paths panel holds the palette: each path type as a swatch with its pattern (cobble or plain)
and its name, four to a row. One swatch is selected. The paint tools are on the
[tool rail](#tool-rail).

Built so far: the palette. Each swatch is a 64 px tile that reads as the surface itself (cobble:
rounded stones in a light grout, two to a tile; plain: the colour with a soft mottle), with the
name on one line under it, cut with "…" (the whole name on hover). The first swatch is picked until
another is: a click picks one, and so do the arrow keys once the palette has the keyboard (`Tab`).
The picked one sits on the selected colour, and its name is in the heading line, folded too. Each
mode keeps its pick through a visit to another mode. Petit Planet's palette shows its base
catalog's 8 path types (`@glade/petit-planet-catalog`).

Built so far of the paint tools: Brush and Eraser on the rail, after a thin line under Select. `B`
takes Brush and `X` Eraser, in Paths only; a second click on the tool in hand, or leaving Paths,
gives the Pointer back. The options bar reads "Brush" or "Eraser", then Size, a slider from 1 to 5
on an inset pill with its number, which both share and `[` and `]` change; the size starts at 2, as
the Studio canvas draws it, and Paths keeps its size through a visit to another mode. The hint
reads "Paint paths" or "Erase paths". Over the map they outline the tiles a press would change, and
a drag or a click paints the picked type or erases paths, one undo step
([Paint tools](behaviour.md#paint-tools)); the cursor is a crosshair. They have no drawn cursors
yet; Shape, Trim, Fill, Cut and the phone's sheet come later. A game says which paint tools a mode
has, what they paint in the hint's words, and which Layers row shows it, in its mode list (`paint`
on `ModeDef`): while that row is hidden they paint nothing, and the chip says "Paths are hidden".

| Open                                             | Folded                                                            |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| ![Paths mode at 1440 × 900](img/paths-light.png) | ![The Paths panel folded to its line](img/paths-folded-light.png) |
| ![Paths mode in dark](img/paths-dark.png)        | ![Folded, in dark](img/paths-folded-dark.png)                     |

At 1440 × 900, in Paths with Brush in hand, light and dark:

| Light                                                                | Dark                                                |
| -------------------------------------------------------------------- | --------------------------------------------------- |
| ![Paths with Brush in hand at 1440 × 900](img/paths-brush-light.png) | ![Brush in hand, in dark](img/paths-brush-dark.png) |

| Tool       | Does                                                                                                                                                                                                                                                                                     | Key |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| **Brush**  | Paint the chosen path.                                                                                                                                                                                                                                                                   | `B` |
| **Eraser** | Remove paths.                                                                                                                                                                                                                                                                            | `X` |
| **Fill**   | Pick a path type in the palette, then click. On path tiles: the connected tiles of that type change to the chosen type. On empty ground: the connected flat area where paths can go is filled. Inside a selection: the selection is filled. The area shows before the click.             | `G` |
| **Cut**    | Choose **Round** or **Clip**, then click an exposed corner of a piece at least 2 tiles long (a game rule). Allowed corners show small dots on hover; on touch the dots show all the time while the tool is in hand. Clicking a corner that already has that shape makes it square again. | `C` |

- Hold `Alt` to flip Brush and Eraser for one stroke, `Shift` to keep the stroke straight ([paint tools](behaviour.md#paint-tools)).

### Cliffs and Water modes

No drawer and no palette. The tool rail holds **Brush**, **Eraser**, **Fill** (Water only) and
**Cut**. Before a press, where a pointer
can hover, each tool outlines the blocks it would change. Blocks a stroke can't change get red
stripes and a message in the problems chip
([one-layer tools](behaviour.md#one-layer-tools-brush-and-eraser)).

| Mode   | Tool   | Does                                                                                                                                                                   | Key |
| ------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| Cliffs | Brush  | Adds one layer of land at the stroke's level: only blocks at the level where you pressed go up. Other levels are borders.                                              | `B` |
| Cliffs | Eraser | Takes one layer of land off at the stroke's level, the same way.                                                                                                       | `X` |
| Cliffs | Cut    | Choose Round or Clip, then click an exposed cliff corner (half a block).                                                                                               | `C` |
| Water  | Brush  | Adds water on dry blocks at the stroke's level.                                                                                                                        | `B` |
| Water  | Eraser | Removes water at the stroke's level.                                                                                                                                   | `X` |
| Water  | Fill   | Click a dry block: water fills the connected dry blocks at that level. One click fills a dug hole. Inside a selection: fills the selection's dry blocks at that level. | `G` |
| Water  | Cut    | The same as in Cliffs, for water corners.                                                                                                                              | `C` |

Brush and Eraser have a size from 1 to 5, as in Paths, shared with Paths' (`[` and `]` change it).
On the rail they sit under a thin line below Select, as in Paths. The hint reads "Raise land" or
"Lower land", and before a press a label by the pointer names the change ("Level 2 → 3"). Hold
`Alt` to flip Brush and Eraser for one stroke (not yet built). Cliffs has no Fill. To move a whole selection up or down, use
**Raise / Lower** in the [actions menu](#selection-bar-and-actions-menu).

### Layers

| Row             | Shows / hides                                           | Profile layer toggle |
| --------------- | ------------------------------------------------------- | -------------------- |
| Buildings       | Items of kind `building` and kinds under it             | `buildings`          |
| Furniture       | All other items, bridges, inclines (and what's on them) | `items`              |
| Plants          | Trees, bushes, flowers, crops                           | `plants`             |
| Paths           | Paths                                                   | `paths`              |
| Grid            | Cell lines for the current mode's grid                  | host grid lines      |
| Area            | Area lines and names (16 × 16 tiles)                    | host area grid       |
| Always on: Area | Tick box                                                | —                    |
| Always on: Grid | Tick box                                                | —                    |

Each row has an eye button. Clicking the row name also toggles it.

Buildings hides the houses only; Furniture hides every other item. The sample island, all shown,
Buildings hidden, then Furniture hidden:

| All shown                                   | Buildings hidden                                                 | Furniture hidden                                                    |
| ------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------- |
| ![Plan, all shown](img/layers-plan-all.png) | ![Plan, the houses hidden](img/layers-plan-buildings-hidden.png) | ![Plan, the furniture hidden](img/layers-plan-furniture-hidden.png) |
| ![Iso, all shown](img/layers-iso-all.jpg)   | ![Iso, the houses hidden](img/layers-iso-buildings-hidden.jpg)   | ![Iso, the furniture hidden](img/layers-iso-furniture-hidden.jpg)   |

**Hiding only hides.** A hidden layer is still on the map and still counts for every rule.
Example: with Furniture hidden, you still can't place a chair where a hidden table stands, and the
problems chip says why. But a hidden thing can't be selected, and a paint tool does nothing on a
hidden layer: nobody changes what they can't see. Things that stand on land still come along when
the land moves ([the Pointer](behaviour.md#the-pointer)).

**How "Always on" works**

| Always on: Grid | Grid row                             | What you see                                                                                                                           |
| --------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| ✅ Ticked       | Enabled. Its eye works.              | Eye open: grid everywhere. Eye closed: no grid.                                                                                        |
| ⬜ Not ticked   | Disabled (greyed). Tooltip says why. | **Grid spotlight**: the grid shows only under the hovered, selected or dragged thing, about 3 tiles around it, fading out at the edge. |

| Always on: Area | Area row                | What you see                                                                                                                                                    |
| --------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ✅ Ticked       | Enabled. Its eye works. | Eye open: every area's line, thin and faint, and the areas named once along the map's edges. The **active area** as when unticked, over them. Eye closed: none. |
| ⬜ Not ticked   | Disabled (greyed).      | Only the **active area** shows: the area under the cursor or the selection.                                                                                     |

**How areas are shown**

- An area is 16 × 16 tiles, named by its row's letter and its column's number: **Area C3** is in
  row C, column 3. The coordinates name it the same way ("Tile 34.5, 40 · Area C3").
- **Every area** (Always on: Area ticked): each area's sides are one thin line in the grid's own
  ink, faint, so the map stays calm. Each row and each column is named once, on the sea just
  outside the island: the rows' letters (A, B, C…) down its left side, the columns' numbers (1,
  2, 3…) along its near side, the bottom in the Plan, the side nearest you in Iso. Each name
  stands by the middle of its row or column. They are white on the deep sea round the island: in
  Iso by day, at dusk and at night, and in the Plan. At dawn the sea is a light green teal, and
  they are a soft dark slate.
- The names lie on the ground. In Iso they take the view's lens, so the far ones are smaller,
  and turn with the view so they read upright. They are about as big on screen at every zoom,
  never bigger than a share of their row, so no two names ever cover each other, and none covers
  the island.
- **The active area**: the area under the pointer. Its line is a stronger dashed line just inside
  its edge, with a faint fill, and its full name shows in one pill at its top left corner.
- **Close in**: from about 6 areas across the view the faint lines and the names fade, and at 4
  they are gone, so close up only the grid and the land show. The active area still shows.
- **Fit** frames the island and its names while they show, in both views, in the part of the
  map that no bar or panel covers: on a desktop left of the panels, under the top bar and the
  options bar, right of the tool rail and over the view bar and the hint; on a phone left of the
  viewport menu and over the mode row and the sheet. So every name can be read. With the names
  hidden, Fit takes the whole map. Ticking or unticking while at Fit fits again.

| Always on: Area               | Plan                                                            | Iso                                                           |
| ----------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------- |
| Ticked, at Fit                | ![Plan, every area](img/areas-plan.png)                         | ![Iso, every area](img/areas-iso.jpg)                         |
| Not ticked, pointer on a hill | ![Plan, the area under the pointer](img/areas-plan-pointer.png) | ![Iso, the area under the pointer](img/areas-iso-pointer.jpg) |
| Ticked, zoomed in             | ![Plan, close in](img/areas-plan-close.png)                     | ![Iso, close in](img/areas-iso-close.jpg)                     |
| Ticked, at Fit, on a phone    | ![Plan on a phone](img/areas-plan-phone.png)                    | ![Iso on a phone](img/areas-iso-phone.jpg)                    |

### Environment

| Control                                                                                    | Does                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Time slider**                                                                            | Sets the time of day. Snaps to 4 key points (the hours come from the game's look, the names from its `ui` package): Dawn 7:00, Day 12:00, Dusk 16:30, Night 21:00. You can also stop between them; the look blends.                       |
| **Sky dome** (above the slider)                                                            | A small dome of sky. The sun travels along its arc as you slide and becomes a moon at night. Clouds by day turn into stars at night. A skyline silhouette stands in front of the sun. Sky colours come from the game's look at that hour. |
| **Snow** (tick box)                                                                        | Turns on winter (season `winter`).                                                                                                                                                                                                        |
| A map type with a fixed look (one preset, no seasons, like a home) hides this whole panel. |

**Slider details**

- Range: 7:00 to 21:00.
- Magnet zone: within 0.75 hours of a key point, it snaps there.
- Keyboard: `←` `→` move 15 minutes. `Page Up` / `Page Down` jump to the next key point. `Home` / `End` go to the ends.
- Screen readers hear: "Time of day, Dusk, 4:30 PM".

## Viewport

The viewport shows the map in one of its views: Plan (2D), Iso or Walk (3D). It fills the whole
window, under every control. On phones it fills the screen under the top bar.

| View | The island is drawn                                                                                                                                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plan | Flat, from straight above.                                                                                                                                          |
| Iso  | Flat, seen from above through a gentle lens, as a tabletop is: north up and square to the screen, 50° down. The far side is a little narrower; lines stay straight. |
| Walk | Curved, as the game's planet is: the ground falls away toward the horizon.                                                                                          |

Building happens on the flat island; the curve is for walking and looking (Q-61).

### View controls (bottom centre)

One bar at the bottom, centred on the part of the map that the panels leave free.

| Part               | Does                                                                                                                                                        | Key                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| View               | Three tabs: **Plan**, **Iso**, **Walk**. One is selected. Hidden when the map type has only one view.                                                       | `Z`                              |
| Zoom **−** / **+** | Zooms out or in one step (25 %), on the middle of the view. Between them: the zoom now, as a number ("100%").                                               | `-` / `+`                        |
| Compass            | Shows where north is. **◀** and **▶** turn the view one step (45°) in Iso and Walk; they are greyed in the Plan. A click on the needle puts north up again. | `Q` / `E` (turn while held), `N` |
| Fit                | Shows the whole map in the current view. With a selection, fits the selection.                                                                              | `F`                              |

`Z` switches between Plan and the last 3D view used. The zoom buttons and the compass mean nobody
needs a pinch, a twist or a wheel. The bar can't be folded. Preview is in the [top bar](#top-bar).
The phone keeps its viewport menu on the right ([phone](#phone)).

`Tab` is never a planner key: `Tab` moves the keyboard between controls, on the map too
([Full key map](behaviour.md#full-key-map)).

### Hint, FPS and coordinates (bottom left)

**The hint**: one line of quiet text in a dark pill that says what the tool in hand does. No pill
when no line is given. It stands just over the FPS pill, 8 px above it, as the Studio canvas draws
it. A hint too long for the room left of the view bar wraps onto a second line before it reaches
the bar. In a window too narrow for a short hint or for the FPS pill left of the bar (a small
laptop), the hint and the pills rise together to stand 8 px above the view bar.

| 1440 × 900                                                       | 1280 × 800: the hint wraps                             | 900 × 600: the column rises                                           |
| ---------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------- |
| ![A long hint just over the FPS pill at 1440](img/hint-1440.png) | ![A long hint on two lines at 1280](img/hint-1280.png) | ![The hint and the pills above the view bar at 900](img/hint-900.png) |

| Tool in hand | Hint in Paths                                                                 | In Cliffs            | In Water                                 |
| ------------ | ----------------------------------------------------------------------------- | -------------------- | ---------------------------------------- |
| Pointer      | "Click to select. Drag a selected thing to move it"                           | The same             | The same                                 |
| Brush        | "Paint paths"                                                                 | "Paint cliff blocks" | "Paint water"                            |
| Eraser       | "Erase paths"                                                                 | "Erase cliff blocks" | "Erase water"                            |
| Fill         | "Pick a pattern, then click a selection or connected path tiles to fill them" | —                    | "Click dry ground to fill it with water" |
| Cut          | "Click an exposed corner to cut it"                                           | The same             | The same                                 |

- With Brush or Eraser, the shape ends the line: "Paint paths in a straight line", "as a box",
  "as a circle". Freehand adds nothing.
- With Select, the hint follows the shape: "Draw around things to select them" · "Drag a box to
  select what is inside" · "Drag a circle to select what is inside" · "Click to select everything
  connected".
- On a view-only map, with the Pointer: "Click a thing to see its name and size".
- The phone shows no hint.

**FPS and coordinates**: a small dark pill under the hint. Example: `60 FPS · X 12 · Y 8`

| Mode          | Coordinates shown                        |
| ------------- | ---------------------------------------- |
| Items         | The tile, in half steps: `X 34.5 · Y 40` |
| Paths         | The tile: `X 34 · Y 40`                  |
| Cliffs, Water | The block: `X 17 · Y 20`                 |
| Off the map   | `No cell`                                |

The coordinates follow the pointer, or the keyboard cursor when it is on. The pill shows numbers
only: a thing's name shows as its tooltip. FPS and coordinates can each be hidden in Settings. On
phones the pill sits just above the toolbox sheet, on the right.

### Highlights

| State                                                               | Look                                                | Not colour alone                |
| ------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------- |
| Hover                                                               | Yellow outline (`#F2B705`)                          | Outline gets thicker            |
| Selected                                                            | Blue outline and soft glow (`#2F7DF6`)              | Dashed edge for area selections |
| Invalid (while moving)                                              | Red outline (`#E03131`) + ⚠ yellow alert icon above | Icon + diagonal stripes         |
| Cells causing a violation                                           | Flash red 3 times                                   | Flashing outline                |
| Temporary terrain ([Shaping terrain](behaviour.md#shaping-terrain)) | See-through purple with stripes                     | Stripes                         |
| Just changed                                                        | Short soft flash                                    | —                               |

Settings has 2 extra colour sets for colour blindness (deuteranopia, tritanopia).

Hover and Selected go round what shows of the thing: its footprint in the Plan, its shape on
screen in 3D (round a tree's crown and trunk). The hovered thing's name shows in the dark tooltip
pill just below and right of the pointer.

![The Plan: a bench and a chair selected in blue, the pointer on a maple, outlined in yellow and named](img/selecting-plan.png)

![Iso: the same bench and chair selected, the pointer on an oak, outlined round its crown and trunk](img/selecting-iso.jpg)

Every selection also gets the [selection bar](#selection-bar-and-actions-menu).

## Problems

Problems never cover the map. They gather in a small **problems chip** in the top bar, right of
Undo and Redo. The tray drops down under the chip, over the options bar and the panels.

| Part           | Detail                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chip           | An alert disc and the count of messages. Hidden when there are none.                                                                                                                                                                                                                                                                                                                                                    |
| A new message  | Shows on the chip: the chip widens to show its title, and the count turns into a dark pill. It closes by itself after 4 seconds and the chip shrinks back; the message then waits in the tray. While the pointer or the keyboard is on the chip, the 4 seconds pause; once they leave, what was left runs on, at least 1.5 s. Nothing counts down (Q-37). While the tray is open, a new message shows in the tray only. |
| Tray           | Click the chip: a tray drops down under it, headed "Problems", listing each message, the newest first. **Dismiss all** and a close `X` at the top. The chip is sun yellow while the tray is open. The tray never closes by itself.                                                                                                                                                                                      |
| A message      | An alert disc and the title, then two icon buttons: **Details** (opens the plain explanation and a fix tip under the title) and **Dismiss**. **Report issue** comes with [bug reports](../logging/README.md#sending-a-bug-report).                                                                                                                                                                                      |
| Two kinds      | **Problems**: a rule the change broke (red alert disc). **Notes** (later): something that worked but needs saying, like "12 blocks skipped: under items" (blue info disc).                                                                                                                                                                                                                                              |
| Repeats        | The same rule again counts up on the same message ("×3") instead of adding another, and makes it the newest.                                                                                                                                                                                                                                                                                                            |
| How long       | A message waits in the tray until it is dismissed. At most 6 are kept: a seventh drops the oldest. (A problem kept on the map, which comes later, also goes when it is fixed.)                                                                                                                                                                                                                                          |
| View only      | On someone else's map the chip is hidden: nothing can be changed, so nothing can break a rule.                                                                                                                                                                                                                                                                                                                          |
| Screen readers | The chip's name reads the newest title while it shows, and the count: "New: Too steep. 2 messages. Show details". New messages are announced politely: "New: Items overlap, 2 times. 1 message."                                                                                                                                                                                                                        |
| Keyboard       | `F8` opens the tray and focuses the newest message. `Esc` closes it (before it puts down the card in hand).                                                                                                                                                                                                                                                                                                             |
| Phone          | The chip sits left of the viewport menu, at the top; the tray drops down under it, as wide as the map less its margins.                                                                                                                                                                                                                                                                                                 |

Message text comes from the game's `ruleText` table, in its `ui` package ([Petit Planet's](../profiles/petit-planet.md#friendly-rule-text)).
Each map type has its own table, and a contract test fails when a rule of its rulebook has no
title, explanation or fix tip.

A chair placed on a chair on the sample island (`Petit Planet/Problems` in Storybook): the chip
with the new message, and the tray with Details open.

| New message                                                       | The tray                                                               |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------- |
| ![The chip widened: Items overlap, 1](img/problems-chip-wide.png) | ![The tray: Items overlap ×3, with its details](img/problems-tray.png) |

| On a phone: new message                                          | On a phone: the tray                                |
| ---------------------------------------------------------------- | --------------------------------------------------- |
| ![The chip widened on a phone](img/problems-chip-wide-phone.png) | ![The tray on a phone](img/problems-tray-phone.png) |

## Save status and sharing

There is no share chip on the map. The save status is in the top bar; where the map stands
(Private or Public) shows in the [Menu](#menu). The **Share** button at the top bar's right end
opens the Share dialog.

| Part        | Where                                                      | Detail                                                                                                                                                                                |
| ----------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Save status | Top bar, after the map's name. Phone: under Undo and Redo. | A cream pill with an icon and one of three texts: "Saved", "Saving…" (a turning icon) or "Not saved" (in the alert colour). On the phone: "Saved", "Saving", "Retry".                 |
| Its detail  | On hover or focus, a line under the pill                   | "Saved just now" · "Saving your changes…" · "Couldn't save. Click to try again". Until accounts exist: "Saved on this device just now".                                               |
| Not saved   | —                                                          | A click on the pill tries again. The problems chip also gets the message "Couldn't save your changes".                                                                                |
| Yellow dot  | On the pill, top right                                     | The map is Public and has changes that are not shared yet. The detail reads "Saved just now · only you see changes until you update", and a click on the pill opens the Share dialog. |
| Share state | In the Menu, beside the map's name                         | A **Private** or **Public** pill ([Menu](#menu)). It opens the Share dialog ([sharing](../server/sharing.md#share-a-map-step-by-step)).                                               |

Built so far: the save status, saving on this device
([drafts and autosave](../server/sharing.md#drafts-and-autosave)). Its icon is a page with a tick
(Saved), a turning ring (Saving…) or a page with an alert (Not saved). "Saving…" shows from a change
until it is kept, about a second later. On a phone a tap shows the detail line. A save the browser
refused adds "Couldn't save your changes" to the problems chip, with the Details "This browser
can't keep changes on this device. A private window keeps nothing, and a full disk has no room.
Your changes stay while this page is open. Try again from the save status." The message goes once
a save works. Not yet: the yellow dot and Share.

| Saved, light                                                       | Saved, dark                                          |
| ------------------------------------------------------------------ | ---------------------------------------------------- |
| ![The save status after the map's name](img/save-status-light.png) | ![The save status in dark](img/save-status-dark.png) |

A browser that stores nothing: "Not saved" in the alert colour, and the problems chip's message.
The pill stays cream in dark, so "Not saved" keeps the colour that reads on cream
(`alert-on-float`), not the light alert colour that dark cards use.

| Not saved, light and dark                                                                                       |
| --------------------------------------------------------------------------------------------------------------- |
| ![Not saved, and "Couldn't save your changes" on the problems chip](img/save-status-not-saved.png)              |
| ![Not saved in dark, and "Couldn't save your changes" on the problems chip](img/save-status-not-saved-dark.png) |

### Someone else's map (view only)

Opening a shared link that isn't yours shows the map with its view controls only: the views,
selecting (to see names and sizes), the ruler, environment and layers. The tool rail keeps the
Pointer and Select, the options bar keeps their options, and the modes stay, because the mode sets
what a click selects. The paint tools, the Items and Paths panels, Undo, Redo, the save status, the
problems chip, the Share button and every editing control are gone. A drag always slides the map,
and the editing keys do nothing.

**In the top bar**, where the map's name and the save status are for an editor, left to right:

| Part        | Shows                                                                                                                                                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tag         | A cream pill: the map's name, and under it "View only". When author names exist (Q-28), the line reads "by" and the author's name, then "· View only". Your own shared version reads "Your shared version · View only".  |
| Main button | Sun yellow. **Make a copy** opens the Make a Copy dialog ([copies](../server/sharing.md#save-as-and-make-a-copy)); the copy goes in your Library as a draft. On your own shared version the button is **Open my draft**. |
| **⋯**       | Named "Version note and more". Opens a small menu, "About this map".                                                                                                                                                     |

**About this map** holds the heading "Version note", the version line ("Version 4 · updated 2 hours
ago"; on your own shared version "Version 4 · shared 2 hours ago"), the note the owner wrote for
this version, and whose note it is ("Your note" on your own). Under these, on someone else's map
only: **Report map** in the alert colour ([abuse reports](../server/admin.md#abuse-reports)).

**A selection on a view-only map** shows its outline and the ruler's sizes. The selection bar is
there too, but with no buttons: a pill with two lines, what the thing is and its size.

| Selected | First line        | Second line                         |
| -------- | ----------------- | ----------------------------------- |
| Item     | The item's name   | "2 × 1 tiles ·" and the pack's name |
| Cliff    | "Cliff · 6 tiles" | "Height 2 · 3 × 2"                  |
| Pond     | "Pond · 4 tiles"  | "Depth 1 · 2 × 2"                   |
| Path     | "Path · 9 tiles"  | The path type: "Stone path"         |

A view-only map has no actions menu.

## Selection bar and actions menu

Every selection, in every mode, gets the same small bar floating above it: a pill with round icon
buttons. When the top of the selection is outside the view, the bar stays inside the view, at its
top edge.

| Button           | Does                                                                               | Key                      |
| ---------------- | ---------------------------------------------------------------------------------- | ------------------------ |
| **Rotate left**  | Turns the selection 90° ([rotating](behaviour.md#rotate))                          | `Shift + R`              |
| **Rotate right** | Turns it the other way                                                             | `R`                      |
| **Delete**       | Deletes it ([what delete does per mode](behaviour.md#copy-paste-duplicate-delete)) | `Delete` / `Backspace`   |
| **More**         | Opens the actions menu. Tooltip: "More (right-click)"                              | `Shift + F10` / Menu key |
| ✓ / ✕            | On touch only, while placing, pasting or moving: put the thing down, or cancel.    | `Enter` / `Esc`          |

The bar has these buttons and no others: no level arrows. While a thing is carried on touch, the bar
shows only Rotate left, Rotate right, ✓ and ✕.

Built so far, in Items: Rotate left, Rotate right and Delete, and their keys. The bar is a pill in
the popups' colour with the soft float shadow, 12 px above the top of the selection as it shows on
screen and centred on it, in the Plan and in 3D; it follows the selection as the view moves. On a
desktop it keeps clear of the cards over the map: where the tool rail, the options bar or a panel
would cover it, it goes to the nearest spot beside or under them (under the options bar when the
selection's top is above the view there), so every button takes a click. The rotate buttons are cream; Delete is the dark round button with its bin in the danger colour
(`danger-on-strong`). The bar and its keys work with the Pointer or Select in hand, not with the
Camera or a card, and not in Preview; in 3D a selection wholly behind the camera has no bar. Its
name says what is selected: "Park Bench options", "3 items options". Rotate and Delete are one undo
step each ("rotate 2 items", "delete 1 item"); a turn the rules refuse changes nothing and the
problems chip says why. Delete takes along what stands on a deleted item (a vase on a stall); the
note that says how many comes later. Not yet: More and the actions menu, ✓ / ✕ on touch, and
selections in Paths, Cliffs and Water.

![The Plan: a bench selected in blue, the selection bar above it: Rotate left, Rotate right and the dark Delete](img/selection-bar-plan.png)

![Iso: the same bench selected, the bar above it where the 3D view shows it](img/selection-bar-iso.jpg)

![The bench's top above the view, under the options bar: the bar just under the options bar, all three buttons in reach](img/selection-bar-under-options.png)

A right click (with any tool) and a long press (with the Pointer or the Camera) also open the
actions menu. The menu opens beside the bar. Its top line is a title that says what is selected,
with a close `X`; the rows are under it, each with an icon.

| Selection    | Title               | Rows, top to bottom                                                   |
| ------------ | ------------------- | --------------------------------------------------------------------- |
| Item         | The item's name     | **Move** · **Create New** · **Search Similar** · **Copy** · **Paste** |
| Cliff        | "Cliff · 6 tiles"   | **Move** · **Raise / Lower** · Copy · Paste · **Select Ground Too**   |
| Pond (water) | "Pond · 4 tiles"    | **Move** · **Raise / Lower** · Copy · Paste                           |
| Path         | "Path · 9 tiles"    | **Move** · Copy · Paste                                               |
| Empty ground | "Selection · empty" | Paste                                                                 |

- A thin line splits the rows into groups: before Copy, and before Select Ground Too.
- **Create New** opens the builder with a copy of the item. **Search Similar** searches the item
  drawer for the item's kind. Both show when the selected items are all of one type.
- The menu has these rows and no others. Duplicate (`Ctrl + D`) and Cut (`Ctrl + X`) are keys
  only.
- **Move** picks the selection up without a drag
  ([placing, pasting and Move](behaviour.md#placing-pasting-and-move)).

**Raise / Lower** moves selected land or water up and down by whole levels. A click on the row
keeps the menu open, highlights the row and opens a tall narrow card beside the menu:

```
┌───────┐
│ Raise │
│   │   │
│   ●   │  the knob rests in the middle
│   │   │
│ Lower │
│  +2   │  the change so far
└───────┘
```

The card holds an upright slider from −3 to +3. Sliding the knob up raises the selection by that
many levels, sliding down lowers it, and the number under the slider shows the change ("+2", "−1",
"0"). Each level shows its terraces at once. Letting go keeps the change as one undo step, and the
knob springs back to the middle, so the next slide starts from the new height. By keyboard, with
the slider focused, `↑` and `↓` move one level; `Page Up` and `Page Down` do the same from the
map, without the menu. Blocks that can't move are skipped and striped
([Raise / Lower](behaviour.md#raise--lower-land)).

## Toolbox

The toolbox is the phone's bottom sheet. The desktop has none: its tools are on the
[tool rail](#tool-rail), their options in the [options bar](#options-bar), and the drawer and the
palette in the [panels](#panels).

Phone: a bottom sheet over the viewport. Its top line is the handle: the mode's name, then the
name of the tool in hand (in Items: the item count, "19 items", or "3 items match" while
searching), then an arrow. A tap or a drag on that line opens or closes the sheet: a drag up opens
it, a drag down closes it. Closed, only that line shows, and the map has the rest of the screen.
Open, it is as tall as what it holds: at least the toolbox's height (200 px to start), at most half
the screen. Example: closed, in Cliffs with the
Brush in hand, the line reads "Cliffs · Brush". The line is a heading with a button that says
whether the sheet is open, so a screen reader hears "Cliffs Brush, expanded".

In Items the sheet holds the [item drawer](#items-mode-the-item-drawer). In Paths, Cliffs and
Water it holds the paint tools, each a pill with its icon and its name, then the palette (Paths),
then the size or the cut type.

The sheet **changes with the mode**. Glade remembers the size, the path type, the cut type and (in Items mode) the drawer's tab and search for each mode, and never the tool ([the tool in hand](behaviour.md#the-tool-in-hand)). The desktop remembers the same.

## Phone top bar

The phone's top bar holds, in one row:

| Item        | Shows                                                                                                        | Hover / focus / tap                                                                                                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Menu        | The round Menu button, as in the panel's header                                                              | Opens the Menu.                                                                                                                                                                                                      |
| Game        | Game's small logo                                                                                            | Opens the game picker.                                                                                                                                                                                               |
| Tools       | One button: the Camera or the Pointer, the one in hand or the one last in hand. Changes while Space is held. | A click swaps: with the Pointer in hand it takes the Camera, with the Camera in hand the Pointer. With another tool in hand, it takes the tool it shows. No flyout. Tooltip: "Camera: click to swap, or hold Space". |
| Select tool | The last select tool used. Its name reads the tool and the way to combine: "Select: Rectangle select, set"   | Click takes the select tool it shows. The flyout, headed "Select", shows the 4 tools and the 3 ways to combine.                                                                                                      |
| Clear       | Deselect icon                                                                                                | Clears the selection.                                                                                                                                                                                                |
| Ruler       | Ruler icon, filled when on                                                                                   | Toggles the ruler.                                                                                                                                                                                                   |
| Time        | One of 4 icons: sunrise, sun, sunset, moon                                                                   | Flyout shows just the slider.                                                                                                                                                                                        |
| Snow        | Snowflake, filled when on                                                                                    | Toggles snow.                                                                                                                                                                                                        |
| Layers      | One icon per layer: a filled disc when visible, outlined when hidden                                         | Click toggles.                                                                                                                                                                                                       |
| Always on   | Area icon and grid icon, filled when on                                                                      | Click toggles.                                                                                                                                                                                                       |

Flyouts open at once on a tap or keyboard focus. `Esc` closes them.

- Height 64 px (51 screen pixels at the default interface size), as in the design.
- **Menu** and the game picker stay pinned on the left. The rest scrolls sideways, the tools button and the select button first, so they show without scrolling. A soft fade on the right edge shows there is more.
- The tools button shows the Camera or the Pointer, and a tap swaps them ("Camera: tap to swap").
- The select button shows the last select tool used; on a new map that is **Rectangle select**. A tap takes that tool and opens its flyout: the 4 select tools and the 3 ways to combine (Set, Add, Subtract). A tap on a tool in the flyout takes it and closes the flyout.
- A tap uses an icon, or opens its flyout when it has one (select, time). A long press shows its name.
- Flyouts drop down under the bar. A tap outside closes them.

## Menu, game picker, settings, guide

### Menu

The round Menu button opens a panel in three parts, split by thin lines.

| Part    | Holds                                                                                                                                                                                                                                                                                                                                       |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App row | Four buttons, each an icon with its name under it: **Home** (goes to `/`), **Settings**, **Guide**, **Report Issue** (the issue form, [bug reports](../logging/README.md#sending-a-bug-report); not the same as **Report map** on someone's shared map).                                                                                    |
| Account | Logged in, three rows: who you are (a round picture, your username and "View Profile" under it; a click opens Settings → Account, until there are profiles), **Library** with "Maps · Packs" at its right, and **Log Out**. Logged out: a dark **Log In** button, under it "Log in to save, share and keep your Library.", and **Library**. |
| Map     | The small label "Map", then the map's name with the share pill right of it, then three tiles.                                                                                                                                                                                                                                               |

**The Map part, on a map you can edit**

| Piece                    | Shows                                                                                                                                                                                                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Share pill               | **Private** (a lock) or **Public** (a globe), right of the map's name. A click opens the Share dialog. Tooltips: "Private: only you can see it. Click to share" · "Public: anyone with the link can view. Click to change" · "Public, but your newest changes aren't shared yet. Click to update". |
| "Changes not shared yet" | A line with a yellow dot, under the name, only while a Public map has changes that are not shared. A click opens the Share dialog. Tooltip: "Only you can see your newest changes. Open Share to update the shared map".                                                                           |
| Tiles                    | **New** (a fresh map; the current one is already saved), **Save As** (opens the Save As dialog: a named copy; changes save by themselves), **Share** ([sharing](../server/sharing.md#share-a-map-step-by-step)). The Share tile carries a yellow dot while changes are not shared.                 |

**The Map part, on a view-only map**

| Whose map               | Right of the name | Tiles                                                                             |
| ----------------------- | ----------------- | --------------------------------------------------------------------------------- |
| Someone else's          | A "View only" tag | **New** · **Copy** (opens the Make a Copy dialog) · **Report** (opens Report Map) |
| Your own shared version | A "View only" tag | **New** · **My Draft** (opens your draft to edit) · **Library**                   |

The Menu button: logged out, dark with three dots; logged in, lagoon blue with a person. While the
Menu is open, the button is filled with the selected colour.

| Light                                                                          | Dark                                                       |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| ![The Menu button, logged out and logged in](img/menu-buttons-light.png)       | ![The two Menu buttons in dark](img/menu-buttons-dark.png) |
| ![The Menu, logged out, open under its button](img/menu-light.png)             | ![The Menu, logged out, in dark](img/menu-dark.png)        |
| ![The Menu, logged in: you, Library and Log Out](img/menu-logged-in-light.png) |                                                            |

The panel opens under the button. `Enter` on the button opens it with the
keyboard on **Home**; the arrow keys move along the app row; `Esc` closes it. What can't be used yet
(until accounts, saving and the guide exist) shows greyed.

There is no Save button: maps save as you work. When a game has more than one map type, **New** asks
which ("Island" or a home layout). In 1.0 only the island is offered. All items are for the current
game only.

### Settings window (tabs)

Tabs down the left, each with an icon and its name. The open tab's name is the heading on the
right, and the close `X` sits at the right end of that heading's line. Changes apply at once. `Esc`
closes the window and gives the keyboard back to where it was before. The choices are kept in this
browser, so a reload keeps them.

| Tab         | Options                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account     | Logged in: a card with your picture, your username, and "your email · Signed in with Google", with **Log out** at its right. **Download my data** ("A .zip of your maps, packs, Library and settings.") with the button **Request download**. **Delete my account** ("Deletes your account, maps, packs and Library. Shared links stop working. This can't be undone.") with the button **Delete account**; it opens a field "Type your username to confirm" with **Cancel** and **Delete forever**, and "That doesn't match your username." on a wrong entry. Logged out: one card, "You're not logged in", with **Log in**; under it **Delete my data**, because a logged-out person's maps are kept on the server too ([accounts](../server/accounts.md)). |
| Appearance  | **Theme**: three cards, each a small picture of the look with its name under it: Light, Dark, Match system (half light, half dark). The chosen card is filled with the selected colour. · **Interface size** (70 % to 130 %): a slider with a small "A" at its left, a big "A" at its right and the value in a pill. · Four switches, each with a line of quiet text under its name: **Show FPS counter** ("The frame rate pill at the bottom of the map."), **Show coordinates** ("Where your cursor is, next to the FPS counter."), **Peek new problems** ("The problems chip shows the newest one for a moment."), **Reduce motion** ("Fewer animations, like the sun sliding and chips growing.").                                                        |
| Keybindings | The line "Click a shortcut, then press the new key. Esc cancels." Then every shortcut, by group, each with its key on a chip. A chip that waits for a key reads "Press a key…" and is filled with the selected colour; a changed key has a ring. **Reset to defaults** sits in the heading's line. The keys are the ones in the [full key map](behaviour.md#full-key-map).                                                                                                                                                                                                                                                                                                                                                                                    |
| Debugging   | A filter (**All**, **Info**, **Warnings**, **Errors**), then **Copy** (reads "Copied" for a moment), **Download** and **Clear**. Under them the log itself, in a box 300 px tall that scrolls: one line per entry with its time, its level on a small coloured chip, and its text. Empty: "Nothing logged yet." Under the box: the switch **Attach logs when I report an issue** ("Helps us see what went wrong."), and the line "Glade", the version, the build and the browser ([logging](../logging/README.md)).                                                                                                                                                                                                                                           |
| About       | The Glade mark, the name, and under it "Version", the version number and "· planners for cosy building games". Then five links, each a row with an icon, a name, a line of quiet text and an "opens outside" arrow: **GitHub** ("Source code and releases · github.com/UmushiUmushi/Glade"), **License** ("MIT · free and open source"), **Privacy policy** ("What Glade keeps and why"), **Report an issue** ("Something broken? Tell us"), **Buy me a Ko-fi** ("Help keep Glade running", in a warm fill). Last: "Glade is a fan-made tool. It isn't made by or affiliated with the makers of Petit Planet." The build number is in Debugging, not here.                                                                                                    |

| Tab                   | Picture                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------ |
| Account, logged out   | ![Settings, the Account tab, logged out](img/settings-account-light.png)                   |
| Account, logged in    | ![The Account tab, logged in](img/settings-account-logged-in-light.png)                    |
| Appearance            | ![Settings, the Appearance tab](img/settings-appearance-light.png)                         |
| Appearance, dark      | ![The Appearance tab in dark](img/settings-appearance-dark.png)                            |
| Keybindings (for now) | ![The Keybindings tab, until keys can be changed](img/settings-keybindings-light.png)      |
| Debugging             | ![The Debugging tab with three log lines](img/settings-debugging-light.png)                |
| About                 | ![The About tab: the mark, five links and the fan-made line](img/settings-about-light.png) |

Until accounts exist, Log in, Log out, Request download and the delete buttons are greyed, and the
card shows "Signed in with Google" without the email. Until changing keys arrives, Keybindings
holds one line: "Changing keys comes later. Until then, every control shows its key in its
tooltip." **Peek new problems** is not there yet: a new problem always shows on the chip. Privacy policy, Report an issue and
Buy me a Ko-fi are greyed until their pages exist; GitHub and License open in a new tab.

**Interface size** is a slider in steps of 10 %. The window is drawn in that size too, so the new
size applies when the slider is let go (or on each arrow key), not while it is dragged. The design
has a narrower slider here ("Viewport UI scale", for the controls on the map only); Glade keeps the
wider one, on purpose ([differences from the design](../ui/design-reference.md#differences-on-purpose)).
**Reduce motion** adds to the system's own setting; it never turns the system's off.

Options the docs need that the design doesn't show yet are an open question in the
[roadmap](../roadmap.md#open-questions) (Q-30): dyslexia-friendly font, high contrast, colour-blind highlight colours, tooltip delay,
layout (Auto, Desktop, Phone), mouse and touch speed, invert zoom, wheel zooms or slides, two-finger
tap to undo, graphics quality and shadows.

### Guide

- Pages written in plain words with pictures. One page per tool and per rule.
- Problems, tooltips and Settings link straight to the right page.
- Searchable.
- A first-time tutorial overlay is planned for later ([roadmap, Later](../roadmap.md#later)).

## Game theme

Each game's theme (colours, fonts, shapes, icons) comes from its `ui` package as design tokens. See
[UI principles and themes](../ui/README.md#game-theme).
