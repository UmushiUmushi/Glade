// The shared corner op on a made-up map: setCorner rounds, clips or squares one corner of a path
// cell, as one undo step. It only writes the corner; the map's rules say whether the shape may be
// there (the made-up map's Q3, as the island's P3: an outer corner of a path at least 2 cells
// long), so a strict transaction rejects one they refuse, with the rule named, and the map stays.

import { deepEqual, type Doc } from "@glade/core";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createEditor } from "../src/editor";
import { freezeDoc } from "../src/freeze";
import { pathOps, type PathCell, type CellCorner } from "../src/paths";
import { runTransaction, type Op } from "../src/transaction";
import { game } from "./toy";
import { bendAllowed, bendsOf, H, lanesGame, newField, W } from "./lanes";

const ops = pathOps;

function tx(base: Doc, list: Op[]) {
  const result = runTransaction(base, list, { game: lanesGame, ops });
  if (!result.ok) throw new Error(`${result.error.code} ${JSON.stringify(result.error.detail)}`);
  return result.value;
}

/** The reason an op was refused, or null when it ran. */
function refused(base: Doc, op: Op, on = lanesGame): string | null {
  const result = runTransaction(base, [op], { game: on, ops });
  if (result.ok) return null;
  expect(result.error.code).toBe("GLD-CHECK-001");
  return String(result.error.detail?.reason);
}

const corner = (cell: PathCell, at: CellCorner, shape: string | null): Op => ({
  op: "setCorner",
  cell,
  corner: at,
  shape,
});

/** Every corner shape on the map: "x,y shape". */
const shapes = (doc: Doc) =>
  bendsOf(doc).flatMap((row, y) => row.flatMap((s, x) => (s ? [`${x},${y} ${s}`] : [])));

// A stone path 2 cells long, (1, 1) and (2, 1). Its outer corners: (1, 1) and (1, 2) at the west
// end, (3, 1) and (3, 2) at the east end (corner (x, y) is where cells x - 1..x, y - 1..y meet).
const lane = (bends: Record<string, string> = {}) =>
  freezeDoc(newField({ lanes: { "1,1": "stone", "2,1": "stone" }, bends }));

describe("setCorner", () => {
  it("rounds an outer corner of a path 2 cells long, and changes that corner only", () => {
    const base = lane();
    const r = tx(base, [corner([1, 1], "nw", "round")]);
    expect(r).toMatchObject({ status: "committed", added: [], leftOut: [] });
    expect(shapes(r.doc)).toEqual(["1,1 round"]);
    expect(r.patch.changes).toEqual([
      { kind: "cell", layer: "bends", x: 1, y: 1, before: null, after: "round" },
    ]);
  });

  it("clips one the same way", () => {
    const r = tx(lane(), [corner([2, 1], "se", "cut")]);
    expect(r.status).toBe("committed");
    expect(shapes(r.doc)).toEqual(["3,2 cut"]);
    expect(r.patch.changes).toHaveLength(1);
    // Each corner of a cell names its own point: ne of the east end is (3, 1), sw of the west (1, 2).
    expect(shapes(tx(lane(), [corner([2, 1], "ne", "cut")]).doc)).toEqual(["3,1 cut"]);
    expect(shapes(tx(lane(), [corner([1, 1], "sw", "round")]).doc)).toEqual(["1,2 round"]);
  });

  it("turns a round corner into a clipped one, and back", () => {
    const r = tx(lane({ "1,1": "round" }), [corner([1, 1], "nw", "cut")]);
    expect(shapes(r.doc)).toEqual(["1,1 cut"]);
    expect(shapes(tx(r.doc, [corner([1, 1], "nw", "round")]).doc)).toEqual(["1,1 round"]);
  });

  it("square takes the shape off", () => {
    const base = lane({ "1,1": "round", "3,2": "cut" });
    const r = tx(base, [corner([1, 1], "nw", null)]);
    expect(r.status).toBe("committed");
    expect(shapes(r.doc)).toEqual(["3,2 cut"]);
    expect(r.patch.changes).toEqual([
      { kind: "cell", layer: "bends", x: 1, y: 1, before: "round", after: null },
    ]);
  });

  it("is one undo step, and a corner already so is no step", () => {
    const base = lane();
    const editor = createEditor({ game: lanesGame, ops, doc: base });
    editor.transact([corner([1, 1], "nw", "round")], "Cut");
    expect(editor.transact([corner([1, 1], "nw", "round")], "Cut")).toMatchObject({
      value: { status: "unchanged" },
    });
    expect(editor.transact([corner([2, 1], "se", null)], "Cut")).toMatchObject({
      value: { status: "unchanged" },
    });
    expect(editor.undo()?.label).toBe("Cut");
    expect(editor.doc()).toEqual(base);
    expect(editor.history().canUndo()).toBe(false);
  });
});

