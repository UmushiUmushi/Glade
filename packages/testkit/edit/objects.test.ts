// The shared object ops on real games: the real-size island (with its made-up catalog) and the test
// game's board and sheet. Grids, footprints and turns come from each map's profile, a strict edit
// that breaks a rule is rejected and leaves the map as it was, and each edit is one undo step. The
// speed test (GLADE_PERF=1) times moving one item on the real-size island.

import { deepEqual, entityLayer, loadMap, type Doc, type Entity } from "@glade/core";
import {
  createEditor,
  freezeDoc,
  objectOps,
  runTransaction,
  type Op,
  type TxMode,
  type TxResult,
} from "@glade/edit";
import { fixture } from "@glade/fixture-profile";
import { maps as fixtureMaps } from "@glade/fixture-profile/samples";
import { describe, expect, it } from "vitest";
import { bound, games, type Shown } from "../src/games";

const pp = games["petit-planet"];
const large = pp.maps.planet.large!;
const island = bound(pp.game.maps.planet, { ...pp.maps.planet, items: large.items });
/** The real-size island: 460 items and 600 plants. Loaded once; every test starts from it. */
const ISLAND = freezeDoc(large.map());

const board = bound(fixture.maps.board, games._fixture.maps.board);
const sheet = bound(fixture.maps.sheet, games._fixture.maps.sheet);
const BOARD = freezeDoc(loadMap(fixtureMaps.demo, fixture));
const SHEET = freezeDoc(loadMap(fixtureMaps.sheet, fixture));

function tx(game: Shown, base: Doc, ops: Op[], mode: TxMode = "strict"): TxResult {
  const result = runTransaction(base, ops, { game, ops: objectOps, mode });
  if (!result.ok) throw new Error(`${result.error.code} ${JSON.stringify(result.error.detail)}`);
  return result.value;
}

const items = (doc: Doc) => entityLayer<Entity>(doc, "items").items;
const plants = (doc: Doc) => entityLayer<Entity>(doc, "plants").items;
const things = (doc: Doc) => entityLayer<Entity>(doc, "things").items;

/** The island's middle, in half tiles. */
const MIDDLE = island.space.grids.minor.size.map((n) => Math.floor(n / 2));

/**
 * A strict place of `type` that commits, at the first spot found going out from the island's
 * middle, whole tiles apart; the result and the spot (in the layer's own grid).
 */
function placed(base: Doc, type: string, grid: "minor" | "major"): TxResult & { at: number[] } {
  const scale = grid === "minor" ? 1 : 2;
  for (let r = 0; r < 40; r++) {
    for (const [dx, dy] of [
      [r, 0],
      [0, r],
      [-r, 0],
      [0, -r],
    ]) {
      const at = [(MIDDLE[0] + 2 * dx) / scale, (MIDDLE[1] + 2 * dy) / scale].map(Math.floor);
      const result = tx(island, base, [{ op: "place", type, x: at[0], y: at[1] }]);
      if (result.status === "committed") return { ...result, at };
    }
  }
  throw new Error(`no spot for ${type}`);
}

