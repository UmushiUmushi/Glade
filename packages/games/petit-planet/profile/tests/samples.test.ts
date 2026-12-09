// The profile's samples (test-only): the demo island, the sample catalogs and models are valid.

import { bind, loadMap, serializeMap, validate, type Doc } from "@glade/core";
import { describe, expect, it } from "vitest";
import { entryProblems, petitPlanet, planet } from "../src";
import {
  demoCatalog,
  LAWN_SPOT,
  lawnCatalog,
  lawnMap,
  maps,
  modelsCatalog,
  showroomMap,
  testCatalog,
} from "../samples";
import { itemsOf, pathAt, terrainAt } from "../src/maps/planet/model";

const entityItems = (map: Doc, layer: string) =>
  (map.layers[layer] as { items: Record<string, unknown> }).items;

describe("the demo island", () => {
  const game = bind(planet, demoCatalog);

  it("is valid with the demo catalog", () => {
    expect(validate(loadMap(maps.demo, petitPlanet), game)).toEqual([]);
  });

  it("is saved in the current file format", () => {
    const doc = loadMap(maps.demo, petitPlanet);
    expect(JSON.parse(serializeMap(doc, game))).toEqual(maps.demo);
  });
});

describe("the calibration lawn", () => {
  const game = bind(planet, lawnCatalog);
  const map = lawnMap(new Date("2026-12-01T00:00:00Z"));
  const { X, Y } = LAWN_SPOT;

  it("is valid with its catalog", () => {
    expect(validate(map, game)).toEqual([]);
  });

  it("has the figure's slab on flat lawn, two raised blocks, a pit with water, a road and the posts", () => {
    expect(pathAt(map, X, Y)).toBe("lawn-stone");
    // Terrain blocks sit on tile corners: the one north-east of the slab's middle is lawn.
    expect(terrainAt(map, X + 1, Y + 1)).toEqual({ h: 1, water: false });
    // The big block: 2 to 5 tiles east, 0 to 3 north; the small one 4 to 5 east, 6 to 7 north.
    expect(terrainAt(map, X + 3, Y)?.h).toBe(2);
    expect(terrainAt(map, X + 5, Y - 6)?.h).toBe(2);
    // The pit: water at the lawn's level, so its surface lies a little under the lawn and its
    // bed a level down (shot 8).
    expect(terrainAt(map, X + 9, Y - 5)).toEqual({ h: 1, water: true });
    expect(pathAt(map, X, Y - 14)).toBe("lawn-road");
    // Cliffs 21 tiles north, a river west.
    expect(terrainAt(map, X, Y - 21)?.h).toBe(3);
    expect(terrainAt(map, X - 14, Y)).toEqual({ h: 0, water: true });
    expect(itemsOf(map).filter((i) => i.type === "lawn-logs")).toHaveLength(18);
  });
});

describe("the sample catalogs", () => {
  it("are valid entries", () => {
    for (const e of [...demoCatalog.entries, ...testCatalog.entries, ...lawnCatalog.entries])
      expect(entryProblems(planet, e), e.type).toEqual([]);
  });
});

describe("the sample models", () => {
  it("are valid entries", () => {
    for (const e of modelsCatalog.entries) expect(entryProblems(planet, e), e.type).toEqual([]);
  });
});

describe("the showroom", () => {
  it("lays out every plant and item, and is valid", () => {
    const entries = [...modelsCatalog.entries, ...testCatalog.entries];
    const game = bind(planet, { entries });
    const map = showroomMap(game.catalog);
    expect(validate(map, game)).toEqual([]);
    // Everything but bridges, inclines and paths, and three of each linking piece.
    const shown = entries.filter((e) => !["bridge", "incline", "path"].includes(e.kind));
    const linking = shown.filter((e) => "connects" in e && e.connects).length;
    const placed = Object.keys({ ...entityItems(map, "plants"), ...entityItems(map, "items") });
    expect(placed).toHaveLength(shown.length + 2 * linking);
    const one = showroomMap(game.catalog, ["sample-chair"]);
    expect(Object.keys(entityItems(one, "items"))).toHaveLength(1);
  });
});
