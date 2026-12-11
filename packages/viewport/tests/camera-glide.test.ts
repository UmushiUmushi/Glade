// The view glides (camera-glide): each frame covers the same share of what is left, so a glide
// eases out and lands in about GLIDE_MS whatever the frame rate; notches add up and the view goes
// on gliding from where it is, never starting over; a glide's target stays within the zoom's
// limits; a held zoom key zooms by itself only after its press's step; Fit eases out to the end in
// FIT_GLIDE_MS, zooming about the spot both views show in the same place.

import { describe, expect, it } from "vitest";
import {
  addTurn,
  addZoom,
  blendPlan,
  blendPose,
  FIT_GLIDE_MS,
  fitShare,
  GLIDE_MS,
  gliding,
  glideShare,
  glideStep,
  heldZoomTime,
  KEY_ZOOM_HOLD_MS,
  NO_GLIDE,
  turnNorth,
  zoomPath,
  type Glide,
} from "../src/camera-glide";
import { WHEEL_ZOOM_PER_NOTCH } from "../src/camera-input";
import { planToScreen } from "../src/plan-camera";

const ROOM = { in: 100, out: 100 };
const AT = { x: 300, y: 100 };
const FRAME_S = 0.016;

/** Frames of a glide until it lands: each frame's zoom and turn, and how long it took (ms). */
function landing(g: Glide, frameS = FRAME_S) {
  const zooms: number[] = [];
  const turns: number[] = [];
  let ms = 0;
  let north = false;
  while (gliding(g)) {
    const step = glideStep(g, frameS);
    zooms.push(step.zoom);
    turns.push(step.turn);
    north ||= step.north;
    g = step.rest;
    ms += frameS * 1000;
    if (ms > 5000) throw new Error("the glide never lands");
  }
  const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
  return { zooms, turns, ms, north, zoom: sum(zooms), turn: sum(turns) };
}

describe("a glide", () => {
  it("covers the same share of what is left each moment, whatever the frame rate", () => {
    expect(glideShare(0)).toBe(0);
    expect(glideShare(-1)).toBe(0);
    expect(glideShare(GLIDE_MS / 1000)).toBeGreaterThan(0.99);
    // Two frames of 8 ms leave as much as one of 16 ms.
    expect((1 - glideShare(0.008)) ** 2).toBeCloseTo(1 - glideShare(0.016), 12);
    // A stalled page finishes it.
    expect(glideShare(5)).toBeCloseTo(1, 12);
  });

  it("eases a wheel's notch to its target zoom in about 200 ms, each frame a smaller step", () => {
    const g = addZoom(NO_GLIDE, WHEEL_ZOOM_PER_NOTCH, AT, ROOM);
    const { zooms, ms, zoom } = landing(g);
    expect(zoom).toBeCloseTo(Math.log(WHEEL_ZOOM_PER_NOTCH), 12);
    expect(ms).toBeGreaterThanOrEqual(150);
    expect(ms).toBeLessThanOrEqual(250);
    for (let i = 1; i < zooms.length - 1; i++) expect(zooms[i]).toBeLessThan(zooms[i - 1]);
    // Half way in time, most of the way there.
    const halfway = zooms.slice(0, Math.round(GLIDE_MS / 2 / 16)).reduce((a, b) => a + b, 0);
    expect(halfway / zoom).toBeGreaterThan(0.85);
    expect(halfway / zoom).toBeLessThan(0.95);
  });

  it("lands at the same time at 30 and 60 frames a second", () => {
    const g = addZoom(NO_GLIDE, 1.25, null, ROOM);
    const fast = landing(g, 1 / 60);
    const slow = landing(g, 1 / 30);
    expect(Math.abs(fast.ms - slow.ms)).toBeLessThanOrEqual(34);
    expect(slow.zoom).toBeCloseTo(fast.zoom, 12);
  });

  it("zooms towards the latest pointer, and forgets it once it lands", () => {
    let g = addZoom(NO_GLIDE, 1.2, { x: 1, y: 2 }, ROOM);
    g = addZoom(g, 1.2, AT, ROOM);
    const step = glideStep(g, FRAME_S);
    expect(step.at).toEqual(AT);
    expect(glideStep(g, 10).rest).toEqual(NO_GLIDE);
  });
});

