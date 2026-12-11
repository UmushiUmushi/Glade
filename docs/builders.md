# Notes for builders

Things the last builder learned that the code does not say. One line each; add yours at the end.

- **Story tests on the planner: show the plan (2D) first.** The test browser draws 3D in software,
  which holds the page up for seconds at a time: a keyboard story on the 3D island took 68 s, and
  5 s after picking Plan from the View control (`showPlan` in
  `apps/web/src/app/menu-and-settings.stories.tsx`).
- **Story tests turn CSS transitions and animations off**, so a play step can't check that one
  runs or how long it takes. Check the attribute that switches it (`data-reduce-motion`).
- **A dialog opened from a menu row** can't give focus back by itself: the row is gone when the
  dialog closes. Give `Dialog` a `returnFocus` that finds the button that opened the menu.
- **A setting that resizes the control that changes it** (the interface size) is applied when the
  control is let go: `Slider`'s `onCommit`. Applied mid-drag, the slider moves under the pointer.
- **Pictures of the app:** run `pnpm dev`, then drive `http://localhost:5173/<game>/planner` with
  Playwright (it is installed for the story tests). Pick Plan from the View control first there too.
- **The test game in the app:** it is in the registry (`app/games.ts`, `test: true`), so it opens
  at `/_fixture/planner` and its sheet at `/_fixture/planner?map=sheet`, but the home page and the
  game picker skip it. A story outside `apps/web` imports the app as `@glade/web/src/app/...`
  (`.storybook/stories/test-game-planner.stories.tsx`).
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
  `docs/planner/media/camera-3d.webm` was made this way. A queue put in before the page loads
  keeps a whole-planner story from opening: put it in once the map shows (the viewport asks
  `requestAnimationFrame` afresh each frame). With `--ignore-gpu-blocklist` too, the build
  machine's graphics card draws the island (check `WEBGL_debug_renderer_info`), a few frames a
  second. `docs/planner/media/zoom-glide.webm` was made so.
- **Storybook's dev server reloads** its pages when anything in the worktree is written, also
  `coverage/` and `apps/web/dist/`. Don't run `pnpm build` or the tests while a script drives it.
- **Focus that came by a click:** a real mouse click leaves a button without `:focus-visible`, but
  `userEvent.click` from `storybook/test` leaves it with one, as if reached by keyboard. And once a
  key goes down, Chrome gives any focused control `:focus-visible`, so read it as the focus arrives
  (`focusin`), not in the key's handler (`watchKeyboardFocus` in `packages/viewport`).
- **A Menu is named after the button that opens it**, not its `label`: find the View control's
  menu with `findByRole("menu", { name: /Change view$/ })`.
- **React Aria's `Toolbar` and Tab in a story:** on Tab it moves the focus to its last button and
  lets the browser go on from there, but `userEvent.tab()` goes on from the button that had the
  focus, so a story never leaves the toolbar. The mode buttons are their own toolbar with one
  button in the Tab order (`packages/planner/src/mode-buttons.tsx`); copy that for a toolbar a story
  tabs out of. `ToggleButtonGroup` is such a toolbar too: the planner's `ToolGroup` keeps it,
  takes the other buttons out of the Tab order and stops Tab before the group sees it.
- **A graphics card in the test browser:** Chromium with `--use-angle=gl-egl --ignore-gpu-blocklist`
  uses the machine's graphics card when it has one: the real-size island then runs at 60 FPS. Read
  `WEBGL_debug_renderer_info` in the page to see which one drew it.
- **Matching a reference shot:** fit the camera to points picked by hand in the shots (a
  projection with the world's bend, and least squares), several shots at once with one layout.
  Free one thing per shot at a time and see which fits all of them with fewer numbers: that is how
  the game's zoom turned out to be its lens. Look at the pictures, and compare them on a grid in
  your own temporary folder, never in the repository.
- **A made-up wheel event lands on whole pixels.** Chrome rounds its `clientX`/`clientY`, and the
  map's box can sit at a fractional x, so a wheel "at the middle" is up to half a pixel off and a
  zoom to the limit there drifts sideways. To compare zoom limits, check that one input goes no
  further at the other's limit (`SheetZoomButtons` in `.storybook/stories/test-game-planner.stories.tsx`).
- **Pictures from a story:** open `iframe.html?viewMode=story&id=<story id>` and wait until
  `window.__STORYBOOK_PREVIEW__.currentRender.phase` is `"finished"`: the play steps are done. Add
  `&globals=theme:petit-planet;mode:dark` for a game's look. Storybook frames every story with
  24 px, so clip it off. This is how the Menu and Settings pictures were taken, logged in too.
- **A whole-screen picture from a story:** give the picture story `parameters: { frame: false }` and
  the page 1280 × 800: the picture is the app, nothing to clip. For 3D, launch Chromium with the
  graphics card (below), and press Zoom in from the script after the 3D view shows: presses in the
  play steps, before it shows, do nothing (`selection-bar-iso.jpg`).
- **The page's accessibility check runs after a story's last step.** While the problems chip shows
  a new message's title, the check fails it (`label-content-name-mismatch`: title and count run
  together). A story that ends on a new message waits for the title to close, 4 seconds.
- **On the sample island, not every item turns or deletes freely.** The bench by the town square
  can't turn (a maple stands where it would reach), and the market stalls and café tables carry
  vases and lanterns (`onSurfaces`), which go with them. The market stall at tiles (75, 80) turns
  either way; since the ramps change (#99) it carries one lantern, not two vases.
- **Pointing at a story's picture:** the 24 px frame clipped off a picture moves it: a point in
  the picture is the page's point less 24 px on each axis. Aim the mouse in page points (the map's
  box from `getBoundingClientRect`), or a copy under the pointer looks off by 24 px. In the Plan, a
  world point is on the page where `fitPlan` and `planToScreen` say, until the view is zoomed or
  slid (`.storybook/stories/petit-planet-placing.stories.tsx`).
- **3D picking and the world's curve:** the meshes are picked as built, flat; the picture bends
  them down away from the middle. `MapScene.pickAt` finds the ground where the picture shows it
  (`rayBentGround`); near the horizon the flat hit is tiles off.
