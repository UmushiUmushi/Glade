// Brush and Eraser on the rail (docs/planner/screen.md, Tool rail; Options bar; Hint): in a mode
// that paints (Paths) the rail shows a thin line, then Brush and Eraser; in a mode that doesn't,
// neither. B takes Brush and X Eraser, only where the mode has them. A second click on the paint
// tool in hand gives the Pointer back, and so does going to a mode without it. The options bar
// reads "Brush" or "Eraser", then Size, 1 to 5, which `[` and `]` change and both tools share,
// kept for each mode. The hint reads "Paint paths" or "Erase paths".

import { describe, expect, it } from "vitest";
import { keyAction } from "../src/keys";
import { modeAction, type ModeDef } from "../src/mode-buttons";
import { toolHint, toolTitle } from "../src/options-bar";
import {
  initialPlanner,
  paintSize,
  plannerReducer,
  toolInHandName,
  type PlannerAction,
  type PlannerState,
} from "../src/state";
import { railPick, railTool, railTools } from "../src/tool-rail";

const ITEMS: ModeDef = { id: "items", label: "Items", icon: "mode-items", tip: "", drawer: true };
const PATHS: ModeDef = {
  id: "paths",
  label: "Paths",
  icon: "mode-paths",
  tip: "",
  palette: true,
  paint: { tools: ["brush", "eraser"], what: "paths" },
};
const BARE: ModeDef = { id: "bare", label: "Bare", icon: "mode-bare", tip: "" };
const MODES = [ITEMS, PATHS, BARE];
const MAP = {
  modes: MODES.map((m) => m.id),
  views: ["2d", "3d"] as const,
  drawers: ["items"],
  paints: Object.fromEntries(MODES.map((m) => [m.id, m.paint?.tools ?? []])),
};

const run = (state: PlannerState, ...actions: PlannerAction[]) =>
  actions.reduce(plannerReducer, state);
const inPaths = run(initialPlanner({ mode: "items" }), modeAction(PATHS));
const key = (state: PlannerState, k: string) => keyAction({ key: k }, state, MAP);
/** The state after a key, when the key changes the planner's state. */
function press(state: PlannerState, k: string): PlannerState {
  const action = key(state, k);
  if (!action || !["tool", "mode", "size"].includes(action.type)) return state;
  return plannerReducer(state, action as PlannerAction);
}

describe("the rail", () => {
  it("in Paths shows a thin line, then Brush and Eraser, after the Pointer and Select", () => {
    const rail = railTools(inPaths, PATHS);
    expect(rail.map((t) => [t.id, t.label, t.icon, t.shortcut ?? null])).toEqual([
      ["pointer", "Pointer", "pointer", "V"],
      ["select", "Select", "select-rect", null],
      ["brush", "Brush", "brush", "B"],
      ["eraser", "Eraser", "eraser", "X"],
    ]);
    expect(rail.map((t) => !!t.split)).toEqual([false, false, true, false]);
  });

  it("in the other modes shows neither, and no line", () => {
    for (const mode of [ITEMS, BARE, undefined]) {
      expect(railTools(inPaths, mode).map((t) => t.id)).toEqual(["pointer", "select"]);
    }
  });

  it("lights the paint tool in hand, whose tooltip says a click puts it down", () => {
    const brush = run(inPaths, { type: "tool", tool: railPick(inPaths, "brush") });
    expect(brush.tool).toBe("brush");
    expect(railTool(brush)).toBe("brush");
    const tips = railTools(brush, PATHS).map((t) => t.tip ?? t.label);
    expect(tips).toContain("Brush: click again to go back to the pointer");
    expect(tips).toContain("Eraser");
  });

  it("gives the Pointer back on a second click on the tool in hand", () => {
    const brush = run(inPaths, { type: "tool", tool: "brush" });
    expect(railPick(brush, "brush")).toBe("pointer");
    expect(railPick(brush, "eraser")).toBe("eraser");
    const eraser = run(brush, { type: "tool", tool: railPick(brush, "eraser") });
    expect(eraser.tool).toBe("eraser");
    expect(run(eraser, { type: "tool", tool: railPick(eraser, "eraser") }).tool).toBe("pointer");
    // The Pointer and Select clicked again stay in hand.
    expect(railPick(inPaths, "pointer")).toBe("pointer");
    const select = run(inPaths, { type: "tool", tool: "select-rect" });
    expect(railPick(select, "select")).toBe("select-rect");
  });
});

