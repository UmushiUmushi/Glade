// The planner's tool buttons, shared by the desktop's tool rail and options bar and the phone's
// top bar (docs/planner/screen.md, Tools): the tools' names, icons and keys, a group of round tool
// buttons that is one toolbar (Tab enters it, arrow keys move inside it), and the Layers rows (an
// eye each, then the "Always on" ticks). The same for every game: a game gives its layer rows.

import { Checkbox, Icon, Tooltip, type IconId } from "@glade/ui";
import { useState } from "react";
import { ToggleButton, ToggleButtonGroup, Toolbar, type Key } from "react-aria-components";
import {
  isLocked,
  isVisible,
  type HostLayer,
  type LayerRow,
  type PlannerAction,
  type PlannerState,
} from "./state";
import "./tools.css";

export interface ToolDef {
  /** A tool's id (ToolId), a way to combine (SelectMode), or a button's own: "select". */
  id: string;
  /** Its name: what a screen reader hears. */
  label: string;
  icon: IconId;
  shortcut?: string;
  /** The tooltip, when it says more than the name. */
  tip?: string;
  /** A thin line before it splits it from the buttons above (the rail's paint tools). */
  split?: boolean;
}

/**
 * The phone's two view tools, swapped by its tools button: the Camera (its id is "hand"; its icon
 * the hand), then the Pointer.
 */
export const TOOL_DEFS: ToolDef[] = [
  {
    id: "hand",
    label: "Camera",
    icon: "grab",
    shortcut: "H",
    tip: "Camera: drag to slide the map",
  },
  {
    id: "pointer",
    label: "Pointer",
    icon: "pointer",
    shortcut: "V",
    tip: "Pointer: click to select, drag to move",
  },
];

export const SELECT_TOOL_DEFS: ToolDef[] = [
  { id: "lasso", label: "Lasso", icon: "lasso", shortcut: "L" },
  { id: "select-rect", label: "Rectangle select", icon: "select-rect", shortcut: "M" },
  { id: "select-circle", label: "Circle select", icon: "select-circle", shortcut: "O" },
  { id: "magic", label: "Magic select (flood)", icon: "magic", shortcut: "Y" },
];

export const MODE_DEFS: ToolDef[] = [
  { id: "set", label: "Set: replace the selection", icon: "select-set" },
  { id: "add", label: "Add to the selection", icon: "select-add", shortcut: "Shift" },
  {
    id: "subtract",
    label: "Subtract from the selection",
    icon: "select-subtract",
    shortcut: "Alt",
  },
];

/**
 * A group of round tool buttons, one of them chosen: a toolbar of toggles. One button is in the
 * Tab order: the one last focused, else the chosen one, else the first. So the button with the
 * focus is always the one in the Tab order, and one Tab or Shift+Tab from any button leaves the
 * group. The first Tab into it lands on the chosen one; after that, on the button the keyboard left
 * it from, which is where React Aria's group brings the focus back anyway. The arrow keys move
 * inside.
 */
export function ToolGroup(props: {
  label: string;
  tools: ToolDef[];
  chosen: string;
  onChoose: (id: string) => void;
  /** A click on the chosen one (the rail: the paint tool in hand goes back to the Pointer). */
  onChooseAgain?: (id: string) => void;
  variant?: "tool" | "segment";
  /** The chosen tool is only held (the Camera while Space is held): it shows a small dot. */
  held?: boolean;
  /** A column (the rail), its names shown beside it; a row otherwise. */
  orientation?: "horizontal" | "vertical";
}) {
  const segment = props.variant === "segment";
  const vertical = props.orientation === "vertical";
  const [last, setLast] = useState<string | null>(null);
  const has = (id: string | null) => id !== null && props.tools.some((t) => t.id === id);
  // Not the chosen one first: Tab from a button that isn't in the Tab order goes to the next one
  // that is, which could be the chosen one, in the same group (Camera, Tab: the Pointer again).
  const tabStop = has(last) ? last : has(props.chosen) ? props.chosen : props.tools[0]?.id;
  return (
    // Tab is the browser's: from the one button in the Tab order it goes on to the next control.
    // React Aria's group would first move the focus to its last button.
    <div
      className="glade-tool-group-keys"
      onKeyDownCapture={(e) => {
        if (e.key === "Tab") e.stopPropagation();
      }}
    >
      <ToggleButtonGroup
        aria-label={props.label}
        orientation={props.orientation}
        className={segment ? "glade-segments" : "glade-tool-group"}
        selectionMode="single"
        selectedKeys={props.tools.some((t) => t.id === props.chosen) ? [props.chosen] : []}
        onSelectionChange={(keys) => {
          const [first] = keys as Set<Key>;
          if (first !== undefined) props.onChoose(String(first));
          else props.onChooseAgain?.(props.chosen);
        }}
      >
        {props.tools.flatMap((t) => [
          ...(t.split
            ? [<span key={`${t.id}-split`} className="glade-tool-split" aria-hidden="true" />]
            : []),
          <Tooltip
            key={t.id}
            text={t.tip ?? t.label}
            shortcut={t.shortcut}
            placement={vertical ? "end" : undefined}
          >
            <ToggleButton
              id={t.id}
              aria-label={t.label}
              className={segment ? "glade-segment" : "glade-tool"}
              excludeFromTabOrder={t.id !== tabStop}
              onFocus={() => setLast(t.id)}
              data-held={props.held && t.id === props.chosen ? "" : undefined}
            >
              <Icon id={t.icon} size={segment ? 18 : 24} strokeWidth={2.6} />
            </ToggleButton>
          </Tooltip>,
        ])}
      </ToggleButtonGroup>
    </div>
  );
}

function LayerToggle(props: {
  row: LayerRow;
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
}) {
  const { row, state } = props;
  const locked = isLocked(state, row.id);
  const visible = isVisible(state, row.id);
  return (
    <ToggleButton
      className="glade-layer-row"
      isSelected={visible}
      isDisabled={locked}
      onChange={() => props.dispatch({ type: "toggle-layer", id: row.id })}
      aria-label={locked ? `${row.label} (tick Always on to use)` : row.label}
    >
      <span className="glade-layer-disc" aria-hidden="true">
        <Icon id={row.icon} size={18} />
      </span>
      <span className="glade-layer-name">{row.label}</span>
      <Icon id={visible ? "eye" : "eye-off"} size={20} />
    </ToggleButton>
  );
}

/** The Layers rows, an eye each, then the "Always on" ticks of the host's rows. */
export function LayerRows(props: {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
  layers: readonly LayerRow[];
}) {
  const { state, dispatch, layers } = props;
  // The design lists the ticks the other way up: Area, then Grid.
  const hosts = layers.filter((r) => r.host).reverse();
  return (
    <>
      <Toolbar aria-label="Layers" orientation="vertical" className="glade-layer-rows">
        {layers.map((row) => (
          <LayerToggle key={row.id} row={row} state={state} dispatch={dispatch} />
        ))}
      </Toolbar>
      {hosts.length > 0 && (
        <div className="glade-layer-always">
          {hosts.map((row) => (
            <Checkbox
              key={row.id}
              isSelected={state.alwaysOn[row.host as HostLayer]}
              onChange={(on) => dispatch({ type: "always-on", layer: row.host as HostLayer, on })}
            >
              {`Always on: ${row.label}`}
            </Checkbox>
          ))}
        </div>
      )}
    </>
  );
}

/** How many of the Layers rows show: "5 of 6 visible". */
export function visibleCount(state: PlannerState, layers: readonly LayerRow[]): string {
  return `${layers.filter((r) => isVisible(state, r.id)).length} of ${layers.length} visible`;
}
