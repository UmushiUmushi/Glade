// The frame the viewport pages share: a map in <MapViewport> at a fixed size, with the FPS and the
// 3D build time in pills, and the host's grid and area lines when a page asks. Each game's viewport
// page picks its own maps.

import type { Doc } from "@glade/core";
import { Pill } from "@glade/ui";
import {
  MapViewport,
  type CameraKind,
  type MapLines,
  type ShownMap,
  type ViewKind,
  type Viewport,
} from "@glade/viewport";
import { useMemo, useState } from "react";
import { expect, waitFor, within } from "storybook/test";

export interface ViewportDemoProps {
  map: ShownMap;
  doc: Doc;
  /** What the map is, for its label: "Island". */
  title: string;
  view: ViewKind;
  camera: CameraKind;
  hour: number;
  season?: string;
  /** The planner's tool: the Hand's left drag slides the map, the Pointer's leaves it. */
  tool?: "hand" | "pointer";
  onViewport?: (vp: Viewport) => void;
  /** A right click on the map (a right press that moved less than a drag). */
  onRightClick?: (at: { x: number; y: number }) => void;
  /** The host's lines: a grid's cell lines, and areas. None when left out. */
  lines?: MapLines;
}

export function ViewportDemo(props: ViewportDemoProps) {
  const [fps, setFps] = useState<number | null>(null);
  const [vp, setVp] = useState<Viewport | null>(null);
  const build = fps === null ? null : vp?.stats().build;
  const environment = useMemo(
    () => ({ hour: props.hour, season: props.season }),
    [props.hour, props.season],
  );
  return (
    <div
      style={{
        position: "relative",
        width: 900,
        height: 560,
        borderRadius: 24,
        overflow: "hidden",
        background: "#69d2ff",
      }}
    >
      <MapViewport
        map={props.map}
        doc={props.doc}
        view={props.view}
        camera={props.camera}
        environment={environment}
        handDrag={props.tool !== "pointer"}
        onRightClick={props.onRightClick}
        lines={props.lines}
        label={`${props.title}, ${props.view === "3d" ? "3D" : "2D"} view`}
        onFps={setFps}
        onReady={(ready) => {
          setVp(ready);
          props.onViewport?.(ready);
        }}
      />
      <div style={{ position: "absolute", left: 16, bottom: 16, display: "flex", gap: 6 }}>
        <Pill>{fps === null ? "… FPS" : `${fps} FPS`}</Pill>
        {build && <Pill>{`built in ${Math.round(build.ms)} ms`}</Pill>}
      </div>
    </div>
  );
}

/** Waits for the FPS pill to show a number. */
export async function framesReported(canvasElement: HTMLElement): Promise<void> {
  await waitFor(() => expect(within(canvasElement).getByText(/^\d+ FPS$/)).toBeVisible(), {
    timeout: 15000,
  });
}

/**
 * How opaque the layer over the plan is at a point of the map, from 0 to 255: where the host's
 * lines and the hover marks are drawn. `at` is in CSS px from the map's top left.
 */
export function overlayAlpha(canvasElement: HTMLElement, at: { x: number; y: number }): number {
  const layer = canvasElement.querySelector<HTMLCanvasElement>('canvas[data-layer="hover"]');
  if (!layer) throw new Error("the viewport has a layer over the plan");
  const k = layer.width / layer.getBoundingClientRect().width;
  const px = layer.getContext("2d")?.getImageData(Math.floor(at.x * k), Math.floor(at.y * k), 1, 1);
  return px?.data[3] ?? 0;
}

/** Whether the plan canvas has something drawn in its middle. */
export async function planDrawn(canvasElement: HTMLElement): Promise<void> {
  const plan = canvasElement.querySelector<HTMLCanvasElement>('canvas[data-layer="plan"]');
  const ctx = plan?.getContext("2d");
  const x = Math.floor((plan?.width ?? 0) / 2);
  const y = Math.floor((plan?.height ?? 0) / 2);
  await expect(ctx?.getImageData(x, y, 1, 1).data[3]).toBeGreaterThan(0);
}
