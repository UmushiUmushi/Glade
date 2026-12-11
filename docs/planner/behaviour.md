# How the planner behaves

> **In short:** Pick what to work on (the mode, in the top bar) and a tool (on the tool rail). Each input has one job ([controls](#controls)). Select things by clicking or with a select tool. Drag what is selected to move it. Every tool shows what it will do before it does it, wherever a pointer can hover. Bad moves glow red and snap back. Every action is one undo step.

## Controls

> **In short:** Each input has one job, in every mode and every view. The left button (one finger,
> or `Enter` at the keyboard cursor) uses the tool in hand. The wheel, the middle and right buttons,
> `Space` and two fingers move the view. `Shift` means more, `Alt` means less, `Esc` steps back.
> Every tool shows what it will do before it does it, wherever a pointer can hover. Every action has
> a way without dragging, a way without holding a key, and a way by keyboard.

### What each input does

| Input                                                     | Job                                                                                                               | Example                                                      |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Left button · one finger · `Enter` at the keyboard cursor | Uses the tool in hand                                                                                             | A click on a chair with the Pointer selects the chair.       |
| Double-click · double tap, with the Pointer               | Selects everything connected                                                                                      | A double-click on a fence post selects the whole fence line. |
| Right click · long press (500 ms) · `Shift + F10`         | Opens the actions menu. A right click does so with any tool in hand; a long press with the Pointer or the Camera. | A right click on a tree selects the tree and opens its menu. |
| Right drag                                                | Turns and tilts the view (Iso and Walk)                                                                           | Drag right: the island turns.                                |
| Wheel · pinch                                             | Zooms towards the pointer                                                                                         | The tile under the pointer stays under the pointer.          |
| Middle drag · two fingers · `Space` + drag                | Slides the map, with any tool                                                                                     | While painting, hold `Space`, drag, let go, paint on.        |
| `Shift`                                                   | More: adds to the selection. In a stroke: keeps it straight.                                                      | `Shift` + click a second chair: both are selected.           |
| `Alt`                                                     | Less: takes from the selection. In a stroke: flips the tool.                                                      | `Alt` + drag with the Brush erases.                          |
| `Ctrl` (`⌘` on a Mac)                                     | Commands: undo, copy, paste                                                                                       | `Ctrl + Z` undoes.                                           |
| `Enter`                                                   | Confirms: puts down what is carried                                                                               | `Enter` drops what the keyboard cursor carries.              |
| `Esc`                                                     | Steps back one thing                                                                                              | `Esc` during a drag puts the thing back.                     |
| `Delete` · `Backspace`                                    | Removes the selection                                                                                             |                                                              |

- The same input gives the same result in the Plan and in 3D, with a mouse, a finger, a pen or the
  keyboard cursor. A pen works like a mouse where it can hover, and like one finger where it can't.
- **While something is under way** (a drag, a stroke, a half-made shape, or a thing carried by
  Place, paste or Move), a right click cancels it and opens no menu. On touch, a second finger
  cancels the drag or the stroke under the first finger and then moves the view; a carried thing or
  a half-made shape that waits is not touched by two fingers, and **✕** cancels it.
- **A carried thing comes first.** Until it is put down or cancelled, the left button puts it down,
  whatever tool is in hand. Afterwards the tool from before is in hand again.
- **Sizes of presses.** A drag starts after 4 px (8 px for a finger). A double-click uses the
  system's own double-click time; a double tap is two taps within 300 ms and 22 px. These
  distances, the 22 px reach of a finger and the 48 px edge band are screen pixels; sizes of
  controls are interface pixels ([interface size](../ui/README.md#game-theme)).
- **Where the keyboard is.** A click or a tap on a button, a card, a swatch or a slider leaves the
  keyboard on the map, so single keys and `Space` go on working. The keyboard stays on a control
  only when it was reached by keyboard (`Tab`, `F6`, arrows) or when it is a field to type in. A
  control that has the keyboard gets `Enter`, `Space` and the arrow keys first. A menu or a dialog
  takes the keyboard while it is open, and gives it back to where it was when it closes.

### Moving the view

The map has up to three views: **Plan** (2D, from above, north up), **Iso** (3D, from above at
an angle, the island flat, north up when it opens) and **Walk** (3D, the game's own camera: close behind a small figure that stands on the map). A map type with one view shows no view control. A map opens in the
view it was last seen in; a new map opens in Iso, or in the Plan on a device that can't run 3D.

| Input                                             | Does                                                                                                                                                                              |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Camera tool: left drag, or one finger             | Slides the map: the ground under the pointer follows the pointer.                                                                                                                 |
| Pointer: drag on what is not selected             | Slides the map too ([the Pointer](#the-pointer)).                                                                                                                                 |
| Middle drag · two-finger drag (trackpad or touch) | Slides the map, with any tool.                                                                                                                                                    |
| Hold `Space`                                      | The Camera while held, from any tool. Let go to get the tool back.                                                                                                                |
| `W` `A` `S` `D` · arrow keys                      | Slide the view forward, left, back, right, while held.                                                                                                                            |
| Wheel · trackpad pinch · pinch                    | Zoom towards the pointer. (Settings can switch the wheel to slide the map.)                                                                                                       |
| `+` (or `=`) / `-` · the zoom buttons             | Zoom one step (25 % closer or farther), on the middle of the view. A key held down goes on zooming.                                                                               |
| Right drag                                        | Iso and Walk: turns the view around its middle, and tilts it up and down.                                                                                                         |
| Two-finger twist                                  | Iso and Walk: turns the view round the ground between the fingers (Walk: round the figure), once they have turned 10°. It does not tilt.                                          |
| `Q` / `E`                                         | Iso and Walk: turn the view left / right, while held.                                                                                                                             |
| The compass's **◀** **▶**                         | Iso and Walk: turn the view one step (45°) per click.                                                                                                                             |
| `N` · a click on the compass needle               | North up again.                                                                                                                                                                   |
| `F` · Fit                                         | Shows the whole map, or the selection when there is one. In Iso it also turns north up and tilts back to 50°.                                                                     |
| `Z` · the View control                            | `Z`: Plan ↔ the last 3D view used (Iso the first time). The control offers Plan, Iso, Walk.                                                                                       |
| `P` · Preview                                     | Hides every panel. The Camera is in hand: the view moves, nothing can be changed, and tool keys, mode keys and menus do nothing. Leaving Preview gives back the tool from before. |

- **A drag slides the ground**, in every view. Example: drag left in Iso and the island slides left;
  the view keeps its angle.
- **Right click or right drag?** A right press that moves less than 4 px is a click and opens the
  actions menu. One that moves more is a drag: it turns and tilts the view, and no menu opens.
- **North stays up in the Plan.** There a right drag, a twist, `Q`, `E` and `N` do nothing, and the
  compass's arrows are greyed.
- **Limits.** Tilt: from straight down to 15° above the ground. Zoom: from the whole map with a
  margin of 10 % of the view, to 4 tiles across the view.
- **Speed.** A held key slides the view half its width per second. A turn key turns 90° per second.
- **Zooming and turning glide.** A wheel notch, a zoom button or key, a compass arrow, `N` and
  Fit ease to where they go instead of jumping: a zoom or a turn step in about 200 ms, Fit in
  350 ms, fast at first and slowing to a stop. Notches add up: each one moves where the view is
  going, and it glides on from where it is, never starting over. A glide eases into a zoom limit
  and stops there; it never goes past and back. `Q` and `E` ease in and out. A pinch and fingers
  follow the fingers at once, and a drag during Fit stops it where it is. A click during a glide
  picks what is under the pointer at that moment. With Reduce motion on (the system's, or
  Settings'), every zoom and turn jumps. Example: three quick notches of the wheel are one smooth
  zoom, three notches in. [A recording](media/zoom-glide.webm) shows the sample island in the
  Plan and in Iso: a notch, three quick notches, the zoom button, Fit, two turn steps, `N`.
- **In Walk** a small figure stands on the ground and the view follows close behind it, as the
  game's camera does ([the 3D look](../look/README.md#walk-is-the-games-camera)). Picking Walk
  stands the figure on the tile in the middle of the view, facing the way the view looked. `W` `S`
  walk the figure forward and back, `A` `D` step sideways, at the figure's own speed; the zoom
  moves the view nearer to the figure or farther from it, and never walks it; a turn looks around
  the figure; `N` turns it to face north; a drag slides the ground, and the figure with it; and Fit
  glides to the selection, or to the middle of the map, at the game's own zoom.
- **Iso is a calm tabletop view, Walk is curved** ([the viewport](screen.md#viewport)). Iso opens,
  and Fit comes back, north up and square to the screen, looking down at 50° through a gentle lens
  (35° from the top of the picture to the bottom), with the whole island filling the view and 4 %
  of it left round the island where it is tightest. The ground does not fall away: a row of tiles
  is a straight line however the view is turned, tilted or zoomed, and the far edge is a little
  narrower than the near one, so the eye reads which side is far. Example: open a new island on a
  laptop, and its far edge is about two thirds as wide as its near edge. The island stays clear and the sea
  runs to every edge of the view, at every zoom and tilt: peach sand, wetter and darker toward the
  water, a sand-coloured see-through edge, mint and turquoise over the shallows, and the deep
  colour of the hour from about 12 tiles out (teal blue at noon, a dark grey-blue at 16:30). Waves
  roll in with lace foam and leave the sand shining for a moment. Tilted low, the sea mirrors more
  of the sky toward the horizon and meets it with no line or band; the sky is the same as in Walk.
  Seen whole, the lawn is one calm green:
  the clouds' shadows are faint and the lawn's light and deep areas blend into one even green far
  from the camera; close in both show whole. `Q`, `E`, the compass and a right drag turn and tilt from there.
  Pictures of the sample island at 1440 × 900: [Iso now](img/iso-lens.jpg) and [before, with no lens](img/iso-lens-before.jpg);
  on a phone: [now](img/iso-lens-phone.jpg) and [before](img/iso-lens-before-phone.jpg);
  [close in](img/iso-lens-close.jpg). The sea and the shore, new island at noon: [at Fit](img/iso-shore.jpg)
  ([before, on the pale backdrop](img/iso-shore-before.jpg)), [tilted low](img/iso-shore-low.jpg)
  ([before](img/iso-shore-low-before.jpg)), [zoomed in](img/iso-shore-in.jpg)
  ([before](img/iso-shore-in-before.jpg)); at 16:30: [at Fit](img/iso-shore-dusk.jpg)
  ([before](img/iso-shore-dusk-before.jpg)), [tilted low](img/iso-shore-low-dusk.jpg)
  ([before](img/iso-shore-low-dusk-before.jpg)), [zoomed in](img/iso-shore-in-dusk.jpg)
  ([before](img/iso-shore-in-dusk-before.jpg)).
- **Iso to Walk and back keeps the spot.** Walk stands the figure on the tile that was in the
  middle of Iso. Back in Iso, that same spot is in the middle again, as close in and as tilted as
  Iso was left, and turned the way Walk looked. After a walk, Iso looks at where the figure stands
  now.
- **`Space` is held, not pressed.** `Space` is left to a control that has the keyboard (it presses
  the button), to a field you type in, and to the
  [keyboard cursor](#the-keyboard-cursor-for-keyboard-only-use) when it is on.
- **Keys move the view while they are held**, and never while typing in a field or with `Ctrl`, `⌘`
  or `Alt`. The arrow keys, `Page Up`, `Page Down`, `Home` and `End` are left to a control that has
  the keyboard (a slider, a toolbar), which uses them itself; `F6` moves the keyboard from region to
  region, the map among them.
- **The map can't be lost:** the middle of the view always stays over the map.
- **Wheel or trackpad?** Browsers send both as the same event, so Glade reads the signs: a mouse
  wheel moves in whole notches, straight up and down; a trackpad moves by any amount, often sideways
  too. A pinch arrives as a wheel event with `Ctrl` (Safari sends its own pinch events).
- **While a thing is dragged or carried**, the wheel, `W` `A` `S` `D` and `Q` `E` still move the
  view, and the map slides by itself when the pointer comes within 48 px of the view's edge: faster
  the nearer the edge, at most as fast as a held key.

### The tool in hand

One tool is in hand at a time: the **Pointer** (`V`), the **Camera** (`H`), a select tool, one of the
mode's paint tools, or **Place** (an item card that was clicked). The one in hand is highlighted
where it lives: on the [tool rail](screen.md#tools), or, for a card, in the item drawer.

- A map opens with the Pointer in hand.
- **A mode change never arms a tool.** The tool in hand stays if the new mode has that tool too
  (Brush, Eraser and Cut are in Paths, Cliffs and Water; Fill is in Paths and Water); otherwise the
  Pointer takes over.
  Sizes, the path type, the cut type, and in Items mode the drawer's tab and search, are remembered for each
  mode; the tool is not. Example: with the Pointer in Items mode, press `3`. The Pointer is still in
  hand, so the next click selects and changes nothing.
- A tool key does nothing in a mode that has no such tool.
- Clicking the paint tool in hand again, or the card in hand again, puts it down: the Pointer is in
  hand. Clicking the Pointer, the Camera or a select tool in hand again does nothing.
- **`Esc` steps back one thing at a time:** it cancels what is under way (a drag, a stroke, a
  half-made shape, a carried thing); else it closes what is open (a menu, a flyout, the tray, a
  dialog); else it leaves Preview; else it puts the card in hand down; else it clears the
  selection; else it puts the tool down. Enough presses always end at the Pointer with nothing
  selected.
- A button acts when it is let go. Sliding off it before letting go does nothing.

**Cursors** show what a press will do.

| Tool in hand            | Where                                 | Cursor                                                                               |
| ----------------------- | ------------------------------------- | ------------------------------------------------------------------------------------ |
| Pointer                 | Over what a drag would move           | Four arrows (`move`)                                                                 |
| Pointer                 | Over what is selected but can't move  | `not-allowed`                                                                        |
| Pointer                 | Anywhere else                         | The arrow (`default`)                                                                |
| Any                     | While a drag slides or turns the view | The closed hand (`grabbing`)                                                         |
| Camera, or `Space` held | Over the map                          | The open hand (`grab`)                                                               |
| Select tools            | Outside the selection                 | `crosshair`; Glade draws a small **+** or **−** beside it when adding or subtracting |
| Select tools            | Inside the selection                  | Four arrows (`move`)                                                                 |
| Paint tools             | Over the map                          | The tool's own drawn cursor, and the outline of what it would change                 |
| Place, paste, Move      | Over the map                          | The see-through thing itself                                                         |

The hand always means "the view moves". The four arrows always mean "this thing moves".

### The Pointer

**It picks what you see.** In 3D, a click picks the thing the pointer touches on screen: a roof
picks the house, a tree top picks the tree. The ground counts only where nothing stands. The paint
tools look through items and plants: a stroke starts on the land, water or path whose top or side
the pointer touches, even where a thing stands.

**What a click selects** depends on the mode. A double-click (or the Magic tool) selects everything
connected:

| Mode   | Click                                            | Double-click, or Magic                                                                             | Empty ground (one click selects nothing) |
| ------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Items  | The item or plant                                | The connected items of the same kind (a fence line)                                                | Where no item or plant stands            |
| Paths  | The connected tiles of the same path type        | All connected path tiles, of any type. On empty ground: the connected flat area where paths can go | Where no path lies                       |
| Cliffs | One flat level: the connected land at one height | Everything that shares a cliff face (the mountain)                                                 | Land at the map's most common height     |
| Water  | The connected water at one level (a pond)        | The whole connected water, with its waterfalls                                                     | Dry land                                 |

- **Small things are easy to hit.** The nearest thing within 8 px of the pointer counts (22 px for a
  finger).
- **Things on top of each other:** a click picks the thing on top (the cup, not the table). To pick
  the one under it, click a part of it that shows, or hide the layer of the thing on top.
- `Shift` + click adds the clicked thing to the selection. `Alt` + click takes it out. Without a
  held key: the **Add** and **Subtract** buttons in the options bar, with Select in hand.
- A click on empty ground clears the selection. With `Shift` or `Alt` held, or Add or Subtract on,
  it leaves the selection as it is.
- In the Plan a thing is picked by its footprint; where footprints overlap, the smaller is on top.
- **A hidden layer can't be selected**, by any tool, and the paint tools don't change it. A
  selected thing whose layer is hidden is no longer selected or outlined.
  Example: hide Plants to click the bench behind the trees. The rules still count hidden things, and
  hidden things that stand on land still come along when the land moves or is deleted; a note counts
  them.
- **Hover** outlines the thing a click would select, and the thing's name shows as a tooltip.

**The actions menu** (right click, long press, **•••**) is for the selection when the press is on
it. On a thing outside the selection, the press selects that thing first. On empty ground, the menu
offers Paste. The menu's rows are in [the screen page](screen.md#selection-bar-and-actions-menu).

**One rule for a drag.** A drag moves what is selected. Any other drag slides the map. One
exception, for speed: with a mouse in Items mode, a drag that starts on an item selects the item and
moves it at once.

| The press lands on                      | A drag does             |
| --------------------------------------- | ----------------------- |
| A selected thing, or inside a selection | Moves the selection     |
| An item, with a mouse, in Items mode    | Selects it and moves it |
| Anything else                           | Slides the map          |

- A thing that comes along with a selected thing counts as selected: a drag on a cup that stands on
  a selected table moves the table.
- With `Shift`, a drag on an item (mouse, Items mode) adds it to the selection and moves all of it.
- Example, in Cliffs mode: a click on a cliff selects one level of it; a drag on that level moves
  it; a drag on any other land slides the map, so a mountain never moves by accident.
- Example, on a phone: tap a chair, then drag the chair; a drag anywhere else slides the map.

### Paint tools

Brush, Eraser, Fill and Cut ([Paths](screen.md#paths-mode),
[Cliffs and Water](screen.md#cliffs-and-water-modes), [terrain](#shaping-terrain)) share these
rules. Fill is in Paths and in Water.

1. **Preview:** before the press, the tool outlines the cells it would change there, at its size.
   Fill outlines the whole area a click would fill. In Cliffs, Brush and Eraser also name the
   change by the pointer: "Level 2 → 3". A finger can't hover, so on touch the change itself is the
   preview, and Undo takes it back.
2. **A drag paints; a click paints one spot.** The stroke is one undo step. With Fill and Cut a
   drag counts as a click where it started.
3. **Shape** (Brush and Eraser) says what a drag makes:

   | Shape     | A drag makes                                                                     |
   | --------- | -------------------------------------------------------------------------------- |
   | Freehand  | The stroke itself, at the tool's size.                                           |
   | Line      | A straight line from the press to the release, at the tool's size, at any angle. |
   | Rectangle | A filled box. The press is one corner, the release the opposite one.             |
   | Circle    | A filled circle. The press is its centre, the release its edge.                  |

   While the drag lasts, the shape shows with a dashed edge and a chip names its size ("6 × 4
   tiles"). Cells it can't change show red stripes. Letting go paints or erases it, as one undo
   step. Without a drag: click the first point, then the second. Brush and Eraser share one
   shape, as they share one size; Select keeps its own.

4. **Straight:** hold `Shift`. Freehand stays on one straight line from where it started. Line
   snaps to flat, upright or 45°. Rectangle becomes a square.
5. **Trim** (Brush only): None, Clip or Round. When a stroke ends, the new paint first joins what
   it touches of the same type, as always. Then Trim cuts the corners of the new paint that are
   outer corners of the path or the land it now belongs to, with Cut's rules (P3 for paths, T5
   for cliffs and water).
   - Trim never changes a cell the stroke did not paint.
   - Paths of the same type that touch are one path, so where new paint runs straight on into
     old paint there is no corner and nothing is cut.
   - Paths of different types are separate paths: a corner of the new paint beside another type
     is an outer corner and is cut.
   - A corner that can't be cut (a single tile, blocks not level) stays square, without a
     message.
   - Trim works with every shape. The stroke and its trimmed corners are one undo step.

   Example: Rectangle, Trim on Round, drag 6 × 4 tiles of Stone Tile beside a Brick path: all
   four corners come out round and the Brick is untouched. Drag it so that an old Stone Tile path
   continues its bottom edge: three corners come out round; the fourth is no corner any more.

6. **Flip:** hold `Alt` and Brush erases, Eraser paints, for that stroke. A flipped stroke is not
   trimmed. `Alt` does nothing with Fill and Cut.
7. **Size:** 1 to 5, for Brush and Eraser, in every mode. It sets the width of Freehand and Line.
   The slider is in the options bar; `[` makes it smaller and `]` bigger.
8. `Esc`, a right click, or a second finger during a stroke cancels it.
9. A paint tool's left drag never moves the view and never moves a thing.
10. Paint tools ignore the selection, with one exception: Fill, clicked inside the selection, fills
    the selection (in Water: its dry blocks at the clicked level). Clicked outside it, Fill fills the connected area there.
11. A paint tool does nothing on a hidden layer; a note says "Paths are hidden".
12. In Cliffs and Water every shape follows the
    [one-layer rule](#one-layer-tools-brush-and-eraser): only blocks at the level of the press
    change.

Built so far: Brush and Eraser in Paths, with a mouse or a pen, in the Plan and in 3D. Over the
map they outline, in yellow, the square of tiles a press would change, at the size in hand (`[`
and `]` resize it; an even size centres on the nearest corner). A drag shows the stroke, filled in
the picked type's colour (white for the Eraser), and never moves the view; letting go paints the
palette's picked type, or erases paths of any type, as one undo step, "paint paths" or "erase
paths". A click paints one spot. Tiles the rules refuse (the beach, water, a plant on a path that
doesn't allow plants) stay as they were, and the problems chip says why. `Esc` or a right press
during a stroke cancels it (step 8). With Paths hidden nothing is outlined or painted, and the
chip says "Paths are hidden" (step 11). In Cliffs they are built too
([one-layer tools](#one-layer-tools-brush-and-eraser)). Not yet: Shape, Straight, Trim, Flip, Fill,
Cut, the drawn cursors, touch, and Water.

| The Plan: Brush at Size 3 over the lawn                    | The Plan: a Dirt track painted, a second stroke under way                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------------- |
| ![A 3 × 3 tile outline on the lawn](img/painting-plan.png) | ![A painted track and a stroke going north](img/painting-plan-stroke.png) |

| Iso: Brush at Size 3 over the lawn                              | Iso: a Dirt track painted round a plant, a second stroke under way             |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| ![A 3 × 3 tile outline on the lawn in 3D](img/painting-iso.jpg) | ![A painted track and a stroke going north in 3D](img/painting-iso-stroke.jpg) |

### Placing, pasting and Move

Three things put a see-through copy on the pointer: clicking an item card (**Place**), pasting (also
Duplicate, which is copy and paste in one), and **Move** in the actions menu. They work the same
way.

1. The see-through thing follows the pointer, snapped to the mode's grid. It turns red where it
   can't go.
2. `R` and `Shift + R` turn it.
3. A click (or `Enter`) puts it down. On a red spot nothing is put down: the cells in the way flash,
   the problems chip says why, and the thing stays on the pointer.
4. Place keeps the card in hand, so the next click places another. Paste and Move end with the
   click.
5. A drag with a carried thing slides the map, as with the Pointer.
6. `Esc`, or a right click, stops. A moved thing goes back where it was. A mode without the item
   drawer puts the card down too.
7. With a mouse, a card can also be dragged from the drawer straight onto the map. Letting go on a
   red spot places nothing: the card stays in hand, as after a click on it.

On touch nothing follows a finger, so the see-through thing appears in the middle of the view. Tap
the spot where it should go, or drag it there. **✓** on its bar puts it down; **✕**
cancels. While a thing is carried, its bar shows only ⟲ ⟳ ✓ ✕. After **✓**, Place keeps the card in hand: the next tap on the map shows the next copy.

### Touch (phones and tablets)

| Gesture                                 | Does                                                                                                                                                                                   |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tap a control                           | Uses it, or opens its flyout when it has one.                                                                                                                                          |
| Long press on a control                 | Shows its name. Letting go then does not use the control.                                                                                                                              |
| Tap the map, with the Pointer           | Selects the thing under the finger. A tap on empty ground clears the selection.                                                                                                        |
| Double tap, with the Pointer            | Selects everything connected.                                                                                                                                                          |
| One finger drag on what is selected     | Moves the selection.                                                                                                                                                                   |
| One finger drag anywhere else (Pointer) | Slides the map.                                                                                                                                                                        |
| One finger, Camera                      | Slides the map once it has moved 8 px: the ground under the finger follows the finger, in the Plan, Iso and Walk.                                                                      |
| One finger, select or paint tool        | Uses the tool (draws a selection, paints).                                                                                                                                             |
| Two finger drag                         | Slides the map, with any tool, from the first pixel: the ground under the middle of the fingers follows it.                                                                            |
| Pinch / spread                          | Zooms towards the middle of the fingers, with any tool, and stops at the zoom limits. In Walk it moves the view nearer to the figure or farther, as the wheel does.                    |
| Two finger twist                        | Iso and Walk: turns the view once the fingers have turned 10°, round the ground between them (Walk: round the figure). It never tilts. The Plan stays north up.                        |
| A second finger during a drag or stroke | Cancels it and moves the view.                                                                                                                                                         |
| Long press on the map (500 ms)          | With the Pointer or the Camera: opens the actions menu. A small ring fills up to show the press. With a select or paint tool a press uses the tool at once; the menu is under **•••**. |
| Two finger tap                          | Undo (optional, off by default).                                                                                                                                                       |

A finger can't hover, so on touch: corner dots show all the time while Cut is in hand; cards are
tapped, not dragged (a drag on the drawer scrolls it); and choosing any tool cancels a half-made
shape.

- **The page behind never moves.** Every touch on the map is the map's: the page doesn't scroll or
  zoom with it, and Safari's own pinch events are cancelled there (the fingers zoom the map).
- **A twist needs 10°** before the view turns, so a slide or a pinch doesn't turn it by accident;
  from there the view turns as far as the fingers do. A pinch and a slide need no such start.
- **One of two fingers lifted:** with the Camera the other slides on at once; with another tool it
  does nothing until it lifts too. A third finger is left out.
- [A recording](media/fingers.webm) shows slide, pinch and twist in each view, in a phone-sized
  browser with touch on.

### Another way for everything

Nothing in Glade needs a drag, a held key, two fingers, a double-click or a long press. Each has a
twin.

| This                                | Can also be done by                                                                     |
| ----------------------------------- | --------------------------------------------------------------------------------------- |
| Dragging a thing                    | **Move** in the actions menu: click, then click (or tap) where it goes                  |
| Dragging a rectangle or a circle    | Click one corner (or the centre), then click the other                                  |
| Drawing a lasso                     | Click point after point; a click on the first point closes the shape                    |
| Painting by dragging                | Click cell by cell, or select an area and use Fill or Raise / Lower                     |
| Holding `Shift` for a straight line | Click cell by cell, or select a row with Rectangle and use Fill                         |
| Pinch · wheel                       | The zoom buttons · `+` `-`                                                              |
| Twist · right drag                  | The compass · `Q` `E` · the View control for the tilt                                   |
| Two-finger drag · holding `Space`   | The Camera tool                                                                         |
| Holding `Shift` or `Alt` to select  | The **Add** and **Subtract** buttons in the options bar, with Select in hand            |
| Holding `Alt` to flip a paint tool  | The opposite tool                                                                       |
| Double-click                        | The Magic select tool                                                                   |
| Long press · right click            | **•••** on the selection bar, which opens the same menu, Paste included · `Shift + F10` |
| Hover                               | Keyboard focus and the keyboard cursor show the same names and outlines                 |
| Any pointer at all                  | The [keyboard cursor](#the-keyboard-cursor-for-keyboard-only-use)                       |

Where a system keeps a key or a gesture for itself (`Alt` + drag on some Linux desktops, the middle
button, `Page Up` on a laptop without that key), the twin still works.

### Why these controls

| Decision                                                                 | Reason                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A drag slides the ground in every view                                   | Maps and city builders work this way, and one move should not mean two things.                                                                                                                                                                                                                                                                                                                   |
| A right drag turns and tilts                                             | The usual second gesture on 3D maps and in building games. It leaves the left button to the tool.                                                                                                                                                                                                                                                                                                |
| Hold `Space` for the Camera                                              | It is the "hand" key in drawing and design apps. It frees `Shift`.                                                                                                                                                                                                                                                                                                                               |
| The tool is called **Camera**; its icon is a hand                        | The design's name, and the name people use for it ("camera mode"). It slides the map; the view turns with a right drag.                                                                                                                                                                                                                                                                          |
| `Shift` is more, `Alt` is less                                           | `Shift` + click adds in file managers, design apps and most games. One meaning each, for selecting and for painting.                                                                                                                                                                                                                                                                             |
| `R` rotates, `[` `]` size the brush                                      | Rotating is done all the time, so it gets a letter every keyboard has. `[` `]` are harder to reach on some keyboards, so they keep the smaller job, which also has a slider.                                                                                                                                                                                                                     |
| A drag moves only what is selected                                       | A click selects a connected piece in Paths, Cliffs and Water, so a stray drag would move a mountain. A finger can't hover. Mobile building games work this way.                                                                                                                                                                                                                                  |
| The Pointer picks what you see                                           | Picking the ground cell behind a tall thing selects something the person did not click.                                                                                                                                                                                                                                                                                                          |
| A click selects one flat level in Cliffs                                 | "Everything that shares a cliff face" is most of a terraced island. One level is also what the Brush and the Eraser change.                                                                                                                                                                                                                                                                      |
| Double-click and Magic select the same                                   | One idea ("everything connected") with a quick way and a visible way.                                                                                                                                                                                                                                                                                                                            |
| One selection, not "picked" and "selected"                               | Two kinds of selected thing made copy, the menu and the mode change hard to predict.                                                                                                                                                                                                                                                                                                             |
| A hidden layer can't be selected or painted                              | Nobody should change a thing they can't see.                                                                                                                                                                                                                                                                                                                                                     |
| The map fills the window; the controls float on it (the Studio layout)   | Three cards (a side panel, the map in a frame, a toolbox under it) felt blocky and stuffy, and left the map about 62 % of a 1440 × 900 window. A cosy builder shows the whole island; an art program keeps its tools at the edges. Three directions were drawn and this one was picked (Q-58).                                                                                                   |
| One rail for every tool, and one bar for the options of the tool in hand | Tools in two places (Camera, Pointer and Select in a side panel; paint tools in a toolbox) made a person travel, and every option showed all the time. An earlier single row under the map was taken out as crowded, because it also held the modes, the options and the drawer's search; here the modes are in the top bar, the options show for one tool at a time, and the drawer is a panel. |
| The modes in the top bar, as tabs with their names                       | A mode swaps the tools and the first panel, so it sits above both. Named tabs need no guessing. The game's own builder has its modes at the top left; Glade's are top centre.                                                                                                                                                                                                                    |
| One Shape row for Select, Brush and Eraser                               | Painting a box used to take two tools: select with Rectangle, then Fill. A shape on the brush does it in one drag, and the same four words on every tool are learnt once (Q-59).                                                                                                                                                                                                                 |
| Trim on the Brush only, and only on new paint                            | A stroke should never change something the person did not draw. The Eraser removes; it does not reshape what is left. One corner at a time stays Cut's job (Q-60).                                                                                                                                                                                                                               |
| Flat in the Plan and in Iso, curved in Walk                              | The planet's curve is hard to build on: far tiles tilt away and lines bend. Walking is where the curve reads well (Q-61).                                                                                                                                                                                                                                                                        |
| No Camera button on the desktop                                          | A drag on empty ground with the Pointer slides the map, and `Space` gives the Camera from any tool (Q-64).                                                                                                                                                                                                                                                                                       |
| A mode change never arms a tool                                          | A remembered Brush made the first click after a mode change paint, when the Pointer had been in hand a moment before.                                                                                                                                                                                                                                                                            |
| Brush and Eraser in every paint mode                                     | The design has one set of paint tools, so a tool keeps its name, its key and its place from mode to mode. In Cliffs the Brush adds a layer of land and the Eraser takes one off.                                                                                                                                                                                                                 |
| **Raise / Lower** in the actions menu, as a slider                       | The design's place for it, and the selection bar stays the same four buttons in every mode. `Page Up` and `Page Down` do the same without the menu and without a drag.                                                                                                                                                                                                                           |
| Place, paste and Move work the same                                      | Three ways of carrying a thing had three sets of rules.                                                                                                                                                                                                                                                                                                                                          |
| A click leaves the keyboard on the map                                   | Otherwise `Space` and the single keys stop working after every click on a button.                                                                                                                                                                                                                                                                                                                |
| A tap uses a control                                                     | Tap-to-see-the-name made every action two taps. A long press shows names on phones and tablets.                                                                                                                                                                                                                                                                                                  |
| Another way for everything                                               | A pinch, a twist, a drag, a held key and a timed press each shut someone out (WCAG 2.1.1, 2.5.1, 2.5.7).                                                                                                                                                                                                                                                                                         |
| The corner tool is called **Cut**; "mode" means one thing                | Cut is the design's name. Cutting to the clipboard is a key only (`Ctrl + X`), so no button and no menu row shares the name. Three different things were called a mode.                                                                                                                                                                                                                          |
| What a person sees follows the design                                    | The design was drawn as one whole. Changing the look piece by piece gave surprises. The keys and gestures on this page were changed on purpose and stay. The look is looked at again once Glade is built ([the design is the reference](../ui/design-reference.md)).                                                                                                                             |

**Left out:** one row that holds every tool (above); level arrows on the selection bar
(**Raise / Lower** is in the actions menu); Fill in Cliffs; Duplicate, Cut, "Place more"
and "Paint with this" as rows of the actions menu (Duplicate and Cut are keys); a list of the things
under the pointer in the actions menu; a "Show me" button on a problem; Select all (a Rectangle dragged over the map
does the same, and on a full island "everything" is rarely what is wanted); a Paste button in the
panel (Paste is in the actions menu); double-click to zoom (a double-click selects everything connected); keys for tilt, and
tilt on touch (the Plan, Iso and Walk views cover it); a second top view in 3D (the Plan shows the
same); marquee-select by dragging the Pointer on empty ground (that drag slides the map; `M` is one
key away); a second click to reach the thing underneath (it would clash with the double-click).

## Selecting

### The basics

1. There is one **selection**. The Pointer and the select tools all make it; there is no separate
   "picked thing". Copy, delete, rotate, the selection bar and the actions menu always act on it.
2. **Set** replaces it. **Add** joins it. **Subtract** cuts from it. The three buttons are in the
   options bar's [Select part](screen.md#select), for a finger or for someone who can't hold a
   key. So is **Clear selection**.
3. Holding `Shift` adds for one stroke or one click. Holding `Alt`/`⌥` subtracts for one.
4. In Items mode each selected thing gets a blue outline. In Paths, Cliffs and Water the selected
   area gets a dashed blue edge. With the ruler on, its size shows on the edges ("6 × 4 tiles").
5. To clear it: `Esc`, the **Clear selection** button, or a click on
   [empty ground](#the-pointer) with the Pointer.
6. A drag that starts inside the selection moves it, with the Pointer or a select tool in hand
   ([Moving things](#moving-things)). With a select tool, a drag that starts outside draws a new
   shape, and a drag with `Shift` or `Alt` held, or with Add or Subtract switched on, always draws.
7. Shapes need no drag: with Rectangle or Circle, click one corner (or the centre), then click the
   other. With the Lasso, click point after point; a click on the first point closes it.
8. There is no Select all. `Ctrl + A` does nothing on the map, and does not select the page's text.
9. A hidden layer can't be selected ([the Pointer](#the-pointer)).

Built so far, in Items, with a mouse or a pen, in the Plan and in 3D: Rectangle, Circle and
Freehand. A drag draws the shape on the ground with a dashed blue edge and a faint blue fill, and
never moves the view: Rectangle from the press to the pointer, corner to corner; Circle round the
press, its edge under the pointer; Freehand along the pointer's path, closed back to its start.
Letting go selects every house, furniture piece and plant whose footprint the shape touches (inside
it, across its edge, or round it), never one on a hidden layer, as step 2 and 3 say, and the
selection bar shows over the result. A drag that starts on the selection (or within a pointer's
reach of it, as a click picks) moves it, unless `Shift` or `Alt` is held or Add or Subtract is on
(step 6). `Esc` or a right press during the drag cancels the shape: the selection stays as it was.
Until shapes by two clicks come (step 7), a click with Rectangle, Circle or Freehand selects what it
picks, as the Pointer's click does. Not yet: Magic, shapes by two clicks, selections in Paths,
Cliffs and Water, touch, the drawn **+** and **−** by the cursor, and the keyboard cursor.

| The Plan: a Rectangle under way                                                       | The Plan: a Freehand loop under way                                                                  |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| ![A dashed blue box over a bush and two benches](img/shape-select-plan-rectangle.png) | ![A dashed blue freehand loop round a flower barrel and a stool](img/shape-select-plan-freehand.png) |

| Iso: a Rectangle under way, west of the square                                            | Iso: let go, everything it touched selected, the bar over it                                         |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| ![A dashed blue box on the ground west of the town square](img/shape-select-iso-drag.jpg) | ![The trees, houses and fences it touched outlined in blue, the bar above](img/shape-select-iso.jpg) |

### What each tool selects, per mode

| Mode       | Pointer click                                                                                              | Double-click, or Magic                                                                              | Lasso / Rectangle / Circle                                                                                                                                                     |
| ---------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Items**  | The item or plant.                                                                                         | All connected items of the same kind (e.g. a whole fence line).                                     | Every house, furniture piece and plant whose footprint touches the shape.                                                                                                      |
| **Paths**  | The connected path tiles of the same type.                                                                 | All connected path tiles, of any type. On empty ground: the connected flat area where paths can go. | Every tile in the shape where a path can go (on the map, not beach, not landmark). Empty tiles count, so you can fill them later.                                              |
| **Cliffs** | One flat level: the connected land at the clicked block's height. Nothing at the map's most common height. | Everything that shares a cliff face, plus whatever stands on it (other cliffs, items, water).       | Flat ground: the **top block** of every cell inside. With cliffs: only the cliffs that have a **cliff face** inside the shape, not the ground below. Things on top come along. |
| **Water**  | The connected water at the clicked block's level (a pond).                                                 | The whole connected water body, with its waterfalls.                                                | Every water block inside, including the edge block that makes a waterfall.                                                                                                     |

### Selected blocks (Cliffs mode)

A terrain selection picks **blocks**, not whole columns. For each cell it holds how many blocks are
selected, counted down from the top.

| What is selected         | Blocks selected in that cell                                           |
| ------------------------ | ---------------------------------------------------------------------- |
| A cliff                  | Every block of the cliff: from its top down to the ground it stands on |
| Ground (flat, or "too")  | The top ground block: 1                                                |
| A cliff, with ground too | The cliff's blocks, plus the ground block under it                     |

For one level of a mountain, "the ground it stands on" is the highest lower land next to it.
Example: a level at height 7 that stands on a level at height 5 is 2 blocks deep.

**Example:** a 3 × 3 cube, 3 blocks tall, on flat ground at level 4. Its top is level 7.

| You select                                   | Cube cells     | Ground cells    |
| -------------------------------------------- | -------------- | --------------- |
| Magic, or Pointer click on the cube          | 3 blocks each  | —               |
| Lasso over one corner column and some ground | That column: 3 | — (cliffs only) |
| The same lasso, then **Select ground too**   | That column: 4 | 1 each          |

Every terrain action works on these selected blocks: Delete removes them, lift and drop carries
them, Raise / Lower moves them.

**Things on terrain come along:** a terrain selection always includes the plants, furniture, houses and paths standing on it.

### Switching modes keeps the selection

The selection is stored as an **area** (a set of half-tile cells). In Items mode Glade also keeps
which things were selected, so a cup can be selected without the table under it. Leaving Items mode
keeps the area only; coming back selects every thing whose footprint touches the area.

Example:

1. In Cliffs mode, you lasso a mountain.
2. You switch to Paths mode.
3. The same area stays selected, but now it means "the path tiles in this area".
4. Even if there are no paths there, the selection stays. You can use Fill to fill it.
5. Moving an empty selection adds a note to the problems chip: "Nothing to move here in Paths mode".

## Moving things

### Step by step

1. Press on what is selected. With a mouse in Items mode, a press on any item selects it first
   ([one rule for a drag](#the-pointer)).
2. Move more than 4 px (8 px on touch). This starts a drag. Less than that counts as a click. So
   does a drag that ends on the cell where it started.
3. **Start check:** Glade checks if the thing can leave its place at all.
   - If not (for example, it is locked by a landmark rule): the cells that cause the problem flash red, the problems chip explains why, and nothing moves.
4. While dragging, a copy follows the pointer, snapped to the mode's grid. It stays under the
   pointer at the spot where it was grabbed; it does not jump to its middle.
5. Glade checks the new spot in the background, up to 10 times a second.
   - Valid: normal look.
   - Invalid: red outline and a ⚠ icon above it.
6. Near the edge of the view the map slides by itself, so a thing can cross the whole island in one
   drag. The wheel and the view keys work during a drag too.
7. Let go.
   - Valid: the move commits. One undo step.
   - Invalid: the thing **glows red** and stays there as a proposal. Keep dragging to fix it. Moving the view leaves it there. Anything else puts it back at its **last good position**: a click elsewhere, `Esc`, another tool, another mode, undo.
   - Outside the map: the drag is cancelled.
8. `Esc`, a right click, or a second finger, at any time cancels and puts everything back.

**Without dragging:** **Move** in the actions menu picks the selection up and carries it
([placing, pasting and Move](#placing-pasting-and-move)). By keyboard:
[the keyboard cursor](#the-keyboard-cursor-for-keyboard-only-use).

The cursor shows what will happen ([cursors](#the-tool-in-hand)).

Built so far: dragging items with a mouse or a pen, in Items. A drag on an item selects it and
moves it; on the selection, it moves all of it, with what stands on it. The copy follows the
pointer in the Plan and in 3D, in half tiles (whole tiles once a tree comes along), red where the
editor worker's check refuses the spot. Let go on a free spot: one undo step, "move 1 item". Let
go on a red spot: nothing moves, the problems chip says why, and the red copy waits (steps 7 and 8
above); it goes back to where the things stand, not to a last good spot. A drag that ends where it
started is a click. `Esc` or a right press mid-drag also puts the selection back as it was before
the drag. A drag that would take only a thing on a surface (a cup on a table that isn't
selected), or one with `Alt` or Subtract on an item that isn't selected, slides the map. Not yet:
the start check, the ⚠ icon and the stripes, the cells flashing, the map sliding at the view's edge,
touch, and Move in the actions menu.

| The Plan: the chair dragged two tiles west                    | The Plan: the chair dragged onto a maple, red                    |
| ------------------------------------------------------------- | ---------------------------------------------------------------- |
| ![The chair's copy two tiles west of it](img/moving-plan.png) | ![The chair's copy in red on the maple](img/moving-plan-red.png) |

| Iso: the chair dragged west                              | Iso: the chair dragged onto a flower barrel, red                            |
| -------------------------------------------------------- | --------------------------------------------------------------------------- |
| ![The chair's copy west of it in 3D](img/moving-iso.jpg) | ![The chair's copy in red on a flower barrel in 3D](img/moving-iso-red.jpg) |

### Which layer wins

Glade orders things as **furniture → terrain → paths**. Things higher in the list can move without caring about the ones below.

| You move      | Onto furniture                                                                         | Onto raised land                                                                                         | Onto paths                                                                     |
| ------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **Furniture** | ❌ Not allowed (overlap)                                                               | ✅ Sits on top. Must be flat and dry.                                                                    | ✅ Allowed. Plants only on paths that allow plants.                            |
| **Terrain**   | ❌ Not allowed where furniture stands (unless that furniture is part of what you move) | Lift and drop: the piece replaces the land. Sculpt (later): merges ([Shaping terrain](#shaping-terrain)) | ✅ The paths under it are erased. A note says how many. Undo brings them back. |
| **Paths**     | Allowed (paths can run under items, if rules allow)                                    | ✅ Paths go **on top** of land (must be flat and dry)                                                    | Replaces the old path there                                                    |

A path can never end up **under** a terrain block.

## Shaping terrain

> **In short:** Four ways to change terrain. The one-layer tools (**Brush** and **Eraser**, in Cliffs and in Water) add or remove one layer,
> stopping at every edge. **Raise / Lower** moves a selection of land or water up and
> down. **Lift and drop** moves a piece of land. **Sculpt** (after 1.0) lets land merge into other
> land. Everything happens live: when a change needs terraces, Glade shows them while you work and
> keeps them when you let go. There is no separate "settle" step.
>
> **The selection comes first.** Raise / Lower never changes a block outside the selection: its
> terraces are made from the selection's own edge. Moving land (lift and drop, rotate, sculpt) may
> change the ground around the piece, because the piece has to fit where it lands.

| Way                   | Control                                                  | What changes                                 | Adds terraces?                           | When a block can't change            |
| --------------------- | -------------------------------------------------------- | -------------------------------------------- | ---------------------------------------- | ------------------------------------ |
| Brush / Eraser        | Tool rail, drag on the map                               | One layer: only blocks at the stroke's level | No                                       | Red stripes on it + a problem        |
| Raise / Lower (land)  | Actions menu → Raise / Lower, or `Page Up` / `Page Down` | The selected land, by whole levels           | Yes, live, **inside the selection only** | Skipped, striped, a note counts them |
| Raise / Lower (water) | Actions menu → Raise / Lower, or `Page Up` / `Page Down` | The selected water, by whole levels          | Yes, live, **inside the selection only** | Skipped, striped, a note counts them |
| Lift and drop         | Selection → drag                                         | A piece of land moves to a new place         | Yes, live, around the piece              | The piece glows red                  |
| Sculpt (after 1.0)    | Selection → drag into land                               | Two pieces of land merge into a new shape    | Yes, live, around the piece              | The piece glows red                  |

All terrain is one height per block (0 to 8), with an optional water block on top
([Petit Planet's terrain](../profiles/petit-planet.md#per-map)).

### One-layer tools: Brush and Eraser

Cliffs mode and Water mode each have a **Brush** and an **Eraser**. Each changes
**one flat layer** per stroke. The stroke's **level** is the level of the block where you
press. Only blocks at exactly that level change. Blocks at other levels are left alone, so every
edge acts as a border.

**Example:** in Cliffs, with the Brush, you press on a block at level 2 and paint across the whole
row.

| Block  | A   | B   | C   | D   | E   |
| ------ | --- | --- | --- | --- | --- |
| Before | 1   | 2   | 2   | 2   | 3   |
| After  | 1   | 3   | 3   | 3   | 3   |

A (level 1) and E (level 3) are not the stroke's level, so they stay as they are.

1. **Size** is the brush's width only. A stroke never adds more than one level, however often it
   passes over a block.
2. A block at the stroke's level that **can't** change shows a **red striped overlay** while you
   paint, and the problems chip explains why. Examples: rule T3 (too steep), a landmark, the beach,
   part of an item standing on it, already at level 8.
3. The brush never changes other blocks to make room. No terraces.
4. Letting go commits every block that could change. The stroke is one undo step.
5. The shared paint rules hold too: the outline before the press, `Shift` for a straight stroke,
   `Alt` to flip, the size keys ([paint tools](#paint-tools)).

| Tool   | Mode   | Does                                                                                                                                                                                                           |
| ------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Brush  | Cliffs | Raises land at the stroke's level by 1. Water blocks are borders too.                                                                                                                                          |
| Eraser | Cliffs | Lowers land at the stroke's level by 1. Press on level 3: only level 3 blocks go to 2.                                                                                                                         |
| Brush  | Water  | Adds water on dry blocks at the stroke's level.                                                                                                                                                                |
| Eraser | Water  | Removes water from water blocks at the stroke's level.                                                                                                                                                         |
| Fill   | Water  | Click a dry block: water fills the connected dry blocks at that level, stopping at every edge. Clicked inside a selection, it fills the selection's dry blocks at that level. The area shows before you click. |

Cliffs has no Fill.

Built so far: Brush and Eraser in Cliffs, with a mouse or a pen, in the Plan and in Iso. Before a
press they outline the blocks of the square under the pointer that stand at the level of the block
under it, and a label by the pointer names the change: "Level 2 → 3" (Brush) or "Level 2 → 1"
(Eraser); over water there is no outline and no label. A drag marks only its blocks at the
stroke's level and never moves the view; letting go raises or lowers them by one level, as one
undo step, "raise land" or "lower land". A click changes one spot. A stroke begun on water changes
nothing. Blocks the rules refuse stay as they were, and the problems chip says why (step 2,
without the red stripes yet). `Esc` or a right press cancels. The hint reads "Raise land" or
"Lower land". Not yet: the red stripes, Shape, `Shift`, `Alt`, Cut, touch, and Water's tools.

| The Plan: Brush at Size 3 on level 2                                | The Plan: one stroke let go, level 2 is level 3                                  |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| ![Three by three blocks outlined, Level 2 → 3](img/cliffs-plan.png) | ![The level-2 blocks of the stroke raised to level 3](img/cliffs-plan-after.png) |

| Iso: Brush at Size 3 on the hillside, "Level 3 → 4"          | Iso: one stroke let go, the level-3 blocks a level up                       |
| ------------------------------------------------------------ | --------------------------------------------------------------------------- |
| ![Blocks outlined on the hillside in 3D](img/cliffs-iso.png) | ![A strip of the hillside raised one level in 3D](img/cliffs-iso-after.png) |

### Raise / Lower (land)

1. Select an area (Cliffs mode).
2. Open the [actions menu](screen.md#selection-bar-and-actions-menu) (a right click, a long press,
   or **More** on the selection bar) and choose **Raise / Lower**. A slider opens beside the menu.
   Slide the knob up or down: each step is one level, up to 3 at a time. Or press `Page Up` /
   `Page Down`: each press is one level.
3. The selected shape goes up or down by whole levels. One slide, or one key press, is one undo
   step.
4. **Nothing outside the selection changes.** If a step at the selection's edge would break the step
   limit (T3), the selection's own edge blocks are held back to make **terraces inside it**, live.
   They appear with each level.
5. Blocks that can't move are skipped and shown with stripes:
   - under items that are only partly inside the selection;
   - landmark and beach blocks;
   - blocks already at the top (8) or bottom (0);
   - blocks the step limit holds where they are.

   When no selected block can move that way, nothing moves, and a note in the problems chip says
   why.

6. A note in the problems chip counts skipped blocks: "12 blocks skipped: under items".
7. **Note:** if you lower a cliff and then raise it, it rises in the shape of the **selection**, not its old shape. Use Undo to get the old shape back.

**Example:** flat ground at level 1, step limit 3.

| You select and raise | Result                                                                                       |
| -------------------- | -------------------------------------------------------------------------------------------- |
| One block, by 4      | That block goes up 3 (the limit) and stops. No block around it changes.                      |
| A 5 × 5 square, by 6 | Its edge ring goes to 4, everything inside it to 7. The ground around the square stays at 1. |

**Items on raised ground:** when an item's whole footprint is inside the selection, its blocks move together, so it stays flat.

### Raise / Lower (water)

Water is always one block deep, on top of land. But a pond can sit low: dig a hole 3 levels deep
with the Eraser in Cliffs mode, then fill its bottom with Fill in Water mode.

1. Select water (Water mode). Magic select takes a whole water body.
2. Open the [actions menu](screen.md#selection-bar-and-actions-menu), choose **Raise / Lower** and
   slide, or press `Page Down` / `Page Up`. Each level is one step; one slide or one key press is
   one undo step.
3. **Raise:** the water goes up, and the land under it rises with it, so the water stays one block
   deep. Water can rise until it is level with the land around it (the cliff surface), never
   above. Blocks that would pass it are skipped and striped.
4. **Lower:** the water goes down, with the land under it. The banks never change: where a bank
   would be too steep (T3), the pond's own edge is held back, so the pond gets terraces inside.
5. Waterfall rules (W2, W4) are checked live too.

**Example:** a 4 × 4 pond in ground at level 5.

| Step               | Pond middle (water level)                                               | Pond edge                               | Bank |
| ------------------ | ----------------------------------------------------------------------- | --------------------------------------- | ---- |
| Start              | 2                                                                       | 2                                       | 5    |
| Raise by 3         | 5 (level with the ground: as high as it goes)                           | 5                                       | 5    |
| Raise by 1 more    | Nothing moves: the water can't pass the land around it. A note says so. | 5                                       | 5    |
| Lower to 1 instead | 1                                                                       | **2** (held back: 5 − 2 = 3, the limit) | 5    |

### Lift and drop

> Lift and drop and its live terraces are in 1.0, with no feature flag.

1. Select land in Cliffs or Water mode.
2. Drag it. Glade "lifts" the piece:
   - its heights (as steps above the ground around it),
   - its water,
   - its corner shapes,
   - everything on top (items, plants, paths).
3. The hole it leaves becomes **base level** (the most common height around the hole).
4. A see-through copy follows the cursor, snapped to blocks.
5. While you drag, Glade works out the **smallest change** to the ground around the piece that
   makes the drop valid, and shows it as see-through purple with stripes (temporary terrain):
   - steps too tall (rule T3) → add terraces;
   - waterfall face too short (W2) → widen the cliff face;
   - corner shapes that can't exist (T5) → square them.
6. Drop it. The piece replaces the land under it, and the temporary terrain becomes real, in one
   undo step. Paths under it are erased.
7. If even temporary terrain can't fix it (for example, a landmark or the beach is in the way), it
   glows red instead. Deselect to return it to its last good position.

**Example:** a long mountain. Select its tail. Drag it 6 blocks away. Now you have two mountains. Drag it only 1 block: the mountain just changes shape.

**How terraces are found (simple version):**

- Every block near the change gets a lowest and highest allowed height, so that no neighbour is more than 3 levels away.
- Glade computes these limits by spreading out from the change, one ring at a time (like ripples).
- Each block is then clamped between its limits. Blocks already inside the limits don't change.
- This is fast: one pass over a small area, well under 5 ms, so it runs on every drag update.

Raise / Lower uses the same ripples, but only inside the selection: the blocks around it are the
fixed edge, and the selection's own blocks are held back.

### Sculpt (after 1.0, research)

Sculpt lets blocks **merge into each other**, forming a new shape.

| Situation                                                                             | Result                                                                                                                   |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Drag a land piece **into** another mountain                                           | **Blend:** the two join. The taller height wins in each block. The first mountain gets shorter because its tail is gone. |
| Drag a waterfall into the **curved face** of another water mountain, and keep pushing | **Carve:** the piece's shape wins. The other mountain gets a dent and reshapes around the waterfall.                     |
| Select part of a cliff face and drag it **inward**                                    | **Push face:** the face moves inward; the blocks behind it get lower.                                                    |
| Select part of a cliff face and drag it **outward**                                   | **Pull face:** the face moves out; new blocks are added at the cliff's height.                                           |

Default: Blend for land, Carve for water. A small toggle in the actions menu changes it.

**Order of priority:** the thing you are moving always wins over the land it lands on.

> Sculpt needs research ([roadmap, Phase 9](../roadmap.md#phase-9-research-features-l-ongoing)).
> Until then, dropping land onto land replaces it (lift and drop).

## Rotate

`R` and `Shift + R`, or the rotate buttons on the [selection bar](screen.md#selection-bar-and-actions-menu),
turn a selection 90° right or left. It works in every mode.

| Mode          | What turns                                                                                                                                         |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Items         | Each selected item turns in place.                                                                                                                 |
| Paths         | The selected path tiles turn around the selection's centre, with their corner shapes.                                                              |
| Cliffs, Water | The selected piece of land turns around its centre, with **everything on it**: heights, water, waterfalls, corner shapes, items, plants and paths. |

Turning terrain works like [lift and drop](#lift-and-drop) without moving: Glade lifts the piece,
turns it, and puts it back in the same place.

1. If the turned piece needs terraces to fit, Glade adds them **live**, shown purple, and keeps
   them. Same undo step.
2. If even terraces can't make it fit (a landmark or the beach is in the way), it glows red.
   Deselect to return it to how it was.

**Example:** an L-shaped cliff with a waterfall facing east. Press `R`. The cliff turns into the
other L, the waterfall now faces south, and a tree on the cliff stays on the same block of the
cliff.

The centre is the middle of the selection's bounding box. When that falls between blocks, the
turned piece snaps to the block grid.

## Copy, paste, duplicate, delete

**Delete in Cliffs mode, worked through** (the cube from [selected blocks](#selected-blocks-cliffs-mode): top 7, ground 4):

| Selection                              | Delete does                                        | Result                                              |
| -------------------------------------- | -------------------------------------------------- | --------------------------------------------------- |
| The whole cube (Magic or Pointer)      | Each cube cell: 7 − 3 = 4                          | The cube is gone; flat ground at 4                  |
| One corner column (lasso, cliffs only) | That cell: 7 − 3 = 4                               | The corner column is gone                           |
| The same, plus **Select ground too**   | The column: 7 − 4 = 3. Each ground cell: 4 − 1 = 3 | A 1-deep hole where the corner and that ground were |
| Flat ground only                       | Each cell: 4 − 1 = 3                               | A 1-deep hole                                       |

If the result breaks a rule (a step taller than 3, say), Glade adds terraces live, as with any
terrain change.

| Action    | Keys                                              | Does                                                                                                                                                                                                                                                                  |
| --------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Copy      | `Ctrl/⌘ + C`                                      | Copies the selection, with everything in its scope.                                                                                                                                                                                                                   |
| Cut       | `Ctrl/⌘ + X`                                      | Copy, then delete. Also in the actions menu.                                                                                                                                                                                                                          |
| Paste     | `Ctrl/⌘ + V`                                      | The copy follows the pointer ([placing, pasting and Move](#placing-pasting-and-move)). Click to drop. `R` and `Shift + R` rotate it. `Esc` cancels. Terrain pastes like [lift and drop](#lift-and-drop): it replaces the land under it, with live terraces.           |
| Duplicate | `Ctrl/⌘ + D`                                      | Copy and paste in one: the copy goes straight onto the pointer, to be put down like a paste.                                                                                                                                                                          |
| Delete    | `Delete` / `Backspace`, or 🗑 on the selection bar | Items: removes them. Paths: clears them. Cliffs: removes the **selected blocks**: each cell drops by the number of blocks selected in it ([selected blocks](#selected-blocks-cliffs-mode)), with live terraces if the result breaks a rule. Water: removes the water. |

Copies also go to the system clipboard as JSON, so you can paste between browser tabs and between maps.

## The Pointer tool as a state machine

Every tool is a state machine. This one shows the Pointer tool. Every event has an answer in every state.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Hovering: pointer over a thing
    Hovering --> Idle: pointer leaves
    Hovering --> Pressed: press on what is selected (or on an item, mouse, Items mode)
    Idle --> Pressed: press inside the selection, or a finger on what is selected
    Hovering --> PressedOther: press on any other thing
    Idle --> PressedOther: press on empty ground, or a finger on a thing that is not selected
    PressedOther --> Clicked: release before 4 px
    PressedOther --> Sliding: moved 4 px
    Sliding --> Idle: release (the map moved)
    Pressed --> Clicked: release before 4 px
    Pressed --> StartCheck: moved 4 px
    StartCheck --> Blocked: can't leave its place
    Blocked --> Idle: problem shown, cells flash
    StartCheck --> Dragging: ok
    Dragging --> Dragging: move (check up to 10 per second)
    Dragging --> Cancelled: Esc, right click, second finger, or release outside the map
    Dragging --> Clicked: release on the starting cell
    Dragging --> Dropping: release
    Dropping --> Committed: valid
    Dropping --> Proposal: invalid (glows red)
    Proposal --> Dragging: press on it again
    Proposal --> SnapBack: anything else but moving the view
    Clicked --> Idle: select the thing, or clear on empty ground
    Committed --> Idle
    Cancelled --> Idle: put back
    SnapBack --> Idle: back to last good position
```

The diagram shows a plain press. On touch the distances are 8 px and there is no Hovering. A
double-click, a click with `Shift` or `Alt`, a right click and a long press are in
[Controls](#controls). A change of tool or mode during a drag cancels it.

## Full key map

Every key can be changed in **Settings → Keybindings**, except `Tab`. On a Mac, `Ctrl` means `⌘` and
`Alt` means `⌥`. Single keys work while the map has the keyboard, never while typing in a field, and
never while a dialog is open. A click on a control leaves the keyboard on the map
([where the keyboard is](#what-each-input-does)). Glade stops the browser's own action for the keys
it uses (`Ctrl + D`, `/`, `F6`). Every key goes by the letter printed on it. On a keyboard where
`W` `A` `S` `D` are not together, the arrow keys do the same job.

### Tools and modes

| Key             | Action                                                                 |
| --------------- | ---------------------------------------------------------------------- |
| `1` `2` `3` `4` | The modes: Items, Paths, Cliffs, Water                                 |
| `V`             | Pointer                                                                |
| `H`             | Camera                                                                 |
| Hold `Space`    | Camera while held, from any tool (not while the keyboard cursor is on) |
| `M`             | Select, with the Rectangle shape                                       |
| `L`             | Select, with the Freehand shape (the Lasso)                            |
| `O`             | Select, with the Circle shape                                          |
| `Y`             | Select, with the Magic shape                                           |
| `B`             | Brush (Paths, Cliffs, Water)                                           |
| `X`             | Eraser (Paths, Cliffs, Water)                                          |
| `G`             | Fill (Paths, Water)                                                    |
| `C`             | Cut (Paths, Cliffs, Water)                                             |
| `[` / `]`       | Brush size smaller / bigger                                            |
| `U`             | Ruler on/off                                                           |

### Held keys

| Key     | While selecting | With the Pointer        | While painting                 |
| ------- | --------------- | ----------------------- | ------------------------------ |
| `Shift` | Add             | `Shift` + click adds    | Keep the stroke straight       |
| `Alt`   | Subtract        | `Alt` + click takes out | Flip the tool (Brush ↔ Eraser) |

### View

| Key                | Action                                       |
| ------------------ | -------------------------------------------- |
| `W` `A` `S` `D`    | Slide the view, while held                   |
| Arrows             | Slide the view (or move the keyboard cursor) |
| `Q` / `E`          | Turn the view left / right, while held       |
| `N`                | North up                                     |
| `+` (or `=`) / `-` | Zoom in / out                                |
| `F`                | Fit (selection, or whole map)                |
| `Z`                | Plan ↔ the last 3D view (Iso or Walk)        |
| `P`                | Preview on/off                               |

### Editing

| Key                              | Action                                                                                                                                                                  |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Ctrl + Z`                       | Undo                                                                                                                                                                    |
| `Ctrl + Y` or `Ctrl + Shift + Z` | Redo                                                                                                                                                                    |
| `Ctrl + C` / `X` / `V` / `D`     | Copy / cut / paste / duplicate                                                                                                                                          |
| `Delete` / `Backspace`           | Delete the selection                                                                                                                                                    |
| `R` / `Shift + R`                | Rotate right / left: the selection, or the thing being carried                                                                                                          |
| `Page Up` / `Page Down`          | Raise / Lower: the selection goes one level up / down (Cliffs, Water)                                                                                                   |
| `Enter`                          | Confirm: put down what is carried; a click at the keyboard cursor                                                                                                       |
| `Esc`                            | Step back: cancel what is under way → else close what is open → else leave Preview → else put the card in hand down → else clear the selection → else put the tool down |
| `Shift + F10` or Menu key        | Actions menu. On a keyboard without them: `Tab` to **•••**.                                                                                                             |
| `/`                              | Search items (Items mode)                                                                                                                                               |

### Getting around the screen

| Key                     | Action                                                                                                                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `F6`                    | Jump between regions: top bar → tool rail → options bar → map → panels → view controls → the builder window, when one is open. On a phone: top bar → map → toolbox sheet → the map's corner controls |
| `Tab` / `Shift + Tab`   | Next / previous control, everywhere (on the map too). The selection bar comes right after the map.                                                                                                   |
| Arrows inside a toolbar | Move between buttons                                                                                                                                                                                 |
| `K`                     | Keyboard cursor on/off                                                                                                                                                                               |
| `F8`                    | Open the problems tray at the newest message                                                                                                                                                         |
| `?`                     | Show this key map (also **Keys** in the Guide)                                                                                                                                                       |

**Note on `Tab`:** the planner never takes `Tab`, and `Tab` can't be given to an action in
Settings. On the map too, `Tab` moves the keyboard to the next control, so a keyboard-only person
can always leave the map. `F6` is the fast way between regions. Example: the keyboard is on the map;
`Tab` moves it to the next control and the view stays as it is.

**The builder** uses the same keys for the same things ([builder keys](../builder/README.md#builder-keys)).
When a builder window is open over the planner, keys go to the one that has the keyboard: the
window after a click in it or `F6` to it, the planner otherwise. The one that has the keyboard shows
a highlighted edge.

### The keyboard cursor (for keyboard-only use)

1. It turns on when the map gets the keyboard by a key (`F6` or `Tab`), when a card is taken by
   keyboard (`Enter` on it), or when you press `K`. It turns off when you use the mouse, or press
   `K` again.
2. A square cursor shows on the map, on the current mode's grid. It first appears on the selection
   when one is in view, else in the middle of the view.
3. Arrows move it one cell, the way they point on screen (in a turned view, the nearest grid
   direction). The view follows, keeping the cursor at least 2 cells from the view's edge.
4. Screen readers hear what is under it: "X 34, Y 40. Grass, level 1. Chair."

| Key                             | With the keyboard cursor on                                                                                                                                                                                                      |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arrows                          | Move the cursor one cell                                                                                                                                                                                                         |
| `Enter`                         | A click at the cursor, with the tool in hand (below). Puts down what is carried.                                                                                                                                                 |
| `Shift + Enter` / `Alt + Enter` | A click with `Shift` / `Alt`: add / take out                                                                                                                                                                                     |
| `Shift + arrows`                | Pointer or select tool: draws a rectangle from the cursor, as a Rectangle drag would (it replaces the selection unless Add or Subtract is on). Paint tool: paints along as the cursor moves; letting `Shift` go ends the stroke. |
| `Space`                         | Picks up the selection (or the thing under the cursor, when nothing is selected). Arrows move it. `Enter` drops it. `Esc` cancels. It does not call the Camera.                                                                  |
| `Shift + F10`                   | The actions menu: for the selection when the cursor is in it, else for what is under the cursor                                                                                                                                  |

What `Enter` does, by tool: the Pointer selects; Magic selects everything connected; Rectangle and
Circle set one corner (or the centre), then the other; the Lasso adds a point, and `Enter` on the
first point closes it; a paint tool changes the cells under the cursor; Fill fills; Place puts the
item down; the Camera does nothing. With Cut in hand the cursor jumps from corner to corner that
can be shaped, and `Enter` shapes it. While the cursor carries a thing that can stand on the table
under it, it steps on the table's own small grid.

## User journeys

### J1: Place a chair (mouse)

1. Press `1` (Items mode).
2. In the Items panel, click the **Basic Furniture** tab.
3. Drag **Chair** onto the map. A see-through chair follows the pointer and snaps to half tiles.
4. Press `R` to turn it.
5. Let go. The chair is placed and selected, and the Pointer is in hand. "Undo: place chair" is now
   possible.

### J2: Place a chair (keyboard only)

1. Press `1` (Items mode). Press `/` and type "chair". Press `↓` to reach the chair card, then
   `Enter`.
2. The keyboard goes to the map and the keyboard cursor turns on, carrying a see-through chair.
3. Arrows to move it. `R` to turn it.
4. `Enter` to place. `Esc` to stop placing.

### J3: Split a mountain in two

1. Press `3` (Cliffs mode). Choose **Lasso** (`L`).
2. Draw around the tail of the mountain. Its cliff blocks and the trees on it are selected.
3. Drag the selection 6 blocks to the east.
4. While you drag, if a step is too steep, Glade shows purple temporary terraces.
5. Let go. The hole becomes base level, and the tail lands as its own mountain, with the terraces.

### J4: Paint a path and round its corners

1. Press `2` (Paths mode). Choose **Brush** (`B`). Pick a path type in the palette.
2. The **Size** slider shows in the options bar. Set it to 2.
3. Paint a path across the grass.
4. Choose **Cut** (`C`), then **Round**. Move the pointer to a corner: a dot shows that it can
   be shaped.
5. Click the dot. The corner turns round.

### J5: Raise a garden by one level

1. Press `3` (Cliffs mode). Rectangle (`M`). Drag over the garden.
2. Right-click the selection (or press **More** on its bar) and choose **Raise / Lower**. Slide the knob up one level (or press `Page Up` instead).
3. The garden rises. Items fully inside rise with it. If needed, the garden's own edge steps down to the ground around it; the ground outside never changes.
4. A note says "4 blocks skipped: under items" if some items were only partly inside.

### J6: Dig a pond and raise its water

1. Press `3` (Cliffs mode). Choose **Eraser** (`X`).
2. Press on the grass (level 5) and paint a 4 × 4 area. It drops to 4. Paint it twice more: 3, then 2.
3. Press `4` (Water mode). Choose **Fill** (`G`). Click the hole's bottom (level 2). It fills with water.
4. Press `V` (Pointer). Click the pond. Press `Page Up` twice (or choose **Raise / Lower** in the actions menu and slide up 2). The pond rises to 4.
5. Press `Page Up` once more: the pond reaches 5, level with the grass. Another press moves nothing, and a note says the water can't rise above the land around it.

### J7: Place and move a chair (phone)

1. Tap **Items** in the row of mode buttons above the toolbox sheet. Open the sheet.
2. Tap the **Chair** card. A see-through chair appears in the middle of the view.
3. Tap the spot where it should go: the chair jumps there. Tap **Rotate right** on its bar to turn it.
4. Tap **✓**. The chair is placed. Tap the card again to put it down: the Pointer is in hand.
5. Drag the map with one finger: the map slides. Pinch: it zooms.
6. Tap the chair: it is selected. Drag it two tiles: it moves. Drag anywhere else: the map slides.
7. Long press the chair: the actions menu opens.

### J8: Paint a square with round corners in one stroke

1. Press `2` (Paths mode) and `B` (Brush). Pick a path type in the Paths panel.
2. In the options bar, set **Shape** to Rectangle and **Trim** to Round.
3. Drag across the grass. A dashed box follows the pointer; its chip reads "6 × 4 tiles · Round".
4. Let go. The path is there with four round corners. `Ctrl + Z` takes the whole of it back.

## Things on tables (surfaces)

> **In short:** Some items have a top that small things can stand on: tables, stalls, counters. Drop a small thing on a table and it stays on that table. Move the table and everything on it comes along.

**What the profile says**

| Word           | Meaning                                                                   |
| -------------- | ------------------------------------------------------------------------- |
| Surface        | An item with a top grid, like a table (`surface: { w, h }` in half cells) |
| Placeable      | A small thing that can stand on a surface (`placeable: { w, h }`)         |
| Nothing stacks | An item has a surface **or** is placeable, never both                     |

**How it works in Items mode**

1. Drag a placeable item (a cup) over a table.
2. The table's top shows its own small grid. The cup snaps to it.
3. Drop it. The cup is stored on the table (layer `onSurfaces`, with the table's id).
4. Drag the cup off the table onto the ground: it becomes a normal item again, if it can stand on the ground.
5. Move or turn the table: things on it move and turn with it. One undo step.
6. Delete the table: things on it are deleted too. A note says how many. Undo brings them back.

**Rules:** S1 (only placeable things, only on surfaces), S2 (fits wholly on the top), S3 (no overlap on one top). Friendly text is in [Petit Planet's rule text](../profiles/petit-planet.md#friendly-rule-text).

**Selecting:** a click selects the thing on top. To select the table, click a part of the table that shows, or move the thing on top first.

## Homes (after 1.0)

Homes reuse everything in this section. Only these parts are new:

| Part                   | How it works                                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Wall items             | Snap to half cells across and up the wall. They don't turn. They must stay clear of doors (rule H2).                           |
| Ceiling items          | Placed from below, like floor items. They turn like floor items.                                                               |
| Wallpaper and flooring | Pick a room (click it in Decor mode), then click a swatch. One of each per room (rule H4).                                     |
| View                   | Walls hide while the view is behind them (the profile's 3D view does this), so a room looks like a doll's house from any side. |
