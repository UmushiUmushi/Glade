// The shared object ops on a made-up map: place, move, rotate and remove each read the grid, the
// fields, the turns and the footprints from the map (its `objects` and `locate`), each is one
// transaction and one undo step, and a strict one that crowds a cell is rejected. What stands on a
// removed thing (the map's `onTop`) goes with it.

import { deepEqual, entityLayer, type Doc } from "@glade/core";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createEditor } from "../src/editor";
import { freezeDoc } from "../src/freeze";
import { findObject, footprintOf, objectLayerFor, objectOps } from "../src/objects";
import { runTransaction, type Op, type TxMode } from "../src/transaction";
import { game, newYard, thing, thingRect, type Thing } from "./toy";

/** The yard with things already on it. */
function yard(...things: Thing[]): Doc {
  const doc = newYard();
  for (const t of things) entityLayer<Thing>(doc, "things").items[t.id] = t;
  return freezeDoc(doc);
}

function tx(base: Doc, ops: Op[], mode: TxMode = "strict") {
  const result = runTransaction(base, ops, { game, ops: objectOps, mode });
  if (!result.ok) throw new Error(`${result.error.code} ${JSON.stringify(result.error.detail)}`);
  return result.value;
}

/** The reason an op was refused, or null when it ran. */
function refused(base: Doc, op: Op): string | null {
  const result = runTransaction(base, [op], { game, ops: objectOps });
  if (result.ok) return null;
  expect(result.error.code).toBe("GLD-CHECK-001");
  return String(result.error.detail?.reason);
}

const things = (doc: Doc) => entityLayer<Thing>(doc, "things").items;
const posts = (doc: Doc) => entityLayer<Thing>(doc, "posts").items;
const cups = (doc: Doc) => entityLayer<{ id: string; type: string; on: string }>(doc, "cups").items;

/** The map with cups standing on things: each an id and the id of the thing it stands on. */
function cupsOn(base: Doc, ...on: [string, string][]): Doc {
  const doc = structuredClone(base) as Doc;
  for (const [id, thingId] of on) cups(doc)[id] = { id, type: "cup", on: thingId };
  return freezeDoc(doc);
}

describe("reading the map's object layers", () => {
  it("finds the layer that takes an entry, by kind; none for an entry no layer takes", () => {
    expect(objectLayerFor(game, "table")).toBe("things");
    expect(objectLayerFor(game, "post")).toBe("posts");
    expect(objectLayerFor(game, "sign")).toBeUndefined();
    expect(objectLayerFor(game, "not-in-the-catalog")).toBeUndefined();
  });

  it("finds a thing by id in any object layer, never something every object has", () => {
    const doc = tx(yard(), [{ op: "place", type: "post", x: 1, y: 0, id: "p" }]).doc;
    expect(findObject(game, doc, "p")?.layer).toBe("posts");
    expect(findObject(game, doc, "constructor")).toBeUndefined();
  });

  it("reads a footprint's size from locate, in cells of the thing's own grid", () => {
    const doc = yard(thing("t", 0, 0));
    const table = { ...thing("t", 0, 0), type: "table", rot: 90 };
    const spec = game.objects?.things;
    if (!spec) throw new Error("the yard has things");
    expect(footprintOf(game, doc, { layer: "things", spec, thing: table })).toEqual({ w: 1, h: 2 });
  });
});

