// Fakes for the viewport's tests in Node: a made-up map with a small style (and, when asked, tiles
// and areas), canvases that record what is drawn, a 3D scene that records what it is told, and a
// frame loop the test steps by hand.

import type { Doc } from "@glade/core";
import type { RenderableMap, Style } from "@glade/render";
import type { MapScene, SceneLines } from "@glade/three";
import type { ShownMap, ViewportCanvases } from "../src/viewport";

const style = {
  units: { heightScale: 1 },
  world: {},
  shared: {},
  presets: { morning: { hour: 7 }, midday: { hour: 12 }, night: { hour: 21 } },
  defaultPreset: "midday",
  seasons: { spring: {}, winter: {} },
  defaultSeason: "spring",
} as unknown as Style;

/** Calls a plan view gets, to check what was drawn and how. */
export const planCalls: { visible: unknown; pxPerUnit: number; layers: Record<string, boolean> }[] =
  [];
/** Calls the plan view's hover marks get: the point under the pointer. */
export const hoverCalls: { x: number; y: number }[] = [];
/** Calls the plan view's one-thing drawing gets: the layer, the thing, and how see-through. */
export const thingCalls: { layer: string; thing: Record<string, unknown>; alpha: number }[] = [];

/** The yard's grids, when a test asks for them: tiles, blocks half a tile off, and 16 x 16 areas. */
const yardGrids = {
  space: {
    tile: { cell: [1, 1], origin: [0, 0], size: [40, 30] },
    block: { cell: [1, 1], origin: [-0.5, -0.5], size: [41, 31] },
    area: { cell: [16, 16], origin: [0, 0], size: [3, 2] },
  },
  ui: () => ({
    snap: [
      { grid: "tile", label: "Tile", color: "10,20,30", alpha: 0.5 },
      { grid: "block", label: "Block", color: "40,50,60", alpha: 0.25 },
    ],
    fine: "tile",
    areas: "area",
  }),
};

export function fakeMap(views: {
  plan: boolean;
  scene: boolean;
  curvature?: boolean;
  grids?: boolean;
  /** Whether its plan view draws one thing (the ghost) itself. */
  things?: boolean;
}): ShownMap {
  return {
    game: "toy",
    id: "yard",
    space: {
      unit: "m",
      bounds: { x: 0, y: 0, w: 40, h: 30 },
      grids: views.grids ? yardGrids.space : {},
    },
    style: { schema: {} as never, defaults: style },
    ui: {
      layerNames: () => [{ id: "things", label: "Things", default: true }],
      ...(views.grids ? { grids: yardGrids.ui } : {}),
    },
    views: {
      plan: views.plan
        ? {
            draw: (
              _ctx: unknown,
              _doc: unknown,
              _g: unknown,
              layers: Record<string, boolean>,
              visible: unknown,
              pxPerUnit: number,
            ) => {
              planCalls.push({ visible, pxPerUnit, layers });
            },
            drawHover: (_ctx: unknown, _doc: unknown, _g: unknown, p: { x: number; y: number }) => {
              hoverCalls.push(p);
            },
            ...(views.things
              ? {
                  drawThing: (
                    ctx: { globalAlpha: number },
                    _doc: unknown,
                    _g: unknown,
                    layer: string,
                    thing: Record<string, unknown>,
                  ) => {
                    thingCalls.push({ layer, thing, alpha: ctx.globalAlpha });
                  },
                }
              : {}),
          }
        : undefined,
      scene: views.scene ? { capabilities: { curvature: views.curvature ?? false } } : undefined,
    },
    catalog: { entries: [] },
    // A thing stands on the cell its x and y name, 2 × 1 cells of a tile each.
    locate: (_g: unknown, _d: unknown, _layer: string, t: { x: number; y: number }) => [
      { grid: "tile", x: t.x, y: t.y, w: 2, h: 1 },
    ],
  } as unknown as ShownMap & RenderableMap;
}

export const doc = {
  version: 3,
  game: "toy",
  map: "yard",
  name: "d",
  layers: {},
  meta: {},
} as unknown as Doc;

