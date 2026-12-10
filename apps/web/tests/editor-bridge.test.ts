// The worker bridge with a worker that isn't a thread: the real worker's side (`createEditorHost`)
// behind messages copied the way threads copy them, and a clock the test moves. The copy follows
// each patch as a new object sharing what didn't change; of two previews only the newest answers;
// a worker that reports an error, is killed or hangs is replaced and loaded from the copy, with
// the error logged and the undo history gone; a new catalog keeps the history. Beside the worker's
// history the bridge keeps the page's undo steps (label and mode), in the order the worker answered:
// a change adds one and empties Redo, Undo and Redo move one across, and a load, a replaced worker
// or closing empties both.

import { entityLayer, gridLayer, type Doc } from "@glade/core";
import { createEditorHost, HISTORY_LIMIT, type EditorReply, type EditorRequest } from "@glade/edit";
import type { GladeError } from "@glade/errors";
import { describe, expect, it } from "vitest";
import {
  createEditorBridge,
  SILENCE_MS,
  type EditorBridgeDeps,
  type EditorWorker,
  type StepNote,
} from "../src/platform/editor-bridge";
import { findWithOps, ground, NEW_BOARD, NO_ITEMS, put } from "./editor/board";

type Listener = Parameters<EditorWorker["addEventListener"]>[1];

/** A worker in the page's own thread: the real host, with every message copied on its way. */
class FakeWorker implements EditorWorker {
  readonly received: EditorRequest[] = [];
  terminated = false;
  /** Killed, or hanging: it hears nothing and says nothing. */
  silent = false;
  private listeners = new Map<string, Listener[]>();
  private host = createEditorHost({
    find: findWithOps,
    post: (reply) => this.say(reply),
    defer: (run) => queueMicrotask(run),
  });

  postMessage(request: EditorRequest): void {
    const copy = structuredClone(request);
    this.received.push(copy);
    queueMicrotask(() => {
      if (!this.terminated && !this.silent) this.host.receive(copy);
    });
  }
  /** An answer reaching the page, from the host or made up by a test. */
  say(reply: EditorReply): void {
    if (this.silent) return;
    for (const hear of this.listeners.get("message") ?? []) hear({ data: structuredClone(reply) });
  }
  /** An uncaught error in the worker. Returns whether the page took it as handled. */
  crash(): boolean {
    let handled = false;
    const event = { preventDefault: () => (handled = true) };
    for (const hear of this.listeners.get("error") ?? []) hear(event);
    return handled;
  }
  terminate(): void {
    this.terminated = true;
  }
  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  /** The requests it got, by type. */
  types(): string[] {
    return this.received.map((r) => r.type);
  }
}

/** A bridge, the workers it started, what it logged, and its clock. */
function setup(over: Partial<EditorBridgeDeps> = {}) {
  const workers: FakeWorker[] = [];
  const logged: GladeError[] = [];
  let now = 0;
  let run: (() => void) | null = null;
  let every = 0;
  /** When the next tick is due. */
  let due = 0;
  const bridge = createEditorBridge({
    spawn() {
      const worker = new FakeWorker();
      workers.push(worker);
      return worker;
    },
    onError: (error) => logged.push(error),
    timers: {
      setInterval(tick, ms) {
        [run, every, due] = [tick, ms, now + ms];
        return 1;
      },
      clearInterval: () => (run = null),
      now: () => now,
    },
    ...over,
  });
  /** Let time pass: each tick runs when it is due, and its messages are delivered. */
  async function pass(ms: number) {
    const end = now + ms;
    while (run && due <= end) {
      now = due;
      due += every;
      run();
      await settle();
    }
    now = end;
  }
  /** The page was held up: the clock jumps, and only then does a tick run. */
  function jump(ms: number) {
    now += ms;
    due = now + every;
    run?.();
  }
  const worker = () => workers[workers.length - 1];
  return { bridge, workers, worker, logged, pass, jump, ticking: () => run !== null };
}

/** Let every message that is on its way arrive. */
const settle = () => new Promise<void>((done) => setTimeout(done, 0));

/** A bridge with a new board loaded. */
async function loaded(over: Partial<EditorBridgeDeps> = {}) {
  const s = setup(over);
  const first = await s.bridge.load(NEW_BOARD, NO_ITEMS);
  if (!first.ok) throw new Error("the board loads");
  return s;
}