describe("place", () => {
  it("puts a new thing in the layer that takes it, at its cell and turn, with a new id", () => {
    const r = tx(yard(), [
      { op: "place", type: "table", x: 1, y: 2, turn: 1 },
      { op: "place", type: "table", x: 4, y: 0 },
      { op: "place", type: "post", x: 2, y: 1, turn: 3 },
    ]);
    expect(r.status).toBe("committed");
    expect(things(r.doc)).toEqual({
      "table-1": { id: "table-1", type: "table", x: 1, y: 2, rot: 90 },
      "table-2": { id: "table-2", type: "table", x: 4, y: 0, rot: 0 },
    });
    // Posts sit on blocks and don't turn.
    expect(posts(r.doc)).toEqual({ "post-1": { id: "post-1", type: "post", x: 2, y: 1 } });
  });

  it("uses the id it is given, and a new id skips every id the map uses, in any layer", () => {
    const base = tx(yard(), [{ op: "place", type: "post", x: 0, y: 0, id: "bench-1" }]).doc;
    const r = tx(base, [
      { op: "place", type: "bench", x: 0, y: 0 },
      { op: "place", type: "bench", x: 1, y: 0, id: "mine" },
    ]);
    expect(Object.keys(things(r.doc)).sort()).toEqual(["bench-2", "mine"]);
  });

  it("turns any number of steps round, either way", () => {
    const r = tx(yard(), [
      { op: "place", type: "bench", x: 0, y: 0, turn: 5 },
      { op: "place", type: "bench", x: 1, y: 0, turn: -1 },
    ]);
    expect(Object.values(things(r.doc)).map((t) => t.rot)).toEqual([90, 270]);
  });

  it("refuses input it can't use, and the map stays as it was", () => {
    const base = yard(thing("a", 0, 0));
    const cases: [Op, string][] = [
      [{ op: "place", x: 0, y: 0 }, "no type"],
      [{ op: "place", type: "bench", x: 0.5, y: 0 }, "not a whole cell or turn"],
      [{ op: "place", type: "bench", x: 0, y: 0, turn: 0.5 }, "not a whole cell or turn"],
      [{ op: "place", type: "bench", x: 0, y: 0, id: "" }, "no id"],
      [{ op: "place", type: "bench", x: 1, y: 1, id: "a" }, "id taken"],
      [{ op: "place", type: "sign", x: 1, y: 1 }, "no layer here takes it"],
      [{ op: "place", type: "nothing-like-it", x: 1, y: 1 }, "no layer here takes it"],
      [{ op: "place", type: "bench", x: 6, y: 0 }, "off the grid"],
      [{ op: "place", type: "post", x: 3, y: 0 }, "off the grid"],
    ];
    for (const [op, reason] of cases) expect(refused(base, op), JSON.stringify(op)).toBe(reason);
    expect(things(base)).toEqual({ a: thing("a", 0, 0) });
  });
});

describe("move", () => {
  it("moves a thing by cells of its own grid, keeping the rest of it", () => {
    const base = yard({ ...thing("t", 0, 0), type: "table", rot: 180 });
    const r = tx(base, [{ op: "move", id: "t", dx: 2, dy: 3 }]);
    expect(things(r.doc).t).toEqual({ id: "t", type: "table", x: 2, y: 3, rot: 180 });
    expect(r.region).toEqual({ x: 0, y: 0, w: 4, h: 4 });
  });

  it("moves by cells of another grid, in whole cells of the thing's grid", () => {
    const base = tx(yard(thing("a", 0, 0)), [
      { op: "place", type: "post", x: 0, y: 0, id: "p" },
    ]).doc;
    const r = tx(base, [
      { op: "move", id: "a", dx: 1, dy: 1, grid: "block" },
      { op: "move", id: "p", dx: 4, dy: 2, grid: "cell" },
    ]);
    expect(things(r.doc).a).toMatchObject({ x: 2, y: 2 });
    expect(posts(r.doc).p).toMatchObject({ x: 2, y: 1 });
    expect(refused(base, { op: "move", id: "p", dx: 1, dy: 0, grid: "cell" })).toBe(
      "part of a cell",
    );
  });

  it("is unchanged by a move of nothing", () => {
    const base = yard(thing("a", 0, 0));
    expect(tx(base, [{ op: "move", id: "a", dx: 0, dy: 0 }])).toMatchObject({
      status: "unchanged",
      doc: base,
    });
  });

  it("refuses a thing it can't find, a part step, a grid the map lacks, and the map's edge", () => {
    const base = yard(thing("a", 5, 3));
    const cases: [Op, string][] = [
      [{ op: "move", id: "b", dx: 1, dy: 0 }, "no such thing"],
      [{ op: "move", dx: 1, dy: 0 }, "no such thing"],
      [{ op: "move", id: "a", dx: 0.5, dy: 0 }, "not a whole step"],
      [{ op: "move", id: "a", dx: -1, dy: 0, grid: "hex" }, "no such grid"],
      [{ op: "move", id: "a", dx: 1, dy: 0 }, "off the grid"],
      [{ op: "move", id: "a", dx: 0, dy: -4 }, "off the grid"],
    ];
    for (const [op, reason] of cases) expect(refused(base, op), JSON.stringify(op)).toBe(reason);
  });
});

