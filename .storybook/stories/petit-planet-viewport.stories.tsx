// Petit Planet in the viewport: the real-size island (and the small demo island) in 2D and 3D.
// The controls pick the view, camera, time of day, season and tool, and the grid and area lines.
// The map moves with the mouse, the trackpad and the keys; play steps drag (the Hand's left drag
// slides the ground, a right drag turns and tilts), wheel and press keys and check the view moved,
// and stopped at its limits; a wheel's notch glides there, frame by frame, unless motion is
// reduced; and check the lines are drawn where the grid and the areas are.

import { bound, games } from "@glade/testkit/src/games";
import {
  frontArrow,
  type Catalog,
  isA,
  itemRect,
  itemsOf,
  type Item,
  type MapDoc,
} from "@glade/petit-planet-profile";
import { islandAreaNames } from "@glade/petit-planet-ui";
import {
  FIT_GLIDE_MS,
  fitPlan,
  planToScreen,
  planVisible,
  planZoomRange,
  screenToPlan,
  TWIST_START_DEG,
  WHEEL_ZOOM_PER_NOTCH,
  ZOOM_IN_TILES,
  type CameraKind,
  type MapLines,
  type PlanCamera,
  type ViewKind,
  type Viewport,
} from "@glade/viewport";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import {
  fingersOn,
  framesReported,
  overlayAlpha,
  pairAt,
  planDrawn,
  ViewportDemo,
} from "./viewport-demo";
import { glideLanded } from "./planner-steps";

interface Props {
  sample: "island" | "demo";
  view: ViewKind;
  camera: CameraKind;
  hour: number;
  season: "spring" | "winter";
  tool: "hand" | "pointer";
  /** The grid whose lines show: tiles ("major"), terrain blocks, or none. */
  grid: "none" | "major" | "terrain";
  areas: MapLines["areas"];
  reduceMotion?: boolean;
  onViewport?: (vp: Viewport) => void;
  onRightClick?: (at: { x: number; y: number }) => void;
}

function load(sample: Props["sample"]) {
  const g = games["petit-planet"];
  const def = g.game.maps.planet;
  const samples = g.maps.planet;
  if (sample === "island" && samples.large) {
    const map = bound(def, { ...samples, items: samples.large.items });
    return { map, doc: samples.large.map(), title: "Island" };
  }
  const map = bound(def, samples);
  return { map, doc: samples.demo(map), title: "Demo island" };
}

function PetitPlanetViewport({ sample, grid, areas, ...rest }: Props) {
  const loaded = useMemo(() => load(sample), [sample]);
  const lines = useMemo(
    () => ({ grid: grid === "none" ? null : grid, areas, areaNames: islandAreaNames }),
    [grid, areas],
  );
  return <ViewportDemo {...loaded} {...rest} lines={lines} />;
}

const meta = {
  title: "Petit Planet/Viewport",
  component: PetitPlanetViewport,
  args: {
    sample: "island",
    view: "3d",
    camera: "iso",
    hour: 12,
    season: "spring",
    tool: "hand",
    grid: "none",
    areas: "none",
    onRightClick: fn(),
  },
  argTypes: {
    sample: { control: "inline-radio", options: ["island", "demo"] },
    view: { control: "inline-radio", options: ["3d", "2d"] },
    camera: { control: "inline-radio", options: ["iso", "top", "walk"] },
    hour: { control: { type: "range", min: 0, max: 24, step: 0.5 } },
    season: { control: "inline-radio", options: ["spring", "winter"] },
    tool: { control: "inline-radio", options: ["hand", "pointer"] },
    grid: { control: "inline-radio", options: ["none", "major", "terrain"] },
    areas: { control: "inline-radio", options: ["none", "all", "pointer"] },
  },
} satisfies Meta<typeof PetitPlanetViewport>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The real-size island in 3D. Not run as a test: the test browser draws 3D in software, far
 * slower than a GPU. On an Apple M4 it holds 60 FPS (docs/roadmap.md, Measured speed).
 */
export const Island3D: Story = { name: "Island 3D", tags: ["!test"] };

export const Island2D: Story = {
  name: "Island 2D",
  args: { view: "2d" },
  play: async ({ canvasElement }) => {
    await framesReported(canvasElement);
    await planDrawn(canvasElement);
  },
};

/** The last viewport a story made, for its play steps. */
const shown: { viewport: Viewport | null } = { viewport: null };

/** A 2D story looking at one spot up close. */
function closeUp(name: string, cam: { cx: number; cy: number; pxPerUnit: number }): Story {
  return {
    name,
    args: { view: "2d", onViewport: (vp) => (shown.viewport = vp) },
    play: async ({ canvasElement }) => {
      await framesReported(canvasElement);
      const vp = shown.viewport;
      await expect(vp?.planCamera()).toBeTruthy();
      vp?.setPlanCamera(cam);
      await planDrawn(canvasElement);
    },
  };
}

/** South of the town center: houses, furniture, plants and a pond, with their shadows. */
export const Island2DCloseUp = closeUp("Island 2D close-up", { cx: 88, cy: 104, pxPerUnit: 24 });

/** The terraced hill west of the town center: raised ground and the shadows it casts. */
export const Island2DCliffs = closeUp("Island 2D cliffs", { cx: 50, cy: 66, pxPerUnit: 20 });

/**
 * Hovering a house in 2D shows which way it faces: an arrow out of its front. The play step points
 * at the house nearest the close-up's middle and checks the hover layer drew the arrow there; the
 * arrow stays, to look at.
 */
