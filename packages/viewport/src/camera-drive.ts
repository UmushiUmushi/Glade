// Moves the viewport's cameras: a drag, a zoom towards a point, north up, and the steady motion of
// held keys, each done to the 2D plan's camera or the 3D stage's, whichever view shows. The plan's
// moves are plan-camera's pure functions; the 3D ones are the stage's (packages/three). The plan
// stays north up: nothing here turns it. In Walk the keys walk the figure and turn the view round
// it, and the zoom moves the view nearer to it or farther, never the figure.

import type { Box } from "@glade/core";
import type { MapScene } from "@glade/three";
import {
  KEY_PAN_PX_PER_S,
  KEY_TURN_DEG_PER_S,
  KEY_ZOOM_PER_S,
  TURN_DEG_PER_PX,
  type DragKind,
  type Motion,
} from "./camera-input";
import {
  keepOverMap,
  panPlan,
  planZoomRange,
  zoomPlan,
  type PlanCamera,
  type Size,
  type ZoomRange,
} from "./plan-camera";
import type { ZoomRoom } from "./camera-glide";
import type { ViewKind } from "./views";

/**
 * What a camera move needs of the viewport: the view on show, its cameras, its size, the map and
 * how wide its tiles are (world units).
 */
export interface CameraHost {
  view: ViewKind;
  plan: PlanCamera | null;
  planDirty: boolean;
  size: Size;
  map: { space: { bounds: Box } } | null;
  tile: number;
  scene: MapScene | null;
}

/** The 3D stage, when 3D shows and is ready. */
function stageOf(host: CameraHost): MapScene["stage"] | null {
  return host.view === "3d" ? (host.scene?.stage ?? null) : null;
}

/** Give the plan a new camera, kept over the map, and ask for a redraw. */
function movePlan(host: CameraHost, move: (cam: PlanCamera, range: ZoomRange) => PlanCamera): void {
  if (host.view !== "2d" || !host.plan || !host.map) return;
  const bounds = host.map.space.bounds;
  host.plan = keepOverMap(move(host.plan, planZoomRange(bounds, host.size, host.tile)), bounds);
  host.planDirty = true;
}

/**
 * One step of a drag by (dx, dy) CSS px that ends at `at`. A pan drag slides the ground with the
 * pointer, in every view: the ground that was under the pointer stays under it. A turn drag turns
 * and tilts the 3D view round its middle; the plan, and 3D from the top, stay north up and don't
 * move.
 */
export function dragCamera(
  host: CameraHost,
  kind: DragKind,
  dx: number,
  dy: number,
  at: { x: number; y: number },
): void {
  const stage = stageOf(host);
  if (kind === "turn") {
    // The map turns with the pointer: a drag to the right swings the camera round to the left. A
    // drag down tilts the view towards straight down.
    if (stage && stage.mode !== "top") stage.orbitBy(-dx * TURN_DEG_PER_PX, dy * TURN_DEG_PER_PX);
    return;
  }
  if (stage) stage.dragBy(at.x - dx, at.y - dy, at.x, at.y);
  else movePlan(host, (cam) => panPlan(cam, dx, dy));
}

/**
 * How far the view on show can still zoom from where it is, in and out, as factors of 1 or more:
 * between the same limits as a zoom (plan-camera's, or the stage's).
 */
export function zoomRoomOf(host: CameraHost): ZoomRoom {
  const stage = stageOf(host);
  if (stage) return stage.zoomRoom();
  if (host.view !== "2d" || !host.plan || !host.map) return { in: 1, out: 1 };
  const range = planZoomRange(host.map.space.bounds, host.size, host.tile);
  const px = host.plan.pxPerUnit;
  return { in: Math.max(1, range.max / px), out: Math.max(1, px / range.min) };
}

/** Whether the view on show turns: 3D, but not from the top. The plan stays north up. */
export function turns(host: CameraHost): boolean {
  const stage = stageOf(host);
  return !!stage && stage.mode !== "top";
}

