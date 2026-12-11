// The island's mode planner for Brush and Eraser in Cliffs (docs/edit/README.md, Intents and ops):
// a block's level is its height, a wet block is a border a stroke never starts on, and a stroke is
// one brushLayer op. The planner reads the levels on the page's copy of the map to outline the
// blocks a press would change; the op, in the editor worker, decides which of them change.

import type { Doc } from "@glade/core";
import { terrainGrid, type MapDoc } from "@glade/petit-planet-profile";
import type { Block, BrushLayerOp } from "./brush-layer";

/** One layer of land, for Cliffs: the terrain blocks, their heights, and brushLayer. */
export const landLevels = {
  grid: "terrain",
  /** A dry block's height; null for a wet block or one off the grid. */
  levelAt(doc: Doc, [x, y]: Block): number | null {
    const cell = terrainGrid(doc as MapDoc)[y]?.[x];
    return cell && !cell.water ? cell.h : null;
  },
  op: (cells: readonly Block[], level: number, dir: 1 | -1): BrushLayerOp => ({
    op: "brushLayer",
    cells,
    level,
    dir,
  }),
} as const;
