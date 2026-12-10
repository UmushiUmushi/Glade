// Picking things and outlining them (docs/planner/behaviour.md, The Pointer; docs/planner/screen.md,
// Highlights). A thing is picked by what shows of it on screen: in the Plan its footprint, in 3D
// its triangles as the scene projects them (MapScene.thingShapes). The pointer picks the thing it
// touches, the one nearest the eye where several do; else the nearest within a reach (8 px for a
// mouse or a pen, 22 px for a finger). A thing whose layer toggle is off is never picked. Hover
// outlines in yellow, thicker; the selection in blue with a soft glow; both drawn round the same
// shapes the pointer picks by. Game-free: the map says where things stand and which toggle hides
// each; this does the rest.

import { rectToWorld, unionBox, type Doc, type Entity, type ThingRef } from "@glade/core";
import type { RenderableMap } from "@glade/render";
import type { ScreenTriangles } from "@glade/three";
import { planToScreen, type PlanCamera, type Size } from "./plan-camera";
import type { ShownMap } from "./viewport";

/** How near a thing the pointer must come, in CSS px: a mouse or a pen. */
export const PICK_REACH_PX = 8;
/** The same for a finger, which covers more. */
export const FINGER_PICK_REACH_PX = 22;

/** The reach of a pointer of this type (the DOM's pointerType). */
export function pickReach(pointerType: string): number {
  return pointerType === "touch" ? FINGER_PICK_REACH_PX : PICK_REACH_PX;
}

/** What the tool in hand picks: the things of these entity layers. */
export interface Picking {
  layers: readonly string[];
}

/** A thing a document holds, with its entity layer. */
export interface LayerThing {
  layer: string;
  thing: Entity;
}

/** The thing a ref names in a document, or null when it is not there. */
export function thingOf(doc: Doc, ref: ThingRef): Entity | null {
  const layer = doc.layers[ref.layer];
  if (layer?.kind !== "entities") return null;
  return Object.hasOwn(layer.items, ref.id) ? layer.items[ref.id] : null;
}

/**
 * The layer toggle that hides a thing: the map's own answer (MapUI.thingLayer), else its entity
 * layer's id when that is a toggle, else none ("").
 */
export function thingToggle(map: ShownMap, doc: Doc, layer: string, thing: Entity): string {
  const own = map.ui.thingLayer?.(doc, map, layer, thing);
  if (own !== undefined) return own;
  return map.ui.layerNames().some((t) => t.id === layer) ? layer : "";
}

/** Whether a thing shows: its toggle is on (a thing no toggle hides always shows). */
export function thingShows(
  map: ShownMap,
  doc: Doc,
  t: LayerThing,
  toggles: Readonly<Record<string, boolean>>,
): boolean {
  const toggle = thingToggle(map, doc, t.layer, t.thing);
  return !toggle || toggles[toggle] !== false;
}

/** The things of `layers` that show, in the document's order. */
export function shownThings(
  map: ShownMap,
  doc: Doc,
  layers: readonly string[],
  toggles: Readonly<Record<string, boolean>>,
): LayerThing[] {
  const out: LayerThing[] = [];
  for (const layer of layers) {
    const l = doc.layers[layer];
    if (l?.kind !== "entities") continue;
    for (const thing of Object.values(l.items)) {
      if (thingShows(map, doc, { layer, thing }, toggles)) out.push({ layer, thing });
    }
  }
  return out;
}

/**
 * A thing in the Plan, as the pointer sees it: its footprint on screen, two triangles a rect, in
 * CSS px. Its depth is its size, so where two footprints overlap the smaller is on top (the cup,
 * not the table it stands on).
 */
