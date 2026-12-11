// <MapViewport>: the viewport as a React component. It fills its parent, keeps the canvases sized
// to it, passes each prop on to the viewport as it changes, tells it where the pointer is over
// the plan, for the map's hover marks, and moves the camera with the mouse, the trackpad and the
// keys (use-camera-input). The planner draws its controls over it; the viewport draws only the map
// and the host's lines it is asked for, the areas in the colours and font of the theme round it,
// and the see-through copy placing carries (`ghost`), red in the theme's danger colour where it
// can't go. A tool that takes clicks gets the left button's (`onClick`, with the keys held) and the
// map point under the pointer in either view (`onMapPoint`). A tool that picks things (`picking`)
// has the thing under the pointer outlined in yellow and named (`onHover`); the selected things
// are outlined in blue (`selected`), on a canvas of their own over the map, and `onSelectionBox`
// hears where they show as the view or the things move. A paint tool's cells (`cells`: what a
// press would change, or a stroke under way) are outlined in the hover colour on that canvas too,
// and so is a select tool's shape on the ground (`shape`), its edge dashed in the selected colour.
// Zooms, turns and Fit glide, unless the system or `reduceMotion` asks for less motion.

import type { Doc, ThingRef } from "@glade/core";
import type { GladeError } from "@glade/errors";
import { DEFAULT_AREA_LOOK, type AreaLook } from "@glade/render";
import type { CellMarks } from "./cell-marks";
import { useEffect, useLayoutEffect, useRef, type MouseEvent, type RefObject } from "react";
import type { Environment } from "./environment";
import { NO_LINES, type MapLines } from "./map-lines";
import {
  DEFAULT_HIGHLIGHT_LOOK,
  type HighlightLook,
  type Picking,
  type SelectionBox,
} from "./pick-things";
import { NO_ROOM, screenToPlan, type FitRoom } from "./plan-camera";
import type { GroundShape } from "./shape-marks";
import { useCameraInput, type ClickKeys, type ThingDrag } from "./use-camera-input";
import type { CameraKind, ViewKind } from "./views";
import {
  createViewport,
  DEFAULT_GHOST_LOOK,
  type Ghost,
  type GhostLook,
  type ShownMap,
  type Viewport,
  type ViewportCanvases,
  type ViewportDeps,
} from "./viewport";

