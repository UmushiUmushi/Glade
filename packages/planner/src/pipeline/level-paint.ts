// One-layer painting (docs/planner/behaviour.md, One-layer tools): in a mode whose Brush raises and
// whose Eraser lowers (ModeDef.paint.raises), a stroke changes only the blocks at the level of the
// block where the press began, by one level, however often it passes them. What a level is, which
// blocks a stroke may start on and the op that moves them are the game's (its mode planner, from
// its edit package); the planner knows only that each block has a whole level and the stroke has
// one. Before a press the tool outlines the blocks at the level under the pointer, and a label by
// the pointer names the change: "Level 2 → 3".

import type { Doc } from "@glade/core";
import type { Op } from "@glade/edit";
import type { PaintCell } from "./paint-tool";

/** A game's one-layer painting for one mode: its blocks' grid, their levels, and its op. */
export interface LevelPaint {
  /** The grid whose blocks a stroke changes (an id in the map's space's grids). */
  grid: string;
  /** A block's level, or null where a stroke never changes it and can't start (off the map, wet). */
  levelAt(doc: Doc, cell: PaintCell): number | null;
  /** The op that moves the blocks of `cells` at `level` by `dir`, as one transaction. */
  op(cells: readonly PaintCell[], level: number, dir: 1 | -1): Op;
}

/** Which way a paint tool moves a layer: Brush up, the Eraser down. */
export const levelDir = (tool: string): 1 | -1 => (tool === "eraser" ? -1 : 1);

/** The blocks of `cells` a stroke at `level` changes: those at that level, in the order given. */
export function levelCells(
  levels: LevelPaint,
  doc: Doc,
  cells: readonly PaintCell[],
  level: number,
): PaintCell[] {
  return cells.filter((c) => levels.levelAt(doc, c) === level);
}

/** What a stroke at `level` does, for the label by the pointer: "Level 2 → 3". */
export const levelChange = (level: number, dir: 1 | -1) => `Level ${level} → ${level + dir}`;

/** The undo step's name: "raise land", "lower land" (what the mode paints, in its words). */
export const levelLabel = (dir: 1 | -1, what: string) => `${dir > 0 ? "raise" : "lower"} ${what}`;
