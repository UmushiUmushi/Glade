// A made-up map for the pipeline's tests (shared packages can't import a real game): a 6 × 4 yard
// with things on a half-unit grid (12 × 8 cells), a table 1 × 1 unit (2 × 2 cells) that turns, a
// lamp 1 × 0.5. The right-hand unit is a pond: nothing stands in it (rule P1), and things never
// overlap (rule P2).

import {
  bind,
  blankDoc,
  boxesIntersect,
  entityLayer,
  rectToBox,
  type Bound,
  type Doc,
  type Entity,
  type LayerSchema,
  type MapDefinition,
  type Rect,
  type Rule,
  type Space,
  type Violation,
} from "@glade/core";

export interface Thing extends Entity {
  x: number;
  y: number;
  rot?: number;
}

const space: Space = {
  unit: "m",
  bounds: { x: 0, y: 0, w: 6, h: 4 },
  grids: {
    tile: { cell: [1, 1], origin: [0, 0], size: [6, 4] },
    half: { cell: [0.5, 0.5], origin: [0, 0], size: [12, 8] },
  },
};

const SIZES: Record<string, [number, number]> = { table: [2, 2], lamp: [2, 1] };

const layers: LayerSchema = {
  things: { kind: "entities", description: "placed things" },
};

export function thingRect(t: Thing): Rect {
  const [w, h] = SIZES[t.type] ?? [1, 1];
  const turned = t.rot === 90 || t.rot === 270;
  return { grid: "half", x: t.x, y: t.y, w: turned ? h : w, h: turned ? w : h };
}

const things = (doc: Doc) => Object.values(entityLayer<Thing>(doc, "things").items);

/** The last unit across is a pond. */
const noPond: Rule = {
  id: "P1",
  name: "not-in-the-pond",
  description: "nothing stands in the pond",
  local: true,
  check(doc, { scope }) {
    return things(doc)
      .filter((t) => {
        const r = thingRect(t);
        return r.x + r.w > 10 && boxesIntersect(rectToBox(space, r), scope);
      })
      .map((t): Violation => ({
        ruleId: "P1",
        message: "in the pond",
        cells: [],
        objectIds: [t.id],
      }));
  },
};

/** Two things never share a cell. */
const apart: Rule = {
  id: "P2",
  name: "apart",
  description: "things never overlap",
  local: true,
  check(doc, { scope }) {
    const all = things(doc);
    const out: Violation[] = [];
    all.forEach((a, i) =>
      all.slice(i + 1).forEach((b) => {
        const ra = rectToBox(space, thingRect(a));
        const rb = rectToBox(space, thingRect(b));
        const overlap =
          ra.x < rb.x + rb.w && rb.x < ra.x + ra.w && ra.y < rb.y + rb.h && rb.y < ra.y + ra.h;
        if (overlap && boxesIntersect(ra, scope)) {
          out.push({ ruleId: "P2", message: "overlap", cells: [], objectIds: [a.id, b.id] });
        }
      }),
    );
    return out;
  },
};

const yard = {
  game: "toy",
  id: "yard",
  title: "Yard",
  space,
  layers,
  selectionGrid: "half",
  validation: { grid: "half", margin: 0 },
  kinds: [{ kind: "thing", description: "something placed" }],
  objects: {
    things: {
      grid: "half",
      at: { x: "x", y: "y" },
      turn: { field: "rot", steps: [0, 90, 180, 270] },
      takes: [{ kind: "thing" }],
    },
  },
  rules: [noPond, apart],
  newDoc: (name: string) =>
    blankDoc({ game: "toy", map: "yard" }, space, layers, name, new Date("2026-12-01T00:00:00Z")),
  locate(_game: Bound, _doc: Doc, _layer: string, at: [number, number] | Entity) {
    if (Array.isArray(at)) return [{ grid: "half", x: at[0], y: at[1], w: 1, h: 1 }];
    return [thingRect(at as Thing)];
  },
} as unknown as MapDefinition;

export const yardGame: Bound = bind(yard, {
  entries: [
    { type: "table", kind: "thing" },
    { type: "lamp", kind: "thing" },
  ],
});

export const newYard = (): Doc => yard.newDoc("main");
