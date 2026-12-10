// The see-through copy placing carries (the ghost): over the plan, as the map draws that thing,
// see-through, with its footprint outlined, or filled and outlined in the danger colour where it
// can't go; in 3D handed to the scene, tinted that colour there; and the map point under the
// pointer, in the plan and in 3D, for the ghost to follow.

import type { Entity } from "@glade/core";
import { beforeEach, describe, expect, it } from "vitest";
import { createViewport, GHOST_ALPHA, type Ghost } from "../src/viewport";
import { doc, FakeScene, fakeCanvases, fakeFrames, fakeMap, load3d, thingCalls } from "./fakes";

beforeEach(() => {
  thingCalls.length = 0;
  FakeScene.made = [];
});

function setup(things = true) {
  const frames = fakeFrames();
  const parts = fakeCanvases();
  const vp = createViewport(parts.canvases, {
    requestFrame: frames.requestFrame,
    cancelFrame: frames.cancelFrame,
    load3d,
  });
  vp.resize({ w: 400, h: 300 }, 1);
  vp.show(fakeMap({ plan: true, scene: true, grids: true, things }), doc);
  frames.step(0);
  return { vp, frames, parts };
}

const chair: Entity = { id: "ghost", type: "chair", x: 4, y: 6 };
const ghost = (bad = false): Ghost => ({ things: [{ layer: "things", thing: chair }], bad });
const RED = "#ff0000";

describe("the ghost over the plan", () => {
  it("is the thing as the map draws it, see-through, with its footprint outlined", () => {
    const { vp, frames, parts } = setup();
    vp.setGhost(ghost());
    frames.step(16);
    expect(thingCalls).toEqual([{ layer: "things", thing: chair, alpha: GHOST_ALPHA }]);
    const ops = parts.hover.ctx.ops.filter((o) => o.includes("Rect"));
    // A 2 × 1 footprint on cell (4, 6), outlined a line's width inside its edge.
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatch(/^strokeRect 4\.\d+,6\.\d+,1\.\d+,0\.\d+ rgba\(255,255,255,0\.9\)$/);
  });

  it("is filled and outlined in the danger colour where it can't go", () => {
    const { vp, frames, parts } = setup();
    vp.setGhost(ghost(true), { bad: RED });
    frames.step(16);
    const ops = parts.hover.ctx.ops.filter((o) => o.includes("Rect"));
    expect(ops[0]).toBe(`fillRect 4,6,2,1 ${RED} 0.4`);
    expect(ops[1]).toMatch(new RegExp(`^strokeRect .* ${RED}$`));
  });

  it("is drawn again only when it changes", () => {
    const { vp, frames, parts } = setup();
    vp.setGhost(ghost());
    frames.step(16);
    const clears = parts.hover.ctx.clears;
    vp.setGhost(ghost());
    frames.step(32);
    expect(parts.hover.ctx.clears).toBe(clears);
    vp.setGhost(ghost(true));
    frames.step(48);
    expect(parts.hover.ctx.clears).toBe(clears + 1);
    vp.setGhost(null);
    frames.step(64);
    expect(parts.hover.ctx.clears).toBe(clears + 2);
    expect(thingCalls).toHaveLength(2);
  });

  it("is every thing a drag carries, each drawn and outlined, all red where they can't go", () => {
    const { vp, frames, parts } = setup();
    const table: Entity = { id: "ghost-2", type: "chair", x: 8, y: 2 };
    const two = [
      { layer: "things", thing: chair },
      { layer: "things", thing: table },
    ];
    vp.setGhost({ things: two, bad: true }, { bad: RED });
    frames.step(16);
    expect(thingCalls.map((c) => c.thing)).toEqual([chair, table]);
    const fills = parts.hover.ctx.ops.filter((o) => o.startsWith("fillRect"));
    expect(fills).toEqual([`fillRect 4,6,2,1 ${RED} 0.4`, `fillRect 8,2,2,1 ${RED} 0.4`]);
    // The same things again draw nothing new; another list does.
    const clears = parts.hover.ctx.clears;
    vp.setGhost({ things: [...two], bad: true }, { bad: RED });
    frames.step(32);
    expect(parts.hover.ctx.clears).toBe(clears);
    vp.setGhost({ things: two.slice(1), bad: true }, { bad: RED });
    frames.step(48);
    expect(parts.hover.ctx.clears).toBe(clears + 1);
  });

  it("is its footprint alone on a map that can't draw one thing", () => {
    const { vp, frames, parts } = setup(false);
    vp.setGhost(ghost());
    frames.step(16);
    expect(parts.hover.ctx.ops).toContain(`fillRect 4,6,2,1 #ffffff ${GHOST_ALPHA}`);
  });
});

describe("the ghost in 3D", () => {
  it("goes to the scene, white or in the danger colour, and to a scene made later", async () => {
    const { vp } = setup();
    vp.setGhost(ghost(true), { bad: RED });
    await vp.setView("3d");
    const scene = FakeScene.made[0];
    expect(scene.ghost).toEqual({ things: [{ layer: "things", thing: chair }], tint: RED });
    vp.setGhost(ghost(false), { bad: RED });
    expect(scene.ghost).toEqual({ things: [{ layer: "things", thing: chair }], tint: "#ffffff" });
    vp.setGhost(null);
    expect(scene.ghost).toBeNull();
  });
});

describe("the map point under the pointer", () => {
  it("comes from the plan's camera in the plan", () => {
    const { vp } = setup();
    const cam = vp.planCamera()!;
    expect(vp.pointAt({ x: 200, y: 150 })).toEqual({ x: cam.cx, y: cam.cy });
    expect(vp.pointAt({ x: 200 + cam.pxPerUnit, y: 150 })).toEqual({ x: cam.cx + 1, y: cam.cy });
  });

  it("is where the pointer touches the ground in 3D", async () => {
    const { vp } = setup();
    await vp.setView("3d");
    expect(vp.pointAt({ x: 120, y: 80 })).toEqual({ x: 12, y: 8 });
    expect(FakeScene.made[0].calls).toContain("pick 120,80");
  });
});
