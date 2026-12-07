// The planner's map: the viewport and the controls over it (the mode buttons, undo and redo, the
// viewport menu with its zoom buttons and compass, FPS and coordinates). The view, camera, look,
// layers and the grid and area lines come from the planner's state, and so does what a left drag
// does (with the Camera in hand it slides the map); the coordinates are the game's words for the
// point under the pointer. Settings can hide the FPS counter and the coordinates. On a phone the
// controls take the phone's places.

import { activeTool, hostLines, ViewportHud } from "@glade/planner";
import type { Doc } from "@glade/core";
import { MapViewport, TURN_STEP_DEG, viewsOf, type MapLines, type Viewport } from "@glade/viewport";
import { useMemo, useRef, useState } from "react";
import type { GamePlanner } from "../games";
import type { Plan } from "./use-planner";

export function PlannerMap(props: {
  title: string;
  planner: GamePlanner;
  doc: Doc;
  plan: Plan;
  /** Settings → Appearance: Show FPS counter, Show coordinates. */
  showFps: boolean;
  showCoords: boolean;
  /** The viewport, once made, for Fit and N. */
  onViewport: (viewport: Viewport) => void;
  onFit: () => void;
  onNorthUp: () => void;
  /** The phone's places for the controls over the map. */
  phone?: boolean;
}) {
  const { planner, plan, doc } = props;
  const [fps, setFps] = useState<number | null>(null);
  // The viewport, for the zoom buttons and the compass's arrows.
  const viewport = useRef<Viewport | null>(null);
  const [heading, setHeading] = useState(0);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const views = useMemo(() => viewsOf(planner.map), [planner]);
  const lines = useLines(planner, plan);
  const coords = pointer ? (planner.coords?.(plan.state.mode, doc, pointer) ?? null) : null;
  return (
    <div className="glade-planner-stack">
      <MapViewport
        map={planner.map}
        doc={doc}
        view={plan.state.view}
        camera={plan.state.camera}
        environment={plan.environment}
        layers={plan.layers}
        lines={lines}
        handDrag={activeTool(plan.state) === "hand"}
        label={`${props.title} map, new and empty`}
        onFps={setFps}
        onPointer={setPointer}
        onView={(view) => plan.dispatch({ type: "view", view })}
        onHeading={setHeading}
        onReady={(vp) => {
          viewport.current = vp;
          props.onViewport(vp);
        }}
      />
      <ViewportHud
        state={plan.state}
        dispatch={plan.dispatch}
        modes={planner.modes}
        views={views}
        onFit={props.onFit}
        onZoom={(direction) => viewport.current?.zoomStep(direction)}
        onTurn={(direction) => viewport.current?.turn(direction * TURN_STEP_DEG)}
        onNorthUp={props.onNorthUp}
        heading={heading}
        fps={props.showFps ? fps : null}
        coords={props.showCoords ? coords : null}
        phone={props.phone}
      />
    </div>
  );
}

/** The grid and area lines the Grid and Area rows draw, for the mode in use. */
function useLines(planner: GamePlanner, plan: Plan): MapLines {
  const { state } = plan;
  const mode = planner.modes.find((m) => m.id === state.mode);
  const { grid, areas } = hostLines(state, planner.layers, mode, mainGrid(planner));
  return useMemo(
    () => ({ grid, areas, areaLabel: planner.areaLabel }),
    [grid, areas, planner.areaLabel],
  );
}

/** The map's first snap grid: its tiles. */
function mainGrid(planner: GamePlanner): string | null {
  return planner.map.ui.grids().snap[0]?.grid ?? null;
}
