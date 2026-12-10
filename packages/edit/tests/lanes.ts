// A made-up map type for the path tests: a 5 × 4 field of lettered cells ("g" ground, "r" rock),
// a path per cell, corner shapes on the corners between cells, and seeds on cells. Three local
// rules: no path on rock (Q1), a seed only on a soft path (Q2), and a corner shape only where
// exactly one of the four cells around it holds a path, and never on a lone cell (Q3). Shared
// packages can't import a game.

import {
  bind,
  blankDoc,
  boxesIntersect,
  entityLayer,
  entryOf,
  gridLayer,
  rectToBox,
  type Bound,
  type Box,
  type Doc,
  type Entity,
  type LayerSchema,
  type MapDefinition,
  type Rule,
  type Space,
  type Violation,
} from "@glade/core";

export interface Seed extends Entity {
  type: string;
  x: number;
  y: number;
}

export const W = 5;
export const H = 4;

const space: Space = {
  unit: "m",
  bounds: { x: 0, y: 0, w: W, h: H },
  grids: {
    cell: { cell: [1, 1], origin: [0, 0], size: [W, H] },
    // Corners sit where four cells meet: (x, y) is the corner of cells x - 1..x, y - 1..y.
    corner: { cell: [1, 1], origin: [-0.5, -0.5], size: [W + 1, H + 1] },
  },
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
  bends: {
    kind: "grid",
    grid: "corner",
    description: "a corner shape",
    initial: () => null,
    codec: { kind: "sparse" },
  },
  seeds: { kind: "entities", description: "seeds on cells" },
};

const cellRect = (x: number, y: number) => ({ grid: "cell", x, y, w: 1, h: 1 });
const inScope = (x: number, y: number, scope: Box) =>
  boxesIntersect(rectToBox(space, cellRect(x, y)), scope);

export const lanesOf = (doc: Doc) => gridLayer<string | null>(doc, "lanes").cells;
export const bendsOf = (doc: Doc) => gridLayer<string | null>(doc, "bends").cells;
export const groundOf = (doc: Doc) => gridLayer<string>(doc, "ground").cells;
export const seedsOf = (doc: Doc) => entityLayer<Seed>(doc, "seeds").items;

/** No path on rock. */
const noRock: Rule = {
  id: "Q1",
  name: "no-path-on-rock",
  description: "a path can't lie on rock",
  local: true,
  check(doc, { scope }) {
    const out: Violation[] = [];
    lanesOf(doc).forEach((row, y) =>
      row.forEach((lane, x) => {
        if (lane && groundOf(doc)[y][x] === "r" && inScope(x, y, scope))
          out.push({ ruleId: "Q1", message: "path on rock", cells: [{ grid: "cell", x, y }] });
      }),
    );
    return out;
  },
};

/** A seed only on a soft path. */
const softOnly: Rule = {
  id: "Q2",
  name: "seed-on-soft-path",
  description: "a seed can lie on a path only if the path is soft",
  local: true,
  check(doc, { game, scope }) {
    const out: Violation[] = [];
    for (const s of Object.values(seedsOf(doc))) {
      const lane = lanesOf(doc)[s.y][s.x];
      if (!lane || !inScope(s.x, s.y, scope)) continue;
      if (!(entryOf(game, lane) as { soft?: boolean } | undefined)?.soft)
        out.push({
          ruleId: "Q2",
          message: `seed ${s.id} on a hard path`,
          cells: [{ grid: "cell", x: s.x, y: s.y }],
          objectIds: [s.id],
        });
    }
    return out;
  },
};

/** The four cells around a corner, those on the field. */
const around = (x: number, y: number) =>
  [
    [x - 1, y - 1],
    [x, y - 1],
    [x - 1, y],
    [x, y],
  ].filter(([cx, cy]) => cx >= 0 && cy >= 0 && cx < W && cy < H);

/**
 * Whether a corner shape is allowed: exactly one of the four cells around it holds a path (an
 * outer corner), and that path is not a lone cell.
 */
export function bendAllowed(doc: Doc, x: number, y: number): boolean {
  if (!bendsOf(doc)[y]?.[x]) return true;
  const lanes = lanesOf(doc);
  const held = around(x, y).filter(([cx, cy]) => lanes[cy][cx]);
  if (held.length !== 1) return false;
  const [[cx, cy]] = held;
  const steps = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  return steps.some(([dx, dy]) => lanes[cy + dy]?.[cx + dx]);
}

/** A corner shape only on an outer corner of a path at least 2 cells long. */
const bendRule: Rule = {
  id: "Q3",
  name: "corner-shape",
  description:
    "a corner shape only where one of the four cells around it holds a path, never on a lone cell",
  local: true,
  check(doc, { scope }) {
    const out: Violation[] = [];
    bendsOf(doc).forEach((row, y) =>
      row.forEach((_, x) => {
        const cells = around(x, y);
        if (bendAllowed(doc, x, y) || !cells.some(([cx, cy]) => inScope(cx, cy, scope))) return;
        out.push({
          ruleId: "Q3",
          message: "corner shape where it can't be",
          cells: cells.map(([cx, cy]) => ({ grid: "cell", x: cx, y: cy })),
        });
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
  kinds: [
    { kind: "path", description: "a path on cells" },
    { kind: "seed", description: "something on a cell" },
  ],
  objects: { seeds: { grid: "cell", at: { x: "x", y: "y" }, takes: [{ kind: "seed" }] } },
  paths: {
    layer: "lanes",
    takes: [{ kind: "path" }],
    corners: {
      layer: "bends",
      shapes: ["cut", "round"],
      allowed: (_game: Bound, doc: Doc, x: number, y: number) => bendAllowed(doc, x, y),
    },
  },
  rules: [noRock, softOnly, bendRule],
  newDoc: (name: string) =>
    blankDoc({ game: "toy", map: "field" }, space, layers, name, new Date("2026-12-09T00:00:00Z")),
  locate(_game: Bound, _doc: Doc, layer: string, at: [number, number] | Entity) {
    if (!Array.isArray(at)) return [cellRect((at as Seed).x, (at as Seed).y)];
    const [x, y] = at;
    // A corner touches the four cells around it.
    if (layer === "bends") return [{ grid: "cell", x: x - 1, y: y - 1, w: 2, h: 2 }];
    return [cellRect(x, y)];
  },
} as unknown as MapDefinition;

export const fieldMap: MapDefinition = field;

export const lanesGame: Bound = bind(field, {
  entries: [
    { type: "stone", kind: "path" },
    { type: "moss", kind: "path", soft: true },
    { type: "seed", kind: "seed" },
  ],
});

/** A field from rows of letters ("r" rock), with paths, corner shapes and seeds put straight in. */
export function newField(
  opts: {
    ground?: string[];
    lanes?: Record<string, string>;
    bends?: Record<string, string>;
    seeds?: [number, number][];
  } = {},
): Doc {
  const doc = field.newDoc("main");
  opts.ground?.forEach((row, y) => [...row].forEach((c, x) => (groundOf(doc)[y][x] = c)));
  for (const [k, v] of Object.entries(opts.lanes ?? {})) {
    const [x, y] = k.split(",").map(Number);
    lanesOf(doc)[y][x] = v;
  }
  for (const [k, v] of Object.entries(opts.bends ?? {})) {
    const [x, y] = k.split(",").map(Number);
    bendsOf(doc)[y][x] = v;
  }
  (opts.seeds ?? []).forEach(([x, y], i) => {
    seedsOf(doc)[`s${i + 1}`] = { id: `s${i + 1}`, type: "seed", x, y };
  });
  return doc;
}
