// The host's lines in the viewport, with fakes: a grid's lines one CSS pixel wide on whole pixels and
// fainter on small cells, areas with dashed lines and labels, drawn on the layer over the plan
// without drawing the plan again; the area under the pointer alone; and the same lines handed to
// the 3D scene, which picks the area under the pointer.

import { AREA_LOOK, DEFAULT_AREA_LOOK, type MapArea, type PlacedLabel } from "@glade/render";
import { beforeEach, describe, expect, it } from "vitest";
import {
  defaultAreaNames,
  drawActiveArea,
  drawEdgeLabels,
  drawFaintAreas,
  drawGridLines,
  faintAreaColor,
  gridColor,
} from "../src/map-lines";
import type { FitRoom } from "../src/plan-camera";
import { createViewport } from "../src/viewport";
import {
  doc,
  FakeScene,
  fakeCanvas,
  fakeCanvases,
  fakeFrames,
  fakeMap,
  load3d,
  planCalls,
} from "./fakes";

beforeEach(() => {
  planCalls.length = 0;
  FakeScene.made = [];
});

const yard = fakeMap({ plan: true, scene: true, grids: true });
const space = yard.space;
/** A recording context, typed as a canvas's. */
const recorder = () => {
  const { ctx } = fakeCanvas();
  return { ctx, as: ctx as unknown as CanvasRenderingContext2D };
};
const color = { color: "10,20,30", alpha: 0.5 };

describe("a grid's lines on the plan", () => {
  it("are one CSS pixel wide, on whole device pixels, across the visible box", () => {
    const { ctx, as } = recorder();
    const screen = { scale: 40, ox: 0.25, oy: 0 };
    drawGridLines(as, space, "tile", { x: 0, y: 0, w: 2, h: 1 }, screen, 2, color);
    expect(ctx.ops).toEqual([
      "beginPath",
      "moveTo 0,0",
      "lineTo 0,40",
      "moveTo 40,0",
      "lineTo 40,40",
      "moveTo 80,0",
      "lineTo 80,40",
      "moveTo 0.25,0",
      "lineTo 80.25,0",
      "moveTo 0.25,40",
      "lineTo 80.25,40",
      "stroke rgba(10,20,30,0.5) 2 []",
    ]);
  });

  it("sit in the middle of a pixel when one device pixel wide", () => {
    const { ctx, as } = recorder();
    drawGridLines(
      as,
      space,
      "tile",
      { x: 0, y: 0, w: 1, h: 1 },
      { scale: 20, ox: 10.2, oy: 0 },
      1,
      color,
    );
    expect(ctx.ops[1]).toBe("moveTo 10.5,0");
  });

  it("are fainter on small cells, and not drawn on cells too small to see", () => {
    const { ctx, as } = recorder();
    drawGridLines(
      as,
      space,
      "tile",
      { x: 0, y: 0, w: 4, h: 4 },
      { scale: 6, ox: 0, oy: 0 },
      1,
      color,
    );
    expect(ctx.ops.at(-1)).toBe("stroke rgba(10,20,30,0.25) 1 []");
    const tiny = recorder();
    drawGridLines(tiny.as, space, "tile", space.bounds, { scale: 2, ox: 0, oy: 0 }, 1, color);
    expect(tiny.ctx.ops).toEqual([]);
  });

  it("follow a grid half a tile off the tiles: blocks", () => {
    const { ctx, as } = recorder();
    drawGridLines(
      as,
      space,
      "block",
      { x: 0, y: 0, w: 2, h: 1 },
      { scale: 20, ox: 0, oy: 0 },
      1,
      color,
    );
    expect(ctx.ops.filter((o) => o.startsWith("moveTo"))).toEqual([
      "moveTo 10.5,0",
      "moveTo 30.5,0",
      "moveTo 0,10.5",
    ]);
  });

  it("take their colour from the map's snap grid, else its first, else a soft grey", () => {
    expect(gridColor(yard, "block")).toEqual({ color: "40,50,60", alpha: 0.25 });
    expect(gridColor(yard, "area")).toEqual({ color: "10,20,30", alpha: 0.5 });
    expect(gridColor(fakeMap({ plan: true, scene: false }), "tile")).toEqual({
      color: "20,20,20",
      alpha: 0.35,
    });
  });
});

