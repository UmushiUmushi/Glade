# The design is the reference

> **In short:** What a person sees in Glade follows the design: which controls there are, what they
> are called, where they sit, how they look and what their texts say. The other pages describe the
> design in words. Keys, gestures and rules are the docs' own. Every place where Glade differs from
> the design on purpose is in [one table](#differences-on-purpose) on this page. A difference that
> is not in that table is a mistake, in the docs or in the build.

## What the design is

Two design canvases. The first was drawn before Glade was built. It holds these screens:

| Screen in the design                    | Shows                                                                                                                                             | Described in                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Main                                    | The Menu, the game picker, and the Share, Save As and Filter windows. Its layout (side panel, map card, toolbox) is replaced by the Studio canvas | [the planner screen](../planner/screen.md)                    |
| PathsMinimized                          | Replaced by the Studio canvas. Its rail is still the model for the phone's top bar                                                                | [phone top bar](../planner/screen.md#phone-top-bar)           |
| CliffsAlerts                            | The problems tray and its messages. Its layout is replaced by the Studio canvas                                                                   | [problems](../planner/screen.md#problems)                     |
| Phone                                   | The planner on a phone: top bar, bottom sheet                                                                                                     | [phone](../planner/screen.md#phone)                           |
| ViewOnly, ReportMap                     | The view-only tag and its menu, and the Report Map window. The layout is replaced by the Studio canvas                                            | [view only](../planner/screen.md#someone-elses-map-view-only) |
| Private                                 | The page for a link to a private map                                                                                                              | [sharing](../server/sharing.md)                               |
| Library                                 | The Library window                                                                                                                                | [the Library](../server/sharing.md#the-library)               |
| Settings                                | The Settings window and its five tabs                                                                                                             | [Settings](../planner/screen.md#settings-window-tabs)         |
| Builder, and one screen per state of it | The item builder: as a page, as a window, on a phone, each step, the dialogs, the small chip                                                      | [the builder](../builder/README.md)                           |

The first canvas is here: <https://claude.ai/artifact/HgSTbViXDVBYWj2fPPyNaK>.

The second canvas, the **Studio canvas**, was drawn after the planner was built, because its three cards felt blocky and stuffy (Q-58). It is the reference for the desktop planner's layout: <https://claude.ai/artifact/QduZHQrSVD2JFcAsJYq5G9>.

| Screen in the Studio canvas | Shows                                                                                              |
| --------------------------- | -------------------------------------------------------------------------------------------------- |
| Main                        | Items mode, the Pointer in hand: top bar, tool rail, options bar, the Items panel open             |
| PathsBrush                  | Paths mode, Brush in hand with Shape = Rectangle and Trim = Round, and the dashed shape on the map |
| CliffsMagic                 | Cliffs mode, Select in hand with Shape = Magic, a selection, and the problems chip                 |
| WaterCut                    | Water mode, Cut in hand                                                                            |
| PanelsFolded                | Paths mode, Select in hand, every panel folded to its heading                                      |
| ViewOnly                    | Someone else's map                                                                                 |
| Dark                        | The dark theme                                                                                     |

**Which canvas wins.** For where things sit on the desktop planner, the Studio canvas. For everything the Studio canvas does not draw (the phone, the Menu, the dialogs, Library, Settings, the private-map page, the builder), the first canvas. The Studio canvas reuses the first canvas's controls, icons and texts, so the two agree on those.

Both links are private: a
builder opens a canvas with the artifact reader, and a visitor of this repository can't. Before
building or changing anything a person sees, open the screen it belongs to and compare. These
pages carry the design's names and texts word for word, so the two should agree; where they don't,
and the [table below](#differences-on-purpose) has no row for it, ask before building.

## The rule

1. **Look follows the design.** Names, places, shapes, icons with or without words, the texts on
   buttons and in tooltips, and what a window holds are the design's.
2. **Keys, gestures and rules follow the docs.** Which key does what, what a drag does, what the
   server allows and what a game rule says were decided after the design, on purpose
   ([why these controls](../planner/behaviour.md#why-these-controls)). Where a text in the design
   names a key, Glade's text names Glade's key.
3. **Where the design says nothing, the docs fill the gap**, in the design's own style, and the
   gap is listed [below](#gaps-filled). Nobody fills a gap while building: when a page and the
   design both say nothing, the question goes to the owner first.
4. **A new difference needs a decision.** It gets a row in the table below, with its reason, in the
   same change that writes it into the other pages.
5. **The look is looked at again once Glade is built**, with the real thing in hand. Until then the
   table below is the whole list.

Example: the design draws four buttons on the selection bar (Rotate left, Rotate right, Delete,
More). A page that added a fifth button there without a row in the table would be wrong, however
useful the button.

## Differences on purpose

### Planner

| Where                         | The design                                                                                                                                                                                 | Glade                                                                                                                                                     | Why                                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| View controls                 | Plan, Iso and Walk tabs, zoom with its number, turn arrows with a north needle, Fit; the phone's design has Preview, a 2D / 3D switch, a View button in 3D (Iso, Top, Walk), Fit, Collapse | Desktop: as the Studio canvas draws them. Phone: Preview, one View control (Plan, Iso, Walk), zoom **+** **−**, a compass with turn arrows, Fit, Collapse | Zooming and turning need a way without a wheel, a pinch or a twist. One control for the view, not two.     |
| Actions menu                  | No Move row                                                                                                                                                                                | **Move** is the first row for an item, a cliff, a pond and a path                                                                                         | Moving a thing needs a way without a drag.                                                                 |
| Selection bar, on touch       | Four buttons                                                                                                                                                                               | While a thing is carried: Rotate left, Rotate right, **✓**, **✕**                                                                                         | Nothing follows a finger, so putting a thing down needs a button.                                          |
| The Camera tool               | The first canvas has a Camera button, and a drag turns the view around its middle. The Studio canvas has no Camera button.                                                                 | A drag slides the map. A right drag turns the view. The phone keeps the button; the desktop has none (Q-64).                                              | A gesture, decided with the other controls. The name and the icon are the design's.                        |
| A click on an item card       | Shows the card's **•••**                                                                                                                                                                   | Takes the card in hand (Place); the **•••** shows on the card in hand                                                                                     | A gesture: placing by clicks, without a drag.                                                              |
| Texts that name a key         | "Hold Shift to swap", "Rotate left ([)", "Redo (Ctrl+Y)" and others                                                                                                                        | The same texts with Glade's keys: "Hold Space for the Camera", `Shift + R`                                                                                | The keys were changed on purpose.                                                                          |
| Problems tray                 | One kind of message                                                                                                                                                                        | Two kinds: problems (red alert disc) and notes (blue info disc). A repeat counts up ("×3").                                                               | "12 blocks skipped" is not a broken rule. Repeats of one rule would fill the tray.                         |
| Problems, a new message       | The chip shows its title for 4 s; a bar under each message in the tray runs down while it waits to close by itself                                                                         | The chip shows its title for 4 s, paused while the pointer or the keyboard is on it; the message then waits in the tray until it is dismissed. No bar     | Decided (Q-37): a problem is never lost, and nothing counts down.                                          |
| Hover in Cliffs               | Nothing drawn                                                                                                                                                                              | Brush and Eraser name the change by the pointer: "Level 2 → 3"                                                                                            | Heights are hard to read from above.                                                                       |
| Phone, the select button      | One button, Rectangle select                                                                                                                                                               | The rail's select button: it shows the last select tool used, and a tap opens the flyout with the 4 select tools and the 3 ways to combine                | The phone's top bar is the rail laid on its side. Without the flyout a phone could not add to a selection. |
| Paint tools, Water            | Brush, Eraser, Cut                                                                                                                                                                         | Brush, Eraser, **Fill**, Cut                                                                                                                              | One click fills a dug hole with water.                                                                     |
| Phone                         | No view-only screen and no Report Map window drawn                                                                                                                                         | The desktop's, laid out for the phone                                                                                                                     | The design left them out; they are needed.                                                                 |
| Phone, item drawer            | Search and the tabs                                                                                                                                                                        | Search, the tabs and **Sort**; the count on the sheet's top line                                                                                          | Sorting is needed on a phone too.                                                                          |
| Item cards                    | A long name wraps onto a second line                                                                                                                                                       | The name on one line, ending in "…" if it is too long; the hover tip has the whole name and the footprint ("Sofa · 2 × 1 tiles")                          | The rows of cards stay even.                                                                               |
| Studio canvas, the coast      | A soft, rounded coast around a stepped sample island                                                                                                                                       | The island's real outline, once it exists (Q-62); until then the island as it is built today                                                              | The drawing only shows that the sea runs to the window's edges.                                            |
| Studio canvas, the view       | Plan, Iso and Walk switch the tab only; the picture stays a flat plan                                                                                                                      | The three views as built                                                                                                                                  | A drawing can't show 3D.                                                                                   |
| Studio canvas, narrow windows | Drawn at 1440 px only                                                                                                                                                                      | Under 1280 px: as in [screen sizes](../planner/screen.md#screen-sizes) (Q-65)                                                                             | Not drawn yet.                                                                                             |
| Studio canvas, selection bar  | Delete's bin in `#ff6b5b` on cocoa                                                                                                                                                         | `#ff7a6b` (`danger-on-strong`)                                                                                                                            | The design's red reads 4.2 : 1 on cocoa; Glade's text and icons need 4.5 : 1.                              |
| Studio canvas, selection bar  | When the selection's top is near the top of the view, the bar goes below the selection                                                                                                     | The bar stays inside the view, at its top edge (under the top bar, clear of the rail, options and panels)                                                 | The [screen page](../planner/screen.md#selection-bar-and-actions-menu) says so: the bar stays over it.     |

### Menu and Settings

| Where                           | The design                                                                          | Glade                                                                                   | Why                                                                                   |
| ------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Menu, app row                   | Four icons without words                                                            | Each icon has its name under it                                                         | An icon alone had to be guessed.                                                      |
| Menu, logged out                | **Log In** and one sentence                                                         | The same, and a **Library** button                                                      | A logged-out person's maps are kept on the server too, so there is a Library to open. |
| Settings → Appearance, the size | "Viewport UI scale", 75 % to 150 % in steps of 25, for the controls on the map only | **Interface size**, 70 % to 130 % in steps of 10, for the whole interface               | The design's sizes read too big on a desktop screen; one slider sizes everything.     |
| Settings → Account, logged out  | One card with **Log in**                                                            | The same, and **Delete my data**                                                        | A logged-out person's maps are kept on the server, so they can be deleted.            |
| Settings → Keybindings          | 24 shortcuts in four groups, with the design's keys                                 | Glade's keys, in the groups of the [full key map](../planner/behaviour.md#full-key-map) | The keys were changed on purpose.                                                     |
| Settings → Debugging            | "Logs never include your password."                                                 | The sentence is left out                                                                | Glade has no passwords.                                                               |
| Settings → Debugging, ERROR     | The level chip in pink                                                              | The chip in the delete colour (`danger`)                                                | Errors use the alert colour everywhere else in Glade.                                 |
| Settings → Debugging, a line    | Time, level and message                                                             | Time, level, the **action id** (`a_0003`) on an action's lines, and message             | An action's lines (its five steps) read together, as a report's log shows them.       |
| Settings, more options          | Not drawn                                                                           | Not placed yet (Q-30)                                                                   | Still open.                                                                           |

### Sharing and accounts

These are rules, not look. They are here because the design's texts say something else.

| Where              | The design's text                       | Glade                                                        | Why                                                     |
| ------------------ | --------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------- |
| Not logged in      | "Until then, maps save on this device." | Maps are kept on the server under a silent account           | A logged-out person can share a map and keep a Library. |
| Someone else's map | "by" and the author's name              | No author name in 1.0 (Q-28)                                 | Names need a profile and a way to moderate them.        |
| Download my data   | "We'll email" you "when it's done."     | The file downloads in the browser; Glade sends no emails     | No mail service to run.                                 |
| The link           | One address for a map                   | One address for the owner's draft and one for the shared map | A shared link never gives away the draft's address.     |
| Library card       | Five badges                             | A sixth: **Under review**                                    | The owner should see that a report hid their map.       |

### Builder

| Where             | The design               | Glade                                                                                    | Why                                                                              |
| ----------------- | ------------------------ | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| The view's corner | Undo, Redo, **Fit view** | The same, and zoom **+** **−**, turn **◀** **▶**, tilt **▲** **▼** and the Camera button | The same reason as the planner's viewport menu: no wheel, pinch or twist needed. |
| Turning a part    | Not drawn                | A turn handle on the part, and **⟲** **⟳** in the part panel                             | A part must be turned somehow, with and without a drag.                          |

| Sliding a part | By a drag only; the part panel has sliders and no position | **Position** fields at the top of the Shape tab (Q-52) | Nothing in Glade needs a drag. |
| Parts tab in the window and on a phone | No search field | A search field at the top of the tab | The `/` key needs a field to go to. |
| Spin | Smoothness, Smooth or Faceted | The same; the flutes of earlier pages are left out | The design has no control for them. |
| Sample footprints and options | Sample values that break a rule | The rules hold (Q-53) | A rule comes from the game, not from the drawing. |

## Gaps filled

Places where the design shows a thing and does not say how it works, or needs a thing it does not
draw. Each was decided in the docs.

| Where                     | The gap                                                                                 | Filled with                                                                                                                         |
| ------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Share dialog              | Visitors read a "Version note"; no screen has a place to write one                      | A field "Version note" in the Share dialog (Q-43)                                                                                   |
| Menu                      | "View Profile" has no screen to open                                                    | Opens Settings → Account (Q-44)                                                                                                     |
| Report Map dialog         | Files can be added; no number, no place to keep them                                    | Up to 3 files, images or video, 10 MB each, kept with the report (Q-45)                                                             |
| Report Map dialog         | "Include the map link and version" can be unticked                                      | The box is left out: a report always carries both (Q-46)                                                                            |
| Report reasons            | Which reasons can hide a map                                                            | "Broken" never does (Q-47)                                                                                                          |
| Library, Delete           | No question is asked; what happens to the link                                          | Undo for 10 seconds, then the link shows the private-map page (Q-48)                                                                |
| Library, Drafts           | A map shared once and made Private again                                                | A draft again (Q-49)                                                                                                                |
| Menu                      | No Save entry, so no way to make a save point                                           | Save points are left out of the first version (Q-50)                                                                                |
| Settings → Debugging      | What **Clear** clears                                                                   | The log stored in this browser (Q-51)                                                                                               |
| Options bar               | Not drawn with an item card in hand                                                     | "Place" and the item's name                                                                                                         |
| Options bar               | Not drawn with the Camera in hand (`H`, or `Space` held)                                | "Camera" and nothing else; no button on the rail is filled                                                                          |
| Hint, Water               | No hint for Fill in Water                                                               | "Click dry ground to fill it with water"                                                                                            |
| Phone, held sideways      | The phone is drawn upright only                                                         | The same parts; Undo, Redo and the save status stand left of the viewport menu, and a menu taller than the room scrolls in its card |
| Phone, problems           | The phone is drawn without the problems chip                                            | The chip left of the viewport menu, at the top; the tray under it, as wide as the map less its margins                              |
| Save status, this device  | "Couldn't save your changes" is drawn for a lost connection only                        | For a browser that can't store: "This browser can't keep changes on this device…"                                                   |
| Builder, Spin             | What Smoothness counts                                                                  | The number of sides, 6 to 48 (Q-54)                                                                                                 |
| Builder, window and phone | The outline editor, the empty-item card and the view buttons are drawn on the page only | Their places in [the bottom sheet](../builder/README.md#the-bottom-sheet) section (Q-55)                                            |
| Builder, Paint            | The second pattern colour can't be picked                                               | A tap on its swatch picks from the same ten colours (Q-56)                                                                          |
| Builder, small texts      | The outline card's title for a Push; Save with no parts; styles of smart parts          | "Push outline"; "Add a part first"; each smart part's own styles as chips (Q-57)                                                    |
