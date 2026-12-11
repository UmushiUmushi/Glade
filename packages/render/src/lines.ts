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

/**
 * How areas look. The area under the pointer: the design's sizes, in interface pixels, and its
 * line's and fill's alphas, and its name in a pill. Every area, when all show: a thin, faint line
 * and the names along the map's edges, which fade as the view closes in.
 */
export const AREA_LOOK = {
  lineWidth: 2.5,
  dash: [7, 5],
  radius: 10,
  lineAlpha: 0.95,
  fillAlpha: 0.08,
  /** The label: a pill this far right of the area's corner and down from its top line. */
  label: { left: 8, top: -13, size: 12, height: 18, padX: 10, padY: 2 },
  /** Every area's line when all show: one interface pixel, faint, in the map's grid colour. */
  faint: { lineWidth: 1, alpha: 0.35 },
  /**
   * The names along the map's edges, lying on the ground: about `px` interface pixels tall at the
   * middle of the view, but between `min` and `max` of an area, and so that two side by side keep
   * `room` of an area round them, however they turn; `gap` of their height off the map's edge; in
   * white (`color`, r,g,b) at `alpha`, but in a soft dark slate (`onLight`) on a light backdrop
   * (edgeInk), where white would not show. A name's box is `em` times its font's size.
   */
  edge: {
    px: 22,
    min: 0.18,
    max: 0.4,
    room: 0.9,
    gap: 0.35,
    color: "255,255,255",
    alpha: 0.85,
    onLight: { color: "30,42,50", alpha: 0.75 },
  },
  em: 1.25,
  /** The faint lines and the names show with `full` areas or more across the view, none at `gone`. */
  fade: { full: 6, gone: 4 },
} as const;

/** How a map names its areas: each column, each row, and each area. */
export interface AreaNames {
  /** A column's name, along the map's south side: "3" for the third. */
  column(column: number): string;
  /** A row's name, down the map's west side: "C" for the third. */
  row(row: number): string;
  /** An area's whole name, in its pill: "Area C3", its row's and its column's. */
  area(column: number, row: number): string;
}

