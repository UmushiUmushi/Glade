// The island's editor worker paints and erases paths, as a real thread in a real browser (the
// `browser` test project): the app's own worker, with the app's games, takes a stroke sent over
// the bridge, and the page's copy of the map follows it, and its undo.

import { gridLayer, type Catalog, type CatalogItem, type Doc } from "@glade/core";
import type { GladeError } from "@glade/errors";
import type { MapSource, Op } from "@glade/edit";
import { describe, expect, it } from "vitest";
import { games } from "../../src/app/games";
import { browserEditor } from "../../src/platform/editor-bridge";

/** The island, as the registry opens it. */
const island = games.find((g) => g.id === "petit-planet")?.planner?.map;
if (!island?.paths) throw new Error("the island has paths");
const { layer } = island.paths;

const ISLAND: MapSource = { kind: "new", game: "petit-planet", map: "planet", name: "Island" };
/** The game's base catalog with a made-up path: the base catalog has none yet. */
const stone: CatalogItem = { type: "test-stone", kind: "path" };
const PATHS: Catalog = {
  entries: [...island.catalog.entries, { ...stone, glyph: "=", color: "#a8a39a" } as CatalogItem],
};

const row = (x0: number, x1: number, y: number): [number, number][] =>
  Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);

/** The paths on the page's copy along a row: "s" a path, "." none. */
const along = (doc: Doc | null, x0: number, x1: number, y: number) =>
  row(x0, x1, y)
    .map(([x]) => (doc ? (gridLayer<string | null>(doc, layer).cells[y][x] ? "s" : ".") : "?"))
    .join("");

describe("the island's editor worker", () => {
  it("takes a paint and an erase over the bridge, and the page's copy shows them", async () => {
    const logged: GladeError[] = [];
    const bridge = browserEditor(window, (error) => logged.push(error));
    expect((await bridge.load(ISLAND, PATHS)).ok).toBe(true);
    const start = bridge.doc();
    expect(along(start, 13, 20, 40)).toBe("........");

    // From the beach onto the land: the beach is left out, and named with rule P1.
    const paint: Op = { op: "setPath", cells: row(13, 20, 40), type: "test-stone" };
    const painted = await bridge.transact([paint], "Brush");
    expect(painted).toMatchObject({ ok: true, value: { status: "committed" } });
    const leftOut = painted.ok ? painted.value.leftOut : [];
    expect(leftOut.flatMap((v) => v.cells.map((c) => `${v.ruleId} ${c.x},${c.y}`))).toEqual([
      "P1 13,40",
      "P1 14,40",
      "P1 15,40",
      "P2 16,40",
    ]);
    expect(along(bridge.doc(), 13, 20, 40)).toBe("....ssss");
    expect(Object.isFrozen(bridge.doc())).toBe(true);

    const erased = await bridge.transact([{ op: "clearPath", cells: row(17, 18, 40) }], "Eraser");
    expect(erased).toMatchObject({ ok: true, value: { status: "committed" } });
    expect(along(bridge.doc(), 13, 20, 40)).toBe("......ss");
    expect(bridge.history().undo.map((s) => s.label)).toEqual(["Brush", "Eraser"]);

    // Each stroke is one undo step, and the copy follows the undo too.
    expect(await bridge.undo()).toMatchObject({ value: { label: "Eraser" } });
    expect(along(bridge.doc(), 13, 20, 40)).toBe("....ssss");
    expect(await bridge.undo()).toMatchObject({ value: { label: "Brush" } });
    expect(bridge.doc()).toEqual(start);
    expect(logged).toEqual([]);
    bridge.close();
  });
});
