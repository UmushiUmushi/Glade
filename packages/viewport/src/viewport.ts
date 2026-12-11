// The viewport: shows one map on two canvases, the 2D plan and the 3D scene, one visible at a time,
// with a third over the plan for hover marks. One frame loop draws the 3D scene every frame and
// the plan only when something changed (the hover layer alone when only the pointer moved), and
// counts frames for the FPS readout. The 3D code loads the first time 3D is shown, so the first
// page load stays small. If 3D can't start, or the GPU drops it, the viewport says so
// (GLD-STAGE-001) and shows the plan. It drives both cameras itself (camera-drive): the stage's own
// orbit controls are turned off. In Walk a figure stands on a tile of the map: the one in the middle
// of the view when Walk is picked, or one asked for (stand), and the view sits close behind it.
// Back in Iso (or from the top), the view looks at where the figure stands: at the very spot it
// looked at before, when the figure has not moved.
// It says where north is as the view turns, for the compass. It draws the host's lines too (a
// grid's cell lines and the areas, map-lines): over the plan on the hover layer, on the ground in 3D.
// And it draws the see-through copy that placing or a drag carries (the ghost, one thing or
// several): over the plan, as the map draws each thing, with its footprint outlined, or filled in
// the danger colour where they can't go; in 3D with the overlays, as the map builds each, tinted
// that colour there. And it picks things for
// the tool in hand (pick-things): what the pointer touches, or the nearest within its reach, in
// either view, skipping things whose layer is hidden; it says which thing is under the pointer as
// that changes, and outlines the hovered thing and the selected ones on a canvas over the map. It
// says where the selection shows on screen as that changes (the selection bar floats above it).
// A wheel notch, a zoom step, a turn step, N and Fit glide there over a few frames (camera-glide),
// unless motion is reduced; a drag, fingers and a pinch move the view at once.
// And it marks the cells a paint tool would change, or a stroke under way (cell-marks), on the
// canvas over the map, in either view. And a shape a select tool drags on the ground (shape-marks),
// dashed in the selected colour, in either view, and which things it touches.

import {
  gridDef,
  rectToWorld,
  sameThing,
  unionBox,
  type Bound,
  type Box as WorldBox,
  type Doc,
  type Entity,
  type ThingRef,
} from "@glade/core";
import { gladeError, type GladeError } from "@glade/errors";
import {
  areaAt,
  areaFade,
  DEFAULT_AREA_LOOK,
  edgeAspect,
  edgeLabelHeight,
  edgeLabels,
  labelledBox,
  placeEdgeLabels,
  type AreaLook,
  type MapArea,
  type RenderableMap,
  type WorldToScreen,
} from "@glade/render";
import type { CameraPose, MapScene, PicturePart, SceneLines, ScreenTriangles } from "@glade/three";
import {
  dragCamera,
  headingOf,
  keyTime,
  moveCamera,
  northUp,
  turnCamera,
  turns,
  zoomCamera,
  zoomMiddle,
  zoomRoomOf,
} from "./camera-drive";
import {
  addTurn,
  addZoom,
  blendPlan,
  blendPose,
  fitShare,
  gliding,
  glideStep,
  heldZoomTime,
  NO_GLIDE,
  turnNorth,
  type Glide,
} from "./camera-glide";
import {
  isStill,
  KEY_TURN_DEG_PER_S,
  KEY_ZOOM_PER_S,
  STILL,
  TURN_STEP_DEG,
  ZOOM_STEP,
  type DragKind,
  type Motion,
} from "./camera-input";
import {
  cellBoxes,
  drawCellMarks,
  planQuads,
  sameMarks,
  type CellMarks,
  type Quad,
} from "./cell-marks";
import { lookAt, type Environment } from "./environment";
import {
  densify,
  drawShapeMarks,
  planOutline,
  sameShape,
  thingsTouching,
  type GroundShape,
} from "./shape-marks";
import { createFpsMeter } from "./fps";
import {
  defaultAreaNames,
  drawActiveArea,
  drawEdgeLabels,
  drawFaintAreas,
  drawGridLines,
  faintAreaColor,
  gridColor,
  NO_LINES,
  type MapLines,
} from "./map-lines";
import {
  fitPlanIn,
  NO_ROOM,
  planVisible,
  screenToPlan,
  usableRoom,
  ZOOM_IN_TILES,
  ZOOM_OUT_MARGIN,
  type FitRoom,
  type PlanCamera,
  type Size,
} from "./plan-camera";
import {
  DEFAULT_HIGHLIGHT_LOOK,
  drawHighlights,
  nearestThing,
  PICK_REACH_PX,
  pickReach,
  planShape,
  sameBox,
  selectionBox,
  shownThings,
  thingOf,
  thingShows,
  type HighlightLook,
  type HighlightShapes,
  type LayerThing,
  type Picking,
  type SelectionBox,
} from "./pick-things";
import { tileCentre, tileOf, viewsOf, type CameraKind, type ViewKind } from "./views";

export interface ViewportCanvases {
  plan: HTMLCanvasElement;
  scene: HTMLCanvasElement;
  /**
   * Over the plan: the host's lines (a grid's cell lines and the areas) and what the map marks
   * under the pointer (PlanView.drawHover). Without it the plan shows neither.
   */
  hover?: HTMLCanvasElement;
  /**
   * Over the map in either view: the outlines of the thing under the pointer and of the selected
   * ones, and the cells a paint tool marks. Without it nothing is outlined.
   */
  marks?: HTMLCanvasElement;
}

export interface ViewportDeps {
  requestFrame(run: (now: number) => void): number;
  cancelFrame(id: number): void;
  /** Loads the 3D code (a separate bundle): `() => import("@glade/three")`. */
  load3d(): Promise<{ MapScene: new (canvas: HTMLCanvasElement) => MapScene }>;
  onFps?(fps: number): void;
  onError?(error: GladeError): void;
  /** The view changed by itself (3D lost: back to the plan). */
  onView?(view: ViewKind): void;
  /** Where north is turned to now (`heading()`), each time its whole degree changes. */
  onHeading?(deg: number): void;
  /**
   * The thing under a mouse or a pen as it changes (null: none), while the tool in hand picks
   * things (setPicking): the one a click would pick, outlined in yellow. `at`: where the pointer
   * is then, in CSS px from the map's top left (for its name).
   */
  onHover?(thing: ThingRef | null, at: { x: number; y: number } | null): void;
  /**
   * Where the selection shows on screen as that changes (the view moved, the things or the
   * selection changed): the box round its outlines, in CSS px from the map's top left; null when
   * nothing selected shows (none selected, all hidden, or in 3D all behind the camera).
   */
  onSelectionBox?(box: SelectionBox | null): void;
  /** Makes an empty path for the outlines (the browser's Path2D); tests pass their own. */
  makePath?(): Path2D;
  /**
   * Whether motion is reduced now (the system's setting, or Glade's): zooms, turns and Fit then
   * jump where they go instead of gliding. Asked at each one.
   */
  reduceMotion?(): boolean;
  /**
   * What the page's own parts (its bars and panels, floating over the map) take along each edge
   * of the view, in CSS px, measured as Fit frames the map: while the names along its edges show,
   * Fit shows the map and them in the part of the view they leave free. None when left out.
   */
  fitRoom?(): FitRoom;
}

