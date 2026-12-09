// How tall the phone's toolbox sheet is when open (docs/planner/screen.md, Toolbox): at least the
// toolbox's height (200 interface pixels), never over half the screen, and never under 140.
// Heights are interface pixels, like every size in the planner's screens (docs/ui/README.md,
// Interface size); the window is in CSS pixels, so `unit` (the theme root's --u) turns one into
// the other.

/** The lowest the toolbox goes, in interface pixels. */
export const TOOLBOX_MIN_HEIGHT = 140;

/** How tall a new planner's toolbox starts, in interface pixels. */
export const TOOLBOX_START_HEIGHT = 200;

/**
 * The highest the toolbox goes in a window `windowHeight` CSS pixels tall: half of it, in
 * interface pixels. A window so short that half is under the lowest still gives the lowest.
 */
export function toolboxMaxHeight(windowHeight: number, unit: number): number {
  const u = unit > 0 ? unit : 1;
  return Math.max(TOOLBOX_MIN_HEIGHT, Math.floor(windowHeight / 2 / u));
}

/** `height` kept between the lowest and `max`, in whole interface pixels. */
export function clampToolboxHeight(height: number, max: number): number {
  const top = Math.max(TOOLBOX_MIN_HEIGHT, max);
  return Math.round(Math.min(top, Math.max(TOOLBOX_MIN_HEIGHT, height)));
}
