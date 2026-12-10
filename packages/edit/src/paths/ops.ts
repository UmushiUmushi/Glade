// The shared ops for paths (docs/edit/README.md, Path ops): setPath paints one path type on a
// list of cells, clearPath erases the paths on a list of cells, setCorner rounds, clips or squares
// one corner of a path cell. Game-free: each reads the path layer and its corners from the map's
// profile (`paths`), and asks the map's own rules where a path may lie, so a stroke never paints
// what the rules would refuse. Whether a corner may take a shape is the rules' to say too: a
// strict transaction rejects one they refuse, with the rule named.
//
// A stroke changes only the cells that differ. A cell where the change would break a rule is left
// out and named in the op's report with that rule; the rest change. Then no corner shape is left
// that the rules refuse: a shape stays only where the map allows it, and where a path is left
// around it to shape.

import {
  boxToRect,
  expandRect,
  gridLayer,
  matchingPattern,
  rectToBox,
  unionBox,
  validate,
  type Bound,
  type Box,
  type Cell,
  type Doc,
  type PathLayer,
  type Violation,
} from "@glade/core";
import { err, gladeError, ok, type GladeError, type Result } from "@glade/errors";
import { plainDoc } from "../draft";
import type { Op, OpFn, OpReport, OpTable } from "../transaction";

/** A cell of the path layer's grid: [x, y]. */
export type PathCell = readonly [number, number];

/** Paint the path `type` on every cell of `cells`, over any path there. */
export type SetPathOp = { op: "setPath"; cells: readonly PathCell[]; type: string };

/** Erase the path on every cell of `cells`. */
export type ClearPathOp = { op: "clearPath"; cells: readonly PathCell[] };

/** A corner of a path cell. */
export type CellCorner = "nw" | "ne" | "sw" | "se";

/**
 * Give corner `corner` of path cell `cell` the shape `shape` (one of the map's `corners.shapes`),
 * or make it square (null).
 */
export type SetCornerOp = {
  op: "setCorner";
  cell: PathCell;
  corner: CellCorner;
  shape: string | null;
};

export type PathOp = SetPathOp | ClearPathOp | SetCornerOp;

type Done = Result<OpReport | void, GladeError> | void;

/** Input an op can't use: the transaction stops, and nothing is kept. */
function refuse(op: Op, reason: string): Done {
  return err(gladeError("GLD-CHECK-001", { detail: { op: op.op, reason } }));
}

const key = (x: number, y: number) => `${x},${y}`;

/** The grid of the map's path layer. */
const gridOf = (game: Bound, spec: PathLayer) => (game.layers[spec.layer] as { grid: string }).grid;

/** The cells of an op's input, once each in the order given; a reason when they can't be used. */
function cellsOf(game: Bound, spec: PathLayer, input: unknown): PathCell[] | string {
  if (!Array.isArray(input)) return "no cells";
  const [w, h] = game.space.grids[gridOf(game, spec)].size;
  const seen = new Set<string>();
  const out: PathCell[] = [];
  for (const c of input as unknown[]) {
    if (!Array.isArray(c) || c.length !== 2) return "a cell is not [x, y]";
    const [x, y] = c as unknown[];
    if (!Number.isInteger(x) || !Number.isInteger(y)) return "not a whole cell";
    const [cx, cy] = [x as number, y as number];
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) return "off the grid";
    if (seen.has(key(cx, cy))) continue;
    seen.add(key(cx, cy));
    out.push([cx, cy]);
  }
  return out;
}

/** The corners of a cell: where it meets its neighbours, in the corner layer (nw, ne, sw, se). */
const cornersOf = ([x, y]: PathCell): PathCell[] => [
  [x, y],
  [x + 1, y],
  [x, y + 1],
  [x + 1, y + 1],
];

/** The path cells around a corner. */
const aroundCorner = ([x, y]: PathCell): PathCell[] => [
  [x - 1, y - 1],
  [x, y - 1],
  [x - 1, y],
  [x, y],
];

/** A corner shape near a stroke, as it was before the stroke, and whether the map allowed it. */
interface Shape {
  x: number;
  y: number;
  shape: unknown;
  allowed: boolean;
}