describe("rotate", () => {
  const long = (id: string, x: number, y: number, rot = 0): Thing => ({
    ...thing(id, x, y),
    type: "long",
    rot,
  });

  it("turns a thing in place, one step clockwise, about the middle of its footprint", () => {
    const base = yard(long("l", 1, 1));
    const r = tx(base, [{ op: "rotate", id: "l" }]);
    const turned = things(r.doc).l;
    expect(turned).toEqual(long("l", 2, 0, 90));
    // A 3 × 1 thing over x 1..3 at row 1 becomes 1 × 3 over rows 0..2 at column 2: same middle.
    expect(thingRect(turned)).toEqual({ grid: "cell", x: 2, y: 0, w: 1, h: 3 });
  });

  it("turns the other way, or several steps, and two steps keep the footprint where it is", () => {
    const base = yard(long("l", 1, 1));
    expect(things(tx(base, [{ op: "rotate", id: "l", turns: -1 }]).doc).l).toEqual(
      long("l", 2, 0, 270),
    );
    expect(things(tx(base, [{ op: "rotate", id: "l", turns: 2 }]).doc).l).toEqual(
      long("l", 1, 1, 180),
    );
  });

  it("a turn back, or four turns, put a thing back exactly, even when half a cell was dropped", () => {
    for (const t of [long("l", 1, 1), { ...thing("l", 2, 1), type: "table", rot: 0 }]) {
      const base = yard(t);
      const back = tx(base, [
        { op: "rotate", id: "l" },
        { op: "rotate", id: "l", turns: -1 },
      ]);
      expect(things(back.doc).l, t.type).toEqual(t);
      const round = tx(
        base,
        [1, 2, 3, 4].map(() => ({ op: "rotate", id: "l" })),
      );
      expect(round.status, t.type).toBe("unchanged");
    }
  });

  it("leaves a thing whose layer doesn't turn, or a turn all the way round, as it is", () => {
    const base = tx(yard(long("l", 1, 1)), [
      { op: "place", type: "post", x: 0, y: 0, id: "p" },
    ]).doc;
    expect(tx(base, [{ op: "rotate", id: "p" }]).status).toBe("unchanged");
    expect(tx(base, [{ op: "rotate", id: "l", turns: 4 }]).status).toBe("unchanged");
  });

  it("refuses a thing it can't find, a part turn, a turn that isn't a step, and the edge", () => {
    const base = yard(long("edge", 0, 0), { ...thing("odd", 4, 3), rot: 45 });
    const cases: [Op, string][] = [
      [{ op: "rotate", id: "nobody" }, "no such thing"],
      [{ op: "rotate", id: "edge", turns: 0.5 }, "not a whole turn"],
      [{ op: "rotate", id: "odd" }, "its turn is not a step"],
      [{ op: "rotate", id: "edge" }, "off the grid"],
    ];
    for (const [op, reason] of cases) expect(refused(base, op), JSON.stringify(op)).toBe(reason);
  });
});

describe("remove", () => {
  it("takes a thing off the map, from whichever layer holds it", () => {
    const base = tx(yard(thing("a", 0, 0)), [
      { op: "place", type: "post", x: 1, y: 1, id: "p" },
    ]).doc;
    const r = tx(base, [
      { op: "remove", id: "a" },
      { op: "remove", id: "p" },
    ]);
    expect([things(r.doc), posts(r.doc)]).toEqual([{}, {}]);
    expect(r.patch.changes.map((c) => c.kind === "entity" && !c.after)).toEqual([true, true]);
  });

  it("refuses a thing it can't find", () => {
    expect(refused(yard(), { op: "remove", id: "a" })).toBe("no such thing");
  });

  it("takes what stands on a thing with it, one step, and alone what stands on another", () => {
    const base = cupsOn(
      yard(thing("a", 0, 0), thing("b", 2, 0)),
      ["c1", "a"],
      ["c2", "a"],
      ["c3", "b"],
    );
    const r = tx(base, [{ op: "remove", id: "a" }]);
    expect(Object.keys(things(r.doc))).toEqual(["b"]);
    expect(Object.keys(cups(r.doc))).toEqual(["c3"]);
    expect(r.patch.changes).toHaveLength(3);
    // A cup alone; then a thing whose cup was taken off first, in one transaction.
    expect(Object.keys(cups(tx(base, [{ op: "remove", id: "c3" }]).doc))).toEqual(["c1", "c2"]);
    const both = tx(base, [
      { op: "remove", id: "c3" },
      { op: "remove", id: "b" },
    ]);
    expect([Object.keys(things(both.doc)), Object.keys(cups(both.doc))]).toEqual([
      ["a"],
      ["c1", "c2"],
    ]);
    // Undo gives back the thing and its cups.
    const editor = createEditor({ game, ops: objectOps, doc: base });
    editor.transact([{ op: "remove", id: "a" }], "delete 1 item");
    editor.undo();
    expect(deepEqual(editor.doc(), base)).toBe(true);
  });
});