export interface MapViewportProps {
  map: ShownMap;
  doc: Doc;
  view: ViewKind;
  camera: CameraKind;
  environment: Environment;
  layers?: Record<string, boolean>;
  /** The host's lines that show: a grid's cell lines and the areas. None when left out. */
  lines?: MapLines;
  /**
   * What the page's own parts (its bars and panels, floating over the map) take along each edge of
   * the map's box, in CSS px, measured on that box as Fit frames the map: while the names along
   * its edges show, Fit shows the map and them in the part the parts leave free. None when left out.
   */
  fitRoom?: (map: HTMLElement) => FitRoom;
  /**
   * Whether the Hand is in hand: a left drag slides the ground, in the plan and in 3D, and the
   * cursor is an open hand. Off, a left drag is the tool's. A middle drag slides and a right drag
   * turns either way.
   */
  handDrag?: boolean;
  /** Whether the camera's keys work (W A S D, the arrows, Q, E, + and -). On unless false. */
  cameraKeys?: boolean;
  /**
   * Settings → Reduce motion: zooms, turns and Fit jump where they go instead of gliding, as they
   * do when the system asks for less motion.
   */
  reduceMotion?: boolean;
  /** What the map shows, for screen readers: "Island, 3D view". */
  label: string;
  onFps?: (fps: number) => void;
  onError?: (error: GladeError) => void;
  onView?: (view: ViewKind) => void;
  /** Where north is on screen, in degrees clockwise from up, as the view turns (the compass). */
  onHeading?: (deg: number) => void;
  /** The viewport, once made, for input and overlays. */
  onReady?: (viewport: Viewport) => void;
  /** The map point under the pointer in the plan (2D), or null when it leaves or in 3D. */
  onPointer?: (p: { x: number; y: number } | null) => void;
  /**
   * A right click on the map, at a point in CSS px from its top left: a right press that moved
   * less than a drag (the actions menu opens there). A right drag turns the view instead.
   */
  onRightClick?: (at: { x: number; y: number }) => void;
  /**
   * A left click or a tap on the map, at a point in CSS px from its top left, with the keys held:
   * for a tool that takes clicks (a carried thing is put down, a thing is selected). With it, a
   * left drag or one finger slides the map once it has moved a drag's length.
   */
  onClick?: (at: { x: number; y: number }, pointerType: string, keys: ClickKeys) => void;
  /**
   * A left press of a mouse or a pen that has moved a drag's length, with `onClick`: asked with
   * where the press went down (CSS px from the map's top left), the pointer's type and the keys
   * held then. It gives what hears a drag the tool takes (the Pointer's drag on the selection, a
   * paint tool's stroke: it follows the pointer, is let go, or cancelled by Esc or a right press),
   * or null: the drag slides the map. While such a drag lasts nothing is outlined or named under
   * it, and the cursor is the one it asks for, else four arrows.
   */
  onThingDrag?: (
    from: { x: number; y: number },
    pointerType: string,
    keys: ClickKeys,
  ) => ThingDrag | null;
  /**
   * What the tool in hand picks (the things of some entity layers), or null (or left out) for
   * nothing: the thing under a mouse or a pen is then outlined in yellow, and `onHover` hears it.
   */
  picking?: Picking | null;
  /**
   * The thing under a mouse or a pen as it changes, while `picking`, or null; `at` is where the
   * pointer was then, in CSS px from the map's top left (for its name).
   */
  onHover?: (thing: ThingRef | null, at: { x: number; y: number } | null) => void;
  /** The selected things, outlined in blue with a soft glow. None when left out. */
  selected?: readonly ThingRef[];
  /**
   * Where the selected things show, as that changes: the box round their outlines in CSS px from
   * the map's top left, or null when none shows.
   */
  onSelectionBox?: (box: SelectionBox | null) => void;
  /**
   * The map point under the pointer, in world units, in the plan or in 3D (where it touches the
   * ground), as it moves; null when it leaves the map or points at no ground. `at` is where the
   * pointer is, in CSS px from the map's top left (null when it left).
   */
  onMapPoint?: (p: { x: number; y: number } | null, at: { x: number; y: number } | null) => void;
  /** The see-through copy placing carries, or null (or left out) for none. */
  ghost?: Ghost | null;
  /**
   * The cells a paint tool marks, or null (or left out) for none: outlined in the hover colour,
   * and filled while a stroke lasts.
   */
  cells?: CellMarks | null;
  /**
   * A select tool's shape on the ground while it is dragged, or null (or left out) for none: its
   * edge dashed in the selected colour.
   */
  shape?: GroundShape | null;
  /** The cursor over the map when the view is not dragged and the Hand is not in hand. */
  cursor?: string;
  /** Loads the 3D code; tests pass their own. */
  load3d?: ViewportDeps["load3d"];
}

/** The map's box. Touches are the map's too: the page behind does not scroll or zoom with them. */
const boxStyle = {
  position: "relative",
  width: "100%",
  height: "100%",
  overflow: "hidden",
  touchAction: "none",
} as const;
const canvasStyle = { position: "absolute", inset: 0, width: "100%", height: "100%" } as const;
const hoverStyle = { ...canvasStyle, pointerEvents: "none" } as const;

/**
 * A middle press and a right press are the map's, not the browser's: no scrolling starts and no
 * menu opens (a middle drag slides, a right drag turns, a right click is the actions menu's).
 */
const ownPresses = {
  onMouseDown: (e: MouseEvent) => {
    if (e.button === 1) e.preventDefault();
  },
  onContextMenu: (e: MouseEvent) => e.preventDefault(),
};

/** The callbacks, kept fresh without remaking the viewport each render. */
function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}

/** The world point under the pointer, in the plan, or null before the plan has a camera. */
function planPoint(e: React.PointerEvent<HTMLElement>, vp: Viewport | null) {
  const cam = vp?.planCamera();
  if (!cam) return null;
  const r = e.currentTarget.getBoundingClientRect();
  const at = { x: e.clientX - r.left, y: e.clientY - r.top };
  return screenToPlan(cam, { w: r.width, h: r.height }, at);
}

/**
 * The pointer over the map: the hover marks follow its map point, and so does onPointer (in 2D);
 * in 3D the area under it is picked from its point on the canvas. onMapPoint hears the map point
 * in either view.
 */
