# The planner screen

> **In short:** Left: the side panel (shared by all games), with the Hand, the Pointer and the select tools. Right: the viewport (the map), with the mode buttons at its top left and the toolbox under it. The toolbox holds what the mode needs: the item drawer, or the paint tools and their palette. The panel can shrink to a thin rail that still does everything. On phones, the panel becomes a top bar and the toolbox becomes a bottom sheet.

The layout and the controls are the same in every game. The look (colours, fonts, icons) and some
contents (modes, layers, categories) come from the game's `ui` package. The examples on this page
are Petit Planet's.

## Layouts

### Desktop

| Part                                        | Section                                                                |
| ------------------------------------------- | ---------------------------------------------------------------------- |
| Menu                                        | [Menu, game picker, settings, guide](#menu-game-picker-settings-guide) |
| Game picker                                 | [Menu, game picker, settings, guide](#menu-game-picker-settings-guide) |
| Tools: Hand, Pointer                        | [Tools](#tools)                                                        |
| Select tools, how selections combine, ruler | [Select](#select)                                                      |
| Environment: time and snow                  | [Environment](#environment)                                            |
| Layers                                      | [Layers](#layers)                                                      |
| Collapse panel                              | [The rail (collapsed panel)](#the-rail-collapsed-panel)                |
| Mode buttons                                | [Mode buttons (top left)](#mode-buttons-top-left)                      |
| Undo and redo                               | [Undo and redo](#undo-and-redo)                                        |
| Problems chip and tray                      | [Problems](#problems)                                                  |
| Save status and share chip                  | [Save status and sharing](#save-status-and-sharing)                    |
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

| Part           | Where                                                                                                                                                                                     |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Top bar        | Along the top. Menu and game picker stay pinned on the left. The rest scrolls sideways, the tools first: tools, select, clear, ruler, time, snow, layers, always-on.                      |
| Viewport menu  | On the right. It can still collapse into a slim tag.                                                                                                                                      |
| Undo and redo  | Under the viewport menu.                                                                                                                                                                  |
| Modes          | A row of buttons riding just above the toolbox sheet, on the left.                                                                                                                        |
| FPS and coords | A small pill just above the toolbox sheet, on the right.                                                                                                                                  |
| Toolbox        | A bottom sheet over the viewport. It can collapse: tap or drag the handle. The paint tools sit at its top, with the options of the tool in hand (size, corner type) on a line below them. |

- A tap uses a control. A long press on a control shows its name.
- A long press on the map, with the Pointer or the Hand, opens the actions menu.
- Portrait and landscape use the same parts.

## Side panel (expanded)

**Rules for the whole panel**

- Width 336 px. Everything is left aligned.
- Sections are split by dotted lines.
- The header (Menu, game picker, Minimize) is **pinned**. The rest scrolls if the window is short.
- Each section heading is a real heading for screen readers (`h2`).
- Each group of buttons is a **toolbar**: `Tab` enters it, arrow keys move inside it.

### Header

| Control     | Looks like                                           | Does                                                                                                                               |
| ----------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Menu        | Round dark button                                    | Opens the main menu ([Menu, game picker, settings, guide](#menu-game-picker-settings-guide)).                                      |
| Game picker | Dark pill with the game's title in its title font, ▾ | Lists games, each title in its own font. Games not ready yet show "Soon". Picking one saves the map and opens that game's planner. |
| Minimize    | Round dark button                                    | Shrinks the panel to the rail ([The rail](#the-rail-collapsed-panel)).                                                             |

### Tools

The two tools that are the same in every mode. The paint tools live in the [toolbox](#toolbox),
next to what they paint with.

| Control        | Does                                                                                                                                                                                                                                                  | Key     |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| **Hand**       | Left-drag slides the map: the ground under the pointer follows the pointer, in every view.                                                                                                                                                            | `H`     |
| **Pointer**    | A click selects what the pointer touches; what that is depends on the mode. A double-click selects everything connected. A drag moves what is selected; any other drag slides the map ([the Pointer](behaviour.md#the-pointer)).                      | `V`     |
| Right-click    | With any tool. On the selection: opens its actions menu. On a thing outside the selection: selects that thing, then opens its menu. On empty ground: a menu with Paste. While something is under way (a drag, a stroke, a carried thing): cancels it. | —       |
| Right-drag     | In Iso and Walk, turns and tilts the view, with any tool. A right press that moves less than 4 px is a right-click.                                                                                                                                   | —       |
| Hold **Space** | The Hand while held, from any tool. Let go to go back.                                                                                                                                                                                                | `Space` |

While `Space` is held, the Hand shows highlighted with a small "held" dot.

**One tool at a time.** The Pointer, the Hand, the 4 select tools, the paint tools (Brush, Eraser,
Raise, Lower, Fill, Corners) and Place (a clicked item card) share one place: the tool in hand.
Taking one puts the last one down. What a second click on a tool does, what a mode change does and
what `Esc` does are in [the tool in hand](behaviour.md#the-tool-in-hand). In short: a mode change
never arms a tool, and `Esc` always ends at the Pointer with nothing selected.

**The tool in hand is highlighted where it lives:** the Hand, the Pointer and the select tools in
the side panel (on the rail and in the phone's top bar too), a paint tool in the toolbox, a card in
the item drawer. Tool buttons: idle = icon only; in hand = the icon in a circle of the theme's
selected colour (Petit Planet: sun yellow). With a paint tool or a card in hand, no tool in the
panel is highlighted. Example: with the Pointer in hand, click Brush in the toolbox: the Brush gets
the yellow circle and the Pointer loses it. Click Brush again: the Pointer has it back.

**Cursors** show what a press will do. The hand always means "the view moves"; four arrows always
mean "this thing moves" ([the full table](behaviour.md#the-tool-in-hand)). The Pointer, the Hand
and the select tools use the browser's own cursors; Glade draws the small **+** or **−** beside the
select cursor. Browsers have no cursors for the paint tools, so those are drawn, in the game's `ui`
package: 32 × 32 px, the hot spot at the tool's tip, a light outline so they show on dark and light
ground, and `crosshair` as the fallback (`cursor: url(brush.svg) 3 29, crosshair`).

### Select

One row: the 4 select tools on the left, the 3 ways to combine on the right. Under it: the **Clear
selection** pill and the **Ruler** tick box. The section is always there, whatever tool is in hand;
the ways to combine count for the Pointer and for the select tools.

| Control                    | Does                                                                                                                           | Key              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| **Lasso**                  | Draw any shape, or click point after point and close it on the first point. Selects what is inside.                            | `L`              |
| **Rectangle**              | Drag a box, or click one corner and then the opposite one.                                                                     | `M`              |
| **Circle**                 | Drag a circle from its centre, or click the centre and then the edge.                                                          | `O`              |
| **Magic**                  | Click to select everything connected (flood). The same as a double-click with the Pointer.                                     | `Y`              |
| **Set**                    | New selection replaces the old one.                                                                                            | —                |
| **Add**                    | New selection joins the old one.                                                                                               | hold `Shift`     |
| **Subtract**               | New selection is removed from the old one.                                                                                     | hold `Alt` / `⌥` |
| **Clear selection** (pill) | Clears the selection.                                                                                                          | `Esc`            |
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

| Row             | Shows / hides                          | Profile layer toggle         |
| --------------- | -------------------------------------- | ---------------------------- |
| Buildings       | Items of kind `building`               | `items` (needs T-1 to split) |
| Furniture       | All other items, bridges, inclines     | `items`                      |
| Plants          | Trees, bushes, flowers, crops          | `plants`                     |
| Paths           | Paths                                  | `paths`                      |
| Grid            | Cell lines for the current mode's grid | host grid lines              |
| Area            | Area lines and labels (16 × 16 tiles)  | host area grid               |
| Always on: Area | Tick box                               | —                            |
| Always on: Grid | Tick box                               | —                            |

Each row has an eye button. Clicking the row name also toggles it.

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

| Rail item   | Shows                                                                                           | Hover / focus / tap                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Menu        | Round dark button                                                                               | Opens the Menu.                                                                                          |
| Game        | Game's small logo                                                                               | Opens the game picker.                                                                                   |
| Tools       | The Hand or the Pointer: the one in hand, or the one last in hand. Changes while Space is held. | Click takes the tool it shows; a click on it while it is in hand takes the other. The flyout shows both. |
| Select tool | The last select tool used, with a small badge for how selections combine (`=`, `+`, `−`)        | Click takes the select tool it shows. The flyout shows the 4 tools and the 3 ways to combine.            |
| Clear       | Deselect icon                                                                                   | Clears the selection.                                                                                    |
| Ruler       | Ruler icon, filled when on                                                                      | Toggles the ruler.                                                                                       |
| Time        | One of 4 icons: sunrise, sun, sunset, moon                                                      | Flyout shows just the slider.                                                                            |
| Snow        | Snowflake, filled when on                                                                       | Toggles snow.                                                                                            |
| Layers      | One icon per layer: a filled disc when visible, outlined when hidden                            | Click toggles.                                                                                           |
| Always on   | Area icon and grid icon, filled when on                                                         | Click toggles.                                                                                           |
| Expand      | The Minimize button, turned around                                                              | Opens the full panel.                                                                                    |

Flyouts open on hover after 300 ms, or at once on click, tap or keyboard focus. `Esc` closes them.

## Phone top bar

- Height 52 px. Same items as the rail, in a row, without Expand.
- **Menu** and the game picker stay pinned on the left. The rest scrolls sideways, the tools and the select tool first, so they show without scrolling. A soft fade on the right edge shows there is more.
- A tap uses an icon, or opens its flyout when it has one (time). A long press shows its name.
- Flyouts drop down under the bar.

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

- Desktop: top left of the map, next to the mode buttons.
- Phone: on the right, under the viewport menu.
- Disabled (greyed) when there is nothing to undo or redo. The tooltip says what will be undone: "Undo: move 3 chairs".

### Viewport menu (top right)

The top-right corner holds, left to right: the share chip, the problems chip, the viewport menu.

| Row                | Does                                                                                                                                                                                                                                                                           | Key                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------- |
| 👁 Preview          | Hides all panels and controls. The map fills the screen. Only a closed-eye button stays, top right. Click it (or `Esc`) to come back. The Hand is in hand: the view moves, nothing can be changed. The zoom buttons and the compass are hidden too; leave Preview to use them. | `P`                              |
| View               | Plan, Iso or Walk. Click to see the options. Hidden when the map type has only one view.                                                                                                                                                                                       | `Z`                              |
| Zoom **+** / **−** | Zooms in or out one step (25 %), on the middle of the view.                                                                                                                                                                                                                    | `+` / `-`                        |
| Compass            | Shows where north is. **◀** and **▶** turn the view one step (45°) in Iso and Walk; they are greyed in the Plan. A click on the needle puts north up again.                                                                                                                    | `Q` / `E` (turn while held), `N` |
| Fit                | Shows the whole map in the current view. With a selection, fits the selection.                                                                                                                                                                                                 | `F`                              |
| Collapse           | The menu folds into a slim tag of the same height, with a left-pointing chevron.                                                                                                                                                                                               | —                                |

`Z` switches between Plan and the last 3D view used. The zoom buttons and the compass mean nobody
needs a pinch, a twist or a wheel.

`Tab` is never a planner key: `Tab` moves the keyboard between controls, on the map too
([Full key map](behaviour.md#full-key-map)).

### FPS and coordinates (bottom left)

Example: `60 fps · Tile 34.5, 40 · Area C3`

| Mode          | Coordinates shown                         |
| ------------- | ----------------------------------------- |
| Items         | Tile, in half steps: `Tile 34.5, 40`      |
| Paths         | Tile: `Tile 34, 40`                       |
| Cliffs, Water | Block and level: `Block 34, 40 · Level 3` |

The coordinates follow the pointer, or the keyboard cursor when it is on. While the pointer is over a thing, the pill also names it: `Tile 34, 40 · Chair`. FPS can be hidden in Settings. On phones the pill sits just above the toolbox sheet, on the right.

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

Every selection also gets the [selection bar](#selection-bar-and-actions-menu).

## Problems

Problems never cover the map. They gather in a small **problems chip** in the top-right corner of
the viewport, between the share chip and the viewport menu.

| Part           | Detail                                                                                                                                                                                                                            |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chip           | An alert disc and the count of messages. Hidden when there are none.                                                                                                                                                              |
| Peek           | A new message widens the chip for 4 seconds to show its title, then it shrinks back. It stays wide while the pointer is over it, and shrinks 1.5 s after it leaves. Settings → Appearance → **Peek new problems** turns this off. |
| Tray           | Click the chip: a tray drops down under it, listing each message. **Dismiss all** and a close `X` at the top.                                                                                                                     |
| A message      | Title, then **Details** (the plain explanation and a fix tip), **Show me** (the view goes there, the cells flash) and **Dismiss**.                                                                                                |
| Two kinds      | **Problems**: a rule the change broke (red alert disc). **Notes**: something that worked but needs saying, like "12 blocks skipped: under items" (blue info disc).                                                                |
| Repeats        | The same rule again counts up on the same message ("×3") instead of adding another.                                                                                                                                               |
| How long       | A message closes by itself after 8 seconds unless the tray is open; at most 6 are kept.                                                                                                                                           |
| Screen readers | The chip's name reads the newest title and the count: "New: Too steep. 2 messages. Show details". New messages are announced politely.                                                                                            |
| Keyboard       | `F8` opens the tray and focuses the newest message. `Esc` closes it.                                                                                                                                                              |

Message text comes from the game's `ruleText` table, in its `ui` package ([Petit Planet's](../profiles/petit-planet.md#friendly-rule-text)).

## Save status and sharing

| Part        | Where                               | Detail                                                                                                                                                    |
| ----------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Save status | Top left, after Undo and Redo       | "Saved", "Saving…" or "Couldn't save". Its tooltip says where the map lives ("on this device" until accounts exist).                                      |
| Share chip  | Top right, before the problems chip | Private, Public, or Public with changes not shared yet (✱). Click it to open the share dialog ([sharing](../server/sharing.md#share-a-map-step-by-step)). |

### Someone else's map (view only)

Opening a shared link that isn't yours shows the map with its view controls only: the views, selecting
(to see names and sizes), the ruler, environment and layers. The side panel keeps its Tools and Select sections, and the mode buttons stay, because the mode sets what a click selects. The toolbox and every editing control are gone. A selection there shows its outline, its names and the ruler's sizes; it has no selection bar and no actions menu, a drag always slides the map, and the editing keys do nothing. A **view
bar** along the top has a "View only" tag, **Make a copy** (it goes in your Library as a draft) and
a `⋯` menu with the version ("Version 4 · shared 2 hours ago") and **Report map**. Your own shared
version reads "Your shared version · View only", and its main button is **Open my draft**.

## Selection bar and actions menu

Every selection, in every mode, gets the same small bar floating above it. When the top of the selection is outside the view, the
bar stays inside the view, at its top edge.

| Button         | Does                                                                                                                                                          | Key                      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| ⟲ Rotate left  | Turns the selection 90° ([rotating](behaviour.md#rotate))                                                                                                     | `Shift + R`              |
| ⟳ Rotate right | Turns it the other way                                                                                                                                        | `R`                      |
| ▼ Level ▲      | Cliffs and Water only. The level stepper: **▼** lowers the selection one level, **▲** raises it. Between them: the selection's level ("Level 4"), or "Mixed". | `Page Down` / `Page Up`  |
| ✓ / ✕          | On touch, while placing, pasting or moving: put the thing down, or cancel.                                                                                    | `Enter` / `Esc`          |
| 🗑 Delete       | Deletes it ([what delete does per mode](behaviour.md#copy-paste-duplicate-delete))                                                                            | `Delete` / `Backspace`   |
| ••• More       | Opens the actions menu                                                                                                                                        | `Shift + F10` / Menu key |

A right click (with any tool) and a long press (with the Pointer or the Hand) also open the actions
menu. While a thing is carried on touch, the bar shows only ⟲ ⟳ ✓ ✕. The menu has a
title and a close `X`.

| Selection    | Actions menu                                                                                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Item         | **Move** · Duplicate · Copy · Cut · Paste · **Place more** (puts its card in hand) · Create new (opens the builder with a copy) · Search similar. The last three show when the selected items are all of one type. |
| Cliff        | **Move** · Duplicate · Copy · Cut · Paste · **Select ground too** (last, only when cliffs are selected)                                                                                                            |
| Pond (water) | **Move** · Duplicate · Copy · Cut · Paste                                                                                                                                                                          |
| Path         | **Move** · Duplicate · Copy · Cut · Paste · **Paint with this** (takes the Brush with this path type)                                                                                                              |
| Empty ground | Paste                                                                                                                                                                                                              |

Under these, the menu lists everything else under the pointer, in this mode and in others, like
"Table" or "Tree: select in Items mode". Choosing one selects it (and changes mode when needed).

**Move** picks the selection up without a drag
([placing, pasting and Move](behaviour.md#placing-pasting-and-move)).

**The level stepper.** Each press of **▲** or **▼** moves the selection one whole level, shows any
terraces it needs at once, and is one undo step. When only some blocks can't move, they are skipped
and striped. When none can, the arrow is greyed and its tooltip says why
([the level stepper](behaviour.md#the-level-stepper-land)).

## Toolbox

Desktop: under the viewport. Its height can be dragged (min 140 px, max half the window).
The drag handle is the card's top edge. By keyboard: focus the handle (`Tab`), then the arrows
change the height by 10 px, `Page Up` and `Page Down` by 50 px, `Home` and `End` go to the lowest
and the highest. Without a drag: a click on the handle steps through three heights (lowest,
starting, highest). A screen reader hears "Toolbox height" and the height in pixels. Heights are
interface pixels, like every size here (140 px is 112 screen pixels at the default 80 % interface
size). Preview hides the card; it comes back at the same height. Its top line names the current
mode ("Items").

Phone: a bottom sheet over the viewport. Tap or drag its handle to open or close it. Closed, it
still shows the line of paint tools in Paths, Cliffs and Water, so a tool can be changed without
opening the sheet; in Items it closes down to its handle. What a closed sheet shows is proposed,
not decided ([roadmap](../roadmap.md#open-questions), Q-41).

The toolbox holds what the mode needs, and only that: in Items the [item drawer](#items-mode-the-item-drawer);
in Paths, Cliffs and Water the mode's paint tools, the options of the paint tool in hand (size,
corner type) and, in Paths, the palette. The Hand, the Pointer and the select tools are not here:
they are in the [side panel](#tools).

| Starting height (200)                                      | Dragged taller (450)                               |
| ---------------------------------------------------------- | -------------------------------------------------- |
| ![The toolbox at its starting height](img/toolbox-200.png) | ![The toolbox dragged taller](img/toolbox-450.png) |

The toolbox **changes with the mode**. It remembers the size, the path type, the corner type and (in Items mode) the drawer's tab and search for each mode, and never the tool ([the tool in hand](behaviour.md#the-tool-in-hand)).

### Items mode: the item drawer

The drawer's first row, left to right: search, category tabs, Sort, Filter, the item count. Under it: the
**New Item** tile, then the item cards.

| Part           | Detail                                                                                                                                                                                                                                                                                                                                             |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Search         | A round button; click (or `/`) and it grows into a field about 60 % of the row. Matches name, kind, id, category and tags, ignoring tabs. Typo-tolerant.                                                                                                                                                                                           |
| Tabs           | **All**, then the game's own categories, one level (Petit Planet: Basic Furniture, Functional, Interior Fixtures, Decorations, Greenery, Outdoor, Facilities, Plants, Other). The row scrolls sideways and fades at its right edge.                                                                                                                |
| Sort           | A menu that opens upward: Name A–Z, Newest first, Biggest first, Pack.                                                                                                                                                                                                                                                                             |
| Filter         | A 288 px panel that opens upward, with no dimmed backdrop: a **Water decor** switch, chip groups for **Trait**, **Material** and **Pack** (from the game's `ui` package), and a pinned footer with **Clear all** and **Show N items**. Changes are drafts until **Show N items**. With filters on, the button turns sun yellow and shows how many. |
| Item count     | "19 items", or "3 items match" when filtered.                                                                                                                                                                                                                                                                                                      |
| **New Item**   | The first tile. Opens a blank builder.                                                                                                                                                                                                                                                                                                             |
| Cards          | Thumbnail and name. Items that can go on water have a small sky-blue badge with three wavy lines in the top-left corner. Footprint shown on hover ("1 × 2 tiles").                                                                                                                                                                                 |
| Drag a card    | With a mouse: drag it into the viewport. A see-through copy follows the pointer and snaps to the grid. It turns red if it can't go there. `R` and `Shift + R` rotate while dragging. Letting go places it and selects it; the Pointer is in hand. Letting go on a red spot places nothing: the card stays in hand.                                 |
| Click a card   | Puts the card in hand (**Place**): it is highlighted in the drawer. A see-through copy follows the pointer. Each click on the map places one. `Esc`, a right click, or a click on the card again stops ([placing](behaviour.md#placing-pasting-and-move)).                                                                                         |
| On touch       | Tap a card: a see-through item appears in the middle of the view. Tap where it should go, or drag it there. **✓** on its bar places it, **✕** cancels. A drag on the drawer scrolls it.                                                                                                                                                            |
| Card `•••`     | Shows on the card under the pointer, on the card that has the keyboard, and on the card in hand. **Create new** (open in builder as a copy) · **Search similar**.                                                                                                                                                                                  |
| Keyboard       | `/` puts the keyboard in the search field. `↓` from the field moves to the first item card; the arrows move between cards (**New Item** is left of the first card). `Enter` takes the card in hand and moves the keyboard to the map, where the keyboard cursor carries the item. `Shift + F10` opens the card's `•••` menu.                       |
| Search similar | Puts the item's kind or category into the bar as a chip, like `kind: fence`, and searches. A kind chip also finds sub-kinds: `kind: plant` finds trees, shrubs and flowers.                                                                                                                                                                        |
| What shows     | Only items the open map type takes. The island hides wall and ceiling items, wallpaper and flooring. Glade asks the profile (`excludedBy`), so no item needs an "indoor" or "outdoor" tag.                                                                                                                                                         |

There is no tag filter: tags are free words, so search covers them.

### Paths mode

A row of tools on top, the palette of path types below.

| Tool        | Does                                                                                                                                                                                                                                                                                     | Key |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| **Brush**   | Paint the chosen path.                                                                                                                                                                                                                                                                   | `B` |
| **Eraser**  | Remove paths.                                                                                                                                                                                                                                                                            | `X` |
| **Fill**    | Pick a path type in the palette, then click. On path tiles: the connected tiles of that type change to the chosen type. On empty ground: the connected flat area where paths can go is filled. Inside a selection: the selection is filled. The area shows before the click.             | `G` |
| **Corners** | Choose **Round** or **Clip**, then click an exposed corner of a piece at least 2 tiles long (a game rule). Allowed corners show small dots on hover; on touch the dots show all the time while the tool is in hand. Clicking a corner that already has that shape makes it square again. | `C` |

- **Size:** a slider from 1 to 5, right of the tools, while Brush or Eraser is in hand. Keys: `[` smaller, `]` bigger.
- **Corner type** (Round / Clip) shows there while Corners is in hand.
- On phones, size and corner type sit on a line below the tools.
- Hold `Alt` to flip Brush and Eraser for one stroke, `Shift` to keep the stroke straight ([paint tools](behaviour.md#paint-tools)).

The palette shows each path type as a swatch with its pattern (cobble or plain) and name.

### Cliffs and Water modes

No drawer and no palette: the toolbox holds the row of tools, with the size or the corner type
right of them. Before a press, where a pointer can hover, each tool outlines the blocks
it would change. Blocks a
stroke can't change get red stripes and a message in the problems chip
([one-layer tools](behaviour.md#one-layer-tools-raise-lower-brush-eraser)).

| Mode   | Tool    | Does                                                                                                                                                                   | Key |
| ------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| Cliffs | Raise   | Raises the stroke's level by one: only blocks at the level where you pressed. Other levels are borders.                                                                | `B` |
| Cliffs | Lower   | Lowers the stroke's level by one, the same way.                                                                                                                        | `X` |
| Cliffs | Corners | Choose Round or Clip, then click an exposed cliff corner (half a block).                                                                                               | `C` |
| Water  | Brush   | Adds water on dry blocks at the stroke's level.                                                                                                                        | `B` |
| Water  | Eraser  | Removes water at the stroke's level.                                                                                                                                   | `X` |
| Water  | Fill    | Click a dry block: water fills the connected dry blocks at that level. One click fills a dug hole. Inside a selection: fills the selection's dry blocks at that level. | `G` |
| Water  | Corners | The same as in Cliffs, for water corners.                                                                                                                              | `C` |

Raise, Lower, Brush and Eraser have a size from 1 to 5, as in Paths. Hold `Alt` to flip Raise and
Lower, or Brush and Eraser, for one stroke. To move a whole selection
up or down, use the level stepper on the [selection bar](#selection-bar-and-actions-menu).

## Menu, game picker, settings, guide

### Menu

The round Menu button opens a panel in three parts.

| Part    | Holds                                                                                                                                                                                                                        |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App row | Four round buttons: **Home** (goes to `/`), **Settings**, **Guide**, **Report an issue** (the issue form, [bug reports](../logging/README.md#sending-a-bug-report); not the same as **Report map** on someone's shared map). |
| Account | Logged in: who you are, **Library** (Maps · Packs) and **Log out**. Logged out: **Log in** with "Log in to save, share and keep your Library", and **Library**.                                                              |
| Map     | The map's name, then three tiles: **New** (a fresh map; the current one is already saved), **Save As** (a named copy; changes save by themselves), **Share** ([sharing](../server/sharing.md#share-a-map-step-by-step)).     |

| Light                                                  | Dark                                   |
| ------------------------------------------------------ | -------------------------------------- |
| ![The Menu, open under its button](img/menu-light.png) | ![The Menu in dark](img/menu-dark.png) |

The panel opens under the button, or beside it on the rail. `Enter` on the button opens it with the
keyboard on **Home**; the arrow keys move along the app row; `Esc` closes it. What can't be used yet
(until accounts, saving and the guide exist) shows greyed.

There is no Save button: maps save as you work. When a game has more than one map type, **New** asks
which ("Island" or a home layout). In 1.0 only the island is offered. All items are for the current
game only.

### Settings window (tabs)

Tabs down the left. Changes apply at once. `Esc` closes the window and gives the keyboard back to
where it was before. The choices are kept in this browser, so a reload keeps them.

| Tab         | Options                                                                                                                                                    |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account     | Who you're signed in as (or **Log in**) · **Download my data** · **Delete my account** (type your username to confirm) ([accounts](../server/accounts.md)) |
| Appearance  | Theme: Light, Dark, Match system · **Interface size** (70 % to 130 %) · Show FPS counter · Show coordinates · Peek new problems · Reduce motion            |
| Keybindings | Every shortcut, by group. Click one, then press the new key; `Esc` cancels. **Reset to defaults**.                                                         |
| Debugging   | The log viewer · **Attach logs when I report an issue** · Download log                                                                                     |
| About       | Version and build · links: GitHub, licence, privacy policy, report an issue, Ko-fi                                                                         |

| Light                                                              | Dark                                                            |
| ------------------------------------------------------------------ | --------------------------------------------------------------- |
| ![Settings, the Appearance tab](img/settings-appearance-light.png) | ![The Appearance tab in dark](img/settings-appearance-dark.png) |

**Interface size** is a slider in steps of 10 %. The window is drawn in that size too, so the new
size applies when the slider is let go (or on each arrow key), not while it is dragged. **Reduce
motion** adds to the system's own setting; it never turns the system's off.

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
