// The island's mode planner for Brush and Eraser in Cliffs: a block's level is its height, a wet
// block has none (a stroke never starts on it or changes it), and a stroke is one brushLayer op
// that moves only the dry blocks at its level.

import { bind, type Doc } from "@glade/core";
import { freezeDoc, runTransaction } from "@glade/edit";
import { petitPlanet, setTerrain, terrainAt, type MapDoc } from "@glade/petit-planet-profile";
import { islandCatalog } from "@glade/petit-planet-profile/samples";
import { describe, expect, it } from "vitest";
import { landLevels, terrainOps } from "../src";

const island = bind(petitPlanet.maps.planet, islandCatalog);

/** A new island with a row of blocks at y = 40 from x = 40: heights, "w" for a wet block. */
function islandWith(row: (number | "w")[]): Doc {
  const doc = island.newDoc("test") as MapDoc;
  row.forEach((h, i) =>
    setTerrain(doc, 40 + i, 40, h === "w" ? { h: 1, water: true } : { h, water: false }),
  );
  return freezeDoc(doc);
}

describe("landLevels", () => {
  it("works on the terrain blocks", () => {
    expect(landLevels.grid).toBe("terrain");
  });

  it("reads a dry block's height as its level; a wet block or one off the grid has none", () => {
    const doc = islandWith([1, 2, "w"]);
    expect(landLevels.levelAt(doc, [40, 40])).toBe(1);
    expect(landLevels.levelAt(doc, [41, 40])).toBe(2);
    expect(landLevels.levelAt(doc, [42, 40])).toBeNull();
    expect(landLevels.levelAt(doc, [-1, 40])).toBeNull();
    expect(landLevels.levelAt(doc, [40, 9999])).toBeNull();
  });

  it("makes a stroke one brushLayer op that raises only the blocks at its level", () => {
    const doc = islandWith([1, 2, 2, "w", 2, 3]);
    const cells = [40, 41, 42, 43, 44, 45].map((x) => [x, 40] as const);
    const op = landLevels.op(cells, 2, 1);
    expect(op).toEqual({ op: "brushLayer", cells, level: 2, dir: 1 });
    const done = runTransaction(doc, [op], { game: island, ops: terrainOps });
    if (!done.ok) throw new Error(done.error.code);
    const after = cells.map(([x, y]) => {
      const c = terrainAt(done.value.doc, x, y);
      return c?.water ? "w" : c?.h;
    });
    expect(after).toEqual([1, 3, 3, "w", 3, 3]);
  });
});
