# Testing

> **In short:** Many fast unit tests, a contract test for every game, a Storybook story for every component, end-to-end tests for every user journey, and checks for accessibility, looks and speed. All run in CI on every pull request and every push to `main`, [shared between machines](#how-ci-is-split) so the answer comes in about 8 minutes.

## The test layers

| Layer                | Tool                                                       | What it tests                                                                                                                                                                                                                                                                  | Where                             | When                                           |
| -------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------- | ---------------------------------------------- |
| Unit                 | Vitest                                                     | Planners (intent → ops), **ops**, selection maths, terrain terraces, builder layout rules, logging redaction, migrations                                                                                                                                                       | next to the code: `*.test.ts`     | Every push                                     |
| Profiles             | Vitest                                                     | Every rule has a test; the look (times of day, seasons, colours); a geometry golden of each demo map                                                                                                                                                                           | `packages/games/*/profile/tests/` | Every push                                     |
| Render goldens       | Vitest + headless Chrome                                   | Each demo map drawn by `@glade/three` at each time of day, compared within 1% of pixels                                                                                                                                                                                        | `packages/testkit/render/`        | Opt-in (`GLADE_RENDER=1`), and before releases |
| Editor               | Vitest                                                     | Patch apply and undo, transactions commit and reject, history caps                                                                                                                                                                                                             | `packages/edit/`                  | Every push                                     |
| Property             | Vitest + fast-check                                        | "After any terrain op, rule T3 holds in the changed area", "Add then Subtract the same shape = no change", "Recipe compiles to a model that passes `entryProblems`", "Any op, then undo = the map you started with", "The recording draft gives the same patch as a full diff" | `*.prop.test.ts`                  | Every push                                     |
| Game contract        | Vitest                                                     | Every game's profile, catalog, edits and UI work with the shared code, for every map type                                                                                                                                                                                      | `packages/testkit/contract/`      | Every push                                     |
| Repo guards          | Vitest                                                     | Import boundaries, game words in shared code, reference screenshots stay local                                                                                                                                                                                                 | `tests/`                          | Every push                                     |
| Pipeline integration | Vitest                                                     | The editor + the profile's rules in a real worker: actions on a real-size island map                                                                                                                                                                                           | `apps/web/tests/pipeline/`        | Every push                                     |
| Browser              | Vitest in headless Chromium                                | What needs a real browser but no story: the editor worker as a real thread, killed, hanging and crashing, replaced and loaded from the page's copy                                                                                                                             | `*.browser.test.ts`               | Every push                                     |
| Component            | Storybook + Vitest addon                                   | Every UI component and its states, with play functions for clicks and keys                                                                                                                                                                                                     | `*.stories.tsx`                   | Every push                                     |
| Accessibility        | Storybook a11y addon (axe) + Playwright axe                | No axe violations; keyboard paths work                                                                                                                                                                                                                                         | stories + `e2e/a11y/`             | Every push                                     |
| Visual               | Playwright screenshots                                     | Panels, menus, problems in each theme; viewport goldens from `MapScene.capture`                                                                                                                                                                                                | `e2e/visual/`                     | Every push (review diffs)                      |
| End-to-end           | Playwright (Chromium, Firefox, WebKit, Pixel 7, iPhone 14) | User journeys J1–J7 (J7 on the phones), sharing and copies, sign-in (a fake Google provider), builder examples, bug report                                                                                                                                                     | `e2e/journeys/`                   | Every push (sharded)                           |
| Performance          | Vitest bench + Playwright                                  | [Performance budgets](../planner/internals.md#performance-budgets)                                                                                                                                                                                                             | `bench/`, `e2e/perf/`             | Every push (warn), main (fail)                 |
| Server               | Vitest + Fastify `inject` + temp SQLite                    | Every route, ownership (a non-owner gets `404`), revisions and `409`, moving ownership on sign-in, limits, upload checks, clean-up                                                                                                                                             | `apps/server/tests/`              | Every push                                     |
| Container            | Docker + curl                                              | Image boots, `/health` is OK, app page loads                                                                                                                                                                                                                                   | CI job                            | Every push                                     |
| Manual               | Checklist                                                  | VoiceOver, NVDA, real phones, real GPU                                                                                                                                                                                                                                         | The release checklist (Phase 8)   | Before each release                            |

**Story tests run in a browser.** `pnpm test` runs three Vitest projects: `unit` (Node),
`browser` (below) and `stories` (every Storybook story in headless Chromium, with its play steps and an axe check that
fails the test). Install Chromium once with `pnpm exec playwright install chromium`.
`pnpm vitest run --project unit` skips the browser.

**Browser tests** are the third project, `browser`: files named `*.browser.test.ts`, run in the
same headless Chromium with no Storybook around them. `apps/web/tests/editor/crash.browser.test.ts`
starts real editor workers there. `pnpm vitest run --project browser` runs only these.

**3D in story tests.** The test browser draws 3D in software, not on a GPU, so it is many times
slower. Stories that draw a real-size map in 3D are tagged `!test`: they are in Storybook to look
at, and their speed is measured with a real GPU instead. Story tests check 3D on small maps.

**Speed tests are opt-in.** Shared CI machines vary too much in speed to judge a time budget, so
a test that times code runs only with `GLADE_PERF=1` (`GLADE_PERF=1 pnpm test`), and never blocks
a push. Until `bench/` exists, mark such a test with `it.runIf(process.env.GLADE_PERF === "1")`.

## Coverage targets

`pnpm test:coverage` runs every test and checks these, per package, so a well-tested package can't
hide a poorly tested one. The report is in `coverage/index.html`. CI measures coverage on each of
its machines and checks these on the whole, in its last job (below).

| Code                                                                                                       | Lines covered |
| ---------------------------------------------------------------------------------------------------------- | ------------- |
| `packages/edit`, `packages/logging`, `packages/errors`, the builder's parts engine, the planner's pipeline | ≥ 90%         |
| Each game's `edit` package, and selection rules                                                            | ≥ 90%         |
| Everything else                                                                                            | ≥ 80%         |

`@glade/three` is left out: it draws with WebGL, which Node can't run, so the render goldens check
it in Chrome instead. The thresholds live in `vitest.config.ts`. A package that needs 90% is added
to its list when the package is made (the planner's pipeline in Phase 2, the builder's parts engine
in Phase 7).

## How CI is split

CI (`.github/workflows/ci.yml`) runs on several machines at the same time, so a pull request gets
its answer in about 8 minutes, not the half hour the tests take one after the other.

```text
pull request ─┬─ lint, types and builds ──┐
or push to    ├─ unit tests               │
main          ├─ browser tests            ├─▶ check
              └─ story tests 1/5 … 5/5 ───┘
```

| Machine                | Runs                                                                | Takes about |
| ---------------------- | ------------------------------------------------------------------- | ----------- |
| lint, types and builds | `pnpm lint`, `pnpm typecheck`, `pnpm build-storybook`, `pnpm build` | 2 min       |
| unit tests             | the `unit` project                                                  | 3 min       |
| browser tests          | the `browser` project                                               | 5 min       |
| story tests 1/5 … 5/5  | the `stories` project, about a fifth of its time each               | 6 min       |
| check                  | waits for all of them, then merges their results and coverage       | 1 min       |

- **Each test machine** runs `vitest run --project <name> --coverage` with `GLADE_CI_PART` set to
  its name: a part covers only some of the code, so it holds no coverage targets. It writes its
  results and coverage to `.vitest/blob/<part>.json` (a blob report), which `check` downloads.
- **`check`** is red when any machine is red. Then it merges the reports
  (`vitest run --merge-reports --coverage`): one list of every test file and test, the coverage
  of the whole held to the targets above, and a check that every test file `vitest list` finds ran
  on some machine. `main`'s ruleset requires `check` ([CI and deploy](ci-and-deploy.md)).
- **When it runs:** on every push to a pull request (once, not once more for the branch), and on
  every push to `main`. A new push to a pull request stops its run that was still going.
- **Story files are shared by time**, not by count: a few files that draw the planner in 3D hold
  their machine for minutes each (long after their last test), the rest for seconds.
  `tests/ci/split.ts` lists the seconds the slow files take in CI (`CI_SECONDS`); every other
  file counts as 5 s. Every story machine works out the same split
  (the longest file first, each to the machine with the least time so far) and runs its share.

**Where a new test runs.** You choose by its name, as always; nothing else to do, except for a slow
story file.

| New test                                     | Runs on                        | Also                                                                                                               |
| -------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `*.test.ts` next to the code, or in `tests/` | unit tests                     | —                                                                                                                  |
| `*.browser.test.ts`                          | browser tests                  | —                                                                                                                  |
| a story file (`*.stories.tsx`)               | one of the story machines      | If the file takes more than about 15 s in CI (it shows the planner, above all in 3D), add its line to `CI_SECONDS` |
| a new Vitest project in `vitest.config.ts`   | nothing yet: `check` turns red | Add a line for it to the `tests` list in `ci.yml`                                                                  |

**A story file's seconds in CI** are at the end of its story machine's log, under "Seconds each
file held this machine", written as `CI_SECONDS` lines: copy the ones over 5 s. When one story
machine takes much longer than the others, those times are out of date: copy them from all five.

**One machine's part on your own computer:** `pnpm vitest run --project stories --shard=2/5`.
**Another story machine:** add a line to the `tests` list in `ci.yml` and make every story line's
`--shard` read `<n>/<new count>`.

**Property tests** use fast-check and are named `*.prop.test.ts`. Example:
`packages/core/tests/space.prop.test.ts`.

## Test data

| Fixture                                                                                            | Use                                                                               |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| A real-size island and its made-up catalog (`samples/maps/island.json`, made by `samples/island/`) | Integration, perf and visual tests; the test kit's `large` sample                 |
| The `_fixture` game                                                                                | Shared code tested with no real game. Its `sheet` map has only a 2D view.         |
| The profile's samples (`@glade/petit-planet-profile/samples`)                                      | Made-up items and sample maps, including homes. For tests only, never in the app. |
| Small hand-made maps (one per rule)                                                                | Each problem and fix tip                                                          |
| Old format files                                                                                   | Each migration step                                                               |

The island is made by a seeded generator in Petit Planet's `samples/island/`: hills, ponds, roads,
18 houses, gardens, a town square, about 460 items and 730 plants, with 0 problems under every rule.
Its test checks the saved file still matches the generator; `UPDATE_GOLDENS=1 pnpm test island`
rewrites it after the generator changes. The render page draws it with `?sample=large`.

## A test example

```ts
// packages/games/petit-planet/edit/src/maps/planet/plans/furniture.test.ts
it("plans one move op per selected item", () => {
  const ctx = fakeContext({ selection: ["chair-1", "chair-2"] });
  const plan = planItems({ kind: "MoveSelection", dx: 2, dy: 0 }, ctx);
  expect(plan).toEqual(
    ok({
      label: "Move 2 items",
      ops: [
        { op: "move", id: "chair-1", dx: 2, dy: 0 },
        { op: "move", id: "chair-2", dx: 2, dy: 0 },
      ],
    }),
  );
});
```

## Definition of done for a feature

- [ ] Unit tests for its logic.
- [ ] A story for each new component, with play tests.
- [ ] No axe violations; keyboard path works.
- [ ] Log events added to the registry.
- [ ] Error codes added to the registry, with user text.
- [ ] An end-to-end test if it is a user journey.
- [ ] Guide page written or updated.
