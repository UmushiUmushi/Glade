// The panels on the right of the desktop's Studio layout (docs/planner/screen.md, Panels): a column
// under the top bar, each panel its own card. First the mode's own panel (the item drawer in a mode
// that places items, which takes the height that is left; the palette in Paths), then Layers, then
// Environment (on a map whose look changes with the time).
//
// A click on a heading line folds the panel to that line, or opens it again; a small arrow at the
// line's right end shows which, and folded, the line still says the most important thing ("19
// items", "5 of 6 visible", "Day · Snow"). Each heading is a real heading (h2) with a button that
// says whether the panel is open. Until a person folds or opens a panel, its mode says whether it
// starts open: the first panel always, Layers and Environment as the game's mode lists them (a map
// without modes: open). Once a person has folded or opened one, it stays that way in every mode.
// On a tablet or a small laptop (900 to 1279 px wide) every panel starts folded.

import { Icon } from "@glade/ui";
import { useId, type ReactNode } from "react";
import { EnvironmentControls } from "./environment";
import type { ModeDef } from "./mode-buttons";
import type { LayerRow, PanelId, PlannerAction, PlannerState } from "./state";
import { nearestStop, type TimeStop } from "./time";
import { LayerRows, visibleCount } from "./tools";
import "./studio.css";

/**
 * Whether `panel` is open: as a person last folded or opened it, else as the mode starts it. On a
 * tablet (`folded`) every panel starts folded.
 */
export function panelOpen(
  state: PlannerState,
  panel: PanelId,
  mode: ModeDef | undefined,
  folded = false,
): boolean {
  const chosen = state.panels[panel];
  if (chosen !== undefined) return chosen;
  if (folded) return false;
  if (panel === "first") return true;
  return mode ? (mode.panels?.includes(panel) ?? false) : true;
}

/** One panel: its heading line (a button that folds it), and what it holds while open. */
export function FoldPanel(props: {
  title: string;
  /** What the line says after the title, folded or open: "19 items". */
  detail?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Takes the height that is left while open (the first panel). */
  grow?: boolean;
  children: ReactNode;
}) {
  const { open } = props;
  const title = useId();
  const body = useId();
  return (
    <section
      className="glade-fold"
      aria-labelledby={title}
      data-covers-map=""
      data-open={open ? "" : undefined}
      data-grow={props.grow && open ? "" : undefined}
    >
      <h2 className="glade-fold-heading">
        <button
          type="button"
          className="glade-fold-head"
          aria-expanded={open}
          aria-controls={body}
          onClick={() => props.onOpenChange(!open)}
        >
          <span id={title} className="glade-fold-title">
            {props.title}
          </span>{" "}
          {props.detail && <span className="glade-fold-detail">{props.detail}</span>}
          <Icon id={open ? "chevron-down" : "chevron-right"} size={18} strokeWidth={2.6} />
        </button>
      </h2>
      <div id={body} className="glade-fold-body" hidden={!open}>
        {props.children}
      </div>
    </section>
  );
}

export interface StudioPanelsProps {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
  /** The mode in use, which says which panels start open; none for a map without modes. */
  mode?: ModeDef;
  /** A tablet or a small laptop: every panel starts folded. */
  folded?: boolean;
  /**
   * The mode's own panel (the item drawer, the palette), if it has one: its title, its line, what
   * it holds, and whether it takes the height that is left (the item drawer).
   */
  first?: { title: string; detail?: string; content: ReactNode; grow?: boolean };
  layers: readonly LayerRow[];
  /** The time of day and snow, for a map whose look changes with them. */
  time?: { stops: readonly TimeStop[]; hasSnow: boolean };
}

/** "Day", or "Day · Snow": the time in the Environment panel's line. */
export function environmentLine(state: PlannerState, stops: readonly TimeStop[]): string {
  const stop = nearestStop(stops, state.hour);
  return state.snow ? `${stop.label} · Snow` : stop.label;
}

export function StudioPanels(props: StudioPanelsProps) {
  const { state, dispatch, mode, folded, first, time } = props;
  const open = (panel: PanelId) => panelOpen(state, panel, mode, folded);
  const fold = (panel: PanelId) => (to: boolean) => dispatch({ type: "fold", panel, open: to });
  return (
    <>
      {first && (
        <FoldPanel
          title={first.title}
          detail={first.detail}
          open={open("first")}
          onOpenChange={fold("first")}
          grow={first.grow}
        >
          {first.content}
        </FoldPanel>
      )}
      <FoldPanel
        title="Layers"
        detail={visibleCount(state, props.layers)}
        open={open("layers")}
        onOpenChange={fold("layers")}
      >
        <div className="glade-fold-layers">
          <LayerRows state={state} dispatch={dispatch} layers={props.layers} />
        </div>
      </FoldPanel>
      {time && time.stops.length > 1 && (
        <FoldPanel
          title="Environment"
          detail={environmentLine(state, time.stops)}
          open={open("environment")}
          onOpenChange={fold("environment")}
        >
          <div className="glade-fold-environment">
            <EnvironmentControls
              state={state}
              dispatch={dispatch}
              stops={time.stops}
              hasSnow={time.hasSnow}
            />
          </div>
        </FoldPanel>
      )}
    </>
  );
}
