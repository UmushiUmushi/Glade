// The mode buttons (docs/planner/screen.md, Mode buttons): at the top left of the map, left of Undo.
// Each mode's icon rises out of its pill; the chosen one is a pill in the selected colour, with a
// bigger icon and the mode's name below. The buttons are one toolbar: Tab enters it at one button
// (the one last focused, else the first), the arrow keys, Home and End move inside it, and the next
// Tab leaves it. The keys 1 to 4 pick a mode from anywhere (keys.ts). On a phone they are a little
// smaller and ride just above the toolbox sheet, their names showing above them.

import { Icon, Tooltip, type IconId } from "@glade/ui";
import { useState, type FocusEvent, type KeyboardEvent } from "react";
import { Button as AriaButton } from "react-aria-components";
import type { PlannerAction, PlannerState } from "./state";
import "./mode-buttons.css";

/** One of a map's modes, from its game: "Items", with its icon and what it is for. */
export interface ModeDef {
  id: string;
  label: string;
  icon: IconId;
  /** What the mode is for: "Items mode: place and move items". */
  tip: string;
  /**
   * The map's grid the mode works on, whose cell lines the Grid row draws (an id in its space's grids);
   * the map's first snap grid when left out.
   */
  grid?: string;
  /** The toolbox holds the item drawer in this mode. */
  drawer?: boolean;
  /**
   * The entity layers whose things the Pointer picks and selects in this mode (an Items mode: its
   * items and the things standing on them). None when left out: the Pointer selects nothing yet.
   */
  selects?: readonly string[];
}

export interface ModeButtonsProps {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
  /** The map's modes, from its game. */
  modes: readonly ModeDef[];
  /** The phone's smaller buttons, above the toolbox sheet. */
  compact?: boolean;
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

function ModeButton(props: {
  mode: ModeDef;
  index: number;
  on: boolean;
  /** The one button of the toolbar that Tab reaches. */
  tabbable: boolean;
  compact: boolean;
  dispatch: ModeButtonsProps["dispatch"];
}) {
  const { mode, on, compact } = props;
  const size = compact ? (on ? 42 : 34) : on ? 50 : 40;
  return (
    <Tooltip
      text={mode.tip}
      shortcut={String(props.index + 1)}
      placement={compact ? "top" : "bottom"}
    >
      <AriaButton
        className="glade-mode"
        aria-label={`${mode.label} mode`}
        aria-pressed={on}
        data-id={mode.id}
        excludeFromTabOrder={!props.tabbable}
        data-on={on ? "" : undefined}
        onPress={() => props.dispatch({ type: "mode", mode: mode.id, drawer: !!mode.drawer })}
      >
        <span className="glade-mode-base">
          <span className="glade-mode-icon">
            <Icon id={mode.icon} size={size} />
          </span>
        </span>
        {on && <span className="glade-mode-name">{mode.label}</span>}
      </AriaButton>
    </Tooltip>
  );
}

/** The map's modes as a row of buttons, the chosen one filled and named. */
export function ModeButtons({ state, dispatch, modes, compact = false }: ModeButtonsProps) {
  // React Aria's Toolbar moves the focus to its last button on Tab and lets the browser go on from
  // there; with one button in the Tab order, Tab goes on from wherever the keyboard is
  // (docs/builders.md).
  const [last, setLast] = useState<string | null>(null);
  const current = last !== null && modes.some((m) => m.id === last) ? last : modes[0]?.id;
  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const id = (e.target as Element).closest("[data-id]")?.getAttribute("data-id");
    if (id) setLast(id);
  };
  // The arrows, Home and End move along the row. Taken here, they don't move the map.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const buttons = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-id]")];
    const at = buttons.findIndex((b) => b.contains(e.target as Node));
    const next = at < 0 ? null : rowStep(e.key, at, buttons.length);
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    buttons[next].focus();
  };
  return (
    <div
      role="toolbar"
      aria-label="Viewport mode"
      aria-orientation="horizontal"
      className="glade-modes"
      data-compact={compact ? "" : undefined}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
    >
      {modes.map((m, i) => (
        <ModeButton
          key={m.id}
          mode={m}
          index={i}
          on={m.id === state.mode}
          tabbable={current === m.id}
          compact={compact}
          dispatch={dispatch}
        />
      ))}
    </div>
  );
}
