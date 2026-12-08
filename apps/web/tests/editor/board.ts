// The test game's board with a few made-up ops, for the editor worker's tests: no game ships ops
// yet (the editing tools bring them), so these stand in. The board is 3 × 3 cells with a ground
// number per cell and things on cells; its one rule allows one thing per cell.

import { entityLayer, gridLayer, type Catalog, type Entity } from "@glade/core";
import type { EditableMap, MapSource, Op, OpTable } from "@glade/edit";
import { editableMap } from "../../src/app/game-edits";

export const boardOps: OpTable = {
  setGround(doc, op) {
    gridLayer<number>(doc, "ground").cells[op.y as number][op.x as number] = op.v as number;
  },
  put(doc, op) {
    const thing = op.thing as Entity;
    entityLayer(doc, "things").items[thing.id] = thing;
  },
  /** Never comes back: a worker that hangs. */
  hang() {
    for (;;);
  },
  /** Throws outside any request, a moment later: a worker that crashes. */
  crashLater() {
    setTimeout(() => {
      throw new Error("crashed on purpose");
    }, 0);
  },
};

/** The registry's maps, each with the test ops. */
export function findWithOps(game: string, map: string): EditableMap | undefined {
  const found = editableMap(game, map);
  return found && { ...found, ops: boardOps };
}

export const NEW_BOARD: MapSource = { kind: "new", game: "_fixture", map: "board", name: "Board" };
export const NO_ITEMS: Catalog = { entries: [] };

export const ground = (x: number, y: number, v: number): Op => ({ op: "setGround", x, y, v });
export const put = (id: string, x: number, y: number): Op => ({
  op: "put",
  thing: { id, type: "rock", x, y },
});
