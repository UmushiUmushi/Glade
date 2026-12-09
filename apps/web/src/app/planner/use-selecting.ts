// Selecting (docs/planner/behaviour.md, The Pointer): with the Pointer in a mode that selects things
// (ModeDef.selects: Items), the thing under the mouse is outlined in yellow and its name shows by
// the pointer; a click or a tap runs the action pipeline's Select: the thing it picks is selected,
// `Shift` (or Add) adds it, `Alt` (or Subtract) takes it out, and with neither a click on empty
// ground clears the selection. The selected things are outlined in blue, in every mode. A thing on
// a hidden layer, or gone from the map, is not selected. Esc and Clear Selection clear it.

import type { Doc, ThingRef } from "@glade/core";
import { activeTool, keptSelection, runAction } from "@glade/planner";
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
  /** The name of the thing under the mouse, and where it shows; null for none. */
  tip: { text: string; at: Point } | null;
  /** A click or a tap on the map, while the Pointer picks; undefined otherwise. */
  onClick?: (at: Point, pointerType: string, keys: ClickKeys) => void;
  /** Clear Selection and Esc. */
  clear: () => void;
  /** Whether anything is selected (Esc clears it before it puts the tool down). */
  has: () => boolean;
}

export interface SelectingDeps {
  planner: GamePlanner;
  plan: Plan;
  doc: Doc | null;
  editor: EditorBridge;
  actions: ActionLog;
  viewport: RefObject<Viewport | null>;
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

/** What the Pointer picks now: the mode's things, while the Pointer is in hand. */
function usePicking(planner: GamePlanner, plan: Plan): Picking | null {
  const mode = planner.modes.find((m) => m.id === plan.state.mode);
  const layers = activeTool(plan.state) === "pointer" ? mode?.selects : undefined;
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

export function useSelecting(deps: SelectingDeps): Selecting {
  const { planner, plan, doc, editor, actions, viewport } = deps;
  const picking = usePicking(planner, plan);
  const { selected, setSelected } = useSelection(planner, plan, doc);
  const [hover, setHover] = useState<{ thing: ThingRef; at: Point } | null>(null);
  const onHover = useCallback((thing: ThingRef | null, at: Point | null) => {
    setHover(thing && at ? { thing, at } : null);
  }, []);

  // The pipeline and the keys read the latest of these.
  const latest = useRef({ plan, picking, selected });
  useEffect(() => {
    latest.current = { plan, picking, selected };
  });

  const onClick = (at: Point, pointerType: string, keys: ClickKeys) => {
    const view = viewport.current?.state().view ?? "2d";
    void runAction(
      { at, pointerType, view, keys },
      {
        newAction: actions.newAction,
        log: actions.logger,
        now: () => performance.now(),
        pointAt: (p) => viewport.current?.pointAt(p) ?? null,
        thingAt: (p, type) => viewport.current?.thingAt(p, type) ?? null,
        hand: () => {
          const { plan: now, picking: picks } = latest.current;
          const tool = activeTool(now.state);
          return { tool, place: null, selects: !!picks, selectMode: now.state.selectMode };
        },
        context: () => {
          const now = editor.doc();
          const { plan: p, selected: s } = latest.current;
          return now ? { game: planner.map, doc: now, mode: p.state.mode, selected: s } : null;
        },
        // A selection never reaches Check, so it is never an undo step.
        transact: (ops, label, mode) => editor.transact(ops, { label, mode }),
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
    onClick: picking ? onClick : undefined,
    clear: () => setSelected([]),
    has: () => latest.current.selected.length > 0,
  };
}
