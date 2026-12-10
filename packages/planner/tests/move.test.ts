// Moving things with a drag (docs/planner/behaviour.md, Moving things): the Move tool knows the
// things a drag carries and the grid a step is counted in (the coarsest of theirs); the copy
// follows the pointer's way from where it grabbed, in whole steps; a drag let go runs the five
// steps, one move op for each thing, one undo step named "move 1 item"; where the rules refuse the
// spot nothing moves, and off the ground, off the grid or where it started it means nothing. A
// press on a cup that stands on a selected table is a press on the selection.

import { entityLayer, type Bound, type Doc, type Entity, type ThingRef } from "@glade/core";
import { createEditor, objectOps, type Editor, type TxAnswer } from "@glade/edit";
import { ok } from "@glade/errors";
import { actionIds, createLogger, createRing, plannerEvents, type Ring } from "@glade/logging";
import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import {
  moveFits,
  movedThings,
  moveStep,
  moveTool,
  onSelection,
  planOps,
  runAction,
  stillStep,
  type MapDrop,
  type MoveTool,
  type Outcome,
  type PipelineDeps,
} from "../src/pipeline";
import { newYard, yardGame, type Thing } from "./yard";

/** The yard with two tables and a lamp: t1 at (0, 0), t2 at (4, 0), l1 at (0, 6), half units. */
function yardWithThings(editor: Editor) {
  for (const op of [
    { op: "place", type: "table", x: 0, y: 0, id: "t1" },
    { op: "place", type: "table", x: 4, y: 0, id: "t2" },
    { op: "place", type: "lamp", x: 0, y: 6, id: "l1" },
  ]) {
    const r = editor.transact([op], "set up");
    if (!r.ok || r.value.status !== "committed") throw new Error("the yard won't set up");
  }
}

const t1 = { layer: "things", id: "t1" };
const t2 = { layer: "things", id: "t2" };
const l1 = { layer: "things", id: "l1" };

/**
 * The yard with trees on whole units (its own layer and grid) and cups on the tables (the map's
 * onTop), for what the Move tool carries.
 */
function withTreesAndCups(doc: Doc): { game: Bound; doc: Doc } {
  const game = {
    ...yardGame,
    objects: {
      ...yardGame.objects,
      trees: { grid: "tile", at: { x: "X", y: "Y" }, takes: [{ kind: "tree" }] },
    },
    onTop: { cups: { field: "on" } },
    locate: (g: Bound, d: Doc, layer: string, at: [number, number] | Entity) =>
      layer === "trees" && !Array.isArray(at)
        ? [{ grid: "tile", x: at.X as number, y: at.Y as number, w: 1, h: 1 }]
        : yardGame.locate(g, d, layer, at),
  } as unknown as Bound;
  const tree: Entity = { id: "o1", type: "oak", X: 2, Y: 3 };
  const cup: Entity = { id: "c1", type: "cup", on: "t1", x: 0, y: 0 };
  const layers = {
    ...doc.layers,
    trees: { kind: "entities", items: { o1: tree } },
    cups: { kind: "entities", items: { c1: cup } },
  } as Doc["layers"];
  return { game, doc: { ...doc, layers } };
}