export function planShape(
  map: Pick<RenderableMap, "space" | "locate"> & ShownMap,
  doc: Doc,
  t: LayerThing,
  cam: PlanCamera,
  size: Size,
): ScreenTriangles {
  const rects = map.locate(map, doc, t.layer, t.thing).map((r) => rectToWorld(map.space, r));
  const all = unionBox(rects);
  const depth = all ? all.w * all.h : 0;
  const out: number[] = [];
  for (const b of rects) {
    const a = planToScreen(cam, size, { x: b.x, y: b.y });
    const c = planToScreen(cam, size, { x: b.x + b.w, y: b.y + b.h });
    out.push(a.x, a.y, depth, c.x, a.y, depth, c.x, c.y, depth);
    out.push(a.x, a.y, depth, c.x, c.y, depth, a.x, c.y, depth);
  }
  return Float32Array.from(out);
}

/** Where a pointer meets one triangle: how far off it is, the nearest point there and its depth. */
interface Touch {
  dist: number;
  x: number;
  y: number;
  depth: number;
}

/** The nearest point to (x, y) on the segment a → b, with its depth. */
function onSegment(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  x: number,
  y: number,
): Touch {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
  const px = ax + t * dx;
  const py = ay + t * dy;
  return { dist: Math.hypot(x - px, y - py), x: px, y: py, depth: az + t * (bz - az) };
}

/** Where (x, y) meets triangle `i` of `tris`: inside it (dist 0, its depth there), or its edge. */
function touch(tris: ScreenTriangles, i: number, x: number, y: number): Touch {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = tris.subarray(i, i + 9);
  const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  if (Math.abs(d) > 1e-9) {
    const l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d;
    const l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d;
    const l3 = 1 - l1 - l2;
    if (l1 >= 0 && l2 >= 0 && l3 >= 0) return { dist: 0, x, y, depth: l1 * az + l2 * bz + l3 * cz };
  }
  const edges = [
    onSegment(ax, ay, az, bx, by, bz, x, y),
    onSegment(bx, by, bz, cx, cy, cz, x, y),
    onSegment(cx, cy, cz, ax, ay, az, x, y),
  ];
  return edges.reduce((a, b) => (b.dist < a.dist ? b : a));
}

/** Whether a point of a thing at a depth shows there (nothing in front of it); all do in the Plan. */
export type InFront = (x: number, y: number, depth: number) => boolean;

/**
 * Which of `shapes` the pointer at `at` picks, by index, or -1: of the things it touches, the one
 * nearest the eye that shows there; else the nearest within `reach` px whose nearest point shows
 * (the nearer the eye first, at the same distance). A null shape is never picked.
 */
export function nearestThing(
  at: { x: number; y: number },
  shapes: readonly (ScreenTriangles | null)[],
  reach: number,
  inFront: InFront = () => true,
): number {
  let under = { i: -1, depth: Infinity };
  const near: (Touch & { i: number })[] = [];
  shapes.forEach((tris, i) => {
    if (!tris) return;
    let top = Infinity;
    let best: Touch | null = null;
    for (let k = 0; k + 8 < tris.length; k += 9) {
      const t = touch(tris, k, at.x, at.y);
      if (t.dist === 0) top = Math.min(top, t.depth);
      else if (!best || t.dist < best.dist || (t.dist === best.dist && t.depth < best.depth))
        best = t;
    }
    if (top < under.depth && inFront(at.x, at.y, top)) under = { i, depth: top };
    else if (best && best.dist <= reach) near.push({ ...best, i });
  });
  if (under.i >= 0) return under.i;
  near.sort((a, b) => a.dist - b.dist || a.depth - b.depth);
  return near.find((n) => inFront(n.x, n.y, n.depth))?.i ?? -1;
}

/** The colours and sizes of the outlines: Glade's own, the same in every game. */
export interface HighlightLook {
  /** Hover: the thing a click would select. */
  hover: string;
  /** What is selected. */
  selected: string;
  /** One interface pixel, in CSS px (the interface's size): the lines grow with it. */
  unit: number;
}

export const DEFAULT_HIGHLIGHT_LOOK: HighlightLook = {
  hover: "#F2B705",
  selected: "#2F7DF6",
  unit: 1,
};

/** How wide each outline is, and how far the selection's glow spreads, in interface px. */
export const HOVER_LINE = 3;
export const SELECTED_LINE = 2;
export const SELECTED_GLOW = 12;

