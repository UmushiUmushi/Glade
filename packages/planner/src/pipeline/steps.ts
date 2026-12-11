// The pipeline's pure steps (docs/planner/internals.md, The action pipeline): Capture turns a click
// on the map, a drag let go on it, a paint stroke let go, a select tool's shape let go, or a
// command for the selection (a button of the selection bar, or its key), into an input event,
// Interpret turns it and the tool in hand into an intent (or none), and Plan turns an intent into
// ops, or, for Select and SelectShape, into the new selection (a selection is not a map edit). Each
// returns a Result and never throws; none of them changes anything.

import type { Bound, Doc, ThingRef } from "@glade/core";
import type { ObjectOp, Op, PathOp, PlaceOp } from "@glade/edit";
import { ok, type GladeError, type Result } from "@glade/errors";
import { combineShapeSelection, selectShapeOf, type SelectShapeKind } from "../select-shape";
import { combineSelection, selectHow, type HeldKeys } from "../selection";
import type { SelectMode, ToolId } from "../state";
import { levelDir, levelLabel, type LevelPaint } from "./level-paint";
import { moveFits, moveStep, stillStep, type MoveTool } from "./move-tool";
import type { PaintCell, PaintTool } from "./paint-tool";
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

/**
 * A drag on the selection let go on the map: where it was let go, and the map point where it
 * grabbed the things, read when it started (the view may have moved since).
 */
export interface MapDrop {
  /** Where it was let go, in CSS px from the map box's top left. */
  drop: { x: number; y: number };
  /** The map point the press grabbed, in world units. */
  grabbed: { x: number; y: number };
  pointerType: string;
  view: "2d" | "3d";
}

/**
 * A paint stroke let go, or a click with a paint tool: the cells of the paint tool's grid it
 * covered, gathered as the pointer moved (what the stroke showed while it lasted).
 */
export interface MapStroke {
  stroke: readonly PaintCell[];
  /**
   * With a tool that moves one layer: the level of the block where the press began, read when it
   * began; null where no stroke starts (a wet block). Left out for paths.
   */
  level?: number | null;
  pointerType: string;
  view: "2d" | "3d";
}

/**
 * A select tool's shape let go on the map: which shape, the things it touched (the viewport finds
 * them: every thing that shows whose footprint the shape meets), and the keys held at its press.
 */
export interface MapShape {
  shape: SelectShapeKind;
  touched: readonly ThingRef[];
  keys?: HeldKeys;
  pointerType: string;
  view: "2d" | "3d";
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

/** Step 1's output for a drag let go: the map points where it grabbed and where it let go. */
export interface DropEvent {
  input: "drop";
  pointer: "mouse" | "pen" | "touch";
  view: "2d" | "3d";
  from: { x: number; y: number };
  /** The map point under the pointer as it let go; null where the view shows no ground. */
  point: { x: number; y: number } | null;
}

/** Step 1's output for a paint stroke: the cells it covered. */
export interface StrokeEvent {
  input: "stroke";
  pointer: "mouse" | "pen" | "touch";
  view: "2d" | "3d";
  cells: readonly PaintCell[];
  /** The stroke's level, with a tool that moves one layer; null for none. */
  level: number | null;
}

/** Step 1's output for a select tool's shape: the things it touched, and the keys held. */
export interface ShapeEvent {
  input: "shape";
  pointer: "mouse" | "pen" | "touch";
  view: "2d" | "3d";
  shape: SelectShapeKind;
  things: readonly ThingRef[];
  keys: HeldKeys;
}

/**
 * Step 1's output: a click on the map, a drag let go on it, a paint stroke, a select tool's shape,
 * or a command for the selection.
 */
export type InputEvent = ClickEvent | DropEvent | StrokeEvent | ShapeEvent | CommandEvent;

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
      kind: "SelectShape";
      /** The things a select tool's shape touched; and how they combine with the selection. */
      things: readonly ThingRef[];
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
    }
  | {
      kind: "Move";
      /** The things a drag moves, each by (dx, dy) cells of `grid`. */
      things: readonly ThingRef[];
      dx: number;
      dy: number;
      grid: string;
    }
  | {
      kind: "PaintPath";
      /** The cells of the map's path grid a Brush stroke covered, and the path type it paints. */
      cells: readonly PaintCell[];
      type: string;
    }
  | {
      kind: "ErasePath";
      /** The cells of the map's path grid an Eraser stroke covered. */
      cells: readonly PaintCell[];
    }
  | {
      kind: "PaintLevel";
      /**
       * The blocks a Brush (`dir` 1) or Eraser (-1) stroke covered in a mode where they move one
       * layer, the level of the block where it began, and what they move in the mode's words.
       */
      cells: readonly PaintCell[];
      level: number;
      dir: 1 | -1;
      what: string;
    };

/** The ops the pipeline plans: the shared ones for things and for paths, and a game's own. */
export type MapOp = ObjectOp | PathOp | Op;

/**
 * Step 3's output: the ops to run as one transaction, and its label (for undo); for Select, no
 * ops and the new selection.
 */
