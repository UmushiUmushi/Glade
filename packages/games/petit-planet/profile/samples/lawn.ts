// The calibration lawn: a made-up copy of the test lawn the game's reference shots were taken on
// (docs/look/README.md, The reference set), to stand the walk view's figure where a shot was taken
// and compare. Everything is placed relative to the stone slab the figure stands on in shots 1, 2,
// 3 and 13, facing north: an L of log posts ahead, a short row of three posts, a small raised block
// and a big one (one level up), a pit, a second big block, an asphalt road beyond and one running
// south on the east, a dirt path and a river on the west, and cliffs to the west and north. The
// distances were measured off the shots through the game's walk camera (look/planet.json). Made-up
// items and paths only; the map is valid with `lawnCatalog` (tests/samples.test.ts).

import { mergeStyle, type ReferencePose } from "@glade/render";
import look from "../look/planet.json" with { type: "json" };
import type { Catalog } from "../src/catalog";
import { profile } from "../src/maps/planet/data";
import { newMap, putItem, setPathAt, setTerrain, type MapDoc } from "../src/maps/planet/model";
import type { Style } from "../src/maps/planet/style";

const wood = "#8a6446";
/** The pale cut end on top of each log, as in shot 5: a lighter wood inside a thin rim of bark. */
const cut = "#eac28a";

/** One log post of the row: `x` along it (tiles), its height (blocks), and its cut end on top. */
const log = (x: number, height: number) => [
  {
    shape: "cylinder" as const,
    at: [x, 0, 0.25] as [number, number, number],
    radius: 0.14,
    height,
    color: wood,
  },
  {
    shape: "cylinder" as const,
    at: [x, height, 0.25] as [number, number, number],
    radius: 0.125,
    height: 0.02,
    color: cut,
  },
];

/** The lawn's made-up items and paths: a row of three log posts, a stone slab, road and dirt. */
export const lawnCatalog: Catalog = {
  entries: [
    {
      type: "lawn-stone",
      kind: "path",
      glyph: "#",
      allowsPlants: false,
      color: "#9d968e",
      pattern: "plain",
      description: "a grey stone slab",
    },
    {
      type: "lawn-road",
      kind: "path",
      glyph: "%",
      allowsPlants: false,
      color: "#56585d",
      pattern: "plain",
      description: "an asphalt road",
    },
    {
      type: "lawn-dirt",
      kind: "path",
      glyph: ":",
      allowsPlants: false,
      color: "#c0703a",
      pattern: "plain",
      description: "a dirt path",
    },
    {
      type: "lawn-logs",
      kind: "item",
      footprint: { w: 2, h: 1 },
      shape: "fence",
      glyph: "g",
      description: "three log posts in a row",
      model: { parts: [...log(1 / 6, 0.64), ...log(1 / 2, 0.7), ...log(5 / 6, 0.62)] },
    },
  ],
};

/** The check values' green (docs/look/README.md): the spring lawn's light green, a base colour. */
export const TEST_GREEN = "#88b943";

/**
 * The look of the flat test lawn, for the check values of docs/look/README.md: all grass is one
 * green (TEST_GREEN): both of the lawn's greens in every season and column, written as its base
 * colour and not as it looks in the sun (no chain.asLit), and no darker or lighter by its shape
 * (tone.gain 0); tufts take no colour of their own and the lawn between them no crease; no near
 * tint, no cloud shadows, no haze, no glow. At noon the sun stands `elevation` degrees up. So open
 * lawn in the sun is one colour and lawn in a shadow another, and each is a check value.
 */
export function testLawnStyle(style: Style, elevation = 60): Style {
  const { greens } = style.shared.terrain.land.lawn;
  const one = (row: Record<string, [string, string]>) =>
    Object.fromEntries(Object.keys(row).map((column) => [column, [TEST_GREEN, TEST_GREEN]]));
  return mergeStyle(style, {
    chain: { asLit: null, clouds: null, haze: null, glow: null },
    shared: {
      terrain: {
        land: {
          tone: { gain: 0 },
          lawn: {
            greens: Object.fromEntries(
              Object.entries(greens).map(([season, row]) => [season, one(row)]),
            ),
          },
          near: { tint: "#ffffff" },
          leaves: { tufts: { colour: 0, gap: 1 } },
          cushion: { coreShade: 1 },
        },
        contact: { strength: 0 },
      },
    },
    presets: { midday: { light: { sun: { elevation } } } },
  });
}

/** The tile the figure stands on in the shots (major cell), facing north. */
export const LAWN_SPOT = { X: 50, Y: 60 } as const;

/**
 * Where the reference shots were taken on the lawn: the middle of the figure's tile (world
 * units), facing a little east of north (compass degrees), and the walk view's zoom in each: shot 1
 * the game's own (1), shot 2 zoomed in all the way (1.9 times nearer), shot 3 out all the way.
 */
export const LAWN_SHOTS = {
  1: { x: LAWN_SPOT.X + 0.5, y: LAWN_SPOT.Y + 0.5, facing: 2, zoom: 1 },
  2: { x: LAWN_SPOT.X + 0.5, y: LAWN_SPOT.Y + 0.5, facing: 2, zoom: 1.9 },
  3: { x: LAWN_SPOT.X + 0.5, y: LAWN_SPOT.Y + 0.5, facing: 2, zoom: 0.54 },
} as const;

