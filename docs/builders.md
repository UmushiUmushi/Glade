# Notes for builders

Things the last builder learned that the code does not say. One line each; add yours at the end.

- **Story tests on the planner: show the plan (2D) first.** The test browser draws 3D in software,
  which holds the page up for seconds at a time: a keyboard story on the 3D island took 68 s, and
  5 s after one click on "Switch to 2D" (`showPlan` in
  `apps/web/src/app/menu-and-settings.stories.tsx`).
- **Story tests turn CSS transitions and animations off**, so a play step can't check that one
  runs or how long it takes. Check the attribute that switches it (`data-reduce-motion`).
- **A dialog opened from a menu row** can't give focus back by itself: the row is gone when the
  dialog closes. Give `Dialog` a `returnFocus` that finds the button that opened the menu.
- **A setting that resizes the control that changes it** (the interface size) is applied when the
  control is let go: `Slider`'s `onCommit`. Applied mid-drag, the slider moves under the pointer.
- **Pictures of the app:** run `pnpm dev`, then drive `http://localhost:5173/<game>/planner` with
  Playwright (it is installed for the story tests). Switch to 2D first there too.
- **A game the app doesn't list, in the planner** (the test game): lint keeps `apps/web` from
  importing any game outside `app/games.ts`, so such a page lives in `.storybook/stories`, builds
  its `GladeGame` there and hands `<App games={[…]}>` its own list
  (`test-game-planner.stories.tsx`). The app is imported as `@glade/web/src/app/...`.
