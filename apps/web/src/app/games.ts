// The game registry, for the screens (docs/architecture.md, What each game gives Glade). Each entry
// joins a game's packages up for the shared screens: its name, its look, and what its planner
// opens. Its other half, game-edits.ts, lists the same games for the editor worker, which has no
// screen; no other file in the app lists games. Games not ready yet are listed by name only, so the home page
// and the game picker can show them as "Soon". The made-up test game is here too, so its planner
// opens at /_fixture/planner (its sheet at ?map=sheet), but the home page and the game picker
// don't offer it: it is for checking Glade, not for planning.

import { bind, type Bound, type Doc } from "@glade/core";
import { fixture } from "@glade/fixture-profile";
import {
  cellCoords,
  cellLayers,
  cellModes,
  cellRuleText,
  cellTimeStops,
  title as fixtureTitle,
} from "@glade/fixture-ui";
import {
  catalog as petitPlanetCatalog,
  items as petitPlanetItems,
  paths as petitPlanetPaths,
} from "@glade/petit-planet-catalog";
import { landLevels } from "@glade/petit-planet-edit";
import { petitPlanet } from "@glade/petit-planet-profile";
import {
  islandAreaNames,
  islandCategories,
  islandCoords,
  islandDrawerItems,
  islandLayers,
  islandModes,
  islandPaletteLabel,
  islandPathSwatches,
  islandRuleText,
  islandSnowSeason,
  islandTimeStops,
  petitPlanetIcons,
  petitPlanetTheme,
  title as petitPlanetTitle,
} from "@glade/petit-planet-ui";
import type {
  DrawerCategory,
  DrawerItem,
  LayerRow,
  LevelPaint,
  ModeDef,
  RuleTextTable,
  Swatch,
  TimeStopName,
} from "@glade/planner";
import "@glade/petit-planet-ui/fonts.css";
import type { AreaNames, RenderableMap } from "@glade/render";
import type { GameIcons, Theme } from "@glade/ui";

export interface GladeGame {
  /** The game's id, as in its URLs: /<id>/planner. */
  id: string;
  /** Its name: "Petit Planet". */
  title: string;
  /** Its look: tokens and fonts (null: Glade's own, for a game that isn't ready). */
  theme: Theme | null;
  /** Its own drawings, by icon id. */
  icons?: GameIcons;
  /** Its small logo's icon id, for the rail's game button. */
  logo?: string;
  /** What its planner opens; null for a game that isn't ready yet ("Soon"). */
  planner: GamePlanner | null;
  /**
   * Its maps, by the map's id, each opened with `?map=<id>`: /_fixture/planner?map=sheet. None
   * for a game whose planner opens only one map.
   */
  maps?: Readonly<Record<string, GamePlanner>>;
  /** A game for checking Glade (the test game): it opens by its address, but no list offers it. */
  test?: boolean;
}

export interface GamePlanner {
  /** The map a new plan starts on, bound to the game's catalog. */
  map: Bound<RenderableMap>;
  /** The name a new map of it starts with: "Island". */
  name: string;
  /** A new, empty map of it. */
  newDoc(): Doc;
  /** The side panel's layer rows for that map. */
  layers: readonly LayerRow[];
  /** The time of day's stops: a name and sky colour for each of the look's presets. */
  timeStops: readonly TimeStopName[];
  /** The look's season that Snow turns on; none for a map without one. */
  snowSeason?: string;
  /** The viewport modes, in key order (1, 2, 3…); none for a map without modes. */
  modes: readonly ModeDef[];
  /** Where a map point is, in the mode's words, for the coordinates pill. */
  coords?: (mode: string, doc: Doc, p: { x: number; y: number }) => string | null;
  /**
   * How the map's areas are named: each row (down the west side), each column (along the south
   * side) and each area ("Area C3"). Rows letters and columns numbers when left out.
   */
  areaNames?: AreaNames;
  /** The map's rules in plain words, by rule id: what the problems chip says when one refuses. */
  ruleText: RuleTextTable;
  /**
   * What the item drawer shows, in the modes that have it (ModeDef.drawer): the game's categories
   * and a card for each catalog item the map takes.
   */
  drawer?: { categories: readonly DrawerCategory[]; items: readonly DrawerItem[] };
  /**
   * What the palette shows, in the modes that have it (ModeDef.palette): its name for screen
   * readers and a swatch for each of the catalog's path types the map takes.
   */
  palette?: { label: string; swatches: readonly Swatch[] };
  /**
   * The modes whose Brush raises and whose Eraser lowers one layer (ModeDef.paint.raises), by
   * mode id: the game's one-layer painting there (its blocks, their levels and its op).
   */
  levels?: Readonly<Record<string, LevelPaint>>;
}

/** What a game's planner opens: its first map, or the map `?map=` names; null if there is none. */
export function plannerOf(game: GladeGame, map?: string): GamePlanner | null {
  if (map === undefined) return game.planner;
  return game.maps && Object.hasOwn(game.maps, map) ? game.maps[map] : null;
}

/** The games a list offers to people: every game but the test game. */
export function listed(games: readonly GladeGame[]): GladeGame[] {
  return games.filter((g) => !g.test);
}

/** The island, bound to the game's base catalog: the worker's rules and the drawer read it. */
const island = bind(petitPlanet.maps[petitPlanet.defaultMap], petitPlanetCatalog);

/** One of the test game's maps in the planner: both share its layer rows, look and coordinates. */
function fixturePlanner(renderable: RenderableMap, name: string): GamePlanner {
  const map = bind(renderable, { entries: [] });
  return {
    map,
    name,
    newDoc: () => map.newDoc(name),
    layers: cellLayers,
    timeStops: cellTimeStops,
    modes: cellModes,
    coords: cellCoords,
    ruleText: cellRuleText,
  };
}

/** The test game's maps, by id; a new one is named after its map: "Board", "Sheet". */
const fixtureMaps: Record<string, GamePlanner> = Object.fromEntries(
  Object.entries(fixture.maps).map(([id, map]) => [
    id,
    fixturePlanner(map, id[0].toUpperCase() + id.slice(1)),
  ]),
);

export const games: readonly GladeGame[] = [
  {
    id: petitPlanet.id,
    title: petitPlanetTitle,
    theme: petitPlanetTheme,
    icons: petitPlanetIcons,
    logo: "planet",
    planner: {
      map: island,
      name: "Island",
      newDoc: () => island.newDoc("Island"),
      layers: islandLayers,
      timeStops: islandTimeStops,
      snowSeason: islandSnowSeason,
      modes: islandModes,
      coords: islandCoords,
      areaNames: islandAreaNames,
      ruleText: islandRuleText,
      drawer: { categories: islandCategories, items: islandDrawerItems(island, petitPlanetItems) },
      palette: {
        label: islandPaletteLabel,
        swatches: islandPathSwatches(island, petitPlanetPaths),
      },
      levels: { cliffs: landLevels },
    },
  },
  { id: "palworld", title: "Palworld", theme: null, planner: null },
  { id: "stardew-valley", title: "Stardew Valley", theme: null, planner: null },
  {
    id: fixture.id,
    title: fixtureTitle,
    // Glade's own look and icons: the test game has none of its own.
    theme: null,
    planner: fixtureMaps[fixture.defaultMap],
    maps: fixtureMaps,
    test: true,
  },
];
