// Picking things and outlining them (docs/planner/behaviour.md, The Pointer; docs/planner/screen.md,
// Highlights): the pointer picks what it touches on screen, the one on top, else the nearest
// within 8 px (22 px for a finger); never a thing on a hidden layer. The thing under a mouse is
// outlined in yellow and named; the selected ones in blue with a soft glow, and the box round them
// on screen is said as it changes (the selection bar floats above it). In the Plan by the
// footprints, in 3D by the shapes the scene shows.

import type { Doc, Entity, ThingRef } from "@glade/core";
import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_HIGHLIGHT_LOOK,
  drawHighlights,
  FINGER_PICK_REACH_PX,
  HOVER_LINE,
  nearestThing,
  PICK_REACH_PX,
  pickReach,
  SELECTED_GLOW,
  SELECTED_LINE,
  selectionBox,
  shownThings,
  thingToggle,
  type SelectionBox,
} from "../src/pick-things";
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

const YELLOW = DEFAULT_HIGHLIGHT_LOOK.hover;
const BLUE = DEFAULT_HIGHLIGHT_LOOK.selected;

/** A thing on tile (x, y), w × h tiles (2 × 1 when not said). */
const thing = (id: string, x: number, y: number, w = 2, h = 1): Entity => ({
  id,
  type: id,
  x,
  y,
  w,
  h,
});

/** The yard with things on it: a chair, a table and a cup on the table, and a lamp on `lamps`. */
const things = {
  chair: thing("chair", 4, 6),
  table: thing("table", 20, 10, 4, 3),
  cup: thing("cup", 21, 11, 1, 1),
  far: thing("far", 30, 20),
};
const lamp = thing("lamp", 10, 20);

const docWith = (items: Record<string, Entity>, lamps: Record<string, Entity> = {}): Doc => ({
  ...emptyDoc,
  layers: {
    things: { kind: "entities", items },
    lamps: { kind: "entities", items: lamps },
  },
});
const doc = docWith(things, { lamp });

/**
 * The yard, with a toggle for its things and one for lamps; each thing's footprint is its own size.
 * `own`: the map says which toggle hides each thing (a cup hides with the table's toggle, "tables").
 */
function yard(own = false): ShownMap {
  const map = fakeMap({ plan: true, scene: true, grids: true });
  const toggles = [
    { id: "things", label: "Things", default: true },
    { id: "lamps", label: "Lamps", default: true },
    ...(own ? [{ id: "tables", label: "Tables", default: true }] : []),
  ];
  return {
    ...map,
    ui: {
      ...map.ui,
      layerNames: () => toggles,
      ...(own
        ? {
            thingLayer: (_d: Doc, _g: unknown, layer: string, t: Entity) =>
              layer === "things" && ["table", "cup"].includes(t.type) ? "tables" : "",
          }
        : {}),
    },
    locate: (_g: unknown, _d: unknown, _layer: string, t: Entity) => [
      { grid: "tile", x: t.x, y: t.y, w: t.w ?? 2, h: t.h ?? 1 },
    ],
  } as unknown as ShownMap;
}

const ref = (id: string, layer = "things"): ThingRef => ({ layer, id });

/**
 * A viewport on the yard, 400 × 300, its plan 10 px a tile from the top left corner (tile (4, 6)
 * is at 40, 60 px), picking things, with the hover it hears.
 */
