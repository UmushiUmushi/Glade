// The island's one-layer terrain op (brushLayer, behind Brush and Eraser in Cliffs) on the
// real-size island, with its own rules: only dry blocks at the stroke's level move, by one level
// however often the stroke passes; a block the rules refuse (T3 too steep, T2 the beach, T4 a
// landmark, I2 under part of an item, T1 past 8 or 0) stays and is named with its rule while the
// rest move; a stroke is one undo step that undo takes back exactly; and after any stroke rule T3
// holds where it changed.

import { convertRect, deepEqual, validate, type Doc, type Violation } from "@glade/core";
import {
  createEditor,
  freezeDoc,
  objectOps,
  pathOps,
  runTransaction,
  type Op,
  type TxResult,
} from "@glade/edit";
import { terrainOps, type Block } from "@glade/petit-planet-edit";
import {
  itemRect,
  itemsOf,
  pathAt,
  plantsOf,
  setTerrain,
  terrainAt,
  terrainGrid,
  type Catalog,
} from "@glade/petit-planet-profile";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bound, games, type Shown } from "../src/games";

const pp = games["petit-planet"];
const large = pp.maps.planet.large!;
/** The island with the made-up catalog of the real-size island. */
const island: Shown = bound(pp.game.maps.planet, { ...pp.maps.planet, items: large.items });
/** The real-size island: 460 items, 600 plants, its paths, cliffs and rivers. Loaded once. */
const ISLAND = freezeDoc(large.map());

const ops = { ...objectOps, ...pathOps, ...terrainOps };

/** The real-size island with some blocks set first: [x, y, height]. */
function islandWith(...blocks: [number, number, number][]): Doc {
  const doc = structuredClone(ISLAND) as Doc;
  for (const [x, y, h] of blocks) setTerrain(doc, x, y, { h, water: false });
  return freezeDoc(doc);
}

function tx(base: Doc, list: Op[]): TxResult {
  const result = runTransaction(base, list, { game: island, ops });
  if (!result.ok) throw new Error(`${result.error.code} ${JSON.stringify(result.error.detail)}`);
  return result.value;
}

const brush = (cells: Block[], level: number, dir: 1 | -1): Op => ({
  op: "brushLayer",
  cells,
  level,
  dir,
});

/** Blocks in a row: x0..x1 at y. */
const row = (x0: number, x1: number, y: number): Block[] =>
  Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y] as const);

/** A box of blocks. */
const box = (x0: number, y0: number, w: number, h: number): Block[] =>
  Array.from({ length: h }, (_, j) => row(x0, x0 + w - 1, y0 + j)).flat();

/** The heights along a row: "1 3 3 3 3". */
const heights = (doc: Doc, x0: number, x1: number, y: number) =>
  row(x0, x1, y)
    .map(([x, yy]) => terrainAt(doc, x, yy)?.h)
    .join(" ");

/** Each block left out, with its rule: "T3 39,24". */
const named = (leftOut: Violation[]) =>
  leftOut.flatMap((v) => v.cells.map((c) => `${v.ruleId} ${c.x},${c.y}`));

/** Rule T3's problems around a change. */
const t3 = (doc: Doc, region: TxResult["region"]) =>
  validate(doc, island, {
    region: region ?? undefined,
    rules: island.rules.filter((r) => r.id === "T3"),
  });

describe("the real-size island", () => {
  it("has no problem to start with, and flat open land at level 1 north-west of the river", () => {
    expect(validate(ISLAND, island)).toEqual([]);
    expect(heights(ISLAND, 34, 50, 24)).toBe(Array(17).fill(1).join(" "));
  });
});

