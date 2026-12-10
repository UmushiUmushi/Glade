// Petit Planet's base items: the first 20 that Glade ships, each a catalog entry with its own model
// (plain shapes, shapes.ts) and its meta (a plain name, the drawer's category, search tags). They
// cover every kind the island places: a house and a shed, trees, a bush, flowers, furniture, a
// table and small things that will stand on it, a fence that links, a bridge and a ramp. Footprints
// are in half tiles; models in tiles across and blocks up (docs/profiles/models.md).
//
// Sizes follow the game's rule (the profile's README, Item sizes): a normal item covers 1 x 1 tile
// and its model fills it; a half-tile item is the exception, for small things. The player is about
// 2.7 blocks tall (look/planet.json's figure), so a chair's seat comes to their knees.

import { BLOCK_TILES, type CatalogEntry } from "@glade/petit-planet-profile";
import type { Model, Vec3 } from "@glade/render";
import {
  COLOR as C,
  ball,
  box,
  cone,
  cylinder,
  mirror,
  model,
  repeat,
  ring,
  tube,
  wedge,
} from "./shapes";

/** The drawer's categories (Petit Planet's own, one level): their names are the ui package's. */
export type CategoryId =
  | "basic-furniture"
  | "functional"
  | "interior-fixtures"
  | "decorations"
  | "greenery"
  | "outdoor"
  | "facilities"
  | "plants"
  | "other";

/** What the drawer and its search read about an item: its name, category and tags. */
export interface ItemMeta {
  name: string;
  category: CategoryId;
  /** Materials and traits, for search: "wood", "light", "on tables"… */
  tags: string[];
}

/** One base item: its catalog entry (the profile reads it) and its meta (the drawer's). */
export interface BaseItem {
  entry: CatalogEntry;
  meta: ItemMeta;
}

/** Base items are Glade's own: their types never clash with a pack's (`pack:<id>:<slug>`). */
export const TYPE_PREFIX = "glade:";

function item(
  id: string,
  kind: string,
  footprint: [number, number],
  glyph: string,
  [name, category, tags]: [string, CategoryId, string[]],
  look: Model,
  more: Partial<CatalogEntry> = {},
): BaseItem {
  return {
    entry: {
      type: TYPE_PREFIX + id,
      kind,
      footprint: { w: footprint[0], h: footprint[1] },
      shape: id,
      glyph,
      description: name.toLowerCase(),
      model: look,
      ...more,
    },
    meta: { name, category, tags },
  };
}

const glow = { finish: "glow" } as const;
const glass = { finish: "glass" } as const;

// ---- Facilities: the front faces south (+z) at rotation 0, and the game adds a door there ----

const smallHouse = item(
  "small-house",
  "building",
  [8, 6],
  "h",
  ["Small House", "facilities", ["plaster", "home"]],
  model(
    box([2, 0, 1.5], [3.4, 1.6, 2.3], C.plaster, { round: 0.04, name: "walls" }),
    // A gable roof: two slopes back to back, the ridge along x.
    wedge([2, 1.6, 2.2], [3.8, 1.1, 1.4], C.tile, { name: "roof" }),
    wedge([2, 1.6, 0.8], [3.8, 1.1, 1.4], C.tile, { rotate: [0, 180, 0], name: "roof" }),
    box([2.9, 1.9, 1], [0.32, 1, 0.32], C.darkStone, { name: "chimney" }),
    mirror([2, 0.75, 2.65], ["x"], [box([0.95, 0, 0], [0.55, 0.5, 0.06], C.glass, glass)]),
  ),
);

const shed = item(
  "shed",
  "building",
  [4, 4],
  "s",
  ["Garden Shed", "facilities", ["wood", "storage"]],
  model(
    box([1, 0, 1], [1.6, 1.2, 1.4], C.wood, { name: "walls" }),
    // One slope, high at the back.
    wedge([1, 1.2, 1], [1.9, 0.45, 1.9], C.slate, { name: "roof" }),
    box([1.5, 0.6, 1.7], [0.25, 0.3, 0.05], C.glass, glass),
  ),
);

