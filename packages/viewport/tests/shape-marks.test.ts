// A select tool's shape on the ground (docs/planner/screen.md, Select): drawn over the map with a
// dashed edge in the selected colour, over a pale line, and a faint fill, in the Plan by its camera
// and in 3D on the ground under each point; and the things it touches: every thing that shows whose
// footprint meets it (inside it, across its edge, or round it), never one on a hidden layer.

import type { Doc, Entity } from "@glade/core";
import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_HIGHLIGHT_LOOK } from "../src/pick-things";
import {
  densify,
  drawShapeMarks,
  insideOutline,
  outlineTouchesBox,
  sameShape,
  SHAPE_DASH,
  SHAPE_LINE,
  type GroundShape,
} from "../src/shape-marks";
import { createViewport, type ShownMap } from "../src/viewport";
import {
  doc as emptyDoc,
  FakeScene,
  fakeCanvas,
  fakeCanvases,
  fakeFrames,
  fakeMap,
  fakePath,
  load3d,
} from "./fakes";

beforeEach(() => {
  FakeScene.made = [];
});

const BLUE = DEFAULT_HIGHLIGHT_LOOK.selected;
const strokes = (ops: string[]) => ops.filter((o) => o.startsWith("stroke"));

/** A square from (x0, y0) to (x1, y1). */
const square = (x0: number, y0: number, x1: number, y1: number): GroundShape => ({
  outline: [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ],
});

describe("whether a shape touches a footprint", () => {
  const box = { x: 10, y: 10, w: 2, h: 1 };

  it("does when the footprint is inside it, across its edge, or holds it", () => {
    expect(outlineTouchesBox(square(0, 0, 20, 20).outline, box)).toBe(true);
    expect(outlineTouchesBox(square(11, 0, 30, 30).outline, box)).toBe(true);
    expect(outlineTouchesBox(square(10.5, 10.2, 11, 10.8).outline, box)).toBe(true);
    // An edge that only crosses it, both ends outside.
    expect(
      outlineTouchesBox(
        [
          { x: 0, y: 10.5 },
          { x: 30, y: 10.5 },
          { x: 30, y: 40 },
        ],
        box,
      ),
    ).toBe(true);
  });

  it("doesn't when it stays clear, even round a corner", () => {
    expect(outlineTouchesBox(square(0, 0, 9, 9).outline, box)).toBe(false);
    // An L round the footprint, not over it.
    const l = [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 20, y: 9 },
      { x: 9, y: 9 },
      { x: 9, y: 20 },
      { x: 0, y: 20 },
    ];
    expect(outlineTouchesBox(l, box)).toBe(false);
  });

  it("a press that hasn't moved touches the footprint it is on", () => {
    expect(outlineTouchesBox(square(10.5, 10.5, 10.5, 10.5).outline, box)).toBe(true);
    expect(outlineTouchesBox(square(5, 5, 5, 5).outline, box)).toBe(false);
  });

  it("agrees with sampling: touches when some point of the footprint is inside", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({ x: fc.integer({ min: 0, max: 20 }), y: fc.integer({ min: 0, max: 20 }) }),
          { minLength: 3, maxLength: 8 },
        ),
        (outline) => {
          // Points of the footprint, on a fine grid: any inside means it touches.
          let some = false;
          for (let i = 0; i <= 8 && !some; i++)
            for (let j = 0; j <= 4 && !some; j++)
              some = insideOutline({ x: 10 + i / 4 + 0.01, y: 10 + j / 4 + 0.01 }, outline);
          if (some) expect(outlineTouchesBox(outline, box)).toBe(true);
        },
      ),
    );
  });
});

describe("drawing a shape", () => {
  it("is a faint blue fill, a pale line, then the blue dashes, round the closed outline", () => {
    const ctx = fakeCanvas().ctx;
    const points = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
    ];
    drawShapeMarks(
      ctx as unknown as CanvasRenderingContext2D,
      points,
      DEFAULT_HIGHLIGHT_LOOK,
      1,
      fakePath,
    );
    expect(ctx.ops[0]).toBe(`fill ${BLUE} [M 0,0 L 10,0 L 10,5 L 0,0]`);
    const lines = strokes(ctx.ops);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^stroke rgba\(255,255,255,0\.7\) 4 \[\] /);
    expect(lines[1]).toBe(
      `stroke ${BLUE} ${SHAPE_LINE} [${SHAPE_DASH.join(",")}] [M 0,0 L 10,0 L 10,5 L 0,0]`,
    );
  });

  it("breaks the edge where a point can't be put on screen, and fills nothing then", () => {
    const ctx = fakeCanvas().ctx;
    drawShapeMarks(
      ctx as unknown as CanvasRenderingContext2D,
      [{ x: 0, y: 0 }, { x: 10, y: 0 }, null, { x: 5, y: 5 }, { x: 0, y: 5 }],
      DEFAULT_HIGHLIGHT_LOOK,
      2,
      fakePath,
    );
    expect(ctx.ops.some((o) => o.startsWith("fill"))).toBe(false);
    expect(strokes(ctx.ops)[1]).toContain("[M 0,0 L 20,0 M 10,10 L 0,10 L 0,0]");
  });

  it("is cut into pieces no longer than a step, so in 3D it follows the land", () => {
    const cut = densify(square(0, 0, 3, 1).outline, 1);
    expect(cut).toHaveLength(8);
    expect(cut.slice(0, 4)).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
    ]);
  });

  it("is the same shape when its points are", () => {
    expect(sameShape(square(0, 0, 1, 1), square(0, 0, 1, 1))).toBe(true);
    expect(sameShape(square(0, 0, 1, 1), square(0, 0, 1, 2))).toBe(false);
    expect(sameShape(null, null)).toBe(true);
  });
});

