// What a click with the Pointer does to the selection (docs/planner/behaviour.md, The Pointer):
// it selects the thing alone; Shift (or Add) adds it, Alt (or Subtract) takes it out; with neither,
// a click on empty ground clears the selection. A hidden thing or one gone from the map is not
// selected.

import { describe, expect, it } from "vitest";
import { combineSelection, keptSelection, selectHow } from "../src/selection";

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