describe("areas on the plan", () => {
  const area: MapArea = { column: 1, row: 0, box: { x: 16, y: 0, w: 16, h: 16 } };

  it("draw every area's line thin and faint, each side once, on whole pixels", () => {
    const { ctx, as } = recorder();
    // 10 device px a tile on a 2x screen: 16 tiles are 160 device px.
    drawFaintAreas(as, space, "area", space.bounds, { scale: 10, ox: 0, oy: 0 }, 2, 1, color, 1);
    expect(ctx.ops.at(-1)).toBe("stroke rgba(10,20,30,0.5) 2 []");
    // 3 x 2 areas: 3 lines across of 3 pieces each, 4 down of 2 pieces each, shared sides once.
    expect(ctx.ops.filter((o) => o.startsWith("moveTo"))).toHaveLength(3 * 3 + 4 * 2);
    expect(ctx.ops).toContain("moveTo 160,0");
  });

  it("fade the faint lines as told, and draw none once faded out", () => {
    const { ctx, as } = recorder();
    const screen = { scale: 10, ox: 0, oy: 0 };
    drawFaintAreas(as, space, "area", space.bounds, screen, 1, 1, color, 0.5);
    expect(ctx.ops.at(-1)).toBe("stroke rgba(10,20,30,0.25) 1 []");
    const none = recorder();
    drawFaintAreas(none.as, space, "area", space.bounds, screen, 1, 1, color, 0);
    expect(none.ctx.ops).toEqual([]);
  });

  it("name them along the edges, where they lie on the ground, faded as told", () => {
    const { ctx, as } = recorder();
    const labels: PlacedLabel[] = [
      { text: "A", edge: "west", along: 8, aspect: 1, x: -3, y: 8, w: 2, h: 2 },
      { text: "1", edge: "south", along: 8, aspect: 1, x: 8, y: 33, w: 2, h: 2 },
    ];
    // 20 device px a tile on a 2x screen, the map 4 px right: 10 CSS px a tile.
    drawEdgeLabels(as, labels, { scale: 20, ox: 8, oy: 0 }, 2, DEFAULT_AREA_LOOK, 0.5);
    expect(ctx.texts).toEqual([
      {
        text: "A",
        x: -26,
        y: 80,
        font: "900 16px system-ui, sans-serif",
        fill: "rgba(255,255,255,0.425)",
      },
      {
        text: "1",
        x: 84,
        y: 330,
        font: "900 16px system-ui, sans-serif",
        fill: "rgba(255,255,255,0.425)",
      },
    ]);
    const none = recorder();
    drawEdgeLabels(none.as, labels, { scale: 20, ox: 8, oy: 0 }, 2, DEFAULT_AREA_LOOK, 0);
    expect(none.ctx.ops).toEqual([]);
  });

  it("show the area under the pointer with a dashed line inside its edge, a faint fill, and its name", () => {
    const { ctx, as } = recorder();
    const look = { ...DEFAULT_AREA_LOOK, line: "#102030", unit: 2 };
    drawActiveArea(as, area, { scale: 12, ox: 0, oy: 8 }, 2, look, "Area A2");
    // In CSS px: 16 tiles at 12 device px a tile on a 2x screen is 96 px; the line 5 px, inside,
    // its corners rounded 10 px at 2 px a pixel.
    expect(ctx.ops.slice(0, 4)).toEqual([
      "beginPath",
      "roundRect 98.5,6.5,91,91,20",
      "fill rgba(16,32,48,0.08)",
      "stroke rgba(16,32,48,0.95) 5 [14,10]",
    ]);
    // Its name is a pill over its top line, near its left corner, whatever room it has.
    // Text 42 px wide here, plus 10 px each side; 18 px high plus 2 each way, all at 2 px a pixel.
    expect(ctx.ops.slice(4, 8)).toEqual([
      "beginPath",
      "roundRect 112,-22,82,44,22",
      "fill #3d3632",
      "fillText Area A2",
    ]);
  });

  it("are named with a letter for the row and a number for the column, unless the game names them", () => {
    expect(defaultAreaNames.area(2, 2)).toBe("Area C3");
    expect(defaultAreaNames.area(1, 0)).toBe("Area A2");
  });

  it("are faint in the map's first grid colour", () => {
    expect(faintAreaColor(yard)).toEqual({ color: "10,20,30", alpha: AREA_LOOK.faint.alpha });
  });
});

