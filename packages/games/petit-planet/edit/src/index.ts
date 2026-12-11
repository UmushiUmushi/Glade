// @glade/petit-planet-edit: the edits only Petit Planet has (docs/edit/README.md). The shared ops
// (things, paths) come from @glade/edit; this package adds the island's terrain ops.

import type { OpTable } from "@glade/edit";
import { terrainOps } from "./terrain";

export * from "./terrain";

/** The game's own ops, by map: the island's terrain. A map left out has none of its own. */
export const ownOps: Readonly<Record<string, OpTable>> = { planet: terrainOps };
