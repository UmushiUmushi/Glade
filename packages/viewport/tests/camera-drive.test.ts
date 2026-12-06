// The viewport's camera moves, with fakes: a drag pans the plan with the pointer, a zoom keeps
// the point under the pointer, held keys move it a little each frame, the map can't be lost and
// Fit brings it all back; in 3D the same moves go to the stage as orbits, drags and zooms.

import { beforeEach, describe, expect, it } from "vitest";
import { KEY_PAN_PX_PER_S, KEY_ZOOM_PER_S, ORBIT_DEG_PER_PX, STILL } from "../src/camera-input";
import { fitPlan, screenToPlan, ZOOM_IN_LIMIT } from "../src/plan-camera";
import { createViewport } from "../src/viewport";
import { doc, FakeScene, fakeCanvases, fakeFrames, fakeMap, load3d, planCalls } from "./fakes";

const size = { w: 400, h: 300 };
const bounds = { x: 0, y: 0, w: 40, h: 30 };

beforeEach(() => {
  planCalls.length = 0;
  FakeScene.made = [];
});

function setup() {
  const frames = fakeFrames();
  const vp = createViewport(fakeCanvases().canvases, { ...frames, load3d });
  vp.resize(size, 1);
  vp.show(fakeMap({ plan: true, scene: true }), doc);
  const cam = () => {
    const c = vp.planCamera();
    if (!c) throw new Error("the plan has a camera");
    return c;
  };
  return { vp, frames, cam };
}

/** The same, with 3D showing and its fake stage's calls so far forgotten. */
async function setup3d() {
  const made = setup();
  await made.vp.setView("3d");
  const scene = FakeScene.made[0];
  scene.calls = [];
  return { ...made, scene };
}

describe("dragging the plan", () => {
  it("moves the map with the pointer, and draws it again", () => {
    const { vp, frames, cam } = setup();
    frames.step(0);
    const grabbed = screenToPlan(cam(), size, { x: 100, y: 80 });
    vp.drag("pan", 30, -20, { x: 130, y: 60 });
    const now = screenToPlan(cam(), size, { x: 130, y: 60 });
    expect(now.x).toBeCloseTo(grabbed.x);
    expect(now.y).toBeCloseTo(grabbed.y);
    frames.step(16);
    expect(planCalls).toHaveLength(2);
  });

  it("pans with the Camera tool's drag too: the plan does not turn", () => {
    const { vp, cam } = setup();
    const before = cam();
    vp.drag("orbit", 30, 0, { x: 130, y: 60 });
    expect(cam().cx).toBeCloseTo(before.cx - 30 / before.pxPerUnit);
    expect(cam().cy).toBe(before.cy);
    expect(cam().pxPerUnit).toBe(before.pxPerUnit);
  });

  it("keeps the middle of the screen over the map, however far the drag", () => {
    const { vp, cam } = setup();
    vp.drag("pan", 100000, 100000, { x: 0, y: 0 });
    expect(cam()).toMatchObject({ cx: bounds.x, cy: bounds.y });
    vp.drag("pan", -100000, -100000, { x: 0, y: 0 });
    expect(cam()).toMatchObject({ cx: bounds.x + bounds.w, cy: bounds.y + bounds.h });
  });
});

describe("zooming the plan", () => {
  it("zooms towards the pointer: the point under it stays there", () => {
    const { vp, cam } = setup();
    const at = { x: 300, y: 100 };
    const under = screenToPlan(cam(), size, at);
    const before = cam().pxPerUnit;
    vp.zoom(1.5, at);
    expect(cam().pxPerUnit).toBeCloseTo(before * 1.5);
    const still = screenToPlan(cam(), size, at);
    expect(still.x).toBeCloseTo(under.x);
    expect(still.y).toBeCloseTo(under.y);
  });

  it("stops at the limits, relative to the whole map fitted", () => {
    const { vp, cam } = setup();
    const fit = fitPlan(bounds, size);
    for (let i = 0; i < 100; i++) vp.zoom(2, { x: 200, y: 150 });
    expect(cam().pxPerUnit).toBeCloseTo(fit.pxPerUnit * ZOOM_IN_LIMIT);
  });

  it("Fit shows the whole map again after any panning and zooming", () => {
    const { vp, cam } = setup();
    vp.drag("pan", 140, -90, { x: 200, y: 150 });
    vp.zoom(6, { x: 10, y: 290 });
    expect(cam()).not.toEqual(fitPlan(bounds, size));
    vp.fit();
    expect(cam()).toEqual(fitPlan(bounds, size));
  });
});

