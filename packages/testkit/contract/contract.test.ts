// Contract tests: the definition of "a game works". They run against every game plus the fixture
// game, and use nothing but the game contract, so a new game passes them before it gets
// game-specific tests. Every new shared feature adds a test here.

import {
  catalogProblems,
  decodeDoc,
  deepEqual,
  deserializeMap,
  encodeDoc,
  gridDef,
  gridLayer,
  matchingPattern,
  serializeMap,
  validate,
  type Doc,
  type Entity,
  type EntityLayer,
} from "@glade/core";
import {
  createDraft,
  createEditor,
  diffDocs,
  freezeDoc,
  objectLayerFor,
  objectOps,
  pathOps,
  type Op,
  type TxMode,
} from "@glade/edit";
import { readMapFile, writeMapFile } from "@glade/formats";
import { ruleTextGaps } from "@glade/planner";
import { contrastProblems } from "@glade/ui";
import {
  areaSides,
  areasIn,
  drapeLines,
  drapeOptions,
  gridLines,
  linesOf,
  resolveLook,
  styleProblems,
  type InstancesSpec,
  type MeshSpec,
} from "@glade/render";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { allMaps, bound, games, type Shown } from "../src/games";

/** Every map of every game (testkit/src/games.ts), bound to its sample items, with its demo. */
const MAPS = allMaps().map(({ game, map, samples }) => {
  const shown = bound(map, samples ?? { items: [], demo: () => map.newDoc("demo") });
  return { game, map: shown, samples, demo: () => samples.demo(shown) };
});

const NOW = new Date("2026-09-29T00:00:00.000Z");

/**
 * Any of the shared object ops on a map's demo, with input that may or may not fit: a sample type
 * at any cell of the largest object grid, and moves, turns and removals of things the demo holds
 * (and of one it doesn't).
 */
function objectOpsOn(map: Shown, doc: Doc): fc.Arbitrary<Op> {
  const layers = Object.keys(map.objects ?? {});
  const ids = layers.flatMap((l) => Object.keys((doc.layers[l] as EntityLayer).items));
  const types = map.catalog.entries.map((e) => e.type).filter((t) => objectLayerFor(map, t));
  const size = Math.max(
    ...layers.map((l) => Math.max(...gridDef(map.space, map.objects![l].grid).size)),
  );
  const cell = fc.integer({ min: -1, max: size });
  const step = fc.integer({ min: -3, max: 3 });
  const id = fc.constantFrom(...ids, "not-on-the-map");
  return fc.oneof(
    fc.record({
      op: fc.constant("place"),
      type: fc.constantFrom(...types),
      x: cell,
      y: cell,
      turn: step,
    }),
    fc.record({ op: fc.constant("move"), id, dx: step, dy: step }),
    fc.record({ op: fc.constant("rotate"), id, turns: step }),
    fc.record({ op: fc.constant("remove"), id }),
  );
}

/**
 * A shared path op on a map's demo: one sample path type painted, or paths erased, on a list of
 * cells anywhere on the path layer's grid (a stroke from 1 to 8 cells, some off it).
 */
function pathOpsOn(map: Shown): fc.Arbitrary<Op> {
  const spec = map.paths!;
  const grid = (map.layers[spec.layer] as { grid: string }).grid;
  const [w, h] = gridDef(map.space, grid).size;
  const types = map.catalog.entries
    .map((e) => e.type)
    .filter((t) => matchingPattern(map, t, spec.takes));
  const cells = fc.array(
    fc.tuple(fc.integer({ min: 0, max: w - 1 }), fc.integer({ min: 0, max: h - 1 })),
    {
      minLength: 1,
      maxLength: 8,
    },
  );
  return fc.oneof(
    fc.record({ op: fc.constant("setPath"), cells, type: fc.constantFrom(...types) }),
    fc.record({ op: fc.constant("clearPath"), cells }),
  );
}

describe("game looks", () => {
  for (const { game, ui } of Object.values(games)) {
    if (!ui) continue;
    it(`${game.id}: its theme's text passes contrast in light and dark`, () => {
      expect(contrastProblems(ui.theme)).toEqual([]);
    });

    it(`${game.id}: its icon ids are kebab-case`, () => {
      for (const id of Object.keys(ui.icons)) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
    });
  }
});

