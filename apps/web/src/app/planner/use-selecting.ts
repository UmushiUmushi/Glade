// Selecting (docs/planner/behaviour.md, The Pointer): with the Pointer in a mode that selects things
// (ModeDef.selects: Items), the thing under the mouse is outlined in yellow and its name shows by
// the pointer; a click or a tap runs the action pipeline's Select: the thing it picks is selected,
// `Shift` (or Add) adds it, `Alt` (or Subtract) takes it out, and with neither a click on empty
// ground clears the selection. The selected things are outlined in blue, in every mode. A thing on
// a hidden layer, or gone from the map, is not selected. Esc and Clear Selection clear it. With
// Rectangle, Circle or Freehand in hand, the hover and a click do the same (a drag draws the shape:
// use-shaping.ts).
// With things selected, the Pointer or a select tool in hand, in a mode that selects things, the
// selection bar floats above them: Rotate left, Rotate right and Delete, and their keys (R, Shift
// + R, Delete, Backspace), each run the pipeline's five steps: one undo step that Undo names. A
// turn the rules refuse changes nothing, and the problems chip says why.

import type { Doc, ThingRef, Violation } from "@glade/core";
import {
  activeTool,
  keptSelection,
  runAction,
  selectionBarShows,
  selectShapeOf,
  type SelectionCommand,
} from "@glade/planner";
import { thingOf, thingShows, type ClickKeys, type Picking, type Viewport } from "@glade/viewport";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { EditorBridge } from "../../platform/editor-bridge";
import type { ActionLog } from "../action-log";
import type { GamePlanner } from "../games";
import type { Plan } from "./use-planner";

type Point = { x: number; y: number };

/** What the map needs for selecting. */
export interface Selecting {
  /** What the Pointer picks in this mode, or null when it picks nothing (another tool, mode). */
  picking: Picking | null;
  /** The selected things on the map and shown. */
  selected: readonly ThingRef[];
  /** Hears the thing under the mouse as it changes, and where the pointer was then. */
  onHover: (thing: ThingRef | null, at: Point | null) => void;
  /** The thing under the mouse, while the Pointer picks; null for none. */
  hovered: ThingRef | null;
  /** The name of the thing under the mouse, and where it shows; null for none. */
  tip: { text: string; at: Point } | null;
  /** A click or a tap on the map, while the Pointer picks; undefined otherwise. */
  onClick?: (at: Point, pointerType: string, keys: ClickKeys) => void;
  /** Clear Selection and Esc. */
  clear: () => void;
  /** Selects these things, as a drag that starts on a thing does (use-moving.ts). */
  select: (selected: readonly ThingRef[]) => void;
  /** Whether anything is selected (Esc clears it before it puts the tool down). */
  has: () => boolean;
  /** The selection bar, while it shows: what is selected, in words ("Park Bench", "3 items"). */
  bar: { title: string } | null;
  /** A button of the selection bar, or its key: does nothing while the bar doesn't show. */
  command: (command: SelectionCommand, from: "key" | "button") => void;
}

export interface SelectingDeps {
  planner: GamePlanner;
  plan: Plan;
  doc: Doc | null;
  editor: EditorBridge;
  actions: ActionLog;
  viewport: RefObject<Viewport | null>;
  /** Hears the rules that refused a turn, for the problems chip. */
  onRefused?: (violations: readonly Violation[]) => void;
}

/** A catalog type in words, for a thing the drawer has no card for: "little-cottage" → "Little cottage". */
export function typeWords(type: string): string {
  const own = type.slice(type.lastIndexOf(":") + 1).replaceAll("-", " ");
  return own.charAt(0).toUpperCase() + own.slice(1);
}

/** A thing's name, as its card in the item drawer has it, else its type in words. */
export function thingName(planner: GamePlanner, doc: Doc, ref: ThingRef): string | null {
  const thing = thingOf(doc, ref);
  if (!thing) return null;
  const card = planner.drawer?.items.find((item) => item.id === thing.type);
  return card?.name ?? typeWords(thing.type);
}

/**
 * What the Pointer picks now: the mode's things, while the Pointer is in hand, or Rectangle,
 * Circle or Freehand (a click with one selects as the Pointer's does; a drag draws its shape).
 */
function usePicking(planner: GamePlanner, plan: Plan): Picking | null {
  const mode = planner.modes.find((m) => m.id === plan.state.mode);
  const tool = activeTool(plan.state);
  const picks = tool === "pointer" || !!selectShapeOf(tool);
  const layers = picks ? mode?.selects : undefined;
  return useMemo(() => (layers?.length ? { layers } : null), [layers]);
}

/**
 * The selection: only the things on the map copy that show. A hidden thing is not selected, and the
 * next click starts from what is; until one comes, showing it again brings it back.
 */
