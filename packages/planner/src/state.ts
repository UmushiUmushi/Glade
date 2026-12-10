// The planner's own state (not the map's): the active tool (and the Camera while Space is held, or
// in Preview; the tool id stays "hand"), the item card in hand (Place), how a new selection
// combines with the old, the ruler, which layer rows are hidden, the "Always on" ticks, the time of
// day and snow, the viewport's mode, view and camera, Preview, which panels a person has folded or
// opened, whether the phone's viewport menu and toolbox sheet are open, the item drawer's tab,
// search and order in each mode, the swatch picked in each mode's palette and the paint tools' size in
// each mode; and the lines the Grid and Area rows draw on the map. A pure
// reducer, so the rules in docs/planner/screen.md are tested without a screen.

import { DRAWER_START, type DrawerView } from "./drawer-items";

/**
 * Tools that share the one "active tool", the mode's paint tools among them. "place" is an item
 * card that was clicked: the card is in hand (PlannerState.card).
 */
export type ToolId =
  "hand" | "pointer" | "lasso" | "select-rect" | "select-circle" | "magic" | "place" | PaintToolId;

export const SELECT_TOOLS: readonly ToolId[] = ["lasso", "select-rect", "select-circle", "magic"];

/** The paint tools a mode can put on the rail (docs/planner/screen.md, Tool rail). */
export type PaintToolId = "brush" | "eraser";

export const PAINT_TOOLS: readonly ToolId[] = ["brush", "eraser"];

/** Brush and Eraser share one size, 1 to 5, kept for each mode; a mode starts at this one. */
export const PAINT_SIZE = { min: 1, max: 5, start: 2 } as const;

/** The two view tools the phone's tools button swaps: the Camera ("hand") and the Pointer. */
export type ViewToolId = Extract<ToolId, "hand" | "pointer">;

/** How a new selection combines with the old one. */
export type SelectMode = "set" | "add" | "subtract";

/** 2D (the plan) or 3D. */
export type ViewKind = "2d" | "3d";

/** The 3D camera. */
export type CameraKind = "iso" | "top" | "walk";

/** The host's own layer rows, after a game's: grid lines and area lines. */
export type HostLayer = "grid" | "area";

/**
 * The desktop's panels on the right (docs/planner/screen.md, Panels): the mode's own first panel
 * (the item drawer in Items), Layers, and Environment.
 */
export type PanelId = "first" | "layers" | "environment";

export interface PlannerState {
  tool: ToolId;
  /**
   * The item card in hand, by its item's id, while the tool is "place": each click on the map
   * places one. Null with any other tool.
   */
  card: string | null;
  /** The select tool used last: the rail's Select button shows it and picks it again. */
  lastSelectTool: ToolId;
  /** The Camera or the Pointer, whichever was picked last: the rail's Tools button shows it. */
  lastViewTool: ViewToolId;
  /** Space is held: the Camera is in hand until it is let go, then `tool` again (see `activeTool`). */
  handHeld: boolean;
  selectMode: SelectMode;
  ruler: boolean;
  /** Layer rows the user has hidden, by row id. */
  hidden: readonly string[];
  /** "Always on" ticks: unticked, the row is locked and only a spotlight shows. */
  alwaysOn: Readonly<Record<HostLayer, boolean>>;
  /** The time of day, in hours (0 to 24). */
  hour: number;
  /** Winter (Snow ticked). */
  snow: boolean;
  /** The viewport mode: one of the map's modes (the game's ui), "" for a map with none. */
  mode: string;
  view: ViewKind;
  /** The 3D camera (Iso or Walk). Kept in the Plan: `Z` goes back to it. */
  camera: CameraKind;
  /** Preview: every panel and control hidden but a way back. */
  preview: boolean;
  /** The phone's viewport menu, or its slim tag. */
  viewMenu: "open" | "closed";
  /**
   * The panels a person has opened (true) or folded (false): each stays that way in every mode. A
   * panel not here is as the mode starts it (panelOpen).
   */
  panels: Readonly<Partial<Record<PanelId, boolean>>>;
  /** On a phone: the toolbox sheet open, or closed to its top line. */
  sheetOpen: boolean;
  /**
   * The item drawer's tab, search and order, by mode: each mode keeps its own, and they survive
   * a change of mode. A mode not here has the drawer's start (drawerView).
   */
  drawers: Readonly<Record<string, DrawerView>>;
  /**
   * The swatch picked in each mode's palette (Paths: the path type), by its id: each mode keeps
   * its own through a change of mode. A mode not here has its first swatch picked (pickedSwatch).
   */
  palettes: Readonly<Record<string, string>>;
  /**
   * The size of Brush and Eraser in each mode (they share it), 1 to 5: each mode keeps its own. A
   * mode not here has the start size (paintSize).
   */
  sizes: Readonly<Record<string, number>>;
}

