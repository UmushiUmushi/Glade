// The phone's toolbox sheet's height: never under 140 interface pixels, never over half the window
// (docs/planner/screen.md, Toolbox).

import { describe, expect, it } from "vitest";
import {
  clampToolboxHeight,
  TOOLBOX_MIN_HEIGHT,
  TOOLBOX_START_HEIGHT,
  toolboxMaxHeight,
} from "../src/toolbox-size";

describe("the toolbox's limits", () => {
  it("goes no lower than 140 interface pixels", () => {
    expect(TOOLBOX_MIN_HEIGHT).toBe(140);
    expect(clampToolboxHeight(20, 400)).toBe(140);
    expect(clampToolboxHeight(-5, 400)).toBe(140);
  });

  it("goes no higher than half the window, in interface pixels", () => {
    // A 1000 px window at 80 % interface size: half is 500 CSS px, 625 interface pixels.
    expect(toolboxMaxHeight(1000, 0.8)).toBe(625);
    expect(toolboxMaxHeight(900, 1)).toBe(450);
    expect(clampToolboxHeight(900, toolboxMaxHeight(900, 1))).toBe(450);
  });

  it("keeps the lowest when half the window is shorter still", () => {
    expect(toolboxMaxHeight(200, 1)).toBe(140);
    expect(clampToolboxHeight(500, 100)).toBe(140);
  });

  it("starts between the two", () => {
    expect(TOOLBOX_START_HEIGHT).toBeGreaterThanOrEqual(TOOLBOX_MIN_HEIGHT);
    expect(clampToolboxHeight(TOOLBOX_START_HEIGHT, 400)).toBe(TOOLBOX_START_HEIGHT);
  });

  it("keeps whole pixels", () => {
    expect(clampToolboxHeight(200.6, 400)).toBe(201);
  });
});
