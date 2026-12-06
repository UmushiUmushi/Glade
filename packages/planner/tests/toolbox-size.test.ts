// The toolbox's height: never under 140 interface pixels, never over half the window, by drag and
// by keys (docs/planner/screen.md, Toolbox).

import { describe, expect, it } from "vitest";
import {
  clampToolboxHeight,
  TOOLBOX_MIN_HEIGHT,
  TOOLBOX_START_HEIGHT,
  toolboxDragHeight,
  toolboxMaxHeight,
  toolboxResizeKey,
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

describe("dragging the top edge", () => {
  it("makes the card taller going up and shorter going down", () => {
    expect(toolboxDragHeight(200, 500, 450, 1, 400)).toBe(250);
    expect(toolboxDragHeight(200, 500, 530, 1, 400)).toBe(170);
  });

  it("counts the move in interface pixels", () => {
    // 40 CSS px at 80 % is 50 interface pixels.
    expect(toolboxDragHeight(200, 500, 460, 0.8, 400)).toBe(250);
  });

  it("stops at the limits", () => {
    expect(toolboxDragHeight(200, 500, 0, 1, 400)).toBe(400);
    expect(toolboxDragHeight(200, 500, 900, 1, 400)).toBe(140);
  });
});

describe("the keys on the handle", () => {
  it("move by 10 with the arrows and 50 with Page Up and Page Down", () => {
    expect(toolboxResizeKey("ArrowUp", 200, 400)).toBe(210);
    expect(toolboxResizeKey("ArrowDown", 200, 400)).toBe(190);
    expect(toolboxResizeKey("PageUp", 200, 400)).toBe(250);
    expect(toolboxResizeKey("PageDown", 200, 400)).toBe(150);
  });

  it("go to the lowest with Home and the highest with End", () => {
    expect(toolboxResizeKey("Home", 200, 400)).toBe(140);
    expect(toolboxResizeKey("End", 200, 400)).toBe(400);
  });

  it("stop at the limits", () => {
    expect(toolboxResizeKey("ArrowDown", 140, 400)).toBe(140);
    expect(toolboxResizeKey("PageUp", 380, 400)).toBe(400);
  });

  it("leave other keys alone", () => {
    expect(toolboxResizeKey("1", 200, 400)).toBeNull();
    expect(toolboxResizeKey("ArrowLeft", 200, 400)).toBeNull();
    expect(toolboxResizeKey("Enter", 200, 400)).toBeNull();
  });
});
