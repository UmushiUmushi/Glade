// The areas named along the island's edges, in a real browser (the `browser` test project): the
// real viewport with the real 3D scene and the real plan, every area showing ("Always on: Area"),
// at Fit, in a desktop's window (1440 × 900) and a phone's (390 × 844). In Iso and in the Plan no
// two names cover each other; each shows whole on the canvas, on the sea off the island, the rows'
// letters down its west side and the columns' numbers along its near (south) side; and the far
// letters are smaller than the near ones (they lie on the ground, through the lens). Zoomed in to a
// few areas across, none shows. Iso is laid out for the view without drawing a frame: the test
// browser draws 3D in software, which is slow.

import { bind, type Doc } from "@glade/core";
import { petitPlanet } from "@glade/petit-planet-profile";
import { islandCatalog } from "@glade/petit-planet-profile/samples";
import { islandAreaNames } from "@glade/petit-planet-ui";
import { MapScene } from "@glade/three";
import { createViewport, type Viewport } from "@glade/viewport";
import { Vector3 } from "three";
import { afterEach, describe, expect, it } from "vitest";

const island = bind(petitPlanet.maps.planet, islandCatalog);
const bounds = island.space.bounds;

const SIZES = {
  desktop: { w: 1440, h: 900 },
  phone: { w: 390, h: 844 },
} as const;

type Point = { x: number; y: number };
/** A name on the canvas: its text and the four corners of its box, in CSS px. */
type Shown = { text: string; corners: Point[] };

const doc = (): Doc => island.newDoc("Names", {}, new Date("2026-12-01T00:00:00Z"));

let open: Viewport | null = null;
afterEach(() => {
  open?.dispose();
  open = null;
});

/** The island in the viewport at a size, every area showing, at Fit; its scene once 3D shows. */
function showIsland(size: { w: number; h: number }) {
  const canvas = () => document.createElement("canvas");
  const hover = canvas();
  let scene: MapScene | null = null;
  let run: ((now: number) => void) | null = null;
  let now = 0;
  const vp = createViewport(
    { plan: canvas(), scene: canvas(), hover, marks: canvas() },
    {
      requestFrame: (f) => ((run = f), 1),
      cancelFrame: () => {},
      load3d: async () => ({
        MapScene: class extends MapScene {
          constructor(c: HTMLCanvasElement) {
            super(c);
            // eslint-disable-next-line @typescript-eslint/no-this-alias -- the test reads the scene the viewport made
            scene = this;
          }
        },
      }),
    },
  );
  open = vp;
  vp.resize(size, 1);
  vp.show(island, doc());
  vp.setLines({ grid: null, areas: "all", areaNames: islandAreaNames });
  vp.fit();
  return {
    vp,
    hover,
    scene: () => scene,
    frame() {
      now += 16;
      run?.(now);
    },
  };
}

/**
 * The names the plan's layer drew in its next frame, as boxes: each text's width as measured, and
 * as tall as its font, round the middle it was drawn at.
 */
function planNames(s: ReturnType<typeof showIsland>): Shown[] {
  const ctx = s.hover.getContext("2d");
  if (!ctx) throw new Error("no 2D context");
  const drawn: Shown[] = [];
  const fillText = ctx.fillText.bind(ctx);
  ctx.fillText = (text: string, x: number, y: number) => {
    // Only the names along the edges: one or two letters or digits.
    if (/^[A-Z0-9]{1,2}$/.test(text)) {
      const w = ctx.measureText(text).width;
      const h = parseFloat(/(\d+(?:\.\d+)?)px/.exec(ctx.font)?.[1] ?? "0");
      const [x0, x1, y0, y1] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2];
      const corners = [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ];
      drawn.push({ text, corners });
    }
    fillText(text, x, y);
  };
  s.frame();
  return drawn;
}

/** The island's corners on screen in the Plan. */
function planIsland(vp: Viewport, size: { w: number; h: number }): Point[] {
  const cam = vp.planCamera();
  if (!cam) throw new Error("no plan camera");
  const at = (x: number, y: number) => ({
    x: size.w / 2 + (x - cam.cx) * cam.pxPerUnit,
    y: size.h / 2 + (y - cam.cy) * cam.pxPerUnit,
  });
  const [x0, y0, x1, y1] = [bounds.x, bounds.y, bounds.x + bounds.w, bounds.y + bounds.h];
  return [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)];
}

