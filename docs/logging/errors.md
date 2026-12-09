# Error handling

> **In short:** Errors are values, not surprises. Every error has a **code** (like `GLD-CHECK-002`), a plain message for the user, and a next step. Each error is handled **once**, in a known place, and logged there. One broken part of the screen never takes down the rest.

## Rules

1. **Errors are values.** Functions return `Result<T, GladeError>`. Only truly unexpected bugs throw, and those are caught at the edges ([Safety nets (the edges)](#safety-nets-the-edges)).
2. **Every error has a code.** Codes live in one registry file, `packages/errors/src/codes.ts`. [The list of codes](../error-codes.md) is generated from it by a test.
3. **Handled once.** The step that handles an error logs it. Nobody logs and re-throws.
4. **Never silent.** No empty `catch`. ESLint blocks it.
5. **User first.** Every user-visible error says what happened, whether work is safe, and what to do.
6. **Work is safe.** No error path can lose a committed change (autosave runs after every commit).

## The error shape

```ts
// packages/errors/src/errors.ts
export interface GladeError {
  code: ErrorCode; // "GLD-CHECK-002"
  step: PipelineStep | "ui" | "storage" | "network" | "server";
  severity: "info" | "warn" | "error" | "fatal";
  userText: TextKey; // key into plain-language messages
  detail?: Record<string, string | number | boolean>; // non-personal facts only
  cause?: unknown; // original error, for logs (stack only)
}
```

**Code format:** `GLD-<AREA>-<NUMBER>`. Areas: `INT` (interpret), `PLAN`, `CHECK`, `PRES` (present), `WORKER`, `STAGE`, `STORE` (storage), `NET`, `API`, `FILE`, `BUILD` (builder), `UI`, and `APP` for anything unexpected.

**User text.** `userText` is a key into `packages/errors/src/texts.ts`. Each text says what happened, whether work is safe, and what to do, and lists the buttons to offer (Report, Retry, Log in…). Texts can have slots filled from `detail`: `"{count} items need the pack "{pack}"."`. Several codes can share one text.

**Making one:** `gladeError("GLD-WORKER-001", { detail: { waitedMs: 5000 } })`. The registry fills in the step, severity and text, so a code means the same thing everywhere. `toGladeError(thrown)` wraps anything thrown at the edges.

## Kinds of errors

| Kind                       | Code                     | Example                            | Caught in       | User sees                                                                                                   | Recovery                                                                                                                |
| -------------------------- | ------------------------ | ---------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Rule violation (expected)  | none (a problem)         | Items overlap                      | Check step      | Problem                                                                                                     | Thing snaps back or glows red                                                                                           |
| Bad op input (a Glade bug) | `GLD-CHECK-001`          | A Glade op gets input it can't use | Check step      | Note: "Something went wrong. Your map is safe." + Report                                                    | Action cancelled, draft thrown away, auto-logged as error                                                               |
| Plan error                 | `GLD-PLAN-001`           | Mode has no plan for this intent   | Plan step       | Note with the same safe message                                                                             | Action cancelled                                                                                                        |
| Worker crash or timeout    | `GLD-WORKER-001`, `-002` | Out of memory                      | Worker bridge   | Note: "Restarted the editor. Undo history was reset."                                                       | New worker loads the mirror ([The editor worker](../edit/README.md#the-editor-worker))                                  |
| Worker can't be kept alive | `GLD-WORKER-003`         | A fourth death in one minute       | Worker bridge   | Note with the safe message                                                                                  | The map stays on screen; edits are refused until a map is loaded again                                                  |
| 3D context lost            | `GLD-STAGE-001`          | GPU reset, tab in background       | Stage host      | Banner: "Iso and Walk paused." + Retry                                                                      | Switch to the Plan, try 3D again                                                                                        |
| Storage unavailable        | `GLD-STORE-001`          | Private window, disk full          | Storage adapter | Save status "Not saved", only if the server is also unreachable                                             | Edits go straight to the server; nothing is buffered                                                                    |
| Offline / server down      | `GLD-NET-001`            | Network error                      | API client      | Save status "Not saved" (phone: "Retry"), and the problem "Couldn't save your changes" in the problems chip | Edits wait in the browser. Retry with back-off: 2 s, 4 s, 8 s … up to 5 min. A click on "Not saved" tries again at once |
| Version conflict           | `GLD-API-409`            | Another device saved first         | API client      | Note: "This map changed on another device. Loaded the latest version."                                      | Load the latest; this device's unsaved edits are dropped                                                                |
| Logged out                 | `GLD-API-401`            | Session ended or expired           | API client      | Banner: "You were logged out." + Log in                                                                     | Edits wait in IndexedDB until logged in again                                                                           |
| Bad file                   | `GLD-FILE-001` to `-003` | Not JSON, wrong game, too new      | File loader     | Dialog: plain reason + "Show details"                                                                       | Nothing loads; current map untouched                                                                                    |
| Old file                   | none (a note)            | Older format                       | File loader     | Note: "Updated from an older version"                                                                       | Migrations run ([Format versions](../server/formats.md#format-versions))                                                |
| Missing pack items         | `GLD-FILE-004`           | Pack not loaded                    | Catalog         | Banner: "3 items need pack 'Garden Set'" + Find                                                             | Grey stubs drawn                                                                                                        |
| UI crash                   | `GLD-UI-001`             | A React render error               | Error boundary  | That region shows "This part stopped working" + Reload part + Report                                        | Other regions keep working                                                                                              |
| Unknown error              | `GLD-APP-001`            | Anything else                      | Global handler  | Note: "Something went wrong. Your map is safe."                                                             | Logged as `fatal` with stack                                                                                            |

**The save status** is the chip next to Undo and Redo. The save status reads "Saved", "Saving…" or
"Not saved" (on the phone: "Saved", "Saving" or "Retry"). Example: the network drops while Amy
places a brick. The save status turns to "Not saved", the problems chip gets "Couldn't save your
changes", and the brick waits in the browser until the server answers again.

## The error path

```mermaid
flowchart TB
    S["Any step returns<br/>{ ok: false, error }"] --> P["Present step"]
    P --> L["Log once<br/>(code, step, action id)"]
    P --> Sev{"Severity?"}
    Sev -- info --> Note["Quiet note<br/>(screen reader only)"]
    Sev -- "warn, error" --> Pill["Message in the problems chip<br/>(Details, Report issue, Dismiss)"]
    Sev -- fatal --> Ban["Banner + Report<br/>+ safe mode"]
    P --> Undo["Restore last good state<br/>(snap back / cancel)"]
```

Every message in the problems tray has the same three buttons: **Details**, **Report issue** and
**Dismiss**.

## Safety nets (the edges)

| Net                                                                                       | Catches                                                            |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Error boundary per region: top bar, panels, viewport, toolbox, builder, library, settings | React render errors in that region only                            |
| `window.onerror`, `unhandledrejection`                                                    | Anything that escapes                                              |
| Worker `error` event + 5 s reply timeout + a ping every 5 s while it is idle              | Worker crashes, hangs and kills                                    |
| `webglcontextlost`                                                                        | GPU problems                                                       |
| Server: Fastify error handler                                                             | Any route error → Problem Details response, logged with request id |
| Server: process `uncaughtException`                                                       | Logs `fatal`, exits, Docker restarts it                            |

**Safe mode:** after 2 fatal errors in one minute, Glade reloads in 2D only, with no packs, and offers to download the map. This avoids crash loops.
