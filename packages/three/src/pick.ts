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
 * A part of the picture: from -1 to 1 across it (left to right) and up it (bottom to top), as
 * three's own screen coordinates.
 */
export interface PicturePart {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** The whole picture. */
export const WHOLE_PICTURE: PicturePart = { x0: -1, x1: 1, y0: -1, y1: 1 };

/**
 * For lensFit: with the camera `at` ahead of the origin, its place across (`axis` 0) or up (1)
 * that puts the corners `seen` (across, up and ahead of the origin, the camera's way) in the
 * middle of a part of the picture that way, `middle` its tangent off the picture's middle: as
 * much of the map on each side. Also how far out the map then reaches from there, as a tangent.
 * Null when a corner is behind the camera.
 */
function centreOn(
  seen: readonly V3[],
  at: number,
  axis: 0 | 1,
  middle: number,
): { place: number; reach: number } | null {
  if (seen.some((c) => c[2] - at <= 0)) return null;
  const off = (place: number) => seen.map((c) => (c[axis] - place) / (c[2] - at) - middle);
  // How far the map reaches one way less how far it reaches the other: smaller further on.
  const lean = (place: number) => {
    const o = off(place);
    return Math.max(...o) + Math.min(...o);
  };
  let [lo, hi] = [Math.min(...seen.map((c) => c[axis])), Math.max(...seen.map((c) => c[axis]))];
  // A part off the middle puts the camera off the map: widen the search until it holds the place.
  const span = hi - lo + 1;
  for (let step = span; lean(lo) < 0; step *= 2) lo -= step;
  for (let step = span; lean(hi) > 0; step *= 2) hi += step;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (lean(mid) > 0) lo = mid;
    else hi = mid;
  }
  const place = (lo + hi) / 2;
  return { place, reach: Math.max(...off(place).map(Math.abs)) };
}

/**
 * Where a camera with a lens of `fovDeg` (vertical) stands to show all of `b` at `aspect`, looking
 * from `yaw` and `pitch` (orbitPosition's): as close as it can, with `margin` of the view left
 * round the map on each side where it is tightest (0.04: 4 % of the view), and the map in the
 * middle of the picture. A perspective view makes the near side of the map wider on screen than
 * the far side, so the camera does not look at the map's middle: it looks at the point of the
 * level ground at height `ground` that is in the middle of the picture. Returns that point and the
 * camera's distance from it. With a `part` of the picture (the part the page's panels leave free),
 * all of `b` shows in that part, in its middle, and the margin is a share of the part.
 */
export function lensFit(
  b: Bounds,
  yaw: number,
  pitch: number,
  fovDeg: number,
  aspect: number,
  margin = 0.04,
  ground = b.y0,
  part: PicturePart = WHOLE_PICTURE,
): { target: V3; distance: number } {
  const y = (yaw * Math.PI) / 180;
  const p = (pitch * Math.PI) / 180;
  // The camera's right, up and forward, in the world.
  const right: V3 = [Math.cos(y), 0, -Math.sin(y)];
  const up: V3 = [-Math.sin(y) * Math.sin(p), Math.cos(p), -Math.cos(y) * Math.sin(p)];
  const ahead: V3 = [-Math.sin(y) * Math.cos(p), -Math.sin(p), -Math.cos(y) * Math.cos(p)];
  const dot = (a: V3, c: V3) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
  const corners: V3[] = [];
  for (const x of [b.x0, b.x1])
    for (const h of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) corners.push([x, h, z]);
  // Each corner across, up and ahead of the world's origin, seen the camera's way.
  const seen = corners.map((c) => [dot(c, right), dot(c, up), dot(c, ahead)] as V3);
  const tan = Math.tan((fovDeg * Math.PI) / 360);
  // A view with no size yet (aspect 0 or NaN) is framed as a square one.
  const across = tan * (aspect > 0 ? aspect : 1);
  // The part's middle and half its size each way, as tangents off the middle of the picture.
  const middle = [((part.x0 + part.x1) / 2) * across, ((part.y0 + part.y1) / 2) * tan];
  const tanAcross = ((part.x1 - part.x0) / 2) * across * (1 - 2 * margin);
  const tanUp = ((part.y1 - part.y0) / 2) * tan * (1 - 2 * margin);
  const centred = (at: number, axis: 0 | 1) => centreOn(seen, at, axis, middle[axis]);
  const fits = (at: number) => {
    const [x, y] = [centred(at, 0), centred(at, 1)];
    return !!x && !!y && x.reach <= tanAcross && y.reach <= tanUp;
  };
  // As far ahead as the camera can stand and still show every corner: halve the gap between a
  // place that shows them all and one that is too close.
  const nearest = Math.min(...seen.map((c) => c[2]));
  const reach = Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) + 1;
  let far = nearest - reach;
  for (let step = reach; !fits(far); step *= 2) far -= step;
  let near = nearest;
  for (let i = 0; i < 60; i++) {
    const mid = (far + near) / 2;
    if (fits(mid)) far = mid;
    else near = mid;
  }
  // `far` fits, so the map can be centred both ways there.
  const [a, u, f] = [centred(far, 0)?.place ?? 0, centred(far, 1)?.place ?? 0, far];
  const camera: V3 = [0, 1, 2].map((i) => a * right[i] + u * up[i] + f * ahead[i]) as V3;
  // Down the middle of the picture to the ground.
  const distance = (camera[1] - ground) / Math.sin(p);
  const target: V3 = [0, 1, 2].map((i) => camera[i] + ahead[i] * distance) as V3;
  return { target, distance };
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
 * which stays between `lo` and `hi`. At a limit the step is 1, so nothing slides sideways. Past a
 * limit already (Fit can show more than a zoom goes out to), a step never goes the other way.
 */
