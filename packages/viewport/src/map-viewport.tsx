// <MapViewport>: the viewport as a React component. It fills its parent, keeps the canvases sized
// to it, passes each prop on to the viewport as it changes, tells it where the pointer is over
// the plan, for the map's hover marks, and moves the camera with the mouse, the trackpad and the
// keys (use-camera-input). The planner draws its controls over it; the viewport draws only the map.

import type { Doc } from "@glade/core";
import type { GladeError } from "@glade/errors";
import { useEffect, useRef, type MouseEvent, type RefObject } from "react";
import type { Environment } from "./environment";
import { screenToPlan } from "./plan-camera";
import { useCameraInput } from "./use-camera-input";
import type { CameraKind, ViewKind } from "./views";
import { createViewport, type ShownMap, type Viewport, type ViewportDeps } from "./viewport";

export interface MapViewportProps {
  map: ShownMap;
  doc: Doc;
  view: ViewKind;
  camera: CameraKind;
  environment: Environment;
  layers?: Record<string, boolean>;
  /**
   * Whether the Hand is in hand: a left drag slides the ground, in the plan and in 3D, and the
   * cursor is an open hand. Off, a left drag is the tool's. A middle drag slides and a right drag
   * turns either way.
   */
  handDrag?: boolean;
  /** Whether the camera's keys work (W A S D, the arrows, Q, E, + and -). On unless false. */
  cameraKeys?: boolean;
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

/** The pointer's map point: the hover marks follow it, and so does onPointer (in 2D). */
function usePointerAt(viewport: RefObject<Viewport | null>, latest: RefObject<MapViewportProps>) {
  return (p: { x: number; y: number } | null) => {
    const vp = viewport.current;
    vp?.setHover(p);
    latest.current.onPointer?.(p && vp?.state().view === "2d" ? p : null);
  };
}

/** What the viewport needs of the page: its frames, the 3D code, and the props' callbacks. */
function pageDeps(latest: RefObject<MapViewportProps>): ViewportDeps {
  return {
    requestFrame: (run) => requestAnimationFrame(run),
    cancelFrame: (id) => cancelAnimationFrame(id),
    load3d: () => (latest.current.load3d ?? (() => import("@glade/three")))(),
    onFps: (fps) => latest.current.onFps?.(fps),
    onError: (e) => latest.current.onError?.(e),
    onView: (v) => latest.current.onView?.(v),
    onHeading: (deg) => latest.current.onHeading?.(deg),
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
}

export function MapViewport(props: MapViewportProps) {
  const box = useRef<HTMLDivElement>(null);
  const plan = useRef<HTMLCanvasElement>(null);
  const scene = useRef<HTMLCanvasElement>(null);
  const hover = useRef<HTMLCanvasElement>(null);
  const viewport = useRef<Viewport | null>(null);
  const latest = useLatest(props);

  // Make the viewport once, and size it with its box.
  useEffect(() => {
    if (!box.current || !plan.current || !scene.current) return;
    const canvases = {
      plan: plan.current,
      scene: scene.current,
      hover: hover.current ?? undefined,
    };
    const vp = createViewport(canvases, pageDeps(latest));
    viewport.current = vp;
    const el = box.current;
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
  const pointerAt = usePointerAt(viewport, latest);
  const camera = useCameraInput(box, viewport, props);

  return (
    <div
      ref={box}
      role="img"
      aria-label={props.label}
      style={{ ...boxStyle, cursor: camera.cursor }}
      onPointerDown={camera.start}
      onPointerMove={(e) => {
        camera.move(e);
        pointerAt(planPoint(e, viewport.current));
      }}
      onPointerUp={camera.end}
      onPointerCancel={camera.end}
      onLostPointerCapture={camera.end}
      onPointerLeave={() => pointerAt(null)}
      {...ownPresses}
    >
      <canvas ref={plan} data-layer="plan" style={canvasStyle} aria-hidden="true" />
      <canvas ref={hover} data-layer="hover" style={hoverStyle} aria-hidden="true" />
      <canvas ref={scene} data-layer="scene" style={canvasStyle} aria-hidden="true" />
    </div>
  );
}