/** The world box the map's rules look at around a change: its area and their margin. */
function scopeOf(game: Bound, area: Box): Box {
  const { grid, margin } = game.validation;
  return rectToBox(game.space, expandRect(game.space, boxToRect(game.space, area, grid), margin));
}

/**
 * The corner shapes a change in `area` can make the rules refuse: every one where the rules look
 * around it, in row order, as they are now.
 */
function shapesNear(doc: Doc, game: Bound, spec: PathLayer, area: Box): Shape[] {
  const corners = spec.corners;
  const layer = corners && doc.layers[corners.layer];
  if (!corners || layer?.kind !== "grid") return [];
  const { cells } = gridLayer<unknown>(doc, corners.layer);
  const r = boxToRect(game.space, scopeOf(game, area), layer.grid);
  const out: Shape[] = [];
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      const shape = cells[y]?.[x];
      if (shape === null || shape === undefined) continue;
      out.push({ x, y, shape, allowed: corners.allowed(game, doc, x, y) });
    }
  }
  return out;
}

/**
 * Put the shapes near a stroke back as they were, then square each one the stroke leaves the map
 * refusing: on a corner of a changed cell, one the map refuses or with no path left around it to
 * shape; anywhere else, one the map allowed before and refuses now. One at a time, in row order,
 * so where two shapes on one path cell clash the first goes and the second can stay.
 */
function squareCorners(
  doc: Doc,
  game: Bound,
  spec: PathLayer,
  near: readonly Shape[],
  changed: readonly PathCell[],
): void {
  const corners = spec.corners;
  if (!corners || !near.length) return;
  const paths = gridLayer<string | null>(doc, spec.layer).cells;
  const shapes = gridLayer<unknown>(doc, corners.layer).cells;
  for (const s of near) shapes[s.y][s.x] = s.shape;
  const own = new Set(changed.flatMap(cornersOf).map(([x, y]) => key(x, y)));
  for (const s of near) {
    const allowed = corners.allowed(game, doc, s.x, s.y);
    const square = own.has(key(s.x, s.y))
      ? !allowed || aroundCorner([s.x, s.y]).every(([x, y]) => (paths[y]?.[x] ?? null) === null)
      : s.allowed && !allowed;
    if (square) shapes[s.y][s.x] = null;
  }
}

/** The changed area of these cells, as one world box. */
function areaOf(game: Bound, doc: Doc, layer: string, cells: readonly PathCell[]): Box | null {
  const rects = cells.flatMap(([x, y]) => game.locate(game, doc, layer, [x, y]));
  return unionBox(rects.map((r) => rectToBox(game.space, r)));
}

/** Each problem by rule and cell of `grid`: "rule|x,y". */
function problemsAt(found: readonly Violation[], grid: string): Set<string> {
  const out = new Set<string>();
  for (const v of found) {
    for (const c of v.cells) if (c.grid === grid) out.add(`${v.ruleId}|${key(c.x, c.y)}`);
  }
  return out;
}

/**
 * Write `value` (a path type, or null to erase) on every cell of `cells`, leaving out each cell
 * where the change would break a rule (a problem a cell already had is not one the change makes),
 * and square the corner shapes the change leaves the map refusing.
 */
