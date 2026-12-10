// The action pipeline, with a card in hand: a click on the map runs Capture, Interpret, Plan,
// Check and Present in order, every log line under the action's one id with its step; the thing
// stands with its footprint's middle under the pointer, snapped to the layer's grid (half units
// here); where it can't stand (on another thing, in the pond) nothing is placed. Each placing is
// one undo step, "place 1 item", made in the mode the planner is in. Without a card, or off the
// ground, nothing is planned. With the Pointer in a mode that selects things, a click selects what
// it picks (Shift adds, Alt takes out) and changes no map. A command for the selection (the
// selection bar's buttons, R, Shift + R, Delete) turns the selected things in place or takes them
// off the map, one undo step each; a turn the rules refuse changes nothing. A step that fails ends
// in Present with its error.

import { entityLayer, type Doc } from "@glade/core";
import { createEditor, objectOps, type Editor, type TxAnswer } from "@glade/edit";
import { gladeError, err, ok } from "@glade/errors";
import { actionIds, createLogger, createRing, plannerEvents, type Ring } from "@glade/logging";
import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import {
  fitsGrid,
  placeCell,
  placeTool,
  planOps,
  runAction,
  type CommandPress,
  type MapClick,
  type Outcome,
  type PipelineDeps,
  type PlaceTool,
} from "../src/pipeline";
import type { SelectMode, ToolId } from "../src/state";
import { newYard, yardGame, type Thing } from "./yard";

const table = placeTool(yardGame, newYard(), "table")!;

describe("the Place tool", () => {
  it("knows the layer that takes the card's item, its grid and the item's footprint", () => {
    expect(table.layer).toBe("things");
    expect(table.cell).toEqual([0.5, 0.5]);
    expect(table.grid).toEqual({ w: 12, h: 8 });
    expect(table.size).toEqual({ w: 2, h: 2 });
    expect(placeTool(yardGame, newYard(), "lamp")!.size).toEqual({ w: 2, h: 1 });
    expect(placeTool(yardGame, newYard(), "no-such-thing")).toBeNull();
  });

  it("puts the footprint's middle under the pointer, snapped to half units", () => {
    expect(placeCell(table, { x: 2.3, y: 1.1 })).toEqual({ x: 4, y: 1 });
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 6, noNaN: true }),
        fc.double({ min: 0, max: 4, noNaN: true }),
        fc.constantFrom("table", "lamp"),
        (x, y, type) => {
          const tool = placeTool(yardGame, newYard(), type)!;
          const cell = placeCell(tool, { x, y });
          const middle = {
            x: (cell.x + tool.size.w / 2) * 0.5,
            y: (cell.y + tool.size.h / 2) * 0.5,
          };
          // On the half grid, and never more than a quarter unit from the pointer.
          expect(Number.isInteger(cell.x) && Number.isInteger(cell.y)).toBe(true);
          expect(Math.abs(middle.x - x)).toBeLessThanOrEqual(0.25 + 1e-9);
          expect(Math.abs(middle.y - y)).toBeLessThanOrEqual(0.25 + 1e-9);
        },
      ),
    );
  });

  it("fits only where the whole footprint is on the grid", () => {
    expect(fitsGrid(table, { x: 10, y: 6 })).toBe(true);
    expect(fitsGrid(table, { x: 11, y: 0 })).toBe(false);
    expect(fitsGrid(table, { x: 0, y: -1 })).toBe(false);
  });
});

/** A click at a map point: the fake screen's map box shows the map at 100 px a unit. */
const click = (x: number, y: number, view: "2d" | "3d" = "2d"): MapClick => ({
  at: { x: x * 100, y: y * 100 },
  pointerType: "mouse",
  view,
});

interface Setup {
  deps: PipelineDeps;
  ring: Ring;
  editor: Editor;
  presented: Outcome[];
  hand: { tool: ToolId; place: PlaceTool | null; selects?: boolean; selectMode?: SelectMode };
}

let s: Setup;