export type ShownMap = Bound<RenderableMap>;

/**
 * The see-through copy that placing or a drag carries: things of entity layers, each standing where
 * its own fields put it (one for a card in hand; every thing a drag moves), and whether they can't
 * go there (`bad`: drawn in the danger colour).
 */
export interface Ghost {
  things: readonly LayerThing[];
  bad: boolean;
}

/** The colour a ghost takes where it can't go: the theme's danger colour. */
export interface GhostLook {
  bad: string;
}

export const DEFAULT_GHOST_LOOK: GhostLook = { bad: "#d1352b" };

/** How much of the ghost shows in the plan: the map shows through the rest. */
export const GHOST_ALPHA = 0.6;

export type Point3 = [x: number, y: number, z: number];

/**
 * Where the walk view's figure stands: a world point (it stands in the middle of that tile), which
 * way it faces in compass degrees (0 north, 90 east, 180 south, 270 west), and the zoom, as many
 * times nearer than the game's own view (1 when left out; 2 shows half as much, 0.5 twice as much).
 */
export interface WalkSpot {
  x: number;
  y: number;
  facing: number;
  zoom?: number;
}

export interface Viewport {
  /** Show a map and one of its documents; the camera fits the whole map. */
  show(map: ShownMap, doc: Doc): void;
  /** The same map, another document (after an edit). */
  setDoc(doc: Doc): void;
  setView(view: ViewKind): Promise<void>;
  setCamera(camera: CameraKind): void;
  setEnvironment(env: Environment): void;
  setLayers(layers: Record<string, boolean>): void;
  /** Frame the whole map again, gliding there in the view on show (FIT_GLIDE_MS). */
  fit(): void;
  /** The canvas size in CSS pixels, and the screen's pixel ratio. */
  resize(size: Size, dpr: number): void;
  /** The plan's camera, for input and overlays. */
  planCamera(): PlanCamera | null;
  setPlanCamera(cam: PlanCamera): void;
  /**
   * One step of a view drag by (dx, dy) CSS px, ending at `at` (from the canvas's top left).
   * "pan" slides the ground with the pointer, in every view. "turn" turns and tilts the 3D view
   * round its middle; the plan, and 3D from the top, stay north up and don't move.
   */
  drag(kind: DragKind, dx: number, dy: number, at: { x: number; y: number }): void;
  /**
   * Turn north up again (3D; the plan is always north up), keeping the tilt and the zoom: gliding
   * there, the short way round.
   */
  northUp(): void;
  /**
   * Zoom by `factor` (above 1 zooms in) towards `at`, in CSS px from the canvas's top left. At
   * once (a pinch follows the fingers), or with `glide` (a mouse wheel's notch) easing there over
   * GLIDE_MS: notches add up, each moving the target on, and the view eases to a limit and stops.
   */
  zoom(factor: number, at: { x: number; y: number }, glide?: boolean): void;
  /**
   * One zoom step (ZOOM_STEP, 25 %) on the middle of the view, gliding there: in (1) or out (-1).
   * It stops at the same limits as the wheel.
   */
  zoomStep(direction: 1 | -1): void;
  /**
   * One turn step (TURN_STEP_DEG, 45°) of the 3D view round its middle, gliding there: left (1) or
   * right (-1), like the compass's arrows. Steps add up. The plan stays north up.
   */
  turnStep(direction: 1 | -1): void;
  /**
   * Turn the 3D view by `deg` degrees (above 0 turns it left) at once, round its middle, or round
   * the ground under `at` (CSS px from the canvas's top left), which stays there: a two-finger
   * twist. The tilt stays, and the plan stays north up.
   */
  turn(deg: number, at?: { x: number; y: number }): void;
  /**
   * Where north is on screen, in degrees clockwise from straight up (-180 to 180): 0 in the plan.
   */
  heading(): number;
  /**
   * How the camera moves by itself each frame (held keys), until told otherwise. A turn and a zoom
   * glide: the keys move where the view goes, and it eases after. A zoom key's press zooms one
   * step; held past KEY_ZOOM_HOLD_MS it goes on zooming.
   */
  setMotion(motion: Motion): void;
  /** Where the 3D camera is and what it looks at, in 3D units, once 3D is ready. */
  sceneCamera(): { position: Point3; target: Point3 } | null;
  /**
   * Walk, with the figure on the tile at `spot`, facing the way it says: to stand where a
   * reference shot was taken. Before 3D is ready the spot waits for it.
   */
  stand(spot: WalkSpot): void;
  /** Where the walk view's figure stands now (its tile's middle), or null outside Walk. */
  figure(): Required<WalkSpot> | null;
  /** The world point under the pointer in the plan, or null when it leaves. */
  setHover(p: { x: number; y: number } | null): void;
  /**
   * Where the pointer is over the map, in CSS px from its top left, or null when it leaves. In 3D
   * the area under it shows when only that area's lines show (the plan uses `setHover`'s point).
   * A mouse or a pen (not a finger, `pointerType` "touch") also hovers over things, unless `hover`
   * is false (while a drag carries things).
   */
  setPointer(at: { x: number; y: number } | null, pointerType?: string, hover?: boolean): void;
  /**
   * What the tool in hand picks (the things of some entity layers), or null for nothing: the
   * thing under the pointer then follows it (`onHover`).
   */
  setPicking(picking: Picking | null): void;
  /**
   * The thing a press at `at` (CSS px from the map's top left) picks, as `setPicking` says: what the
   * pointer touches on screen, nearest the eye, else the nearest within the reach of a pointer of
   * `pointerType` (8 px, 22 px for a finger). Never one whose layer is hidden. Null for none.
   */
  thingAt(at: { x: number; y: number }, pointerType?: string): ThingRef | null;
  /**
   * The selected things, outlined in blue with a soft glow (the thing under the pointer is
   * outlined in yellow by itself); `look` the outlines' colours and size.
   */
  setSelected(selected: readonly ThingRef[], look?: HighlightLook): void;
  /** Which of the host's lines show: a grid's cell lines, and every area, the pointer's or none. */
  setLines(lines: MapLines): void;
  /** The see-through copy placing or a drag carries, or null for none; `look`: its red. */
  setGhost(ghost: Ghost | null, look?: GhostLook): void;
  /**
   * The cells a paint tool marks, or null for none: outlined in the hover colour (the outlines'
   * look, setSelected), and filled while a stroke lasts. Over the map, in either view.
   */
  setCells(cells: CellMarks | null): void;
  /**
   * A shape a select tool drags on the ground, or null for none: its edge dashed in the selected
   * colour (the outlines' look, setSelected), over the map, in either view.
   */
  setShape(shape: GroundShape | null): void;
  /**
   * The things of `layers` whose footprint a shape on the ground touches, in the document's order:
   * never one whose layer is hidden.
   */
  thingsIn(shape: GroundShape, layers: readonly string[]): ThingRef[];
  /**
   * The map point under a point of the map's box (CSS px from its top left), in world units: in
   * the plan from its camera, in 3D where it touches the ground; null where 3D shows no ground.
   */
  pointAt(at: { x: number; y: number }): { x: number; y: number } | null;
  /** How the areas' lines and labels look: the theme's colours and font, the interface's size. */
  setAreaLook(look: AreaLook): void;
  state(): { view: ViewKind; camera: CameraKind; ready3d: boolean };
  /** Frames drawn so far, and how long the 3D scene's last build took. */
  stats(): { frames: number; build: { ms: number; chunks: number } | null };
  dispose(): void;
}