function setup(opts: { own?: boolean; picking?: string[] | null } = {}) {
  const frames = fakeFrames();
  const parts = fakeCanvases();
  const hovers: (ThingRef | null)[] = [];
  const hoverAt: ({ x: number; y: number } | null)[] = [];
  const boxes: (SelectionBox | null)[] = [];
  const vp = createViewport(parts.canvases, {
    requestFrame: frames.requestFrame,
    cancelFrame: frames.cancelFrame,
    load3d,
    onHover: (t, at) => {
      hovers.push(t);
      hoverAt.push(at);
    },
    onSelectionBox: (box) => boxes.push(box),
    makePath: fakePath,
  });
  vp.resize({ w: 400, h: 300 }, 1);
  vp.show(yard(opts.own), doc);
  vp.setPlanCamera({ cx: 20, cy: 15, pxPerUnit: 10 });
  const picking = opts.picking === undefined ? ["things", "lamps"] : opts.picking;
  vp.setPicking(picking && { layers: picking });
  let now = 0;
  const step = () => frames.step((now += 16));
  step();
  return { vp, step, parts, hovers, hoverAt, boxes };
}

describe("how near is near enough", () => {
  it("is 8 px for a mouse or a pen, 22 px for a finger", () => {
    expect(PICK_REACH_PX).toBe(8);
    expect(FINGER_PICK_REACH_PX).toBe(22);
    expect(pickReach("mouse")).toBe(8);
    expect(pickReach("pen")).toBe(8);
    expect(pickReach("touch")).toBe(22);
  });
});

describe("the nearest thing (pure)", () => {
  /** A square from (x0, y0) to (x1, y1) at one depth, as two triangles. */
  const square = (x0: number, y0: number, x1: number, y1: number, d: number) =>
    Float32Array.from([x0, y0, d, x1, y0, d, x1, y1, d, x0, y0, d, x1, y1, d, x0, y1, d]);

  it("is the one the pointer touches, nearest the eye where several do", () => {
    const back = square(0, 0, 100, 100, 0.8);
    const front = square(40, 40, 60, 60, 0.2);
    expect(nearestThing({ x: 50, y: 50 }, [back, front], 8)).toBe(1);
    expect(nearestThing({ x: 20, y: 20 }, [back, front], 8)).toBe(0);
  });

  it("else the nearest within reach, never a null shape", () => {
    const a = square(0, 0, 10, 10, 0.5);
    const b = square(30, 0, 40, 10, 0.5);
    expect(nearestThing({ x: 17, y: 5 }, [a, null, b], 8)).toBe(0);
    expect(nearestThing({ x: 24, y: 5 }, [a, null, b], 8)).toBe(2);
    expect(nearestThing({ x: 20, y: 5 }, [a, b], 8)).toBe(-1);
    expect(nearestThing({ x: 20, y: 5 }, [a, b], 22)).toBe(0);
    expect(nearestThing({ x: 5, y: 5 }, [null], 8)).toBe(-1);
  });

  it("skips what is behind the ground there", () => {
    const behindHill = square(0, 0, 10, 10, 0.9);
    const near = square(12, 0, 20, 10, 0.3);
    const ground = (_x: number, _y: number, depth: number) => depth < 0.5;
    expect(nearestThing({ x: 5, y: 5 }, [behindHill, near], 8, ground)).toBe(1);
    expect(nearestThing({ x: 5, y: 5 }, [behindHill], 8, ground)).toBe(-1);
  });
});

describe("which toggle hides a thing", () => {
  it("is the map's own answer, else its layer's when that is a toggle", () => {
    const own = yard(true);
    expect(thingToggle(own, doc, "things", things.cup)).toBe("tables");
    expect(thingToggle(own, doc, "things", things.chair)).toBe("");
    expect(thingToggle(yard(), doc, "things", things.cup)).toBe("things");
    expect(thingToggle(yard(), doc, "rocks", things.cup)).toBe("");
  });

  it("leaves out the things whose toggle is off", () => {
    const ids = (toggles: Record<string, boolean>, map = yard()) =>
      shownThings(map, doc, ["things", "lamps"], toggles).map((t) => t.thing.id);
    expect(ids({})).toEqual(["chair", "table", "cup", "far", "lamp"]);
    expect(ids({ things: false })).toEqual(["lamp"]);
    expect(ids({ tables: false }, yard(true))).toEqual(["chair", "far", "lamp"]);
  });
});

