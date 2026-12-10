// @glade/petit-planet-catalog: what Glade ships for Petit Planet (its base catalog). The profile
// names the kinds and checks entries; this package holds the items, each with Glade's own model and
// its meta for the drawer, and the path types, each with its name for the Paths panel. Apps bind
// `catalog` to a map (bind, @glade/core), give `items` to the drawer and `paths` to the palette.
// Imports only the game's profile, core and render.

import type { Catalog } from "@glade/petit-planet-profile";
import { items } from "./items";
import { paths } from "./paths";

export { items, TYPE_PREFIX, type BaseItem, type CategoryId, type ItemMeta } from "./items";
export { paths, type BasePath, type PathMeta } from "./paths";

/** The base catalog: every item's entry, in the drawer's order, then every path type's. */
export const catalog: Catalog = {
  entries: [...items.map((i) => i.entry), ...paths.map((p) => p.entry)],
};
