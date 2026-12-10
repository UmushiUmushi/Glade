// The shared corner op on the island, with its own rules: setCorner rounds, clips or squares one
// outer corner of a path, as one undo step; a corner rule P3 refuses (a lone tile, an inner
// corner, no path there) is rejected with P3 named and the map stays; input it can't use is
// GLD-CHECK-001. On a new island and on the real-size island (460 items, 600 plants, its paths).

import { deepEqual, validate, type Doc } from "@glade/core";
import {
  createEditor,
  createEditorHost,
  freezeDoc,
  objectOps,
  pathOps,
  runTransaction,
  type CellCorner,
  type EditorReply,
  type Op,
  type PathCell,
  type TxResult,
} from "@glade/edit";
import { cornerAt, cornerCells, pathAt, setCornerAt, setPathAt } from "@glade/petit-planet-profile";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bound, games, type Shown } from "../src/games";

const pp = games["petit-planet"];
const large = pp.maps.planet.large!;
/** The island with the made-up catalog of the real-size island: three paths, items and plants. */
const island: Shown = bound(pp.game.maps.planet, { ...pp.maps.planet, items: large.items });
/** The real-size island. Loaded once. */
const ISLAND = freezeDoc(large.map());

const COBBLE = "island-cobble";
const DIRT = "island-dirt";

const ops = { ...objectOps, ...pathOps };

/** A new island, changed by `setup` first (paths and corners put straight in). */
function newIsland(setup: (doc: Doc) => void = () => {}): Doc {
  const doc = island.newDoc("test");
  setup(doc);
  return freezeDoc(doc);
}

function tx(base: Doc, list: Op[]): TxResult {
  const result = runTransaction(base, list, { game: island, ops });
  if (!result.ok) throw new Error(`${result.error.code} ${JSON.stringify(result.error.detail)}`);
  return result.value;
}

