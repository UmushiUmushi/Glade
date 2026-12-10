// Things placed on a map, as the map's profile describes them (MapDefinition.objects): which layer
// takes an entry, which thing an id names, where a thing is and how it is turned, and the size of
// its footprint in cells of its grid. Sizes come from `locate`, so from the map and its catalog.
// Things that stand on another thing (MapDefinition.onTop) are found by the thing they stand on.

import {
  gridDef,
  matchingPattern,
  rectToWorld,
  unionBox,
  type Bound,
  type Doc,
  type Entity,
  type ObjectLayer,
} from "@glade/core";

/** A thing on the map, with the layer that holds it and how that layer works. */
export interface Placed {
  layer: string;
  spec: ObjectLayer;
  thing: Entity;
}

/** A size in cells of a grid. */
export interface Size {
  w: number;
  h: number;
}

/** Below this, a length is a whole number of cells (floating point noise). */
const EPS = 1e-9;

/** The id of the first object layer that takes the entry named `type`, if any. */
export function objectLayerFor(game: Bound, type: string): string | undefined {
  for (const [layer, spec] of Object.entries(game.objects ?? {})) {
    if (matchingPattern(game, type, spec.takes)) return layer;
  }
  return undefined;
}

/** The entity with this id in a layer, if it holds one (never something an object inherits). */
function entityIn(doc: Doc, layer: string, id: string): Entity | undefined {
  const l = doc.layers[layer];
  if (l?.kind !== "entities") return undefined;
  const e: unknown = l.items[id];
  return typeof e === "object" && e !== null && (e as Entity).id === id ? (e as Entity) : undefined;
}

/** The thing with this id, in whichever object layer holds it. */
export function findObject(game: Bound, doc: Doc, id: string): Placed | undefined {
  for (const [layer, spec] of Object.entries(game.objects ?? {})) {
    const thing = entityIn(doc, layer, id);
    if (thing) return { layer, spec, thing };
  }
  return undefined;
}

/**
 * The layer of things standing on others (the map's `onTop`) that holds the thing with this id,
 * if one does.
 */
export function onTopLayerOf(game: Bound, doc: Doc, id: string): string | undefined {
  return Object.keys(game.onTop ?? {}).find((layer) => entityIn(doc, layer, id) !== undefined);
}

/** The ids of the things standing on the thing with this id, by the layer that holds them. */
export function standingOn(game: Bound, doc: Doc, id: string): { layer: string; id: string }[] {
  return Object.entries(game.onTop ?? {}).flatMap(([layer, { field }]) => {
    const l = doc.layers[layer];
    if (l?.kind !== "entities") return [];
    return Object.values(l.items)
      .filter((t) => t[field] === id)
      .map((t) => ({ layer, id: t.id }));
  });
}

/** Whether any entity layer of the map holds something with this id. */
export function idTaken(doc: Doc, id: string): boolean {
  return Object.keys(doc.layers).some((layer) => entityIn(doc, layer, id) !== undefined);
}

/** A new id for a thing of this type: the type and the lowest number no entity uses yet. */
export function freshId(doc: Doc, type: string): string {
  for (let n = 1; ; n++) if (!idTaken(doc, `${type}-${n}`)) return `${type}-${n}`;
}

/** A thing's cell: the top-left cell of its turned footprint, in its layer's grid. */
export function cellOf(spec: ObjectLayer, thing: Entity): { x: number; y: number } {
  return { x: thing[spec.at.x] as number, y: thing[spec.at.y] as number };
}

/** Which of its layer's steps a thing is turned to: 0 without the field, -1 for no step. */
export function turnOf(spec: ObjectLayer, thing: Entity): number {
  if (!spec.turn) return 0;
  const value = thing[spec.turn.field];
  return value === undefined ? 0 : spec.turn.steps.indexOf(value as number | string);
}

/** Whole cells a length covers (at least one). */
const cellsAcross = (length: number, cell: number) => Math.max(1, Math.ceil(length / cell - EPS));

/** The size of a thing's footprint, in cells of its layer's grid: where `locate` says it sits. */
export function footprintOf(game: Bound, doc: Doc, { layer, spec, thing }: Placed): Size {
  const { space } = game;
  const grid = gridDef(space, spec.grid);
  const rects = game.locate(game, doc, layer, thing);
  const box = unionBox(rects.map((r) => rectToWorld(space, r)));
  if (!box) return { w: 1, h: 1 };
  return { w: cellsAcross(box.w, grid.cell[0]), h: cellsAcross(box.h, grid.cell[1]) };
}
