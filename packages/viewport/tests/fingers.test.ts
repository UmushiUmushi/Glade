// What fingers on the map ask of the camera, with made-up fingers: one finger slides the map with
// the Camera, or with a tool that takes taps, once it has moved 8 px, and the ground under it
// follows it; one that lifts before is a tap. Two fingers slide with any tool, a pinch zooms on
// their middle and a twist turns the view once it has turned 10°.

import { describe, expect, it } from "vitest";
import {
  createFingers,
  FINGER_DRAG_START_PX,
  isFingerDrag,
  twoFingerSteps,
  TWIST_START_DEG,
  type FingerStep,
} from "../src/fingers";

/** A finger at (x, y). */
const p = (x: number, y: number) => ({ x, y });

/** The point at `deg` degrees (clockwise on screen) and `r` px from `c`. */
function around(c: { x: number; y: number }, r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return p(c.x + r * Math.cos(a), c.y + r * Math.sin(a));
}

/** Every step the fingers asked for, of one kind. */
const only = (steps: FingerStep[], kind: FingerStep["kind"]) =>
  steps.filter((s) => s.kind === kind);

describe("one finger", () => {
  it("is a tap until it has moved 8 px", () => {
    expect(FINGER_DRAG_START_PX).toBe(8);
    expect(isFingerDrag(7.9, 0)).toBe(false);
    expect(isFingerDrag(5, 6)).toBe(false);
    expect(isFingerDrag(8, 0)).toBe(true);
    expect(isFingerDrag(0, -8)).toBe(true);
    expect(isFingerDrag(6, 6)).toBe(true);
  });

  it("with the Camera, slides the map once it has moved 8 px, by all of it", () => {
    const f = createFingers();
    f.down(1, p(100, 100), true);
    expect(f.move(1, p(104, 100))).toEqual([]);
    expect(f.move(1, p(107, 103))).toEqual([]);
    expect(f.moving()).toBe(false);
    // The ground that was under the finger when it went down comes under it.
    expect(f.move(1, p(108, 102))).toEqual([{ kind: "pan", dx: 8, dy: 2, at: p(108, 102) }]);
    expect(f.moving()).toBe(true);
    // From then on the ground follows the finger, step by step, and the steps add up.
    const steps = [f.move(1, p(110, 105)), f.move(1, p(160, 150)), f.move(1, p(160, 150))];
    expect(steps).toEqual([
      [{ kind: "pan", dx: 2, dy: 3, at: p(110, 105) }],
      [{ kind: "pan", dx: 50, dy: 45, at: p(160, 150) }],
      [],
    ]);
    // Even back within 8 px of where it went down.
    expect(f.move(1, p(101, 100))).toEqual([{ kind: "pan", dx: -59, dy: -50, at: p(101, 100) }]);
    f.up(1);
    expect(f.count()).toBe(0);
    expect(f.moving()).toBe(false);
  });

  it("with another tool is the tool's: the view stays, however far it goes", () => {
    const f = createFingers();
    f.down(1, p(100, 100), false);
    expect(f.move(1, p(150, 100))).toEqual([]);
    expect(f.move(1, p(300, 200))).toEqual([]);
    expect(f.moving()).toBe(false);
  });

  it("that taps (moves under 8 px and lifts) leaves the view where it was", () => {
    const f = createFingers();
    f.down(1, p(100, 100), true);
    expect(f.move(1, p(105, 105))).toEqual([]);
    f.up(1);
    expect(f.move(1, p(200, 200))).toEqual([]);
  });

  it("is a tap where it lifts, when it moved under 8 px and was the only finger", () => {
    const f = createFingers();
    f.down(1, p(100, 100), false, true);
    f.move(1, p(104, 103));
    expect(f.up(1)).toEqual(p(104, 103));
    f.down(2, p(100, 100), false, true);
    f.move(2, p(100, 108));
    expect(f.up(2)).toBeNull();
    // Two fingers are never a tap, nor what is left of them.
    f.down(3, p(100, 100), false, true);
    f.down(4, p(200, 100), false, true);
    expect(f.up(4)).toBeNull();
    expect(f.up(3)).toBeNull();
  });

  it("with a tool that takes taps (the Pointer), slides the map once it has moved 8 px", () => {
    const f = createFingers();
    f.down(1, p(100, 100), false, true);
    expect(f.move(1, p(105, 100))).toEqual([]);
    expect(f.move(1, p(110, 100))).toEqual([{ kind: "pan", dx: 10, dy: 0, at: p(110, 100) }]);
    expect(f.up(1)).toBeNull();
  });
});

