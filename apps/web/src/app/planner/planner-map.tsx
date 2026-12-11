// The planner's map: the viewport and the controls over it (on the desktop the view bar, the hint
// and the FPS and coordinates; on a phone the mode buttons, undo and redo, and the viewport menu
// with its zoom buttons and compass). The view, camera, look,
// layers and the grid and area lines come from the planner's state, and so does what a left drag
// does (with the Camera in hand it slides the map); the coordinates are the game's words for the
// point under the pointer. Settings can hide the FPS counter and the coordinates. On a phone the
// controls take the phone's places. The map it draws is the page's read-only copy; until the
// editor worker has sent one there is no map to draw, and if it never can, a line says so. With an
// item card in hand the map shows its see-through copy and takes clicks (use-placing.ts); with the
// Pointer in a mode that selects things it outlines and names the thing under the mouse, and a
// click selects (use-selecting.ts); a drag on an item, or on the selection, moves it, its copy
// following the pointer (use-moving.ts). With Brush or Eraser in hand the tiles a press would
// change are outlined, and a drag or a click paints (use-painting.ts); in Cliffs a label by the
// pointer names the change a press makes ("Level 2 → 3"). With Rectangle, Circle or Freehand in
// hand a drag off the selection draws the shape and selects what it touches (use-shaping.ts). The
// selection is outlined in every mode, and the selection bar floats above it while it shows (not
// while a shape is drawn), following it as the view or the things move. Undo and Redo name the
// steps they would take back and bring again
// (use-undo.ts). On a phone the problems chip sits left of the viewport menu, and the save status
// under Undo and Redo. With the names along the map's edges showing, Fit shows the map and them in
// the part of it that the bars, panels and controls floating over it leave free.

import {
  activeTool,
  hostLines,
  mapRoom,
  SelectionBar,
  ThingTip,
  toolHint,
  ViewportHud,
  type UndoRedo,
} from "@glade/planner";
import type { Doc } from "@glade/core";
import { messageOf, type GladeError } from "@glade/errors";
import {
  MapViewport,
  viewsOf,
  type MapLines,
  type SelectionBox,
  type Viewport,
} from "@glade/viewport";
import { useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { GamePlanner } from "../games";
import type { Moving } from "./use-moving";
import type { Painting } from "./use-painting";
import type { Placing } from "./use-placing";
import type { Plan } from "./use-planner";
import type { Selecting } from "./use-selecting";
import type { Shaping } from "./use-shaping";

export function PlannerMap(props: {
  title: string;
  planner: GamePlanner;
  /** The copy of the map to draw; null until the editor worker has sent it. */
  doc: Doc | null;
  /** Why the map could not be opened, when it could not. */
  failed?: GladeError | null;
  plan: Plan;
  /** Settings → Appearance: Show FPS counter, Show coordinates, Reduce motion. */
  showFps: boolean;
  showCoords: boolean;
  reduceMotion?: boolean;
  /** The viewport, once made, for Fit and N. */
  onViewport: (viewport: Viewport) => void;
  onFit: () => void;
  onNorthUp: () => void;
  /** The phone's places for the controls over the map. */
  phone?: boolean;
  /** The card in hand's copy and clicks. */
  placing?: Placing;
  /** The problems chip, for the phone's controls over the map. */
  problems?: ReactNode;
  /** The Pointer's hover and clicks, and the selection's outlines. */
  selecting?: Selecting;
  /** The Pointer's drags that move things, and their copy. */
  moving?: Moving;
  /** Brush and Eraser: the outline of what a press changes, and their strokes. */
  painting?: Painting;
  /** Rectangle, Circle and Freehand: the shape a drag draws. */
  shaping?: Shaping;
  /** Undo and Redo; left out, both are greyed. */
  history?: UndoRedo;
  /** The save status, under Undo and Redo: on a phone only. */
  saveStatus?: ReactNode;
}) {
  const { planner, plan, doc } = props;
  const [fps, setFps] = useState<number | null>(null);
  // The viewport, for the zoom buttons and the compass's arrows.
  const viewport = useRef<Viewport | null>(null);
  const [heading, setHeading] = useState(0);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const views = useMemo(() => viewsOf(planner.map), [planner]);
  const lines = useLines(planner, plan);
  const coords = pointer && doc ? (planner.coords?.(plan.state.mode, doc, pointer) ?? null) : null;
  return (
    <div className="glade-planner-stack" aria-busy={!doc && !props.failed}>
      {doc ? (
        <MapCopy
          {...props}
          doc={doc}
          lines={lines}
          onFps={setFps}
          onPointer={setPointer}
          onHeading={setHeading}
          onReady={(vp) => {
            viewport.current = vp;
            props.onViewport(vp);
          }}
        />
      ) : (
        props.failed && <MapNotOpened error={props.failed} />
      )}
      {doc && props.selecting?.tip && <ThingTip {...props.selecting.tip} />}
      {doc && props.painting?.label && <ThingTip {...props.painting.label} />}
      <ViewportHud
        state={plan.state}
        dispatch={plan.dispatch}
        modes={planner.modes}
        views={views}
        onFit={props.onFit}
        onZoom={(direction) => viewport.current?.zoomStep(direction)}
        onTurn={(direction) => viewport.current?.turnStep(direction)}
        onNorthUp={props.onNorthUp}
        heading={heading}
        fps={props.showFps ? fps : null}
        coords={props.showCoords ? coords : null}
        phone={props.phone}
        problems={props.problems}
        history={props.history}
        saveStatus={props.saveStatus}
        hint={toolHint(
          plan.state,
          planner.modes.find((m) => m.id === plan.state.mode),
        )}
      />
    </div>
  );
}

/** Where the selection shows on screen, as the viewport last said: a store the bar reads. */
interface BoxStore {
  get: () => SelectionBox | null;
  set: (box: SelectionBox | null) => void;
  subscribe: (heard: () => void) => () => void;
}

function boxStore(): BoxStore {
  let box: SelectionBox | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => box,
    set: (next) => {
      box = next;
      for (const heard of listeners) heard();
    },
    subscribe: (heard) => {
      listeners.add(heard);
      return () => listeners.delete(heard);
    },
  };
}