function useSelection(planner: GamePlanner, plan: Plan, doc: Doc | null) {
  const [stored, setSelected] = useState<readonly ThingRef[]>([]);
  const selected = useMemo(() => {
    if (!doc) return stored;
    return keptSelection(stored, (ref) => {
      const thing = thingOf(doc, ref);
      return !!thing && thingShows(planner.map, doc, { layer: ref.layer, thing }, plan.layers);
    });
  }, [stored, doc, planner.map, plan.layers]);
  return { selected, setSelected };
}

/** What the selection bar names: the one thing's name, else how many. */
function barTitle(planner: GamePlanner, doc: Doc | null, selected: readonly ThingRef[]): string {
  const one = selected.length === 1 && doc ? thingName(planner, doc, selected[0]) : null;
  return one ?? `${selected.length} items`;
}

/** What the pipeline reads when an action comes: the newest of these. */
interface Latest {
  plan: Plan;
  picking: Picking | null;
  selected: readonly ThingRef[];
  bar: boolean;
}

/** The pipeline's steps that a click and a command share: the log, the map and Check. */
function pipelineDeps(deps: SelectingDeps, read: () => Latest) {
  const { planner, editor, actions, viewport } = deps;
  return {
    newAction: actions.newAction,
    log: actions.logger,
    now: () => performance.now(),
    pointAt: (p: Point) => viewport.current?.pointAt(p) ?? null,
    context: () => {
      const now = editor.doc();
      const { plan: p, selected: s } = read();
      return now ? { game: planner.map, doc: now, mode: p.state.mode, selected: s } : null;
    },
    // A selection never reaches Check, so it is never an undo step; a turn or a delete is one.
    transact: (ops: Parameters<EditorBridge["transact"]>[0], label: string, mode: string) =>
      editor.transact(ops, { label, mode }),
  };
}

/**
 * A button of the selection bar, or its key, through the pipeline: nothing while the bar doesn't
 * show. A refused turn changed nothing: the chip says which rules refused it. Deleted things are
 * gone, so nothing is selected; Undo brings them back.
 */
function runCommand(
  deps: SelectingDeps,
  read: () => Latest,
  setSelected: (selected: readonly ThingRef[]) => void,
  press: { command: SelectionCommand; from: "key" | "button" },
) {
  if (!read().bar) return;
  const view = deps.viewport.current?.state().view ?? "2d";
  void runAction(
    { ...press, view },
    {
      ...pipelineDeps(deps, read),
      hand: () => ({ tool: activeTool(read().plan.state), place: null, selects: true }),
      present: (outcome) => {
        if (outcome.result === "rejected") deps.onRefused?.(outcome.answer.added);
        if (outcome.result === "committed" && press.command === "delete") setSelected([]);
      },
    },
  );
}

export function useSelecting(deps: SelectingDeps): Selecting {
  const { planner, plan, doc, viewport } = deps;
  const picking = usePicking(planner, plan);
  const { selected, setSelected } = useSelection(planner, plan, doc);
  const [hover, setHover] = useState<{ thing: ThingRef; at: Point } | null>(null);
  const onHover = useCallback((thing: ThingRef | null, at: Point | null) => {
    setHover(thing && at ? { thing, at } : null);
  }, []);
  const mode = planner.modes.find((m) => m.id === plan.state.mode);
  const bar = selectionBarShows(plan.state, !!mode?.selects?.length, selected.length);

  // The pipeline and the keys read the latest of these.
  const latest = useRef<Latest>({ plan, picking, selected, bar });
  useEffect(() => {
    latest.current = { plan, picking, selected, bar };
  });
  const read = () => latest.current;

  const onClick = (at: Point, pointerType: string, keys: ClickKeys) => {
    const view = viewport.current?.state().view ?? "2d";
    void runAction(
      { at, pointerType, view, keys },
      {
        ...pipelineDeps(deps, read),
        thingAt: (p, type) => viewport.current?.thingAt(p, type) ?? null,
        hand: () => {
          const { plan: now, picking: picks } = latest.current;
          const tool = activeTool(now.state);
          return { tool, place: null, selects: !!picks, selectMode: now.state.selectMode };
        },
        present: (outcome) => {
          if (outcome.result === "selected") setSelected(outcome.selection);
        },
      },
    );
  };

  const shown = picking && hover && doc ? thingName(planner, doc, hover.thing) : null;
  return {
    picking,
    selected,
    onHover,
    tip: shown && hover ? { text: shown, at: hover.at } : null,
    hovered: picking ? (hover?.thing ?? null) : null,
    onClick: picking ? onClick : undefined,
    clear: () => setSelected([]),
    select: setSelected,
    has: () => latest.current.selected.length > 0,
    bar: bar ? { title: barTitle(planner, doc, selected) } : null,
    command: (command, from) => runCommand(deps, read, setSelected, { command, from }),
  };
}
