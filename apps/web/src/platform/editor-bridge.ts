// The worker bridge: the page's side of the editor worker (docs/edit/README.md, The editor
// worker). The real map lives in the worker; the bridge keeps the read-only copy the screen draws
// and moves it along the patches the worker sends back. Each new copy is a new object that shares
// every row and entity that didn't change.
//
// It also watches the worker. One that reports an error, or stays silent for 5 s while a request
// waits, is replaced: a new worker is started and loaded from the copy, which always equals the
// last committed map. Undo history starts again, and GLD-WORKER-001 (silent) or GLD-WORKER-002
// (an error) is logged. A worker with nothing to do is asked "are you there?" every 5 s, so one
// that died quietly is replaced before the next edit needs it.
//
// It keeps the page's list of undo steps beside the worker's (docs/edit/README.md, Undo and redo):
// each step's label and the mode it was made in, newest last. The list follows the worker's answers
// in the order they come, as the copy does: a committed change adds a step and empties Redo, an
// undo or a redo moves one across, and a load, a replaced worker or closing empties both.

import type { Catalog, Doc } from "@glade/core";
import {
  applyPatch,
  freezeDoc,
  HISTORY_LIMIT,
  type EditorAnswers,
  type EditorAsk,
  type EditorAsks,
  type EditorReply,
  type EditorRequest,
  type MapSource,
  type Op,
  type Patch,
  type PreviewAnswer,
  type Stepped,
  type TxAnswer,
  type TxMode,
} from "@glade/edit";
import { err, gladeError, ok, type GladeError, type Result } from "@glade/errors";

/** A worker that stays silent this long while a request waits is replaced. */
export const SILENCE_MS = 5000;
/** How often the bridge looks at the clock. */
const TICK_MS = 500;
/** A worker with nothing to do is asked whether it is there this often. */
const PING_EVERY_MS = 5000;
/** A worker is replaced at most this often in a minute; after that the bridge stops trying. */
const MAX_RESTARTS = 3;
const RESTART_WINDOW_MS = 60_000;

/** The part of a `Worker` the bridge uses, so tests can pass a fake. */
export interface EditorWorker {
  postMessage(request: EditorRequest): void;
  terminate(): void;
  addEventListener(
    type: "message" | "error" | "messageerror",
    listener: (event: { data?: unknown; preventDefault?: () => void }) => void,
  ): void;
}