const copyOf = (bridge: { doc(): Doc | null }): Doc => {
  const doc = bridge.doc();
  if (!doc) throw new Error("no copy");
  return doc;
};
const rows = (doc: Doc) => gridLayer<number>(doc, "ground").cells;
const things = (doc: Doc) => entityLayer(doc, "things").items;
const codes = (logged: GladeError[]) => logged.map((e) => e.code);

describe("loading", () => {
  it("has no copy until the worker answers, then the worker's new map, read-only", async () => {
    const { bridge, worker } = setup();
    let heard = 0;
    bridge.subscribe(() => heard++);
    const loading = bridge.load(NEW_BOARD, NO_ITEMS);
    expect(bridge.doc()).toBeNull();
    const result = await loading;
    expect(result.ok && result.value).toBe(bridge.doc());
    const doc = copyOf(bridge);
    expect([doc.game, doc.map, doc.name]).toEqual(["_fixture", "board", "Board"]);
    expect(rows(doc)).toEqual([
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]);
    expect(Object.isFrozen(doc) && Object.isFrozen(rows(doc)[0])).toBe(true);
    expect(heard).toBe(1);
    expect(worker().types()).toEqual(["load"]);
  });

  it("loads a map the page already holds, which becomes the copy", async () => {
    const first = await loaded();
    const board = copyOf(first.bridge);
    const { bridge, worker } = setup();
    const result = await bridge.load({ kind: "doc", doc: board }, NO_ITEMS);
    expect(result.ok && result.value).toBe(board);
    // Nothing came back: the worker holds its own copy of what it was sent.
    expect(worker().received[0]).toMatchObject({ source: { kind: "doc", doc: board } });
    expect((await bridge.transact([ground(0, 0, 0)], "Same")).ok).toBe(true);
  });

  it("answers with the worker's error for a map Glade doesn't have", async () => {
    const { bridge, logged } = setup();
    const attic = { kind: "new", game: "_fixture", map: "attic", name: "Attic" } as const;
    const result = await bridge.load(attic, NO_ITEMS);
    expect(result).toMatchObject({ ok: false, error: { code: "GLD-CHECK-001" } });
    expect(bridge.doc()).toBeNull();
    expect(logged).toEqual([]);
  });

  it("answers every request with GLD-WORKER-003 while no worker runs", async () => {
    const { bridge, workers } = setup();
    for (const result of [
      await bridge.transact([ground(0, 0, 1)], "Paint"),
      await bridge.preview([ground(0, 0, 1)]),
      await bridge.undo(),
      await bridge.redo(),
      await bridge.setCatalog(NO_ITEMS),
    ]) {
      expect(result).toMatchObject({ ok: false, error: { code: "GLD-WORKER-003" } });
    }
    expect(workers).toHaveLength(0);
  });
});

