// The host's lines over a map, as data both views draw: the cell lines of one of the map's grids and
// its areas inside a world box, the same lines laid on the ground for 3D (they climb each step of
// the ground, so they lie on its steep faces too), and an area's label. The plan draws them on a canvas
// (@glade/viewport), 3D with three.js (@glade/three).

import { clipBox, gridDef, type Box, type Space } from "@glade/core";

const EPS = 1e-9;

/** Where a grid's lines run inside a box: the x of each north–south line, the y of each east–west one. */
export interface GridLines {
  xs: number[];
  ys: number[];
  /** The box they span: the one asked for, inside the map. */
  box: Box;
}

/** The edges of one axis of a grid between lo and hi, both ends included where they fall on one. */
function edges(origin: number, cell: number, count: number, lo: number, hi: number): number[] {
  const first = Math.max(0, Math.ceil((lo - origin) / cell - EPS));
  const last = Math.min(count, Math.floor((hi - origin) / cell + EPS));
  const out: number[] = [];
  for (let i = first; i <= last; i++) out.push(origin + i * cell);
  return out;
}

/** The lines of a grid of the map's space inside a world box, on the map only. */
export function gridLines(space: Space, grid: string, box: Box): GridLines {
  const g = gridDef(space, grid);
  const b = clipBox(space, box);
  if (b.w <= 0 || b.h <= 0) return { xs: [], ys: [], box: b };
  return {
    xs: edges(g.origin[0], g.cell[0], g.size[0], b.x, b.x + b.w),
    ys: edges(g.origin[1], g.cell[1], g.size[1], b.y, b.y + b.h),
    box: b,
  };
}

/** One area: its column and row in the map's area grid (from 0), and its box on the map. */
export interface MapArea {
  column: number;
  row: number;
  box: Box;
}

/** The area at a cell of the area grid, its box clipped to the map; null off the grid. */
function areaOf(space: Space, grid: string, column: number, row: number): MapArea | null {
  const g = gridDef(space, grid);
  if (column < 0 || row < 0 || column >= g.size[0] || row >= g.size[1]) return null;
  const box = clipBox(space, {
    x: g.origin[0] + column * g.cell[0],
    y: g.origin[1] + row * g.cell[1],
    w: g.cell[0],
    h: g.cell[1],
  });
  return box.w > 0 && box.h > 0 ? { column, row, box } : null;
}

/** The areas of an area grid that a world box overlaps, row by row. */
export function areasIn(space: Space, grid: string, box: Box): MapArea[] {
  const g = gridDef(space, grid);
  const b = clipBox(space, box);
  if (b.w <= 0 || b.h <= 0) return [];
  const range = (o: number, c: number, lo: number, hi: number) =>
    [Math.floor((lo - o) / c + EPS), Math.ceil((hi - o) / c - EPS) - 1] as const;
  const [c0, c1] = range(g.origin[0], g.cell[0], b.x, b.x + b.w);
  const [r0, r1] = range(g.origin[1], g.cell[1], b.y, b.y + b.h);
  const out: MapArea[] = [];
  for (let row = r0; row <= r1; row++) {
    for (let column = c0; column <= c1; column++) {
      const area = areaOf(space, grid, column, row);
      if (area) out.push(area);
    }
  }
  return out;
}

/** The area a world point is in, or null off the map. */
export function areaAt(space: Space, grid: string, p: { x: number; y: number }): MapArea | null {
  const B = space.bounds;
  if (p.x < B.x || p.y < B.y || p.x >= B.x + B.w || p.y >= B.y + B.h) return null;
  const g = gridDef(space, grid);
  const column = Math.floor((p.x - g.origin[0]) / g.cell[0] + EPS);
  const row = Math.floor((p.y - g.origin[1]) / g.cell[1] + EPS);
  return areaOf(space, grid, column, row);
}

/** A straight line on the map: along x (from x0 to x1 at y) or along y (from y0 to y1 at x). */
export interface MapLine {
  axis: "x" | "y";
  /** The y of a line along x, the x of a line along y. */
  at: number;
  from: number;
  to: number;
}

/** A grid's lines as lines on the map. */
export function linesOf(lines: GridLines): MapLine[] {
  const { box } = lines;
  return [
    ...lines.ys.map((y): MapLine => ({ axis: "x", at: y, from: box.x, to: box.x + box.w })),
    ...lines.xs.map((x): MapLine => ({ axis: "y", at: x, from: box.y, to: box.y + box.h })),
  ];
}

