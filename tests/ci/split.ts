// How CI shares a project's test files between machines (docs/engineering/testing.md, "How CI is
// split"): by the seconds each file takes in CI, so every machine gets about the same time. Vitest's
// own split counts files, and a few story files that draw the planner in 3D take minutes each.

import { relative, sep } from "node:path";
import { BaseSequencer, type TestSpecification } from "vitest/node";

/**
 * Seconds a test file takes on a CI machine, from start to the next file, for the files that take
 * longer than DEFAULT_SECONDS. Read off a CI run's story machines; rough is fine, the order matters.
 */
export const CI_SECONDS: Readonly<Record<string, number>> = {
  ".storybook/stories/petit-planet-moving.stories.tsx": 290,
  ".storybook/stories/petit-planet-selection-bar.stories.tsx": 280,
  ".storybook/stories/petit-planet-painting.stories.tsx": 210,
  ".storybook/stories/petit-planet-undo.stories.tsx": 160,
  ".storybook/stories/petit-planet-viewport.stories.tsx": 160,
  "apps/web/src/app/menu-and-settings.stories.tsx": 140,
  "apps/web/src/app/phone.stories.tsx": 90,
  ".storybook/stories/petit-planet-walk.stories.tsx": 55,
  "apps/web/src/app/app.stories.tsx": 30,
  ".storybook/stories/petit-planet-selecting.stories.tsx": 25,
  ".storybook/stories/petit-planet-placing.stories.tsx": 20,
  ".storybook/stories/test-game-planner.stories.tsx": 20,
  ".storybook/stories/petit-planet-catalog.stories.tsx": 15,
  ".storybook/stories/petit-planet-layers.stories.tsx": 15,
  ".storybook/stories/petit-planet-saving.stories.tsx": 15,
  "apps/web/src/app/editor-worker.stories.tsx": 15,
};

/** A file that is not in CI_SECONDS: most story files take a few seconds. */
export const DEFAULT_SECONDS = 5;

/** Seconds a file (a path from the repo root, with `/`) takes in CI. */
export function ciSeconds(file: string): number {
  return CI_SECONDS[file] ?? DEFAULT_SECONDS;
}

/**
 * Shares files between `count` machines: the longest first, each to the machine with the least
 * time so far, ties by path. Every file goes to exactly one machine, and every machine that runs
 * the same files works out the same split.
 */
export function splitByTime(
  files: readonly string[],
  count: number,
  seconds: (file: string) => number = ciSeconds,
): string[][] {
  const parts = Array.from({ length: count }, () => ({ files: [] as string[], seconds: 0 }));
  const longestFirst = [...new Set(files)].sort(
    (a, b) => seconds(b) - seconds(a) || (a < b ? -1 : a > b ? 1 : 0),
  );
  for (const file of longestFirst) {
    const least = parts.reduce((best, part) => (part.seconds < best.seconds ? part : best));
    least.files.push(file);
    least.seconds += seconds(file);
  }
  return parts.map((part) => part.files);
}

/** Vitest's sequencer with `--shard=<index>/<count>` split by time instead of by file count. */
export class SplitByTime extends BaseSequencer {
  override async shard(specs: TestSpecification[]): Promise<TestSpecification[]> {
    const { root, shard } = this.ctx.config;
    if (!shard) return specs;
    const path = (spec: TestSpecification) => relative(root, spec.moduleId).split(sep).join("/");
    const mine = new Set(splitByTime(specs.map(path), shard.count)[shard.index - 1]);
    return specs.filter((spec) => mine.has(path(spec)));
  }
}