/** The shapes to outline, by how: selected ones, then the hovered one over them. */
export interface HighlightShapes {
  hover: ScreenTriangles | null;
  selected: readonly ScreenTriangles[];
}

/**
 * Where the selection shows on screen: the box round its outlines, in CSS px from the map's top
 * left (`x0`, `y0` its top left, `x1`, `y1` its bottom right). It may reach past the map's edges.
 */
export interface SelectionBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The box round some shapes on screen, or null when none has a corner. */
export function selectionBox(shapes: readonly ScreenTriangles[]): SelectionBox | null {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const tris of shapes) {
    for (let i = 0; i + 2 < tris.length; i += 3) {
      x0 = Math.min(x0, tris[i]);
      x1 = Math.max(x1, tris[i]);
      y0 = Math.min(y0, tris[i + 1]);
      y1 = Math.max(y1, tris[i + 1]);
    }
  }
  return x0 <= x1 ? { x0, y0, x1, y1 } : null;
}

/** Whether two boxes are the same to a tenth of a pixel (both none counts). */
export function sameBox(a: SelectionBox | null, b: SelectionBox | null): boolean {
  if (!a || !b) return a === b;
  const near = (p: number, q: number) => Math.abs(p - q) < 0.1;
  return near(a.x0, b.x0) && near(a.y0, b.y0) && near(a.x1, b.x1) && near(a.y1, b.y1);
}

/**
 * Triangles as one path in device px, each wound the same way, so that filling it fills where any
 * of them is (where two overlap with opposite windings, a nonzero fill would leave a hole).
 */
function trianglesPath(path: Path2D, shapes: readonly ScreenTriangles[], dpr: number): Path2D {
  for (const tris of shapes) {
    for (let i = 0; i + 8 < tris.length; i += 9) {
      const [ax, ay, , bx, by, , cx, cy] = tris.subarray(i, i + 9);
      const turn = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (turn === 0) continue;
      const [p, q] =
        turn > 0
          ? [
              [bx, by],
              [cx, cy],
            ]
          : [
              [cx, cy],
              [bx, by],
            ];
      path.moveTo(ax * dpr, ay * dpr);
      path.lineTo(p[0] * dpr, p[1] * dpr);
      path.lineTo(q[0] * dpr, q[1] * dpr);
      path.closePath();
    }
  }
  return path;
}

/**
 * One group of outlines: the shapes widened by `line` px all round, a glow of `glow` px round that
 * when asked, then the shapes themselves cut out, so the thing shows as it is inside its outline.
 */
function outline(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  color: string,
  line: number,
  glow: number,
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (glow > 0) {
    // Twice: once alone the glow is too faint to see on a bright lawn.
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
    ctx.fill(path);
    ctx.fill(path);
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";
  }
  ctx.lineJoin = "round";
  ctx.lineWidth = 2 * line;
  ctx.stroke(path);
  ctx.fill(path);
  ctx.globalCompositeOperation = "destination-out";
  ctx.fill(path);
  ctx.restore();
}

/**
 * The outlines, on a canvas of their own over the map that holds nothing else (the glow's inside
 * is cut out of it): each selected thing in blue with a soft glow, then the hovered one in yellow,
 * thicker. Shapes are in CSS px; `dpr` is the screen's pixel ratio. `makePath` makes an empty path
 * (the browser's Path2D).
 */
export function drawHighlights(
  ctx: CanvasRenderingContext2D,
  shapes: HighlightShapes,
  look: HighlightLook,
  dpr: number,
  makePath: () => Path2D = () => new Path2D(),
): void {
  const u = look.unit * dpr;
  if (shapes.selected.length) {
    const path = trianglesPath(makePath(), shapes.selected, dpr);
    outline(ctx, path, look.selected, SELECTED_LINE * u, SELECTED_GLOW * u);
  }
  if (shapes.hover) {
    const path = trianglesPath(makePath(), [shapes.hover], dpr);
    outline(ctx, path, look.hover, HOVER_LINE * u, 0);
  }
}