describe("a stroke moves the blocks at its level by one", () => {
  // The issue's row, A..E at blocks 36..40 of row 24, on open land at level 1.
  const base = islandWith([37, 24, 2], [38, 24, 2], [39, 24, 2], [40, 24, 3]);

  it("1 2 2 2 3, raised from a level-2 block, becomes 1 3 3 3 3", () => {
    expect(heights(base, 36, 40, 24)).toBe("1 2 2 2 3");
    const r = tx(base, [brush(row(36, 40, 24), 2, 1)]);
    expect(r).toMatchObject({ status: "committed", leftOut: [], added: [] });
    expect(heights(r.doc, 35, 41, 24)).toBe("1 1 3 3 3 3 1");
  });

  it("lowered, it becomes 1 1 1 1 3", () => {
    const r = tx(base, [brush(row(36, 40, 24), 2, -1)]);
    expect(r).toMatchObject({ status: "committed", leftOut: [], added: [] });
    expect(heights(r.doc, 35, 41, 24)).toBe("1 1 1 1 1 3 1");
  });

  it("a block passed twice, or three times, moves one level", () => {
    // A stroke that goes there and back over the row, and over its middle once more.
    const there = row(36, 40, 24);
    const cells = [...there, ...[...there].reverse(), [38, 24] as const];
    const r = tx(base, [brush(cells, 2, 1)]);
    expect(heights(r.doc, 36, 40, 24)).toBe("1 3 3 3 3");
    expect(r.patch).toEqual(tx(base, [brush(there, 2, 1)]).patch);
  });

  it("a stroke with no block at its level changes nothing, and is no step", () => {
    const editor = createEditor({ game: island, ops, doc: base });
    expect(editor.transact([brush(row(36, 40, 24), 5, 1)], "Brush")).toMatchObject({
      value: { status: "unchanged", leftOut: [] },
    });
    expect(editor.history().canUndo()).toBe(false);
  });
});

describe("a block at the stroke's level that can't change stays, named with its rule; the rest change", () => {
  it("T3: too steep", () => {
    // Three blocks at 4 in a ring of 2s, the west one beside open land at 1: raised, it would
    // stand 4 above the land, one more than the step limit.
    const ring = [...box(39, 23, 4, 1), ...box(39, 25, 4, 1), [42, 24] as const];
    const base = islandWith(
      ...ring.map(([x, y]) => [x, y, 2] as [number, number, number]),
      [39, 24, 4],
      [40, 24, 4],
      [41, 24, 4],
    );
    expect(validate(base, island)).toEqual([]);
    const r = tx(base, [brush(row(39, 41, 24), 4, 1)]);
    expect(r).toMatchObject({ status: "committed", added: [] });
    expect(named(r.leftOut)).toEqual(["T3 39,24"]);
    expect(heights(r.doc, 38, 42, 24)).toBe("1 4 5 5 2");
  });

  it("T2: the beach, and the locked ring of land round it", () => {
    // Row 60 from the west: blocks 0..16 are beach at 0, 17 is the locked ring at 1, 18 on is
    // land. Raising level 0 from the beach changes nothing on it; level 1 from the land stops
    // at the ring.
    const beach = tx(ISLAND, [brush(row(10, 20, 60), 0, 1)]);
    expect(beach).toMatchObject({ status: "unchanged", doc: ISLAND });
    expect(named(beach.leftOut)).toEqual(row(10, 16, 60).map(([x]) => `T2 ${x},60`));
    expect(beach.leftOut[0].message).toMatch(/locked border/);
    const land = tx(ISLAND, [brush(row(10, 22, 60), 1, 1)]);
    expect(named(land.leftOut)).toEqual(["T2 17,60"]);
    expect(heights(land.doc, 15, 23, 60)).toBe("0 0 1 2 2 2 2 2 1");
  });

  it("T4: a landmark", () => {
    // The town centre's ground is blocks 78..98 across, held at level 1. West of it, the paths
    // and items round the plaza keep some blocks too (P2: a path on uneven ground, I2).
    const r = tx(ISLAND, [brush(row(70, 82, 80), 1, 1)]);
    expect(r).toMatchObject({ status: "committed", added: [] });
    const t4 = r.leftOut.filter((v) => v.ruleId === "T4");
    expect(named(t4)).toEqual(row(78, 82, 80).map(([x]) => `T4 ${x},80`));
    expect(t4[0].message).toMatch(/landmark town-center/);
    expect(heights(r.doc, 77, 83, 80)).toBe("1 1 1 1 1 1 1");
    const left = new Set(named(r.leftOut).map((n) => n.split(" ")[1]));
    for (const [x] of row(70, 77, 80))
      expect(terrainAt(r.doc, x, 80)?.h).toBe(left.has(`${x},80`) ? 1 : 2);
    expect(heights(r.doc, 70, 74, 80)).toBe("2 2 2 2 2");
  });

  it("I2: under part of an item", () => {
    const { blocks, id } = loneItem();
    // A stroke across the item's first row of blocks, 3 blocks past it each side: the item
    // would stand on uneven ground, so its blocks stay and the others rise.
    const y = blocks.y;
    const cells = row(blocks.x - 3, blocks.x + blocks.w + 2, y);
    const r = tx(ISLAND, [brush(cells, 1, 1)]);
    expect(r).toMatchObject({ status: "committed", added: [] });
    expect(named(r.leftOut)).toEqual(
      row(blocks.x, blocks.x + blocks.w - 1, y).map(([x]) => `I2 ${x},${y}`),
    );
    expect(r.leftOut[0].objectIds).toEqual([id]);
    for (const [x] of cells) {
      const under = x >= blocks.x && x < blocks.x + blocks.w;
      expect(terrainAt(r.doc, x, y)?.h, `${x},${y}`).toBe(under ? 1 : 2);
    }
    // A stroke over all of the item's ground raises it whole, and the item with it.
    const whole = tx(ISLAND, [brush(box(blocks.x, blocks.y, blocks.w, blocks.h), 1, 1)]);
    expect(whole).toMatchObject({ status: "committed", leftOut: [], added: [] });
  });

  it("T1: at 8, raised, and at 0, lowered", () => {
    // A peak at 8 with rings at 6 and 3, so that 9 would be within the step limit, and a hollow
    // at 0, on open land.
    const peak: [number, number, number][] = [
      ...box(42, 22, 5, 5).map(([x, y]) => [x, y, 3] as [number, number, number]),
      ...box(43, 23, 3, 3).map(([x, y]) => [x, y, 6] as [number, number, number]),
      [44, 24, 8],
      [36, 24, 0],
      [37, 24, 0],
    ];
    const base = islandWith(...peak);
    expect(validate(base, island)).toEqual([]);
    const up = tx(base, [brush(box(42, 22, 5, 5), 8, 1)]);
    expect(up).toMatchObject({ status: "unchanged", doc: base });
    expect(named(up.leftOut)).toEqual(["T1 44,24"]);
    const down = tx(base, [brush(row(35, 38, 24), 0, -1)]);
    expect(down).toMatchObject({ status: "unchanged", doc: base });
    expect(named(down.leftOut)).toEqual(["T1 36,24", "T1 37,24"]);
    // The same hollow raised: both rise.
    expect(heights(tx(base, [brush(row(35, 38, 24), 0, 1)]).doc, 35, 38, 24)).toBe("1 1 1 1");
  });
});

