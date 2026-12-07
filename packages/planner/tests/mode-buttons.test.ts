// The mode buttons' keys: the arrows move one button along the row and stop at its ends; Home and
// End go to the first and the last button; other keys are not the row's.

import { describe, expect, it } from "vitest";
import { rowStep } from "../src/mode-buttons";

describe("moving along the mode buttons", () => {
  it("moves one button with the arrows and stops at the ends", () => {
    expect(rowStep("ArrowRight", 0, 4)).toBe(1);
    expect(rowStep("ArrowRight", 3, 4)).toBe(3);
    expect(rowStep("ArrowLeft", 2, 4)).toBe(1);
    expect(rowStep("ArrowLeft", 0, 4)).toBe(0);
  });

  it("goes to the ends with Home and End", () => {
    expect(rowStep("Home", 3, 4)).toBe(0);
    expect(rowStep("End", 1, 4)).toBe(3);
  });

  it("leaves other keys alone (Tab, the up and down arrows, letters, the mode keys)", () => {
    for (const key of ["Tab", "ArrowUp", "ArrowDown", "h", " ", "2"]) {
      expect(rowStep(key, 2, 4)).toBeNull();
    }
  });
});