function stroke(
  doc: Doc,
  game: Bound,
  spec: PathLayer,
  cells: PathCell[],
  value: string | null,
): Result<OpReport | void, GladeError> {
  const paths = gridLayer<string | null>(doc, spec.layer).cells;
  const grid = gridOf(game, spec);
  const old = new Map<string, string | null>();
  for (const [x, y] of cells) {
    const was = paths[y][x] ?? null;
    if (was !== value) old.set(key(x, y), was);
  }
  const changing = cells.filter(([x, y]) => old.has(key(x, y)));
  const area = areaOf(game, doc, spec.layer, changing);
  if (!area) return ok(undefined);
  // Where a path may lie is for the local rules: they look around the change (validate's region).
  const check = { region: area, rules: game.rules.filter((r) => r.local) };
  const near = shapesNear(doc, game, spec, area);
  /** Change the cells `kept`, put the rest back as they were, and square the corners. */
  const write = (kept: readonly PathCell[]) => {
    for (const [x, y] of changing) paths[y][x] = old.get(key(x, y)) as string | null;
    for (const [x, y] of kept) paths[y][x] = value;
    squareCorners(doc, game, spec, near, kept);
  };
  /** The problems the map had before the stroke, by rule and cell; asked for only when needed. */
  let before: Set<string> | null = null;

  let keep = changing;
  const leftOut: Violation[] = [];
  for (;;) {
    write(keep);
    const found = validate(plainDoc(doc), game, check);
    if (!found.some((v) => v.cells.some((c) => c.grid === grid && old.has(key(c.x, c.y))))) break;
    if (!before) {
      write([]);
      before = problemsAt(validate(plainDoc(doc), game, check), grid);
      write(keep);
    }
    const had = before;
    const broken = (c: { x: number; y: number }, ruleId: string) =>
      !had.has(`${ruleId}|${key(c.x, c.y)}`);
    const keeping = new Set(keep.map(([x, y]) => key(x, y)));
    const out = new Set<string>();
    for (const v of found) {
      const named = v.cells.filter(
        (c): c is Cell => c.grid === grid && keeping.has(key(c.x, c.y)) && broken(c, v.ruleId),
      );
      for (const c of named) out.add(key(c.x, c.y));
      if (named.length) leftOut.push({ ...v, cells: named });
    }
    if (!out.size) break;
    keep = keep.filter(([x, y]) => !out.has(key(x, y)));
  }
  return ok(leftOut.length ? { leftOut } : undefined);
}

/** The map's paths, from its profile, when it has a grid layer for them. */
function pathsOf(game: Bound): PathLayer | undefined {
  const spec = game.paths;
  return spec && game.layers[spec.layer]?.kind === "grid" ? spec : undefined;
}

const setPath: OpFn = (doc, op, game) => {
  const spec = pathsOf(game);
  if (!spec) return refuse(op, "no paths on this map");
  const { type } = op;
  if (typeof type !== "string") return refuse(op, "no type");
  if (!matchingPattern(game, type, spec.takes)) return refuse(op, "not a path here");
  const cells = cellsOf(game, spec, op.cells);
  if (typeof cells === "string") return refuse(op, cells);
  return stroke(doc, game, spec, cells, type);
};

const clearPath: OpFn = (doc, op, game) => {
  const spec = pathsOf(game);
  if (!spec) return refuse(op, "no paths on this map");
  const cells = cellsOf(game, spec, op.cells);
  if (typeof cells === "string") return refuse(op, cells);
  return stroke(doc, game, spec, cells, null);
};

/** Each corner of a cell, as the step from the cell to its point in the corner layer. */
const CORNER_STEP: Record<CellCorner, PathCell> = {
  nw: [0, 0],
  ne: [1, 0],
  sw: [0, 1],
  se: [1, 1],
};

/**
 * One corner, shaped or squared. The op only writes it: whether the map allows the shape there
 * (an outer corner of a path at least 2 cells long, on the island: rule P3) is the rules' to say,
 * and a strict transaction rejects one they refuse.
 */
const setCorner: OpFn = (doc, op, game) => {
  const spec = pathsOf(game);
  const corners = spec?.corners;
  const layer = corners && game.layers[corners.layer];
  if (!spec || !corners || layer?.kind !== "grid") return refuse(op, "no path corners on this map");
  const cells = cellsOf(game, spec, [op.cell]);
  if (typeof cells === "string") return refuse(op, cells);
  const { corner, shape } = op;
  if (typeof corner !== "string" || !Object.hasOwn(CORNER_STEP, corner))
    return refuse(op, "not a corner");
  if (shape !== null && (typeof shape !== "string" || !corners.shapes.includes(shape)))
    return refuse(op, "not a corner shape here");
  const [[x, y]] = cells;
  const [dx, dy] = CORNER_STEP[corner as CellCorner];
  const [vx, vy] = [x + dx, y + dy];
  const [w, h] = game.space.grids[layer.grid].size;
  if (vx >= w || vy >= h) return refuse(op, "off the grid");
  const shapes = gridLayer<unknown>(doc, corners.layer).cells;
  if ((shapes[vy][vx] ?? null) !== shape) shapes[vy][vx] = shape;
};

/** The shared ops for paths, by name. A map type's op table adds them to its own. */
export const pathOps: OpTable = { setPath, clearPath, setCorner };