describe("no block off the stroke's level changes, and no water block: no terraces", () => {
  // The river north of the middle, with its banks, open land and items: blocks 55..85, 24..34.
  const area = box(55, 24, 31, 11);

  for (const dir of [1, -1] as const) {
    it(`${dir > 0 ? "raised" : "lowered"} across the river from level 1`, () => {
      const r = tx(ISLAND, [brush(area, 1, dir)]);
      expect(r).toMatchObject({ status: "committed", added: [] });
      const left = new Set(named(r.leftOut).map((n) => n.split(" ")[1]));
      let moved = 0;
      for (const [x, y] of area) {
        const was = terrainAt(ISLAND, x, y);
        const now = terrainAt(r.doc, x, y);
        const at = was?.h === 1 && !was.water;
        if (at && !left.has(`${x},${y}`)) {
          expect(now, `${x},${y}`).toEqual({ h: 1 + dir, water: false });
          moved++;
        } else expect(now, `${x},${y}`).toBe(was);
      }
      expect(moved).toBeGreaterThan(150);
      // Nothing outside the stroke changed.
      const inside = new Set(area.map(([x, y]) => `${x},${y}`));
      const grid = terrainGrid(r.doc);
      terrainGrid(ISLAND).forEach((line, y) =>
        line.forEach((cell, x) => {
          if (!inside.has(`${x},${y}`)) expect(grid[y][x]).toBe(cell);
        }),
      );
      expect(t3(r.doc, r.region)).toEqual([]);
    });
  }

  it("lowered beside the river, the bank under a waterfall stays (W2, W4)", () => {
    const r = tx(ISLAND, [brush(area, 1, -1)]);
    const rules = new Set(r.leftOut.map((v) => v.ruleId));
    expect(rules.has("W2") || rules.has("W4")).toBe(true);
    // The water's own blocks never change.
    for (const [x, y] of area)
      if (terrainAt(ISLAND, x, y)?.water) expect(terrainAt(r.doc, x, y)?.water).toBe(true);
  });
});