export const Island2DFrontOnHover: Story = {
  name: "Island 2D front on hover",
  args: { view: "2d", onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement }) => {
    await framesReported(canvasElement);
    const vp = shown.viewport;
    if (!vp) throw new Error("the viewport is ready");
    const cam = { cx: 88, cy: 104, pxPerUnit: 24 };
    vp.setPlanCamera(cam);
    const { map, doc } = load("island");
    const catalog = map.catalog as unknown as Catalog;
    const centre = (i: Item) => {
      const r = itemRect(catalog, i);
      return { x: (r.x + r.w / 2) / 2, y: (r.y + r.h / 2) / 2 };
    };
    const house = itemsOf(doc as MapDoc)
      .filter((i) => isA(catalog, i.type, "building"))
      .map((i) => ({ i, c: centre(i) }))
      .sort(
        (a, b) =>
          Math.hypot(a.c.x - cam.cx, a.c.y - cam.cy) - Math.hypot(b.c.x - cam.cx, b.c.y - cam.cy),
      )[0];
    const box = within(canvasElement).getByRole("img");
    const rect = box.getBoundingClientRect();
    const at = planToScreen(cam, { w: rect.width, h: rect.height }, house.c);
    await fireEvent.pointerMove(box, { clientX: rect.left + at.x, clientY: rect.top + at.y });
    // The arrow's tip, just outside the front edge, in the hover layer's pixels.
    const [tip] = frontArrow(itemRect(catalog, house.i), house.i.rot, 1);
    const tipAt = planToScreen(
      cam,
      { w: rect.width, h: rect.height },
      { x: tip[0] / 2, y: tip[1] / 2 },
    );
    const hover = canvasElement.querySelector<HTMLCanvasElement>('canvas[data-layer="hover"]');
    if (!hover) throw new Error("the viewport has a hover layer");
    const k = hover.width / rect.width;
    await waitFor(() => {
      const ctx = hover.getContext("2d");
      const px = ctx?.getImageData(Math.round(tipAt.x * k), Math.round(tipAt.y * k), 1, 1).data;
      return expect(px?.[3]).toBeGreaterThan(0);
    });
  },
};

/** The cliffs close-up's camera: 20 px a tile round the terraced hill west of the town center. */
const HILL = { cx: 50, cy: 66, pxPerUnit: 20 };

/** Where a point of the island is on the 2D map in CSS px, with the camera at the hill. */
function onHill(canvasElement: HTMLElement, p: { x: number; y: number }) {
  const rect = within(canvasElement).getByRole("img").getBoundingClientRect();
  return planToScreen(HILL, { w: rect.width, h: rect.height }, p);
}

/** How opaque the layer over the plan is at a point of the island, with the camera at the hill. */
const alphaAt = (canvasElement: HTMLElement, x: number, y: number) =>
  overlayAlpha(canvasElement, onHill(canvasElement, { x, y }));

/**
 * The camera at the hill, then waits until the layer over the plan is drawn at `drawn` and clear
 * at `clear` (points of the island): the lines of the new view, not the whole island's.
 */
async function lookAtHill(
  canvasElement: HTMLElement,
  drawn: [number, number][],
  clear: [number, number][],
) {
  await framesReported(canvasElement);
  shown.viewport?.setPlanCamera(HILL);
  await waitFor(() => {
    const wrong = [
      ...drawn.filter(([x, y]) => alphaAt(canvasElement, x, y) === 0),
      ...clear.filter(([x, y]) => alphaAt(canvasElement, x, y) > 0),
    ];
    return expect(wrong).toEqual([]);
  });
}

/**
 * The terrain grid's lines on the hill in 2D: on the blocks' edges, half a tile off the tiles, and
 * not inside a block. They stay one pixel wide at any zoom.
 */
export const Island2DTerrainGrid: Story = {
  name: "Island 2D terrain grid",
  args: { view: "2d", grid: "terrain", onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement }) => {
    await lookAtHill(
      canvasElement,
      [
        [49.5, 66],
        [50, 66.5],
      ],
      [
        [50, 66],
        [50.1, 66.1],
      ],
    );
  },
};

/** The tiles' lines on the hill in 2D: on whole tiles, where the blocks have none. */
export const Island2DTileGrid: Story = {
  name: "Island 2D tile grid",
  args: { view: "2d", grid: "major", onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement }) => {
    await lookAtHill(
      canvasElement,
      [
        [50, 66.5],
        [49.5, 66],
      ],
      [
        [49.5, 66.5],
        [50.6, 66.6],
      ],
    );
  },
};

/**
 * Every area in 2D, the island at Fit: a thin, faint line along each side and nothing inside an
 * area; each row's letter on the sea left of the island, each column's number below it.
 */
export const Island2DAreas: Story = {
  name: "Island 2D areas",
  args: { view: "2d", areas: "all", onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement }) => {
    await framesReported(canvasElement);
    const rect = within(canvasElement).getByRole("img").getBoundingClientRect();
    const size = { w: rect.width, h: rect.height };
    /** The most opaque the layer over the plan is round a point of the island, CSS px off it. */
    const inkNear = (x: number, y: number, dx: number[], dy: number[]) => {
      const cam = shown.viewport?.planCamera();
      if (!cam) return 0;
      const p = planToScreen(cam, size, { x, y });
      const all = dx.flatMap((ox) =>
        dy.map((oy) => overlayAlpha(canvasElement, { x: p.x + ox, y: p.y + oy })),
      );
      return Math.max(...all);
    };
    const round = [-1, 0, 1];
    // A line between two areas (16 tiles each); none in the middle of one.
    await waitFor(() => expect(inkNear(48, 72, round, round)).toBeGreaterThan(0));
    await expect(inkNear(56, 72, round, round)).toBe(0);
    // Row A's letter left of the island, column 1's number below it (144 tiles tall).
    const out = Array.from({ length: 40 }, (_, i) => 4 + i);
    await expect(
      inkNear(
        0,
        8,
        out.map((v) => -v),
        round,
      ),
    ).toBeGreaterThan(0);
    await expect(inkNear(8, 144, round, out)).toBeGreaterThan(0);
    // Nothing on the sea beside the line between rows A and B: each name keeps to its row.
    await expect(
      inkNear(
        0,
        16,
        out.map((v) => -v),
        [0],
      ),
    ).toBe(0);
  },
};

/**
 * Only the area under the pointer in 2D: it shows where the pointer is, the one beside it doesn't,
 * and none once the pointer leaves.
 */