function setup(): Setup {
  const ring = createRing();
  let t = 0;
  const log = createLogger(plannerEvents, {
    clock: { now: () => (t += 1), epoch: () => 0 },
    session: "s_test",
    sinks: [ring],
    strict: true,
  });
  const editor = createEditor({ game: yardGame, ops: objectOps, doc: newYard() });
  const presented: Outcome[] = [];
  const hand: Setup["hand"] = { tool: "place", place: table };
  const deps: PipelineDeps = {
    newAction: actionIds(),
    log,
    now: () => t,
    pointAt: (at) => (at.y < 0 ? null : { x: at.x / 100, y: at.y / 100 }),
    hand: () => hand,
    context: () => ({ game: yardGame, doc: editor.doc(), mode: "items" }),
    async transact(ops, label) {
      const r = editor.transact(ops, label);
      if (!r.ok) return r;
      const { status, patch, violations, added, region, leftOut } = r.value;
      return ok<TxAnswer>({ status, patch, violations, added, region, leftOut });
    },
    present: (outcome) => presented.push(outcome),
  };
  return { deps, ring, editor, presented, hand };
}

beforeEach(() => {
  s = setup();
});

const placed = (doc: Doc) => Object.values(entityLayer<Thing>(doc, "things").items);
const lines = () => s.ring.lines().filter((l) => l.trace);

describe("a click with a card in hand", () => {
  it("places one, its middle under the pointer, through the five steps under one action id", async () => {
    const outcome = await runAction(click(2.3, 1.1), s.deps);
    expect(outcome.result).toBe("committed");
    expect(placed(s.editor.doc())).toMatchObject([{ type: "table", x: 4, y: 1, rot: 0 }]);
    expect(lines().map((l) => [l.trace, l.span, l.event])).toEqual([
      ["a_0001", "capture", "planner.action.captured"],
      ["a_0001", "interpret", "planner.action.interpreted"],
      ["a_0001", "plan", "planner.action.planned"],
      ["a_0001", "check", "planner.action.committed"],
      ["a_0001", "present", "planner.action.presented"],
    ]);
    expect(lines().map((l) => l.attrs)).toMatchObject([
      { input: "click", pointer: "mouse", view: "2d", onMap: true },
      { tool: "place", intent: "Place" },
      { intent: "Place", ops: { place: 1 }, mode: "items" },
      { intent: "Place", ops: { place: 1 }, changes: 1, mode: "items" },
      { result: "committed" },
    ]);
    expect(s.presented).toEqual([outcome]);
  });

  it("is one undo step, named for Undo's tooltip, in the mode the planner is in", async () => {
    const asked: [string, string][] = [];
    const transact = s.deps.transact;
    s.deps.transact = (ops, label, mode) => {
      asked.push([label, mode]);
      return transact(ops, label, mode);
    };
    await runAction(click(2.3, 1.1), s.deps);
    expect(asked).toEqual([["place 1 item", "items"]]);
    expect(s.editor.history().labels()).toEqual({ undo: ["place 1 item"], redo: [] });
    // Undone, the map is as it was.
    s.editor.undo();
    expect(placed(s.editor.doc())).toHaveLength(0);
  });

  it("logs no place and no item: only structure", async () => {
    await runAction(click(2.3, 1.1), s.deps);
    const text = JSON.stringify(lines().map((l) => l.attrs));
    expect(text).not.toMatch(/table|2\.3|1\.1/);
  });

  it("leaves the card in hand: each click places another, each its own action", async () => {
    await runAction(click(1, 1), s.deps);
    await runAction(click(3, 1), s.deps);
    await runAction(click(1, 3, "3d"), s.deps);
    expect(placed(s.editor.doc())).toHaveLength(3);
    expect(new Set(lines().map((l) => l.trace))).toEqual(new Set(["a_0001", "a_0002", "a_0003"]));
    expect(lines().filter((l) => l.trace === "a_0003")).toHaveLength(5);
  });

  it("places nothing on another thing: the rules refuse it", async () => {
    await runAction(click(2, 2), s.deps);
    const outcome = await runAction(click(2.2, 2.1), s.deps);
    expect(outcome.result).toBe("rejected");
    expect(placed(s.editor.doc())).toHaveLength(1);
    const check = lines().find((l) => l.trace === "a_0002" && l.span === "check")!;
    expect(check.event).toBe("planner.action.rejected");
    expect(check.attrs).toMatchObject({ intent: "Place", rules: ["P2"] });
  });

  it("places nothing where it can't stand (the pond)", async () => {
    const outcome = await runAction(click(5.5, 2), s.deps);
    expect(outcome.result).toBe("rejected");
    expect(placed(s.editor.doc())).toHaveLength(0);
    expect(lines().find((l) => l.span === "check")!.attrs).toMatchObject({ rules: ["P1"] });
  });

  it("plans nothing past the grid's edge, or where the view shows no ground", async () => {
    expect((await runAction(click(5.9, 2), s.deps)).result).toBe("none");
    expect((await runAction(click(2, -1, "3d"), s.deps)).result).toBe("none");
    expect(placed(s.editor.doc())).toHaveLength(0);
    const first = lines().filter((l) => l.trace === "a_0001");
    expect(first.map((l) => l.span)).toEqual(["capture", "interpret", "present"]);
    expect(first[1].attrs).toEqual({ tool: "place", intent: "none" });
    expect(lines().find((l) => l.trace === "a_0002")!.attrs).toMatchObject({ onMap: false });
  });
});

