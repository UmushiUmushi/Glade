// Settings → Debugging (docs/logging/README.md, The log list in Settings): this browser's log.
// A filter (All, Info, Warnings, Errors), then Copy (it reads "Copied" for a moment), Download and
// Clear. Under them the log itself, in a box that scrolls: one line per entry, with its time, its
// level on a small coloured chip, the action it belongs to (its id, on every line of one action)
// and a message. Under the box the switch that sends the log with
// an issue report, and the line naming this Glade and the browser.

import type { LogLine } from "@glade/logging";
import { Button, Segmented } from "@glade/ui";
import { useEffect, useRef, useState } from "react";
import {
  levelOf,
  levelWord,
  logMessage,
  logText,
  timeOf,
  type BrowserLog,
  type LogLevel,
} from "./browser-log";
import type { Settings } from "./settings";
import { SwitchRow } from "./settings-rows";
import type { Build } from "./settings-window";
import type { ChangeSettings } from "./use-settings";

type Filter = "all" | LogLevel;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "info", label: "Info" },
  { id: "warn", label: "Warnings" },
  { id: "error", label: "Errors" },
];

/** How long Copy reads "Copied". */
export const COPIED_MS = 1600;

/** "Copy", and "Copied" for a moment after a copy the browser allowed. */
function useCopied(): [boolean, () => void] {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const show = () => {
    window.clearTimeout(timer.current);
    setCopied(true);
    timer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
  };
  return [copied, show];
}

/** The log in a box that scrolls: time, level, action id and message, one entry per line. */
function LogList(props: { lines: readonly LogLine[] }) {
  return (
    // Focusable, so the keyboard can scroll it.
    <div role="log" aria-label="Logs" tabIndex={0} className="glade-settings-log">
      {props.lines.length ? (
        props.lines.map((line, i) => (
          <div key={`${line.mono}-${i}`} className="glade-settings-log-line">
            <span className="glade-settings-log-time">{timeOf(line)}</span>
            <span className="glade-settings-log-level" data-level={levelOf(line)}>
              {levelWord(line)}
            </span>
            {line.trace && <span className="glade-settings-log-action">{line.trace}</span>}
            <span className="glade-settings-log-text">{logMessage(line)}</span>
          </div>
        ))
      ) : (
        <p className="glade-settings-log-empty">Nothing logged yet.</p>
      )}
    </div>
  );
}

export function DebuggingTab(props: {
  log: BrowserLog;
  build: Build;
  settings: Settings;
  onChange: ChangeSettings;
}) {
  const { log } = props;
  // Read when the tab opens, and again after Clear.
  const [lines, setLines] = useState(() => log.lines());
  const [filter, setFilter] = useState<Filter>("all");
  const [copied, showCopied] = useCopied();
  const shown = filter === "all" ? lines : lines.filter((l) => levelOf(l) === filter);

  const copy = async () => {
    if (await log.copy(logText(shown))) showCopied();
  };
  const clear = async () => {
    await log.clear();
    setLines(log.lines());
  };

  return (
    <div className="glade-settings-rows">
      <div className="glade-settings-tools">
        <Segmented label="Show" options={FILTERS} value={filter} onChange={setFilter} />
        <span className="glade-settings-gap" />
        <Button variant="soft" icon="copy" onPress={() => void copy()}>
          {copied ? "Copied" : "Copy"}
        </Button>
        <Button variant="soft" icon="download" onPress={() => log.download()}>
          Download
        </Button>
        <Button variant="soft" onPress={() => void clear()}>
          Clear
        </Button>
      </div>
      <LogList lines={shown} />
      <SwitchRow
        name="Attach logs when I report an issue"
        note="Helps us see what went wrong."
        on={props.settings.attachLogs}
        onChange={(attachLogs) => props.onChange({ attachLogs })}
      />
      <p className="glade-settings-build">
        Glade {props.build.version} · build {props.build.commit} · {log.browser}
      </p>
    </div>
  );
}