/** Where the walk view's figure stands (world units) and the zoom (times the game's own). */
type Stance = { x: number; y: number; zoom: number };

/**
 * Fit gliding in the view on show: the plan's camera, the 3D camera's pose, or in Walk the
 * figure's spot and the zoom (it keeps facing the way it does).
 */
type Fitting =
  | { view: "2d"; from: PlanCamera; to: PlanCamera; ms: number }
  | { view: "3d"; from: CameraPose; to: CameraPose; ms: number }
  | { view: "walk"; from: Stance; to: Stance; facing: number; ms: number };

interface State {
  map: ShownMap | null;
  doc: Doc | null;
  view: ViewKind;
  camera: CameraKind;
  env: Environment;
  layers: Record<string, boolean>;
  size: Size;
  dpr: number;
  plan: PlanCamera | null;
  planDirty: boolean;
  /** How wide the map's tiles are, in world units: the zoom stops at a few across the view. */
  tile: number;
  hover: { x: number; y: number } | null;
  /** The layer over the plan (lines and hover marks) needs drawing again. */
  overlayDirty: boolean;
  lines: MapLines;
  areaLook: AreaLook;
  /** A canvas to measure the names along the map's edges on. */
  measure: Pick<CanvasRenderingContext2D, "font" | "measureText"> | null;
  /**
   * Whether the view is as Fit left it: then it follows the names along the edges as they come
   * and go (with every area showing, or not), so they always fit.
   */
  atFit: boolean;
  /** The pointer over the map in CSS px, and whether it moved since 3D last looked under it. */
  pointer: { x: number; y: number } | null;
  pointerMoved: boolean;
  /** The area under the pointer in 3D (while areas show). */
  pointerArea: MapArea | null;
  ghost: Ghost | null;
  ghostLook: GhostLook;
  /** What the tool in hand picks, and where a mouse or a pen is (hover follows it). */
  picking: Picking | null;
  hoverAt: { x: number; y: number } | null;
  /** The thing under it, and whether that needs looking at again (the pointer or the map moved). */
  hovered: ThingRef | null;
  hoverDirty: boolean;
  selected: readonly ThingRef[];
  highlightLook: HighlightLook;
  /** The outlines need drawing again; and whether any are drawn now. */
  marksDirty: boolean;
  marked: boolean;
  /** Where the selection showed on screen when last said (onSelectionBox). */
  selectionBox: SelectionBox | null;
  /** The cells a paint tool marks, and each one's box in the world. */
  cells: CellMarks | null;
  cellBoxes: WorldBox[];
  /** The shape a select tool drags, if any. */
  shape: GroundShape | null;
  /** The 3D view as last seen by the hover and the outlines: they follow it when it moves. */
  sceneView: number[] | null;
  motion: Motion;
  /** How long the zoom keys have been held, in seconds (KEY_ZOOM_HOLD_MS). */
  zoomHeld: number;
  /** The zoom and the turn still to come (camera-glide). */
  glide: Glide;
  /** Fit under way: from where, to where, and for how long so far (ms). */
  fitting: Fitting | null;
  /** Where Walk stands the figure when 3D is ready, if a spot was asked for. */
  spot: WalkSpot | null;
  /**
   * Walk as entered from another 3D view: the ground that view looked at (`at`) and the middle of
   * its tile, where the figure was stood (`tile`), in world units.
   */
  walkFrom: { at: { x: number; y: number }; tile: { x: number; y: number } } | null;
  scene: MapScene | null;
  loading: Promise<MapScene | null> | null;
}

/** Clears a plan canvas and moves its context so one unit is one world unit; null if it can't. */
function worldContext(canvas: HTMLCanvasElement, s: State): CanvasRenderingContext2D | null {
  const ctx = canvas.getContext("2d");
  if (!ctx || !s.plan) return null;
  const { w, h } = s.size;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const k = s.plan.pxPerUnit * s.dpr;
  ctx.setTransform(
    k,
    0,
    0,
    k,
    (w / 2 - s.plan.cx * s.plan.pxPerUnit) * s.dpr,
    (h / 2 - s.plan.cy * s.plan.pxPerUnit) * s.dpr,
  );
  return ctx;
}

/** The plan. */
function drawPlan(canvas: HTMLCanvasElement, s: State): void {
  const plan = s.map?.views.plan;
  if (!plan || !s.map || !s.doc || !s.plan) return;
  const ctx = worldContext(canvas, s);
  if (ctx) plan.draw(ctx, s.doc, s.map, s.layers, planVisible(s.plan, s.size), s.plan.pxPerUnit);
}

/** World units to the plan canvas's device pixels. */
function planScreen(plan: PlanCamera, s: State): WorldToScreen {
  return {
    scale: plan.pxPerUnit * s.dpr,
    ox: (s.size.w / 2 - plan.cx * plan.pxPerUnit) * s.dpr,
    oy: (s.size.h / 2 - plan.cy * plan.pxPerUnit) * s.dpr,
  };
}

/**
 * The grid's lines and the areas that show, over the visible part of the plan: with every area
 * showing, their faint lines and the names along the map's edges, fading as the view closes in;
 * and the area under the pointer, named in its pill.
 */
function drawLines(ctx: CanvasRenderingContext2D, map: ShownMap, plan: PlanCamera, s: State): void {
  const visible = planVisible(plan, s.size);
  const screen = planScreen(plan, s);
  const grid = s.lines.grid;
  if (grid && map.space.grids[grid]) {
    drawGridLines(ctx, map.space, grid, visible, screen, s.dpr, gridColor(map, grid));
  }
  const areas = areaGridOf(map);
  if (!areas || s.lines.areas === "none") return;
  const names = s.lines.areaNames ?? defaultAreaNames;
  if (s.lines.areas === "all") {
    const cell = gridDef(map.space, areas).cell[0];
    const fade = areaFade(visible.w / cell, map.space.bounds.w / cell);
    const u = s.areaLook.unit;
    drawFaintAreas(ctx, map.space, areas, visible, screen, s.dpr, u, faintAreaColor(map), fade);
    const labels = edgeLabels(map.space, areas, names, (t) => edgeAspect(ctx, t, s.areaLook));
    const h = edgeLabelHeight(map.space, areas, labels, 1 / plan.pxPerUnit, u);
    drawEdgeLabels(ctx, placeEdgeLabels(map.space, labels, h), screen, s.dpr, s.areaLook, fade);
  }
  const active = s.hover ? areaAt(map.space, areas, s.hover) : null;
  if (active) {
    drawActiveArea(ctx, active, screen, s.dpr, s.areaLook, names.area(active.column, active.row));
  }
}

/** Where a thing of an entity layer stands, in world units: the box round its footprint. */
export function footprintBox(
  map: ShownMap,
  doc: Doc,
  layer: string,
  thing: Entity,
): WorldBox | null {
  return unionBox(map.locate(map, doc, layer, thing).map((r) => rectToWorld(map.space, r)));
}

