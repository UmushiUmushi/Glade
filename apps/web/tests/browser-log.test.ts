// How Settings → Debugging reads a log line: its level (three, for the filter), its time on this
// computer's clock, a message in plain words for each event Glade logs (and a fallback for the
// rest), the planner's actions a step at a time with their action id, the text Copy puts on the
// clipboard, and the log in memory that stories use, which the planner's actions log to.

import type { LogLine } from "@glade/logging";
import { memoryActions } from "../src/app/action-log";
import { describe, expect, it } from "vitest";
import {
  browserName,
  levelOf,
  levelWord,
  logMessage,
  logText,
  memoryLog,
  timeOf,
} from "../src/app/settings/browser-log";

function line(over: Partial<LogLine>): LogLine {
  return {
    ts: new Date(2026, 9, 3, 14, 3, 40).toISOString(),
    mono: 0,
    sev: 9,
    sevText: "INFO",
    event: "a.b",
    session: "s_1",
    attrs: {},
    ...over,
  };
}

describe("a line's level", () => {
  it("is info, warn or error: TRACE and DEBUG read as INFO, FATAL as ERROR", () => {
    const of = (sevText: LogLine["sevText"]) => levelOf(line({ sevText }));
    expect(["TRACE", "DEBUG", "INFO"].map((t) => of(t as LogLine["sevText"]))).toEqual([
      "info",
      "info",
      "info",
    ]);
    expect(of("WARN")).toBe("warn");
    expect(of("ERROR")).toBe("error");
    expect(of("FATAL")).toBe("error");
    expect(levelWord(line({ sevText: "FATAL" }))).toBe("ERROR");
  });
});

describe("a line's time", () => {
  it("is hours, minutes and seconds on this computer's clock", () => {
    expect(timeOf(line({}))).toBe("14:03:40");
    expect(timeOf(line({ ts: "not a time" }))).toBe("--:--:--");
  });
});

describe("a line's message", () => {
  it("says Glade started, on which browser and screen", () => {
    const started = line({
      event: "session.started",
      attrs: {
        screen: "desktop",
        touch: false,
        gpu: "unknown",
        browser: "firefox",
        browserVersion: 131,
      },
    });
    expect(logMessage(started)).toBe("Glade started · Firefox 131 on a desktop screen");
    expect(logMessage({ ...started, attrs: { ...started.attrs, touch: true } })).toBe(
      "Glade started · Firefox 131 on a desktop screen with touch",
    );
  });

  it("names an error by its code and what went wrong", () => {
    expect(logMessage(line({ event: "app.error", attrs: { code: "GLD-STORE-001" } }))).toMatch(
      /^GLD-STORE-001: \S/,
    );
    expect(logMessage(line({ event: "app.error", attrs: { code: "GLD-NOPE-999" } }))).toBe(
      "GLD-NOPE-999: an error",
    );
  });

  it("says a line was left out, and why", () => {
    expect(logMessage(line({ event: "log.dropped", attrs: { reason: "unknown-event" } }))).toBe(
      "A log line was left out (unknown-event)",
    );
    expect(
      logMessage(line({ event: "log.dropped", attrs: { reason: "bad-value", event: "x.y" } })),
    ).toBe("A log line was left out (bad-value: x.y)");
  });

  it("shows any other event by its name and fields", () => {
    expect(
      logMessage(line({ event: "planner.mode", attrs: { mode: "paths", ops: { move: 3 } } })),
    ).toBe('planner.mode · mode paths, ops {"move":3}');
    expect(logMessage(line({ event: "planner.ready" }))).toBe("planner.ready");
  });

  it("names browsers as people write them", () => {
    expect(browserName("chrome", 141)).toBe("Chrome 141");
    expect(browserName("edge", 140)).toBe("Edge 140");
    expect(browserName("safari", 18)).toBe("Safari 18");
    expect(browserName("other", 0)).toBe("Another browser");
  });
});

