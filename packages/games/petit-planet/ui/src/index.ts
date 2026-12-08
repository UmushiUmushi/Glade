// @glade/petit-planet-ui: how Petit Planet looks in Glade. Its theme (design tokens), its fonts
// (import "@glade/petit-planet-ui/fonts.css"), its hand-drawn icons and what its planner shows:
// the modes, the layer rows, the time stops, and the item drawer's categories and cards.
// Data only, never React: the shared screens draw every game with the same components.

export {
  footprintText,
  islandCategories,
  islandDrawerItems,
  kindWord,
  type DrawerSource,
  type IslandDrawerItem,
} from "./drawer";
export { petitPlanetIcons } from "./icons";
export {
  islandAreaLabel,
  islandCoords,
  islandLayers,
  islandModes,
  islandSnowSeason,
  islandTimeStops,
} from "./planner";
export { petitPlanetTheme } from "./theme";

/** The game's name, as Glade shows it. */
export const title = "Petit Planet";
