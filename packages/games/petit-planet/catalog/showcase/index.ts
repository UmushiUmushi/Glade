// The showcase: a new island with one of each base item, for tests, stories and pictures (never
// for library code). A stream runs east-west with the bridge over it, a raised bank holds the
// house and a tree, and the ramp climbs the bank. Every item has its own tiles, none shared: the
// teapot, the candle and the potted plant stand on the ground beside the table, 1 x 1 tile each
// (on a table they will be smaller; things on tables come later). A short path of each path type
// runs in a row north of them, with a bush on the mossy stone path. It has no problems under any
// rule (tests/catalog.test.ts). Places are in half tiles for items and tiles for plants and paths;
// terrain blocks sit on tile corners (block t covers half tiles 2t - 1 and 2t).

import {
  planet,
  putItem,
  putPlant,
  setPathAt,
  setTerrain,
  type MapDoc,
  type Rotation,
} from "@glade/petit-planet-profile";
import { paths, TYPE_PREFIX } from "../src";

/** The stream's terrain blocks: two rows of water, level with the land. */
export const STREAM = { x0: 44, x1: 64, y0: 62, y1: 63 };
/** The raised bank's terrain blocks, one level up. */
export const BANK = { x0: 58, x1: 66, y0: 46, y1: 53 };
/** Where the bridge and the ramp go, in half tiles (rotation 0): they need the stream and the bank. */
export const CROSSINGS = {
  bridge: { mx: 104, my: 121 },
  ramp: { mx: 120, my: 106 },
};

/** The ground of the showcase: a new island with the stream and the bank, and nothing on it. */
export function showcaseGround(name = "Showcase", now = new Date("2026-12-09T00:00:00Z")): MapDoc {
  const doc = planet.newDoc(name, {}, now) as MapDoc;
  for (let ty = STREAM.y0; ty <= STREAM.y1; ty++) {
    for (let tx = STREAM.x0; tx <= STREAM.x1; tx++) setTerrain(doc, tx, ty, { h: 1, water: true });
  }
  for (let ty = BANK.y0; ty <= BANK.y1; ty++) {
    for (let tx = BANK.x0; tx <= BANK.x1; tx++) setTerrain(doc, tx, ty, { h: 2, water: false });
  }
  return doc;
}

const t = (id: string) => TYPE_PREFIX + id;

/** Items, by half tiles: [id, catalog id, mx, my, rotation]. */
const ITEMS: [string, string, number, number, Rotation][] = [
  ["house", "small-house", 118, 94, 0],
  ["shed", "shed", 92, 110, 0],
  ["fence-1", "wooden-fence", 98, 110, 0],
  ["fence-2", "wooden-fence", 100, 110, 0],
  ["fence-3", "wooden-fence", 102, 110, 0],
  ["table", "round-table", 124, 114, 0],
  ["chair", "chair", 122, 114, 270],
  ["potted-plant", "potted-plant", 126, 114, 0],
  ["bench", "bench", 124, 118, 0],
  ["lamp", "lamp-post", 128, 112, 0],
  ["teapot", "teapot", 128, 114, 0],
  ["candle", "candle", 130, 112, 0],
  ["boulder", "boulder", 132, 116, 0],
  ["barrel", "barrel", 96, 116, 0],
  ["wheelbarrow", "wheelbarrow", 100, 116, 90],
  ["bookcase", "bookcase", 108, 116, 0],
  ["bridge", "wooden-bridge", CROSSINGS.bridge.mx, CROSSINGS.bridge.my, 0],
  ["ramp", "ramp", CROSSINGS.ramp.mx, CROSSINGS.ramp.my, 0],
];

/** Plants, by tiles: [id, catalog id, X, Y]. */
const PLANTS: [string, string, number, number][] = [
  ["round-tree", "round-tree", 64, 48],
  ["pine-tree", "pine-tree", 56, 66],
  ["bush", "bush", 54, 56],
  ["daffodils", "daffodils", 56, 56],
];

/** The path types' row: each a 2 x 2 tile path, a tile apart, west to east from (X, Y). */
export const PATH_ROW = { X: 46, Y: 40, size: 2, step: 3 };

/** The showcase: its ground with one of each base item and path type on it. */
export function showcase(name = "Showcase", now?: Date): MapDoc {
  const doc = showcaseGround(name, now);
  for (const [id, type, mx, my, rot] of ITEMS) putItem(doc, { id, type: t(type), mx, my, rot });
  for (const [id, type, X, Y] of PLANTS) putPlant(doc, { id, type: t(type), X, Y });
  for (const [i, { entry }] of paths.entries()) {
    const X0 = PATH_ROW.X + i * PATH_ROW.step;
    for (let Y = PATH_ROW.Y; Y < PATH_ROW.Y + PATH_ROW.size; Y++) {
      for (let X = X0; X < X0 + PATH_ROW.size; X++) setPathAt(doc, X, Y, entry.type);
    }
  }
  const mossy = paths.findIndex((p) => p.entry.type === t("mossy-stone"));
  putPlant(doc, {
    id: "mossy-bush",
    type: t("bush"),
    X: PATH_ROW.X + mossy * PATH_ROW.step,
    Y: PATH_ROW.Y,
  });
  return doc;
}
