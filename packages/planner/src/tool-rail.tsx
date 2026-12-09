// The tool rail (docs/planner/screen.md, Tool rail): an upright card at the window's left edge,
// under the top bar, with a round button for each tool. For now the Pointer and Select: the paint
// tools join them with their modes. There is no Camera button on the desktop (Q-64): a drag on
// empty ground slides the map, `H` takes the Camera and Space holds it. The tool in hand is filled
// with the selected colour; with the Camera or a card in hand, no button is. Select takes the
// select shape used last; the shapes are in the options bar. The buttons are one toolbar: Tab
// reaches one, the arrow keys move between them.

import { ToolGroup, type ToolDef } from "./tools";
import { activeTool, SELECT_TOOLS, type PlannerAction, type PlannerState } from "./state";

/** The rail's buttons, top to bottom. */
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

/** Which rail button the tool in hand lights: the Pointer, Select, or none (Camera, Place). */
export function railTool(state: PlannerState): "pointer" | "select" | null {
  const now = activeTool(state);
  if (now === "pointer") return "pointer";
  return SELECT_TOOLS.includes(now) ? "select" : null;
}

export function ToolRail(props: {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
}) {
  const { state, dispatch } = props;
  return (
    <ToolGroup
      label="Tools"
      tools={RAIL_TOOLS}
      chosen={railTool(state) ?? ""}
      orientation="vertical"
      onChoose={(id) =>
        dispatch({ type: "tool", tool: id === "select" ? state.lastSelectTool : "pointer" })
      }
    />
  );
}