function usePointerAt(viewport: RefObject<Viewport | null>, latest: RefObject<MapViewportProps>) {
  const at = (p: { x: number; y: number } | null) => {
    const vp = viewport.current;
    vp?.setHover(p);
    latest.current.onPointer?.(p && vp?.state().view === "2d" ? p : null);
  };
  return {
    /** The pointer moved; `hover` false while a drag carries things: nothing is outlined. */
    move(e: React.PointerEvent<HTMLElement>, hover = true) {
      at(planPoint(e, viewport.current));
      const canvas = canvasPoint(e);
      viewport.current?.setPointer(canvas, e.pointerType, hover);
      const onMapPoint = latest.current.onMapPoint;
      if (onMapPoint) onMapPoint(viewport.current?.pointAt(canvas) ?? null, canvas);
    },
    leave() {
      at(null);
      viewport.current?.setPointer(null);
      latest.current.onMapPoint?.(null, null);
    },
  };
}

/** How the outlines look: Glade's own colours, as big as one interface pixel round the map. */
export function highlightLookOf(el: Element): HighlightLook {
  const unit = parseFloat(getComputedStyle(el).getPropertyValue("--u"));
  return { ...DEFAULT_HIGHLIGHT_LOOK, unit: unit > 0 ? unit : DEFAULT_HIGHLIGHT_LOOK.unit };
}

/** The colour a ghost takes where it can't go: the theme's danger colour round the map. */
export function ghostLookOf(el: Element): GhostLook {
  const bad = getComputedStyle(el).getPropertyValue("--danger").trim();
  return { bad: bad || DEFAULT_GHOST_LOOK.bad };
}