describe("two fingers", () => {
  /** Two fingers down at (100, 200) and (300, 200), with a tool (not the Camera) unless asked. */
  function two(hand = false) {
    const f = createFingers();
    f.down(1, p(100, 200), hand);
    f.down(2, p(300, 200), hand);
    return f;
  }

  it("slide the map with their middle, with any tool in hand, from the first pixel", () => {
    for (const hand of [false, true]) {
      const f = two(hand);
      expect(f.moving()).toBe(true);
      expect(f.move(1, p(110, 205))).toEqual([
        { kind: "pan", dx: 5, dy: 2.5, at: p(205, 202.5) },
        { kind: "zoom", factor: Math.hypot(190, -5) / 200, at: p(205, 202.5) },
      ]);
      // The other finger catches up: together the middle has moved by as much as each finger.
      const steps = f.move(2, p(310, 205));
      expect(only(steps, "pan")).toEqual([{ kind: "pan", dx: 5, dy: 2.5, at: p(210, 205) }]);
      expect(only(steps, "zoom")[0]).toMatchObject({ at: p(210, 205) });
      expect(only(steps, "turn")).toEqual([]);
    }
  });

  it("pinch: spread apart zooms in on their middle, closer together zooms out", () => {
    const f = two();
    expect(f.move(2, p(400, 200))).toEqual([
      { kind: "pan", dx: 50, dy: 0, at: p(250, 200) },
      { kind: "zoom", factor: 1.5, at: p(250, 200) },
    ]);
    // Both fingers spread about a still middle: no slide, a zoom of 2 on the middle.
    const g = two();
    g.move(1, p(50, 200));
    const steps = g.move(2, p(350, 200));
    expect(only(steps, "zoom")).toEqual([{ kind: "zoom", factor: 300 / 250, at: p(200, 200) }]);
    const back = g.move(1, p(150, 200));
    expect(only(back, "zoom")).toEqual([{ kind: "zoom", factor: 200 / 300, at: p(250, 200) }]);
  });

  it("twist: no turn until the fingers have turned 10°, then the view turns with them", () => {
    expect(TWIST_START_DEG).toBe(10);
    const f = createFingers();
    // The second finger goes round the first, 200 px away.
    const a = p(100, 200);
    f.down(1, a, false);
    f.down(2, around(a, 200, 0), false);
    const turn = (steps: FingerStep[]) => {
      const t = only(steps, "turn")[0];
      return t?.kind === "turn" ? t.deg : 0;
    };
    // A few degrees of twist in a slide or a pinch don't turn the view.
    expect(turn(f.move(2, around(a, 200, 4)))).toBe(0);
    expect(turn(f.move(2, around(a, 200, 9)))).toBe(0);
    // Past 10° it turns from there, by as much as the fingers turn: no jump.
    expect(turn(f.move(2, around(a, 200, 14)))).toBeCloseTo(4, 6);
    expect(turn(f.move(2, around(a, 200, 24)))).toBeCloseTo(10, 6);
    // Back again: it turns back, with no new dead zone.
    expect(turn(f.move(2, around(a, 200, 20)))).toBeCloseTo(-4, 6);
    // Turning round the middle of the fingers.
    const steps = f.move(2, around(a, 200, 30));
    expect(only(steps, "turn")[0]).toMatchObject({ at: only(steps, "pan")[0].at });
  });

  it("twist the other way turns the other way, past the same 10°", () => {
    const f = createFingers();
    const a = p(100, 200);
    f.down(1, a, false);
    f.down(2, around(a, 200, 0), false);
    expect(only(f.move(2, around(a, 200, -9)), "turn")).toEqual([]);
    const t = only(f.move(2, around(a, 200, -15)), "turn")[0];
    expect(t.kind === "turn" && t.deg).toBeCloseTo(-5, 6);
  });

  it("twist clockwise on screen turns the heading left (above 0), the map turning with them", () => {
    const s = twoFingerSteps(p(100, 200), p(300, 200), p(100, 200), around(p(100, 200), 200, 30));
    expect(s.deg).toBeCloseTo(30, 6);
    const anti = twoFingerSteps(
      p(100, 200),
      p(300, 200),
      p(100, 200),
      around(p(100, 200), 200, -30),
    );
    expect(anti.deg).toBeCloseTo(-30, 6);
    // Across the line where the angle wraps round, a small twist is still small.
    const wrapped = twoFingerSteps(p(300, 200), p(100, 201), p(300, 200), p(100, 199));
    expect(Math.abs(wrapped.deg)).toBeLessThan(1);
  });

  it("start from where the first finger is when the second comes down, not where it began", () => {
    const f = createFingers();
    f.down(1, p(100, 200), false);
    f.move(1, p(160, 260));
    f.down(2, p(300, 200), false);
    expect(f.move(2, p(310, 200))).toEqual([
      { kind: "pan", dx: 5, dy: 0, at: p(235, 230) },
      expect.objectContaining({ kind: "zoom" }),
    ]);
  });

  it("take over from one finger sliding, with no jump", () => {
    const f = createFingers();
    f.down(1, p(100, 200), true);
    f.move(1, p(150, 200));
    f.down(2, p(300, 200), true);
    expect(f.move(1, p(160, 200))).toEqual([
      { kind: "pan", dx: 5, dy: 0, at: p(230, 200) },
      { kind: "zoom", factor: 140 / 150, at: p(230, 200) },
    ]);
  });

  it("leave a third finger out", () => {
    const f = two();
    f.down(3, p(200, 400), false);
    expect(f.move(3, p(250, 450))).toEqual([]);
    expect(only(f.move(1, p(110, 200)), "pan")).toEqual([
      { kind: "pan", dx: 5, dy: 0, at: p(205, 200) },
    ]);
    // The third lifting changes nothing.
    f.up(3);
    expect(only(f.move(2, p(310, 200)), "pan")).toEqual([
      { kind: "pan", dx: 5, dy: 0, at: p(210, 200) },
    ]);
  });

  it("with a third finger down, one of the two lifting makes the third one of the pair", () => {
    const f = two();
    f.down(3, p(200, 400), false);
    f.move(3, p(250, 450));
    f.up(1);
    expect(f.moving()).toBe(true);
    // From where the fingers are: (300, 200) and (250, 450), the middle at (275, 325).
    expect(only(f.move(3, p(260, 450)), "pan")).toEqual([
      { kind: "pan", dx: 5, dy: 0, at: p(280, 325) },
    ]);
  });

  it("then one lifted: with the Camera the other slides on at once; with a tool it does nothing", () => {
    const camera = two(true);
    camera.up(1);
    expect(camera.moving()).toBe(true);
    expect(camera.move(2, p(303, 200))).toEqual([{ kind: "pan", dx: 3, dy: 0, at: p(303, 200) }]);
    // The same with a tool that takes taps: a slide is only ever one finger's from the start.
    const taps = createFingers();
    taps.down(1, p(100, 200), false, true);
    taps.down(2, p(300, 200), false, true);
    taps.up(1);
    expect(taps.moving()).toBe(false);
    expect(taps.move(2, p(320, 200))).toEqual([]);
    const tool = two(false);
    tool.up(2);
    expect(tool.moving()).toBe(false);
    expect(tool.move(1, p(200, 300))).toEqual([]);
    // A new second finger makes a pair again, from where the fingers are.
    tool.down(3, p(400, 300), false);
    expect(tool.move(3, p(410, 300))).toEqual([
      { kind: "pan", dx: 5, dy: 0, at: p(305, 300) },
      { kind: "zoom", factor: 210 / 200, at: p(305, 300) },
    ]);
  });

  it("a finger it never saw go down asks for nothing", () => {
    const f = createFingers();
    expect(f.move(9, p(1, 1))).toEqual([]);
    f.up(9);
    expect(f.count()).toBe(0);
  });
});
