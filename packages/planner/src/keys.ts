// The planner's keys (docs/planner/behaviour.md, Full key map): one key per tool, mode and view
// command, as plain functions from a key press to what it does, so the table is tested without a
// screen. Keys pressed while typing in a field, or with Ctrl, Cmd or Alt, are left alone (those are
// the browser's, or undo and redo's, later). Tab is never taken: it moves the keyboard between
// controls. Holding Space gives the Hand, and Esc steps back one thing at a time. The camera's own
// held keys (W A S D, the arrows, Q, E, + and -) are the viewport's.

import type { PlannerAction, PlannerState, ToolId } from "./state";

/** What a key does: a change to the planner's state, or a command for the page. */
export type PlannerKey =
  PlannerAction | { type: "fit" } | { type: "north" } | { type: "clear-selection" };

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
 * Esc steps back one thing at a time: it leaves Preview, else it clears the selection, else it
 * puts the tool down (the Pointer is in hand). Enough presses always end at the Pointer with
 * nothing selected; then Esc does nothing. What is under way (a drag) and what is open (a menu, a
 * flyout, a dialog) take their Esc first, before it reaches here.
 */
function stepBack(state: PlannerState, selected: boolean): PlannerKey | null {
  if (state.preview) return { type: "preview", on: false };
  if (selected) return { type: "clear-selection" };
  if (state.tool !== "pointer") return { type: "tool", tool: "pointer" };
  return null;
}

/**
 * The key's action, given the planner's state, the map's modes in order (keys 1, 2, 3…) and
 * whether anything is selected.
 */
export function keyAction(
  press: KeyPress,
  state: PlannerState,
  modes: readonly string[],
  selected = false,
): PlannerKey | null {
  if (press.typing || press.ctrlKey || press.metaKey || press.altKey) return null;
  const key = press.key.length === 1 ? press.key.toLowerCase() : press.key;
  if (key === "Escape") return stepBack(state, selected);
  // The view moves in Preview too: Fit and north up work there.
  if (key === "f") return { type: "fit" };
  if (key === "n") return { type: "north" };
  if (state.preview) return key === "p" ? { type: "preview", on: false } : null;
  const tool = TOOL_KEYS[key];
  if (tool) return { type: "tool", tool };
  if (/^[1-9]$/.test(key)) {
    const mode = modes[Number(key) - 1];
    return mode ? { type: "mode", mode } : null;
  }
  switch (key) {
    case "r":
      return { type: "ruler", on: !state.ruler };
    case "p":
      return { type: "preview", on: true };
    default:
      return null;
  }
}
