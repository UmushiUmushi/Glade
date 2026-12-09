// The planner's keys (docs/planner/behaviour.md, Full key map): one key per tool, mode and view
// command, as plain functions from a key press to what it does, so the table is tested without a
// screen. Z goes from the Plan to the last 3D view used (Iso or Walk) and back, on a map that has
// both. Keys pressed while typing in a field, or with Ctrl, Cmd or Alt, are left alone (those are
// the browser's, or undo and redo's, later). Tab is never taken: it moves the keyboard between
// controls. Holding Space gives the Hand, and Esc steps back one thing at a time. `/` opens the
// item drawer's search in a mode that has the drawer, and F8 the problems tray at its newest
// message. The camera's own held keys (W A S D, the
// arrows, Q, E, + and -) are the viewport's.

import type { PlannerAction, PlannerState, ToolId, ViewKind } from "./state";

/**
 * What the keys need to know of the map: its modes in order (keys 1, 2, 3…), its views, and the
 * modes whose toolbox holds the item drawer.
 */
export interface MapKeys {
  modes: readonly string[];
  views: readonly ViewKind[];
  drawers?: readonly string[];
}

/** What a key does: a change to the planner's state, or a command for the page. */
export type PlannerKey =
  | PlannerAction
  | { type: "fit" }
  | { type: "north" }
  | { type: "clear-selection" }
  | { type: "search" }
  | { type: "problems" };

export interface KeyPress {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  /** Whether the key went to a field that takes typing (an input, a text area). */
  typing?: boolean;
  /** Whether the key went to a control that has the keyboard (a button, a slider). */
  onControl?: boolean;
}

/**
 * Space going down or coming up: the Hand while it is held, from any tool; letting go gives the
 * tool back. Space going down is left to a field you type in, to a control that has the keyboard
 * (Space presses the button) and to chords with Ctrl, Cmd or Alt. Letting go always gives the
 * tool back, wherever the key-up lands.
 */
export function spaceKey(press: KeyPress, down: boolean): PlannerAction | null {
  if (press.key !== " ") return null;
  if (!down) return { type: "hold-hand", on: false };
  if (press.typing || press.onControl || press.ctrlKey || press.metaKey || press.altKey)
    return null;
  return { type: "hold-hand", on: true };
}

const TOOL_KEYS: Record<string, ToolId> = {
  h: "hand",
  v: "pointer",
  l: "lasso",
  m: "select-rect",
  o: "select-circle",
  y: "magic",
};

/**
 * Esc steps back one thing at a time: it leaves Preview, else it puts the card in hand down
 * (Place), else it clears the selection, else it puts the tool down (the Pointer is in hand). Enough presses always end at the Pointer with
 * nothing selected; then Esc does nothing. What is under way (a drag) and what is open (a menu, a
 * flyout, a dialog) take their Esc first, before it reaches here.
 */
function stepBack(state: PlannerState, selected: boolean): PlannerKey | null {
  if (state.preview) return { type: "preview", on: false };
  // A carried thing comes first: the card in hand is put down before the selection is cleared.
  if (state.tool === "place") return { type: "tool", tool: "pointer" };
  if (selected) return { type: "clear-selection" };
  if (state.tool !== "pointer") return { type: "tool", tool: "pointer" };
  return null;
}

/**
 * Z: from the Plan to the 3D view used last (the camera the state keeps: Iso the first time, or
 * Walk), and from 3D back to the Plan. Nothing on a map with only one view.
 */
function switchView(state: PlannerState, views: readonly ViewKind[]): PlannerAction | null {
  if (!views.includes("2d") || !views.includes("3d")) return null;
  return { type: "view", view: state.view === "2d" ? "3d" : "2d" };
}

/**
 * The key's action, given the planner's state, the map's modes and views, and whether anything is
 * selected.
 */
export function keyAction(
  press: KeyPress,
  state: PlannerState,
  map: MapKeys,
  selected = false,
): PlannerKey | null {
  if (press.typing || press.ctrlKey || press.metaKey || press.altKey) return null;
  const key = press.key.length === 1 ? press.key.toLowerCase() : press.key;
  if (key === "Escape") return stepBack(state, selected);
  // The view moves in Preview too: Fit, north up and Z work there.
  if (key === "f") return { type: "fit" };
  if (key === "n") return { type: "north" };
  if (key === "z") return switchView(state, map.views);
  if (state.preview) return key === "p" ? { type: "preview", on: false } : null;
  if (key === "F8") return { type: "problems" };
  const tool = TOOL_KEYS[key];
  if (tool) return { type: "tool", tool };
  if (/^[1-9]$/.test(key)) {
    const mode = map.modes[Number(key) - 1];
    return mode ? { type: "mode", mode, drawer: !!map.drawers?.includes(mode) } : null;
  }
  switch (key) {
    case "r":
      return { type: "ruler", on: !state.ruler };
    case "p":
      return { type: "preview", on: true };
    case "/":
      return map.drawers?.includes(state.mode) ? { type: "search" } : null;
    default:
      return null;
  }
}
