// The controls over the map (docs/planner/screen.md, Viewport). On the desktop: the view controls
// in one bar at the bottom, centred on the part of the map the panels leave free (the View tabs
// Plan, Iso and Walk, zoom out and in, the turn arrows round a north needle, Fit), and at the
// bottom left the hint (what the tool in hand does) just over the FPS and coordinates pills. The
// hint wraps before it reaches the view bar; where the room left of the bar is too small for it or
// for the pills (a narrow window), the column stands just above the view bar instead. The top bar
// holds the modes, Undo, Redo, the problems chip and Preview (studio-top-bar.tsx). In Preview only
// a closed-eye button stays, to come back. The views come from the map, and a map with only one
// shows no View tabs. Every control has a name, and its key in the tooltip. Undo and Redo are named
// after the step they would take back or bring again ("Undo: place 1 item"), and greyed ("Nothing
// to undo") while there is none; a screen reader hears what each one did.
//
// On a phone (Phone): the viewport menu at the top right (Preview, the View control with Plan, Iso
// and Walk, the zoom buttons, the compass, Fit, and Collapse to a slim tag), the problems chip left
// of it, with Undo, Redo and the save status under it (beside it on a phone held sideways, which is
// too short for both); the mode buttons in a row just above the toolbox sheet on the left, and the
// FPS pill just above it on the right. The layout says how tall the sheet is (`--glade-sheet`), so
// they ride on it as it opens and closes.
//
// Each part over the map says so (`data-covers-map`): Fit keeps the names along the map's edges
// clear of them (mapRoom).

import { Icon, IconButton, Menu, MenuItem, Pill, Tooltip, type IconId } from "@glade/ui";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import {
  Button as AriaButton,
  ToggleButton,
  ToggleButtonGroup,
  type Key,
} from "react-aria-components";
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
  /** The save status pill (SaveStatus): on a phone, under Undo and Redo. */
  saveStatus?: ReactNode;
  /** The problems chip (problems-chip.tsx), left of the viewport menu: on a phone only. */
  problems?: ReactNode;
  /** The phone's places for the controls (the toolbox is then a sheet over the map). */
  phone?: boolean;
  /** On the desktop: what the tool in hand does, in one line at the bottom left; none, no pill. */
  hint?: string | null;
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
  const pick = (choice: ViewChoice) => pickView(dispatch, choice);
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

/** Turn the view to a choice: the plan, or a 3D camera. */
function pickView(dispatch: ViewportHudProps["dispatch"], choice: ViewChoice) {
  if (choice === "plan") {
    dispatch({ type: "view", view: "2d" });
  } else {
    dispatch({ type: "camera", camera: choice });
    dispatch({ type: "view", view: "3d" });
  }
}

/**
 * The desktop's View tabs: Plan, Iso, Walk, the one shown filled. One tab is in the Tab order (the
 * chosen one); the arrows move between them, and Tab goes on to the next control.
 */
function ViewTabs(props: Pick<ViewportHudProps, "state" | "dispatch" | "views">) {
  const { state, dispatch } = props;
  const current: ViewChoice = state.view === "2d" ? "plan" : state.camera;
  return (
    // Tab is the browser's: React Aria's group would first move the focus to its last button.
    <div
      className="glade-view-tabs-keys"
      onKeyDownCapture={(e) => {
        if (e.key === "Tab") e.stopPropagation();
      }}
    >
      <ToggleButtonGroup
        aria-label="View"
        className="glade-view-tabs"
        selectionMode="single"
        selectedKeys={[current]}
        onSelectionChange={(keys) => {
          const [first] = keys as Set<Key>;
          if (first !== undefined) pickView(dispatch, first as ViewChoice);
        }}
      >
        {viewChoices(props.views).map((c) => (
          <Tooltip key={c} text="Change view" shortcut="Z" placement="top">
            <ToggleButton id={c} className="glade-view-tab" excludeFromTabOrder={c !== current}>
              {VIEW_NAMES[c]}
            </ToggleButton>
          </Tooltip>
        ))}
      </ToggleButtonGroup>
    </div>
  );
}

/** The north needle in the view bar: it points where north is, and a click turns north up. */
function NorthButton(props: Pick<ViewportHudProps, "state" | "heading" | "onNorthUp">) {
  const words = useId();
  const heading = props.state.view === "2d" ? 0 : props.heading;
  return (
    <>
      <Tooltip text="North up" shortcut="N">
        <AriaButton
          className="glade-north"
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
    </>
  );
}