/** The sides of some areas as lines on the map, each side two areas share once. */
export function areaSides(areas: readonly MapArea[]): MapLine[] {
  const seen = new Map<string, MapLine>();
  for (const { box: b } of areas) {
    const sides: MapLine[] = [
      { axis: "x", at: b.y, from: b.x, to: b.x + b.w },
      { axis: "x", at: b.y + b.h, from: b.x, to: b.x + b.w },
      { axis: "y", at: b.x, from: b.y, to: b.y + b.h },
      { axis: "y", at: b.x + b.w, from: b.y, to: b.y + b.h },
    ];
    for (const s of sides) seen.set(`${s.axis} ${s.at} ${s.from} ${s.to}`, s);
  }
  return [...seen.values()];
}

// ---- on the ground (3D) ----

/** How lines lie on the ground in 3D. Lengths are in world units. */
export interface DrapeOptions {
  /** 3D units per world unit (Render3D.scale). */
  scale: number;
  /**
   * The finest grid's cell edges along each axis (origin and cell size): the ground's height may
   * change only there, so the line is checked once per cell.
   */
  fine: { origin: [number, number]; cell: [number, number] };
  /** The longest straight piece on level ground: a curved world bends between points. */
  span: number;
  /** How far above the ground the line lies, so the ground doesn't hide it. */
  lift: number;
  /** How far a climb up or down a step stands off the step's face, on its low side. */
  standOff: number;
}

/**
 * How the host's lines lie on a map's ground: a hair above it, climbing a step a little off its
 * face, in straight pieces of at most four of the finest grid's cells.
 */
export function drapeOptions(space: Space, fine: string, scale: number): DrapeOptions {
  const g = gridDef(space, fine);
  return {
    scale,
    fine: { origin: g.origin, cell: g.cell },
    span: 4 * Math.min(...g.cell),
    lift: 0.03,
    standOff: 0.12,
  };
}

/**
 * One line on the ground, as 3D points (x, y, z, x, y, z, …; y up, world y is 3D z) to join one
 * after the other. It follows the ground's height (`ground`, in 3D units, at a world point), and
 * where the ground steps up or down it climbs straight up or down beside the step, so it lies on
 * the step's face too. A line along a step's edge lies on the step's top.
 */
export function drapeLine(
  line: MapLine,
  ground: (x: number, y: number) => number,
  o: DrapeOptions,
): number[] {
  const k = o.scale;
  const lift = o.lift * k;
  const along = line.axis === "x" ? 0 : 1;
  const world = (s: number): [number, number] => (along === 0 ? [s, line.at] : [line.at, s]);
  // The ground on both sides of the line: a line on a step's edge lies on its top.
  const across = 1e-4;
  const height = (s: number) => {
    const [x, y] = world(s);
    const [dx, dy] = along === 0 ? [0, across] : [across, 0];
    return Math.max(ground(x - dx, y - dy), ground(x + dx, y + dy));
  };
  const out: number[] = [];
  const put = (s: number, h: number) => {
    const [x, y] = world(s);
    out.push(x * k, h + lift, y * k);
  };
  const stops = cellEdges(o.fine.origin[along], o.fine.cell[along], line.from, line.to);
  let last = line.from;
  let level = height((stops[0] + stops[1]) / 2);
  put(line.from, level);
  for (let i = 1; i < stops.length - 1; i++) {
    const s = stops[i];
    const next = height((s + stops[i + 1]) / 2);
    if (next === level) continue;
    // Climb beside the step, on its low side, so the step's face doesn't hide the climb.
    const side = next < level ? 1 : -1;
    const room = Math.min(o.standOff, (stops[i + 1] - s) / 2, (s - stops[i - 1]) / 2);
    const c = s + side * room;
    levelTo(put, last, c, level, o.span);
    put(c, next);
    last = c;
    level = next;
  }
  levelTo(put, last, line.to, level, o.span);
  return out;
}

/** From `lo` to `hi`: both ends and every cell edge of a grid axis between them. */
function cellEdges(origin: number, cell: number, lo: number, hi: number): number[] {
  const out = [lo];
  for (let i = Math.floor((lo - origin) / cell + EPS) + 1; origin + i * cell < hi - EPS; i++) {
    out.push(origin + i * cell);
  }
  out.push(hi);
  return out;
}

/** Level ground after `from` up to `to`: points at most `span` apart, the last at `to`. */
function levelTo(
  put: (s: number, h: number) => void,
  from: number,
  to: number,
  h: number,
  span: number,
): void {
  const length = to - from;
  if (Math.abs(length) < EPS) return;
  const pieces = Math.max(1, Math.ceil(Math.abs(length) / span - EPS));
  for (let i = 1; i <= pieces; i++) put(from + (length * i) / pieces, h);
}

