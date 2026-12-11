# Logging and bug reports

> **In short:** Glade logs **what happened**, step by step, but never **what you made**. Each log line follows the OpenTelemetry log format. Logs stay in your browser unless you send a bug report. From a log file, you can read the exact order of events with no guessing.

## Goals

| Goal                            | How                                                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Exact order of events           | Every action has an id. Every step logs start, result and time. Clocks are monotonic.                                    |
| No personal or creative content | A registry allows only safe fields. Everything else is dropped.                                                          |
| A known standard                | OpenTelemetry Logs Data Model fields and severity numbers. Privacy by design and data minimisation (GDPR Art. 5 and 25). |
| Works from day 1                | The logging package is built in Phase 0, before features.                                                                |

## What is logged and what is never logged

| ✅ Logged (structure)                                    | ❌ Never logged (content)                                                                  |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Tool, mode and setting changes                           | Map names, pack names, item names                                                          |
| Op names (`move`, `raise`) and counts                    | Item types (`chair`, `fountain`) — only kind (`item`, `plant`) and source (`base`, `pack`) |
| Sizes ("6 × 4 cells"), cell counts                       | Coordinates and positions                                                                  |
| Rule ids that fired (`T3`) and counts                    | Notes, descriptions, any typed text                                                        |
| Results: committed / rejected / unchanged                | Colours, models, recipes                                                                   |
| Timings per step                                         | Draft, share and user ids, emails, session cookies                                         |
| Errors: code, step, stack trace                          | IP address, user agent string (only browser family and major version)                      |
| Device class: screen size bucket, touch yes/no, GPU tier | Screenshots (unless you add one to a report)                                               |

## The event registry

Every event is declared once, with exactly the fields it may carry. Anything not declared is dropped (and counted).

```ts
// packages/logging/src/events/planner.ts (two of its seven events: one per pipeline step)
export const plannerEvents = defineEvents({
  "planner.action.committed": {
    severity: "INFO",
    fields: {
      intent: z.enum(INTENT_NAMES), // "Place"
      ops: z.record(z.string(), z.number()), // { place: 1 }
      changes: z.number().int(), // how many cells and things the patch changed
      mode, // the mode's id: "items"
      ms, // time in the check step
    },
  },
  "planner.action.rejected": {
    severity: "INFO",
    fields: { intent: z.enum(INTENT_NAMES), rules: z.array(z.string()), mode, ms },
  },
});
```

