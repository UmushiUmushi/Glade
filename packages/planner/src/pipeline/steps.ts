// The pipeline's pure steps (docs/planner/internals.md, The action pipeline): Capture turns a click
// on the map, or a command for the selection (a button of the selection bar, or its key), into an
// input event, Interpret turns it and the tool in hand into an intent (or none), and Plan turns an
// intent into ops, or, for Select, into the new selection (a selection is not a map edit). Each
// returns a Result and never throws; none of them changes anything.

import type { Bound, Doc, ThingRef } from "@glade/core";
import type { ObjectOp, PlaceOp } from "@glade/edit";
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

/** What the selection bar's buttons, and their keys, ask of the selection. */
export type SelectionCommand = "rotate-left" | "rotate-right" | "delete";

/** A command for the selection: a button of the selection bar, or its key. */
export interface CommandPress {
  command: SelectionCommand;
  /** What pressed it: a key (R, Shift + R, Delete, Backspace), or a button of the bar. */
  from: "key" | "button";
  view: "2d" | "3d";
}

/** Step 1's output for a command: what it asks, and what pressed it. */
export interface CommandEvent {
  input: "key" | "button";
  command: SelectionCommand;
  view: "2d" | "3d";
}

/** Step 1's output: a click, with the map point and the thing under it, and the keys held. */
export interface ClickEvent {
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

/** Step 1's output: a click on the map, or a command for the selection. */
export type InputEvent = ClickEvent | CommandEvent;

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
    }
  | {
      kind: "Rotate";
      /** The selected things, each turned in place: `dir` 1 clockwise (right), -1 the other way. */
      things: readonly ThingRef[];
      dir: 1 | -1;
    }
  | {
      kind: "Delete";
      /** The selected things, taken off the map. */
      things: readonly ThingRef[];
    };

/**
 * Step 3's output: the ops to run as one transaction, and its label (for undo); for Select, no
 * ops and the new selection.
 */
export interface PlannedOps {
  ops: ObjectOp[];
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

/** Whether step 1's input is a command for the selection, not a click on the map. */
export const isCommand = (input: MapClick | CommandPress): input is CommandPress =>
  "command" in input;

/**
 * Step 1, Capture: a click on the map, the map point under it (the plan's camera, or where 3D's
 * ground is under the point), the thing it picks, and the keys held; or a command for the
 * selection, and whether a key or a button gave it.
 */
export function capture(
  input: MapClick | CommandPress,
  screen: ScreenReader,
): Result<InputEvent, GladeError> {
  if (isCommand(input)) {
    const { command, from, view } = input;
    return ok({ input: from, command, view });
  }
  const click = input;
  const pointer = POINTERS.find((p) => p === click.pointerType) ?? "mouse";
  const point = screen.pointAt(click.at);
  const thing = screen.thingAt?.(click.at, pointer) ?? null;
  const keys = click.keys ?? NO_KEYS;
  return ok({ input: "click", pointer, view: click.view, point, thing, keys });
}

/**
 * Step 2, Interpret: a command turns the selected things (Rotate, right clockwise) or takes them
 * off the map (Delete), whatever the tool in hand; with nothing selected it means nothing. With a
 * card in hand, a click on the ground places one, its footprint's middle under the pointer
 * (snapped to the layer's grid); a click on no ground, or where the footprint would leave the
 * grid, means nothing. With the Pointer in a mode that selects things, a click selects the thing
 * it picks (or, on empty ground, nothing), combined as the keys held say, else as the side panel's
 * Set, Add or Subtract. Any other tool means nothing yet.
 */
export function interpret(
  input: InputEvent,
  hand: ToolInHand,
  selected: readonly ThingRef[] = [],
): Result<Intent | null, GladeError> {
  if (input.input !== "click") {
    if (selected.length === 0) return ok(null);
    const things = selected.map((t) => ({ layer: t.layer, id: t.id }));
    if (input.command === "delete") return ok({ kind: "Delete", things });
    return ok({ kind: "Rotate", things, dir: input.command === "rotate-right" ? 1 : -1 });
  }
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

/** "1 item", "3 items". */
const items = (n: number) => `${n} item${n === 1 ? "" : "s"}`;

/** Whether the things of a layer turn (the map's `objects` give the layer turn steps). */
const turns = (game: Bound, layer: string) => !!game.objects?.[layer]?.turn;

/**
 * Step 3, Plan: placing is one place op, at the intent's cell, unturned. Selecting is no op: the
 * selection after the click (a selection is not a map edit, and not an undo step). Rotate is a
 * rotate op for each selected thing that turns (a thing whose layer has no turn steps, a tree,
 * stays as it is); Delete a remove op for each (what stands on a deleted thing goes with it, the
 * map's `onTop`). Each is one undo step, named for Undo: "rotate 2 items", "delete 1 item".
 */
export function planOps(intent: Intent, ctx: PlanContext): Result<PlannedOps, GladeError> {
  if (intent.kind === "Select") {
    const selection = combineSelection(ctx.selected ?? [], intent.thing, intent.combine);
    return ok({ ops: [], label: `select ${selection.length}`, selection });
  }
  if (intent.kind === "Rotate") {
    const turned = intent.things.filter((t) => turns(ctx.game, t.layer));
    const ops: ObjectOp[] = turned.map((t) => ({ op: "rotate", id: t.id, turns: intent.dir }));
    return ok({ ops, label: `rotate ${items(turned.length)}` });
  }
  if (intent.kind === "Delete") {
    // Things standing on others first: one taken off with what it stands on would be gone by its
    // own turn.
    const onTop = (t: ThingRef) => !!ctx.game.onTop?.[t.layer];
    const placed = (t: ThingRef) => !!ctx.game.objects?.[t.layer];
    const order = [...intent.things.filter(onTop), ...intent.things.filter(placed)];
    const ops: ObjectOp[] = order.map((t) => ({ op: "remove", id: t.id }));
    return ok({ ops, label: `delete ${items(ops.length)}` });
  }
  const op: PlaceOp = { op: "place", type: intent.type, x: intent.cell.x, y: intent.cell.y };
  return ok({ ops: [op], label: "place 1 item" });
}