/** Joined points (x, y, z, …) as separate segments: each pair of points one segment. */
export function segmentsOf(points: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 3; i < points.length; i += 3) {
    out.push(points[i - 3], points[i - 2], points[i - 1], points[i], points[i + 1], points[i + 2]);
  }
  return out;
}

/** Lines on the ground as segments, ready for a line mesh. */
export function drapeLines(
  lines: readonly MapLine[],
  ground: (x: number, y: number) => number,
  o: DrapeOptions,
): Float32Array {
  const parts = lines.map((l) => segmentsOf(drapeLine(l, ground, o)));
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/**
 * The ground's height in the middle of every cell of the finest grid, row by row: all draped lines
 * depend on, since the height changes only at cell edges. Two equal lists lay the same lines.
 */
export function groundHeights(
  space: Space,
  fine: string,
  ground: (x: number, y: number) => number,
): Float32Array {
  const { cell, origin, size } = gridDef(space, fine);
  const out = new Float32Array(size[0] * size[1]);
  for (let j = 0; j < size[1]; j++) {
    const y = origin[1] + (j + 0.5) * cell[1];
    for (let i = 0; i < size[0]; i++)
      out[j * size[0] + i] = ground(origin[0] + (i + 0.5) * cell[0], y);
  }
  return out;
}

/** Whether two height lists are the same. */
export function sameHeights(a: Float32Array | null, b: Float32Array | null): boolean {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// ---- how they look ----

/** Cells smaller than this on screen, in CSS px, get no lines: they would grey the whole map. */
export const MIN_CELL_PX = 3;

/** Cells this big on screen, in CSS px, or bigger get their lines' full colour; smaller, fainter. */
export const FULL_CELL_PX = 12;

/** How a grid's lines look: "r,g,b" and an alpha (the map's SnapGrid). */
export interface LineColor {
  color: string;
  alpha: number;
}

/** How areas look, from the theme: the line, the label, and the interface's size. */
export interface AreaLook {
  /** The line's colour and the label's text colour (the theme's selected colour): "#f9e260". */
  line: string;
  /** The label's fill (the theme's one dark fill): "#3d3632". */
  fill: string;
  /** The label's font family and weight. */
  font: string;
  weight: string;
  /** One interface pixel, in CSS px: the design's sizes are drawn at this scale. */
  unit: number;
}

/** The design's sizes for an area, in interface pixels, and its line's and fill's alphas. */
export const AREA_LOOK = {
  lineWidth: 2.5,
  dash: [7, 5],
  radius: 10,
  lineAlpha: 0.95,
  fillAlpha: 0.08,
  /** The label: a pill this far right of the area's corner and down from its top line. */
  label: { left: 8, top: -13, size: 12, height: 18, padX: 10, padY: 2 },
} as const;

/** Area lines and labels when no theme gives their colours: yellow on a dark pill. */
export const DEFAULT_AREA_LOOK: AreaLook = {
  line: "#f9e260",
  fill: "#3d3632",
  font: "system-ui, sans-serif",
  weight: "900",
  unit: 1,
};

/** A colour as "r,g,b" from "#rrggbb" ("" for anything else). */
export function rgbOf(hex: string): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  return m
    ? m
        .slice(1)
        .map((h) => parseInt(h, 16))
        .join(",")
    : "";
}

/** An area label's font, as a canvas font. */
export function labelFont(look: AreaLook): string {
  const px = Math.round(AREA_LOOK.label.size * look.unit * 100) / 100;
  return `${look.weight} ${px}px ${look.font}`;
}

/** The size of an area's label pill, in CSS px, for a context that measures text. */
export function labelSize(
  ctx: Pick<CanvasRenderingContext2D, "font" | "measureText">,
  text: string,
  look: AreaLook,
): { w: number; h: number } {
  const L = AREA_LOOK.label;
  ctx.font = labelFont(look);
  const w = ctx.measureText(text).width + 2 * L.padX * look.unit;
  return { w: Math.ceil(w), h: (L.height + 2 * L.padY) * look.unit };
}

/** Draws an area's label: a pill in the label's fill with the text in the line's colour. */
export function drawAreaLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  left: number,
  top: number,
  look: AreaLook,
): void {
  const { w, h } = labelSize(ctx, text, look);
  ctx.fillStyle = look.fill;
  ctx.beginPath();
  ctx.roundRect(left, top, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = look.line;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText(text, left + w / 2, top + h / 2);
}
