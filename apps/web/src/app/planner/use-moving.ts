// Moving (docs/planner/behaviour.md, Moving things; The Pointer, One rule for a drag): with the
// Pointer in a mode that selects things (Items), a drag of a mouse or a pen that starts on what is
// selected moves the selection; one that starts on another thing selects it first (`Shift`, or Add,
// adds it to the selection) and moves it; any other drag slides the map. A see-through copy of
// what moves follows the pointer, in the Plan and in 3D, staying under it where it grabbed,
// snapped to the things' grid (half tiles for items, whole tiles once a tree comes along). The
// editor worker checks each spot the copy reaches (a preview: newest wins), and where the rules
// refuse it the copy is red. Let go on a free spot, the action pipeline moves them: one undo step,
// which Undo names ("move 1 item"). Let go on a red spot, nothing moves: the problems chip says
// why, and the red copy waits where it was let go; a drag that starts on it takes it on, sliding
// the map leaves it there, and the next click, Esc, a right click, a drag of other things, another
// tool or mode, or a change to the map puts it back. Esc or
// a right press during the drag puts everything back, the selection too. Let go where it started,
// the drag is a click; let go off the ground or the grid, it is cancelled. The cursor is four
// arrows over a thing a drag would move. With Rectangle, Circle or Freehand in hand, only a drag
// that starts on the selection moves it, and only with Set on and neither Shift nor Alt held; any
// other draws the tool's shape (use-shaping.ts).

import type { Doc, ThingRef, Violation } from "@glade/core";
import {
  activeTool,
  movedThings,
  moveFits,
  moveStep,
  moveTool,
  onSelection,
  planOps,
  runAction,
  selectHow,
  selectShapeOf,
  stillStep,
  type MoveStep,
  type MoveTool,
  type PipelineDeps,
} from "@glade/planner";
import {
  footprintBox,
  type ClickKeys,
  type Ghost,
  type ThingDrag,
  type Viewport,
} from "@glade/viewport";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { EditorBridge } from "../../platform/editor-bridge";
import type { ActionLog } from "../action-log";
import type { GamePlanner } from "../games";
import type { Plan } from "./use-planner";
import type { Selecting } from "./use-selecting";

type Point = { x: number; y: number };

/** What the map needs for moving. */
export interface Moving {
  /** The see-through copy of what moves, or null when nothing is carried. */
  ghost: Ghost | null;
  /** A drag of a mouse or a pen on the map: what hears it when it moves things, else null. */
  onThingDrag?: (from: Point, pointerType: string, keys: ClickKeys) => ThingDrag | null;
  /** While a red copy waits where it was let go: a click puts it back, and does nothing more. */
  onClick?: (at: Point, pointerType: string, keys: ClickKeys) => void;
  /** While a red copy waits: a right click puts it back too. */
  onRightClick?: (at: Point) => void;
  /** Whether things are dragged, or a red copy waits: the selection bar hides meanwhile. */
  busy: boolean;
  /** Four arrows over a thing a drag would move. */
  cursor?: string;
}

export interface MovingDeps {
  planner: GamePlanner;
  plan: Plan;
  doc: Doc | null;
  editor: EditorBridge;
  actions: ActionLog;
  viewport: RefObject<Viewport | null>;
  selecting: Selecting;
  /** Hears the rules that refused a move, for the problems chip. */
  onRefused?: (violations: readonly Violation[]) => void;
}

/**
 * A drag that carries things, from its start to its end: what it moves (the Move tool), the map
 * point it grabbed, the steps made so far, and the selection before it (put back if it is
 * cancelled). Dragging, the copy follows the pointer; dropping, it waits for the pipeline; a
 * proposal is a red copy waiting where it was let go.
 */
interface Carry {
  id: number;
  tool: MoveTool;
  grabbed: Point;
  step: MoveStep;
  /** Where the press went down on the map's box, and how: let go where it started, it is a click. */
  press: { at: Point; pointerType: string; keys: ClickKeys };
  before: readonly ThingRef[];
  phase: "dragging" | "dropping" | "proposal";
}

