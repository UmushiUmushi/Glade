// The pipeline's pure steps (docs/planner/internals.md, The action pipeline): Capture turns a click
// on the map into an input event, Interpret turns it and the tool in hand into an intent (or
// none), and Plan turns an intent into ops, or, for Select, into the new selection (a selection is
// not a map edit). Each returns a Result and never throws; none of them changes anything.

import type { Bound, Doc, ThingRef } from "@glade/core";
import type { PlaceOp } from "@glade/edit";
import { ok, type GladeError, type Result } from "@glade/errors";
import { combineSelection, selectHow, type HeldKeys } from "../selection";
import type { SelectMode, ToolId } from "../state";
import { fitsGrid, placeCell, type PlaceTool } from "./place-tool";

/** A click on the map, as the screen gives it. */
export interface MapClick {
  /** Where, in CSS px from the map box's top left. */
  at: { x: number; y: number };
  /** The pointer's type, from the DOM event ("mouse", "pen", "touch", or another). */
  pointerType: string;
  view: "2d" | "3d";
  /** The keys held: `Shift` adds to the selection, `Alt` takes out. None when left out. */
  keys?: HeldKeys;
}

/** Step 1's output: a click, with the map point and the thing under it, and the keys held. */
export interface InputEvent {
  input: "click";
  pointer: "mouse" | "pen" | "touch";
  view: "2d" | "3d";
  /** The map point under it, in world units; null where the view shows no ground (3D's sky). */
  point: { x: number; y: number } | null;
  /**
   * The thing it picks, as the Pointer picks (what it touches on screen, else the nearest within
   * reach, never on a hidden layer); null for none, or when the tool in hand picks no things.
   */
  thing: ThingRef | null;
  keys: HeldKeys;
}

/** What the user means: the intents the pipeline knows so far (docs/edit/README.md). */
export type Intent =
  | {
      kind: "Place";
      /** The catalog entry, the entity layer, and the cell of that layer's grid. */
      type: string;
      layer: string;
      cell: { x: number; y: number };
    }
  | {
      kind: "Select";
      /** The thing clicked, or null for empty ground; and how it combines with the selection. */
      thing: ThingRef | null;
      combine: SelectMode;
    };

/**
 * Step 3's output: the ops to run as one transaction, and its label (for undo); for Select, no
 * ops and the new selection.
 */
export interface PlannedOps {
  ops: PlaceOp[];
  label: string;
  selection?: readonly ThingRef[];
}

/**
 * The tool in hand for Interpret: its id, the Place tool when a card is in hand, and whether the
 * Pointer selects things in this mode, with the side panel's Set, Add or Subtract.
 */
export interface ToolInHand {
  tool: ToolId;
  place: PlaceTool | null;
  selects?: boolean;
  selectMode?: SelectMode;
}

const NO_KEYS: HeldKeys = { shift: false, alt: false };

const POINTERS = ["mouse", "pen", "touch"] as const;

/** What Capture reads of the screen: the map point, and the thing, under a point of the map. */
export interface ScreenReader {
  pointAt(at: { x: number; y: number }): { x: number; y: number } | null;
  /** The thing the Pointer picks there, for a pointer of this type; left out: none. */
  thingAt?(at: { x: number; y: number }, pointerType: string): ThingRef | null;
}

/**
 * Step 1, Capture: a click on the map, the map point under it (the plan's camera, or where 3D's
 * ground is under the point), the thing it picks, and the keys held.
 */
export function capture(click: MapClick, screen: ScreenReader): Result<InputEvent, GladeError> {
  const pointer = POINTERS.find((p) => p === click.pointerType) ?? "mouse";
  const point = screen.pointAt(click.at);
  const thing = screen.thingAt?.(click.at, pointer) ?? null;
  const keys = click.keys ?? NO_KEYS;
  return ok({ input: "click", pointer, view: click.view, point, thing, keys });
}

/**
 * Step 2, Interpret: with a card in hand, a click on the ground places one, its footprint's middle
 * under the pointer (snapped to the layer's grid); a click on no ground, or where the footprint
 * would leave the grid, means nothing. With the Pointer in a mode that selects things, a click
 * selects the thing it picks (or, on empty ground, nothing), combined as the keys held say, else as
 * the side panel's Set, Add or Subtract. Any other tool means nothing yet.
 */
export function interpret(input: InputEvent, hand: ToolInHand): Result<Intent | null, GladeError> {
  if (hand.tool === "pointer" && hand.selects) {
    const combine = selectHow(hand.selectMode ?? "set", input.keys);
    return ok({ kind: "Select", thing: input.thing, combine });
  }
  const { place } = hand;
  if (hand.tool !== "place" || !place || !input.point) return ok(null);
  const cell = placeCell(place, input.point);
  if (!fitsGrid(place, cell)) return ok(null);
  return ok({ kind: "Place", type: place.type, layer: place.layer, cell });
}

/** What Plan reads: the map, its copy, the mode it is in, and what is selected. */
export interface PlanContext {
  game: Bound;
  doc: Doc;
  mode: string;
  selected?: readonly ThingRef[];
}

/**
 * Step 3, Plan: placing is one place op, at the intent's cell, unturned. Selecting is no op: the
 * selection after the click (a selection is not a map edit, and not an undo step).
 */
export function planOps(intent: Intent, ctx: PlanContext): Result<PlannedOps, GladeError> {
  if (intent.kind === "Select") {
    const selection = combineSelection(ctx.selected ?? [], intent.thing, intent.combine);
    return ok({ ops: [], label: `select ${selection.length}`, selection });
  }
  const op: PlaceOp = { op: "place", type: intent.type, x: intent.cell.x, y: intent.cell.y };
  return ok({ ops: [op], label: "place 1 item" });
}