describe("the island", () => {
  it("a chair goes on half tiles, turned; a tree on whole tiles, and it doesn't turn", () => {
    const chair = placed(ISLAND, "island-wood-chair", "minor");
    const [mx, my] = chair.at;
    expect(items(chair.doc)["island-wood-chair-1"]).toEqual({
      id: "island-wood-chair-1",
      type: "island-wood-chair",
      mx,
      my,
      rot: 0,
    });
    const tree = placed(chair.doc, "island-oak", "major");
    const [X, Y] = tree.at;
    expect(plants(tree.doc)["island-oak-1"]).toEqual({
      id: "island-oak-1",
      type: "island-oak",
      X,
      Y,
    });
    const turned = tx(island, chair.doc, [
      { op: "place", type: "island-wood-chair", x: mx + 4, y: my, turn: 3 },
    ]);
    expect(items(turned.doc)["island-wood-chair-2"]).toMatchObject({ rot: 270 });
  });

  it("a chair on a chair is rejected, and the island is unchanged", () => {
    const chair = placed(ISLAND, "island-wood-chair", "minor");
    const [x, y] = chair.at;
    const on = tx(island, chair.doc, [{ op: "place", type: "island-wood-chair", x, y }]);
    expect(on.status).toBe("rejected");
    expect(on.doc).toBe(chair.doc);
    expect(on.added.map((v) => v.ruleId)).toEqual(["I3"]);
    // Half on it is on it too, and so is a chair moved onto it.
    const half = tx(island, chair.doc, [{ op: "place", type: "island-wood-chair", x: x + 1, y }]);
    expect(half.status).toBe("rejected");
    const next = tx(island, chair.doc, [
      { op: "place", type: "island-wood-chair", x: x + 2, y, id: "c2" },
    ]);
    expect(next.status).toBe("committed");
    const moved = tx(island, next.doc, [{ op: "move", id: "c2", dx: -1, dy: 0 }]);
    expect(moved).toMatchObject({ status: "rejected", doc: next.doc });
  });

  it("moves an item by half tiles or whole tiles, and a plant by whole tiles only", () => {
    const chair = placed(ISLAND, "island-wood-chair", "minor");
    const tree = placed(chair.doc, "island-oak", "major");
    const [mx, my] = chair.at;
    const [X, Y] = tree.at;
    const r = tx(island, tree.doc, [
      { op: "move", id: "island-wood-chair-1", dx: 1, dy: 0 },
      { op: "move", id: "island-wood-chair-1", dx: 0, dy: -1, grid: "major" },
      { op: "move", id: "island-oak-1", dx: 0, dy: 2, grid: "minor" },
    ]);
    expect(r.status).toBe("committed");
    expect(items(r.doc)["island-wood-chair-1"]).toMatchObject({ mx: mx + 1, my: my - 2 });
    expect(plants(r.doc)["island-oak-1"]).toMatchObject({ X, Y: Y + 1 });
    const half = runTransaction(
      tree.doc,
      [{ op: "move", id: "island-oak-1", dx: 1, dy: 0, grid: "minor" }],
      {
        game: island,
        ops: objectOps,
      },
    );
    expect(!half.ok && half.error.detail).toMatchObject({ reason: "part of a cell" });
  });

  it("turns an item a quarter turn about its middle, with its footprint from the catalog", () => {
    // A park bench is 4 x 2 half tiles at rotation 0: turned, 2 x 4, so its corner moves.
    const bench = placed(ISLAND, "island-park-bench", "minor");
    const [mx, my] = bench.at;
    const id = "island-park-bench-1";
    const once = tx(island, bench.doc, [{ op: "rotate", id }], "lenient");
    expect(items(once.doc)[id]).toMatchObject({ mx: mx + 1, my: my - 1, rot: 90 });
    expect(island.locate(island, once.doc, "items", items(once.doc)[id])).toEqual([
      { grid: "minor", x: mx + 1, y: my - 1, w: 2, h: 4 },
    ]);
    const round = tx(
      island,
      bench.doc,
      [1, 2, 3, 4].map(() => ({ op: "rotate", id })),
      "lenient",
    );
    expect(round.status).toBe("unchanged");
    // Plants don't turn.
    const tree = placed(ISLAND, "island-oak", "major");
    expect(tx(island, tree.doc, [{ op: "rotate", id: "island-oak-1" }]).status).toBe("unchanged");
  });

  it("removes an item and a plant", () => {
    const [item, plant] = [Object.keys(items(ISLAND))[0], Object.keys(plants(ISLAND))[0]];
    const r = tx(island, ISLAND, [
      { op: "remove", id: item },
      { op: "remove", id: plant },
    ]);
    expect(r.status).toBe("committed");
    expect([items(r.doc)[item], plants(r.doc)[plant]]).toEqual([undefined, undefined]);
  });

  it("each of the four is one undo step, and undoing them gives back the island", () => {
    const editor = createEditor({ game: island, ops: objectOps, doc: ISLAND });
    const chair = placed(ISLAND, "island-wood-chair", "minor");
    const [x, y] = chair.at;
    const steps: Op[] = [
      { op: "place", type: "island-wood-chair", x, y, id: "c" },
      { op: "move", id: "c", dx: 1, dy: 0 },
      { op: "rotate", id: "c" },
      { op: "remove", id: "c" },
    ];
    for (const op of steps) {
      const r = editor.transact([op], op.op);
      expect(r.ok && r.value.status, op.op).toBe("committed");
    }
    expect(editor.history().labels().undo).toEqual(["place", "move", "rotate", "remove"]);
    expect(steps.map(() => editor.undo()?.label)).toEqual(["remove", "rotate", "move", "place"]);
    expect(deepEqual(editor.doc(), ISLAND)).toBe(true);
  });

  // A speed budget, so opt-in: shared CI machines are too slow to judge it. GLADE_PERF=1 runs it
  // and prints the numbers. The goal is a transaction under 10 ms (docs/edit/README.md).
  it.runIf(process.env.GLADE_PERF === "1")(
    "moving one item on the real-size island takes under 10 ms",
    () => {
      const editor = createEditor({ game: island, ops: objectOps, doc: ISLAND });
      // An item of the island that can take a step right and back.
      const id = Object.keys(items(ISLAND)).find(
        (i) => tx(island, ISLAND, [{ op: "move", id: i, dx: 1, dy: 0 }]).status === "committed",
      );
      if (!id) throw new Error("no item of the island can move");
      const times: number[] = [];
      for (let run = 0; run < 60; run++) {
        const t0 = performance.now();
        const r = editor.transact([{ op: "move", id, dx: run % 2 ? -1 : 1, dy: 0 }], "move");
        times.push(performance.now() - t0);
        expect(r.ok && r.value.status).toBe("committed");
      }
      // The first runs warm the code up. The fastest of the rest is judged, so other test files
      // running at the same time don't decide it; the middle is the number to quote.
      const warm = times.slice(10).sort((a, b) => a - b);
      const median = warm[Math.floor(warm.length / 2)];
      console.log(
        `moving one item (${id}) on the real-size island: median ${median.toFixed(2)} ms, ` +
          `fastest ${warm[0].toFixed(2)} ms, slowest ${warm[warm.length - 1].toFixed(2)} ms ` +
          `(${warm.length} moves)`,
      );
      expect(warm[0]).toBeLessThan(10);
    },
  );
});

