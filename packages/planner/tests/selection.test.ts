// What a click with the Pointer does to the selection (docs/planner/behaviour.md, The Pointer):
// it selects the thing alone; Shift (or Add) adds it, Alt (or Subtract) takes it out; with neither,
// a click on empty ground clears the selection. A hidden thing or one gone from the map is not
// selected. The selection bar shows over it with the Pointer or a select tool in hand, centred 12
// px above it, inside the view.

import { describe, expect, it } from "vitest";
import { combineSelection, keptSelection, selectHow, selectionBarShows } from "../src/selection";
import { barPlace } from "../src/selection-bar";
import { initialPlanner, plannerReducer } from "../src/state";

const chair = { layer: "items", id: "i1" };
const bench = { layer: "items", id: "i2" };
const lamp = { layer: "lights", id: "i1" };
const none = { shift: false, alt: false };
const shift = { shift: true, alt: false };
const alt = { shift: false, alt: true };

describe("how a click combines", () => {
  it("is Add with Shift, Subtract with Alt, else the side panel's mode", () => {
    expect(selectHow("set", none)).toBe("set");
    expect(selectHow("add", none)).toBe("add");
    expect(selectHow("subtract", none)).toBe("subtract");
    expect(selectHow("set", shift)).toBe("add");
    expect(selectHow("subtract", shift)).toBe("add");
    expect(selectHow("set", alt)).toBe("subtract");
    expect(selectHow("add", alt)).toBe("subtract");
    // Both held: neither wins, the panel's mode stands.
    expect(selectHow("set", { shift: true, alt: true })).toBe("set");
  });
});

describe("a click", () => {
  it("selects the thing alone", () => {
    expect(combineSelection([], chair, "set")).toEqual([chair]);
    expect(combineSelection([chair, bench], bench, "set")).toEqual([bench]);
  });

  it("on empty ground clears the selection; with Add or Subtract it keeps it", () => {
    expect(combineSelection([chair, bench], null, "set")).toEqual([]);
    const both = [chair, bench];
    expect(combineSelection(both, null, "add")).toBe(both);
    expect(combineSelection(both, null, "subtract")).toBe(both);
  });

  it("adds a thing once, after the others; takes one out, the rest staying in order", () => {
    expect(combineSelection([chair], bench, "add")).toEqual([chair, bench]);
    expect(combineSelection([chair], lamp, "add")).toEqual([chair, lamp]);
    const both = [chair, bench];
    expect(combineSelection(both, chair, "add")).toBe(both);
    expect(combineSelection([chair, bench, lamp], bench, "subtract")).toEqual([chair, lamp]);
    expect(combineSelection(both, lamp, "subtract")).toBe(both);
  });

  it("gives the same list back when nothing changed", () => {
    const one = [chair];
    expect(combineSelection(one, chair, "set")).toBe(one);
    const empty: typeof one = [];
    expect(combineSelection(empty, null, "set")).toBe(empty);
  });
});

describe("what stays selected", () => {
  it("is what is still on the map and shown", () => {
    const all = [chair, bench, lamp];
    expect(keptSelection(all, (t) => t.layer !== "lights")).toEqual([chair, bench]);
    expect(keptSelection(all, () => true)).toBe(all);
  });
});

describe("the selection bar", () => {
  const s = initialPlanner({ mode: "items" });
  it("shows with something selected, the Pointer or a select tool in hand, in a mode that selects", () => {
    expect(selectionBarShows(s, true, 1)).toBe(true);
    expect(selectionBarShows(plannerReducer(s, { type: "tool", tool: "lasso" }), true, 2)).toBe(
      true,
    );
    expect(selectionBarShows(s, true, 0)).toBe(false);
    expect(selectionBarShows(s, false, 1)).toBe(false);
  });

  it("hides with the Camera or a card in hand, and in Preview", () => {
    expect(selectionBarShows(plannerReducer(s, { type: "tool", tool: "hand" }), true, 1)).toBe(
      false,
    );
    expect(selectionBarShows(plannerReducer(s, { type: "hold-hand", on: true }), true, 1)).toBe(
      false,
    );
    expect(selectionBarShows(plannerReducer(s, { type: "card", card: "chair" }), true, 1)).toBe(
      false,
    );
    expect(selectionBarShows(plannerReducer(s, { type: "preview", on: true }), true, 1)).toBe(
      false,
    );
  });
});

describe("where the selection bar goes", () => {
  const bar = { width: 126, height: 46 };
  const view = { left: 12, top: 80, width: 776, height: 508 };
  const at = (x0: number, y0: number, x1: number, y1: number) =>
    barPlace({ x0, y0, x1, y1 }, bar, view, 12);

  it("is centred over the selection, 12 px above its top", () => {
    expect(at(300, 300, 340, 330)).toEqual({ x: 257, y: 242 });
  });

  it("stays inside the view at its top edge when the selection's top is outside it", () => {
    // The top just under the view's top: no room above it.
    expect(at(300, 100, 340, 130).y).toBe(80);
    // The top above the view, the rest in it; and all of it above the view.
    expect(at(300, -40, 340, 130).y).toBe(80);
    expect(at(300, -400, 340, -300).y).toBe(80);
    // Below the view: at its bottom edge.
    expect(at(300, 900, 340, 930).y).toBe(80 + 508 - 46);
  });

  it("never leaves the view's sides", () => {
    expect(at(-50, 300, 10, 330).x).toBe(12);
    expect(at(780, 300, 900, 330).x).toBe(12 + 776 - 126);
    // A view narrower than the bar: its left edge wins.
    expect(barPlace({ x0: 0, y0: 0, x1: 10, y1: 10 }, bar, { ...view, width: 100 }, 12).x).toBe(12);
  });
});