describe("a transaction, an undo and a redo", () => {
  it("come back as patches the copy has followed by the time they answer", async () => {
    const { bridge, worker } = await loaded();
    const done = await bridge.transact([ground(1, 0, 5)], "Paint");
    expect(done).toMatchObject({
      ok: true,
      value: {
        status: "committed",
        patch: { changes: [{ kind: "cell", layer: "ground", x: 1, y: 0, before: 0, after: 5 }] },
      },
    });
    expect(done.ok && "doc" in done.value).toBe(false);
    expect(rows(copyOf(bridge))[0]).toEqual([0, 5, 0]);

    const undone = await bridge.undo();
    expect(undone).toMatchObject({
      ok: true,
      value: {
        label: "Paint",
        patch: { changes: [{ kind: "cell", layer: "ground", x: 1, y: 0, before: 5, after: 0 }] },
      },
    });
    expect(rows(copyOf(bridge))[0]).toEqual([0, 0, 0]);

    const redone = await bridge.redo();
    expect(redone.ok && redone.value?.patch).toEqual(done.ok && done.value.patch);
    expect(rows(copyOf(bridge))[0]).toEqual([0, 5, 0]);
    expect(await bridge.redo()).toEqual({ ok: true, value: null });
    expect(worker().types()).toEqual(["load", "transact", "undo", "redo", "redo"]);
  });

  it("make the copy a new object that shares every unchanged row and entity", async () => {
    const { bridge } = await loaded();
    await bridge.transact([put("a", 0, 0), put("b", 2, 2)], "Put");
    const before = copyOf(bridge);
    let heard = 0;
    bridge.subscribe(() => heard++);

    await bridge.transact([ground(1, 1, 7)], "Paint");
    const painted = copyOf(bridge);
    expect(painted).not.toBe(before);
    expect(heard).toBe(1);
    // The old copy is as it was.
    expect(rows(before)[1]).toEqual([0, 0, 0]);
    expect(rows(painted)[1]).toEqual([0, 7, 0]);
    expect(rows(painted)[1]).not.toBe(rows(before)[1]);
    expect(rows(painted)[0]).toBe(rows(before)[0]);
    expect(rows(painted)[2]).toBe(rows(before)[2]);
    // A layer nothing changed in is shared whole, and so are its entities.
    expect(painted.layers.things).toBe(before.layers.things);

    await bridge.transact([put("c", 1, 0)], "Put");
    const added = copyOf(bridge);
    expect(added).not.toBe(painted);
    expect(things(added).a).toBe(things(painted).a);
    expect(things(added).b).toBe(things(painted).b);
    expect(added.layers.ground).toBe(painted.layers.ground);

    await bridge.undo();
    const undone = copyOf(bridge);
    expect(undone).not.toBe(added);
    expect(undone).toEqual(painted);
    expect(things(undone).a).toBe(things(added).a);
    expect(rows(undone)[1]).toBe(rows(added)[1]);

    await bridge.redo();
    expect(copyOf(bridge)).not.toBe(undone);
    expect(things(copyOf(bridge)).b).toBe(things(undone).b);
    expect(Object.isFrozen(things(copyOf(bridge)).c)).toBe(true);
  });

  it("leave the copy alone when the change is rejected or changes nothing", async () => {
    const { bridge } = await loaded();
    await bridge.transact([put("a", 0, 0)], "Put");
    const before = copyOf(bridge);
    const crowded = await bridge.transact([put("b", 0, 0)], "Crowd");
    expect(crowded).toMatchObject({
      ok: true,
      value: { status: "rejected", added: [{ ruleId: "F1" }] },
    });
    const same = await bridge.transact([ground(0, 0, 0)], "Same");
    expect(same).toMatchObject({ ok: true, value: { status: "unchanged" } });
    expect(copyOf(bridge)).toBe(before);
    const kept = await bridge.transact([put("b", 0, 0)], "Crowd", "lenient");
    expect(kept).toMatchObject({ ok: true, value: { status: "committed" } });
    expect(Object.keys(things(copyOf(bridge)))).toEqual(["a", "b"]);
  });

  it("follow in the order the worker answered, however they were asked", async () => {
    const { bridge } = await loaded();
    const all = await Promise.all([
      bridge.transact([ground(0, 0, 1)], "One"),
      bridge.transact([ground(0, 0, 2)], "Two"),
      bridge.undo(),
      bridge.transact([ground(0, 0, 3)], "Three"),
    ]);
    expect(all.every((r) => r.ok)).toBe(true);
    expect(rows(copyOf(bridge))[0][0]).toBe(3);
  });

  it("answer GLD-CHECK-001 for a request that can't cross to the worker", async () => {
    const { bridge, logged } = await loaded();
    const result = await bridge.transact([{ op: "setGround", x: () => 0 }], "Bad");
    expect(result).toMatchObject({
      ok: false,
      error: { code: "GLD-CHECK-001", detail: { reason: "the request can't be sent" } },
    });
    expect(logged).toEqual([]);
    expect((await bridge.transact([ground(0, 0, 1)], "Paint")).ok).toBe(true);
  });
});

