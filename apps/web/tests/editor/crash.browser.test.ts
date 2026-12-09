// The editor worker as a real thread, in a real browser (the `browser` test project): the bridge
// loads a map into it and follows its patches, and a worker that is killed, hangs or crashes is
// replaced and loaded from the page's copy. The waits are the real ones: 5 s of silence.

import type { Doc } from "@glade/core";
import type { GladeError } from "@glade/errors";
import { describe, expect, it, vi } from "vitest";
import { browserEditor, createEditorBridge, SILENCE_MS } from "../../src/platform/editor-bridge";
import { ground, NEW_BOARD, NO_ITEMS, put } from "./board";

/** A bridge to real workers, the workers it started and what it logged. */
function setup() {
  const workers: Worker[] = [];
  const logged: GladeError[] = [];
  const bridge = createEditorBridge({
    spawn() {
      const worker = new Worker(new URL("./board.worker.ts", import.meta.url), { type: "module" });
      workers.push(worker);
      return worker;
    },
    onError: (error) => logged.push(error),
    timers: {
      setInterval: (run, ms) => window.setInterval(run, ms),
      clearInterval: (handle) => window.clearInterval(handle as number),
      now: () => performance.now(),
    },
  });
  return { bridge, workers, logged };
}

/** A board with two committed edits: a copy worth keeping, and undo history to lose. */
async function edited() {
  const s = setup();
  expect((await s.bridge.load(NEW_BOARD, NO_ITEMS)).ok).toBe(true);
  expect(await s.bridge.transact([ground(2, 1, 9)], "Paint")).toMatchObject({
    value: { status: "committed" },
  });
  expect(await s.bridge.transact([put("a", 1, 1)], "Put")).toMatchObject({
    value: { status: "committed" },
  });
  return { ...s, before: s.bridge.doc() as Doc };
}

/** The map is intact: the copy is the same object, and the new worker holds the same map. */
async function intact({ bridge, before }: Awaited<ReturnType<typeof edited>>) {
  expect(bridge.doc()).toBe(before);
  // The new worker's map has both edits: the same paint changes nothing, and the taken cell is
  // still taken (the board allows one thing per cell).
  expect(await bridge.transact([ground(2, 1, 9)], "Same")).toMatchObject({
    value: { status: "unchanged" },
  });
  expect(await bridge.transact([put("b", 1, 1)], "Crowd")).toMatchObject({
    value: { status: "rejected", added: [{ ruleId: "F1" }] },
  });
  // Undo history started again: the two edits from before can't be undone.
  expect(await bridge.undo()).toEqual({ ok: true, value: null });
  // And editing goes on, with undo, from here.
  expect(await bridge.transact([ground(0, 0, 4)], "Paint")).toMatchObject({
    value: { status: "committed" },
  });
  expect(await bridge.undo()).toMatchObject({ value: { label: "Paint" } });
  expect(bridge.doc()).toEqual(before);
}

describe("a real editor worker", () => {
  it("makes the map, and its patches move the page's copy", async () => {
    const { bridge, logged } = setup();
    const loaded = await bridge.load(NEW_BOARD, NO_ITEMS);
    const first = bridge.doc() as Doc;
    expect(loaded.ok && loaded.value).toBe(first);
    expect([first.game, first.map, first.name]).toEqual(["_fixture", "board", "Board"]);
    const done = await bridge.transact([ground(1, 0, 5)], "Paint");
    expect(done).toMatchObject({
      value: { patch: { changes: [{ kind: "cell", x: 1, y: 0, before: 0, after: 5 }] } },
    });
    const second = bridge.doc() as Doc;
    expect(second).not.toBe(first);
    expect(second.layers.things).toBe(first.layers.things);
    expect(await bridge.undo()).toMatchObject({ value: { label: "Paint" } });
    expect(bridge.doc()).toEqual(first);
    expect(await bridge.redo()).toMatchObject({ value: { label: "Paint" } });
    expect(bridge.doc()).toEqual(second);
    const [older, newer] = await Promise.all([
      bridge.preview([ground(0, 0, 1)]),
      bridge.preview([ground(0, 0, 2)]),
    ]);
    expect(older).toEqual({ ok: true, value: { status: "superseded" } });
    expect(newer).toMatchObject({ value: { status: "committed" } });
    expect(logged).toEqual([]);
    bridge.close();
  });

  it("that is killed is replaced after 5 s of silence, and the map is intact", async () => {
    const s = await edited();
    s.workers[0].terminate();
    const started = performance.now();
    const asked = await s.bridge.transact([ground(0, 0, 3)], "Paint");
    const waited = performance.now() - started;
    expect(asked).toMatchObject({ ok: false, error: { code: "GLD-WORKER-001" } });
    expect(waited).toBeGreaterThanOrEqual(SILENCE_MS);
    expect(waited).toBeLessThan(SILENCE_MS + 2000);
    expect(s.workers).toHaveLength(2);
    expect(s.logged).toMatchObject([{ code: "GLD-WORKER-001", detail: { waitedMs: 5000 } }]);
    expect(s.bridge.restarts()).toBe(1);
    await intact(s);
    s.bridge.close();
  });

  it("that hangs is replaced after 5 s of silence, and the map is intact", async () => {
    const s = await edited();
    const started = performance.now();
    const asked = await s.bridge.transact([{ op: "hang" }], "Hang");
    expect(asked).toMatchObject({ ok: false, error: { code: "GLD-WORKER-001" } });
    expect(performance.now() - started).toBeGreaterThanOrEqual(SILENCE_MS);
    expect(s.workers).toHaveLength(2);
    expect(s.logged.map((e) => e.code)).toEqual(["GLD-WORKER-001"]);
    await intact(s);
    s.bridge.close();
  });

  it("that crashes is replaced at once, and the map is intact", async () => {
    const s = await edited();
    // The op itself changes nothing; a moment later the worker throws outside any request.
    expect(await s.bridge.transact([{ op: "crashLater" }], "Crash")).toMatchObject({
      value: { status: "unchanged" },
    });
    await vi.waitFor(() => expect(s.bridge.restarts()).toBe(1));
    expect(s.workers).toHaveLength(2);
    expect(s.logged).toMatchObject([{ code: "GLD-WORKER-002", detail: { reason: "error" } }]);
    await intact(s);
    s.bridge.close();
  });
});

describe("the app's own editor worker", () => {
  it("starts in this browser and makes a new map of a real game", async () => {
    const logged: GladeError[] = [];
    const bridge = browserEditor(window, (error) => logged.push(error));
    const island = { kind: "new", game: "petit-planet", map: "planet", name: "Island" } as const;
    const loaded = await bridge.load(island, NO_ITEMS);
    expect(loaded).toMatchObject({ ok: true, value: { game: "petit-planet", name: "Island" } });
    expect(Object.isFrozen(bridge.doc())).toBe(true);
    // Nothing was done, so there is nothing to undo; the island has the shared ops for things,
    // and none that paints.
    expect(await bridge.undo()).toEqual({ ok: true, value: null });
    expect(await bridge.transact([{ op: "paint" }], "Paint")).toMatchObject({
      ok: false,
      error: { code: "GLD-CHECK-001", detail: { reason: "no such op" } },
    });
    expect(logged).toEqual([]);
    bridge.close();
  });
});
