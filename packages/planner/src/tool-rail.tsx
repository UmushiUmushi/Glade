// The tool rail (docs/planner/screen.md, Tool rail): an upright card at the window's left edge,
// under the top bar, with a round button for each tool: the Pointer and Select, then in a mode that
// paints (Paths) a thin line and the mode's paint tools, Brush and Eraser. There is no Camera
// button on the desktop (Q-64): a drag on empty ground slides the map, `H` takes the Camera and
// Space holds it. The tool in hand is filled with the selected colour; with the Camera or a card in
// hand, no button is. Select takes the select shape used last; the shapes are in the options bar. A
// second click on the paint tool in hand puts it down: the Pointer is in hand. The buttons are one
// toolbar: Tab reaches one, the arrow keys move between them.

import type { ModeDef } from "./mode-buttons";
import { ToolGroup, type ToolDef } from "./tools";
import {
  activeTool,
  PAINT_TOOLS,
  SELECT_TOOLS,
  type PaintToolId,
  type PlannerAction,
  type PlannerState,
  type ToolId,
} from "./state";

/** The rail's buttons every mode has, top to bottom. */
export const RAIL_TOOLS: ToolDef[] = [
  {
    id: "pointer",
    label: "Pointer",
    icon: "pointer",
    shortcut: "V",
    tip: "Pointer: click to select, drag to move",
  },
  {
    id: "select",
    label: "Select",
    icon: "select-rect",
    tip: "Select: drag a shape, or use Magic",
  },
];

/** The paint tools, as the rail shows them in a mode that has them. */
export const PAINT_TOOL_DEFS: Record<PaintToolId, ToolDef> = {
  brush: { id: "brush", label: "Brush", icon: "brush", shortcut: "B" },
  eraser: { id: "eraser", label: "Eraser", icon: "eraser", shortcut: "X" },
};

/**
 * The rail's buttons in `mode`, top to bottom: the Pointer and Select, then the mode's paint tools,
 * the first of them after a thin line. The paint tool in hand says that a click puts it down.
 */
export function railTools(state: PlannerState, mode: ModeDef | undefined): ToolDef[] {
  const now = activeTool(state);
  const paint = (mode?.paint?.tools ?? []).map((id, i) => {
    const def = PAINT_TOOL_DEFS[id];
    return {
      ...def,
      split: i === 0,
      tip: now === id ? `${def.label}: click again to go back to the pointer` : def.label,
    };
  });
  return [...RAIL_TOOLS, ...paint];
}

/**
 * Which rail button the tool in hand lights: the Pointer, Select, a paint tool, or none (Camera,
 * Place).
 */
export function railTool(state: PlannerState): string | null {
  const now = activeTool(state);
  if (now === "pointer" || PAINT_TOOLS.includes(now)) return now;
  return SELECT_TOOLS.includes(now) ? "select" : null;
}

/**
 * The tool a click on a rail button takes: Select takes the select shape used last, the paint tool
 * in hand gives the Pointer back, any other button its own tool.
 */
export function railPick(state: PlannerState, id: string): ToolId {
  if (id === "select") return state.lastSelectTool;
  if (PAINT_TOOLS.includes(id as ToolId) && activeTool(state) === id) return "pointer";
  return id as ToolId;
}

export function ToolRail(props: {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
  /** The mode the map is in: its paint tools join the rail. */
  mode?: ModeDef;
}) {
  const { state, dispatch } = props;
  const pick = (id: string) => dispatch({ type: "tool", tool: railPick(state, id) });
  return (
    <ToolGroup
      label="Tools"
      tools={railTools(state, props.mode)}
      chosen={railTool(state) ?? ""}
      orientation="vertical"
      onChoose={pick}
      onChooseAgain={pick}
    />
  );
}