// ---- Plants: on whole tiles ----

const roundTree = item(
  "round-tree",
  "tree",
  [2, 2],
  "T",
  ["Round Tree", "plants", ["leaves", "tree"]],
  model(
    cylinder([0.5, 0, 0.5], 0.1, 1.3, C.bark, { top: 0.07, name: "trunk" }),
    ball([0.5, 1.75, 0.5], 0.45, C.leaf, { name: "crown" }),
    repeat([0.5, 1.55, 0.5], 3, [0, 0, 0], [ball([0.25, 0, 0], 0.22, C.deepLeaf)], [0, 120, 0]),
    ball([0.5, 2.15, 0.5], 0.22, C.paleLeaf),
  ),
);

const pineTree = item(
  "pine-tree",
  "tree",
  [2, 2],
  "P",
  ["Pine Tree", "plants", ["leaves", "tree"]],
  model(
    cylinder([0.5, 0, 0.5], 0.08, 0.6, C.bark, { name: "trunk" }),
    cone([0.5, 0.45, 0.5], 0.46, 0.85, C.deepLeaf),
    cone([0.5, 1, 0.5], 0.37, 0.8, C.deepLeaf),
    cone([0.5, 1.5, 0.5], 0.27, 0.75, C.leaf),
  ),
);

const bush = item(
  "bush",
  "shrub",
  [2, 2],
  "B",
  ["Bush", "plants", ["leaves"]],
  model(
    ball([0.5, 0.34, 0.5], 0.36, C.leaf, { squash: 0.75 }),
    ball([0.3, 0.28, 0.62], 0.2, C.deepLeaf),
    ball([0.68, 0.3, 0.4], 0.2, C.paleLeaf),
  ),
);

const daffodils = item(
  "daffodils",
  "flower",
  [2, 2],
  "F",
  ["Daffodils", "plants", ["flower"]],
  model(
    ball([0.5, 0, 0.5], 0.3, C.paleLeaf, { half: true, squash: 0.5, name: "leaves" }),
    // Five flowers in a ring: a stem, the petals, and the trumpet in the middle.
    repeat(
      [0.5, 0, 0.5],
      5,
      [0, 0, 0],
      [
        cylinder([0.22, 0, 0], 0.02, 0.45, C.leaf),
        cylinder([0.22, 0.42, 0], 0.1, 0.03, C.petal, { sides: 6 }),
        cylinder([0.22, 0.45, 0], 0.045, 0.08, C.trumpet),
      ],
      [0, 72, 0],
    ),
  ),
);

// ---- Furniture, and the small things that stand on a table ----

const roundTable = item(
  "round-table",
  "item",
  [2, 2],
  "t",
  ["Round Table", "basic-furniture", ["wood", "surface"]],
  model(
    cylinder([0.5, 0, 0.5], 0.22, 0.05, C.darkWood, { name: "foot" }),
    cylinder([0.5, 0.05, 0.5], 0.05, 0.6, C.darkWood, { name: "stem" }),
    cylinder([0.5, 0.65, 0.5], 0.46, 0.07, C.wood, { name: "top" }),
  ),
  // A 1 x 1 table's top: a 3 x 3 grid, in half cells.
  { surface: { w: 6, h: 6 } },
);

const chair = item(
  "chair",
  "item",
  [2, 2],
  "c",
  ["Chair", "basic-furniture", ["wood", "sittable"]],
  // The seat is two-thirds of a tile wide; the back is at the north (-z), so it faces south.
  model(
    mirror([0.5, 0, 0.5], ["x", "z"], [box([0.27, 0, 0.27], [0.07, 0.62, 0.07], C.darkWood)]),
    box([0.5, 0.62, 0.5], [0.66, 0.09, 0.66], C.wood, { round: 0.03, name: "seat" }),
    // The back: two posts going up from the back legs, and two rails.
    mirror([0.5, 0.71, 0.23], ["x"], [box([0.27, 0, 0], [0.07, 0.8, 0.07], C.darkWood)]),
    box([0.5, 0.95, 0.23], [0.54, 0.09, 0.06], C.wood),
    box([0.5, 1.33, 0.23], [0.6, 0.16, 0.08], C.wood),
  ),
);

