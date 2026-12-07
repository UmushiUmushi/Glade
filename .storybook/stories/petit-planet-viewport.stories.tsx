// Petit Planet in the viewport: the real-size island (and the small demo island) in 2D and 3D.
// The controls pick the view, camera, time of day, season and tool, and the grid and area lines.
// The map moves with the mouse, the trackpad and the keys; play steps drag (the Hand's left drag
// slides the ground, a right drag turns and tilts), wheel and press keys and check the view moved,
// and stopped at its limits; and check the lines are drawn where the grid and the areas are.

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
import { islandAreaLabel } from "@glade/petit-planet-ui";
import {
  fitPlan,
  planToScreen,
  planVisible,
  planZoomRange,
  screenToPlan,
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
import { framesReported, overlayAlpha, planDrawn, ViewportDemo } from "./viewport-demo";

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
    () => ({ grid: grid === "none" ? null : grid, areas, areaLabel: islandAreaLabel }),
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

/** Every area in 2D, each with its dashed line, faint fill and label ("Area D5"). */
export const Island2DAreas: Story = {
  name: "Island 2D areas",
  args: { view: "2d", areas: "all", onViewport: (vp) => (shown.viewport = vp) },
  play: async ({ canvasElement }) => {
    // The faint fill, inside two areas side by side.
    await lookAtHill(
      canvasElement,
      [
        [50, 70],
        [46, 70],
      ],
      [],
    );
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

    // The wheel zooms towards the pointer: the spot under it stays under it.
    const at = { x: 600, y: 150 };
    const under = screenToPlan(dragged, size, at);
    await mouse.wheel(at, NOTCH_UP);
    const zoomed = planCamera();
    await expect(zoomed.pxPerUnit).toBeCloseTo(dragged.pxPerUnit * WHEEL_ZOOM_PER_NOTCH, 6);
    const still = screenToPlan(zoomed, size, at);
    await expect(still.x).toBeCloseTo(under.x, 6);
    await expect(still.y).toBeCloseTo(under.y, 6);

    // A pinch (a wheel event with Ctrl) zooms too; closing the fingers zooms out.
    await mouse.wheel(at, { deltaY: 10, ctrlKey: true });
    const pinched = planCamera();
    await expect(pinched.pxPerUnit).toBeLessThan(zoomed.pxPerUnit);
    await expect(screenToPlan(pinched, size, at).x).toBeCloseTo(under.x, 6);

    // Safari sends a pinch its own way: fingers spread to 1.5 times zoom in by 1.5.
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
    const fourNotches: WheelEventInit = { deltaY: -12, deltaMode: 1 };
    for (let i = 0; i < 12; i++) await mouse.wheel(at, fourNotches);
    await expect(planVisible(planCamera(), size).w).toBeCloseTo(ZOOM_IN_TILES, 6);
    // ...and at the whole map with 10 % of the view round it.
    for (let i = 0; i < 12; i++) await mouse.wheel(at, { deltaY: 12, deltaMode: 1 });
    const bounds = load("island").map.space.bounds;
    await expect(planCamera().pxPerUnit).toBeCloseTo(planZoomRange(bounds, size, 1).min, 6);

    // The plan was drawn where the camera went, and Fit shows the whole map again.
    await planDrawn(canvasElement);
    shown.viewport?.fit();
    await expect(planCamera()).toEqual(fitPlan(load("island").map.space.bounds, size));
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
    await user.keyboard("{+>}");
    await waitFor(() => expect(planCamera().pxPerUnit).toBeGreaterThan(slid.pxPerUnit * 1.05));
    await user.keyboard("{/+}");
    // Let go, the camera stays where it is.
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
 * N turns north up; the wheel zooms in; a middle drag slides; and Q turns the camera.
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

    // N turns north up: the camera south of what it looks at, the tilt and distance kept.
    shown.viewport?.northUp();
    const north = sceneCamera();
    await expect(north.heading).toBeCloseTo(0, 3);
    await expect(north.tilt).toBeCloseTo(15, 3);
    await expect(north.distance).toBeCloseTo(turned.distance, 3);

    // The wheel zooms in, towards the pointer.
    await mouse.wheel({ x: 450, y: 280 }, NOTCH_UP);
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
  },
};