/**
 * The selection bar over where the selection shows, while it shows (Selecting.bar); none while
 * nothing selected shows on screen, or while things are dragged or a red copy waits.
 */
function SelectionBarOver(props: {
  at: BoxStore;
  selecting?: Selecting;
  moving?: Moving;
  shaping?: Shaping;
}) {
  const box = useSyncExternalStore(props.at.subscribe, props.at.get);
  const { selecting } = props;
  if (!box || !selecting?.bar || props.moving?.busy || props.shaping?.busy) return null;
  return (
    <SelectionBar
      anchor={box}
      title={selecting.bar.title}
      onCommand={(command) => selecting.command(command, "button")}
    />
  );
}

/**
 * The page's copy of the map, drawn as the planner's state says, and the selection bar over where
 * the selection shows.
 */
function MapCopy(props: {
  title: string;
  planner: GamePlanner;
  doc: Doc;
  plan: Plan;
  lines: MapLines;
  onFps: (fps: number | null) => void;
  onPointer: (point: { x: number; y: number } | null) => void;
  onHeading: (degrees: number) => void;
  onReady: (viewport: Viewport) => void;
  reduceMotion?: boolean;
  placing?: Placing;
  selecting?: Selecting;
  moving?: Moving;
  painting?: Painting;
  shaping?: Shaping;
}) {
  const { planner, plan, placing, selecting, moving, painting, shaping } = props;
  // Where the selection shows: it moves with every frame the view moves, so only the bar hears it.
  const [selectionAt] = useState(boxStore);
  return (
    <>
      <MapViewport
        map={planner.map}
        doc={props.doc}
        view={plan.state.view}
        camera={plan.state.camera}
        environment={plan.environment}
        layers={plan.layers}
        lines={props.lines}
        reduceMotion={props.reduceMotion}
        fitRoom={mapRoom}
        handDrag={activeTool(plan.state) === "hand"}
        label={`${props.title} map, new and empty`}
        onFps={props.onFps}
        onPointer={props.onPointer}
        onView={(view) => plan.dispatch({ type: "view", view })}
        onHeading={props.onHeading}
        onReady={props.onReady}
        ghost={placing?.ghost ?? moving?.ghost}
        cells={painting?.cells}
        shape={shaping?.shape}
        onMapPoint={(p, at) => {
          placing?.onMapPoint(p);
          painting?.onMapPoint(p, at);
        }}
        onClick={placing?.onClick ?? painting?.onClick ?? moving?.onClick ?? selecting?.onClick}
        onRightClick={placing?.onRightClick ?? moving?.onRightClick}
        onThingDrag={painting?.onThingDrag ?? thingDrag(moving, shaping)}
        cursor={placing?.cursor ?? painting?.cursor ?? moving?.cursor ?? shaping?.cursor}
        picking={selecting?.picking}
        onHover={selecting?.onHover}
        selected={selecting?.selected}
        onSelectionBox={selectionAt.set}
      />
      <SelectionBarOver at={selectionAt} selecting={selecting} moving={moving} shaping={shaping} />
    </>
  );
}

/**
 * What hears a drag: a drag that starts on the selection (or, with the Pointer, on a thing) moves
 * it; with Rectangle, Circle or Freehand in hand any other draws the shape.
 */
function thingDrag(moving?: Moving, shaping?: Shaping): MapThingDrag | undefined {
  const move = moving?.onThingDrag;
  const shape = shaping?.onThingDrag;
  if (!move || !shape) return move ?? shape;
  return (from, pointerType, keys) =>
    move(from, pointerType, keys) ?? shape(from, pointerType, keys);
}

type MapThingDrag = NonNullable<Moving["onThingDrag"]>;

/** In the map's place when the editor worker could not open it. */
function MapNotOpened({ error }: { error: GladeError }) {
  const message = messageOf(error);
  return (
    <p role="alert" className="glade-planner-no-map">
      <strong>{message.what}</strong> {message.safe}
    </p>
  );
}

/** The grid and area lines the Grid and Area rows draw, for the mode in use. */
function useLines(planner: GamePlanner, plan: Plan): MapLines {
  const { state } = plan;
  const mode = planner.modes.find((m) => m.id === state.mode);
  const { grid, areas } = hostLines(state, planner.layers, mode, mainGrid(planner));
  return useMemo(
    () => ({ grid, areas, areaNames: planner.areaNames }),
    [grid, areas, planner.areaNames],
  );
}

/** The map's first snap grid: its tiles. */
function mainGrid(planner: GamePlanner): string | null {
  return planner.map.ui.grids().snap[0]?.grid ?? null;
}
