// Saving on this device in a real browser (the `browser` test project): the app's own editor worker
// as a real thread, and the browser's own IndexedDB. A chair placed and a path painted on Petit
// Planet's island, and a thing placed on the test game's board, are each kept within 2 seconds;
// then a reload (every part made again, with nothing carried over but what the browser stored)
// opens each map whole, as it was, each game's apart from the other's, with no undo history.

import { gridLayer, type Catalog, type Doc } from "@glade/core";
import type { Op } from "@glade/edit";
import type { GladeError } from "@glade/errors";
import { writeMapFile } from "@glade/formats";
import { describe, expect, it } from "vitest";
import { games, type GamePlanner } from "../src/app/games";
import { browserEditor, type EditorBridge } from "../src/platform/editor-bridge";
import { browserMaps, type MapStore } from "../src/platform/map-store";
import { createAutosave, openKeptMap, type Autosave } from "../src/platform/saving";

const planners = {
  island: games.find((g) => g.id === "petit-planet")?.planner as GamePlanner,
  board: games.find((g) => g.id === "_fixture")?.maps?.board as GamePlanner,
};

/** The island's first path type, from its catalog; and the land the test paints it on. */
const stone = planners.island.map.catalog.entries.find((e) => e.kind === "path")?.type;
const PATH_CELLS: [number, number][] = [17, 18, 19, 20].map((x) => [x, 40]);

/**
 * The changes on each map, each its own undo step: on the island a chair on the grass and a path
 * painted on the land, on the board a made-up thing.
 */
const EDITS: Record<keyof typeof planners, Op[][]> = {
  island: [
    [{ op: "place", type: "glade:chair", x: 80, y: 80 }],
    [{ op: "setPath", cells: PATH_CELLS, type: stone ?? "" }],
  ],
  board: [[{ op: "place", type: "box", x: 1, y: 1 }]],
};

/** The island's path types along the painted cells, on a copy of the map. */
const pathsOn = (doc: Doc | null) => {
  const layer = planners.island.map.paths?.layer ?? "";
  return doc ? PATH_CELLS.map(([x, y]) => gridLayer<string | null>(doc, layer).cells[y][x]) : [];
};

/** The test game ships no items: the board's made-up thing is in its catalog here. */
const catalogOf = (planner: GamePlanner): Catalog =>
  planner === planners.board ? { entries: [{ type: "box", kind: "thing" }] } : planner.map.catalog;

const timers = {
  set: (run: () => void, ms: number) => setTimeout(run, ms),
  clear: (handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  now: () => performance.now(),
};

/** One visit to a map's planner, as the page makes it: a bridge, the kept map, the autosave. */
async function visit(planner: GamePlanner, maps: MapStore, logged: GladeError[]) {
  const bridge: EditorBridge = browserEditor(window, (e) => logged.push(e));
  const { map, name } = planner;
  const key = { game: map.game, map: map.id };
  const opened = await openKeptMap(bridge, maps, { key, name, catalog: catalogOf(planner) }, (e) =>
    logged.push(e),
  );
  expect(opened?.loaded.ok, `${key.game} opens`).toBe(true);
  expect(opened?.unread).toBeNull();
  const autosave: Autosave = createAutosave({
    copy: bridge,
    file: (doc) => writeMapFile(doc, map),
    store: maps,
    key,
    timers,
  });
  autosave.begin();
  return { bridge, autosave };
}

/** Waits until the autosave reads `state`, and says how long that took. */
async function until(autosave: Autosave, state: string, within = 2000): Promise<number> {
  const started = performance.now();
  while (autosave.saving().state !== state) {
    if (performance.now() - started > within) throw new Error(`not ${state} after ${within} ms`);
    await new Promise((r) => setTimeout(r, 20));
  }
  return performance.now() - started;
}

describe("saving on this device", () => {
  it("keeps each game's map, and a reload opens each whole, apart, with no undo", async () => {
    const database = `glade-maps-test-${Date.now()}`;
    const logged: GladeError[] = [];
    const before: Record<string, Doc> = {};

    const maps = browserMaps(indexedDB, database);
    for (const [which, planner] of Object.entries(planners)) {
      const { bridge, autosave } = await visit(planner, maps, logged);
      const fresh = bridge.doc();
      for (const ops of EDITS[which as keyof typeof planners]) {
        const edited = await bridge.transact(ops, "Edit");
        expect(edited, which).toMatchObject({ ok: true, value: { status: "committed" } });
        expect(autosave.saving().state).toBe("saving");
        // Kept within 2 seconds of the change.
        expect(await until(autosave, "saved")).toBeLessThan(2000);
      }
      before[which] = bridge.doc() as Doc;
      expect(before[which]).not.toEqual(fresh);
      autosave.end();
      bridge.close();
    }

    // The reload: a new store over the same browser storage, new workers.
    const again = browserMaps(indexedDB, database);
    for (const [which, planner] of Object.entries(planners)) {
      const { bridge, autosave } = await visit(planner, again, logged);
      expect(bridge.doc(), which).toEqual(before[which]);
      if (planner === planners.island)
        expect(pathsOn(bridge.doc())).toEqual(PATH_CELLS.map(() => stone));
      expect(bridge.history()).toEqual({ undo: [], redo: [] });
      expect(await bridge.undo()).toEqual({ ok: true, value: null });
      expect(autosave.saving().state).toBe("saved");
      autosave.end();
      bridge.close();
    }
    expect(logged).toEqual([]);
  });
});
