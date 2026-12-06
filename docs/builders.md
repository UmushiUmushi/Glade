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
- The real-size island in 3D takes tens of seconds a frame in the default headless browser.
  Chromium with `--use-angle=gl-egl` draws it on the CPU's many cores and is far quicker.
