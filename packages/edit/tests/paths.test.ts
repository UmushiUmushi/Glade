// The shared path ops on a made-up map: setPath paints one type on a list of cells, over any older
// path, and clearPath erases a list of cells. Each reads the path layer and its corners from the
// map (`paths`). A stroke is one transaction and one undo step; cells where the change would break
// a rule are left out and named with the rule; and no corner shape is left that the map refuses.

import { deepEqual, validate, type Doc, type Violation } from "@glade/core";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createEditor } from "../src/editor";
import { freezeDoc } from "../src/freeze";
import { pathOps, type PathCell } from "../src/paths";
import { runTransaction, type Op, type TxMode } from "../src/transaction";
import { game } from "./toy";
import { bendsOf, groundOf, H, lanesGame, lanesOf, newField, seedsOf, W } from "./lanes";

const ops = pathOps;

function tx(base: Doc, list: Op[], mode: TxMode = "strict") {
  const result = runTransaction(base, list, { game: lanesGame, ops, mode });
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

const paint = (cells: PathCell[], type = "stone"): Op => ({ op: "setPath", cells, type });
const erase = (cells: PathCell[]): Op => ({ op: "clearPath", cells });

/** Each cell left out, with its rule: "Q1 1,0". */
const named = (leftOut: Violation[]) =>
  leftOut.flatMap((v) => v.cells.map((c) => `${v.ruleId} ${c.x},${c.y}`));

/** The path layer as rows of letters: "." none, else the first letter of the type. */
const rows = (doc: Doc) => lanesOf(doc).map((r) => r.map((t) => (t ? t[0] : ".")).join(""));

describe("setPath and clearPath", () => {
  it("paint one type on every cell of the list, over any older path", () => {
    const base = freezeDoc(newField({ lanes: { "1,1": "moss", "2,1": "stone" } }));
    const r = tx(base, [
      paint([
        [0, 1],
        [1, 1],
        [2, 1],
        [3, 1],
        [3, 2],
      ]),
    ]);
    expect(r.status).toBe("committed");
    expect(rows(r.doc)).toEqual([".....", "ssss.", "...s.", "....."]);
    expect(r.leftOut).toEqual([]);
    // Only the cells that changed are in the patch: (2, 1) was stone already.
    expect(r.patch.changes.map((c) => c.kind === "cell" && [c.x, c.y])).toEqual([
      [0, 1],
      [1, 1],
      [3, 1],
      [3, 2],
    ]);
  });

  it("erase every cell of the list, with or without a path", () => {
    const base = freezeDoc(newField({ lanes: { "1,1": "moss", "2,1": "stone", "3,1": "stone" } }));
    const r = tx(base, [
      erase([
        [1, 1],
        [2, 1],
        [0, 0],
      ]),
    ]);
    expect(r.status).toBe("committed");
    expect(rows(r.doc)).toEqual([".....", "...s.", ".....", "....."]);
  });

  it("change nothing when every cell is as asked already: no undo step", () => {
    const base = freezeDoc(newField({ lanes: { "1,1": "moss" } }));
    const editor = createEditor({ game: lanesGame, ops, doc: base });
    expect(editor.transact([paint([[1, 1]], "moss")], "Brush")).toMatchObject({
      ok: true,
      value: { status: "unchanged", leftOut: [] },
    });
    expect(editor.transact([erase([[3, 3]])], "Eraser")).toMatchObject({
      value: { status: "unchanged" },
    });
    expect(editor.history().canUndo()).toBe(false);
    expect(editor.doc()).toBe(base);
  });

  it("are one undo step each, and undo gives the map back exactly", () => {
    const base = freezeDoc(newField({ lanes: { "1,1": "moss" }, bends: { "1,1": "round" } }));
    const editor = createEditor({ game: lanesGame, ops, doc: base });
    editor.transact(
      [
        paint([
          [1, 1],
          [2, 1],
          [3, 1],
        ]),
      ],
      "Brush",
    );
    editor.transact([erase([[1, 1]])], "Eraser");
    expect(rows(editor.doc())[1]).toBe("..ss.");
    expect(editor.undo()?.label).toBe("Eraser");
    expect(rows(editor.doc())[1]).toBe(".sss.");
    expect(editor.undo()?.label).toBe("Brush");
    expect(editor.doc()).toEqual(base);
    expect(editor.undo()).toBeUndefined();
  });
});

describe("cells where a change would break a rule", () => {
  it("are left out and named with their rule; the rest are painted", () => {
    // Rock at (1, 0) and (2, 0); a seed at (3, 0).
    const base = freezeDoc(
      newField({ ground: [".rr..", ".....", ".....", "....."], seeds: [[3, 0]] }),
    );
    const r = tx(base, [
      paint([
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
        [4, 0],
      ]),
    ]);
    expect(r.status).toBe("committed");
    expect(rows(r.doc)[0]).toBe("s...s");
    expect(named(r.leftOut)).toEqual(["Q1 1,0", "Q1 2,0", "Q2 3,0"]);
    // Each is the problem the rule would have found there, with its message and the things in it.
    expect(r.leftOut[2]).toEqual({
      ruleId: "Q2",
      message: "seed s1 on a hard path",
      cells: [{ grid: "cell", x: 3, y: 0 }],
      objectIds: ["s1"],
    });
    expect(r.added).toEqual([]);
    // A soft path may lie under the seed.
    const soft = tx(r.doc, [paint([[3, 0]], "moss")]);
    expect(soft).toMatchObject({ status: "committed", leftOut: [] });
    expect(rows(soft.doc)[0]).toBe("s..ms");
  });

  it("are left out also when all of them are: nothing changes, and the answer says why", () => {
    const base = freezeDoc(newField({ ground: ["rr...", ".....", ".....", "....."] }));
    const r = tx(base, [
      paint([
        [0, 0],
        [1, 0],
      ]),
    ]);
    expect(r).toMatchObject({ status: "unchanged", doc: base });
    expect(named(r.leftOut)).toEqual(["Q1 0,0", "Q1 1,0"]);
  });

  it("are not those with a problem they had already: a path on rock may be repainted", () => {
    const base = freezeDoc(
      newField({ ground: ["r....", ".....", ".....", "....."], lanes: { "0,0": "stone" } }),
    );
    const r = tx(base, [paint([[0, 0]], "moss")]);
    expect(r).toMatchObject({ status: "committed", leftOut: [] });
    expect(rows(r.doc)[0]).toBe("m....");
  });

  it("is a refusal of the whole map type's rules: with a rule off, the cell is painted", () => {
    const free = { ...lanesGame, rules: lanesGame.rules.filter((r) => r.id !== "Q1") };
    const base = freezeDoc(newField({ ground: ["r....", ".....", ".....", "....."] }));
    const result = runTransaction(base, [paint([[0, 0]])], { game: free, ops });
    expect(result.ok && result.value).toMatchObject({ status: "committed", leftOut: [] });
  });
});

describe("corner shapes", () => {
  // A stone path along row 1, (1, 1) to (3, 1): its west end has a round corner at (1, 1), the
  // corner where cells (0..1, 0..1) meet, and its east end a cut one at (4, 2).
  const lane = () =>
    freezeDoc(
      newField({
        lanes: { "1,1": "stone", "2,1": "stone", "3,1": "stone" },
        bends: { "1,1": "round", "4,2": "cut" },
      }),
    );

  it("one the map no longer allows goes square when a neighbour is painted", () => {
    // A path north of the west end: its corner is now beside two paths.
    const r = tx(lane(), [paint([[1, 0]])]);
    expect(r.status).toBe("committed");
    expect(bendsOf(r.doc)[1][1]).toBeNull();
    expect(bendsOf(r.doc)[2][4]).toBe("cut");
  });

  it("one with no path left around it goes square when its cell is erased", () => {
    const r = tx(lane(), [erase([[1, 1]])]);
    expect(bendsOf(r.doc)[1][1]).toBeNull();
    expect(bendsOf(r.doc)[2][4]).toBe("cut");
  });

  it("one the map still allows stays, when its cell is repainted", () => {
    const r = tx(lane(), [
      paint(
        [
          [1, 1],
          [2, 1],
          [3, 1],
        ],
        "moss",
      ),
    ]);
    expect(rows(r.doc)[1]).toBe(".mmm.");
    expect(bendsOf(r.doc)[1][1]).toBe("round");
    expect(bendsOf(r.doc)[2][4]).toBe("cut");
  });

  it("stay as they were beside a cell that is left out", () => {
    // Rock north of the west end: the paint there is left out, so the round corner stays.
    const base = freezeDoc(
      newField({
        ground: [".r...", ".....", ".....", "....."],
        lanes: { "1,1": "stone", "2,1": "stone", "3,1": "stone" },
        bends: { "1,1": "round" },
      }),
    );
    const r = tx(base, [paint([[1, 0]])]);
    expect(r).toMatchObject({ status: "unchanged", doc: base });
    expect(r.leftOut.map((v) => v.ruleId)).toEqual(["Q1"]);
  });
});

describe("input an op can't use", () => {
  const base = freezeDoc(newField());

  it("is refused: the transaction stops, and nothing is kept", () => {
    expect(refused(base, { op: "setPath", cells: [[0, 0]] })).toBe("no type");
    expect(refused(base, paint([[0, 0]], "seed"))).toBe("not a path here");
    expect(refused(base, paint([[0, 0]], "not-in-the-catalog"))).toBe("not a path here");
    expect(refused(base, { op: "clearPath" })).toBe("no cells");
    expect(refused(base, { op: "clearPath", cells: [[0, 0, 0]] })).toBe("a cell is not [x, y]");
    expect(refused(base, erase([[0.5, 0]]))).toBe("not a whole cell");
    expect(refused(base, erase([[W, 0]]))).toBe("off the grid");
    expect(refused(base, paint([[0, -1]]))).toBe("off the grid");
    expect(refused(base, paint([[0, 0]]))).toBeNull();
  });

  it("is refused on a map without paths", () => {
    expect(refused(base, erase([[0, 0]]), { ...lanesGame, paths: undefined })).toBe(
      "no paths on this map",
    );
    // The yard of the other tests has no paths.
    const yard = runTransaction(game.newDoc("y"), [erase([[0, 0]])], { game, ops });
    expect(!yard.ok && yard.error.detail).toMatchObject({ reason: "no paths on this map" });
  });
});

describe("properties", () => {
  const cell = fc.tuple(fc.integer({ min: 0, max: W - 1 }), fc.integer({ min: 0, max: H - 1 }));
  const cells = fc.array(cell, { minLength: 1, maxLength: 8 });
  const stroke: fc.Arbitrary<Op> = fc.oneof(
    fc.record({ op: fc.constant("setPath"), cells, type: fc.constantFrom("stone", "moss") }),
    fc.record({ op: fc.constant("clearPath"), cells }),
  );
  /** A corner shape put straight on a corner (the toy's own op, as Cut will be). */
  const bend: fc.Arbitrary<Op> = fc.record({
    op: fc.constant("bend"),
    x: fc.integer({ min: 0, max: W }),
    y: fc.integer({ min: 0, max: H }),
    shape: fc.constantFrom("cut", "round"),
  });
  const withBends = {
    ...ops,
    bend: (doc: Doc, op: Op) =>
      void (bendsOf(doc)[op.y as number][op.x as number] = op.shape as string),
  };
  const ground = fc.array(fc.constantFrom("g", "g", "g", "r"), {
    minLength: W * H,
    maxLength: W * H,
  });
  /** A field without problems: rock here and there, seeds on bare cells. */
  const start = fc.tuple(ground, fc.array(cell, { maxLength: 3 })).map(([letters, seeds]) =>
    freezeDoc(
      newField({
        ground: [0, 1, 2, 3].map((y) => letters.slice(y * W, (y + 1) * W).join("")),
        seeds,
      }),
    ),
  );

  it("any strokes, then undo them all, give back the map exactly", () => {
    fc.assert(
      fc.property(
        start,
        fc.array(fc.oneof(stroke, bend), { minLength: 1, maxLength: 10 }),
        (doc, list) => {
          const editor = createEditor({ game: lanesGame, ops: withBends, doc });
          list.forEach((op, i) => editor.transact([op], `step ${i}`));
          while (editor.undo());
          expect(deepEqual(editor.doc(), doc)).toBe(true);
        },
      ),
    );
  });

  it("a stroke changes every cell but those a rule keeps, squares corners and leaves no problem", () => {
    fc.assert(
      fc.property(
        start,
        fc.array(fc.oneof(stroke, bend), { minLength: 1, maxLength: 10 }),
        (doc, list) => {
          const editor = createEditor({ game: lanesGame, ops: withBends, doc });
          for (const op of list) {
            // A shape goes on only where the map allows it (strict); a stroke is kept whatever it
            // does (lenient), so a problem it made would show.
            const r = editor.transact([op], op.op, op.op === "bend" ? "strict" : "lenient");
            expect(r.ok).toBe(true);
            const after = editor.doc();
            expect(validate(after, lanesGame)).toEqual([]);
            if (op.op === "bend") continue;
            // Only rock (Q1) and a seed under a hard path (Q2) keep a cell from changing: never a
            // corner shape, which goes square instead.
            const seeds = Object.values(seedsOf(after));
            for (const [x, y] of op.cells as PathCell[]) {
              const value = op.op === "setPath" ? (op.type as string) : null;
              const kept =
                value !== null &&
                (groundOf(after)[y][x] === "r" ||
                  (value === "stone" && seeds.some((s) => s.x === x && s.y === y)));
              if (!kept) expect(lanesOf(after)[y][x]).toBe(value);
            }
          }
        },
      ),
    );
  });
});
