// Picking and camera math for the 3D view, pure (tested in testkit/three/pick.test.ts). 3D x and z
// are world x and y times the scene view's scale; a ray hit on a pickable mesh goes through the
// scene view's pick, a drag off the meshes meets a horizontal plane.

import type { Bounds } from "@glade/render";
import type { Box } from "@glade/core";
import type { WalkCameraStyle } from "@glade/render";

export type V3 = [number, number, number];
export type { Bounds };

/** Where a ray meets the horizontal plane at height y, or null if it never does. */
export function rayPlaneY(origin: V3, dir: V3, y: number): V3 | null {
  if (Math.abs(dir[1]) < 1e-9) return null;
  const t = (y - origin[1]) / dir[1];
  if (t < 0) return null;
  return [origin[0] + dir[0] * t, y, origin[2] + dir[2] * t];
}

/**
 * Where a ray meets level ground at height y on a world that bends: ground `d` away from
 * `center` (x, z) is drawn lower by d² × `curve`, as the curvature shader does. The point comes
 * back unbent, where the ground really is. Null if the ray passes over the horizon. With no
 * curve this is rayPlaneY.
 */
export function rayCurvedGround(
  origin: V3,
  dir: V3,
  y: number,
  center: [x: number, z: number],
  curve: number,
): V3 | null {
  const [ox, oz] = [origin[0] - center[0], origin[2] - center[1]];
  // Along the ray, the height above the bent ground is a s² + b s + c.
  const a = curve * (dir[0] * dir[0] + dir[2] * dir[2]);
  const b = dir[1] + 2 * curve * (ox * dir[0] + oz * dir[2]);
  const c = origin[1] - y + curve * (ox * ox + oz * oz);
  const flat = a < 1e-12;
  if (flat && Math.abs(b) < 1e-9) return null;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const s = flat ? -c / b : (-b - Math.sqrt(disc)) / (2 * a);
  if (s < 0) return null;
  return [origin[0] + dir[0] * s, y, origin[2] + dir[2] * s];
}

/**
 * Where a ray meets the ground as the curvature shader draws it, for ground whose 3D height at a
 * 3D point (x, z) is `groundAt`: from `start` (the height where the ray meets the ground unbent),
 * it meets level ground at that height bent (rayCurvedGround), reads the ground's height there,
 * and goes again with it, a few `rounds` at most. The point comes back unbent, where the ground
 * really is. Null if the ray passes over the horizon.
 */
export function rayBentGround(
  origin: V3,
  dir: V3,
  start: number,
  center: [x: number, z: number],
  curve: number,
  groundAt: (x: number, z: number) => number,
  rounds = 4,
): V3 | null {
  let y = start;
  let hit: V3 | null = null;
  for (let i = 0; i < rounds; i++) {
    hit = rayCurvedGround(origin, dir, y, center, curve);
    if (!hit) return null;
    const next = groundAt(hit[0], hit[2]);
    if (Math.abs(next - y) < 1e-6) break;
    y = next;
  }
  return hit;
}

/** The 3D box of a world box between two heights. */
export function boxBounds(b: Box, scale: number, y0: number, y1: number): Bounds {
  return {
    x0: b.x * scale,
    x1: (b.x + b.w) * scale,
    z0: b.y * scale,
    z1: (b.y + b.h) * scale,
    y0,
    y1,
  };
}

/**
 * Camera position for orbiting `target` at `distance`, yaw degrees around the vertical (0 =
 * camera to the south looking north, 90 = camera to the east looking west) and pitch degrees
 * above the horizon (90 = straight down).
 */
export function orbitPosition(target: V3, distance: number, yaw: number, pitch: number): V3 {
  const y = (yaw * Math.PI) / 180;
  const p = (pitch * Math.PI) / 180;
  return [
    target[0] + distance * Math.sin(y) * Math.cos(p),
    target[1] + distance * Math.sin(p),
    target[2] + distance * Math.cos(y) * Math.cos(p),
  ];
}

/**
 * Distance at which a perspective camera sees all of `b` (by its bounding sphere), with `margin`
 * of the view left round it on each side (0.1: the sphere fills the middle 80 %).
 */