The others are `planner.action.captured` (a click, or a drag let go: the pointer, the view,
whether it was on the ground; a paint stroke: the pointer, the view and how many cells, never
which; or a key or a button of the selection bar: which command, and the view), `interpreted` (the
tool in hand and the intent, or "none"), `planned` (the ops and the mode), `unchanged` and
`presented` (the result and the whole action's time). `committed` and `unchanged` also say how
many cells the rules left out of a stroke (`leftOut`), when any were. Every line of one
action carries its id; [the pipeline](../planner/internals.md#the-action-pipeline) says when each is
logged.

In development and in tests (the logger's **strict** mode), an unknown event, an unknown field or a
value its schema refuses **fails loudly**, so mistakes are caught before release. In a release
build the same mistakes are dropped and counted with a `log.dropped` event.

**Content fields are refused when declared.** `defineEvents` throws if a field's name holds a word
that means content, people or places: `mapName`, `userId`, `x`, `itemColor` and so on (the list is
`FORBIDDEN_FIELD_WORDS` in `packages/logging/src/registry.ts`). So a field like that can't be added by
accident; it has to be argued for in review.

**Errors** are logged with `logger.error(gladeError)`: its code, step and detail, at its severity, and
the cause's stack trace with URL queries (draft and share ids) and home folders taken out.

## What a log line looks like

```json
{
  "ts": "2026-10-03T14:02:11.482Z",
  "mono": 18233.4,
  "sev": 9,
  "sevText": "INFO",
  "event": "planner.action.rejected",
  "session": "s_8Kq2",
  "trace": "a_00f3",
  "span": "check",
  "attrs": { "intent": "MoveSelection", "rules": ["I3"], "mode": "items" }
}
```

| Field            | OpenTelemetry name              | Meaning                              |
| ---------------- | ------------------------------- | ------------------------------------ |
| `ts`             | Timestamp                       | UTC time                             |
| `mono`           | —                               | ms since session start (never jumps) |
| `sev`, `sevText` | SeverityNumber, SeverityText    | 1–24 scale; INFO = 9                 |
| `event`          | EventName                       | From the registry                    |
| `session`        | Resource attribute `session.id` | Random per tab session               |
| `trace`          | TraceId                         | The action id                        |
| `span`           | SpanId                          | The pipeline step                    |
| `attrs`          | Attributes                      | Only registry fields                 |

## Where logs go

```mermaid
flowchart LR
    App["Glade app"] --> Ring["Memory ring buffer<br/>(last 5,000 events)"]
    Ring --> IDB["IndexedDB<br/>last 5 sessions, ≤ 2 MB each"]
    IDB -- "only when you send a report" --> Srv["Glade server<br/>reports"]
    IDB -- "Download" --> File[".gladelog file"]
    Server["Glade server"] --> Pino["JSON logs (pino)<br/>same field names"] --> Docker["docker logs<br/>(optional: Loki + Grafana)"]
```

Logs survive a crash because they are written to IndexedDB every 2 seconds and on page hide.

## In the code

| Part            | File in `packages/logging/src/` | Job                                                                        |
| --------------- | ------------------------------- | -------------------------------------------------------------------------- |
| Event registry  | `registry.ts`, `events/`        | `defineEvents`, and the events every app logs (`events/app.ts`)            |
| Logger          | `logger.ts`                     | Checks events, builds lines, hands them to sinks                           |
| Redaction       | `redact.ts`                     | Stack traces, browser family and version, screen size buckets              |
| Memory ring     | `ring.ts`                       | The last 5,000 lines                                                       |
| Browser storage | `idb-sink.ts`                   | IndexedDB, last 5 sessions, ≤ 2 MB each; saves every 2 s; `GLD-STORE-001`  |
| The log file    | `gladelog.ts`                   | Write and read `.gladelog`                                                 |
| Ids             | `ids.ts`                        | Session ids from an injected random source; action ids `a_0001`, `a_0002`… |

The clock and random source are passed in, so tests and replays give the same lines every time.
Wiring the logger to the page (saving when the page is hidden, the console in dev) belongs to the web
app's `platform/` folder.

## The `.gladelog` file

- One JSON object per line (NDJSON).
- Line 1 is a header: file format, Glade version and git commit, session id, start time, device class, settings (non-personal).
- Every other line is an event ([What a log line looks like](#what-a-log-line-looks-like)).

## The log list in Settings

**Settings → Debugging** draws the log list itself. The person opens the Debugging tab and reads the lines there.

| Part      | Detail                                                                                                                                                                                                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Filter    | **All** · **Info** · **Warnings** · **Errors**                                                                                                                                                                                                                                                                |
| Buttons   | **Copy** copies the lines shown, as text, and the button reads "Copied" for a moment. **Download** saves this visit's `.gladelog` file. **Clear** empties the list and deletes the log stored in this browser.                                                                                                |
| The list  | This visit's lines, one per event: the time, the level (INFO, WARN or ERROR), the action id on an action's lines, and the message. TRACE and DEBUG show as INFO, FATAL as ERROR. Example: "14:03:40 WARN Slow frame: 48 ms while moving the camera"; "14:03:41 INFO a_0003 Check: refused by rule I3 (2 ms)". |
| Empty     | "Nothing logged yet."                                                                                                                                                                                                                                                                                         |
| Toggle    | **Attach logs when I report an issue**, with the line "Helps us see what went wrong." under it. The toggle is on at first.                                                                                                                                                                                    |
| Last line | "Glade [x.y.z] · build [build] · [browser]": the Glade version, the build and the browser. Example: "Glade 0.6.0 · build a1b2c3d · Firefox 131".                                                                                                                                                              |

## Sending a bug report

1. Open the issue form. Three places open the issue form: the **Report Issue** button in the Menu, the **Report issue** button on a message in the problems tray, and **Report an issue** in Settings → About. Every message in the problems tray has the same three buttons: **Details**, Report issue and **Dismiss**.
2. Write what happened (optional, but helps).
3. Glade shows **exactly what will be sent**, in plain words. The log lines are the lines that
   Settings → Debugging lists. The log goes with the report while the toggle Attach logs when I
   report an issue is on.
4. Optional, off by default, with a clear warning that they contain your work:
   - ☐ Attach my map (lets the developer replay your session exactly)
   - ☐ Attach a screenshot
5. Click **Send**. You get a report id like `R-7F3K`.
6. If the server is down: **Download report** instead, and send the file any way you like.

## Reading a log (developer side)

```text
$ pnpm glade-log show R-7F3K
session s_8Kq2 · Glade 0.6.0 (a1b2c3d) · desktop, touch: no, gpu: mid
 time      action  step       event                          details
 00:12.104 a_00f1  interpret  tool.changed                   pick → lasso
 00:14.882 a_00f2  plan       planner.action.planned         Select, mode cliffs, 214 cells
 00:18.233 a_00f3  check      planner.action.rejected        MoveSelection · rules I3
 00:18.240 a_00f3  present    ui.pill.shown                  I3
 00:21.011 a_00f4  check      worker.error  GLD-WORKER-001   timeout 5000 ms
 00:21.020 a_00f4  present    worker.restarted               mirror reloaded
```

Other commands: `glade-log filter --event worker.*`, `glade-log timeline --action a_00f3`, `glade-log stats`.

## Exact replay (only with consent)

- While you work, Glade keeps a **replay journal** in your browser: the map at session start and every op with full detail.
- It is deleted when the session ends (or after 24 hours). It never leaves the browser.
- Only if you tick **Attach my map** is it added to the report.
- Then `pnpm glade-log replay R-7F3K` runs the same ops through the editor and the profile's rules, headless, and checks each result matches the log. A mismatch points to the exact step. The log header has the Glade commit, since a rule change can change a result, so the replay runs on the same code.
