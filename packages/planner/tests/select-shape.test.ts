// A select tool's shape (docs/planner/screen.md, Select): Rectangle from corner to corner, Circle
// from its centre to its edge, Freehand along the pointer's path, closed. Let go, it selects the
// things it touched: Set replaces the selection, Add joins it, Subtract cuts from it; Shift held at
// the press adds and Alt subtracts. Through the pipeline it is four steps, no transaction, and no
// map change, and its log says which shape and how many things, never which.

import { createLogger, actionIds, createRing, plannerEvents } from "@glade/logging";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { runAction, type MapShape, type Outcome, type PipelineDeps } from "../src/pipeline";
import {
  CIRCLE_SIDES,
  combineShapeSelection,
  reachSelectDrag,
  selectOutline,
  selectShapeOf,
  startSelectDrag,
} from "../src/select-shape";
import type { SelectMode, ToolId } from "../src/state";

const a = { layer: "things", id: "a" };
const b = { layer: "things", id: "b" };
const c = { layer: "lamps", id: "c" };

describe("the shapes", () => {
  it("are Rectangle, Circle and Freehand; Magic and the other tools draw none", () => {
    expect(selectShapeOf("select-rect")).toBe("rect");
    expect(selectShapeOf("select-circle")).toBe("circle");
    expect(selectShapeOf("lasso")).toBe("freehand");
    for (const tool of ["magic", "pointer", "hand", "brush", "place"] as ToolId[])
      expect(selectShapeOf(tool)).toBeNull();
  });

  it("a rectangle runs from the press to the pointer, corner to corner", () => {
    let drag = startSelectDrag("rect", { x: 4, y: 1 });
    drag = reachSelectDrag(drag, { x: 9, y: 2 });
    drag = reachSelectDrag(drag, { x: 1, y: 3 });
    expect(selectOutline(drag)).toEqual([
      { x: 4, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 3 },
      { x: 4, y: 3 },
    ]);
  });

  it("a circle is centred on the press, its edge under the pointer", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -50, max: 50, noNaN: true }),
        fc.double({ min: -50, max: 50, noNaN: true }),
        fc.double({ min: -50, max: 50, noNaN: true }),
        fc.double({ min: -50, max: 50, noNaN: true }),
        (x, y, ex, ey) => {
          const drag = reachSelectDrag(startSelectDrag("circle", { x, y }), { x: ex, y: ey });
          const outline = selectOutline(drag);
          const r = Math.hypot(ex - x, ey - y);
          expect(outline).toHaveLength(CIRCLE_SIDES);
          for (const p of outline) expect(Math.hypot(p.x - x, p.y - y)).toBeCloseTo(r, 6);
        },
      ),
    );
  });

  it("freehand keeps the pointer's path, a point a step apart, and closes it", () => {
    let drag = startSelectDrag("freehand", { x: 0, y: 0 });
    drag = reachSelectDrag(drag, { x: 0.1, y: 0 }, 0.5);
    drag = reachSelectDrag(drag, { x: 2, y: 0 }, 0.5);
    drag = reachSelectDrag(drag, { x: 2, y: 2 }, 0.5);
    expect(selectOutline(drag)).toEqual([
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 2 },
    ]);
  });

  it("gives the same drag back when the pointer has not moved", () => {
    const drag = reachSelectDrag(startSelectDrag("rect", { x: 0, y: 0 }), { x: 1, y: 1 });
    expect(reachSelectDrag(drag, { x: 1, y: 1 })).toBe(drag);
  });
});

describe("combining a shape with the selection", () => {
  it("Set replaces it, and a shape that touched nothing clears it", () => {
    expect(combineShapeSelection([a], [b, c], "set")).toEqual([b, c]);
    expect(combineShapeSelection([a, b], [], "set")).toEqual([]);
  });

  it("Add joins what it touched, each once", () => {
    expect(combineShapeSelection([a], [a, b, b, c], "add")).toEqual([a, b, c]);
  });

  it("Subtract cuts what it touched out", () => {
    expect(combineShapeSelection([a, b, c], [b, { ...c }], "subtract")).toEqual([a]);
  });

  it("gives the same list back when nothing changed", () => {
    const selected = [a, b];
    expect(combineShapeSelection(selected, [b, a], "set")).toBe(selected);
    expect(combineShapeSelection(selected, [a], "add")).toBe(selected);
    expect(combineShapeSelection(selected, [c], "subtract")).toBe(selected);
  });
});

describe("a shape let go, through the pipeline", () => {
  function setup(tool: ToolId, selectMode: SelectMode, selected = [a]) {
    const ring = createRing();
    let t = 0;
    const log = createLogger(plannerEvents, {
      clock: { now: () => (t += 1), epoch: () => 0 },
      session: "s_test",
      sinks: [ring],
      strict: true,
    });
    const presented: Outcome[] = [];
    let transacted = 0;
    const deps: PipelineDeps = {
      newAction: actionIds(),
      log,
      now: () => t,
      pointAt: () => null,
      hand: () => ({ tool, place: null, selects: true, selectMode }),
      context: () => ({ game: {} as never, doc: {} as never, mode: "items", selected }),
      transact: () => {
        transacted++;
        throw new Error("a selection is no map edit");
      },
      present: (o) => presented.push(o),
    };
    return { deps, ring, presented, transacted: () => transacted };
  }
  const shape = (keys = { shift: false, alt: false }): MapShape => ({
    shape: "rect",
    touched: [b, c],
    keys,
    pointerType: "mouse",
    view: "3d",
  });
  const selection = (o: Outcome) => (o.result === "selected" ? o.selection : null);

  it("selects what it touched: four steps, no transaction, a shape and a count in the log", async () => {
    const s = setup("select-rect", "set");
    const outcome = await runAction(shape(), s.deps);
    expect(selection(outcome)).toEqual([b, c]);
    expect(s.transacted()).toBe(0);
    const lines = s.ring.lines().filter((l) => l.trace);
    expect(lines.map((l) => [l.span, l.attrs])).toEqual([
      ["capture", { input: "shape", pointer: "mouse", view: "3d", shape: "rect", things: 2 }],
      ["interpret", { tool: "select-rect", intent: "SelectShape" }],
      ["plan", { intent: "SelectShape", ops: {}, mode: "items" }],
      ["present", expect.objectContaining({ result: "selected" })],
    ]);
    expect(JSON.stringify(lines.map((l) => l.attrs))).not.toMatch(/:"things"|lamps|"[abc]"/);
  });

  it("adds with Shift and subtracts with Alt, whatever Set, Add or Subtract say", async () => {
    let s = setup("select-rect", "subtract");
    expect(selection(await runAction(shape({ shift: true, alt: false }), s.deps))).toEqual([
      a,
      b,
      c,
    ]);
    s = setup("select-rect", "add", [a, b]);
    expect(selection(await runAction(shape({ shift: false, alt: true }), s.deps))).toEqual([a]);
    s = setup("select-rect", "add");
    expect(selection(await runAction(shape(), s.deps))).toEqual([a, b, c]);
  });

  it("means nothing with another tool in hand", async () => {
    for (const tool of ["pointer", "select-circle", "brush"] as ToolId[]) {
      const s = setup(tool, "set");
      expect((await runAction(shape(), s.deps)).result).toBe("none");
    }
  });
});
