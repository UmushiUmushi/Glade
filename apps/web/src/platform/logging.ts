// Starts logging for the page (docs/logging/README.md): a logger writing to the memory ring at once
// and to browser storage once it opens (the page doesn't wait for it), with the planner's events
// and one count of action ids for the visit, a session.started line with
// the device class, global catchers for errors that escape everything, and saves every 2 seconds
// and when the page is hidden. `pageLog` hands the log to Settings → Debugging: its lines, Copy
// (the clipboard), Download (a .gladelog file) and Clear (memory and browser storage).

import { toGladeError } from "@glade/errors";
import {
  actionIds,
  browserOf,
  createLogger,
  createRing,
  flushEvery,
  GLADELOG_VERSION,
  newSessionId,
  openIdbSink,
  plannerEvents,
  screenBucket,
  type Clock,
  type GladelogHeader,
  type IdbSink,
  type LogLine,
  type Logger,
  type Ring,
  type Sink,
  type Timers,
  writeGladelog,
} from "@glade/logging";
import type { ActionLog } from "../app/action-log";
import { browserName, type BrowserLog } from "../app/settings/browser-log";

/** What logging needs from the page, so tests can pass fakes. */
export interface LoggingDeps {
  window: Pick<Window, "addEventListener" | "removeEventListener" | "innerWidth"> & {
    navigator: Pick<Navigator, "userAgent" | "maxTouchPoints">;
    document: Pick<Document, "visibilityState">;
  };
  indexedDB?: IDBFactory;
  clock: Clock;
  timers: Timers;
  rng: () => number;
  glade: { version: string; commit: string };
  /** Throw on undeclared events (dev builds and tests). */
  strict: boolean;
}

export interface Logging extends ActionLog {
  /** This tab's session id. */
  session: string;
  logger: Logger<typeof plannerEvents>;
  ring: Ring;
  /** The first line of this session's .gladelog file. */
  header: GladelogHeader;
  /** Save to browser storage now. */
  flush(): Promise<void>;
  /** Empty the memory ring and delete the log stored in this browser. Logging goes on. */
  clear(): Promise<void>;
  /** Remove the page listeners and timers. */
  stop(): void;
}

/** Holds lines until browser storage is open, then hands them on. Never throws. */
function laterSink(): Sink & { attach(sink: IdbSink): void } {
  let waiting: LogLine[] = [];
  let target: IdbSink | null = null;
  return {
    write(line) {
      if (target) target.write(line);
      else waiting.push(line);
    },
    attach(sink) {
      target = sink;
      for (const line of waiting) sink.write(line);
      waiting = [];
    },
  };
}

function header(deps: LoggingDeps, session: string): GladelogHeader {
  const browser = browserOf(deps.window.navigator.userAgent);
  return {
    format: "gladelog",
    version: GLADELOG_VERSION,
    glade: deps.glade,
    session,
    started: new Date(deps.clock.epoch()).toISOString(),
    device: {
      screen: screenBucket(deps.window.innerWidth),
      touch: deps.window.navigator.maxTouchPoints > 0,
      gpu: "unknown",
      browser: browser.family,
      browserVersion: browser.version,
    },
    settings: {},
  };
}

/** Errors that escape every handler: logged once, as GLD-APP-001 (docs/logging/errors.md). */
function catchStrays(deps: LoggingDeps, logger: Logging["logger"]): () => void {
  const onError = (e: Event) => logger.error(toGladeError((e as ErrorEvent).error ?? e));
  const onRejection = (e: Event) => logger.error(toGladeError((e as PromiseRejectionEvent).reason));
  deps.window.addEventListener("error", onError);
  deps.window.addEventListener("unhandledrejection", onRejection);
  return () => {
    deps.window.removeEventListener("error", onError);
    deps.window.removeEventListener("unhandledrejection", onRejection);
  };
}

export function startLogging(deps: LoggingDeps): Logging {
  const session = newSessionId(deps.rng);
  const ring = createRing();
  const later = laterSink();
  const logger = createLogger(plannerEvents, {
    clock: deps.clock,
    session,
    sinks: [ring, later],
    strict: deps.strict,
  });
  const head = header(deps, session);
  const { browser, browserVersion, ...device } = head.device;
  logger.log("session.started", { ...device, browser, browserVersion });

  let storage: IdbSink | null = null;
  let stopFlushing = () => {};
  const opening = deps.indexedDB
    ? openIdbSink({ indexedDB: deps.indexedDB, header: head }).then((opened) => {
        if (!opened.ok) return logger.error(opened.error);
        storage = opened.value;
        later.attach(opened.value);
        stopFlushing = flushEvery(opened.value, deps.timers);
      })
    : Promise.resolve();

  const flush = async () => {
    await opening;
    await storage?.flush();
  };
  const clear = async () => {
    ring.clear();
    await opening;
    const cleared = await storage?.clear();
    if (cleared && !cleared.ok) logger.error(cleared.error);
  };
  const onHidden = () => {
    if (deps.window.document.visibilityState === "hidden") void flush();
  };
  deps.window.addEventListener("visibilitychange", onHidden);
  deps.window.addEventListener("pagehide", onHidden);
  const stopCatching = catchStrays(deps, logger);

  return {
    session,
    logger,
    newAction: actionIds(),
    ring,
    header: head,
    flush,
    clear,
    stop() {
      stopCatching();
      stopFlushing();
      deps.window.removeEventListener("visibilitychange", onHidden);
      deps.window.removeEventListener("pagehide", onHidden);
    },
  };
}

/** What the page gives `pageLog`: the clipboard, and a way to save a file. */
export interface PageFiles {
  navigator: { clipboard?: Pick<Clipboard, "writeText"> };
  /** Saves text as a file in the browser's downloads. */
  save(name: string, text: string): void;
}

/** Saves a file the way a page can: a link to the text, clicked. */
export function saveFile(
  doc: Document,
  url: Pick<typeof URL, "createObjectURL" | "revokeObjectURL">,
) {
  return (name: string, text: string) => {
    const href = url.createObjectURL(new Blob([text], { type: "application/x-ndjson" }));
    const link = doc.createElement("a");
    link.href = href;
    link.download = name;
    link.click();
    // Let the link go a moment later: some browsers cancel a download whose link goes at once.
    setTimeout(() => url.revokeObjectURL(href), 1000);
  };
}

/** The page's log, for Settings → Debugging. */
export function pageLog(logging: Logging, page: PageFiles): BrowserLog {
  const { device } = logging.header;
  return {
    browser: browserName(device.browser, device.browserVersion),
    lines: () => logging.ring.lines(),
    async copy(text) {
      try {
        if (!page.navigator.clipboard) return false;
        await page.navigator.clipboard.writeText(text);
        return true;
      } catch {
        return false;
      }
    },
    download() {
      const text = writeGladelog(logging.header, logging.ring.lines());
      page.save(`glade-${logging.session}.gladelog`, text);
    },
    clear: () => logging.clear(),
  };
}
