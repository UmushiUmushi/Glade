# The planner screen

> **In short:** Left: the side panel (shared by all games), with the Camera, the Pointer and the select tools. Right: the viewport (the map), with the mode buttons at its top left and the toolbox under it. The toolbox holds what the mode needs: the item drawer, or the paint tools and their palette. The panel can shrink to a thin rail that still does everything. On phones, the panel becomes a top bar and the toolbox becomes a bottom sheet.

The layout and the controls are the same in every game. What a person sees follows the design
([the design is the reference](../ui/design-reference.md)): the names, places and texts on this
page are the design's, and each difference is listed there. The look (colours, fonts, icons) and some
contents (modes, layers, categories) come from the game's `ui` package. The examples on this page
are Petit Planet's.

## Layouts

### Desktop

| Part                                        | Section                                                                |
| ------------------------------------------- | ---------------------------------------------------------------------- |
| Menu                                        | [Menu, game picker, settings, guide](#menu-game-picker-settings-guide) |
| Game picker                                 | [Menu, game picker, settings, guide](#menu-game-picker-settings-guide) |
| Tools: Camera, Pointer                      | [Tools](#tools)                                                        |
| Select tools, how selections combine, ruler | [Select](#select)                                                      |
| Environment: time and snow                  | [Environment](#environment)                                            |
| Layers                                      | [Layers](#layers)                                                      |
| Collapse panel                              | [The rail (collapsed panel)](#the-rail-collapsed-panel)                |
| Mode buttons                                | [Mode buttons (top left)](#mode-buttons-top-left)                      |
| Undo and redo                               | [Undo and redo](#undo-and-redo)                                        |
| Problems chip and tray                      | [Problems](#problems)                                                  |
| Save status and share state                 | [Save status and sharing](#save-status-and-sharing)                    |
| Viewport menu                               | [Viewport menu (top right)](#viewport-menu-top-right)                  |
| Selection bar                               | [Selection bar and actions menu](#selection-bar-and-actions-menu)      |
| Hovered item                                | [Highlights](#highlights)                                              |
| FPS and coordinates                         | [FPS and coordinates (bottom left)](#fps-and-coordinates-bottom-left)  |
| Paint tools and their options               | [Toolbox](#toolbox)                                                    |
| Drawer tabs and search                      | [Items mode: the item drawer](#items-mode-the-item-drawer)             |
| New item (opens the builder)                | [Items mode: the item drawer](#items-mode-the-item-drawer)             |
| Item cards                                  | [Items mode: the item drawer](#items-mode-the-item-drawer)             |

### Screen sizes

| Screen                | How Glade decides                                       | Side panel                      | Toolbox                                          |
| --------------------- | ------------------------------------------------------- | ------------------------------- | ------------------------------------------------ |
| Desktop               | Width ≥ 1280 px                                         | Expanded (can collapse)         | Docked under the viewport, height can be dragged |
| Tablet / small laptop | Width 900–1279 px, or a large touch screen in landscape | Starts as the rail (can expand) | Docked under the viewport                        |
| Phone                 | Width < 900 px, or height < 500 px                      | Top bar, always minimised       | Bottom sheet over the viewport                   |

The user can force a layout in Settings: **Auto**, **Desktop**, **Phone portrait**, **Phone landscape**.

### Phone

| Part           | Where                                                                                                                                                                                                                                                                                              |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Top bar        | Along the top. Menu and game picker stay pinned on the left. The rest scrolls sideways, the tools first: tools, select, clear, ruler, time, snow, layers, always-on. The bar works like the [rail](#the-rail-collapsed-panel).                                                                     |
| Viewport menu  | On the right. It can still collapse into a slim tag.                                                                                                                                                                                                                                               |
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

## Side panel (expanded)

**Rules for the whole panel**

- Width 336 px. Everything is left aligned.
- Sections are split by dotted lines.
- The header (Menu, game picker, Minimize) is **pinned**. The rest scrolls if the window is short.
- Each section heading is a real heading for screen readers (`h2`).
- Each group of buttons is a **toolbar**: `Tab` enters it, arrow keys move inside it.

### Header

| Control     | Looks like                                                                                                  | Does                                                                                                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Menu        | Round button. Logged out: dark, with three dots. Logged in: lagoon blue with a dark ring and a person icon. | Opens the main menu ([Menu, game picker, settings, guide](#menu-game-picker-settings-guide)). Its name reads "Menu, not logged in" or "Menu, logged in as" and the username. |
| Game picker | Dark pill with the game's title in its title font, ▾                                                        | Lists games, each title in its own font. Games not ready yet show "Soon". Picking one saves the map and opens that game's planner.                                           |
| Minimize    | Round dark button                                                                                           | Shrinks the panel to the rail ([The rail](#the-rail-collapsed-panel)).                                                                                                       |

### Tools

The two tools that are the same in every mode. The paint tools live in the [toolbox](#toolbox),
next to what they paint with. Right of the heading, a small hint: "Hold Space for the Camera".

| Control        | Does                                                                                                                                                                                                                                                  | Key     |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| **Camera**     | Left-drag slides the map: the ground under the pointer follows the pointer, in every view. Its icon is a hand.                                                                                                                                        | `H`     |
| **Pointer**    | A click selects what the pointer touches; what that is depends on the mode. A double-click selects everything connected. A drag moves what is selected; any other drag slides the map ([the Pointer](behaviour.md#the-pointer)).                      | `V`     |
| Right-click    | With any tool. On the selection: opens its actions menu. On a thing outside the selection: selects that thing, then opens its menu. On empty ground: a menu with Paste. While something is under way (a drag, a stroke, a carried thing): cancels it. | —       |
| Right-drag     | In Iso and Walk, turns and tilts the view, with any tool. A right press that moves less than 4 px is a right-click.                                                                                                                                   | —       |
| Hold **Space** | The Camera while held, from any tool. Let go to go back.                                                                                                                                                                                              | `Space` |

While `Space` is held, the Camera shows highlighted with a small "held" dot.

**One tool at a time.** The Pointer, the Camera, the 4 select tools, the paint tools (Brush, Eraser,
Fill, Cut) and Place (a clicked item card) share one place: the tool in hand.
Taking one puts the last one down. What a second click on a tool does, what a mode change does and
what `Esc` does are in [the tool in hand](behaviour.md#the-tool-in-hand). In short: a mode change
never arms a tool, and `Esc` always ends at the Pointer with nothing selected.

**The tool in hand is highlighted where it lives:** the Camera, the Pointer and the select tools in
the side panel (on the rail and in the phone's top bar too), a paint tool in the toolbox, a card in
the item drawer. With a paint tool or a card in hand, no tool in the panel is highlighted.

| Where                     | Idle                                           | In hand                                                 |
| ------------------------- | ---------------------------------------------- | ------------------------------------------------------- |
| Side panel, rail, top bar | A round 44 px button with the icon, no fill    | The same button filled with the theme's selected colour |
| Toolbox (paint tools)     | A cream pill with the tool's icon and its name | The same pill filled with the theme's selected colour   |

Petit Planet's selected colour is sun yellow. Example: with the Pointer in hand, click **Brush** in
the toolbox: the Brush pill turns yellow and the Pointer's button loses its fill. Click Brush
again: the Pointer has the fill back. The pill's tooltip says so: "Brush: click again to go back to
the pointer".

**Cursors** show what a press will do. The hand always means "the view moves"; four arrows always
mean "this thing moves" ([the full table](behaviour.md#the-tool-in-hand)). The Pointer, the Camera
and the select tools use the browser's own cursors; Glade draws the small **+** or **−** beside the
select cursor. Browsers have no cursors for the paint tools, so those are drawn, in the game's `ui`
package: 32 × 32 px, the hot spot at the tool's tip, a light outline so they show on dark and light
ground, and `crosshair` as the fallback (`cursor: url(brush.svg) 3 29, crosshair`).

### Select

One row: the 4 select tools on the left, the 3 ways to combine on the right. All 7 are round icon
buttons; their names show as tooltips. Under the row: the **Clear Selection** pill and the
**Ruler** tick box. The section is always there, whatever tool is in hand;
the ways to combine count for the Pointer and for the select tools.

| Control                    | Does                                                                                                                           | Key              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| **Lasso**                  | Draw any shape, or click point after point and close it on the first point. Selects what is inside.                            | `L`              |
| **Rectangle select**       | Drag a box, or click one corner and then the opposite one.                                                                     | `M`              |
| **Circle select**          | Drag a circle from its centre, or click the centre and then the edge.                                                          | `O`              |
| **Magic select**           | Click to select everything connected (flood). The same as a double-click with the Pointer.                                     | `Y`              |
| **Set**                    | New selection replaces the old one.                                                                                            | —                |
| **Add**                    | New selection joins the old one.                                                                                               | hold `Shift`     |
| **Subtract**               | New selection is removed from the old one.                                                                                     | hold `Alt` / `⌥` |
| **Clear Selection** (pill) | Clears the selection.                                                                                                          | `Esc`            |
| **Ruler** (tick box)       | Shows measure bars on the selection: width above it, height on its left. Tiles in Items and Paths, blocks in Cliffs and Water. | `U`              |

The section has no Paste button and no Select all. **Paste** is in the
[actions menu](#selection-bar-and-actions-menu), which a right click, a long press and **•••** on
the selection bar all open (`Ctrl + V`). There is no Select all: a Rectangle dragged over the map
selects as much as is wanted.

What each tool selects depends on the mode ([Selecting](behaviour.md#selecting)).

### Environment

| Control                         | Does                                                                                                                                                                                                                                      |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Time slider**                 | Sets the time of day. Snaps to 4 key points (the hours come from the game's look, the names from its `ui` package): Dawn 7:00, Day 12:00, Dusk 16:30, Night 21:00. You can also stop between them; the look blends.                       |
| **Sky dome** (above the slider) | A small dome of sky. The sun travels along its arc as you slide and becomes a moon at night. Clouds by day turn into stars at night. A skyline silhouette stands in front of the sun. Sky colours come from the game's look at that hour. |
| **Snow** (tick box)             | Turns on winter (season `winter`).                                                                                                                                                                                                        |

A map type with a fixed look (one preset, no seasons, like a home) hides this whole section, in the panel and the rail.

**Slider details**

- Range: 7:00 to 21:00.
- Magnet zone: within 0.75 hours of a key point, it snaps there.
- Keyboard: `←` `→` move 15 minutes. `Page Up` / `Page Down` jump to the next key point. `Home` / `End` go to the ends.
- Screen readers hear: "Time of day, Dusk, 4:30 PM".

### Layers

| Row             | Shows / hides                                           | Profile layer toggle |
| --------------- | ------------------------------------------------------- | -------------------- |
| Buildings       | Items of kind `building` and kinds under it             | `buildings`          |
| Furniture       | All other items, bridges, inclines (and what's on them) | `items`              |
| Plants          | Trees, bushes, flowers, crops                           | `plants`             |
| Paths           | Paths                                                   | `paths`              |
| Grid            | Cell lines for the current mode's grid                  | host grid lines      |
| Area            | Area lines and labels (16 × 16 tiles)                   | host area grid       |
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

| Always on: Area | Area row                | What you see                                                                |
| --------------- | ----------------------- | --------------------------------------------------------------------------- |
| ✅ Ticked       | Enabled. Its eye works. | Eye open: all area lines and labels. Eye closed: none.                      |
| ⬜ Not ticked   | Disabled (greyed).      | Only the **active area** shows: the area under the cursor or the selection. |

## The rail (collapsed panel)

The rail is 76 px wide. **Everything in the panel still works from the rail.**

| Rail item   | Shows                                                                                                        | Hover / focus / tap                                                                                                                                                                                                  |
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
| Expand      | The Minimize button, turned around                                                                           | Opens the full panel.                                                                                                                                                                                                |

Flyouts open on hover after 300 ms, or at once on click, tap or keyboard focus. `Esc` closes them.

| In Items, the Camera in hand                  | In Cliffs, the Pointer in hand                  |
| --------------------------------------------- | ----------------------------------------------- |
| ![The rail in Items mode](img/rail-items.png) | ![The rail in Cliffs mode](img/rail-cliffs.png) |

## Phone top bar

The phone's top bar is the rail laid on its side: the same items, in a row, without Expand. Each
item works as it does on the rail.

- Height 64 px (51 screen pixels at the default interface size), as in the design.
- **Menu** and the game picker stay pinned on the left. The rest scrolls sideways, the tools button and the select button first, so they show without scrolling. A soft fade on the right edge shows there is more.
- The tools button shows the Camera or the Pointer, and a tap swaps them ("Camera: tap to swap").
- The select button shows the last select tool used; on a new map that is **Rectangle select**. A tap takes that tool and opens its flyout: the 4 select tools and the 3 ways to combine (Set, Add, Subtract), as on the rail. A tap on a tool in the flyout takes it and closes the flyout.
- A tap uses an icon, or opens its flyout when it has one (select, time). A long press shows its name.
- Flyouts drop down under the bar. A tap outside closes them.

## Viewport

The viewport shows the map in one of its views: Plan (2D), Iso or Walk (3D). It fills all space right of the panel and above the toolbox. On phones it fills the screen under the top bar.

### Mode buttons (top left)

Each game sets its own modes, per map, in its `ui` package
([what each game gives Glade](../architecture.md#what-each-game-gives-glade)). The buttons always
sit at the top left of the map and work the same way. These are Petit Planet's island modes:

| Mode       | Grid used                            | Scope (what tools touch)                     | Other things                                                  |
| ---------- | ------------------------------------ | -------------------------------------------- | ------------------------------------------------------------- |
| **Items**  | Base: half-tile snapping, tile lines | Houses, furniture, plants, bridges, inclines | —                                                             |
| **Paths**  | Base: tiles                          | Paths only                                   | Items and plants turn see-through, so you can see under them. |
| **Cliffs** | Terrain: blocks                      | Land (heights) and what stands on it         | —                                                             |
| **Water**  | Terrain: blocks                      | Water and what stands on it                  | —                                                             |

Keys: `1` Items, `2` Paths, `3` Cliffs, `4` Water.

The buttons' icons sit in a pill. Unselected: icon only. Selected: a pill in the theme's selected
colour (Petit Planet: sun yellow), a bigger
icon and the mode's name below. On phones they ride in a row just above the toolbox sheet, on the
left.

The word **mode** means Items, Paths, Cliffs or Water (a home: Floor, Walls, Ceiling, Decor), and
nothing else.

**Home modes (after 1.0).** A home has its own modes. Same keys, same places.

| Mode        | Key | Grid used                       | Scope (what tools touch)                                                                 |
| ----------- | --- | ------------------------------- | ---------------------------------------------------------------------------------------- |
| **Floor**   | `1` | Half tiles on the floor         | Floor items, and things on their tables                                                  |
| **Walls**   | `2` | Half cells across and up a wall | Wall items. The camera turns to face the wall you work on.                               |
| **Ceiling** | `3` | Half tiles on the ceiling       | Ceiling items. The view is from below.                                                   |
| **Decor**   | `4` | Rooms                           | Wallpaper and flooring for each room. The toolbox shows swatches, like the path palette. |

### Undo and redo

- Desktop: top left of the map, next to the mode buttons. The [save status](#save-status-and-sharing) sits right of them.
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

| Two chairs placed, the pointer on Undo                     | On a phone: one chair undone, so both are lit   |
| ---------------------------------------------------------- | ----------------------------------------------- |
| ![Undo, its tooltip naming the step](img/undo-tooltip.png) | ![Undo and Redo on a phone](img/undo-phone.png) |

### Viewport menu (top right)

The top-right corner holds, left to right: the problems chip, the viewport menu.

| Row                | Does                                                                                                                                                                                                                                                                             | Key                              |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| 👁 Preview          | Hides all panels and controls. The map fills the screen. Only a closed-eye button stays, top right. Click it (or `Esc`) to come back. The Camera is in hand: the view moves, nothing can be changed. The zoom buttons and the compass are hidden too; leave Preview to use them. | `P`                              |
| View               | Plan, Iso or Walk. Click to see the options. Hidden when the map type has only one view.                                                                                                                                                                                         | `Z`                              |
| Zoom **+** / **−** | Zooms in or out one step (25 %), on the middle of the view.                                                                                                                                                                                                                      | `+` / `-`                        |
| Compass            | Shows where north is. **◀** and **▶** turn the view one step (45°) in Iso and Walk; they are greyed in the Plan. A click on the needle puts north up again.                                                                                                                      | `Q` / `E` (turn while held), `N` |
| Fit                | Shows the whole map in the current view. With a selection, fits the selection.                                                                                                                                                                                                   | `F`                              |
| Collapse           | The menu folds into a slim tag of the same height, with a left-pointing chevron.                                                                                                                                                                                                 | —                                |

`Z` switches between Plan and the last 3D view used. The zoom buttons and the compass mean nobody
needs a pinch, a twist or a wheel.

`Tab` is never a planner key: `Tab` moves the keyboard between controls, on the map too
([Full key map](behaviour.md#full-key-map)).

### FPS and coordinates (bottom left)

A small dark pill. Example: `60 FPS · X 12 · Y 8`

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

Problems never cover the map. They gather in a small **problems chip** in the top-right corner of
the viewport, left of the viewport menu.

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

There is no share chip on the map. The save status is on the map; where the map stands (Private or
Public) shows in the [Menu](#menu).

| Part        | Where                                             | Detail                                                                                                                                                                                |
| ----------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Save status | Top left, after Undo and Redo. Phone: under them. | A cream pill with an icon and one of three texts: "Saved", "Saving…" (a turning icon) or "Not saved" (in the alert colour). On the phone: "Saved", "Saving", "Retry".                 |
| Its detail  | On hover or focus, a line under the pill          | "Saved just now" · "Saving your changes…" · "Couldn't save. Click to try again". Until accounts exist: "Saved on this device just now".                                               |
| Not saved   | —                                                 | A click on the pill tries again. The problems chip also gets the message "Couldn't save your changes".                                                                                |
| Yellow dot  | On the pill, top right                            | The map is Public and has changes that are not shared yet. The detail reads "Saved just now · only you see changes until you update", and a click on the pill opens the Share dialog. |
| Share state | In the Menu, beside the map's name                | A **Private** or **Public** pill ([Menu](#menu)). It opens the Share dialog ([sharing](../server/sharing.md#share-a-map-step-by-step)).                                               |

### Someone else's map (view only)

Opening a shared link that isn't yours shows the map with its view controls only: the views,
selecting (to see names and sizes), the ruler, environment and layers. The side panel keeps its
Tools and Select sections, and the mode buttons stay, because the mode sets what a click selects.
The toolbox, Undo, Redo, the save status, the problems chip and every editing control are gone. A
drag always slides the map, and the editing keys do nothing.

**The view bar** sits at the top left of the map, right of the mode buttons, where Undo and Redo
are for an editor. Left to right:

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

Desktop: under the viewport. Its height can be dragged (min 140 px, max half the window).
The drag handle is the card's top edge. By keyboard: focus the handle (`Tab`), then the arrows
change the height by 10 px, `Page Up` and `Page Down` by 50 px, `Home` and `End` go to the lowest
and the highest. Without a drag: a click on the handle steps through three heights (lowest,
starting, highest). A screen reader hears "Toolbox height" and the height in pixels. Heights are
interface pixels, like every size here (140 px is 112 screen pixels at the default 80 % interface
size). Preview hides the card; it comes back at the same height. Its top line names the current
mode ("Cliffs"). In Items the drawer's first row is the top line; the mode's name is still there
for screen readers.

Phone: a bottom sheet over the viewport. Its top line is the handle: the mode's name, then the
name of the tool in hand (in Items: the item count, "19 items", or "3 items match" while
searching), then an arrow. A tap or a drag on that line opens or closes the sheet: a drag up opens
it, a drag down closes it. Closed, only that line shows, and the map has the rest of the screen.
Open, it is as tall as what it holds: at least the toolbox's height (200 px to start), at most half
the screen. Example: closed, in Cliffs with the
Brush in hand, the line reads "Cliffs · Brush". The line is a heading with a button that says
whether the sheet is open, so a screen reader hears "Cliffs Brush, expanded".

The toolbox holds what the mode needs, and only that: in Items the [item drawer](#items-mode-the-item-drawer);
in Paths, Cliffs and Water the mode's paint tools, the options of the paint tool in hand (size,
cut type), a hint and, in Paths, the palette. The Camera, the Pointer and the select tools are not
here: they are in the [side panel](#tools).

| Starting height (200), in Items                                      | Dragged taller (450), in Cliffs                               |
| -------------------------------------------------------------------- | ------------------------------------------------------------- |
| ![The toolbox at its starting height, in Items](img/toolbox-200.png) | ![The toolbox dragged taller, in Cliffs](img/toolbox-450.png) |

The toolbox **changes with the mode**. It remembers the size, the path type, the cut type and (in Items mode) the drawer's tab and search for each mode, and never the tool ([the tool in hand](behaviour.md#the-tool-in-hand)).

### Items mode: the item drawer

The drawer's first row, left to right: search, category tabs, Sort, Filter, the item count. Under it: the
**New Item** tile, then the item cards. On a phone the row has search, the tabs and Sort; the count
is on the sheet's top line, and the tiles are a little smaller (76 px, not 96).

Built so far: search, the tabs, Sort, the count, and the cards with their pictures, names and
footprints. **New Item** shows greyed until the builder exists. Filter, the card's `•••`, Search
Similar and placing come later. Petit Planet's drawer reads "0 items" until its base catalog
exists; Storybook's **Petit Planet → Item drawer** shows it with the sample island catalog.

| Desktop, with the sample catalog                     | Phone                                                    |
| ---------------------------------------------------- | -------------------------------------------------------- |
| ![The item drawer on a desktop](img/item-drawer.png) | ![The item drawer on a phone](img/item-drawer-phone.png) |

| Part           | Detail                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Search         | A round button; click (or `/`) and it grows into a field about 60 % of the row, with the placeholder "Search by name, kind or ID". Matches name, kind, id, category and tags, ignoring tabs. Each word typed must match the start of a word, or a word with one typo (two in words of 8 letters or more; none under 4). When something matches exactly, near misses are left out. `Esc` clears the field, then closes it. |
| Tabs           | **All**, then the game's own categories, one level (Petit Planet: Basic Furniture, Functional, Interior Fixtures, Decorations, Greenery, Outdoor, Facilities, Plants, Other). The row scrolls sideways and fades at its right edge.                                                                                                                                                                                       |
| Sort           | A menu that opens upward: Name A–Z, Newest first, Biggest first, Pack.                                                                                                                                                                                                                                                                                                                                                    |
| Filter         | A 288 px panel that opens upward, with no dimmed backdrop: a **Water decor** switch, chip groups for **Trait**, **Material** and **Pack** (from the game's `ui` package), and a pinned footer with **Clear all** and **Show N items**. Changes are drafts until **Show N items**. With filters on, the button turns sun yellow and shows how many.                                                                        |
| Item count     | "19 items", or "3 items match" when filtered.                                                                                                                                                                                                                                                                                                                                                                             |
| **New Item**   | The first tile. Opens a blank builder.                                                                                                                                                                                                                                                                                                                                                                                    |
| Cards          | A picture drawn from the item's model, as the Iso view sees it, and its name. Items that can go on water have a small sky-blue badge with three wavy lines in the top-left corner. Footprint shown on hover ("1 × 2 tiles"). The row scrolls sideways; a mouse wheel scrolls it too.                                                                                                                                      |
| Drag a card    | With a mouse: drag it into the viewport. A see-through copy follows the pointer and snaps to the grid. It turns red if it can't go there. `R` and `Shift + R` rotate while dragging. Letting go places it and selects it; the Pointer is in hand. Letting go on a red spot places nothing: the card stays in hand.                                                                                                        |
| Click a card   | Puts the card in hand (**Place**): it is highlighted in the drawer. A see-through copy follows the pointer. Each click on the map places one. `Esc`, a right click, or a click on the card again stops ([placing](behaviour.md#placing-pasting-and-move)).                                                                                                                                                                |
| On touch       | Tap a card: a see-through item appears in the middle of the view. Tap where it should go, or drag it there. **✓** on its bar places it, **✕** cancels. A drag on the drawer scrolls it.                                                                                                                                                                                                                                   |
| Card `•••`     | Shows on the card under the pointer, on the card that has the keyboard, and on the card in hand. **Create New** (open in builder as a copy) · **Search Similar**.                                                                                                                                                                                                                                                         |
| Keyboard       | `/` puts the keyboard in the search field. `↓` from the field moves to the first item card; the arrows move between cards (**New Item** is left of the first card). `Enter` takes the card in hand and moves the keyboard to the map, where the keyboard cursor carries the item. `Shift + F10` opens the card's `•••` menu.                                                                                              |
| Search Similar | Puts the item's kind or category into the bar as a chip, like `kind: fence`, and searches. A kind chip also finds sub-kinds: `kind: plant` finds trees, shrubs and flowers.                                                                                                                                                                                                                                               |
| What shows     | Only items the open map type takes. The island hides wall and ceiling items, wallpaper and flooring. Glade asks the profile (`excludedBy`), so no item needs an "indoor" or "outdoor" tag.                                                                                                                                                                                                                                |

There is no tag filter: tags are free words, so search covers them.

### Paths mode

One row on top: the paint tools, then the option of the tool in hand, then a hint. Under the row:
the palette of path types.

| Tool       | Does                                                                                                                                                                                                                                                                                     | Key |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| **Brush**  | Paint the chosen path.                                                                                                                                                                                                                                                                   | `B` |
| **Eraser** | Remove paths.                                                                                                                                                                                                                                                                            | `X` |
| **Fill**   | Pick a path type in the palette, then click. On path tiles: the connected tiles of that type change to the chosen type. On empty ground: the connected flat area where paths can go is filled. Inside a selection: the selection is filled. The area shows before the click.             | `G` |
| **Cut**    | Choose **Round** or **Clip**, then click an exposed corner of a piece at least 2 tiles long (a game rule). Allowed corners show small dots on hover; on touch the dots show all the time while the tool is in hand. Clicking a corner that already has that shape makes it square again. | `C` |

Each tool is a pill with its icon and its name ([how a tool in hand looks](#tools)). Right of the
tools, in this order:

| Part         | Shows when                 | Looks like                                                                                |
| ------------ | -------------------------- | ----------------------------------------------------------------------------------------- |
| **Size**     | Brush or Eraser is in hand | The word "Size", a slider from 1 to 5 and its number. Keys: `[` smaller, `]` bigger.      |
| **Cut type** | Cut is in hand             | Two small pills, each with a corner drawn on it: **Round** and **Clip**. One is selected. |
| Hint         | Always                     | One line of quiet text that says what the tool in hand does. Empty when no line is given. |

| Tool in hand | Hint in Paths                                                                 | In Cliffs            | In Water                                 |
| ------------ | ----------------------------------------------------------------------------- | -------------------- | ---------------------------------------- |
| Brush        | "Paint paths"                                                                 | "Paint cliff blocks" | "Paint water"                            |
| Eraser       | "Erase paths"                                                                 | "Erase cliff blocks" | "Erase water"                            |
| Fill         | "Pick a pattern, then click a selection or connected path tiles to fill them" | —                    | "Click dry ground to fill it with water" |
| Cut          | No hint                                                                       | No hint              | No hint                                  |

- On phones the sheet's order is: the tools, the palette, then size or cut type. The phone shows no hint.
- Hold `Alt` to flip Brush and Eraser for one stroke, `Shift` to keep the stroke straight ([paint tools](behaviour.md#paint-tools)).

The palette shows each path type as a swatch with its pattern (cobble or plain) and name. One
swatch is selected.

### Cliffs and Water modes

No drawer and no palette: the toolbox holds the same row as in Paths: **Brush**, **Eraser**,
**Fill** (Water only) and **Cut**, then the size or the cut type, then the hint. Before a press, where a pointer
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

Brush and Eraser have a size from 1 to 5, as in Paths. Hold `Alt` to flip Brush and Eraser for one
stroke. Cliffs has no Fill. To move a whole selection up or down, use
**Raise / Lower** in the [actions menu](#selection-bar-and-actions-menu).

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

The panel opens under the button, or beside it on the rail. `Enter` on the button opens it with the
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
