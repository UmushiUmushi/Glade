// The planner's own state for one map, and the keys that change it: which screen it is, the first
// of the game's modes, the map's first view, the look's starting time; the map layer toggles the layer rows give the
// viewport, the time stops, and the look the time and snow ask for. Space, held, gives the Hand,
// Z switches between the Plan and 3D on a map that has both, `/` opens the item drawer's search
// in a mode that has the drawer, F8 the problems tray at its newest message, Ctrl + Z, Ctrl + Y
// and Ctrl + Shift + Z undo and redo (⌘ in place of Ctrl on a Mac), and R, Shift + R, Delete and
// Backspace do what the selection bar's buttons do.

import {
  initialPlanner,
  keyAction,
  type SelectionCommand,
  mapLayers,
  plannerReducer,
  spaceKey,
  timeStopsFor,
  useScreenLayout,
  type LayoutSetting,
  type PlannerAction,
  type PlannerKey,
  type PlannerState,
} from "@glade/planner";
import {
  seasons,
  startEnvironment,
  startView,
  inPopup,
  timeStops,
  typingIn,
  viewsOf,
  watchKeyboardFocus,
  type Environment,
} from "@glade/viewport";
import { useEffect, useMemo, useReducer, useRef } from "react";
import { onMac } from "../../platform/keyboard";
import type { GamePlanner } from "../games";

type Commands = {
  fit: () => void;
  northUp: () => void;
  clearSelection: () => void;
  /** Whether anything is selected: Esc clears the selection before it puts the tool down. */
  hasSelection: () => boolean;
  /** Opens the item drawer's search, and the phone's sheet if it is closed: the `/` key. */
  search: () => void;
  /** Opens the problems tray and puts the keyboard on the newest message: F8. */
  problems: () => void;
  /** Ctrl + Z, and Ctrl + Y or Ctrl + Shift + Z. */
  undo: () => void;
  redo: () => void;
  /** R, Shift + R, Delete and Backspace: the selection bar's buttons. */
  selectionCommand: (command: SelectionCommand) => void;
};

/** What a key event says, for the key tables. */
function pressOf(e: KeyboardEvent, mac = false) {
  const { key, ctrlKey, metaKey, altKey, shiftKey } = e;
  return { key, ctrlKey, metaKey, altKey, shiftKey, mac, typing: typingIn(e.target) };
}

/**
 * Space, held: the Hand until it is let go, from any tool. Letting go also comes when the window
 * loses the keyboard, since the key-up would then never arrive. A Space pressed in a window or a
 * menu, in a field, or on a control reached by keyboard is theirs (it presses the button); letting
 * go always gives the tool back. Heard before anything else on the page, so a button that was only
 * clicked (it keeps the focus) is not pressed by the Space that gives the Hand.
 */
function useSpaceKey(dispatch: (action: PlannerAction) => void) {
  useEffect(() => {
    let taken = false;
    const focus = watchKeyboardFocus(window);
    const onKey = (e: KeyboardEvent) => {
      const down = e.type === "keydown";
      if (down && inPopup(e.target)) return;
      const action = spaceKey({ ...pressOf(e), onControl: focus.keyboardOn(e.target) }, down);
      if (!action) return;
      if (down || taken) {
        // Held, Space would scroll the page, or press the button that was clicked last.
        e.preventDefault();
        e.stopPropagation();
      }
      taken = down;
      dispatch(action);
    };
    const onBlur = () => {
      taken = false;
      dispatch({ type: "hold-hand", on: false });
    };
    window.addEventListener("keydown", onKey, { capture: true });
    window.addEventListener("keyup", onKey, { capture: true });
    window.addEventListener("blur", onBlur);
    return () => {
      focus.stop();
      window.removeEventListener("keydown", onKey, { capture: true });
      window.removeEventListener("keyup", onKey, { capture: true });
      window.removeEventListener("blur", onBlur);
    };
  }, [dispatch]);
}

/** The planner's keys, on the whole window, with the newest state each time. */
function usePlannerKeys(
  state: PlannerState,
  dispatch: (action: PlannerAction) => void,
  planner: GamePlanner,
  commands: Commands,
  mac: boolean,
) {
  const latest = useRef({ state, planner, commands });
  useEffect(() => {
    latest.current = { state, planner, commands };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A key something took already (a drag's Esc, a flyout's) is not the planner's too.
      if (e.defaultPrevented || inPopup(e.target)) return;
      const { state: now, planner: p, commands: run } = latest.current;
      const map = {
        modes: p.modes.map((m) => m.id),
        views: viewsOf(p.map),
        drawers: p.drawer ? p.modes.filter((m) => m.drawer).map((m) => m.id) : [],
        paints: Object.fromEntries(p.modes.map((m) => [m.id, m.paint?.tools ?? []])),
      };
      const press = pressOf(e, mac);
      const action: PlannerKey | null = keyAction(press, now, map, run.hasSelection());
      if (!action) return;
      e.preventDefault();
      if (action.type === "fit") run.fit();
      else if (action.type === "north") run.northUp();
      else if (action.type === "clear-selection") run.clearSelection();
      else if (action.type === "search") run.search();
      else if (action.type === "problems") run.problems();
      else if (action.type === "undo") run.undo();
      else if (action.type === "redo") run.redo();
      else if (action.type === "selection") run.selectionCommand(action.command);
      else dispatch(action);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch, mac]);
}

export function usePlanner(
  planner: GamePlanner,
  layout: LayoutSetting | undefined,
  commands: Commands,
) {
  const screen = useScreenLayout(layout);
  const start = useMemo(() => startEnvironment(planner.map), [planner]);
  const [state, dispatch] = useReducer(
    plannerReducer,
    {
      hour: start.hour,
      mode: planner.modes[0]?.id,
      view: startView(planner.map),
    },
    initialPlanner,
  );
  const mac = useMemo(() => onMac(), []);
  usePlannerKeys(state, dispatch, planner, commands, mac);
  useSpaceKey(dispatch);
  const defaults = useMemo(
    () => Object.fromEntries(planner.map.ui.layerNames().map((l) => [l.id, l.default])),
    [planner],
  );
  const layers = useMemo(
    () => mapLayers(state, planner.layers, defaults),
    [state, planner, defaults],
  );
  const time = useMemo(() => {
    const stops = timeStopsFor(timeStops(planner.map), planner.timeStops);
    const snow = planner.snowSeason;
    return { stops, hasSnow: !!snow && seasons(planner.map).includes(snow) };
  }, [planner]);
  const environment = useMemo<Environment>(
    () => ({
      hour: state.hour,
      season: state.snow && planner.snowSeason ? planner.snowSeason : start.season,
    }),
    [state.hour, state.snow, planner, start],
  );
  return { state, dispatch, layers, time, environment, screen, mac };
}

export type Plan = ReturnType<typeof usePlanner>;