export function fitDistance(b: Bounds, fovDeg: number, aspect: number, margin = 0): number {
  const r = 0.5 * Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
  const vfov = (fovDeg * Math.PI) / 180;
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
  const half = Math.atan((1 - 2 * margin) * Math.tan(Math.min(vfov, hfov) / 2));
  return r / Math.sin(half);
}

export function boundsCenter(b: Bounds): V3 {
  return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2];
}

/** Half-height of an orthographic top-down frustum showing all of `b` at `aspect`. */
export function orthoHalfHeight(b: Bounds, aspect: number, margin = 1.04): number {
  return Math.max((b.z1 - b.z0) / 2, (b.x1 - b.x0) / 2 / aspect) * margin;
}

/**
 * Half-height of an orthographic frustum that looks at `at` (left out: the middle of `b`) from
 * `yaw` and `pitch` (orbitPosition's) and shows all of `b` at `aspect`: the flat view from a
 * slant. Every tile is then the same size on screen, near or far.
 */
export function slantHalfHeight(
  b: Bounds,
  yaw: number,
  pitch: number,
  aspect: number,
  margin = 1.04,
  at: V3 = boundsCenter(b),
): number {
  const y = (yaw * Math.PI) / 180;
  const p = (pitch * Math.PI) / 180;
  // The camera's right and up, in the world.
  const right: V3 = [Math.cos(y), 0, -Math.sin(y)];
  const up: V3 = [-Math.sin(y) * Math.sin(p), Math.cos(p), -Math.cos(y) * Math.sin(p)];
  const c = at;
  let [across, tall] = [0, 0];
  for (const x of [b.x0, b.x1]) {
    for (const h of [b.y0, b.y1]) {
      for (const z of [b.z0, b.z1]) {
        const d: V3 = [x - c[0], h - c[1], z - c[2]];
        across = Math.max(across, Math.abs(d[0] * right[0] + d[1] * right[1] + d[2] * right[2]));
        tall = Math.max(tall, Math.abs(d[0] * up[0] + d[1] * up[1] + d[2] * up[2]));
      }
    }
  }
  return Math.max(tall, across / Math.max(aspect, 1e-6)) * margin;
}

/**
 * How far a camera with a lens of `fovDeg` stands from what it looks at to show `half` above and
 * below it. The flat view's camera stands there too: its picture does not change with the
 * distance, but what the look works out from it (shadows, the lawn's detail) stays as a lens at
 * that zoom has it.
 */
export function lensDistance(half: number, fovDeg: number): number {
  return half / Math.tan((fovDeg * Math.PI) / 360);
}

/** Yaw and pitch (degrees) of a camera at `pos` looking at `target`, inverse of orbitPosition. */
export function yawPitch(pos: V3, target: V3): { yaw: number; pitch: number; distance: number } {
  const d: V3 = [pos[0] - target[0], pos[1] - target[1], pos[2] - target[2]];
  const distance = Math.hypot(...d);
  const pitch = (Math.asin(d[1] / (distance || 1)) * 180) / Math.PI;
  const yaw = (Math.atan2(d[0], d[2]) * 180) / Math.PI;
  return { yaw, pitch, distance };
}

/**
 * How steeply the orbiting camera looks down, in degrees above the horizon: never lower than 15°
 * above the ground (docs/planner/behaviour.md, Limits), and never quite straight down, where which
 * way is north is lost.
 */
export const ORBIT_PITCH = { min: 15, max: 89 } as const;

/**
 * The camera's position after orbiting `target` by a step of yaw and pitch in degrees, keeping its
 * distance. More yaw turns the camera's heading left (the camera swings round to its right). The
 * pitch stays within `limits`.
 */
export function orbitStep(
  pos: V3,
  target: V3,
  yawStep: number,
  pitchStep: number,
  limits: { min: number; max: number } = ORBIT_PITCH,
): V3 {
  const { yaw, pitch, distance } = yawPitch(pos, target);
  const p = Math.min(limits.max, Math.max(limits.min, pitch + pitchStep));
  return orbitPosition(target, distance, yaw + yawStep, p);
}

/**
 * The step a zoom really takes: `factor` scales `value` (a distance, or 1 / an orthographic zoom),
 * which stays between `lo` and `hi`. At a limit the step is 1, so nothing slides sideways.
 */