describe("a click with the Pointer, in a mode that selects things", () => {
  const chair = { layer: "things", id: "c1" };
  const bench = { layer: "things", id: "b2" };
  /** The Pointer in hand, picking `under` wherever the click is, with `selected` selected. */
  function pointer(under: typeof chair | null, selected: (typeof chair)[] = []) {
    s.hand.tool = "pointer";
    s.hand.place = null;
    s.hand.selects = true;
    s.hand.selectMode = "set";
    s.deps.thingAt = () => under;
    const context = s.deps.context;
    s.deps.context = () => ({ ...context()!, selected });
  }
  const selection = (o: Outcome) => (o.result === "selected" ? o.selection : null);

  it("selects the thing it picks: four steps, no transaction, no map change", async () => {
    pointer(chair);
    const before = s.editor.doc();
    const outcome = await runAction(click(2, 2), s.deps);
    expect(selection(outcome)).toEqual([chair]);
    expect(s.editor.doc()).toBe(before);
    expect(lines().map((l) => [l.span, l.attrs])).toEqual([
      ["capture", { input: "click", pointer: "mouse", view: "2d", onMap: true, onThing: true }],
      ["interpret", { tool: "pointer", intent: "Select" }],
      ["plan", { intent: "Select", ops: {}, mode: "items" }],
      ["present", expect.objectContaining({ result: "selected" })],
    ]);
    expect(s.presented).toEqual([outcome]);
  });

  it("clears the selection on empty ground, even off the ground in 3D", async () => {
    pointer(null, [chair, bench]);
    expect(selection(await runAction(click(2, 2), s.deps))).toEqual([]);
    expect(selection(await runAction(click(2, -1, "3d"), s.deps))).toEqual([]);
  });

  it("adds with Shift and takes out with Alt, and so do Add and Subtract", async () => {
    pointer(bench, [chair]);
    const shift = { ...click(2, 2), keys: { shift: true, alt: false } };
    const alt = { ...click(2, 2), keys: { shift: false, alt: true } };
    expect(selection(await runAction(shift, s.deps))).toEqual([chair, bench]);
    pointer(chair, [chair, bench]);
    expect(selection(await runAction(alt, s.deps))).toEqual([bench]);
    pointer(bench, [chair]);
    s.hand.selectMode = "add";
    expect(selection(await runAction(click(2, 2), s.deps))).toEqual([chair, bench]);
    pointer(chair, [chair, bench]);
    s.hand.selectMode = "subtract";
    expect(selection(await runAction(click(2, 2), s.deps))).toEqual([bench]);
  });

  it("logs that it picked a thing, never which", async () => {
    pointer(chair);
    await runAction(click(2, 2), s.deps);
    expect(JSON.stringify(lines().map((l) => l.attrs))).not.toMatch(/c1|things/);
  });
});

