// The options bar (docs/planner/screen.md, Options bar): a card right of the tool rail that starts
// with the name of the tool in hand, in the title font, and then shows what that tool needs and
// nothing else. With the Pointer: Clear Selection and the Ruler. With Select: the four shapes
// (Freehand, Rectangle, Circle, Magic), Set, Add and Subtract, then Clear Selection and the Ruler.
// With a card in hand: "Place" and the item's name. With the Camera (`H`, or Space held): its name
// only. With Brush or Eraser: the Size, a slider from 1 to 5 and its number, which they share in
// each mode (`[` and `]` step it). It changes the moment another tool is taken; the groups are split by short upright lines.
//
// The hint at the bottom left of the map says what the tool in hand does (toolHint).

import { Button, Checkbox, Slider, Tooltip } from "@glade/ui";
import type { ReactNode } from "react";
import type { ModeDef } from "./mode-buttons";
import { MODE_DEFS, ToolGroup, type ToolDef } from "./tools";
import {
  activeTool,
  PAINT_SIZE,
  PAINT_TOOLS,
  paintSize,
  SELECT_TOOLS,
  toolInHandName,
  type PlannerAction,
  type PlannerState,
  type SelectMode,
  type ToolId,
} from "./state";
import "./studio.css";

/** Select's shapes, in the options bar's order, with the design's names and Glade's keys. */
export const SHAPE_DEFS: ToolDef[] = [
  { id: "lasso", label: "Freehand", icon: "lasso", shortcut: "L" },
  { id: "select-rect", label: "Rectangle", icon: "select-rect", shortcut: "M" },
  { id: "select-circle", label: "Circle", icon: "select-circle", shortcut: "O" },
  { id: "magic", label: "Magic", icon: "magic", shortcut: "Y", tip: "Magic: everything connected" },
];

/** The name of the tool in hand, as the options bar starts with it. */
export function toolTitle(state: PlannerState): string {
  return toolInHandName(state);
}

const HINTS: Partial<Record<ToolId, string>> = {
  pointer: "Click to select. Drag a selected thing to move it",
  lasso: "Draw around things to select them",
  "select-rect": "Drag a box to select what is inside",
  "select-circle": "Drag a circle to select what is inside",
  magic: "Click to select everything connected",
};

/**
 * What the tool in hand does, in one line for the hint; null when there is none to give. Brush and
 * Eraser say what they paint in `mode`: "Paint paths", "Erase paths"; where they move one layer,
 * "Raise land", "Lower land".
 */
export function toolHint(state: PlannerState, mode?: ModeDef): string | null {
  const now = activeTool(state);
  const what = mode?.paint?.what;
  const raises = !!mode?.paint?.raises;
  if (now === "brush") return what ? `${raises ? "Raise" : "Paint"} ${what}` : null;
  if (now === "eraser") return what ? `${raises ? "Lower" : "Erase"} ${what}` : null;
  return HINTS[now] ?? null;
}

export interface OptionsBarProps {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
  onClearSelection: () => void;
  /** The name of the item whose card is in hand, for Place. */
  cardName?: string | null;
}

/** A short upright line between two groups. */
function Split() {
  return <span className="glade-options-split" aria-hidden="true" />;
}

/** Clear Selection and the Ruler: with the Pointer and with Select. */
function SelectionActions({ state, dispatch, onClearSelection }: OptionsBarProps) {
  return (
    <>
      <Split />
      <Tooltip text="Clear selection" shortcut="Esc">
        <Button icon="clear" onPress={onClearSelection}>
          Clear Selection
        </Button>
      </Tooltip>
      <Checkbox isSelected={state.ruler} onChange={(on) => dispatch({ type: "ruler", on })}>
        Ruler
      </Checkbox>
    </>
  );
}

/** Select's own options: the shapes, then how a new selection combines with the old. */
function SelectOptions({ state, dispatch }: OptionsBarProps) {
  return (
    <>
      <Split />
      <span className="glade-options-word" aria-hidden="true">
        Shape
      </span>
      <ToolGroup
        label="Shape"
        tools={SHAPE_DEFS}
        chosen={state.tool}
        onChoose={(id) => dispatch({ type: "tool", tool: id as ToolId })}
      />
      <Split />
      <ToolGroup
        label="Selection mode"
        variant="segment"
        tools={MODE_DEFS}
        chosen={state.selectMode}
        onChoose={(id) => dispatch({ type: "select-mode", mode: id as SelectMode })}
      />
    </>
  );
}

/** Brush and Eraser's size: the word, a slider from 1 to 5 and its number, on an inset pill. */
function SizeOption({ state, dispatch }: OptionsBarProps) {
  const size = paintSize(state, state.mode);
  return (
    <div className="glade-options-size" role="group" aria-label="Brush size">
      <span className="glade-options-word" aria-hidden="true">
        Size
      </span>
      <Slider
        label="Size"
        value={size}
        min={PAINT_SIZE.min}
        max={PAINT_SIZE.max}
        width={120}
        onChange={(value) => dispatch({ type: "size", mode: state.mode, size: value })}
      />
      <span className="glade-options-number" aria-hidden="true">
        {size}
      </span>
    </div>
  );
}

export function OptionsBar(props: OptionsBarProps) {
  const now = activeTool(props.state);
  let rest: ReactNode = null;
  if (now === "pointer") rest = <SelectionActions {...props} />;
  else if (PAINT_TOOLS.includes(now)) rest = <SizeOption {...props} />;
  else if (SELECT_TOOLS.includes(now)) {
    rest = (
      <>
        <SelectOptions {...props} />
        <SelectionActions {...props} />
      </>
    );
  } else if (now === "place" && props.cardName) {
    rest = <span className="glade-options-item">{props.cardName}</span>;
  }
  return (
    <>
      <span className="glade-options-title">{toolTitle(props.state)}</span>
      {rest}
    </>
  );
}
