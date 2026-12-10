// The 2D plan's camera, as plain numbers: which world point is at the middle of the screen, and
// how many CSS pixels one world unit takes. Fitting the map, panning and zooming are pure
// functions of it, so they are tested without a canvas.

import type { Box } from "@glade/core";

export interface PlanCamera {
  /** World point at the middle of the canvas. */
  cx: number;
  cy: number;
  /** CSS pixels per world unit: the zoom. */
  pxPerUnit: number;
}

export interface Size {
  /** CSS pixels. */
  w: number;
  h: number;
}

/** Space left round the map when it is fitted, as a share of the canvas. */
export const FIT_MARGIN = 0.04;
/**
 * How far the view zooms out: to the whole map with this much of the view left round it, on each
 * side (docs/planner/behaviour.md, Limits). The 3D view stops at the same.
 */
export const ZOOM_OUT_MARGIN = 0.1;
/** How far the view zooms in: to this many tiles across the view. The 3D view stops at the same. */
export const ZOOM_IN_TILES = 4;

/** How far a zoom may go, in CSS pixels per world unit. */
export interface ZoomRange {
  min: number;
  max: number;
}

/** The whole map, centred, with a small margin. */
export function fitPlan(bounds: Box, size: Size, margin = FIT_MARGIN): PlanCamera {
  const usable = 1 - 2 * margin;
  const pxPerUnit = Math.min((size.w * usable) / bounds.w, (size.h * usable) / bounds.h);
  return {
    cx: bounds.x + bounds.w / 2,
    cy: bounds.y + bounds.h / 2,
    pxPerUnit: Math.max(pxPerUnit, Number.EPSILON),
  };
}

/** CSS px along the view's top and bottom that the page's own bars take: Fit keeps clear of them. */
export interface FitRoom {
  top: number;
  bottom: number;
}

/**
 * The whole box, centred in the band between the room along the view's top and bottom, with a
 * small margin: as fitPlan, in the part of the view the bars leave free.
 */
export function fitPlanIn(bounds: Box, size: Size, room: FitRoom, margin = FIT_MARGIN): PlanCamera {
  const free = { w: size.w, h: Math.max(1, size.h - room.top - room.bottom) };
  const cam = fitPlan(bounds, free, margin);
  // The free band's middle lies this far below the view's.
  const shift = (room.top - room.bottom) / 2;
  return { ...cam, cy: cam.cy - shift / cam.pxPerUnit };
}

/** The world box on screen. */
export function planVisible(cam: PlanCamera, size: Size): Box {
  const w = size.w / cam.pxPerUnit;
  const h = size.h / cam.pxPerUnit;
  return { x: cam.cx - w / 2, y: cam.cy - h / 2, w, h };
}

/** A world point in CSS pixels from the canvas's top left. */
export function planToScreen(cam: PlanCamera, size: Size, p: { x: number; y: number }) {
  return {
    x: (p.x - cam.cx) * cam.pxPerUnit + size.w / 2,
    y: (p.y - cam.cy) * cam.pxPerUnit + size.h / 2,
  };
}

/** A point in CSS pixels from the canvas's top left, as a world point. */
export function screenToPlan(cam: PlanCamera, size: Size, p: { x: number; y: number }) {
  return {
    x: (p.x - size.w / 2) / cam.pxPerUnit + cam.cx,
    y: (p.y - size.h / 2) / cam.pxPerUnit + cam.cy,
  };
}

/** Move the view by a screen delta: the map follows the pointer. */
export function panPlan(cam: PlanCamera, dx: number, dy: number): PlanCamera {
  return { ...cam, cx: cam.cx - dx / cam.pxPerUnit, cy: cam.cy - dy / cam.pxPerUnit };
}

/**
 * How far the plan zooms: out to the whole map with ZOOM_OUT_MARGIN of the view round it, in to
 * ZOOM_IN_TILES tiles of `tile` world units across the view's width. On a map too small for that
 * the two meet: the whole map is as close as it gets.
 */
export function planZoomRange(bounds: Box, size: Size, tile: number): ZoomRange {
  const min = fitPlan(bounds, size, ZOOM_OUT_MARGIN).pxPerUnit;
  const max = size.w / (ZOOM_IN_TILES * Math.max(tile, Number.EPSILON));
  return { min, max: Math.max(min, max) };
}

/**
 * Zoom by `factor` (above 1 zooms in) keeping the world point under `at` (CSS pixels) where it
 * is, within `range`. At a limit the view stays put: it does not slide towards the point.
 */
export function zoomPlan(
  cam: PlanCamera,
  factor: number,
  at: { x: number; y: number },
  size: Size,
  range: ZoomRange,
): PlanCamera {
  const pxPerUnit = Math.min(range.max, Math.max(range.min, cam.pxPerUnit * factor));
  if (pxPerUnit === cam.pxPerUnit) return cam;
  const before = screenToPlan(cam, size, at);
  const zoomed = { ...cam, pxPerUnit };
  const after = screenToPlan(zoomed, size, at);
  return { ...zoomed, cx: cam.cx + before.x - after.x, cy: cam.cy + before.y - after.y };
}

/** Keep the middle of the screen over the map, so panning can't lose it. */
export function keepOverMap(cam: PlanCamera, bounds: Box): PlanCamera {
  const cx = Math.min(bounds.x + bounds.w, Math.max(bounds.x, cam.cx));
  const cy = Math.min(bounds.y + bounds.h, Math.max(bounds.y, cam.cy));
  return cx === cam.cx && cy === cam.cy ? cam : { ...cam, cx, cy };
}