/** A canvas that records its 2D context's transforms and clears, and what it draws. */
export function fakeCanvas() {
  const ctx = {
    transforms: [] as number[][],
    clears: 0,
    /** Drawing calls, as text: "moveTo 3,4", "stroke rgba(…) 2", "fillText Area A1". */
    ops: [] as string[],
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "",
    textBaseline: "",
    dash: [] as number[],
    setTransform(...m: number[]) {
      this.transforms.push(m);
    },
    clearRect() {
      this.clears++;
    },
    saved: [] as Record<string, unknown>[],
    save() {
      const { globalAlpha, fillStyle, strokeStyle, lineWidth, shadowBlur, shadowColor } = this;
      const { globalCompositeOperation, lineJoin } = this;
      this.saved.push({ globalAlpha, fillStyle, strokeStyle, lineWidth, shadowBlur, shadowColor });
      Object.assign(this.saved.at(-1)!, { globalCompositeOperation, lineJoin });
    },
    restore() {
      Object.assign(this, this.saved.pop() ?? {});
    },
    beginPath() {
      this.ops.push("beginPath");
    },
    moveTo(x: number, y: number) {
      this.ops.push(`moveTo ${x},${y}`);
    },
    lineTo(x: number, y: number) {
      this.ops.push(`lineTo ${x},${y}`);
    },
    roundRect(x: number, y: number, w: number, h: number, r: number) {
      this.ops.push(`roundRect ${x},${y},${w},${h},${r}`);
    },
    setLineDash(d: number[]) {
      this.dash = d;
    },
    stroke(path?: { ops: string[] }) {
      const shape = path ? ` [${path.ops.join(" ")}]` : "";
      this.ops.push(
        `stroke ${this.strokeStyle} ${this.lineWidth} [${this.dash.join(",")}]${shape}`,
      );
    },
    shadowBlur: 0,
    shadowColor: "",
    lineJoin: "",
    globalCompositeOperation: "source-over",
    /** A fill, with the glow round it and how it is laid on when not plain. */
    fill(path?: { ops: string[] }) {
      const glow = this.shadowBlur ? ` glow ${this.shadowBlur}` : "";
      const how =
        this.globalCompositeOperation === "source-over" ? "" : ` ${this.globalCompositeOperation}`;
      const shape = path ? ` [${path.ops.join(" ")}]` : "";
      this.ops.push(`fill ${this.fillStyle}${glow}${how}${shape}`);
    },
    /** Each text drawn, where and how: its middle in the context's units, its font and colour. */
    texts: [] as { text: string; x: number; y: number; font: string; fill: string }[],
    fillText(text: string, x = 0, y = 0) {
      this.ops.push(`fillText ${text}`);
      this.texts.push({ text, x, y, font: this.font, fill: this.fillStyle });
    },
    globalAlpha: 1,
    fillRect(x: number, y: number, w: number, h: number) {
      this.ops.push(`fillRect ${x},${y},${w},${h} ${this.fillStyle} ${this.globalAlpha}`);
    },
    strokeRect(x: number, y: number, w: number, h: number) {
      const r = (v: number) => Math.round(v * 1000) / 1000;
      this.ops.push(`strokeRect ${r(x)},${r(y)},${r(w)},${r(h)} ${this.strokeStyle}`);
    },
    measureText: (text: string) => ({ width: text.length * 6 }),
  };
  const listeners = new Map<string, (e: Event) => void>();
  const canvas = {
    width: 0,
    height: 0,
    style: { visibility: "" },
    getContext: () => ctx,
    addEventListener: (type: string, run: (e: Event) => void) => listeners.set(type, run),
    fire: (type: string) => listeners.get(type)?.({ preventDefault() {} } as Event),
  };
  return { canvas, ctx };
}

export function fakeCanvases(withHover = true) {
  const plan = fakeCanvas();
  const scene = fakeCanvas();
  const hover = fakeCanvas();
  const marks = fakeCanvas();
  return {
    plan,
    scene,
    hover,
    marks,
    canvases: {
      plan: plan.canvas,
      scene: scene.canvas,
      hover: withHover ? hover.canvas : undefined,
      marks: marks.canvas,
    } as unknown as ViewportCanvases,
  };
}