describe("notches", () => {
  it("add up: each moves the target on, and the view goes on gliding from where it is, faster", () => {
    let g = addZoom(NO_GLIDE, WHEEL_ZOOM_PER_NOTCH, AT, ROOM);
    const steps: number[] = [];
    for (let i = 0; i < 3; i++) {
      const s = glideStep(g, FRAME_S);
      steps.push(s.zoom);
      g = s.rest;
    }
    // A second notch while it glides: no stop, no start over from still.
    g = addZoom(g, WHEEL_ZOOM_PER_NOTCH, AT, ROOM);
    const after = landing(g);
    expect(after.zooms[0]).toBeGreaterThan(steps[2]);
    for (const z of [...steps, ...after.zooms]) expect(z).toBeGreaterThan(0);
    const total = steps.reduce((a, b) => a + b, 0) + after.zoom;
    expect(total).toBeCloseTo(2 * Math.log(WHEEL_ZOOM_PER_NOTCH), 12);
  });

  it("in and out cancel out", () => {
    let g = addZoom(NO_GLIDE, 1.2, AT, ROOM);
    g = addZoom(g, 1 / 1.2, AT, ROOM);
    expect(g.zoom).toBeCloseTo(0, 12);
  });
});

describe("the zoom's limits", () => {
  it("hold the target: it eases to a limit and stops there, and a notch past it adds nothing", () => {
    const room = { in: 1.1, out: 100 };
    let g = addZoom(NO_GLIDE, 1.2, AT, room);
    expect(g.zoom).toBeCloseTo(Math.log(1.1), 12);
    g = addZoom(g, 1.2, AT, room);
    expect(g.zoom).toBeCloseTo(Math.log(1.1), 12);
    const { zooms, zoom } = landing(g);
    expect(zoom).toBeCloseTo(Math.log(1.1), 12);
    // Never past it and back: every step goes the same way, smaller and smaller.
    for (const z of zooms) expect(z).toBeGreaterThan(0);
    expect(zooms.at(-1)!).toBeLessThan(zooms[0] / 10);
  });

  it("at a limit, zooming the other way still glides", () => {
    const g = addZoom(NO_GLIDE, 1 / 1.2, AT, { in: 1, out: 2 });
    expect(g.zoom).toBeCloseTo(-Math.log(1.2), 12);
    expect(addZoom(NO_GLIDE, 1.2, AT, { in: 1, out: 2 }).zoom).toBe(0);
  });

  it("ignores a zoom that is no zoom", () => {
    expect(addZoom(NO_GLIDE, 0, AT, ROOM)).toBe(NO_GLIDE);
    expect(addZoom(NO_GLIDE, Number.NaN, AT, ROOM)).toBe(NO_GLIDE);
  });
});

describe("turns", () => {
  it("add up, and glide to the end", () => {
    let g = addTurn(NO_GLIDE, 45);
    g = addTurn(g, 45);
    const { turn, turns } = landing(g);
    expect(turn).toBeCloseTo(90, 12);
    for (let i = 1; i < turns.length - 1; i++) expect(turns[i]).toBeLessThan(turns[i - 1]);
  });

  it("turn north up the short way round, and land exactly there", () => {
    expect(turnNorth(NO_GLIDE, 30).turn).toBeCloseTo(-30, 12);
    expect(turnNorth(NO_GLIDE, -170).turn).toBeCloseTo(170, 12);
    expect(turnNorth(NO_GLIDE, 200).turn).toBeCloseTo(160, 12);
    const { turn, north } = landing(turnNorth(addTurn(NO_GLIDE, 10), 30));
    expect(turn).toBeCloseTo(-30, 12);
    expect(north).toBe(true);
    // North up already: nothing to turn, but it still lands north up.
    expect(landing(turnNorth(NO_GLIDE, 0)).north).toBe(true);
  });

  it("stop ending north up once turned on", () => {
    const g = addTurn(turnNorth(NO_GLIDE, 30), 5);
    expect(g.north).toBe(false);
    expect(landing(g).north).toBe(false);
  });
});

