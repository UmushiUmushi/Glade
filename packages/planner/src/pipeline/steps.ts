// The pipeline's pure steps (docs/planner/internals.md, The action pipeline): Capture turns a click
// on the map into an input event, Interpret turns it and the tool in hand into an intent (or
// none), and Plan turns an intent into ops. Each returns a Result and never throws; none of them
// changes anything.

import type { Bound, Doc } from "@glade/core";
import type { PlaceOp } from "@glade/edit";
import { ok, type GladeError, type Result } from "@glade/errors";
import type { ToolId } from "../state";
import { fitsGrid, placeCell, type PlaceTool } from "./place-tool";

/** A click on the map, as the screen gives it. */
export interface MapClick {
  /** Where, in CSS px from the map box's top left. */
  at: { x: number; y: number };
  /** The pointer's type, from the DOM event ("mouse", "pen", "touch", or another). */
  pointerType: string;
  view: "2d" | "3d";
}

/** Step 1's output: a click, with the map point under it. */
export interface InputEvent {
  input: "click";
  pointer: "mouse" | "pen" | "touch";
  view: "2d" | "3d";
  /** The map point under it, in world units; null where the view shows no ground (3D's sky). */
  point: { x: number; y: number } | null;
}

/** What the user means: the intents the pipeline knows so far (docs/edit/README.md). */
export type Intent = {
  kind: "Place";
  /** The catalog entry, the entity layer, and the cell of that layer's grid. */
  type: string;
  layer: string;
  cell: { x: number; y: number };
};

/** Step 3's output: the ops to run as one transaction, and its label (for undo). */
export interface PlannedOps {
  ops: PlaceOp[];
  label: string;
}

/** The tool in hand for Interpret: its id, and the Place tool when a card is in hand. */
export interface ToolInHand {
  tool: ToolId;
  place: PlaceTool | null;
}

const POINTERS = ["mouse", "pen", "touch"] as const;

/**
 * Step 1, Capture: a click on the map and the map point under it (`pointAt` reads the screen: the
 * plan's camera, or where 3D's ground is under the point).
 */
export function capture(
  click: MapClick,
  pointAt: (at: { x: number; y: number }) => { x: number; y: number } | null,
): Result<InputEvent, GladeError> {
  const pointer = POINTERS.find((p) => p === click.pointerType) ?? "mouse";
  return ok({ input: "click", pointer, view: click.view, point: pointAt(click.at) });
}

/**
 * Step 2, Interpret: with a card in hand, a click on the ground places one, its footprint's middle
 * under the pointer (snapped to the layer's grid). A click on no ground, or where the footprint
 * would leave the grid, and a click with any other tool, mean nothing yet.
 */
export function interpret(input: InputEvent, hand: ToolInHand): Result<Intent | null, GladeError> {
  const { place } = hand;
  if (hand.tool !== "place" || !place || !input.point) return ok(null);
  const cell = placeCell(place, input.point);
  if (!fitsGrid(place, cell)) return ok(null);
  return ok({ kind: "Place", type: place.type, layer: place.layer, cell });
}

/** What Plan reads: the map, its copy, and the mode it is in. */
export interface PlanContext {
  game: Bound;
  doc: Doc;
  mode: string;
}

/** Step 3, Plan: placing is one place op, at the intent's cell, unturned. */
export function planOps(intent: Intent, _ctx: PlanContext): Result<PlannedOps, GladeError> {
  const op: PlaceOp = { op: "place", type: intent.type, x: intent.cell.x, y: intent.cell.y };
  return ok({ ops: [op], label: "place 1 item" });
}
