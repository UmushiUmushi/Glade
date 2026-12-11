// The plan's camera maths: fitting a map, the box on screen, screen and world points both ways,
// panning with the pointer, and zooming toward a point within limits: out to the whole map with a
// 10 % margin, in to 4 tiles across the view.

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  fitPlan,
  fitPlanIn,
  keepOverMap,
  panPlan,
  planToScreen,
  planVisible,
  planZoomRange,
  screenToPlan,
  usableRoom,
  zoomPlan,
  ZOOM_IN_TILES,
  ZOOM_OUT_MARGIN,
} from "../src/plan-camera";

const map = { x: 0, y: 0, w: 320, h: 288 };
const size = { w: 1000, h: 600 };

describe("fitPlan", () => {
  it("centres the whole map, fitting the tighter side with a margin", () => {
    const cam = fitPlan(map, size, 0.05);
    expect(cam.cx).toBe(160);
    expect(cam.cy).toBe(144);
    expect(cam.pxPerUnit).toBeCloseTo((600 * 0.9) / 288);
    const seen = planVisible(cam, size);
    expect(seen.x).toBeLessThan(0);
    expect(seen.y).toBeLessThan(0);
    expect(seen.x + seen.w).toBeGreaterThan(320);
  });
});

describe("fitPlanIn", () => {
  it("centres the whole map in the part of the view the room leaves free", () => {
    const room = { top: 100, right: 300, bottom: 60, left: 50 };
    const cam = fitPlanIn(map, size, room, 0.05);
    // The free part is 650 × 440, its middle at (375, 320).
    expect(cam.pxPerUnit).toBeCloseTo((440 * 0.9) / 288);
    const [a, b] = [
      planToScreen(cam, size, { x: 0, y: 0 }),
      planToScreen(cam, size, { x: 320, y: 288 }),
    ];
    expect((a.x + b.x) / 2).toBeCloseTo(375);
    expect((a.y + b.y) / 2).toBeCloseTo(320);
    expect(a.x).toBeGreaterThanOrEqual(50);
    expect(b.x).toBeLessThanOrEqual(1000 - 300);
    expect(a.y).toBeGreaterThanOrEqual(100);
    expect(b.y).toBeLessThanOrEqual(600 - 60);
  });

  it("is fitPlan with no room", () => {
    expect(fitPlanIn(map, size, { top: 0, right: 0, bottom: 0, left: 0 })).toEqual(
      fitPlan(map, size),
    );
  });
});

describe("usableRoom", () => {
  it("keeps the room asked for, none below 0", () => {
    expect(usableRoom({ top: 109, right: 288, bottom: 64, left: -4 }, size)).toEqual({
      top: 109,
      right: 288,
      bottom: 64,
      left: 0,
    });
  });

  it("takes the whole view a way where the room would leave less than 40 % of it", () => {
    // 300 of 1000 px left across: the whole width; 400 of 600 up: the room asked for.
    expect(usableRoom({ top: 100, right: 500, bottom: 100, left: 200 }, size)).toEqual({
      top: 100,
      right: 0,
      bottom: 100,
      left: 0,
    });
  });
});

describe("screen and world", () => {
  it("round-trip for any point and camera", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -50, max: 400, noNaN: true }),
        fc.double({ min: -50, max: 400, noNaN: true }),
        fc.double({ min: 0.1, max: 40, noNaN: true }),
        (x, y, pxPerUnit) => {
          const cam = { cx: 160, cy: 144, pxPerUnit };
          const back = screenToPlan(cam, size, planToScreen(cam, size, { x, y }));
          expect(back.x).toBeCloseTo(x, 6);
          expect(back.y).toBeCloseTo(y, 6);
        },
      ),
    );
  });

  it("puts the camera's centre in the middle of the screen", () => {
    expect(planToScreen({ cx: 10, cy: 20, pxPerUnit: 3 }, size, { x: 10, y: 20 })).toEqual({
      x: 500,
      y: 300,
    });
  });
});

