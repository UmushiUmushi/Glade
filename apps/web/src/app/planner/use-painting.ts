// Painting (docs/planner/behaviour.md, Paint tools): with Brush or Eraser in hand, in a mode whose
// paint tools they are (Paths), the cells a press would change are outlined under the pointer, in
// the Plan and in 3D: a square of the size in hand, which `[` and `]` change. A drag paints: the
// stroke shows while it lasts, its cells filled (Brush: in the picked path type's colour), and
// letting go runs the action pipeline (packages/planner, pipeline): Brush paints the palette's
// picked type, the Eraser erases paths of any type, as one undo step that Undo names ("paint
// paths"). A click paints one spot. A paint drag never moves the view. Cells the rules refuse stay
// as they were, and the problems chip says why. Esc, or a right press, during a stroke changes
// nothing. While the Layers row that shows what they paint is hidden, they paint nothing, and a
// note says so ("Paths are hidden").
//
// In a mode where they move one layer (Cliffs: ModeDef.paint.raises, and the game's LevelPaint),
// the same hands raise (Brush) or lower (Eraser) the blocks at the level where the press began: the
// outline shows only the blocks at the level under the pointer, a label by the pointer names the
// change ("Level 2 → 3"), the stroke marks only its blocks at its level, and letting go is the
// game's one op, one undo step ("raise land", "lower land").

import type { Doc, Violation } from "@glade/core";
import {
  activeTool,
  brushCells,
  cellUnder,
  levelCells,
  levelChange,
  levelDir,
  extendStroke,
  hiddenLayerNote,
  isVisible,
  paintSize,
  paintTool,
  pickedSwatch,
  PAINT_TOOLS,
  runAction,
  type LevelPaint,
  type PaintCell,
  type PipelineDeps,
  type PaintTool,
  type PaintToolId,
  type RuleText,
} from "@glade/planner";
import type { CellMarks, ThingDrag, Viewport } from "@glade/viewport";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { EditorBridge } from "../../platform/editor-bridge";
import type { ActionLog } from "../action-log";
import type { GamePlanner } from "../games";
import type { Plan } from "./use-planner";

type Point = { x: number; y: number };

/** What the map needs for painting. */
export interface Painting {
  /** The cells a press would change, or the stroke under way; null for none. */
  cells: CellMarks | null;
  /** Hears the map point under the pointer, for the outline, and where the pointer is. */
  onMapPoint: (p: Point | null, at?: Point | null) => void;
  /**
   * Where a tool moves one layer: the change a press there makes, by the pointer ("Level 2 → 3"),
   * in CSS px from the map's top left; null for none.
   */
  label: { text: string; at: Point } | null;
  /** A click paints one spot; undefined while no paint tool is in hand. */
  onClick?: (at: Point, pointerType: string) => void;
  /** A drag of a mouse or a pen paints a stroke; undefined while no paint tool is in hand. */
  onThingDrag?: (from: Point, pointerType: string) => ThingDrag | null;
  /** The cursor over the map while a paint tool is in hand. */
  cursor?: string;
}

export interface PaintingDeps {
  planner: GamePlanner;
  plan: Plan;
  /** The page's copy of the map: the levels a one-layer tool reads. */
  doc: Doc | null;
  editor: EditorBridge;
  actions: ActionLog;
  viewport: RefObject<Viewport | null>;
  /** Hears the rules that left cells of a stroke out, for the problems chip. */
  onRefused?: (violations: readonly Violation[]) => void;
  /** Adds a message no rule sent: "Paths are hidden". */
  onNote?: (id: string, text: RuleText) => void;
}

/** The cursor over the map with a paint tool in hand, and while it paints. */
const PAINT_CURSOR = "crosshair";

/** A stroke's fill for the Eraser: the ground shows through, paler. */
const ERASE_FILL = "#ffffff";

/** The mode's one-layer painting, when its Brush raises and its Eraser lowers. */
const levelsOf = (planner: GamePlanner, mode: string, raises: boolean): LevelPaint | null =>
  (raises && planner.levels?.[mode]) || null;

/** What the paint tool in hand needs to know, worked out when it is taken. */
interface InHand {
  tool: PaintTool;
  /** The stroke's fill: the picked path type's colour for Brush. */
  fill: string;
  /** The Layers row that shows what it paints, while that row is hidden; else null. */
  hidden: { id: string; label: string } | null;
}

