// Shapes (docs/planner/screen.md, Select; docs/planner/behaviour.md, Selecting): with Rectangle,
// Circle or Freehand in hand, in a mode that selects things (Items), a drag of a mouse or a pen
// that doesn't start on the selection draws the tool's shape on the ground, its edge dashed in
// blue, in the Plan and in 3D, and never moves the view. Let go, the action pipeline selects every
// thing that shows whose footprint the shape touches (none on a hidden layer): Set replaces the
// selection, Add joins it, Subtract cuts from it; `Shift` held at the press adds and `Alt`
// subtracts, for that drag. Esc, or a right press, during the drag cancels it: the selection stays
// as it was. A drag that starts on the selection moves it instead (use-moving.ts).

import {
  activeTool,
  reachSelectDrag,
  runAction,
  selectOutline,
  selectShapeOf,
  startSelectDrag,
  type MapShape,
  type PipelineDeps,
  type SelectDrag,
  type SelectShapeKind,
} from "@glade/planner";
import type { ClickKeys, GroundShape, ThingDrag, Viewport } from "@glade/viewport";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { ActionLog } from "../action-log";
import type { EditorBridge } from "../../platform/editor-bridge";
import type { GamePlanner } from "../games";
import type { Plan } from "./use-planner";
import type { Selecting } from "./use-selecting";

type Point = { x: number; y: number };

/** What the map needs for a select tool's shapes. */
export interface Shaping {
  /** The shape under way, on the ground; null for none. */
  shape: GroundShape | null;
  /** A drag of a mouse or a pen draws a shape; undefined while no shape tool is in hand. */
  onThingDrag?: (from: Point, pointerType: string, keys: ClickKeys) => ThingDrag | null;
  /** Whether a shape is under way: the selection bar hides meanwhile. */
  busy: boolean;
  /** The cursor over the map while a shape tool is in hand. */
  cursor?: string;
}

export interface ShapingDeps {
  planner: GamePlanner;
  plan: Plan;
  editor: EditorBridge;
  actions: ActionLog;
  viewport: RefObject<Viewport | null>;
  selecting: Selecting;
}

/** The cursor with a shape tool in hand, and while it draws. */
const SHAPE_CURSOR = "crosshair";

/** How far, in CSS px, the pointer moves before Freehand takes another point. */
const FREEHAND_STEP_PX = 3;

/** A shape under way: its id, and the shape so far (null until the pointer is on the ground). */
interface Live {
  id: number;
  drag: SelectDrag | null;
  /** Where Freehand last took a point, in CSS px. */
  lastAt: Point | null;
}

/** The pipeline's steps for a shape let go: the selection after it. */
function shapeDeps(deps: ShapingDeps, done: () => void): PipelineDeps {
  const { actions, editor, planner, viewport, selecting } = deps;
  return {
    newAction: actions.newAction,
    log: actions.logger,
    now: () => performance.now(),
    pointAt: (at) => viewport.current?.pointAt(at) ?? null,
    hand: () => {
      const { state } = deps.plan;
      return { tool: activeTool(state), place: null, selects: true, selectMode: state.selectMode };
    },
    context: () => {
      const now = editor.doc();
      const { mode } = deps.plan.state;
      return now ? { game: planner.map, doc: now, mode, selected: selecting.selected } : null;
    },
    // A selection never reaches Check: it is not an undo step.
    transact: (ops, label, mode) => editor.transact(ops, { label, mode }),
    present: (outcome) => {
      done();
      if (outcome.result === "selected") selecting.select(outcome.selection);
    },
  };
}

/** What the shape's handlers share, made once: the hook's newest deps, and the shape under way. */
interface Shaper {
  latest(): { deps: ShapingDeps; kind: SelectShapeKind | null; layers?: readonly string[] };
  live: { current: Live | null };
  set(next: Live | null): void;
  nextId(): number;
}

/** The map point under a point of the map's box, in the view on show. */
const groundAt = (sh: Shaper, at: Point) => sh.latest().deps.viewport.current?.pointAt(at) ?? null;