describe("the Move tool", () => {
  let editor: Editor;
  beforeEach(() => {
    editor = createEditor({ game: yardGame, ops: objectOps, doc: newYard() });
    yardWithThings(editor);
  });

  it("knows the things a drag carries: where each stands, its footprint, its grid", () => {
    const tool = moveTool(yardGame, editor.doc(), [t1, l1])!;
    expect(tool.grid).toBe("half");
    expect(tool.cell).toEqual([0.5, 0.5]);
    expect(tool.things.map((t) => [t.thing.id, t.cell, t.size, t.grid, t.per])).toEqual([
      ["t1", { x: 0, y: 0 }, { w: 2, h: 2 }, { w: 12, h: 8 }, [1, 1]],
      ["l1", { x: 0, y: 6 }, { w: 2, h: 1 }, { w: 12, h: 8 }, [1, 1]],
    ]);
  });

  it("counts steps in the coarsest grid: a tree that comes along makes them whole units", () => {
    const { game, doc } = withTreesAndCups(editor.doc());
    const oak = { layer: "trees", id: "o1" };
    expect(moveTool(game, doc, [oak])!.cell).toEqual([1, 1]);
    const both = moveTool(game, doc, [t1, oak])!;
    expect(both.grid).toBe("tile");
    expect(both.things.map((t) => [t.thing.id, t.per])).toEqual([
      ["t1", [2, 2]],
      ["o1", [1, 1]],
    ]);
    const moved = movedThings(both, { dx: 1, dy: -1 });
    expect(moved.map((m) => m.thing)).toMatchObject([
      { id: "t1", x: 2, y: -2 },
      { id: "o1", X: 3, Y: 2 },
    ]);
  });

  it("carries nothing that only stands on another, and nothing it doesn't know", () => {
    const { game, doc } = withTreesAndCups(editor.doc());
    const cup = { layer: "cups", id: "c1" };
    expect(moveTool(game, doc, [cup])).toBeNull();
    expect(moveTool(game, doc, [cup, t1])!.things.map((t) => t.thing.id)).toEqual(["t1"]);
    expect(moveTool(yardGame, editor.doc(), [])).toBeNull();
    expect(moveTool(yardGame, editor.doc(), [{ layer: "things", id: "gone" }])).toBeNull();
    // A ref whose id is in another layer than it says is not that thing.
    expect(moveTool(game, doc, [{ layer: "trees", id: "t1" }])).toBeNull();
  });

  it("follows the pointer's way from where it grabbed, in whole steps", () => {
    const tool = moveTool(yardGame, editor.doc(), [t1])!;
    expect(moveStep(tool, { x: 0.6, y: 0.6 }, { x: 0.7, y: 0.5 })).toEqual({ dx: 0, dy: 0 });
    expect(moveStep(tool, { x: 0.6, y: 0.6 }, { x: 1.9, y: 0.2 })).toEqual({ dx: 3, dy: -1 });
    expect(stillStep(moveStep(tool, { x: 1, y: 1 }, { x: 0.9, y: 1.1 }))).toBe(true);
    fc.assert(
      fc.property(
        fc.record({
          x: fc.double({ min: 0, max: 6, noNaN: true }),
          y: fc.double({ min: 0, max: 4, noNaN: true }),
        }),
        fc.record({
          x: fc.double({ min: 0, max: 6, noNaN: true }),
          y: fc.double({ min: 0, max: 4, noNaN: true }),
        }),
        (from, to) => {
          const { dx, dy } = moveStep(tool, from, to);
          // Whole half units, never more than a quarter unit from the pointer's way.
          expect(Number.isInteger(dx) && Number.isInteger(dy)).toBe(true);
          expect(Math.abs(dx * 0.5 - (to.x - from.x))).toBeLessThanOrEqual(0.25 + 1e-9);
          expect(Math.abs(dy * 0.5 - (to.y - from.y))).toBeLessThanOrEqual(0.25 + 1e-9);
        },
      ),
    );
  });

  it("fits only where every footprint stays on its grid", () => {
    const tool = moveTool(yardGame, editor.doc(), [t1, l1])!;
    expect(moveFits(tool, { dx: 10, dy: 0 })).toBe(true);
    expect(moveFits(tool, { dx: 11, dy: 0 })).toBe(false);
    expect(moveFits(tool, { dx: 0, dy: 1 })).toBe(true);
    expect(moveFits(tool, { dx: 0, dy: 2 })).toBe(false);
    expect(moveFits(tool, { dx: -1, dy: 0 })).toBe(false);
  });

  it("shows the things where a step puts them, each its own copy", () => {
    const tool = moveTool(yardGame, editor.doc(), [t1, l1])!;
    const moved = movedThings(tool, { dx: 2, dy: 1 });
    expect(moved).toEqual([
      { layer: "things", thing: { id: "t1", type: "table", x: 2, y: 1, rot: 0 } },
      { layer: "things", thing: { id: "l1", type: "lamp", x: 2, y: 7, rot: 0 } },
    ]);
    // The map is as it was.
    expect(entityLayer<Thing>(editor.doc(), "things").items.t1).toMatchObject({ x: 0, y: 0 });
  });
});