/** A short upright line between two groups of the view bar. */
function BarSplit() {
  return <span className="glade-view-split" aria-hidden="true" />;
}

/**
 * The desktop's view controls, one bar at the bottom: the View tabs, zoom out and in, the turn
 * arrows round the north needle (greyed in the Plan, which stays north up), and Fit.
 */
function ViewBar({ ref, ...props }: ViewportHudProps & { ref: Ref<HTMLDivElement> }) {
  const { state, dispatch, views } = props;
  const plan = state.view === "2d";
  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label="View controls"
      className="glade-view-bar"
      data-covers-map=""
    >
      {viewChoices(views).length > 1 && (
        <>
          <ViewTabs state={state} dispatch={dispatch} views={views} />
          <BarSplit />
        </>
      )}
      <IconButton
        label="Zoom out"
        icon="minus"
        shortcut="-"
        variant="plain"
        tooltipPlacement="top"
        onPress={() => props.onZoom(-1)}
      />
      <IconButton
        label="Zoom in"
        icon="plus"
        shortcut="+"
        variant="plain"
        tooltipPlacement="top"
        onPress={() => props.onZoom(1)}
      />
      <BarSplit />
      <IconButton
        label="Turn left"
        icon="rotate-left"
        shortcut="Q"
        variant="plain"
        tooltipPlacement="top"
        isDisabled={plan}
        onPress={() => props.onTurn(1)}
      />
      <NorthButton state={state} heading={props.heading} onNorthUp={props.onNorthUp} />
      <IconButton
        label="Turn right"
        icon="rotate-right"
        shortcut="E"
        variant="plain"
        tooltipPlacement="top"
        isDisabled={plan}
        onPress={() => props.onTurn(-1)}
      />
      <BarSplit />
      <IconButton
        label="Fit: back to the default view"
        icon="fit"
        shortcut="F"
        variant="plain"
        tooltipPlacement="top"
        onPress={props.onFit}
      />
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

/**
 * Undo and Redo, greyed while there is nothing to undo or redo, then the save status. Over the map
 * on a phone (cream, with the chunk shadow); round and plain in the desktop's top bar (`bar`).
 */
export function History(
  props: Pick<ViewportHudProps, "saveStatus" | "phone" | "history"> & { bar?: boolean },
) {
  const tip = props.phone ? "start" : "bottom";
  const { history } = props;
  const keys = historyShortcuts(history?.mac);
  const undo = history?.undo ?? null;
  const redo = history?.redo ?? null;
  const variant = props.bar ? "plain" : "float";
  return (
    <div
      className="glade-hud-history"
      data-phone={props.phone ? "" : undefined}
      data-bar={props.bar ? "" : undefined}
    >
      <IconButton
        label={undo === null ? "Nothing to undo" : `Undo: ${undo}`}
        icon="undo"
        shortcut={keys.undo}
        variant={variant}
        tooltipPlacement={tip}
        isDisabled={undo === null}
        onPress={history?.onUndo}
      />
      <IconButton
        label={redo === null ? "Nothing to redo" : `Redo: ${redo}`}
        icon="redo"
        shortcut={keys.redo}
        variant={variant}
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
      <div className="glade-hud-side" data-covers-map="">
        {props.problems}
        <ViewportMenu {...props} />
        <History saveStatus={props.saveStatus} history={props.history} phone />
      </div>
      <div className="glade-hud-above-sheet" data-covers-map="each">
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
      <div className="glade-hud-corner" data-covers-map="">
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
  return <DeskHud {...props} />;
}

/** The least room for the hint left of the view bar, in interface pixels, before it rises. */
const HINT_MIN_ROOM = 240;

/**
 * The desktop's places: the hint over the FPS and coordinates pills at the bottom left, 8 px apart,
 * and the view bar at the bottom. Measures the room left of the view bar: the hint wraps to fit it
 * (`--glade-hint-room`), and when it is too small for the pills or for a hint of a few words, the
 * column rises above the bar (`data-raised`).
 */
function DeskHud(props: ViewportHudProps) {
  const column = useRef<HTMLDivElement>(null);
  const pills = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  // Here, not in the column: the parent's effect runs once the view bar's ref is set too.
  useLayoutEffect(() => {
    const [col, row, viewBar] = [column.current, pills.current, bar.current];
    if (!col || !row || !viewBar) return;
    // Written straight on the element, so the place is right in the frame the size changed in.
    const place = () => {
      const u = parseFloat(getComputedStyle(col).getPropertyValue("--u")) || 1;
      const room = viewBar.getBoundingClientRect().left - col.getBoundingClientRect().left - 8 * u;
      const need = Math.max(HINT_MIN_ROOM * u, row.getBoundingClientRect().width);
      // Once up, it waits for a little more room to come down: the coordinates change width as
      // the pointer moves, and the column should not hop up and down with them.
      const raised = room < need + (col.hasAttribute("data-raised") ? 24 * u : 0);
      col.toggleAttribute("data-raised", raised);
      if (raised) col.style.removeProperty("--glade-hint-room");
      else col.style.setProperty("--glade-hint-room", `${Math.floor(room)}px`);
    };
    place();
    const watch = new ResizeObserver(place);
    for (const el of [viewBar, row, col.offsetParent ?? document.body]) watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <>
      <div ref={column} className="glade-hud-stats" data-covers-map="">
        {props.hint && <span className="glade-hud-hint">{props.hint}</span>}
        <div ref={pills} className="glade-hud-pills">
          <Stats fps={props.fps} coords={props.coords} />
        </div>
      </div>
      <ViewBar {...props} ref={bar} />
    </>
  );
}

export type SaveState = "saved" | "saving" | "failed";

/** The pill's words and icon in each state; on a phone a shorter word (`phone`). */
const SAVE_WORDS: Record<SaveState, { label: string; phone: string; icon: IconId }> = {
  saved: { label: "Saved", phone: "Saved", icon: "file-check" },
  saving: { label: "Saving…", phone: "Saving", icon: "loader" },
  failed: { label: "Not saved", phone: "Retry", icon: "file-alert" },
};

/** How long a tap on the phone's save status shows its detail line. */
const TAP_DETAIL_MS = 2000;

/**
 * The save status's detail line (docs/planner/screen.md, Save status and sharing): where the map
 * was saved ("on this device", until accounts exist), what is happening, or how to try again.
 */
export function saveDetail(state: SaveState, where?: string, phone?: boolean): string {
  if (state === "saving") return "Saving your changes…";
  if (state === "failed") return `Couldn't save. ${phone ? "Tap" : "Click"} to try again`;
  return where ? `Saved ${where} just now` : "Saved just now";
}

/**
 * The save status pill: "Saved", "Saving…" (a turning icon) or "Not saved" in the alert colour,
 * which tries again on a click. Its detail line shows on hover or focus, and on a phone on a tap
 * too; screen readers hear the changes as they happen. On a phone it is a small square chip under
 * Undo and Redo, the icon over a short word: "Saved", "Saving", "Retry".
 */
export function SaveStatus(props: {
  state: SaveState;
  /** Where the map is saved, for the detail line: "on this device". */
  where?: string;
  onRetry: () => void;
  compact?: boolean;
}) {
  const { state, compact } = props;
  const words = SAVE_WORDS[state];
  const detail = saveDetail(state, props.where, compact);
  const id = useId();
  const [open, setOpen] = useState(false);
  const tapped = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(tapped.current), []);
  return (
    <Tooltip
      text={detail}
      placement={compact ? "start" : "bottom"}
      isOpen={open}
      onOpenChange={setOpen}
    >
      <AriaButton
        className="glade-save"
        data-compact={compact ? "" : undefined}
        data-state={state}
        aria-label={compact ? words.phone : words.label}
        aria-describedby={`${id}-detail`}
        onPress={(e) => {
          if (state === "failed") return props.onRetry();
          if (e.pointerType !== "touch") return;
          setOpen(true);
          clearTimeout(tapped.current);
          tapped.current = setTimeout(() => setOpen(false), TAP_DETAIL_MS);
        }}
      >
        <Icon id={words.icon} size={18} strokeWidth={2.4} />
        <span aria-hidden="true">{compact ? words.phone : words.label}</span>
        <span id={`${id}-detail`} className="glade-visually-hidden">
          {detail}
        </span>
        <span role="status" className="glade-visually-hidden">
          {words.label}
        </span>
      </AriaButton>
    </Tooltip>
  );
}
