// Petit Planet's item drawer: the game's nine categories as tabs, and a card for each catalog item
// the island takes (not wall or ceiling items, wallpaper, flooring or paths), with its name, kind,
// category, tags, footprint in tiles and the model its picture is drawn from.

import { bind } from "@glade/core";
import { itemModel, petitPlanet } from "@glade/petit-planet-profile";
import {
  homeCatalog,
  ISLAND_CATEGORIES,
  islandCatalog,
  islandItems,
  islandPaths,
} from "@glade/petit-planet-profile/samples";
import { describe, expect, it } from "vitest";
import { footprintText, islandCategories, islandDrawerItems, islandModes, kindWord } from "../src";

const planet = petitPlanet.maps.planet;

/** The island bound to the sample catalog with the sample home's items in it too. */
const catalog = { entries: [...islandCatalog.entries, ...homeCatalog.entries] };
const island = bind(planet, catalog);
const homeSources = homeCatalog.entries.map((entry) => ({
  entry,
  meta: { name: entry.type, category: "other", tags: [] },
}));
const pathSources = islandPaths.map((entry) => ({
  entry,
  meta: { name: entry.type, category: "outdoor", tags: [] },
}));

describe("the island's categories", () => {
  it("are the game's nine, in tab order, with the ids packs save", () => {
    expect(islandCategories.map((c) => c.label)).toEqual([
      "Basic Furniture",
      "Functional",
      "Interior Fixtures",
      "Decorations",
      "Greenery",
      "Outdoor",
      "Facilities",
      "Plants",
      "Other",
    ]);
    expect(islandCategories.map((c) => c.id)).toEqual([...ISLAND_CATEGORIES]);
  });

  it("put the drawer in Items mode only", () => {
    expect(islandModes.filter((m) => "drawer" in m && m.drawer).map((m) => m.id)).toEqual([
      "items",
    ]);
  });
});

describe("islandDrawerItems", () => {
  it("has a card for every item the island takes, in the order given", () => {
    const cards = islandDrawerItems(island, [...islandItems, ...homeSources, ...pathSources]);
    const home = new Set(["home-picture", "home-window", "home-ceiling-lamp"]);
    const homeFloor = homeCatalog.entries.filter((e) => e.kind === "item" && !home.has(e.type));
    expect(cards.map((c) => c.id)).toEqual([
      ...islandItems.map((i) => i.entry.type),
      ...homeFloor.map((e) => e.type),
    ]);
    // Where each was given: the newest last.
    const after = islandItems.length;
    expect(cards.map((c) => c.added)).toEqual([
      ...islandItems.map((_, i) => i),
      ...homeFloor.map((e) => after + homeCatalog.entries.indexOf(e)),
    ]);
  });

  it("gives each card the item's name, kind, category, tags, size and model", () => {
    const [chair] = islandDrawerItems(island, islandItems.slice(0, 1));
    const { entry, meta } = islandItems[0];
    expect(chair).toMatchObject({
      id: entry.type,
      name: meta.name,
      kind: "Item",
      category: meta.category,
      tags: meta.tags,
      area: entry.footprint.w * entry.footprint.h,
      footprint: footprintText(entry.footprint),
    });
    expect(chair.picture.model).toEqual(itemModel(catalog, entry.type));
    expect(chair.picture.blockSize).toBeCloseTo(0.825);
    expect(chair).not.toHaveProperty("pack");
  });

  it("keeps a pack's name, for the Pack order", () => {
    const [card] = islandDrawerItems(island, [{ ...islandItems[0], pack: "Benches" }]);
    expect(card.pack).toBe("Benches");
  });

  it("leaves out what the catalog lacks, and is empty with no items", () => {
    const missing = { entry: { type: "island-gone", kind: "item" }, meta: islandItems[0].meta };
    expect(islandDrawerItems(island, [missing])).toEqual([]);
    expect(islandDrawerItems(bind(planet, { entries: [] }), [])).toEqual([]);
  });
});

describe("kindWord", () => {
  it("says a kind in a word, a pack's kind by its own part", () => {
    expect(kindWord("item")).toBe("Item");
    expect(kindWord("shrub")).toBe("Shrub");
    expect(kindWord("pack:Kp3vX8:park-bench")).toBe("Park bench");
  });
});

describe("footprintText", () => {
  it("says a footprint in tiles, halves as ½", () => {
    expect(footprintText({ w: 2, h: 2 })).toBe("1 × 1 tile");
    expect(footprintText({ w: 1, h: 1 })).toBe("½ × ½ tile");
    expect(footprintText({ w: 4, h: 3 })).toBe("2 × 1½ tiles");
    expect(footprintText({ w: 2, h: 1 })).toBe("1 × ½ tile");
    expect(footprintText({ w: 5, h: 6 })).toBe("2½ × 3 tiles");
  });
});