/** Where the pointer is over the map, in CSS px from its top left. */
function canvasPoint(e: React.PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

/**
 * How the areas look, from the theme round the map (its CSS custom properties): the selected
 * colour for the line and the label's text, the one dark fill for the label, the interface font
 * and its strong weight, and one interface pixel. Glade's defaults where the theme has none.
 */
export function areaLookOf(el: Element): AreaLook {
  const css = getComputedStyle(el);
  const read = (name: string) => css.getPropertyValue(name).trim();
  const unit = parseFloat(read("--u"));
  return {
    line: read("--selected") || DEFAULT_AREA_LOOK.line,
    fill: read("--strong") || DEFAULT_AREA_LOOK.fill,
    font: read("--font-ui") || DEFAULT_AREA_LOOK.font,
    weight: read("--weight-strong") || DEFAULT_AREA_LOOK.weight,
    unit: unit > 0 ? unit : DEFAULT_AREA_LOOK.unit,
  };
}

/** Whether the system asks for less motion. */
function systemReducesMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * What the viewport needs of the page: its frames, the 3D code, the props' callbacks, and the room
 * the page's parts take round the map's box (`box`).
 */
function pageDeps(
  latest: RefObject<MapViewportProps>,
  box: RefObject<HTMLElement | null>,
): ViewportDeps {
  return {
    reduceMotion: () => !!latest.current.reduceMotion || systemReducesMotion(),
    requestFrame: (run) => requestAnimationFrame(run),
    cancelFrame: (id) => cancelAnimationFrame(id),
    load3d: () => (latest.current.load3d ?? (() => import("@glade/three")))(),
    onFps: (fps) => latest.current.onFps?.(fps),
    onError: (e) => latest.current.onError?.(e),
    onView: (v) => latest.current.onView?.(v),
    onHeading: (deg) => latest.current.onHeading?.(deg),
    onHover: (thing, at) => latest.current.onHover?.(thing, at),
    onSelectionBox: (at) => latest.current.onSelectionBox?.(at),
    fitRoom: () => {
      const { fitRoom } = latest.current;
      return fitRoom && box.current ? fitRoom(box.current) : NO_ROOM;
    },
  };
}

/** Passes each prop on to the viewport when it changes. */
function useViewportProps(viewport: RefObject<Viewport | null>, props: MapViewportProps) {
  useEffect(() => viewport.current?.show(props.map, props.doc), [props.map]); // eslint-disable-line react-hooks/exhaustive-deps -- a new document alone is setDoc below
  useEffect(() => viewport.current?.setDoc(props.doc), [viewport, props.doc]);
  useEffect(() => void viewport.current?.setView(props.view), [viewport, props.view, props.map]);
  useEffect(() => viewport.current?.setCamera(props.camera), [viewport, props.camera]);
  useEffect(
    () => viewport.current?.setEnvironment(props.environment),
    [viewport, props.environment],
  );
  useEffect(() => {
    if (props.layers) viewport.current?.setLayers(props.layers);
  }, [viewport, props.layers]);
  useEffect(() => viewport.current?.setLines(props.lines ?? NO_LINES), [viewport, props.lines]);
  const layers = props.picking?.layers.join("\n");
  useEffect(
    () =>
      viewport.current?.setPicking(layers === undefined ? null : { layers: layers.split("\n") }),
    [viewport, layers],
  );
}

/**
 * Passes on the areas' look and the ghost, in the theme's colours. The theme may change with any
 * render above (light or dark, the interface's size): they are read again each time.
 */
function useThemeLooks(
  viewport: RefObject<Viewport | null>,
  box: RefObject<HTMLElement | null>,
  ghost: Ghost | null,
  selected: readonly ThingRef[],
  cells: CellMarks | null,
) {
  useLayoutEffect(() => {
    const el = box.current;
    if (el) viewport.current?.setAreaLook(areaLookOf(el));
    viewport.current?.setGhost(ghost, el ? ghostLookOf(el) : DEFAULT_GHOST_LOOK);
  });
  useLayoutEffect(() => {
    const el = box.current;
    viewport.current?.setSelected(selected, el ? highlightLookOf(el) : DEFAULT_HIGHLIGHT_LOOK);
  }, [viewport, box, selected]);
  useLayoutEffect(() => viewport.current?.setCells(cells), [viewport, cells]);
}

/** Passes on a select tool's shape. */
function useShape(viewport: RefObject<Viewport | null>, shape: GroundShape | null) {
  useLayoutEffect(() => viewport.current?.setShape(shape), [viewport, shape]);
}

const NOTHING: readonly ThingRef[] = [];

/** The viewport's canvases, once React has made them: a plan and a scene, and the ones on top. */
function canvasesOf(
  plan: RefObject<HTMLCanvasElement | null>,
  scene: RefObject<HTMLCanvasElement | null>,
  hover: RefObject<HTMLCanvasElement | null>,
  marks: RefObject<HTMLCanvasElement | null>,
): ViewportCanvases | null {
  if (!plan.current || !scene.current) return null;
  return {
    plan: plan.current,
    scene: scene.current,
    hover: hover.current ?? undefined,
    marks: marks.current ?? undefined,
  };
}

export function MapViewport(props: MapViewportProps) {
  const box = useRef<HTMLDivElement>(null);
  const plan = useRef<HTMLCanvasElement>(null);
  const scene = useRef<HTMLCanvasElement>(null);
  const hover = useRef<HTMLCanvasElement>(null);
  const marks = useRef<HTMLCanvasElement>(null);
  const viewport = useRef<Viewport | null>(null);
  const latest = useLatest(props);

  // Make the viewport once, and size it with its box.
  useEffect(() => {
    const canvases = canvasesOf(plan, scene, hover, marks);
    if (!box.current || !canvases) return;
    const vp = createViewport(canvases, pageDeps(latest, box));
    viewport.current = vp;
    const el = box.current;
    vp.setAreaLook(areaLookOf(el));
    const fitBox = () =>
      vp.resize({ w: el.clientWidth, h: el.clientHeight }, devicePixelRatio || 1);
    fitBox();
    const observer = new ResizeObserver(fitBox);
    observer.observe(el);
    latest.current.onReady?.(vp);
    return () => {
      observer.disconnect();
      vp.dispose();
      viewport.current = null;
    };
  }, [latest]);

  useViewportProps(viewport, props);
  useThemeLooks(viewport, box, props.ghost ?? null, props.selected ?? NOTHING, props.cells ?? null);
  useShape(viewport, props.shape ?? null);
  const pointer = usePointerAt(viewport, latest);
  const camera = useCameraInput(box, viewport, props);

  return (
    <div
      ref={box}
      role="img"
      aria-label={props.label}
      data-ghost={props.ghost ? (props.ghost.bad ? "bad" : "ok") : undefined}
      data-shape={props.shape ? "drawn" : undefined}
      style={{ ...boxStyle, cursor: camera.cursor ?? props.cursor }}
      onPointerDown={camera.start}
      onPointerMove={(e) => {
        camera.move(e);
        pointer.move(e, !camera.carrying());
      }}
      onPointerUp={camera.end}
      onPointerCancel={camera.end}
      onLostPointerCapture={camera.end}
      onPointerLeave={pointer.leave}
      {...ownPresses}
    >
      <canvas ref={plan} data-layer="plan" style={canvasStyle} aria-hidden="true" />
      <canvas ref={hover} data-layer="hover" style={hoverStyle} aria-hidden="true" />
      <canvas ref={scene} data-layer="scene" style={canvasStyle} aria-hidden="true" />
      <canvas ref={marks} data-layer="marks" style={hoverStyle} aria-hidden="true" />
    </div>
  );
}
