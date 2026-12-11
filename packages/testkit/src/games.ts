// Every game profile, with samples for each of its maps: the made-up items a map's sample maps use
// (profiles ship no items) and those maps. The contract tests and the render goldens read this
// list. Add a game here when it is added under packages/games/, and samples for each new map.

import {
  bind,
  loadMap,
  type Bound,
  type CatalogItem,
  type Doc,
  type GameProfile,
} from "@glade/core";
import { fixture } from "@glade/fixture-profile";
import { maps as fixtureMaps, things } from "@glade/fixture-profile/samples";
import { cellRuleText } from "@glade/fixture-ui";
import { catalog as petitPlanetCatalog } from "@glade/petit-planet-catalog";
import { petitPlanet, type Catalog } from "@glade/petit-planet-profile";
import {
  demoCatalog,
  homeCatalog,
  islandCatalog,
  LAWN_SHOT_10,
  LAWN_SHOT_14,
  LAWN_SHOT_5,
  lawnCatalog,
  lawnMap,
  maps,
  testLawnStyle,
  modelsCatalog,
  showroomMap,
} from "@glade/petit-planet-profile/samples";
import type { ReferencePose, RenderableMap, Style } from "@glade/render";
import { islandRuleText, petitPlanetIcons, petitPlanetTheme } from "@glade/petit-planet-ui";
import type { RuleTextTable } from "@glade/planner";
import type { GameIcons, Theme } from "@glade/ui";

/** The calibration lawn's made and changed date, so it is the same map every time. */
const LAWN_DATE = new Date("2026-12-01T00:00:00Z");

/** A map bound to a catalog: what the tests and the render goldens work with. */
export type Shown = Bound<RenderableMap>;

export interface MapSamples {
  /** Made-up items the demo map uses. */
  items: CatalogItem[];
  /** The demo map, for the map bound to a catalog with `items`. */
  demo(map: Shown): Doc;
  /** The showroom: made-up items to show, and a map laying out a catalog. */
  showroom?: { items: CatalogItem[]; map: (map: Shown) => Doc };
  /** A real-size map with its own made-up catalog, for speed, views and development. */
  large?: { items: CatalogItem[]; map: () => Doc };
  /**
   * The game's calibration lawn, with its own made-up items: where the reference shots of the 3D
   * look were taken (docs/look/README.md), to stand the walk view's figure there and compare.
   * `test`: the map's style as the flat test lawn's, one green all over, the noon sun `elevation`
   * degrees up: what the check values of docs/look/README.md are measured on.
   */
  lawn?: {
    items: CatalogItem[];
    map: () => Doc;
    test?: (style: Style, elevation?: number) => Style;
    /**
     * Where reference shots were taken that Walk's own camera cannot frame (it does not tilt), as
     * poses for a capture, by the shot's number.
     */
    poses?: Record<number, ReferencePose>;
  };
}

export interface GameSamples {
  /** The game as its profile exports it: kinds and maps, no catalog. */
  game: GameProfile<RenderableMap>;
  /** How the game looks in Glade (its ui package), once it has one. */
  ui?: { theme: Theme; icons: GameIcons };
  /** The items Glade ships for the game (its catalog package), once it has one. */
  catalog?: { entries: CatalogItem[] };
  /**
   * Each map's rules in plain words (its ui package), by map id: every map the planner opens has
   * them (the default map at least), for the problems chip.
   */
  ruleText: Record<string, RuleTextTable>;
  /** Samples for each of the game's maps, by map id. */
  maps: Record<string, MapSamples>;
}

export const games: Record<string, GameSamples> = {
  "petit-planet": {
    game: petitPlanet,
    ui: { theme: petitPlanetTheme, icons: petitPlanetIcons },
    catalog: petitPlanetCatalog,
    // Homes come after 1.0: the planner opens the island only.
    ruleText: { planet: islandRuleText },
    maps: {
      planet: {
        items: demoCatalog.entries,
        demo: () => loadMap(maps.demo, petitPlanet),
        showroom: {
          items: modelsCatalog.entries,
          map: (map) => showroomMap(map.catalog as Catalog),
        },
        large: { items: islandCatalog.entries, map: () => loadMap(maps.island, petitPlanet) },
        lawn: {
          items: lawnCatalog.entries,
          map: () => lawnMap(LAWN_DATE),
          test: (style, elevation) => testLawnStyle(style as never, elevation) as Style,
          poses: { 5: LAWN_SHOT_5, 10: LAWN_SHOT_10, 14: LAWN_SHOT_14 },
        },
      },
      interior_home_1_10: {
        items: homeCatalog.entries,
        demo: () => loadMap(maps.interior_home_1_10, petitPlanet),
      },
      interior_home_1_8: {
        items: homeCatalog.entries,
        demo: () => loadMap(maps.interior_home_1_8, petitPlanet),
      },
    },
  },
  _fixture: {
    game: fixture,
    ruleText: { board: cellRuleText, sheet: cellRuleText },
    maps: {
      board: { items: things.entries, demo: () => loadMap(fixtureMaps.demo, fixture) },
      sheet: { items: things.entries, demo: () => loadMap(fixtureMaps.sheet, fixture) },
    },
  },
};

/** Every map of every game, with its samples. */
export function allMaps(): {
  game: GameProfile<RenderableMap>;
  map: RenderableMap;
  samples: MapSamples;
}[] {
  return Object.values(games).flatMap(({ game, maps }) =>
    Object.values(game.maps).map((map) => ({ game, map, samples: maps[map.id] })),
  );
}

/** A map bound to its sample items, plus any others. */
export function bound(map: RenderableMap, samples: MapSamples, extra: CatalogItem[] = []): Shown {
  return bind(map, { entries: [...samples.items, ...extra] });
}
