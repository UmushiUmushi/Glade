// @glade/petit-planet-catalog: the items Glade ships for Petit Planet (its base catalog). The
// profile names the kinds and checks entries; this package holds the items themselves, each with
// Glade's own model and its meta for the drawer. Apps bind `catalog` to a map (bind, @glade/core)
// and give `items` to the drawer. Imports only the game's profile, core and render.

import type { Catalog } from "@glade/petit-planet-profile";
import { items } from "./items";

export { items, TYPE_PREFIX, type BaseItem, type CategoryId, type ItemMeta } from "./items";

/** The base catalog: every item's entry, in the drawer's order. */
export const catalog: Catalog = { entries: items.map((i) => i.entry) };
