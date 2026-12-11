// How CI shares a project's test files between machines (docs/engineering/testing.md, "How CI is
// split"): by the seconds each file takes in CI, so every machine gets about the same time. Vitest's
// own split counts files, and a few story files that draw the planner in 3D take minutes each.

import { relative, sep } from "node:path";
import {
  BaseSequencer,
  type Reporter,
  type TestModule,
  type TestSpecification,
  type Vitest,
} from "vitest/node";

/**
 * Seconds a test file holds a CI machine, from its start to the next file's start, for the files
 * that take longer than DEFAULT_SECONDS. A story machine prints them for its files at the end of its
 * log (SecondsPerFile); rough is fine, the order matters, and one file's time can differ twice over
 * between runs. These are the mean of three runs. A 3D story file holds its machine for minutes after
 * its last test.
 */
export const CI_SECONDS: Readonly<Record<string, number>> = {
  ".storybook/stories/petit-planet-selection-bar.stories.tsx": 265,
  ".storybook/stories/petit-planet-painting.stories.tsx": 260,
  ".storybook/stories/petit-planet-moving.stories.tsx": 245,
  ".storybook/stories/petit-planet-viewport.stories.tsx": 155,
  ".storybook/stories/petit-planet-walk.stories.tsx": 115,
  ".storybook/stories/petit-planet-undo.stories.tsx": 95,
  "apps/web/src/app/app.stories.tsx": 38,
  "apps/web/src/app/menu-and-settings.stories.tsx": 23,
  ".storybook/stories/petit-planet-selecting.stories.tsx": 21,
  ".storybook/stories/test-game-planner.stories.tsx": 14,
  "apps/web/src/app/editor-worker.stories.tsx": 13,
  ".storybook/stories/petit-planet-layers.stories.tsx": 12,
  ".storybook/stories/petit-planet-saving.stories.tsx": 12,
  ".storybook/stories/petit-planet-catalog.stories.tsx": 10,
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

/** A file's path from the repo root, with `/`, as CI_SECONDS names it. */
function fromRoot(root: string, file: string): string {
  return relative(root, file).split(sep).join("/");
}

/** Vitest's sequencer with `--shard=<index>/<count>` split by time instead of by file count. */
export class SplitByTime extends BaseSequencer {
  override async shard(specs: TestSpecification[]): Promise<TestSpecification[]> {
    const { root, shard } = this.ctx.config;
    if (!shard) return specs;
    const path = (spec: TestSpecification) => fromRoot(root, spec.moduleId);
    const mine = new Set(splitByTime(specs.map(path), shard.count)[shard.index - 1]);
    return specs.filter((spec) => mine.has(path(spec)));
  }
}

/**
 * Seconds each file held the machine, from its start to the next file's start (the run's end for
 * the last), longest first, written as CI_SECONDS lines. Only files that run one at a time: when
 * files share the machine, the gap between two starts says nothing.
 */
export function secondsPerFile(starts: ReadonlyMap<string, number>, end: number): string[] {
  const inOrder = [...starts].sort((a, b) => a[1] - b[1]);
  return inOrder
    .map(([file, start], i) => ({ file, seconds: ((inOrder[i + 1]?.[1] ?? end) - start) / 1000 }))
    .sort((a, b) => b.seconds - a.seconds || (a.file < b.file ? -1 : 1))
    .map(({ file, seconds }) => `  "${file}": ${Math.round(seconds)},`);
}

/** A reporter for CI's story machines: it prints secondsPerFile for their files at the end. */
export class SecondsPerFile implements Reporter {
  private root = "";
  private readonly starts = new Map<string, number>();

  onInit(vitest: Vitest): void {
    this.root = vitest.config.root;
  }

  onTestModuleQueued(module: TestModule): void {
    if (module.project.config.maxWorkers === 1) {
      this.starts.set(fromRoot(this.root, module.moduleId), Date.now());
    }
  }

  onTestRunEnd(): void {
    if (this.starts.size === 0) return;
    const lines = secondsPerFile(this.starts, Date.now());
    console.log(
      `\nSeconds each file held this machine (CI_SECONDS, tests/ci/split.ts):\n${lines.join("\n")}`,
    );
  }
}