export interface PlannedOps {
  ops: MapOp[];
  label: string;
  selection?: readonly ThingRef[];
}

/**
 * The tool in hand for Interpret: its id, the Place tool when a card is in hand, whether the
 * Pointer selects things in this mode, with the side panel's Set, Add or Subtract, the Move
 * tool while a drag carries things, and the paint tool with Brush or Eraser in hand.
 */
export interface ToolInHand {
  tool: ToolId;
  place: PlaceTool | null;
  selects?: boolean;
  selectMode?: SelectMode;
  move?: MoveTool | null;
  paint?: PaintTool | null;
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
 * What step 1 takes: a click on the map, a drag let go on it, a paint stroke, a select tool's
 * shape, or a command for the selection.
 */
export type Press = MapClick | MapDrop | MapStroke | MapShape | CommandPress;

/** Whether step 1's input is a command for the selection, not a click on the map. */
export const isCommand = (input: Press): input is CommandPress => "command" in input;

/** Whether step 1's input is a drag let go on the map. */
export const isDrop = (input: Press): input is MapDrop => "drop" in input;

/** Whether step 1's input is a select tool's shape. */
export const isShape = (input: Press): input is MapShape => "shape" in input;

/** Whether step 1's input is a paint stroke. */
export const isStroke = (input: Press): input is MapStroke => "stroke" in input;

/** A pointer's type, as the pipeline knows them: a mouse for any other. */
const pointerOf = (type: string) => POINTERS.find((p) => p === type) ?? "mouse";

/**
 * Step 1, Capture: a click on the map, the map point under it (the plan's camera, or where 3D's
 * ground is under the point), the thing it picks, and the keys held; a drag let go, the map point
 * it grabbed and the one under the pointer now; a paint stroke, the cells it covered; or a command
 * for the selection, and whether a key or a button gave it.
 */
export function capture(input: Press, screen: ScreenReader): Result<InputEvent, GladeError> {
  if (isCommand(input)) {
    const { command, from, view } = input;
    return ok({ input: from, command, view });
  }
  if (isShape(input)) {
    const { shape, view } = input;
    const things = input.touched.map((t) => ({ layer: t.layer, id: t.id }));
    const keys = input.keys ?? NO_KEYS;
    return ok({ input: "shape", pointer: pointerOf(input.pointerType), view, shape, things, keys });
  }
  if (isStroke(input)) {
    const { stroke, view } = input;
    const pointer = pointerOf(input.pointerType);
    return ok({ input: "stroke", pointer, view, cells: stroke, level: input.level ?? null });
  }
  if (isDrop(input)) {
    const { grabbed, view } = input;
    const point = screen.pointAt(input.drop);
    return ok({ input: "drop", pointer: pointerOf(input.pointerType), view, from: grabbed, point });
  }
  const click = input;
  const pointer = pointerOf(click.pointerType);
  const point = screen.pointAt(click.at);
  const thing = screen.thingAt?.(click.at, pointer) ?? null;
  const keys = click.keys ?? NO_KEYS;
  return ok({ input: "click", pointer, view: click.view, point, thing, keys });
}

/**
 * A drag let go, with the Pointer (or a select tool, on the selection) carrying things: they move
 * by the steps the pointer made from where it grabbed them. Let go where the view shows no ground,
 * where a thing would leave its grid, or where it started, it means nothing.
 */
function interpretDrop(input: DropEvent, hand: ToolInHand): Intent | null {
  const tool = hand.move;
  const carries = hand.tool === "pointer" || !!selectShapeOf(hand.tool);
  if (!carries || !tool || !input.point) return null;
  const step = moveStep(tool, input.from, input.point);
  if (stillStep(step) || !moveFits(tool, step)) return null;
  const things = tool.things.map((t) => ({ layer: t.layer, id: t.thing.id }));
  return { kind: "Move", things, ...step, grid: tool.grid };
}

/**
 * A paint stroke, with Brush or Eraser in hand: Brush paints the palette's path type on its cells
 * (PaintPath), the Eraser erases the paths there (ErasePath). In a mode where they move one layer,
 * Brush raises and the Eraser lowers the blocks at the stroke's level (PaintLevel); a stroke begun
 * where none starts means nothing. A stroke that covered no cell, or that another tool's hand let
 * go, means nothing.
 */
function interpretStroke(input: StrokeEvent, hand: ToolInHand): Intent | null {
  const paint = hand.paint;
  if (!paint || hand.tool !== paint.tool || input.cells.length === 0) return null;
  const cells = input.cells.map(([x, y]) => [x, y] as const);
  if (paint.levels) {
    if (input.level === null) return null;
    const { what } = paint.levels;
    return { kind: "PaintLevel", cells, level: input.level, dir: levelDir(paint.tool), what };
  }
  if (paint.tool === "eraser") return { kind: "ErasePath", cells };
  return paint.type ? { kind: "PaintPath", cells, type: paint.type } : null;
}

/**
 * A select tool's shape, with that select tool in hand in a mode that selects things: the things
 * it touched, combined as the keys held at its press say, else as Set, Add or Subtract.
 */
function interpretShape(input: ShapeEvent, hand: ToolInHand): Intent | null {
  if (!hand.selects || selectShapeOf(hand.tool) !== input.shape) return null;
  const combine = selectHow(hand.selectMode ?? "set", input.keys);
  return { kind: "SelectShape", things: input.things, combine };
}

/**
 * Step 2, Interpret: a command turns the selected things (Rotate, right clockwise) or takes them
 * off the map (Delete), whatever the tool in hand; with nothing selected it means nothing. A drag
 * let go moves the things the Pointer carries (Move). A select tool's shape selects the things it
 * touched (SelectShape), as Set, Add or Subtract (or the keys held) say. A paint stroke paints or
 * erases paths (PaintPath, ErasePath), as the paint tool in hand says. With a card in hand, a click
 * on the ground places one, its footprint's middle under the pointer (snapped to the layer's grid);
 * a click on no ground, or where the footprint would leave the grid, means nothing. With the
 * Pointer (or Rectangle, Circle or Freehand) in a mode that selects things, a click selects the
 * thing it picks (or, on empty ground, nothing), combined as the keys held say, else as the side
 * panel's Set, Add or Subtract. Any other tool means nothing yet.
 */
export function interpret(
  input: InputEvent,
  hand: ToolInHand,
  selected: readonly ThingRef[] = [],
): Result<Intent | null, GladeError> {
  if (input.input === "drop") return ok(interpretDrop(input, hand));
  if (input.input === "stroke") return ok(interpretStroke(input, hand));
  if (input.input === "shape") return ok(interpretShape(input, hand));
  if (input.input !== "click") {
    if (selected.length === 0) return ok(null);
    const things = selected.map((t) => ({ layer: t.layer, id: t.id }));
    if (input.command === "delete") return ok({ kind: "Delete", things });
    return ok({ kind: "Rotate", things, dir: input.command === "rotate-right" ? 1 : -1 });
  }
  // A select tool's click selects as the Pointer's does (a shape by two clicks comes later).
  if ((hand.tool === "pointer" || selectShapeOf(hand.tool)) && hand.selects) {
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
  /** The mode's one-layer painting, from its game, when it has one. */
  levels?: LevelPaint | null;
}

/** "1 item", "3 items". */
const items = (n: number) => `${n} item${n === 1 ? "" : "s"}`;

/** Whether the things of a layer turn (the map's `objects` give the layer turn steps). */
const turns = (game: Bound, layer: string) => !!game.objects?.[layer]?.turn;

/**
 * Step 3, Plan: placing is one place op, at the intent's cell, unturned. Selecting is no op: the
 * selection after the click or the shape (a selection is not a map edit, and not an undo step).
 * Rotate is a rotate op for each selected thing that turns (a thing whose layer has no turn steps,
 * a tree, stays as it is); Delete a remove op for each (what stands on a deleted thing goes with
 * it, the map's `onTop`); Move a move op for each moved thing, all by the same steps (what stands
 * on one comes along). A stroke is one op on all its cells: setPath for Brush, clearPath for the
 * Eraser (cells a rule refuses are left out by the op itself). A one-layer stroke is the game's one
 * op (its mode planner's), for the blocks at the stroke's level. Each is one undo step, named for
 * Undo: "rotate 2 items", "delete 1 item", "move 1 item", "paint paths", "erase paths", "raise
 * land", "lower land".
 */
export function planOps(intent: Intent, ctx: PlanContext): Result<PlannedOps, GladeError> {
  if (intent.kind === "Select") {
    const selection = combineSelection(ctx.selected ?? [], intent.thing, intent.combine);
    return ok({ ops: [], label: `select ${selection.length}`, selection });
  }
  if (intent.kind === "SelectShape") {
    const selection = combineShapeSelection(ctx.selected ?? [], intent.things, intent.combine);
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
  if (intent.kind === "Move") {
    const { dx, dy, grid } = intent;
    const ops: ObjectOp[] = intent.things.map((t) => ({ op: "move", id: t.id, dx, dy, grid }));
    return ok({ ops, label: `move ${items(ops.length)}` });
  }
  if (intent.kind === "PaintPath") {
    const op: PathOp = { op: "setPath", cells: intent.cells, type: intent.type };
    return ok({ ops: [op], label: "paint paths" });
  }
  if (intent.kind === "PaintLevel") {
    if (!ctx.levels) return ok({ ops: [], label: levelLabel(intent.dir, intent.what) });
    const op = ctx.levels.op(intent.cells, intent.level, intent.dir);
    return ok({ ops: [op], label: levelLabel(intent.dir, intent.what) });
  }
  if (intent.kind === "ErasePath") {
    return ok({ ops: [{ op: "clearPath", cells: intent.cells }], label: "erase paths" });
  }
  const op: PlaceOp = { op: "place", type: intent.type, x: intent.cell.x, y: intent.cell.y };
  return ok({ ops: [op], label: "place 1 item" });
}
