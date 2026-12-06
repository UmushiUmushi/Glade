// How tall the toolbox card is (docs/planner/screen.md, Toolbox): dragged or set by keys, never
// under 140 interface pixels and never over half the window. Heights are interface pixels, like
// every size in the planner's screens (docs/ui/README.md, Interface size); the window is in CSS
// pixels, so `unit` (the theme root's --u) turns one into the other.

/** The lowest the toolbox goes, in interface pixels. */
export const TOOLBOX_MIN_HEIGHT = 140;

/** How tall a new planner's toolbox starts, in interface pixels. */
export const TOOLBOX_START_HEIGHT = 200;

/** One arrow key's step, and one Page Up or Page Down's. */
export const TOOLBOX_STEP = 10;
export const TOOLBOX_PAGE_STEP = 50;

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

/**
 * The height a key on the resize handle sets, or null for a key it leaves alone. The handle sits
 * on the card's top edge, so Up makes the card taller: arrows move by a small step, Page Up and
 * Page Down by a big one, Home goes to the lowest and End to the highest.
 */
export function toolboxResizeKey(key: string, height: number, max: number): number | null {
  const by = (step: number) => clampToolboxHeight(height + step, max);
  switch (key) {
    case "ArrowUp":
      return by(TOOLBOX_STEP);
    case "ArrowDown":
      return by(-TOOLBOX_STEP);
    case "PageUp":
      return by(TOOLBOX_PAGE_STEP);
    case "PageDown":
      return by(-TOOLBOX_PAGE_STEP);
    case "Home":
      return TOOLBOX_MIN_HEIGHT;
    case "End":
      return clampToolboxHeight(max, max);
    default:
      return null;
  }
}

/** The height after dragging the top edge from `startY` to `y` (CSS pixels down the window). */
export function toolboxDragHeight(
  start: number,
  startY: number,
  y: number,
  unit: number,
  max: number,
): number {
  const u = unit > 0 ? unit : 1;
  return clampToolboxHeight(start + (startY - y) / u, max);
}