export type PlannerAction =
  | { type: "tool"; tool: ToolId }
  /** A click on an item card: takes it in hand, or puts it down when it is in hand already. */
  | { type: "card"; card: string }
  | { type: "hold-hand"; on: boolean }
  | { type: "select-mode"; mode: SelectMode }
  | { type: "ruler"; on: boolean }
  | { type: "toggle-layer"; id: string }
  | { type: "always-on"; layer: HostLayer; on: boolean }
  | { type: "hour"; hour: number }
  /**
   * `drawer`: the new mode has the item drawer, so a card in hand stays in hand. `paint`: the
   * paint tools the new mode has; a paint tool in hand that it lacks gives the Pointer back.
   */
  | { type: "mode"; mode: string; drawer?: boolean; paint?: readonly ToolId[] }
  | { type: "view"; view: ViewKind }
  | { type: "camera"; camera: CameraKind }
  | { type: "preview"; on: boolean }
  | { type: "view-menu"; open: boolean }
  | { type: "snow"; on: boolean }
  /** A click on a panel's heading line: it folds the panel, or opens it again. */
  | { type: "fold"; panel: PanelId; open: boolean }
  | { type: "sheet"; open: boolean }
  | { type: "drawer"; mode: string; change: Partial<DrawerView> }
  /** A swatch picked in `mode`'s palette. */
  | { type: "palette"; mode: string; pick: string }
  /** Brush and Eraser's size in `mode`, kept between 1 and 5. */
  | { type: "size"; mode: string; size: number };

/**
 * A new planner: the Pointer, Set, no ruler, every layer shown, the grid always on, no snow, at
 * `hour` (the look's default time), every panel as its mode starts it, the phone's toolbox sheet
 * open.
 */
export function initialPlanner(
  start: { hour?: number; mode?: string; view?: ViewKind } = {},
): PlannerState {
  return {
    tool: "pointer",
    card: null,
    lastSelectTool: "select-rect",
    lastViewTool: "pointer",
    handHeld: false,
    selectMode: "set",
    ruler: false,
    hidden: [],
    alwaysOn: { grid: true, area: false },
    hour: start.hour ?? 12,
    snow: false,
    mode: start.mode ?? "",
    view: start.view ?? "3d",
    camera: "iso",
    preview: false,
    viewMenu: "open",
    panels: {},
    sheetOpen: true,
    drawers: {},
    palettes: {},
    sizes: {},
  };
}

/** The size Brush and Eraser have in `mode`. */
export function paintSize(state: PlannerState, mode: string): number {
  return state.sizes[mode] ?? PAINT_SIZE.start;
}

/** The item drawer as `mode` left it: its tab, search and order. */
export function drawerView(state: PlannerState, mode: string): DrawerView {
  return state.drawers[mode] ?? DRAWER_START;
}

