// Which views a map can be seen in: the 2D plan, 3D, or both. A viewer offers only what the map
// has, so a map with no 3D (the fixture game's sheet) shows no View control.

import type { RenderableMap } from "@glade/render";

export type ViewKind = "2d" | "3d";

/** The 3D cameras (the 2D plan is always from above). */
export type CameraKind = "iso" | "top" | "walk";

export const CAMERAS: readonly CameraKind[] = ["iso", "top", "walk"];

export function viewsOf(map: RenderableMap): ViewKind[] {
  const out: ViewKind[] = [];
  if (map.views.plan) out.push("2d");
  if (map.views.scene) out.push("3d");
  return out;
}

/** The view a map opens in: 3D when it has one, otherwise the plan. */
export function startView(map: RenderableMap): ViewKind {
  return map.views.scene ? "3d" : "2d";
}

/**
 * How wide one tile is, in world units: a cell of the map's main grid (the first it snaps to), or
 * one world unit for a map that names none. The zoom stops at a few tiles across the view.
 */
export function tileOf(map: Pick<RenderableMap, "space" | "ui">): number {
  const main = map.ui.grids?.().snap[0]?.grid;
  const cell = main ? map.space.grids[main]?.cell[0] : undefined;
  return cell && cell > 0 ? cell : 1;
}

/**
 * The middle of the tile a world point is on: a cell of the map's main grid (as tileOf), or of a
 * one-unit grid for a map that names none. The walk view's figure stands there.
 */
export function tileCentre(
  map: Pick<RenderableMap, "space" | "ui">,
  p: { x: number; y: number },
): { x: number; y: number } {
  const main = map.ui.grids?.().snap[0]?.grid;
  const grid = main ? map.space.grids[main] : undefined;
  const [cw, ch] = grid?.cell ?? [1, 1];
  const [ox, oy] = grid?.origin ?? [0, 0];
  return {
    x: ox + (Math.floor((p.x - ox) / cw) + 0.5) * cw,
    y: oy + (Math.floor((p.y - oy) / ch) + 0.5) * ch,
  };
}