export const Island2DAreaUnderPointer: Story = {
  name: "Island 2D area under the pointer",
  args: { view: "2d", areas: "pointer", onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement }) => {
    await lookAtHill(canvasElement, [], [[50, 70]]);
    const box = within(canvasElement).getByRole("img");
    const rect = box.getBoundingClientRect();
    const inside = onHill(canvasElement, { x: 50, y: 70 });
    await fireEvent.pointerMove(box, {
      clientX: rect.left + inside.x,
      clientY: rect.top + inside.y,
    });
    await waitFor(() => expect(alphaAt(canvasElement, 50, 70)).toBeGreaterThan(0));
    await expect(alphaAt(canvasElement, 46, 70)).toBe(0);
    await fireEvent.pointerOut(box, { relatedTarget: canvasElement.ownerDocument.body });
    await waitFor(() => expect(alphaAt(canvasElement, 50, 70)).toBe(0));
  },
};

/**
 * Tiles and every area in 3D, lying on the ground and up and down the hill's cliffs. Not run as a
 * test (3D in software is slow): for looking at.
 */
export const Island3DLines: Story = {
  name: "Island 3D lines",
  args: { grid: "major", areas: "all" },
  tags: ["!test"],
};

export const IslandEveningWinter: Story = {
  args: { hour: 19, season: "winter", camera: "top" },
  tags: ["!test"],
};

export const IslandWalk: Story = { args: { camera: "walk", hour: 16 }, tags: ["!test"] };

/** The map's box and where it is on the page, with a made-up mouse to press, drag and wheel. */
function mouseOn(canvasElement: HTMLElement) {
  const box = within(canvasElement).getByRole("img");
  const rect = box.getBoundingClientRect();
  const at = (p: { x: number; y: number }) => ({
    clientX: rect.left + p.x,
    clientY: rect.top + p.y,
  });
  // No real pointer has this id, so the map can't hold it; the drag stays over the map anyway.
  const pointerId = 77;
  return {
    box,
    size: { w: rect.width, h: rect.height },
    async drag(from: { x: number; y: number }, to: { x: number; y: number }, button = 0) {
      await fireEvent.pointerDown(box, { pointerId, button, ...at(from) });
      const cursor = getComputedStyle(box).cursor;
      const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
      await fireEvent.pointerMove(box, { pointerId, ...at(mid) });
      await fireEvent.pointerMove(box, { pointerId, ...at(to) });
      await fireEvent.pointerUp(box, { pointerId, button, ...at(to) });
      /** The cursor while the button was down. */
      return cursor;
    },
    wheel: (p: { x: number; y: number }, init: WheelEventInit) =>
      fireEvent.wheel(box, { ...init, ...at(p) }),
    /** Safari's own pinch events: the fingers spread to each of `scales` times in turn. */
    pinch(p: { x: number; y: number }, scales: number[]) {
      const send = (type: string, scale: number) =>
        box.dispatchEvent(
          Object.assign(new Event(type, { bubbles: true, cancelable: true }), { scale, ...at(p) }),
        );
      send("gesturestart", 1);
      for (const scale of scales) send("gesturechange", scale);
    },
  };
}

/** The plan's camera of the viewport a story made. */
function planCamera(): PlanCamera {
  const cam = shown.viewport?.planCamera();
  if (!cam) throw new Error("the viewport is ready and has a plan");
  return cam;
}

/** One notch of a mouse wheel away from the user, in lines (as Firefox sends it). */
const NOTCH_UP: WheelEventInit = { deltaY: -3, deltaMode: 1 };

/** The plan's camera at each frame the page draws for `ms` from now: what a person sees. */
async function framesFor(ms: number): Promise<PlanCamera[]> {
  const seen: PlanCamera[] = [];
  const end = performance.now() + ms;
  while (performance.now() < end) {
    await new Promise((done) => requestAnimationFrame(done));
    seen.push(planCamera());
  }
  return seen;
}

/**
 * A glide towards `at` seen frame by frame (`seen`), from `from` to `to` pixels a unit: frames in
 * between, each as near as the last or nearer, never past where it goes, and the spot under the
 * pointer (`under`) under it in every one.
 */
async function glidedTo(
  seen: PlanCamera[],
  from: number,
  to: number,
  at: { x: number; y: number },
  under: { x: number; y: number },
  size: { w: number; h: number },
) {
  const between = seen.filter((c) => c.pxPerUnit > from * 1.0001 && c.pxPerUnit < to / 1.0001);
  await expect(between.length).toBeGreaterThanOrEqual(2);
  await expect(seen[0].pxPerUnit).toBeLessThan(to / 1.0001);
  for (const [i, cam] of seen.entries()) {
    if (i > 0) await expect(cam.pxPerUnit).toBeGreaterThanOrEqual(seen[i - 1].pxPerUnit);
    await expect(cam.pxPerUnit).toBeLessThanOrEqual(to * (1 + 1e-9));
    const spot = screenToPlan(cam, size, at);
    await expect(spot.x).toBeCloseTo(under.x, 6);
    await expect(spot.y).toBeCloseTo(under.y, 6);
  }
  await expect(seen.at(-1)?.pxPerUnit).toBeCloseTo(to, 6);
}

/**
 * The Hand on the 2D island: a left drag slides the map, with the hand cursor closing while it
 * drags; the wheel and a pinch zoom towards the pointer; a two-finger move and a middle drag slide
 * it; a right drag does nothing (north stays up) and a right press under 4 px is a click; the zoom
 * stops at 4 tiles across and at the whole map with 10 % round it; Fit shows the whole map again.
 */