/** The yard in a 400 × 300 view; `room`: what the page's parts take along its edges. */
function setup(map = yard, room?: FitRoom, size = { w: 400, h: 300 }) {
  const frames = fakeFrames();
  const parts = fakeCanvases();
  const vp = createViewport(parts.canvases, {
    requestFrame: frames.requestFrame,
    cancelFrame: frames.cancelFrame,
    load3d,
    fitRoom: room && (() => room),
  });
  vp.resize(size, 1);
  vp.show(map, doc);
  let now = 0;
  const step = () => frames.step((now += 16));
  step();
  const overlay = parts.hover.ctx;
  return { vp, step, overlay };
}

/** The labels the layer over the plan drew since `from`. */
const labels = (ops: string[], from = 0) => ops.slice(from).filter((o) => o.startsWith("fillText"));

describe("the viewport's lines", () => {
  it("are drawn over the plan on their own layer, without drawing the plan again", () => {
    const { vp, step, overlay } = setup();
    const plans = planCalls.length;
    const clears = overlay.clears;
    vp.setLines({ grid: "tile", areas: "none" });
    step();
    expect(planCalls).toHaveLength(plans);
    expect(overlay.clears).toBe(clears + 1);
    expect(overlay.ops.at(-1)).toMatch(/^stroke rgba\(10,20,30,0\.\d+\) 1 \[\]$/);
  });

  it("change only when what shows changes", () => {
    const { vp, step, overlay } = setup();
    vp.setLines({ grid: "tile", areas: "none" });
    step();
    const clears = overlay.clears;
    vp.setLines({ grid: "tile", areas: "none" });
    step();
    expect(overlay.clears).toBe(clears);
    vp.setLines({ grid: null, areas: "none" });
    step();
    expect(overlay.clears).toBe(clears + 1);
    expect(overlay.ops.slice(-1)).not.toContain("stroke");
  });

  it("show every area's faint line and their names along the edges, in the game's words", () => {
    const { vp, step, overlay } = setup();
    const from = overlay.ops.length;
    const names = {
      column: (c: number) => `c${c}`,
      row: (r: number) => `r${r}`,
      area: () => "Zone",
    };
    vp.setLines({ grid: null, areas: "all", areaNames: names });
    step();
    // Rows down the west side, then columns along the south side; no pill without a pointer.
    expect(labels(overlay.ops, from)).toEqual([
      "fillText r0",
      "fillText r1",
      "fillText c0",
      "fillText c1",
      "fillText c2",
    ]);
    expect(overlay.ops.slice(from)).toContain(
      `stroke rgba(10,20,30,${AREA_LOOK.faint.alpha}) 1 []`,
    );
    vp.setHover({ x: 20, y: 3 });
    step();
    expect(labels(overlay.ops).at(-1)).toBe("fillText Zone");
  });

  it("name the area under the pointer in its pill among them all, and its line stronger", () => {
    const { vp, step, overlay } = setup();
    vp.setLines({ grid: null, areas: "all" });
    vp.setHover({ x: 20, y: 3 });
    const from = overlay.ops.length;
    step();
    const drawn = labels(overlay.ops, from);
    expect(drawn.filter((l) => l.startsWith("fillText Area"))).toEqual(["fillText Area A2"]);
    expect(overlay.ops.slice(from)).toContain("stroke rgba(249,226,96,0.95) 2.5 [7,5]");
  });

  it("lay the names on the ground outside the map: letters left of it, numbers below it", () => {
    const { vp, step, overlay } = setup();
    vp.setLines({ grid: null, areas: "all" });
    step();
    const cam = vp.planCamera();
    if (!cam) throw new Error("no plan camera");
    // The map's edges on screen (400 x 300 CSS px, one device px each).
    const left = 200 - cam.cx * cam.pxPerUnit;
    const bottom = 150 + (30 - cam.cy) * cam.pxPerUnit;
    const texts = overlay.texts.filter((t) => /^[A-Z0-9]+$/.test(t.text)).slice(-5);
    expect(texts.map((t) => t.text)).toEqual(["A", "B", "1", "2", "3"]);
    for (const t of texts.slice(0, 2)) expect(t.x).toBeLessThan(left);
    for (const t of texts.slice(2)) expect(t.y).toBeGreaterThan(bottom);
  });

  it("fade the faint lines and the names as the view closes in to a few areas, but keep the pill", () => {
    const { vp, step, overlay } = setup();
    vp.setLines({ grid: null, areas: "all" });
    vp.setHover({ x: 20, y: 3 });
    // 400 CSS px across at 40 px a tile: 10 tiles, under one area across.
    vp.setPlanCamera({ cx: 20, cy: 8, pxPerUnit: 40 });
    const from = overlay.ops.length;
    step();
    expect(labels(overlay.ops, from)).toEqual(["fillText Area A2"]);
    expect(overlay.ops.slice(from).some((o) => o.startsWith("stroke rgba(10,20,30"))).toBe(false);
  });

  it("show only the area under the pointer, following it, and none once it leaves", () => {
    const { vp, step, overlay } = setup();
    vp.setLines({ grid: null, areas: "pointer" });
    let from = overlay.ops.length;
    step();
    expect(labels(overlay.ops, from)).toEqual([]);
    vp.setHover({ x: 20, y: 3 });
    from = overlay.ops.length;
    step();
    expect(labels(overlay.ops, from)).toEqual(["fillText Area A2"]);
    vp.setHover({ x: 3, y: 20 });
    from = overlay.ops.length;
    step();
    expect(labels(overlay.ops, from)).toEqual(["fillText Area B1"]);
    vp.setHover(null);
    from = overlay.ops.length;
    step();
    expect(labels(overlay.ops, from)).toEqual([]);
  });

  it("skip a grid or areas the map doesn't have", () => {
    const { vp, step, overlay } = setup(fakeMap({ plan: true, scene: true }));
    const from = overlay.ops.length;
    vp.setLines({ grid: "rock", areas: "all" });
    step();
    expect(overlay.ops.slice(from)).toEqual([]);
  });

  it("redraw in a new look, and only when it changed", () => {
    const { vp, step, overlay } = setup();
    vp.setLines({ grid: null, areas: "all" });
    vp.setHover({ x: 20, y: 3 });
    step();
    let clears = overlay.clears;
    vp.setAreaLook({ ...DEFAULT_AREA_LOOK });
    step();
    expect(overlay.clears).toBe(clears);
    const from = overlay.ops.length;
    vp.setAreaLook({ ...DEFAULT_AREA_LOOK, line: "#010203" });
    step();
    clears += 1;
    expect(overlay.clears).toBe(clears);
    expect(overlay.ops.slice(from)).toContain("fill rgba(1,2,3,0.08)");
  });
});