describe("a held zoom key", () => {
  it("zooms by itself only once held past the press's step", () => {
    const hold = KEY_ZOOM_HOLD_MS / 1000;
    expect(heldZoomTime(0, 0.1)).toBe(0);
    expect(heldZoomTime(hold - 0.05, 0.1)).toBeCloseTo(0.05, 12);
    expect(heldZoomTime(hold + 1, 0.1)).toBeCloseTo(0.1, 12);
  });
});

describe("Fit", () => {
  it("eases out, to the end in FIT_GLIDE_MS", () => {
    expect(fitShare(0)).toBe(0);
    expect(fitShare(FIT_GLIDE_MS / 2)).toBeGreaterThan(0.8);
    expect(fitShare(FIT_GLIDE_MS)).toBe(1);
    expect(fitShare(10 * FIT_GLIDE_MS)).toBe(1);
    for (let ms = 16; ms < FIT_GLIDE_MS; ms += 16)
      expect(fitShare(ms)).toBeGreaterThan(fitShare(ms - 16));
  });

  it("zooms out about the spot both views show in the same place, not sweeping across the map", () => {
    const size = { w: 400, h: 300 };
    // Close in on a corner, then the whole map.
    const near = { cx: 5, cy: 4, pxPerUnit: 100 };
    const whole = { cx: 20, cy: 15, pxPerUnit: 9 };
    expect(blendPlan(near, whole, 0)).toEqual(near);
    const end = blendPlan(near, whole, 1);
    expect(end.cx).toBeCloseTo(whole.cx, 9);
    expect(end.cy).toBeCloseTo(whole.cy, 9);
    expect(end.pxPerUnit).toBeCloseTo(whole.pxPerUnit, 9);
    // The spot that is at the same place on screen in both views.
    const wa = 1 / near.pxPerUnit;
    const wb = 1 / whole.pxPerUnit;
    const spot = { x: (5 * wb - 20 * wa) / (wb - wa), y: (4 * wb - 15 * wa) / (wb - wa) };
    const there = planToScreen(near, size, spot);
    const thereAfter = planToScreen(whole, size, spot);
    expect(thereAfter.x).toBeCloseTo(there.x, 6);
    expect(thereAfter.y).toBeCloseTo(there.y, 6);
    for (const share of [0.1, 0.5, 0.9]) {
      const cam = blendPlan(near, whole, share);
      const now = planToScreen(cam, size, spot);
      expect(now.x).toBeCloseTo(there.x, 6);
      expect(now.y).toBeCloseTo(there.y, 6);
    }
    // The zoom goes evenly in steps: half way in share, half way in steps.
    const half = zoomPath([5, 4], [20, 15], wa, wb, 0.5);
    expect(1 / half.width).toBeCloseTo(Math.sqrt(100 * 9), 9);
    expect(blendPlan(near, whole, 0.5)).toEqual({
      cx: half.point[0],
      cy: half.point[1],
      pxPerUnit: 1 / half.width,
    });
  });

  it("slides in a line between views that show as much", () => {
    const a = { cx: 0, cy: 0, pxPerUnit: 10 };
    const b = { cx: 10, cy: 20, pxPerUnit: 10 };
    expect(blendPlan(a, b, 0.25)).toEqual({ cx: 2.5, cy: 5, pxPerUnit: 10 });
  });

  it("turns the 3D camera the short way round, and tilts in a line", () => {
    const a = { target: [0, 0, 0] as [number, number, number], yaw: 170, pitch: 30, reach: 10 };
    const b = { target: [0, 0, 0] as [number, number, number], yaw: -170, pitch: 50, reach: 40 };
    const half = blendPose(a, b, 0.5);
    expect(Math.abs(half.yaw)).toBeCloseTo(180, 9);
    expect(half.pitch).toBeCloseTo(40, 9);
    expect(half.reach).toBeCloseTo(20, 9);
    expect(blendPose(a, b, 1).target).toEqual([0, 0, 0]);
  });
});
