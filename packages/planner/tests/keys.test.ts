// The planner's keys: tools (H for the Hand), modes by number, the ruler (U), Preview, Fit, N for north
// up, Z between the Plan and the 3D view used last, and Esc stepping back one thing at a time to the
// Pointer with nothing selected; Space, held, giving the Hand; nothing while typing or with Ctrl,
// Cmd or Alt; in Preview only the ways back and the view; never Tab; and Shift swapping nothing.
// `/` opens the item drawer's search, in a mode whose toolbox holds the drawer; F8 the problems tray.
// Ctrl + Z undoes, Ctrl + Y and Ctrl + Shift + Z redo, with ⌘ in place of Ctrl on a Mac; not while
// typing in a field, nor in Preview. With something selected, R and Shift + R turn it, Delete and
// Backspace delete it; not with a card in hand, nor in Preview, nor while typing.

import { describe, expect, it } from "vitest";
import { historyShortcuts, isMacPlatform, keyAction, spaceKey, type PlannerKey } from "../src/keys";
import { activeTool, initialPlanner, plannerReducer, type PlannerState } from "../src/state";

const MAP = { modes: ["first", "second", "third"], views: ["2d", "3d"] as const };
const s = initialPlanner({ mode: "first" });
const press = (key: string, extra = {}) => keyAction({ key, ...extra }, s, MAP);

/** The state after a key's action, if it changes the state. */
function after(state: PlannerState, key: PlannerKey | null): PlannerState {
  if (!key || key.type === "fit" || key.type === "north" || key.type === "clear-selection") {
    return state;
  }
  if (key.type === "search" || key.type === "problems") return state;
  if (key.type === "undo" || key.type === "redo" || key.type === "selection") return state;
  return plannerReducer(state, key);
}

describe("keys", () => {
  it("pick tools: H (the Hand), V, L, M, O and Y, in either case", () => {
    expect(press("h")).toEqual({ type: "tool", tool: "hand" });
    expect(press("H")).toEqual({ type: "tool", tool: "hand" });
    expect(press("V")).toEqual({ type: "tool", tool: "pointer" });
    expect(press("l")).toEqual({ type: "tool", tool: "lasso" });
    expect(press("m")).toEqual({ type: "tool", tool: "select-rect" });
    expect(press("o")).toEqual({ type: "tool", tool: "select-circle" });
    expect(press("y")).toEqual({ type: "tool", tool: "magic" });
  });

  it("pick the map's modes by number, and nothing past the last", () => {
    expect(press("2")).toEqual({ type: "mode", mode: "second", drawer: false, paint: [] });
    expect(keyAction({ key: "1" }, s, { ...MAP, drawers: ["first"] })).toEqual({
      type: "mode",
      mode: "first",
      drawer: true,
      paint: [],
    });
    expect(press("4")).toBeNull();
  });

  it("toggle the ruler, open Preview, fit, and turn north up with N", () => {
    expect(press("u")).toEqual({ type: "ruler", on: true });
    expect(press("U")).toEqual({ type: "ruler", on: true });
    expect(press("p")).toEqual({ type: "preview", on: true });
    expect(press("f")).toEqual({ type: "fit" });
    expect(press("n")).toEqual({ type: "north" });
    expect(press("N")).toEqual({ type: "north" });
  });

  it("turn the selection with R (right) and Shift + R (left), delete it with Delete or Backspace", () => {
    const selected = (key: string, extra = {}, state = s) =>
      keyAction({ key, ...extra }, state, MAP, true);
    expect(selected("r")).toEqual({ type: "selection", command: "rotate-right" });
    expect(selected("R", { shiftKey: true })).toEqual({
      type: "selection",
      command: "rotate-left",
    });
    expect(selected("Delete")).toEqual({ type: "selection", command: "delete" });
    expect(selected("Backspace")).toEqual({ type: "selection", command: "delete" });
    // Nothing selected: nothing to turn or delete, and R is not the ruler.
    for (const key of ["r", "R", "Delete", "Backspace"]) expect(press(key)).toBeNull();
    // A card in hand: R will turn the carried thing, not the selection.
    const carrying = plannerReducer(s, { type: "card", card: "chair" });
    expect(selected("r", {}, carrying)).toBeNull();
    expect(selected("Delete", {}, carrying)).toBeNull();
    // Not in Preview, and not with Ctrl, ⌘ or Alt.
    const preview = plannerReducer(s, { type: "preview", on: true });
    expect(selected("r", {}, preview)).toBeNull();
    expect(selected("Delete", {}, preview)).toBeNull();
    expect(selected("r", { ctrlKey: true })).toBeNull();
    expect(selected("Backspace", { metaKey: true })).toBeNull();
    expect(selected("Delete", { altKey: true })).toBeNull();
  });

  it("in Preview, only come back (Esc or P) and move the view (F, N)", () => {
    const preview = plannerReducer(s, { type: "preview", on: true });
    expect(keyAction({ key: "Escape" }, preview, MAP)).toEqual({ type: "preview", on: false });
    expect(keyAction({ key: "p" }, preview, MAP)).toEqual({ type: "preview", on: false });
    expect(keyAction({ key: "n" }, preview, MAP)).toEqual({ type: "north" });
    expect(keyAction({ key: "f" }, preview, MAP)).toEqual({ type: "fit" });
    expect(keyAction({ key: "h" }, preview, MAP)).toBeNull();
    expect(keyAction({ key: "2" }, preview, MAP)).toBeNull();
  });

  it("none fire while typing in a field", () => {
    for (const key of ["h", "v", "n", "f", "p", "r", "u", "z", "Z", "1", "Escape", " "])
      expect(press(key, { typing: true })).toBeNull();
    for (const key of ["r", "R", "Delete", "Backspace"])
      expect(keyAction({ key, typing: true }, s, MAP, true)).toBeNull();
    expect(spaceKey({ key: " ", typing: true }, true)).toBeNull();
  });

  it("leave Ctrl, Cmd, Alt and Tab alone, but for undo and redo", () => {
    expect(press("h", { ctrlKey: true })).toBeNull();
    expect(press("h", { metaKey: true })).toBeNull();
    expect(press("n", { altKey: true })).toBeNull();
    expect(press("Tab")).toBeNull();
    expect(
      keyAction({ key: "Tab" }, plannerReducer(s, { type: "tool", tool: "hand" }), MAP),
    ).toBeNull();
    expect(spaceKey({ key: "Tab" }, true)).toBeNull();
  });

  it("leave the camera's keys to the viewport", () => {
    for (const key of ["w", "a", "s", "d", "q", "e", "+", "-", "ArrowUp", "ArrowLeft"])
      expect(press(key)).toBeNull();
  });
});