/** A row's letters, from 0: A to Z, then AA, AB… */
export function rowLetters(row: number): string {
  let n = Math.max(0, Math.floor(row)) + 1;
  let out = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/** Areas' names when the game gives none: rows are letters, columns numbers, "Area C3". */
export const DEFAULT_AREA_NAMES: AreaNames = {
  column: (column) => String(column + 1),
  row: rowLetters,
  area: (column, row) => `Area ${rowLetters(row)}${column + 1}`,
};

/** A name along the map's edge: a row's down the west side, a column's along the south side. */
export interface EdgeLabel {
  text: string;
  edge: "west" | "south";
  /** Its middle along its edge, in world units: its row's middle y, or its column's middle x. */
  along: number;
  /** How wide its box is for a height of 1. */
  aspect: number;
}

/** An edge label laid on the ground: its middle outside the map and its size, in world units. */
export interface PlacedLabel extends EdgeLabel {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The names along an area grid's edges, once each: every row's down the map's west side, every
 * column's along its south side (the near side, north up). `aspect` says how wide a text's box is
 * for a height of 1.
 */
export function edgeLabels(
  space: Space,
  grid: string,
  names: Pick<AreaNames, "column" | "row">,
  aspect: (text: string) => number,
): EdgeLabel[] {
  const g = gridDef(space, grid);
  const out: EdgeLabel[] = [];
  for (let row = 0; row < g.size[1]; row++) {
    const a = areaOf(space, grid, 0, row);
    if (!a) continue;
    const text = names.row(row);
    out.push({ text, edge: "west", along: a.box.y + a.box.h / 2, aspect: aspect(text) });
  }
  for (let column = 0; column < g.size[0]; column++) {
    const a = areaOf(space, grid, column, 0);
    if (!a) continue;
    const text = names.column(column);
    out.push({ text, edge: "south", along: a.box.x + a.box.w / 2, aspect: aspect(text) });
  }
  return out;
}

/** Half the widest label's diagonal, for a height of 1: how far it reaches from its middle as it turns. */
const reachOf = (labels: readonly EdgeLabel[]) =>
  Math.max(0.5, ...labels.map((l) => Math.hypot(l.aspect, 1) / 2));

/**
 * How tall the edge labels are, in world units, in a view that shows `perPx` world units a CSS px
 * at its middle: about AREA_LOOK.edge.px interface pixels (`unit` CSS px each), so they stay
 * readable zoomed out, but between `min` and `max` of an area, and never so big that two side by
 * side would meet, however they turn.
 */
export function edgeLabelHeight(
  space: Space,
  grid: string,
  labels: readonly EdgeLabel[],
  perPx: number,
  unit: number,
): number {
  const E = AREA_LOOK.edge;
  const area = Math.min(...gridDef(space, grid).cell);
  const most = Math.min(E.max * area, (E.room * area) / (2 * reachOf(labels)));
  return Math.min(most, Math.max(E.min * area, E.px * unit * perPx));
}

/**
 * The edge labels laid on the ground at a height `h`: each in the middle of its row or column,
 * outside the map, `gap` of its height clear of the map's edge however it turns about its middle.
 * Each lies inside its own row's or column's strip, so no two ever cover each other, in any view.
 */
export function placeEdgeLabels(
  space: Space,
  labels: readonly EdgeLabel[],
  h: number,
): PlacedLabel[] {
  const B = space.bounds;
  const off = (edge: EdgeLabel["edge"]) =>
    h * (AREA_LOOK.edge.gap + reachOf(labels.filter((l) => l.edge === edge)));
  const west = off("west");
  const south = off("south");
  return labels.map((l) => {
    const w = l.aspect * h;
    return l.edge === "west"
      ? { ...l, x: B.x - west, y: l.along, w, h }
      : { ...l, x: l.along, y: B.y + B.h + south, w, h };
  });
}

/**
 * The box round the map and its edge labels laid at a height `h`, however they turn, in world
 * units: what Fit frames while they show.
 */
export function labelledBox(space: Space, labels: readonly EdgeLabel[], h: number): Box {
  const B = space.bounds;
  let [x0, y0, x1, y1] = [B.x, B.y, B.x + B.w, B.y + B.h];
  for (const p of placeEdgeLabels(space, labels, h)) {
    const r = Math.hypot(p.w, p.h) / 2;
    x0 = Math.min(x0, p.x - r);
    y0 = Math.min(y0, p.y - r);
    x1 = Math.max(x1, p.x + r);
    y1 = Math.max(y1, p.y + r);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * A backdrop at least this light (its relative luminance, 0 for black to 1 for white) takes the
 * edge names' dark ink: about where white and the dark slate read equally well on it.
 */
export const LIGHT_BACKDROP = 0.25;

/**
 * The colour of the names along the map's edges in a view whose backdrop is `backdrop` ("#rrggbb",
 * the look's for the hour; none in the Plan, which draws them on the map's own dark surround):
 * white, or the soft dark slate on a light backdrop (Iso by day, where the ground round the map
 * is pale too), so they read.
 */
export function edgeInk(backdrop?: string | null): LineColor {
  const E = AREA_LOOK.edge;
  const light = !!backdrop && luminance(backdrop) >= LIGHT_BACKDROP;
  return light ? { ...E.onLight } : { color: E.color, alpha: E.alpha };
}

/** A "#rrggbb" colour's relative luminance (as for contrast), 0..1; 0 for anything else. */
function luminance(hex: string): number {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return 0;
  const lin = (i: number) => {
    const v = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(0) + 0.7152 * lin(1) + 0.0722 * lin(2);
}

/**
 * How much of the faint lines and the edge names show in a view `across` areas wide at its
 * middle: all of them zoomed out, fading as the view closes in, none once it is a few areas wide.
 * A map narrower than that (`map` areas wide) counts against its own width: its names show whole
 * when it all shows, and fade as the view closes in to a part of it.
 */
export function areaFade(across: number, map = Infinity): number {
  const { full, gone } = AREA_LOOK.fade;
  const share = Math.min(1, map / full);
  const t = Math.min(1, Math.max(0, (across / share - gone) / (full - gone)));
  return t * t * (3 - 2 * t);
}

/** An edge label's font, as a canvas font, for a box `h` px tall. */
export function edgeFont(look: AreaLook, h: number): string {
  return `${look.weight} ${Math.round((h / AREA_LOOK.em) * 100) / 100}px ${look.font}`;
}

/** How wide an edge label's box is for a height of 1, measured on a canvas: its text and a little more. */
export function edgeAspect(
  ctx: Pick<CanvasRenderingContext2D, "font" | "measureText">,
  text: string,
  look: AreaLook,
): number {
  const h = 100;
  ctx.font = edgeFont(look, h);
  return (ctx.measureText(text).width + 0.2 * h) / h;
}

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
