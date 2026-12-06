// What the mouse, the trackpad and the keys ask of the camera: which button drags what, when a
// press is a drag and when a click, a mouse wheel and a pinch zoom while a two-finger move pans,
// and the keys that slide, turn and zoom, never while typing.

import { describe, expect, it } from "vitest";
import {
  cameraKey,
  DRAG_START_PX,
  dragFor,
  isDrag,
  isStill,
  motionOf,
  PINCH_MAX_PX,
  PINCH_ZOOM_PER_PX,
  STILL,
  WHEEL_MAX_NOTCHES,
  WHEEL_ZOOM_PER_NOTCH,
  wheelIntent,
  type WheelInput,
} from "../src/camera-input";

describe("dragFor", () => {
  it("a left drag slides the ground with the Hand, never orbits, and is another tool's", () => {
    expect(dragFor(0, true)).toBe("pan");
    expect(dragFor(0, false)).toBeNull();
  });

  it("a middle drag slides the ground with any tool", () => {
    expect(dragFor(1, true)).toBe("pan");
    expect(dragFor(1, false)).toBe("pan");
  });

  it("a right drag turns and tilts, with any tool", () => {
    expect(dragFor(2, true)).toBe("turn");
    expect(dragFor(2, false)).toBe("turn");
  });

  it("the other buttons (back, forward, a pen's eraser) are not the view's", () => {
    expect(dragFor(3, true)).toBeNull();
    expect(dragFor(4, true)).toBeNull();
    expect(dragFor(5, true)).toBeNull();
  });
});

describe("isDrag", () => {
  it("a press that moves under 4 px is a click", () => {
    expect(DRAG_START_PX).toBe(4);
    expect(isDrag(0, 0)).toBe(false);
    expect(isDrag(3, 0)).toBe(false);
    expect(isDrag(2, -2)).toBe(false);
    expect(isDrag(3.9, 0)).toBe(false);
  });

  it("one that moves 4 px or more, any way, is a drag", () => {
    expect(isDrag(4, 0)).toBe(true);
    expect(isDrag(0, -4)).toBe(true);
    expect(isDrag(3, 3)).toBe(true);
  });
});

/** Wheel events as browsers send them (deltaMode 0 is pixels, 1 is lines). */
const wheel = (e: Partial<WheelInput>): WheelInput => ({
  deltaX: 0,
  deltaY: 0,
  deltaMode: 0,
  ...e,
});
/** One notch away from the user: Chrome on Windows, Chrome on a Mac, Firefox. */
const NOTCH_UP = {
  windows: wheel({ deltaY: -100, wheelDeltaY: 120 }),
  mac: wheel({ deltaY: -4.000244140625, wheelDeltaY: 120 }),
  linux: wheel({ deltaY: -53, wheelDeltaY: 120 }),
  firefox: wheel({ deltaY: -3, deltaMode: 1 }),
};

describe("wheelIntent", () => {
  it("a mouse wheel zooms: one notch away zooms in a step, in every browser's numbers", () => {
    for (const e of Object.values(NOTCH_UP)) {
      const intent = wheelIntent(e);
      expect(intent).toMatchObject({ kind: "zoom", device: "wheel" });
      if (intent.kind === "zoom") expect(intent.factor).toBeCloseTo(WHEEL_ZOOM_PER_NOTCH);
    }
  });

  it("a notch towards the user zooms out by the same step", () => {
    const intent = wheelIntent(wheel({ deltaY: 100, wheelDeltaY: -120 }));
    expect(intent).toMatchObject({ kind: "zoom" });
    if (intent.kind === "zoom") expect(intent.factor).toBeCloseTo(1 / WHEEL_ZOOM_PER_NOTCH);
  });

  it("a fast spin zooms by its notches, up to a limit", () => {
    const two = wheelIntent(wheel({ deltaY: -200, wheelDeltaY: 240 }));
    const many = wheelIntent(wheel({ deltaY: -3000, wheelDeltaY: 3600 }));
    if (two.kind !== "zoom" || many.kind !== "zoom") throw new Error("a wheel zooms");
    expect(two.factor).toBeCloseTo(WHEEL_ZOOM_PER_NOTCH ** 2);
    expect(many.factor).toBeCloseTo(WHEEL_ZOOM_PER_NOTCH ** WHEEL_MAX_NOTCHES);
  });

  it("counts lines in lines, whatever the older wheelDelta says", () => {
    const intent = wheelIntent(wheel({ deltaY: -3, deltaMode: 1, wheelDeltaY: -3 }));
    if (intent.kind !== "zoom") throw new Error("a wheel zooms");
    expect(intent.factor).toBeCloseTo(WHEEL_ZOOM_PER_NOTCH);
  });

  it("a wheel with no wheelDelta is known by its size: a big step is a notch", () => {
    expect(wheelIntent(wheel({ deltaY: -100 }))).toMatchObject({ kind: "zoom", device: "wheel" });
    expect(wheelIntent(wheel({ deltaY: -4 }))).toMatchObject({ kind: "pan", device: "trackpad" });
  });

  it("a two-finger trackpad move pans: the map goes with the fingers", () => {
    // Chrome on a Mac: small steps, wheelDelta three times the step, often sideways too.
    expect(wheelIntent(wheel({ deltaX: 6, deltaY: -14, wheelDeltaY: 42 }))).toEqual({
      kind: "pan",
      dx: -6,
      dy: 14,
      device: "trackpad",
    });
    // Straight down, no sideways part: still not whole notches.
    expect(wheelIntent(wheel({ deltaY: 7, wheelDeltaY: -21 }))).toEqual({
      kind: "pan",
      dx: 0,
      dy: -7,
      device: "trackpad",
    });
  });

  it("a trackpad step that looks like a notch is still the trackpad's, mid-gesture", () => {
    const looksLikeANotch = wheel({ deltaY: 40, wheelDeltaY: -120 });
    expect(wheelIntent(looksLikeANotch)).toMatchObject({ kind: "zoom" });
    expect(wheelIntent(looksLikeANotch, true)).toEqual({
      kind: "pan",
      dx: 0,
      dy: -40,
      device: "trackpad",
    });
  });

  it("a pinch (a wheel event with Ctrl) zooms: spreading the fingers zooms in", () => {
    const spread = wheelIntent(wheel({ deltaY: -5, ctrlKey: true }));
    const close = wheelIntent(wheel({ deltaY: 5, ctrlKey: true }));
    if (spread.kind !== "zoom" || close.kind !== "zoom") throw new Error("a pinch zooms");
    expect(spread.device).toBe("pinch");
    expect(spread.factor).toBeCloseTo(Math.exp(5 * PINCH_ZOOM_PER_PX));
    expect(close.factor).toBeCloseTo(1 / spread.factor);
  });

  it("Ctrl with a mouse wheel zooms too, by no more than a pinch's biggest step", () => {
    const intent = wheelIntent(wheel({ deltaY: -100, wheelDeltaY: 120, ctrlKey: true }));
    if (intent.kind !== "zoom") throw new Error("Ctrl and the wheel zoom");
    expect(intent.factor).toBeCloseTo(Math.exp(PINCH_MAX_PX * PINCH_ZOOM_PER_PX));
  });

  it("a mouse wheel that Shift turned sideways still zooms; a sideways trackpad move pans", () => {
    const turned = wheel({ deltaX: -100, wheelDeltaX: 120, wheelDeltaY: 0, shiftKey: true });
    const intent = wheelIntent(turned);
    expect(intent).toMatchObject({ kind: "zoom", device: "wheel" });
    if (intent.kind === "zoom") expect(intent.factor).toBeCloseTo(WHEEL_ZOOM_PER_NOTCH);
    const sideways = wheel({ deltaX: 9, wheelDeltaX: -27, wheelDeltaY: 0, shiftKey: true });
    expect(wheelIntent(sideways)).toEqual({ kind: "pan", dx: -9, dy: 0, device: "trackpad" });
  });
});