describe("a command for the selection (the selection bar, R, Shift + R, Delete)", () => {
  /** Three things on the yard: two tables apart, and a lamp. */
  function yardWithThings() {
    for (const op of [
      { op: "place", type: "table", x: 0, y: 0, id: "t1" },
      { op: "place", type: "table", x: 4, y: 0, id: "t2" },
      { op: "place", type: "lamp", x: 0, y: 6, id: "l1" },
    ]) {
      const r = s.editor.transact([op], "set up");
      if (!r.ok || r.value.status !== "committed") throw new Error("the yard won't set up");
    }
  }
  const t1 = { layer: "things", id: "t1" };
  const t2 = { layer: "things", id: "t2" };
  const l1 = { layer: "things", id: "l1" };
  /** The Pointer in hand, with `selected` selected. */
  function selecting(selected: (typeof t1)[]) {
    s.hand.tool = "pointer";
    s.hand.place = null;
    s.hand.selects = true;
    const context = s.deps.context;
    s.deps.context = () => ({ ...context()!, selected });
  }
  const press = (command: CommandPress["command"], from: "key" | "button" = "button") => ({
    command,
    from,
    view: "2d" as const,
  });
  const thing = (id: string) => entityLayer<Thing>(s.editor.doc(), "things").items[id];

  beforeEach(() => yardWithThings());

  it("Rotate right turns each selected thing clockwise in place, through the five steps", async () => {
    selecting([t1, l1]);
    const outcome = await runAction(press("rotate-right"), s.deps);
    expect(outcome.result).toBe("committed");
    expect(thing("t1")).toMatchObject({ x: 0, y: 0, rot: 90 });
    // The 2 × 1 lamp turns about its middle: 1 × 2, its corner moved by the half it can.
    expect(thing("l1")).toMatchObject({ x: 0, y: 6, rot: 90 });
    expect(thing("t2")).toMatchObject({ rot: 0 });
    expect(lines().map((l) => [l.span, l.attrs])).toEqual([
      ["capture", { input: "button", command: "rotate-right", view: "2d" }],
      ["interpret", { tool: "pointer", intent: "Rotate" }],
      ["plan", { intent: "Rotate", ops: { rotate: 2 }, mode: "items" }],
      ["check", expect.objectContaining({ intent: "Rotate", ops: { rotate: 2 }, changes: 2 })],
      ["present", expect.objectContaining({ result: "committed" })],
    ]);
  });

  it("Rotate left turns the other way; each turn is one undo step, named", async () => {
    selecting([t1, t2]);
    await runAction(press("rotate-left", "key"), s.deps);
    expect(thing("t1").rot).toBe(270);
    expect(thing("t2").rot).toBe(270);
    selecting([t1]);
    await runAction(press("rotate-right", "key"), s.deps);
    expect(thing("t1").rot).toBe(0);
    expect(s.editor.history().labels().undo.slice(-2)).toEqual(["rotate 2 items", "rotate 1 item"]);
    s.editor.undo();
    expect(thing("t1").rot).toBe(270);
    s.editor.undo();
    expect([thing("t1").rot, thing("t2").rot]).toEqual([0, 0]);
    expect(lines()[0].attrs).toEqual({ input: "key", command: "rotate-left", view: "2d" });
  });

  it("Delete takes the selected things off the map: one undo step that brings them back", async () => {
    selecting([t1, l1]);
    const outcome = await runAction(press("delete"), s.deps);
    expect(outcome.result).toBe("committed");
    expect(placed(s.editor.doc()).map((t) => t.id)).toEqual(["t2"]);
    expect(s.editor.history().labels().undo.at(-1)).toBe("delete 2 items");
    expect(lines().find((l) => l.span === "plan")!.attrs).toMatchObject({ ops: { remove: 2 } });
    s.editor.undo();
    expect(
      placed(s.editor.doc())
        .map((t) => t.id)
        .sort(),
    ).toEqual(["l1", "t1", "t2"]);
  });

  it("Delete plans things standing on others first, and leaves out what no edit can take off", () => {
    // A cup on t1 (the map's onTop: what stands on a thing goes with it): taken off before t1,
    // it is not gone by its own turn. A thing of a layer neither placed nor on top: left out.
    const game = { ...yardGame, onTop: { cups: { field: "on" } } };
    const cup = { layer: "cups", id: "c1" };
    const other = { layer: "notes", id: "n1" };
    const planned = planOps(
      { kind: "Delete", things: [t1, cup, other, l1] },
      { game, doc: s.editor.doc(), mode: "items" },
    );
    expect(planned.ok && planned.value).toEqual({
      ops: [
        { op: "remove", id: "c1" },
        { op: "remove", id: "t1" },
        { op: "remove", id: "l1" },
      ],
      label: "delete 3 items",
    });
  });

  it("changes nothing when a rule refuses the turn, and says which rule", async () => {
    // A second lamp just under the first: the first, turned upright, would stand on it.
    const r = s.editor.transact([{ op: "place", type: "lamp", x: 0, y: 7, id: "l2" }], "set up");
    expect(r.ok && r.value.status).toBe("committed");
    selecting([l1]);
    const before = s.editor.doc();
    const outcome = await runAction(press("rotate-right"), s.deps);
    expect(outcome.result).toBe("rejected");
    expect(outcome.result === "rejected" && outcome.answer.added.map((v) => v.ruleId)).toEqual([
      "P2",
    ]);
    expect(s.editor.doc()).toBe(before);
    expect(s.editor.history().labels().undo.at(-1)).toBe("set up");
  });

  it("means nothing with nothing selected", async () => {
    selecting([]);
    const before = s.editor.doc();
    expect((await runAction(press("delete"), s.deps)).result).toBe("none");
    expect((await runAction(press("rotate-left"), s.deps)).result).toBe("none");
    expect(s.editor.doc()).toBe(before);
    expect(
      lines()
        .filter((l) => l.trace === "a_0001")
        .map((l) => l.span),
    ).toEqual(["capture", "interpret", "present"]);
  });

  it("logs the command, never the things", async () => {
    selecting([t1]);
    await runAction(press("rotate-right"), s.deps);
    await runAction(press("delete"), s.deps);
    expect(JSON.stringify(lines().map((l) => l.attrs))).not.toMatch(/t1|things|table/);
  });
});