export interface BridgeTimers {
  setInterval(run: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
  /** Milliseconds that only go forward (performance.now). */
  now(): number;
}

export interface EditorBridgeDeps {
  /** Start a new editor worker. */
  spawn(): EditorWorker;
  /** Where the bridge logs a worker that was replaced. */
  onError(error: GladeError): void;
  timers: BridgeTimers;
}

type Answered<T> = Promise<Result<T, GladeError>>;

/** An undo step as the page knows it. The worker keeps its patch. */
export interface StepNote {
  /** What it did, for "Undo: place 1 item". */
  label: string;
  /** The planner's mode it was made in: Undo and Redo go back to it. */
  mode?: string;
}

/** The page's undo steps, matching the worker's history: the newest of each list last. */
export interface UndoSteps {
  undo: readonly StepNote[];
  redo: readonly StepNote[];
}

/** An undo or a redo as it answers: the patch the copy followed, with the step's label and mode. */
export type SteppedNote = Stepped & StepNote;

const NO_STEPS: UndoSteps = { undo: [], redo: [] };

export interface EditorBridge {
  /** The read-only copy of the map; null until one is loaded. A new object after every change. */
  doc(): Doc | null;
  /** How often the worker was replaced: each time, undo history started again. */
  restarts(): number;
  /**
   * What Undo and Redo would take back and bring again: the same object until it changes. Empty
   * after a load and after a replaced worker, whose history started again.
   */
  history(): UndoSteps;
  /** Hear of a new copy, a new undo step or a replaced worker. Returns how to stop hearing. */
  subscribe(listener: () => void): () => void;
  /**
   * Load a map into the worker (starting one if none runs) and make it the copy: a new one, the
   * page's own, or one the worker reads from a map file.
   */
  load(source: MapSource, catalog: Catalog): Answered<Doc>;
  /**
   * Run ops as one transaction: `step` names it ("place 1 item"), with the mode it was made in.
   * When it commits, the copy has followed and the step is on the undo list before this answers.
   */
  transact(ops: readonly Op[], step: string | StepNote, tx?: TxMode): Answered<TxAnswer>;
  /** A dry run. Of two previews, only the newest answers; the older gets "superseded". */
  preview(ops: readonly Op[]): Answered<PreviewAnswer>;
  /** Undo a step: the copy has followed. Null when there was nothing to undo. */
  undo(): Answered<SteppedNote | null>;
  redo(): Answered<SteppedNote | null>;
  /** New packs: the worker binds its map type again and keeps the undo history. */
  setCatalog(catalog: Catalog): Answered<null>;
  /** Stop the worker and forget the copy. A later `load` starts again. */
  close(): void;
}

/** A request that waits for its answer. */
interface Waiting {
  request: EditorRequest;
  /** One of the bridge's own (a reload, a ping): nobody else hears of its error. */
  own: boolean;
  settle(result: Result<EditorAnswers[EditorAsk], GladeError>): void;
}

const notRunning = (reason: string) => gladeError("GLD-WORKER-003", { detail: { reason } });

/**
 * The bridge's clock: how long the worker has said nothing while a request waits, and how long
 * nobody has asked it anything. Only time the page was awake counts: after the page was held up
 * (a long 3D build, a sleeping tab), the worker's answers are still in the queue behind the tick.
 */
function watchClock(
  timers: BridgeTimers,
  on: { waiting(): boolean; silent(): void; idle(): void },
) {
  let ticker: unknown = null;
  let last = 0;
  let silent = 0;
  let idle = 0;
  /** How much of the running tick has gone by: silence that starts now doesn't include it. */
  const sinceTick = () => Math.min(timers.now() - last, 2 * TICK_MS);
  function tick(): void {
    const awake = sinceTick();
    last = timers.now();
    if (on.waiting()) {
      silent += awake;
      if (silent >= SILENCE_MS) {
        silent = 0;
        on.silent();
      }
    } else {
      idle += awake;
      if (idle >= PING_EVERY_MS) on.idle();
    }
  }
  return {
    start() {
      if (ticker !== null) return;
      [last, silent, idle] = [timers.now(), 0, 0];
      ticker = timers.setInterval(tick, TICK_MS);
    },
    stop() {
      if (ticker !== null) timers.clearInterval(ticker);
      ticker = null;
    },
    /** A request is on its way: the worker is no longer idle, and its silence starts now. */
    asked() {
      if (!on.waiting()) silent = -sinceTick();
      idle = 0;
    },
    /** The worker said something. */
    heard() {
      silent = -sinceTick();
      idle = 0;
    },
  };
}

export function createEditorBridge(deps: EditorBridgeDeps): EditorBridge {
  const { timers } = deps;
  let worker: EditorWorker | null = null;
  let copy: Doc | null = null;
  let catalog: Catalog = { entries: [] };
  let restarts = 0;
  /** When each of the last restarts happened. */
  let failures: number[] = [];
  const waiting = new Map<number, Waiting>();
  let nextId = 1;
  let nextToken = 1;
  /** The newest preview, while it waits. */
  let previewing: number | null = null;
  /** The page's undo steps, beside the worker's history. */
  let steps: UndoSteps = NO_STEPS;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((hear) => hear());

  const clock = watchClock(timers, {
    waiting: () => waiting.size > 0,
    silent: () => replace(gladeError("GLD-WORKER-001", { detail: { waitedMs: SILENCE_MS } })),
    idle: () => void ask("ping", {}, ok, true),
  });

  // ---- asking, and hearing the answer ----

  function post(entry: Waiting): void {
    clock.asked();
    waiting.set(entry.request.id, entry);
    try {
      worker?.postMessage(entry.request);
    } catch (cause) {
      // The request holds something that can't cross to the worker (a function in an op).
      waiting.delete(entry.request.id);
      entry.settle(
        err(
          gladeError("GLD-CHECK-001", { detail: { reason: "the request can't be sent" }, cause }),
        ),
      );
    }
  }

  /**
   * Send a request. `then` runs the moment the answer arrives, in the order the worker answered,
   * which is where the copy follows a patch.
   */
  function ask<K extends EditorAsk, T>(
    type: K,
    body: EditorAsks[K],
    then: (answer: EditorAnswers[K]) => Result<T, GladeError>,
    own = false,
  ): Answered<T> {
    // Every request takes an id, sent or not, so an id names one request only.
    const request = { ...body, id: nextId++, type } as EditorRequest;
    return new Promise((resolve) => {
      if (!worker) return resolve(err(notRunning("no worker")));
      const settle: Waiting["settle"] = (result) =>
        resolve(result.ok ? then(result.value as EditorAnswers[K]) : result);
      post({ request, own, settle });
    });
  }

  function hear(from: EditorWorker, reply: EditorReply): void {
    if (from !== worker) return; // A late answer from a worker that was replaced.
    clock.heard();
    const entry = waiting.get(reply.id);
    if (!entry) return; // A preview that a newer one took the place of.
    waiting.delete(reply.id);
    if (entry.own && !reply.result.ok) deps.onError(reply.result.error);
    entry.settle(reply.result);
  }

  // ---- the worker, and replacing it ----

  function start(): void {
    let started: EditorWorker;
    try {
      started = deps.spawn();
    } catch (cause) {
      return replace(gladeError("GLD-WORKER-002", { detail: { reason: "can't start" }, cause }));
    }
    worker = started;
    const crashed = (reason: string) => (event: { preventDefault?: () => void }) => {
      // Handled here, so the page's catch-all doesn't log it a second time.
      event.preventDefault?.();
      if (started === worker) replace(gladeError("GLD-WORKER-002", { detail: { reason } }));
    };
    started.addEventListener("message", (event) => hear(started, event.data as EditorReply));
    started.addEventListener("error", crashed("error"));
    started.addEventListener("messageerror", crashed("unreadable answer"));
    clock.start();
  }

  /** Whether the worker was replaced too often lately to try again. */
  function tooOften(): boolean {
    const now = timers.now();
    failures = [...failures.filter((at) => now - at < RESTART_WINDOW_MS), now];
    return failures.length > MAX_RESTARTS;
  }

  /**
   * The worker died or hangs: log it, start another and load it from the copy. A load that was
   * waiting is sent again, since it says what the map should be; every other request that was
   * waiting gets the error, and undo history is gone.
   */
  function replace(error: GladeError): void {
    deps.onError(error);
    worker?.terminate();
    worker = null;
    // The new worker's undo history is empty: so is the page's.
    steps = NO_STEPS;
    const were = [...waiting.values()];
    waiting.clear();
    previewing = null;
    const load = were.findLast((entry) => entry.request.type === "load");
    for (const entry of were) if (entry !== load) entry.settle(err(error));
    if (tooOften()) {
      clock.stop();
      load?.settle(err(error));
      deps.onError(notRunning("failed too often"));
      return emit();
    }
    restarts += 1;
    start();
    // `start` gave up if it could not start one: then nothing runs, and the load has its answer.
    if (!worker) return load?.settle(err(error));
    if (load) post(load);
    else if (copy) void ask("load", { source: { kind: "doc", doc: copy }, catalog }, ok, true);
    emit();
  }

  /**
   * Move the copy along a patch from the worker, with the undo steps as they now are, and tell the
   * listeners once.
   */
  function follow(patch: Patch, later: UndoSteps): GladeError | null {
    const next = copy ? applyPatch(copy, patch) : err(notRunning("no map loaded"));
    if (!next.ok) {
      // The copy and the worker's map differ, which only a bug does. The copy is what the user
      // sees, so the worker starts again from it.
      replace(next.error);
      return next.error;
    }
    const changed = next.value !== copy || later !== steps;
    copy = next.value;
    steps = later;
    if (changed) emit();
    return null;
  }

  /**
   * An undo (`from` "undo") or a redo answered: its step moves to the other list and the copy
   * follows. Nothing to undo means the worker's list is empty, and so the page's is too.
   */
  function stepped(from: keyof UndoSteps) {
    return (step: Stepped | null): Result<SteppedNote | null, GladeError> => {
      if (!step) {
        if (steps[from].length > 0) {
          steps = { ...steps, [from]: [] };
          emit();
        }
        return ok(null);
      }
      const note = steps[from].at(-1) ?? { label: step.label };
      const { undo, redo } = steps;
      const later: UndoSteps =
        from === "undo"
          ? { undo: undo.slice(0, -1), redo: [...redo, note] }
          : { undo: [...undo, note], redo: redo.slice(0, -1) };
      const failed = follow(step.patch, later);
      return failed ? err(failed) : ok({ ...note, ...step });
    };
  }

  return {
    doc: () => copy,
    history: () => steps,
    restarts: () => restarts,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    load(source, next) {
      catalog = next;
      if (!worker) {
        failures = [];
        start();
      }
      return ask("load", { source, catalog }, (answer) => {
        const doc = source.kind === "doc" ? source.doc : answer.doc;
        if (!doc)
          return err(gladeError("GLD-CHECK-001", { detail: { reason: "no map came back" } }));
        copy = freezeDoc(doc);
        // The worker's undo history started again with the map.
        steps = NO_STEPS;
        emit();
        return ok(copy);
      });
    },
    transact(ops, step, tx) {
      const note = typeof step === "string" ? { label: step } : step;
      const { label } = note;
      return ask("transact", tx ? { ops, label, mode: tx } : { ops, label }, (answer) => {
        if (answer.status !== "committed") return ok(answer);
        // As the worker's history does: the new step goes last, Redo empties, the oldest goes.
        const later = { undo: [...steps.undo, note].slice(-HISTORY_LIMIT), redo: [] };
        const failed = follow(answer.patch, later);
        return failed ? err(failed) : ok(answer);
      });
    },
    preview(ops) {
      const older = previewing === null ? undefined : waiting.get(previewing);
      previewing = nextId;
      // Asked while the older one still waits, so the worker's silence goes on counting: a
      // stream of previews to a worker that hangs must not start its 5 s again each time.
      const answer = ask("preview", { ops, token: nextToken++ }, ok<PreviewAnswer>);
      // The older preview will not answer: this one took its place.
      if (older && waiting.delete(older.request.id)) older.settle(ok({ status: "superseded" }));
      return answer;
    },
    undo: () => ask("undo", {}, stepped("undo")),
    redo: () => ask("redo", {}, stepped("redo")),
    setCatalog(next) {
      catalog = next;
      return ask("setCatalog", { catalog }, ok);
    },
    close() {
      clock.stop();
      worker?.terminate();
      worker = null;
      const were = [...waiting.values()];
      waiting.clear();
      previewing = null;
      for (const entry of were) entry.settle(err(notRunning("closed")));
      copy = null;
      steps = NO_STEPS;
      emit();
    },
  };
}

/** The real editor worker (apps/web/src/workers/editor.worker.ts), in a browser. */
export function spawnEditorWorker(): EditorWorker {
  return new Worker(new URL("../workers/editor.worker.ts", import.meta.url), {
    type: "module",
    name: "glade-editor",
  });
}

/** Makes a bridge. A planner page makes one for its map and closes it when it goes. */
export type OpenEditor = () => EditorBridge;

/** A bridge to a real editor worker (or whatever `spawn` starts), on the page's own clock. */
export function browserEditor(
  page: Pick<Window, "setInterval" | "clearInterval" | "performance">,
  onError: (error: GladeError) => void,
  spawn: () => EditorWorker = spawnEditorWorker,
): EditorBridge {
  return createEditorBridge({
    spawn,
    onError,
    timers: {
      setInterval: (run, ms) => page.setInterval(run, ms),
      clearInterval: (handle) => page.clearInterval(handle as number),
      now: () => page.performance.now(),
    },
  });
}
