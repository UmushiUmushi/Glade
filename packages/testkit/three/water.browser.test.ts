// Water as the graphics card draws it, in a real browser (the `browser` test project): the
// calibration lawn (docs/look/README.md, Check values) at noon in spring with the game's own look.
// From the spot of reference shot 8 the pit shows the cliff's face above its water, a dark band
// under it where the wall goes down into the water, and soft round lighter patches; from high up
// as in shot 4, and in Walk, the river is the same green, see-through water; and no sharp light
// lines show on water anywhere (docs/look/README.md, Water). The same rules as plain numbers:
// packages/games/petit-planet/profile/tests/planet/water-look.test.ts.

import { resolveLook, resolveLookAt, type RenderRequest, type Style } from "@glade/render";
import { MapScene } from "@glade/three";
import { describe, expect, it } from "vitest";
import { bound, games } from "../src/games";

const entry = games["petit-planet"];
const def = entry.game.maps.planet;
const samples = entry.maps.planet;

type Rgb = [number, number, number];

const noon = { time: 12, season: "spring", size: 512 } as const;
/** The pit, from the south as in shot 8: low enough to see its far face over the water. */
const PIT: RenderRequest = {
  ...noon,
  rect: { grid: "major", x: 58, y: 53, w: 3, h: 2 },
  camera: "iso",
  yaw: 0,
  pitch: 40,
};
/** The river from high up, as in shot 4: full size, so a thin line would be long. */
const HIGH: RenderRequest = {
  ...noon,
  size: 1024,
  rect: { grid: "major", x: 34, y: 54, w: 6, h: 6 },
  camera: "iso",
  yaw: 20,
  pitch: 50,
};
/** Walk, by the river, looking along it. */
const WALK: RenderRequest = {
  ...noon,
  size: 1024,
  pose: { at: [40, 58], yaw: -30, pitch: 24.5, distance: 20.5, fov: 27, aspect: 1 },
};
/** The river from lower down. */
const ISO: RenderRequest = {
  ...noon,
  size: 1024,
  rect: { grid: "major", x: 34, y: 56, w: 4, h: 3 },
  camera: "iso",
  yaw: 0,
  pitch: 30,
};

interface Picture {
  width: number;
  height: number;
  at: (x: number, y: number) => Rgb;
}

async function picture(png: string): Promise<Picture> {
  const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("no 2D canvas");
  g.drawImage(bitmap, 0, 0);
  const { data, width, height } = g.getImageData(0, 0, bitmap.width, bitmap.height);
  return {
    width,
    height,
    at: (x, y) => {
      const i = (y * width + x) * 4;
      return [data[i], data[i + 1], data[i + 2]];
    },
  };
}

/** The calibration lawn drawn with the game's look, from each of `reqs`, in one scene. */
async function draw(reqs: RenderRequest[]): Promise<Picture[]> {
  const lawn = samples.lawn;
  if (!lawn) throw new Error("no calibration lawn");
  const map = bound(def, { ...samples, items: lawn.items });
  const style = map.style.defaults as Style;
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
    const out: Picture[] = [];
    for (const req of reqs) {
      const png = await scene.capture(req, {
        lookFor: (preset, season, time) =>
          time === undefined
            ? resolveLook(style, preset, season)
            : resolveLookAt(style, time, season),
        restore,
      });
      out.push(await picture(png));
    }
    return out;
  } finally {
    scene.stage.renderer.dispose();
  }
}

const luma = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const hex = (c: Rgb) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
const hue = ([r, g, b]: Rgb) => {
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  return max === g && max > min ? 60 * ((b - r) / (max - min)) + 120 : NaN;
};
/** Water: green, its blue not far under its red. The lawn's blue is far under its red. */
const isWater = ([r, g, b]: Rgb) => g > r + 15 && b > r - 35 && b < g;
const isLawn = ([r, g, b]: Rgb) => g > r + 15 && b < r - 50;
/** Rock, not leaves: red over green. */
const isFace = ([r, g, b]: Rgb) => r > g + 15 && b < r + 10;
/** The water's deep colour: dark slate, its blue not under its red, its green not far over it. */
const isDeep = (c: Rgb) => luma(c) < 95 && c[2] > c[0] - 10 && c[1] < c[0] + 30;
const median = (cs: Rgb[]): Rgb =>
  [0, 1, 2].map((k) => cs.map((c) => c[k]).sort((a, b) => a - b)[cs.length >> 1]) as Rgb;

/** Each row's median colour across columns [x0, x1). */
function rows(p: Picture, x0: number, x1: number): Rgb[] {
  return Array.from({ length: p.height }, (_, y) =>
    median(Array.from({ length: x1 - x0 }, (_, i) => p.at(x0 + i, y))),
  );
}

/**
 * Light lines on water: pixels lighter by more than 5 steps than both pixels two away across them,
 * across or down, that join into a run of 20 or more. A soft round patch's lighter middle is a
 * dozen pixels or so; the old net of light lines made runs of 30 to 60 at this size.
 */
