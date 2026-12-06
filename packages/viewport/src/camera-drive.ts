// Moves the viewport's cameras: a drag, a zoom towards a point, and the steady motion of held
// keys, each done to the 2D plan's camera or the 3D stage's, whichever view shows. The plan's
// moves are plan-camera's pure functions; the 3D ones are the stage's (packages/three).

import type { Box } from "@glade/core";
import type { MapScene } from "@glade/three";
import {
  KEY_PAN_PX_PER_S,
  KEY_TURN_DEG_PER_S,
  KEY_ZOOM_PER_S,
  ORBIT_DEG_PER_PX,
  type DragKind,
  type Motion,
} from "./camera-input";
import { fitPlan, keepOverMap, panPlan, zoomPlan, type PlanCamera, type Size } from "./plan-camera";
import type { ViewKind } from "./views";

/** What a camera move needs of the viewport: the view on show, its cameras, its size, the map. */
export interface CameraHost {
  view: ViewKind;
  plan: PlanCamera | null;
  planDirty: boolean;
  size: Size;
  map: { space: { bounds: Box } } | null;
  scene: MapScene | null;
}

/** The 3D stage, when 3D shows and is ready. */
function stageOf(host: CameraHost): MapScene["stage"] | null {
  return host.view === "3d" ? (host.scene?.stage ?? null) : null;
}

/** Give the plan a new camera, kept over the map, and ask for a redraw. */
function movePlan(host: CameraHost, move: (cam: PlanCamera, fit: PlanCamera) => PlanCamera): void {
  if (host.view !== "2d" || !host.plan || !host.map) return;
  const bounds = host.map.space.bounds;
  host.plan = keepOverMap(move(host.plan, fitPlan(bounds, host.size)), bounds);
  host.planDirty = true;
}

/**
 * One step of a drag by (dx, dy) CSS px that ends at `at`. An orbit drag turns the 3D camera round
 * what it looks at; where nothing turns (the plan, and 3D from the top, both north up) it pans,
 * like a pan drag: the map follows the pointer.
 */
export function dragCamera(
  host: CameraHost,
  kind: DragKind,
  dx: number,
  dy: number,
  at: { x: number; y: number },
): void {
  const stage = stageOf(host);
  if (stage && kind === "orbit" && stage.mode !== "top") {
    // The map turns with the pointer: a drag to the right swings the camera round to the left.
    stage.orbitBy(-dx * ORBIT_DEG_PER_PX, dy * ORBIT_DEG_PER_PX);
    return;
  }
  if (stage) stage.dragBy(at.x - dx, at.y - dy, at.x, at.y);
  else movePlan(host, (cam) => panPlan(cam, dx, dy));
}

/** Zoom by `factor` (above 1 zooms in), keeping what is under `at` (CSS px) where it is. */
export function zoomCamera(host: CameraHost, factor: number, at: { x: number; y: number }): void {
  const stage = stageOf(host);
  if (stage) stage.zoomAtPoint(1 / factor, at.x, at.y);
  else movePlan(host, (cam, fit) => zoomPlan(cam, factor, at, host.size, fit));
}

/** Frames this far apart or more (s) move the camera as if this far apart: a stall is no leap. */
const MAX_STEP_S = 0.1;

/** `dt` seconds of the held keys' motion: sliding, turning (3D only) and zooming on the middle. */
export function moveCamera(host: CameraHost, motion: Motion, dt: number): void {
  const t = Math.min(MAX_STEP_S, Math.max(0, dt));
  if (t === 0) return;
  const px = KEY_PAN_PX_PER_S * t;
  const zoom = KEY_ZOOM_PER_S ** (motion.zoom * t);
  const stage = stageOf(host);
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
  if (motion.zoom) movePlan(host, (cam, fit) => zoomPlan(cam, zoom, middle, host.size, fit));
}
