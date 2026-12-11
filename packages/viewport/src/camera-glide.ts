// How the view glides instead of jumping (docs/planner/behaviour.md, Moving the view): a wheel
// notch, a zoom button or key, a turn step and Fit ease to where they go, as plain numbers, so the
// easing is tested without a screen. A zoom or a turn is what is left of it: each moment covers
// the same share of that, so the view eases out, and a notch that comes while it glides moves the
// target on and the view goes on gliding from where it is, faster, never starting over. A zoom's
// target stays within the zoom's limits, so it eases to a limit and stops there. Fit glides from
// where the view is to the whole map in a set time. Fingers and a pinch never glide: they follow
// the fingers.

import type { CameraPose } from "@glade/three";
import type { PlanCamera } from "./plan-camera";

/** A zoom step or a turn step glides this long (ms): it has gone 99 % of the way by then. */
export const GLIDE_MS = 200;
/** Fit glides this long (ms), to the end. */
export const FIT_GLIDE_MS = 350;
/**
 * A `+` or `-` key zooms one step when it goes down; held longer than this (ms), it goes on
 * zooming for as long as it is held.
 */
export const KEY_ZOOM_HOLD_MS = 250;

/** How many time constants a glide takes: e^-5 is under 1 % left. */
const GLIDE_RATE = 5;
/** Under this much left (a zoom's log, about 0.1 %; a turn's degrees) a glide lands. */
const ZOOM_LANDS = 1e-3;
const TURN_LANDS = 0.05;

type Point = { x: number; y: number };

/** What is left of a glide under way. */
export interface Glide {
  /** The zoom still to come, as the log of its factor: above 0 zooms in. */
  zoom: number;
  /** Where it zooms, in CSS px from the map's top left (a wheel's pointer), or null: the middle. */
  at: Point | null;
  /** The turn still to come, in degrees: above 0 turns left, like `Q`. */
  turn: number;
  /** Whether the turn ends north up (`N`): it lands there exactly. */
  north: boolean;
}

export const NO_GLIDE: Glide = { zoom: 0, at: null, turn: 0, north: false };

/** Whether a glide still has something to do. */
export const gliding = (g: Glide) => g.zoom !== 0 || g.turn !== 0 || g.north;

/**
 * How far the view can still zoom from where it is: in (nearer) and out (farther), as factors of
 * 1 or more. 1 at a limit.
 */
export interface ZoomRoom {
  in: number;
  out: number;
}

/**
 * The share of what is left that `dt` seconds of a glide cover, for a glide of `ms`: each moment
 * covers the same share, so a glide eases out and has gone 99 % of the way after `ms`.
 */
export function glideShare(dt: number, ms = GLIDE_MS): number {
  if (!(dt > 0)) return 0;
  return 1 - Math.exp((-GLIDE_RATE * dt * 1000) / ms);
}

/**
 * The glide with a zoom by `factor` (above 1 zooms in) towards `at` added: the target moves on by
 * that much, and the view goes on gliding from where it is. The target stays within `room`, so the
 * view eases to a limit and stops there; at a limit a notch further adds nothing.
 */
export function addZoom(g: Glide, factor: number, at: Point | null, room: ZoomRoom): Glide {
  if (!(factor > 0)) return g;
  const most = Math.log(Math.max(1, room.in));
  const least = -Math.log(Math.max(1, room.out));
  const zoom = Math.min(most, Math.max(least, g.zoom + Math.log(factor)));
  return { ...g, zoom, at: at ? { x: at.x, y: at.y } : null };
}

/** The glide with a turn by `deg` degrees added (above 0 turns left): it no longer ends north up. */
export function addTurn(g: Glide, deg: number): Glide {
  return { ...g, turn: g.turn + deg, north: false };
}

/**
 * The glide turning north up from where north is now (`heading`, degrees clockwise from straight
 * up, as the compass shows it), the short way round: the turn it had is replaced.
 */
export function turnNorth(g: Glide, heading: number): Glide {
  const back = -(((((heading + 180) % 360) + 360) % 360) - 180);
  return { ...g, turn: back, north: true };
}

