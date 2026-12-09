// Which of the planet's layer toggles hides a placed item: "buildings" for a building (or a kind
// under it), "items" for every other item, bridges and inclines among them. A thing on a surface
// goes with the item it stands on. Toggles only hide: the rules never read them.

import { isA, type Catalog } from "../../catalog";

/** The layer toggle that hides items of `type`. */
export function itemLayer(catalog: Catalog, type: string): "buildings" | "items" {
  return isA(catalog, type, "building") ? "buildings" : "items";
}