describe("a corner the rules refuse is rejected with the rule named, and the map stays", () => {
  const rejected = (base: Doc, op: Op) => {
    const r = tx(base, [op]);
    expect(r.status).toBe("rejected");
    expect(r.doc).toBe(base);
    return r.added.map((v) => v.ruleId);
  };

  it("a lone cell", () => {
    const base = freezeDoc(newField({ lanes: { "3,2": "stone" } }));
    expect(rejected(base, corner([3, 2], "se", "round"))).toEqual(["Q3"]);
  });

  it("an inner corner", () => {
    // An L: (1, 1), (2, 1) and (1, 2). Corner (2, 2) is its inside.
    const base = freezeDoc(newField({ lanes: { "1,1": "stone", "2,1": "stone", "1,2": "stone" } }));
    expect(rejected(base, corner([1, 1], "se", "cut"))).toEqual(["Q3"]);
    expect(rejected(base, corner([2, 2], "nw", "cut"))).toEqual(["Q3"]);
  });

  it("no path there", () => {
    expect(rejected(lane(), corner([4, 3], "se", "round"))).toEqual(["Q3"]);
    // The middle of a path's side, where two path cells meet open ground.
    expect(rejected(lane(), corner([1, 1], "ne", "round"))).toEqual(["Q3"]);
  });

  it("through the editor: no undo step", () => {
    const base = freezeDoc(newField({ lanes: { "3,2": "stone" } }));
    const editor = createEditor({ game: lanesGame, ops, doc: base });
    const r = editor.transact([corner([3, 2], "nw", "cut")], "Cut");
    expect(r.ok && r.value.status).toBe("rejected");
    expect(editor.doc()).toBe(base);
    expect(editor.history().canUndo()).toBe(false);
  });
});

describe("input setCorner can't use", () => {
  const base = lane();

  it("is refused: the transaction stops, and nothing is kept", () => {
    expect(refused(base, corner([W, 0], "nw", "round"))).toBe("off the grid");
    expect(refused(base, corner([0, H], "nw", "round"))).toBe("off the grid");
    expect(refused(base, corner([-1, 0], "se", "round"))).toBe("off the grid");
    expect(refused(base, corner([0.5, 0], "nw", "round"))).toBe("not a whole cell");
    expect(refused(base, { op: "setCorner", corner: "nw", shape: "round" })).toBe(
      "a cell is not [x, y]",
    );
    expect(refused(base, corner([1, 1], "north" as CellCorner, "round"))).toBe("not a corner");
    expect(refused(base, corner([1, 1], "nw", "wavy"))).toBe("not a corner shape here");
    expect(refused(base, { op: "setCorner", cell: [1, 1], corner: "nw" })).toBe(
      "not a corner shape here",
    );
    // The last cell's far corner is on the corner grid.
    expect(refused(base, corner([W - 1, H - 1], "se", null))).toBeNull();
  });

  it("is refused on a map without path corners, or without paths", () => {
    const paths = lanesGame.paths!;
    const flat = { ...lanesGame, paths: { ...paths, corners: undefined } };
    expect(refused(base, corner([1, 1], "nw", "round"), flat)).toBe("no path corners on this map");
    const bare = { ...lanesGame, paths: undefined };
    expect(refused(base, corner([1, 1], "nw", "round"), bare)).toBe("no path corners on this map");
    // The yard of the other tests has no paths.
    const yard = runTransaction(game.newDoc("y"), [corner([0, 0], "nw", "round")], { game, ops });
    expect(!yard.ok && yard.error.detail).toMatchObject({ reason: "no path corners on this map" });
  });
});

describe("properties", () => {
  const cell = fc.tuple(fc.integer({ min: 0, max: W - 1 }), fc.integer({ min: 0, max: H - 1 }));
  const at = fc.constantFrom<CellCorner>("nw", "ne", "sw", "se");
  const shape = fc.constantFrom("cut", "round", null);
  const edit: fc.Arbitrary<Op> = fc.record({
    op: fc.constant("setCorner"),
    cell,
    corner: at,
    shape,
  });
  /** A field with paths here and there and no corner shapes. */
  const start = fc
    .array(fc.constantFrom(null, null, "stone", "moss"), { minLength: W * H, maxLength: W * H })
    .map((cells) => {
      const lanes: Record<string, string> = {};
      cells.forEach((t, i) => t && (lanes[`${i % W},${Math.floor(i / W)}`] = t));
      return freezeDoc(newField({ lanes }));
    });

  it("any corner edits, then undo, give back the map exactly, and leave no shape the rules refuse", () => {
    let kept = 0;
    fc.assert(
      fc.property(start, fc.array(edit, { minLength: 1, maxLength: 12 }), (doc, list) => {
        const editor = createEditor({ game: lanesGame, ops, doc });
        list.forEach((op, i) => {
          const r = editor.transact([op], `step ${i}`);
          expect(r.ok).toBe(true);
          if (r.ok && r.value.status === "committed") kept++;
          const d = editor.doc();
          bendsOf(d).forEach((row, y) =>
            row.forEach((_, x) => expect(bendAllowed(d, x, y), `${x},${y}`).toBe(true)),
          );
        });
        while (editor.undo());
        expect(deepEqual(editor.doc(), doc)).toBe(true);
      }),
    );
    // Some edits are kept, not only refused.
    expect(kept).toBeGreaterThan(20);
  });
});
