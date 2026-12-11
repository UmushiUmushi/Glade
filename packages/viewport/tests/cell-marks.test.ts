// The cells a paint tool marks (docs/planner/behaviour.md, Paint tools): an outline round them in
// the hover colour, over a soft dark line, on the canvas over the map, in the Plan by its camera
// and in 3D where the scene puts the ground under each cell; a stroke under way fills its cells
// too, as one shape. Drawn again only when they, the map or the view change.

import { describe, expect, it } from "vitest";
import {
  CELL_FILL_ALPHA,
  CELL_HALO,
  CELL_LINE,
  drawCellMarks,
  planQuads,
  sameMarks,
  type CellMarks,
} from "../src/cell-marks";
import { DEFAULT_HIGHLIGHT_LOOK } from "../src/pick-things";
import { createViewport } from "../src/viewport";
import {
  doc,
  FakeScene,
  fakeCanvas,
  fakeCanvases,
  fakeFrames,
  fakeMap,
  fakePath,
  load3d,
} from "./fakes";

const HOVER = DEFAULT_HIGHLIGHT_LOOK.hover;

/** A 2 × 2 block of tiles at (3, 4), and one more east of it. */
const block: CellMarks = {
  grid: "tile",
  cells: [
    [3, 4],
    [4, 4],
    [3, 5],
    [4, 5],
  ],
};

/** The strokes the marks canvas drew: "colour width [path]". */
const strokes = (ops: string[]) => ops.filter((o) => o.startsWith("stroke"));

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
  vp.show(fakeMap({ plan: true, scene: true, grids: true }), doc);
  // Ten px a world unit, the world's (0, 0) at the canvas's top left.
  vp.setPlanCamera({ cx: 20, cy: 15, pxPerUnit: 10 });
  let now = 0;
  const step = () => frames.step((now += 16));
  step();
  return { vp, step, parts };
}

describe("the cells a paint tool marks", () => {
  it("are outlined round the outside only, in the hover colour over a dark line", () => {
    const ctx = fakeCanvas().ctx;
    const quads = planQuads({ cx: 0, cy: 0, pxPerUnit: 10 }, { w: 0, h: 0 }, [
      { x: 0, y: 0, w: 1, h: 1 },
      { x: 1, y: 0, w: 1, h: 1 },
    ]);
    const two: CellMarks = {
      grid: "tile",
      cells: [
        [0, 0],
        [1, 0],
      ],
    };
    drawCellMarks(
      ctx as unknown as CanvasRenderingContext2D,
      two,
      quads,
      DEFAULT_HIGHLIGHT_LOOK,
      1,
      fakePath,
    );
    const lines = strokes(ctx.ops);
    // The dark line, then the hover colour, each round the same six sides: no side between them.
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(new RegExp(`^stroke rgba\\(0,0,0,0\\.3\\) ${CELL_HALO} `));
    expect(lines[1]).toMatch(new RegExp(`^stroke ${HOVER} ${CELL_LINE} `));
    const path = lines[1].slice(lines[1].indexOf("["));
    expect(path).toBe(
      "[] [M 0,0 L 10,0 M 10,10 L 0,10 M 0,10 L 0,0 M 10,0 L 20,0 M 20,0 L 20,10 M 20,10 L 10,10]",
    );
    expect(ctx.ops.some((o) => o.startsWith("fill"))).toBe(false);
  });

  it("are filled as one shape while a stroke lasts, see-through, under the outline", () => {
    const ctx = fakeCanvas().ctx;
    const fills: number[] = [];
    const fill = ctx.fill.bind(ctx);
    ctx.fill = (path?: { ops: string[] }) => {
      fills.push(ctx.globalAlpha);
      fill(path);
    };
    const quads = planQuads({ cx: 0, cy: 0, pxPerUnit: 10 }, { w: 0, h: 0 }, [
      { x: 0, y: 0, w: 1, h: 1 },
      { x: 1, y: 0, w: 1, h: 1 },
    ]);
    const two: CellMarks = {
      grid: "tile",
      cells: [
        [0, 0],
        [1, 0],
      ],
      fill: "#123456",
    };
    drawCellMarks(
      ctx as unknown as CanvasRenderingContext2D,
      two,
      quads,
      DEFAULT_HIGHLIGHT_LOOK,
      2,
      fakePath,
    );
    expect(ctx.ops[0]).toBe(
      "fill #123456 [M 0,0 L 20,0 L 20,20 L 0,20 Z M 20,0 L 40,0 L 40,20 L 20,20 Z]",
    );
    expect(fills).toEqual([CELL_FILL_ALPHA]);
    // The screen's pixel ratio widens the lines with the picture.
    expect(strokes(ctx.ops)[1]).toMatch(new RegExp(`^stroke ${HOVER} ${CELL_LINE * 2} `));
  });

  it("are the same marks when the cells, their grid and their fill are", () => {
    expect(sameMarks(block, { ...block, cells: block.cells.map(([x, y]) => [x, y]) })).toBe(true);
    expect(sameMarks(block, { ...block, fill: "#fff" })).toBe(false);
    expect(sameMarks(block, { ...block, grid: "block" })).toBe(false);
    expect(sameMarks(block, { ...block, cells: block.cells.slice(1) })).toBe(false);
    expect(sameMarks(null, null)).toBe(true);
    expect(sameMarks(block, null)).toBe(false);
  });

  it("show over the Plan where its camera puts them, and go with null", () => {
    const { vp, step, parts } = setup();
    vp.setCells(block);
    step();
    const lines = strokes(parts.marks.ctx.ops);
    expect(lines.at(-1)).toContain("M 30,40 L 40,40");
    expect(lines.at(-1)).toContain("M 50,50 L 50,60");
    const clears = parts.marks.ctx.clears;
    vp.setCells(null);
    step();
    expect(parts.marks.ctx.clears).toBe(clears + 1);
    expect(strokes(parts.marks.ctx.ops)).toHaveLength(lines.length);
  });

  it("are drawn again only when they, or the plan's camera, change", () => {
    const { vp, step, parts } = setup();
    vp.setCells(block);
    step();
    const clears = parts.marks.ctx.clears;
    vp.setCells({ ...block, cells: [...block.cells] });
    step();
    expect(parts.marks.ctx.clears).toBe(clears);
    vp.setPlanCamera({ cx: 10, cy: 15, pxPerUnit: 10 });
    step();
    expect(parts.marks.ctx.clears).toBe(clears + 1);
    expect(strokes(parts.marks.ctx.ops).at(-1)).toContain("M 130,40 L 140,40");
  });

  it("show in 3D where the scene puts the ground under each cell, following the camera", async () => {
    const { vp, step, parts } = setup();
    await vp.setView("3d");
    const scene = FakeScene.made.at(-1)!;
    vp.setCells(block);
    step();
    expect(scene.groundAsks.at(-1)).toEqual([
      { x: 3, y: 4, w: 1, h: 1 },
      { x: 4, y: 4, w: 1, h: 1 },
      { x: 3, y: 5, w: 1, h: 1 },
      { x: 4, y: 5, w: 1, h: 1 },
    ]);
    expect(strokes(parts.marks.ctx.ops).at(-1)).toContain("M 30,40 L 40,40");
    const asked = scene.groundAsks.length;
    step();
    expect(scene.groundAsks.length).toBe(asked);
    scene.view = 1;
    step();
    step();
    expect(scene.groundAsks.length).toBe(asked + 1);
  });
});
