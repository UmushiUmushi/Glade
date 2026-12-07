// The host's lines in the viewport, with fakes: a grid's lines one CSS pixel wide on whole pixels and
// fainter on small cells, areas with dashed lines and labels, drawn on the layer over the plan
// without drawing the plan again; the area under the pointer alone; and the same lines handed to
// the 3D scene, which picks the area under the pointer.

import { DEFAULT_AREA_LOOK, type MapArea } from "@glade/render";
import { beforeEach, describe, expect, it } from "vitest";
import {
  defaultAreaLabel,
  drawAreas,
  drawGridLines,
  gridColor,
  shownAreas,
} from "../src/map-lines";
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
  const areas: MapArea[] = [
    { column: 0, row: 0, box: { x: 0, y: 0, w: 16, h: 16 } },
    { column: 1, row: 0, box: { x: 16, y: 0, w: 16, h: 16 } },
  ];

  it("are boxes with a dashed line inside their edge, a faint fill, and their labels", () => {
    const { ctx, as } = recorder();
    const look = { ...DEFAULT_AREA_LOOK, line: "#102030", unit: 2 };
    drawAreas(as, areas, { scale: 12, ox: 0, oy: 8 }, 2, look, defaultAreaLabel);
    // In CSS px: 16 tiles at 12 device px a tile on a 2x screen is 96 px; the line 5 px, inside,
    // its corners rounded 10 px at 2 px a pixel.
    expect(ctx.ops.slice(0, 4)).toEqual([
      "beginPath",
      "roundRect 2.5,6.5,91,91,20",
      "fill rgba(16,32,48,0.08)",
      "stroke rgba(16,32,48,0.95) 5 [14,10]",
    ]);
    expect(ctx.ops[5]).toBe("roundRect 98.5,6.5,91,91,20");
    expect(ctx.ops.filter((o) => o.startsWith("fillText"))).toEqual([
      "fillText Area A1",
      "fillText Area B1",
    ]);
    // Each label is a pill over its area's top line, near its left corner.
    // Text 42 px wide here, plus 10 px each side; 18 px high plus 2 each way, all at 2 px a pixel.
    expect(ctx.ops.slice(8, 12)).toEqual([
      "beginPath",
      "roundRect 16,-22,82,44,22",
      "fill #3d3632",
      "fillText Area A1",
    ]);
  });

  it("leave out labels without room: areas narrower on screen than their label", () => {
    const { ctx, as } = recorder();
    // 32 px areas, 82 px labels: the boxes, but no labels.
    drawAreas(
      as,
      areas,
      { scale: 4, ox: 0, oy: 8 },
      2,
      { ...DEFAULT_AREA_LOOK, unit: 2 },
      defaultAreaLabel,
    );
    expect(ctx.ops.filter((o) => o.startsWith("roundRect"))).toEqual([
      "roundRect 2.5,6.5,27,27,13.5",
      "roundRect 34.5,6.5,27,27,13.5",
    ]);
    expect(ctx.ops.filter((o) => o.startsWith("fillText"))).toEqual([]);
  });

  it("draw nothing when there are none", () => {
    const { ctx, as } = recorder();
    drawAreas(as, [], { scale: 4, ox: 0, oy: 0 }, 1, DEFAULT_AREA_LOOK, defaultAreaLabel);
    expect(ctx.ops).toEqual([]);
  });

  it("show every one in a box, the one under the pointer, or none", () => {
    const all = { grid: null, areas: "all" } as const;
    expect(shownAreas(space, "area", all, space.bounds, null)).toHaveLength(6);
    const pointer = { grid: null, areas: "pointer" } as const;
    expect(shownAreas(space, "area", pointer, space.bounds, { x: 20, y: 20 })).toEqual([
      { column: 1, row: 1, box: { x: 16, y: 16, w: 16, h: 14 } },
    ]);
    expect(shownAreas(space, "area", pointer, space.bounds, null)).toEqual([]);
    expect(shownAreas(space, "area", { grid: null, areas: "none" }, space.bounds, null)).toEqual(
      [],
    );
    expect(shownAreas(space, undefined, all, space.bounds, null)).toEqual([]);
  });

  it("are named with a letter for the column and a number for the row, unless the game names them", () => {
    expect(defaultAreaLabel(2, 2)).toBe("Area C3");
  });
});

function setup(map = yard) {
  const frames = fakeFrames();
  const parts = fakeCanvases();
  const vp = createViewport(parts.canvases, {
    requestFrame: frames.requestFrame,
    cancelFrame: frames.cancelFrame,
    load3d,
  });
  vp.resize({ w: 400, h: 300 }, 1);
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

  it("show every area with its label, in the game's words", () => {
    const { vp, step, overlay } = setup();
    const from = overlay.ops.length;
    vp.setLines({ grid: null, areas: "all", areaLabel: (c, r) => `Zone ${c}-${r}` });
    step();
    expect(labels(overlay.ops, from)).toEqual([
      "fillText Zone 0-0",
      "fillText Zone 1-0",
      "fillText Zone 2-0",
      "fillText Zone 0-1",
      "fillText Zone 1-1",
      "fillText Zone 2-1",
    ]);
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
    expect(labels(overlay.ops, from)).toEqual(["fillText Area B1"]);
    vp.setHover({ x: 3, y: 20 });
    from = overlay.ops.length;
    step();
    expect(labels(overlay.ops, from)).toEqual(["fillText Area A2"]);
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

describe("the viewport's lines in 3D", () => {
  async function in3d() {
    const s = setup();
    await s.vp.setView("3d");
    const scene = FakeScene.made[0];
    return { ...s, scene };
  }

  it("go to the scene: the grid with its colour, and every area with its label and look", async () => {
    const { vp, scene } = await in3d();
    expect(scene.lines).toEqual({ grid: null, areas: null });
    vp.setLines({ grid: "block", areas: "all" });
    expect(scene.lines?.grid).toEqual({ grid: "block", color: { color: "40,50,60", alpha: 0.25 } });
    expect(scene.lines?.areas?.list).toHaveLength(6);
    expect(scene.lines?.areas?.look).toEqual(DEFAULT_AREA_LOOK);
    expect(scene.lines?.areas?.label(1, 1)).toBe("Area B2");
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
    expect(scene.lines?.areas?.list.map((a) => [a.column, a.row])).toEqual([[1, 0]]);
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
