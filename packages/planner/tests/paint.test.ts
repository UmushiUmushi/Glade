// Brush and Eraser paint paths (docs/planner/behaviour.md, Paint tools): a press changes a square
// of size × size cells round the pointer, clipped to the grid; a stroke is every square the
// pointer passes over, with no gap however fast it moves. A stroke let go runs the five steps: one
// setPath (Brush, the palette's type) or clearPath (Eraser, any type) on all its cells, one undo
// step named "paint paths" or "erase paths". Cells a rule refuses stay as they were, and the
// answer names the rule; a stroke the rules refuse wholly changes nothing.

import { createEditor, pathOps, type Editor, type TxAnswer } from "@glade/edit";
import { ok } from "@glade/errors";
import { actionIds, createLogger, createRing, plannerEvents, type Ring } from "@glade/logging";
import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import {
  brushCells,
  cellKey,
  extendStroke,
  paintTool,
  planOps,
  runAction,
  type MapStroke,
  type Outcome,
  type PaintCell,
  type PaintTool,
  type PipelineDeps,
} from "../src/pipeline";
import { fieldGame, H, lanesOf, newField, W } from "./field";
import { yardGame } from "./yard";

/** The Brush on the field, at a size, painting stone. */
const brush = (size: number) => paintTool(fieldGame, "brush", size, "stone")!;

/** A map point in the middle of a cell of the field (half a unit a cell). */
const mid = (x: number, y: number) => ({ x: x / 2 + 0.25, y: y / 2 + 0.25 });

/** Cells as "x,y" keys, sorted, for comparing sets. */
const keys = (cells: readonly PaintCell[]) => cells.map(cellKey).sort();

/** Every cell of a box of cells, as keys. */
function box(x0: number, y0: number, w: number, h: number): string[] {
  const out: PaintCell[] = [];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) out.push([x, y]);
  return keys(out);
}

describe("the paint tool", () => {
  it("knows the grid of the map's paths, its size and, for Brush, the type it paints", () => {
    expect(brush(3)).toEqual({
      tool: "brush",
      grid: "cell",
      origin: [0, 0],
      cell: [0.5, 0.5],
      cells: { w: W, h: H },
      size: 3,
      type: "stone",
    });
    expect(paintTool(fieldGame, "eraser", 2, "stone")?.type).toBeNull();
  });

  it("is none on a map without paths, and Brush is none with no type picked", () => {
    expect(paintTool(yardGame, "brush", 2, "stone")).toBeNull();
    expect(paintTool(fieldGame, "brush", 2, null)).toBeNull();
    expect(paintTool(fieldGame, "eraser", 2, null)).not.toBeNull();
  });
});

describe("what a press changes", () => {
  it("is a size × size square on the cell under the pointer, for an odd size", () => {
    expect(keys(brushCells(brush(3), mid(4, 3)))).toEqual(box(3, 2, 3, 3));
    expect(keys(brushCells(brush(1), mid(4, 3)))).toEqual(box(4, 3, 1, 1));
    expect(keys(brushCells(brush(5), mid(4, 3)))).toEqual(box(2, 1, 5, 5));
    // Anywhere in the cell: the same square.
    expect(keys(brushCells(brush(3), { x: 2.01, y: 1.99 }))).toEqual(box(3, 2, 3, 3));
  });

  it("is a square round the corner nearest the pointer, for an even size", () => {
    // Near the top-left corner of cell (4, 3), then near its bottom-right one.
    expect(keys(brushCells(brush(2), { x: 2.05, y: 1.55 }))).toEqual(box(3, 2, 2, 2));
    expect(keys(brushCells(brush(2), { x: 2.45, y: 1.95 }))).toEqual(box(4, 3, 2, 2));
    expect(keys(brushCells(brush(4), { x: 2.45, y: 1.95 }))).toEqual(box(3, 2, 4, 4));
  });

  it("stops at the edge of the grid, and is nothing off it", () => {
    expect(keys(brushCells(brush(3), mid(0, 0)))).toEqual(box(0, 0, 2, 2));
    expect(keys(brushCells(brush(3), mid(W - 1, H - 1)))).toEqual(box(W - 2, H - 2, 2, 2));
    expect(brushCells(brush(3), { x: -3, y: 1 })).toEqual([]);
    expect(brushCells(brush(1), { x: W, y: 1 })).toEqual([]);
  });
});