function lightLines(p: Picture): { lines: number; longest: number } {
  const { width: w, height: h } = p;
  const ridge = new Uint8Array(w * h);
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const wet = [
        [0, 0],
        [0, -2],
        [0, 2],
        [-2, 0],
        [2, 0],
      ].every(([dx, dy]) => isWater(p.at(x + dx, y + dy)));
      if (!wet) continue;
      const l = luma(p.at(x, y));
      const down = l - Math.max(luma(p.at(x, y - 2)), luma(p.at(x, y + 2)));
      const across = l - Math.max(luma(p.at(x - 2, y)), luma(p.at(x + 2, y)));
      if (down > 5 || across > 5) ridge[y * w + x] = 1;
    }
  }
  const seen = new Uint8Array(w * h);
  let [lines, longest] = [0, 0];
  for (let i = 0; i < w * h; i++) {
    if (!ridge[i] || seen[i]) continue;
    const stack = [i];
    seen[i] = 1;
    let size = 0;
    while (stack.length) {
      const j = stack.pop() ?? 0;
      size++;
      const [x, y] = [j % w, Math.floor(j / w)];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const k = (y + dy) * w + x + dx;
          if (k >= 0 && k < w * h && ridge[k] && !seen[k]) {
            seen[k] = 1;
            stack.push(k);
          }
        }
      }
    }
    longest = Math.max(longest, size);
    if (size >= 20) lines++;
  }
  return { lines, longest };
}

/** The median water and lawn of a picture, and how much of it is water. */
function waterAndLawn(p: Picture) {
  const [water, lawn]: Rgb[][] = [[], []];
  for (let y = 0; y < p.height; y += 2) {
    for (let x = 0; x < p.width; x += 2) {
      const c = p.at(x, y);
      if (isWater(c)) water.push(c);
      else if (isLawn(c)) lawn.push(c);
    }
  }
  return {
    water: median(water),
    lawn: median(lawn),
    share: water.length / ((p.width * p.height) / 4),
  };
}

describe("water at noon in spring, as drawn", () => {
  // One scene for all: the test browser draws in software and runs short of fresh ones.
  let drawn: Promise<Picture[]> | undefined;
  const view = async (k: number) => (await (drawn ??= draw([PIT, HIGH, WALK, ISO])))[k];

  it("from shot 8's spot the pit shows the face above its water, a dark band, soft patches", async () => {
    const p = await view(0);
    // Down through the middle of the pit.
    const [x0, x1] = [190, 320];
    const rs = rows(p, x0, x1);
    const face = rs.findIndex((c, y) => y > 10 && isFace(c));
    expect(face, "a row of face").toBeGreaterThan(0);
    let faceEnd = face;
    while (isFace(rs[faceEnd + 1])) faceEnd++;
    expect(faceEnd - face + 1, "rows of face").toBeGreaterThanOrEqual(3);
    // The water right under the face, with no leaves between them: its deep colour, then green.
    const wet = (c: Rgb) => isWater(c) || isDeep(c);
    const top = rs.findIndex((c, y) => y > faceEnd && wet(c));
    expect(top - faceEnd, `${hex(rs[faceEnd])} then ${hex(rs[faceEnd + 1])}`).toBeLessThan(8);
    let end = top;
    while (wet(rs[end + 1])) end++;
    const water = rs.slice(top, end + 1);
    expect(water.length, "rows of water").toBeGreaterThan(30);
    // See-through: the wall going down under the water is a dark band, the deep colour, as in
    // shot 8 (slate, its green not far over its red), far darker than the bed further on...
    const q = water.length >> 2;
    const dark = water.slice(0, 2 * q).reduce((a, c) => (luma(c) < luma(a) ? c : a));
    const bed = luma(median(water.slice(-q)));
    expect(luma(dark) / bed, `band ${hex(dark)}, bed ${bed}`).toBeLessThan(0.6);
    expect(isDeep(dark), hex(dark)).toBe(true);
    // ...and below it the green bed seen through the water, down to the near side.
    for (const c of water.slice(-q)) {
      expect(hue(c), hex(c)).toBeGreaterThan(90);
      expect(hue(c), hex(c)).toBeLessThan(140);
    }
    // Soft round lighter patches: here and there a good few steps over their row's middle.
    let [lighter, all] = [0, 0];
    for (let y = top; y <= end; y++) {
      const mid = luma(rs[y]);
      for (let x = x0; x < x1; x++) {
        all++;
        if (luma(p.at(x, y)) > mid + 6) lighter++;
      }
    }
    expect(lighter / all, "share lighter").toBeGreaterThan(0.03);
    expect(lightLines(p).lines, "light lines").toBe(0);
  }, 120_000);

  for (const [name, k] of [
    ["from high up, as in shot 4", 1],
    ["in Walk", 2],
    ["in Iso", 3],
  ] as const) {
    it(`${name} the river is green and see-through, about as light as the lawn, with no light lines`, async () => {
      const p = await view(k);
      const { water, lawn, share } = waterAndLawn(p);
      expect(share, "share of water").toBeGreaterThan(0.03);
      expect(hue(water), hex(water)).toBeGreaterThan(90);
      expect(hue(water), hex(water)).toBeLessThan(140);
      // Not the old saturated teal: about half the lawn's colour, as light as it or a bit more.
      expect(luma(water) / luma(lawn), `${hex(water)} on ${hex(lawn)}`).toBeGreaterThan(0.85);
      expect(luma(water) / luma(lawn), `${hex(water)} on ${hex(lawn)}`).toBeLessThan(1.35);
      const { lines, longest } = lightLines(p);
      expect(lines, `light lines, the longest ${longest} pixels`).toBe(0);
    }, 120_000);
  }
});
