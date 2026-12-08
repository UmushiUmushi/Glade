// What Petit Planet's item drawer shows (docs/planner/screen.md, Items mode: the item drawer): the
// game's categories as the tabs after All, and a card for each catalog item the open map takes,
// with its name, its kind in a word, its category and tags (what search reads), its footprint in
// tiles, and the model its picture is drawn from. A map's `excludes` keep items off it: wall and
// ceiling items, wallpaper and flooring stay out of the island's drawer. Paths are not items.

import { excludedBy, type Bound, type MapDefinition } from "@glade/core";
import {
  BLOCK_TILES,
  catalogEntry,
  itemModel,
  type Catalog,
  type CatalogEntry,
} from "@glade/petit-planet-profile";

/** The game's categories, one level, in tab order (roadmap Q-5): ids as packs save them. */
export const islandCategories = [
  { id: "basic-furniture", label: "Basic Furniture" },
  { id: "functional", label: "Functional" },
  { id: "interior-fixtures", label: "Interior Fixtures" },
  { id: "decorations", label: "Decorations" },
  { id: "greenery", label: "Greenery" },
  { id: "outdoor", label: "Outdoor" },
  { id: "facilities", label: "Facilities" },
  { id: "plants", label: "Plants" },
  { id: "other", label: "Other" },
] as const;

/** An item as a catalog or a pack gives it: its entry (the profile's), and its meta (Glade's). */
export interface DrawerSource {
  entry: { type: string; kind: string };
  meta: { name: string; category: string; tags: readonly string[] };
  /** The pack's name, for an item from a pack. */
  pack?: string;
}

/** A card in the drawer: what the planner's ItemDrawer takes (DrawerItem). */
export interface IslandDrawerItem {
  id: string;
  name: string;
  kind: string;
  category: string;
  tags: readonly string[];
  pack?: string;
  added: number;
  area: number;
  footprint: string;
  picture: { model: ReturnType<typeof itemModel>; blockSize: number };
}

/** A kind in a word for people: "item", "shrub", a pack's "pack:Kp3vX8:park-bench" → "Park bench". */
export function kindWord(kind: string): string {
  const own = kind.slice(kind.lastIndexOf(":") + 1).replaceAll("-", " ");
  return own.charAt(0).toUpperCase() + own.slice(1);
}

/** Half tiles in tiles: 1 → "½", 2 → "1", 3 → "1½". */
function tiles(halves: number): string {
  const whole = Math.floor(halves / 2);
  if (halves % 2 === 0) return String(whole);
  return whole ? `${whole}½` : "½";
}

/** A footprint (in half tiles) in tiles: "1 × 1 tile", "2 × 1½ tiles", "½ × ½ tile". */
export function footprintText(footprint: CatalogEntry["footprint"]): string {
  const area = (footprint.w * footprint.h) / 4;
  return `${tiles(footprint.w)} × ${tiles(footprint.h)} ${area > 1 ? "tiles" : "tile"}`;
}

/**
 * The cards for the drawer on `map`: each of `items` that is an item (a plant, item, bridge or
 * incline in `map`'s catalog) and that the map takes, in the order given (the newest last).
 */
export function islandDrawerItems(
  map: Bound<MapDefinition, Catalog>,
  items: readonly DrawerSource[],
): IslandDrawerItem[] {
  const out: IslandDrawerItem[] = [];
  for (const [added, { entry, meta, pack }] of items.entries()) {
    const e = catalogEntry(map.catalog, entry.type);
    if (!e || excludedBy(map, e.type)) continue;
    out.push({
      id: e.type,
      name: meta.name,
      kind: kindWord(e.kind),
      category: meta.category,
      tags: meta.tags,
      ...(pack ? { pack } : {}),
      added,
      area: e.footprint.w * e.footprint.h,
      footprint: footprintText(e.footprint),
      picture: { model: itemModel(map.catalog, e.type), blockSize: BLOCK_TILES },
    });
  }
  return out;
}
