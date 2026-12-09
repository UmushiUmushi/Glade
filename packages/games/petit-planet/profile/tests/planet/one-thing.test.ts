// One thing that is not on the map (the copy placing carries), drawn as the map draws it: in 3D
// the same instances the objects chunk builds for it, standing on the ground there; in 2D the
// same drawing, with no shadow.

import { resolveLook, type InstancesSpec, type MeshSpec } from "@glade/render";
import { describe, expect, it } from "vitest";
import { drawItem2D } from "../../src/items";
import { plan } from "../../src/maps/planet/render2d";
import { recordCanvas } from "../canvas";
import { addItems, addPlants, blankMap, catalog, fillTerrain, game, item, plant } from "./helpers";

const look = resolveLook(game.style.defaults);
const scene = game.views.scene!;

/** The instances of plants and items a list of specs holds, without the grass round their feet. */
const things = (specs: (MeshSpec | InstancesSpec)[]) =>
  specs
    .filter((s): s is InstancesSpec => s.kind === "instances" && s.material !== "tufts")
    .map((s) => ({ layer: s.layer, material: s.material, matrices: s.matrices, colors: s.colors }));

describe("one thing in 3D (buildThing)", () => {
  it("is what the objects chunk builds for it, on the ground where it would stand", () => {
    const ground = fillTerrain(blankMap(), 30, 30, 10, 10, 3);
    const bench = item("bench", 64, 64, 90);
    const placed = addItems(fillTerrain(blankMap(), 30, 30, 10, 10, 3), bench);
    const alone = things(scene.buildThing!(ground, game, look, "items", bench));
    expect(alone.length).toBeGreaterThan(0);
    expect(alone).toEqual(things(scene.buildChunk(placed, game, look, "objects")));
  });

  it("leaves out the things already on the map", () => {
    const map = addItems(blankMap(), item("house", 40, 40), item("rock", 90, 90));
    const rock = item("rock", 70, 70);
    const alone = things(scene.buildThing!(map, game, look, "items", rock));
    const only = addItems(blankMap(), rock);
    expect(alone).toEqual(things(scene.buildChunk(only, game, look, "objects")));
  });

  it("builds a plant in the plants' layer", () => {
    const bush = plant("bush", 40, 40);
    const alone = things(scene.buildThing!(blankMap(), game, look, "plants", bush));
    expect(alone.length).toBeGreaterThan(0);
    expect(alone.every((s) => s.layer === "plants")).toBe(true);
    const placed = addPlants(blankMap(), bush);
    expect(alone).toEqual(things(scene.buildChunk(placed, game, look, "objects")));
  });

  it("builds a house in the buildings' layer", () => {
    const house = item("house", 40, 40);
    const alone = things(scene.buildThing!(blankMap(), game, look, "items", house));
    expect(alone.length).toBeGreaterThan(0);
    expect(alone.every((s) => s.layer === "buildings")).toBe(true);
    const placed = addItems(blankMap(), house);
    expect(alone).toEqual(things(scene.buildChunk(placed, game, look, "objects")));
  });

  it("builds nothing for a layer that holds no things", () => {
    expect(scene.buildThing!(blankMap(), game, look, "terrain", item("rock", 70, 70))).toEqual([]);
  });
});

describe("one thing in the Plan (drawThing)", () => {
  /** What drawing the item as the map draws it, with no shadow, writes on a canvas. */
  const asTheMapDraws = (
    type: string,
    r: { x: number; y: number; w: number; h: number },
    rot: number,
  ) => {
    const { ctx, log } = recordCanvas();
    ctx.save();
    ctx.scale(0.5, 0.5);
    drawItem2D(ctx, catalog, type, r, rot, 0.5, { as: "item" });
    ctx.restore();
    return log;
  };

  it("draws an item on its turned footprint, in half tiles, with no shadow", () => {
    const { ctx, log } = recordCanvas();
    plan.drawThing!(ctx, blankMap(), game, "items", item("bed", 60, 50, 90), 4);
    // A 3 × 5 bed turned once covers 5 × 3 half tiles.
    expect(log).toEqual(asTheMapDraws("bed", { x: 60, y: 50, w: 5, h: 3 }, 90));
    expect(log.some((l) => l.startsWith("shadow") || l.startsWith("filter"))).toBe(false);
  });

  it("draws a plant on its tile", () => {
    const { ctx, log } = recordCanvas();
    plan.drawThing!(ctx, blankMap(), game, "plants", plant("bush", 30, 20), 4);
    const want = recordCanvas();
    want.ctx.save();
    want.ctx.scale(0.5, 0.5);
    drawItem2D(want.ctx, catalog, "bush", { x: 60, y: 40, w: 2, h: 2 }, 0, 0.5, { as: "plant" });
    want.ctx.restore();
    expect(log).toEqual(want.log);
  });
});
