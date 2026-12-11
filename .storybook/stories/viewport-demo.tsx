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
import { expect, fireEvent, waitFor, within } from "storybook/test";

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
  /** Settings → Reduce motion: zooms, turns and Fit jump instead of gliding. */
  reduceMotion?: boolean;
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
        reduceMotion={props.reduceMotion}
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

/**
 * Waits for the FPS pill to show a number. Alone this takes a second or two, but the `browser`
 * test project runs beside the stories in the same Chromium, with one GPU process for both: while
 * its 3D tests draw in software, the page here gets no frame at all (15 s in CI and 37 s on a busy
 * laptop for `flat-iso.browser.test.ts` beside the first story file).
 */
export async function framesReported(canvasElement: HTMLElement): Promise<void> {
  await waitFor(() => expect(within(canvasElement).getByText(/^\d+ FPS$/)).toBeVisible(), {
    timeout: 60_000,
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

/** A point in CSS px from the map's top left. */
type At = { x: number; y: number };

/**
 * Made-up fingers on the map: touch pointers that go down, move and lift. The first finger down is
 * the touch's primary pointer, as a browser makes it. `gesture` moves every finger from where it is
 * to its point in `to`, a little at a time, one finger after another as a touch screen reports them.
 */
export function fingersOn(canvasElement: HTMLElement) {
  const box = within(canvasElement).getByRole("img");
  const rect = box.getBoundingClientRect();
  const client = (p: At) => ({ clientX: rect.left + p.x, clientY: rect.top + p.y });
  /** The fingers down now, by pointer id, and where each is. */
  const down = new Map<number, At>();
  let nextId = 100;
  const touch = (pointerId: number) => ({
    pointerId,
    pointerType: "touch",
    isPrimary: pointerId === [...down.keys()][0],
    button: 0,
  });
  return {
    box,
    size: { w: rect.width, h: rect.height },
    /** Fingers go down at `points`; gives their ids. */
    async down(...points: At[]): Promise<number[]> {
      const ids: number[] = [];
      for (const p of points) {
        const id = nextId++;
        down.set(id, p);
        ids.push(id);
        await fireEvent.pointerDown(box, { ...touch(id), ...client(p) });
      }
      return ids;
    },
    async move(id: number, p: At) {
      down.set(id, p);
      await fireEvent.pointerMove(box, { ...touch(id), ...client(p) });
    },
    async up(...ids: number[]) {
      for (const id of ids) {
        const p = down.get(id) ?? { x: 0, y: 0 };
        await fireEvent.pointerUp(box, { ...touch(id), ...client(p) });
        down.delete(id);
      }
    },
    /** Every finger down moves to its point in `to`, in `steps` even steps. */
    async gesture(to: At[], steps = 4) {
      const from = [...down.entries()];
      for (let i = 1; i <= steps; i++) {
        for (const [k, [id, p]] of from.entries()) {
          const t = to[k];
          await this.move(id, {
            x: p.x + ((t.x - p.x) * i) / steps,
            y: p.y + ((t.y - p.y) * i) / steps,
          });
        }
      }
    },
  };
}

/** Two points `spread` px apart about `mid`, the line between them `deg` degrees clockwise. */
export function pairAt(mid: At, spread: number, deg = 0): [At, At] {
  const a = (deg * Math.PI) / 180;
  const dx = (Math.cos(a) * spread) / 2;
  const dy = (Math.sin(a) * spread) / 2;
  return [
    { x: mid.x - dx, y: mid.y - dy },
    { x: mid.x + dx, y: mid.y + dy },
  ];
}
