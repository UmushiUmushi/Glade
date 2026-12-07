// The controls over the map (docs/planner/screen.md, Viewport): the mode buttons, undo and redo
// and the save status at the top left; the viewport menu at the top right (Preview, the View
// control with Plan, Iso and Walk, the zoom buttons, the compass, Fit, and Collapse to a slim tag);
// FPS and coordinates at the bottom left. In Preview only a closed-eye button stays, to come back.
// The modes come from the game; the views from the map, and a map with only one shows no View
// control. Every control in the menu has a name, and its key in the tooltip.

import { Icon, IconButton, Menu, MenuItem, Pill, Tooltip, type IconId } from "@glade/ui";
import { useId, type ReactNode } from "react";
import { Button as AriaButton } from "react-aria-components";
import type { CameraKind, PlannerAction, PlannerState, ViewKind } from "./state";
import "./viewport-hud.css";

/** One of a map's modes, from its game: "Items", with its icon and what it is for. */
export interface ModeDef {
  id: string;
  label: string;
  icon: IconId;
  /** What the mode is for: "Items mode: place and move items". */
  tip: string;
}

export interface ViewportHudProps {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
  modes: readonly ModeDef[];
  /** The views the map has: both, or only one (then no View control when that one is the plan). */
  views: readonly ViewKind[];
  onFit: () => void;
  /** One zoom step on the middle of the view: in (1) or out (-1). */
  onZoom: (direction: 1 | -1) => void;
  /** Turn the view one step: left (1) or right (-1). Only in 3D. */
  onTurn: (direction: 1 | -1) => void;
  /** Turn north up again. */
  onNorthUp: () => void;
  /** Where north is on screen, in degrees clockwise from straight up: 0 in the Plan. */
  heading: number;
  /** Frames a second, once known. */
  fps: number | null;
  /** Where the pointer is, in the mode's words: "Tile 34.5, 40 · Area C3". */
  coords: string | null;
  /** The save status pill, once the map saves (Phase 2). */
  saveStatus?: ReactNode;
}

/** A view as the View control names it: the plan, or one of the 3D cameras. */
type ViewChoice = "plan" | CameraKind;

const VIEW_NAMES: Record<ViewChoice, string> = {
  plan: "Plan",
  iso: "Iso",
  top: "Top",
  walk: "Walk",
};

/** What the View control offers for a map's views: Plan, Iso, Walk (docs/planner/behaviour.md). */
function viewChoices(views: readonly ViewKind[]): ViewChoice[] {
  return [
    ...(views.includes("2d") ? (["plan"] as const) : []),
    ...(views.includes("3d") ? (["iso", "walk"] as const) : []),
  ];
}

function ModeButtons({ modes, state, dispatch }: ViewportHudProps) {
  return (
    <div role="group" aria-label="Viewport mode" className="glade-modes">
      {modes.map((m, i) => {
        const on = m.id === state.mode;
        return (
          <Tooltip key={m.id} text={m.tip} shortcut={String(i + 1)} placement="bottom">
            <AriaButton
              className="glade-mode"
              aria-label={`${m.label} mode`}
              aria-pressed={on}
              data-on={on ? "" : undefined}
              onPress={() => dispatch({ type: "mode", mode: m.id })}
            >
              <span className="glade-mode-base">
                <span className="glade-mode-icon">
                  <Icon id={m.icon} size={on ? 50 : 40} />
                </span>
              </span>
              {on && <span className="glade-mode-name">{m.label}</span>}
            </AriaButton>
          </Tooltip>
        );
      })}
    </div>
  );
}

/** The viewport menu folded into a slim tag; it opens again on a click. */
function ViewMenuTag({ dispatch }: Pick<ViewportHudProps, "dispatch">) {
  return (
    <Tooltip text="Show viewport menu" placement="start">
      <AriaButton
        className="glade-view-tag"
        aria-label="Show viewport menu"
        onPress={() => dispatch({ type: "view-menu", open: true })}
      >
        <Icon id="chevron-left" size={16} strokeWidth={2.8} />
      </AriaButton>
    </Tooltip>
  );
}

