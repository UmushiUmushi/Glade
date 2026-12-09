// The showcase: a new island with one of each base item, for tests, stories and pictures (never
// for library code). A stream runs east-west with the bridge over it, a raised bank holds the
// house and a tree, and the ramp climbs the bank; the teapot, the candle and the potted plant
// stand on the table. It has no problems under any rule (tests/catalog.test.ts). Places are in
// tiles; terrain blocks sit on tile corners (block t covers half tiles 2t - 1 and 2t).

import { entityLayer } from "@glade/core";
import {
  ON_SURFACES,
  planet,
  putItem,
  putPlant,
  setTerrain,
  type MapDoc,
  type OnSurface,
  type Rotation,
} from "@glade/petit-planet-profile";
import { TYPE_PREFIX } from "../src";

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
  ["chair", "chair", 122, 115, 270],
  ["bench", "bench", 124, 118, 0],
  ["lamp", "lamp-post", 128, 112, 0],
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

/** On the table's 3 x 3 top, by half cells of its grid: [id, catalog id, x, y]. */
const ON_TABLE: [string, string, number, number][] = [
  ["teapot", "teapot", 2, 2],
  ["candle", "candle", 0, 0],
  ["potted-plant", "potted-plant", 4, 4],
];

/** The showcase: its ground with one of each base item on it. */
export function showcase(name = "Showcase", now?: Date): MapDoc {
  const doc = showcaseGround(name, now);
  for (const [id, type, mx, my, rot] of ITEMS) putItem(doc, { id, type: t(type), mx, my, rot });
  for (const [id, type, X, Y] of PLANTS) putPlant(doc, { id, type: t(type), X, Y });
  const on = entityLayer<OnSurface>(doc, ON_SURFACES).items;
  for (const [id, type, x, y] of ON_TABLE)
    on[id] = { id, type: t(type), on: "table", x, y, rot: 0 };
  return doc;
}
