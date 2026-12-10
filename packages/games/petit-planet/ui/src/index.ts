// @glade/petit-planet-ui: how Petit Planet looks in Glade. Its theme (design tokens), its fonts
// (import "@glade/petit-planet-ui/fonts.css"), its hand-drawn icons and what its planner shows:
// the modes, the layer rows, the time stops, the item drawer's categories and cards, the Paths
// panel's swatches, and each
// map's rules in plain words for the problems chip.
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
  islandPaletteLabel,
  islandPathSwatches,
  pathSwatchPicture,
  type IslandSwatch,
  type IslandSwatchShape,
  type PathSource,
} from "./palette";
export {
  islandAreaLabel,
  islandAreaNames,
  islandCoords,
  islandLayers,
  islandModes,
  islandSnowSeason,
  islandTimeStops,
} from "./planner";
export { islandRuleText, type RuleText } from "./maps/planet/rule-text";
export { petitPlanetTheme } from "./theme";

/** The game's name, as Glade shows it. */
export const title = "Petit Planet";