describe("rule text", () => {
  for (const { game, ruleText } of Object.values(games)) {
    it(`${game.id}: the map its planner opens first has its rules in plain words`, () => {
      expect(ruleText[game.defaultMap], game.defaultMap).toBeDefined();
    });

    for (const [id, text] of Object.entries(ruleText)) {
      it(`${game.id}/${id}: every rule has its title, explanation and fix tip`, () => {
        expect(Object.hasOwn(game.maps, id), id).toBe(true);
        expect(ruleTextGaps(game.maps[id].rulebook(), text)).toEqual([]);
      });
    }
  }
});

describe("games", () => {
  it("have unique ids, and each map knows its game", () => {
    const ids = Object.values(games).map((g) => g.game.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { game } of Object.values(games)) {
      expect(game.maps[game.defaultMap], `${game.id} default map`).toBeDefined();
      for (const [id, map] of Object.entries(game.maps)) {
        expect([map.game, map.id], `${game.id}/${id}`).toEqual([game.id, id]);
        expect(map.kinds, `${game.id}/${id}`).toBe(game.kinds);
      }
    }
  });

  it("ship no catalog, only kinds", () => {
    for (const { game } of Object.values(games)) {
      expect(game.kinds.length, game.id).toBeGreaterThan(0);
      for (const map of Object.values(game.maps)) expect(map, map.id).not.toHaveProperty("catalog");
    }
  });

  it("each game's base catalog passes the catalog checks on every map of the game", () => {
    const shipped = Object.values(games).filter((g) => g.catalog);
    expect(shipped.map((g) => g.game.id)).toContain("petit-planet");
    for (const { game, catalog } of shipped) {
      expect(catalog?.entries.length, game.id).toBeGreaterThan(0);
      for (const map of Object.values(game.maps)) {
        expect(catalogProblems(map, catalog ?? { entries: [] }), `${game.id}/${map.id}`).toEqual(
          [],
        );
      }
    }
  });

  it("every map has samples, and its sample items are a valid catalog", () => {
    for (const { game, map, samples } of MAPS) {
      expect(samples, `${game.id}/${map.id}`).toBeDefined();
      const entries = [...samples.items, ...(samples.showroom?.items ?? [])];
      expect(catalogProblems(map, { entries }), `${game.id}/${map.id}`).toEqual([]);
    }
  });
});

