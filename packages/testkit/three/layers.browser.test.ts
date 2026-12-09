// Petit Planet's Buildings and Furniture layer toggles as the graphics card draws them, in a real
// browser (the `browser` test project): a cottage, a chair and a short picket fence on the island,
// drawn by @glade/three's MapScene from the iso and the walk camera. With `buildings` off the
// picture is the island without the cottage; with `items` off, without the chair and the fence.

import { resolveLook, resolveLookAt, type RenderRequest } from "@glade/render";
import { MapScene } from "@glade/three";
import { isA, putItem, type MapDoc } from "@glade/petit-planet-profile";
import { modelsCatalog } from "@glade/petit-planet-profile/samples";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { games } from "../src/games";
import { bind } from "@glade/core";

const def = games["petit-planet"].game.maps.planet;
const map = bind(def, modelsCatalog);

/** The island with a cottage, a chair and three linked pickets, each kept or left out. */
function island(keep: { houses: boolean; furniture: boolean }): MapDoc {
  const doc = map.newDoc("Layers", {}, new Date("2026-12-01T00:00:00Z")) as MapDoc;
  const things = [
    { id: "cottage", type: "sample-cottage", mx: 60, my: 60, rot: 0 as const },
    { id: "chair", type: "sample-chair", mx: 70, my: 62, rot: 0 as const },
    { id: "p1", type: "sample-picket", mx: 60, my: 68, rot: 0 as const },
    { id: "p2", type: "sample-picket", mx: 62, my: 68, rot: 0 as const },
    { id: "p3", type: "sample-picket", mx: 64, my: 68, rot: 0 as const },
  ];
  for (const t of things) {
    const house = isA(map.catalog as never, t.type, "building");
    if (house ? keep.houses : keep.furniture) putItem(doc, t);
  }
  return doc;
}

const ALL = Object.fromEntries(map.ui.layerNames().map((l) => [l.id, l.default]));

/** RGBA bytes of a capture. */
async function pixels(png: string): Promise<Uint8ClampedArray> {
  const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("no 2D canvas");
  g.drawImage(bitmap, 0, 0);
  return g.getImageData(0, 0, bitmap.width, bitmap.height).data;
}

/** The share of pixels that differ by more than a few steps on some channel. */
function differ(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.max(...[0, 1, 2].map((k) => Math.abs(a[i + k] - b[i + k]))) > 6) n++;
  }
  return n / (a.length / 4);
}

const style = map.style.defaults;
let scene: MapScene;

/** The island `doc` drawn with `layers` from `camera`, round the cottage, at noon. */
async function draw(
  doc: MapDoc,
  layers: Record<string, boolean>,
  camera: RenderRequest["camera"],
): Promise<Uint8ClampedArray> {
  scene.setDoc(doc);
  scene.setLayers(layers);
  const restore = () => scene.setLook(resolveLook(style), { flat: false, curvature: false });
  restore();
  const png = await scene.capture(
    { rect: { grid: "major", x: 27, y: 27, w: 12, h: 10 }, camera, time: 12, size: 192 },
    {
      lookFor: (preset, season, time) =>
        time === undefined
          ? resolveLook(style, preset, season)
          : resolveLookAt(style, time, season),
      restore,
    },
  );
  return pixels(png);
}

beforeAll(() => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  scene = new MapScene(canvas);
  scene.stage.resize(64, 64);
  scene.setMap(map);
});
afterAll(() => scene.stage.renderer.dispose());

describe.each(["iso", "walk"] as const)("the island from the %s camera", (camera) => {
  it("hides the cottage alone with buildings off, and the chair and fence alone with items off", async () => {
    const both = island({ houses: true, furniture: true });
    const all = await draw(both, ALL, camera);
    const noHouses = await draw(island({ houses: false, furniture: true }), ALL, camera);
    const noFurniture = await draw(island({ houses: true, furniture: false }), ALL, camera);
    // The cottage and the furniture each take a fair part of the picture.
    expect(differ(all, noHouses)).toBeGreaterThan(0.01);
    expect(differ(all, noFurniture)).toBeGreaterThan(0.002);

    const buildingsOff = await draw(both, { ...ALL, buildings: false }, camera);
    const itemsOff = await draw(both, { ...ALL, items: false }, camera);
    expect(differ(buildingsOff, noHouses)).toBeLessThan(0.001);
    expect(differ(itemsOff, noFurniture)).toBeLessThan(0.001);
  }, 300_000);
});
