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

/**
 * CSS px along each edge of the view that the page's own parts take (its bars and panels, which
 * float over the map): Fit keeps the map clear of them.
 */
export interface FitRoom {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** No room taken: the whole view is free. */
export const NO_ROOM: FitRoom = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * The share of the view, each way, that the page's parts must leave free for Fit to keep clear of
 * them: past that (a window too small for its panels), Fit takes the whole view that way.
 */
const LEAST_FREE = 0.4;

/**
 * The room Fit keeps clear of, in a view of `size`: the room asked for, none below 0, and none
 * across or up the view where it would leave less than LEAST_FREE of it free.
 */
export function usableRoom(room: FitRoom, size: Size): FitRoom {
  const [top, right, bottom, left] = [room.top, room.right, room.bottom, room.left].map((v) =>
    Number.isFinite(v) ? Math.max(0, v) : 0,
  );
  const across = size.w - left - right >= LEAST_FREE * size.w;
  const up = size.h - top - bottom >= LEAST_FREE * size.h;
  return {
    top: up ? top : 0,
    right: across ? right : 0,
    bottom: up ? bottom : 0,
    left: across ? left : 0,
  };
}

/**
 * The whole box, centred in the part of the view the room leaves free, with a small margin: as
 * fitPlan, in that part.
 */
export function fitPlanIn(bounds: Box, size: Size, room: FitRoom, margin = FIT_MARGIN): PlanCamera {
  const free = {
    w: Math.max(1, size.w - room.left - room.right),
    h: Math.max(1, size.h - room.top - room.bottom),
  };
  const cam = fitPlan(bounds, free, margin);
  // The free part's middle lies this far right of and below the view's.
  const right = (room.left - room.right) / 2;
  const down = (room.top - room.bottom) / 2;
  return { ...cam, cx: cam.cx - right / cam.pxPerUnit, cy: cam.cy - down / cam.pxPerUnit };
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
 * is, within `range`. At a limit the view stays put: it does not slide towards the point. Past a
 * limit already (Fit can show more than a zoom goes out to), a zoom never goes the other way.
 */
export function zoomPlan(
  cam: PlanCamera,
  factor: number,
  at: { x: number; y: number },
  size: Size,
  range: ZoomRange,
): PlanCamera {
  const [min, max] = [Math.min(range.min, cam.pxPerUnit), Math.max(range.max, cam.pxPerUnit)];
  const pxPerUnit = Math.min(max, Math.max(min, cam.pxPerUnit * factor));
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