describe("a click in the Plan", () => {
  it("picks the thing under the pointer, by its footprint", () => {
    const { vp } = setup();
    expect(vp.thingAt({ x: 50, y: 65 })).toEqual(ref("chair"));
    expect(vp.thingAt({ x: 105, y: 205 })).toEqual(ref("lamp", "lamps"));
  });

  it("picks the thing on top: the cup, not the table it stands on", () => {
    const { vp } = setup();
    expect(vp.thingAt({ x: 215, y: 115 })).toEqual(ref("cup"));
    expect(vp.thingAt({ x: 235, y: 125 })).toEqual(ref("table"));
  });

  it("picks the nearest within 8 px for a mouse, 22 px for a finger", () => {
    const { vp } = setup();
    // The chair's footprint ends at y = 70.
    expect(vp.thingAt({ x: 50, y: 77 })).toEqual(ref("chair"));
    expect(vp.thingAt({ x: 50, y: 80 })).toBeNull();
    expect(vp.thingAt({ x: 50, y: 80 }, "pen")).toBeNull();
    expect(vp.thingAt({ x: 50, y: 91 }, "touch")).toEqual(ref("chair"));
    expect(vp.thingAt({ x: 50, y: 93 }, "touch")).toBeNull();
  });

  it("never picks a thing on a hidden layer", () => {
    const { vp } = setup();
    vp.setLayers({ things: false, lamps: true });
    expect(vp.thingAt({ x: 50, y: 65 })).toBeNull();
    expect(vp.thingAt({ x: 105, y: 205 })).toEqual(ref("lamp", "lamps"));
  });

  it("hides a thing with the toggle the map names: the cup with the tables", () => {
    const { vp } = setup({ own: true });
    vp.setLayers({ things: true, lamps: true, tables: false });
    expect(vp.thingAt({ x: 215, y: 115 })).toBeNull();
    expect(vp.thingAt({ x: 50, y: 65 })).toEqual(ref("chair"));
  });

  it("picks only what the tool in hand picks", () => {
    const { vp } = setup({ picking: ["lamps"] });
    expect(vp.thingAt({ x: 50, y: 65 })).toBeNull();
    expect(vp.thingAt({ x: 105, y: 205 })).toEqual(ref("lamp", "lamps"));
    vp.setPicking(null);
    expect(vp.thingAt({ x: 105, y: 205 })).toBeNull();
  });
});

describe("hover", () => {
  it("names the thing under a mouse as it changes, with where the pointer was", () => {
    const { vp, step, hovers, hoverAt } = setup();
    vp.setPointer({ x: 50, y: 65 }, "mouse");
    step();
    vp.setPointer({ x: 52, y: 66 }, "mouse");
    step();
    vp.setPointer({ x: 150, y: 150 }, "mouse");
    step();
    expect(hovers).toEqual([ref("chair"), null]);
    expect(hoverAt).toEqual([{ x: 50, y: 65 }, null]);
  });

  it("follows the map when it moves under a still pointer", () => {
    const { vp, step, hovers } = setup();
    vp.setPointer({ x: 50, y: 65 }, "mouse");
    step();
    vp.setPlanCamera({ cx: 30, cy: 15, pxPerUnit: 10 });
    step();
    expect(hovers).toEqual([ref("chair"), null]);
  });

  it("shows nothing while a drag carries things, and the thing under the mouse after", () => {
    const { vp, step, hovers } = setup();
    vp.setPointer({ x: 50, y: 65 }, "mouse", false);
    step();
    expect(hovers).toEqual([]);
    vp.setPointer({ x: 50, y: 65 }, "mouse");
    step();
    expect(hovers).toEqual([ref("chair")]);
  });

  it("shows nothing for a finger, or when the pointer leaves, or the tool picks nothing", () => {
    const { vp, step, hovers } = setup();
    vp.setPointer({ x: 50, y: 65 }, "touch");
    step();
    expect(hovers).toEqual([]);
    vp.setPointer({ x: 50, y: 65 }, "mouse");
    step();
    vp.setPointer(null);
    step();
    vp.setPointer({ x: 50, y: 65 }, "mouse");
    step();
    vp.setPicking(null);
    step();
    expect(hovers).toEqual([ref("chair"), null, ref("chair"), null]);
  });

  it("is outlined in yellow, thicker than the selection", () => {
    const { vp, step, parts } = setup();
    vp.setPointer({ x: 50, y: 65 }, "mouse");
    step();
    const ops = parts.marks.ctx.ops;
    expect(ops.some((o) => o.startsWith(`stroke ${YELLOW} ${2 * HOVER_LINE} `))).toBe(true);
    expect(HOVER_LINE).toBeGreaterThan(SELECTED_LINE);
  });
});

