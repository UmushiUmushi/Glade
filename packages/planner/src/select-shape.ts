// A select tool's drag (docs/planner/screen.md, Select; docs/planner/behaviour.md, Selecting): with
// Rectangle, Circle or Freehand in hand, a drag draws its shape on the ground, and letting go
// selects every thing whose footprint the shape touches. Rectangle: the press is one corner, the
// pointer the opposite one. Circle: the press is its centre, the pointer on its edge. Freehand: the
// path the pointer took, closed back to where it started. The shape is in world units, on the
// ground, so it is the same shape in the Plan and in 3D. Pure, so the rules are tested without a
// screen.

import { sameThing, type ThingRef } from "@glade/core";
import type { SelectMode, ToolId } from "./state";

type Point = { x: number; y: number };

/** The shapes a select tool drags. */
export type SelectShapeKind = "rect" | "circle" | "freehand";

/** A select shape under way: its kind and the map points it was drawn through. */
export interface SelectDrag {
  kind: SelectShapeKind;
  /** Rect and circle: the press, then the pointer. Freehand: every point the pointer took. */
  points: readonly Point[];
}

/** How many sides a circle's outline has: round enough on screen, cheap to test. */
export const CIRCLE_SIDES = 64;

/** The shape a select tool drags, or null for one that doesn't (Magic, any other tool). */
export function selectShapeOf(tool: ToolId): SelectShapeKind | null {
  if (tool === "select-rect") return "rect";
  if (tool === "select-circle") return "circle";
  if (tool === "lasso") return "freehand";
  return null;
}

/** A shape just pressed, at a map point. */
export function startSelectDrag(kind: SelectShapeKind, at: Point): SelectDrag {
  return { kind, points: [at] };
}

/**
 * The shape with the pointer at a new map point: Rectangle and Circle follow it, Freehand adds it
 * when it is at least `step` world units from the last point it took (the same drag comes back
 * when nothing changed).
 */
export function reachSelectDrag(drag: SelectDrag, at: Point, step = 0): SelectDrag {
  const first = drag.points[0];
  if (drag.kind !== "freehand") {
    const last = drag.points[1];
    if (last && last.x === at.x && last.y === at.y) return drag;
    return { ...drag, points: [first, at] };
  }
  const last = drag.points[drag.points.length - 1];
  if (Math.hypot(at.x - last.x, at.y - last.y) < step) return drag;
  return { ...drag, points: [...drag.points, at] };
}

/**
 * The shape's outline on the ground: a closed polygon in world units (the last point joins the
 * first). A rectangle's four corners, a circle's CIRCLE_SIDES points, a freehand path's points.
 */
export function selectOutline(drag: SelectDrag): Point[] {
  const [a, b = a] = drag.points;
  if (drag.kind === "freehand") return drag.points.map((p) => ({ x: p.x, y: p.y }));
  if (drag.kind === "rect") {
    return [
      { x: a.x, y: a.y },
      { x: b.x, y: a.y },
      { x: b.x, y: b.y },
      { x: a.x, y: b.y },
    ];
  }
  const r = Math.hypot(b.x - a.x, b.y - a.y);
  return Array.from({ length: CIRCLE_SIDES }, (_, i) => {
    const t = (i / CIRCLE_SIDES) * Math.PI * 2;
    return { x: a.x + r * Math.cos(t), y: a.y + r * Math.sin(t) };
  });
}

/**
 * The selection after a shape that touched `hits`: Set replaces it with them (nothing touched,
 * nothing is selected), Add joins them to it, Subtract takes them out of it. The same list comes
 * back when nothing changed.
 */
export function combineShapeSelection(
  selected: readonly ThingRef[],
  hits: readonly ThingRef[],
  how: SelectMode,
): readonly ThingRef[] {
  const has = (list: readonly ThingRef[], t: ThingRef) => list.some((s) => sameThing(s, t));
  const refs = (list: readonly ThingRef[]) => list.map((t) => ({ layer: t.layer, id: t.id }));
  if (how === "set") {
    const same = hits.length === selected.length && hits.every((t) => has(selected, t));
    return same ? selected : refs(hits);
  }
  if (how === "add") {
    const more = hits.filter((t, i) => !has(selected, t) && !has(hits.slice(0, i), t));
    return more.length ? [...selected, ...refs(more)] : selected;
  }
  const kept = selected.filter((t) => !has(hits, t));
  return kept.length === selected.length ? selected : kept;
}
