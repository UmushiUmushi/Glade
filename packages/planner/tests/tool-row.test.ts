// The tool row's keys: the arrows move one button along the row and stop at its ends; Home and
// End go to the first and the last button; other keys are not the row's.

import { describe, expect, it } from "vitest";
import { rowStep, TOOL_DEFS } from "../src/tool-row";

describe("moving along the tool row", () => {
  it("moves one button with the arrows and stops at the ends", () => {
    expect(rowStep("ArrowRight", 0, 6)).toBe(1);
    expect(rowStep("ArrowRight", 5, 6)).toBe(5);
    expect(rowStep("ArrowLeft", 3, 6)).toBe(2);
    expect(rowStep("ArrowLeft", 0, 6)).toBe(0);
  });

  it("goes to the ends with Home and End", () => {
    expect(rowStep("Home", 4, 6)).toBe(0);
    expect(rowStep("End", 1, 6)).toBe(5);
  });

  it("leaves other keys alone (Tab, the up and down arrows, letters)", () => {
    for (const key of ["Tab", "ArrowUp", "ArrowDown", "h", " "]) {
      expect(rowStep(key, 2, 6)).toBeNull();
    }
  });
});

describe("the tools every mode has", () => {
  it("are the Pointer, then the Hand, each with its key", () => {
    expect(TOOL_DEFS.map((t) => [t.id, t.shortcut])).toEqual([
      ["pointer", "V"],
      ["hand", "H"],
    ]);
  });
});
