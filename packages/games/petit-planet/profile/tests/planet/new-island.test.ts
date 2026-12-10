// A new island: the land it starts with (new-island.ts). A few terraced hills and some ponds inside
// the beach, the beach and the town center as on a bare map, no problems under any rule, the same
// land every time with nothing on it, and most of the lawn flat at one level, where items stand.

import { validate } from "@glade/core";
import { describe, expect, it } from "vitest";
import { cornerCells, pathCells, type MapDoc, type TerrainCell } from "../../src/maps/planet/model";
import { HILLS, PONDS, TERRACE } from "../../src/maps/planet/new-island";
import { isLandTerrain, isTerrainLocked, landmarkTerrainRect } from "../../src/maps/planet/profile";
import { cellsInRect } from "../../src/maps/planet/space";
import { planet } from "../../src";
import { addItems, blankMap, game, item, itemsOf, plantsOf, profile, terrainGrid } from "./helpers";

const NOW = new Date("2026-12-10T00:00:00Z");
const fresh = (name = "Island", now = NOW) => planet.newDoc(name, {}, now) as MapDoc;
const lawnLevel = profile.land.defaultLevel;

type Block = { x: number; y: number; cell: TerrainCell };

function blocks(map: MapDoc, keep: (b: Block) => boolean): Block[] {
  return terrainGrid(map).flatMap((row, y) =>
    row.map((cell, x) => ({ x, y, cell })).filter((b) => keep(b)),
  );
}

/** Groups of blocks that touch (by a side, or also by a corner with `corners`). */
function pieces(list: Block[], corners: boolean): Block[][] {
  const left = new Map(list.map((b) => [`${b.x},${b.y}`, b]));
  const steps = corners
    ? [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy]))
    : [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
  const out: Block[][] = [];
  for (const start of list) {
    if (!left.delete(`${start.x},${start.y}`)) continue;
    const piece = [start];
    for (let i = 0; i < piece.length; i++) {
      for (const [dx, dy] of steps) {
        const k = `${piece[i].x + dx},${piece[i].y + dy}`;
        const next = left.get(k);
        if (next && left.delete(k)) piece.push(next);
      }
    }
    out.push(piece);
  }
  return out;
}

const levels = (piece: Block[]) => [...new Set(piece.map((b) => b.cell.h))].sort((a, b) => a - b);

