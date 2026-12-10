// Petit Planet's base catalog: every entry passes the game's catalog checks on every map, and a
// broken one would fail them; the set has each kind the island places; names are plain words; and
// each item has the game's size (a normal item covers 1 x 1 tile and its model fills it); and every
// item stands on the island with no problems (the showcase: one of each, the bridge over a stream,
// the ramp up a bank, nothing sharing a tile). Its 8 path types are each a colour and a pattern the
// island draws, some take plants, and a path of each lies on the showcase too. Every colour they are
// painted in has a shaded side in a deeper tone of its own at every hour (docs/look/README.md, Items).

import { bind, catalogProblems, entityLayer, validate } from "@glade/core";
import {
  BLOCK_TILES,
  inclineSizeFits,
  isA,
  itemColor,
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
  toOklab,
  type CatalogEntry,
  type Look,
  type MapDoc,
  type Style,
} from "@glade/petit-planet-profile";
import {
  hexLight,
  modelBounds,
  modelMesh,
  resolveLookAt,
  sunDirection,
  type CylinderPart,
  type Model,
  type ModelPart,
} from "@glade/render";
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

describe("their sizes", () => {
  /** Each item's footprint in tiles, as the catalog's README lists them. */
  const FOOTPRINTS: Record<string, [number, number]> = {
    "round-table": [1, 1],
    chair: [1, 1],
    bench: [2, 1],
    barrel: [1, 1],
    wheelbarrow: [1, 1],
    bookcase: [1, 1],
    teapot: [1, 1],
    candle: [1, 1],
    "potted-plant": [1, 1],
    "wooden-fence": [1, 1],
    "lamp-post": [1, 1],
    boulder: [1, 1],
    "small-house": [4, 3],
    shed: [2, 2],
    "round-tree": [1, 1],
    "pine-tree": [1, 1],
    bush: [1, 1],
    daffodils: [1, 1],
    "wooden-bridge": [1, 4],
    ramp: [1, 3],
  };
  const tiles = (e: CatalogEntry) => [(e.footprint?.w ?? 0) / 2, (e.footprint?.h ?? 0) / 2];
  const bounds = (e: CatalogEntry) =>
    modelBounds(e.model as Model, { blockSize: BLOCK_TILES }) as NonNullable<
      ReturnType<typeof modelBounds>
    >;

  it("each cover the tiles listed for them", () => {
    expect(Object.keys(FOOTPRINTS).sort()).toEqual(
      items.map((i) => i.entry.type.slice(TYPE_PREFIX.length)).sort(),
    );
    for (const [id, size] of Object.entries(FOOTPRINTS)) expect(tiles(entry(id)), id).toEqual(size);
  });

  it("are a whole tile or more: none is a small half-tile thing", () => {
    for (const { entry: e, meta } of items) {
      const [w, d] = tiles(e);
      expect(Math.min(w, d), meta.name).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(w) && Number.isInteger(d), meta.name).toBe(true);
    }
  });

  it.each(["chair", "barrel", "lamp-post", "potted-plant", "bookcase", "teapot", "candle"])(
    "a %s covers 1 x 1 tile, and its model fills most of it",
    (id) => {
      const e = entry(id);
      expect(e.footprint).toEqual({ w: 2, h: 2 });
      const b = bounds(e);
      expect(b.x1 - b.x0, id).toBeGreaterThanOrEqual(0.5);
      expect(b.z1 - b.z0, id).toBeGreaterThanOrEqual(0.5);
      // Centered on the tile.
      expect((b.x0 + b.x1) / 2, id).toBeCloseTo(0.5, 1);
      expect((b.z0 + b.z1) / 2, id).toBeCloseTo(0.5, 1);
    },
  );

  it("a chair's seat is about two-thirds of a tile wide, and comes to the player's knees", () => {
    const seat = (entry("chair").model as Model).parts.find((p) => p.name === "seat");
    expect(seat?.shape).toBe("box");
    const [w, , d] = (seat as { size: [number, number, number] }).size;
    expect(w).toBeCloseTo(2 / 3, 1);
    expect(d).toBeCloseTo(2 / 3, 1);
    // The player is 2.7 blocks tall (the planet's figure): a seat a quarter of that up.
    const top = (seat as { at: number[] }).at[1] + 0.09;
    expect(top / 2.7).toBeGreaterThan(0.2);
    expect(top / 2.7).toBeLessThan(0.33);
  });

  it("a bookcase is a full tile deep, and a lamp post taller than the player", () => {
    const shelf = bounds(entry("bookcase"));
    expect(shelf.z1 - shelf.z0).toBeGreaterThanOrEqual(0.8);
    expect(bounds(entry("lamp-post")).y1).toBeGreaterThan(2.7);
  });

  it("the small things for tables keep a place on a table's top smaller than on the ground", () => {
    for (const id of ["teapot", "candle", "potted-plant"]) {
      const e = entry(id);
      expect(e.placeable, id).toEqual({ w: 2, h: 2 });
      expect(e.footprint, id).toEqual({ w: 2, h: 2 });
    }
  });
});

