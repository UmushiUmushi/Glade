// Picking things in 3D, in a real browser (the `browser` test project): the island in Iso as the
// graphics card draws it, the things' shapes from the scene (MapScene.thingShapes) and the
// viewport's own picking (nearestThing, with the ground in front). The pointer picks what it
// touches on screen: a tree's top picks the tree where the ground under the pointer is another
// tile, even with a bench standing there; the nearest thing within 8 px counts, 22 px for a finger.

import { bind, type Doc, type Entity } from "@glade/core";
import { petitPlanet, putItem, putPlant, type MapDoc } from "@glade/petit-planet-profile";
import { islandCatalog } from "@glade/petit-planet-profile/samples";
import { resolveLook } from "@glade/render";
import { MapScene, type ScreenTriangles } from "@glade/three";
import { nearestThing, pickReach } from "@glade/viewport";
import { Vector3 } from "three";
import { afterEach, describe, expect, it } from "vitest";

const island = bind(petitPlanet.maps.planet, islandCatalog);
const tree: Entity = { id: "p1", type: "island-oak", X: 80, Y: 72 };
const W = 400;
const H = 300;

/** The island with an oak in its middle and, when asked, a bench on the tile (x, y). */
function islandWith(bench?: { x: number; y: number }): Doc {
  const doc = island.newDoc("Picking", {}, new Date("2026-12-01T00:00:00Z")) as MapDoc;
  putPlant(doc, tree as never);
  if (bench)
    putItem(doc, { id: "b1", type: "island-park-bench", mx: 2 * bench.x, my: 2 * bench.y, rot: 0 });
  return doc;
}

let scene: MapScene | null = null;
// Letting go of the scene waits on the graphics, which other 3D tests share: as long as a test.
afterEach(() => {
  scene?.stage.renderer.dispose();
  scene = null;
}, 60_000);

/** The scene in Iso, looking at the oak, the world bent as it is drawn. */
function inIso(doc: Doc): MapScene {
  const canvas = document.createElement("canvas");
  const s = new MapScene(canvas);
  scene = s;
  s.stage.resize(W, H);
  s.setMap(island);
  s.setDoc(doc);
  s.setLook(resolveLook(island.style.defaults), { flat: false, curvature: true });
  s.stage.frame("iso", s.stage.world);
  // Close in on the oak, as a person would to click it.
  const k = s.scale;
  const oak = new Vector3((tree.X as number) * k, 0, (tree.Y as number) * k);
  for (let i = 0; i < 3; i++) s.stage.zoomAt(0.4, oak);
  s.stage.tick(0);
  return s;
}

/** The viewport's picking in 3D: the scene's shapes, the reach, the ground in front. */
function pick(
  s: MapScene,
  things: { layer: string; thing: Entity }[],
  at: { x: number; y: number },
  pointer = "mouse",
) {
  const reach = pickReach(pointer);
  const shapes = s.thingShapes(things, { at, radius: reach });
  return nearestThing(at, shapes, reach, (x, y, d) => s.inFront(x, y, d));
}

/** A point just inside the top of a shape on screen, and its topmost corner. */
function topOf(tris: ScreenTriangles) {
  let best = { y: Infinity, at: { x: 0, y: 0 }, corner: { x: 0, y: 0 } };
  for (let i = 0; i + 8 < tris.length; i += 9) {
    const ys = [tris[i + 1], tris[i + 4], tris[i + 7]];
    const top = Math.min(...ys);
    if (top >= best.y) continue;
    const k = ys.indexOf(top);
    const at = { x: (tris[i] + tris[i + 3] + tris[i + 6]) / 3, y: (ys[0] + ys[1] + ys[2]) / 3 };
    best = { y: top, at, corner: { x: tris[i + 3 * k], y: top } };
  }
  return best;
}

const theTree = [{ layer: "plants", thing: tree }];

describe("picking in 3D", () => {
  it("picks a tree by its top, where the ground under the pointer is another tile", () => {
    const s = inIso(islandWith());
    const [shape] = s.thingShapes(theTree);
    expect(shape?.length).toBeGreaterThan(0);
    const { at } = topOf(shape!);
    expect(at.y).toBeGreaterThan(0);
    const ground = s.pickAt(at.x, at.y);
    expect(ground).not.toBeNull();
    // The tile under the pointer is not the tree's: picking the ground would miss the tree.
    const tile = { x: Math.floor(ground!.x), y: Math.floor(ground!.y) };
    expect(tile).not.toEqual({ x: tree.X, y: tree.Y });
    expect(pick(s, theTree, at)).toBe(0);
  }, 60_000);

  it("picks the tree, not the bench behind it on the tile under the pointer", () => {
    const first = inIso(islandWith());
    const { at } = topOf(first.thingShapes(theTree)[0]!);
    const ground = first.pickAt(at.x, at.y)!;
    const tile = { x: Math.floor(ground.x), y: Math.floor(ground.y) };
    first.stage.renderer.dispose();
    const doc = islandWith(tile);
    const s = inIso(doc);
    const bench = {
      layer: "items",
      thing: (doc.layers.items as { items: Record<string, Entity> }).items.b1,
    };
    expect(pick(s, [...theTree, bench], at)).toBe(0);
    // With the trees hidden (left out of what is picked), a finger there gets the bench.
    expect(pick(s, [bench], at, "touch")).toBe(0);
  }, 60_000);

  it("counts the nearest thing within 8 px for a mouse, 22 px for a finger", () => {
    const s = inIso(islandWith());
    const { corner } = topOf(s.thingShapes(theTree)[0]!);
    const above = (px: number) => ({ x: corner.x, y: corner.y - px });
    expect(pick(s, theTree, above(5))).toBe(0);
    expect(pick(s, theTree, above(12))).toBe(-1);
    expect(pick(s, theTree, above(12), "touch")).toBe(0);
    expect(pick(s, theTree, above(30), "touch")).toBe(-1);
  }, 60_000);
});