describe("the undo steps", () => {
  const labels = (steps: { undo: readonly StepNote[]; redo: readonly StepNote[] }) => ({
    undo: steps.undo.map((n) => n.label),
    redo: steps.redo.map((n) => n.label),
  });

  it("start empty, and a committed change adds one with its label and mode", async () => {
    const { bridge } = await loaded();
    expect(bridge.history()).toEqual({ undo: [], redo: [] });
    await bridge.transact([ground(0, 0, 1)], { label: "paint 1 cell", mode: "ground" });
    await bridge.transact([put("a", 1, 1)], "put 1 thing");
    expect(bridge.history()).toEqual({
      undo: [{ label: "paint 1 cell", mode: "ground" }, { label: "put 1 thing" }],
      redo: [],
    });
  });

  it("Undo moves the newest to Redo and Redo brings it back, each answering with its mode", async () => {
    const { bridge, worker } = await loaded();
    await bridge.transact([ground(0, 0, 1)], { label: "One", mode: "first" });
    await bridge.transact([ground(1, 0, 2)], { label: "Two", mode: "second" });

    const undone = await bridge.undo();
    expect(undone).toMatchObject({ ok: true, value: { label: "Two", mode: "second" } });
    expect(labels(bridge.history())).toEqual({ undo: ["One"], redo: ["Two"] });
    expect(await bridge.undo()).toMatchObject({ value: { label: "One", mode: "first" } });
    expect(labels(bridge.history())).toEqual({ undo: [], redo: ["Two", "One"] });
    expect(rows(copyOf(bridge))[0]).toEqual([0, 0, 0]);

    expect(await bridge.redo()).toMatchObject({ value: { label: "One", mode: "first" } });
    expect(labels(bridge.history())).toEqual({ undo: ["One"], redo: ["Two"] });
    expect(rows(copyOf(bridge))[0]).toEqual([1, 0, 0]);
    // The worker was asked for its own undo and redo: the page's list only names them.
    expect(worker().types()).toEqual(["load", "transact", "transact", "undo", "undo", "redo"]);
  });

  it("a new change empties Redo", async () => {
    const { bridge } = await loaded();
    await bridge.transact([ground(0, 0, 1)], "One");
    await bridge.transact([ground(0, 0, 2)], "Two");
    await bridge.undo();
    expect(labels(bridge.history())).toEqual({ undo: ["One"], redo: ["Two"] });
    await bridge.transact([ground(0, 0, 3)], "Three");
    expect(labels(bridge.history())).toEqual({ undo: ["One", "Three"], redo: [] });
    expect(await bridge.redo()).toEqual({ ok: true, value: null });
  });

  it("a change that is rejected, changes nothing or can't be sent adds no step", async () => {
    const { bridge } = await loaded();
    await bridge.transact([put("a", 0, 0)], "Put");
    await bridge.undo();
    await bridge.transact([put("b", 1, 1)], "Put");
    const before = bridge.history();
    await bridge.transact([put("c", 1, 1)], "Crowd");
    await bridge.transact([ground(0, 0, 0)], "Same");
    await bridge.transact([{ op: "setGround", x: () => 0 }], "Bad");
    expect(bridge.history()).toBe(before);
    expect(labels(before)).toEqual({ undo: ["Put"], redo: [] });
  });

  it("follow the worker's answers in order, however they were asked", async () => {
    const { bridge } = await loaded();
    await Promise.all([
      bridge.transact([ground(0, 0, 1)], "One"),
      bridge.transact([ground(0, 0, 2)], "Two"),
      bridge.undo(),
      bridge.undo(),
      bridge.redo(),
      bridge.undo(),
      bridge.undo(),
    ]);
    expect(labels(bridge.history())).toEqual({ undo: [], redo: ["Two", "One"] });
  });

  it("are the same object until they change, and each change is heard once", async () => {
    const { bridge } = await loaded();
    let heard = 0;
    bridge.subscribe(() => heard++);
    const empty = bridge.history();
    await bridge.transact([ground(0, 0, 0)], "Same");
    expect(bridge.history()).toBe(empty);
    expect(heard).toBe(0);
    await bridge.transact([ground(0, 0, 1)], "Paint");
    expect(heard).toBe(1);
    const one = bridge.history();
    expect(one).not.toBe(empty);
    await bridge.undo();
    expect(heard).toBe(2);
    expect(await bridge.undo()).toEqual({ ok: true, value: null });
    expect(heard).toBe(2);
  });

  it("keep at most as many steps as the worker does", async () => {
    const { bridge } = await loaded();
    for (let i = 1; i <= HISTORY_LIMIT + 2; i++) {
      await bridge.transact([ground(i % 3, 0, i)], `Paint ${i}`);
    }
    const { undo } = labels(bridge.history());
    expect(undo).toHaveLength(HISTORY_LIMIT);
    expect(undo[0]).toBe("Paint 3");
    expect(undo.at(-1)).toBe(`Paint ${HISTORY_LIMIT + 2}`);
  });

  it("are emptied when the worker has nothing to undo or redo after all", async () => {
    const { bridge, worker } = await loaded();
    await bridge.transact([ground(0, 0, 1)], "One");
    await bridge.undo();
    await bridge.transact([ground(0, 0, 2)], "Two");
    // The worker answers as if it had no steps (only a bug in Glade could make the two differ).
    const w = worker();
    const ask = w.postMessage.bind(w);
    w.postMessage = (request) => {
      if (request.type !== "undo") return ask(request);
      queueMicrotask(() => w.say({ id: request.id, result: { ok: true, value: null } }));
    };
    expect(await bridge.undo()).toEqual({ ok: true, value: null });
    expect(labels(bridge.history())).toEqual({ undo: [], redo: [] });
  });

  it("start again with a load, a replaced worker and closing", async () => {
    const s = await loaded();
    const { bridge } = s;
    let paint = 0;
    /** Two new values on a cell, so both are changes; the second undone. */
    const twoSteps = async () => {
      await bridge.transact([ground(0, 0, ++paint)], "One");
      await bridge.transact([ground(0, 0, ++paint)], "Two");
      await bridge.undo();
      expect(labels(bridge.history())).toEqual({ undo: ["One"], redo: ["Two"] });
    };
    await twoSteps();
    await bridge.load(NEW_BOARD, NO_ITEMS);
    expect(bridge.history()).toEqual({ undo: [], redo: [] });

    await twoSteps();
    let heard = 0;
    bridge.subscribe(() => heard++);
    s.worker().crash();
    expect(bridge.history()).toEqual({ undo: [], redo: [] });
    expect(heard).toBe(1);
    await settle();
    // The new worker has no steps either.
    expect(await bridge.undo()).toEqual({ ok: true, value: null });
    expect(await bridge.redo()).toEqual({ ok: true, value: null });

    await twoSteps();
    bridge.close();
    expect(bridge.history()).toEqual({ undo: [], redo: [] });
  });

  it("are kept with a new catalog, as the worker keeps its history", async () => {
    const { bridge } = await loaded();
    await bridge.transact([ground(0, 0, 1)], "Paint");
    await bridge.setCatalog({ entries: [{ type: "rock", kind: "thing" }] });
    expect(labels(bridge.history())).toEqual({ undo: ["Paint"], redo: [] });
  });
});

