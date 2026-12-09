// @glade/fixture-ui: what the made-up test game's planner shows, for both its maps (the board and
// the sheet share it). It wears Glade's own look, so it has no theme, fonts or drawn icons: its
// layer rows use Glade's icons. Its look is fixed (one time of day, no seasons) and its maps have
// no modes, so the planner shows no Environment section and no mode buttons. Its one rule, in plain
// words, is what the problems chip says when it refuses a change. Data and plain
// functions, never React. The app's registry opens the test game at /_fixture/planner, but the
// home page and the game picker never offer it.

import { gridLayer, type Doc } from "@glade/core";

/** The game's name, as Glade shows it. */
export const title = "Test game";

/** The side panel's layer rows: the map's two layers, then the host's grid lines. */
export const cellLayers = [
  { id: "ground", label: "Ground", icon: "layers", layers: ["ground"] },
  { id: "things", label: "Things", icon: "pack", layers: ["things"] },
  { id: "grid", label: "Grid", icon: "grid", layers: [], host: "grid" },
] as const;

/** The look's one preset, named: a single stop, so there is no time of day to slide. */
export const cellTimeStops = [
  { preset: "day", label: "Day", sky: "#b8d4ee", icon: "sun" },
] as const;

/** The maps have no viewport modes. */
export const cellModes = [] as const;

/** Which cell a map point is on, "Cell 2, 1"; off the map, null. Every mode reads the same. */
export function cellCoords(_mode: string, doc: Doc, p: { x: number; y: number }): string | null {
  const cells = gridLayer<number>(doc, "ground").cells;
  const [x, y] = [Math.floor(p.x), Math.floor(p.y)];
  if (x < 0 || y < 0 || y >= cells.length || x >= (cells[0]?.length ?? 0)) return null;
  return `Cell ${x}, ${y}`;
}

/** The maps' one rule in plain words, for the problems chip: its title, explanation and fix tip. */
export const cellRuleText = {
  F1: {
    title: "Cell is taken",
    explanation: "A cell holds one thing at most.",
    fix: "Move it to a free cell.",
  },
} as const;