describe("a stroke", () => {
  it("covers every square the pointer passes over, with no gap however fast it moves", () => {
    const tool = brush(1);
    const first = brushCells(tool, mid(0, 1));
    // One move across the whole field, then on down.
    const across = extendStroke(tool, first, mid(0, 1), mid(W - 1, 1));
    expect(keys(across)).toEqual(box(0, 1, W, 1));
    const down = extendStroke(tool, across, mid(W - 1, 1), mid(W - 1, H - 1));
    expect(keys(down)).toEqual([...box(0, 1, W, 1), ...box(W - 1, 2, 1, H - 2)].sort());
  });

  it("keeps the cells it had first, then each new one once, in the order it reaches them", () => {
    const tool = brush(1);
    const stroke = extendStroke(tool, [[0, 0]], mid(2, 0), mid(4, 0));
    expect(stroke).toEqual([
      [0, 0],
      [2, 0],
      [3, 0],
      [4, 0],
    ]);
    expect(extendStroke(tool, stroke, mid(4, 0), mid(2, 0))).toEqual(stroke);
  });

  it("holds both ends' squares, and no cell farther from its line than the size", () => {
    const along = (max: number) => fc.double({ min: -1, max, noNaN: true });
    const point = fc.record({ x: along(6), y: along(5) });
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 5 }), point, point, (size, a, b) => {
        const tool: PaintTool = brush(size);
        const stroke = extendStroke(tool, brushCells(tool, a), a, b);
        const all = new Set(stroke.map(cellKey));
        expect(all.size).toBe(stroke.length);
        for (const c of [...brushCells(tool, a), ...brushCells(tool, b)])
          expect(all.has(cellKey(c))).toBe(true);
        // Each cell's middle lies within the square's reach of the segment, in cells.
        const [ax, ay, bx, by] = [a.x * 2, a.y * 2, b.x * 2, b.y * 2];
        const len = Math.hypot(bx - ax, by - ay) || 1;
        for (const [x, y] of stroke) {
          const t = Math.max(
            0,
            Math.min(1, ((x + 0.5 - ax) * (bx - ax) + (y + 0.5 - ay) * (by - ay)) / len ** 2),
          );
          const d = Math.hypot(x + 0.5 - (ax + (bx - ax) * t), y + 0.5 - (ay + (by - ay) * t));
          expect(d).toBeLessThanOrEqual(size);
        }
      }),
    );
  });
});

describe("Plan, for a stroke", () => {
  it("is one setPath for Brush and one clearPath for the Eraser, each one undo step", () => {
    const ctx = { game: fieldGame, doc: newField(), mode: "paths" };
    const cells = [
      [1, 1],
      [2, 1],
    ] as const;
    const painted = planOps({ kind: "PaintPath", cells, type: "moss" }, ctx);
    expect(painted.ok && painted.value).toEqual({
      ops: [{ op: "setPath", cells, type: "moss" }],
      label: "paint paths",
    });
    const erased = planOps({ kind: "ErasePath", cells }, ctx);
    expect(erased.ok && erased.value).toEqual({
      ops: [{ op: "clearPath", cells }],
      label: "erase paths",
    });
  });
});

