// The phone's toolbox sheet: what a drag on its top line does. Up far enough opens it, down far
// enough closes it, a short drag says nothing; the distance is in interface pixels.

import { describe, expect, it } from "vitest";
import { SHEET_DRAG_MIN, sheetDrag } from "../src/toolbox";

describe("sheetDrag", () => {
  it("opens on a drag up and closes on a drag down", () => {
    expect(sheetDrag(-40, 1)).toBe(true);
    expect(sheetDrag(40, 1)).toBe(false);
  });

  it("says nothing for a drag shorter than the least", () => {
    expect(sheetDrag(SHEET_DRAG_MIN - 1, 1)).toBeNull();
    expect(sheetDrag(-(SHEET_DRAG_MIN - 1), 1)).toBeNull();
    expect(sheetDrag(0, 1)).toBeNull();
  });

  it("measures in interface pixels", () => {
    // At 80 %, 24 interface pixels are 19.2 CSS pixels.
    expect(sheetDrag(20, 0.8)).toBe(false);
    expect(sheetDrag(19, 0.8)).toBeNull();
    // A unit that is no size counts as one.
    expect(sheetDrag(30, 0)).toBe(false);
  });
});
