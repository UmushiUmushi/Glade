// The controls over the map (docs/planner/screen.md, Viewport): the mode buttons, undo and redo
// and the save status at the top left; the viewport menu at the top right (Preview, the View
// control with Plan, Iso and Walk, the zoom buttons, the compass, Fit, and Collapse to a slim
// tag), with the problems chip left of it; FPS and coordinates at the bottom left. In Preview only
// a closed-eye button stays, to come back. The modes come from the game; the views from the map,
// and a map with only one shows no View control. Every control in the menu has a name, and its key
// in the tooltip. Undo and Redo are named after the step they would take back or bring again
// ("Undo: place 1 item"), and greyed ("Nothing to undo") while there is none; a screen reader
// hears what each one did.
//
// On a phone (Phone): the viewport menu at the top right, the problems chip left of it, with Undo,
// Redo and the save status under it (beside it on a phone held sideways, which is too short for
// both); the mode buttons in a row just above the toolbox sheet on the left, and the FPS pill just
// above it on the right. The layout says how tall the sheet is (`--glade-sheet`), so they ride on
// it as it opens and closes.

import { Icon, IconButton, Menu, MenuItem, Pill, Tooltip, type IconId } from "@glade/ui";
import { useId, type ReactNode } from "react";
import { Button as AriaButton } from "react-aria-components";
import { historyShortcuts } from "./keys";
import { ModeButtons, type ModeDef } from "./mode-buttons";
import type { CameraKind, PlannerAction, PlannerState, ViewKind } from "./state";
import "./viewport-hud.css";

/** Undo and Redo: the steps they would take back and bring again, and what they do. */
export interface UndoRedo {
  /** The label of the step Undo takes back ("place 1 item"), or null when there is none. */
  undo: string | null;
  /** The label of the step Redo brings again, or null when there is none. */
  redo: string | null;
  onUndo: () => void;
  onRedo: () => void;
  /** What the last undo or redo did, for screen readers: "Undid: place 1 item". */
  said?: string;
  /** A Mac: the tooltips show ⌘ for Ctrl. */
  mac?: boolean;
}

export interface ViewportHudProps {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
  /** The map's modes, from its game; none for a map without modes (then no mode buttons). */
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
  /** Undo and Redo; left out, both are greyed (nothing to undo yet). */
  history?: UndoRedo;
  /** The save status pill, once the map saves (Phase 2). */
  saveStatus?: ReactNode;
  /** The problems chip (problems-chip.tsx), left of the viewport menu. */
  problems?: ReactNode;
  /** The phone's places for the controls (the toolbox is then a sheet over the map). */
  phone?: boolean;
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

/** Undo and Redo, greyed while there is nothing to undo or redo, then the save status. */
function History(props: Pick<ViewportHudProps, "saveStatus" | "phone" | "history">) {
  const tip = props.phone ? "start" : undefined;
  const { history } = props;
  const keys = historyShortcuts(history?.mac);
  const undo = history?.undo ?? null;
  const redo = history?.redo ?? null;
  return (
    <div className="glade-hud-history" data-phone={props.phone ? "" : undefined}>
      <IconButton
        label={undo === null ? "Nothing to undo" : `Undo: ${undo}`}
        icon="undo"
        shortcut={keys.undo}
        variant="float"
        tooltipPlacement={tip}
        isDisabled={undo === null}
        onPress={history?.onUndo}
      />
      <IconButton
        label={redo === null ? "Nothing to redo" : `Redo: ${redo}`}
        icon="redo"
        shortcut={keys.redo}
        variant="float"
        tooltipPlacement={tip}
        isDisabled={redo === null}
        onPress={history?.onRedo}
      />
      {props.saveStatus}
      <span role="status" className="glade-visually-hidden">
        {history?.said ?? ""}
      </span>
    </div>
  );
}

/** FPS and the coordinates: small dark pills. */
function Stats(props: Pick<ViewportHudProps, "fps" | "coords">) {
  return (
    <>
      {props.fps !== null && <Pill>{`${props.fps} FPS`}</Pill>}
      {props.coords && <Pill>{props.coords}</Pill>}
    </>
  );
}

/** The phone's places: the menu and history on the right, modes and FPS above the sheet. */
function PhoneHud(props: ViewportHudProps) {
  const { state, dispatch } = props;
  return (
    <>
      <div className="glade-hud-side">
        {props.problems}
        <ViewportMenu {...props} />
        <History saveStatus={props.saveStatus} history={props.history} phone />
      </div>
      <div className="glade-hud-above-sheet">
        {props.modes.length > 0 ? (
          <ModeButtons state={state} dispatch={dispatch} modes={props.modes} compact />
        ) : (
          <span />
        )}
        <div className="glade-hud-pills">
          <Stats fps={props.fps} coords={props.coords} />
        </div>
      </div>
    </>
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
  if (props.phone) return <PhoneHud {...props} />;
  return (
    <>
      <div className="glade-hud-top">
        {props.modes.length > 0 && (
          <>
            <ModeButtons state={state} dispatch={dispatch} modes={props.modes} />
            <div className="glade-hud-divider" aria-hidden="true" />
          </>
        )}
        <History saveStatus={props.saveStatus} history={props.history} />
      </div>
      <div className="glade-hud-corner">
        {props.problems}
        <ViewportMenu {...props} />
      </div>
      <div className="glade-hud-stats">
        <Stats fps={props.fps} coords={props.coords} />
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

/** The phone's shorter words, under the icon (docs/planner/screen.md, Save status). */
const SAVE_WORDS_PHONE: Record<SaveState, string> = {
  saved: "Saved",
  saving: "Saving",
  failed: "Retry",
};

/**
 * The save status pill: "Saved", "Saving…" or "Couldn't save" (then a click tries again). Its
 * tooltip says where the map lives; screen readers hear the changes as they happen. On a phone
 * it is a small square chip under Undo and Redo, the icon over a short word.
 */
export function SaveStatus(props: {
  state: SaveState;
  where: string;
  onRetry: () => void;
  compact?: boolean;
}) {
  const words = SAVE_WORDS[props.state];
  const detail = props.state === "failed" ? "Try saving again" : `Saved ${props.where}`;
  return (
    <Tooltip text={detail} placement={props.compact ? "start" : "bottom"}>
      <AriaButton
        className="glade-save"
        data-compact={props.compact ? "" : undefined}
        data-state={props.state}
        aria-label={`${words.label}. ${detail}`}
        onPress={() => {
          if (props.state === "failed") props.onRetry();
        }}
      >
        <Icon id={words.icon} size={18} strokeWidth={2.6} />
        <span>{props.compact ? SAVE_WORDS_PHONE[props.state] : words.label}</span>
        <span role="status" className="glade-visually-hidden">
          {words.label}
        </span>
      </AriaButton>
    </Tooltip>
  );
}