for (const { game, map, demo, samples } of MAPS) {
  describe(`contract: ${game.id}/${map.id}`, () => {
    it("space: bounds, grids, and the grids the contract names", () => {
      expect(map.space.bounds.w).toBeGreaterThan(0);
      for (const g of Object.values(map.space.grids)) {
        expect(g.size.every((n) => Number.isInteger(n) && n > 0)).toBe(true);
      }
      const named = [
        map.selectionGrid,
        map.validation.grid,
        map.ui.grids().fine,
        ...map.ui.grids().snap.map((s) => s.grid),
        ...Object.values(map.layers).flatMap((l) => (l.kind === "grid" ? [l.grid] : [])),
      ];
      for (const n of named) expect(map.space.grids[n], n).toBeDefined();
    });

    it("a new doc names its game and map, and round-trips through the file format", () => {
      const doc = map.newDoc("contract", {}, NOW);
      expect([doc.game, doc.map]).toEqual([game.id, map.id]);
      expect(Object.keys(doc.layers)).toEqual(Object.keys(map.layers));
      expect(deepEqual(deserializeMap(serializeMap(doc, map), game), doc)).toBe(true);
      expect(deepEqual(decodeDoc(map.layers, map.space, encodeDoc(map.layers, doc)), doc)).toBe(
        true,
      );
    });

    it("its new doc and demo map round-trip through a Glade map file", () => {
      for (const doc of [map.newDoc("contract", {}, NOW), demo()]) {
        const read = readMapFile(writeMapFile(doc, map), game);
        expect(read.ok && deepEqual(read.value.doc, doc)).toBe(true);
      }
    });

    it("a recording draft of its demo map gives the same patch as a full diff", () => {
      const base = freezeDoc(demo());
      const draft = createDraft(base);
      for (const layer of Object.values(draft.doc.layers)) {
        if (layer.kind === "grid") {
          const cells = layer.cells;
          const last = cells[cells.length - 1];
          if (cells[0]?.length && last?.length) cells[0][0] = last[last.length - 1];
        } else {
          const [first] = Object.values(layer.items);
          if (first) layer.items[first.id] = { ...first };
          layer.items["contract-added"] = { id: "contract-added", type: "contract" };
        }
      }
      const { patch, doc } = draft.finish();
      expect(patch).toEqual(diffDocs(base, doc));
      expect(Object.isFrozen(doc)).toBe(true);
    });

    it.runIf(map.objects)(
      "its object layers: entity layers on its grids, taking known kinds",
      () => {
        for (const [layer, spec] of Object.entries(map.objects ?? {})) {
          expect(map.layers[layer]?.kind, layer).toBe("entities");
          expect(map.space.grids[spec.grid], `${layer}: grid ${spec.grid}`).toBeDefined();
          expect(spec.takes.length, layer).toBeGreaterThan(0);
          for (const p of spec.takes) {
            if (p.kind)
              expect(
                map.kinds.map((k) => k.kind),
                layer,
              ).toContain(p.kind);
          }
          const steps = spec.turn?.steps ?? [0, 1];
          expect(new Set(steps).size, `${layer}: different turns`).toBe(steps.length);
          expect(steps.length, `${layer}: turns`).toBeGreaterThan(1);
        }
        // Its sample items have a layer each, so its demo shows every layer working.
        expect(map.catalog.entries.some((e) => objectLayerFor(map, e.type))).toBe(true);
      },
    );

    it.runIf(map.objects)(
      "place, move, rotate or remove, then undo, gives back its demo map (property)",
      () => {
        const base = freezeDoc(demo());
        let changed = 0;
        fc.assert(
          fc.property(
            objectOpsOn(map, base),
            fc.constantFrom<TxMode>("strict", "lenient"),
            (op, mode) => {
              const editor = createEditor({ game: map, ops: objectOps, doc: base });
              const result = editor.transact([op], op.op, mode);
              if (result.ok && result.value.status === "committed") {
                changed++;
                expect(deepEqual(editor.doc(), base)).toBe(false);
                editor.undo();
              }
              expect(deepEqual(editor.doc(), base)).toBe(true);
            },
          ),
          { numRuns: 60 },
        );
        // Not a test of refusals only: many of the edits changed the map before the undo.
        expect(changed).toBeGreaterThan(5);
      },
    );

    it.runIf(map.objects && map.onTop)(
      "what stands on a thing goes with it: removed with it, one step, back with an undo",
      () => {
        // Every layer of things on top is an entity layer of the map.
        for (const layer of Object.keys(map.onTop ?? {})) {
          expect(map.layers[layer]?.kind, layer).toBe("entities");
        }
        // On its real-size sample (else its demo), every placed thing with something on it.
        const large = samples?.large;
        const game = large ? bound(map, { ...samples, items: large.items }) : map;
        const base = freezeDoc(large ? large.map() : demo());
        const on = Object.entries(game.onTop ?? {}).flatMap(([layer, { field }]) =>
          base.layers[layer]
            ? Object.values((base.layers[layer] as EntityLayer).items).map((t) => ({
                layer,
                id: t.id,
                host: String(t[field]),
              }))
            : [],
        );
        const hosts = new Set(on.map((t) => t.host));
        // Its sample shows something standing on something.
        expect(hosts.size).toBeGreaterThan(0);
        for (const host of hosts) {
          const editor = createEditor({ game, ops: objectOps, doc: base });
          const result = editor.transact([{ op: "remove", id: host }], "remove");
          expect(result.ok && result.value.status, host).toBe("committed");
          for (const t of on) {
            const left = (editor.doc().layers[t.layer] as EntityLayer | undefined)?.items[t.id];
            expect(left === undefined, `${t.id} on ${t.host}`).toBe(t.host === host);
          }
          editor.undo();
          expect(deepEqual(editor.doc(), base)).toBe(true);
        }
      },
    );

    it.runIf(map.paths)(
      "its paths: a grid layer, taking a known kind; its corners a grid layer",
      () => {
        const spec = map.paths!;
        expect(map.layers[spec.layer]?.kind).toBe("grid");
        expect(spec.takes.length).toBeGreaterThan(0);
        for (const p of spec.takes)
          if (p.kind) expect(map.kinds.map((k) => k.kind)).toContain(p.kind);
        if (spec.corners) expect(map.layers[spec.corners.layer]?.kind).toBe("grid");
        // Its sample items have a path, so its demo shows the paths working.
        expect(map.catalog.entries.some((e) => matchingPattern(map, e.type, spec.takes))).toBe(
          true,
        );
      },
    );

    it.runIf(map.paths)(
      "paint or erase is never refused, adds no problem, and undo gives back its demo map (property)",
      () => {
        const base = freezeDoc(demo());
        let changed = 0;
        fc.assert(
          fc.property(pathOpsOn(map), (op) => {
            const editor = createEditor({ game: map, ops: pathOps, doc: base });
            const result = editor.transact([op], op.op);
            if (!result.ok) throw new Error(result.error.code);
            // What a rule refuses is left out, so a strict stroke is never rejected.
            expect(result.value.status).not.toBe("rejected");
            expect(result.value.added).toEqual([]);
            if (result.value.status === "committed") {
              changed++;
              editor.undo();
            }
            expect(deepEqual(editor.doc(), base)).toBe(true);
          }),
          { numRuns: 40 },
        );
        expect(changed).toBeGreaterThan(5);
      },
    );

    it.runIf(map.paths?.corners)(
      "a corner edit on its demo's paths leaves no shape its rules refuse, and undo gives the map back (property)",
      () => {
        const spec = map.paths!;
        const corners = spec.corners!;
        expect(corners.shapes.length).toBeGreaterThan(0);
        // The demo's path cells, so the edits meet paths and some are kept.
        const base = freezeDoc(demo());
        const tiles = gridLayer<unknown>(base, spec.layer).cells.flatMap((row, y) =>
          row.flatMap((t, x) => (t === null || t === undefined ? [] : [[x, y] as const])),
        );
        expect(tiles.length).toBeGreaterThan(0);
        const edit: fc.Arbitrary<Op> = fc.record({
          op: fc.constant("setCorner"),
          cell: fc.constantFrom(...tiles),
          corner: fc.constantFrom("nw", "ne", "sw", "se"),
          shape: fc.constantFrom(null, ...corners.shapes),
        });
        let kept = 0;
        fc.assert(
          fc.property(fc.array(edit, { minLength: 1, maxLength: 4 }), (list) => {
            const editor = createEditor({ game: map, ops: pathOps, doc: base });
            for (const op of list) {
              const before = editor.doc();
              const result = editor.transact([op], "Cut");
              if (!result.ok) throw new Error(result.error.code);
              const { status, added } = result.value;
              if (status === "committed") kept++;
              else expect(editor.doc()).toBe(before);
              if (status === "rejected") expect(added.length).toBeGreaterThan(0);
              else expect(added).toEqual([]);
              const doc = editor.doc();
              gridLayer<unknown>(doc, corners.layer).cells.forEach((row, y) =>
                row.forEach((shape, x) => {
                  if (shape !== null && shape !== undefined)
                    expect(corners.allowed(map, doc, x, y), `${x},${y}`).toBe(true);
                }),
              );
            }
            while (editor.undo());
            expect(deepEqual(editor.doc(), base)).toBe(true);
          }),
          { numRuns: 30 },
        );
        expect(kept).toBeGreaterThan(0);
      },
    );

    it("files saved under a former game id, or before maps had ids, load as this map", () => {
      const text = serializeMap(map.newDoc("old", {}, NOW), map);
      for (const old of game.formerIds ?? []) {
        const renamed = text.replace(`"game": "${game.id}"`, `"game": "${old}"`);
        expect(renamed).toContain(old);
        expect(deserializeMap(renamed, game).game).toBe(game.id);
      }
      if (map.id === game.defaultMap) {
        const v2 = text
          .replace('"version": 3', '"version": 2')
          .replace(`  "map": "${map.id}",\n`, "");
        expect(v2).not.toContain('"map"');
        expect(deserializeMap(v2, game).map).toBe(map.id);
      }
    });

    it("its real-size sample, when it has one, has no problems", () => {
      if (!samples?.large) return;
      const large = samples.large;
      expect(validate(large.map(), bound(map, { ...samples, items: large.items }))).toEqual([]);
    });

    it("rules run on an empty doc and on the demo map, both valid", () => {
      expect(validate(map.newDoc("empty", {}, NOW), map)).toEqual([]);
      expect(validate(demo(), map)).toEqual([]);
      expect(map.rulebook().length).toBeGreaterThanOrEqual(map.rules.length);
    });

    it("locates what every layer holds, in the map's grids", () => {
      const doc = demo();
      for (const [layer, spec] of Object.entries(map.layers)) {
        const at: ([number, number] | Entity)[] =
          spec.kind === "grid"
            ? [[0, 0]]
            : Object.values((doc.layers[layer] as { items: Record<string, Entity> }).items);
        for (const a of at) {
          const rects = map.locate(map, doc, layer, a);
          expect(rects.length, `${layer} ${JSON.stringify(a)}`).toBeGreaterThan(0);
          for (const r of rects) expect(map.space.grids[r.grid], r.grid).toBeDefined();
          validate(doc, map, { region: rects[0] });
        }
      }
    });

    it("rect input resolves to the map's grids", () => {
      const r = map.rect({ grid: map.selectionGrid, x: 0, y: 0 });
      expect(map.space.grids[r.grid]).toBeDefined();
      expect(r).toMatchObject({ w: 1, h: 1 });
    });

    it("can be seen in at least one view", () => {
      expect(Object.values(map.views).filter(Boolean).length).toBeGreaterThan(0);
    });

    it.runIf(map.views.scene)("3D: every chunk builds, with materials for every spec", () => {
      const scene = map.views.scene!;
      const doc = demo();
      const look = resolveLook(map.style.defaults);
      const mats = scene.materials(look, { flat: false, layers: {} });
      const chunks = scene.chunks(doc, map);
      expect(chunks.length).toBeGreaterThan(0);
      let meshes = 0;
      for (const id of chunks) {
        for (const spec of scene.buildChunk(doc, map, look, id) as (MeshSpec | InstancesSpec)[]) {
          expect(mats[spec.material], `${id}: material ${spec.material}`).toBeDefined();
          if (spec.kind === "mesh") {
            const a = spec.arrays;
            expect(a.position.length).toBe(3 * a.vertexCount);
            expect(a.normal.length).toBe(3 * a.vertexCount);
            let top = -1;
            for (const i of a.index) top = Math.max(top, i);
            expect(top).toBeLessThan(a.vertexCount);
            if (a.vertexCount) meshes++;
          } else {
            expect(spec.matrices.length).toBe(16 * spec.colors.length);
            // A unit primitive or the map's own geometry, well formed.
            expect(!!spec.primitive !== !!spec.geometry, `${id}: primitive or geometry`).toBe(true);
            if (spec.geometry) {
              const a = spec.geometry.arrays;
              expect(spec.geometry.key).not.toBe("");
              expect(a.position.length).toBe(3 * a.vertexCount);
              for (const i of a.index) expect(i).toBeLessThan(a.vertexCount);
            }
          }
        }
      }
      expect(meshes).toBeGreaterThan(0);
      const b = scene.bounds(doc, map, look);
      expect(b.x1).toBeGreaterThan(b.x0);
      const g = scene.ground(doc, map, look);
      expect(Number.isFinite(g(map.space.bounds.x + 0.5, map.space.bounds.y + 0.5))).toBe(true);
      expect(scene.chunksTouched(doc, doc, map)).toBeInstanceOf(Array);
    });

    it.runIf(map.views.plan)("plan: draws the map from above", () => {
      const calls: string[] = [];
      const ctx = new Proxy({} as Record<string, unknown>, {
        get: (t, k) => (k in t ? t[k as string] : (..._: unknown[]) => void calls.push(String(k))),
        set: (t, k, v) => ((t[k as string] = v), true),
      }) as unknown as CanvasRenderingContext2D;
      const g = globalThis as Record<string, unknown>;
      // A plan view may paint offscreen first: just enough of a canvas for that.
      g.document ??= { createElement: () => ({ getContext: () => ctx }) };
      g.ImageData ??= class {
        data: Uint8ClampedArray;
        constructor(w: number, h: number) {
          this.data = new Uint8ClampedArray(w * h * 4);
        }
      };
      try {
        map.views.plan!.draw(ctx, demo(), map, {}, map.space.bounds, 8);
      } finally {
        delete g.document;
        delete g.ImageData;
      }
      expect(calls.length).toBeGreaterThan(0);
    });

    it("UI: layers, grids, hover, and click selection", () => {
      const doc = demo();
      expect(map.ui.layerNames().length).toBeGreaterThan(0);
      expect(map.ui.grids().snap.length).toBeGreaterThan(0);
      const p = { x: map.space.bounds.x + 0.5, y: map.space.bounds.y + 0.5 };
      expect(map.ui.hover(doc, map, p).length).toBeGreaterThan(0);
      expect(map.ui.hover(doc, map, { x: -100, y: -100 })).toBe("off map");
      if (map.ui.clickSelect) {
        const sel = map.ui.clickSelect(doc, map, p);
        expect(sel === null || Array.isArray(sel.rects ?? [])).toBe(true);
      }
    });

    it("grid and area lines: each snap grid's and the areas' lie inside the map", () => {
      const { snap, fine, areas } = map.ui.grids();
      const b = map.space.bounds;
      const inside = (v: number, lo: number, len: number) => v >= lo - 1e-9 && v <= lo + len + 1e-9;
      for (const grid of [fine, ...snap.map((s) => s.grid), ...(areas ? [areas] : [])]) {
        expect(map.space.grids[grid], grid).toBeDefined();
      }
      for (const { grid } of snap) {
        const lines = gridLines(map.space, grid, b);
        expect(lines.xs.length * lines.ys.length, grid).toBeGreaterThan(0);
        for (const x of lines.xs) expect(inside(x, b.x, b.w), `${grid} x ${x}`).toBe(true);
        for (const y of lines.ys) expect(inside(y, b.y, b.h), `${grid} y ${y}`).toBe(true);
      }
      if (areas) {
        const all = areasIn(map.space, areas, b);
        expect(all.length).toBeGreaterThan(0);
        for (const a of all) {
          expect(inside(a.box.x, b.x, b.w) && inside(a.box.x + a.box.w, b.x, b.w)).toBe(true);
          expect(inside(a.box.y, b.y, b.h) && inside(a.box.y + a.box.h, b.y, b.h)).toBe(true);
        }
      }
    });

    it.runIf(map.views.scene)("grid and area lines in 3D lie on the ground, never under it", () => {
      const scene = map.views.scene!;
      const doc = demo();
      const ground = scene.ground(doc, map, resolveLook(map.style.defaults));
      const { snap, fine, areas } = map.ui.grids();
      const o = drapeOptions(map.space, fine, scene.scale);
      const lines = [
        ...snap.map((s) => linesOf(gridLines(map.space, s.grid, map.space.bounds))),
        ...(areas ? [areaSides(areasIn(map.space, areas, map.space.bounds))] : []),
      ];
      for (const set of lines) {
        const points = drapeLines(set, ground, o);
        expect(points.length).toBeGreaterThan(0);
        for (let i = 0; i < points.length; i += 3) {
          const [x, y, z] = [points[i], points[i + 1], points[i + 2]];
          expect(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)).toBe(true);
          // Not under the ground where it lies (a climb stands on the step's low side).
          const under = ground(x / scene.scale, z / scene.scale);
          if (y < under - 1e-6) expect({ x, y, z, under }).toBeNull();
        }
      }
    });

    it("the style defaults validate and resolve", () => {
      expect(styleProblems(map.style.defaults, map.style)).toEqual([]);
      expect(resolveLook(map.style.defaults).preset.length).toBeGreaterThan(0);
    });
  });
}
