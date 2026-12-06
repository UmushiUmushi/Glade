# Notes for builders

Things the last builder learned the hard way, one line each. Add yours when the code could not
have told you.

- `packages/viewport` loads `@glade/three` only when 3D is first shown, so it imports its types
  only (`import type`). Camera maths that needs three.js lives in the stage (`packages/three`).
- In a story's play steps, `userEvent.keyboard("{d>}")` and a later `userEvent.keyboard("{/d}")`
  are two keyboards: the key is never let go. Make one with `userEvent.setup()` and use it for
  both.
- A made-up wheel event (`fireEvent.wheel`) carries a junk `wheelDeltaY`. To send one notch of a
  mouse wheel, use lines: `{ deltaY: -3, deltaMode: 1 }`. Playwright's `mouse.wheel` always reads
  as one notch, whatever the distance.
- The real-size island in 3D takes about 35 seconds a frame in the default headless browser (no
  graphics card). Chromium with `--use-angle=gl-egl` draws it on all the CPU's cores, about 4
  seconds a frame.
- To record 3D at that speed, capture frame by frame: replace `requestAnimationFrame` in the page
  (Playwright's `addInitScript`) with a queue you step yourself, take a screenshot after each
  step, and join the JPEGs with Playwright's own ffmpeg
  (`~/.cache/ms-playwright/ffmpeg-*/ffmpeg-linux -f image2pipe -c:v mjpeg -framerate 10 -i pipe:0 -c:v libvpx-vp9 out.webm`).
  `docs/planner/media/camera-3d.webm` was made this way.
- Storybook's dev server reloads its pages when anything in the worktree is written, also
  `coverage/` and `apps/web/dist/`. Don't run `pnpm build` or the tests while a script drives it.