describe("a press on the selection", () => {
  it("is on a selected thing, or on a thing that stands on one", () => {
    const editor = createEditor({ game: yardGame, ops: objectOps, doc: newYard() });
    yardWithThings(editor);
    const { game, doc } = withTreesAndCups(editor.doc());
    const cup = { layer: "cups", id: "c1" };
    expect(onSelection(game, doc, [t1], t1)).toBe(true);
    expect(onSelection(game, doc, [t1], cup)).toBe(true);
    expect(onSelection(game, doc, [t2], cup)).toBe(false);
    expect(onSelection(game, doc, [t2], t1)).toBe(false);
    expect(onSelection(game, doc, [t1], { layer: "cups", id: "gone" })).toBe(false);
    expect(onSelection(yardGame, editor.doc(), [t1], cup)).toBe(false);
  });
});

/** A drag that grabbed a map point and was let go over another: 100 px a unit, as in the Plan. */
const drop = (
  from: { x: number; y: number },
  to: { x: number; y: number },
  view: "2d" | "3d" = "2d",
): MapDrop => ({
  grabbed: from,
  drop: { x: to.x * 100, y: to.y * 100 },
  pointerType: "mouse",
  view,
});

describe("a drag let go, with the Pointer carrying things", () => {
  let ring: Ring;
  let editor: Editor;
  let deps: PipelineDeps;
  let carried: { tool: MoveTool | null };
  const presented: Outcome[] = [];
  const lines = () => ring.lines().filter((l) => l.trace);
  const thing = (id: string) => entityLayer<Thing>(editor.doc(), "things").items[id];

  beforeEach(() => {
    ring = createRing();
    let t = 0;
    const log = createLogger(plannerEvents, {
      clock: { now: () => (t += 1), epoch: () => 0 },
      session: "s_test",
      sinks: [ring],
      strict: true,
    });
    editor = createEditor({ game: yardGame, ops: objectOps, doc: newYard() });
    yardWithThings(editor);
    presented.length = 0;
    carried = { tool: null };
    deps = {
      newAction: actionIds(),
      log,
      now: () => t,
      pointAt: (at) => (at.y < 0 ? null : { x: at.x / 100, y: at.y / 100 }),
      hand: () => ({ tool: "pointer", place: null, selects: true, move: carried.tool }),
      context: () => ({ game: yardGame, doc: editor.doc(), mode: "items" }),
      async transact(ops, label) {
        const r = editor.transact(ops, label);
        if (!r.ok) return r;
        const { status, patch, violations, added, region, leftOut } = r.value;
        return ok<TxAnswer>({ status, patch, violations, added, region, leftOut });
      },
      present: (outcome) => presented.push(outcome),
    };
  });

  /** The Pointer carries these things, as a drag that starts on them does. */
  const carry = (things: ThingRef[]) => {
    carried.tool = moveTool(yardGame, editor.doc(), things);
  };

  it("moves them by the pointer's way in half units, the five steps under one id", async () => {
    carry([t1]);
    const outcome = await runAction(drop({ x: 0.6, y: 0.6 }, { x: 2.6, y: 2.4 }), deps);
    expect(outcome.result).toBe("committed");
    expect(thing("t1")).toMatchObject({ x: 4, y: 4 });
    expect(lines().map((l) => [l.trace, l.span, l.attrs])).toEqual([
      ["a_0001", "capture", { input: "drop", pointer: "mouse", view: "2d", onMap: true }],
      ["a_0001", "interpret", { tool: "pointer", intent: "Move" }],
      ["a_0001", "plan", { intent: "Move", ops: { move: 1 }, mode: "items" }],
      [
        "a_0001",
        "check",
        expect.objectContaining({ intent: "Move", ops: { move: 1 }, changes: 1 }),
      ],
      ["a_0001", "present", expect.objectContaining({ result: "committed" })],
    ]);
    expect(presented).toEqual([outcome]);
  });

  it("is one undo step, named 'move 1 item', or 'move 2 items'; undone, all are back", async () => {
    carry([t1]);
    await runAction(drop({ x: 0.5, y: 0.5 }, { x: 2.5, y: 2.5 }), deps);
    carry([t2, l1]);
    await runAction(drop({ x: 2.5, y: 0.5 }, { x: 3, y: 0.5 }), deps);
    expect([thing("t2"), thing("l1")]).toMatchObject([
      { x: 5, y: 0 },
      { x: 1, y: 6 },
    ]);
    expect(editor.history().labels().undo.slice(-2)).toEqual(["move 1 item", "move 2 items"]);
    editor.undo();
    expect([thing("t2"), thing("l1")]).toMatchObject([
      { x: 4, y: 0 },
      { x: 0, y: 6 },
    ]);
    editor.undo();
    expect(thing("t1")).toMatchObject({ x: 0, y: 0 });
  });

  it("moves nothing onto another thing: the rules refuse it and say which", async () => {
    carry([t1]);
    const before = editor.doc();
    const outcome = await runAction(drop({ x: 0.5, y: 0.5 }, { x: 2.5, y: 0.5 }), deps);
    expect(outcome.result).toBe("rejected");
    expect(outcome.result === "rejected" && outcome.answer.added.map((v) => v.ruleId)).toEqual([
      "P2",
    ]);
    expect(editor.doc()).toBe(before);
    expect(editor.history().labels().undo.at(-1)).toBe("set up");
  });

  it("means nothing where it started, off the grid, or off the ground", async () => {
    carry([t1]);
    const before = editor.doc();
    expect((await runAction(drop({ x: 0.5, y: 0.5 }, { x: 0.6, y: 0.4 }), deps)).result).toBe(
      "none",
    );
    expect((await runAction(drop({ x: 0.5, y: 0.5 }, { x: 0.1, y: 0.5 }), deps)).result).toBe(
      "none",
    );
    expect((await runAction(drop({ x: 0.5, y: 0.5 }, { x: 2, y: -1 }, "3d"), deps)).result).toBe(
      "none",
    );
    expect(editor.doc()).toBe(before);
    const last = lines().filter((l) => l.trace === "a_0003");
    expect(last.map((l) => l.span)).toEqual(["capture", "interpret", "present"]);
    expect(last[0].attrs).toMatchObject({ input: "drop", onMap: false });
  });

  it("means nothing when the Pointer carries nothing, or another tool is in hand", async () => {
    expect((await runAction(drop({ x: 0.5, y: 0.5 }, { x: 2.5, y: 2.5 }), deps)).result).toBe(
      "none",
    );
    carry([t1]);
    deps.hand = () => ({ tool: "place", place: null, move: carried.tool });
    expect((await runAction(drop({ x: 0.5, y: 0.5 }, { x: 2.5, y: 2.5 }), deps)).result).toBe(
      "none",
    );
  });

  it("logs a drop, never the things or the places", async () => {
    carry([t1]);
    await runAction(drop({ x: 0.5, y: 0.5 }, { x: 2.5, y: 2.5 }), deps);
    expect(JSON.stringify(lines().map((l) => l.attrs))).not.toMatch(/t1|things|table|2\.5/);
  });
});

describe("Plan, for a Move", () => {
  it("is a move op for each thing, by the same steps of the same grid", () => {
    const planned = planOps(
      { kind: "Move", things: [t1, l1], dx: 2, dy: -1, grid: "half" },
      { game: yardGame, doc: newYard(), mode: "items" },
    );
    expect(planned.ok && planned.value).toEqual({
      ops: [
        { op: "move", id: "t1", dx: 2, dy: -1, grid: "half" },
        { op: "move", id: "l1", dx: 2, dy: -1, grid: "half" },
      ],
      label: "move 2 items",
    });
  });
});