describe("an action's lines", () => {
  const step = (event: string, attrs: Record<string, unknown>) =>
    logMessage(line({ event: `planner.action.${event}`, attrs, trace: "a_0003" }));

  it("say each step of the pipeline in a few words", () => {
    expect(step("captured", { input: "click", pointer: "mouse", view: "2d", onMap: true })).toBe(
      "Capture: a mouse click in the Plan",
    );
    expect(step("captured", { input: "click", pointer: "pen", view: "3d", onMap: false })).toBe(
      "Capture: a pen click in 3D, off the ground",
    );
    expect(step("interpreted", { tool: "place", intent: "Place" })).toBe(
      "Interpret: place in hand, Place",
    );
    expect(step("interpreted", { tool: "pointer", intent: "none" })).toBe(
      "Interpret: pointer in hand, nothing to do",
    );
    expect(step("planned", { intent: "Place", ops: { place: 1 }, mode: "items" })).toBe(
      "Plan: place 1 in items mode",
    );
    // A click with the Pointer: it picked a thing, and selecting changes no map.
    const onThing = { input: "click", pointer: "touch", view: "3d", onMap: true, onThing: true };
    expect(step("captured", onThing)).toBe("Capture: a touch click in 3D, on a thing");
    expect(step("planned", { intent: "Select", ops: {}, mode: "items" })).toBe(
      "Plan: no map change in items mode",
    );
    expect(step("presented", { result: "selected", ms: 1.5 })).toBe(
      "Present: selected, 1.5 ms in all",
    );
    // A drag on the selection let go: on the ground, or off it.
    expect(step("captured", { input: "drop", pointer: "mouse", view: "2d", onMap: true })).toBe(
      "Capture: a mouse drag let go in the Plan",
    );
    expect(step("captured", { input: "drop", pointer: "pen", view: "3d", onMap: false })).toBe(
      "Capture: a pen drag let go in 3D, off the ground",
    );
    expect(step("planned", { intent: "Move", ops: { move: 2 }, mode: "items" })).toBe(
      "Plan: move 2 in items mode",
    );
    // A select tool's shape: which, and how many things it touched.
    expect(
      step("captured", { input: "shape", pointer: "mouse", view: "3d", shape: "rect", things: 2 }),
    ).toBe("Capture: a mouse rectangle in 3D, on 2 things");
    expect(
      step("captured", {
        input: "shape",
        pointer: "pen",
        view: "2d",
        shape: "freehand",
        things: 1,
      }),
    ).toBe("Capture: a pen freehand shape in the Plan, on 1 thing");
    // A paint stroke: the cells it covered, and those the rules left out.
    expect(step("captured", { input: "stroke", pointer: "mouse", view: "2d", cells: 9 })).toBe(
      "Capture: a mouse stroke in the Plan, 9 cells",
    );
    expect(step("captured", { input: "stroke", pointer: "pen", view: "3d", cells: 1 })).toBe(
      "Capture: a pen stroke in 3D, 1 cell",
    );
    const painted = { intent: "PaintPath", ops: { setPath: 1 }, changes: 6, leftOut: 3, ms: 4 };
    expect(step("committed", { ...painted, mode: "paths" })).toBe(
      "Check: done, 6 changes, 3 cells left out (4 ms)",
    );
    expect(step("unchanged", { intent: "PaintPath", mode: "paths", leftOut: 1, ms: 2 })).toBe(
      "Check: nothing changed, 1 cell left out (2 ms)",
    );
    // A command for the selection: its key or its button on the selection bar.
    expect(step("captured", { input: "key", command: "rotate-right", view: "2d" })).toBe(
      "Capture: the Rotate right key in the Plan",
    );
    expect(step("captured", { input: "button", command: "delete", view: "3d" })).toBe(
      "Capture: the Delete button in 3D",
    );
    expect(step("planned", { intent: "Rotate", ops: { rotate: 2 }, mode: "items" })).toBe(
      "Plan: rotate 2 in items mode",
    );
    const done = { intent: "Place", ops: { place: 1 }, changes: 1, mode: "items", ms: 4.2 };
    expect(step("committed", done)).toBe("Check: done, 1 change (4.2 ms)");
    expect(step("committed", { ...done, changes: 3 })).toBe("Check: done, 3 changes (4.2 ms)");
    expect(step("rejected", { intent: "Place", rules: ["I1", "I3"], mode: "items", ms: 2 })).toBe(
      "Check: refused by rule I1, I3 (2 ms)",
    );
    expect(step("unchanged", { intent: "Place", mode: "items", ms: 1 })).toBe(
      "Check: nothing changed (1 ms)",
    );
    expect(step("presented", { result: "committed", ms: 30 })).toBe(
      "Present: committed, 30 ms in all",
    );
  });

  it("are written to a memory log by the actions logger, each with its action id", () => {
    const log = memoryLog();
    const actions = memoryActions(log);
    const action = actions.newAction();
    actions.logger.log(
      "planner.action.presented",
      { result: "none", ms: 1 },
      { trace: action, span: "present" },
    );
    expect(log.lines()).toMatchObject([
      { event: "planner.action.presented", trace: "a_0001", span: "present" },
    ]);
    expect(actions.newAction()).toBe("a_0002");
  });
});

describe("the text Copy puts on the clipboard", () => {
  it("is one line per entry: time, level, message", () => {
    const lines = [
      line({ event: "planner.ready" }),
      line({ sevText: "WARN", event: "log.dropped", attrs: { reason: "bad-value" } }),
    ];
    expect(logText(lines)).toBe(
      "14:03:40 INFO planner.ready\n14:03:40 WARN A log line was left out (bad-value)",
    );
  });

  it("has the action id before the message on an action's lines", () => {
    const planned = line({
      event: "planner.action.planned",
      trace: "a_0003",
      attrs: { intent: "Place", ops: { place: 1 }, mode: "items" },
    });
    expect(logText([planned])).toBe("14:03:40 INFO a_0003 Plan: place 1 in items mode");
  });
});

describe("memoryLog", () => {
  it("lists its lines, counts copies and downloads, and clears", async () => {
    const log = memoryLog([line({})]);
    expect(log.lines()).toHaveLength(1);
    expect(log.browser).toBe("Chrome 141");
    expect(await log.copy("hello")).toBe(true);
    expect(log.copied).toEqual(["hello"]);
    log.download();
    expect(log.downloads).toBe(1);
    await log.clear();
    expect(log.lines()).toEqual([]);
    expect(memoryLog().lines()).toEqual([]);
  });
});