describe("Fit, with the names along the edges", () => {
  /** The map's box on screen, and the names', in CSS px, as the layer over the plan drew them. */
  function onScreen(vp: ReturnType<typeof setup>["vp"], size: { w: number; h: number }) {
    const cam = vp.planCamera();
    if (!cam) throw new Error("no plan camera");
    const x = (v: number) => size.w / 2 + (v - cam.cx) * cam.pxPerUnit;
    const y = (v: number) => size.h / 2 + (v - cam.cy) * cam.pxPerUnit;
    return { cam, map: { x0: x(0), y0: y(0), x1: x(40), y1: y(30) } };
  }

  it("frames the map and its names while they show, and only the map when they don't", () => {
    const { vp, step } = setup();
    const before = vp.planCamera();
    vp.setLines({ grid: null, areas: "all" });
    step();
    const framed = vp.planCamera();
    expect(framed?.pxPerUnit).toBeLessThan(before?.pxPerUnit ?? 0);
    vp.setLines({ grid: null, areas: "pointer" });
    expect(vp.planCamera()).toEqual(before);
    vp.fit();
    expect(vp.planCamera()).toEqual(before);
  });

  it("keeps the map and its names clear of the page's parts along every edge", () => {
    const room = { top: 60, right: 90, bottom: 40, left: 30 };
    const { vp, step, overlay } = setup(yard, room);
    vp.setLines({ grid: null, areas: "all" });
    vp.fit();
    step();
    const { map } = onScreen(vp, { w: 400, h: 300 });
    expect(map.x0).toBeGreaterThanOrEqual(room.left);
    expect(map.x1).toBeLessThanOrEqual(400 - room.right);
    expect(map.y0).toBeGreaterThanOrEqual(room.top);
    expect(map.y1).toBeLessThanOrEqual(300 - room.bottom);
    // Each name, round the middle it is drawn at, half its height and half its width each way.
    const names = overlay.texts.slice(-5);
    expect(names.map((t) => t.text)).toEqual(["A", "B", "1", "2", "3"]);
    for (const t of names) {
      const px = parseFloat(t.font.split(" ")[1]);
      const half = Math.max(px, t.text.length * 6) / 2;
      expect(t.x - half).toBeGreaterThanOrEqual(room.left);
      expect(t.x + half).toBeLessThanOrEqual(400 - room.right);
      expect(t.y - px / 2).toBeGreaterThanOrEqual(room.top);
      expect(t.y + px / 2).toBeLessThanOrEqual(300 - room.bottom);
    }
  });

  it("shows the map and its names in the part the page's parts leave free, as if it were the view", () => {
    const named = (room?: FitRoom, size?: { w: number; h: number }) => {
      const { vp, step } = setup(yard, room, size);
      vp.setLines({ grid: null, areas: "all" });
      step();
      const cam = vp.planCamera();
      if (!cam) throw new Error("no plan camera");
      return cam;
    };
    // 30 in from the left, 90 from the right, 60 from the top, 40 from the bottom: 280 × 200 free.
    const cam = named({ top: 60, right: 90, bottom: 40, left: 30 });
    const alone = named(undefined, { w: 280, h: 200 });
    expect(cam.pxPerUnit).toBeCloseTo(alone.pxPerUnit);
    // The map's middle as far off the free part's middle as off the middle of a view that size.
    expect(200 + (20 - cam.cx) * cam.pxPerUnit).toBeCloseTo(
      30 + 140 + (20 - alone.cx) * alone.pxPerUnit,
    );
    expect(150 + (15 - cam.cy) * cam.pxPerUnit).toBeCloseTo(
      60 + 100 + (15 - alone.cy) * alone.pxPerUnit,
    );
  });

  it("takes the whole view while the names don't show, as without the page's parts", () => {
    const room = { top: 60, right: 90, bottom: 40, left: 30 };
    const { vp, step } = setup(yard, room);
    expect(vp.planCamera()).toEqual(setup().vp.planCamera());
    vp.setLines({ grid: null, areas: "all" });
    step();
    vp.setLines({ grid: null, areas: "pointer" });
    step();
    expect(vp.planCamera()).toEqual(setup().vp.planCamera());
  });

  it("takes the whole view a way where the page's parts would leave too little of it", () => {
    const named = (room?: FitRoom) => {
      const { vp, step } = setup(yard, room);
      vp.setLines({ grid: null, areas: "all" });
      step();
      return vp.planCamera();
    };
    expect(named({ top: 0, right: 300, bottom: 0, left: 0 })).toEqual(named());
  });

  it("in Iso, shows the map and its names in the part the page's parts leave free", async () => {
    const room = { top: 60, right: 100, bottom: 30, left: 20 };
    const { vp } = setup(yard, room);
    await vp.setView("3d");
    const scene = FakeScene.made.at(-1);
    vp.fit();
    // Without the names, the whole picture.
    expect(scene?.stage.framedIn).toEqual({ x0: -1, x1: 1, y0: -1, y1: 1 });
    vp.setLines({ grid: null, areas: "all" });
    vp.fit();
    const part = scene?.stage.framedIn;
    // From -1 to 1 across the picture and up it: 20 px in from the left is -0.9, and so on.
    expect(part?.x0).toBeCloseTo(-0.9);
    expect(part?.x1).toBeCloseTo(0.5);
    expect(part?.y0).toBeCloseTo(-0.8);
    expect(part?.y1).toBeCloseTo(0.6);
  });

  it("follows the names as they come and go only while the view is as Fit left it", () => {
    const { vp, step } = setup();
    const fit = vp.planCamera();
    vp.drag("pan", 10, 0, { x: 200, y: 150 });
    const moved = vp.planCamera();
    vp.setLines({ grid: null, areas: "all" });
    step();
    expect(vp.planCamera()).toEqual(moved);
    expect(vp.planCamera()).not.toEqual(fit);
  });
});

