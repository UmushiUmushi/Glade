// The shared path ops on the island, with its own rules: a paint sets one path type on a list of
// tiles over any older path, an erase clears a list of tiles, each stroke is one undo step that
// undo takes back exactly, tiles that rules P1, P2 and L4 refuse are left out and named with the
// rule, and no cut or rounded corner is left that rule P3 refuses. The speed test (GLADE_PERF=1)
// times strokes on the real-size island against moving one item.

import { deepEqual, entityLayer, validate, type Doc, type Violation } from "@glade/core";
import {
  createEditor,
  createEditorHost,
  freezeDoc,
  objectOps,
  pathOps,
  runTransaction,
  type EditorReply,
  type Op,
  type PathCell,
  type TxMode,
  type TxResult,
} from "@glade/edit";
import {
  cornerAt,
  pathAt,
  plantsOf,
  putPlant,
  setCornerAt,
  setPathAt,
  setTerrain,
  terrainAt,
} from "@glade/petit-planet-profile";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bound, games, type Shown } from "../src/games";

const pp = games["petit-planet"];
const large = pp.maps.planet.large!;
/** The island with the made-up catalog of the real-size island: three paths, items and plants. */
const island: Shown = bound(pp.game.maps.planet, { ...pp.maps.planet, items: large.items });
/** The real-size island: 460 items, 600 plants and its paths. Loaded once. */
const ISLAND = freezeDoc(large.map());

const COBBLE = "island-cobble"; // takes no plants
const DIRT = "island-dirt"; // takes no plants
const GARDEN = "island-garden"; // plants allowed
const TREE = "island-oak";

const ops = { ...objectOps, ...pathOps };

/** A new island, changed by `setup` first (terrain, paths, corners, plants put straight in). */
function newIsland(setup: (doc: Doc) => void = () => {}): Doc {
  const doc = island.newDoc("test");
  setup(doc);
  return freezeDoc(doc);
}

function tx(base: Doc, list: Op[], mode: TxMode = "strict"): TxResult {
  const result = runTransaction(base, list, { game: island, ops, mode });
  if (!result.ok) throw new Error(`${result.error.code} ${JSON.stringify(result.error.detail)}`);
  return result.value;
}

const paint = (cells: PathCell[], type = COBBLE): Op => ({ op: "setPath", cells, type });
const erase = (cells: PathCell[]): Op => ({ op: "clearPath", cells });

/** Tiles in a row: x0..x1 at y. */
const row = (x0: number, x1: number, y: number): PathCell[] =>
  Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y] as const);

/** A box of tiles. */
const box = (x0: number, y0: number, w: number, h: number): PathCell[] =>
  Array.from({ length: h }, (_, j) => row(x0, x0 + w - 1, y0 + j)).flat();

/** Each tile left out, with its rule: "P1 14,40". */
const named = (leftOut: Violation[]) =>
  leftOut.flatMap((v) => v.cells.map((c) => `${v.ruleId} ${c.x},${c.y}`));

/** The paths along a row, as letters: "." none, else the type's first letter after "island-". */
const along = (doc: Doc, x0: number, x1: number, y: number) =>
  row(x0, x1, y)
    .map(([x, yy]) => pathAt(doc, x, yy)?.replace("island-", "")[0] ?? ".")
    .join("");

/** Rule P3's problems anywhere on the map. */
const p3 = (doc: Doc) =>
  validate(doc, island, { rules: island.rules.filter((r) => r.id === "P3") });