- **React Aria's `Switch` drops `data-*` props** it doesn't know, so style a variant by its
  `className` (`glade-switch-lg`).
- **`textContent` joins spans without spaces:** "Library" and "Maps · Packs" read
  "LibraryMaps · Packs". Join the text nodes yourself (`textOf` in
  `packages/planner/src/main-menu.stories.tsx`). A button's accessible name joins them the same
  way, so a screen reader hears "Layers5 of 6 visible": put `{" "}` between the spans (`FoldPanel`
  in `packages/planner/src/studio-panels.tsx`).
- **A group with one button in the Tab order:** keep the focused button the one in the Tab order.
  Tab from a button that isn't goes to the next one that is, which can be in the same group. And
  React Aria's `ToggleButtonGroup` brings the focus back to the button it was left from, whatever
  the Tab order says (`ToolGroup` in `packages/planner/src/tools.tsx`).
- **Comparing frame rates:** uncapped, the FPS pill swings by a third from one run to the next.
  Time the graphics card's work per frame instead (`EXT_disjoint_timer_query_webgl2` round each
  `requestAnimationFrame`, put in with Playwright's `addInitScript`): steady to a few percent. Run
  main and the branch in turn, several times, and check that no other job's tests are drawing in
  software on the machine at the same time: they slow both. Even so one run of Iso can differ from
  the next by a tenth: take five rounds each and compare the medians.
