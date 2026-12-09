// Buildings and the other items each hide by their own layer toggle (layers.ts): "buildings" for
// a building or a kind under it, "items" for every other item, bridges and inclines among them,
// and a thing on a table with its table. Hidden, they are drawn as if they were not there, in the
// plan and in 3D, and they still count for the rules.

import { bind, entityLayer, validate } from "@glade/core";
import { resolveLook, type InstancesSpec } from "@glade/render";
import { describe, expect, it } from "vitest";
import { planet, type Catalog } from "../../src";
import type { Item, MapDoc } from "../../src/maps/planet/model";
import { itemLayer } from "../../src/maps/planet/layers";
import { plan } from "../../src/maps/planet/render2d";
import type { OnSurface } from "../../src/surfaces";
import { testCatalog } from "../../samples";
import { recordCanvas } from "../canvas";
import { addItems, blankMap } from "./helpers";

/** The test items, and a kind of the app's own under building with one entry of it. */
const catalog: Catalog = {
  ...testCatalog,
  kinds: [{ kind: "cottage", parent: "building", description: "A small house." }],
  entries: [
    ...testCatalog.entries,
    {
      type: "little-cottage",
      kind: "cottage",
      footprint: { w: 6, h: 6 },
      shape: "block",
      glyph: "c",
    },
  ],
};
const game = bind(planet, catalog);

const at = (id: string, type: string, mx: number, my: number): Item => ({
  id,
  type,
  mx,
  my,
  rot: 0,
});

/** The houses: a building, and a cottage (a kind under building). */
const houses = () => [at("h1", "house", 60, 60), at("h2", "little-cottage", 76, 60)];
/** Everything else: a bench, two fence pieces that link, a bridge, an incline and a table. */
const others = () => [
  at("b1", "bench", 110, 110),
  at("f1", "fence", 120, 110),
  at("f2", "fence", 122, 110),
  at("r1", "bridge-1x4", 130, 110),
  at("s1", "incline-1x2", 140, 110),
  at("t1", "table-2x2", 150, 110),
];

/** A fresh map with `items`, and a cup on the table when the table is there. */
function mapOf(items: Item[]): MapDoc {
  const map = addItems(blankMap(), ...items);
  if (items.some((i) => i.id === "t1")) {
    entityLayer<OnSurface>(map, "onSurfaces").items.c1 = {
      id: "c1",
      type: "cup",
      on: "t1",
      x: 4,
      y: 4,
      rot: 0,
    };
  }
  return map;
}
const everything = () => mapOf([...houses(), ...others()]);

const ALL = {
  heights: true,
  water: true,
  paths: true,
  plants: true,
  buildings: true,
  items: true,
  landmarks: true,
};
const NO_BUILDINGS = { ...ALL, buildings: false };
const NO_FURNITURE = { ...ALL, items: false };

/** What the plan draws, every call in order, over the whole place the items stand. */
function drawn(map: MapDoc, layers: Record<string, boolean>): string[] {
  const { ctx, log, offscreen } = recordCanvas();
  offscreen(() => plan.draw(ctx, map, game, layers, { x: 20, y: 20, w: 70, h: 50 }, 8));
  return log;
}

/** The 3D objects chunk's instance specs on one layer toggle. */
function specs(map: MapDoc, layer: string): InstancesSpec[] {
  const look = resolveLook(game.style.defaults);
  return game.views
    .scene!.buildChunk(map, game, look, "objects")
    .filter((s): s is InstancesSpec => s.kind === "instances" && s.layer === layer);
}

describe("the layer an item hides with", () => {
  it("is buildings for a building and a kind under it, items for the rest", () => {
    expect(itemLayer(catalog, "house")).toBe("buildings");
    expect(itemLayer(catalog, "little-cottage")).toBe("buildings");
    for (const type of ["bench", "fence", "bridge-1x4", "incline-1x2", "table-2x2", "cup"]) {
      expect(itemLayer(catalog, type), type).toBe("items");
    }
  });

  it("is what the map's UI says hides each thing (thingLayer), a cup with its table", () => {
    const map = everything();
    const of = (layer: string, id: string) =>
      planet.ui.thingLayer!(map, game, layer, entityLayer(map, layer).items[id]);
    expect(of("items", "h1")).toBe("buildings");
    expect(of("items", "h2")).toBe("buildings");
    expect(of("items", "b1")).toBe("items");
    expect(of("onSurfaces", "c1")).toBe("items");
    const plant = { id: "p1", type: "bush", X: 3, Y: 3 };
    expect(planet.ui.thingLayer!(map, game, "plants", plant)).toBe("plants");
    expect(planet.ui.thingLayer!(map, game, "terrain", plant)).toBe("");
  });

  it("is a toggle the map has, on at the start", () => {
    const toggles = planet.ui.layerNames();
    expect(toggles.find((l) => l.id === "buildings")).toMatchObject({ default: true });
    expect(toggles.find((l) => l.id === "items")).toMatchObject({ default: true });
  });
});

describe("in the plan", () => {
  it("draws every item while both toggles are on", () => {
    expect(drawn(everything(), ALL)).not.toEqual(drawn(mapOf(others()), ALL));
    expect(drawn(everything(), ALL)).not.toEqual(drawn(mapOf(houses()), ALL));
  });

  it("with buildings hidden, draws the rest as if there were no houses", () => {
    expect(drawn(everything(), NO_BUILDINGS)).toEqual(drawn(mapOf(others()), ALL));
  });

  it("with the other items hidden, draws the houses alone", () => {
    expect(drawn(everything(), NO_FURNITURE)).toEqual(drawn(mapOf(houses()), ALL));
  });
});

describe("in 3D", () => {
  it("puts the houses on the buildings toggle and the rest on items", () => {
    expect(specs(everything(), "buildings")).toEqual(specs(mapOf(houses()), "buildings"));
    expect(specs(everything(), "items")).toEqual(specs(mapOf(others()), "items"));
    expect(specs(mapOf(others()), "buildings")).toEqual([]);
    expect(specs(mapOf(houses()), "items")).toEqual([]);
  });

  it("keeps a cup on its table's toggle", () => {
    const count = (s: InstancesSpec[]) => s.reduce((n, x) => n + x.colors.length, 0);
    const withCup = count(specs(everything(), "items"));
    const map = everything();
    delete entityLayer<OnSurface>(map, "onSurfaces").items.c1;
    expect(withCup).toBeGreaterThan(count(specs(map, "items")));
  });
});

describe("a hidden house", () => {
  it("still counts for the rules: a bench on it breaks I3, though nothing draws the house", () => {
    const map = mapOf([...houses(), at("b9", "bench", 62, 62)]);
    expect(drawn(map, NO_BUILDINGS)).toEqual(drawn(mapOf([at("b9", "bench", 62, 62)]), ALL));
    // The rules read the map alone: the layer toggles are no input to them.
    expect(validate(map, game).map((v) => `${v.ruleId}: ${v.message}`)).toContain(
      "I3: house h1 overlaps bench b9 on 8 minor cell(s)",
    );
  });
});
