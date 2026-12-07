// The host's lines on the plan: the cell lines of one of the map's grids, one CSS pixel wide at
// every zoom, and its areas, each a dashed line in the theme's selected colour round a faint fill,
// with its label. Which lines show is the planner's (MapLines); a grid's colour is the map's (its
// snap grid), the areas' look the theme's (AreaLook). They are drawn over the plan, on its own layer.

import { gridDef, type Box, type Space } from "@glade/core";
import {
  AREA_LOOK,
  FULL_CELL_PX,
  MIN_CELL_PX,
  areaAt,
  areasIn,
  drawAreaLabel,
  gridLines,
  labelSize,
  rgbOf,
  type AreaLook,
  type LineColor,
  type MapArea,
  type RenderableMap,
  type WorldToScreen,
} from "@glade/render";

/** An area's name on the map, from its column and row (from 0): "Area C3". */
export type AreaLabel = (column: number, row: number) => string;

/** Which of the host's lines show on the map. */
export interface MapLines {
  /** A grid of the map's space whose cell lines show, or null for none. */
  grid: string | null;
  /** Area lines and labels: every area, only the one under the pointer, or none. */
  areas: "all" | "pointer" | "none";
  /** The areas' names; letters for columns and numbers for rows ("Area C3") when left out. */
  areaLabel?: AreaLabel;
}

export const NO_LINES: MapLines = { grid: null, areas: "none" };

/** An area's name when the game gives none: "Area C3" for column 2, row 2. */
export const defaultAreaLabel: AreaLabel = (column, row) =>
  `Area ${String.fromCharCode(65 + column)}${row + 1}`;

/** The colour of a grid's lines: its snap grid's, else the first snap grid's, else a soft grey. */
export function gridColor(map: Pick<RenderableMap, "ui">, grid: string): LineColor {
  const snap = map.ui.grids?.().snap ?? [];
  const s = snap.find((g) => g.grid === grid) ?? snap[0];
  return s ? { color: s.color, alpha: s.alpha } : { color: "20,20,20", alpha: 0.35 };
}

/** The areas that show: all of them inside a box, the one under a point, or none. */
export function shownAreas(
  space: Space,
  grid: string | undefined,
  lines: MapLines,
  box: Box,
  pointer: { x: number; y: number } | null,
): MapArea[] {
  if (!grid || lines.areas === "none") return [];
  if (lines.areas === "all") return areasIn(space, grid, box);
  const one = pointer ? areaAt(space, grid, pointer) : null;
  return one ? [one] : [];
}

/** A line `width` device px wide at screen position v, on whole pixels so it stays crisp. */
const crisp = (v: number, width: number) => Math.round(v - width / 2) + width / 2;

/**
 * A grid's lines over the visible part of the map, one CSS px wide (`dpr` device px), whatever the
 * zoom. `screen` takes world units to device px. Small cells get fainter lines, so a map seen
 * whole isn't greyed by them, and too small ones none.
 */
export function drawGridLines(
  ctx: CanvasRenderingContext2D,
  space: Space,
  grid: string,
  visible: Box,
  screen: WorldToScreen,
  dpr: number,
  color: LineColor,
): void {
  const [cw, ch] = gridDef(space, grid).cell;
  const cellPx = (Math.min(cw, ch) * screen.scale) / dpr;
  if (cellPx < MIN_CELL_PX) return;
  const alpha = color.alpha * Math.min(1, cellPx / FULL_CELL_PX);
  const { xs, ys, box } = gridLines(space, grid, visible);
  const width = Math.max(1, Math.round(dpr));
  const sx = (x: number) => screen.ox + x * screen.scale;
  const sy = (y: number) => screen.oy + y * screen.scale;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.strokeStyle = `rgba(${color.color},${alpha})`;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const x of xs) {
    const X = crisp(sx(x), width);
    ctx.moveTo(X, sy(box.y));
    ctx.lineTo(X, sy(box.y + box.h));
  }
  for (const y of ys) {
    const Y = crisp(sy(y), width);
    ctx.moveTo(sx(box.x), Y);
    ctx.lineTo(sx(box.x + box.w), Y);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Areas as the design draws them: each a box with a dashed line inside its edge and rounded
 * corners, a faint fill, and its label in a pill over its top line, near its left corner. Sizes
 * are the design's, in interface pixels (`look.unit`), the same at every zoom. A label shows only
 * with room for it, the areas wider and taller on screen than it (an area cut by the map's edge
 * counts its long side), as in 3D, so labels never pile up.
 */
export function drawAreas(
  ctx: CanvasRenderingContext2D,
  areas: readonly MapArea[],
  screen: WorldToScreen,
  dpr: number,
  look: AreaLook,
  label: AreaLabel,
): void {
  if (!areas.length) return;
  const A = AREA_LOOK;
  const u = look.unit;
  const rgb = rgbOf(look.line) || "249,226,96";
  // In CSS px from here on.
  const css = (v: number, o: number) => (o + v * screen.scale) / dpr;
  const boxes = areas.map((a) => ({
    area: a,
    x: css(a.box.x, screen.ox),
    y: css(a.box.y, screen.oy),
    w: (a.box.w * screen.scale) / dpr,
    h: (a.box.h * screen.scale) / dpr,
  }));
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const inset = (A.lineWidth * u) / 2;
  ctx.lineWidth = A.lineWidth * u;
  ctx.setLineDash(A.dash.map((d) => d * u));
  ctx.strokeStyle = `rgba(${rgb},${A.lineAlpha})`;
  ctx.fillStyle = `rgba(${rgb},${A.fillAlpha})`;
  for (const b of boxes) {
    const r = Math.max(0, Math.min(A.radius * u, b.w / 2 - inset, b.h / 2 - inset));
    ctx.beginPath();
    ctx.roundRect(b.x + inset, b.y + inset, b.w - 2 * inset, b.h - 2 * inset, r);
    ctx.fill();
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const b of boxes) {
    const text = label(b.area.column, b.area.row);
    const size = labelSize(ctx, text, look);
    const cell = Math.max(b.w, b.h);
    if (cell < size.w || cell < size.h) continue;
    drawAreaLabel(ctx, text, b.x + A.label.left * u, b.y + A.label.top * u, look);
  }
  ctx.restore();
}