/** A path that records how it is drawn, rounded to a thousandth: "M 1,2 L 3,4 Z". */
export function fakePath() {
  const r = (v: number) => Math.round(v * 1000) / 1000;
  const ops: string[] = [];
  return {
    ops,
    moveTo: (x: number, y: number) => ops.push(`M ${r(x)},${r(y)}`),
    lineTo: (x: number, y: number) => ops.push(`L ${r(x)},${r(y)}`),
    closePath: () => ops.push("Z"),
  } as unknown as Path2D & { ops: string[] };
}

/** A 3D scene that records what the viewport asks of it. Its view looks north-east (heading 30). */
/** A 3D camera's pose (the stage's CameraPose). */
export interface FakePose {
  target: [number, number, number];
  yaw: number;
  pitch: number;
  reach: number;
}

/** Where the fake stage's Fit puts the camera. */
export const FAKE_FITTED: FakePose = { target: [41, 0, 31], yaw: 0, pitch: 50, reach: 80 };

export class FakeScene {
  static made: FakeScene[] = [];
  calls: string[] = [];
  frames = 0;
  looks: unknown[] = [];
  lastBuild = { ms: 12, chunks: 3 };
  /** 3D units per world unit. */
  scale = 2;
  stage = {
    world: { x0: 0, x1: 1, y0: 0, y1: 1, z0: 0, z1: 1 },
    mode: "iso" as "persp" | "top" | "iso",
    camera: { position: { x: 10, y: 20, z: 30 } },
    controls: { enabled: true, target: { x: 1, y: 2, z: 3 } },
    /** Walk: the figure's feet (3D units), its facing and the zoom. */
    walking: false,
    walkSpeed: 8,
    standing: { feet: [0, 0, 0] as [number, number, number], facing: 0, zoom: 1 },
    resize: (w: number, h: number) => this.calls.push(`resize ${w}x${h}`),
    /** The part of the picture the last frame showed the map in (lensFit's PicturePart). */
    framedIn: null as { x0: number; x1: number; y0: number; y1: number } | null,
    frame: (
      kind: string,
      _b?: unknown,
      _yaw?: number,
      _pitch?: number,
      part?: { x0: number; x1: number; y0: number; y1: number },
    ) => {
      this.stage.walking = false;
      this.stage.framedIn = part ?? null;
      this.calls.push(`frame ${kind}`);
    },
    switchPreset: (kind: string, at?: { x: number; z: number }) => {
      this.stage.mode = kind === "top" ? "top" : "iso";
      this.stage.walking = false;
      this.calls.push(`preset ${kind}${at ? ` at ${at.x},${at.z}` : ""}`);
    },
    heading: () => 30,
    /** The ground in the middle of the view, in 3D units: not under what the camera looks at. */
    lookedAt: () => ({ x: 2.4, y: 0, z: 4.6 }),
    standAt: (x: number, z: number, facing: number, zoom?: number) => {
      this.stage.walking = true;
      this.stage.mode = "persp";
      this.stage.standing = { feet: [x, 0, z], facing, zoom: zoom ?? 1 };
      this.calls.push(`stand ${x},${z} facing ${facing}${zoom ? ` zoom ${zoom}` : ""}`);
    },
    walker: () => (this.stage.walking ? this.stage.standing : null),
    walkStep: (forward: number, right: number, turn: number) =>
      this.calls.push(`walk ${forward},${right} turn ${turn}`),
    panBy: (dx: number, dy: number, h: number) => this.calls.push(`pan ${dx},${dy} of ${h}`),
    dragBy: (...p: number[]) => this.calls.push(`drag ${p.join(",")}`),
    orbitBy: (yaw: number, pitch: number) => this.calls.push(`orbit ${yaw},${pitch}`),
    turnAtPoint: (yaw: number, x: number, y: number) => this.calls.push(`turn ${yaw} at ${x},${y}`),
    zoomAt: (f: number, toward: unknown) => this.calls.push(`zoom ${f} toward ${String(toward)}`),
    zoomAtPoint: (f: number, x: number, y: number) => this.calls.push(`zoom ${f} at ${x},${y}`),
    northUp: () => this.calls.push("north"),
    zoomLimits: null as { margin: number; tiles: number; tile: number } | null,
    /** How far it can still zoom in and out (factors): plenty, unless a test says otherwise. */
    room: { in: 100, out: 100 },
    zoomRoom: () => this.stage.room,
    /** Where the camera is, as a glide sees it; setPose moves it there. */
    posed: { target: [1, 2, 3], yaw: 30, pitch: 40, reach: 20 } as FakePose,
    pose: () => this.stage.posed,
    setPose: (pose: FakePose) => {
      this.stage.posed = pose;
      this.calls.push(`pose ${pose.reach.toFixed(3)}`);
    },
    /** Where Fit would put the camera: the whole map, north up; none in Walk or another view's. */
    framed: (kind: string, _place?: () => void): FakePose | null =>
      kind === this.stage.mode && !this.stage.walking ? FAKE_FITTED : null,
    renderer: { dispose: () => this.calls.push("dispose") },
  };
  constructor(readonly canvas: unknown) {
    FakeScene.made.push(this);
  }
  setMap() {
    this.calls.push("map");
  }
  setDoc() {
    this.calls.push("doc");
  }
  setLayers() {
    this.calls.push("layers");
  }
  /** The host's lines it was last told to show. */
  lines: SceneLines | null = null;
  setLines(lines: SceneLines) {
    this.lines = lines;
    this.calls.push("lines");
  }
  /** The ghost it was last told to show. */
  ghost: { things: readonly { layer: string; thing: unknown }[]; tint: string } | null = null;
  setGhost(ghost: { things: readonly { layer: string; thing: unknown }[]; tint: string } | null) {
    this.ghost = ghost;
    this.calls.push(ghost ? `ghost ${ghost.tint}` : "no ghost");
  }
  /** World units a CSS px covers at the middle of the view: a tenth, as pickAt reads it. */
  viewPerPx() {
    return 0.1;
  }
  /** The ground under a canvas point: a tenth of its CSS px, as if the map lay flat. */
  pickAt(x: number, y: number) {
    this.calls.push(`pick ${x},${y}`);
    return { x: x / 10, y: y / 10 };
  }
  /** Where things show on the canvas, by id: what thingShapes gives (none for the rest). */
  shapes = new Map<string, Float32Array>();
  /** What thingShapes was asked: the things' ids and how near the pointer. */
  shapeAsks: { ids: string[]; near?: { at: { x: number; y: number }; radius: number } }[] = [];
  thingShapes(
    things: { layer: string; thing: { id: string } }[],
    near?: { at: { x: number; y: number }; radius: number },
  ) {
    this.shapeAsks.push({ ids: things.map((t) => t.thing.id), near });
    return things.map((t) => this.shapes.get(t.thing.id) ?? null);
  }
  /** What groundBoxes was asked last: world boxes. */
  groundAsks: { x: number; y: number; w: number; h: number }[][] = [];
  /** Flat boxes on the canvas: ten CSS px a world unit, as if the map lay flat (pickAt's way back). */
  groundBoxes(boxes: { x: number; y: number; w: number; h: number }[]) {
    this.groundAsks.push(boxes);
    return boxes.map((b) => {
      const [x0, y0, x1, y1] = [b.x * 10, b.y * 10, (b.x + b.w) * 10, (b.y + b.h) * 10];
      return [x0, y0, x1, y0, x1, y1, x0, y1];
    });
  }
  /** Points deeper than this are behind the ground. */
  groundDepth = Infinity;
  inFront(_x: number, _y: number, depth: number) {
    return depth <= this.groundDepth;
  }
  /** Changes when the camera moves (the test moves it). */
  view = 0;
  viewKey() {
    return [this.view];
  }
  setLook(look: unknown, opts: { curvature: boolean }) {
    this.looks.push(look);
    this.calls.push(`look curvature=${opts.curvature}`);
  }
  render() {
    this.frames++;
  }
}

export const load3d = async () => ({
  MapScene: FakeScene as unknown as new (c: HTMLCanvasElement) => MapScene,
});

/** A frame loop stepped by the test: `step(ms)` runs the waiting frame at that time. */
export function fakeFrames() {
  let waiting: ((now: number) => void) | null = null;
  let cancelled = 0;
  return {
    requestFrame: (run: (now: number) => void) => {
      waiting = run;
      return 1;
    },
    cancelFrame: () => {
      cancelled++;
      waiting = null;
    },
    step(now: number) {
      const run = waiting;
      waiting = null;
      run?.(now);
    },
    cancelled: () => cancelled,
  };
}