const bench = item(
  "bench",
  "item",
  [4, 2],
  "b",
  ["Bench", "basic-furniture", ["wood", "sittable"]],
  model(
    box([1, 0.4, 0.55], [1.8, 0.07, 0.4], C.wood, { round: 0.02, name: "seat" }),
    box([1, 0.6, 0.28], [1.8, 0.26, 0.05], C.wood, { round: 0.02, name: "back" }),
    mirror(
      [1, 0, 0],
      ["x"],
      [
        box([0.8, 0, 0.53], [0.07, 0.4, 0.42], C.darkWood),
        box([0.8, 0.4, 0.28], [0.07, 0.48, 0.06], C.darkWood),
      ],
    ),
  ),
);

// The teapot, the candle and the potted plant are 1 x 1 tile on the ground, like other normal
// items. On a table they will be smaller: things on tables come later (the roadmap's Phase 3), and
// `placeable` is their place on a table's top until then.
const teapot = item(
  "teapot",
  "item",
  [2, 2],
  "o",
  ["Teapot", "decorations", ["ceramic", "on tables"]],
  model(
    ball([0.5, 0.31, 0.5], 0.3, C.sky, { squash: 0.85, name: "pot" }),
    cylinder([0.5, 0.55, 0.5], 0.16, 0.07, C.sky, { name: "lid" }),
    ball([0.5, 0.69, 0.5], 0.08, C.cream),
    cylinder([0.75, 0.22, 0.5], 0.058, 0.4, C.sky, {
      top: 0.04,
      rotate: [0, 0, -40],
      name: "spout",
    }),
    ring([0.19, 0.34, 0.5], 0.13, 0.034, C.sky, { rotate: [90, 0, 0], name: "handle" }),
  ),
  { placeable: { w: 2, h: 2 } },
);

const candle = item(
  "candle",
  "item",
  [2, 2],
  "i",
  ["Candle", "decorations", ["wax", "light", "on tables"]],
  model(
    cylinder([0.5, 0, 0.5], 0.3, 0.09, C.brass, { name: "holder" }),
    cylinder([0.5, 0.09, 0.5], 0.15, 0.66, C.cream),
    cone([0.5, 0.78, 0.5], 0.09, 0.24, C.glow, { ...glow, name: "flame" }),
  ),
  { placeable: { w: 2, h: 2 } },
);

const pottedPlant = item(
  "potted-plant",
  "item",
  [2, 2],
  "p",
  ["Potted Plant", "greenery", ["clay", "leaves", "on tables"]],
  model(
    cylinder([0.5, 0, 0.5], 0.26, 0.4, C.clay, { top: 0.32, name: "pot" }),
    ball([0.5, 0.68, 0.5], 0.34, C.leaf),
  ),
  { placeable: { w: 2, h: 2 } },
);

const bookcase = item(
  "bookcase",
  "item",
  [2, 2],
  "k",
  ["Bookcase", "interior-fixtures", ["wood", "storage"]],
  // A tile wide and a tile deep, its back at the north (-z), four shelves up to the player's chin.
  model(
    box([0.5, 0, 0.1], [0.84, 2, 0.06], C.darkWood, { name: "back" }),
    mirror([0.5, 0, 0.5], ["x"], [box([0.44, 0, 0], [0.06, 2, 0.84], C.darkWood)]),
    repeat([0.5, 0, 0.5], 4, [0, 0.64, 0], [box([0, 0, 0], [0.84, 0.08, 0.84], C.darkWood)]),
    // A row of books on each of the lower three shelves.
    repeat(
      [0.5, 0.08, 0.47],
      3,
      [0, 0.64, 0],
      [
        box([-0.2, 0, 0], [0.34, 0.46, 0.62], C.berry),
        box([0.1, 0, 0], [0.22, 0.4, 0.62], C.sky),
        box([0.3, 0, 0], [0.14, 0.5, 0.62], C.petal),
      ],
    ),
  ),
);