describe("Z", () => {
  /** Press Z on `state` and do what it says. */
  const z = (state: PlannerState, map = MAP) => after(state, keyAction({ key: "z" }, state, map));
  const plan = plannerReducer(s, { type: "view", view: "2d" });

  it("goes from the Plan to Iso the first time, and back to the Plan", () => {
    expect(keyAction({ key: "z" }, plan, MAP)).toEqual({ type: "view", view: "3d" });
    const iso = z(plan);
    expect([iso.view, iso.camera]).toEqual(["3d", "iso"]);
    expect(z(iso).view).toBe("2d");
    expect(keyAction({ key: "Z" }, iso, MAP)).toEqual({ type: "view", view: "2d" });
  });

  it("goes back to the 3D view used last: Walk, after Walk was picked", () => {
    const walk = plannerReducer(plannerReducer(plan, { type: "camera", camera: "walk" }), {
      type: "view",
      view: "3d",
    });
    const back = z(walk);
    expect([back.view, back.camera]).toEqual(["2d", "walk"]);
    const again = z(back);
    expect([again.view, again.camera]).toEqual(["3d", "walk"]);
    // Iso picked again: Z remembers Iso.
    const iso = plannerReducer(again, { type: "camera", camera: "iso" });
    expect(z(z(iso))).toMatchObject({ view: "3d", camera: "iso" });
  });

  it("does nothing on a map that has only a Plan, or only 3D", () => {
    expect(keyAction({ key: "z" }, plan, { ...MAP, views: ["2d"] })).toBeNull();
    expect(keyAction({ key: "z" }, s, { ...MAP, views: ["3d"] })).toBeNull();
  });

  it("works in Preview too, where the view moves", () => {
    const preview = plannerReducer(plan, { type: "preview", on: true });
    expect(keyAction({ key: "z" }, preview, MAP)).toEqual({ type: "view", view: "3d" });
  });

  it("never fires while typing, nor with Ctrl or Cmd (those are undo's)", () => {
    expect(keyAction({ key: "z", typing: true }, plan, MAP)).toBeNull();
    expect(keyAction({ key: "z", ctrlKey: true }, plan, MAP)).toEqual({ type: "undo" });
    expect(keyAction({ key: "z", metaKey: true, mac: true }, plan, MAP)).toEqual({ type: "undo" });
    expect(keyAction({ key: "z", metaKey: true }, plan, MAP)).toBeNull();
  });
});