/**
 * The ghost over the plan: each thing as the map draws it, see-through, and its footprint outlined;
 * where they can't go, each footprint is filled and outlined in the danger colour. A map that
 * can't draw one thing shows the footprints only.
 */
function drawGhost(ctx: CanvasRenderingContext2D, map: ShownMap, doc: Doc, s: State): void {
  const ghost = s.ghost;
  if (!ghost || !s.plan) return;
  for (const t of ghost.things) drawGhostThing(ctx, map, doc, s, t);
}

/** One thing of the ghost over the plan, see-through, its footprint outlined (or filled). */
function drawGhostThing(
  ctx: CanvasRenderingContext2D,
  map: ShownMap,
  doc: Doc,
  s: State,
  t: LayerThing,
): void {
  const { ghost, plan } = s;
  if (!ghost || !plan) return;
  const px = 1 / plan.pxPerUnit;
  const box = footprintBox(map, doc, t.layer, t.thing);
  const drawThing = map.views.plan?.drawThing;
  ctx.save();
  ctx.globalAlpha = GHOST_ALPHA;
  if (drawThing) drawThing(ctx, doc, map, t.layer, t.thing, plan.pxPerUnit);
  else if (box) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }
  ctx.restore();
  if (!box) return;
  ctx.save();
  if (ghost.bad) {
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = s.ghostLook.bad;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = ghost.bad ? s.ghostLook.bad : "rgba(255,255,255,0.9)";
  ctx.lineWidth = 2 * px;
  ctx.strokeRect(box.x + px, box.y + px, box.w - 2 * px, box.h - 2 * px);
  ctx.restore();
}

/**
 * The layer over the plan: cleared, the host's lines, the map's marks under the pointer, then the
 * ghost placing carries.
 */
function drawOverlay(canvas: HTMLCanvasElement, s: State): void {
  const ctx = worldContext(canvas, s);
  if (!ctx || !s.map || !s.doc || !s.plan) return;
  drawLines(ctx, s.map, s.plan, s);
  const plan = s.map.views.plan;
  if (plan?.drawHover && s.hover) plan.drawHover(ctx, s.doc, s.map, s.hover, s.plan.pxPerUnit);
  drawGhost(ctx, s.map, s.doc, s);
}

/** What the 3D scene draws for the ghost: the things, white or tinted the danger colour. */
function sceneGhostOf(s: State) {
  const g = s.ghost;
  return g ? { things: g.things, tint: g.bad ? s.ghostLook.bad : "#ffffff" } : null;
}

/** Whether two lists of things are the same things of the same layers, in the same order. */
export const sameThings = (a: readonly LayerThing[], b: readonly LayerThing[]) =>
  a === b ||
  (a.length === b.length && a.every((t, i) => t.layer === b[i].layer && t.thing === b[i].thing));

/** Whether two ghosts draw the same: the same things, both good or both bad. */
const sameGhost = (a: Ghost | null, b: Ghost | null) =>
  a === b || (!!a && !!b && a.bad === b.bad && sameThings(a.things, b.things));

/** The map's area grid, if it has one. */
function areaGridOf(map: ShownMap): string | undefined {
  const grid = map.ui.grids?.().areas;
  return grid && map.space.grids[grid] ? grid : undefined;
}

/**
 * The host's lines for the 3D scene: the grid's, and the areas: with every area showing, their
 * faint lines and the names along the edges; and the one under the pointer.
 */
function sceneLinesOf(map: ShownMap, s: State): SceneLines {
  const g = s.lines.grid;
  const grid = g && map.space.grids[g] ? { grid: g, color: gridColor(map, g) } : null;
  const areaGrid = areaGridOf(map);
  if (!areaGrid || s.lines.areas === "none") return { grid, areas: null };
  const all = s.lines.areas === "all" ? { grid: areaGrid, color: faintAreaColor(map) } : null;
  if (!all && !s.pointerArea) return { grid, areas: null };
  const names = s.lines.areaNames ?? defaultAreaNames;
  return { grid, areas: { all, active: s.pointerArea, names, look: s.areaLook } };
}

/** Whether two areas are the same one (both none counts). */
const sameArea = (a: MapArea | null, b: MapArea | null) =>
  a === b || (!!a && !!b && a.column === b.column && a.row === b.row);

/** The middle of a map, in world units. */
function middleOf(map: ShownMap): { x: number; y: number } {
  const b = map.space.bounds;
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
}

/** Walk, with the figure in the middle of the tile at `spot` and the view behind it. */
function standOn(scene: MapScene, map: ShownMap, spot: WalkSpot): void {
  const tile = tileCentre(map, spot);
  const k = scene.scale;
  scene.stage.standAt(tile.x * k, tile.y * k, spot.facing, spot.zoom);
}

/**
 * Walk from the 3D view on show: the figure on the tile in its middle (the ground that view looks
 * at), facing the way it looks. Returns that ground and the tile's middle, in world units.
 */
function standHere(scene: MapScene, map: ShownMap): NonNullable<State["walkFrom"]> {
  const seen = scene.stage.lookedAt();
  const k = scene.scale;
  const at = { x: seen.x / k, y: seen.z / k };
  standOn(scene, map, { ...at, facing: scene.stage.heading() });
  return { at, tile: tileCentre(map, at) };
}

/** How far the figure may be from where it was stood and still not have moved, in world units. */
const STOOD = 1e-6;

/**
 * Leaving Walk: the ground the view left for Walk looked at, in 3D units, while the figure still
 * stands where that put it, so there and back shows the same spot. Null once it has walked, or
 * was stood elsewhere: the view then looks at the figure.
 */
function spotLeft(scene: MapScene, s: State): { x: number; z: number } | null {
  const from = s.walkFrom;
  const walker = scene.stage.walker();
  if (!from || !walker) return null;
  const k = scene.scale;
  const moved = Math.hypot(walker.feet[0] / k - from.tile.x, walker.feet[2] / k - from.tile.y);
  return moved < STOOD ? { x: from.at.x * k, z: from.at.y * k } : null;
}

/** The part of the picture that `room` leaves free, in a view of `size` (PicturePart's terms). */
function freePart(room: FitRoom, size: Size): PicturePart {
  const [w, h] = [Math.max(1, size.w), Math.max(1, size.h)];
  return {
    x0: -1 + (2 * room.left) / w,
    x1: 1 - (2 * room.right) / w,
    y0: -1 + (2 * room.bottom) / h,
    y1: 1 - (2 * room.top) / h,
  };
}

/**
 * Point the 3D camera at the whole map with the chosen preset, in the part of the view the page's
 * parts leave free (`room`, while the names along the edges show); Walk stands the figure on the
 * spot asked for, or in the middle of the map facing north.
 */
function frameScene(scene: MapScene, s: State, room: FitRoom): void {
  if (s.camera === "walk" && s.map) {
    standOn(scene, s.map, s.spot ?? { ...middleOf(s.map), facing: 0 });
    return;
  }
  const world = scene.stage.world;
  const part = freePart(room, s.size);
  scene.stage.frame(s.camera, world, undefined, undefined, part);
  // With the names along the edges: them too, as big as they show once framed.
  for (let i = 0; i < 2 && s.map; i++) {
    const box = fitBox(s.map, s, scene.viewPerPx());
    if (!box) return;
    const k = scene.scale;
    const named = {
      ...world,
      x0: Math.min(world.x0, box.x * k),
      x1: Math.max(world.x1, (box.x + box.w) * k),
      z0: Math.min(world.z0, box.y * k),
      z1: Math.max(world.z1, (box.y + box.h) * k),
    };
    scene.stage.frame(s.camera, named, undefined, undefined, part);
  }
}

