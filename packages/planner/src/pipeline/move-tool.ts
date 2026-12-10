// The Move tool: what a drag on the selection carries (docs/planner/behaviour.md, Moving things).
// What it knows is worked out once, when the drag starts: which of the selected things move (each
// thing of a layer the map places things on; what stands on one, a cup on a table, comes along
// with it by itself), where each stands and how big it is in its layer's grid, and the grid a step
// is counted in: the coarsest of theirs, so each thing moves by whole cells of its own (half tiles
// for an item on the island, whole tiles once a tree comes along). Where they would stand after a
// drag is pure arithmetic: the pointer's way from where it grabbed, in whole steps. The copy the
// drag shows and the move it makes use the same step, so what shows is what moves.

import {
  gridDef,
  sameThing,
  type Bound,
  type Doc,
  type Entity,
  type ObjectLayer,
  type ThingRef,
} from "@glade/core";
import { cellOf, findObject, footprintOf } from "@glade/edit";

type Point = { x: number; y: number };

/** A thing a drag moves: where it stands, and how a step moves it. */
export interface MovedThing {
  layer: string;
  spec: ObjectLayer;
  thing: Entity;
  /** Its cell and its footprint, in cells of its layer's grid. */
  cell: Point;
  size: { w: number; h: number };
  /** How many cells its layer's grid has across and down. */
  grid: { w: number; h: number };
  /** Cells of its layer's grid in one step, across and down: whole numbers. */
  per: readonly [number, number];
}

/** What the Move tool knows of a drag: the things it moves, and the grid a step is counted in. */
export interface MoveTool {
  things: readonly MovedThing[];
  grid: string;
  /** One step, in world units. */
  cell: readonly [number, number];
}

/** A drag's way, in whole steps of the Move tool's grid. */
export interface MoveStep {
  dx: number;
  dy: number;
}

/** Whether a length is a whole number (to a millionth: floating point leaves crumbs). */
const whole = (v: number) => Math.abs(v - Math.round(v)) < 1e-6;

/** The thing a ref names, if it stands in one of the layers the map places things on. */
function placedOf(game: Bound, doc: Doc, ref: ThingRef) {
  const p = findObject(game, doc, ref.id);
  return p && p.layer === ref.layer ? p : null;
}

/**
 * The Move tool for the selected things: null when none of them can move (nothing selected, or
 * only things that stand on others whose own thing stays), or when their grids share no step.
 */
export function moveTool(game: Bound, doc: Doc, selected: readonly ThingRef[]): MoveTool | null {
  const placed = selected.flatMap((ref) => placedOf(game, doc, ref) ?? []);
  if (placed.length === 0) return null;
  const grids = placed.map((p) => ({ id: p.spec.grid, def: gridDef(game.space, p.spec.grid) }));
  const coarsest = grids.reduce((a, b) =>
    b.def.cell[0] * b.def.cell[1] > a.def.cell[0] * a.def.cell[1] ? b : a,
  );
  const cell = coarsest.def.cell;
  const things: MovedThing[] = [];
  for (const [i, p] of placed.entries()) {
    const own = grids[i].def;
    const per = [cell[0] / own.cell[0], cell[1] / own.cell[1]] as const;
    if (!per.every(whole)) return null;
    things.push({
      ...p,
      cell: cellOf(p.spec, p.thing),
      size: footprintOf(game, doc, p),
      grid: { w: own.size[0], h: own.size[1] },
      per: [Math.round(per[0]), Math.round(per[1])],
    });
  }
  return { things, grid: coarsest.id, cell };
}

/** The steps a drag has made: from the map point it grabbed to the one under the pointer now. */
export function moveStep(tool: MoveTool, from: Point, to: Point): MoveStep {
  // `+ 0` turns -0 into 0: a drag that went nowhere is { dx: 0, dy: 0 }.
  return {
    dx: Math.round((to.x - from.x) / tool.cell[0]) + 0,
    dy: Math.round((to.y - from.y) / tool.cell[1]) + 0,
  };
}

/** Where a thing stands after a step, in cells of its layer's grid. */
function stepped(t: MovedThing, step: MoveStep): Point {
  return { x: t.cell.x + step.dx * t.per[0], y: t.cell.y + step.dy * t.per[1] };
}

/** Whether every moved thing's whole footprint stays on its layer's grid: off it, nothing moves. */
export function moveFits(tool: MoveTool, step: MoveStep): boolean {
  return tool.things.every((t) => {
    const at = stepped(t, step);
    return at.x >= 0 && at.y >= 0 && at.x + t.size.w <= t.grid.w && at.y + t.size.h <= t.grid.h;
  });
}

/** Whether a step moves nothing: the drag is back where it started. */
export const stillStep = (step: MoveStep) => step.dx === 0 && step.dy === 0;

/** The things as they would stand after a step: what the see-through copy shows. */
export function movedThings(tool: MoveTool, step: MoveStep): { layer: string; thing: Entity }[] {
  return tool.things.map((t) => {
    const at = stepped(t, step);
    return { layer: t.layer, thing: { ...t.thing, [t.spec.at.x]: at.x, [t.spec.at.y]: at.y } };
  });
}

/**
 * Whether a press on `hit` is a press on the selection: the thing is selected, or it stands on a
 * selected thing (the map's `onTop`: a cup on a selected table comes along, so it counts).
 */
export function onSelection(
  game: Bound,
  doc: Doc,
  selected: readonly ThingRef[],
  hit: ThingRef,
): boolean {
  if (selected.some((t) => sameThing(t, hit))) return true;
  const field = game.onTop?.[hit.layer]?.field;
  const layer = field ? doc.layers[hit.layer] : undefined;
  if (!field || layer?.kind !== "entities" || !Object.hasOwn(layer.items, hit.id)) return false;
  const under = layer.items[hit.id][field];
  return selected.some((t) => t.id === under);
}