describe("a paint and an erase", () => {
  it("a paint sets one type on every tile of its list, over any older path", () => {
    const base = newIsland((d) => {
      setPathAt(d, 41, 40, DIRT);
      setPathAt(d, 42, 40, GARDEN);
    });
    const r = tx(base, [paint(row(40, 45, 40))]);
    expect(r).toMatchObject({ status: "committed", leftOut: [], added: [] });
    expect(along(r.doc, 39, 46, 40)).toBe(".cccccc.");
  });

  it("an erase clears every tile of its list", () => {
    const base = newIsland((d) => row(40, 45, 40).forEach(([x, y]) => setPathAt(d, x, y, DIRT)));
    const r = tx(base, [erase([...row(38, 42, 40), [44, 40]])]);
    expect(r).toMatchObject({ status: "committed", leftOut: [] });
    expect(along(r.doc, 39, 46, 40)).toBe("....d.d.");
  });

  it("each stroke is one undo step, and undo gives the map back exactly", () => {
    const base = newIsland();
    const editor = createEditor({ game: island, ops, doc: base });
    editor.transact([paint(box(40, 40, 5, 3))], "Brush");
    editor.transact([paint(row(41, 43, 41), GARDEN)], "Brush");
    editor.transact([erase(box(42, 40, 2, 3))], "Eraser");
    expect(along(editor.doc(), 40, 44, 41)).toBe("cg..c");
    expect(editor.undo()?.label).toBe("Eraser");
    expect(along(editor.doc(), 40, 44, 41)).toBe("cgggc");
    editor.undo();
    editor.undo();
    expect(editor.doc()).toEqual(base);
    expect(editor.undo()).toBeUndefined();
  });

  it("a stroke that changes nothing is no step", () => {
    const base = newIsland((d) => setPathAt(d, 40, 40, COBBLE));
    const editor = createEditor({ game: island, ops, doc: base });
    expect(editor.transact([paint([[40, 40]])], "Brush")).toMatchObject({
      value: { status: "unchanged" },
    });
    expect(editor.transact([erase([[50, 50]])], "Eraser")).toMatchObject({
      value: { status: "unchanged" },
    });
    expect(editor.history().canUndo()).toBe(false);
  });
});

describe("tiles a rule refuses are left out, named with their rule; the rest are painted", () => {
  it("P1: the beach", () => {
    // The beach is the outer 16 tiles. Tile 16 stands half on the beach and half on the land,
    // which are a level apart: uneven ground (P2).
    const r = tx(newIsland(), [paint(row(13, 19, 40))]);
    expect(r.status).toBe("committed");
    expect(named(r.leftOut)).toEqual(["P1 13,40", "P1 14,40", "P1 15,40", "P2 16,40"]);
    expect(along(r.doc, 13, 19, 40)).toBe("....ccc");
  });

  it("P1: a landmark", () => {
    // The town centre covers tiles 78..97 across.
    const r = tx(newIsland(), [paint(row(75, 79, 80))]);
    expect(named(r.leftOut)).toEqual(["P1 78,80", "P1 79,80"]);
    expect(along(r.doc, 75, 79, 80)).toBe("ccc..");
    expect(r.leftOut[0].message).toMatch(/landmark town-center/);
  });

  it("P2: water", () => {
    // A water block under the corner of tiles 40..41, 40..41 (a tile stands on four blocks).
    const base = newIsland((d) => setTerrain(d, 41, 41, { h: 1, water: true }));
    const r = tx(base, [paint(box(39, 39, 4, 4))]);
    expect(named(r.leftOut).sort()).toEqual(["P2 40,40", "P2 40,41", "P2 41,40", "P2 41,41"]);
    expect(r.leftOut.every((v) => /water/.test(v.message))).toBe(true);
    expect(r.status).toBe("committed");
    expect(along(r.doc, 39, 42, 40)).toBe("c..c");
  });

  it("P2: uneven ground", () => {
    const base = newIsland((d) => setTerrain(d, 51, 40, { h: 2, water: false }));
    const r = tx(base, [paint(row(48, 53, 40))]);
    expect(named(r.leftOut)).toEqual(["P2 50,40", "P2 51,40"]);
    expect(along(r.doc, 48, 53, 40)).toBe("cc..cc");
    expect(terrainAt(r.doc, 51, 40)).toEqual({ h: 2, water: false });
  });

  it("L4: a plant on a path that takes none; a path that takes plants goes under it", () => {
    const base = newIsland((d) => putPlant(d, { id: "oak", type: TREE, X: 42, Y: 40 }));
    const r = tx(base, [paint(row(40, 44, 40))]);
    expect(named(r.leftOut)).toEqual(["L4 42,40"]);
    expect(r.leftOut[0].objectIds).toEqual(["oak"]);
    expect(along(r.doc, 40, 44, 40)).toBe("cc.cc");
    // Repainting the row with a path that takes plants paints the plant's tile too.
    const garden = tx(r.doc, [paint(row(40, 44, 40), GARDEN)]);
    expect(garden).toMatchObject({ status: "committed", leftOut: [] });
    expect(along(garden.doc, 40, 44, 40)).toBe("ggggg");
    // And back to cobble: the plant's tile stays garden.
    const back = tx(garden.doc, [paint(row(40, 44, 40), DIRT)]);
    expect(named(back.leftOut)).toEqual(["L4 42,40"]);
    expect(along(back.doc, 40, 44, 40)).toBe("ddgdd");
    expect(plantsOf(back.doc)).toHaveLength(1);
  });

  it("all of them at once, in one stroke, and nothing when every tile is refused", () => {
    const base = newIsland((d) => {
      setTerrain(d, 21, 41, { h: 1, water: true });
      putPlant(d, { id: "oak", type: TREE, X: 23, Y: 40 });
    });
    const r = tx(base, [paint(row(14, 25, 40))]);
    expect(named(r.leftOut)).toEqual([
      "P1 14,40",
      "P1 15,40",
      "P2 20,40",
      "P2 21,40",
      "P2 16,40",
      "L4 23,40",
    ]);
    expect(along(r.doc, 14, 25, 40)).toBe("...ccc..c.cc");
    const none = tx(base, [paint(row(10, 15, 40))]);
    expect(none).toMatchObject({ status: "unchanged", doc: base });
    expect(named(none.leftOut)).toHaveLength(6);
  });
});