function applyLook(scene: MapScene, s: State): void {
  if (!s.map) return;
  const curvature = !!s.map.views.scene?.capabilities.curvature;
  scene.setLook(lookAt(s.map, s.env), { flat: false, curvature });
}

/** The names along the map's edges while every area shows, measured; null when none show. */
function edgeNamesOf(map: ShownMap, s: State) {
  const grid = areaGridOf(map);
  if (!grid || s.lines.areas !== "all") return null;
  const names = s.lines.areaNames ?? defaultAreaNames;
  const ctx = s.measure;
  // Without a canvas to measure on: about as wide as a digit or a capital each, as the font is.
  const aspect = (t: string) => (ctx ? edgeAspect(ctx, t, s.areaLook) : 0.7 * t.length + 0.2);
  return { grid, labels: edgeLabels(map.space, grid, names, aspect) };
}

/**
 * What Fit frames besides the map, in a view showing `perPx` world units a CSS px: the names along
 * its edges, while they show (the box round the map and them); null when they don't.
 */
function fitBox(map: ShownMap, s: State, perPx: number): WorldBox | null {
  const edge = edgeNamesOf(map, s);
  if (!edge) return null;
  const h = edgeLabelHeight(map.space, edge.grid, edge.labels, perPx, s.areaLook.unit);
  return labelledBox(map.space, edge.labels, h);
}

/**
 * The plan at Fit: the whole map, and while the names along its edges show, them too, in the part
 * of the view the page's parts leave free (`room`), so none hides under them.
 */
function planFit(map: ShownMap, s: State, room: FitRoom): PlanCamera {
  let cam = fitPlanIn(map.space.bounds, s.size, room);
  for (let i = 0; i < 3; i++) {
    const box = fitBox(map, s, 1 / cam.pxPerUnit);
    if (!box) break;
    cam = fitPlanIn(box, s.size, room);
  }
  return cam;
}

/** Where a scene's camera is and what it looks at. */
function cameraOf(scene: MapScene): { position: Point3; target: Point3 } {
  const { position } = scene.stage.camera;
  const { target } = scene.stage.controls;
  return {
    position: [position.x, position.y, position.z],
    target: [target.x, target.y, target.z],
  };
}

/** A thing's ref. */
const refOf = (t: LayerThing): ThingRef => ({ layer: t.layer, id: t.thing.id });

/** Whether two lists of numbers are the same, item by item. */
const sameNumbers = (a: number[] | null, b: number[] | null) =>
  a === b || (!!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]));

/**
 * The thing the tool in hand picks at a canvas point, in the view on show: in the Plan by the
 * footprints, in 3D by what the scene draws (nothing until it is ready).
 */
function pickAt(s: State, at: { x: number; y: number }, reach: number): ThingRef | null {
  const { map, doc } = s;
  if (!map || !doc || !s.picking) return null;
  const things = shownThings(map, doc, s.picking.layers, s.layers);
  if (s.view === "2d") {
    const cam = s.plan;
    if (!cam) return null;
    const shapes = things.map((t) => planShape(map, doc, t, cam, s.size));
    const i = nearestThing(at, shapes, reach);
    return i >= 0 ? refOf(things[i]) : null;
  }
  const scene = s.scene;
  if (!scene) return null;
  const shapes = scene.thingShapes(things, { at, radius: reach });
  const i = nearestThing(at, shapes, reach, (x, y, depth) => scene.inFront(x, y, depth));
  return i >= 0 ? refOf(things[i]) : null;
}

/** The marked cells on screen, in the view on show; none before that view can say. */
function cellQuads(s: State): Quad[] {
  if (!s.cells) return [];
  if (s.view === "2d") return s.plan ? planQuads(s.plan, s.size, s.cellBoxes) : [];
  return s.scene ? s.scene.groundBoxes(s.cellBoxes) : [];
}

/**
 * The shape's outline on screen, in the view on show: in 3D on the ground, cut into pieces a tile
 * long so it follows the land (null where a point is behind the camera); none before that view
 * can say.
 */
function shapePoints(s: State): ({ x: number; y: number } | null)[] {
  if (!s.shape) return [];
  if (s.view === "2d") return s.plan ? planOutline(s.plan, s.size, s.shape.outline) : [];
  if (!s.scene) return [];
  const points = densify(s.shape.outline, s.tile);
  return s.scene
    .groundBoxes(points.map((p) => ({ x: p.x, y: p.y, w: 0, h: 0 })))
    .map((q) => (q ? { x: q[0], y: q[1] } : null));
}

/** The highlighted things that are on the map and show: none on a hidden layer. */
function shownHighlights(s: State): { hover: LayerThing | null; selected: LayerThing[] } {
  const { map, doc } = s;
  const shown = (ref: ThingRef | null): LayerThing | null => {
    const thing = ref && map && doc ? thingOf(doc, ref) : null;
    if (!ref || !thing || !map || !doc) return null;
    const t = { layer: ref.layer, thing };
    return thingShows(map, doc, t, s.layers) ? t : null;
  };
  const selected = s.selected.map(shown).filter((t): t is LayerThing => !!t);
  return { hover: s.picking ? shown(s.hovered) : null, selected };
}

/** The outlines' shapes on screen, in the view on show. */
function highlightShapes(s: State): HighlightShapes {
  const { hover, selected } = shownHighlights(s);
  const { map, doc } = s;
  if (!map || !doc) return { hover: null, selected: [] };
  if (s.view === "2d") {
    const cam = s.plan;
    if (!cam) return { hover: null, selected: [] };
    const shape = (t: LayerThing) => planShape(map, doc, t, cam, s.size);
    return { hover: hover && shape(hover), selected: selected.map(shape) };
  }
  if (!s.scene) return { hover: null, selected: [] };
  const shapes = s.scene.thingShapes(hover ? [hover, ...selected] : selected);
  const some = (x: ScreenTriangles | null): x is ScreenTriangles => !!x && x.length > 0;
  if (!hover) return { hover: null, selected: shapes.filter(some) };
  return { hover: shapes[0], selected: shapes.slice(1).filter(some) };
}