/**
 * The shape with the pointer at `at`: Freehand takes a point once the pointer has moved a few px.
 * Off the ground (3D's sky) it waits; a shape that never had ground starts where it finds some.
 */
function reachShape(sh: Shaper, s: Live, kind: SelectShapeKind, at: Point): Live {
  const p = groundAt(sh, at);
  if (!p) return s;
  if (!s.drag) return { ...s, drag: startSelectDrag(kind, p), lastAt: at };
  const near = s.lastAt && Math.hypot(at.x - s.lastAt.x, at.y - s.lastAt.y) < FREEHAND_STEP_PX;
  if (kind === "freehand" && near) return s;
  const next = reachSelectDrag(s.drag, p);
  return next === s.drag ? s : { ...s, drag: next, lastAt: at };
}

/**
 * Let go: the things the shape touches, through the pipeline. The shape shows until the selection
 * has followed. A shape that never reached the ground selects nothing.
 */
function dropShape(sh: Shaper, last: Live, press: Omit<MapShape, "touched" | "view">): void {
  const { deps, layers } = sh.latest();
  const vp = deps.viewport.current;
  if (!last.drag || !vp || !layers?.length) {
    sh.set(null);
    return;
  }
  const frozen = -last.id;
  sh.set({ ...last, id: frozen });
  const touched = vp.thingsIn({ outline: selectOutline(last.drag) }, layers);
  const done = () => {
    if (sh.live.current?.id === frozen) sh.set(null);
  };
  void runAction({ ...press, touched, view: vp.state().view }, shapeDeps(deps, done));
}

/** A drag of a mouse or a pen with a shape tool in hand: it draws the shape, never moving the view. */
function startShape(
  sh: Shaper,
  from: Point,
  pointerType: string,
  keys: ClickKeys,
): ThingDrag | null {
  const kind = sh.latest().kind;
  if (!kind || pointerType === "touch") return null;
  const id = sh.nextId();
  const start = groundAt(sh, from);
  sh.set({ id, drag: start && startSelectDrag(kind, start), lastAt: start && from });
  const mine = () => (sh.live.current?.id === id ? sh.live.current : null);
  return {
    cursor: SHAPE_CURSOR,
    move(at) {
      const s = mine();
      const next = s && reachShape(sh, s, kind, at);
      if (s && next && next !== s) sh.set(next);
    },
    drop(at) {
      const s = mine();
      if (s) dropShape(sh, reachShape(sh, s, kind, at), { shape: kind, keys, pointerType });
    },
    cancel() {
      if (mine()) sh.set(null);
    },
  };
}

export function useShaping(deps: ShapingDeps): Shaping {
  const { planner, plan } = deps;
  const mode = planner.modes.find((m) => m.id === plan.state.mode);
  const layers = mode?.selects;
  const kind = layers?.length ? selectShapeOf(activeTool(plan.state)) : null;
  const [drag, setDrag] = useState<SelectDrag | null>(null);
  const latest = useRef({ deps, kind, layers });
  useEffect(() => {
    latest.current = { deps, kind, layers };
  });
  const [sh] = useState<Shaper>(() => {
    const live = { current: null as Live | null };
    let id = 1;
    return {
      latest: () => latest.current,
      live,
      set(next) {
        live.current = next;
        setDrag(next?.drag ?? null);
      },
      nextId: () => id++,
    };
  });
  // Another tool or mode: a shape under way stops, and selects nothing.
  useEffect(() => {
    if (sh.live.current) sh.set(null);
  }, [sh, kind, plan.state.mode]);
  const onThingDrag = useCallback(
    (from: Point, pointerType: string, keys: ClickKeys) => startShape(sh, from, pointerType, keys),
    [sh],
  );
  const shape = useMemo(
    (): GroundShape | null => (drag ? { outline: selectOutline(drag) } : null),
    [drag],
  );
  return {
    shape,
    onThingDrag: kind ? onThingDrag : undefined,
    busy: !!drag,
    cursor: kind ? SHAPE_CURSOR : undefined,
  };
}