// ---- Outdoor and functional ----

const fence = item(
  "wooden-fence",
  "item",
  [2, 2],
  "f",
  ["Wooden Fence", "outdoor", ["wood", "links up"]],
  // One straight piece along x: the rails (plain boxes a tile wide) are laid along each link, and
  // the post stands at each link's end.
  model(
    cylinder([0.5, 0, 0.5], 0.07, 0.85, C.darkWood, { name: "post" }),
    ball([0.5, 0.85, 0.5], 0.07, C.darkWood),
    box([0.5, 0.3, 0.5], [1, 0.08, 0.05], C.wood, { name: "rail" }),
    box([0.5, 0.62, 0.5], [1, 0.08, 0.05], C.wood, { name: "rail" }),
  ),
  { connects: true },
);

const lampPost = item(
  "lamp-post",
  "item",
  [2, 2],
  "l",
  ["Lamp Post", "outdoor", ["metal", "light"]],
  // About half as tall again as the player.
  model(
    cylinder([0.5, 0, 0.5], 0.26, 0.22, C.iron, { sides: 8 }),
    cylinder([0.5, 0.22, 0.5], 0.06, 2.88, C.iron, { name: "pole" }),
    box([0.5, 3.1, 0.5], [0.32, 0.45, 0.32], C.glow, { ...glow, name: "lamp" }),
    cone([0.5, 3.55, 0.5], 0.36, 0.28, C.iron, { sides: 4 }),
  ),
);

const boulder = item(
  "boulder",
  "item",
  [2, 2],
  "r",
  ["Boulder", "outdoor", ["stone"]],
  model(
    ball([0.45, 0, 0.5], 0.38, C.stone, { half: true, squash: 0.8 }),
    ball([0.72, 0, 0.68], 0.2, C.darkStone, { half: true, squash: 0.9 }),
  ),
);

const barrel = item(
  "barrel",
  "item",
  [2, 2],
  "u",
  ["Barrel", "functional", ["wood", "storage"]],
  model(
    // Up to the player's waist.
    cylinder([0.5, 0, 0.5], 0.27, 0.58, C.wood, { top: 0.32, sides: 12 }),
    cylinder([0.5, 0.58, 0.5], 0.32, 0.58, C.wood, { top: 0.27, sides: 12 }),
    ring([0.5, 0.2, 0.5], 0.29, 0.034, C.iron),
    ring([0.5, 0.96, 0.5], 0.29, 0.034, C.iron),
    cylinder([0.5, 1.16, 0.5], 0.255, 0.034, C.darkWood, { name: "lid" }),
  ),
);

const wheelbarrow = item(
  "wheelbarrow",
  "item",
  [2, 2],
  "w",
  ["Wheelbarrow", "functional", ["metal", "wood"]],
  // The wheel at the front (+z), the handles at the back.
  model(
    box([0.5, 0.25, 0.5], [0.5, 0.25, 0.55], C.sage, { round: 0.04, name: "tray" }),
    cylinder([0.53, 0.165, 0.85], 0.13, 0.06, C.iron, { rotate: [0, 0, 90], name: "wheel" }),
    mirror([0.5, 0, 0.3], ["x"], [box([0.18, 0, 0], [0.04, 0.25, 0.04], C.iron)]),
    mirror([0.5, 0.35, 0.3], ["x"], [box([0.2, 0, 0], [0.04, 0.04, 0.5], C.darkWood)]),
  ),
);

// ---- Other: a bridge and a ramp ----

const bridge = item(
  "wooden-bridge",
  "bridge",
  [2, 8],
  "=",
  ["Wooden Bridge", "other", ["wood"]],
  // One tile wide and four long (north-south), level with the cliff tops its ends rest on.
  model(
    repeat([0.5, 0, 0.25], 8, [0, 0, 0.5], [box([0, 0, 0], [0.9, 0.08, 0.46], C.wood)]),
    mirror(
      [0.5, 0.08, 0],
      ["x"],
      [
        repeat([0.42, 0, 0.3], 5, [0, 0, 0.85], [box([0, 0, 0], [0.07, 0.45, 0.07], C.darkWood)]),
        box([0.42, 0.42, 2], [0.06, 0.06, 3.6], C.wood, { name: "rail" }),
      ],
    ),
  ),
  { majorSize: { w: 1, l: 4 } },
);