describe("the selection's outlines", () => {
  it("are blue with a soft glow, round each selected thing's footprint", () => {
    const { vp, step, parts } = setup();
    vp.setSelected([ref("chair"), ref("lamp", "lamps")]);
    step();
    const ops = parts.marks.ctx.ops;
    const glow = ops.find((o) => o.startsWith(`fill ${BLUE} glow ${SELECTED_GLOW}`));
    // Both footprints, two triangles each: the chair's from (40, 60) to (60, 70).
    expect(glow).toContain("M 40,60 L 60,60 L 60,70 Z");
    expect(glow).toContain("M 100,200");
    expect(ops.some((o) => o.startsWith(`stroke ${BLUE} ${2 * SELECTED_LINE} `))).toBe(true);
    // The thing itself shows through: its inside is cut out of the outline.
    expect(ops.some((o) => o.includes("destination-out"))).toBe(true);
    expect(ops.some((o) => o.includes(YELLOW))).toBe(false);
  });

  it("leave out a thing on a hidden layer, and one no longer on the map", () => {
    const { vp, step, parts } = setup();
    vp.setSelected([ref("chair"), ref("lamp", "lamps"), ref("gone")]);
    vp.setLayers({ things: true, lamps: false });
    step();
    const glow = parts.marks.ctx.ops.find((o) => o.includes("glow")) ?? "";
    expect(glow).toContain("M 40,60");
    expect(glow).not.toContain("M 100,200");
    parts.marks.ctx.ops.length = 0;
    vp.setLayers({ things: false, lamps: false });
    step();
    expect(parts.marks.ctx.ops.some((o) => o.includes("glow"))).toBe(false);
  });

  it("are drawn again only when they or the map change", () => {
    const { vp, step, parts } = setup();
    const clears = () => parts.marks.ctx.clears;
    step();
    expect(clears()).toBe(0);
    vp.setSelected([ref("chair")]);
    step();
    step();
    expect(clears()).toBe(1);
    vp.setPlanCamera({ cx: 21, cy: 15, pxPerUnit: 10 });
    step();
    expect(clears()).toBe(2);
    vp.setDoc(docWith({ chair: thing("chair", 5, 6) }));
    step();
    expect(clears()).toBe(3);
    vp.setSelected([]);
    step();
    step();
    expect(clears()).toBe(4);
  });

  it("grow with the interface and the screen's pixels", () => {
    const { vp, step, parts } = setup();
    vp.resize({ w: 400, h: 300 }, 2);
    vp.setSelected([ref("chair")], { ...DEFAULT_HIGHLIGHT_LOOK, unit: 1.5 });
    step();
    const ops = parts.marks.ctx.ops;
    expect(ops.some((o) => o.startsWith(`stroke ${BLUE} ${2 * SELECTED_LINE * 3} `))).toBe(true);
    expect(ops.some((o) => o.includes(`glow ${SELECTED_GLOW * 3}`))).toBe(true);
  });
});