describe("corners: an erased or repainted tile leaves none that rule P3 refuses", () => {
  // A cobble path 4 tiles long, (40..43, 40), with its west end rounded (the corner where tiles
  // 39..40 and 39..40 meet, so vertex 40, 40) and its east end cut (vertex 44, 41).
  const lane = (more: (d: Doc) => void = () => {}) =>
    newIsland((d) => {
      row(40, 43, 40).forEach(([x, y]) => setPathAt(d, x, y, COBBLE));
      setCornerAt(d, "pathCorners", 40, 40, "round");
      setCornerAt(d, "pathCorners", 44, 41, "cut");
      more(d);
    });

  it("the island starts without a problem", () => {
    expect(p3(lane())).toEqual([]);
  });

  it("erasing the rounded tile squares its corner; erasing all but one tile squares the last", () => {
    const one = tx(lane(), [erase([[40, 40]])]);
    expect(cornerAt(one.doc, "pathCorners", 40, 40)).toBeUndefined();
    expect(cornerAt(one.doc, "pathCorners", 44, 41)).toBe("cut");
    expect(p3(one.doc)).toEqual([]);
    // A lone tile can't keep a shaped corner.
    const lone = tx(lane(), [erase(row(41, 43, 40))]);
    expect(cornerAt(lone.doc, "pathCorners", 40, 40)).toBeUndefined();
    expect(cornerAt(lone.doc, "pathCorners", 44, 41)).toBeUndefined();
    expect(p3(lone.doc)).toEqual([]);
  });

  it("a tile of another type beside a shaped corner squares it; one of the same type straightens it", () => {
    // North of the west end: the corner is now between a cobble tile and a dirt tile.
    const other = tx(lane(), [paint([[40, 39]], DIRT)]);
    expect(other.status).toBe("committed");
    expect(cornerAt(other.doc, "pathCorners", 40, 40)).toBeUndefined();
    expect(p3(other.doc)).toEqual([]);
    // The same type west of the west end: no corner there any more, and the shape stays, to come
    // back when the tile goes (as in the game).
    const same = tx(lane(), [paint([[39, 40]])]);
    expect(cornerAt(same.doc, "pathCorners", 40, 40)).toBe("round");
    expect(p3(same.doc)).toEqual([]);
    const gone = tx(same.doc, [erase([[39, 40]])]);
    expect(cornerAt(gone.doc, "pathCorners", 40, 40)).toBe("round");
    expect(p3(gone.doc)).toEqual([]);
  });

  it("repainting the whole path keeps its corners; repainting half of it squares the corner it splits", () => {
    const whole = tx(lane(), [paint(row(40, 43, 40), GARDEN)]);
    expect(cornerAt(whole.doc, "pathCorners", 40, 40)).toBe("round");
    expect(cornerAt(whole.doc, "pathCorners", 44, 41)).toBe("cut");
    // West half garden: the rounded tile is now one of a 2-tile garden path, still an end.
    const half = tx(lane(), [paint(row(40, 41, 40), GARDEN)]);
    expect(cornerAt(half.doc, "pathCorners", 40, 40)).toBe("round");
    expect(p3(half.doc)).toEqual([]);
    // West tile alone garden: it is a lone tile of its type, so its corner goes square.
    const alone = tx(lane(), [paint([[40, 40]], GARDEN)]);
    expect(cornerAt(alone.doc, "pathCorners", 40, 40)).toBeUndefined();
    expect(p3(alone.doc)).toEqual([]);
  });

  it("a corner beside a tile that is left out stays as it was", () => {
    // Water under the tile north of the west end: the paint there is left out.
    const base = lane((d) => setTerrain(d, 40, 39, { h: 1, water: true }));
    const r = tx(base, [paint([[40, 39]], DIRT)]);
    expect(r).toMatchObject({ status: "unchanged", doc: base });
    expect(named(r.leftOut)).toEqual(["P2 40,39"]);
  });

  /** Where the strokes go, and a ring round it. */
  const WINDOW = { grid: "major", x: 36, y: 36, w: 12, h: 10 };

  it("any strokes over shaped corners leave none that P3 refuses, and undo gives the map back", () => {
    const tile = fc.tuple(fc.integer({ min: 38, max: 45 }), fc.integer({ min: 38, max: 43 }));
    const tiles = fc.array(tile, { minLength: 1, maxLength: 10 });
    const stroke: fc.Arbitrary<Op> = fc.oneof(
      fc.record({ op: fc.constant("setPath"), cells: tiles, type: fc.constantFrom(COBBLE, DIRT) }),
      fc.record({ op: fc.constant("clearPath"), cells: tiles }),
    );
    /** A shape on a path vertex: kept only where P3 allows it (a strict transaction). */
    const shape: fc.Arbitrary<Op> = fc.record({
      op: fc.constant("shape"),
      x: fc.integer({ min: 38, max: 46 }),
      y: fc.integer({ min: 38, max: 44 }),
      shape: fc.constantFrom("cut", "round"),
    });
    const withShapes = {
      ...ops,
      shape: (doc: Doc, op: Op) =>
        setCornerAt(doc, "pathCorners", op.x as number, op.y as number, op.shape as "cut"),
    };
    fc.assert(
      fc.property(
        fc.array(fc.oneof(stroke, stroke, shape), { minLength: 2, maxLength: 12 }),
        (list) => {
          const base = lane();
          const editor = createEditor({ game: island, ops: withShapes, doc: base });
          for (const op of list) {
            const shaping = op.op === "shape";
            const r = editor.transact([op], op.op, shaping ? "strict" : "lenient");
            expect(r.ok).toBe(true);
            if (shaping) continue;
            // Kept whatever it did, yet the map has no problem around it.
            expect(validate(editor.doc(), island, { region: WINDOW })).toEqual([]);
            // On flat, dry land with nothing on it, every tile of the stroke changed.
            const value = op.op === "setPath" ? op.type : undefined;
            for (const [x, y] of op.cells as PathCell[])
              expect(pathAt(editor.doc(), x, y)).toBe(value);
          }
          while (editor.undo());
          expect(deepEqual(editor.doc(), base)).toBe(true);
        },
      ),
      { numRuns: 30 },
    );
  });
});