/** The island's corners on screen in 3D, at the ground's level along its edge. */
function sceneIsland(scene: MapScene, size: { w: number; h: number }): Point[] {
  const k = scene.scale;
  const cam = scene.stage.camera;
  cam.updateMatrixWorld();
  const [x0, y0, x1, y1] = [bounds.x, bounds.y, bounds.x + bounds.w, bounds.y + bounds.h];
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ].map(([x, y]) => {
    const p = new Vector3(x * k, scene.groundAt(x * k, y * k), y * k).project(cam);
    return { x: ((p.x + 1) / 2) * size.w, y: ((1 - p.y) / 2) * size.h };
  });
}

/** Whether two convex shapes on screen overlap: no line along one's sides parts them. */
function overlap(a: Point[], b: Point[]): boolean {
  for (const shape of [a, b]) {
    for (let i = 0; i < shape.length; i++) {
      const p = shape[i];
      const q = shape[(i + 1) % shape.length];
      const axis = { x: q.y - p.y, y: p.x - q.x };
      const along = (s: Point[]) => s.map((v) => v.x * axis.x + v.y * axis.y);
      const [pa, pb] = [along(a), along(b)];
      if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
    }
  }
  return true;
}

/** How tall a name shows: its box's height on screen. */
const heightOf = (s: Shown) =>
  Math.max(...s.corners.map((c) => c.y)) - Math.min(...s.corners.map((c) => c.y));

/** The checks every view's names pass: all there, none covering another or the island, on screen. */
function expectCalm(names: Shown[], islandBox: Point[], size: { w: number; h: number }): void {
  // Rows A to I down the west side, columns 1 to 10 along the south side: each once.
  expect(names.map((n) => n.text).sort()).toEqual(
    [..."ABCDEFGHI", ..."12345678910".match(/10|\d/g)!].sort(),
  );
  for (const a of names) {
    for (const b of names) {
      if (a !== b) expect(overlap(a.corners, b.corners), `${a.text} and ${b.text}`).toBe(false);
    }
    expect(overlap(a.corners, islandBox), `${a.text} on the island`).toBe(false);
    for (const c of a.corners) {
      expect(c.x, `${a.text} across`).toBeGreaterThanOrEqual(0);
      expect(c.x, `${a.text} across`).toBeLessThanOrEqual(size.w);
      expect(c.y, `${a.text} down`).toBeGreaterThanOrEqual(0);
      expect(c.y, `${a.text} down`).toBeLessThanOrEqual(size.h);
    }
  }
  // Letters outside the island's west edge, numbers outside its south edge: corners NW, NE, SE, SW.
  const [nw, , se, sw] = islandBox;
  const middle = {
    x: islandBox.reduce((t, c) => t + c.x, 0) / 4,
    y: islandBox.reduce((t, c) => t + c.y, 0) / 4,
  };
  /** Which side of the line from a to b a point is on: the sign of their cross product. */
  const side = (a: Point, b: Point, p: Point) =>
    Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
  for (const n of names) {
    const [a, b] = /[A-Z]/.test(n.text) ? [nw, sw] : [sw, se];
    for (const c of n.corners) {
      expect(side(a, b, c), `${n.text} off the island's edge`).toBe(-side(a, b, middle));
    }
  }
}

describe.each(Object.entries(SIZES))("the names along the edges at Fit, %s", (_, size) => {
  it("in the Plan: all there, none covering another or the island, each on the canvas", () => {
    const s = showIsland(size);
    const names = planNames(s);
    expectCalm(names, planIsland(s.vp, size), size);
  });

  it("in Iso: the same, the far letters smaller than the near ones", async () => {
    const s = showIsland(size);
    await s.vp.setView("3d");
    const scene = s.scene();
    if (!scene) throw new Error("no 3D scene");
    s.vp.fit();
    const names = scene.edgeNamesOnScreen();
    expectCalm(names, sceneIsland(scene, size), size);
    const letter = (t: string) => names.find((n) => n.text === t)!;
    expect(heightOf(letter("A"))).toBeLessThan(heightOf(letter("I")));
  });

  it("zoomed in to a few areas across, none shows, in either view", async () => {
    const s = showIsland(size);
    for (let i = 0; i < 8; i++) s.vp.zoomStep(1);
    expect(planNames(s)).toEqual([]);
    await s.vp.setView("3d");
    const scene = s.scene();
    if (!scene) throw new Error("no 3D scene");
    for (let i = 0; i < 8; i++) s.vp.zoomStep(1);
    expect(scene.edgeNamesOnScreen()).toEqual([]);
    expect(scene.areaFade()).toBe(0);
  });
});
