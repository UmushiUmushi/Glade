// The viewport's camera moves, with fakes: a drag slides the plan with the pointer, a zoom keeps
// the point under the pointer within its limits, held keys move it a little each frame, nothing
// turns the plan from north up, the map can't be lost and Fit brings it all back; in 3D the same
// moves go to the stage as drags, turns and zooms, and N turns it north up. In Walk a figure stands
// on a tile, W S walk it, Q E turn round it, the zoom moves the view and never walks. Zoom steps,
// turn steps, N and Fit glide there (camera-glide.test.ts has the gliding itself).

import { beforeEach, describe, expect, it } from "vitest";
import {
  KEY_PAN_PX_PER_S,
  KEY_TURN_DEG_PER_S,
  KEY_ZOOM_PER_S,
  STILL,
  TURN_DEG_PER_PX,
  TURN_STEP_DEG,
  WHEEL_ZOOM_PER_NOTCH,
  ZOOM_STEP,
} from "../src/camera-input";
import {
  fitPlan,
  planVisible,
  planZoomRange,
  screenToPlan,
  ZOOM_IN_TILES,
  ZOOM_OUT_MARGIN,
} from "../src/plan-camera";
import { KEY_ZOOM_HOLD_MS } from "../src/camera-glide";
import { createViewport } from "../src/viewport";
import {
  doc,
  FAKE_FITTED,
  FakeScene,
  fakeCanvases,
  fakeFrames,
  fakeMap,
  load3d,
  planCalls,
} from "./fakes";

const size = { w: 400, h: 300 };
const bounds = { x: 0, y: 0, w: 40, h: 30 };

beforeEach(() => {
  planCalls.length = 0;
  FakeScene.made = [];
});

function setup(reduceMotion = false) {
  const frames = fakeFrames();
  const vp = createViewport(fakeCanvases().canvases, {
    ...frames,
    load3d,
    reduceMotion: () => reduceMotion,
  });
  vp.resize(size, 1);
  vp.show(fakeMap({ plan: true, scene: true }), doc);
  const cam = () => {
    const c = vp.planCamera();
    if (!c) throw new Error("the plan has a camera");
    return c;
  };
  let now = 0;
  frames.step(now);
  /** Frames 16 ms apart for `ms`: long enough for any glide to land. */
  const run = (ms = 400) => {
    const end = now + ms;
    while (now < end) frames.step((now += 16));
  };
  return { vp, frames, cam, run };
}

/** The factors of the stage's zoom calls so far, multiplied: how far they zoomed it in all. */
function zoomedBy(calls: string[]): number {
  return calls
    .filter((c) => c.startsWith("zoom "))
    .reduce((all, c) => all * Number(c.split(" ")[1]), 1);
}

/** The yaw of the stage's orbit calls so far, added up. */
function orbitedBy(calls: string[]): number {
  return calls
    .filter((c) => c.startsWith("orbit "))
    .reduce((all, c) => all + Number(c.slice(6).split(",")[0]), 0);
}