/** A thing on tile (x, y), w × h tiles. */
const thing = (id: string, x: number, y: number, w = 2, h = 1): Entity => ({
  id,
  type: id,
  x,
  y,
  w,
  h,
});

/** The yard: a chair, a table and a far thing on `things`, a lamp on `lamps`. */
const doc: Doc = {
  ...emptyDoc,
  layers: {
    things: {
      kind: "entities",
      items: {
        chair: thing("chair", 4, 6),
        table: thing("table", 20, 10, 4, 3),
        far: thing("far", 30, 20),
      },
    },
    lamps: { kind: "entities", items: { lamp: thing("lamp", 10, 20) } },
  },
};

function yard(): ShownMap {
  const map = fakeMap({ plan: true, scene: true, grids: true });
  return {
    ...map,
    ui: {
      ...map.ui,
      layerNames: () => [
        { id: "things", label: "Things", default: true },
        { id: "lamps", label: "Lamps", default: true },
      ],
    },
    locate: (_g: unknown, _d: unknown, _layer: string, t: Entity) => [
      { grid: "tile", x: t.x, y: t.y, w: t.w ?? 2, h: t.h ?? 1 },
    ],
  } as unknown as ShownMap;
}

function setup() {
  const frames = fakeFrames();
  const parts = fakeCanvases();
  const vp = createViewport(parts.canvases, {
    requestFrame: frames.requestFrame,
    cancelFrame: frames.cancelFrame,
    load3d,
    makePath: fakePath,
  });
  vp.resize({ w: 400, h: 300 }, 1);
  vp.show(yard(), doc);
  vp.setPlanCamera({ cx: 20, cy: 15, pxPerUnit: 10 });
  let now = 0;
  const step = () => frames.step((now += 16));
  step();
  return { vp, step, parts };
}

describe("a shape on the viewport", () => {
  it("finds the things of the layers asked whose footprints it touches", () => {
    const { vp } = setup();
    const shape = square(5, 5, 21, 25);
    expect(vp.thingsIn(shape, ["things", "lamps"])).toEqual([
      { layer: "things", id: "chair" },
      { layer: "things", id: "table" },
      { layer: "lamps", id: "lamp" },
    ]);
    expect(vp.thingsIn(shape, ["things"])).toHaveLength(2);
  });

  it("leaves out the things on a hidden layer", () => {
    const { vp } = setup();
    vp.setLayers({ things: true, lamps: false });
    expect(vp.thingsIn(square(0, 0, 40, 30), ["things", "lamps"]).map((t) => t.id)).toEqual([
      "chair",
      "table",
      "far",
    ]);
  });

  it("shows over the Plan where its camera puts it, and goes with null", () => {
    const { vp, step, parts } = setup();
    vp.setShape(square(1, 2, 3, 4));
    step();
    expect(strokes(parts.marks.ctx.ops).at(-1)).toBe(
      `stroke ${BLUE} ${SHAPE_LINE} [${SHAPE_DASH.join(",")}] [M 10,20 L 30,20 L 30,40 L 10,40 L 10,20]`,
    );
    const clears = parts.marks.ctx.clears;
    const drawn = strokes(parts.marks.ctx.ops).length;
    vp.setShape(square(1, 2, 3, 4));
    step();
    expect(parts.marks.ctx.clears).toBe(clears);
    vp.setShape(null);
    step();
    expect(parts.marks.ctx.clears).toBe(clears + 1);
    expect(strokes(parts.marks.ctx.ops)).toHaveLength(drawn);
  });

  it("shows in 3D on the ground under its points, a tile apart, following the camera", async () => {
    const { vp, step, parts } = setup();
    await vp.setView("3d");
    const scene = FakeScene.made.at(-1)!;
    vp.setShape(square(1, 2, 3, 4));
    step();
    const asked = scene.groundAsks.at(-1)!;
    expect(asked).toHaveLength(8);
    expect(asked.every((b) => b.w === 0 && b.h === 0)).toBe(true);
    expect(strokes(parts.marks.ctx.ops).at(-1)).toContain("[M 10,20 L 20,20 L 30,20");
    const n = scene.groundAsks.length;
    scene.view = 1;
    step();
    step();
    expect(scene.groundAsks.length).toBeGreaterThan(n);
  });
});
