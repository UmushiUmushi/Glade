// A made-up map type for the editing tests: a 6 × 4 yard of lettered cells, things on cells that
// turn (a table is 2 × 1, a long thing 3 × 1), posts on 2 × 2 blocks, cups standing on things
// (`on` names the thing), two local rules, and an op table. Shared packages can't import a real
// game.

import {
  bind,
  blankDoc,
  boxesIntersect,
  entityLayer,
  entryOf,
  gridLayer,
  rectToBox,
  type Bound,
  type Doc,
  type Entity,
  type LayerSchema,
  type Rect,
  type MapDefinition,
  type Rule,
  type Space,
  type Violation,
} from "@glade/core";
import { err, gladeError } from "@glade/errors";
import type { OpTable } from "../src/transaction";

export interface Thing extends Entity {
  type: string;
  x: number;
  y: number;
  /** Turned 0, 90, 180 or 270 (things on cells; left out: 0). */
  rot?: number;
}

const space: Space = {
  unit: "m",
  bounds: { x: 0, y: 0, w: 6, h: 4 },
  grids: {
    cell: { cell: [1, 1], origin: [0, 0], size: [6, 4] },
    block: { cell: [2, 2], origin: [0, 0], size: [3, 2] },
  },
};

/** Sizes in cells at rotation 0 (a type not listed: 1 × 1). */
const SIZES: Record<string, [number, number]> = { table: [2, 1], long: [3, 1] };

const layers: LayerSchema = {
  ground: {
    kind: "grid",
    grid: "cell",
    description: "a letter per cell",
    initial: () => "g",
    codec: { kind: "rle", token: (c: string) => c, parse: (t: string) => t },
  },
  things: { kind: "entities", description: "placed things" },
  posts: { kind: "entities", description: "posts on blocks" },
  cups: { kind: "entities", description: "cups standing on things" },
};

const cellRect = (x: number, y: number) => ({ grid: "cell", x, y, w: 1, h: 1 });

/** The cells a thing covers: its size, turned. */
export function thingRect(t: Thing): Rect {
  const [w, h] = SIZES[t.type] ?? [1, 1];
  const turned = t.rot === 90 || t.rot === 270;
  return { grid: "cell", x: t.x, y: t.y, w: turned ? h : w, h: turned ? w : h };
}

/** No cell may be "x". */
const noX: Rule = {
  id: "R1",
  name: "no-x",
  description: "a cell can't be x",
  local: true,
  check(doc, { scope }) {
    const out: Violation[] = [];
    gridLayer<string>(doc, "ground").cells.forEach((row, y) =>
      row.forEach((v, x) => {
        if (v === "x" && boxesIntersect(rectToBox(space, cellRect(x, y)), scope))
          out.push({ ruleId: "R1", message: "x", cells: [{ grid: "cell", x, y }] });
      }),
    );
    return out;
  },
};

/** At most one thing per cell, over their whole footprints. */
const oneEach: Rule = {
  id: "R2",
  name: "one-each",
  description: "one thing per cell",
  local: true,
  check(doc, { scope }) {
    const byCell = new Map<string, Thing[]>();
    for (const t of Object.values(entityLayer<Thing>(doc, "things").items)) {
      const r = thingRect(t);
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++)
          byCell.set(`${x},${y}`, [...(byCell.get(`${x},${y}`) ?? []), t]);
      }
    }
    return [...byCell]
      .map(([key, ts]) => ({ ts, at: key.split(",").map(Number) }))
      .filter(
        ({ ts, at }) =>
          ts.length > 1 && boxesIntersect(rectToBox(space, cellRect(at[0], at[1])), scope),
      )
      .map(({ ts, at }) => ({
        ruleId: "R2",
        message: "crowded",
        cells: [{ grid: "cell", x: at[0], y: at[1] }],
        objectIds: ts.map((t) => t.id),
      }));
  },
};

const yard = {
  game: "toy",
  id: "yard",
  title: "Yard",
  space,
  layers,
  selectionGrid: "cell",
  validation: { grid: "cell", margin: 0 },
  kinds: [
    { kind: "thing", description: "something placed" },
    { kind: "post", description: "something on a block" },
    { kind: "sign", description: "something no layer takes" },
  ],
  objects: {
    things: {
      grid: "cell",
      at: { x: "x", y: "y" },
      turn: { field: "rot", steps: [0, 90, 180, 270] },
      takes: [{ kind: "thing" }],
    },
    posts: { grid: "block", at: { x: "x", y: "y" }, takes: [{ kind: "post" }] },
  },
  onTop: { cups: { field: "on" } },
  rules: [noX, oneEach],
  newDoc: (name: string) =>
    blankDoc({ game: "toy", map: "yard" }, space, layers, name, new Date("2026-10-03T00:00:00Z")),
  locate(_game: Bound, _doc: Doc, layer: string, at: [number, number] | Entity) {
    if (Array.isArray(at)) return [cellRect(at[0], at[1])];
    const t = at as Thing;
    return [layer === "posts" ? { grid: "block", x: t.x, y: t.y, w: 1, h: 1 } : thingRect(t)];
  },
} as unknown as MapDefinition;

/** The map type without a catalog, as a profile ships it. */
export const yardMap: MapDefinition = yard;

export const game: Bound = bind(yard, {
  entries: [
    { type: "bench", kind: "thing" },
    { type: "table", kind: "thing" },
    { type: "long", kind: "thing" },
    { type: "post", kind: "post" },
    { type: "sign", kind: "sign" },
  ],
});

export const newYard = (): Doc => yard.newDoc("main");

export const ops: OpTable = {
  setCell(doc, op) {
    gridLayer<string>(doc, "ground").cells[op.y as number][op.x as number] = op.v as string;
  },
  put(doc, op) {
    const thing = op.thing as Thing;
    entityLayer<Thing>(doc, "things").items[thing.id] = thing;
  },
  /** Puts a thing only when the bound catalog has its type. */
  putKnown(doc, op, bound) {
    const thing = op.thing as Thing;
    if (!entryOf(bound, thing.type))
      return err(gladeError("GLD-CHECK-001", { detail: { reason: "not in the catalog" } }));
    entityLayer<Thing>(doc, "things").items[thing.id] = thing;
  },
  remove(doc, op) {
    delete entityLayer<Thing>(doc, "things").items[op.id as string];
  },
  /** Edits a thing in place: a bug the frozen map catches. */
  nudgeInPlace(doc, op) {
    entityLayer<Thing>(doc, "things").items[op.id as string].x += 1;
  },
  refuse: () => err(gladeError("GLD-CHECK-001", { detail: { reason: "refused" } })),
  explode() {
    throw new Error("boom");
  },
};

export const thing = (id: string, x: number, y: number): Thing => ({ id, type: "bench", x, y });
