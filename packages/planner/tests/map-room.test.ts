// The room the parts floating over the map take along its edges (roomClearOf): the largest part of
// the map none of them covers, with the parts where the desktop and the phone have them.

import { describe, expect, it } from "vitest";
import { roomClearOf, type CoverBox } from "../src/planner-layout";

/** A part's box from its left, top, right and bottom, in CSS px from the map's top left. */
const box = (left: number, top: number, right: number, bottom: number): CoverBox => ({
  left,
  top,
  right,
  bottom,
});

/** Whether a part overlaps the free part of a map `size` big that `room` leaves. */
function overlaps(
  size: { w: number; h: number },
  room: ReturnType<typeof roomClearOf>,
  c: CoverBox,
) {
  const [l, t, r, b] = [room.left, room.top, size.w - room.right, size.h - room.bottom];
  return c.left < r && c.right > l && c.top < b && c.bottom > t;
}

describe("the room the parts over the map take", () => {
  it("is none when nothing covers the map", () => {
    expect(roomClearOf({ w: 800, h: 600 }, [])).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });

  it("on a desktop at 1440 × 900: the bars at the top, the rail, the panels, the view bar", () => {
    const size = { w: 1440, h: 900 };
    // Measured in the Studio layout: the top bar, the rail, the options bar, the three panels
    // (Items open, Layers and Environment folded), the view bar and the hint with its pills.
    const parts = [
      box(10, 10, 1430, 54),
      box(10, 64, 54, 147),
      box(64, 64, 374, 109),
      box(1152, 64, 1430, 794),
      box(1152, 801, 1430, 842),
      box(1152, 849, 1430, 890),
      box(386, 846, 810, 890),
      box(13, 836, 265, 887),
    ];
    const room = roomClearOf(size, parts);
    expect(room).toEqual({ top: 109, right: 288, bottom: 64, left: 54 });
    for (const c of parts) expect(overlaps(size, room, c)).toBe(false);
  });

  it("on a phone at 390 × 844: the menu on the right, the mode row and the sheet at the bottom", () => {
    // The map's box under the top bar, 390 × 793: the menu with Undo and Redo, the row of modes
    // and the FPS pill above the sheet, and the sheet.
    const size = { w: 390, h: 793 };
    const parts = [box(336, 10, 380, 578), box(10, 556, 380, 607), box(0, 615, 390, 793)];
    const room = roomClearOf(size, parts);
    expect(room).toEqual({ top: 0, right: 54, bottom: 237, left: 0 });
    for (const c of parts) expect(overlaps(size, room, c)).toBe(false);
  });

  it("on a phone held sideways, between the modes and the menu, over the sheet", () => {
    // 844 × 339 under the top bar: the modes at the left above the sheet, the FPS pill, Undo,
    // Redo and the menu at the right, and the sheet open over the bottom half.
    const size = { w: 844, h: 339 };
    const parts = [box(10, 100, 160, 150), box(780, 130, 834, 150), box(690, 10, 834, 125)];
    const sheet = box(0, 161, 844, 339);
    const room = roomClearOf(size, [...parts, sheet]);
    expect(room).toEqual({ top: 0, right: 154, bottom: 178, left: 160 });
  });

  it("with every panel folded to its heading, takes them along the top, not down the side", () => {
    const size = { w: 1440, h: 900 };
    const parts = [box(10, 10, 1430, 54), box(64, 64, 374, 109), box(1152, 64, 1430, 105)];
    expect(roomClearOf(size, parts)).toEqual({ top: 109, right: 0, bottom: 0, left: 0 });
  });

  it("leaves out parts off the map, and takes all of it when nothing is left", () => {
    expect(roomClearOf({ w: 100, h: 100 }, [box(120, 0, 200, 100)])).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    expect(roomClearOf({ w: 100, h: 100 }, [box(-10, -10, 110, 110)])).toEqual({
      top: 0,
      right: 100,
      bottom: 100,
      left: 0,
    });
  });
});
