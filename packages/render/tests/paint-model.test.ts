// A model's picture on a 2D canvas (paint-model.ts): only the faces that look at the view are
// painted, the farthest first; the picture fits the canvas less its margin; light comes from
// above, glowing parts keep their colour and glass is see-through.

import { describe, expect, it } from "vitest";
import { modelMesh } from "../src/model-geometry";
import type { Model } from "../src/models";
import { paintModel, type PaintTarget } from "../src/paint-model";

interface Shape {
  points: [number, number][];
  fill: string;
  alpha: number;
  ellipse?: { x: number; y: number; rx: number; ry: number };
}

/** A canvas that writes down what is painted on it. */
function recorder() {
  const shapes: Shape[] = [];
  let points: [number, number][] = [];
  let ellipse: Shape["ellipse"];
  const ctx: PaintTarget = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineJoin: "miter",
    globalAlpha: 1,
    beginPath: () => {
      points = [];
      ellipse = undefined;
    },
    moveTo: (x, y) => points.push([x, y]),
    lineTo: (x, y) => points.push([x, y]),
    closePath: () => {},
    ellipse: (x, y, rx, ry) => {
      ellipse = { x, y, rx, ry };
    },
    fill: () =>
      shapes.push({ points, fill: String(ctx.fillStyle), alpha: ctx.globalAlpha, ellipse }),
    stroke: () => {},
  };
  return { ctx, shapes };
}

const cube = (color = "#808080", finish?: "glow" | "glass"): Model => ({
  parts: [{ shape: "box", at: [0.5, 0, 0.5], size: [1, 1, 1], color, ...(finish && { finish }) }],
});

/** Lightness of an "rgb(r, g, b)" colour, 0 to 255. */
const level = (c: string) => Number(/rgb\((\d+)/.exec(c)?.[1]);

describe("paintModel", () => {
  it("paints only the faces that look at the view: three sides of a cube", () => {
    const { ctx, shapes } = recorder();
    const painted = paintModel(ctx, modelMesh(cube()), 100, 100, { shadow: false });
    // Two triangles for each of the top, the front and the side that face the view.
    expect(painted).toBe(6);
    expect(shapes).toHaveLength(6);
  });

  it("fits the model in the picture, less its margin, centred", () => {
    const { ctx, shapes } = recorder();
    paintModel(ctx, modelMesh(cube()), 200, 100, { margin: 0.1, shadow: false });
    const xs = shapes.flatMap((s) => s.points.map((p) => p[0]));
    const ys = shapes.flatMap((s) => s.points.map((p) => p[1]));
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    // The shorter side decides: 10 px top and bottom, the model in the middle across.
    expect(y0).toBeCloseTo(10, 3);
    expect(y1).toBeCloseTo(90, 3);
    expect((x0 + x1) / 2).toBeCloseTo(100, 3);
    expect(x0).toBeGreaterThan(10);
  });

  it("paints the farthest faces first, so near ones cover them", () => {
    const { ctx, shapes } = recorder();
    // A small box behind (north of) a tall one: painted before it.
    const model: Model = {
      parts: [
        { shape: "box", at: [0.5, 0, 0.2], size: [0.3, 0.3, 0.3], color: "#ff0000" },
        { shape: "box", at: [0.5, 0, 0.8], size: [0.3, 1, 0.3], color: "#0000ff" },
      ],
    };
    paintModel(ctx, modelMesh(model), 100, 100, { shadow: false });
    const firstBlue = shapes.findIndex((s) => level(s.fill) < 40);
    const lastRed = shapes.findLastIndex((s) => level(s.fill) > 100);
    expect(firstBlue).toBeGreaterThan(lastRed);
  });

  it("lights the top most and keeps glowing parts their own colour", () => {
    const matte = recorder();
    paintModel(matte.ctx, modelMesh(cube("#808080")), 100, 100, { shadow: false });
    const levels = matte.shapes.map((s) => level(s.fill));
    expect(new Set(levels).size).toBe(3);
    // The top is the highest on the picture: its triangles touch the picture's top edge.
    const top = matte.shapes.find((s) => s.points.some((p) => p[1] < 10.001))!;
    expect(level(top.fill)).toBe(Math.max(...levels));
    expect(Math.max(...levels)).toBeLessThanOrEqual(128);

    const glow = recorder();
    paintModel(glow.ctx, modelMesh(cube("#808080", "glow")), 100, 100, { shadow: false });
    expect(new Set(glow.shapes.map((s) => s.fill))).toEqual(new Set(["rgb(128, 128, 128)"]));
  });

  it("paints glass see-through", () => {
    const { ctx, shapes } = recorder();
    paintModel(ctx, modelMesh(cube("#a0c8e0", "glass")), 100, 100, { shadow: false });
    for (const s of shapes) expect(s.alpha).toBeLessThan(1);
    expect(ctx.globalAlpha).toBe(1);
  });

  it("stands the model on a soft shadow, painted first", () => {
    const { ctx, shapes } = recorder();
    paintModel(ctx, modelMesh(cube()), 100, 100);
    expect(shapes).toHaveLength(7);
    expect(shapes[0].ellipse).toBeDefined();
    expect(shapes[0].fill).toMatch(/^rgba\(/);
    const { y, ry } = shapes[0].ellipse!;
    expect(y + ry).toBeLessThanOrEqual(90.001);
  });

  it("paints nothing for an empty model", () => {
    const { ctx, shapes } = recorder();
    expect(paintModel(ctx, modelMesh({ parts: [] }), 100, 100)).toBe(0);
    expect(shapes).toEqual([]);
  });

  it("turns with the view: the side nearer the view is painted last", () => {
    // A red box on the east and a blue one on the west.
    const model: Model = {
      parts: [
        { shape: "box", at: [1.5, 0, 0.5], size: [0.5, 0.5, 0.5], color: "#ff0000" },
        { shape: "box", at: [0.5, 0, 0.5], size: [0.5, 0.5, 0.5], color: "#0000ff" },
      ],
    };
    const last = (yaw: number) => {
      const { ctx, shapes } = recorder();
      paintModel(ctx, modelMesh(model), 100, 100, { yaw, shadow: false });
      return level(shapes[shapes.length - 1].fill);
    };
    expect(last(90)).toBeGreaterThan(100);
    expect(last(-90)).toBeLessThan(40);
  });
});
