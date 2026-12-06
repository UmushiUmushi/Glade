// The planner's keys: tools, modes by number, the ruler, Preview, Fit and Esc; nothing while typing
// or with Ctrl, Cmd or Alt; in Preview only the ways back; never Tab; and Shift, held, swapping
// Camera and Pointer.

import { describe, expect, it } from "vitest";
import { keyAction, swapKey } from "../src/keys";
import { activeTool, initialPlanner, plannerReducer } from "../src/state";

const MODES = ["first", "second", "third"];
const s = initialPlanner({ mode: "first" });
const press = (key: string, extra = {}) => keyAction({ key, ...extra }, s, MODES);

describe("keys", () => {
  it("pick tools: H, V, L, M, O and Y, in either case", () => {
    expect(press("h")).toEqual({ type: "tool", tool: "camera" });
    expect(press("V")).toEqual({ type: "tool", tool: "pointer" });
    expect(press("l")).toEqual({ type: "tool", tool: "lasso" });
    expect(press("m")).toEqual({ type: "tool", tool: "select-rect" });
    expect(press("o")).toEqual({ type: "tool", tool: "select-circle" });
    expect(press("y")).toEqual({ type: "tool", tool: "magic" });
  });

  it("pick the map's modes by number, and nothing past the last", () => {
    expect(press("2")).toEqual({ type: "mode", mode: "second" });
    expect(press("4")).toBeNull();
  });

  it("toggle the ruler, open Preview, fit, and clear the selection with Esc", () => {
    expect(press("r")).toEqual({ type: "ruler", on: true });
    expect(press("p")).toEqual({ type: "preview", on: true });
    expect(press("f")).toEqual({ type: "fit" });
    expect(press("Escape")).toEqual({ type: "clear-selection" });
  });

  it("in Preview, only come back (Esc or P)", () => {
    const preview = plannerReducer(s, { type: "preview", on: true });
    expect(keyAction({ key: "Escape" }, preview, MODES)).toEqual({ type: "preview", on: false });
    expect(keyAction({ key: "p" }, preview, MODES)).toEqual({ type: "preview", on: false });
    expect(keyAction({ key: "h" }, preview, MODES)).toBeNull();
  });

  it("leave typing, Ctrl, Cmd, Alt and Tab alone", () => {
    expect(press("h", { typing: true })).toBeNull();
    expect(press("z", { ctrlKey: true })).toBeNull();
    expect(press("h", { metaKey: true })).toBeNull();
    expect(press("h", { altKey: true })).toBeNull();
    expect(press("Tab")).toBeNull();
    expect(press("q")).toBeNull();
  });

  it("leave the camera's keys to the viewport", () => {
    for (const key of ["w", "a", "s", "d", "q", "e", "+", "-", "ArrowUp", "ArrowLeft"])
      expect(press(key)).toBeNull();
  });
});

describe("Shift", () => {
  it("swaps Camera and Pointer while held, and back when let go", () => {
    const down = swapKey({ key: "Shift" }, true);
    const up = swapKey({ key: "Shift" }, false);
    expect(down).toEqual({ type: "swap", on: true });
    expect(up).toEqual({ type: "swap", on: false });
    if (!down || !up) return;
    const held = plannerReducer(s, down);
    expect(activeTool(s)).toBe("pointer");
    expect(activeTool(held)).toBe("camera");
    expect(activeTool(plannerReducer(held, up))).toBe("pointer");
  });

  it("does not swap while typing (capitals) or in a chord with Ctrl, Cmd or Alt", () => {
    expect(swapKey({ key: "Shift", typing: true }, true)).toBeNull();
    expect(swapKey({ key: "Shift", ctrlKey: true }, true)).toBeNull();
    expect(swapKey({ key: "Shift", metaKey: true }, true)).toBeNull();
    expect(swapKey({ key: "Shift", altKey: true }, true)).toBeNull();
  });

  it("always swaps back when let go, wherever the key-up lands", () => {
    expect(swapKey({ key: "Shift", typing: true }, false)).toEqual({ type: "swap", on: false });
    expect(swapKey({ key: "Shift", ctrlKey: true }, false)).toEqual({ type: "swap", on: false });
  });

  it("is the only key that swaps", () => {
    expect(swapKey({ key: "h" }, true)).toBeNull();
    expect(swapKey({ key: "Control" }, false)).toBeNull();
  });
});
