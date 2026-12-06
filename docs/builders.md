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
- **3D is loaded late.** `packages/viewport` loads `@glade/three` only when 3D is first shown, so it
  imports its types only (`import type`). Camera maths that needs three.js lives in the stage
  (`packages/three`).
- **A held key in a story:** in a story's play steps, `userEvent.keyboard("{d>}")` and a later
  `userEvent.keyboard("{/d}")` are two keyboards: the key is never let go. Make one with
  `userEvent.setup()` and use it for both.
- **One notch of a mouse wheel:** a made-up wheel event (`fireEvent.wheel`) carries a junk
  `wheelDeltaY`. To send one notch of a mouse wheel, use lines: `{ deltaY: -3, deltaMode: 1 }`.
  Playwright's `mouse.wheel` always reads as one notch, whatever the distance.
- **3D is slow without a graphics card.** The real-size island in 3D takes about 35 seconds a frame
  in the default headless browser (no graphics card). Chromium with `--use-angle=gl-egl` draws it on
  all the CPU's cores, about 4 seconds a frame.
- **Recording 3D:** to record it at that speed, capture frame by frame: replace
  `requestAnimationFrame` in the page (Playwright's `addInitScript`) with a queue you step yourself,
  take a screenshot after each step, and join the JPEGs with Playwright's own ffmpeg
  (`~/.cache/ms-playwright/ffmpeg-*/ffmpeg-linux -f image2pipe -c:v mjpeg -framerate 10 -i pipe:0 -c:v libvpx-vp9 out.webm`).
  `docs/planner/media/camera-3d.webm` was made this way.
- **Storybook's dev server reloads** its pages when anything in the worktree is written, also
  `coverage/` and `apps/web/dist/`. Don't run `pnpm build` or the tests while a script drives it.
- **Focus that came by a click:** a real mouse click leaves a button without `:focus-visible`, but
  `userEvent.click` from `storybook/test` leaves it with one, as if reached by keyboard. And once a
  key goes down, Chrome gives any focused control `:focus-visible`, so read it as the focus arrives
  (`focusin`), not in the key's handler (`watchKeyboardFocus` in `packages/viewport`).