export function plannerReducer(state: PlannerState, action: PlannerAction): PlannerState {
  switch (action.type) {
    case "tool":
      // Picking the active tool again does nothing (for the Camera, the Pointer and the select
      // tools). Place comes only with a card.
      if (state.tool === action.tool || action.tool === "place") return state;
      return {
        ...state,
        tool: action.tool,
        card: null,
        lastSelectTool: SELECT_TOOLS.includes(action.tool) ? action.tool : state.lastSelectTool,
        lastViewTool:
          action.tool === "hand" || action.tool === "pointer" ? action.tool : state.lastViewTool,
      };
    case "card":
      // The card in hand again puts it down: the Pointer is in hand.
      if (state.tool === "place" && state.card === action.card) {
        return { ...state, tool: "pointer", card: null };
      }
      return { ...state, tool: "place", card: action.card };
    case "hold-hand":
      return state.handHeld === action.on ? state : { ...state, handHeld: action.on };
    case "select-mode":
      return state.selectMode === action.mode ? state : { ...state, selectMode: action.mode };
    case "ruler":
      return state.ruler === action.on ? state : { ...state, ruler: action.on };
    case "toggle-layer":
      if (isLocked(state, action.id)) return state;
      return {
        ...state,
        hidden: state.hidden.includes(action.id)
          ? state.hidden.filter((id) => id !== action.id)
          : [...state.hidden, action.id],
      };
    case "always-on":
      return state.alwaysOn[action.layer] === action.on
        ? state
        : { ...state, alwaysOn: { ...state.alwaysOn, [action.layer]: action.on } };
    case "hour":
      return state.hour === action.hour ? state : { ...state, hour: action.hour };
    case "snow":
      return state.snow === action.on ? state : { ...state, snow: action.on };
    case "mode":
      if (state.mode === action.mode) return state;
      // A mode without the item drawer has no Place: the card is put down, the Pointer in hand.
      if (state.tool === "place" && !action.drawer) {
        return { ...state, mode: action.mode, tool: "pointer", card: null };
      }
      // A mode change never arms a tool: a paint tool the new mode lacks is put down.
      if (PAINT_TOOLS.includes(state.tool) && !action.paint?.includes(state.tool)) {
        return { ...state, mode: action.mode, tool: "pointer" };
      }
      return { ...state, mode: action.mode };
    case "view":
      return state.view === action.view ? state : { ...state, view: action.view };
    case "camera":
      return state.camera === action.camera ? state : { ...state, camera: action.camera };
    case "preview":
      return state.preview === action.on ? state : { ...state, preview: action.on };
    case "view-menu": {
      const viewMenu = action.open ? "open" : "closed";
      return state.viewMenu === viewMenu ? state : { ...state, viewMenu };
    }
    case "fold":
      return state.panels[action.panel] === action.open
        ? state
        : { ...state, panels: { ...state.panels, [action.panel]: action.open } };
    case "sheet":
      return state.sheetOpen === action.open ? state : { ...state, sheetOpen: action.open };
    case "drawer": {
      const now = drawerView(state, action.mode);
      const next = { ...now, ...action.change };
      if ((Object.keys(next) as (keyof DrawerView)[]).every((k) => next[k] === now[k])) {
        return state;
      }
      return { ...state, drawers: { ...state.drawers, [action.mode]: next } };
    }
    case "palette":
      return state.palettes[action.mode] === action.pick
        ? state
        : { ...state, palettes: { ...state.palettes, [action.mode]: action.pick } };
    case "size": {
      const size = Math.min(PAINT_SIZE.max, Math.max(PAINT_SIZE.min, Math.round(action.size)));
      return paintSize(state, action.mode) === size
        ? state
        : { ...state, sizes: { ...state.sizes, [action.mode]: size } };
    }
  }
}

/**
 * The tool in use right now: the Camera while Space is held, from any tool, and in Preview, where
 * only the view moves; otherwise the picked tool. Letting go of Space, or leaving Preview, gives
 * the picked tool back.
 */
export function activeTool(state: PlannerState): ToolId {
  return state.handHeld || state.preview ? "hand" : state.tool;
}

/**
 * The tool in hand by its name: "Camera", "Pointer", "Place", "Brush", "Eraser", or "Select" for
 * any select tool. The options bar starts with it, and the phone's toolbox sheet names it after the
 * mode (docs/planner/screen.md, Toolbox).
 */
