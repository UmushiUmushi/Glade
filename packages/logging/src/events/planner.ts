// The planner's action pipeline (docs/planner/internals.md): one line per step of every action,
// all of them under the action's id (the line's trace) with the step as its span. Structure only:
// the intent, the op names and counts, the rules that fired, the mode, sizes and timings, never
// an item, a place or a name.

import { z } from "zod";
import { defineEvents } from "../registry";

/** The intents the pipeline knows so far (docs/edit/README.md, Intents and ops). */
export const INTENT_NAMES = [
  "Place",
  "Select",
  "SelectShape",
  "Rotate",
  "Delete",
  "Move",
  "PaintPath",
  "ErasePath",
  "PaintLevel",
] as const;

export type IntentName = (typeof INTENT_NAMES)[number];

/** A mode's id, as the game names it ("" on a map without modes). */
const mode = z.string().max(40);

/** Time in a step, in milliseconds, to a tenth. */
const ms = z.number().nonnegative();

/** Op names and how many of each: { place: 1 }. */
const ops = z.record(z.string().max(32), z.number().int().nonnegative());

export const plannerEvents = defineEvents({
  "planner.action.captured": {
    severity: "INFO",
    fields: {
      /**
       * A click on the map, a drag on it let go (`drop`), a paint stroke (`stroke`: a drag or a
       * click with Brush or Eraser), a select tool's shape let go (`shape`), or a command for the
       * selection by its key or its button.
       */
      input: z.enum(["click", "drop", "stroke", "shape", "key", "button"]),
      /** A click's, a drop's, a stroke's or a shape's. */
      pointer: z.enum(["mouse", "pen", "touch"]).optional(),
      view: z.enum(["2d", "3d"]),
      /**
       * A click's: whether the press was over the map's ground (in 3D, not the sky); a drop's:
       * whether it was let go there.
       */
      onMap: z.boolean().optional(),
      /** A click's: whether it picked a thing (with a tool that picks things). */
      onThing: z.boolean().optional(),
      /** A command's: what the selection bar's button, or its key, asks. */
      command: z.enum(["rotate-left", "rotate-right", "delete"]).optional(),
      /** A stroke's: how many cells it covered. */
      cells: z.number().int().nonnegative().optional(),
      /** A shape's: which (a select tool's), and how many things it touched. */
      shape: z.enum(["rect", "circle", "freehand"]).optional(),
      things: z.number().int().nonnegative().optional(),
    },
  },
  "planner.action.interpreted": {
    severity: "INFO",
    fields: {
      tool: z.enum([
        "hand",
        "pointer",
        "lasso",
        "select-rect",
        "select-circle",
        "magic",
        "place",
        "brush",
        "eraser",
      ]),
      intent: z.enum([...INTENT_NAMES, "none"]),
    },
  },
  "planner.action.planned": {
    severity: "INFO",
    fields: { intent: z.enum(INTENT_NAMES), ops, mode },
  },
  "planner.action.committed": {
    severity: "INFO",
    fields: {
      intent: z.enum(INTENT_NAMES),
      ops,
      /** How many cells and things the change touched (the patch's changes). */
      changes: z.number().int().nonnegative(),
      mode,
      ms,
      /** A stroke's: how many of its cells the rules left out (none: left out). */
      leftOut: z.number().int().positive().optional(),
    },
  },
  "planner.action.rejected": {
    severity: "INFO",
    fields: { intent: z.enum(INTENT_NAMES), rules: z.array(z.string().max(16)), mode, ms },
  },
  "planner.action.unchanged": {
    severity: "INFO",
    fields: {
      intent: z.enum(INTENT_NAMES),
      mode,
      ms,
      /** A stroke's: how many of its cells the rules left out (none: left out). */
      leftOut: z.number().int().positive().optional(),
    },
  },
  "planner.action.presented": {
    severity: "INFO",
    fields: {
      /** "selected": a click with the Pointer, or a select tool's shape, set the selection. */
      result: z.enum(["committed", "rejected", "unchanged", "selected", "none", "failed"]),
      /** The whole action, from the press to the screen. */
      ms,
    },
  },
});