/** The things a Move tool moves, by ref. */
const refsOf = (tool: MoveTool): ThingRef[] =>
  tool.things.map((t) => ({ layer: t.layer, id: t.thing.id }));

/**
 * Whether the things can stand where a step puts them: off their grid they can't; on it, the
 * worker's preview of the moves says. Where they started they can. While a new spot waits for its
 * answer, the last answer stands.
 */
function useMoveCheck(deps: MovingDeps, carry: Carry | null) {
  const { editor, planner, plan } = deps;
  const [refused, setRefused] = useState(false);
  const tool = carry?.tool;
  const dx = carry?.step.dx ?? 0;
  const dy = carry?.step.dy ?? 0;
  const still = stillStep({ dx, dy });
  const fits = !!tool && moveFits(tool, { dx, dy });
  const mode = plan.state.mode;
  useEffect(() => {
    const doc = editor.doc();
    if (!tool || !fits || still || !doc) return;
    let current = true;
    const intent = { kind: "Move" as const, things: refsOf(tool), dx, dy, grid: tool.grid };
    const planned = planOps(intent, { game: planner.map, doc, mode });
    if (!planned.ok) return;
    void editor.preview(planned.value.ops).then((answer) => {
      if (!current) return;
      if (!answer.ok) setRefused(true);
      else if (answer.value.status !== "superseded")
        setRefused(answer.value.status !== "committed");
    });
    return () => {
      current = false;
    };
  }, [editor, planner.map, mode, tool, dx, dy, fits, still]);
  const bad = !!tool && (!fits || (!still && refused));
  return { bad, setRefused };
}

/** Whether a map point is on one of the copy's things (a press there drags it on). */
function onCopy(planner: GamePlanner, doc: Doc, carry: Carry, p: Point): boolean {
  return movedThings(carry.tool, carry.step).some(({ layer, thing }) => {
    const box = footprintBox(planner.map, doc, layer, thing);
    return !!box && p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
  });
}

/**
 * What a press on the map would drag: the selection, when it lands on it; another thing, alone or
 * added (`Shift`, Add), when it lands on one; nothing (the map slides) on empty ground, with Alt or
 * Subtract, or where none of it can move. With a select tool in hand, only the selection, and only
 * with neither Shift nor Alt held and Set on.
 */
function grabbed(
  deps: MovingDeps,
  doc: Doc,
  press: { hit: ThingRef | null; keys: ClickKeys },
): { tool: MoveTool; things: readonly ThingRef[] } | null {
  const { planner, plan, selecting } = deps;
  const { hit, keys } = press;
  if (!hit) return null;
  const selected = selecting.selected;
  const how = selectHow(plan.state.selectMode, keys);
  // A select tool draws its shape (use-shaping.ts) off the selection, and with Shift or Alt held,
  // or Add or Subtract on, anywhere.
  const shapes = !!selectShapeOf(activeTool(plan.state));
  if (shapes && how !== "set") return null;
  if (onSelection(planner.map, doc, selected, hit)) {
    const tool = moveTool(planner.map, doc, selected);
    return tool && { tool, things: selected };
  }
  if (shapes) return null;
  if (how === "subtract") return null;
  const things = how === "add" ? [...selected, { layer: hit.layer, id: hit.id }] : [hit];
  const tool = moveTool(planner.map, doc, things);
  return tool && { tool, things };
}

/** Esc, while `on`: taken before anything else hears it (the planner's would clear the selection). */
function useEscPutsBack(on: boolean, putBack: () => void) {
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      putBack();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [on, putBack]);
}

/**
 * What a drag's handlers share: the newest of the hook's deps, the drag under way (the pointer's
 * events come faster than renders), and how to change it.
 */
interface Mover {
  deps(): MovingDeps;
  live: { current: Carry | null };
  setCarry(next: Carry | null): void;
  setRefused(refused: boolean): void;
  nextId(): number;
  /** The red copy goes: the things stay where they are. */
  putBack(): void;
}

/** The drag ends with nothing moved: the selection is as it was before it, too. */
function cancelCarry(m: Mover): void {
  const c = m.live.current;
  if (!c) return;
  m.setCarry(null);
  m.deps().selecting.select(c.before);
}