/** The View control: the view's name, and a menu of the map's views. */
function ViewPicker(props: Pick<ViewportHudProps, "state" | "dispatch" | "views">) {
  const { state, dispatch } = props;
  const current: ViewChoice = state.view === "2d" ? "plan" : state.camera;
  const pick = (choice: ViewChoice) => {
    if (choice === "plan") {
      dispatch({ type: "view", view: "2d" });
    } else {
      dispatch({ type: "camera", camera: choice });
      dispatch({ type: "view", view: "3d" });
    }
  };
  return (
    <Menu
      label="View"
      placement="end top"
      width={120}
      selected={current}
      onSelectedChange={(id) => pick(id as ViewChoice)}
      trigger={
        <Tooltip text="Change view" shortcut="Z" placement="start">
          <AriaButton
            className="glade-view-pick"
            aria-label={`View: ${VIEW_NAMES[current]}. Change view`}
          >
            {VIEW_NAMES[current]}
          </AriaButton>
        </Tooltip>
      }
    >
      {viewChoices(props.views).map((c) => (
        <MenuItem key={c} id={c}>
          {VIEW_NAMES[c]}
        </MenuItem>
      ))}
    </Menu>
  );
}

/** A small button in the viewport menu: a name, its key in the tooltip, and an icon. */
function MenuButton(props: {
  label: string;
  shortcut: string;
  icon: IconId;
  className: string;
  onPress: () => void;
  isDisabled?: boolean;
}) {
  return (
    <Tooltip text={props.label} shortcut={props.shortcut} placement="start">
      <AriaButton
        className={props.className}
        aria-label={props.label}
        isDisabled={props.isDisabled}
        onPress={props.onPress}
      >
        <Icon id={props.icon} size={18} strokeWidth={2.8} />
      </AriaButton>
    </Tooltip>
  );
}

/** Zoom in and out, one step each, in one capsule: + over −. */
function ZoomButtons({ onZoom }: Pick<ViewportHudProps, "onZoom">) {
  return (
    <div role="group" aria-label="Zoom" className="glade-zoom">
      <MenuButton
        label="Zoom in"
        shortcut="+"
        icon="plus"
        className="glade-zoom-step"
        onPress={() => onZoom(1)}
      />
      <div className="glade-zoom-line" aria-hidden="true" />
      <MenuButton
        label="Zoom out"
        shortcut="-"
        icon="minus"
        className="glade-zoom-step"
        onPress={() => onZoom(-1)}
      />
    </div>
  );
}

/** Where north is, in words: "North is up", "North is 45° to the right". */
function northWords(heading: number): string {
  const deg = Math.round(heading);
  if (deg === 0) return "North is up";
  if (Math.abs(deg) >= 180) return "North is down";
  return `North is ${Math.abs(deg)}° to the ${deg > 0 ? "right" : "left"}`;
}

/**
 * The compass: its needle points where north is, and a click on it turns north up (N). Under it,
 * ◀ and ▶ turn the view one step; greyed in the Plan, which stays north up.
 */
function Compass(props: Pick<ViewportHudProps, "state" | "heading" | "onTurn" | "onNorthUp">) {
  const words = useId();
  const plan = props.state.view === "2d";
  const heading = plan ? 0 : props.heading;
  return (
    <div role="group" aria-label="Compass" className="glade-compass">
      <Tooltip text="North up" shortcut="N" placement="start">
        <AriaButton
          className="glade-compass-dial"
          aria-label="North up"
          aria-describedby={words}
          onPress={props.onNorthUp}
        >
          <span
            className="glade-compass-needle"
            data-heading={Math.round(heading)}
            style={{ transform: `rotate(${heading}deg)` }}
          >
            <span className="glade-compass-n" aria-hidden="true">
              N
            </span>
            <Icon id="north" size={18} strokeWidth={2.2} />
          </span>
        </AriaButton>
      </Tooltip>
      <span id={words} hidden>
        {northWords(heading)}
      </span>
      <div className="glade-compass-turns">
        <MenuButton
          label="Turn left"
          shortcut="Q"
          icon="chevron-left"
          className="glade-compass-turn"
          isDisabled={plan}
          onPress={() => props.onTurn(1)}
        />
        <MenuButton
          label="Turn right"
          shortcut="E"
          icon="chevron-right"
          className="glade-compass-turn"
          isDisabled={plan}
          onPress={() => props.onTurn(-1)}
        />
      </div>
    </div>
  );
}

