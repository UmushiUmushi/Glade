// Brush and Eraser where they move one layer (docs/planner/behaviour.md, One-layer tools): the
// tool works on the game's grid of blocks, and a stroke's level is the level of the block where
// the press began. A stroke let go is the game's one op for its blocks at that level, one undo
// step named "raise …" or "lower …"; a stroke begun where none starts means nothing. Before a press
// the outline shows only the blocks at the level under the pointer, and the label names the change.

import type { Doc } from "@glade/core";
import { ok } from "@glade/errors";
import { actionIds, createLogger, createRing, plannerEvents } from "@glade/logging";
import { describe, expect, it } from "vitest";
import {
  brushCells,
  cellKey,
  cellUnder,
  interpret,
  levelCells,
  levelChange,
  levelDir,
  levelLabel,
  paintTool,
  planOps,
  runAction,
  toolHint,
  type LevelPaint,
  type MapOp,
  type PaintCell,
  type PipelineDeps,
} from "../src";
import { initialPlanner } from "../src/state";
import { fieldGame, H, newField, W } from "./field";

/**
 * Made-up levels on the field: columns 0 to 4 at level 2, 5 to 9 at level 3, and row 0 wet (no
 * stroke changes it or starts on it). The op is a made-up one, "lift".
 */
const levels: LevelPaint = {
  grid: "cell",
  levelAt: (_doc, [x, y]) => (y === 0 || x >= W || y >= H ? null : x < 5 ? 2 : 3),
  op: (cells, level, dir) => ({ op: "lift", cells, level, dir }),
};

const tool = (id: "brush" | "eraser", size = 3) =>
  paintTool(fieldGame, id, size, null, { paint: levels, what: "land" })!;

/** A map point in the middle of a cell of the field (half a unit a cell). */
const mid = (x: number, y: number) => ({ x: x / 2 + 0.25, y: y / 2 + 0.25 });

const doc: Doc = newField();

describe("the one-layer paint tool", () => {
  it("works on the game's grid of blocks, needs no type, and knows what it moves", () => {
    const brush = tool("brush");
    expect(brush).toMatchObject({ tool: "brush", grid: "cell", size: 3, type: null });
    expect(brush.levels).toEqual({ paint: levels, what: "land" });
    expect(tool("eraser").levels?.what).toBe("land");
  });

  it("begins a press on the block under the pointer, none off the grid", () => {
    expect(cellUnder(tool("brush"), mid(4, 3))).toEqual([4, 3]);
    expect(cellUnder(tool("brush"), { x: -0.1, y: 1 })).toBeNull();
    expect(cellUnder(tool("brush"), { x: 1, y: H / 2 })).toBeNull();
  });

  it("outlines only the blocks at the press's level: other levels and wet blocks stay", () => {
    // A 3 × 3 square on (4, 1): columns 3 to 5, rows 0 to 2. Level 2 is columns 3 and 4, dry rows.
    const square = brushCells(tool("brush"), mid(4, 1));
    expect(levelCells(levels, doc, square, 2).map(cellKey).sort()).toEqual(
      ["3,1", "3,2", "4,1", "4,2"].sort(),
    );
    expect(levelCells(levels, doc, square, 3).map(cellKey).sort()).toEqual(["5,1", "5,2"]);
  });

  it("names the change: Brush one level up, the Eraser one down", () => {
    expect(levelChange(2, levelDir("brush"))).toBe("Level 2 → 3");
    expect(levelChange(2, levelDir("eraser"))).toBe("Level 2 → 1");
    expect(levelLabel(1, "land")).toBe("raise land");
    expect(levelLabel(-1, "land")).toBe("lower land");
  });

  it("says in the hint what it does: Raise land, Lower land", () => {
    const mode = {
      id: "hills",
      label: "Hills",
      icon: "mode-items" as const,
      tip: "",
      paint: { tools: ["brush", "eraser"] as const, what: "land", raises: true },
    };
    const state = initialPlanner();
    expect(toolHint({ ...state, tool: "brush" }, mode)).toBe("Raise land");
    expect(toolHint({ ...state, tool: "eraser" }, mode)).toBe("Lower land");
    const paths = { ...mode, paint: { ...mode.paint, raises: undefined, what: "paths" } };
    expect(toolHint({ ...state, tool: "brush" }, paths)).toBe("Paint paths");
  });
});

describe("a one-layer stroke", () => {
  const cells: PaintCell[] = [
    [3, 2],
    [4, 2],
    [5, 2],
  ];
  const stroke = (level: number | null) => ({
    input: "stroke" as const,
    pointer: "mouse" as const,
    view: "2d" as const,
    cells,
    level,
  });

  it("is PaintLevel at the level where it began: Brush up, the Eraser down", () => {
    const up = interpret(stroke(2), { tool: "brush", place: null, paint: tool("brush") });
    expect(up.ok && up.value).toEqual({
      kind: "PaintLevel",
      cells,
      level: 2,
      dir: 1,
      what: "land",
    });
    const down = interpret(stroke(3), { tool: "eraser", place: null, paint: tool("eraser") });
    expect(down.ok && down.value).toMatchObject({ kind: "PaintLevel", level: 3, dir: -1 });
  });

  it("means nothing begun where no stroke starts", () => {
    const none = interpret(stroke(null), { tool: "brush", place: null, paint: tool("brush") });
    expect(none.ok && none.value).toBeNull();
  });

  it("plans the game's one op, one undo step named for Undo", () => {
    const ctx = { game: fieldGame, doc, mode: "hills", levels };
    const intent = { kind: "PaintLevel", cells, level: 2, dir: 1, what: "land" } as const;
    expect(planOps(intent, ctx)).toEqual(
      ok({ ops: [{ op: "lift", cells, level: 2, dir: 1 }], label: "raise land" }),
    );
    const lowered = planOps({ ...intent, dir: -1 }, ctx);
    expect(lowered.ok && lowered.value.label).toBe("lower land");
  });

  it("runs as one transaction with the game's op, logged as PaintLevel", async () => {
    const ring = createRing();
    let t = 0;
    const log = createLogger(plannerEvents, {
      clock: { now: () => (t += 1), epoch: () => 0 },
      session: "s_test",
      sinks: [ring],
      strict: true,
    });
    const sent: { ops: readonly MapOp[]; label: string; mode: string }[] = [];
    const deps: PipelineDeps = {
      newAction: actionIds(),
      log,
      now: () => t,
      pointAt: () => null,
      hand: () => ({ tool: "eraser", place: null, paint: tool("eraser") }),
      context: () => ({ game: fieldGame, doc, mode: "hills", levels }),
      async transact(ops, label, mode) {
        sent.push({ ops, label, mode });
        return ok({
          status: "unchanged" as const,
          patch: { changes: [] },
          violations: [],
          added: [],
          region: null,
          leftOut: [],
        });
      },
    };
    const outcome = await runAction(
      { stroke: cells, level: 2, pointerType: "mouse", view: "2d" },
      deps,
    );
    expect(outcome.result).toBe("unchanged");
    expect(sent).toEqual([
      { ops: [{ op: "lift", cells, level: 2, dir: -1 }], label: "lower land", mode: "hills" },
    ]);
    const interpreted = ring.lines().find((l) => l.span === "interpret");
    expect(interpreted?.attrs).toEqual({ tool: "eraser", intent: "PaintLevel" });
  });
});