export const Island2DDragAndWheel: Story = {
  name: "Island 2D drag and wheel",
  args: { view: "2d", tool: "hand", onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement, args }) => {
    await framesReported(canvasElement);
    const mouse = mouseOn(canvasElement);
    const { size } = mouse;
    const fitted = planCamera();

    // The Hand's left drag slides the map: the ground under the pointer follows the pointer.
    await expect(getComputedStyle(mouse.box).cursor).toBe("grab");
    const cursor = await mouse.drag({ x: 300, y: 200 }, { x: 420, y: 260 });
    await expect(cursor).toBe("grabbing");
    await expect(getComputedStyle(mouse.box).cursor).toBe("grab");
    const dragged = planCamera();
    await expect(dragged.cx).toBeCloseTo(fitted.cx - 120 / fitted.pxPerUnit, 6);
    await expect(dragged.cy).toBeCloseTo(fitted.cy - 60 / fitted.pxPerUnit, 6);

    // A notch of the wheel zooms towards the pointer, gliding there: frame by frame the view
    // comes a little nearer, the spot under the pointer staying under it, and it has landed a
    // notch in well within 400 ms.
    const at = { x: 600, y: 150 };
    const under = screenToPlan(dragged, size, at);
    const notch = dragged.pxPerUnit * WHEEL_ZOOM_PER_NOTCH;
    await mouse.wheel(at, NOTCH_UP);
    await glidedTo(await framesFor(400), dragged.pxPerUnit, notch, at, under, size);
    // Quick notches add up: the view glides on to where all of them go, never stopping or going
    // back, however fast they come.
    await mouse.wheel(at, NOTCH_UP);
    const quick = await framesFor(40);
    await mouse.wheel(at, NOTCH_UP);
    const more = await framesFor(400);
    await glidedTo([...quick, ...more], notch, notch * WHEEL_ZOOM_PER_NOTCH ** 2, at, under, size);
    const zoomed = planCamera();

    // A pinch (a wheel event with Ctrl) zooms too, at once: it follows the fingers, it does not
    // glide. Closing the fingers zooms out.
    await mouse.wheel(at, { deltaY: 10, ctrlKey: true });
    const pinched = planCamera();
    await expect(pinched.pxPerUnit).toBeLessThan(zoomed.pxPerUnit);
    await expect(screenToPlan(pinched, size, at).x).toBeCloseTo(under.x, 6);

    // Safari sends a pinch its own way: fingers spread to 1.5 times zoom in by 1.5, at once.
    mouse.pinch(at, [1.2, 1.5]);
    await expect(planCamera().pxPerUnit).toBeCloseTo(pinched.pxPerUnit * 1.5, 6);
    await expect(screenToPlan(planCamera(), size, at).x).toBeCloseTo(under.x, 6);
    mouse.pinch(at, [1 / 1.5]);
    await expect(planCamera().pxPerUnit).toBeCloseTo(pinched.pxPerUnit, 6);

    // A two-finger trackpad move pans, and so does a middle drag.
    await mouse.wheel(at, { deltaX: 12, deltaY: -8 });
    const scrolled = planCamera();
    await expect(scrolled.pxPerUnit).toBeCloseTo(pinched.pxPerUnit, 6);
    await expect(scrolled.cx).toBeCloseTo(pinched.cx + 12 / pinched.pxPerUnit, 6);
    await expect(scrolled.cy).toBeCloseTo(pinched.cy - 8 / pinched.pxPerUnit, 6);
    await mouse.drag({ x: 400, y: 300 }, { x: 350, y: 300 }, 1);
    const middle = planCamera();
    await expect(middle.cx).toBeCloseTo(scrolled.cx + 50 / scrolled.pxPerUnit, 6);

    // A right drag does nothing in the Plan, which stays north up; it is no click either.
    await mouse.drag({ x: 400, y: 300 }, { x: 520, y: 200 }, 2);
    await expect(planCamera()).toEqual(middle);
    await expect(args.onRightClick).not.toHaveBeenCalled();
    // A right press that moves under 4 px is a click (the actions menu's, later).
    await mouse.drag({ x: 400, y: 300 }, { x: 402, y: 302 }, 2);
    await expect(planCamera()).toEqual(middle);
    await expect(args.onRightClick).toHaveBeenCalledOnce();
    await expect(args.onRightClick).toHaveBeenCalledWith({ x: 402, y: 302 });

    // The zoom stops at 4 tiles across the view (a tile is one world unit here)...
    // Gliding there, it eases to the limit and stops: never past it and back.
    const fourNotches: WheelEventInit = { deltaY: -12, deltaMode: 1 };
    const max = planZoomRange(load("island").map.space.bounds, size, 1).max;
    for (let i = 0; i < 12; i++) await mouse.wheel(at, fourNotches);
    for (const cam of await framesFor(500)) await expect(cam.pxPerUnit).toBeLessThanOrEqual(max);
    await expect(planVisible(planCamera(), size).w).toBeCloseTo(ZOOM_IN_TILES, 6);
    // ...and at the whole map with 10 % of the view round it.
    for (let i = 0; i < 12; i++) await mouse.wheel(at, { deltaY: 12, deltaMode: 1 });
    await glideLanded();
    const bounds = load("island").map.space.bounds;
    await expect(planCamera().pxPerUnit).toBeCloseTo(planZoomRange(bounds, size, 1).min, 6);

    // The plan was drawn where the camera went, and Fit glides back to the whole map.
    await planDrawn(canvasElement);
    const before = planCamera();
    const fitted2 = fitPlan(load("island").map.space.bounds, size);
    shown.viewport?.fit();
    const fitting = await framesFor(FIT_GLIDE_MS / 2);
    await expect(fitting.some((c) => c.cx !== before.cx && c.cx !== fitted2.cx)).toBe(true);
    await glideLanded();
    await expect(planCamera()).toEqual(fitted2);
  },
};

/**
 * With Reduce motion (Settings, or the system's own), the wheel's notch and Fit jump where they
 * go, as they did before zooms glided: the next frame is there.
 */
export const Island2DReduceMotion: Story = {
  name: "Island 2D reduce motion",
  args: { view: "2d", tool: "hand", reduceMotion: true, onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement }) => {
    await framesReported(canvasElement);
    const mouse = mouseOn(canvasElement);
    const fitted = planCamera();
    const at = { x: 600, y: 150 };
    await mouse.wheel(at, NOTCH_UP);
    await expect(planCamera().pxPerUnit).toBeCloseTo(fitted.pxPerUnit * WHEEL_ZOOM_PER_NOTCH, 6);
    shown.viewport?.fit();
    await expect(planCamera()).toEqual(fitted);
  },
};

