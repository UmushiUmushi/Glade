// This browser's log, as Settings → Debugging shows it (docs/logging/README.md, The log list in
// Settings): what the tab needs from the page (the lines, copying, downloading, clearing), and how
// a line reads: its time, its level (INFO, WARN or ERROR), the action it belongs to (its id: every
// line of one action shares it) and a message in plain words. The page's own log is wired up in
// platform/logging.ts; stories and tests use one in memory.

import { ERROR_CODES } from "@glade/errors";
import type { LogLine, Sink } from "@glade/logging";

/** What Settings → Debugging needs from the page. */
export interface BrowserLog {
  /** This visit's lines, oldest first. They are saved in this browser too. */
  lines(): readonly LogLine[];
  /** Puts text on the clipboard: false when the browser refuses. */
  copy(text: string): Promise<boolean>;
  /** Saves this visit's log as a .gladelog file. */
  download(): void;
  /** Empties the list and deletes the log stored in this browser. */
  clear(): Promise<void>;
  /** The browser, for the tab's last line: "Chrome 141". */
  browser: string;
}

/** The three levels the list shows and filters by. */
export type LogLevel = "info" | "warn" | "error";

/** A line's level: TRACE and DEBUG read as INFO, FATAL as ERROR. */
export function levelOf(line: LogLine): LogLevel {
  if (line.sevText === "WARN") return "warn";
  if (line.sevText === "ERROR" || line.sevText === "FATAL") return "error";
  return "info";
}

const LEVEL_WORD: Record<LogLevel, string> = { info: "INFO", warn: "WARN", error: "ERROR" };

/** The level as the list's chip reads it. */
export const levelWord = (line: LogLine) => LEVEL_WORD[levelOf(line)];

const BROWSERS: Record<string, string> = {
  chrome: "Chrome",
  edge: "Edge",
  firefox: "Firefox",
  safari: "Safari",
};

/** A browser family and major version as people write it: "Chrome 141". */
export function browserName(family: string, version: number): string {
  const name = BROWSERS[family];
  return name ? `${name} ${version}` : "Another browser";
}