describe("undo and redo", () => {
  const undo = { type: "undo" };
  const redo = { type: "redo" };

  it("Ctrl + Z undoes; Ctrl + Y and Ctrl + Shift + Z redo", () => {
    expect(press("z", { ctrlKey: true })).toEqual(undo);
    expect(press("y", { ctrlKey: true })).toEqual(redo);
    // With Shift held the key reads as a capital.
    expect(press("Z", { ctrlKey: true, shiftKey: true })).toEqual(redo);
    expect(press("Y", { ctrlKey: true, shiftKey: true })).toEqual(redo);
  });

  it("on a Mac take ⌘ in Ctrl's place, and Ctrl there is not it", () => {
    const mac = { mac: true };
    expect(press("z", { metaKey: true, ...mac })).toEqual(undo);
    expect(press("y", { metaKey: true, ...mac })).toEqual(redo);
    expect(press("Z", { metaKey: true, shiftKey: true, ...mac })).toEqual(redo);
    expect(press("z", { ctrlKey: true, ...mac })).toBeNull();
    // Elsewhere ⌘ (the Windows key) is not Ctrl.
    expect(press("z", { metaKey: true })).toBeNull();
    expect(press("z", { ctrlKey: true, metaKey: true })).toBeNull();
  });

  it("are not taken while typing in a field: the field's own undo is", () => {
    expect(press("z", { ctrlKey: true, typing: true })).toBeNull();
    expect(press("y", { ctrlKey: true, typing: true })).toBeNull();
    expect(press("z", { metaKey: true, mac: true, typing: true })).toBeNull();
  });

  it("are not taken with Alt, nor in Preview, where nothing can be changed", () => {
    expect(press("z", { ctrlKey: true, altKey: true })).toBeNull();
    const preview = plannerReducer(s, { type: "preview", on: true });
    expect(keyAction({ key: "z", ctrlKey: true }, preview, MAP)).toBeNull();
    expect(keyAction({ key: "y", ctrlKey: true }, preview, MAP)).toBeNull();
  });

  it("show as Ctrl+Z and Ctrl+Y, or ⌘Z and ⇧⌘Z on a Mac", () => {
    expect(historyShortcuts()).toEqual({ undo: "Ctrl+Z", redo: "Ctrl+Y" });
    expect(historyShortcuts(true)).toEqual({ undo: "⌘Z", redo: "⇧⌘Z" });
    for (const mac of ["MacIntel", "macOS", "iPad", "iPhone"])
      expect(isMacPlatform(mac)).toBe(true);
    for (const other of ["Win32", "Windows", "Linux x86_64", "Android", ""])
      expect(isMacPlatform(other)).toBe(false);
  });
});

describe("Esc", () => {
  it("puts the tool down: the Pointer is in hand", () => {
    for (const tool of ["hand", "lasso", "magic"] as const) {
      const held = plannerReducer(s, { type: "tool", tool });
      expect(keyAction({ key: "Escape" }, held, MAP)).toEqual({ type: "tool", tool: "pointer" });
    }
  });

  it("clears the selection first, when there is one", () => {
    const hand = plannerReducer(s, { type: "tool", tool: "hand" });
    expect(keyAction({ key: "Escape" }, hand, MAP, true)).toEqual({ type: "clear-selection" });
  });

  it("leaves Preview before anything else", () => {
    const preview = plannerReducer(plannerReducer(s, { type: "tool", tool: "hand" }), {
      type: "preview",
      on: true,
    });
    expect(keyAction({ key: "Escape" }, preview, MAP, true)).toEqual({
      type: "preview",
      on: false,
    });
  });

  it("steps back one thing at a time and ends at the Pointer with nothing selected", () => {
    let state = plannerReducer(plannerReducer(s, { type: "tool", tool: "lasso" }), {
      type: "preview",
      on: true,
    });
    let selected = true;
    const steps: (string | undefined)[] = [];
    for (let i = 0; i < 5; i++) {
      const key = keyAction({ key: "Escape" }, state, MAP, selected);
      steps.push(key?.type);
      if (key?.type === "clear-selection") selected = false;
      state = after(state, key);
    }
    expect(steps).toEqual(["preview", "clear-selection", "tool", undefined, undefined]);
    expect(state.preview).toBe(false);
    expect(selected).toBe(false);
    expect(activeTool(state)).toBe("pointer");
  });
});