export function createViewport(canvases: ViewportCanvases, deps: ViewportDeps): Viewport {
  const s: State = {
    map: null,
    doc: null,
    view: "2d",
    camera: "iso",
    env: { hour: 12 },
    layers: {},
    size: { w: 1, h: 1 },
    dpr: 1,
    plan: null,
    planDirty: true,
    tile: 1,
    hover: null,
    overlayDirty: false,
    lines: NO_LINES,
    areaLook: DEFAULT_AREA_LOOK,
    measure: (canvases.hover ?? canvases.plan).getContext("2d"),
    atFit: false,
    pointer: null,
    pointerMoved: false,
    pointerArea: null,
    ghost: null,
    ghostLook: DEFAULT_GHOST_LOOK,
    picking: null,
    hoverAt: null,
    hovered: null,
    hoverDirty: false,
    selected: [],
    highlightLook: DEFAULT_HIGHLIGHT_LOOK,
    marksDirty: false,
    marked: false,
    selectionBox: null,
    cells: null,
    cellBoxes: [],
    shape: null,
    sceneView: null,
    motion: STILL,
    zoomHeld: 0,
    glide: NO_GLIDE,
    fitting: null,
    spot: null,
    walkFrom: null,
    scene: null,
    loading: null,
  };
  const fps = createFpsMeter();
  let last: number | null = null;
  let frames = 0;
  let frameId: number | null = null;
  let heading = 0;

  /**
   * Tell the page where north is, when its whole degree has changed since last told. Not "by a
   * degree or more": a turn's glide lands less than a degree past its last frame, and the compass
   * stayed at 44° for a step of 45°.
   */
  function reportHeading(): void {
    const now = headingOf(s);
    if (Math.round(now) === Math.round(heading)) return;
    heading = now;
    deps.onHeading?.(now);
  }

  /** Show the canvas of the current view only. */
  function showCanvas(): void {
    canvases.plan.style.visibility = s.view === "2d" ? "visible" : "hidden";
    if (canvases.hover) canvases.hover.style.visibility = s.view === "2d" ? "visible" : "hidden";
    canvases.scene.style.visibility = s.view === "3d" ? "visible" : "hidden";
    // The outlines follow the view on show: drawn again for it.
    s.marksDirty = true;
    s.hoverDirty = true;
  }

  /** Back to the plan with an error, when 3D can't run. */
  function lose3d(cause?: unknown): void {
    deps.onError?.(gladeError("GLD-STAGE-001", { cause }));
    stopGliding();
    s.view = "2d";
    s.planDirty = true;
    showCanvas();
    deps.onView?.("2d");
  }

  /** Make the 3D scene the first time it is needed, with everything the viewport already has. */
  async function ensureScene(): Promise<MapScene | null> {
    if (s.scene) return s.scene;
    s.loading ??= (async () => {
      try {
        const { MapScene: Scene } = await deps.load3d();
        const scene = new Scene(canvases.scene);
        // The viewport moves the camera itself, the same way in 2D and 3D.
        scene.stage.controls.enabled = false;
        canvases.scene.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          lose3d();
        });
        s.scene = scene;
        syncScene(true);
        return scene;
      } catch (cause) {
        lose3d(cause);
        return null;
      }
    })();
    return s.loading;
  }

  /**
   * What the page's parts take along each edge of the view, as Fit keeps the names along the
   * map's edges clear of it now. None while the names don't show: then Fit takes the whole view.
   */
  function fitRoom(): FitRoom {
    if (!s.map || !edgeNamesOf(s.map, s)) return NO_ROOM;
    return usableRoom(deps.fitRoom?.() ?? NO_ROOM, s.size);
  }

  /** A move of the camera: the view is no longer as Fit left it. */
  function moved<T>(move: () => T): T {
    s.atFit = false;
    return move();
  }

  /** Tell the 3D scene which of the host's lines show. */
  function syncLines(): void {
    if (s.scene && s.map) s.scene.setLines(sceneLinesOf(s.map, s));
  }

  /** In 3D, while areas show: the area under the pointer, once it moved. */
  function followPointer(scene: MapScene): void {
    if (!s.pointerMoved || s.lines.areas === "none" || !s.map) return;
    s.pointerMoved = false;
    const grid = areaGridOf(s.map);
    const at = s.pointer && grid ? scene.pickAt(s.pointer.x, s.pointer.y) : null;
    const area = at && grid ? areaAt(s.map.space, grid, at) : null;
    if (sameArea(area, s.pointerArea)) return;
    s.pointerArea = area;
    syncLines();
  }

  /** Bring the scene up to date: size, map, document, layers, look and (when asked) the camera. */
  function syncScene(reframe: boolean): void {
    const scene = s.scene;
    if (!scene || !s.map || !s.doc) return;
    // The renderer applies the pixel ratio itself: it takes CSS pixels.
    scene.stage.resize(s.size.w, s.size.h);
    scene.setMap(s.map);
    scene.setDoc(s.doc);
    scene.setLayers(s.layers);
    applyLook(scene, s);
    scene.setLines(sceneLinesOf(s.map, s));
    scene.setGhost(sceneGhostOf(s));
    // The 3D view zooms between the same limits as the plan, in its own units.
    scene.stage.zoomLimits = {
      margin: ZOOM_OUT_MARGIN,
      tiles: ZOOM_IN_TILES,
      tile: s.tile * scene.scale,
    };
    if (reframe) frameScene(scene, s, fitRoom());
  }

  /** The thing under a mouse or a pen, looked at again when it or the map moved. */
  function followHover(): void {
    if (!s.hoverDirty) return;
    s.hoverDirty = false;
    const now = s.picking && s.hoverAt ? pickAt(s, s.hoverAt, PICK_REACH_PX) : null;
    if (sameThing(now, s.hovered)) return;
    s.hovered = now;
    s.marksDirty = true;
    deps.onHover?.(now, now && s.hoverAt ? { ...s.hoverAt } : null);
  }

  /** Says where the selection shows, when that changed. */
  function reportSelection(selected: HighlightShapes["selected"]): void {
    const box = selectionBox(selected);
    if (sameBox(box, s.selectionBox)) return;
    s.selectionBox = box;
    deps.onSelectionBox?.(box && { ...box });
  }

  /** The outlines, drawn again when they or the map moved, and where the selection shows. */
  function drawMarks(): void {
    if (!s.marksDirty) return;
    const canvas = canvases.marks;
    if (!canvas && !deps.onSelectionBox) return;
    s.marksDirty = false;
    const shapes = highlightShapes(s);
    reportSelection(shapes.selected);
    if (!canvas) return;
    const outlined = !!shapes.hover?.length || shapes.selected.length > 0;
    const cells = s.cells && s.cells.cells.length ? s.cells : null;
    const any = outlined || !!cells || !!s.shape;
    if (!any && !s.marked) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (outlined) drawHighlights(ctx, shapes, s.highlightLook, s.dpr, deps.makePath);
    // Over the outlines: those cut their things' insides out of what is under them.
    if (cells) drawCellMarks(ctx, cells, cellQuads(s), s.highlightLook, s.dpr, deps.makePath);
    if (s.shape) drawShapeMarks(ctx, shapePoints(s), s.highlightLook, s.dpr, deps.makePath);
    s.marked = any;
  }

  /** In 3D, the hover and the outlines follow the camera: looked at again when it moved. */
  function followSceneView(scene: MapScene): void {
    if (!s.picking && !s.marked && !s.selected.length && !s.cells && !s.shape) return;
    const view = scene.viewKey();
    if (sameNumbers(view, s.sceneView)) return;
    s.sceneView = view;
    s.hoverDirty = true;
    s.marksDirty = true;
  }

  /** Whether motion is reduced now: zooms, turns and Fit jump where they go. */
  const reduced = () => !!deps.reduceMotion?.();

  /** Drop the glides under way: the view, the map or the camera changed under them. */
  function stopGliding(): void {
    s.glide = NO_GLIDE;
    s.fitting = null;
  }

  /** One zoom step on the middle of the view: gliding there, unless motion is reduced. */
  function zoomStep(direction: 1 | -1): void {
    s.fitting = null;
    s.atFit = false;
    const factor = ZOOM_STEP ** direction;
    if (reduced()) zoomMiddle(s, factor);
    else s.glide = addZoom(s.glide, factor, null, zoomRoomOf(s));
  }

  /**
   * `dt` seconds of the held keys: they slide the view (in Walk, walk the figure) at once, and
   * move where a turn and a zoom glide to; with motion reduced they turn and zoom at once. A zoom
   * key zooms by itself only once held past KEY_ZOOM_HOLD_MS: its press zoomed one step.
   */
  function holdKeys(dt: number): void {
    const m = s.motion;
    if (isStill(m)) return;
    const t = keyTime(dt);
    const zoomFor = m.zoom ? heldZoomTime(s.zoomHeld, t) : 0;
    if (m.zoom) s.zoomHeld += t;
    const zoom = KEY_ZOOM_PER_S ** (m.zoom * zoomFor);
    if (reduced()) {
      moveCamera(s, { ...m, zoom: 0 }, t);
      if (zoomFor) zoomMiddle(s, zoom);
      return;
    }
    moveCamera(s, { ...m, turn: 0, zoom: 0 }, t);
    if (m.turn && turns(s)) s.glide = addTurn(s.glide, m.turn * KEY_TURN_DEG_PER_S * t);
    if (zoomFor) s.glide = addZoom(s.glide, zoom, null, zoomRoomOf(s));
  }

  /** `dt` seconds of the glides under way: the zoom and the turn, and Fit. */
  function glideOn(dt: number): void {
    if (!(dt > 0)) return;
    if (gliding(s.glide)) {
      const step = glideStep(s.glide, dt);
      s.glide = step.rest;
      if (step.zoom && step.at) zoomCamera(s, Math.exp(step.zoom), step.at);
      else if (step.zoom) zoomMiddle(s, Math.exp(step.zoom));
      if (step.turn) turnCamera(s, step.turn);
      if (step.north) northUp(s);
    }
    const fitting = s.fitting;
    if (!fitting) return;
    fitting.ms += dt * 1000;
    const share = fitShare(fitting.ms);
    if (share >= 1) s.fitting = null;
    if (fitting.view === "2d") {
      s.plan = share >= 1 ? fitting.to : blendPlan(fitting.from, fitting.to, share);
      s.planDirty = true;
    } else if (s.scene && fitting.view === "3d") {
      // The last step is Fit itself, to the very spot.
      if (share >= 1) frameScene(s.scene, s, fitRoom());
      else s.scene.stage.setPose(blendPose(fitting.from, fitting.to, share));
    } else if (s.scene && s.map && fitting.view === "walk") {
      const { from, to, facing } = fitting;
      const at = (a: number, b: number) => a + (b - a) * share;
      const spot = { x: at(from.x, to.x), y: at(from.y, to.y), facing };
      const zoom = from.zoom * (to.zoom / from.zoom) ** share;
      // On the way the figure glides over the ground; it lands in the middle of its tile.
      if (share >= 1) standOn(s.scene, s.map, { ...spot, zoom: to.zoom });
      else s.scene.stage.standAt(spot.x * s.scene.scale, spot.y * s.scene.scale, facing, zoom);
    }
  }

  function loop(now: number): void {
    const dt = last === null ? 0 : (now - last) / 1000;
    last = now;
    holdKeys(dt);
    glideOn(dt);
    if (s.view === "3d" && s.scene) {
      followPointer(s.scene);
      s.scene.render(dt);
      followSceneView(s.scene);
      frames++;
    } else if (s.view === "2d" && (s.planDirty || s.overlayDirty)) {
      if (s.planDirty) {
        s.hoverDirty = true;
        s.marksDirty = true;
      }
      if (s.planDirty) drawPlan(canvases.plan, s);
      // The lines and hover marks follow the plan's camera, so they redraw with it.
      if (canvases.hover) drawOverlay(canvases.hover, s);
      s.planDirty = false;
      s.overlayDirty = false;
      frames++;
    }
    followHover();
    drawMarks();
    reportHeading();
    const reading = fps.frame(now);
    if (reading !== null) deps.onFps?.(reading);
    frameId = deps.requestFrame(loop);
  }
  frameId = deps.requestFrame(loop);

  const viewport: Viewport = {
    show(map, doc) {
      // A spot to stand on belongs to its map.
      if (s.map && s.map !== map) s.spot = null;
      stopGliding();
      s.map = map;
      s.doc = doc;
      s.pointerArea = null;
      s.cellBoxes = s.cells ? cellBoxes(map.space, s.cells) : [];
      s.layers = Object.fromEntries(map.ui.layerNames().map((l) => [l.id, l.default]));
      s.tile = tileOf(map);
      s.plan = planFit(map, s, fitRoom());
      s.atFit = true;
      s.planDirty = true;
      if (!viewsOf(map).includes(s.view)) s.view = viewsOf(map)[0] ?? "2d";
      showCanvas();
      syncScene(true);
    },
    setDoc(doc) {
      s.doc = doc;
      s.planDirty = true;
      s.hoverDirty = true;
      s.marksDirty = true;
      s.scene?.setDoc(doc);
    },
    async setView(view) {
      if (!s.map || !viewsOf(s.map).includes(view)) return;
      if (view !== s.view) stopGliding();
      s.view = view;
      s.planDirty = true;
      showCanvas();
      if (view === "3d") await ensureScene();
    },
    setCamera(camera) {
      if (camera !== s.camera) {
        stopGliding();
        s.atFit = false;
      }
      s.camera = camera;
      const scene = s.scene;
      if (!scene || !s.map) return;
      if (camera !== "walk") {
        scene.stage.switchPreset(camera, spotLeft(scene, s) ?? undefined);
        s.walkFrom = null;
      } else if (!scene.stage.walking) s.walkFrom = standHere(scene, s.map);
    },
    setEnvironment(env) {
      s.env = env;
      if (s.scene) applyLook(s.scene, s);
      s.planDirty = true;
    },
    setLayers(layers) {
      s.layers = layers;
      s.scene?.setLayers(layers);
      s.planDirty = true;
      s.hoverDirty = true;
      s.marksDirty = true;
    },
    fit() {
      stopGliding();
      const glide = !reduced();
      const room = fitRoom();
      s.atFit = true;
      if (s.map) {
        // The view on show glides there; the other one is there at once.
        const to = planFit(s.map, s, room);
        if (glide && s.view === "2d" && s.plan) s.fitting = { view: "2d", from: s.plan, to, ms: 0 };
        else s.plan = to;
      }
      s.planDirty = true;
      if (!s.scene || !s.map) return;
      // Walk keeps its facing and goes to the middle of the map (the selection, once there is one),
      // at the game's own zoom.
      if (s.camera === "walk") {
        s.spot = null;
        const facing = s.scene.stage.heading();
        const walker = s.scene.stage.walker();
        const to = { ...middleOf(s.map), zoom: 1 };
        if (glide && s.view === "3d" && walker) {
          const k = s.scene.scale;
          const from = { x: walker.feet[0] / k, y: walker.feet[2] / k, zoom: walker.zoom };
          s.fitting = { view: "walk", from, to, facing, ms: 0 };
        } else standOn(s.scene, s.map, { ...to, facing });
        return;
      }
      const scene = s.scene;
      const stage = scene.stage;
      const to =
        glide && s.view === "3d" ? stage.framed(s.camera, () => frameScene(scene, s, room)) : null;
      if (to) s.fitting = { view: "3d", from: stage.pose(), to, ms: 0 };
      else frameScene(scene, s, room);
    },
    resize(size, dpr) {
      const first = s.size.w <= 1;
      s.size = size;
      s.dpr = dpr;
      canvases.plan.width = Math.max(1, Math.round(size.w * dpr));
      canvases.plan.height = Math.max(1, Math.round(size.h * dpr));
      for (const c of [canvases.hover, canvases.marks]) {
        if (!c) continue;
        c.width = canvases.plan.width;
        c.height = canvases.plan.height;
      }
      // A canvas is cleared when its size is set: the outlines are drawn again.
      s.marked = false;
      s.marksDirty = true;
      s.hoverDirty = true;
      if (first && s.map) s.plan = planFit(s.map, s, fitRoom());
      s.scene?.stage.resize(size.w, size.h);
      s.planDirty = true;
    },
    planCamera: () => s.plan,
    setPlanCamera(cam) {
      stopGliding();
      s.plan = cam;
      s.atFit = false;
      s.planDirty = true;
    },
    drag(kind, dx, dy, at) {
      // A drag takes the view from Fit where it is; a zoom or a turn goes on gliding.
      s.fitting = null;
      moved(() => dragCamera(s, kind, dx, dy, at));
    },
    northUp() {
      s.fitting = null;
      s.atFit = false;
      if (reduced() || !turns(s)) northUp(s);
      else s.glide = turnNorth(s.glide, headingOf(s));
    },
    zoom(factor, at, glide = false) {
      s.fitting = null;
      s.atFit = false;
      if (glide && !reduced()) s.glide = addZoom(s.glide, factor, at, zoomRoomOf(s));
      else zoomCamera(s, factor, at);
    },
    zoomStep,
    turnStep(direction) {
      if (!turns(s)) return;
      s.fitting = null;
      s.atFit = false;
      const deg = direction * TURN_STEP_DEG;
      if (reduced()) turnCamera(s, deg);
      else s.glide = addTurn(s.glide, deg);
    },
    turn(deg, at) {
      s.fitting = null;
      moved(() => turnCamera(s, deg, at));
    },
    heading: () => headingOf(s),
    setMotion(motion) {
      const pressed = motion.zoom !== 0 && motion.zoom !== s.motion.zoom;
      s.motion = motion;
      if (!isStill(motion)) {
        s.fitting = null;
        s.atFit = false;
      }
      if (!motion.zoom || pressed) s.zoomHeld = 0;
      if (pressed) zoomStep(motion.zoom > 0 ? 1 : -1);
    },
    sceneCamera: () => (s.scene ? cameraOf(s.scene) : null),
    stand(spot) {
      stopGliding();
      s.atFit = false;
      s.spot = { ...spot };
      s.camera = "walk";
      if (s.scene && s.map) standOn(s.scene, s.map, spot);
    },
    figure() {
      const walker = s.scene?.stage.walker();
      if (!s.scene || !walker) return null;
      const k = s.scene.scale;
      const { feet, facing, zoom } = walker;
      // To a millionth: the camera's maths leaves crumbs (facing 359.9999999 for north).
      const round = (v: number) => Math.round(v * 1e6) / 1e6;
      return {
        x: round(feet[0] / k),
        y: round(feet[2] / k),
        facing: round(facing) % 360,
        zoom: round(zoom),
      };
    },
    setHover(p) {
      const same = p && s.hover ? p.x === s.hover.x && p.y === s.hover.y : p === s.hover;
      if (same) return;
      s.hover = p ? { x: p.x, y: p.y } : null;
      s.overlayDirty = true;
    },
    setPointer(at, pointerType = "mouse", hover = true) {
      s.pointer = at ? { x: at.x, y: at.y } : null;
      s.pointerMoved = true;
      // A finger shows no hover: it is only where it is while it presses.
      s.hoverAt = at && hover && pointerType !== "touch" ? { x: at.x, y: at.y } : null;
      s.hoverDirty = true;
    },
    setPicking(picking) {
      s.picking = picking ? { layers: [...picking.layers] } : null;
      s.hoverDirty = true;
    },
    thingAt(at, pointerType = "mouse") {
      return pickAt(s, at, pickReach(pointerType));
    },
    setSelected(selected, look = s.highlightLook) {
      s.selected = selected.map((r) => ({ layer: r.layer, id: r.id }));
      s.highlightLook = { ...look };
      s.marksDirty = true;
    },
    setLines(lines) {
      const now = s.lines;
      const same =
        now.grid === lines.grid && now.areas === lines.areas && now.areaNames === lines.areaNames;
      if (same) return;
      const named = !!s.map && !!edgeNamesOf(s.map, s);
      s.lines = { ...lines };
      s.pointerMoved = true;
      s.overlayDirty = true;
      syncLines();
      // As Fit left it, the view makes room for the names along the edges, or gives it back.
      if (s.atFit && s.map && named !== !!edgeNamesOf(s.map, s)) {
        s.fitting = null;
        const room = fitRoom();
        s.plan = planFit(s.map, s, room);
        s.planDirty = true;
        if (s.scene && s.camera !== "walk") frameScene(s.scene, s, room);
      }
    },
    setGhost(ghost, look = s.ghostLook) {
      if (sameGhost(ghost, s.ghost) && look.bad === s.ghostLook.bad) return;
      s.ghost = ghost ? { things: [...ghost.things], bad: ghost.bad } : null;
      s.ghostLook = { ...look };
      s.overlayDirty = true;
      s.scene?.setGhost(sceneGhostOf(s));
    },
    setShape(shape) {
      if (sameShape(shape, s.shape)) return;
      s.shape = shape ? { outline: shape.outline.map((p) => ({ x: p.x, y: p.y })) } : null;
      s.marksDirty = true;
    },
    thingsIn(shape, layers) {
      if (!s.map || !s.doc) return [];
      return thingsTouching(s.map, s.doc, layers, s.layers, shape);
    },
    setCells(cells) {
      if (sameMarks(cells, s.cells)) return;
      s.cells = cells ? { ...cells, cells: [...cells.cells] } : null;
      s.cellBoxes = cells && s.map ? cellBoxes(s.map.space, cells) : [];
      s.marksDirty = true;
    },
    pointAt(at) {
      if (s.view === "3d") return s.scene ? s.scene.pickAt(at.x, at.y) : null;
      return s.plan ? screenToPlan(s.plan, s.size, at) : null;
    },
    setAreaLook(look) {
      const now = s.areaLook;
      const keys = Object.keys(look) as (keyof AreaLook)[];
      if (keys.every((k) => now[k] === look[k])) return;
      s.areaLook = { ...look };
      s.overlayDirty = true;
      syncLines();
    },
    state: () => ({ view: s.view, camera: s.camera, ready3d: !!s.scene }),
    stats: () => ({ frames, build: s.scene ? { ...s.scene.lastBuild } : null }),
    dispose() {
      if (frameId !== null) deps.cancelFrame(frameId);
      frameId = null;
      s.scene?.stage.renderer.dispose();
    },
  };
  return viewport;
}