describe("previews", () => {
  it("check ops in the worker and change nothing", async () => {
    const { bridge } = await loaded();
    const before = copyOf(bridge);
    const preview = await bridge.preview([ground(0, 0, 4)]);
    expect(preview).toMatchObject({ ok: true, value: { status: "committed" } });
    expect(copyOf(bridge)).toBe(before);
    expect(await bridge.undo()).toEqual({ ok: true, value: null });
  });

  it("of two, only the newest answers", async () => {
    const { bridge, worker } = await loaded();
    await bridge.transact([put("a", 0, 0)], "Put");
    const older = bridge.preview([put("b", 0, 0)]);
    const newer = bridge.preview([put("b", 1, 0)]);
    expect(await older).toEqual({ ok: true, value: { status: "superseded" } });
    expect(await newer).toMatchObject({ ok: true, value: { status: "committed" } });
    const tokens = worker().received.flatMap((r) => (r.type === "preview" ? [r.token] : []));
    expect(tokens[1]).toBeGreaterThan(tokens[0]);
  });

  it("the older stays unanswered even when the worker did answer it", async () => {
    const { bridge, worker } = await loaded();
    // A worker that answers every preview itself, oldest first, as one without the rule would.
    worker().silent = true;
    const older = bridge.preview([ground(0, 0, 1)]);
    const newer = bridge.preview([ground(0, 0, 2)]);
    const [first, second] = worker().received.filter((r) => r.type === "preview");
    const answers: unknown[] = [];
    void older.then((a) => answers.push(a));
    void newer.then((a) => answers.push(a));
    await settle();
    // The older was told at once, before any answer came.
    expect(answers).toEqual([{ ok: true, value: { status: "superseded" } }]);
    const answer = (status: "rejected" | "committed"): EditorReply["result"] => ({
      ok: true,
      value: {
        status,
        patch: { changes: [] },
        violations: [],
        added: [],
        region: null,
        leftOut: [],
      },
    });
    worker().silent = false;
    worker().say({ id: first.id, result: answer("rejected") });
    worker().say({ id: second.id, result: answer("committed") });
    expect(await newer).toMatchObject({ ok: true, value: { status: "committed" } });
    expect(answers).toHaveLength(2);
  });

  it("a preview after an answered one is a new newest", async () => {
    const { bridge } = await loaded();
    expect(await bridge.preview([ground(0, 0, 1)])).toMatchObject({
      value: { status: "committed" },
    });
    expect(await bridge.preview([ground(0, 0, 0)])).toMatchObject({
      value: { status: "unchanged" },
    });
  });
});