describe("B and X", () => {
  it("take Brush and Eraser in Paths, in either case", () => {
    expect(press(inPaths, "b").tool).toBe("brush");
    expect(press(inPaths, "B").tool).toBe("brush");
    expect(press(inPaths, "x").tool).toBe("eraser");
    expect(press(press(inPaths, "b"), "X").tool).toBe("eraser");
  });

  it("do nothing in a mode without them (Items, a bare mode)", () => {
    const items = initialPlanner({ mode: "items" });
    const bare = run(items, modeAction(BARE));
    for (const state of [items, bare]) {
      expect(key(state, "b")).toBeNull();
      expect(key(state, "x")).toBeNull();
    }
  });

  it("keep the tool in hand when pressed again", () => {
    const brush = press(inPaths, "b");
    expect(press(brush, "b")).toBe(brush);
  });
});

describe("leaving Paths", () => {
  it("gives the Pointer back, by a mode button or a number key", () => {
    const brush = run(inPaths, { type: "tool", tool: "brush" });
    expect(run(brush, modeAction(ITEMS)).tool).toBe("pointer");
    expect(run(brush, modeAction(BARE)).tool).toBe("pointer");
    expect(press(brush, "1").tool).toBe("pointer");
    expect(press(run(brush, { type: "tool", tool: "eraser" }), "3").tool).toBe("pointer");
  });

  it("does not arm a tool on the way back", () => {
    const brush = run(inPaths, { type: "tool", tool: "brush" });
    expect(run(brush, modeAction(ITEMS), modeAction(PATHS)).tool).toBe("pointer");
  });

  it("keeps any other tool as before", () => {
    const select = run(inPaths, { type: "tool", tool: "lasso" });
    expect(run(select, modeAction(ITEMS)).tool).toBe("lasso");
  });
});

describe("the options bar and the hint", () => {
  it("read Brush or Eraser, and Paint paths or Erase paths", () => {
    const brush = run(inPaths, { type: "tool", tool: "brush" });
    const eraser = run(inPaths, { type: "tool", tool: "eraser" });
    expect(toolTitle(brush)).toBe("Brush");
    expect(toolTitle(eraser)).toBe("Eraser");
    expect(toolInHandName(brush)).toBe("Brush");
    expect(toolHint(brush, PATHS)).toBe("Paint paths");
    expect(toolHint(eraser, PATHS)).toBe("Erase paths");
  });

  it("show the Camera while Space is held over a paint tool", () => {
    const held = run(inPaths, { type: "tool", tool: "brush" }, { type: "hold-hand", on: true });
    expect(toolTitle(held)).toBe("Camera");
    expect(toolHint(held, PATHS)).toBeNull();
  });
});

describe("Size", () => {
  it("starts at 2 and stays from 1 to 5", () => {
    expect(paintSize(inPaths, "paths")).toBe(2);
    expect(paintSize(run(inPaths, { type: "size", mode: "paths", size: 9 }), "paths")).toBe(5);
    expect(paintSize(run(inPaths, { type: "size", mode: "paths", size: 0 }), "paths")).toBe(1);
    expect(run(inPaths, { type: "size", mode: "paths", size: 2 })).toBe(inPaths);
  });

  it("goes down with [ and up with ], with Brush or Eraser in hand, and both share it", () => {
    let state = press(inPaths, "b");
    state = press(press(state, "]"), "]");
    expect(paintSize(state, "paths")).toBe(4);
    state = press(state, "x");
    expect(paintSize(state, "paths")).toBe(4);
    state = press(state, "[");
    expect(paintSize(state, "paths")).toBe(3);
    state = press(state, "b");
    expect(paintSize(state, "paths")).toBe(3);
    for (let i = 0; i < 6; i++) state = press(state, "]");
    expect(paintSize(state, "paths")).toBe(5);
    for (let i = 0; i < 6; i++) state = press(state, "[");
    expect(paintSize(state, "paths")).toBe(1);
  });

  it("is not changed by [ and ] with another tool in hand", () => {
    expect(key(inPaths, "]")).toBeNull();
    expect(key(run(inPaths, { type: "tool", tool: "lasso" }), "[")).toBeNull();
  });

  it("is kept for each mode, through a visit to another", () => {
    const four = run(inPaths, { type: "size", mode: "paths", size: 4 });
    expect(paintSize(four, "bare")).toBe(2);
    expect(paintSize(run(four, modeAction(ITEMS), modeAction(PATHS)), "paths")).toBe(4);
  });
});
