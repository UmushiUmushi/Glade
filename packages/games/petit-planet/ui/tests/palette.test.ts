// Petit Planet's Paths panel: a swatch for each path type of the open map's catalog (not items),
// named as the catalog names it, in its order. Each picture reads as the surface the island draws:
// cobble as rounded stones in a light grout, two to a tile, each a little lighter or darker; plain
// as the colour with a soft mottle that stays inside the swatch.

import { bind } from "@glade/core";
import { petitPlanet, type PathEntry } from "@glade/petit-planet-profile";
import { islandCatalog, islandItems, islandPaths } from "@glade/petit-planet-profile/samples";
import { describe, expect, it } from "vitest";
import { islandModes, islandPaletteLabel, islandPathSwatches, pathSwatchPicture } from "../src";

const island = bind(petitPlanet.maps.planet, islandCatalog);
const named = (entry: { type: string }) => ({ entry, meta: { name: `Name of ${entry.type}` } });

/** #rrggbb's brightness, 0 to 255. */
const light = (hex: string) =>
  [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0) / 3;

const entry = (pattern: PathEntry["pattern"], color = "#b27e52"): PathEntry => ({
  type: "x",
  kind: "path",
  glyph: ":",
  allowsPlants: false,
  color,
  pattern,
});

describe("the island's palette", () => {
  it("is Paths mode's first panel, and Paths mode's only", () => {
    const palette = islandModes.map((m) => ("palette" in m ? m.palette : undefined));
    expect(palette).toEqual([undefined, true, undefined, undefined]);
    expect(islandPaletteLabel).toBe("Path patterns");
  });

  it("has a swatch for each path type, in order, with its name; items have none", () => {
    const sources = [...islandItems.map((i) => named(i.entry)), ...islandPaths.map(named)];
    const swatches = islandPathSwatches(island, sources);
    expect(swatches.map((s) => s.id)).toEqual(islandPaths.map((p) => p.type));
    expect(swatches.map((s) => s.name)).toEqual(islandPaths.map((p) => `Name of ${p.type}`));
    // A path type the map's catalog doesn't have gets none.
    expect(islandPathSwatches(island, [named({ type: "lava" })])).toEqual([]);
  });
});

describe("a swatch's picture", () => {
  it("cobble: 4 x 4 rounded stones (two tiles of two), in a lighter grout", () => {
    const pic = pathSwatchPicture(entry("cobble"));
    expect(pic.size).toBe(4);
    expect(pic.shapes).toHaveLength(16);
    expect(light(pic.color)).toBeGreaterThan(light("#b27e52"));
    const stones = pic.shapes.map((s) => ("rect" in s ? s : null));
    for (const s of stones) {
      expect(s?.round).toBeGreaterThan(0);
      expect(s?.rect[2]).toBeGreaterThan(0.8);
      // Each stone 0.9 to 1.1 of the colour: not all the same.
      expect(Math.abs(light(s?.color ?? "") - light("#b27e52"))).toBeLessThan(20);
    }
    expect(new Set(stones.map((s) => s?.color)).size).toBeGreaterThan(4);
  });

  it("is cobble when the entry names no pattern, as the island draws it", () => {
    expect(pathSwatchPicture(entry(undefined))).toEqual(pathSwatchPicture(entry("cobble")));
  });

  it("plain: the colour itself, with faint patches inside the sheet", () => {
    const pic = pathSwatchPicture(entry("plain"));
    expect(pic.color).toBe("#b27e52");
    expect(pic.shapes.length).toBeGreaterThan(0);
    for (const s of pic.shapes) {
      if (!("circle" in s)) throw new Error("a plain swatch's patches are round");
      const [x, y, r] = s.circle;
      expect(Math.min(x - r, y - r)).toBeGreaterThanOrEqual(0);
      expect(Math.max(x + r, y + r)).toBeLessThanOrEqual(pic.size);
      expect(Math.abs(light(s.color) - light(pic.color))).toBeLessThan(12);
    }
  });

  it("follows the path type's colour", () => {
    const dark = pathSwatchPicture(entry("cobble", "#303030"));
    const pale = pathSwatchPicture(entry("cobble", "#f0f0f0"));
    expect(light(dark.color)).toBeLessThan(light(pale.color));
  });
});
