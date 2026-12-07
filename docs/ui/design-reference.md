# The design is the reference

> **In short:** What a person sees in Glade follows the design: which controls there are, what they
> are called, where they sit, how they look and what their texts say. The other pages describe the
> design in words. Keys, gestures and rules are the docs' own. Every place where Glade differs from
> the design on purpose is in [one table](#differences-on-purpose) on this page. A difference that
> is not in that table is a mistake, in the docs or in the build.

## What the design is

One design canvas, drawn before Glade was built. It holds these screens:

| Screen in the design                    | Shows                                                                                        | Described in                                                  |
| --------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Main                                    | The planner on a desktop: side panel, map, toolbox, Menu, Share, Save As                     | [the planner screen](../planner/screen.md)                    |
| PathsMinimized                          | The planner in Paths mode with the side panel as a rail                                      | [the rail](../planner/screen.md#the-rail-collapsed-panel)     |
| CliffsAlerts                            | The planner in Cliffs mode with the problems tray open                                       | [problems](../planner/screen.md#problems)                     |
| Phone                                   | The planner on a phone: top bar, bottom sheet                                                | [phone](../planner/screen.md#phone)                           |
| ViewOnly, ReportMap                     | Someone else's map, and the Report Map window                                                | [view only](../planner/screen.md#someone-elses-map-view-only) |
| Private                                 | The page for a link to a private map                                                         | [sharing](../server/sharing.md)                               |
| Library                                 | The Library window                                                                           | [the Library](../server/sharing.md#the-library)               |
| Settings                                | The Settings window and its five tabs                                                        | [Settings](../planner/screen.md#settings-window-tabs)         |
| Builder, and one screen per state of it | The item builder: as a page, as a window, on a phone, each step, the dialogs, the small chip | [the builder](../builder/README.md)                           |

The canvas is the owner's own file: <https://claude.ai/artifact/HgSTbViXDVBYWj2fPPyNaK>. Only the
owner can open that link. Whoever can't open it works from these pages, which carry the design's
names and texts word for word, and from the pictures on the project's reference shelf.

## The rule

1. **Look follows the design.** Names, places, shapes, icons with or without words, the texts on
   buttons and in tooltips, and what a window holds are the design's.
2. **Keys, gestures and rules follow the docs.** Which key does what, what a drag does, what the
   server allows and what a game rule says were decided after the design, on purpose
   ([why these controls](../planner/behaviour.md#why-these-controls)). Where a text in the design
   names a key, Glade's text names Glade's key.
3. **Where the docs say nothing, the design holds.** Nobody fills a gap with a new control, a new
   name or a new place. When the design can't be seen and the pages don't say, the question goes to
   the owner before anything is built.
4. **A new difference needs a decision.** It gets a row in the table below, with its reason, in the
   same change that writes it into the other pages.
5. **The look is looked at again once Glade is built**, with the real thing in hand. Until then the
   table below is the whole list.

Example: the design draws four buttons on the selection bar (Rotate left, Rotate right, Delete,
More). A page that added a fifth button there without a row in the table would be wrong, however
useful the button.

## Differences on purpose

### Planner

| Where                     | The design                                                                     | Glade                                                                                                    | Why                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Viewport menu (top right) | Preview, a 2D / 3D switch, a View button in 3D (Iso, Top, Walk), Fit, Collapse | Preview, one View control (Plan, Iso, Walk), zoom **+** **−**, a compass with turn arrows, Fit, Collapse | Zooming and turning need a way without a wheel, a pinch or a twist. One control for the view, not two. |
| Actions menu              | No Move row                                                                    | **Move** is the first row for an item, a cliff, a pond and a path                                        | Moving a thing needs a way without a drag.                                                             |
| Selection bar, on touch   | Four buttons                                                                   | While a thing is carried: Rotate left, Rotate right, **✓**, **✕**                                        | Nothing follows a finger, so putting a thing down needs a button.                                      |
| The Camera tool           | A drag turns the view around its middle                                        | A drag slides the map. A right drag turns the view.                                                      | A gesture, decided with the other controls. The name and the icon are the design's.                    |
| A click on an item card   | Shows the card's **•••**                                                       | Takes the card in hand (Place); the **•••** shows on the card in hand                                    | A gesture: placing by clicks, without a drag.                                                          |
| Texts that name a key     | "Hold Shift to swap", "Rotate left ([)", "Redo (Ctrl+Y)" and others            | The same texts with Glade's keys: "Hold Space for the Camera", `Shift + R`                               | The keys were changed on purpose.                                                                      |
| Problems tray             | One kind of message                                                            | Two kinds: problems (red alert disc) and notes (blue info disc). A repeat counts up ("×3").              | "12 blocks skipped" is not a broken rule. Repeats of one rule would fill the tray.                     |
| Hover in Cliffs           | Nothing drawn                                                                  | Brush and Eraser name the change by the pointer: "Level 2 → 3"                                           | Heights are hard to read from above.                                                                   |
| Phone                     | No view-only screen and no Report Map window drawn                             | The desktop's, laid out for the phone                                                                    | The design left them out; they are needed.                                                             |

### Menu and Settings

| Where                           | The design                                                                          | Glade                                                                                   | Why                                                                                   |
| ------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Menu, app row                   | Four icons without words                                                            | Each icon has its name under it                                                         | An icon alone had to be guessed.                                                      |
| Menu, logged out                | **Log In** and one sentence                                                         | The same, and a **Library** button                                                      | A logged-out person's maps are kept on the server too, so there is a Library to open. |
| Settings → Appearance, the size | "Viewport UI scale", 75 % to 150 % in steps of 25, for the controls on the map only | **Interface size**, 70 % to 130 % in steps of 10, for the whole interface               | The design's sizes read too big on a desktop screen; one slider sizes everything.     |
| Settings → Account, logged out  | One card with **Log in**                                                            | The same, and **Delete my data**                                                        | A logged-out person's maps are kept on the server, so they can be deleted.            |
| Settings → Keybindings          | 24 shortcuts in four groups, with the design's keys                                 | Glade's keys, in the groups of the [full key map](../planner/behaviour.md#full-key-map) | The keys were changed on purpose.                                                     |
| Settings → Debugging            | "Logs never include your password."                                                 | The sentence is left out                                                                | Glade has no passwords.                                                               |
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

| Sliding a part | By a drag only | Also without a drag; how is open (Q-52) | Nothing in Glade needs a drag. |
| Sample footprints and options | Sample values that break a rule | The rules hold (open: Q-53) | A rule comes from the game, not from the drawing. |

## Open

- Pictures of each screen of the design are not on the reference shelf yet. Until they are, a
  builder who can't open the canvas has only the words on these pages.
- Where the design and a rule or a missing piece meet, the question is in the
  [roadmap](../roadmap.md#open-questions): Q-43 to Q-57.