/** The line's time on this computer's clock: "14:03:40". */
export function timeOf(line: LogLine): string {
  const at = new Date(line.ts);
  if (Number.isNaN(at.getTime())) return "--:--:--";
  return [at.getHours(), at.getMinutes(), at.getSeconds()]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

const text = (value: unknown) =>
  typeof value === "object" ? JSON.stringify(value) : String(value);

const VIEW_WORD: Record<string, string> = { "2d": "the Plan", "3d": "3D" };

/** A selection bar command, as its button is named. */
const COMMAND_WORD: Record<string, string> = {
  "rotate-left": "Rotate left",
  "rotate-right": "Rotate right",
  delete: "Delete",
};

/** A select tool's shape, in words. */
const SHAPE_WORD: Record<string, string> = {
  rect: "rectangle",
  circle: "circle",
  freehand: "freehand shape",
};

/**
 * Step 1's line: "a mouse click in the Plan, on a thing", "a mouse drag let go in 3D", "a mouse
 * stroke in the Plan, 9 cells", "a mouse rectangle in 3D, on 2 things", or "the Rotate left key in
 * 3D".
 */
function captureText(a: LogLine["attrs"]): string {
  const view = VIEW_WORD[text(a.view)] ?? text(a.view);
  if (a.input === "key" || a.input === "button") {
    const command = COMMAND_WORD[text(a.command)] ?? text(a.command);
    return `Capture: the ${command} ${text(a.input)} in ${view}`;
  }
  if (a.input === "shape") {
    const shape = SHAPE_WORD[text(a.shape)] ?? text(a.shape);
    const n = Number(a.things);
    return `Capture: a ${text(a.pointer)} ${shape} in ${view}, on ${n} thing${n === 1 ? "" : "s"}`;
  }
  if (a.input === "stroke") {
    const cells = Number(a.cells);
    return `Capture: a ${text(a.pointer)} stroke in ${view}, ${cells} cell${cells === 1 ? "" : "s"}`;
  }
  const ground = a.onMap ? "" : ", off the ground";
  if (a.input === "drop") return `Capture: a ${text(a.pointer)} drag let go in ${view}${ground}`;
  const thing = a.onThing ? ", on a thing" : "";
  return `Capture: a ${text(a.pointer)} click in ${view}${ground}${thing}`;
}

/** Op names and counts: "place 1". */
const opsText = (ops: unknown) =>
  Object.entries((ops ?? {}) as Record<string, number>)
    .map(([op, n]) => `${op} ${n}`)
    .join(", ");

/** The cells the rules left out of a stroke: ", 3 cells left out", or nothing. */
const leftOutText = (a: LogLine["attrs"]) =>
  a.leftOut ? `, ${text(a.leftOut)} cell${a.leftOut === 1 ? "" : "s"} left out` : "";

/** The planner's action pipeline, a step at a time (docs/planner/internals.md). */
function actionMessage(line: LogLine): string | null {
  const a = line.attrs;
  const mode = a.mode ? ` in ${text(a.mode)} mode` : "";
  switch (line.event) {
    case "planner.action.captured":
      return captureText(a);
    case "planner.action.interpreted":
      return a.intent === "none"
        ? `Interpret: ${text(a.tool)} in hand, nothing to do`
        : `Interpret: ${text(a.tool)} in hand, ${text(a.intent)}`;
    case "planner.action.planned":
      return `Plan: ${opsText(a.ops) || "no map change"}${mode}`;
    case "planner.action.committed":
      return `Check: done, ${text(a.changes)} change${a.changes === 1 ? "" : "s"}${leftOutText(a)} (${text(a.ms)} ms)`;
    case "planner.action.rejected":
      return `Check: refused by rule ${(a.rules as string[]).join(", ")} (${text(a.ms)} ms)`;
    case "planner.action.unchanged":
      return `Check: nothing changed${leftOutText(a)} (${text(a.ms)} ms)`;
    case "planner.action.presented":
      return `Present: ${text(a.result)}, ${text(a.ms)} ms in all`;
    default:
      return null;
  }
}

/** What happened, in a few words. Events without words of their own show their name and fields. */
export function logMessage(line: LogLine): string {
  const a = line.attrs;
  const action = actionMessage(line);
  if (action) return action;
  switch (line.event) {
    case "session.started":
      return `Glade started · ${browserName(text(a.browser), Number(a.browserVersion))} on a ${text(a.screen)} screen${a.touch ? " with touch" : ""}`;
    case "app.error": {
      const known = (ERROR_CODES as Record<string, { title: string } | undefined>)[text(a.code)];
      return `${text(a.code)}: ${known?.title ?? "an error"}`;
    }
    case "log.dropped":
      return `A log line was left out (${text(a.reason)}${a.event ? `: ${text(a.event)}` : ""})`;
    default: {
      const fields = Object.entries(a).map(([k, v]) => `${k} ${text(v)}`);
      return fields.length ? `${line.event} · ${fields.join(", ")}` : line.event;
    }
  }
}

/**
 * Lines as plain text, one per line, as the list shows them: "14:03:40 WARN Slow frame", with the
 * action's id before the message on an action's lines: "14:03:41 INFO a_0003 Plan: place 1".
 */
export function logText(lines: readonly LogLine[]): string {
  return lines
    .map((l) => [timeOf(l), levelWord(l), l.trace, logMessage(l)].filter(Boolean).join(" "))
    .join("\n");
}

/**
 * A log in memory, for stories and tests: copying and downloading are only counted. It is a sink
 * too: lines written to it join the list.
 */
export interface MemoryLog extends BrowserLog, Sink {
  /** Every text copied, in order. */
  copied: string[];
  /** How many times the log was downloaded. */
  downloads: number;
}

export function memoryLog(start: readonly LogLine[] = [], browser = "Chrome 141"): MemoryLog {
  let now = [...start];
  const log: MemoryLog = {
    copied: [],
    downloads: 0,
    browser,
    lines: () => now,
    write(line) {
      now = [...now, line];
    },
    copy(copied) {
      log.copied.push(copied);
      return Promise.resolve(true);
    },
    download() {
      log.downloads += 1;
    },
    clear() {
      now = [];
      return Promise.resolve();
    },
  };
  return log;
}