/** The system's own Reduce motion, alone, does the same: the notch jumps. */
export const Island2DSystemReducesMotion: Story = {
  name: "Island 2D system reduces motion",
  args: { view: "2d", tool: "hand", onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement }) => {
    await framesReported(canvasElement);
    const mouse = mouseOn(canvasElement);
    const fitted = planCamera();
    const at = { x: 600, y: 150 };
    // The page asks the system at each zoom: say it asks for less motion.
    const win = canvasElement.ownerDocument.defaultView!;
    const real = win.matchMedia;
    win.matchMedia = (query: string) =>
      query.includes("prefers-reduced-motion")
        ? ({ ...real.call(win, query), matches: true } as MediaQueryList)
        : real.call(win, query);
    try {
      await mouse.wheel(at, NOTCH_UP);
      await expect(planCamera().pxPerUnit).toBeCloseTo(fitted.pxPerUnit * WHEEL_ZOOM_PER_NOTCH, 6);
    } finally {
      win.matchMedia = real;
    }
    // Asked again, it glides: the next notch is not there at once.
    const one = planCamera().pxPerUnit;
    await mouse.wheel(at, NOTCH_UP);
    await expect(planCamera().pxPerUnit).toBe(one);
    await glideLanded();
    await expect(planCamera().pxPerUnit).toBeCloseTo(one * WHEEL_ZOOM_PER_NOTCH, 6);
  },
};

/** The Pointer on the 2D island: a left drag leaves the camera alone; a middle drag still pans. */
export const Island2DPointerLeavesCamera: Story = {
  name: "Island 2D pointer leaves the camera",
  args: { view: "2d", tool: "pointer", onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement }) => {
    await framesReported(canvasElement);
    const mouse = mouseOn(canvasElement);
    const fitted = planCamera();
    await expect(getComputedStyle(mouse.box).cursor).not.toBe("grab");
    const cursor = await mouse.drag({ x: 300, y: 200 }, { x: 420, y: 260 });
    await expect(cursor).not.toBe("grabbing");
    await expect(planCamera()).toEqual(fitted);
    const panning = await mouse.drag({ x: 300, y: 200 }, { x: 420, y: 260 }, 1);
    await expect(panning).toBe("grabbing");
    await expect(planCamera().cx).toBeCloseTo(fitted.cx - 120 / fitted.pxPerUnit, 6);
  },
};

/** Whether the world points `a` and `b` are the same, to a millionth. */
async function samePoint(a: { x: number; y: number }, b: { x: number; y: number }) {
  await expect(a.x).toBeCloseTo(b.x, 6);
  await expect(a.y).toBeCloseTo(b.y, 6);
}

/**
 * Fingers on the 2D island with the Camera: one finger slides the map once it has moved 8 px, and
 * the ground under it follows it; two fingers slide it; a pinch zooms on their middle and stops at
 * 4 tiles across and at the whole map with 10 % round it; a twist leaves the plan north up. The
 * page behind keeps still: the map takes every touch (touch-action), and Safari's own pinch events
 * for the fingers are cancelled, leaving the zoom to the fingers.
 */
export const Island2DFingers: Story = {
  name: "Island 2D fingers",
  args: { view: "2d", tool: "hand", onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement }) => {
    await framesReported(canvasElement);
    const fingers = fingersOn(canvasElement);
    const { size } = fingers;
    const fitted = planCamera();
    // The browser leaves touches on the map to the map: the page doesn't scroll or zoom.
    await expect(getComputedStyle(fingers.box).touchAction).toBe("none");

    // One finger that has moved 7 px is still a tap: the view stays.
    const [one] = await fingers.down({ x: 300, y: 200 });
    await fingers.move(one, { x: 305, y: 205 });
    await expect(planCamera()).toEqual(fitted);
    // From 8 px it slides the map: the ground under the finger follows the finger.
    const grabbed = screenToPlan(fitted, size, { x: 300, y: 200 });
    await fingers.move(one, { x: 308, y: 200 });
    await samePoint(screenToPlan(planCamera(), size, { x: 308, y: 200 }), grabbed);
    await fingers.gesture([{ x: 420, y: 260 }]);
    await samePoint(screenToPlan(planCamera(), size, { x: 420, y: 260 }), grabbed);
    await fingers.up(one);
    const slid = planCamera();
    await expect(slid.pxPerUnit).toBe(fitted.pxPerUnit);

    // Two fingers slide it: the ground under their middle follows the middle.
    const two = await fingers.down(...pairAt({ x: 450, y: 280 }, 200));
    const middle = screenToPlan(slid, size, { x: 450, y: 280 });
    await fingers.gesture(pairAt({ x: 400, y: 300 }, 200));
    await samePoint(screenToPlan(planCamera(), size, { x: 400, y: 300 }), middle);
    await expect(planCamera().pxPerUnit).toBeCloseTo(slid.pxPerUnit, 6);

    // Spread from 200 px apart to 300 they zoom in 1.5 times, on their middle.
    await fingers.gesture(pairAt({ x: 400, y: 300 }, 300));
    const pinched = planCamera();
    await expect(pinched.pxPerUnit).toBeCloseTo(slid.pxPerUnit * 1.5, 6);
    await samePoint(screenToPlan(pinched, size, { x: 400, y: 300 }), middle);

    // A twist does nothing in the plan: north stays up, and the map stays where it was.
    await fingers.gesture(pairAt({ x: 400, y: 300 }, 300, 60), 12);
    await expect(planCamera().pxPerUnit).toBeCloseTo(pinched.pxPerUnit, 6);
    await samePoint(screenToPlan(planCamera(), size, { x: 400, y: 300 }), middle);
    await expect(shown.viewport?.heading()).toBe(0);

    // Safari sends a pinch of the fingers as its own pinch events too: the map cancels them, so
    // the page doesn't zoom, and they don't zoom the map twice.
    const before = planCamera();
    const safari = ["gesturestart", "gesturechange"].map((type) =>
      Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
        scale: 2,
        clientX: 400,
        clientY: 300,
      }),
    );
    for (const e of safari) fingers.box.dispatchEvent(e);
    await expect(safari.map((e) => e.defaultPrevented)).toEqual([true, true]);
    await expect(planCamera()).toEqual(before);
    await fingers.up(...two);

    // Pinched open again and again, the zoom stops at 4 tiles across the view...
    const pinch = async (from: number, to: number) => {
      const ids = await fingers.down(...pairAt({ x: 450, y: 280 }, from));
      await fingers.gesture(pairAt({ x: 450, y: 280 }, to), 2);
      await fingers.up(...ids);
    };
    for (let i = 0; i < 10; i++) await pinch(100, 300);
    await expect(planVisible(planCamera(), size).w).toBeCloseTo(ZOOM_IN_TILES, 6);
    // ...and pinched closed, at the whole map with 10 % of the view round it.
    for (let i = 0; i < 10; i++) await pinch(300, 100);
    const bounds = load("island").map.space.bounds;
    await expect(planCamera().pxPerUnit).toBeCloseTo(planZoomRange(bounds, size, 1).min, 6);
    await planDrawn(canvasElement);
  },
};