describe("held keys on the plan", () => {
  it("slide the camera a little each frame: right moves the map left", () => {
    const { vp, frames, cam } = setup();
    frames.step(0);
    const before = cam();
    vp.setMotion({ ...STILL, right: 1 });
    frames.step(50);
    expect(cam().cx).toBeCloseTo(before.cx + (KEY_PAN_PX_PER_S * 0.05) / before.pxPerUnit);
    expect(cam().cy).toBe(before.cy);
    frames.step(100);
    expect(cam().cx).toBeCloseTo(before.cx + (KEY_PAN_PX_PER_S * 0.1) / before.pxPerUnit);
    expect(planCalls).toHaveLength(3);
  });

  it("forward is up the screen, and stops when the keys are let go", () => {
    const { vp, frames, cam } = setup();
    frames.step(0);
    const before = cam();
    vp.setMotion({ ...STILL, forward: 1 });
    frames.step(50);
    expect(cam().cy).toBeLessThan(before.cy);
    const moved = cam();
    vp.setMotion(STILL);
    frames.step(100);
    expect(cam()).toEqual(moved);
  });

  it("zoom on the middle of the screen, and leave the plan's north up when turning", () => {
    const { vp, frames, cam } = setup();
    frames.step(0);
    const before = cam();
    vp.setMotion({ ...STILL, zoom: 1, turn: 1 });
    frames.step(100);
    expect(cam().pxPerUnit).toBeCloseTo(before.pxPerUnit * KEY_ZOOM_PER_S ** 0.1);
    expect(cam().cx).toBeCloseTo(before.cx);
    expect(cam().cy).toBeCloseTo(before.cy);
  });

  it("a stalled frame moves the camera no further than a tenth of a second does", () => {
    const { vp, frames, cam } = setup();
    frames.step(0);
    const before = cam();
    vp.setMotion({ ...STILL, right: 1 });
    frames.step(5000);
    expect(cam().cx).toBeCloseTo(before.cx + (KEY_PAN_PX_PER_S * 0.1) / before.pxPerUnit);
  });
});

describe("the 3D camera", () => {
  it("is the viewport's to move: the stage's own orbit controls are off", async () => {
    const { scene } = await setup3d();
    expect(scene.stage.controls.enabled).toBe(false);
  });

  it("orbits with the Camera tool's drag: the map turns with the pointer", async () => {
    const { vp, scene } = await setup3d();
    vp.drag("orbit", 10, 5, { x: 110, y: 85 });
    expect(scene.calls).toEqual([`orbit ${-10 * ORBIT_DEG_PER_PX},${5 * ORBIT_DEG_PER_PX}`]);
  });

  it("pans with a middle drag: the ground under the pointer comes along", async () => {
    const { vp, scene } = await setup3d();
    vp.drag("pan", 10, 5, { x: 110, y: 85 });
    expect(scene.calls).toEqual(["drag 100,80,110,85"]);
  });

  it("pans with the Camera tool's drag from the top, where north stays up", async () => {
    const { vp, scene } = await setup3d();
    vp.setCamera("top");
    scene.calls = [];
    vp.drag("orbit", 10, 5, { x: 110, y: 85 });
    expect(scene.calls).toEqual(["drag 100,80,110,85"]);
  });

  it("zooms towards the pointer", async () => {
    const { vp, scene } = await setup3d();
    vp.zoom(2, { x: 300, y: 100 });
    expect(scene.calls).toEqual(["zoom 0.5 at 300,100"]);
  });

  it("slides, turns and zooms with held keys, each frame", async () => {
    const { vp, frames, scene } = await setup3d();
    frames.step(0);
    vp.setMotion({ forward: 1, right: -1, turn: 1, zoom: -1 });
    frames.step(100);
    const px = KEY_PAN_PX_PER_S * 0.1;
    expect(scene.calls).toEqual([
      `pan ${-px},${-px} of 300`,
      "orbit 9,0",
      // Zooming out: the stage takes the distance's factor, above 1.
      `zoom ${1 / KEY_ZOOM_PER_S ** -0.1} toward null`,
    ]);
  });

  it("leaves the plan's camera alone, and says where it is", async () => {
    const { vp, cam } = await setup3d();
    const before = cam();
    vp.drag("pan", 50, 50, { x: 100, y: 100 });
    vp.zoom(2, { x: 100, y: 100 });
    expect(cam()).toEqual(before);
    expect(vp.sceneCamera()).toEqual({ position: [10, 20, 30], target: [1, 2, 3] });
  });

  it("has no camera to speak of before it is ready", () => {
    const { vp } = setup();
    expect(vp.sceneCamera()).toBeNull();
  });
});