describe("a stroke let go, with Brush or Eraser in hand", () => {
  let ring: Ring;
  let editor: Editor;
  let deps: PipelineDeps;
  let hand: { paint: PaintTool | null };
  const presented: Outcome[] = [];
  const lines = () => ring.lines().filter((l) => l.trace);
  const stroke = (cells: readonly PaintCell[], view: "2d" | "3d" = "2d"): MapStroke => ({
    stroke: cells,
    pointerType: "mouse",
    view,
  });
  /** The paths on a row of the field. */
  const row = (y: number) => lanesOf(editor.doc())[y];

  beforeEach(() => {
    ring = createRing();
    let t = 0;
    const log = createLogger(plannerEvents, {
      clock: { now: () => (t += 1), epoch: () => 0 },
      session: "s_test",
      sinks: [ring],
      strict: true,
    });
    editor = createEditor({ game: fieldGame, ops: pathOps, doc: newField() });
    presented.length = 0;
    hand = { paint: brush(3) };
    deps = {
      newAction: actionIds(),
      log,
      now: () => t,
      pointAt: () => null,
      hand: () => ({ tool: hand.paint?.tool ?? "pointer", place: null, paint: hand.paint }),
      context: () => ({ game: fieldGame, doc: editor.doc(), mode: "paths" }),
      async transact(ops, label) {
        const r = editor.transact(ops, label);
        if (!r.ok) return r;
        const { status, patch, violations, added, region, leftOut } = r.value;
        return ok<TxAnswer>({ status, patch, violations, added, region, leftOut });
      },
      present: (outcome) => presented.push(outcome),
    };
  });

  it("paints Brush's type on its cells: one undo step, 'paint paths', the five steps logged", async () => {
    const cells = extendStroke(
      hand.paint!,
      brushCells(hand.paint!, mid(1, 2)),
      mid(1, 2),
      mid(4, 2),
    );
    const outcome = await runAction(stroke(cells), deps);
    expect(outcome.result).toBe("committed");
    for (const y of [1, 2, 3])
      expect(row(y).slice(0, 7)).toEqual([...Array(6).fill("stone"), null]);
    expect(row(0).every((c) => c === null)).toBe(true);
    expect(editor.history().labels().undo).toEqual(["paint paths"]);
    expect(lines().map((l) => [l.trace, l.span, l.attrs])).toEqual([
      ["a_0001", "capture", { input: "stroke", pointer: "mouse", view: "2d", cells: 18 }],
      ["a_0001", "interpret", { tool: "brush", intent: "PaintPath" }],
      ["a_0001", "plan", { intent: "PaintPath", ops: { setPath: 1 }, mode: "paths" }],
      [
        "a_0001",
        "check",
        expect.objectContaining({ intent: "PaintPath", ops: { setPath: 1 }, changes: 18 }),
      ],
      ["a_0001", "present", expect.objectContaining({ result: "committed" })],
    ]);
    expect(presented).toEqual([outcome]);
    // Undone, the field is as it was.
    editor.undo();
    expect(
      lanesOf(editor.doc())
        .flat()
        .every((c) => c === null),
    ).toBe(true);
  });

  it("erases paths of any type with the Eraser: one undo step, 'erase paths'", async () => {
    await runAction(stroke(brushCells(brush(2), mid(2, 2))), deps);
    hand.paint = paintTool(fieldGame, "brush", 2, "moss");
    await runAction(stroke(brushCells(hand.paint!, mid(4, 2))), deps);
    // Size 2 on a cell's middle: that cell and the next, across and down.
    expect(row(2).slice(0, 7)).toEqual([null, null, "stone", "stone", "moss", "moss", null]);
    hand.paint = paintTool(fieldGame, "eraser", 5, null);
    const outcome = await runAction(stroke(brushCells(hand.paint!, mid(3, 2))), deps);
    expect(outcome.result).toBe("committed");
    expect(
      lanesOf(editor.doc())
        .flat()
        .every((c) => c === null),
    ).toBe(true);
    expect(editor.history().labels().undo).toEqual(["paint paths", "paint paths", "erase paths"]);
    expect(lines().find((l) => l.trace === "a_0003" && l.span === "interpret")?.attrs).toEqual({
      tool: "eraser",
      intent: "ErasePath",
    });
  });

  it("leaves the cells a rule refuses as they were, and the answer says which rule", async () => {
    // Size 3 on the last ground column: the two mud columns are left out.
    const outcome = await runAction(stroke(brushCells(brush(3), mid(W - 3, 2))), deps);
    expect(outcome.result).toBe("committed");
    expect(row(2).slice(W - 5)).toEqual([null, "stone", "stone", null, null]);
    const answer = outcome.result === "committed" ? outcome.answer : null;
    expect(answer?.leftOut.map((v) => v.ruleId)).toEqual(Array(3).fill("M1"));
    expect(lines().find((l) => l.span === "check")?.attrs).toMatchObject({ leftOut: 3 });
  });

  it("changes nothing when the rules refuse every cell, and still says why", async () => {
    const before = editor.doc();
    const outcome = await runAction(stroke([[W - 1, 0]], "3d"), deps);
    expect(outcome.result).toBe("unchanged");
    expect(outcome.result === "unchanged" && outcome.answer.leftOut[0].ruleId).toBe("M1");
    expect(editor.doc()).toBe(before);
    expect(editor.history().labels().undo).toEqual([]);
    expect(lines().find((l) => l.span === "check")?.attrs).toMatchObject({ leftOut: 1 });
  });

  it("means nothing with no cells, or with another tool in hand", async () => {
    expect((await runAction(stroke([]), deps)).result).toBe("none");
    const cells = brushCells(brush(1), mid(1, 1));
    deps.hand = () => ({ tool: "pointer", place: null, paint: hand.paint });
    expect((await runAction(stroke(cells), deps)).result).toBe("none");
    deps.hand = () => ({ tool: "brush", place: null });
    expect((await runAction(stroke(cells), deps)).result).toBe("none");
    expect(editor.history().labels().undo).toEqual([]);
  });

  it("logs the stroke's size, never its cells or its type", async () => {
    await runAction(stroke(brushCells(brush(3), mid(W - 3, 2))), deps);
    expect(JSON.stringify(lines().map((l) => l.attrs))).not.toMatch(/stone|\[\d|"x"/);
  });
});