describe("cameraKey", () => {
  it("W A S D slide the camera, in either case", () => {
    expect(cameraKey({ key: "w" })).toBe("forward");
    expect(cameraKey({ key: "A" })).toBe("left");
    expect(cameraKey({ key: "s" })).toBe("back");
    expect(cameraKey({ key: "D" })).toBe("right");
  });

  it("the arrows slide it too", () => {
    expect(cameraKey({ key: "ArrowUp" })).toBe("forward");
    expect(cameraKey({ key: "ArrowLeft" })).toBe("left");
    expect(cameraKey({ key: "ArrowDown" })).toBe("back");
    expect(cameraKey({ key: "ArrowRight" })).toBe("right");
  });

  it("Q and E turn it, + and - zoom", () => {
    expect(cameraKey({ key: "q" })).toBe("turn-left");
    expect(cameraKey({ key: "e" })).toBe("turn-right");
    expect(cameraKey({ key: "+" })).toBe("zoom-in");
    expect(cameraKey({ key: "=" })).toBe("zoom-in");
    expect(cameraKey({ key: "-" })).toBe("zoom-out");
  });

  it("none fire while typing in a field", () => {
    for (const key of ["w", "a", "s", "d", "q", "e", "+", "-", "ArrowUp", "ArrowLeft"])
      expect(cameraKey({ key, typing: true })).toBeNull();
  });

  it("none fire with Ctrl, Cmd or Alt: those are the browser's", () => {
    expect(cameraKey({ key: "s", ctrlKey: true })).toBeNull();
    expect(cameraKey({ key: "w", metaKey: true })).toBeNull();
    expect(cameraKey({ key: "ArrowLeft", altKey: true })).toBeNull();
    expect(cameraKey({ key: "-", ctrlKey: true })).toBeNull();
  });

  it("the arrows stay with a focused control; the letters still move the camera", () => {
    expect(cameraKey({ key: "ArrowRight", onControl: true })).toBeNull();
    expect(cameraKey({ key: "d", onControl: true })).toBe("right");
  });

  it("other keys are not the camera's: Tab stays the browser's", () => {
    expect(cameraKey({ key: "Tab" })).toBeNull();
    expect(cameraKey({ key: "h" })).toBeNull();
    expect(cameraKey({ key: "Shift" })).toBeNull();
  });
});

describe("motionOf", () => {
  it("adds up the held keys", () => {
    expect(motionOf(["forward", "right", "turn-left", "zoom-in"])).toEqual({
      forward: 1,
      right: 1,
      turn: 1,
      zoom: 1,
    });
    expect(motionOf(["back", "left", "turn-right", "zoom-out"])).toEqual({
      forward: -1,
      right: -1,
      turn: -1,
      zoom: -1,
    });
  });

  it("opposite keys cancel, and no keys is standing still", () => {
    expect(isStill(motionOf(["forward", "back", "left", "right"]))).toBe(true);
    expect(motionOf([])).toEqual(STILL);
    expect(isStill(motionOf(["turn-left"]))).toBe(false);
  });
});