/**
 * Fingers on the 2D island with the Pointer: one finger is the tool's and leaves the view alone,
 * however far it goes; two fingers slide the map and pinch it all the same.
 */
export const Island2DFingersWithPointer: Story = {
  name: "Island 2D fingers with the pointer",
  args: { view: "2d", tool: "pointer", onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement }) => {
    await framesReported(canvasElement);
    const fingers = fingersOn(canvasElement);
    const { size } = fingers;
    const fitted = planCamera();
    const [one] = await fingers.down({ x: 300, y: 200 });
    await fingers.gesture([{ x: 500, y: 300 }]);
    await fingers.up(one);
    await expect(planCamera()).toEqual(fitted);

    const middle = screenToPlan(fitted, size, { x: 450, y: 280 });
    const two = await fingers.down(...pairAt({ x: 450, y: 280 }, 200));
    await fingers.gesture(pairAt({ x: 380, y: 240 }, 200));
    await samePoint(screenToPlan(planCamera(), size, { x: 380, y: 240 }), middle);
    await fingers.gesture(pairAt({ x: 380, y: 240 }, 400));
    await expect(planCamera().pxPerUnit).toBeCloseTo(fitted.pxPerUnit * 2, 6);
    await samePoint(screenToPlan(planCamera(), size, { x: 380, y: 240 }), middle);
    await fingers.up(...two);
  },
};

/**
 * The keys on the 2D island: D slides the camera right for as long as it is held, + zooms in, and
 * neither does anything while typing in a field.
 */
export const Island2DKeys: Story = {
  name: "Island 2D keys",
  args: { view: "2d", onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement }) => {
    await framesReported(canvasElement);
    // One keyboard for the whole story, so a key held in one step is let go in a later one.
    const user = userEvent.setup();
    const fitted = planCamera();
    await user.keyboard("{d>}");
    await waitFor(() => expect(planCamera().cx).toBeGreaterThan(fitted.cx + 1));
    await user.keyboard("{/d}");
    const slid = planCamera();
    await expect(slid.cy).toBe(fitted.cy);
    // A press of + zooms in one step, gliding there, on the middle of the view.
    await user.keyboard("{+>}");
    await waitFor(() => expect(planCamera().pxPerUnit).toBeGreaterThan(slid.pxPerUnit * 1.05));
    await user.keyboard("{/+}");
    // Let go, the camera lands and stays where it is.
    await glideLanded();
    const stopped = planCamera();
    await expect(stopped.cx).toBeCloseTo(slid.cx, 6);
    await new Promise((done) => setTimeout(done, 100));
    await expect(planCamera()).toEqual(stopped);

    // In a field, the same keys type.
    const field = canvasElement.ownerDocument.createElement("input");
    field.setAttribute("aria-label", "A field to type in");
    canvasElement.append(field);
    field.focus();
    await user.keyboard("{d>}{a>}{->}");
    await new Promise((done) => setTimeout(done, 100));
    await user.keyboard("{/d}{/a}{/-}");
    await expect(planCamera()).toEqual(stopped);
    await expect(field.value).toBe("da-");
    field.remove();
  },
};

/**
 * Where the 3D camera is and what it looks at, for a story's play steps: its distance, which way
 * it faces (degrees: 0 is north, 90 west) and how far above the ground it looks down (degrees).
 */
function sceneCamera() {
  const cam = shown.viewport?.sceneCamera();
  if (!cam) throw new Error("the 3D view is ready");
  const [dx, dy, dz] = cam.position.map((v, i) => v - cam.target[i]);
  const distance = Math.hypot(dx, dy, dz);
  const deg = 180 / Math.PI;
  return {
    ...cam,
    distance,
    heading: Math.atan2(dx, dz) * deg,
    tilt: Math.asin(dy / distance) * deg,
  };
}

/**
 * The small demo island in 3D: the scene starts and draws (the test browser draws slowly). Then
 * the Hand's left drag slides the ground and does not orbit; a right drag turns and tilts round the
 * middle of the view, and a right press under 4 px is a click; the tilt stops 15° above the ground;
 * N turns north up; the wheel zooms in; a middle drag slides; and Q turns the camera. Then fingers:
 * one slides the ground, two twist the view round without tilting it, and a pinch zooms.
 */