/** One frame of a glide: what to zoom and turn now, and what is left after. */
export interface GlideStep {
  /** The zoom now, as the log of its factor, and where. */
  zoom: number;
  at: Point | null;
  /** The turn now, in degrees. */
  turn: number;
  /** The turn has landed north up: set it so exactly. */
  north: boolean;
  rest: Glide;
}

/** Of `left`, the part to move now: `share` of it, or all of it once what stays is under `lands`. */
function part(left: number, share: number, lands: number): number {
  const step = left * share;
  return Math.abs(left - step) < lands ? left : step;
}

/** `dt` seconds of a glide: the same share of what is left of the zoom and of the turn. */
export function glideStep(g: Glide, dt: number): GlideStep {
  const share = glideShare(dt);
  const zoom = part(g.zoom, share, ZOOM_LANDS);
  const turn = part(g.turn, share, TURN_LANDS);
  const turnLeft = g.turn - turn;
  const landed = g.north && turnLeft === 0;
  return {
    zoom,
    at: g.at,
    turn,
    north: landed,
    rest: {
      zoom: g.zoom - zoom,
      at: g.zoom - zoom === 0 ? null : g.at,
      turn: turnLeft,
      north: g.north && !landed,
    },
  };
}

/**
 * How long a `+` or `-` key has zoomed on its own in `dt` seconds, having been held `held`
 * seconds before: nothing until KEY_ZOOM_HOLD_MS (its press zoomed one step), all of it after.
 */
export function heldZoomTime(held: number, dt: number): number {
  const hold = KEY_ZOOM_HOLD_MS / 1000;
  return Math.max(0, held + dt - hold) - Math.max(0, held - hold);
}

/** How far Fit has gone after `ms`: from 0 to 1 at FIT_GLIDE_MS, fast at first, easing out. */
export function fitShare(ms: number): number {
  const t = Math.min(1, Math.max(0, ms / FIT_GLIDE_MS));
  return 1 - (1 - t) ** 3;
}

/**
 * A view `share` of the way from (a, wa) to (b, wb), where `a` and `b` are the points the views
 * look at and `wa` and `wb` how much they show: how much it shows changes evenly in steps (each
 * step the same factor), and the point moves as if the view zoomed about the one spot both views
 * show in the same place, so Fit zooms out of the map round that spot instead of sweeping across
 * it. Views that show nearly as much slide in a line.
 */
export function zoomPath(
  a: readonly number[],
  b: readonly number[],
  wa: number,
  wb: number,
  share: number,
): { point: number[]; width: number } {
  const width = wa * (wb / wa) ** share;
  if (Math.abs(Math.log(wb / wa)) < 1e-3)
    return { point: a.map((v, i) => v + (b[i] - v) * share), width };
  // The spot: where (spot - a) / wa = (spot - b) / wb.
  const spot = a.map((v, i) => (v * wb - b[i] * wa) / (wb - wa));
  return { point: spot.map((p, i) => p + (a[i] - p) * (width / wa)), width };
}

/** The plan's camera `share` of the way from `a` to `b` (zoomPath). */
export function blendPlan(a: PlanCamera, b: PlanCamera, share: number): PlanCamera {
  const { point, width } = zoomPath(
    [a.cx, a.cy],
    [b.cx, b.cy],
    1 / a.pxPerUnit,
    1 / b.pxPerUnit,
    share,
  );
  return { cx: point[0], cy: point[1], pxPerUnit: 1 / width };
}

/** Degrees from `a` to `b` the short way round: -180 to 180. */
function towards(a: number, b: number): number {
  return ((((b - a + 180) % 360) + 360) % 360) - 180;
}

/**
 * The 3D camera `share` of the way from `a` to `b`: what it looks at and how far it is as zoomPath
 * says, its yaw the short way round and its pitch in a line.
 */
export function blendPose(a: CameraPose, b: CameraPose, share: number): CameraPose {
  const { point, width } = zoomPath(a.target, b.target, a.reach, b.reach, share);
  return {
    target: [point[0], point[1], point[2]],
    yaw: a.yaw + towards(a.yaw, b.yaw) * share,
    pitch: a.pitch + (b.pitch - a.pitch) * share,
    reach: width,
  };
}
