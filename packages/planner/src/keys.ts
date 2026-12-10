// The planner's keys (docs/planner/behaviour.md, Full key map): one key per tool, mode and view
// command, as plain functions from a key press to what it does, so the table is tested without a
// screen. Z goes from the Plan to the last 3D view used (Iso or Walk) and back, on a map that has
// both. Ctrl + Z undoes, and Ctrl + Y or Ctrl + Shift + Z redo (⌘ in place of Ctrl on a Mac). Keys
// pressed while typing in a field are left alone, and so are other keys with Ctrl, ⌘ or Alt (those
// are the browser's, or copy and paste's, later). Tab is never taken: it moves the keyboard between
// controls. Holding Space gives the Hand, and Esc steps back one thing at a time. `/` opens the
// item drawer's search in a mode that has the drawer, and F8 the problems tray at its newest
// message. With something selected, R turns it right and Shift + R left, and Delete or Backspace
// deletes it (the selection bar's buttons); U shows or hides the ruler. B takes the Brush and X the
// Eraser in a mode that has them, and with either in hand [ and ] make their size smaller and
// bigger. The camera's own held keys
// (W A S D, the arrows, Q, E, + and -) are the viewport's.

import type { SelectionCommand } from "./pipeline/steps";
import {
  paintSize,
  PAINT_TOOLS,
  type PlannerAction,
  type PlannerState,
  type ToolId,
  type ViewKind,
} from "./state";

/**
 * What the keys need to know of the map: its modes in order (keys 1, 2, 3…), its views, the modes
 * whose toolbox holds the item drawer, and the paint tools each mode has (ModeDef.paint).
 */
export interface MapKeys {
  modes: readonly string[];
  views: readonly ViewKind[];
  drawers?: readonly string[];
  paints?: Readonly<Record<string, readonly ToolId[]>>;
}

/** What a key does: a change to the planner's state, or a command for the page. */
export type PlannerKey =
  | PlannerAction
  | { type: "fit" }
  | { type: "north" }
  | { type: "clear-selection" }
  | { type: "search" }
  | { type: "problems" }
  | { type: "undo" }
  | { type: "redo" }
  /** R, Shift + R, Delete, Backspace: what the selection bar's buttons do. */
  | { type: "selection"; command: SelectionCommand };

export interface KeyPress {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  /** On a Mac, where ⌘ (the meta key) does what Ctrl does elsewhere. */
  mac?: boolean;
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

/** The paint tools' keys: each does something only in a mode that has the tool. */
const PAINT_KEYS: Record<string, ToolId> = { b: "brush", x: "eraser" };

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

/** Whether a platform name (`navigator.platform`, or `userAgentData.platform`) is Apple's. */
export function isMacPlatform(platform: string): boolean {
  return /mac|iphone|ipad|ipod/i.test(platform);
}

/** Undo's and Redo's keys as their tooltips show them: Ctrl+Z and Ctrl+Y, or ⌘Z and ⇧⌘Z. */
export function historyShortcuts(mac = false): { undo: string; redo: string } {
  return mac ? { undo: "⌘Z", redo: "⇧⌘Z" } : { undo: "Ctrl+Z", redo: "Ctrl+Y" };
}

/**
 * Ctrl + Z undoes; Ctrl + Y and Ctrl + Shift + Z redo. On a Mac ⌘ takes Ctrl's place, and Ctrl
 * + Z does nothing there. With Alt it is another chord. A field keeps its own undo (`typing`).
 */
function historyKey(press: KeyPress): PlannerKey | null {
  const { ctrlKey, metaKey, mac } = press;
  if (press.altKey || !(mac ? metaKey && !ctrlKey : ctrlKey && !metaKey)) return null;
  const key = press.key.toLowerCase();
  if (key === "z") return { type: press.shiftKey ? "redo" : "undo" };
  return key === "y" ? { type: "redo" } : null;
}

/**
 * R turns the selection right (clockwise), Shift + R left; Delete and Backspace delete it. Only
 * with something selected, and not with a card in hand (R will turn the carried thing).
 */
function selectionKey(
  key: string,
  press: KeyPress,
  state: PlannerState,
  selected: boolean,
): PlannerKey | null {
  if (!selected || state.tool === "place") return null;
  if (key === "r")
    return { type: "selection", command: press.shiftKey ? "rotate-left" : "rotate-right" };
  if (key === "Delete" || key === "Backspace") return { type: "selection", command: "delete" };
  return null;
}

/** `[` and `]`: Brush and Eraser's size one smaller or bigger, with either in hand. */
function sizeKey(key: "[" | "]", state: PlannerState): PlannerAction | null {
  if (!PAINT_TOOLS.includes(state.tool) || state.handHeld) return null;
  const size = paintSize(state, state.mode) + (key === "]" ? 1 : -1);
  return { type: "size", mode: state.mode, size };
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
  if (press.typing) return null;
  // Undo and Redo change the map: not in Preview, where nothing can be changed.
  const history = historyKey(press);
  if (history) return state.preview ? null : history;
  if (press.ctrlKey || press.metaKey || press.altKey) return null;
  const key = press.key.length === 1 ? press.key.toLowerCase() : press.key;
  if (key === "Escape") return stepBack(state, selected);
  // The view moves in Preview too: Fit, north up and Z work there.
  if (key === "f") return { type: "fit" };
  if (key === "n") return { type: "north" };
  if (key === "z") return switchView(state, map.views);
  if (state.preview) return key === "p" ? { type: "preview", on: false } : null;
  if (key === "F8") return { type: "problems" };
  if (key === "r" || key === "Delete" || key === "Backspace")
    return selectionKey(key, press, state, selected);
  const tool = TOOL_KEYS[key];
  if (tool) return { type: "tool", tool };
  const paint = PAINT_KEYS[key];
  if (paint)
    return map.paints?.[state.mode]?.includes(paint) ? { type: "tool", tool: paint } : null;
  if (key === "[" || key === "]") return sizeKey(key, state);
  if (/^[1-9]$/.test(key)) {
    const mode = map.modes[Number(key) - 1];
    if (!mode) return null;
    return {
      type: "mode",
      mode,
      drawer: !!map.drawers?.includes(mode),
      paint: map.paints?.[mode] ?? [],
    };
  }
  switch (key) {
    case "u":
      return { type: "ruler", on: !state.ruler };
    case "p":
      return { type: "preview", on: true };
    case "/":
      return map.drawers?.includes(state.mode) ? { type: "search" } : null;
    default:
      return null;
  }
}