export const DemoIsland: Story = {
  args: { sample: "demo", tool: "hand", onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement, args }) => {
    await expect(
      within(canvasElement).getByRole("img", { name: "Demo island, 3D view" }),
    ).toBeVisible();
    await waitFor(
      async () => {
        await expect(shown.viewport?.state().ready3d).toBe(true);
        await expect(shown.viewport?.stats().frames).toBeGreaterThan(0);
      },
      { timeout: 60000 },
    );
    const mouse = mouseOn(canvasElement);
    const start = sceneCamera();

    // The Hand's left drag slides the ground: what the camera looks at moves; the distance, the
    // heading and the tilt stay. It does not orbit.
    await expect(getComputedStyle(mouse.box).cursor).toBe("grab");
    const cursor = await mouse.drag({ x: 450, y: 280 }, { x: 500, y: 260 });
    await expect(cursor).toBe("grabbing");
    const slid = sceneCamera();
    const moved = Math.hypot(slid.target[0] - start.target[0], slid.target[2] - start.target[2]);
    await expect(moved).toBeGreaterThan(0.01);
    await expect(slid.distance).toBeCloseTo(start.distance, 3);
    await expect(slid.heading).toBeCloseTo(start.heading, 3);
    await expect(slid.tilt).toBeCloseTo(start.tilt, 3);

    // A right drag turns and tilts round the middle of the view: what the camera looks at and how
    // far it is stay. Dragged right the map turns; dragged up it tilts towards the horizon.
    await mouse.drag({ x: 450, y: 280 }, { x: 550, y: 250 }, 2);
    const turned = sceneCamera();
    for (const i of [0, 1, 2]) await expect(turned.target[i]).toBeCloseTo(slid.target[i], 6);
    await expect(turned.distance).toBeCloseTo(slid.distance, 3);
    await expect(Math.abs(turned.heading - slid.heading)).toBeGreaterThan(10);
    await expect(turned.tilt).toBeLessThan(slid.tilt);
    await expect(args.onRightClick).not.toHaveBeenCalled();

    // A right press that moves under 4 px is a click: the view stays where it is.
    await mouse.drag({ x: 450, y: 280 }, { x: 452, y: 282 }, 2);
    await expect(sceneCamera().heading).toBeCloseTo(turned.heading, 6);
    await expect(sceneCamera().tilt).toBeCloseTo(turned.tilt, 6);
    await expect(args.onRightClick).toHaveBeenCalledOnce();

    // However far it is dragged up, the tilt stops 15° above the ground.
    await mouse.drag({ x: 450, y: 500 }, { x: 450, y: 20 }, 2);
    await expect(sceneCamera().tilt).toBeCloseTo(15, 3);

    // N turns north up, gliding there: the camera south of what it looks at, the tilt and
    // distance kept.
    shown.viewport?.northUp();
    await glideLanded();
    const north = sceneCamera();
    await expect(north.heading).toBeCloseTo(0, 3);
    await expect(north.tilt).toBeCloseTo(15, 3);
    await expect(north.distance).toBeCloseTo(turned.distance, 3);

    // The wheel zooms in, towards the pointer, gliding there.
    await mouse.wheel({ x: 450, y: 280 }, NOTCH_UP);
    await glideLanded();
    const zoomed = sceneCamera();
    await expect(zoomed.distance).toBeCloseTo(north.distance / WHEEL_ZOOM_PER_NOTCH, 3);

    // A middle drag slides too: what the camera looks at moves, the angle and distance stay.
    await mouse.drag({ x: 450, y: 280 }, { x: 430, y: 290 }, 1);
    const panned = sceneCamera();
    await expect(panned.target).not.toEqual(zoomed.target);
    await expect(panned.distance).toBeCloseTo(zoomed.distance, 3);
    await expect(panned.position[1]).toBeCloseTo(zoomed.position[1], 3);

    // Q turns the camera for as long as it is held.
    const user = userEvent.setup();
    await user.keyboard("{q>}");
    await waitFor(
      () => expect(Math.abs(sceneCamera().position[0] - panned.position[0])).toBeGreaterThan(0.5),
      { timeout: 30000 },
    );
    await user.keyboard("{/q}");
    const turnedByKey = sceneCamera();
    await expect(turnedByKey.distance).toBeCloseTo(panned.distance, 3);
    for (const i of [0, 1, 2]) await expect(turnedByKey.target[i]).toBeCloseTo(panned.target[i], 6);
    await demoIslandFingers(canvasElement);
  },
};

/** Whether two places of the 3D camera are the same, to `digits` digits. */
async function sameCamera(a: ReturnType<typeof sceneCamera>, b: typeof a, digits = 6) {
  for (const i of [0, 1, 2]) {
    await expect(a.target[i]).toBeCloseTo(b.target[i], digits);
    await expect(a.position[i]).toBeCloseTo(b.position[i], digits);
  }
}

/**
 * Fingers on the demo island in Iso, with the Camera: one finger slides the ground once it has
 * moved 8 px, step for step as the Camera's mouse drag does, so the ground under it follows it;
 * two fingers that twist turn the view by as much, less the first 10°, and never tilt it; a pinch
 * zooms, and stops where the wheel stops.
 */