export function zoomStep(value: number, factor: number, lo: number, hi: number): number {
  const next = Math.min(hi, Math.max(lo, value * factor));
  return value > 0 ? next / value : 1;
}

/**
 * How far the view zooms: out to the whole map with `margin` of the view round it on each side,
 * in to `tiles` tiles of `tile` 3D units across the view.
 */
export interface ZoomLimits {
  margin: number;
  tiles: number;
  tile: number;
}

/**
 * How near and how far a perspective camera may be from what it looks at, for `limits`: near, the
 * view is `tiles` tiles wide there; far, the whole of `world` fits with the margin. On a map
 * smaller than that the two meet.
 */
export function distanceRange(
  world: Bounds,
  limits: ZoomLimits,
  fovDeg: number,
  aspect: number,
): { min: number; max: number } {
  const tanHalfWidth = Math.tan((fovDeg * Math.PI) / 360) * Math.max(aspect, 1e-6);
  const min = (limits.tiles * limits.tile) / (2 * tanHalfWidth);
  const max = fitDistance(world, fovDeg, aspect, limits.margin);
  return { min: Math.min(min, max), max };
}

/**
 * How small and how big the top view's half-height may be (3D units), for `limits`: small, the
 * view is `tiles` tiles wide; big, the whole of `world` fits with the margin.
 */
export function topHalfRange(
  world: Bounds,
  limits: ZoomLimits,
  aspect: number,
): { min: number; max: number } {
  const min = (limits.tiles * limits.tile) / (2 * Math.max(aspect, 1e-6));
  const max = orthoHalfHeight(world, aspect, 1 / (1 - 2 * limits.margin));
  return { min: Math.min(min, max), max };
}

/**
 * How small and how big the slanted flat view's half-height may be (3D units), for `limits`:
 * small, the view is `tiles` tiles wide; big, the whole of `world` fits with the margin whichever
 * way the view is turned (by its bounding sphere), so a turn never changes the limit.
 */
export function slantHalfRange(
  world: Bounds,
  limits: ZoomLimits,
  aspect: number,
): { min: number; max: number } {
  const a = Math.max(aspect, 1e-6);
  const min = (limits.tiles * limits.tile) / (2 * a);
  const r = 0.5 * Math.hypot(world.x1 - world.x0, world.y1 - world.y0, world.z1 - world.z0);
  const max = r / Math.min(1, a) / (1 - 2 * limits.margin);
  return { min: Math.min(min, max), max };
}

/** The walk camera at one zoom: its distance from what it looks at, its pitch and field of view. */
export interface WalkLens {
  distance: number;
  pitch: number;
  fov: number;
}

/**
 * The walk camera zoomed all the way in ("near") or out ("far"): the style's end, with what it
 * leaves out from the middle (the style's own). A style with no end there moves the camera to
 * 0.4 times its distance (in) or 1.6 times (out).
 */
export function walkEnd(w: WalkCameraStyle, end: "near" | "far"): WalkLens {
  const middle = { distance: w.distance, pitch: w.pitch, fov: w.fov };
  const e = w[end];
  if (!e) return { ...middle, distance: w.distance * (end === "near" ? 0.4 : 1.6) };
  return { ...middle, ...e };
}

/** How much a walk view shows: the picture's height at the point it looks at, in 3D units. */
export function walkSpan(v: Pick<WalkLens, "distance" | "fov">): number {
  return 2 * v.distance * Math.tan((v.fov * Math.PI) / 360);
}

/** How much the walk view shows zoomed all the way in, and all the way out. */
export function walkRange(w: WalkCameraStyle): [number, number] {
  const middle = walkSpan(w);
  return [
    Math.min(walkSpan(walkEnd(w, "near")), middle),
    Math.max(walkSpan(walkEnd(w, "far")), middle),
  ];
}

/**
 * The walk camera showing `span` (walkSpan): from the style's middle toward its near or far end,
 * the distance and the width of the lens in even steps (each zoom step the same), the pitch in a
 * line; past an end it stays there. A game whose camera moves in gives its ends a distance; one
 * that narrows its lens gives them a field of view.
 */
