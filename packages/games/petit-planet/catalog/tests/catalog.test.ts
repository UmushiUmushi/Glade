// Petit Planet's base catalog: every entry passes the game's catalog checks on every map, and a
// broken one would fail them; the set has each kind the island places; names are plain words; and
// every item stands on the island with no problems (the showcase: one of each, the bridge over a
// stream, the ramp up a bank, small things on the table).

import { bind, catalogProblems, entityLayer, validate } from "@glade/core";
import {
  BLOCK_TILES,
  inclineSizeFits,
  isA,
  itemsOf,
  onSurfaces,
  petitPlanet,
  planet,
  plantsOf,
  putItem,
  type CatalogEntry,
  type MapDoc,
} from "@glade/petit-planet-profile";
import { modelMesh, type CylinderPart } from "@glade/render";
import { describe, expect, it } from "vitest";
import { catalog, items, TYPE_PREFIX } from "../src";
import { CROSSINGS, showcase, showcaseGround } from "../showcase";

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
    expect(catalog.entries).toEqual(items.map((i) => i.entry));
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

describe("the ramp", () => {
  // At rotation 0 its high end is north (z = 0); the cliff's face is half a tile in (z = 0.5).
  const ramp = entry("ramp");
  const parts = (ramp.model?.parts ?? []) as CylinderPart[];
  const logs = parts.filter((p) => p.name?.startsWith("log"));
  /** A log's middle and its underside, in tiles up from the low ground. */
  const middle = (log: CylinderPart) => log.at[1] * BLOCK_TILES;
  const under = (log: CylinderPart) => middle(log) - log.radius;

  it("is one tile across and three long, as the game's inclines are", () => {
    expect(ramp.footprint).toEqual({ w: 2, h: 6 });
    expect(inclineSizeFits(ramp.footprint, planet.params.inclineLength)).toBe(true);
  });

  it("is logs laid crosswise, each about a tile long, in a line from the foot to the top", () => {
    expect(logs.length).toBeGreaterThanOrEqual(10);
    for (const log of logs) {
      expect(log.rotate).toEqual([0, 0, -90]); // lying down, along x: across the ramp
      expect(log.height * BLOCK_TILES).toBeCloseTo(0.92);
    }
    const zs = logs.map((l) => l.at[2]);
    expect(zs).toEqual([...zs].sort((a, b) => a - b));
    expect(zs[0]).toBeLessThan(0.25); // the top end, on the cap
    expect(zs.at(-1)).toBeGreaterThan(2.75); // the foot
  });

  it("rests its foot on the low ground and its top half tile on the cliff top, one block up", () => {
    expect(under(logs.at(-1) as CylinderPart)).toBeCloseTo(0, 1);
    const onCap = logs.filter((l) => l.at[2] + l.radius <= 0.5);
    expect(onCap.length).toBeGreaterThanOrEqual(2);
    for (const log of onCap) expect(under(log)).toBeCloseTo(BLOCK_TILES);
  });

  it("is one run into the cliff top: level with the cap at the face, then down with no step", () => {
    const heights = logs.map(middle);
    // From the top end down: never rising, never dropping by more than a log's radius at once.
    for (let k = 1; k < heights.length; k++) {
      expect(heights[k]).toBeLessThanOrEqual(heights[k - 1] + 1e-9);
      expect(heights[k - 1] - heights[k]).toBeLessThan(logs[k].radius);
    }
    // The first log past the face is still at the cap's height (within a hundredth of a tile).
    const past = logs.find((l) => l.at[2] > 0.5) as CylinderPart;
    expect(heights[0] - middle(past)).toBeLessThan(0.01);
  });

  it("has posts on the low ground against the face, carrying the logs where they cross it", () => {
    const posts = parts.filter((p) => p.name === "post");
    expect(posts).toHaveLength(2);
    const past = logs.find((l) => l.at[2] > 0.5) as CylinderPart;
    for (const post of posts) {
      expect(post.at[1]).toBe(0);
      expect(post.at[2] - post.radius).toBeGreaterThan(0.5); // just off the face
      expect(post.at[2] - post.radius).toBeLessThan(0.55);
      expect(post.height * BLOCK_TILES).toBeCloseTo(under(past), 1);
    }
  });
});

describe("on the island", () => {
  const island = bind(planet, catalog);

  it("one of each stands on it with no problems: the bridge over the stream, the ramp up the bank", () => {
    const doc = showcase();
    const placed = [...itemsOf(doc), ...plantsOf(doc), ...onSurfaces(doc)].map((t) => t.type);
    expect([...new Set(placed)].sort()).toEqual(catalog.entries.map((e) => e.type).sort());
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
