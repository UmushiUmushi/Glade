// The host's lines on the plan: the cell lines of one of the map's grids, one CSS pixel wide at
// every zoom, and its areas. With every area showing: each area's line thin and faint, and the
// areas named once along the map's edges, on the ground outside it (rows down the west side, columns
// along the south side), fading as the view closes in to a few areas. The area under the pointer:
// a dashed line in the theme's selected colour round a faint fill, and its whole name in a pill.
// Which lines show is the planner's (MapLines); a grid's colour is the map's (its snap grid), the
// areas' look the theme's (AreaLook). They are drawn over the plan, on its own layer.

import { gridDef, type Box, type Space } from "@glade/core";
import {
  AREA_LOOK,
  DEFAULT_AREA_NAMES,
  FULL_CELL_PX,
  MIN_CELL_PX,
  areaSides,
  areasIn,
  drawAreaLabel,
  edgeFont,
  gridLines,
  rgbOf,
  type AreaLook,
  type AreaNames,
  type LineColor,
  type MapArea,
  type PlacedLabel,
  type RenderableMap,
  type WorldToScreen,
} from "@glade/render";

/** Which of the host's lines show on the map. */
export interface MapLines {
  /** A grid of the map's space whose cell lines show, or null for none. */
  grid: string | null;
  /**
   * The areas: every one's line with their names along the map's edges, and the one under the
   * pointer named in a pill (`all`); only the one under the pointer (`pointer`); or none.
   */
  areas: "all" | "pointer" | "none";
  /** How the areas are named; rows letters and columns numbers ("Area C3") when left out. */
  areaNames?: AreaNames;
}

export const NO_LINES: MapLines = { grid: null, areas: "none" };

/** Areas' names when the game gives none: "Area C3" for row 2, column 2. */
export const defaultAreaNames: AreaNames = DEFAULT_AREA_NAMES;

/** The colour of a grid's lines: its snap grid's, else the first snap grid's, else a soft grey. */
export function gridColor(map: Pick<RenderableMap, "ui">, grid: string): LineColor {
  const snap = map.ui.grids?.().snap ?? [];
  const s = snap.find((g) => g.grid === grid) ?? snap[0];
  return s ? { color: s.color, alpha: s.alpha } : { color: "20,20,20", alpha: 0.35 };
}

/** The colour of every area's faint line: the map's first grid colour, faint. */
export function faintAreaColor(map: Pick<RenderableMap, "ui">): LineColor {
  const snap = map.ui.grids?.().snap ?? [];
  return { color: snap[0]?.color ?? "20,20,20", alpha: AREA_LOOK.faint.alpha };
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
 * Every area's line in the visible part of the map, thin and faint: one interface pixel wide (at
 * least one device pixel), on whole pixels, in `color`, `fade` of its strength (areaFade). Each
 * side two areas share is drawn once.
 */
export function drawFaintAreas(
  ctx: CanvasRenderingContext2D,
  space: Space,
  grid: string,
  visible: Box,
  screen: WorldToScreen,
  dpr: number,
  unit: number,
  color: LineColor,
  fade: number,
): void {
  const sides = areaSides(areasIn(space, grid, visible));
  if (!sides.length || fade <= 0) return;
  const width = Math.max(1, Math.round(AREA_LOOK.faint.lineWidth * unit * dpr));
  const sx = (x: number) => screen.ox + x * screen.scale;
  const sy = (y: number) => screen.oy + y * screen.scale;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.strokeStyle = `rgba(${color.color},${round(color.alpha * fade)})`;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const s of sides) {
    if (s.axis === "x") {
      const Y = crisp(sy(s.at), width);
      ctx.moveTo(sx(s.from), Y);
      ctx.lineTo(sx(s.to), Y);
    } else {
      const X = crisp(sx(s.at), width);
      ctx.moveTo(X, sy(s.from));
      ctx.lineTo(X, sy(s.to));
    }
  }
  ctx.stroke();
  ctx.restore();
}

/** A number to three places, for a colour's alpha. */
const round = (v: number) => Math.round(v * 1000) / 1000;

/**
 * The names along the map's edges, as they lie on the ground (placeEdgeLabels): each text in the
 * middle of its box, as tall as the box allows, in AREA_LOOK.edge's colour, `fade` of its alpha.
 */
export function drawEdgeLabels(
  ctx: CanvasRenderingContext2D,
  labels: readonly PlacedLabel[],
  screen: WorldToScreen,
  dpr: number,
  look: AreaLook,
  fade: number,
): void {
  if (!labels.length || fade <= 0) return;
  const E = AREA_LOOK.edge;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // In CSS px from here on.
  const css = (v: number, o: number) => (o + v * screen.scale) / dpr;
  ctx.font = edgeFont(look, (labels[0].h * screen.scale) / dpr);
  ctx.fillStyle = `rgba(${E.color},${round(E.alpha * fade)})`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const l of labels) ctx.fillText(l.text, css(l.x, screen.ox), css(l.y, screen.oy));
  ctx.restore();
}

/**
 * The area under the pointer, as the design draws it: a box with a dashed line inside its edge and
 * rounded corners, a faint fill, and its whole name in a pill over its top line, near its left
 * corner. Sizes are the design's, in interface pixels (`look.unit`), the same at every zoom.
 */
export function drawActiveArea(
  ctx: CanvasRenderingContext2D,
  area: MapArea,
  screen: WorldToScreen,
  dpr: number,
  look: AreaLook,
  name: string,
): void {
  const A = AREA_LOOK;
  const u = look.unit;
  const rgb = rgbOf(look.line) || "249,226,96";
  // In CSS px from here on.
  const x = (screen.ox + area.box.x * screen.scale) / dpr;
  const y = (screen.oy + area.box.y * screen.scale) / dpr;
  const w = (area.box.w * screen.scale) / dpr;
  const h = (area.box.h * screen.scale) / dpr;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const inset = (A.lineWidth * u) / 2;
  ctx.lineWidth = A.lineWidth * u;
  ctx.setLineDash(A.dash.map((d) => d * u));
  ctx.strokeStyle = `rgba(${rgb},${A.lineAlpha})`;
  ctx.fillStyle = `rgba(${rgb},${A.fillAlpha})`;
  const r = Math.max(0, Math.min(A.radius * u, w / 2 - inset, h / 2 - inset));
  ctx.beginPath();
  ctx.roundRect(x + inset, y + inset, w - 2 * inset, h - 2 * inset, r);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  drawAreaLabel(ctx, name, x + A.label.left * u, y + A.label.top * u, look);
  ctx.restore();
}