export function walkLens(w: WalkCameraStyle, span: number): WalkLens {
  const middle = { distance: w.distance, pitch: w.pitch, fov: w.fov };
  const s0 = walkSpan(middle);
  const end = walkEnd(w, span < s0 ? "near" : "far");
  const s1 = walkSpan(end);
  const k =
    Math.abs(s1 - s0) < 1e-9
      ? 0
      : Math.min(1, Math.max(0, Math.log(span / s0) / Math.log(s1 / s0)));
  const even = (a: number, b: number) => a * (b / a) ** k;
  const half = (fov: number) => Math.tan((fov * Math.PI) / 360);
  return {
    distance: even(middle.distance, end.distance),
    pitch: middle.pitch + (end.pitch - middle.pitch) * k,
    fov: (Math.atan(even(half(middle.fov), half(end.fov))) * 360) / Math.PI,
  };
}

/**
 * How much the walk view shows after a zoom by `factor` (below 1 nearer), between the style's
 * near and far ends (walkRange). The figure stays where it is: a zoom never walks.
 */
export function walkZoom(w: WalkCameraStyle, span: number, factor: number): number {
  const [lo, hi] = walkRange(w);
  return Math.min(hi, Math.max(lo, span * factor));
}

/**
 * Which way a figure faces, in compass degrees (0 north, 90 east), for a walk camera behind it at
 * `yaw` (orbitPosition's: 0 is the camera to the south looking north, 90 to the east looking
 * west), and back. Each is the other's inverse; both give 0 to 360.
 */
export function facingOf(yaw: number): number {
  return ((-yaw % 360) + 360) % 360;
}
export const yawOf = facingOf;

/**
 * One step of the walk: the figure's move on the ground, (forward, right) 3D units relative to the
 * way the camera looks (`from` the camera `to` the figure), kept on `bounds`. Returns the move
 * [dx, dz]; up and down follow the ground elsewhere.
 */
export function walkMove(
  from: V3,
  to: V3,
  forward: number,
  right: number,
  bounds: Pick<Bounds, "x0" | "x1" | "z0" | "z1">,
): [dx: number, dz: number] {
  let [fx, fz] = [to[0] - from[0], to[2] - from[2]];
  const len = Math.hypot(fx, fz);
  // Straight down there is no way ahead: north it is.
  [fx, fz] = len < 1e-9 ? [0, -1] : [fx / len, fz / len];
  // Right of the way ahead, seen from above with north up: (−z, x) turned, so east of north.
  const [sx, sz] = [-fz, fx];
  const x = to[0] + fx * forward + sx * right;
  const z = to[2] + fz * forward + sz * right;
  const keep = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  return [keep(x, bounds.x0, bounds.x1) - to[0], keep(z, bounds.z0, bounds.z1) - to[2]];
}

export const CAMERA_PRESETS = {
  top: { yaw: 0, pitch: 90 },
  iso: { yaw: 45, pitch: 35 },
  walk: { yaw: 20, pitch: 15 },
} as const;

/** Shadow-map sizes the view picks from: enough texels that the blur stays a few texels wide. */
const SHADOW_SIZES = [1024, 2048, 4096];

/** Half-width of the sun's shadow box for a view `distance` away, and where to center it. */
export function shadowFit(
  distance: number,
  walking: boolean,
  worldRadius: number,
): { half: number; ahead: number } {
  const half = Math.min(worldRadius, Math.max(walking ? 30 : 18, distance * 1.3));
  return { half, ahead: walking ? half * 0.6 : half * 0.35 };
}

/**
 * Half-width of the sun's shadow box for the slanted flat view, centred on what it looks at: all
 * the ground it shows, `half` above and below its middle on screen at `pitch` degrees, at `aspect`.
 */
export function slantShadowFit(
  half: number,
  pitch: number,
  aspect: number,
  worldRadius: number,
): number {
  const along = half / Math.max(Math.sin((pitch * Math.PI) / 180), 0.1);
  return Math.min(worldRadius, Math.max(18, Math.hypot(along, half * aspect)));
}

/** Shadow-map size for a box of `half` so a blur of `blur` 3D units spans about 4 texels. */
export function shadowMapSize(half: number, blur: number): number {
  const want = (2 * half) / Math.max(blur / 4, 1e-3);
  return SHADOW_SIZES.find((n) => n >= want) ?? SHADOW_SIZES[SHADOW_SIZES.length - 1];
}