function ViewportMenu(props: ViewportHudProps) {
  const { state, dispatch, views, onFit } = props;
  if (state.viewMenu === "closed") return <ViewMenuTag dispatch={dispatch} />;
  return (
    <div
      role="toolbar"
      aria-label="Viewport menu"
      aria-orientation="vertical"
      className="glade-view-menu"
    >
      <IconButton
        label="Preview: hide the panels"
        icon="eye"
        shortcut="P"
        variant="float"
        tooltipPlacement="start"
        onPress={() => dispatch({ type: "preview", on: true })}
      />
      {viewChoices(views).length > 1 && (
        <ViewPicker state={state} dispatch={dispatch} views={views} />
      )}
      <ZoomButtons onZoom={props.onZoom} />
      <Compass {...props} />
      <IconButton
        label="Fit: back to the default view"
        icon="fit"
        shortcut="F"
        variant="float"
        tooltipPlacement="start"
        onPress={onFit}
      />
      <Tooltip text="Collapse" placement="start">
        <AriaButton
          className="glade-view-collapse"
          aria-label="Collapse viewport menu"
          onPress={() => dispatch({ type: "view-menu", open: false })}
        >
          <Icon id="chevron-right" size={16} strokeWidth={2.8} />
        </AriaButton>
      </Tooltip>
    </div>
  );
}

export function ViewportHud(props: ViewportHudProps) {
  const { state, dispatch } = props;
  if (state.preview) {
    return (
      <div className="glade-hud-corner">
        <IconButton
          label="Exit preview"
          icon="eye-off"
          shortcut="Esc"
          variant="float"
          tooltipPlacement="start"
          onPress={() => dispatch({ type: "preview", on: false })}
        />
      </div>
    );
  }
  return (
    <>
      <div className="glade-hud-top">
        {props.modes.length > 0 && <ModeButtons {...props} />}
        {props.modes.length > 0 && <div className="glade-hud-divider" aria-hidden="true" />}
        <div className="glade-hud-history">
          <IconButton
            label="Nothing to undo"
            icon="undo"
            shortcut="Ctrl+Z"
            variant="float"
            isDisabled
          />
          <IconButton
            label="Nothing to redo"
            icon="redo"
            shortcut="Ctrl+Y"
            variant="float"
            isDisabled
          />
          {props.saveStatus}
        </div>
      </div>
      <div className="glade-hud-corner">
        <ViewportMenu {...props} />
      </div>
      <div className="glade-hud-stats">
        {props.fps !== null && <Pill>{`${props.fps} FPS`}</Pill>}
        {props.coords && <Pill>{props.coords}</Pill>}
      </div>
    </>
  );
}

export type SaveState = "saved" | "saving" | "failed";

const SAVE_WORDS: Record<SaveState, { label: string; icon: IconId }> = {
  saved: { label: "Saved", icon: "save" },
  saving: { label: "Saving…", icon: "save" },
  failed: { label: "Couldn't save", icon: "alert" },
};

/**
 * The save status pill: "Saved", "Saving…" or "Couldn't save" (then a click tries again). Its
 * tooltip says where the map lives; screen readers hear the changes as they happen.
 */
export function SaveStatus(props: { state: SaveState; where: string; onRetry: () => void }) {
  const words = SAVE_WORDS[props.state];
  const detail = props.state === "failed" ? "Try saving again" : `Saved ${props.where}`;
  return (
    <Tooltip text={detail} placement="bottom">
      <AriaButton
        className="glade-save"
        data-state={props.state}
        aria-label={`${words.label}. ${detail}`}
        onPress={() => {
          if (props.state === "failed") props.onRetry();
        }}
      >
        <Icon id={words.icon} size={18} strokeWidth={2.6} />
        <span>{words.label}</span>
        <span role="status" className="glade-visually-hidden">
          {words.label}
        </span>
      </AriaButton>
    </Tooltip>
  );
}
