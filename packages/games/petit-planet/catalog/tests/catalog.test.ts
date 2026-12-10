// Petit Planet's base catalog: every entry passes the game's catalog checks on every map, and a
// broken one would fail them; the set has each kind the island places; names are plain words; and
// every item stands on the island with no problems (the showcase: one of each, the bridge over a
// stream, the ramp up a bank, small things on the table). Its 8 path types are each a colour and a
// pattern the island draws, some take plants, and a path of each lies on the showcase too.

import { bind, catalogProblems, entityLayer, validate } from "@glade/core";
import {
  BLOCK_TILES,
  isA,
  itemsOf,
  onSurfaces,
  pathCells,
  pathEntries,
  setPathAt,
  petitPlanet,
  planet,
  plantsOf,
  putItem,
  putPlant,
  type CatalogEntry,
  type MapDoc,
} from "@glade/petit-planet-profile";
import { modelMesh } from "@glade/render";
import { describe, expect, it } from "vitest";
import { catalog, items, paths, TYPE_PREFIX } from "../src";
import { CROSSINGS, PATH_ROW, showcase, showcaseGround } from "../showcase";

const maps = Object.values(petitPlanet.maps);
const entry = (id: string) =>
  catalog.entries.find((e) => e.type === TYPE_PREFIX + id) as CatalogEntry;
/** The catalog with one entry swapped for `broken`. */
const withBroken = (broken: { type: string; kind: string }) => ({
  entries: catalog.entries.map((e) => (e.type === broken.type ? broken : e)),
});

describe("the catalog checks", () => {
  it("pass for every entry on every map of the game", () => {
    expect(maps.length).toBeGreaterThan(1);
    for (const map of maps) expect(catalogProblems(map, catalog), map.id).toEqual([]);
  });

  it("fail, naming the item, when one entry does not pass", () => {
    const table = entry("round-table");
    const model = table.model as NonNullable<CatalogEntry["model"]>;
    const tooWide = {
      ...table,
      model: { parts: [...model.parts, { ...model.parts[2], radius: 0.7 }] },
    };
    const brokenFence = { ...entry("wooden-fence"), footprint: { w: 4, h: 2 } };
    const noKind = { ...entry("chair"), kind: "sofa-bed" };
    for (const map of maps) {
      expect(catalogProblems(map, withBroken(tooWide)).join("\n")).toMatch(
        /^glade:round-table: model: .*reaches outside the 1x1 tile footprint/,
      );
      expect(catalogProblems(map, withBroken(brokenFence))).toEqual([
        "glade:wooden-fence: footprint: a linking piece (connects) is one tile, { w: 2, h: 2 }",
      ]);
      expect(catalogProblems(map, withBroken(noKind))).toEqual([
        "glade:chair: unknown kind sofa-bed",
      ]);
    }
  });
});

describe("the items", () => {
  it("are about 20, each with a type of Glade's own, used once", () => {
    expect(items).toHaveLength(20);
    const types = items.map((i) => i.entry.type);
    expect(new Set(types).size).toBe(types.length);
    for (const t of types) expect(t).toMatch(/^glade:[a-z]+(-[a-z]+)*$/);
    expect(catalog.entries.slice(0, items.length)).toEqual(items.map((i) => i.entry));
  });

  it("have plain names: words, each starting with a capital", () => {
    const names = items.map((i) => i.meta.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name).toMatch(/^[A-Z][a-z]+( [A-Z][a-z]+)*$/);
    for (const { entry, meta } of items) expect(entry.description).toBe(meta.name.toLowerCase());
  });

  it("each have a model of their own, with something to draw", () => {
    for (const { entry, meta } of items) {
      expect(entry.model, meta.name).toBeDefined();
      const mesh = modelMesh(entry.model ?? { parts: [] }, { blockSize: BLOCK_TILES });
      expect(mesh.leaves.length, meta.name).toBeGreaterThan(0);
      expect(Object.keys(mesh.meshes).length, meta.name).toBeGreaterThan(0);
    }
  });

  it("have a house, a tree, a shrub, a flower, a fence that links, a bridge and an incline", () => {
    const has = (kind: string, also: (e: CatalogEntry) => boolean = () => true) =>
      items
        .filter((i) => isA(catalog, i.entry.type, kind) && also(i.entry))
        .map((i) => i.meta.name);
    expect(has("building")).toContain("Small House");
    expect(has("tree")).toEqual(["Round Tree", "Pine Tree"]);
    expect(has("shrub")).toEqual(["Bush"]);
    expect(has("flower")).toEqual(["Daffodils"]);
    expect(has("item", (e) => !!e.connects)).toEqual(["Wooden Fence"]);
    expect(has("bridge")).toEqual(["Wooden Bridge"]);
    expect(has("incline")).toEqual(["Ramp"]);
  });

  it("have a table, and small things that fit on its top", () => {
    const table = entry("round-table");
    expect(table.surface).toEqual({ w: 6, h: 6 });
    const small = items.filter((i) => i.entry.placeable).map((i) => i.meta.name);
    expect(small).toEqual(["Teapot", "Candle", "Potted Plant"]);
    for (const { entry: e } of items.filter((i) => i.entry.placeable)) {
      expect(e.placeable?.w).toBeLessThanOrEqual(table.surface?.w ?? 0);
      expect(e.placeable?.h).toBeLessThanOrEqual(table.surface?.h ?? 0);
    }
  });

  it("are in the drawer's categories, every category with at least one", () => {
    const categories = new Set(items.map((i) => i.meta.category));
    expect([...categories].sort()).toEqual(
      [
        "basic-furniture",
        "functional",
        "interior-fixtures",
        "decorations",
        "greenery",
        "outdoor",
        "facilities",
        "plants",
        "other",
      ].sort(),
    );
    for (const { meta } of items) expect(meta.tags.length, meta.name).toBeGreaterThan(0);
  });
});