/** The reason an op was refused (GLD-CHECK-001), or null when it ran. */
function refused(base: Doc, op: Op, on: Shown = island): string | null {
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

/** Every path corner shape on the map: "x,y shape". */
const shapes = (doc: Doc) => cornerCells(doc, "pathCorners").map((c) => `${c.x},${c.y} ${c.shape}`);

/** Rule P3's problems anywhere on the map (only P3 runs: the others take far longer). */
const p3 = (doc: Doc) =>
  validate(doc, island, { rules: island.rules.filter((r) => r.id === "P3") });

/** A strict corner edit the rules refuse: the map stays; the rules that refused it. */
function rejected(base: Doc, op: Op): string[] {
  const r = tx(base, [op]);
  expect(r.status).toBe("rejected");
  expect(r.doc).toBe(base);
  return [...new Set(r.added.map((v) => v.ruleId))];
}

// A cobble path 2 tiles long, (40, 40) and (41, 40). Its outer corners are path vertices (40, 40)
// and (40, 41) at the west end, (42, 40) and (42, 41) at the east end: vertex (x, y) is where
// tiles x - 1..x and y - 1..y meet.
const lane = (more: (d: Doc) => void = () => {}) =>
  newIsland((d) => {
    setPathAt(d, 40, 40, COBBLE);
    setPathAt(d, 41, 40, COBBLE);
    more(d);
  });

describe("on the island", () => {
  it("rounding an outer corner of a path 2 tiles long changes that corner only", () => {
    const base = lane();
    const r = tx(base, [corner([40, 40], "nw", "round")]);
    expect(r).toMatchObject({ status: "committed", added: [] });
    expect(shapes(r.doc)).toEqual(["40,40 round"]);
    expect(r.patch.changes).toEqual([
      { kind: "cell", layer: "pathCorners", x: 40, y: 40, before: null, after: "round" },
    ]);
    expect(p3(r.doc)).toEqual([]);
  });

  it("clipping works the same way", () => {
    const r = tx(lane(), [corner([41, 40], "se", "cut")]);
    expect(r).toMatchObject({ status: "committed", added: [] });
    expect(shapes(r.doc)).toEqual(["42,41 cut"]);
    expect(r.patch.changes).toEqual([
      { kind: "cell", layer: "pathCorners", x: 42, y: 41, before: null, after: "cut" },
    ]);
    // Both ends at once: one corner on each tile.
    const both = tx(lane(), [corner([40, 40], "sw", "round"), corner([41, 40], "ne", "cut")]);
    expect(both.status).toBe("committed");
    expect(shapes(both.doc)).toEqual(["42,40 cut", "40,41 round"]);
  });

  it("setting the corner square takes the shape off", () => {
    const base = lane((d) => setCornerAt(d, "pathCorners", 40, 40, "round"));
    const r = tx(base, [corner([40, 40], "nw", null)]);
    expect(r.status).toBe("committed");
    expect(cornerAt(r.doc, "pathCorners", 40, 40)).toBeUndefined();
    expect(r.patch.changes).toEqual([
      { kind: "cell", layer: "pathCorners", x: 40, y: 40, before: "round", after: null },
    ]);
  });

  it("each edit is one undo step, and undo gives the map back exactly", () => {
    const base = lane();
    const editor = createEditor({ game: island, ops, doc: base });
    editor.transact([corner([40, 40], "nw", "round")], "Cut");
    editor.transact([corner([40, 40], "nw", "cut")], "Cut");
    editor.transact([corner([40, 40], "nw", null)], "Cut");
    expect(shapes(editor.doc())).toEqual([]);
    expect(editor.undo()?.label).toBe("Cut");
    expect(shapes(editor.doc())).toEqual(["40,40 cut"]);
    editor.undo();
    expect(shapes(editor.doc())).toEqual(["40,40 round"]);
    editor.undo();
    expect(editor.doc()).toEqual(base);
    expect(editor.undo()).toBeUndefined();
  });

  describe("a corner rule P3 refuses is rejected with P3 named, and the map is unchanged", () => {
    it("a single tile", () => {
      const base = newIsland((d) => setPathAt(d, 50, 50, DIRT));
      for (const at of ["nw", "ne", "sw", "se"] as const)
        expect(rejected(base, corner([50, 50], at, "round"))).toEqual(["P3"]);
    });

    it("an inner corner", () => {
      // An L: (40, 40), (41, 40) and (40, 41). Vertex (41, 41) is its inside.
      const base = lane((d) => setPathAt(d, 40, 41, COBBLE));
      expect(rejected(base, corner([40, 40], "se", "cut"))).toEqual(["P3"]);
      expect(rejected(base, corner([41, 41], "nw", "round"))).toEqual(["P3"]);
    });

    it("no path there", () => {
      expect(rejected(lane(), corner([60, 60], "nw", "round"))).toEqual(["P3"]);
      expect(rejected(newIsland(), corner([40, 40], "se", "cut"))).toEqual(["P3"]);
    });

    it("a second shaped corner on a tile", () => {
      const base = lane((d) => setCornerAt(d, "pathCorners", 40, 40, "round"));
      expect(rejected(base, corner([40, 40], "sw", "cut"))).toEqual(["P3"]);
    });

    it("between two path types", () => {
      const base = lane((d) => setPathAt(d, 39, 39, DIRT));
      expect(rejected(base, corner([40, 40], "nw", "round"))).toEqual(["P3"]);
    });
  });

  it("input it can't use answers GLD-CHECK-001", () => {
    const base = lane();
    const [w, h] = island.space.grids.major.size;
    expect(refused(base, corner([w, 0], "nw", "round"))).toBe("off the grid");
    expect(refused(base, corner([0, -1], "se", "round"))).toBe("off the grid");
    expect(refused(base, corner([40, 40], "nw", "wavy"))).toBe("not a corner shape here");
    expect(refused(base, corner([40, 40], "nw", "square"))).toBe("not a corner shape here");
    expect(refused(base, corner([40, 40], "up" as CellCorner, "round"))).toBe("not a corner");
    // The island's last tile has its far corner on the corner grid.
    expect(refused(base, corner([w - 1, h - 1], "se", null))).toBeNull();
    // A map without path corners.
    const paths = island.paths!;
    const flat = { ...island, paths: { ...paths, corners: undefined } } as Shown;
    expect(refused(base, corner([40, 40], "nw", "round"), flat)).toBe(
      "no path corners on this map",
    );
  });

  it("any corner edits, then undo, give back the map exactly, and leave no shape P3 refuses", () => {
    const tile = fc.tuple(fc.integer({ min: 38, max: 45 }), fc.integer({ min: 38, max: 43 }));
    const edit: fc.Arbitrary<Op> = fc.record({
      op: fc.constant("setCorner"),
      cell: tile,
      corner: fc.constantFrom<CellCorner>("nw", "ne", "sw", "se"),
      shape: fc.constantFrom("cut", "round", null),
    });
    // Paths in the window, of two types, put straight in; no shapes yet.
    const start = fc
      .array(fc.constantFrom(null, null, COBBLE, COBBLE, DIRT), { minLength: 48, maxLength: 48 })
      .map((cells) =>
        newIsland((d) => cells.forEach((t, i) => setPathAt(d, 38 + (i % 8), 38 + (i >> 3), t))),
      );
    let kept = 0;
    fc.assert(
      fc.property(start, fc.array(edit, { minLength: 1, maxLength: 10 }), (base, list) => {
        const editor = createEditor({ game: island, ops, doc: base });
        list.forEach((op, i) => {
          const r = editor.transact([op], `Cut ${i}`);
          expect(r.ok).toBe(true);
          if (r.ok && r.value.status === "committed") kept++;
          expect(p3(editor.doc())).toEqual([]);
        });
        while (editor.undo());
        expect(deepEqual(editor.doc(), base)).toBe(true);
      }),
      { numRuns: 40 },
    );
    expect(kept).toBeGreaterThan(10);
  });
});

describe("on the real-size island", () => {
  /** Where a 2-tile path lies alone: two flat, dry, free tiles with no path within two tiles. */
  function freeSpot(): [number, number] {
    for (let y = 30; y < 130; y++) {
      for (let x = 30; x < 130; x++) {
        const ring = [-2, -1, 0, 1, 2, 3].flatMap((dx) =>
          [-2, -1, 0, 1, 2].map((dy) => [x + dx, y + dy]),
        );
        if (ring.some(([cx, cy]) => pathAt(ISLAND, cx, cy) !== undefined)) continue;
        const r = tx(ISLAND, [
          {
            op: "setPath",
            cells: [
              [x, y],
              [x + 1, y],
            ],
            type: COBBLE,
          },
        ]);
        if (r.status === "committed" && !r.leftOut.length) return [x, y];
      }
    }
    throw new Error("no free spot");
  }
  const [x, y] = freeSpot();
  /** The real-size island with a 2-tile cobble path at (x, y) and (x + 1, y). */
  const WITH_LANE = tx(ISLAND, [
    {
      op: "setPath",
      cells: [
        [x, y],
        [x + 1, y],
      ],
      type: COBBLE,
    },
  ]).doc;

  it("starts with no problem from P3", () => {
    expect(p3(WITH_LANE)).toEqual([]);
  });

  it("rounding or clipping an outer corner of a 2-tile path changes that corner only", () => {
    const round = tx(WITH_LANE, [corner([x, y], "nw", "round")]);
    expect(round).toMatchObject({ status: "committed", added: [] });
    expect(round.patch.changes).toEqual([
      { kind: "cell", layer: "pathCorners", x, y, before: null, after: "round" },
    ]);
    const clip = tx(WITH_LANE, [corner([x + 1, y], "se", "cut")]);
    expect(clip).toMatchObject({ status: "committed", added: [] });
    expect(clip.patch.changes).toEqual([
      { kind: "cell", layer: "pathCorners", x: x + 2, y: y + 1, before: null, after: "cut" },
    ]);
    // Square again takes it off, back to the map it was.
    const square = tx(clip.doc, [corner([x + 1, y], "se", null)]);
    expect(square.status).toBe("committed");
    expect(deepEqual(square.doc, WITH_LANE)).toBe(true);
  });

  it("refuses a single tile, an inner corner and no path, with P3 named, and keeps the map", () => {
    const lone = tx(ISLAND, [{ op: "setPath", cells: [[x, y]], type: COBBLE }]).doc;
    expect(rejected(lone, corner([x, y], "ne", "round"))).toEqual(["P3"]);
    const ell = tx(WITH_LANE, [{ op: "setPath", cells: [[x, y + 1]], type: COBBLE }]).doc;
    expect(rejected(ell, corner([x, y], "se", "cut"))).toEqual(["P3"]);
    expect(rejected(WITH_LANE, corner([x + 1, y + 1], "se", "round"))).toEqual(["P3"]);
  });

  it("answers input it can't use with GLD-CHECK-001", () => {
    expect(refused(ISLAND, corner([x, y], "nw", "wavy"))).toBe("not a corner shape here");
    expect(refused(ISLAND, corner([-1, y], "nw", "round"))).toBe("off the grid");
  });

  it("corner edits, then undo, give it back exactly", () => {
    const editor = createEditor({ game: island, ops, doc: WITH_LANE });
    editor.transact([corner([x, y], "nw", "round")], "Cut");
    editor.transact([corner([x + 1, y], "se", "cut")], "Cut");
    // A second shaped corner on the west tile: rejected, and no step.
    const second = editor.transact([corner([x, y], "sw", "cut")], "Cut");
    expect(second.ok && second.value.status).toBe("rejected");
    expect(cornerAt(editor.doc(), "pathCorners", x, y)).toBe("round");
    expect(cornerAt(editor.doc(), "pathCorners", x + 2, y + 1)).toBe("cut");
    expect(cornerAt(editor.doc(), "pathCorners", x, y + 1)).toBeUndefined();
    expect(p3(editor.doc())).toEqual([]);
    while (editor.undo());
    expect(deepEqual(editor.doc(), WITH_LANE)).toBe(true);
  });
});

describe("the island's editor worker", () => {
  it("answers a corner edit with its patch, and one P3 refuses with the problem it would add", () => {
    const sent: EditorReply[] = [];
    const host = createEditorHost({
      find: (game, map) =>
        game === "petit-planet" && map === "planet" ? { map: island, ops } : undefined,
      post: (reply) => sent.push(reply),
      defer: (run) => run(),
    });
    const source = { kind: "new", game: "petit-planet", map: "planet", name: "Island" } as const;
    host.receive({ id: 1, type: "load", source, catalog: island.catalog });
    const tiles: PathCell[] = [
      [40, 40],
      [41, 40],
    ];
    const paint = { op: "setPath", cells: tiles, type: COBBLE };
    host.receive({ id: 2, type: "transact", ops: [paint], label: "Brush" });
    host.receive({ id: 3, type: "transact", ops: [corner([40, 40], "nw", "round")], label: "Cut" });
    expect(sent[2].result.ok && sent[2].result.value).toMatchObject({
      status: "committed",
      patch: { changes: [{ layer: "pathCorners", x: 40, y: 40, before: null, after: "round" }] },
    });
    host.receive({ id: 4, type: "transact", ops: [corner([60, 60], "nw", "cut")], label: "Cut" });
    expect(sent[3].result.ok && sent[3].result.value).toMatchObject({
      status: "rejected",
      added: [{ ruleId: "P3" }],
    });
  });
});