describe("a click without a card in hand", () => {
  it("means nothing yet: no plan, no transaction", async () => {
    s.hand.tool = "pointer";
    s.hand.place = null;
    const outcome = await runAction(click(2, 2), s.deps);
    expect(outcome).toEqual({ action: "a_0001", result: "none" });
    expect(placed(s.editor.doc())).toHaveLength(0);
    expect(lines().map((l) => l.span)).toEqual(["capture", "interpret", "present"]);
  });
});

describe("a step that fails", () => {
  it("goes to Present with its error, logged once under the action id", async () => {
    const error = gladeError("GLD-WORKER-003", { detail: { reason: "closed" } });
    s.deps.transact = async () => err(error);
    const outcome = await runAction(click(2, 2), s.deps);
    expect(outcome).toEqual({ action: "a_0001", result: "failed", error });
    const errors = s.ring.lines().filter((l) => l.event === "app.error");
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ trace: "a_0001", span: "check" });
    expect(lines().at(-1)!.attrs).toMatchObject({ result: "failed" });
  });

  it("never throws: a transaction that throws, or a screen that does, is logged", async () => {
    s.deps.transact = () => Promise.reject(new Error("gone"));
    expect((await runAction(click(2, 2), s.deps)).result).toBe("failed");
    s.deps.transact = setup().deps.transact;
    s.deps.present = () => {
      throw new Error("broken screen");
    };
    await expect(runAction(click(4, 2), s.deps)).resolves.toBeDefined();
    const last = lines().filter((l) => l.trace === "a_0002");
    expect(last.map((l) => l.event)).toContain("app.error");
    expect(last.at(-1)!.attrs).toMatchObject({ result: "failed" });
  });
});