/**
 * Where reference shot 10 was taken, as a reference pose: the figure two tiles south of the big
 * raised block's middle, facing a little east of north, the lens zoomed in all the way, the camera
 * low behind the figure and level, so the block's cap, the far cliffs and the sky fill the picture
 * as in the shot. Walk's own camera does not tilt (its zoom sets its pitch), so a picture from this
 * pose (a capture's `pose`) is the way to stand there.
 */
export const LAWN_SHOT_10: ReferencePose = {
  at: [LAWN_SPOT.X + 4, LAWN_SPOT.Y + 2.5],
  yaw: -4,
  pitch: 0,
  distance: 14,
  fov: look.world.camera.walk.near.fov,
  aspect: look.world.camera.walk.aspect,
};

/**
 * Where reference shot 5 was taken, as a reference pose: the figure on the lawn just north of the
 * big raised block, before the small block, facing north, with the row of three posts on its left
 * and the L of posts round it; the camera behind it a little higher than the walk camera and the
 * lens a little narrower. Fitted by eye, not by points. Its hour is the Dusk stop (16:30): the sun
 * low in the west, as the shot's light shows, from the left, with the figure's shadow to its right.
 */
export const LAWN_SHOT_5: ReferencePose = {
  at: [LAWN_SPOT.X + 4.6, LAWN_SPOT.Y - 2.4],
  yaw: -1,
  pitch: 26,
  fov: 24,
  aspect: look.world.camera.walk.aspect,
};

/** The hour of shot 5 (LAWN_SHOT_5): the Dusk stop. */
export const LAWN_SHOT_5_HOUR = 16.5;

/**
 * Where reference shot 14 was taken (shot 13's spot, at night), as a reference pose: the figure on
 * its slab facing north, the camera behind it and higher than the walk camera, a lens a little
 * wider, so the L of posts, the two raised blocks and the row of three posts frame as in the shot.
 * Fitted by eye, not by points (docs/look/README.md, Look 4's night pictures).
 */
export const LAWN_SHOT_14: ReferencePose = {
  at: [LAWN_SPOT.X + 0.5, LAWN_SPOT.Y + 0.5],
  yaw: 0,
  pitch: 30,
  distance: 20.5,
  fov: 30,
  aspect: look.world.camera.walk.aspect,
};

/**
 * The lawn as a map. Places are in tiles from the middle of the figure's tile, x east and z south:
 * terrain blocks have their edges on whole numbers (a block is a tile wide, centred on a tile's
 * corner), paths and items take the tiles and half tiles round them.
 */
export function lawnMap(now?: Date): MapDoc {
  const map = newMap(profile, "lawn", now);
  const { X, Y } = LAWN_SPOT;
  /** Terrain from edge x0 to x1 and z0 to z1 (tiles from the figure), at `h`. */
  const terrain = (x0: number, x1: number, z0: number, z1: number, h: number, water = false) => {
    for (let ty = Y + 1 + z0; ty <= Y + z1; ty++)
      for (let tx = X + 1 + x0; tx <= X + x1; tx++) setTerrain(map, tx, ty, { h, water });
  };
  /** Path tiles at x, z (tiles from the figure's tile). */
  const path = (type: string, cells: [number, number][]) => {
    for (const [x, z] of cells) setPathAt(map, X + x, Y + z, type);
  };
  const run = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  let n = 0;
  /** A row of logs, its north-west corner at x, z (tiles from the figure's tile middle). */
  const logs = (x: number, z: number, turned = false) =>
    putItem(map, {
      id: `l${++n}`,
      type: "lawn-logs",
      mx: Math.round(2 * (X + 0.5 + x)),
      my: Math.round(2 * (Y + 0.5 + z)),
      rot: turned ? 90 : 0,
    });

  // Cliffs to the north from 21 tiles ahead and to the west past the river, two steps up each, as
  // far as the land that can change goes (the ring by the beach keeps its level: rule T2).
  const [west, north, east, south] = [-33, -43, 92, 66];
  terrain(west, east, north, -21, 3);
  terrain(west + 1, east - 1, north + 1, -24, 5);
  terrain(west, -16, -21, south, 3);
  terrain(west + 1, -19, -21, south - 1, 5);
  // The river below the lawn, west of the dirt path, from the north cliffs south.
  terrain(-16, -12, -21, south, 0, true);
  // The two raised blocks, the pit with water at its bottom (shots 4, 5, 7 and 8), and the second
  // big block east.
  terrain(2, 5, -3, 0, 2);
  terrain(4, 5, -7, -6, 2);
  terrain(8, 10, -6, -5, 1, true);
  terrain(9, 12, -2, 5, 2);

  // The slab under the figure; the road ahead and the one south on the east; the dirt path.
  path("lawn-stone", [[0, 0]]);
  path("lawn-road", [
    ...run(-7, 13).flatMap((x): [number, number][] => [
      [x, -14],
      [x, -15],
    ]),
    ...run(-13, -3).flatMap((z): [number, number][] => [
      [12, z],
      [13, z],
    ]),
  ]);
  path("lawn-dirt", [
    ...run(-11, -9).map((x): [number, number] => [x, -12]),
    [-9, -13],
    ...run(-17, -13).map((z): [number, number] => [-8, z]),
    ...run(-20, -18).map((z): [number, number] => [-7, z]),
  ]);

  // The L of posts: north from two tiles ahead to the corner, then east along the back.
  for (let z = -9; z < -2; z++) logs(0, z, true);
  for (let x = 0; x < 8; x++) logs(x + 0.5, -9);
  // The row of three between the posts and the blocks, the one by the pit, and the one behind.
  logs(2, -5.5);
  logs(10.5, -5.5);
  logs(3.5, 1.5);
  return map;
}
