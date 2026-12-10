// The game contract. A game's profile (packages/games/<id>/profile) exports a GameProfile: its
// kinds and its maps. A game can have several maps (an island, the inside of a home), each a world
// of its own with its own grids, layers, rules and look, described by a MapDefinition; shared code
// only ever talks to games through these. Everything a map means by a cell, an entity or a rule
// lives behind it. A profile describes maps and never changes them: editing happens outside it, and
// the rules say what is wrong. Other shared packages extend the contract (render adds the look),
// and apps extend it again with their own needs, so it holds only what every planner needs.

import type { Bound, Catalog, KindDef, KindPattern } from "./catalog";
import type { Doc, Entity, LayerSchema } from "./doc";
import type { Rect, Space } from "./space";
import type { Rule, RuleDoc } from "./validate";

/** A game: the kinds of things it places, and its maps. */
export interface GameProfile<M extends MapDefinition = MapDefinition> {
  id: string;
  /** Ids this game had before (a rename); maps saved under them still load. */
  formerIds?: string[];
  title: string;
  /** The kinds of things the game places; each map's rules say where they may go. */
  kinds: KindDef[];
  /** The game's maps, by id. */
  maps: Record<string, M>;
  /** The map that files saved before maps had ids are. */
  defaultMap: string;
}

/** One of a game's maps: its world, what a document of it stores, its rules. */
export interface MapDefinition {
  /** The game's id. */
  game: string;
  /** The map's id within its game, e.g. "planet". */
  id: string;
  title: string;
  space: Space;
  layers: LayerSchema;
  /** Grid that selections snap to and violations are shown in. */
  selectionGrid: string;
  /** Local rules look this many cells of this grid around the region they are asked about. */
  validation: { grid: string; margin: number };
  newDoc(name: string, opts?: Record<string, unknown>, now?: Date): Doc;
  /**
   * Any stored form of a map (older versions; with refit, older geometry) to a current Doc.
   * notes say what changed or was dropped.
   */
  migrate(
    raw: Record<string, unknown>,
    opts?: { refit?: boolean; catalog?: Catalog },
  ): { doc: Doc; notes: string[] };
  /**
   * The game's kinds, which the map's rules are written for. Profiles ship no items: a catalog
   * is bound to the map (catalog.ts).
   */
  kinds: KindDef[];
  /** Problems with one catalog entry of a known kind (its fields, its model), or []. */
  entryProblems?(entry: unknown, catalog: Catalog): string[];
  /** Entries this map does not take (kinds, or entries by a field); see excludesRule. */
  excludes?: KindPattern[];
  /**
   * The entity layers that hold things placed on the map, by layer id, as the shared edits see
   * them (@glade/edit's objects). A new thing goes in the first layer that takes its entry. Left
   * out: the shared edits place nothing on this map.
   */
  objects?: Record<string, ObjectLayer>;
  /**
   * The entity layers whose things stand on another thing (a cup on a table), by layer id: the
   * field that holds that thing's id. They go with it: the shared edits take them off the map
   * with it. Left out: nothing stands on anything.
   */
  onTop?: Record<string, { field: string }>;
  /**
   * The grid layer that holds a path per cell, as the shared edits see it (@glade/edit's paths).
   * Left out: the shared edits paint no paths on this map.
   */
  paths?: PathLayer;
  rules: Rule[];
  /**
   * Values the map's rules read (a height limit, a span range), so apps can change them with
   * customizeMap. Each game documents its own.
   */
  params?: object;
  /** Every rule with its description, including informational entries. */
  rulebook(): RuleDoc[];
  /**
   * Where something a document holds sits, as rects of the map's grids: a grid layer's cell (`at`
   * is [x, y]), or an entity (its footprint, from the bound catalog; a thing placed on another
   * thing sits where that one is in `doc`). Apps that change a map use it to validate only around
   * the change (validate's region) and to highlight it.
   */
  locate(game: Bound, doc: Doc, layer: string, at: [number, number] | Entity): Rect[];
  /** Rect input (which may use shorthand grids) to a rect of the map's space. */
  rect(input: { grid: string; x: number; y: number; w?: number; h?: number }): Rect;
}

/**
 * A layer of things placed on a map: the grid they sit on, the fields that hold a thing's cell and
 * turn, and the entries it takes. A thing's footprint is where `locate` says it sits, so the
 * shared edits read sizes from the map and the catalog, never from fields of their own.
 */
export interface ObjectLayer {
  /** The grid its things sit on. A thing's cell is the top-left cell of its turned footprint. */
  grid: string;
  /** The fields that hold a thing's cell: its column and its row in `grid`. */
  at: { x: string; y: string };
  /**
   * How its things turn: the field that holds a thing's turn, and the values it takes, each step
   * the next one clockwise (`[0, 90, 180, 270]`). A thing without the field is at the first step.
   * Left out, its things don't turn.
   */
  turn?: { field: string; steps: readonly (number | string)[] };
  /** The entries it takes: any that matches one of these (a kind and its sub-kinds, or a field). */
  takes: KindPattern[];
}

/**
 * Paths on a map: a grid layer with one path type per cell, or null where there is none. Where a
 * path may lie is the local rules' to say: a local rule that a path breaks names the path's cell,
 * in this layer's grid, so the shared edits can leave that cell out.
 */
export interface PathLayer {
  /** The grid layer that holds a path's type per cell, or null. */
  layer: string;
  /** The entries that are paths: any that matches one of these (a kind and its sub-kinds, or a field). */
  takes: KindPattern[];
  /** Cut or rounded path corners, when the map has them. */
  corners?: PathCorners;
}

/** Corner shapes on paths: a grid layer of corners, each a shape or null. */
export interface PathCorners {
  /** The grid layer of corners. Its cell (x, y) is where path cells x − 1..x and y − 1..y meet. */
  layer: string;
  /** The shapes a corner can take, as stored in the layer ("cut", "round"); null is square. */
  shapes: readonly string[];
  /**
   * Whether the shape stored at corner (x, y) is one the map's rules allow there, with the paths
   * as they are in `doc` (true where none is stored). A read-only check.
   */
  allowed(game: Bound, doc: Doc, x: number, y: number): boolean;
}
