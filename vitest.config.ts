// Vitest for the whole repo: which files are tests, and coverage with its targets
// (docs/engineering/testing.md). CI runs it in parts on several machines ("How CI is split").

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { SecondsPerFile, SplitByTime } from "./tests/ci/split.ts";

/** Lines covered, per package. Core logic needs more; everything else needs 80%. */
const STRICT = 90;
const DEFAULT = 80;
const STRICT_PACKAGES = ["packages/errors", "packages/logging", "packages/edit"];
const STRICT_GLOBS = ["packages/games/*/edit/src/**"];

/**
 * Packages Node can't measure. `three` draws with WebGL, which only runs in a browser, so the
 * render goldens (GLADE_RENDER=1) check it instead.
 */
const BROWSER_ONLY = ["packages/three"];

/**
 * The name of one CI machine's part of the tests (`GLADE_CI_PART`, docs/engineering/testing.md,
 * "How CI is split"). A part covers only some of the code, so it holds no targets: it writes its
 * results and coverage to `.vitest/blob/<part>.json`, and CI's last job merges every part's
 * (`--merge-reports`) and checks the targets on the whole.
 */
const CI_PART = process.env.GLADE_CI_PART;

/** Every workspace package folder: apps/*, packages/*, packages/games/<id>/*. */
function packageDirs(): string[] {
  const under = (dir: string) =>
    existsSync(dir)
      ? readdirSync(dir)
          .map((name) => join(dir, name))
          .filter((d) => existsSync(join(d, "package.json")))
      : [];
  const games = readdirSync("packages/games").flatMap((g) => under(join("packages/games", g)));
  return [...under("apps"), ...under("packages"), ...games];
}

/** One threshold per package, so a well-tested package can't hide a poorly tested one. */
function thresholds(): Record<string, { lines: number }> {
  const out: Record<string, { lines: number }> = {};
  for (const dir of packageDirs()) {
    if (BROWSER_ONLY.includes(dir)) continue;
    out[`${dir}/src/**`] = { lines: STRICT_PACKAGES.includes(dir) ? STRICT : DEFAULT };
  }
  for (const glob of STRICT_GLOBS) out[glob] = { lines: STRICT };
  return out;
}

/** 3D in the test browser is drawn in software, so a story that starts a scene takes a while: the
 * demo island in Walk (Demo island walk fingers) takes about 85 s in CI, and longer on a busy laptop. */
const STORY_TIMEOUT_MS = 150_000;

/** Story tests run in a real browser (Chromium, headless): every story renders, its play steps
 * pass, and axe finds no accessibility problems. The addon applies .storybook/preview itself. */
const storyTests = {
  extends: true,
  plugins: [storybookTest({ configDir: ".storybook" })],
  test: {
    name: "stories",
    testTimeout: STORY_TIMEOUT_MS,
    // One story file at a time: stories run in frames of one page, and only one frame can hold
    // keyboard focus, so focus checks (a dialog giving focus back) need the page to themselves.
    fileParallelism: false,
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: "chromium" as const }],
    },
  },
};

/**
 * Tests that need a real browser but no story (`*.browser.test.ts`): the editor worker is a real
 * thread there, so killing it and waiting out its 5 s of silence are the real thing.
 */
const browserTests = {
  extends: true,
  test: {
    name: "browser",
    testTimeout: 30_000,
    include: ["{apps,packages}/**/*.browser.test.{ts,tsx}"],
    exclude: ["**/node_modules/**"],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: "chromium" as const }],
    },
  },
};

/** Some correctness tests do heavy work (a whole island's 3D textures). CI machines, running both
 * projects at once with coverage on, can take a few times longer than a laptop. */
const UNIT_TIMEOUT_MS = 20_000;

const unitTests = {
  extends: true,
  test: {
    name: "unit",
    testTimeout: UNIT_TIMEOUT_MS,
    include: ["tests/**/*.test.ts", "{apps,packages}/**/*.test.{ts,tsx}"],
    exclude: ["**/node_modules/**", "**/*.browser.test.*", "packages/games/*/references/**"],
  },
};

export default defineConfig({
  plugins: [react()],
  test: {
    projects: [unitTests, browserTests, storyTests],
    // `--shard` splits a project's files by the time each takes in CI, not by their number.
    sequence: { sequencer: SplitByTime },
    ...(CI_PART && {
      reporters: ["default", "github-actions", "blob", new SecondsPerFile()],
      outputFile: { blob: `.vitest/blob/${CI_PART}.json` },
    }),
    coverage: {
      provider: "v8",
      include: ["{apps,packages}/**/src/**"],
      exclude: [
        ...BROWSER_ONLY.map((d) => `${d}/**`),
        "**/*.d.ts",
        "**/*.stories.tsx",
        "**/*.css",
        "**/*.json",
      ],
      reporter: CI_PART ? [] : ["text-summary", "html"],
      thresholds: CI_PART ? undefined : thresholds(),
    },
  },
});