describe("strict and lenient", () => {
  it("a strict place, move or turn that crowds a cell is rejected, and the map is unchanged", () => {
    const base = yard(thing("a", 0, 0), { ...thing("t", 2, 2), type: "table" });
    const crowding: Op[] = [
      { op: "place", type: "bench", x: 0, y: 0 },
      { op: "place", type: "table", x: 1, y: 2 },
      { op: "move", id: "a", dx: 3, dy: 2 },
      { op: "rotate", id: "t", turns: 1 },
    ];
    const blocker = { ...thing("b", 2, 3) };
    for (const op of crowding) {
      const start = op.op === "rotate" ? yard(...Object.values(things(base)), blocker) : base;
      const r = tx(start, [op]);
      expect(r.status, JSON.stringify(op)).toBe("rejected");
      expect(r.doc).toBe(start);
      expect(r.added.map((v) => v.ruleId)).toContain("R2");
    }
  });

  it("a lenient one is kept, with its problem", () => {
    const r = tx(yard(thing("a", 0, 0)), [{ op: "place", type: "bench", x: 0, y: 0 }], "lenient");
    expect(r.status).toBe("committed");
    expect(r.added.map((v) => v.ruleId)).toEqual(["R2"]);
  });
});

/** Any of the four ops, with input that may or may not fit the map. */
const anyOp: fc.Arbitrary<Op> = (() => {
  const id = fc.constantFrom("a", "t", "l", "p", "bench-1");
  const n = fc.integer({ min: -2, max: 6 });
  return fc.oneof(
    fc.record({
      op: fc.constant("place"),
      type: fc.constantFrom("bench", "table", "long", "post", "sign"),
      x: n,
      y: n,
      turn: n,
    }),
    fc.record({
      op: fc.constant("move"),
      id,
      dx: n,
      dy: n,
      grid: fc.constantFrom("cell", "block"),
    }),
    fc.record({ op: fc.constant("rotate"), id, turns: n }),
    fc.record({ op: fc.constant("remove"), id }),
  );
})();

describe("one undo step each", () => {
  const start = () =>
    yard(
      thing("a", 0, 0),
      { ...thing("t", 3, 1), type: "table" },
      {
        ...thing("l", 0, 3),
        type: "long",
        rot: 0,
      },
    );

  it("place, move, rotate and remove are one step each, and undo gives back the map", () => {
    const editor = createEditor({ game, ops: objectOps, doc: start() });
    const before = editor.doc();
    const ops: Op[] = [
      { op: "place", type: "bench", x: 5, y: 3, id: "new" },
      { op: "move", id: "a", dx: 0, dy: 1 },
      { op: "rotate", id: "t" },
      { op: "remove", id: "l" },
    ];
    ops.forEach((op, i) => expect(editor.transact([op], `step ${i}`).ok).toBe(true));
    expect(editor.history().labels().undo).toEqual(["step 0", "step 1", "step 2", "step 3"]);
    while (editor.undo());
    expect(deepEqual(editor.doc(), before)).toBe(true);
  });

  it("any of the four, then undo, gives back the starting map (property)", () => {
    fc.assert(
      fc.property(anyOp, fc.constantFrom<TxMode>("strict", "lenient"), (op, mode) => {
        const editor = createEditor({ game, ops: objectOps, doc: start() });
        const before = editor.doc();
        const result = editor.transact([op], "one", mode);
        if (result.ok && result.value.status === "committed") editor.undo();
        expect(deepEqual(editor.doc(), before)).toBe(true);
        expect(editor.history().canUndo()).toBe(false);
      }),
    );
  });
});