describe("a worker that dies", () => {
  /** A board with two committed edits, so there is undo history and a copy worth keeping. */
  async function edited() {
    const s = await loaded();
    await s.bridge.transact([ground(2, 1, 9)], "Paint");
    await s.bridge.transact([put("a", 1, 1)], "Put");
    return { ...s, before: copyOf(s.bridge) };
  }

  /** The new worker holds the same map as the copy, and has no undo history. */
  async function intact(s: Awaited<ReturnType<typeof edited>>) {
    const { bridge, before } = s;
    expect(copyOf(bridge)).toBe(before);
    expect(s.worker().received[0]).toMatchObject({ type: "load", source: { kind: "doc" } });
    expect((s.worker().received[0] as { source: { doc: Doc } }).source.doc).toEqual(before);
    // Its map is the copy: painting what is already there changes nothing, and a second thing on
    // the taken cell is still one too many.
    expect(await bridge.transact([ground(2, 1, 9)], "Same")).toMatchObject({
      value: { status: "unchanged" },
    });
    expect(await bridge.transact([put("b", 1, 1)], "Crowd")).toMatchObject({
      value: { status: "rejected" },
    });
    expect(await bridge.undo()).toEqual({ ok: true, value: null });
    expect(await bridge.redo()).toEqual({ ok: true, value: null });
    // And it edits on from there.
    expect(await bridge.transact([ground(0, 0, 1)], "Paint")).toMatchObject({
      value: { status: "committed" },
    });
    expect((await bridge.undo()).ok && rows(copyOf(bridge))[0][0]).toBe(0);
  }

  it("with an error is replaced at once and loaded from the copy; GLD-WORKER-002 is logged", async () => {
    const s = await edited();
    const [first] = s.workers;
    let heard = 0;
    s.bridge.subscribe(() => heard++);
    expect(first.crash()).toBe(true);
    expect(first.terminated).toBe(true);
    expect(s.workers).toHaveLength(2);
    expect(s.logged).toMatchObject([{ code: "GLD-WORKER-002", detail: { reason: "error" } }]);
    expect(s.bridge.restarts()).toBe(1);
    expect(heard).toBe(1);
    await settle();
    await intact(s);
    expect(s.logged).toHaveLength(1);
  });

  it("silently (killed) is replaced after 5 s without an answer; GLD-WORKER-001 is logged", async () => {
    const s = await edited();
    const [first] = s.workers;
    first.silent = true;
    const asked = s.bridge.transact([ground(0, 0, 3)], "Paint");
    await s.pass(SILENCE_MS - 500);
    expect(s.workers).toHaveLength(1);
    expect(s.logged).toEqual([]);
    await s.pass(500);
    expect(first.terminated).toBe(true);
    expect(s.workers).toHaveLength(2);
    expect(s.logged).toMatchObject([{ code: "GLD-WORKER-001", detail: { waitedMs: 5000 } }]);
    // The request that waited gets the error; the edit never happened.
    expect(await asked).toMatchObject({ ok: false, error: { code: "GLD-WORKER-001" } });
    expect(s.bridge.restarts()).toBe(1);
    await intact(s);
  });

  it("gets its full 5 s, also when the request came in the middle of a tick", async () => {
    const s = await edited();
    s.workers[0].silent = true;
    // 400 ms into a tick.
    await s.pass(400);
    void s.bridge.transact([ground(0, 0, 3)], "Paint");
    // The clock has ticked 5 s' worth since the last answer, but the request is 4.6 s old.
    await s.pass(SILENCE_MS - 400);
    expect(s.workers).toHaveLength(1);
    // The next tick finds 5.1 s of silence.
    await s.pass(500);
    expect(s.workers).toHaveLength(2);
  });

  it("is found after 5 s also while previews keep coming, as in a drag", async () => {
    const s = await edited();
    s.workers[0].silent = true;
    const previews = [];
    for (let i = 0; i < 49; i++) {
      previews.push(s.bridge.preview([ground(0, 0, i)]));
      await s.pass(100);
    }
    expect(s.workers).toHaveLength(1);
    await s.pass(100);
    expect(s.workers).toHaveLength(2);
    expect(codes(s.logged)).toEqual(["GLD-WORKER-001"]);
    const answers = await Promise.all(previews);
    expect(answers.slice(0, -1).every((a) => a.ok && a.value.status === "superseded")).toBe(true);
    expect(answers.at(-1)).toMatchObject({ ok: false, error: { code: "GLD-WORKER-001" } });
  });

  it("while nobody asks anything is found by the bridge's own ping", async () => {
    const s = await edited();
    s.workers[0].silent = true;
    await s.pass(5000);
    expect(s.workers[0].types().at(-1)).toBe("ping");
    expect(s.workers).toHaveLength(1);
    await s.pass(SILENCE_MS);
    expect(s.workers).toHaveLength(2);
    expect(codes(s.logged)).toEqual(["GLD-WORKER-001"]);
    await intact(s);
  });

  it("is left alone while it answers: pings, and requests under 5 s", async () => {
    const s = await edited();
    await s.pass(60_000);
    expect(s.workers).toHaveLength(1);
    expect(
      s
        .worker()
        .types()
        .filter((t) => t === "ping"),
    ).toHaveLength(12);
    expect(s.logged).toEqual([]);
    expect(s.bridge.restarts()).toBe(0);
  });

  it("is not taken for dead when it was the page that was held up", async () => {
    const s = await edited();
    s.workers[0].silent = true;
    const asked = s.bridge.transact([ground(0, 0, 3)], "Paint");
    // A minute with no tick (a long 3D build, a sleeping tab) counts as one second.
    s.jump(60_000);
    expect(s.workers).toHaveLength(1);
    s.workers[0].silent = false;
    s.workers[0].postMessage(s.workers[0].received.at(-1) as EditorRequest);
    expect(await asked).toMatchObject({ ok: true, value: { status: "committed" } });
    expect(s.logged).toEqual([]);
  });

  it("fails every request that waited, and ignores what the old worker still says", async () => {
    const s = await edited();
    const [first] = s.workers;
    first.silent = true;
    const waiting = [
      s.bridge.transact([ground(0, 0, 3)], "Paint"),
      s.bridge.preview([ground(0, 0, 3)]),
      s.bridge.undo(),
    ];
    const ids = first.received.slice(-3).map((r) => r.id);
    first.silent = false;
    first.crash();
    for (const result of await Promise.all(waiting)) {
      expect(result).toMatchObject({ ok: false, error: { code: "GLD-WORKER-002" } });
    }
    // A late answer from the dead worker changes nothing.
    first.say({
      id: ids[0],
      result: {
        ok: true,
        value: {
          status: "committed",
          patch: { changes: [{ kind: "cell", layer: "ground", x: 0, y: 0, before: 0, after: 3 }] },
          violations: [],
          added: [],
          region: null,
          leftOut: [],
        },
      },
    });
    first.crash();
    expect(s.workers).toHaveLength(2);
    await settle();
    await intact(s);
  });

  it("before its first map was loaded gets the load again", async () => {
    const s = setup();
    const loading = s.bridge.load(NEW_BOARD, NO_ITEMS);
    s.workers[0].silent = true;
    await s.pass(SILENCE_MS);
    expect(s.workers).toHaveLength(2);
    const result = await loading;
    expect(result.ok && result.value.name).toBe("Board");
    expect(s.worker().received[0]).toMatchObject({ type: "load", source: NEW_BOARD });
    expect(codes(s.logged)).toEqual(["GLD-WORKER-001"]);
  });

  it("is loaded with the newest catalog", async () => {
    const s = await edited();
    const rocks = { entries: [{ type: "rock", kind: "thing" }] };
    await s.bridge.setCatalog(rocks);
    s.workers[0].crash();
    expect(s.worker().received[0]).toMatchObject({ type: "load", catalog: rocks });
  });

  it("three times in a minute is replaced; the fourth time the bridge stops, and says so", async () => {
    const s = await edited();
    for (let i = 0; i < 3; i++) s.worker().crash();
    expect(s.workers).toHaveLength(4);
    expect(s.bridge.restarts()).toBe(3);
    s.worker().crash();
    expect(s.workers).toHaveLength(4);
    expect(codes(s.logged)).toEqual([...Array<string>(4).fill("GLD-WORKER-002"), "GLD-WORKER-003"]);
    expect(s.ticking()).toBe(false);
    // The map is still on screen; nothing can change it until a map is loaded again.
    expect(copyOf(s.bridge)).toBe(s.before);
    expect(await s.bridge.transact([ground(0, 0, 1)], "Paint")).toMatchObject({
      ok: false,
      error: { code: "GLD-WORKER-003" },
    });
    const again = await s.bridge.load({ kind: "doc", doc: s.before }, NO_ITEMS);
    expect(again.ok).toBe(true);
    expect(s.workers).toHaveLength(5);
  });

  it("once in a while is always replaced: restarts more than a minute apart don't add up", async () => {
    const s = await edited();
    for (let i = 0; i < 6; i++) {
      s.worker().crash();
      await s.pass(61_000);
    }
    expect(s.workers).toHaveLength(7);
    expect(codes(s.logged)).not.toContain("GLD-WORKER-003");
  });

  it("that can't be started at all ends the load with the error", async () => {
    const s = setup({
      spawn() {
        throw new Error("workers are off");
      },
    });
    const result = await s.bridge.load(NEW_BOARD, NO_ITEMS);
    expect(result).toMatchObject({ ok: false, error: { code: "GLD-WORKER-003" } });
    expect(codes(s.logged)).toEqual([...Array<string>(4).fill("GLD-WORKER-002"), "GLD-WORKER-003"]);
    expect(s.logged[0]).toMatchObject({ detail: { reason: "can't start" } });
  });

  it("whose answer doesn't fit the copy is replaced from the copy, which wins", async () => {
    const s = await edited();
    s.worker().silent = true;
    const asked = s.bridge.transact([ground(0, 0, 3)], "Paint");
    await settle();
    const { id } = s.worker().received.at(-1) as EditorRequest;
    s.worker().silent = false;
    // An answer whose "before" is not what the copy holds.
    s.worker().say({
      id,
      result: {
        ok: true,
        value: {
          status: "committed",
          patch: { changes: [{ kind: "cell", layer: "ground", x: 0, y: 0, before: 8, after: 3 }] },
          violations: [],
          added: [],
          region: null,
          leftOut: [],
        },
      },
    });
    expect(await asked).toMatchObject({ ok: false, error: { code: "GLD-CHECK-001" } });
    expect(codes(s.logged)).toEqual(["GLD-CHECK-001"]);
    expect(s.workers).toHaveLength(2);
    await settle();
    await intact(s);
  });

  it("logs a reload the new worker refuses", async () => {
    const s = await edited();
    s.workers[0].crash();
    const reload = s.worker().received[0];
    s.worker().silent = true;
    await settle();
    s.worker().silent = false;
    s.worker().say({
      id: reload.id,
      result: {
        ok: false,
        error: {
          code: "GLD-CHECK-001",
          step: "check",
          severity: "error",
          userText: "safe-failure",
        },
      },
    });
    expect(codes(s.logged)).toEqual(["GLD-WORKER-002", "GLD-CHECK-001"]);
  });
});