/** Zoom by `factor` (above 1 zooms in), keeping what is under `at` (CSS px) where it is. */
export function zoomCamera(host: CameraHost, factor: number, at: { x: number; y: number }): void {
  const stage = stageOf(host);
  if (stage) stage.zoomAtPoint(1 / factor, at.x, at.y);
  else movePlan(host, (cam, range) => zoomPlan(cam, factor, at, host.size, range));
}

/** Zoom by `factor` (above 1 zooms in) on the middle of the view: a zoom button's step. */
export function zoomMiddle(host: CameraHost, factor: number): void {
  const stage = stageOf(host);
  if (stage) stage.zoomAt(1 / factor, null);
  else zoomCamera(host, factor, { x: host.size.w / 2, y: host.size.h / 2 });
}

/**
 * Turn the 3D view by `deg` degrees (above 0 turns it left, like `Q`), keeping its tilt: round its
 * middle, or with `at` (CSS px, a two-finger twist) round the ground there, which stays under it.
 * Walk turns round the figure. The plan, and 3D from the top, stay north up.
 */
export function turnCamera(host: CameraHost, deg: number, at?: { x: number; y: number }): void {
  const stage = stageOf(host);
  if (!stage || stage.mode === "top") return;
  if (at) stage.turnAtPoint(deg, at.x, at.y);
  else stage.orbitBy(deg, 0);
}

/**
 * Where north is on screen, in degrees clockwise from straight up (-180 to 180): 0 in the plan
 * and from the top. A 3D camera that looks north (from the south) has north up; one that looks
 * west (from the east) has north to the right, 90.
 */
export function headingOf(host: CameraHost): number {
  const stage = stageOf(host);
  if (!stage || stage.mode === "top") return 0;
  const p = stage.camera.position;
  const t = stage.controls.target;
  const dx = p.x - t.x;
  const dz = p.z - t.z;
  if (dx === 0 && dz === 0) return 0;
  return (Math.atan2(dx, dz) * 180) / Math.PI;
}

/** Turn north up again: the 3D view turns, keeping its tilt; the plan is always north up. */
export function northUp(host: CameraHost): void {
  stageOf(host)?.northUp();
}

/** Frames this far apart or more (s) move the camera as if this far apart: a stall is no leap. */
const MAX_STEP_S = 0.1;

/** How long held keys move the camera for in a frame `dt` seconds after the last. */
export function keyTime(dt: number): number {
  return Math.min(MAX_STEP_S, Math.max(0, dt));
}

/**
 * `dt` seconds of the held keys' motion: sliding, turning and zooming on the middle. Only 3D turns
 * (Iso and Walk: the stage keeps its top view north up); the plan stays north up. In Walk, W S and
 * A D walk the figure at its own speed, forward and back, left and right of the way the view looks.
 */
export function moveCamera(host: CameraHost, motion: Motion, dt: number): void {
  const t = keyTime(dt);
  if (t === 0) return;
  const px = KEY_PAN_PX_PER_S * t;
  const zoom = KEY_ZOOM_PER_S ** (motion.zoom * t);
  const stage = stageOf(host);
  if (stage?.walking) {
    const step = stage.walkSpeed * t;
    if (motion.forward || motion.right || motion.turn)
      stage.walkStep(
        motion.forward * step,
        motion.right * step,
        motion.turn * KEY_TURN_DEG_PER_S * t,
      );
    if (motion.zoom) stage.zoomAt(1 / zoom, null);
    return;
  }
  if (stage) {
    if (motion.right || motion.forward)
      stage.panBy(motion.right * px, -motion.forward * px, host.size.h);
    if (motion.turn) stage.orbitBy(motion.turn * KEY_TURN_DEG_PER_S * t, 0);
    if (motion.zoom) stage.zoomAt(1 / zoom, null);
    return;
  }
  const middle = { x: host.size.w / 2, y: host.size.h / 2 };
  // Sliding the camera right moves the map left on screen.
  if (motion.right || motion.forward)
    movePlan(host, (cam) => panPlan(cam, -motion.right * px, motion.forward * px));
  if (motion.zoom) movePlan(host, (cam, range) => zoomPlan(cam, zoom, middle, host.size, range));
}