/** The paint tool in hand in this mode, or null (another tool, a mode without it, no paths). */
function useInHand(planner: GamePlanner, plan: Plan): InHand | null {
  const { state } = plan;
  const now = activeTool(state);
  const mode = planner.modes.find((m) => m.id === state.mode);
  const paints = PAINT_TOOLS.includes(now) && !!mode?.paint?.tools.includes(now as PaintToolId);
  const swatch = pickedSwatch(planner.palette?.swatches ?? [], state.palettes[state.mode]);
  const size = paintSize(state, state.mode);
  const row = mode?.paint?.layer ? planner.layers.find((r) => r.id === mode.paint?.layer) : null;
  const hidden = row && !isVisible(state, row.id) ? row : null;
  const type = swatch?.id ?? null;
  const color = swatch?.picture.color;
  const levels = levelsOf(planner, state.mode, !!mode?.paint?.raises);
  const what = mode?.paint?.what ?? "";
  return useMemo(() => {
    if (!paints) return null;
    const layer = levels ? { paint: levels, what } : null;
    const tool = paintTool(planner.map, now as PaintToolId, size, type, layer);
    if (!tool) return null;
    const fill = tool.tool === "brush" && !levels ? (color ?? ERASE_FILL) : ERASE_FILL;
    return { tool, fill, hidden: hidden ? { id: hidden.id, label: hidden.label } : null };
  }, [paints, planner.map, now, size, type, color, hidden, levels, what]);
}

/**
 * A stroke under way: its id, the cells it covered so far, the map point it reached last, and,
 * where it moves one layer, the level of the block where it began (null: none starts there).
 */
interface Stroke {
  id: number;
  cells: readonly PaintCell[];
  last: Point | null;
  level?: number | null;
}

/**
 * Where the tool moves one layer: the level of the block under a map point, on the page's copy;
 * null where no stroke starts. Undefined for a tool that paints paths.
 */
function levelUnder(tool: PaintTool, doc: Doc | null, p: Point | null): number | null | undefined {
  const levels = tool.levels?.paint;
  if (!levels) return undefined;
  const cell = p && cellUnder(tool, p);
  return cell && doc ? levels.levelAt(doc, cell) : null;
}

/**
 * The cells to mark: all of them for paths; where the tool moves one layer, those at `level`
 * (none for no level).
 */
function shownCells(
  tool: PaintTool,
  doc: Doc | null,
  cells: readonly PaintCell[],
  level: number | null | undefined,
): readonly PaintCell[] {
  const levels = tool.levels?.paint;
  if (!levels) return cells;
  return level == null || !doc ? [] : levelCells(levels, doc, cells, level);
}

/**
 * What the paint handlers share: the newest of the hook's deps and the tool in hand, the stroke
 * under way (the pointer's events come faster than renders), and how to change it.
 */
interface Painter {
  deps(): PaintingDeps;
  hand(): InHand | null;
  live: { current: Stroke | null };
  setStroke(next: Stroke | null): void;
  /** The stroke shows as it is, and the handlers no longer change it (let go, being painted). */
  freeze(last: Stroke): number;
  nextId(): number;
}

/** The map point under a point of the map's box, in the view on show. */
const pointAt = (p: Painter, at: Point) => p.deps().viewport.current?.pointAt(at) ?? null;

/** With what it paints hidden: a note says so ("Paths are hidden"), and nothing is painted. */
function hiddenNow(p: Painter): boolean {
  const now = p.hand();
  if (!now?.hidden) return false;
  const { id, text } = hiddenLayerNote(now.hidden);
  p.deps().onNote?.(id, text);
  return true;
}

/** The pipeline's steps for a stroke: the paint tool in hand paints or erases its cells. */
function strokeDeps(p: Painter, done?: () => void): PipelineDeps {
  const { actions, editor, planner, viewport } = p.deps();
  return {
    newAction: actions.newAction,
    log: actions.logger,
    now: () => performance.now(),
    pointAt: (at) => viewport.current?.pointAt(at) ?? null,
    hand: () => {
      const state = p.deps().plan.state;
      return { tool: activeTool(state), place: null, paint: p.hand()?.tool ?? null };
    },
    context: () => {
      const now = editor.doc();
      const { mode } = p.deps().plan.state;
      const levels = p.hand()?.tool.levels?.paint ?? null;
      return now ? { game: planner.map, doc: now, mode, levels } : null;
    },
    // One undo step, which goes back to the mode it was made in.
    transact: (ops, label, mode) => editor.transact(ops, { label, mode }),
    // The chip says which rules kept cells as they were.
    present: (outcome) => {
      done?.();
      const refused = p.deps().onRefused;
      if (outcome.result === "rejected") refused?.(outcome.answer.added);
      else if (outcome.result === "committed" || outcome.result === "unchanged") {
        if (outcome.answer.leftOut.length) refused?.(outcome.answer.leftOut);
      }
    },
  };
}

/** Paints a stroke's cells through the pipeline: one undo step. */
function paintCells(
  p: Painter,
  stroke: { cells: readonly PaintCell[]; level?: number | null },
  pointerType: string,
  done?: () => void,
): void {
  const view = p.deps().viewport.current?.state().view ?? "2d";
  const { cells, level } = stroke;
  void runAction({ stroke: cells, level, pointerType, view }, strokeDeps(p, done));
}

/** A click paints one spot: the square under the pointer. */
function clickPaint(p: Painter, at: Point, pointerType: string): void {
  const now = p.hand();
  if (!now || hiddenNow(p)) return;
  const point = pointAt(p, at);
  if (!point) return;
  const level = levelUnder(now.tool, p.deps().doc, point);
  paintCells(p, { cells: brushCells(now.tool, point), level }, pointerType);
}

