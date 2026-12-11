// The paint tools: Brush and Eraser in hand (docs/planner/behaviour.md, Paint tools). What one
// knows is worked out when it is taken: the grid of the map's paths (tiles on the island), where
// that grid starts and how big its cells are, the size in hand (1 to 5), and for Brush the path
// type the palette has picked. From those, what a press would change is pure arithmetic: a square
// of size × size cells round the pointer, on the cell under it for an odd size and on the corner
// nearest it for an even one, clipped to the grid. A stroke is every square the pointer passes
// over, with no gap however fast it moves. The outline before a press, the stroke while it lasts
// and the cells it paints are the same cells, so what shows is what changes.

import { gridDef, type Bound } from "@glade/core";
import type { PaintToolId } from "../state";
import type { LevelPaint } from "./level-paint";

type Point = { x: number; y: number };

/** A cell of the paint tool's grid: [x, y]. */
export type PaintCell = readonly [number, number];

/** What a paint tool in hand knows. */
export interface PaintTool {
  tool: PaintToolId;
  /** The grid of the map's paths, where it starts and how big its cells are, in world units. */
  grid: string;
  origin: readonly [number, number];
  cell: readonly [number, number];
  /** How many cells the grid has across and down. */
  cells: { w: number; h: number };
  /** How many cells across a press paints: 1 to 5. */
  size: number;
  /** The path type Brush paints (the palette's pick); null for the Eraser, and for one layer. */
  type: string | null;
  /**
   * In a mode whose Brush raises and whose Eraser lowers: the game's one-layer painting, and what
   * it moves in the mode's words ("land"). Left out: the tool paints paths.
   */
  levels?: { paint: LevelPaint; what: string };
}

/**
 * The paint tool for a map: with `levels`, one that moves one layer of the game's blocks, on their
 * grid. Else one that paints paths: null when the map has no paths (no grid layer for them), or
 * for Brush with no path type picked.
 */
export function paintTool(
  game: Bound,
  tool: PaintToolId,
  size: number,
  type: string | null,
  levels?: { paint: LevelPaint; what: string } | null,
): PaintTool | null {
  if (levels) {
    const def = gridDef(game.space, levels.paint.grid);
    return {
      tool,
      grid: levels.paint.grid,
      origin: def.origin,
      cell: def.cell,
      cells: { w: def.size[0], h: def.size[1] },
      size: Math.max(1, Math.round(size)),
      type: null,
      levels,
    };
  }
  const spec = game.paths;
  const layer = spec ? game.layers[spec.layer] : undefined;
  if (!layer || layer.kind !== "grid") return null;
  if (tool === "brush" && !type) return null;
  const def = gridDef(game.space, layer.grid);
  return {
    tool,
    grid: layer.grid,
    origin: def.origin,
    cell: def.cell,
    cells: { w: def.size[0], h: def.size[1] },
    size: Math.max(1, Math.round(size)),
    type: tool === "brush" ? type : null,
  };
}

/** A cell's key: "x,y". */
export const cellKey = ([x, y]: PaintCell) => `${x},${y}`;

/** Where a map point is in the tool's grid, in cells (not rounded). */
function inCells(tool: PaintTool, p: Point): Point {
  return {
    x: (p.x - tool.origin[0]) / tool.cell[0],
    y: (p.y - tool.origin[1]) / tool.cell[1],
  };
}

/** The top-left cell of the square a press at `c` (in cells) paints. */
function cornerOf(tool: PaintTool, c: Point): Point {
  return { x: Math.round(c.x - tool.size / 2), y: Math.round(c.y - tool.size / 2) };
}

/** The cells of the square whose top-left cell is `at`, those on the grid, row by row. */
function square(tool: PaintTool, at: Point): PaintCell[] {
  const out: PaintCell[] = [];
  for (let y = at.y; y < at.y + tool.size; y++) {
    if (y < 0 || y >= tool.cells.h) continue;
    for (let x = at.x; x < at.x + tool.size; x++) {
      if (x >= 0 && x < tool.cells.w) out.push([x, y]);
    }
  }
  return out;
}

/** The cell under a map point, or null off the grid: where a press begins. */
export function cellUnder(tool: PaintTool, p: Point): PaintCell | null {
  const c = inCells(tool, p);
  const [x, y] = [Math.floor(c.x), Math.floor(c.y)];
  return x >= 0 && y >= 0 && x < tool.cells.w && y < tool.cells.h ? [x, y] : null;
}

/**
 * The cells a press at a map point changes: a square of size × size cells round it, those on the
 * grid (none off it).
 */
export function brushCells(tool: PaintTool, p: Point): PaintCell[] {
  return square(tool, cornerOf(tool, inCells(tool, p)));
}

/**
 * A stroke carried on from `from` to `to` (map points): the cells it had, then each new cell of
 * the squares the pointer passes over on the way, in the order it reaches them. Squares are taken
 * at least every half a cell, so a fast move leaves no gap.
 */
export function extendStroke(
  tool: PaintTool,
  cells: readonly PaintCell[],
  from: Point,
  to: Point,
): PaintCell[] {
  const a = inCells(tool, from);
  const b = inCells(tool, to);
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 2));
  const out = [...cells];
  const seen = new Set(cells.map(cellKey));
  let last: Point | null = null;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const corner = cornerOf(tool, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    if (last && last.x === corner.x && last.y === corner.y) continue;
    last = corner;
    for (const c of square(tool, corner)) {
      const k = cellKey(c);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(c);
    }
  }
  return out;
}