// The ramp: logs laid crosswise in one run, from the low ground up and on over the cliff's grass
// cap. At rotation 0 the high end is north (z = 0): the top half tile (z 0..0.5) rests on the cliff
// top, one block up, and the cliff's face is at z = 0.5. The run reaches the cliff top's height at
// the face and bends smoothly down to the foot (z = 3), so there is no step, gap or seam where it
// meets the cliff. Two posts stand on the low ground against the face and carry the logs there.
// Heights are worked out in tiles and given in blocks.
const RAMP = {
  /** A log's radius and how long it is across (tiles). */
  r: 0.1,
  span: 0.92,
  /** Where the face is, and how long the bend from level to slope is (tiles along z). */
  face: 0.5,
  bend: 0.4,
  /** The first log's middle (top end) and the last's (foot), along z. */
  first: 0.12,
  last: 2.875,
  logs: 13,
};

/** The middle of the log run at z (tiles up from the low ground): level on the cap, then down. */
function rampHeight(z: number): number {
  const { r, face, bend, last } = RAMP;
  const top = BLOCK_TILES + r; // resting on the cliff top
  const foot = r + 0.005; // resting on the low ground
  // A slope that leaves the level run with a parabola `bend` long and lands the last log on the ground.
  const slope = (top - foot) / (last - face - bend / 2);
  if (z <= face) return top;
  if (z <= face + bend) return top - (slope * (z - face) ** 2) / (2 * bend);
  return top - slope * (bend / 2) - slope * (z - face - bend);
}

function rampModel(): Model {
  const { r, span, first, last, logs, face } = RAMP;
  const x0 = (1 - span) / 2;
  const blocks = (tiles: number) => tiles / BLOCK_TILES;
  const across = { rotate: [0, 0, -90] as Vec3 }; // a cylinder's height then runs along +x
  const zs = Array.from({ length: logs }, (_, k) => first + ((last - first) * k) / (logs - 1));
  const parts = zs.flatMap((z, k) => {
    const y = blocks(rampHeight(z));
    return [
      cylinder([x0, y, z], r, blocks(span), C.wood, { ...across, name: `log ${k + 1}` }),
      // A dark lashing round each log, a little in from each end.
      ...[0.16, 0.79].map((x) => cylinder([x, y, z], r + 0.012, blocks(0.05), C.darkWood, across)),
    ];
  });
  // The rope the lashings hold, running the length of the run along the logs' middles.
  const rope = zs.map((z) => [0, blocks(rampHeight(z)), z] as Vec3);
  // The posts: on the low ground, just off the face, up to the logs that cross the edge.
  const postZ = face + 0.075;
  const postTop = blocks(rampHeight(postZ) - r);
  return model(
    ...parts,
    ...[0.185, 0.815].map((x) => tube([x, 0, 0], rope, 0.018, C.darkWood, { name: "rope" })),
    ...[0.2, 0.8].map((x) => cylinder([x, 0, postZ], 0.065, postTop, C.darkWood, { name: "post" })),
    box([0.5, postTop - blocks(0.07), postZ], [0.84, blocks(0.07), 0.12], C.darkWood, {
      name: "beam",
    }),
  );
}

const ramp = item(
  "ramp",
  "incline",
  [2, 6],
  "/",
  ["Ramp", "other", ["wood"]],
  // One tile across and three long, climbing one level (rule I6).
  rampModel(),
);

/** Every base item, in the drawer's category order. */
export const items: readonly BaseItem[] = [
  roundTable,
  chair,
  bench,
  barrel,
  wheelbarrow,
  bookcase,
  teapot,
  candle,
  pottedPlant,
  fence,
  lampPost,
  boulder,
  smallHouse,
  shed,
  roundTree,
  pineTree,
  bush,
  daffodils,
  bridge,
  ramp,
];