describe("panPlan", () => {
  it("moves the map with the pointer", () => {
    const cam = { cx: 100, cy: 100, pxPerUnit: 2 };
    const before = planToScreen(cam, size, { x: 120, y: 80 });
    const after = planToScreen(panPlan(cam, 30, -10), size, { x: 120, y: 80 });
    expect(after.x - before.x).toBeCloseTo(30);
    expect(after.y - before.y).toBeCloseTo(-10);
  });
});

describe("planZoomRange", () => {
  it("zooms out to the whole map with 10 % of the view round it on each side", () => {
    expect(ZOOM_OUT_MARGIN).toBe(0.1);
    const out = planZoomRange(map, size, 1).min;
    // The map's height is the tighter side: it fills the middle 80 % of the view's height.
    expect(288 * out).toBeCloseTo(600 * 0.8);
    const seen = planVisible({ cx: 160, cy: 144, pxPerUnit: out }, size);
    expect(seen.y).toBeCloseTo(-0.1 * seen.h);
    expect(seen.x).toBeLessThan(-0.1 * seen.w);
  });

  it("zooms in to 4 tiles across the view's width", () => {
    expect(ZOOM_IN_TILES).toBe(4);
    expect(size.w / planZoomRange(map, size, 1).max).toBeCloseTo(4);
    // Tiles two world units wide: 4 of them are 8 units.
    expect(size.w / planZoomRange(map, size, 2).max).toBeCloseTo(8);
  });

  it("on a map too small for 4 tiles across, the whole map is as close as it gets", () => {
    const tiny = { x: 0, y: 0, w: 1, h: 1 };
    const range = planZoomRange(tiny, size, 1);
    expect(range.max).toBe(range.min);
  });
});

describe("zoomPlan", () => {
  const fit = fitPlan(map, size);
  const range = planZoomRange(map, size, 1);

  it("keeps the point under the pointer where it is", () => {
    const at = { x: 700, y: 150 };
    const under = screenToPlan(fit, size, at);
    const zoomed = zoomPlan(fit, 2, at, size, range);
    expect(zoomed.pxPerUnit).toBeCloseTo(fit.pxPerUnit * 2);
    const still = screenToPlan(zoomed, size, at);
    expect(still.x).toBeCloseTo(under.x);
    expect(still.y).toBeCloseTo(under.y);
  });

  it("stops at the zoom limits, and stays put there", () => {
    const at = { x: 500, y: 300 };
    const close = zoomPlan(fit, 1000, at, size, range);
    expect(close.pxPerUnit).toBeCloseTo(range.max);
    expect(planVisible(close, size).w).toBeCloseTo(4);
    expect(zoomPlan(close, 2, { x: 10, y: 10 }, size, range)).toBe(close);
    const far = zoomPlan(fit, 0.001, at, size, range);
    expect(far.pxPerUnit).toBeCloseTo(range.min);
    expect(zoomPlan(far, 0.5, { x: 10, y: 10 }, size, range)).toBe(far);
  });

  it("past a limit already (as Fit can be), never goes the other way", () => {
    const at = { x: 500, y: 300 };
    const out = { ...fit, pxPerUnit: range.min / 2 };
    expect(zoomPlan(out, 0.5, at, size, range)).toBe(out);
    expect(zoomPlan(out, 1.5, at, size, range).pxPerUnit).toBeCloseTo(out.pxPerUnit * 1.5);
  });
});

describe("keepOverMap", () => {
  it("leaves a camera whose middle is over the map as it is", () => {
    const cam = { cx: 10, cy: 280, pxPerUnit: 3 };
    expect(keepOverMap(cam, map)).toBe(cam);
  });

  it("brings the middle of the screen back to the map's nearest edge", () => {
    expect(keepOverMap({ cx: -40, cy: 500, pxPerUnit: 3 }, map)).toEqual({
      cx: 0,
      cy: 288,
      pxPerUnit: 3,
    });
    expect(keepOverMap({ cx: 999, cy: -1, pxPerUnit: 3 }, map)).toMatchObject({ cx: 320, cy: 0 });
  });
});
