// What a click with the Pointer does to the selection (docs/planner/behaviour.md, The Pointer):
// it selects the thing it picks; with `Shift` (or the Add button) it adds it, with `Alt` (or
// Subtract) it takes it out; with neither, a click on empty ground clears the selection. Pure, so
// the rules are tested without a screen. The selection is the things selected one by one, in the
// order they were. The selection bar (and its keys) shows over it while the Pointer or a select
// tool is in hand, in a mode that selects things, and not in Preview.

import { sameThing, type ThingRef } from "@glade/core";
import { activeTool, SELECT_TOOLS, type PlannerState, type SelectMode } from "./state";

/** The keys held at a click. */
export interface HeldKeys {
  shift: boolean;
  alt: boolean;
}

/** How a click combines with the selection: `Shift` adds, `Alt` takes out, else the panel's mode. */
export function selectHow(mode: SelectMode, keys: HeldKeys): SelectMode {
  if (keys.shift && !keys.alt) return "add";
  if (keys.alt && !keys.shift) return "subtract";
  return mode;
}

/**
 * The selection after a click that picked `hit` (null: empty ground). Set selects the thing alone,
 * or nothing on empty ground; Add and Subtract change only the thing they hit, and leave the
 * selection as it was on empty ground. The same list comes back when nothing changed.
 */
export function combineSelection(
  selected: readonly ThingRef[],
  hit: ThingRef | null,
  how: SelectMode,
): readonly ThingRef[] {
  const has = !!hit && selected.some((t) => sameThing(t, hit));
  if (how === "set") {
    if (!hit) return selected.length ? [] : selected;
    return selected.length === 1 && has ? selected : [{ layer: hit.layer, id: hit.id }];
  }
  if (!hit) return selected;
  if (how === "add") return has ? selected : [...selected, { layer: hit.layer, id: hit.id }];
  return has ? selected.filter((t) => !sameThing(t, hit)) : selected;
}

/** The selected things still on the map and shown (`keep` says): a hidden thing is not selected. */
export function keptSelection(
  selected: readonly ThingRef[],
  keep: (thing: ThingRef) => boolean,
): readonly ThingRef[] {
  const kept = selected.filter(keep);
  return kept.length === selected.length ? selected : kept;
}

/**
 * Whether the selection bar shows, and its keys work: something selected shows, in a mode that
 * selects things (`selects`: Items), with the Pointer or a select tool in hand (not the Camera, not
 * a card), and not in Preview.
 */
export function selectionBarShows(
  state: PlannerState,
  selects: boolean,
  selected: number,
): boolean {
  if (state.preview || !selects || selected === 0) return false;
  const tool = activeTool(state);
  return tool === "pointer" || SELECT_TOOLS.includes(tool);
}
