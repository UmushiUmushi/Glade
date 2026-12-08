// The light chain as the graphics card draws it, in a real browser (the `browser` test project):
// the flat test lawn of docs/look/README.md (Check values) drawn by @glade/three's MapScene from
// straight above at noon, and its colours read off the picture. Open lawn in the sun is one colour
// and lawn in a block's shadow another; each is a check value, within one step of 255 (the picture
// is kept in 16-bit numbers until the tone curve). The same values worked as plain numbers:
// packages/games/petit-planet/profile/tests/planet/light.test.ts.

import { resolveLook, resolveLookAt, type RenderRequest, type Style } from "@glade/render";
import { MapScene } from "@glade/three";
import { describe, expect, it } from "vitest";
import { bound, games } from "../src/games";

const entry = games["petit-planet"];
const def = entry.game.maps.planet;
const samples = entry.maps.planet;

/** The test lawn round the raised block by the figure's spot: lawn, the block and its shadow. */
const VIEW: RenderRequest = {
  rect: { grid: "major", x: 46, y: 52, w: 14, h: 12 },
  camera: "top",
  time: 12,
  season: "spring",
  size: 512,
};

/** A capture's colours by how much of the picture each takes: "#rrggbb" -> share. */
async function colours(png: string): Promise<Map<string, number>> {
  const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("no 2D canvas");
  g.drawImage(bitmap, 0, 0);
  const { data } = g.getImageData(0, 0, bitmap.width, bitmap.height);
  const out = new Map<string, number>();
  const one = 1 / (bitmap.width * bitmap.height);
  for (let i = 0; i < data.length; i += 4) {
    const hex = `#${[data[i], data[i + 1], data[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    out.set(hex, (out.get(hex) ?? 0) + one);
  }
  return out;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** How much of the picture is within one step of `hex` on every channel. */
function shareNear(found: Map<string, number>, hex: string): number {
  const want = rgb(hex);
  let share = 0;
  for (const [c, s] of found) {
    if (rgb(c).every((v, i) => Math.abs(v - want[i]) <= 1)) share += s;
  }
  return share;
}

/** The test lawn drawn at noon, the sun `elevation` degrees up. */
async function testLawn(elevation: number): Promise<Map<string, number>> {
  const lawn = samples.lawn;
  if (!lawn?.test) throw new Error("no test lawn");
  const map = bound(def, { ...samples, items: lawn.items });
  const style: Style = lawn.test(map.style.defaults, elevation);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const scene = new MapScene(canvas);
  try {
    scene.stage.resize(64, 64);
    scene.setMap(map);
    scene.setDoc(lawn.map());
    scene.setLayers(Object.fromEntries(map.ui.layerNames().map((l) => [l.id, l.default])));
    const restore = () => scene.setLook(resolveLook(style), { flat: false, curvature: false });
    restore();
    const png = await scene.capture(VIEW, {
      lookFor: (preset, season, time) =>
        time === undefined
          ? resolveLook(style, preset, season)
          : resolveLookAt(style, time, season),
      restore,
    });
    return await colours(png);
  } finally {
    scene.stage.renderer.dispose();
  }
}

describe("the flat test lawn at noon, as drawn", () => {
  it("comes out #bfe756 in the sun 60 degrees up, and #569d35 in shadow", async () => {
    const found = await testLawn(60);
    expect(shareNear(found, "#bfe756")).toBeGreaterThan(0.8);
    expect(shareNear(found, "#569d35")).toBeGreaterThan(0.001);
    // And not the other height's colour.
    expect(shareNear(found, "#b5e150")).toBeLessThan(0.01);
  }, 120_000);

  it("comes out #b5e150 in the sun 45 degrees up, and #569d35 in shadow", async () => {
    const found = await testLawn(45);
    expect(shareNear(found, "#b5e150")).toBeGreaterThan(0.8);
    expect(shareNear(found, "#569d35")).toBeGreaterThan(0.005);
    expect(shareNear(found, "#bfe756")).toBeLessThan(0.01);
  }, 120_000);
});
