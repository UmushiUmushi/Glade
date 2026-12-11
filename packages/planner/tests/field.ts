// A made-up map with paths for the paint tools' tests (shared packages can't import a real game): a
// 10 × 8 field of lettered cells ("g" ground, "m" mud), a path per cell, half a unit a cell, and
// one local rule: no path on mud (M1). Two path types, stone and moss.

import {
  bind,
  blankDoc,
  boxesIntersect,
  gridLayer,
  rectToBox,
  type Bound,
  type Box,
  type Doc,
  type LayerSchema,
  type MapDefinition,
  type Rule,
  type Space,
  type Violation,
} from "@glade/core";

export const W = 10;
export const H = 8;

const space: Space = {
  unit: "m",
  bounds: { x: 0, y: 0, w: W / 2, h: H / 2 },
  grids: { cell: { cell: [0.5, 0.5], origin: [0, 0], size: [W, H] } },
};

const layers: LayerSchema = {
  ground: {
    kind: "grid",
    grid: "cell",
    description: "a letter per cell",
    initial: () => "g",
    codec: { kind: "rle", token: (c: string) => c, parse: (t: string) => t },
  },
  lanes: {
    kind: "grid",
    grid: "cell",
    description: "a path per cell",
    initial: () => null,
    codec: { kind: "sparse" },
  },
};

const cellRect = (x: number, y: number) => ({ grid: "cell", x, y, w: 1, h: 1 });
const inScope = (x: number, y: number, scope: Box) =>
  boxesIntersect(rectToBox(space, cellRect(x, y)), scope);

export const lanesOf = (doc: Doc) => gridLayer<string | null>(doc, "lanes").cells;
const groundOf = (doc: Doc) => gridLayer<string>(doc, "ground").cells;

/** No path on mud. */
const noMud: Rule = {
  id: "M1",
  name: "no-path-on-mud",
  description: "a path can't lie on mud",
  local: true,
  check(doc, { scope }) {
    const out: Violation[] = [];
    lanesOf(doc).forEach((row, y) =>
      row.forEach((lane, x) => {
        if (lane && groundOf(doc)[y][x] === "m" && inScope(x, y, scope))
          out.push({ ruleId: "M1", message: "path on mud", cells: [{ grid: "cell", x, y }] });
      }),
    );
    return out;
  },
};

const field = {
  game: "toy",
  id: "field",
  title: "Field",
  space,
  layers,
  selectionGrid: "cell",
  validation: { grid: "cell", margin: 1 },
  kinds: [{ kind: "path", description: "a path on cells" }],
  paths: { layer: "lanes", takes: [{ kind: "path" }] },
  rules: [noMud],
  newDoc: (name: string) =>
    blankDoc({ game: "toy", map: "field" }, space, layers, name, new Date("2026-12-10T00:00:00Z")),
  locate: (_game: Bound, _doc: Doc, _layer: string, at: [number, number]) => [
    cellRect(at[0], at[1]),
  ],
} as unknown as MapDefinition;

export const fieldGame: Bound = bind(field, {
  entries: [
    { type: "stone", kind: "path" },
    { type: "moss", kind: "path" },
  ],
});

/** A field whose last two columns are mud. */
export function newField(): Doc {
  const doc = field.newDoc("main");
  for (const row of groundOf(doc)) {
    row[W - 2] = "m";
    row[W - 1] = "m";
  }
  return doc;
}