/** The pipeline's steps for a drag let go: the Pointer carries the drag's things. */
function dropDeps(m: Mover, c: Carry, step: MoveStep): PipelineDeps {
  const { actions, viewport, editor, planner } = m.deps();
  return {
    newAction: actions.newAction,
    log: actions.logger,
    now: () => performance.now(),
    pointAt: (p) => viewport.current?.pointAt(p) ?? null,
    hand: () => {
      const now = m.deps().plan.state;
      return { tool: activeTool(now), place: null, selects: true, move: c.tool };
    },
    context: () => {
      const now = editor.doc();
      const { mode } = m.deps().plan.state;
      return now ? { game: planner.map, doc: now, mode, selected: refsOf(c.tool) } : null;
    },
    // One undo step, which goes back to the mode it was made in.
    transact: (ops, label, mode) => editor.transact(ops, { label, mode }),
    present: (outcome) => {
      if (m.live.current?.id !== c.id) return;
      if (outcome.result !== "rejected") {
        m.setCarry(null);
        return;
      }
      // Refused: the copy waits, red, where it was let go; the chip says why.
      m.setRefused(true);
      m.setCarry({ ...c, step, phase: "proposal" });
      m.deps().onRefused?.(outcome.answer.added);
    },
  };
}

/**
 * Let go: through the pipeline. Where it started it is a click (the press's); off the ground or
 * the grid, it is cancelled.
 */
function dropCarry(m: Mover, c: Carry, at: Point): void {
  const { viewport, selecting } = m.deps();
  const point = viewport.current?.pointAt(at) ?? null;
  const step = point ? moveStep(c.tool, c.grabbed, point) : null;
  if (!step || !moveFits(c.tool, step)) {
    cancelCarry(m);
    return;
  }
  if (stillStep(step)) {
    m.setCarry(null);
    selecting.onClick?.(c.press.at, c.press.pointerType, c.press.keys);
    return;
  }
  m.setCarry({ ...c, step, phase: "dropping" });
  const view = viewport.current?.state().view ?? "2d";
  const drop = { drop: at, grabbed: c.grabbed, pointerType: c.press.pointerType, view };
  void runAction(drop, dropDeps(m, c, step));
}

/** What hears a drag of these things: the copy follows the pointer's steps (off the ground, stays). */
function handleOf(m: Mover, c: Carry): ThingDrag {
  const now = () => {
    const live = m.live.current;
    return live?.id === c.id && live.phase === "dragging" ? live : null;
  };
  return {
    move(at) {
      const live = now();
      const p = live && m.deps().viewport.current?.pointAt(at);
      if (!live || !p) return;
      const step = moveStep(live.tool, live.grabbed, p);
      if (step.dx !== live.step.dx || step.dy !== live.step.dy) m.setCarry({ ...live, step });
    },
    drop(at) {
      const live = now();
      if (live) dropCarry(m, live, at);
    },
    cancel() {
      if (m.live.current?.id === c.id) cancelCarry(m);
    },
  };
}

/** A drag that starts on the red copy takes it on: the pointer grabs it where the press is. */
function resume(m: Mover, waiting: Carry, point: Point, press: Carry["press"]): ThingDrag {
  const cell = waiting.tool.cell;
  const back = { x: waiting.step.dx * cell[0], y: waiting.step.dy * cell[1] };
  const grabbedAt = { x: point.x - back.x, y: point.y - back.y };
  const c: Carry = { ...waiting, id: m.nextId(), grabbed: grabbedAt, press, phase: "dragging" };
  m.setCarry(c);
  return handleOf(m, c);
}

/**
 * A drag of a mouse or a pen on the map, with the Pointer picking things: what hears it when it
 * moves things (the red copy waiting, the selection, or a thing it selects first), else null (it
 * slides the map, and a red copy waiting stays: moving the view leaves it there). A red copy
 * waiting goes back first when the drag takes other things.
 */
