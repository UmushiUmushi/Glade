// Placing (docs/planner/behaviour.md, Placing, pasting and Move): with an item card in hand, a
// see-through copy of its item follows the pointer over the map, in the Plan and in 3D, its
// footprint's middle under the pointer, snapped to the item's grid (half tiles on the island). The
// editor worker checks each spot as the copy reaches it (a preview: newest wins); where the item
// can't stand the copy is red. A click runs the action pipeline (packages/planner, pipeline): one
// placed, or nothing on a red spot, and then the problems chip says why; the card stays in hand. A right click puts the card down, as
// Esc and a second click on the card do. While the copy shows, it is the cursor.

import type { Doc, Violation } from "@glade/core";
import {
  activeTool,
  fitsGrid,
  placeCell,
  placedThing,
  placeTool,
  runAction,
  type PlaceTool,
} from "@glade/planner";
import type { Ghost, Viewport } from "@glade/viewport";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { EditorBridge } from "../../platform/editor-bridge";
import type { ActionLog } from "../action-log";
import type { GamePlanner } from "../games";
import type { Plan } from "./use-planner";

type Point = { x: number; y: number };

/** What the map needs for placing. */
export interface Placing {
  /** The see-through copy, or null when none shows. */
  ghost: Ghost | null;
  /** Hears the map point under the pointer. */
  onMapPoint: (p: Point | null) => void;
  /** A left click on the map, with a card in hand; undefined with any other tool. */
  onClick?: (at: Point, pointerType: string) => void;
  /** A right click on the map: puts the card in hand down. */
  onRightClick?: (at: Point) => void;
  /** The cursor over the map: none while the copy shows (it is the cursor). */
  cursor?: string;
}

export interface PlacingDeps {
  planner: GamePlanner;
  plan: Plan;
  doc: Doc | null;
  editor: EditorBridge;
  actions: ActionLog;
  viewport: RefObject<Viewport | null>;
  /** Hears the rules that refused a placing, for the problems chip. */
  onRefused?: (violations: readonly Violation[]) => void;
}

/** The Place tool for the card in hand: worked out when the card is taken, and per map copy. */
function useTool(planner: GamePlanner, plan: Plan, doc: Doc | null): PlaceTool | null {
  const card = activeTool(plan.state) === "place" ? plan.state.card : null;
  return useMemo(
    () => (card && doc ? placeTool(planner.map, doc, card) : null),
    [card, doc, planner.map],
  );
}

/**
 * Whether the item can stand on a cell of the map copy shown: off the grid it can't; on it, the
 * worker's preview of the place op says. While a new spot waits for its answer, the last answer
 * stands.
 */
function useSpotCheck(editor: EditorBridge, tool: PlaceTool | null, cell: Point | null) {
  const [refused, setRefused] = useState(false);
  const fits = !!tool && !!cell && fitsGrid(tool, cell);
  const x = cell?.x;
  const y = cell?.y;
  useEffect(() => {
    if (!tool || !fits || x === undefined || y === undefined) return;
    let current = true;
    void editor.preview([{ op: "place", type: tool.type, x, y }]).then((answer) => {
      if (!current) return;
      if (!answer.ok) setRefused(true);
      else if (answer.value.status !== "superseded")
        setRefused(answer.value.status !== "committed");
    });
    return () => {
      current = false;
    };
    // The tool is new with each map copy: after a placing, the spot is checked again.
  }, [editor, tool, x, y, fits]);
  return { bad: !fits || refused, setRefused };
}

export function usePlacing(deps: PlacingDeps): Placing {
  const { planner, plan, doc, editor, actions, viewport, onRefused } = deps;
  const tool = useTool(planner, plan, doc);
  const [point, setPoint] = useState<Point | null>(null);
  const cell = tool && point ? placeCell(tool, point) : null;
  const { bad, setRefused } = useSpotCheck(editor, tool, cell);
  const x = cell?.x;
  const y = cell?.y;
  // A new copy only when the spot moves (or the card or the map copy changes).
  const ghostThing = useMemo(
    () => (tool && x !== undefined && y !== undefined ? placedThing(tool, { x, y }) : null),
    [tool, x, y],
  );
  const ghost = useMemo(
    () => (tool && ghostThing ? { things: [{ layer: tool.layer, thing: ghostThing }], bad } : null),
    [tool, ghostThing, bad],
  );

  // The pipeline reads the latest of these when a click comes.
  const latest = useRef({ plan, tool });
  useEffect(() => {
    latest.current = { plan, tool };
  });

  const onClick = (at: Point, pointerType: string) => {
    // On touch the copy waits in the middle of the view for a tap or a drag (behaviour.md,
    // Placing): that comes later. Until then a tap places nothing.
    if (pointerType === "touch") return;
    const view = viewport.current?.state().view ?? "2d";
    void runAction(
      { at, pointerType, view },
      {
        newAction: actions.newAction,
        log: actions.logger,
        now: () => performance.now(),
        pointAt: (p) => viewport.current?.pointAt(p) ?? null,
        hand: () => ({ tool: activeTool(latest.current.plan.state), place: latest.current.tool }),
        context: () => {
          const now = editor.doc();
          return now ? { game: planner.map, doc: now, mode: latest.current.plan.state.mode } : null;
        },
        // One undo step, which goes back to the mode it was made in.
        transact: (ops, label, mode) => editor.transact(ops, { label, mode }),
        // The copy has followed a placing already; a refusal makes the spot red at once, and the
        // problems chip says which rules refused it.
        present: (outcome) => {
          if (outcome.result !== "rejected") return;
          setRefused(true);
          onRefused?.(outcome.answer.added);
        },
      },
    );
  };

  return {
    ghost,
    onMapPoint: setPoint,
    onClick: tool ? onClick : undefined,
    onRightClick: tool ? () => plan.dispatch({ type: "tool", tool: "pointer" }) : undefined,
    cursor: ghost ? "none" : undefined,
  };
}