describe("the test game", () => {
  it("the board: a thing goes on a cell facing north, turns, moves and comes off", () => {
    const p = tx(board, BOARD, [{ op: "place", type: "lamp", x: 0, y: 2 }]);
    expect(things(p.doc)["lamp-1"]).toEqual({
      id: "lamp-1",
      type: "lamp",
      x: 0,
      y: 2,
      facing: "n",
    });
    const turned = tx(board, p.doc, [{ op: "rotate", id: "lamp-1" }]);
    expect(things(turned.doc)["lamp-1"]).toMatchObject({ x: 0, y: 2, facing: "e" });
    // A thing saved without a way it faces faces north: one turn back faces west.
    const back = tx(board, BOARD, [{ op: "rotate", id: "t1", turns: -1 }]);
    expect(things(back.doc).t1).toEqual({ id: "t1", type: "lamp", x: 1, y: 1, facing: "w" });
    const moved = tx(board, turned.doc, [{ op: "move", id: "lamp-1", dx: 1, dy: 0 }]);
    expect(things(moved.doc)["lamp-1"]).toMatchObject({ x: 1, y: 2, facing: "e" });
    const gone = tx(board, moved.doc, [{ op: "remove", id: "lamp-1" }]);
    expect(Object.keys(things(gone.doc))).toEqual(["t1", "t2"]);
  });

  it("the board: a thing on a thing is rejected, and the board is unchanged", () => {
    for (const op of [
      { op: "place", type: "bench", x: 1, y: 1 },
      { op: "move", id: "t2", dx: -1, dy: 1 },
    ]) {
      const r = tx(board, BOARD, [op]);
      expect(r.status, op.op).toBe("rejected");
      expect(r.doc).toBe(BOARD);
      expect(r.added.map((v) => v.ruleId)).toEqual(["F1"]);
    }
  });

  it("the sheet: things don't turn", () => {
    const p = tx(sheet, SHEET, [{ op: "place", type: "lamp", x: 1, y: 0, turn: 1 }]);
    expect(things(p.doc)["lamp-1"]).toEqual({ id: "lamp-1", type: "lamp", x: 1, y: 0 });
    expect(tx(sheet, SHEET, [{ op: "rotate", id: "t1" }]).status).toBe("unchanged");
  });

  it("a cell off the map is refused, on either map", () => {
    for (const [game, base, x] of [
      [board, BOARD, 3],
      [sheet, SHEET, 4],
    ] as const) {
      const r = runTransaction(base, [{ op: "place", type: "lamp", x, y: 0 }], {
        game,
        ops: objectOps,
      });
      expect(!r.ok && r.error.detail).toMatchObject({ reason: "off the grid" });
    }
  });
});
