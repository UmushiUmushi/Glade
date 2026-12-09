// The side panel (docs/planner/screen.md, Side panel): a pinned header (Menu, game picker,
// Minimize) over sections that scroll: Tools (the Camera and the Pointer), Select, the game's
// Environment, and Layers. Each section has a real heading; each group of buttons is a toolbar
// (Tab enters it, arrow keys move inside it). The same panel for every game: a game gives it its
// layer rows and its environment.

import { Button, Checkbox, Icon, IconButton, Tooltip, type IconId } from "@glade/ui";
import { useState, type ReactNode } from "react";
import { ToggleButton, ToggleButtonGroup, Toolbar, type Key } from "react-aria-components";
import {
  activeTool,
  isHandHeld,
  isLocked,
  isVisible,
  type HostLayer,
  type LayerRow,
  type PlannerAction,
  type PlannerState,
  type SelectMode,
  type ToolId,
} from "./state";
import "./side-panel.css";

export interface SidePanelProps {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
  /** The Menu button (and its menu). */
  menu: ReactNode;
  /** The game picker. */
  picker: ReactNode;
  /** The game's Environment section, if the map has one. */
  environment?: ReactNode;
  layers: readonly LayerRow[];
  onClearSelection: () => void;
}

export interface ToolDef {
  id: ToolId | SelectMode;
  /** Its name: what a screen reader hears. */
  label: string;
  icon: IconId;
  shortcut?: string;
  /** The tooltip, when it says more than the name. */
  tip?: string;
}

/**
 * The tools every mode has, in the Tools section's order: the Camera (its id is "hand"; its icon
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

/** A section of the side panel: a dotted line above, a small capital heading, its controls. */
export function PanelSection(props: {
  id: string;
  title: string;
  aside?: string;
  children: ReactNode;
}) {
  return (
    <section className="glade-panel-section" aria-labelledby={props.id}>
      <div className="glade-panel-section-head">
        <h2 id={props.id} className="glade-panel-heading">
          {props.title}
        </h2>
        {props.aside && <span className="glade-panel-aside">{props.aside}</span>}
      </div>
      {props.children}
    </section>
  );
}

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
        }}
      >
        {props.tools.map((t) => (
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
          </Tooltip>
        ))}
      </ToggleButtonGroup>
    </div>
  );
}

function LayerToggle(props: {
  row: LayerRow;
  state: PlannerState;
  dispatch: SidePanelProps["dispatch"];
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

function ToolsSection({ state, dispatch }: SidePanelProps) {
  return (
    <PanelSection id="glade-panel-tools" title="Tools" aside="Hold Space for the Camera">
      <ToolGroup
        label="Tools"
        tools={TOOL_DEFS}
        chosen={activeTool(state)}
        held={isHandHeld(state)}
        onChoose={(id) => dispatch({ type: "tool", tool: id as ToolId })}
      />
    </PanelSection>
  );
}

function SelectSection({ state, dispatch, onClearSelection }: SidePanelProps) {
  return (
    <PanelSection id="glade-panel-select" title="Select">
      <div className="glade-panel-row">
        <ToolGroup
          label="Selection tool"
          tools={SELECT_TOOL_DEFS}
          chosen={state.tool}
          onChoose={(id) => dispatch({ type: "tool", tool: id as ToolId })}
        />
        <ToolGroup
          label="Selection mode"
          variant="segment"
          tools={MODE_DEFS}
          chosen={state.selectMode}
          onChoose={(id) => dispatch({ type: "select-mode", mode: id as SelectMode })}
        />
      </div>
      <div className="glade-panel-row">
        <div className="glade-panel-grow">
          <Tooltip text="Clear selection" shortcut="Esc">
            <Button icon="clear" onPress={onClearSelection}>
              Clear Selection
            </Button>
          </Tooltip>
        </div>
        <Checkbox isSelected={state.ruler} onChange={(on) => dispatch({ type: "ruler", on })}>
          Ruler
        </Checkbox>
      </div>
    </PanelSection>
  );
}

function LayersSection({ state, dispatch, layers }: SidePanelProps) {
  const visibleCount = layers.filter((r) => isVisible(state, r.id)).length;
  // The design lists the ticks the other way up: Area, then Grid.
  const hosts = layers.filter((r) => r.host).reverse();
  return (
    <PanelSection
      id="glade-panel-layers"
      title="Layers"
      aside={`${visibleCount} of ${layers.length} visible`}
    >
      <Toolbar aria-label="Layers" orientation="vertical" className="glade-layer-rows">
        {layers.map((row) => (
          <LayerToggle key={row.id} row={row} state={state} dispatch={dispatch} />
        ))}
      </Toolbar>
      {hosts.length > 0 && (
        <div className="glade-panel-always">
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
    </PanelSection>
  );
}

export function SidePanel(props: SidePanelProps) {
  const { dispatch } = props;
  return (
    <>
      <div className="glade-panel-header">
        {props.menu}
        <div className="glade-panel-picker">{props.picker}</div>
        <IconButton
          label="Minimize panel"
          icon="chevron-left"
          variant="strong"
          tooltipPlacement="bottom"
          onPress={() => dispatch({ type: "panel", panel: "rail" })}
        />
      </div>
      <div className="glade-panel-body">
        <ToolsSection {...props} />
        <SelectSection {...props} />
        {props.environment}
        <LayersSection {...props} />
      </div>
    </>
  );
}
