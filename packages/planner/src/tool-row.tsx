// The tool row (docs/planner/screen.md, The tool row): the toolbox's top row. Left to right it
// reads what to work on (the mode buttons), with which tool (the Pointer and the Hand; the select
// button and each mode's own tools join them in later phases), and how (the options of the tool in
// hand). The mode buttons and the tools are one toolbar: Tab enters it, the arrow keys move along
// it. The options are the next group, after it. A mode change never touches the tool in hand.

import { Icon, Tooltip, type IconId } from "@glade/ui";
import { useState, type FocusEvent, type KeyboardEvent, type ReactNode } from "react";
import { Button as AriaButton, ToggleButton } from "react-aria-components";
import {
  activeTool,
  isHandHeld,
  type PlannerAction,
  type PlannerState,
  type ToolId,
} from "./state";
import "./tool-row.css";

/** One of a map's modes, from its game: "Items", with its icon and what it is for. */
export interface ModeDef {
  id: string;
  label: string;
  icon: IconId;
  /** What the mode is for: "Items mode: place and move items". */
  tip: string;
}

/** A tool in the row: its name (what a screen reader hears), its icon and its key. */
export interface RowToolDef {
  id: ToolId;
  label: string;
  icon: IconId;
  shortcut: string;
  /** More for the tooltip, after the name. */
  hint?: string;
}

/** The tools every mode has, in the row's order: the Pointer, then the Hand. */
export const TOOL_DEFS: readonly RowToolDef[] = [
  {
    id: "pointer",
    label: "Pointer: click to select, drag to move",
    icon: "pointer",
    shortcut: "V",
  },
  {
    id: "hand",
    label: "Hand: drag to slide the map",
    icon: "grab",
    shortcut: "H",
    hint: "Hold Space for it from any tool",
  },
];

export interface ToolRowProps {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
  /** The map's modes, from its game; none for a map without modes. */
  modes: readonly ModeDef[];
  /** The options of the tool in hand (later: Set, Add, Subtract, Size, Round or Clip). */
  options?: ReactNode;
}

function ModeButton(props: {
  mode: ModeDef;
  index: number;
  on: boolean;
  /** The one button of the row that Tab reaches. */
  tabbable: boolean;
  dispatch: ToolRowProps["dispatch"];
}) {
  const { mode, on } = props;
  return (
    <Tooltip text={mode.tip} shortcut={String(props.index + 1)}>
      <AriaButton
        className="glade-mode"
        aria-label={`${mode.label} mode`}
        aria-pressed={on}
        data-key={`mode:${mode.id}`}
        excludeFromTabOrder={!props.tabbable}
        data-on={on ? "" : undefined}
        onPress={() => props.dispatch({ type: "mode", mode: mode.id })}
      >
        <span className="glade-mode-base">
          <span className="glade-mode-icon">
            <Icon id={mode.icon} size={on ? 50 : 40} />
          </span>
        </span>
        {on && <span className="glade-mode-name">{mode.label}</span>}
      </AriaButton>
    </Tooltip>
  );
}

function ToolButton(props: {
  tool: RowToolDef;
  state: PlannerState;
  /** The one button of the row that Tab reaches. */
  tabbable: boolean;
  dispatch: ToolRowProps["dispatch"];
}) {
  const { tool, state } = props;
  const inHand = activeTool(state) === tool.id;
  const held = tool.id === "hand" && isHandHeld(state);
  return (
    <Tooltip text={tool.hint ? `${tool.label}. ${tool.hint}` : tool.label} shortcut={tool.shortcut}>
      <ToggleButton
        className="glade-tool"
        aria-label={tool.label}
        isSelected={inHand}
        data-key={`tool:${tool.id}`}
        excludeFromTabOrder={!props.tabbable}
        data-held={held ? "" : undefined}
        // Picking the tool in hand again does nothing: it stays in hand.
        onChange={() => props.dispatch({ type: "tool", tool: tool.id })}
      >
        <Icon id={tool.icon} size={24} strokeWidth={2.6} />
      </ToggleButton>
    </Tooltip>
  );
}

/** Where an arrow key, Home or End takes the keyboard in a row of `count` buttons; null: not ours. */
export function rowStep(key: string, at: number, count: number): number | null {
  switch (key) {
    case "ArrowRight":
      return Math.min(at + 1, count - 1);
    case "ArrowLeft":
      return Math.max(at - 1, 0);
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

/** The toolbox's top row: the modes, the tools, then room for the options of the tool in hand. */
export function ToolRow({ state, dispatch, modes, options }: ToolRowProps) {
  // One button of the toolbar is in the Tab order: the one last focused, else the first. Tab
  // enters the row there and the next Tab leaves it for the options; the arrows move inside.
  const keys = [...modes.map((m) => `mode:${m.id}`), ...TOOL_DEFS.map((t) => `tool:${t.id}`)];
  const [last, setLast] = useState<string | null>(null);
  const current = last !== null && keys.includes(last) ? last : keys[0];
  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const key = (e.target as Element).closest("[data-key]")?.getAttribute("data-key");
    if (key) setLast(key);
  };
  // The arrows, Home and End move along the row. Taken here, they don't move the map.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const buttons = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-key]")];
    const at = buttons.findIndex((b) => b.contains(e.target as Node));
    const next = at < 0 ? null : rowStep(e.key, at, buttons.length);
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    buttons[next].focus();
  };
  return (
    <div className="glade-tool-row" onFocus={onFocus}>
      <div
        role="toolbar"
        aria-label="Modes and tools"
        aria-orientation="horizontal"
        className="glade-tool-bar"
        onKeyDown={onKeyDown}
      >
        {modes.map((m, i) => (
          <ModeButton
            key={m.id}
            mode={m}
            index={i}
            on={m.id === state.mode}
            tabbable={current === `mode:${m.id}`}
            dispatch={dispatch}
          />
        ))}
        {modes.length > 0 && <span className="glade-tool-divider" aria-hidden="true" />}
        {TOOL_DEFS.map((t) => (
          <ToolButton
            key={t.id}
            tool={t}
            state={state}
            tabbable={current === `tool:${t.id}`}
            dispatch={dispatch}
          />
        ))}
      </div>
      <div className="glade-tool-options">{options}</div>
    </div>
  );
}
