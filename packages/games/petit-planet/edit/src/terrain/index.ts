// The island's terrain ops (docs/edit/README.md, Terrain ops): its terrain is a heightmap of its
// own, so its ops are this game's, not shared. Today the one-layer op of Brush and Eraser.

import type { OpTable } from "@glade/edit";
import { brushLayer } from "./brush-layer";

export { brushLayer, type Block, type BrushLayerOp } from "./brush-layer";

/** The terrain ops, by name. */
export const terrainOps: OpTable = { brushLayer };