describe("where the selection shows (for the selection bar)", () => {
  it("is the box round the selected footprints on screen, said when it changes", () => {
    const { vp, step, boxes } = setup();
    expect(boxes).toEqual([]);
    vp.setSelected([ref("chair"), ref("lamp", "lamps")]);
    step();
    // The chair from (40, 60) to (60, 70), the lamp from (100, 200) to (120, 210).
    expect(boxes).toEqual([{ x0: 40, y0: 60, x1: 120, y1: 210 }]);
    // Hover alone, or a frame with nothing new, says nothing again.
    vp.setPointer({ x: 300, y: 100 }, "mouse");
    step();
    step();
    expect(boxes).toHaveLength(1);
    // The map slides: the box goes with it, and may leave the view.
    vp.setPlanCamera({ cx: 20, cy: 25, pxPerUnit: 10 });
    step();
    expect(boxes.at(-1)).toEqual({ x0: 40, y0: -40, x1: 120, y1: 110 });
  });

  it("follows the things as they change, and is none when nothing selected shows", () => {
    const { vp, step, boxes } = setup();
    vp.setSelected([ref("chair")]);
    step();
    vp.setDoc(docWith({ chair: thing("chair", 4, 6, 1, 2) }));
    step();
    expect(boxes.at(-1)).toEqual({ x0: 40, y0: 60, x1: 50, y1: 80 });
    vp.setLayers({ things: false, lamps: true });
    step();
    expect(boxes.at(-1)).toBeNull();
    vp.setLayers({ things: true, lamps: true });
    step();
    expect(boxes.at(-1)).toEqual({ x0: 40, y0: 60, x1: 50, y1: 80 });
    vp.setSelected([]);
    step();
    expect(boxes.at(-1)).toBeNull();
  });

  it("is worked out from the shapes alone (pure)", () => {
    expect(selectionBox([])).toBeNull();
    expect(selectionBox([new Float32Array()])).toBeNull();
    const tri = Float32Array.from([10, 20, 0, 30, 5, 0, 15, 40, 0]);
    expect(selectionBox([tri, Float32Array.from([-5, 8, 0, 0, 0, 0, 1, 1, 0])])).toEqual({
      x0: -5,
      y0: 0,
      x1: 30,
      y1: 40,
    });
  });
});