describe("a new island", () => {
  const map = fresh();
  const lawn = blocks(map, (b) => isLandTerrain(profile, b.x, b.y));

  it("has no problems under any rule", () => {
    expect(validate(map, game)).toEqual([]);
  });

  it("is the same land every time, with no items, plants or paths", () => {
    const again = fresh("Another island", new Date("2027-01-01T00:00:00Z"));
    expect(again.layers).toEqual(map.layers);
    expect(itemsOf(map)).toEqual([]);
    expect(plantsOf(map)).toEqual([]);
    expect(pathCells(map)).toEqual([]);
    expect(cornerCells(map, "terrainCorners")).toEqual([]);
    expect(cornerCells(map, "pathCorners")).toEqual([]);
  });

  it("keeps its land to itself: a change to one new island leaves the others as they were", () => {
    const land = structuredClone(map.layers);
    const changed = fresh();
    const hill = blocks(changed, (b) => b.cell.h > lawnLevel);
    const pond = blocks(changed, (b) => b.cell.water);
    expect(hill.length).toBeGreaterThan(0);
    expect(pond.length).toBeGreaterThan(0);
    Object.assign(hill[0].cell, { h: lawnLevel });
    Object.assign(pond[0].cell, { water: false });
    expect(map.layers).toEqual(land);
    expect(fresh().layers).toEqual(land);
  });

  it("keeps the beach, the ring of land by it and the town center as on a bare map", () => {
    const bare = terrainGrid(blankMap());
    const locked = blocks(map, (b) => isTerrainLocked(profile, b.x, b.y));
    expect(locked.length).toBeGreaterThan(0);
    for (const b of locked) expect(b.cell, `${b.x},${b.y}`).toEqual(bare[b.y][b.x]);
    const town = profile.landmarks.find((lm) => lm.id === "town-center");
    if (!town) throw new Error("no town center");
    for (const c of cellsInRect(landmarkTerrainRect(town))) {
      expect(terrainGrid(map)[c.y][c.x]).toEqual({ h: 1, water: false });
    }
  });

  it("has two or three hills, each in stepped levels a ramp can climb", () => {
    const raised = blocks(map, (b) => !b.cell.water && b.cell.h > lawnLevel);
    const hills = pieces(raised, true);
    expect(hills.length).toBe(HILLS.length);
    expect(hills.length).toBeGreaterThanOrEqual(2);
    expect(hills.length).toBeLessThanOrEqual(3);
    for (const hill of hills) {
      // At least two terraces over the lawn, each one level over the one under it: no level left out.
      const ls = levels(hill);
      expect(ls.length).toBeGreaterThanOrEqual(2);
      expect(ls).toEqual(ls.map((_, i) => lawnLevel + 1 + i));
    }
    // Blocks side by side or corner to corner never differ by more than a level, which a ramp climbs
    // (rule I6).
    const t = terrainGrid(map);
    for (const b of lawn) {
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [1, 1],
        [-1, 1],
      ]) {
        const n = t[b.y + dy]?.[b.x + dx];
        if (n) expect(Math.abs(n.h - b.cell.h), `${b.x},${b.y}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it("takes a ramp 2 tiles wide up each hill's first step, on a straight stretch of its north edge", () => {
    const t = terrainGrid(map);
    /** The first raised block north from the hill's middle, in column x. */
    const foot = (x: number, middle: number) => {
      let y = middle;
      while (t[y - 1][x].h > lawnLevel) y--;
      return y;
    };
    for (const hill of HILLS) {
      const { x: mid, y: middle, rx } = hill.tiers[0][0];
      // The first column from the middle out where the edge runs straight for three blocks.
      const x = Array.from({ length: 2 * rx }, (_, i) => mid + (i % 2 ? -1 : 1) * (i >> 1)).find(
        (x) => [x - 1, x + 1].every((n) => foot(n, middle) === foot(x, middle)),
      );
      expect(x, hill.name).toBeDefined();
      const y = foot(x!, middle);
      // Facing south, its high end on the edge of block row y (rules.test.ts, I6).
      const ramp = addItems(structuredClone(map), item("incline-2x3", 2 * x! - 2, 2 * y - 6, 180));
      expect(validate(ramp, game), hill.name).toEqual([]);
    }
  });

  it("has terraces at least TERRACE blocks wide: a raised block's neighbors that near are no lower", () => {
    const t = terrainGrid(map);
    // Every block on a terrace has blocks of the terrace under it all around, TERRACE blocks deep.
    for (const b of blocks(map, (b) => b.cell.h > lawnLevel + 1)) {
      for (let dy = -TERRACE; dy <= TERRACE; dy++) {
        for (let dx = -TERRACE; dx <= TERRACE; dx++) {
          expect(t[b.y + dy][b.x + dx].h, `${b.x + dx},${b.y + dy}`).toBeGreaterThanOrEqual(
            b.cell.h - 1,
          );
        }
      }
    }
  });

  it("has at least two ponds, each at one level with no lower ground around it", () => {
    const wet = blocks(map, (b) => b.cell.water);
    const ponds = pieces(wet, false);
    expect(ponds.length).toBe(PONDS.length);
    expect(ponds.length).toBeGreaterThanOrEqual(2);
    const t = terrainGrid(map);
    for (const pond of ponds) {
      expect(pond.length).toBeGreaterThanOrEqual(20);
      expect(levels(pond)).toHaveLength(1);
      for (const b of pond) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            expect(t[b.y + dy][b.x + dx].h).toBeGreaterThanOrEqual(b.cell.h);
          }
        }
      }
    }
    // One of them is up on a hill.
    expect(ponds.some((p) => p[0].cell.h > lawnLevel)).toBe(true);
  });

  it("keeps at least half its lawn flat at one level, in one piece", () => {
    const flat = lawn.filter((b) => !b.cell.water && b.cell.h === lawnLevel);
    expect(flat.length / lawn.length).toBeGreaterThanOrEqual(0.5);
    const biggest = Math.max(...pieces(flat, false).map((p) => p.length));
    expect(biggest / lawn.length).toBeGreaterThanOrEqual(0.5);
  });

  it("keeps flat the lawn where tests, stories and the showcase place things", () => {
    // North-west of the town, and at the town's north-west corner (docs/builders.md).
    for (const [x, y, w, h] of [
      [36, 36, 39, 35],
      [62, 60, 19, 23],
    ]) {
      for (const c of cellsInRect({ grid: "terrain", x, y, w, h })) {
        expect(terrainGrid(map)[c.y][c.x], `${c.x},${c.y}`).toEqual({ h: lawnLevel, water: false });
      }
    }
  });

  it("takes an item on its flat lawn and on a hilltop, but not across a terrace's edge", () => {
    // Tile (40, 40): the lawn between the west hill and the north pond.
    const onLawn = addItems(structuredClone(map), item("bench", 80, 80));
    expect(validate(onLawn, game)).toEqual([]);

    const hill = HILLS[0];
    const top = hill.tiers[hill.tiers.length - 1][0];
    // The west hill's top terrace, west of its pond.
    expect(terrainGrid(map)[top.y][top.x - 6].h).toBe(lawnLevel + hill.tiers.length);
    const onTop = addItems(structuredClone(map), item("rock", 2 * (top.x - 6), 2 * top.y));
    expect(validate(onTop, game)).toEqual([]);

    // Across the first step up the west hill, on its north side.
    const t = terrainGrid(map);
    const x = hill.tiers[0][0].x;
    const y = t.findIndex((row) => row[x].h > lawnLevel);
    const across = addItems(structuredClone(map), item("rock", 2 * x - 1, 2 * y - 2));
    expect(validate(across, game).map((v) => v.ruleId)).toEqual(["I2"]);
  });
});
