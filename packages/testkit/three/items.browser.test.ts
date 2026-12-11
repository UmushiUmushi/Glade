// Light on items as the graphics card draws it, in a real browser (the `browser` test project;
// docs/look/README.md, Items): @glade/three's MapScene draws the calibration lawn with three
// made-up boxes on it in the base items' wood, stone and leaf (the shed's walls, the boulder and
// the round tree's crown), seen from the north at each of the planner's four stops. The sun stands
// in the south at all four, so the boxes' north faces are their shaded sides: each comes out the
// colour item-light.ts works out, a deeper tone of the box's own colour, never grey or near black.
// From shot 5's spot at its hour the lawn's posts show pale tops and a deeper brown on the side
// away from the sun. The same rules as plain numbers: Petit Planet's tests/planet/item-light.test.ts.

import { catalog, TYPE_PREFIX } from "@glade/petit-planet-catalog";
import {
  itemColor,
  putItem,
  toOklab,
  type CatalogEntry,
  type Look,
  type MapDoc,
  type Style,
} from "@glade/petit-planet-profile";
import { LAWN_SHOT_5_HOUR } from "@glade/petit-planet-profile/samples";
import {
  hexLight,
  mergeStyle,
  resolveLook,
  resolveLookAt,
  sunDirection,
  type Dir,
  type ModelPart,
  type RenderRequest,
} from "@glade/render";
import { MapScene } from "@glade/three";
import { beforeAll, describe, expect, it } from "vitest";
import { bound, games } from "../src/games";

const entry = games["petit-planet"];
const def = entry.game.maps.planet;
const samples = entry.maps.planet;
const lawn = samples.lawn!;

/** The colour of a base item's part: its first, or the one named `name`. */
function colourOf(id: string, name?: string): string {
  const e = catalog.entries.find((x) => x.type === TYPE_PREFIX + id) as CatalogEntry | undefined;
  const parts = (e?.model?.parts ?? []) as ModelPart[];
  const part = parts.find((p) => p.shape !== "group" && (!name || p.name === name));
  if (!part || part.shape === "group") throw new Error(`no part ${name ?? ""} in ${id}`);
  return part.color;
}

/** A wood, a stone and a leaf, as the base items are painted. */
const WOOD = {
  wood: colourOf("shed", "walls"),
  stone: colourOf("boulder"),
  leaf: colourOf("round-tree", "crown"),
};

/** A box two tiles on a side and two blocks tall, in one colour. */
const box = (name: string, color: string): CatalogEntry => ({
  type: `test-${name}`,
  kind: "item",
  footprint: { w: 4, h: 4 },
  shape: "box",
  glyph: name[0],
  description: `a ${name} box`,
  model: { parts: [{ shape: "box", at: [1, 0, 1], size: [2, 2, 2], color }] },
});
const BOXES = Object.entries(WOOD).map(([name, color]) => box(name, color));

/** The boxes in a row on open lawn south-west of the figure's spot, a tile apart. */
const ROW = { x: 41, y: 63 };
function lawnWithBoxes(): MapDoc {
  const map = lawn.map() as unknown as MapDoc;
  BOXES.forEach((b, i) =>
    putItem(map, { id: `b${i}`, type: b.type, mx: 2 * (ROW.x + 3 * i), my: 2 * ROW.y, rot: 0 }),
  );
  return map;
}

/** Seen from the north, low: the boxes' north faces fill the middle of the picture. */
const fromNorth = (time: number): RenderRequest => ({
  rect: { grid: "major", x: ROW.x, y: ROW.y, w: 8, h: 2 },
  camera: "iso",
  yaw: 180,
  pitch: 8,
  time,
  season: "spring",
  size: 256,
});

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

/** How much of the picture is within `steps` of `hex` on every channel. */
function shareNear(found: Map<string, number>, hex: string, steps = 2): number {
  const want = rgb(hex);
  let share = 0;
  for (const [c, s] of found) {
    if (rgb(c).every((v, i) => Math.abs(v - want[i]) <= steps)) share += s;
  }
  return share;
}

