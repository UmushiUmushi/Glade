// The Place tool: an item card in hand (docs/planner/behaviour.md, Placing, pasting and Move).
// What it knows of the card is worked out once, when the card is taken: the entity layer that takes
// its item (the map's `objects`), that layer's grid, and the size of the item's footprint there.
// From those, where a thing would stand under the pointer is pure arithmetic: its footprint's
// middle as near the pointer as the grid allows (snapped to half tiles, for an item on the
// island). The see-through copy and the click use the same cell, so what shows is what is placed.

import { gridDef, type Bound, type Doc, type Entity, type ObjectLayer } from "@glade/core";
import { footprintOf, objectLayerFor } from "@glade/edit";

/** What the Place tool knows of the card in hand. */
export interface PlaceTool {
  /** The catalog entry it places. */
  type: string;
  /** The entity layer that takes it, and how that layer places and turns things. */
  layer: string;
  spec: ObjectLayer;
  /** Where the layer's grid starts and how big its cells are, in world units. */
  origin: readonly [number, number];
  cell: readonly [number, number];
  /** How many cells the grid has across and down. */
  grid: { w: number; h: number };
  /** The footprint, unturned, in cells of that grid. */
  size: { w: number; h: number };
}

/** The id the see-through copy carries: it is never on the map. */
export const GHOST_ID = "\u0000ghost";

/**
 * The Place tool for a card whose item is `type`, on a map: null when no entity layer of the map
 * takes it (the drawer shows only items the map takes, so a card always has one).
 */
export function placeTool(game: Bound, doc: Doc, type: string): PlaceTool | null {
  const layer = objectLayerFor(game, type);
  const spec = layer ? game.objects?.[layer] : undefined;
  if (!layer || !spec) return null;
  const def = gridDef(game.space, spec.grid);
  const grid = { w: def.size[0], h: def.size[1] };
  const tool = {
    type,
    layer,
    spec,
    origin: def.origin,
    cell: def.cell,
    grid,
    size: { w: 1, h: 1 },
  };
  const size = footprintOf(game, doc, { layer, spec, thing: placedThing(tool, { x: 0, y: 0 }) });
  return { ...tool, size };
}

/**
 * The cell a thing would take under a map point: the one that puts its footprint's middle nearest
 * the point, in the layer's grid.
 */
export function placeCell(tool: PlaceTool, p: { x: number; y: number }): { x: number; y: number } {
  return {
    x: Math.round((p.x - tool.origin[0]) / tool.cell[0] - tool.size.w / 2),
    y: Math.round((p.y - tool.origin[1]) / tool.cell[1] - tool.size.h / 2),
  };
}

/** Whether the whole footprint is on the layer's grid there: off it, nothing can be placed. */
export function fitsGrid(tool: PlaceTool, cell: { x: number; y: number }): boolean {
  const { grid, size } = tool;
  return cell.x >= 0 && cell.y >= 0 && cell.x + size.w <= grid.w && cell.y + size.h <= grid.h;
}

/** The thing the Place tool puts on a cell, unturned: what the see-through copy shows. */
export function placedThing(
  tool: Pick<PlaceTool, "type" | "spec">,
  cell: { x: number; y: number },
  id = GHOST_ID,
): Entity {
  const { at, turn } = tool.spec;
  const thing: Entity = { id, type: tool.type, [at.x]: cell.x, [at.y]: cell.y };
  if (turn) thing[turn.field] = turn.steps[0];
  return thing;
}
