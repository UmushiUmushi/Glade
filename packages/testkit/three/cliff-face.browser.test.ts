// A cliff's face as the graphics card draws it, in a real browser (the `browser` test project):
// the calibration lawn (docs/look/README.md, Check values) at noon in spring with the game's own
// look, seen from the south low down. The low block's face and the tall wall behind the lawn are
// read off the picture row by row (each row's median across the face). The same face worked as
// plain numbers: packages/games/petit-planet/profile/tests/planet/cliff-face.test.ts.

import { resolveLook, resolveLookAt, type RenderRequest, type Style } from "@glade/render";
import { MapScene } from "@glade/three";
import { describe, expect, it } from "vitest";
import { bound, games } from "../src/games";

const entry = games["petit-planet"];
const def = entry.game.maps.planet;
const samples = entry.maps.planet;

type Rgb = [number, number, number];

/** Seen from the south, low down, at noon in spring: the raised block's face fills the middle. */
const BLOCK: RenderRequest = {
  rect: { grid: "major", x: 53, y: 60, w: 2, h: 1 },
  camera: "iso",
  yaw: 0,
  pitch: 5,
  time: 12,
  season: "spring",
  size: 512,
};

/** The tall wall north of the lawn, two levels and two more, the same way. */
const WALL: RenderRequest = { ...BLOCK, rect: { grid: "major", x: 48, y: 42, w: 4, h: 2 } };

/** Each row's median colour across columns [x0, x1) of a capture. */
async function rows(png: string, x0: number, x1: number): Promise<Rgb[]> {
  const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("no 2D canvas");
  g.drawImage(bitmap, 0, 0);
  const { data, width, height } = g.getImageData(0, 0, bitmap.width, bitmap.height);
  const out: Rgb[] = [];
  for (let y = 0; y < height; y++) {
    const median = (k: number) => {
      const v: number[] = [];
      for (let x = x0; x < x1; x++) v.push(data[(y * width + x) * 4 + k]);
      return v.sort((a, b) => a - b)[v.length >> 1];
    };
    out.push([median(0), median(1), median(2)]);
  }
  return out;
}

/** The calibration lawn drawn with the game's look. */
async function draw(req: RenderRequest): Promise<string> {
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
    return await scene.capture(req, {
      lookFor: (preset, season, time) =>
        time === undefined
          ? resolveLook(style, preset, season)
          : resolveLookAt(style, time, season),
      restore,
    });
  } finally {
    scene.stage.renderer.dispose();
  }
}

const luma = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const hex = (c: Rgb) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
const apart = (a: Rgb, b: string) =>
  Math.max(...a.map((v, i) => Math.abs(v - parseInt(b.slice(1 + 2 * i, 3 + 2 * i), 16))));
/** Rock, not leaves or sky: red over green, and not the sky's blue. */
const isFace = ([r, g, b]: Rgb) => r > g + 15 && b < r + 10;

/** The longest run of face rows: [first, last]. */
function faceRun(rs: Rgb[], from: number, to: number): [number, number] {
  let best: [number, number] = [0, -1];
  for (let y = from; y < to; y++) {
    if (!isFace(rs[y])) continue;
    let e = y;
    while (e + 1 < to && isFace(rs[e + 1])) e++;
    if (e - y > best[1] - best[0]) best = [y, e];
    y = e;
  }
  return best;
}

describe("a cliff's face at noon in spring, as drawn", () => {
  it("a low block's face is the salmon of shots 10 and 13 with one soft band, no hard line", async () => {
    const rs = await rows(await draw(BLOCK), 30, 480);
    const [top, foot] = faceRun(rs, 0, rs.length);
    const face = rs.slice(top, foot + 1);
    expect(face.length, "rows of face").toBeGreaterThan(30);
    // The salmon: a good part of the face within a step or so of the shots' colours.
    const salmon = face.filter((c) => apart(c, "#9c6050") < 12 || apart(c, "#915b4c") < 12);
    expect(salmon.length, face.map(hex).join(" ")).toBeGreaterThan(8);
    // The band: its darkest row in its lower half, the shots' band colour, not near black.
    const lumas = face.map(luma);
    const dark = lumas.indexOf(Math.min(...lumas));
    expect(dark / face.length).toBeGreaterThan(0.5);
    expect(apart(face[dark], "#744d47"), hex(face[dark])).toBeLessThan(14);
    expect(lumas[dark]).toBeGreaterThan(60);
    // Soft: inside the face, away from the leaves at its top and foot, no row is more than a few
    // steps from the next.
    for (let i = 3; i < face.length - 3; i++) {
      expect(Math.abs(lumas[i] - lumas[i - 1]), `row ${top + i}`).toBeLessThan(6);
    }
  }, 120_000);

  it("a tall wall has pink, rose and lavender stripes, top down, with clean edges", async () => {
    const rs = await rows(await draw(WALL), 20, 490);
    // The near wall: the lowest run of face rows.
    const [nearTop] = faceRun(rs, rs.length >> 2, rs.length);
    const [top, foot] = faceRun(rs, nearTop, rs.length);
    const face = rs.slice(top, foot + 1);
    expect(face.length, "rows of face").toBeGreaterThan(40);
    const kind = ([r, g, b]: Rgb) =>
      b > 0.9 * r && b > g + 12
        ? "lavender"
        : luma([r, g, b]) > 160 && r > g + 40
          ? "pink"
          : r > b + 10 && b > g
            ? "rose"
            : "other";
    const kinds: string[] = face.map(kind);
    /** The middle row of a stripe; where it begins below the one above it. */
    const middle = (k: string) => {
      const at = kinds.flatMap((x, i) => (x === k ? [i] : []));
      return at[at.length >> 1];
    };
    const after = (k: string, from: number) => kinds.indexOf(k, from);
    for (const k of ["pink", "rose", "lavender"]) {
      expect(
        kinds.filter((x) => x === k).length,
        `${k}: ${face.map(hex).join(" ")}`,
      ).toBeGreaterThan(4);
    }
    expect(middle("pink")).toBeLessThan(middle("rose"));
    expect(middle("rose")).toBeLessThan(middle("lavender"));
    // Clean: pink to rose, and rose to lavender, in a row or two.
    const step = (i: number) => Math.abs(luma(face[i]) - luma(face[i - 2]));
    expect(step(after("rose", middle("pink"))), "pink to rose").toBeGreaterThan(20);
    expect(step(after("lavender", middle("rose"))), "rose to lavender").toBeGreaterThan(20);
    // In the sun, never dark.
    expect(Math.min(...face.map(luma))).toBeGreaterThan(110);
  }, 120_000);
});