describe("a new catalog", () => {
  it("goes to the worker, which keeps the undo history", async () => {
    const { bridge, worker } = await loaded();
    await bridge.transact([ground(0, 0, 2)], "Paint");
    const rocks = { entries: [{ type: "rock", kind: "thing" }] };
    expect(await bridge.setCatalog(rocks)).toEqual({ ok: true, value: null });
    expect(worker().received.at(-1)).toMatchObject({ type: "setCatalog", catalog: rocks });
    // What the worker got is its own arrays, not the page's.
    expect((worker().received.at(-1) as { catalog: typeof rocks }).catalog.entries).not.toBe(
      rocks.entries,
    );
    const undone = await bridge.undo();
    expect(undone.ok && undone.value?.label).toBe("Paint");
    expect(rows(copyOf(bridge))[0][0]).toBe(0);
  });
});

describe("closing", () => {
  it("stops the worker and the clock, forgets the copy and answers what waited", async () => {
    const s = await loaded();
    let heard = 0;
    s.bridge.subscribe(() => heard++);
    const asked = s.bridge.transact([ground(0, 0, 1)], "Paint");
    s.bridge.close();
    expect(await asked).toMatchObject({
      ok: false,
      error: { code: "GLD-WORKER-003", detail: { reason: "closed" } },
    });
    expect(s.workers[0].terminated).toBe(true);
    expect(s.ticking()).toBe(false);
    expect(s.bridge.doc()).toBeNull();
    expect(heard).toBe(1);
    expect(s.logged).toEqual([]);
  });

  it("can be followed by a new load, with a new worker", async () => {
    const s = await loaded();
    s.bridge.close();
    const again = await s.bridge.load(NEW_BOARD, NO_ITEMS);
    expect(again.ok).toBe(true);
    expect(s.workers).toHaveLength(2);
    expect(s.ticking()).toBe(true);
  });

  it("stops telling a listener that left", async () => {
    const { bridge } = await loaded();
    let heard = 0;
    const leave = bridge.subscribe(() => heard++);
    leave();
    await bridge.transact([ground(0, 0, 1)], "Paint");
    expect(heard).toBe(0);
  });
});