/** The same, with 3D showing and its fake stage's calls so far forgotten. */
async function setup3d(reduceMotion = false) {
  const made = setup(reduceMotion);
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

  it("does nothing with a right drag: the plan stays north up", () => {
    const { vp, frames, cam } = setup();
    frames.step(0);
    const before = cam();
    vp.drag("turn", 30, 20, { x: 130, y: 60 });
    expect(cam()).toBe(before);
    frames.step(16);
    expect(planCalls).toHaveLength(1);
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

  it("stops zooming in at 4 tiles across the view", () => {
    const { vp, cam } = setup();
    for (let i = 0; i < 100; i++) vp.zoom(2, { x: 200, y: 150 });
    // The fake map names no grid: a tile is one world unit.
    expect(planVisible(cam(), size).w).toBeCloseTo(ZOOM_IN_TILES);
  });

  it("stops zooming out at the whole map with 10 % of the view round it", () => {
    const { vp, cam } = setup();
    for (let i = 0; i < 100; i++) vp.zoom(0.5, { x: 200, y: 150 });
    const seen = planVisible(cam(), size);
    // 40 × 30 in a 400 × 300 view: both sides are as tight, each with 10 % round it.
    expect(seen.w).toBeCloseTo(bounds.w / (1 - 2 * ZOOM_OUT_MARGIN));
    expect(seen.h).toBeCloseTo(bounds.h / (1 - 2 * ZOOM_OUT_MARGIN));
  });

  it("stops at the same limits with held keys", () => {
    const { vp, frames, cam } = setup();
    frames.step(0);
    vp.setMotion({ ...STILL, zoom: 1 });
    for (let t = 1; t < 200; t++) frames.step(t * 100);
    expect(planVisible(cam(), size).w).toBeCloseTo(ZOOM_IN_TILES);
  });

  it("zooms one step (25 %) on the middle with the zoom buttons, gliding there", () => {
    const { vp, cam, run } = setup();
    vp.drag("pan", 40, 30, { x: 200, y: 150 });
    const middle = screenToPlan(cam(), size, { x: 200, y: 150 });
    const before = cam().pxPerUnit;
    vp.zoomStep(1);
    expect(cam().pxPerUnit).toBe(before);
    run(48);
    expect(cam().pxPerUnit).toBeGreaterThan(before);
    expect(cam().pxPerUnit).toBeLessThan(before * 1.25);
    run();
    expect(ZOOM_STEP).toBe(1.25);
    expect(cam().pxPerUnit).toBeCloseTo(before * 1.25);
    expect(screenToPlan(cam(), size, { x: 200, y: 150 }).x).toBeCloseTo(middle.x);
    vp.zoomStep(-1);
    run();
    expect(cam().pxPerUnit).toBeCloseTo(before);
  });

  it("glides a wheel's notch towards the pointer: the point under it stays there each frame", () => {
    const { vp, cam, run } = setup();
    const at = { x: 300, y: 100 };
    const under = screenToPlan(cam(), size, at);
    const before = cam().pxPerUnit;
    vp.zoom(WHEEL_ZOOM_PER_NOTCH, at, true);
    for (let i = 0; i < 20; i++) {
      run(16);
      const still = screenToPlan(cam(), size, at);
      expect(still.x).toBeCloseTo(under.x, 9);
      expect(still.y).toBeCloseTo(under.y, 9);
    }
    expect(cam().pxPerUnit).toBeCloseTo(before * WHEEL_ZOOM_PER_NOTCH, 9);
  });

  it("follows a pinch at once: a zoom that is not a wheel's notch does not glide", () => {
    const { vp, cam, run } = setup();
    const at = { x: 300, y: 100 };
    const under = screenToPlan(cam(), size, at);
    const before = cam().pxPerUnit;
    vp.zoom(1.5, at);
    expect(cam().pxPerUnit).toBeCloseTo(before * 1.5, 9);
    expect(screenToPlan(cam(), size, at).x).toBeCloseTo(under.x, 9);
    // Nothing is left to come.
    const pinched = cam();
    run();
    expect(cam()).toEqual(pinched);
  });

  it("picks the point under the pointer as the view is at that moment, while it glides", () => {
    const { vp, cam, run } = setup();
    const at = { x: 300, y: 100 };
    vp.zoom(WHEEL_ZOOM_PER_NOTCH ** 3, { x: 80, y: 220 }, true);
    run(32);
    const now = cam();
    expect(now.pxPerUnit).not.toBeCloseTo(fitPlan(bounds, size).pxPerUnit, 3);
    expect(vp.pointAt(at)).toEqual(screenToPlan(now, size, at));
  });

  it("stops the zoom buttons at the same limits as the wheel", () => {
    const wheel = setup();
    const buttons = setup();
    for (const dir of [1, -1] as const) {
      for (let i = 0; i < 100; i++) {
        wheel.vp.zoom(WHEEL_ZOOM_PER_NOTCH ** dir, { x: 200, y: 150 }, true);
        buttons.vp.zoomStep(dir);
        wheel.run(16);
        buttons.run(16);
      }
      wheel.run();
      buttons.run();
      expect(buttons.cam().pxPerUnit).toBeCloseTo(wheel.cam().pxPerUnit);
    }
    expect(planVisible(buttons.cam(), size).w).toBeCloseTo(bounds.w / (1 - 2 * ZOOM_OUT_MARGIN));
  });

  it("eases a glide to a limit and stops there: it never goes past and back", () => {
    const { vp, cam, run } = setup();
    const max = planZoomRange(bounds, size, 1).max;
    const seen: number[] = [];
    for (let i = 0; i < 30; i++) {
      vp.zoom(WHEEL_ZOOM_PER_NOTCH, { x: 200, y: 150 }, true);
      run(16);
      seen.push(cam().pxPerUnit);
    }
    for (let i = 0; i < 30; i++) {
      run(16);
      seen.push(cam().pxPerUnit);
    }
    for (const [i, px] of seen.entries()) {
      expect(px).toBeLessThanOrEqual(max);
      if (i > 0) expect(px).toBeGreaterThanOrEqual(seen[i - 1]);
    }
    expect(seen.at(-1)).toBeCloseTo(max, 9);
    // Its last steps were small: it eased into the limit.
    expect(seen.at(-1)! / seen.at(-4)!).toBeLessThan(1.01);
  });

  it("jumps where it goes when motion is reduced, as it did before glides", () => {
    const { vp, cam } = setup(true);
    const before = cam().pxPerUnit;
    vp.zoom(WHEEL_ZOOM_PER_NOTCH, { x: 300, y: 100 }, true);
    expect(cam().pxPerUnit).toBeCloseTo(before * WHEEL_ZOOM_PER_NOTCH);
    vp.zoomStep(1);
    expect(cam().pxPerUnit).toBeCloseTo(before * WHEEL_ZOOM_PER_NOTCH * ZOOM_STEP);
    vp.fit();
    expect(cam()).toEqual(fitPlan(bounds, size));
  });

  it("Fit glides back to the whole map after any panning and zooming", () => {
    const { vp, cam, run } = setup();
    vp.drag("pan", 140, -90, { x: 200, y: 150 });
    vp.zoom(6, { x: 10, y: 290 });
    const from = cam();
    expect(from).not.toEqual(fitPlan(bounds, size));
    vp.fit();
    expect(cam()).toEqual(from);
    run(160);
    // Half way in time, most of the way there: it eases out.
    const half = cam().pxPerUnit;
    expect(half).toBeLessThan(from.pxPerUnit);
    expect(half).toBeGreaterThan(fitPlan(bounds, size).pxPerUnit);
    run(160);
    expect(cam()).not.toEqual(fitPlan(bounds, size));
    run(48);
    expect(cam()).toEqual(fitPlan(bounds, size));
  });

  it("lets a drag take the view from Fit where it is", () => {
    const { vp, cam, run } = setup();
    vp.zoom(6, { x: 10, y: 290 });
    vp.fit();
    run(64);
    vp.drag("pan", 10, 0, { x: 200, y: 150 });
    const left = cam();
    run();
    expect(cam()).toEqual(left);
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

  it("zoom one step on the middle of the screen when pressed, and leave the plan's north up when turning (Q, E)", () => {
    const { vp, cam, run } = setup();
    const before = cam();
    vp.setMotion({ ...STILL, zoom: 1, turn: 1 });
    run(160);
    vp.setMotion(STILL);
    run();
    expect(cam().pxPerUnit).toBeCloseTo(before.pxPerUnit * ZOOM_STEP);
    expect(cam().cx).toBeCloseTo(before.cx);
    expect(cam().cy).toBeCloseTo(before.cy);
  });

  it("go on zooming while a zoom key is held past the press's step", () => {
    const { vp, cam, run } = setup();
    const before = cam().pxPerUnit;
    vp.setMotion({ ...STILL, zoom: 1 });
    // Held for a second: the press's step, then the rest of it at the held speed.
    run(1008);
    vp.setMotion(STILL);
    run();
    const held = 1.008 - KEY_ZOOM_HOLD_MS / 1000;
    expect(cam().pxPerUnit).toBeCloseTo(before * ZOOM_STEP * KEY_ZOOM_PER_S ** held);
    // A second press is another step; the same key held again does not add one.
    const now = cam().pxPerUnit;
    vp.setMotion({ ...STILL, zoom: 1 });
    vp.setMotion({ ...STILL, zoom: 1, right: 1 });
    vp.setMotion(STILL);
    run();
    expect(cam().pxPerUnit).toBeCloseTo(now * ZOOM_STEP);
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

  it("slides the ground with the Hand's drag (and a middle drag): it does not orbit", async () => {
    const { vp, scene } = await setup3d();
    vp.drag("pan", 10, 5, { x: 110, y: 85 });
    expect(scene.calls).toEqual(["drag 100,80,110,85"]);
  });

  it("turns and tilts with a right drag: the map turns with the pointer", async () => {
    const { vp, scene } = await setup3d();
    vp.drag("turn", 10, 5, { x: 110, y: 85 });
    expect(scene.calls).toEqual([`orbit ${-10 * TURN_DEG_PER_PX},${5 * TURN_DEG_PER_PX}`]);
  });

  it("turns in Walk too, but not from the top, where north stays up", async () => {
    const { vp, scene } = await setup3d();
    vp.setCamera("walk");
    scene.calls = [];
    vp.drag("turn", 10, 0, { x: 110, y: 85 });
    expect(scene.calls).toEqual([`orbit ${-10 * TURN_DEG_PER_PX},0`]);
    vp.setCamera("top");
    scene.calls = [];
    vp.drag("turn", 10, 5, { x: 110, y: 85 });
    expect(scene.calls).toEqual([]);
  });

  it("turns north up with N, gliding the short way round, and leaves the plan as it is", async () => {
    const { vp, scene, cam, run } = await setup3d();
    // The fake camera looks from 18.4° round: north is 18.4° to the right.
    vp.northUp();
    expect(scene.calls).toEqual([]);
    run(32);
    expect(orbitedBy(scene.calls)).toBeLessThan(0);
    expect(orbitedBy(scene.calls)).toBeGreaterThan(-vp.heading());
    run();
    expect(orbitedBy(scene.calls)).toBeCloseTo(-vp.heading(), 9);
    // It lands exactly north up.
    expect(scene.calls.at(-1)).toBe("north");
    await vp.setView("2d");
    const before = cam();
    scene.calls = [];
    vp.northUp();
    run();
    expect(scene.calls).toEqual([]);
    expect(cam()).toBe(before);
  });

  it("zooms between the plan's limits, in 3D units: the whole map, and 4 tiles", async () => {
    const { scene } = await setup3d();
    expect(scene.stage.zoomLimits).toEqual({
      margin: ZOOM_OUT_MARGIN,
      tiles: ZOOM_IN_TILES,
      // A tile is one world unit, and the scene draws a world unit 2 units wide.
      tile: 2,
    });
  });

  it("zooms one step on the middle with the zoom buttons, gliding within the stage's limits", async () => {
    const { vp, scene, run } = await setup3d();
    vp.zoomStep(1);
    run();
    // The stage takes the distance's factor, and zooms on what it looks at.
    expect(scene.calls.length).toBeGreaterThan(3);
    expect(scene.calls.every((c) => c.endsWith(" toward null"))).toBe(true);
    expect(zoomedBy(scene.calls)).toBeCloseTo(0.8, 9);
    // Only as far as the stage's limit: there it eases to a stop.
    scene.calls = [];
    scene.stage.room = { in: 1.1, out: 100 };
    vp.zoomStep(1);
    vp.zoomStep(1);
    run();
    expect(zoomedBy(scene.calls)).toBeCloseTo(1 / 1.1, 9);
  });

  it("zooms one step at once when motion is reduced", async () => {
    const { vp, scene } = await setup3d(true);
    vp.zoomStep(1);
    vp.zoomStep(-1);
    expect(scene.calls).toEqual(["zoom 0.8 toward null", "zoom 1.25 toward null"]);
  });

  it("turns one step with the compass's arrows, gliding: left above 0, like Q; never from the top", async () => {
    const { vp, scene, run } = await setup3d();
    vp.turnStep(1);
    run(32);
    expect(orbitedBy(scene.calls)).toBeGreaterThan(0);
    expect(orbitedBy(scene.calls)).toBeLessThan(TURN_STEP_DEG);
    // A second click adds a step: the view goes on to 90°.
    vp.turnStep(1);
    run();
    expect(orbitedBy(scene.calls)).toBeCloseTo(2 * TURN_STEP_DEG, 9);
    scene.calls = [];
    vp.turnStep(-1);
    run();
    expect(orbitedBy(scene.calls)).toBeCloseTo(-TURN_STEP_DEG, 9);
    vp.setCamera("top");
    scene.calls = [];
    vp.turnStep(1);
    run();
    expect(scene.calls).toEqual([]);
  });

  it("turns one step at once when motion is reduced", async () => {
    const { vp, scene } = await setup3d(true);
    vp.turnStep(1);
    vp.turnStep(-1);
    vp.northUp();
    expect(scene.calls).toEqual(["orbit 45,0", "orbit -45,0", "north"]);
  });

  it("Fit glides the 3D camera to the whole map, and lands on Fit itself", async () => {
    const { vp, scene, run } = await setup3d();
    const from = scene.stage.posed;
    vp.fit();
    expect(scene.calls).toEqual([]);
    run(160);
    const half = scene.stage.posed;
    expect(half.reach).toBeGreaterThan(from.reach);
    expect(half.reach).toBeLessThan(FAKE_FITTED.reach);
    expect(half.yaw).toBeGreaterThan(0);
    expect(half.yaw).toBeLessThan(from.yaw);
    run();
    expect(scene.calls.at(-1)).toBe("frame iso");
    expect(scene.calls.filter((c) => c.startsWith("frame"))).toHaveLength(1);
  });

  it("Fit jumps there in 3D when motion is reduced", async () => {
    const { vp, scene } = await setup3d(true);
    vp.fit();
    expect(scene.calls).toEqual(["frame iso"]);
  });

  it("turns round the ground between two fingers with a twist, in Iso and Walk; never from the top", async () => {
    const { vp, scene } = await setup3d();
    vp.turn(12, { x: 150, y: 90 });
    // The stage turns round that ground and keeps the tilt (Walk: round the figure).
    expect(scene.calls).toEqual(["turn 12 at 150,90"]);
    vp.setCamera("walk");
    scene.calls = [];
    vp.turn(-5, { x: 150, y: 90 });
    expect(scene.calls).toEqual(["turn -5 at 150,90"]);
    vp.setCamera("top");
    scene.calls = [];
    vp.turn(12, { x: 150, y: 90 });
    expect(scene.calls).toEqual([]);
  });

  it("leaves the plan north up when two fingers twist", async () => {
    const { vp, scene, cam } = await setup3d();
    await vp.setView("2d");
    const before = cam();
    scene.calls = [];
    vp.turn(30, { x: 150, y: 90 });
    expect(scene.calls).toEqual([]);
    expect(cam()).toBe(before);
  });

  it("says where north is: from the camera's place round what it looks at; 0 in the plan", async () => {
    const { vp, scene } = await setup3d();
    const { camera, controls } = scene.stage;
    // From the south, looking north: north is up.
    Object.assign(camera.position, { x: 1, z: 13 });
    expect(vp.heading()).toBeCloseTo(0);
    // From the east, looking west: north is to the right.
    Object.assign(camera.position, { x: 11, z: 3 });
    expect(vp.heading()).toBeCloseTo(90);
    // From the south-west, looking north-east: north is up and to the left.
    Object.assign(camera.position, { x: -9, z: 13 });
    expect(vp.heading()).toBeCloseTo(-45);
    expect(controls.target).toEqual({ x: 1, y: 2, z: 3 });
    await vp.setView("2d");
    expect(vp.heading()).toBe(0);
  });

  it("tells the page where north is as it turns, once per degree", async () => {
    const frames = fakeFrames();
    const told: number[] = [];
    const vp = createViewport(fakeCanvases().canvases, {
      ...frames,
      load3d,
      onHeading: (deg) => told.push(Math.round(deg)),
    });
    vp.resize(size, 1);
    vp.show(fakeMap({ plan: true, scene: true }), doc);
    frames.step(0);
    expect(told).toEqual([]);
    await vp.setView("3d");
    const { camera } = FakeScene.made[0].stage;
    Object.assign(camera.position, { x: 11, z: 3 });
    frames.step(16);
    Object.assign(camera.position, { x: 11, z: 3.01 });
    frames.step(32);
    expect(told).toEqual([90]);
    Object.assign(camera.position, { x: 1, z: 13 });
    frames.step(48);
    await vp.setView("2d");
    Object.assign(camera.position, { x: 11, z: 3 });
    frames.step(64);
    expect(told).toEqual([90, 0]);
  });

  it("tells the page the degree a turn lands on, under a degree past the last it told", async () => {
    const frames = fakeFrames();
    const told: number[] = [];
    const vp = createViewport(fakeCanvases().canvases, {
      ...frames,
      load3d,
      onHeading: (deg) => told.push(Math.round(deg)),
    });
    vp.resize(size, 1);
    vp.show(fakeMap({ plan: true, scene: true }), doc);
    await vp.setView("3d");
    const { camera, controls } = FakeScene.made[0].stage;
    // The camera 10 out from what it looks at, north `deg` to the right.
    const facing = (deg: number) => {
      const a = (deg * Math.PI) / 180;
      Object.assign(camera.position, {
        x: controls.target.x + 10 * Math.sin(a),
        z: controls.target.z + 10 * Math.cos(a),
      });
    };
    // A step's glide: its last frames at 44.4°, then it lands on 45°, 0.6° on.
    facing(44.4);
    frames.step(16);
    facing(45);
    frames.step(32);
    expect(told).toEqual([44, 45]);
  });

  it("zooms towards the pointer", async () => {
    const { vp, scene } = await setup3d();
    vp.zoom(2, { x: 300, y: 100 });
    expect(scene.calls).toEqual(["zoom 0.5 at 300,100"]);
  });

  it("slides with held keys each frame, and glides their turn and zoom", async () => {
    const { vp, frames, scene } = await setup3d();
    vp.setMotion({ forward: 1, right: -1, turn: 1, zoom: -1 });
    frames.step(100);
    const px = KEY_PAN_PX_PER_S * 0.1;
    expect(scene.calls[0]).toBe(`pan ${-px},${-px} of 300`);
    // Zooming out: the stage takes the distance's factor, above 1, on what it looks at.
    const [zoom, orbit] = scene.calls.slice(1);
    expect(zoom).toMatch(/^zoom 1\.\d+ toward null$/);
    // The turn eases in: under the 9° a tenth of a second of Q turns.
    expect(orbit).toMatch(/^orbit \d/);
    expect(orbitedBy([orbit])).toBeGreaterThan(0);
    expect(orbitedBy([orbit])).toBeLessThan(9);
  });

  it("turns and zooms with held keys at once when motion is reduced", async () => {
    const { vp, frames, scene } = await setup3d(true);
    vp.setMotion({ ...STILL, turn: 1, zoom: -1 });
    frames.step(100);
    expect(scene.calls).toEqual(["zoom 1.25 toward null", "orbit 9,0"]);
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

describe("the walk view", () => {
  /** 3D showing, then Walk picked, with the stage's calls so far forgotten. */
  async function walking() {
    const made = await setup3d();
    made.vp.setCamera("walk");
    const picked = made.scene.calls;
    made.scene.calls = [];
    return { ...made, picked };
  }

  it("stands the figure on the tile in the middle of the view, facing the way it looked", async () => {
    const { picked } = await walking();
    // The ground in the middle of the view is (2.4, 4.6): world (1.2, 2.3), on tile (1, 2), whose
    // middle is (1.5, 2.5); 2 units a tile. Not the tile under what the camera looks at, (1, 2, 3).
    expect(picked).toEqual(["stand 3,5 facing 30"]);
  });

  it("walks the figure with W and S at its own speed, and A and D step sideways", async () => {
    const { vp, frames, scene } = await walking();
    frames.step(0);
    vp.setMotion({ ...STILL, forward: 1 });
    frames.step(100);
    vp.setMotion({ ...STILL, forward: -1, right: 1 });
    frames.step(200);
    // 8 units a second, for a tenth of a second each: no slide of the ground, no zoom.
    expect(scene.calls).toEqual([`walk 0.8,0 turn 0`, `walk -0.8,0.8 turn 0`]);
  });

  it("turns the view round the figure with Q and E, easing in and out", async () => {
    const { vp, scene, run } = await walking();
    vp.setMotion({ ...STILL, turn: -1 });
    run(96);
    vp.setMotion(STILL);
    expect(orbitedBy(scene.calls)).toBeGreaterThan(-0.096 * KEY_TURN_DEG_PER_S);
    run();
    // As far as the key was held for, all of it, after it was let go.
    expect(orbitedBy(scene.calls)).toBeCloseTo(-0.096 * KEY_TURN_DEG_PER_S, 9);
    expect(scene.calls.some((c) => c.startsWith("walk"))).toBe(false);
  });

  it("zooms nearer to the figure or farther from it, and never walks it", async () => {
    const { vp, scene, run } = await walking();
    vp.setMotion({ ...STILL, zoom: 1 });
    run(96);
    vp.setMotion(STILL);
    run();
    // The stage zooms the walk view on the figure (packages/three: walkZoom), wherever the pointer.
    expect(zoomedBy(scene.calls)).toBeCloseTo(1 / ZOOM_STEP, 9);
    scene.calls = [];
    vp.zoom(1.2, { x: 300, y: 100 });
    expect(scene.calls).toEqual([`zoom ${1 / 1.2} at 300,100`]);
    expect(scene.calls.some((c) => c.startsWith("walk"))).toBe(false);
  });

  it("stands the figure where it is asked, in the middle of that tile, once 3D is ready", async () => {
    const { vp } = setup();
    vp.stand({ x: 3.2, y: 7.9, facing: 90, zoom: 2 });
    expect(vp.figure()).toBeNull();
    await vp.setView("3d");
    const scene = FakeScene.made[0];
    expect(scene.calls).toContain("stand 7,15 facing 90 zoom 2");
    expect(scene.calls).not.toContain("frame walk");
    expect(vp.state().camera).toBe("walk");
    expect(vp.figure()).toEqual({ x: 3.5, y: 7.5, facing: 90, zoom: 2 });
  });

  it("stands the figure at once when 3D is ready, and Fit glides it to the middle of the map", async () => {
    const { vp, scene, run } = await walking();
    vp.stand({ x: 10, y: 20, facing: 180, zoom: 2 });
    expect(scene.calls).toEqual(["stand 21,41 facing 180 zoom 2"]);
    scene.calls = [];
    vp.fit();
    expect(scene.calls).toEqual([]);
    run(160);
    // On the way: between where it stood and the middle, zooming back out to the game's own.
    const [x, z, zoom] = scene.calls
      .at(-1)!
      .match(/^stand ([\d.]+),([\d.]+) facing 30 zoom ([\d.]+)$/)!
      .slice(1)
      .map(Number);
    expect(x).toBeGreaterThan(21);
    expect(x).toBeLessThan(41);
    expect(z).toBeLessThan(41);
    expect(z).toBeGreaterThan(31);
    expect(zoom).toBeLessThan(2);
    expect(zoom).toBeGreaterThan(1);
    run();
    // The middle of the 40 × 30 map, facing the way the view looks, at the game's own zoom.
    expect(scene.calls.at(-1)).toBe("stand 41,31 facing 30 zoom 1");
  });

  it("Fit stands the figure in the middle at once when motion is reduced", async () => {
    const { vp } = setup(true);
    vp.setCamera("walk");
    await vp.setView("3d");
    const scene = FakeScene.made[0];
    vp.stand({ x: 10, y: 20, facing: 180 });
    scene.calls = [];
    vp.fit();
    expect(scene.calls).toEqual(["stand 41,31 facing 30 zoom 1"]);
  });

  it("starts in the middle of the map, facing north, when 3D first shows in Walk", async () => {
    const { vp } = setup();
    vp.setCamera("walk");
    await vp.setView("3d");
    expect(FakeScene.made[0].calls).toContain("stand 41,31 facing 0");
  });

  it("leaves Walk for Iso and the top, and says where the figure is only in Walk", async () => {
    const { vp, scene } = await walking();
    expect(vp.figure()).toEqual({ x: 1.5, y: 2.5, facing: 30, zoom: 1 });
    vp.setCamera("iso");
    expect(vp.figure()).toBeNull();
    vp.setCamera("walk");
    vp.setCamera("top");
    expect(scene.calls.filter((c) => c.startsWith("preset"))).toHaveLength(2);
    expect(vp.figure()).toBeNull();
  });

  it("comes back to the very spot Iso looked at, when the figure has not walked", async () => {
    const { vp, scene } = await walking();
    vp.setCamera("iso");
    // The ground that was in the middle of the view, not the middle of its tile.
    expect(scene.calls).toEqual(["preset iso at 2.4,4.6"]);
    // From the top and back, too.
    vp.setCamera("top");
    vp.setCamera("walk");
    scene.calls = [];
    vp.setCamera("top");
    expect(scene.calls).toEqual(["preset top at 2.4,4.6"]);
    // Switching between Iso and the top, no figure stands anywhere: the stage keeps its spot.
    scene.calls = [];
    vp.setCamera("iso");
    expect(scene.calls).toEqual(["preset iso"]);
  });

  it("comes back looking at the figure, once it has walked or was stood elsewhere", async () => {
    const { vp, scene } = await walking();
    // It walked a tile east.
    scene.stage.standing = { ...scene.stage.standing, feet: [5, 0, 5] };
    vp.setCamera("iso");
    expect(scene.calls).toEqual(["preset iso"]);
    // Stood elsewhere by the page (a reference spot): the view comes back to there.
    vp.setCamera("walk");
    vp.stand({ x: 10, y: 20, facing: 0 });
    scene.calls = [];
    vp.setCamera("iso");
    expect(scene.calls).toEqual(["preset iso"]);
  });
});