describe("in 3D", () => {
  /** A square on the canvas from (x0, y0) to (x1, y1) at one depth. */
  const square = (x0: number, y0: number, x1: number, y1: number, d: number) =>
    Float32Array.from([x0, y0, d, x1, y0, d, x1, y1, d, x0, y0, d, x1, y1, d, x0, y1, d]);

  async function in3d() {
    const parts = setup();
    await parts.vp.setView("3d");
    const scene = FakeScene.made[0];
    // A tree whose top stands over the ground behind it, and a bench behind the tree.
    scene.shapes.set("chair", square(100, 50, 140, 120, 0.4));
    scene.shapes.set("table", square(110, 90, 200, 130, 0.6));
    parts.step();
    return { ...parts, scene };
  }

  it("picks what the scene shows under the pointer, nearest the eye", async () => {
    const { vp } = await in3d();
    expect(vp.thingAt({ x: 120, y: 60 })).toEqual(ref("chair"));
    expect(vp.thingAt({ x: 120, y: 100 })).toEqual(ref("chair"));
    expect(vp.thingAt({ x: 180, y: 100 })).toEqual(ref("table"));
    expect(vp.thingAt({ x: 300, y: 250 })).toBeNull();
  });

  it("asks the scene only for the shown things near the pointer, within the pointer's reach", async () => {
    const { vp, scene } = await in3d();
    vp.setLayers({ things: true, lamps: false });
    scene.shapeAsks.length = 0;
    vp.thingAt({ x: 120, y: 60 }, "touch");
    expect(scene.shapeAsks).toEqual([
      { ids: ["chair", "table", "cup", "far"], near: { at: { x: 120, y: 60 }, radius: 22 } },
    ]);
  });

  it("does not pick a thing where the ground stands in front of it", async () => {
    const { vp, scene } = await in3d();
    scene.groundDepth = 0.5;
    expect(vp.thingAt({ x: 180, y: 100 })).toBeNull();
    expect(vp.thingAt({ x: 120, y: 100 })).toEqual(ref("chair"));
  });

  it("outlines the scene's shapes, and follows the camera as it moves", async () => {
    const { vp, step, parts, scene } = await in3d();
    vp.setSelected([ref("table")]);
    step();
    expect(parts.marks.ctx.ops.find((o) => o.includes("glow"))).toContain("M 110,90");
    const clears = parts.marks.ctx.clears;
    step();
    expect(parts.marks.ctx.clears).toBe(clears);
    scene.view++;
    scene.shapes.set("table", square(10, 90, 100, 130, 0.6));
    step();
    expect(parts.marks.ctx.clears).toBe(clears + 1);
    expect(parts.marks.ctx.ops.filter((o) => o.includes("glow")).at(-1)).toContain("M 10,90");
  });

  it("says where the selection shows as the camera moves, none while it shows nothing", async () => {
    const { vp, step, scene, boxes } = await in3d();
    vp.setSelected([ref("table")]);
    step();
    expect(boxes.at(-1)).toEqual({ x0: 110, y0: 90, x1: 200, y1: 130 });
    scene.view++;
    scene.shapes.set("table", square(10, 90, 100, 130, 0.6));
    step();
    expect(boxes.at(-1)).toEqual({ x0: 10, y0: 90, x1: 100, y1: 130 });
    // Behind the camera: the scene gives no triangles.
    scene.view++;
    scene.shapes.set("table", new Float32Array());
    step();
    expect(boxes.at(-1)).toBeNull();
  });

  it("hovers under a mouse, as in the Plan", async () => {
    const { vp, step, hovers } = await in3d();
    vp.setPointer({ x: 180, y: 100 }, "mouse");
    step();
    expect(hovers).toEqual([ref("table")]);
  });
});

describe("drawing the outlines (pure)", () => {
  it("draws the selection first, then the hover over it, each cut out inside", () => {
    const { ctx } = fakeCanvas();
    const tri = Float32Array.from([0, 0, 0, 10, 0, 0, 0, 10, 0]);
    drawHighlights(
      ctx as unknown as CanvasRenderingContext2D,
      { hover: tri, selected: [tri] },
      DEFAULT_HIGHLIGHT_LOOK,
      1,
      fakePath,
    );
    const kinds = ctx.ops.map((o) => o.split(" [")[0]);
    // Each group is laid on its own, and puts the canvas back as it was.
    expect(ctx.globalCompositeOperation).toBe("source-over");
    expect(kinds).toEqual([
      `fill ${BLUE} glow ${SELECTED_GLOW}`,
      `fill ${BLUE} glow ${SELECTED_GLOW}`,
      `stroke ${BLUE} ${2 * SELECTED_LINE}`,
      `fill ${BLUE}`,
      `fill ${BLUE} destination-out`,
      `stroke ${YELLOW} ${2 * HOVER_LINE}`,
      `fill ${YELLOW}`,
      `fill ${YELLOW} destination-out`,
    ]);
  });

  it("winds every triangle the same way, so overlaps never leave a hole", () => {
    const { ctx } = fakeCanvas();
    const clockwise = Float32Array.from([0, 0, 0, 10, 0, 0, 0, 10, 0]);
    const other = Float32Array.from([0, 0, 0, 0, 10, 0, 10, 0, 0]);
    drawHighlights(
      ctx as unknown as CanvasRenderingContext2D,
      { hover: null, selected: [clockwise, other] },
      DEFAULT_HIGHLIGHT_LOOK,
      1,
      fakePath,
    );
    expect(ctx.ops[0]).toContain("[M 0,0 L 10,0 L 0,10 Z M 0,0 L 10,0 L 0,10 Z]");
  });
});
