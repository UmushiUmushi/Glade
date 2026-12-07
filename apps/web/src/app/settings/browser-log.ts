// This browser's log, as Settings → Debugging shows it (docs/logging/README.md, The log list in
// Settings): what the tab needs from the page (the lines, copying, downloading, clearing), and how
// a line reads: its time, its level (INFO, WARN or ERROR) and a message in plain words. The page's
// own log is wired up in platform/logging.ts; stories and tests use one in memory.

import { ERROR_CODES } from "@glade/errors";
import type { LogLine } from "@glade/logging";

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

/** What happened, in a few words. Events without words of their own show their name and fields. */
export function logMessage(line: LogLine): string {
  const a = line.attrs;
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

/** Lines as plain text, one per line, as the list shows them: "14:03:40 WARN Slow frame". */
export function logText(lines: readonly LogLine[]): string {
  return lines.map((l) => `${timeOf(l)} ${levelWord(l)} ${logMessage(l)}`).join("\n");
}

/** A log in memory, for stories and tests: copying and downloading are only counted. */
export interface MemoryLog extends BrowserLog {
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