describe("the viewport's lines in 3D", () => {
  async function in3d() {
    const s = setup();
    await s.vp.setView("3d");
    const scene = FakeScene.made[0];
    return { ...s, scene };
  }

  it("go to the scene: the grid with its colour, and every area with its names and look", async () => {
    const { vp, scene } = await in3d();
    expect(scene.lines).toEqual({ grid: null, areas: null });
    vp.setLines({ grid: "block", areas: "all" });
    expect(scene.lines?.grid).toEqual({ grid: "block", color: { color: "40,50,60", alpha: 0.25 } });
    expect(scene.lines?.areas?.all).toEqual({ grid: "area", color: faintAreaColor(yard) });
    expect(scene.lines?.areas?.active).toBeNull();
    expect(scene.lines?.areas?.look).toEqual(DEFAULT_AREA_LOOK);
    expect(scene.lines?.areas?.names.area(1, 1)).toBe("Area B2");
  });

  it("with every area showing, name the area under the pointer too", async () => {
    const { vp, step, scene } = await in3d();
    vp.setLines({ grid: null, areas: "all" });
    vp.setPointer({ x: 200, y: 50 });
    step();
    expect(scene.lines?.areas?.active).toEqual({
      column: 1,
      row: 0,
      box: { x: 16, y: 0, w: 16, h: 16 },
    });
    expect(scene.lines?.areas?.all?.grid).toBe("area");
  });

  it("go to the scene when it starts, if they were asked for before", async () => {
    const { vp } = setup();
    vp.setLines({ grid: "tile", areas: "none" });
    await vp.setView("3d");
    expect(FakeScene.made[0].lines?.grid?.grid).toBe("tile");
  });

  it("show the area under the pointer, picked once a frame when the pointer moved", async () => {
    const { vp, step, scene } = await in3d();
    vp.setLines({ grid: null, areas: "pointer" });
    vp.setPointer({ x: 200, y: 50 });
    step();
    expect(scene.calls).toContain("pick 200,50");
    expect(scene.lines?.areas?.active).toMatchObject({ column: 1, row: 0 });
    expect(scene.lines?.areas?.all).toBeNull();
    // Within the same area: no new lines. A frame without a move: no new pick.
    const told = scene.calls.filter((c) => c === "lines").length;
    vp.setPointer({ x: 210, y: 60 });
    step();
    step();
    expect(scene.calls.filter((c) => c === "lines")).toHaveLength(told);
    expect(scene.calls.filter((c) => c.startsWith("pick"))).toHaveLength(2);
    vp.setPointer(null);
    step();
    expect(scene.lines?.areas).toBeNull();
  });

  it("send a new look to the scene", async () => {
    const { vp, scene } = await in3d();
    vp.setLines({ grid: null, areas: "all" });
    vp.setAreaLook({ ...DEFAULT_AREA_LOOK, unit: 0.8 });
    expect(scene.lines?.areas?.look.unit).toBe(0.8);
  });
});
