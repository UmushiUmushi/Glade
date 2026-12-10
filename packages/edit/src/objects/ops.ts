// The shared ops for things placed on a map (docs/edit/README.md, Shared ops): place, move, rotate
// and remove. Game-free: each reads the grid, the fields, the turns and the footprints from the
// map's profile (its `objects`, and `locate`), so every game's things are edited the same way.
// What stands on a thing (the map's `onTop`: a cup on a table) goes with it when it is removed.

import { entityLayer, inGrid, type Bound, type Doc, type Entity } from "@glade/core";
import { err, gladeError, type GladeError, type Result } from "@glade/errors";
import type { Op, OpFn, OpTable } from "../transaction";
import {
  cellOf,
  findObject,
  footprintOf,
  freshId,
  idTaken,
  objectLayerFor,
  onTopLayerOf,
  standingOn,
  turnOf,
  type Placed,
} from "./layers";

/**
 * Put a new thing of `type` on the map, in the first layer that takes it: the top-left of its
 * turned footprint at cell (x, y) of that layer's grid, turned `turn` steps clockwise from the
 * first (ignored where things don't turn). Its id is `id`, or the type and a new number.
 */
export type PlaceOp = {
  op: "place";
  type: string;
  x: number;
  y: number;
  turn?: number;
  id?: string;
};

/** Move a thing by (dx, dy) cells of `grid` (left out: the grid it sits on). */
export type MoveOp = { op: "move"; id: string; dx: number; dy: number; grid?: string };

/**
 * Turn a thing in place, `turns` steps clockwise (left out: one; negative: the other way), about
 * the middle of its footprint (when that falls between cells, the turn after it comes back).
 * A thing whose layer doesn't turn stays as it is.
 */
export type RotateOp = { op: "rotate"; id: string; turns?: number };

/**
 * Take a thing off the map, with whatever stands on it (the map's `onTop`), and what stands on
 * that. A thing that stands on another can be taken off alone.
 */
export type RemoveOp = { op: "remove"; id: string };

export type ObjectOp = PlaceOp | MoveOp | RotateOp | RemoveOp;

type Done = Result<void, GladeError> | void;

/** Input an op can't use: the transaction stops, and nothing is kept. */
function refuse(op: Op, reason: string): Done {
  return err(gladeError("GLD-CHECK-001", { detail: { op: op.op, reason } }));
}

const isWhole = (v: unknown): v is number => Number.isInteger(v);

/** A step of a cycle of `n`, from any whole number of steps. */
const wrap = (i: number, n: number) => ((i % n) + n) % n;

/** The thing that `id` names, from an op's input. */
function named(game: Bound, doc: Doc, op: Op): Placed | undefined {
  return typeof op.id === "string" ? findObject(game, doc, op.id) : undefined;
}

/** A placed thing at another cell, and turned to another step when one is given. */
function moved(p: Placed, x: number, y: number, step?: number): Entity {
  const { at, turn } = p.spec;
  const out: Entity = { ...p.thing, [at.x]: x, [at.y]: y };
  if (turn && step !== undefined) out[turn.field] = turn.steps[step];
  return out;
}

/** Write a thing to its layer: a new entity, never an edit of the frozen one. */
function write(doc: Doc, p: Placed, thing: Entity): void {
  entityLayer(doc, p.layer).items[thing.id] = thing;
}

const place: OpFn = (doc, op, game) => {
  const { type, x, y, turn = 0, id = typeof type === "string" ? freshId(doc, type) : "" } = op;
  if (typeof type !== "string") return refuse(op, "no type");
  if (!isWhole(x) || !isWhole(y) || !isWhole(turn)) return refuse(op, "not a whole cell or turn");
  if (typeof id !== "string" || !id) return refuse(op, "no id");
  if (idTaken(doc, id)) return refuse(op, "id taken");
  const layer = objectLayerFor(game, type);
  if (!layer) return refuse(op, "no layer here takes it");
  const spec = (game.objects ?? {})[layer];
  if (!inGrid(game.space, spec.grid, x, y)) return refuse(op, "off the grid");
  const p: Placed = { layer, spec, thing: { id, type } };
  write(doc, p, moved(p, x, y, wrap(turn, spec.turn?.steps.length ?? 1)));
};

/** Cells of the grid `to` that `d` cells of the grid `from` make, per axis; null if not whole. */
function inCells(game: Bound, from: string, to: string, d: [number, number]): number[] | null {
  const [a, b] = [game.space.grids[from].cell, game.space.grids[to].cell];
  const out = [(d[0] * a[0]) / b[0], (d[1] * a[1]) / b[1]].map((v) => Math.round(v * 1e6) / 1e6);
  return out.every(Number.isInteger) ? out : null;
}

const move: OpFn = (doc, op, game) => {
  const p = named(game, doc, op);
  if (!p) return refuse(op, "no such thing");
  const { dx, dy, grid = p.spec.grid } = op;
  if (!isWhole(dx) || !isWhole(dy)) return refuse(op, "not a whole step");
  if (typeof grid !== "string" || !game.space.grids[grid]) return refuse(op, "no such grid");
  const step = inCells(game, grid, p.spec.grid, [dx, dy]);
  if (!step) return refuse(op, "part of a cell");
  if (step[0] === 0 && step[1] === 0) return;
  const { x, y } = cellOf(p.spec, p.thing);
  const [nx, ny] = [x + step[0], y + step[1]];
  if (!inGrid(game.space, p.spec.grid, nx, ny)) return refuse(op, "off the grid");
  write(doc, p, moved(p, nx, ny));
};

const rotate: OpFn = (doc, op, game) => {
  const p = named(game, doc, op);
  if (!p) return refuse(op, "no such thing");
  const { turns = 1 } = op;
  if (!isWhole(turns)) return refuse(op, "not a whole turn");
  if (!p.spec.turn) return;
  const from = turnOf(p.spec, p.thing);
  if (from < 0) return refuse(op, "its turn is not a step");
  const to = wrap(from + turns, p.spec.turn.steps.length);
  if (to === from) return;
  // Keep the footprint's middle where it was. Where that needs half a cell, the half is dropped
  // (rounded toward no shift), so turning back, or all the way round, puts it back exactly.
  const { x, y } = cellOf(p.spec, p.thing);
  const before = footprintOf(game, doc, p);
  const after = footprintOf(game, doc, { ...p, thing: moved(p, x, y, to) });
  const nx = x + Math.trunc((before.w - after.w) / 2);
  const ny = y + Math.trunc((before.h - after.h) / 2);
  if (!inGrid(game.space, p.spec.grid, nx, ny)) return refuse(op, "off the grid");
  write(doc, p, moved(p, nx, ny, to));
};

const remove: OpFn = (doc, op, game) => {
  const id = typeof op.id === "string" ? op.id : "";
  const layer = named(game, doc, op)?.layer ?? onTopLayerOf(game, doc, id);
  if (!layer) return refuse(op, "no such thing");
  takeOff(game, doc, layer, id);
};

/** Take a thing off its layer, and everything that stands on it. */
function takeOff(game: Bound, doc: Doc, layer: string, id: string): void {
  delete entityLayer(doc, layer).items[id];
  for (const above of standingOn(game, doc, id)) takeOff(game, doc, above.layer, above.id);
}

/** The shared ops for things on a map, by name. A map type's op table adds them to its own. */
export const objectOps: OpTable = { place, move, rotate, remove };
