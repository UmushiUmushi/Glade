// What the item drawer lists: a tab's items or a search's matches across every tab, sorted by
// name, newest, biggest or pack, and the count over them. Search reads the name, kind, id,
// category and tags, forgives a typo, and leaves near misses out when something matches exactly.

import { describe, expect, it } from "vitest";
import {
  DRAWER_SORTS,
  DRAWER_START,
  itemCount,
  searchItems,
  shownItems,
  shownTab,
  sortItems,
  typoDistance,
  words,
  type DrawerCategory,
  type DrawerItem,
} from "../src/drawer-items";

const CATEGORIES: DrawerCategory[] = [
  { id: "seats", label: "Seats" },
  { id: "lights", label: "Lights" },
  { id: "outside", label: "Out of Doors" },
];

const item = (
  id: string,
  name: string,
  kind: string,
  category: string,
  more: Partial<DrawerItem> = {},
): DrawerItem => ({
  id,
  name,
  kind,
  category,
  tags: [],
  added: 0,
  area: 1,
  footprint: "1 × 1 tile",
  ...more,
});

const ITEMS: DrawerItem[] = [
  item("demo-oak-chair", "Oak Chair", "Seat", "seats", { tags: ["wood"], added: 1, area: 4 }),
  item("demo-sofa", "Sofa", "Seat", "seats", { tags: ["fabric"], added: 4, area: 8 }),
  item("demo-lamp-post", "Lamp Post", "Lamp", "lights", {
    tags: ["metal"],
    added: 2,
    area: 1,
    pack: "Lantern Lights",
  }),
  item("demo-camp-fire", "Camp Fire", "Fire", "outside", { added: 3, area: 4, pack: "Camping" }),
  item("demo-swing", "Swing", "Toy", "outside", { tags: ["wood", "rope"], added: 5, area: 6 }),
];

const names = (list: DrawerItem[]) => list.map((i) => i.name);
const find = (query: string) => names(searchItems(ITEMS, CATEGORIES, query));

describe("words", () => {
  it("cut text into lower-case words without accents", () => {
    expect(words("Café-Table  du Coin")).toEqual(["cafe", "table", "du", "coin"]);
    expect(words("pack:Kp3vX8:bench")).toEqual(["pack", "kp3vx8", "bench"]);
    expect(words(" ")).toEqual([]);
  });
});

describe("typoDistance", () => {
  it("counts letters wrong, missing or extra, and two swapped as one", () => {
    expect(typoDistance("chair", "chair", 2)).toBe(0);
    expect(typoDistance("chiar", "chair", 2)).toBe(1);
    expect(typoDistance("char", "chair", 2)).toBe(1);
    expect(typoDistance("chaair", "chair", 2)).toBe(1);
    expect(typoDistance("cheer", "chair", 2)).toBe(2);
  });

  it("stops past the most it may be", () => {
    expect(typoDistance("lantern", "sofa", 1)).toBe(2);
    expect(typoDistance("abcdef", "ghijkl", 2)).toBe(3);
  });
});

describe("searchItems", () => {
  it("finds by name, kind, id, category and tags, across every tab", () => {
    expect(find("sofa")).toEqual(["Sofa"]);
    expect(find("seat")).toEqual(["Oak Chair", "Sofa"]);
    expect(find("demo-swing")).toEqual(["Swing"]);
    expect(find("doors")).toEqual(["Camp Fire", "Swing"]);
    expect(find("wood")).toEqual(["Oak Chair", "Swing"]);
  });

  it("finds words by their start, as they are typed, and needs every word", () => {
    expect(find("lam")).toEqual(["Lamp Post"]);
    expect(find("oak ch")).toEqual(["Oak Chair"]);
    expect(find("oak sofa")).toEqual([]);
  });

  it("forgives a typo: a letter wrong, missing, extra, or two swapped", () => {
    expect(find("chiar")).toEqual(["Oak Chair"]);
    expect(find("metla")).toEqual(["Lamp Post"]);
    expect(find("posst")).toEqual(["Lamp Post"]);
    expect(find("swnig")).toEqual(["Swing"]);
    expect(find("fabirc")).toEqual(["Sofa"]);
    // While typing: a typo in the start of a word.
    expect(find("cahi")).toEqual(["Oak Chair"]);
  });

  it("leaves near misses out when something matches exactly", () => {
    // "lamp" is Lamp Post's own word; Camp Fire is only one letter off.
    expect(find("lamp")).toEqual(["Lamp Post"]);
    // "camp" is Camp Fire's own word; Lamp Post is one letter off.
    expect(find("camp")).toEqual(["Camp Fire"]);
  });

  it("forgives no typo in a short word, and finds nothing for nothing", () => {
    expect(find("sfoa")).toEqual(["Sofa"]);
    expect(find("oka")).toEqual([]);
    expect(find("  ")).toEqual([]);
    expect(find("zzzz")).toEqual([]);
  });
});

describe("sortItems", () => {
  it("offers Name A–Z, Newest first, Biggest first and Pack", () => {
    expect(DRAWER_SORTS.map((s) => s.label)).toEqual([
      "Name A–Z",
      "Newest first",
      "Biggest first",
      "Pack",
    ]);
  });

  it("sorts by name, by newest, by size and by pack, then by name", () => {
    expect(names(sortItems(ITEMS, "name"))).toEqual([
      "Camp Fire",
      "Lamp Post",
      "Oak Chair",
      "Sofa",
      "Swing",
    ]);
    expect(names(sortItems(ITEMS, "newest"))).toEqual([
      "Swing",
      "Sofa",
      "Camp Fire",
      "Lamp Post",
      "Oak Chair",
    ]);
    expect(names(sortItems(ITEMS, "biggest"))).toEqual([
      "Sofa",
      "Swing",
      "Camp Fire",
      "Oak Chair",
      "Lamp Post",
    ]);
    // The game's own items first, then each pack by its name.
    expect(names(sortItems(ITEMS, "pack"))).toEqual([
      "Oak Chair",
      "Sofa",
      "Swing",
      "Camp Fire",
      "Lamp Post",
    ]);
  });
});

describe("shownItems", () => {
  it("shows every item in All, and a category's in its tab", () => {
    expect(shownItems(ITEMS, CATEGORIES, DRAWER_START)).toHaveLength(5);
    expect(names(shownItems(ITEMS, CATEGORIES, { ...DRAWER_START, tab: "outside" }))).toEqual([
      "Camp Fire",
      "Swing",
    ]);
  });

  it("shows a search's matches from every tab, whatever the tab, in the chosen order", () => {
    const view = { ...DRAWER_START, tab: "lights", query: "wood", sort: "newest" as const };
    expect(names(shownItems(ITEMS, CATEGORIES, view))).toEqual(["Swing", "Oak Chair"]);
  });

  it("shows All for a tab the game doesn't have", () => {
    const view = { ...DRAWER_START, tab: "gone" };
    expect(shownTab(view, CATEGORIES)).toBe("all");
    expect(shownItems(ITEMS, CATEGORIES, view)).toHaveLength(5);
  });
});

describe("itemCount", () => {
  it("reads 19 items, and 3 items match while searching", () => {
    expect(itemCount(19, false)).toBe("19 items");
    expect(itemCount(1, false)).toBe("1 item");
    expect(itemCount(0, false)).toBe("0 items");
    expect(itemCount(3, true)).toBe("3 items match");
    expect(itemCount(1, true)).toBe("1 item matches");
  });
});