async function demoIslandFingers(canvasElement: HTMLElement) {
  const fingers = fingersOn(canvasElement);
  const mouse = mouseOn(canvasElement);
  // Fit: the whole island from the Iso angle, ground all round the middle.
  shown.viewport?.fit();
  await glideLanded();
  const start = sceneCamera();

  // A finger that has moved 7 px is a tap: the view stays.
  const [tap] = await fingers.down({ x: 450, y: 280 });
  await fingers.move(tap, { x: 455, y: 285 });
  await fingers.up(tap);
  await sameCamera(sceneCamera(), start);
  // One that goes on slides the ground: from where it went down, the way the mouse slides it.
  const [one] = await fingers.down({ x: 450, y: 280 });
  await fingers.move(one, { x: 495, y: 255 });
  await fingers.move(one, { x: 540, y: 230 });
  await fingers.up(one);
  const slid = sceneCamera();
  await expect(
    Math.hypot(slid.target[0] - start.target[0], slid.target[2] - start.target[2]),
  ).toBeGreaterThan(1);
  await expect(slid.distance).toBeCloseTo(start.distance, 3);
  await expect(slid.heading).toBeCloseTo(start.heading, 3);
  await expect(slid.tilt).toBeCloseTo(start.tilt, 3);
  shown.viewport?.fit();
  await glideLanded();
  await mouse.drag({ x: 450, y: 280 }, { x: 540, y: 230 });
  await sameCamera(sceneCamera(), slid);

  // Two fingers twist 40° clockwise: the view turns by 30° (the first 10° only start the turn),
  // the way Q turns it, and it doesn't tilt. Turned back by 30° it faces as it did.
  const before = sceneCamera();
  const two = await fingers.down(...pairAt({ x: 450, y: 280 }, 240));
  await fingers.gesture(pairAt({ x: 450, y: 280 }, 240, 40), 8);
  await fingers.up(...two);
  const twisted = sceneCamera();
  await expect(twisted.tilt).toBeCloseTo(before.tilt, 6);
  await expect(twisted.distance).toBeCloseTo(before.distance, 3);
  shown.viewport?.turn(-(40 - TWIST_START_DEG));
  await expect(sceneCamera().heading).toBeCloseTo(before.heading, 1);

  // A pinch from 150 px apart to 300 zooms in two times, on the middle of the fingers.
  const pinch = async (from: number, to: number) => {
    const ids = await fingers.down(...pairAt({ x: 450, y: 280 }, from));
    await fingers.gesture(pairAt({ x: 450, y: 280 }, to), 2);
    await fingers.up(...ids);
  };
  const unpinched = sceneCamera();
  await pinch(150, 300);
  await expect(sceneCamera().distance).toBeCloseTo(unpinched.distance / 2, 3);
  await expect(sceneCamera().tilt).toBeCloseTo(unpinched.tilt, 6);
  // Pinched in again and again it stops: a notch of the wheel goes no nearer.
  for (let i = 0; i < 8; i++) await pinch(100, 300);
  const nearest = sceneCamera();
  await mouse.wheel({ x: 450, y: 280 }, NOTCH_UP);
  await expect(sceneCamera().distance).toBeCloseTo(nearest.distance, 6);
  // Pinched closed again and again it stops at the whole map: the wheel goes no farther.
  for (let i = 0; i < 8; i++) await pinch(300, 100);
  const farthest = sceneCamera();
  await mouse.wheel({ x: 450, y: 280 }, { deltaY: 3, deltaMode: 1 });
  await expect(sceneCamera().distance).toBeCloseTo(farthest.distance, 6);
  await expect(farthest.distance).toBeGreaterThan(nearest.distance * 10);
}

/** How far the 3D view looks down, in degrees, from where the camera is and what it looks at. */
function tiltOf(vp: Viewport): number {
  const cam = vp.sceneCamera();
  if (!cam) throw new Error("the 3D view is ready");
  const [dx, dy, dz] = cam.position.map((v, i) => v - cam.target[i]);
  return (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
}

/** The walk view's figure, once a frame has stood it where the view now is. */
async function figureAfterFrame(vp: Viewport) {
  const frames = vp.stats().frames;
  await waitFor(() => expect(vp.stats().frames).toBeGreaterThan(frames), { timeout: 30000 });
  const figure = vp.figure();
  if (!figure) throw new Error("the figure stands in Walk");
  return figure;
}

/**
 * Fingers on the demo island in Walk, with the Camera: one finger slides the ground once it has
 * moved 8 px, and the figure goes with it; two fingers that twist turn the view round the figure,
 * which stays on its spot, and never tilt it; a pinch moves the view nearer to the figure, and
 * never walks it.
 */
export const DemoIslandWalkFingers: Story = {
  name: "Demo island walk fingers",
  args: {
    sample: "demo",
    camera: "walk",
    tool: "hand",
    onViewport: (vp) => (shown.viewport = vp),
  },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(shown.viewport?.state().ready3d).toBe(true), { timeout: 60000 });
    const vp = shown.viewport;
    if (!vp) throw new Error("the viewport is ready");
    const start = await figureAfterFrame(vp);
    const fingers = fingersOn(canvasElement);
    const tilt = tiltOf(vp);

    // A finger that has moved 7 px is a tap; one that goes on up the screen slides the ground
    // down it, so the figure goes back, away from where it faces (north).
    const camera = vp.sceneCamera();
    const [one] = await fingers.down({ x: 450, y: 300 });
    await fingers.move(one, { x: 455, y: 305 });
    await expect(vp.sceneCamera()).toEqual(camera);
    await fingers.gesture([{ x: 450, y: 220 }]);
    await fingers.up(one);
    const slid = await figureAfterFrame(vp);
    await expect(slid.y).toBeGreaterThan(start.y + 0.5);
    // Straight back: the world's bend leaves it a crumb to the side, under a quarter of a tile.
    await expect(Math.abs(slid.x - start.x)).toBeLessThan(0.25);
    await expect(slid.facing).toBeCloseTo(start.facing, 6);
    await expect(tiltOf(vp)).toBeCloseTo(tilt, 6);

    // Two fingers twist 40° clockwise: the view turns round the figure by 30° (the first 10° only
    // start the turn), and doesn't tilt. As a touch screen reports them, one finger moves a little
    // before the other: the middle between them wobbles, and the figure by under a tenth of a tile.
    const two = await fingers.down(...pairAt({ x: 450, y: 300 }, 240));
    await fingers.gesture(pairAt({ x: 450, y: 300 }, 240, 40), 8);
    await fingers.up(...two);
    const turned = await figureAfterFrame(vp);
    await expect(Math.hypot(turned.x - slid.x, turned.y - slid.y)).toBeLessThan(0.1);
    const by = ((turned.facing - slid.facing + 540) % 360) - 180;
    await expect(Math.abs(by)).toBeCloseTo(40 - TWIST_START_DEG, 1);
    await expect(tiltOf(vp)).toBeCloseTo(tilt, 6);

    // A pinch from 150 px apart to 225 zooms 1.5 times nearer to the figure, which stays put.
    const pinch = await fingers.down(...pairAt({ x: 600, y: 200 }, 150));
    await fingers.gesture(pairAt({ x: 600, y: 200 }, 225), 2);
    await fingers.up(...pinch);
    const nearer = await figureAfterFrame(vp);
    await expect(nearer.zoom).toBeCloseTo(start.zoom * 1.5, 3);
    await expect(Math.hypot(nearer.x - turned.x, nearer.y - turned.y)).toBeLessThan(0.1);
  },
};