describe("undo, and the step limit after any stroke", () => {
  it("a stroke is one undo step, and undo gives the map back exactly", () => {
    const editor = createEditor({ game: island, ops, doc: ISLAND });
    editor.transact([brush(box(55, 24, 31, 11), 1, 1)], "Brush");
    editor.transact([brush(box(30, 40, 30, 30), 3, -1)], "Eraser");
    expect(deepEqual(editor.doc(), ISLAND)).toBe(false);
    expect(editor.undo()?.label).toBe("Eraser");
    expect(editor.undo()?.label).toBe("Brush");
    expect(deepEqual(editor.doc(), ISLAND)).toBe(true);
    expect(editor.undo()).toBeUndefined();
  });

  it("after any strokes over the western mountain, T3 holds where they changed, and undo gives the island back", () => {
    // The mountain west of the middle rises from 1 to 5 in rings, with items and plants on it.
    // Each stroke starts on a block of a box and takes that block's level, as the Brush does.
    const stroke = fc.record({
      x: fc.integer({ min: 34, max: 66 }),
      y: fc.integer({ min: 38, max: 72 }),
      w: fc.integer({ min: 1, max: 6 }),
      h: fc.integer({ min: 1, max: 4 }),
      dir: fc.constantFrom(1 as const, -1 as const),
    });
    fc.assert(
      fc.property(fc.array(stroke, { minLength: 1, maxLength: 4 }), (list) => {
        const editor = createEditor({ game: island, ops, doc: ISLAND });
        for (const { x, y, w, h, dir } of list) {
          const before = editor.doc();
          const level = terrainAt(before, x, y)?.h ?? 0;
          const cells = box(x, y, w, h);
          const r = editor.transact([brush(cells, level, dir)], "Brush");
          if (!r.ok) throw new Error(r.error.code);
          // A strict transaction, never refused: the op leaves out what the rules refuse.
          expect(r.value.status).not.toBe("rejected");
          expect(t3(editor.doc(), r.value.region)).toEqual([]);
          for (const [bx, by] of cells) {
            const was = terrainAt(before, bx, by);
            const now = terrainAt(editor.doc(), bx, by);
            if (was?.water || was?.h !== level) expect(now).toEqual(was);
            else expect([level, level + dir]).toContain(now?.h);
          }
        }
        while (editor.undo());
        expect(deepEqual(editor.doc(), ISLAND)).toBe(true);
      }),
      { numRuns: 20 },
    );
  });
});

/**
 * An item of the real-size island on open land at level 1, at least 2 blocks deep, with nothing
 * else on a ring of blocks round it, nor on its first row of blocks 4 past it each side: the
 * terrain blocks under it.
 */
function loneItem(): { id: string; blocks: { x: number; y: number; w: number; h: number } } {
  const catalog = island.catalog as Catalog;
  const taken = new Set<string>();
  const cover = (r: { x: number; y: number; w: number; h: number }) => {
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) taken.add(`${x},${y}`);
  };
  const items = itemsOf(ISLAND).map((i) => ({
    id: i.id,
    blocks: convertRect(island.space, itemRect(catalog, i), "terrain"),
  }));
  items.forEach((i) => cover(i.blocks));
  for (const p of plantsOf(ISLAND)) cover({ x: p.X, y: p.Y, w: 2, h: 2 });
  for (const i of items) {
    const { x, y, w, h } = i.blocks;
    if (h < 2) continue;
    // Its first row of blocks, 4 past it each side, and a ring of blocks round it.
    const around = [...row(x - 4, x + w + 3, y), ...box(x - 1, y - 1, w + 2, h + 2)];
    const mine = (bx: number, by: number) => bx >= x && bx < x + w && by >= y && by < y + h;
    const clear = around.every(([bx, by]) => {
      const t = terrainAt(ISLAND, bx, by);
      if (t?.h !== 1 || t.water || (bx >= 18 && bx <= 142 && by >= 18 && by <= 126) === false)
        return false;
      if (pathAt(ISLAND, bx, by) || pathAt(ISLAND, bx - 1, by - 1)) return false;
      return mine(bx, by) || !taken.has(`${bx},${by}`);
    });
    if (clear) return i;
  }
  throw new Error("no lone item on open land");
}