- **A hash of a plain `varying` is noise.** A per-instance number handed to the fragment shader
  as a plain `varying` arrives a hair different at each pixel, and a hash of it (the leaf
  shape's, `gladeLeafShape`) turns that hair into a different leaf shape per pixel: a speckle
  round the leaves that looks like a shadow's dither. Pass such numbers as `flat varying`
  (`leavesVertex` in Petit Planet's `render3d/materials.ts`).
- **Pictures of the 3D look from any spot:** the render page (`packages/testkit/render/page`)
  takes a `pose` (`at`, `yaw`, `distance`, `pitch`, `fov`, `aspect`) and an hour in its `capture`
  list; serve it with Vite and open it in Chromium with the graphics card, about 10 seconds for
  three pictures. Swap one game's profile folder for main's with
  `git restore --source=origin/main --worktree -- <folder>` to take the "before" picture from the
  same spot. Not `git checkout main -- <folder>`: a builder's local `main` can be weeks old, and
  checkout stages the files. Copy your own changes aside first: putting them back from `HEAD`
  throws them away.
- **What the lawn costs in Walk:** the lawn's leaf trace is paid per pixel, and its cost follows
  the size of a lawn leaf (`leaves.lawnSize`): 0.85 cost Walk about 5% more time on the graphics
  card than main, 0.7 costs the same. Skipping cells the trace had already looked at, or leaves
  behind a whole one, saved nothing measurable. Iso is far cheaper and never moved.
- **The render goldens on Linux:** the Chromium that Playwright installs stops at once with "No
  usable sandbox" on Ubuntu 23.10 and later; Playwright adds `--no-sandbox` by itself, the render
  goldens do not. Point `GLADE_CHROME` at a two-line script that runs
  `~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome --no-sandbox "$@"`.
- **How even a lawn is in a picture:** the standard deviation of the luma of its green pixels over
  their mean, in boxes of open lawn with no things and no shadows in them; one shadow in a box
  doubles it. Split shadow from lit lawn in a box with Otsu's threshold on luma.
- **Where a tuft stands** is worked out twice, in the same steps: on the CPU (`tuftSize`,
  `tuftChance` in Petit Planet's `render3d/land.ts`) and in GLSL (`TUFT_PARS`), from the tuft's
  place and the camera's place along the ground. Its chance numbers come from its place, not its
  grid cell, so a real tuft and the lawn shader's at one spot agree. Change one, change both.
- **Plants and items keep the ground's tufts out** (`footings` in `render3d/objects.ts`), so a
  terrain chunk's tufts depend on them: `chunksTouched` rebuilds the terrain chunks round anything
  that moved (`footingChunks`).
- **The lawn by distance in a picture:** a row of a Walk picture meets the ground at a distance you
  can work out from the camera's height, pitch and field of view, the curve dropping the ground by
  d² / 2R. Sample the reference and Glade's picture in boxes at the same distances; that is how the
  near tint was measured (shot 3: deep to 10 tiles, light by 20).
- **A colour made lighter in OKLab** keeps its hue but looks washed out unless its chroma grows
  too: about the square root of how much lighter it got (`lawnRamp`).
- **Screen-sized lines and labels in 3D** (the grid and area lines, `three/ground-lines.ts`):
  three's `LineMaterial` copies a `resolution` given to it, so to share the canvas size hand all
  of them the same `Vector2` as `uniforms.resolution.value`. Anything drawn with `depthTest` off
  in a bent world shows through the near ground from past the horizon: hide it where the bent
  ground faces away from the camera. And the look's grade washes out a theme colour: draw such
  things after the frame (a second `renderer.render` with `autoClear` off), or give them the
  colour the grade turns into theirs (`ungraded`).
- **A pointer leaving the map in a story:** React's `onPointerLeave` comes from `pointerout`, so
  `fireEvent.pointerLeave` does nothing; send `fireEvent.pointerOut(el, { relatedTarget: body })`.
- **Ticking a Glade checkbox from Playwright:** the drawn box covers the real input, so
  `getByRole("checkbox").check()` waits forever ("intercepts pointer events"); use
  `check({ force: true })`, or click its label. Several jobs may run Storybook at once: read its
  port from its own log (6006 may be another worktree's).
- **Made-up fingers in a story:** send touch pointers (`pointerType: "touch"`) with
  `fireEvent.pointer*`, the first one `isPrimary: true`: the map starts its fingers afresh on a
  primary touch, so a second finger without it is a second finger. `fingersOn` in
  `.storybook/stories/viewport-demo.tsx` does this, one finger after another as a screen does.
- **Real fingers in a test browser:** a Playwright context with `hasTouch` and `isMobile`, then
  `Input.dispatchTouchEvent` over `context.newCDPSession(page)`. `touchEnd` takes no points and
  lifts them all. Those touches go through the browser's own scrolling and zooming, so they show
  what `touch-action` stops; made-up pointer events never scroll anything.
- **A page wider than a phone** (the planner, until its phone layout): a finger's scroll moves
  `visualViewport` (`offsetLeft`, `offsetTop`), not `scrollX` / `scrollY`, so check both. And
  `position: fixed` sticks to the wider page, not to what the phone shows.
- **The walk figure moves in a frame**, not with the drag: read `figure()` after the next frame
  (`stats().frames` has grown), or read `sceneCamera()`, which moves at once.
- **A story at a phone's size:** give the story `parameters.viewport.options` (a name, and
  `styles: { width: "390px", height: "844px" }`) and `globals: { viewport: { value: <name> } }`;
  the Vitest addon then sizes the test browser to it (`page.viewport`), so the app's own size
  check picks the phone layout. Without one a story test runs at 1200 × 900. Add
  `parameters: { frame: false }` to drop the 24 px frame, or the page scrolls by 48 px whatever
  the app does (`packages/planner/src/phone.stories.tsx`).
- **A made-up finger in a story:** `fireEvent.pointerDown` with `pointerType: "touch"` needs a
  `width`, a `height` and a `pressure`: without them React Aria takes the press for a screen
  reader's and waits for the click instead. `fireEvent` from `storybook/test` returns a promise:
  await it, or lint fails (`press` in `packages/planner/src/phone.stories.tsx`).
- **Hover is for a mouse only:** after a tap a phone sends made-up mouse events, and its "mouse
  left" closed the flyout the tap had just opened (only a real finger showed it; a story's click
  did not). Flyouts take `onPointerEnter`/`onPointerLeave` when `pointerType` is "mouse". To test
  it, send `pointerOut`/`mouseOut` with a `relatedTarget`: React makes its enter and leave from
  those, so `fireEvent.mouseLeave` does nothing (`TapUsesOrOpensItsFlyout`).
- **A long press that names a control** is in the shared `Tooltip` (`watchLongPress`): every
  control with a tooltip gets it, with no extra element round the button, because CSS rules like
  `.glade-panel-grow > *` style a button by being its parent's child.
- **A story that reads the planner's map waits for it:** the map comes from the editor worker a
  moment after the page renders, so `getByRole("img", { name: /map, new and empty/ })` straight
  after the render finds nothing. Use `await canvas.findByRole(...)`.
- **A story that sets something up before the page renders** (its own way to the editor worker)
  takes `mount` in its play steps and renders the page itself: `play: async ({ mount, args }) =>
{ const canvas = await mount(<App {...args} openEditor={open} />); }`
  (`apps/web/src/app/editor-worker.stories.tsx`).
- **The editor worker can't import `app/games.ts`:** that file brings a stylesheet and each
  game's look, and a worker has no document. The worker's games are in `app/game-edits.ts`
  (profiles and ops only); a test keeps the two lists the same.
- **A killed worker says nothing.** `worker.terminate()`, or the browser killing it, makes no
  `error` event on the page: only its silence shows. An uncaught error inside it does make one,
  and that event also reaches the page's own catch-all unless its handler calls
  `preventDefault()`.
- **A real worker in a test:** name the file `*.browser.test.ts` (project `browser`) and start it
  with `new Worker(new URL("./x.worker.ts", import.meta.url), { type: "module" })`; the test
  browser serves it like the app does. No game has ops yet, so
  `apps/web/tests/editor/board.ts` adds made-up ops to the test game's board.
- **Time on a ticking clock:** a timeout counted in ticks (the bridge looks every 500 ms) is up
  to one tick short unless the part of the tick that had gone by when the wait began is taken
  off. The real-browser test found a worker replaced after 4.9 s, not 5.
- **One `TabPanel` for many tabs** (the item drawer's): give it `key={tab}` as well as `id={tab}`.
  React Aria keeps a panel by its id, so one panel whose id changes leaves the chosen tab's
  `aria-controls` naming a panel that isn't there, and axe fails the story.
- **The `react-hooks/refs` lint reads `props.someRef` as reading a ref during render**, even in
  `ref={props.field}` or `useImperativeHandle(props.ref, …)`. Take the ref out of `props` first
  (`const { field, ref } = props`) and the same code passes.
- **A new story file in `.storybook/stories/`** was not picked up by a running `pnpm storybook`:
  its id was missing from the index (`/index.json`) until the server restarted.
- **A speed test's number:** Vitest prints a passing test's `console.log` only with
  `--silent=false` (`GLADE_PERF=1 pnpm exec vitest run packages/testkit/edit --silent=false`).
- **Timing on a shared machine:** check `uptime` first. Other jobs' headless Chrome made one
  transaction swing from 7 ms to 30 ms. Judge the fastest of many runs, quote the median of a
  quiet one.
- **An edit on the real-size island costs its rules, not its ops:** the op and the draft take
  0.4 ms, one check of the changed area about 7 ms, because every local rule still walks all 460
  items and 600 plants. Faster edits need the rules to find things by area.
- **Every named export of a stories file is a story** to Storybook (CSF): a constant exported for
  a sheet's options shows up as a broken story. Keep such constants unexported. And Storybook's
  dev server does not add the stories of a file it already knows: restart it after adding one.
- **The land's colours are written as they look in the noon sun**, not as base colours: the
  chain works them back with the noon light (`chain.asLit`). The lawn's greens are base colours
  (the table), so `greens.ts` hands them over through the chain at noon (`litInSun`); a new base
  colour on the land goes in the same way. A style with no `asLit` (the flat test lawn) takes
  base colours: there they go in as they are.
- **The light chain is written three times, and they must agree:** as plain numbers
  (`packages/render/src/light.ts`, where the tests are), as GLSL for every material
  (`glade_light_pars` in `packages/three/src/light.ts`), and in a game's own land shader (Petit
  Planet's `gladeLandLit` in `render3d/land.ts`). Change one, change all three.
- **The host patches a material before the game does.** It puts `glade_light_pars` before
  `<common>` and its chain code before `<opaque_fragment>`, so a game's patch of the same marker
  lands after the chain's functions and may call them. A game that looks shadows up its own way
  defines `GLADE_OWN_SHADOW` with its own `getShadow`, right after `<shadowmap_pars_fragment>`. A
  game uniform named like one of the chain's fails to compile with "redefinition": the chain's
  tone curve is `uToneCurve` because Petit Planet has a `uTone`.
- **A colour drawn to show as written must pass `shown()`** (`packages/three/src/post.ts`: the
  sky, the grid lines, unlit materials). The tone curve comes last and darkens dark colours, so a
  colour put into the scene as it is comes out darker than written.
- **A picture is one step of 255 off the plain numbers at most.** The picture is kept in 16-bit
  numbers until the tone curve, about 0.05 % rough. The check value `#bfe756` is drawn `#bfe755`.
  Tests that read a picture allow one step.
- **"Before" pictures of a change that spans the host and a game:** unpack the old commit beside
  the job, `git archive <commit> | tar -x -C <temp folder>`, run
  `pnpm install --offline --frozen-lockfile` there, and serve its render page. Chromium flags
  that draw on the graphics card here: `--no-sandbox --use-angle=gl-egl --ignore-gpu-blocklist`.
- **A cliff's cap rounds at most half its depth:** `cushionProfile` caps both its top rounding
  (`cushion.radius`) and its tuck at half of `depth`. A `radius` above that only moves where the
  lawn's own stamps start, not the cap's round. For a fully round cap bring both to `depth / 2`.
- **Leaves at a cliff's foot face the camera**, so seen from above a leaf's top leans back into the
  face by its radius × sin(pitch). A row nearer the face than that is cut off by the face and never
  reaches over its foot. Raise the row (the second number of `leaves.foot`) instead of pushing it out.
- **GPU time when other jobs share the graphics card:** one setup's median GPU time per frame
  swung from 5.8 to 9.6 ms between runs. Contention only adds time, so compare main and the branch
  in turn over several rounds by the median of each run's 10th percentile: steady to about 1 %.
- **The app's 3D picture never holds still** (cloud shadows drift), so two reads of the scene canvas
  differ even when nothing changed. In a story, read the scene itself: wrap
  `MapScene.prototype.setLayers` to find the page's scene, then `scene.debug().layerGroups`
  (`.storybook/stories/petit-planet-layers.stories.tsx`). For pixels, `MapScene.capture` in a
  `*.browser.test.ts` is still: a picture with a layer hidden equals, pixel for pixel, the map
  without those things (`packages/testkit/three/layers.browser.test.ts`).
- **A story on the 3D island is slow because of its frames, not its size.** In the test browser each
  frame of the island costs about a second of the page's time, back to back, whatever the canvas
  size, so every click waits for several frames: a story with four clicks ran past 90 s in CI. When
  a story reads the scene, not its picture, slow the page's frames down while it reads (`frameEvery`
  in `.storybook/stories/petit-planet-layers.stories.tsx`): the 3D stories there went from 90 s to 4 s.
- **Zoom in in Iso, from where the view starts:** every press of the Zoom in button goes 25 %
  closer, from the first one (the view starts inside the zoom limits since Iso went flat; before,
  the first presses moved it out). From Fit at 1440 × 900 it takes about 18 presses to the closest
  zoom.
- **Reading outlines in a story:** the hover and selection outlines are on their own canvas over the
  map (`canvas[data-layer="marks"]`), in Glade's own colours, so count the pixels of a colour round
  a spot there (`.storybook/stories/petit-planet-selecting.stories.tsx`). Move the mouse to empty
  ground first: the hover's yellow line is wider than the selection's blue and covers it.
- **The game-word check reads tests too:** `tests/boundaries.test.ts` fails a shared package's test
  file that says "plants" or another game word, not only its source. Make up neutral layer names
  there ("lights").
- **What the Pointer sees of a thing in 3D** is its `buildThing` triangles; instances drawn as
  quads that turn to the camera (leaves, lawn tufts) are left out. A game whose thing is mostly
  sprites gets a thin shape: give it a solid part to be picked by.
- **React's hook rules in lint are stricter than they look** (`react-hooks/refs`,
  `react-hooks/set-state-in-effect`): no `setState` straight inside an effect, and no ref read in a
  function that render might call, even one made in `useMemo` for later. Keep state you can derive
  (a count you have seen up to, not a "showing" flag set by an effect), make timers in an effect,
  and hand a ref's change out of a custom hook as a function, not the ref
  (`packages/planner/src/problems-chip.tsx`).
- **A popup inside the map that should be as wide as the map** (the phone's problems tray) uses
  `100cqw`: the map viewport is an inline-size container for that. `100vw` is the window, wrong in
  a story's frame and beside the desktop's panels.
- **A tooltip on hover in a story:** React Aria opens one on hover only once the page has had a
  pointer press (until then it can't tell a mouse from a screen reader), and its shared warm-up
  timers make a hover right after another story's flaky. Reach the control with Tab instead: its
  tooltip shows at once (`tipOf` in `packages/planner/src/viewport-hud.stories.tsx`).
- **A worker that fails at once, in a story:** `worker.dispatchEvent(new ErrorEvent("error"))` on
  the real `Worker` makes the bridge replace it straight away, as a crash would; a `terminate()`
  takes up to 10 s to be found (`AfterTheWorkerWasReplaced` in
  `.storybook/stories/petit-planet-undo.stories.tsx`).
- **The undo list lives in the bridge, not in React state:** a `transact`, `undo` or `redo`
  changes it inside the bridge's answer handler, in the worker's order. Any new edit must go through
  `bridge.transact` with its `{ label, mode }`, or Undo won't know of it.
- **An `expect` per loop step is slow on CI:** 900,000 of them took 4.5 s here and 26 s on CI with
  coverage, past the unit tests' 20 s. Keep the worst case in plain code and expect it once
  (`a tuft shrinks away…` in `packages/games/petit-planet/profile/tests/planet/lawn-look.test.ts`).
- **Tuning a colour against a shot without pictures:** work it through the chain as the shader
  does, in a unit test (`shown` in Petit Planet's `tests/planet/cliff-face.test.ts`: the written
  colour untoned, over the noon light on its face, then `chainColor` at the hour with the cap's
  shade). It lands within about 8 steps of 255 of the drawn picture, and a run takes a second
  instead of a minute.
- **A reference pose turns round the figure:** its camera always looks at the figure, so a new
  `yaw` swings the camera round it and the rest of the picture slides the other way. To bring
  something nearer the middle, move `at`.
- **A story of the whole planner, desktop or phone:** pick a view, open a folded panel and find
  the item drawer with `.storybook/stories/planner-steps.ts`. The desktop has View tabs and panels;
  the phone has a View menu and the toolbox sheet, and the steps find either.
- **The render page draws 256, 512, 768 or 1024 wide only** (`RENDER_SIZES`); any other size falls
  back to 512 without a word. A capture script that reuses an output folder must delete the old
  files first, or a failed capture leaves last run's picture in place.
- **A chance number on the GPU without `sin`:** `fract(sin(…) * 43758.5)` differs between graphics
  cards and from JavaScript. The sky's stars and clouds use a sine-free hash (`skyHash` in
  `packages/render/src/sky.ts`, in 32-bit numbers with `Math.fround`), so a test can say which
  stars a view holds and the drawn picture agrees.
- **Time a frame's work, not the frame:** a timer query begun at one `requestAnimationFrame` and
  ended at the next measures the wait for the screen too (16.7 ms at 60 Hz, whatever is drawn).
  Wrap each callback instead (`window.requestAnimationFrame = (cb) => raf((t) => { begin; cb(t);
end; })`) and add up the queries of one frame: about 6 ms for Walk's Shot 1.
- **See-through water shows what was hidden under it.** Petit Planet's sea was one disc under the
  whole island, a little under a river's surface, so it showed blue through the river; it now starts
  under the beach's sand, half the beach's width in from the map's edge. Cut exactly at the map's
  edge, it left a thin dark seam along the coast where it met the island's skirt. A cliff's shadow
  stops a little short of the wall's foot (the shadow's `normalBias`), which showed as a thin light
  line along a bank; no shadow falls on the bed now. Pinholes where a face meets the bed showed the
  sky; a face under water now reaches below the bed.
- **Many 3D scenes in one browser test:** the test browser draws in software, and from the third
  `MapScene` in one file the land was missing from the picture. Draw all views from one scene
  (`packages/testkit/three/water.browser.test.ts`).
- **Before-and-after pictures from a reference pose:** drive the render goldens' page
  (`packages/testkit/render/page`) with Playwright and a GPU (`--use-angle=gl-egl`), with
  `?sample=lawn&capture=[...]`, and catch the posts to `/api/capture`. The test browser frames a
  pose differently (it draws in software), so compare pictures from one place only.
- **See-through surfaces mix as light, not as paint.** The renderer blends in linear values, so 20 %
  of a light green over a dark slate came out mid-green, not darkish: Petit Planet's water covers
  4 % with its own colour. Measure the drawn picture, don't work it out in sRGB.
- **A wall and a floor that meet under water must be lit alike.** A cliff face is lit by the land's
  own light (its normal, the sun from the side); the bed by three's through the chain (from above).
  Where the face takes the bed's colour at its foot, a sunlit face was lighter than the bed and made
  a light line along the bank. Under water the face is now lit as the bed (`TERRAIN_OUT` in
  `render3d/materials.ts`). The runs check in `water.browser.test.ts` finds such lines.
- **A ref to a later sibling is not set yet** in a component's `useLayoutEffect`: React runs each
  part's layout effects and sets its refs in order, so the first sibling's effect sees `null` for
  the second's element. Measure two siblings from their parent's effect (`DeskHud` in
  `packages/planner/src/viewport-hud.tsx`).
- **Whether a wheel was taken:** `fireEvent.wheel` from `storybook/test` gives back `false` when a
  handler cancelled the event (the page won't scroll with it), `true` when it was left to the
  browser. Await it: ESLint reads it as a promise. A made-up wheel never scrolls by itself, and a
  `scroll` event comes a frame after `scrollLeft` is set, so update what follows the scroll in the
  wheel handler too (`useSidewaysRow` in `packages/ui/src/tabs.tsx`).
- **A new island has hills and ponds, but no gap:** the rules refuse a bridge (I4) anywhere on it
  until the Cliffs and Water tools exist, and a ramp (I6) except against a hill's terrace. To place
  or show them, open the planner on `showcaseGround()` from `@glade/petit-planet-catalog/showcase`
  (a stream and a raised bank), the way `.storybook/stories/petit-planet-catalog.stories.tsx` does.
- **Tests and stories place things on a new island's lawn north-west of the town** (blocks 36–74 ×
  36–70, and 62–80 × 60–82 at the town's corner), and the showcase builds there too. The new
  island's hills and ponds keep out of it (`new-island.test.ts` checks it stays flat). For a test
  about level ground everywhere (the Iso projection), use `flatIsland()` from
  `@glade/petit-planet-profile/samples`.
- **A new island's hills triple its 3D triangles** (cliff faces and their grass lips): the test
  browser, drawing in software, took twice as long over a story that stayed in Iso on it (79 s for
  `PreviewKeepsThePanels`, against a 150 s limit). A story that checks controls and not the 3D
  picture shows the Plan first (`showPlan` in `apps/web/src/app/app.stories.tsx`). A cliff's corner
  costs far more triangles than a straight run: round ellipses for the hills cost a fifth more than
  the squarer ovals they have now (`SQUARENESS` in `new-island.ts`).
- **A tooltip in a whole-planner story:** the tooltip waits 600 ms, which leaves `findBy`'s default
  1 s only 400 ms, and CI's coverage run holds the page up longer than that. Pass a long timeout
  (`SLOW`) when you wait for one there. A 1.2 s busy loop in a `setTimeout` after the hover makes
  the miss happen every time, on any machine.
- **Another worktree's Storybook may hold port 6006.** Yours then starts on the next free port
  (6007), and `localhost:6006` serves the other worktree's files: a story there never finishes.
  Read the port off Storybook's own start-up lines.
- **Something over the map that floats on a desktop** (a popup the map shows, like the selection
  bar) is covered by the Studio's cards, which sit above the map. A position check passes while it
  is covered: check with `document.elementFromPoint` at each button's middle (`uncovered` in
  `.storybook/stories/petit-planet-selection-bar.stories.tsx`).
- **A planner story after one that showed 3D** opens in 3D (the planner's first view) with
  three.js already loaded, so it draws a whole frame in software before its first step can pick
  the Plan: a minute or more on a busy machine, outside its play steps, and it times out. Put the
  stories that show 3D last in their file.
- **A 3D view from a slant must not be three's `OrthographicCamera`.** Three tells every shader
  `isOrthographic` for that class, and the looks take it to mean "the camera stands nowhere": no
  haze (`light.ts`), no lawn leaves (`gladeGroundTiles` in Petit Planet's `land.ts`). Iso tried a
  camera with no lens (#83) and read as a skewed board; it looks through a gentle lens now (#94).
  Ask a camera what it draws by its projection (`projectionMatrix.elements[15]`), never its class.
- **The middle of a 3D view is not under `controls.target`** unless the target lies on the ground:
  a target 4 units up at a 35° tilt shows ground 3 tiles farther on in the middle. Ask
  `stage.lookedAt()` for the ground in the middle of the view.
- **Measuring a tile on screen in a test:** project its corners at one height. The beach slopes, so
  a row along the real ground is not a straight line on screen even when the view is flat
  (`onLevel` in `packages/testkit/three/flat-iso.browser.test.ts`).
- **Before and after pictures from one dev server:** `git checkout <old> -- <paths>` swaps the old
  code in and Vite reloads it, but after a few swaps the dev server stopped seeing changes and
  served the last code it had. Check what it serves before you trust a picture
  (`curl localhost:<port>/@fs/<file>`), or start it again.
- **Dark pictures of the app:** a new browser context with `colorScheme: "dark"` shows the planner
  dark, as Settings starts on Match system; no Settings clicks needed. A script that imports
  `playwright` finds it only from inside the worktree (its `node_modules`), not from a temp folder.
- **A tooltip after a key, in Playwright:** React Aria shows a tooltip on hover only when the last
  input was a pointer. Press a key (Escape) and then `hover()`, and no tooltip comes: click
  something first.
- **Stories and saving:** the app keeps maps in memory unless `maps` is passed. A story that needs
  the browser's real IndexedDB passes `browserMaps(indexedDB, <a name of its own>)`, so no two
  stories share what they keep, and a "reload" is a new `<App>` with a new store over that name
  (`.storybook/stories/petit-planet-saving.stories.tsx`).
- **The test game's board takes things** only with a catalog that has a `thing` entry; the
  registry's is empty (`apps/web/tests/saving.browser.test.ts` passes its own).
- **Pictures with the player in them:** `MapScene.capture` shows the figure only for a request with
  a `pose` (or the live Walk view); a `pose` with a high `pitch` (about 40) is an Iso-like shot
  with the figure, at `pose.at` in tiles. A throwaway page like `packages/testkit/render/page`
  with its own doc and Playwright's Chromium takes them; delete the page after. Playwright's
  ffmpeg can't read PNG: make a JPEG in the page (`canvas.toDataURL("image/jpeg")`).
- **A night colour fitted in Walk is bluer from Iso.** Walk's near lawn takes the near tint, a
  green, and Iso's never does: a night green that made Walk's lawn as blue as shot 14 made Iso's
  a swimming pool. Fit on both. And the lawn table is only 40 % of the way from dusk to night at
  the Night stop (21:00), so a night column alone barely moves the Night picture.
- **Reading a reference shot's colours:** Playwright's ffmpeg cannot turn a JPEG into raw pixels.
  Draw it on a canvas in Playwright's Chromium and read `getImageData` in boxes given as shares of
  the width and height, so the same boxes fit Glade's picture of another size.
- **Another job's Storybook may hold port 6006.** `pnpm storybook` then takes the next free port
  and says so only in its log ("Local: http://127.0.0.1:6007/"); a script aimed at 6006 drives the
  other worktree's code, which may fail with a 500. Read the port from the log. To stop yours, kill
  the `node …/storybook/dist/bin/dispatcher.js` whose `/proc/<pid>/cwd` is your worktree.
- **Turning the Iso view in a script:** a right-button drag turns it (0.4° a pixel; a drag to the
  left of 50 px turns north 20° towards the right of the screen), and a left drag on empty ground
  slides it. The Base catalog's "One of each in Iso" story is a ready island with a one-level bank.
- **A game's facts in the web app's tests:** `apps/web` may not import a game's packages, tests
  included (ESLint). Take the map from the registry (`games` in `app/games.ts`) and make up the
  catalog entries a test needs in the test itself (`apps/web/tests/editor/paths.browser.test.ts`).
- **Speed numbers on the build machine swing with its load:** other jobs share it, and moving one
  item on the real-size island (`GLADE_PERF=1`) took a median of 10 ms in one run and 24 ms in
  another. Time a new op against that move in the same run, not against a fixed number of ms
  (`packages/testkit/edit/paths.test.ts`).
- **A second mouse button pressed during a drag comes as a `pointermove`**, not a `pointerdown`:
  Chrome sends no new pointerdown while a button is held, so a right press mid-drag shows only as
  `buttons & 2` on the next move (`rightHeld` in `packages/viewport/src/use-camera-input.ts`). A
  story makes one with two pointermoves (`rightClick` in `petit-planet-moving.stories.tsx`).
- **To check where an outline is on a canvas, take the box round its pixels**, not a count of
  pixels near a spot's edge: spots half a tile apart share their top and bottom edges, so a count
  finds the copy on both (`copyIs` in `.storybook/stories/petit-planet-moving.stories.tsx`).
- **Text on a float uses the float's own colours.** A game may keep a float (cream in Petit
  Planet) the same in dark while `ink` and `alert` turn light for dark cards; Glade's own float
  turns dark. So words on a float take `on-float` or `alert-on-float`, never `ink` or `alert`, and
  a new text colour on a surface gets its pair in `TEXT_PAIRS` (`packages/ui/src/theme/contrast.ts`).
- **CI stops at installing Chromium** with "Unable to locate package fonts-…": the runner is
  broken, not the change. Its package list (`apt update`) reached only packages.microsoft.com, not
  Ubuntu's archive. Run the failed job again (`gh run rerun <id> --failed`); it passes on another runner.
- **Framing a map through a lens:** the middle of the range of camera places that keeps every
  corner in the picture is not the place that puts the map in the middle of it: near corners move
  more on screen than far ones. Centre by what shows, then step the camera in (`lensFit` in
  `packages/three/src/pick.ts`).
- **What blotched the lawn from far off** was mostly its own two greens (`gladePattern` in Petit
  Planet's `land.ts`), not the clouds' shadows: with the clouds' strength at 0 in the look, the whole
  island in Iso still showed big light and deep green patches. The pattern now fades far off
  (`pattern.far` in `look/planet.json`). Test a change to one with the other turned off.
- **In 3D `viewport.pointAt` finds the island's ground only:** over the sea it gives null, so a sweep
  of points across the view hits only where the island shows (`flat-iso.browser.test.ts`).
- **A dev server of your own:** another job may hold ports 5173 and 3000. Start the server with
  `PORT=<n> pnpm --filter @glade/server exec tsx src/main.ts` and the web app with
  `GLADE_SERVER=http://127.0.0.1:<n> pnpm --filter @glade/web exec vite --port <m> --strictPort`.
- **The sample island is made again now and then** (the ramps, #99, did): what stands where changes
  with it, such as the things on the market stall. A story that counts things on the island reads
  the count from the map at its start, not a number written in.
- **The `browser` tests and the stories share one Chromium**, and one GPU process: while a 3D
  browser test draws in software, a story's page gets no frame at all, for as long as they
  overlap. A story's first wait for frames allows a minute (`framesReported` in
  `.storybook/stories/viewport-demo.tsx`); a longer 3D test file there lengthens the stall.
- **`[` and `{` in a story's keys:** `userEvent.keyboard` reads them as the start of a key name, so
  `"["` fails with "Expected key descriptor". Double them: `"[["` types one `[` (`]` and `}` are
  plain). The paint tools' size keys are tested so (`PathsBrushOptions` in `app.stories.tsx`).
- **A click on the chosen button of a `ToolGroup`** reaches React Aria as an empty selection, so
  `onChoose` never hears it. The rail's paint tools need that click (it gives the Pointer back):
  `onChooseAgain` gets it.
- **Cropping or comparing pictures:** Playwright's own ffmpeg reads no PNG or JPEG and has no
  `hstack`, and there is no Python imaging library. Load the pictures in a Playwright page instead
  (an `img` scaled with CSS, `image-rendering: pixelated`, in a clipped box) and take a screenshot.
- **Pictures of the sample island in the whole app:** a new map in `pnpm dev` has no items, plants or paths.
  The story `Petit Planet/Planner layers`, Sample island (`iframe.html?viewMode=story&id=petit-planet-planner-layers--sample-island`),
  opens the real-size sample island in the planner, whole-screen; add `&args=layout:phone` for a
  phone at 390 × 844. The `iso-lens*.jpg` pictures were taken so.
- **A Playwright script outside the repo** (in your job's tmp folder) can't find `playwright` by
  name: import it by path, `<repo>/node_modules/playwright/index.mjs`. Don't write it into the
  repo while Storybook runs: Storybook reloads and the script times out. Chromium draws 3D on the
  GPU with `--use-angle=gl-egl --ignore-gpu-blocklist`, far faster than in software.
- **Names on the ground can't overlap:** shapes apart on the ground stay apart on screen in any
  view, Plan or Iso, so the areas' names along the edges (`edgeLabels`) each keep to their own
  row's or column's strip, and no check on screen is needed. `apps/web/tests/area-names.browser.test.tsx`
  checks it anyway, on the whole page at 1440 × 900 and on a phone.
- **A unit test near its 20 s limit in CI:** CI runs it with coverage, beside the browser tests,
  5 to 10 times slower than a laptop: a test of 2.5 s here took 10 to 23 s there. Time it with
  `pnpm exec vitest run --project unit <file> --coverage --coverage.thresholds={}`. Many tests make
  a new island, so `newDoc` stays cheap: the hills and ponds are worked out once (`new-island.ts`).
- **Deepening a colour for a shaded side:** do it in OKLab (lightness and chroma down, hue kept).
  A gamma or a saturation step in RGB turns the hue: yellow petals went orange and browns went
  red. Light the deep tone with the fill's brightness only: any of the fill's tint turned a near
  grey (stone, plaster) blue-grey by day and swung its hue at night (`item-light.ts`).
- **A second `MapScene` in a browser test file can capture all black:** after one scene drew four
  views and was disposed, the next scene's 1024-wide pose capture was black (alone it was fine).
  One scene for every picture, with `setDoc` between maps, works
  (`packages/testkit/three/items.browser.test.ts`).
- **Open ground on the real-size island, for edit tests:** blocks 34..50 of row 24 are flat, dry
  and empty at level 1. Paths and items ring the town centre on every side, so a stroke beside it
  also meets P2 and I2. A problem names cells on its rule's own grid (items: minor, paths and
  plants: major, terrain: blocks); `convertRect` from `@glade/core` turns one into blocks.
- **Aiming at tiles in a story:** the bars round the map change with the mode and the tool (the
  options bar, the Paths panel), and the map's box with them; the view keeps its middle in the
  box's middle. Measure the box each time you turn a tile into a page point
  (`.storybook/stories/petit-planet-painting.stories.tsx`).
- **Sliding the map in a story:** with the Pointer in Paths a left drag slides nothing. Take the
  Hand (`H`), slide, then take the tool back.
- **Iso frames the whole island, not what the Plan showed.** On the sample island its middle is
  the town square, where paths can't go. And each map change builds the island in 3D again: in
  software a story's 150 s holds about two of them.
- **Story tests on a busy machine:** while other jobs draw 3D (`uptime` load over 30), a few
  stories fail by timing alone, on main too: `Grid And Area Lines` (`app.stories.tsx`) reads the
  map's layer before the new island has come from the worker, `Open A Planner` waits too short,
  and a 3D story (`petit-planet-undo`, In Iso) passes 150 s. Run the file again alone before you
  chase one; to compare with main, commit, `git checkout origin/main -- <files>`, run, then
  `git checkout HEAD -- .`.
- **The view glides.** A wheel notch, a zoom or turn step, `N` and Fit ease there by the clock, for
  at most `FIT_GLIDE_MS`: in a story, `await glideLanded()` (`.storybook/stories/planner-steps.ts`)
  before aiming at where the view went; in a unit test, step the fake frames 400 ms (`run()` in
  `camera-drive.test.ts`). `vp.zoom(f, at)` and `vp.turn(deg)` without `glide` stay instant, and
  another input (a drag, a zoom) stops Fit where it is: wait for Fit to land first.
- **Frames in a 3D browser test are slow in CI.** The `browser` project runs its files at
  once, and CI draws every 3D frame in software, so a test that draws dozens of frames slows the
  3D files beside it until a test or its `afterEach` times out (`flat-iso` once drew 70 for its
  glides, and `pick-things` and `cliff-face` failed). Step a glide in a few long frames
  (`s.frame(2 * GLIDE_MS)` lands a step). Compare a file's time per run in the CI log.
- **A part floating over the map** (a bar, a panel, a control): give it `data-covers-map`, or
  Fit, with the names along the map's edges showing, puts some of them under it (`mapRoom` in
  `packages/planner`). A row with gaps that show the map takes `data-covers-map="each"`: then
  only its own children count. With the names hidden, Fit takes the whole view: the stories find
  tiles on screen with `fitPlan(bounds, size)`.
- **The whole page in a browser test:** a `*.browser.test.tsx` can render `App` itself, sized
  with `page.viewport(w, h)` from `vitest/browser`. Swap `MapScene.prototype.render` for a stub
  that only keeps `this`: 3D is laid out (`edgeNamesOnScreen`) but never drawn, so 3D tests take
  seconds, not minutes. The first run after a new import can load React twice while Vite bundles
  it ("reading 'useMemo'" of null): run it again.
- **Before and after pictures, or frame times, without leaving the branch:** commit the work as a
  WIP commit and write the parent's version of each changed file over it, with `git show` and the
  file's path after `HEAD~1:`. Then restart `vite`: its file watcher can miss such quick rewrites
  and go on serving the old modules, so a picture taken without the restart shows the new look as
  "before". `git checkout HEAD --` and the files bring the work back.
- **GPU time of one frame:** begin the timer query just before the `requestAnimationFrame`
  callback and end it just after, in the same callback. Begun in one callback and ended in the
  next, it also counts the wait for the screen and reads about 16.6 ms whatever is drawn.
- **Exact colours in front of a bright background:** the sky or the sunlit sand behind a thing
  can be bright enough to glow, and the glow lifts what stands in front of it by a few steps. A
  browser test that reads an exact colour from a low Iso view turns the glow off
  (`chain: { glow: null }`, `packages/testkit/three/items.browser.test.ts`).
- **Blend a colour table by hour in light values, not screen values.** The sea's table of the
  water's light (`seaLightAt`) blends its rows after undoing the tone curve; blended as screen
  colours, 16:30's deep sea comes out `#284446`, not the page's `#2e4a54`. The chain itself still
  blends in screen values, so a colour lit by it lands a few steps off a page value worked out the
  other way: the check-value tests allow 6 steps at 16:30.
- **Iso's sea beyond its plane is drawn by the sky.** In Iso and the top view the sky dome, below
  the horizon, draws what lies round the map (`setSurround`, `packages/three/src/light.ts`): the
  game's deep sea with the sky mirrored in it, at the sea plane's height so the clouds' shadows
  line up. The sea plane is a disc twice the map's diagonal; past it the sky goes on with the same
  colour, so there is no rim at any zoom or tilt.
- **A 3D story file holds its CI machine long after its last test.** `petit-planet-selection-bar`'s
  tests take 119 s in CI, but the next file starts 310 s after it did; and one file's time can
  differ twice over between runs (`petit-planet-undo`: 182 s, then 29 s). So Vitest's own printed
  times say little about a CI story machine: read its "Seconds each file held this machine" list,
  and share story files by that (`CI_SECONDS` in `tests/ci/split.ts`).
- **Vitest 5 merges blob reports from `.vitest/blob`**, not `.vitest-reports` as older docs say.
  To try CI's `check` on your own computer, put every machine's blob there (download the
  run's `tests-*` artifacts, replace `/home/runner/work/Glade/Glade` in them with your path) and
  run `pnpm vitest run --merge-reports --coverage`.
- **A story that fails every time, but passes after any edit to its file** (even a comment): a
  stale cache, not the code. Move `node_modules/.vite` and `node_modules/.cache/storybook` aside
  and run it again; CI starts without them.
- **Where the pointer is in 3D, in a story:** the coordinates pill shows only in the Plan, but in
  Cliffs the label by the pointer names the level under it ("Level 2 → 3"). A story that needs a
  block of some level in Iso hovers until the label says so (`InIso` in
  `.storybook/stories/petit-planet-cliffs-painting.stories.tsx`).
- **A story in 3D: keep the frames slowed to its end.** A story that slows the page's frames for
  its 3D steps and speeds them up again before its last clicks (Undo, the problems chip) or the
  accessibility check after the play steps lets software 3D starve them: Cliffs' `InIso` ran out
  of 150 s in CI that way, and takes 3 s slowed to the end. Put the speed back in `beforeEach`.
- **A press near a selected thing grabs it.** A press within a pointer's reach (8 px) of a selected
  thing moves the selection, also with a select tool in hand. A story that draws a shape starts it
  more than 8 px from the selection, or holds `Shift` or `Alt` (then a select tool always draws).
