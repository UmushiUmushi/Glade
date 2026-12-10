// The desktop's top bar (docs/planner/screen.md, Top bar): one bar along the top of the window, 56
// interface pixels high. Left to right: the Menu, the game picker, the map's name and its save
// status; the modes, as tabs in the middle; Undo, Redo, the problems chip and Preview at the
// right. On a tablet or a small laptop only the chosen mode shows its name. The phone has its own
// top bar (rail.tsx).

import { IconButton } from "@glade/ui";
import type { ReactNode } from "react";
import { ModeButtons, type ModeDef } from "./mode-buttons";
import type { PlannerAction, PlannerState } from "./state";
import { History, type UndoRedo } from "./viewport-hud";
import "./studio.css";

export interface StudioTopBarProps {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
  /** The Menu button (and its menu). */
  menu: ReactNode;
  /** The game picker. */
  picker: ReactNode;
  /** The open map's name. */
  mapName: string;
  /** The save status pill (SaveStatus), after the map's name. */
  save?: ReactNode;
  /** The map's modes, from its game; none for a map without modes (then no tabs). */
  modes: readonly ModeDef[];
  /** A tablet or a small laptop: only the chosen mode shows its name. */
  narrow?: boolean;
  /** Undo and Redo; left out, both are greyed. */
  history?: UndoRedo;
  /** The problems chip (problems-chip.tsx). */
  problems?: ReactNode;
}

export function StudioTopBar(props: StudioTopBarProps) {
  const { state, dispatch } = props;
  return (
    <>
      <div className="glade-top-start">
        {props.menu}
        {props.picker}
        <span className="glade-top-map">{props.mapName}</span>
        {props.save}
      </div>
      <div className="glade-top-middle">
        {props.modes.length > 0 && (
          <ModeButtons
            state={state}
            dispatch={dispatch}
            modes={props.modes}
            tabs={props.narrow ? "chosen" : "all"}
          />
        )}
      </div>
      <div className="glade-top-end">
        <History history={props.history} bar />
        {props.problems}
        <IconButton
          label="Preview: hide the controls"
          icon="eye"
          shortcut="P"
          variant="plain"
          tooltipPlacement="bottom"
          onPress={() => dispatch({ type: "preview", on: true })}
        />
      </div>
    </>
  );
}