/**
 * A stroke carried on to a point of the map's box: the squares on the way added. Off the ground
 * (3D's sky) it waits; back on it, it carries on from there.
 */
function reach(p: Painter, s: Stroke, tool: PaintTool, at: Point): Stroke {
  const point = pointAt(p, at);
  if (!point) return s.last ? { ...s, last: null } : s;
  const cells = s.last
    ? extendStroke(tool, s.cells, s.last, point)
    : extendStroke(tool, s.cells, point, point);
  return { ...s, cells, last: point };
}

/**
 * A drag of a mouse or a pen with a paint tool in hand: what hears it. It paints a stroke, which
 * shows while it lasts; let go, it is painted; Esc or a right press changes nothing. It never
 * moves the view: with what it paints hidden, it does nothing at all.
 */
function startStroke(p: Painter, from: Point, pointerType: string): ThingDrag | null {
  const now = p.hand();
  if (!now) return null;
  if (hiddenNow(p)) return { move() {}, drop() {}, cancel() {}, cursor: "not-allowed" };
  const id = p.nextId();
  const start = pointAt(p, from);
  const level = levelUnder(now.tool, p.deps().doc, start);
  p.setStroke({ id, cells: start ? brushCells(now.tool, start) : [], last: start, level });
  const mine = () => (p.live.current?.id === id ? p.live.current : null);
  return {
    cursor: PAINT_CURSOR,
    move(at) {
      const s = mine();
      const next = s && reach(p, s, now.tool, at);
      if (!s || !next || next === s) return;
      // Only new cells are news for the screen; the point reached is the stroke's own.
      if (next.cells.length !== s.cells.length) p.setStroke(next);
      else p.live.current = next;
    },
    drop(at) {
      const s = mine();
      if (!s) return;
      const last = reach(p, s, now.tool, at);
      // The stroke shows until the copy of the map has followed, so nothing flickers.
      const frozen = p.freeze(last);
      paintCells(p, last, pointerType, () => {
        if (p.live.current?.id === frozen) p.setStroke(null);
      });
    },
    cancel() {
      if (mine()) p.setStroke(null);
    },
  };
}

/** The handlers' shared state, made once: it reads the hook's newest deps when an event comes. */
function usePainter(
  deps: PaintingDeps,
  hand: InHand | null,
  setStrokeState: (s: Stroke | null) => void,
): Painter {
  const latest = useRef({ deps, hand });
  useEffect(() => {
    latest.current = { deps, hand };
  });
  const [painter] = useState<Painter>(() => {
    const live = { current: null as Stroke | null };
    let id = 1;
    const setStroke = (next: Stroke | null) => {
      live.current = next;
      setStrokeState(next);
    };
    return {
      deps: () => latest.current.deps,
      hand: () => latest.current.hand,
      live,
      setStroke,
      freeze(last) {
        const frozen = -id++;
        setStroke({ ...last, id: frozen });
        return frozen;
      },
      nextId: () => id++,
    };
  });
  return painter;
}

export function usePainting(deps: PaintingDeps): Painting {
  const hand = useInHand(deps.planner, deps.plan);
  const [point, setPoint] = useState<Point | null>(null);
  const [pointer, setPointer] = useState<Point | null>(null);
  const { doc } = deps;
  const [stroke, setStroke] = useState<Stroke | null>(null);
  const p = usePainter(deps, hand, setStroke);
  // Another tool, size, type or mode, or the row hidden: a stroke under way stops, unpainted.
  useEffect(() => {
    if (p.live.current) p.setStroke(null);
  }, [p, hand]);
  const onClick = useCallback(
    (at: Point, pointerType: string) => clickPaint(p, at, pointerType),
    [p],
  );
  const onThingDrag = useCallback(
    (from: Point, pointerType: string) => startStroke(p, from, pointerType),
    [p],
  );
  // Where the tool moves one layer: the level of the stroke, or of the block under the pointer.
  const level = hand && (stroke ? stroke.level : levelUnder(hand.tool, doc, point));
  const cells = useMemo((): CellMarks | null => {
    if (!hand || hand.hidden) return null;
    const { grid } = hand.tool;
    if (stroke) {
      return { grid, cells: shownCells(hand.tool, doc, stroke.cells, level), fill: hand.fill };
    }
    if (!point) return null;
    return { grid, cells: shownCells(hand.tool, doc, brushCells(hand.tool, point), level) };
  }, [hand, stroke, point, doc, level]);
  const label = useMemo(() => {
    if (!hand?.tool.levels || level == null || !pointer || (!point && !stroke)) return null;
    return { text: levelChange(level, levelDir(hand.tool.tool)), at: pointer };
  }, [hand, level, pointer, point, stroke]);
  const onMapPoint = useCallback((p: Point | null, at?: Point | null) => {
    setPoint(p);
    setPointer(at ?? null);
  }, []);
  return {
    cells,
    label,
    onMapPoint,
    onClick: hand ? onClick : undefined,
    onThingDrag: hand ? onThingDrag : undefined,
    cursor: hand ? PAINT_CURSOR : undefined,
  };
}