/** A colour in OKLCH: lightness, chroma, hue (degrees). */
function lch(hex: string) {
  const [L, a, b] = toOklab(hexLight(hex));
  return { L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

/** Draw each map in one scene with `style` and capture its requests, in order. */
async function draw(style: Style, shots: [MapDoc, RenderRequest[]][]): Promise<string[]> {
  const shown = bound(def, { ...samples, items: [...lawn.items, ...BOXES] });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const scene = new MapScene(canvas);
  try {
    scene.stage.resize(64, 64);
    scene.setMap(shown);
    scene.setLayers(Object.fromEntries(shown.ui.layerNames().map((l) => [l.id, l.default])));
    const as = style as never;
    const restore = () => scene.setLook(resolveLook(as), { flat: false, curvature: false });
    const out: string[] = [];
    for (const [map, requests] of shots) {
      scene.setDoc(map);
      restore();
      for (const req of requests) {
        out.push(
          await scene.capture(req, {
            lookFor: (preset, season, time) =>
              time === undefined
                ? resolveLook(as, preset, season)
                : resolveLookAt(as, time, season),
            restore,
          }),
        );
      }
    }
    return out;
  } finally {
    scene.stage.renderer.dispose();
  }
}

/**
 * The game's look without cloud shadows, so a top in the sun is one colour all over, and without
 * the glow: seen this low, Iso's pale backdrop stands behind the boxes, and at dawn and noon it is
 * bright enough to glow, which lifts their faces a few steps. This is about their light alone.
 */
const style = mergeStyle(bound(def, samples).style.defaults, {
  chain: { clouds: null, glow: null },
}) as unknown as Style;
const shade = style.shared.objects.shade;
const north: Dir = [0, 0, -1];

/** The look's chain and sun at an hour. */
function at(hour: number) {
  const look = resolveLookAt(style as never, hour, "spring") as unknown as Look;
  return {
    c: look.light.chain!,
    sun: sunDirection(look.light.sun.azimuth, look.light.sun.elevation),
  };
}

/** The planner's four stops: Dawn, Day, Dusk and Night. */
const HOURS = [7, 12, 16.5, 21];
/** The boxes from the north at each stop, then the bare lawn from shot 5's spot at its hour. */
let pictures: string[] = [];
beforeAll(async () => {
  pictures = await draw(style, [
    [lawnWithBoxes(), HOURS.map(fromNorth)],
    [
      lawn.map() as unknown as MapDoc,
      [{ pose: lawn.poses![5], time: LAWN_SHOT_5_HOUR, season: "spring", size: 1024 }],
    ],
  ]);
}, 240_000);

describe("a wood, a stone and a leaf box on the lawn, from the north", () => {
  it("show their shaded sides as a deeper tone of their own colour at each of the four stops", async () => {
    for (const [k, hour] of HOURS.entries()) {
      const found = await colours(pictures[k]);
      const { c, sun } = at(hour);
      // The sun is in the south: the north faces take none of it.
      expect(sun[2]).toBeGreaterThan(0);
      for (const [name, own] of Object.entries(WOOD)) {
        const face = itemColor(c, shade, own, north, sun);
        const label = `${name} ${own} at ${hour}:00, expected ${face}`;
        // Drawn as item-light.ts works it out: a large share of the picture.
        expect(shareNear(found, face), label).toBeGreaterThan(0.02);
        // A deeper tone of its own colour: its hue, darker, at least as colourful, not near black.
        const [o, f] = [lch(own), lch(face)];
        expect(Math.abs(((f.h - o.h + 540) % 360) - 180), label).toBeLessThan(8);
        expect(f.L, label).toBeLessThan(o.L);
        expect(f.C / f.L, label).toBeGreaterThanOrEqual(o.C / o.L);
        expect(f.L, label).toBeGreaterThan(0.25);
      }
    }
  });
});

describe("the calibration lawn's posts from shot 5's spot, at its hour", () => {
  it("have pale tops and a deeper brown on the side away from the sun", async () => {
    const found = await colours(pictures[HOURS.length]);
    const look = resolveLookAt(style as never, LAWN_SHOT_5_HOUR, "spring") as unknown as Look;
    const c = look.light.chain!;
    const sun = sunDirection(look.light.sun.azimuth, look.light.sun.elevation);
    const logs = lawn.items.find((e) => e.type === "lawn-logs") as CatalogEntry;
    const [side, end] = (logs.model?.parts ?? []).map((p) => ("color" in p ? p.color : ""));
    const top = itemColor(c, shade, end, [0, 1, 0], sun);
    const across = Math.hypot(sun[0], sun[2]);
    const away = itemColor(c, shade, side, [-sun[0] / across, 0, -sun[2] / across], sun);
    // Pale tops (shot 5: #d0a468) and a deeper brown away from the sun, as drawn.
    expect(lch(top).L).toBeGreaterThan(0.7);
    expect(lch(away).L).toBeLessThan(0.4);
    expect(lch(away).h).toBeGreaterThan(45);
    expect(lch(away).h).toBeLessThan(75);
    expect(shareNear(found, top), `tops ${top}`).toBeGreaterThan(0.0005);
    expect(shareNear(found, away), `shaded sides ${away}`).toBeGreaterThan(0.001);
  });
});
