// The cells a paint tool marks on the map (docs/planner/behaviour.md, Paint tools): before a
// press, the outline of the cells it would change; while a stroke lasts, its cells filled too.
// They are drawn on the canvas over the map, in either view, in CSS px: each cell as four corners
// on screen (in the Plan by its camera; in 3D where the ground under the cell's middle shows), the
// cells filled as one shape so no seam shows between them, then the edges between a marked cell
// and one that isn't, in the hover colour over a soft dark line, so they read on pale ground too.

import { rectToWorld, type Box, type Space } from "@glade/core";
import type { HighlightLook } from "./pick-things";
import { planToScreen, type PlanCamera, type Size } from "./plan-camera";

/** Cells of one of the map's grids to mark: an outline round them, and a fill while a stroke lasts. */
export interface CellMarks {
  grid: string;
  cells: readonly (readonly [number, number])[];
  /** A stroke under way: its cells filled in this colour, see-through. None: the outline only. */
  fill?: string | null;
}

/**
 * A cell's corners on screen, in CSS px: north-west, north-east, south-east and south-west, as
 * x, y pairs; null for a cell that can't be put on screen (a corner behind the camera).
 */
export type Quad = readonly number[] | null;

/** How much of a stroke's fill shows: the map shows through the rest. */
export const CELL_FILL_ALPHA = 0.5;
/** How wide the outline is, in interface px, and its dark line under it. */
export const CELL_LINE = 2;
export const CELL_HALO = 4;
const HALO = "rgba(0,0,0,0.3)";

/** Whether two sets of marks draw the same: the same cells of the same grid, the same fill. */
export function sameMarks(a: CellMarks | null, b: CellMarks | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.grid !== b.grid || (a.fill ?? null) !== (b.fill ?? null)) return false;
  if (a.cells === b.cells) return true;
  return (
    a.cells.length === b.cells.length &&
    a.cells.every((c, i) => c[0] === b.cells[i][0] && c[1] === b.cells[i][1])
  );
}

/** Each marked cell's box in the world. */
export function cellBoxes(space: Space, marks: CellMarks): Box[] {
  return marks.cells.map(([x, y]) => rectToWorld(space, { grid: marks.grid, x, y, w: 1, h: 1 }));
}

/** World boxes on the Plan's screen: their corners by its camera. */
export function planQuads(cam: PlanCamera, size: Size, boxes: readonly Box[]): Quad[] {
  return boxes.map((b) => {
    const out: number[] = [];
    for (const [x, y] of [
      [b.x, b.y],
      [b.x + b.w, b.y],
      [b.x + b.w, b.y + b.h],
      [b.x, b.y + b.h],
    ]) {
      const p = planToScreen(cam, size, { x, y });
      out.push(p.x, p.y);
    }
    return out;
  });
}

/** The sides of a cell, by the neighbour across each and the two corners it joins. */
const SIDES = [
  { dx: 0, dy: -1, a: 0, b: 1 },
  { dx: 1, dy: 0, a: 1, b: 2 },
  { dx: 0, dy: 1, a: 2, b: 3 },
  { dx: -1, dy: 0, a: 3, b: 0 },
] as const;

/**
 * The marks, on the canvas over the map (CSS px; `dpr` is the screen's pixel ratio): a stroke's
 * cells filled, then the outline round all of them, in the hover colour. `quads` are the cells on
 * screen, in the order of `marks.cells`. `makePath` makes an empty path (the browser's Path2D).
 */
export function drawCellMarks(
  ctx: CanvasRenderingContext2D,
  marks: CellMarks,
  quads: readonly Quad[],
  look: HighlightLook,
  dpr: number,
  makePath: () => Path2D = () => new Path2D(),
): void {
  const at = (q: readonly number[], i: number) => [q[i * 2] * dpr, q[i * 2 + 1] * dpr] as const;
  ctx.save();
  if (marks.fill) {
    const area = makePath();
    for (const q of quads) {
      if (!q) continue;
      area.moveTo(...at(q, 0));
      for (const i of [1, 2, 3]) area.lineTo(...at(q, i));
      area.closePath();
    }
    ctx.globalAlpha = CELL_FILL_ALPHA;
    ctx.fillStyle = marks.fill;
    ctx.fill(area);
    ctx.globalAlpha = 1;
  }
  const marked = new Set(marks.cells.map(([x, y]) => `${x},${y}`));
  const edges = makePath();
  marks.cells.forEach(([x, y], i) => {
    const q = quads[i];
    if (!q) return;
    for (const side of SIDES) {
      if (marked.has(`${x + side.dx},${y + side.dy}`)) continue;
      edges.moveTo(...at(q, side.a));
      edges.lineTo(...at(q, side.b));
    }
  });
  const u = look.unit * dpr;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = HALO;
  ctx.lineWidth = CELL_HALO * u;
  ctx.stroke(edges);
  ctx.strokeStyle = look.hover;
  ctx.lineWidth = CELL_LINE * u;
  ctx.stroke(edges);
  ctx.restore();
}
