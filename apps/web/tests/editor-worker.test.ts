// The editor worker's file and its list of games, without a thread: the file answers requests
// on the scope it runs in, and it can open every map a planner in the registry opens, new or from
// the map file kept on this device, so the screens' list of games (games.ts) and the worker's
// (game-edits.ts) can't drift apart.

import { objectOps, pathOps, type EditorReply, type EditorRequest } from "@glade/edit";
import { writeMapFile } from "@glade/formats";
import { afterEach, describe, expect, it, vi } from "vitest";
import { editableMap, gameEdits } from "../src/app/game-edits";
import { games, type GamePlanner } from "../src/app/games";

/** Every planner the registry opens: each game's first map and its maps by id. */
const planners: GamePlanner[] = games.flatMap((g) => [
  ...(g.planner ? [g.planner] : []),
  ...Object.values(g.maps ?? {}),
]);

describe("the worker's list of games", () => {
  it("has the map type of every planner the registry opens, the very same one", () => {
    expect(planners.length).toBeGreaterThan(2);
    for (const planner of planners) {
      const { game, id } = planner.map;
      const found = editableMap(game, id);
      expect(found, `${game} ${id}`).toBeDefined();
      // A bound map is its map type with a catalog: every rule is the same object.
      expect(found?.map.rules).toBe(planner.map.rules);
      expect(found?.map.layers).toBe(planner.map.layers);
    }
  });

  it("lists no game the registry doesn't", () => {
    const listed = games.map((g) => g.id);
    for (const edits of gameEdits) expect(listed).toContain(edits.profile.id);
  });

  it("reads the map file the page keeps of every planner's map, whole, and no other map's", () => {
    for (const planner of planners) {
      const { game, id } = planner.map;
      const doc = planner.newDoc();
      const read = editableMap(game, id)?.read?.(writeMapFile(doc, planner.map));
      expect(read, `${game} ${id}`).toEqual({ ok: true, value: doc });
    }
    const board = games.find((g) => g.id === "_fixture")?.maps?.board as GamePlanner;
    const boardFile = writeMapFile(board.newDoc(), board.map);
    expect(editableMap("petit-planet", "planet")?.read?.(boardFile)).toMatchObject({
      ok: false,
      error: { code: "GLD-FILE-002" },
    });
  });

  it("has nothing for a game or a map Glade doesn't have", () => {
    expect(editableMap("nope", "planet")).toBeUndefined();
    expect(editableMap("_fixture", "attic")).toBeUndefined();
    expect(editableMap("_fixture", "toString")).toBeUndefined();
  });

  it("gives a map that has things or paths the shared ops for them, and only the island more", () => {
    for (const planner of planners) {
      const ops = editableMap(planner.map.game, planner.map.id)?.ops ?? {};
      const shared = {
        ...(planner.map.objects ? objectOps : {}),
        ...(planner.map.paths ? pathOps : {}),
      };
      const where = `${planner.map.game} ${planner.map.id}`;
      expect(ops, where).toMatchObject(shared);
      const own = Object.keys(ops).filter((name) => !Object.hasOwn(shared, name));
      expect(own, where).toEqual(planner.map.id === "planet" ? ["brushLayer"] : []);
    }
    // The island: place, move, rotate and remove things; paint and erase paths, shape corners;
    // and its own terrain op, the one layer of Brush and Eraser in Cliffs.
    expect(Object.keys(editableMap("petit-planet", "planet")?.ops ?? {})).toEqual([
      "place",
      "move",
      "rotate",
      "remove",
      "setPath",
      "clearPath",
      "setCorner",
      "brushLayer",
    ]);
    // The test game has no terrain, and no such op.
    for (const map of ["board", "sheet"]) {
      expect(editableMap("_fixture", map)?.ops, map).not.toHaveProperty("brushLayer");
    }
  });
});

describe("the worker's file", () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Run the worker's file with a made-up scope; send it requests and read its answers. */
  async function worker() {
    const sent: EditorReply[] = [];
    let hear: (event: { data: unknown }) => void = () => {};
    vi.stubGlobal("self", {
      postMessage: (reply: EditorReply) => sent.push(reply),
      addEventListener: (_type: string, listener: typeof hear) => (hear = listener),
    });
    vi.resetModules();
    await import("../src/workers/editor.worker");
    return { sent, send: (request: EditorRequest) => hear({ data: structuredClone(request) }) };
  }

  it("makes the same new map a planner used to make on the page, for every planner", async () => {
    const { sent, send } = await worker();
    planners.forEach((planner, i) => {
      const { game, id: map, catalog } = planner.map;
      send({
        id: i,
        type: "load",
        source: { kind: "new", game, map, name: planner.name },
        catalog,
      });
      const reply = sent[i];
      const made = reply.result.ok && reply.result.value && "doc" in reply.result.value;
      expect(made, `${game} ${map}`).toBe(true);
      const doc = (reply.result as { value: { doc: { meta: unknown } } }).value.doc;
      expect(doc).toEqual({ ...planner.newDoc(), meta: doc.meta });
    });
  });

  it("raises one layer of the island's land, and the test game refuses the op", async () => {
    const { sent, send } = await worker();
    const brush = {
      op: "brushLayer",
      cells: [
        [40, 40],
        [41, 40],
        [40, 40],
      ],
      level: 1,
      dir: 1,
    };
    const island = { kind: "new", game: "petit-planet", map: "planet", name: "Island" } as const;
    const planet = planners.find((p) => p.map.id === "planet");
    send({ id: 1, type: "load", source: island, catalog: planet?.map.catalog ?? { entries: [] } });
    send({ id: 2, type: "transact", ops: [brush], label: "Brush" });
    expect(sent[1]).toMatchObject({ id: 2, result: { ok: true, value: { status: "committed" } } });
    const changes = (sent[1].result as unknown as { value: { patch: { changes: unknown[] } } })
      .value.patch.changes;
    expect(changes).toEqual([
      {
        kind: "cell",
        layer: "terrain",
        x: 40,
        y: 40,
        before: { h: 1, water: false },
        after: { h: 2, water: false },
      },
      {
        kind: "cell",
        layer: "terrain",
        x: 41,
        y: 40,
        before: { h: 1, water: false },
        after: { h: 2, water: false },
      },
    ]);
    const board = { kind: "new", game: "_fixture", map: "board", name: "Board" } as const;
    send({ id: 3, type: "load", source: board, catalog: { entries: [] } });
    send({ id: 4, type: "transact", ops: [brush], label: "Brush" });
    expect(sent[3]).toMatchObject({
      id: 4,
      result: { ok: false, error: { code: "GLD-CHECK-001", detail: { reason: "no such op" } } },
    });
  });

  it("answers an undo with nothing to undo, and refuses an op nobody has", async () => {
    const { sent, send } = await worker();
    const source = { kind: "new", game: "_fixture", map: "board", name: "Board" } as const;
    send({ id: 1, type: "load", source, catalog: { entries: [] } });
    send({ id: 2, type: "undo" });
    send({ id: 3, type: "transact", ops: [{ op: "paint" }], label: "Paint" });
    expect(sent[1]).toEqual({ id: 2, result: { ok: true, value: null } });
    expect(sent[2]).toMatchObject({
      id: 3,
      result: { ok: false, error: { code: "GLD-CHECK-001", detail: { reason: "no such op" } } },
    });
  });
});
