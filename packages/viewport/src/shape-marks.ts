// A shape drawn on the ground (a select tool's drag: docs/planner/screen.md, Select): a closed
// outline in world units, drawn on the canvas over the map with a dashed edge in the selected
// colour over a soft pale line, and a faint fill, in either view: in the Plan by its camera, in 3D
// on the ground under each point (the outline is cut into short pieces, so it follows the land).
// And which things it touches: every thing that shows whose footprint (any of its rects) meets the
// shape, inside it, across its edge or round it. Game-free: the map says where things stand.

import { rectToWorld, type Box, type Doc, type ThingRef } from "@glade/core";
import type { HighlightLook, LayerThing } from "./pick-things";
import { shownThings } from "./pick-things";
import { planToScreen, type PlanCamera, type Size } from "./plan-camera";
import type { ShownMap } from "./viewport";

type Point = { x: number; y: number };

/** A shape on the ground: its outline in world units, closed (the last point joins the first). */
export interface GroundShape {
  outline: readonly Point[];
}

/** The dashes of the edge, and how wide it is, in interface px. */
export const SHAPE_DASH = [6, 4] as const;
export const SHAPE_LINE = 2;
export const SHAPE_HALO = 4;
/** How much of the selected colour fills the shape: the map shows through. */
export const SHAPE_FILL_ALPHA = 0.12;
const HALO = "rgba(255,255,255,0.7)";

/** Whether two shapes draw the same. */
export function sameShape(a: GroundShape | null, b: GroundShape | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.outline.length !== b.outline.length) return false;
  return a.outline.every((p, i) => p.x === b.outline[i].x && p.y === b.outline[i].y);
}

/**
 * The outline cut so no piece is longer than `step` world units: in 3D each point sits on the
 * ground under it, so a long edge over a hill would cut through it.
 */
export function densify(outline: readonly Point[], step: number): Point[] {
  const out: Point[] = [];
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 0; k < n; k++)
      out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  });
  return out;
}

/** The outline on the Plan's screen, by its camera. */
export function planOutline(cam: PlanCamera, size: Size, outline: readonly Point[]): Point[] {
  return outline.map((p) => planToScreen(cam, size, p));
}

/**
 * The shape, on the canvas over the map (CSS px; `dpr` the screen's pixel ratio): its points on
 * screen, in order (null: a point that can't be put on screen, behind the camera; the edge breaks
 * there). A faint fill, then the dashed edge in the selected colour over a pale line.
 */
export function drawShapeMarks(
  ctx: CanvasRenderingContext2D,
  points: readonly (Point | null)[],
  look: HighlightLook,
  dpr: number,
  makePath: () => Path2D = () => new Path2D(),
): void {
  if (points.length < 2) return;
  const edge = makePath();
  let open = false;
  let whole = true;
  points.forEach((p, i) => {
    if (!p) {
      open = false;
      whole = false;
      return;
    }
    if (open) edge.lineTo(p.x * dpr, p.y * dpr);
    else edge.moveTo(p.x * dpr, p.y * dpr);
    open = true;
    if (i === points.length - 1 && points[0]) edge.lineTo(points[0].x * dpr, points[0].y * dpr);
  });
  const u = look.unit * dpr;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (whole) {
    ctx.globalAlpha = SHAPE_FILL_ALPHA;
    ctx.fillStyle = look.selected;
    ctx.fill(edge, "evenodd");
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = HALO;
  ctx.lineWidth = SHAPE_HALO * u;
  ctx.stroke(edge);
  ctx.setLineDash(SHAPE_DASH.map((d) => d * u));
  ctx.strokeStyle = look.selected;
  ctx.lineWidth = SHAPE_LINE * u;
  ctx.stroke(edge);
  ctx.setLineDash([]);
  ctx.restore();
}

/** Whether a point is inside a closed outline (even-odd: a freehand loop drawn twice is still in). */
export function insideOutline(p: Point, outline: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i];
    const b = outline[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x)
      inside = !inside;
  }
  return inside;
}

/** Whether segment a–b meets the box (it ends in it, or crosses one of its sides). */
function segmentMeetsBox(a: Point, b: Point, box: Box): boolean {
  const inBox = (p: Point) =>
    p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
  if (inBox(a) || inBox(b)) return true;
  // Liang–Barsky: the part of the segment inside the box, if any.
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sides: [number, number][] = [
    [-dx, a.x - box.x],
    [dx, box.x + box.w - a.x],
    [-dy, a.y - box.y],
    [dy, box.y + box.h - a.y],
  ];
  for (const [p, q] of sides) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

/**
 * Whether a closed outline touches a box: an edge of it meets the box, or the box is wholly inside
 * it. A single point (a shape not yet dragged) touches the box it is in.
 */
export function outlineTouchesBox(outline: readonly Point[], box: Box): boolean {
  if (!outline.length) return false;
  for (let i = 0; i < outline.length; i++) {
    if (segmentMeetsBox(outline[i], outline[(i + 1) % outline.length], box)) return true;
  }
  return insideOutline({ x: box.x + box.w / 2, y: box.y + box.h / 2 }, outline);
}

/**
 * The things of `layers` that show (none on a hidden layer) whose footprint a shape touches, in the
 * document's order.
 */
export function thingsTouching(
  map: ShownMap,
  doc: Doc,
  layers: readonly string[],
  toggles: Readonly<Record<string, boolean>>,
  shape: GroundShape,
): ThingRef[] {
  const touches = (t: LayerThing) =>
    map
      .locate(map, doc, t.layer, t.thing)
      .some((r) => outlineTouchesBox(shape.outline, rectToWorld(map.space, r)));
  return shownThings(map, doc, layers, toggles)
    .filter(touches)
    .map((t) => ({ layer: t.layer, id: t.thing.id }));
}