describe("Space", () => {
  it("gives the Hand while held, from any tool, and the tool back when let go", () => {
    const down = spaceKey({ key: " " }, true);
    const up = spaceKey({ key: " " }, false);
    expect(down).toEqual({ type: "hold-hand", on: true });
    expect(up).toEqual({ type: "hold-hand", on: false });
    if (!down || !up) return;
    for (const tool of ["pointer", "lasso", "hand"] as const) {
      const picked = plannerReducer(s, { type: "tool", tool });
      const held = plannerReducer(picked, down);
      expect(activeTool(held)).toBe("hand");
      expect(activeTool(plannerReducer(held, up))).toBe(tool);
    }
  });

  it("is left to a field, a control that has the keyboard, and chords", () => {
    expect(spaceKey({ key: " ", typing: true }, true)).toBeNull();
    expect(spaceKey({ key: " ", onControl: true }, true)).toBeNull();
    expect(spaceKey({ key: " ", ctrlKey: true }, true)).toBeNull();
    expect(spaceKey({ key: " ", metaKey: true }, true)).toBeNull();
    expect(spaceKey({ key: " ", altKey: true }, true)).toBeNull();
  });

  it("always gives the tool back when let go, wherever the key-up lands", () => {
    const up = { type: "hold-hand", on: false };
    expect(spaceKey({ key: " ", typing: true }, false)).toEqual(up);
    expect(spaceKey({ key: " ", onControl: true }, false)).toEqual(up);
    expect(spaceKey({ key: " ", ctrlKey: true }, false)).toEqual(up);
  });

  it("is the only key that gives the Hand while held: Shift swaps nothing", () => {
    expect(spaceKey({ key: "Shift" }, true)).toBeNull();
    expect(spaceKey({ key: "Shift" }, false)).toBeNull();
    expect(spaceKey({ key: "h" }, true)).toBeNull();
    expect(press("Shift")).toBeNull();
  });
});

describe("the search key", () => {
  const map = { ...MAP, drawers: ["first"] };

  it("opens the item drawer's search in a mode that has the drawer", () => {
    expect(keyAction({ key: "/" }, s, map)).toEqual({ type: "search" });
  });

  it("does nothing in a mode without it, on a map without it, in Preview or while typing", () => {
    expect(keyAction({ key: "/" }, initialPlanner({ mode: "second" }), map)).toBeNull();
    expect(keyAction({ key: "/" }, s, MAP)).toBeNull();
    const preview = plannerReducer(s, { type: "preview", on: true });
    expect(keyAction({ key: "/" }, preview, map)).toBeNull();
    expect(keyAction({ key: "/", typing: true }, s, map)).toBeNull();
    expect(keyAction({ key: "/", ctrlKey: true }, s, map)).toBeNull();
  });
});

describe("the problems key", () => {
  it("F8 opens the problems tray, with any tool, in any mode", () => {
    expect(press("F8")).toEqual({ type: "problems" });
    const holding = plannerReducer(s, { type: "card", card: "chair" });
    expect(keyAction({ key: "F8" }, holding, MAP)).toEqual({ type: "problems" });
    expect(after(s, press("F8"))).toBe(s);
  });

  it("does nothing in Preview (the chip is hidden), while typing or with Ctrl", () => {
    const preview = plannerReducer(s, { type: "preview", on: true });
    expect(keyAction({ key: "F8" }, preview, MAP)).toBeNull();
    expect(keyAction({ key: "F8", typing: true }, s, MAP)).toBeNull();
    expect(keyAction({ key: "F8", ctrlKey: true }, s, MAP)).toBeNull();
  });
});

describe("Esc with a card in hand", () => {
  const holding = plannerReducer(s, { type: "card", card: "chair" });

  it("puts the card down before it clears the selection", () => {
    const key = keyAction({ key: "Escape" }, holding, MAP, true);
    expect(key).toEqual({ type: "tool", tool: "pointer" });
    const down = after(holding, key);
    expect(down.tool).toBe("pointer");
    expect(down.card).toBeNull();
    expect(keyAction({ key: "Escape" }, down, MAP, true)).toEqual({ type: "clear-selection" });
  });

  it("leaves Preview first", () => {
    const preview = plannerReducer(holding, { type: "preview", on: true });
    expect(keyAction({ key: "Escape" }, preview, MAP)).toEqual({ type: "preview", on: false });
  });
});