export function toolInHandName(state: PlannerState): string {
  const now = activeTool(state);
  if (now === "hand") return "Camera";
  if (now === "pointer") return "Pointer";
  if (now === "place") return "Place";
  if (now === "brush") return "Brush";
  if (now === "eraser") return "Eraser";
  return "Select";
}

/** Whether the Camera is only held (Space), not picked: it shows with a small "held" dot. */
export function isHandHeld(state: PlannerState): boolean {
  return state.handHeld && state.tool !== "hand";
}

/**
 * What the rail's one Tools button shows: the Camera or the Pointer, whichever is in hand (the
 * Camera while Space is held), else the one picked last.
 */
export function railViewTool(state: PlannerState): ViewToolId {
  const now = activeTool(state);
  return now === "hand" || now === "pointer" ? now : state.lastViewTool;
}

/**
 * What a click on the rail's Tools button takes: with the Pointer in hand the Camera, with the
 * Camera in hand the Pointer; with another tool in hand, the one the button shows.
 */
export function railSwap(state: PlannerState): ViewToolId {
  const now = activeTool(state);
  if (now === "pointer") return "hand";
  if (now === "hand") return "pointer";
  return state.lastViewTool;
}

/** A host row is locked (greyed, its eye off) while its "Always on" is unticked. */
export function isLocked(state: PlannerState, rowId: string): boolean {
  return (rowId === "grid" || rowId === "area") && !state.alwaysOn[rowId];
}

/** Whether a layer row shows: not hidden, and not locked. */
export function isVisible(state: PlannerState, rowId: string): boolean {
  return !isLocked(state, rowId) && !state.hidden.includes(rowId);
}

/**
 * A row in the Layers section: a name, an icon, and the map's layer toggles it hides. The host's
 * grid and area rows say which "Always on" tick locks them, and hide no map layer.
 */
export interface LayerRow {
  id: string;
  label: string;
  icon: string;
  /** The map's layer toggles this row hides (RenderableMap ui.layerNames ids). */
  layers: readonly string[];
  host?: HostLayer;
}

/** Which of the host's lines show on the map, from the Grid and Area rows and the mode. */
export interface HostLines {
  /** The grid whose cell lines show (the mode's), or null for none. */
  grid: string | null;
  /** Area lines and labels: every area, only the one under the pointer, or none. */
  areas: "all" | "pointer" | "none";
}

/**
 * What the Grid and Area rows draw (docs/planner/screen.md, How "Always on" works). The Grid row
 * shows the lines of the mode's grid (`grid` in the mode, else `mainGrid`, the map's first) while
 * its "Always on" is ticked and its eye open; unticked, the grid spotlight takes over (it needs the
 * Pointer, so for now no grid). The Area row shows every area while its "Always on" is ticked and its
 * eye open, none with its eye closed, and unticked, only the area under the pointer. A map without
 * the row shows none of its lines.
 */
export function hostLines(
  state: PlannerState,
  rows: readonly LayerRow[],
  mode: { grid?: string } | undefined,
  mainGrid: string | null,
): HostLines {
  const has = (host: HostLayer) => rows.some((r) => r.host === host);
  const grid = has("grid") && isVisible(state, "grid") ? (mode?.grid ?? mainGrid) : null;
  let areas: HostLines["areas"] = "none";
  if (has("area")) {
    if (!state.alwaysOn.area) areas = "pointer";
    else if (isVisible(state, "area")) areas = "all";
  }
  return { grid, areas };
}

/**
 * The map's layer toggles for the viewport: one shows unless a row that hides it is hidden. Toggles
 * no row names stay as the map starts them.
 */
export function mapLayers(
  state: PlannerState,
  rows: readonly LayerRow[],
  defaults: Readonly<Record<string, boolean>>,
): Record<string, boolean> {
  const out = { ...defaults };
  for (const row of rows) {
    if (isVisible(state, row.id)) continue;
    for (const layer of row.layers) out[layer] = false;
  }
  return out;
}
