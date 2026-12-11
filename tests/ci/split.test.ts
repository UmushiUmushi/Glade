// CI shares test files between machines by time (tests/ci/split.ts): every file runs on exactly
// one machine, the slow ones are spread out, the list of slow files names files that exist, and a
// story machine prints its files' seconds as lines for that list.

import { existsSync } from "node:fs";
import { join } from "node:path";
import type { TestSpecification, Vitest } from "vitest/node";
import { describe, expect, it } from "vitest";
import {
  CI_SECONDS,
  DEFAULT_SECONDS,
  SplitByTime,
  ciSeconds,
  secondsPerFile,
  splitByTime,
} from "./split";

const ROOT = join(__dirname, "../..");

/** The slow files and a few quick ones, as `--project stories` would find them. */
const FILES = [
  ...Object.keys(CI_SECONDS),
  "packages/ui/src/button.stories.tsx",
  "packages/ui/src/dialog.stories.tsx",
  "packages/ui/src/menu.stories.tsx",
  "packages/planner/src/main-menu.stories.tsx",
];

const total = (files: string[]) => files.reduce((sum, file) => sum + ciSeconds(file), 0);

describe("splitByTime", () => {
  it.each([1, 2, 3, 5, 8, 30])("gives every file to exactly one of %i machines", (count) => {
    const parts = splitByTime(FILES, count);
    expect(parts).toHaveLength(count);
    expect(parts.flat().sort()).toEqual([...FILES].sort());
  });

  it("works out the same split whatever order the files come in", () => {
    expect(splitByTime([...FILES].reverse(), 5)).toEqual(splitByTime(FILES, 5));
  });

  it("puts the five slowest files on five different machines", () => {
    const slowest = [...FILES].sort((a, b) => ciSeconds(b) - ciSeconds(a)).slice(0, 5);
    for (const part of splitByTime(FILES, 5)) {
      expect(part.filter((file) => slowest.includes(file))).toHaveLength(1);
    }
  });

  it("keeps every machine within the slowest file of the average", () => {
    const parts = splitByTime(FILES, 5);
    const longest = Math.max(...FILES.map(ciSeconds));
    for (const part of parts) {
      expect(Math.abs(total(part) - total(FILES) / 5)).toBeLessThanOrEqual(longest);
    }
  });

  it("counts a file it has no time for as DEFAULT_SECONDS", () => {
    expect(ciSeconds("packages/ui/src/new.stories.tsx")).toBe(DEFAULT_SECONDS);
  });
});

describe("SplitByTime", () => {
  /** The files one machine of `count` runs, through the sequencer as Vitest calls it. */
  async function machine(index: number, count: number): Promise<string[]> {
    const ctx = { config: { root: ROOT, shard: { index, count } } } as unknown as Vitest;
    const specs = FILES.map((file) => ({ moduleId: join(ROOT, file) })) as TestSpecification[];
    const mine = await new SplitByTime(ctx).shard(specs);
    return mine.map((spec) => spec.moduleId).sort();
  }

  it("runs on machine i of n the files splitByTime gives it", async () => {
    const expected = splitByTime(FILES, 3).map((part) => part.map((f) => join(ROOT, f)).sort());
    expect([await machine(1, 3), await machine(2, 3), await machine(3, 3)]).toEqual(expected);
  });
});

describe("secondsPerFile", () => {
  it("counts each file from its start to the next file's start, longest first", () => {
    const starts = new Map([
      ["b.stories.tsx", 10_000],
      ["a.stories.tsx", 0],
      ["c.stories.tsx", 12_400],
    ]);
    expect(secondsPerFile(starts, 140_000)).toEqual([
      '  "c.stories.tsx": 128,',
      '  "a.stories.tsx": 10,',
      '  "b.stories.tsx": 2,',
    ]);
  });
});

describe("CI_SECONDS", () => {
  it.each(Object.keys(CI_SECONDS))("names %s, which exists", (file) => {
    expect(existsSync(join(ROOT, file)), `rename or remove its line in tests/ci/split.ts`).toBe(
      true,
    );
  });
});