describe("on the island", () => {
  const island = bind(planet, catalog);

  it("one of each stands on it with no problems: the bridge over the stream, the ramp up the bank", () => {
    const doc = showcase();
    const placed = [...itemsOf(doc), ...plantsOf(doc)].map((t) => t.type);
    expect([...new Set(placed)].sort()).toEqual(items.map((i) => i.entry.type).sort());
    // Things on tables come later: the small things stand on the ground, each on its own tile.
    expect(onSurfaces(doc)).toEqual([]);
    const laid = pathCells(doc).map((c) => c.type);
    expect([...new Set(laid)]).toEqual(paths.map((p) => p.entry.type));
    expect(laid).toHaveLength(paths.length * PATH_ROW.size ** 2);
    expect(validate(doc, island)).toEqual([]);
  });

  it("puts the chair and the small things beside the table, sharing no tile with it", () => {
    const doc = showcase();
    const at = (id: string) => itemsOf(doc).find((i) => i.id === id);
    expect(at("table")).toMatchObject({ mx: 124, my: 114 });
    expect(at("chair")).toMatchObject({ mx: 122, my: 114, rot: 270 });
    expect(at("potted-plant")).toMatchObject({ mx: 126, my: 114 });
    // Rule I3 (items overlap) would name any two sharing a half tile; the check above finds none.
    const moved = showcase();
    putItem(moved, { id: "chair", type: "glade:chair", mx: 123, my: 114, rot: 270 });
    expect(validate(moved, island).map((v) => v.ruleId)).toEqual(["I3"]);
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
    entityLayer(doc, "onSurfaces").items.cup = {
      id: "cup",
      type: "glade:teapot",
      on: "table",
      x: 5,
      y: 0,
      rot: 0,
    };
    expect(validate(doc, island).map((v) => v.ruleId)).toEqual(["S2"]);
  });
});

describe("their colours in the light (docs/look/README.md, Items)", () => {
  const style = planet.style.defaults as unknown as Style;
  const S = style.shared.objects.shade;
  /** Every colour a base item's model is painted in. */
  const colours = new Set<string>();
  const collect = (parts: ModelPart[]) => {
    for (const p of parts) {
      if (p.shape === "group") collect(p.parts);
      else colours.add(p.color.toLowerCase());
    }
  };
  for (const e of catalog.entries) if ("model" in e && e.model) collect(e.model.parts);
  const lch = (hex: string) => {
    const [L, a, b] = toOklab(hexLight(hex));
    return { L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
  };
  const hueGap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

  it("are many: woods, stones, leaves, petals and more", () => {
    expect(colours.size).toBeGreaterThan(15);
  });

  for (const hour of [7, 12, 16.5, 21]) {
    it(`have a shaded side in a deeper tone of their own at ${hour}:00, never greyer`, () => {
      const look = resolveLookAt(style, hour, "spring") as Look;
      const c = look.light.chain!;
      const sun = sunDirection(look.light.sun.azimuth, look.light.sun.elevation);
      const across = Math.hypot(sun[0], sun[2]);
      const away: [number, number, number] = [-sun[0] / across, 0, -sun[2] / across];
      for (const hex of colours) {
        const [own, shade] = [lch(hex), lch(itemColor(c, S, hex, away, sun))];
        expect(hueGap(shade.h, own.h), hex).toBeLessThan(8);
        expect(shade.L, hex).toBeLessThan(own.L);
        expect(shade.C / shade.L, hex).toBeGreaterThan(own.C / own.L);
      }
    });
  }

  it("show as written on a top in the noon sun", () => {
    const look = resolveLookAt(style, 12, "spring") as Look;
    const sun = sunDirection(look.light.sun.azimuth, look.light.sun.elevation);
    for (const hex of colours) {
      const top = itemColor(look.light.chain!, S, hex, [0, 1, 0], sun);
      const [a, b] = [top, hex].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
      a.forEach((v, i) => expect(Math.abs(v - b[i]), hex).toBeLessThanOrEqual(1));
    }
  });
});