function startCarry(m: Mover, from: Point, pointerType: string, keys: ClickKeys): ThingDrag | null {
  const deps = m.deps();
  const { planner, editor, selecting } = deps;
  const vp = deps.viewport.current;
  const map = editor.doc();
  if (!selecting.picking || pointerType === "touch" || !vp || !map) return null;
  const point = vp.pointAt(from);
  const press = { at: from, pointerType, keys };
  const waiting = m.live.current?.phase === "proposal" ? m.live.current : null;
  if (waiting && point && onCopy(planner, map, waiting, point))
    return resume(m, waiting, point, press);
  if (!point) return null;
  const grab = grabbed(deps, map, { hit: vp.thingAt(from, pointerType), keys });
  if (!grab) return null;
  if (waiting) m.putBack();
  const before = selecting.selected;
  if (grab.things !== before) selecting.select(grab.things);
  // A new drag: the last one's answer says nothing of its spots.
  m.setRefused(false);
  const c: Carry = {
    id: m.nextId(),
    tool: grab.tool,
    grabbed: point,
    step: { dx: 0, dy: 0 },
    press,
    before,
    phase: "dragging",
  };
  m.setCarry(c);
  return handleOf(m, c);
}

/** The drag's shared state, made once: it reads the hook's newest deps when an event comes. */
function useMover(
  deps: MovingDeps,
  setCarryState: (c: Carry | null) => void,
  setRefused: (refused: boolean) => void,
): Mover {
  const latest = useRef(deps);
  useEffect(() => {
    latest.current = deps;
  });
  const [mover] = useState<Mover>(() => {
    const live = { current: null as Carry | null };
    let id = 1;
    const setCarry = (next: Carry | null) => {
      live.current = next;
      setCarryState(next);
    };
    return {
      deps: () => latest.current,
      live,
      setCarry,
      setRefused,
      nextId: () => id++,
      putBack: () => setCarry(null),
    };
  });
  return mover;
}

/** A change of tool or mode, or of the map (Undo, a turn), ends a drag or puts a red copy back. */
function useEndsOnChange(m: Mover, deps: MovingDeps) {
  const tool = activeTool(deps.plan.state);
  const { mode } = deps.plan.state;
  const { doc } = deps;
  useEffect(() => {
    const c = m.live.current;
    if (!c || c.phase === "dropping") return;
    if (c.phase === "proposal") m.putBack();
    else cancelCarry(m);
  }, [m, tool, mode, doc]);
}

export function useMoving(deps: MovingDeps): Moving {
  const [carry, setCarry] = useState<Carry | null>(null);
  const { bad, setRefused } = useMoveCheck(deps, carry);
  const m = useMover(deps, setCarry, setRefused);
  useEndsOnChange(m, deps);
  const proposal = carry?.phase === "proposal";
  useEscPutsBack(proposal, m.putBack);
  const ghost = useMemo(
    () => (carry ? { things: movedThings(carry.tool, carry.step), bad } : null),
    [carry, bad],
  );
  const cursor = useMoveCursor(deps);
  const onThingDrag = useCallback(
    (from: Point, pointerType: string, keys: ClickKeys) => startCarry(m, from, pointerType, keys),
    [m],
  );
  return {
    ghost,
    onThingDrag: deps.selecting.picking ? onThingDrag : undefined,
    onClick: proposal ? m.putBack : undefined,
    onRightClick: proposal ? m.putBack : undefined,
    busy: !!carry,
    cursor: carry ? undefined : cursor,
  };
}

/**
 * Four arrows over a thing a drag would move: the selection, or with the Pointer and a mouse any
 * item. With a select tool and Add or Subtract on, a drag draws: no arrows.
 */
function useMoveCursor(deps: MovingDeps): string | undefined {
  const { planner, doc, selecting } = deps;
  const { hovered, selected, picking } = selecting;
  const { state } = deps.plan;
  const shapes = !!selectShapeOf(activeTool(state));
  const draws = shapes && state.selectMode !== "set";
  return useMemo(() => {
    if (!picking || !hovered || !doc || draws) return undefined;
    const on = onSelection(planner.map, doc, selected, hovered);
    if (!on && shapes) return undefined;
    const things = on ? selected : [hovered];
    return moveTool(planner.map, doc, things) ? "move" : undefined;
  }, [planner.map, doc, selected, hovered, picking, shapes, draws]);
}