describe("the real-size island", () => {
  it("a stroke across it paints what its rules allow, and undo gives it back exactly", () => {
    const editor = createEditor({ game: island, ops, doc: ISLAND });
    // A 3-wide stroke from the west beach to the east beach, over land, water, cliffs, plants,
    // items and paths: one undo step.
    const stroke = box(4, 60, 152, 3);
    const r = editor.transact([paint(stroke, GARDEN)], "Brush");
    if (!r.ok) throw new Error(r.error.code);
    expect(r.value.status).toBe("committed");
    expect(r.value.added).toEqual([]);
    const left = new Set(named(r.value.leftOut).map((n) => n.split(" ")[1]));
    expect(left.size).toBeGreaterThan(0);
    for (const [x, y] of stroke) {
      expect(pathAt(editor.doc(), x, y), `${x},${y}`).toBe(
        left.has(`${x},${y}`) ? pathAt(ISLAND, x, y) : GARDEN,
      );
    }
    expect(new Set(r.value.leftOut.map((v) => v.ruleId))).toEqual(new Set(["P1", "P2"]));
    editor.transact([erase(stroke)], "Eraser");
    expect(stroke.every(([x, y]) => pathAt(editor.doc(), x, y) === undefined)).toBe(true);
    editor.undo();
    editor.undo();
    expect(deepEqual(editor.doc(), ISLAND)).toBe(true);
  });

  // A speed budget, so opt-in: shared CI machines are too slow to judge it. GLADE_PERF=1 runs it
  // and prints the numbers. A busy machine slows both alike, so the stroke is timed against moving
  // one item (docs/edit/README.md: about 7 ms on a fast laptop), in the same run.
  it.runIf(process.env.GLADE_PERF === "1")(
    "on the real-size island, one tile takes under twice as long as moving one item, 200 tiles under 5 times",
    () => {
      const item = Object.keys(entityLayer(ISLAND, "items").items).find(
        (id) => tx(ISLAND, [{ op: "move", id, dx: 1, dy: 0 }]).status === "committed",
      );
      const median = (list: Op[]) => {
        const times: number[] = [];
        for (let run = 0; run < 30; run++) {
          const t0 = performance.now();
          tx(ISLAND, list);
          times.push(performance.now() - t0);
        }
        return times.sort((a, b) => a - b)[times.length >> 1];
      };
      const move = median([{ op: "move", id: item, dx: 1, dy: 0 }]);
      const one = median([paint([[60, 52]], DIRT)]);
      const wide = median([paint(box(40, 50, 40, 5), DIRT)]);
      console.log(
        `medians: moving one item ${move.toFixed(1)} ms, one tile ${one.toFixed(1)} ms, ` +
          `a 200-tile stroke ${wide.toFixed(1)} ms`,
      );
      expect(one).toBeLessThan(2 * move);
      expect(wide).toBeLessThan(5 * move);
    },
  );
});

describe("the island's editor worker", () => {
  it("answers a stroke with its patch and the tiles it left out, with their rule", () => {
    const sent: EditorReply[] = [];
    const host = createEditorHost({
      find: (game, map) =>
        game === "petit-planet" && map === "planet" ? { map: island, ops } : undefined,
      post: (reply) => sent.push(reply),
      defer: (run) => run(),
    });
    const source = { kind: "new", game: "petit-planet", map: "planet", name: "Island" } as const;
    host.receive({ id: 1, type: "load", source, catalog: island.catalog });
    host.receive({ id: 2, type: "transact", ops: [paint(row(14, 18, 40))], label: "Brush" });
    const answer = sent[1].result;
    expect(answer.ok && answer.value).toMatchObject({
      status: "committed",
      leftOut: [
        {
          ruleId: "P1",
          cells: [
            { grid: "major", x: 14, y: 40 },
            { grid: "major", x: 15, y: 40 },
          ],
        },
        { ruleId: "P2" },
      ],
      patch: {
        changes: [{ layer: "paths", x: 17, y: 40, before: null, after: COBBLE }, { x: 18 }],
      },
    });
  });
});
