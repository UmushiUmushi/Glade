// How Settings → Debugging reads a log line: its level (three, for the filter), its time on this
// computer's clock, a message in plain words for each event Glade logs (and a fallback for the
// rest), the text Copy puts on the clipboard, and the log in memory that stories use.

import type { LogLine } from "@glade/logging";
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