describe("the path types", () => {
  it("are 8 of Glade's own, each type used once, after the items in the catalog", () => {
    expect(paths).toHaveLength(8);
    const types = paths.map((p) => p.entry.type);
    for (const t of types) expect(t).toMatch(/^glade:[a-z]+(-[a-z]+)*$/);
    expect(new Set([...types, ...items.map((i) => i.entry.type)]).size).toBe(types.length + 20);
    expect(catalog.entries.slice(items.length)).toEqual(paths.map((p) => p.entry));
    expect(pathEntries(catalog)).toEqual(paths.map((p) => p.entry));
  });

  it("are each a colour and a pattern the island draws today: cobble or plain", () => {
    const patterns = new Set<string>();
    for (const { entry, meta } of paths) {
      expect(entry.kind, meta.name).toBe("path");
      expect(entry.color, meta.name).toMatch(/^#[0-9a-f]{6}$/);
      expect(["cobble", "plain"], meta.name).toContain(entry.pattern);
      patterns.add(entry.pattern ?? "");
    }
    expect([...patterns].sort()).toEqual(["cobble", "plain"]);
    const colors = paths.map((p) => p.entry.color);
    expect(new Set(colors).size).toBe(colors.length);
  });

  it("have plain names, and glyphs that are symbols no item uses", () => {
    const names = paths.map((p) => p.meta.name);
    expect(new Set(names).size).toBe(names.length);
    for (const { entry, meta } of paths) {
      expect(meta.name).toMatch(/^[A-Z][a-z]+( [A-Z][a-z]+)*$/);
      expect(entry.description).toBe(meta.name.toLowerCase());
      expect(entry.glyph).toMatch(/^[^A-Za-z0-9]$/);
    }
    const glyphs = paths.map((p) => p.entry.glyph);
    expect(new Set(glyphs).size).toBe(glyphs.length);
  });

  it("include some that take plants, and some that don't", () => {
    const take = paths.filter((p) => p.entry.allowsPlants).map((p) => p.meta.name);
    expect(take).toEqual(["Mossy Stone", "Dirt Track", "Sandy Trail"]);
    expect(paths.length - take.length).toBeGreaterThan(0);
  });

  it("fail the catalog checks when one is broken", () => {
    const first = paths[0].entry;
    for (const map of maps) {
      expect(catalogProblems(map, withBroken({ ...first, pattern: "zigzag" } as never))).toEqual([
        expect.stringMatching(/^glade:cream-stone: pattern: /),
      ]);
      expect(catalogProblems(map, withBroken({ ...first, color: "pink" } as never))).toEqual([
        expect.stringMatching(/^glade:cream-stone: color: /),
      ]);
    }
  });
});

describe("on the island", () => {
  const island = bind(planet, catalog);

  it("one of each stands on it with no problems: the bridge over the stream, the ramp up the bank", () => {
    const doc = showcase();
    const placed = [...itemsOf(doc), ...plantsOf(doc), ...onSurfaces(doc)].map((t) => t.type);
    expect([...new Set(placed)].sort()).toEqual(items.map((i) => i.entry.type).sort());
    const laid = pathCells(doc).map((c) => c.type);
    expect([...new Set(laid)]).toEqual(paths.map((p) => p.entry.type));
    expect(laid).toHaveLength(paths.length * PATH_ROW.size ** 2);
    expect(onSurfaces(doc).every((t) => t.on === "table")).toBe(true);
    expect(validate(doc, island)).toEqual([]);
  });

  it("refuses the bridge and the ramp on flat ground, which has no gap and no cliff", () => {
    const flat = planet.newDoc("Flat") as MapDoc;
    const { bridge, ramp } = CROSSINGS;
    putItem(flat, { id: "bridge", type: "glade:wooden-bridge", ...bridge, rot: 0 });
    putItem(flat, { id: "ramp", type: "glade:ramp", ...ramp, rot: 0 });
    const rules = validate(flat, island).map((v) => v.ruleId);
    expect(rules.sort()).toEqual(["I4", "I6"]);
    // The same spots on the showcase's ground are fine.
    const ground = showcaseGround();
    putItem(ground, { id: "bridge", type: "glade:wooden-bridge", ...bridge, rot: 0 });
    putItem(ground, { id: "ramp", type: "glade:ramp", ...ramp, rot: 0 });
    expect(validate(ground, island)).toEqual([]);
  });

  it("a plant on a path that takes no plants is a problem (L4)", () => {
    const doc = showcase();
    const slate = paths.findIndex((p) => p.entry.type === "glade:slate");
    const X = PATH_ROW.X + slate * PATH_ROW.step;
    putPlant(doc, { id: "slate-bush", type: "glade:bush", X, Y: PATH_ROW.Y });
    expect(validate(doc, island).map((v) => v.ruleId)).toEqual(["L4"]);
    // The same spot as mossy stone, which takes plants, has no problem.
    setPathAt(doc, X, PATH_ROW.Y, "glade:mossy-stone");
    expect(validate(doc, island).map((v) => v.ruleId)).toEqual([]);
  });

  it("a small thing hanging off the table's top is a problem", () => {
    const doc = showcase();
    entityLayer(doc, "onSurfaces").items.teapot = {
      id: "teapot",
      type: "glade:teapot",
      on: "table",
      x: 5,
      y: 0,
      rot: 0,
    };
    expect(validate(doc, island).map((v) => v.ruleId)).toEqual(["S2"]);
  });
});