export function zoomStep(value: number, factor: number, lo: number, hi: number): number {
  const next = Math.min(Math.max(hi, value), Math.max(Math.min(lo, value), value * factor));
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

/**
 * Where each view looks from, in degrees (orbitPosition's yaw and pitch). Iso is north up and
 * square to the screen, looking down at 50°, as a tabletop is seen.
 */
export const CAMERA_PRESETS = {
  top: { yaw: 0, pitch: 90 },
  iso: { yaw: 0, pitch: 50 },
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
 * Where Iso's haze begins, in 3D units from the camera along the ground: never on the map, past
 * its corner farthest from the camera (`camera`, x and z), and at least `behind` past the ground
 * the camera looks at (`target`), as far behind it as in the game's own camera. So the whole
 * map stays clear and what lies round it fades toward the far side.
 */
export function isoHazeBegins(
  camera: [x: number, z: number],
  target: [x: number, z: number],
  map: Pick<Bounds, "x0" | "x1" | "z0" | "z1">,
  behind: number,
): number {
  let far = 0;
  for (const x of [map.x0, map.x1])
    for (const z of [map.z0, map.z1]) far = Math.max(far, Math.hypot(x - camera[0], z - camera[1]));
  const looked = Math.hypot(target[0] - camera[0], target[1] - camera[1]);
  return Math.max(far, looked + behind);
}

/**
 * How much of the cloud shadows' strength a view shows (0..1), when its picture is `shown` 3D
 * units tall where it looks and a cloud's pattern is `size` across: all of it while the picture
 * takes in half a pattern or less, as in the game's own camera, easing down to `least` once it
 * takes in a pattern and a half. A view of the whole map then shows the clouds' shadows faint,
 * so they do not blotch the ground.
 */
export function cloudShare(shown: number, size: number, least = 0.25): number {
  if (!(size > 0)) return 1;
  const t = Math.min(1, Math.max(0, shown / size - 0.5));
  return 1 - (1 - least) * t * t * (3 - 2 * t);
}

/**
 * Where the view's edges fade into the flat views' backdrop: a rounded box round the picture,
 * measured from its middle (0) to its edge (1) in the picture's own units, the fade beginning at
 * the first and whole at the second (a little past the edge, so the edge itself is never quite
 * the backdrop and the corners are).
 */
export const EDGE_FADE = [0.8, 1.12] as const;

/**
 * How much a point of the picture fades into the backdrop toward the view's edges, 0..1: `x` and
 * `y` from -1 to 1 across and up the picture. The light.ts shader's gladeEdge.
 */
export function edgeFade(x: number, y: number): number {
  const r = Math.pow(Math.pow(Math.abs(x), 4) + Math.pow(Math.abs(y), 4), 0.25);
  const t = Math.min(1, Math.max(0, (r - EDGE_FADE[0]) / (EDGE_FADE[1] - EDGE_FADE[0])));
  return t * t * (3 - 2 * t);
}

/**
 * Degrees below the horizon over which what lies round the map fades into the flat views'
 * backdrop, seen from the camera: whole at the horizon, none from here down. Tilted low, what lies
 * far out is squeezed into a few rows of the picture; by its angle it fades over as many rows as
 * the sky above the horizon takes to turn from the backdrop to the sky (materials.ts BACKDROP_UP).
 */
export const BACKDROP_DOWN = 8;

/** How much a point `below` degrees below the horizon fades into the backdrop, 0..1. */
export function horizonFade(below: number): number {
  const t = Math.min(1, Math.max(0, below / BACKDROP_DOWN));
  return 1 - t * t * (3 - 2 * t);
}

/**
 * How much the view's edges fade into the backdrop (0..1) when the view shows `shown` of what it
 * shows with the whole map in it (`whole`; both half the picture's height where it looks): all
 * of it from nine tenths of the whole map, easing to none by a third. So the whole map sits on the
 * backdrop with a gentle fade round it, and close in what lies at the view's edges keeps its
 * colour.
 */
export function edgeFadeShare(shown: number, whole: number): number {
  if (!(whole > 0)) return 0;
  const t = Math.min(1, Math.max(0, (shown / whole - 1 / 3) / (0.9 - 1 / 3)));
  return t * t * (3 - 2 * t);
}

/** Shadow-map size for a box of `half` so a blur of `blur` 3D units spans about 4 texels. */
export function shadowMapSize(half: number, blur: number): number {
  const want = (2 * half) / Math.max(blur / 4, 1e-3);
  return SHADOW_SIZES.find((n) => n >= want) ?? SHADOW_SIZES[SHADOW_SIZES.length - 1];
}
