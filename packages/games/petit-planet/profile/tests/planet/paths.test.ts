// The island's paths as the shared path edits see them (planet.paths): the layer, which entries
// are paths, and the corner layer with its check, which says of each corner shape what rule P3
// says of it.

import { bind, customizeMap, validate } from "@glade/core";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { planet } from "../../src";
import { cornerCells, setCornerAt, type MapDoc } from "../../src/maps/planet/model";
import { testCatalog } from "../../samples";
import { blankMap, game, setPathAt } from "./helpers";

const corners = planet.paths?.corners;

/** Whether the map's corner check allows every shape stored on the map. */
const allAllowed = (map: MapDoc, on = game) =>
  cornerCells(map, "pathCorners").every((v) => corners?.allowed(on, map, v.x, v.y));

/** What rule P3 finds on the map (only P3 runs: the other rules take far longer). */
const p3 = (map: MapDoc, on = game) =>
  validate(map, on, { rules: on.rules.filter((r) => r.id === "P3") });

describe("the island's paths", () => {
  it("are the paths layer, one path type a tile, of entries of the path kind", () => {
    expect(planet.paths).toMatchObject({ layer: "paths", takes: [{ kind: "path" }] });
    expect(planet.layers.paths).toMatchObject({ kind: "grid", grid: "major" });
    // A corner of the path layer is where four tiles meet: a point of the terrain grid.
    expect(corners?.layer).toBe("pathCorners");
    expect(planet.layers.pathCorners).toMatchObject({ kind: "grid", grid: "terrain" });
  });

  it("allow a corner where P3 does, and refuse one where P3 does", () => {
    const map = blankMap();
    for (const x of [40, 41, 42]) setPathAt(map, x, 40, "dirt");
    setCornerAt(map, "pathCorners", 40, 40, "round"); // the west end's north-west corner
    expect(corners?.allowed(game, map, 40, 40)).toBe(true);
    expect(corners?.allowed(game, map, 70, 70)).toBe(true); // no shape stored
    // Inside the path: a shape that does nothing, which P3 lets be.
    setCornerAt(map, "pathCorners", 41, 41, "cut");
    expect(corners?.allowed(game, map, 41, 41)).toBe(true);
    expect(p3(map)).toEqual([]);
    // A lone tile can't keep one.
    setCornerAt(map, "pathCorners", 60, 60, "cut");
    setPathAt(map, 60, 60, "dirt");
    expect(corners?.allowed(game, map, 60, 60)).toBe(false);
    // Two shaped corners on one tile: P3 refuses both.
    setCornerAt(map, "pathCorners", 40, 41, "cut");
    expect(corners?.allowed(game, map, 40, 40)).toBe(false);
    expect(corners?.allowed(game, map, 40, 41)).toBe(false);
  });

  it("allow every shape when the map's rules have no P3", () => {
    const free = bind(customizeMap(planet, { rules: { off: ["P3"] } }), testCatalog);
    const map = blankMap();
    setPathAt(map, 60, 60, "dirt");
    setCornerAt(map, "pathCorners", 60, 60, "cut");
    expect(corners?.allowed(game, map, 60, 60)).toBe(false);
    expect(corners?.allowed(free, map, 60, 60)).toBe(true);
  });

  it("refuse a shape on some corner exactly when P3 finds a problem, on any tiles and shapes", () => {
    // A 5 x 4 patch of tiles, each dirt, stone or none, and shapes on its corners.
    const tile = fc.constantFrom(null, null, "dirt", "dirt", "stone");
    const shape = fc.constantFrom(null, null, null, "cut", "round");
    fc.assert(
      fc.property(
        fc.array(tile, { minLength: 20, maxLength: 20 }),
        fc.array(shape, { minLength: 30, maxLength: 30 }),
        (tiles, shapes) => {
          const map = blankMap();
          tiles.forEach((t, i) => setPathAt(map, 40 + (i % 5), 40 + Math.floor(i / 5), t));
          shapes.forEach((s, i) =>
            setCornerAt(map, "pathCorners", 40 + (i % 6), 40 + Math.floor(i / 6), s),
          );
          expect(allAllowed(map)).toBe(p3(map).length === 0);
        },
      ),
    );
  });
});
