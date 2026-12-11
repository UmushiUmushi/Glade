// Select drags a shape over items, on Petit Planet's real-size sample island, in the whole planner
// as the app opens it at /petit-planet/planner, with a real editor worker, in Items mode
// (docs/planner/screen.md, Select; docs/planner/behaviour.md, Selecting). With Rectangle (M),
// Circle (O) or Freehand (L) in hand, a drag draws the shape on the ground with a dashed blue edge
// and never slides the map. Let go, every house, furniture piece and plant whose footprint the
// shape touches is selected; things on a hidden layer are left out. Set replaces the selection, Add
// joins it, Subtract cuts from it; Shift adds and Alt subtracts for one drag. A drag that starts on
// the selection moves it; Esc or a right press cancels a shape. The selection bar shows over the
// result, and Rotate and Delete act on all of it. The checks run in the Plan, reading the shape off
// its own canvas, and once in Iso; the stories tagged "!test" are for pictures.

import { bind, entityLayer, loadMap, type Doc, type Entity } from "@glade/core";
import { petitPlanet } from "@glade/petit-planet-profile";
import { islandCatalog, islandItems, maps } from "@glade/petit-planet-profile/samples";
import { islandCategories, islandDrawerItems } from "@glade/petit-planet-ui";
import { DEFAULT_HIGHLIGHT_LOOK, fitPlan, planToScreen, ZOOM_STEP } from "@glade/viewport";
import { App } from "@glade/web/src/app/app";
import { games } from "@glade/web/src/app/games";
import { memoryHistory } from "@glade/web/src/app/routes";
import type { ApiClient } from "@glade/web/src/platform/api-client";
import { browserEditor, type EditorBridge } from "@glade/web/src/platform/editor-bridge";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import { glideLanded, openPanel, pickView } from "./planner-steps";

/** The planner never asks the server anything yet (only the home page does). */
const api: ApiClient = { getJson: () => new Promise(() => {}) };

/** The island bound to the sample island's catalog, its drawer naming each item. */
const island = bind(petitPlanet.maps.planet, islandCatalog);
const withSamples = games.map((g) =>
  g.id === petitPlanet.id && g.planner
    ? {
        ...g,
        planner: {
          ...g.planner,
          map: island,
          drawer: { categories: islandCategories, items: islandDrawerItems(island, islandItems) },
        },
      }
    : g,
);

/** The page's bridge to its editor worker, kept so a story can read the map. */
const opened: { bridge: EditorBridge | null } = { bridge: null };

function ShapePlanner(props: { onError: () => void }) {
  const history = useMemo(() => memoryHistory("/petit-planet/planner"), []);
  const open = useMemo(
    () => () => {
      const bridge = browserEditor(window, props.onError);
      opened.bridge = bridge;
      return {
        ...bridge,
        load: (_source: unknown, catalog: Parameters<EditorBridge["load"]>[1]) =>
          bridge.load({ kind: "doc", doc: loadMap(maps.island, petitPlanet) }, catalog),
      };
    },
    [props.onError],
  );
  return (
    <App
      api={api}
      history={history}
      games={withSamples}
      onError={props.onError}
      // The test browser is narrower than a desktop: force the desktop layout, as Settings can.
      layout="desktop"
      openEditor={open}
    />
  );
}

const meta = {
  title: "Petit Planet/Shape select",
  component: ShapePlanner,
  args: { onError: fn() },
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    opened.bridge = null;
  },
} satisfies Meta<typeof ShapePlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first picture takes a while in the test browser. */
const SLOW = { timeout: 30_000 };

type Point = { x: number; y: number };

/**
 * West of the town square, in tiles. A box from BOX_FROM to BOX_TO touches the round bush (a
 * plant) and the two park benches, nothing else. A circle round CIRCLE_MIDDLE, a tile across to
 * its edge, touches a maple, the two benches and a wooden chair. A freehand loop round LOOP takes
 * the flower barrel and the stool by the maple.
 */
const BOX_FROM = { x: 71.5, y: 67.5 };
const BOX_TO = { x: 74.5, y: 71.5 };
const BOX = { bush: "p1944", benchWest: "i568", benchEast: "i569" };
const CIRCLE_MIDDLE = { x: 73.5, y: 72.5 };
const CIRCLE_EDGE = { x: 74.5, y: 72.5 };
const LOOP = [
  { x: 75.8, y: 65.6 },
  { x: 77.7, y: 65.6 },
  { x: 77.7, y: 67.7 },
  { x: 75.8, y: 67.7 },
  { x: 75.8, y: 65.8 },
];
const LOOPED = { barrel: "i631", stool: "i659" };
/** Empty ground, far from all of them. */
const EMPTY = { x: 67.5, y: 66.5 };

/** The ids on a layer of the page's copy of the map. */
function idsOn(layer: "items" | "plants"): Set<string> {
  const doc = opened.bridge?.doc() as Doc | null | undefined;
  return new Set(doc ? Object.keys(entityLayer(doc, layer).items) : []);
}
/** Whether a thing is still on the map. */
const onMap = (id: string) => idsOn(id.startsWith("p") ? "plants" : "items").has(id);

/** The next frames, drawn. */
async function frames(n = 3) {
  for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
}

/** A colour as numbers. */
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const BLUE = rgb(DEFAULT_HIGHLIGHT_LOOK.selected);

/** How many pixels of a box on the page (page px) are the shape's blue on the marks canvas. */
function bluePixels(box: HTMLElement, a: Point, b: Point): number {
  const c = box.querySelector<HTMLCanvasElement>('canvas[data-layer="marks"]')!;
  const r = box.getBoundingClientRect();
  const k = c.width / r.width;
  const [x0, y0] = [
    Math.floor((Math.min(a.x, b.x) - r.left) * k),
    Math.floor((Math.min(a.y, b.y) - r.top) * k),
  ];
  const [w, h] = [Math.ceil(Math.abs(b.x - a.x) * k) + 1, Math.ceil(Math.abs(b.y - a.y) * k) + 1];
  const data = c.getContext("2d")!.getImageData(x0, y0, w, h).data;
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    const near = [0, 1, 2].every((j) => Math.abs(data[i + j] - BLUE[j]) < 40);
    if (near && data[i + 3] > 200) n++;
  }
  return n;
}

/** The coordinates pill's text ("Tile 67.5, 66.5 · Area E5"), or null when none shows. */
const coordsOf = (canvasElement: HTMLElement) =>
  within(canvasElement).queryByText(/^Tile [\d.]+, [\d.]+/)?.textContent ?? null;

/**
 * The map's box zoomed in on the town square (the Zoom in button, until a tile is `tilePx` or
 * more), and a made-up mouse that aims at points of the island in tiles there.
 */
async function mapOn(canvasElement: HTMLElement, tilePx = 16) {
  const canvas = within(canvasElement);
  const box = await canvas.findByRole("img", { name: /^Petit Planet map/ }, SLOW);
  const rect = box.getBoundingClientRect();
  const size = { w: rect.width, h: rect.height };
  const fit = fitPlan(island.space.bounds, size);
  let steps = 0;
  while (fit.pxPerUnit * ZOOM_STEP ** steps < tilePx) steps++;
  for (let i = 0; i < steps; i++)
    await userEvent.click(canvas.getByRole("button", { name: "Zoom in" }));
  await glideLanded();
  const cam = { ...fit, pxPerUnit: fit.pxPerUnit * ZOOM_STEP ** steps };
  /** A point of the island, in tiles, on the page. */
  const onPage = (tile: Point) => {
    const p = planToScreen(cam, size, tile);
    return { x: rect.left + p.x, y: rect.top + p.y };
  };
  type Keys = { shiftKey?: boolean; altKey?: boolean };
  const event = (tile: Point, keys: Keys = {}) => {
    const p = onPage(tile);
    return { clientX: p.x, clientY: p.y, pointerId: 7, pointerType: "mouse", ...keys };
  };
  return {
    box,
    onPage,
    hover: (tile: Point) => fireEvent.pointerMove(box, event(tile)),
    /** A left press at a point, the keys held. */
    async press(tile: Point, keys: Keys = {}) {
      await fireEvent.pointerMove(box, event(tile, keys));
      await fireEvent.pointerDown(box, { ...event(tile, keys), button: 0, buttons: 1 });
    },
    to: (tile: Point) => fireEvent.pointerMove(box, { ...event(tile), buttons: 1 }),
    letGo: (tile: Point) => fireEvent.pointerUp(box, { ...event(tile), button: 0, buttons: 0 }),
    /** A right press while the left is down (a chord: Chrome sends it as a move). */
    rightPress: (tile: Point) =>
      fireEvent.pointerDown(box, { ...event(tile), button: 2, buttons: 3 }),
    /** A whole drag through the points, the keys held at the press. */
    async drag(points: Point[], keys: Keys = {}) {
      await this.press(points[0], keys);
      for (const p of points.slice(1)) await this.to(p);
      await this.letGo(points[points.length - 1]);
    },
  };
}

/** The planner in the Plan, zoomed in on the town square, the island arrived from the worker. */
async function openedInThePlan(canvasElement: HTMLElement, tilePx?: number) {
  await pickView(canvasElement, "Plan");
  const map = await mapOn(canvasElement, tilePx);
  await waitFor(() => expect(onMap(BOX.bush)).toBe(true), SLOW);
  await frames();
  return map;
}

/** Puts the keyboard on the page, off any control (as after a click on the map). */
const offControls = (canvasElement: HTMLElement) =>
  (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();

/** Takes a select shape by its key, and waits for the options bar to show it. */
async function take(canvasElement: HTMLElement, key: "m" | "o" | "l", name: string) {
  offControls(canvasElement);
  await userEvent.keyboard(key);
  await waitFor(() => expect(within(canvasElement).getByRole("radio", { name })).toBeChecked());
}

/** The selection bar, or null while none shows. */
const barOf = (canvasElement: HTMLElement) =>
  within(canvasElement).queryByRole("toolbar", { name: / options$/ });

/** The bar names this ("3 items options"). */
const barReads = (canvasElement: HTMLElement, name: string) =>
  waitFor(() => expect(barOf(canvasElement)).toHaveAccessibleName(`${name} options`), SLOW);

/** Undo is named after `step`. */
const undoReads = (canvasElement: HTMLElement, step: string) =>
  waitFor(
    () =>
      expect(
        within(canvasElement).getByRole("button", { name: /^(Undo:|Nothing to undo)/ }),
      ).toHaveAccessibleName(`Undo: ${step}`),
    SLOW,
  );

/** Presses Delete on the bar: the selection goes; gives which of `ids` are gone after. */
async function deleteAll(canvasElement: HTMLElement, ids: string[]) {
  const before = opened.bridge!.doc();
  await userEvent.click(within(barOf(canvasElement)!).getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(opened.bridge!.doc()).not.toBe(before), SLOW);
  return ids.filter((id) => !onMap(id));
}

/**
 * With Rectangle (M), a drag from empty ground draws a box with a dashed blue edge from the press
 * to the pointer, the cursor a crosshair; the map doesn't slide (the coordinates under the pointer
 * stay the same) and no selection bar shows while it lasts. Let go, the bush and the two benches it
 * touches are selected and the bar shows over them: "3 items". Its Delete takes all three away, one
 * undo step, "delete 3 items".
 */
export const RectangleInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await openedInThePlan(canvasElement);
    await take(canvasElement, "m", "Rectangle");
    await expect(map.box.style.cursor).toBe("crosshair");
    await map.hover(EMPTY);
    await waitFor(() => expect(coordsOf(canvasElement)).not.toBeNull());
    const here = coordsOf(canvasElement);

    await map.press(BOX_FROM);
    await map.to({ x: 73, y: 69.5 });
    await map.to(BOX_TO);
    await waitFor(() => expect(map.box.dataset.shape).toBe("drawn"));
    await frames();
    // The dashed blue edge along the box's top and its right side, none inside it.
    const [a, b] = [map.onPage(BOX_FROM), map.onPage(BOX_TO)];
    await expect(
      bluePixels(map.box, { x: a.x + 4, y: a.y - 3 }, { x: b.x - 4, y: a.y + 3 }),
    ).toBeGreaterThan(10);
    await expect(
      bluePixels(map.box, { x: b.x - 3, y: a.y + 4 }, { x: b.x + 3, y: b.y - 4 }),
    ).toBeGreaterThan(10);
    await expect(map.box.style.cursor).toBe("crosshair");
    await expect(barOf(canvasElement)).toBeNull();
    await map.letGo(BOX_TO);

    await barReads(canvasElement, "3 items");
    await waitFor(() => expect(map.box.dataset.shape).toBeUndefined());
    // The map never slid: the same ground is under the same point.
    await map.hover(EMPTY);
    await waitFor(() => expect(coordsOf(canvasElement)).toBe(here));

    const ids = Object.values(BOX);
    await expect(await deleteAll(canvasElement, ids)).toEqual(ids);
    await undoReads(canvasElement, "delete 3 items");
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * With Circle (O), a drag from the maple (not selected) draws a circle round it, a tile across: the
 * maple, both benches and the chair are selected, "4 items". With Freehand (L), a loop round the
 * flower barrel and the stool selects just those two; Rotate right on the bar turns both, one undo
 * step, "rotate 2 items".
 */
export const CircleAndFreehandInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await openedInThePlan(canvasElement);
    await take(canvasElement, "o", "Circle");
    await map.press(CIRCLE_MIDDLE);
    await map.to(CIRCLE_EDGE);
    await waitFor(() => expect(map.box.dataset.shape).toBe("drawn"));
    await frames();
    // The edge passes a tile east and a tile north of the middle.
    const east = map.onPage(CIRCLE_EDGE);
    const north = map.onPage({ x: CIRCLE_MIDDLE.x, y: CIRCLE_MIDDLE.y - 1 });
    await expect(
      bluePixels(map.box, { x: east.x - 3, y: east.y - 6 }, { x: east.x + 3, y: east.y + 6 }),
    ).toBeGreaterThan(3);
    await expect(
      bluePixels(map.box, { x: north.x - 6, y: north.y - 3 }, { x: north.x + 6, y: north.y + 3 }),
    ).toBeGreaterThan(3);
    await map.letGo(CIRCLE_EDGE);
    await barReads(canvasElement, "4 items");

    await take(canvasElement, "l", "Freehand");
    await map.press(LOOP[0]);
    for (const p of LOOP.slice(1)) await map.to(p);
    await waitFor(() => expect(map.box.dataset.shape).toBe("drawn"));
    await map.letGo(LOOP[LOOP.length - 1]);
    await barReads(canvasElement, "2 items");

    const turns = () => {
      const doc = opened.bridge!.doc() as Doc;
      const items = entityLayer<Entity & { rot?: number }>(doc, "items").items;
      return Object.values(LOOPED).map((id) => items[id].rot ?? 0);
    };
    const before = turns();
    await userEvent.click(
      within(barOf(canvasElement)!).getByRole("button", { name: "Rotate right" }),
    );
    await undoReads(canvasElement, "rotate 2 items");
    const after = turns();
    await expect(after.every((r, i) => r !== before[i])).toBe(true);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * Set replaces the selection, Add joins it, Subtract cuts from it; Shift adds and Alt subtracts for
 * one drag, whatever the options bar says. A shape over empty ground with Set clears the selection.
 */
export const SetAddSubtractInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const map = await openedInThePlan(canvasElement);
    await take(canvasElement, "m", "Rectangle");
    // A box from the chair (not selected) up to the west bench: the chair, the maple and that
    // bench. A press on a selected thing, or within a pointer's reach of one, would move it.
    // A box round the bush alone, from empty ground more than a pointer's reach from it.
    const BUSH_ONLY = [
      { x: 70.4, y: 69.6 },
      { x: 71.4, y: 68.4 },
    ];
    const round = [
      { x: 73.8, y: 73.4 },
      { x: 73.2, y: 71.6 },
    ];

    await map.drag([BOX_FROM, BOX_TO]);
    await barReads(canvasElement, "3 items");
    // Set: a new box replaces it.
    await map.drag(round);
    await barReads(canvasElement, "3 items");
    // Shift adds the bush; Alt takes both benches out (only the west one was in).
    await map.drag(BUSH_ONLY, { shiftKey: true });
    await barReads(canvasElement, "4 items");
    await map.drag(
      [
        { x: 71.1, y: 71.5 },
        { x: 74.5, y: 71.6 },
      ],
      { altKey: true },
    );
    await barReads(canvasElement, "3 items");

    // The options bar's Add and Subtract do the same for every drag.
    await userEvent.click(canvas.getByRole("radio", { name: "Subtract from the selection" }));
    await map.drag(BUSH_ONLY);
    await barReads(canvasElement, "2 items");
    await userEvent.click(canvas.getByRole("radio", { name: "Add to the selection" }));
    await map.drag([BOX_FROM, BOX_TO]);
    await barReads(canvasElement, "5 items");
    // Shift held with Subtract on still adds; Alt with Add still subtracts.
    await map.drag(LOOP.slice(0, 3), { altKey: true });
    await barReads(canvasElement, "5 items");
    await map.drag([LOOP[0], LOOP[2]], { shiftKey: true });
    await barReads(canvasElement, "7 items");

    // Set again: a box on empty ground selects nothing, so the bar goes.
    await userEvent.click(canvas.getByRole("radio", { name: "Set: replace the selection" }));
    await map.drag([EMPTY, { x: 68.5, y: 66.9 }]);
    await waitFor(() => expect(barOf(canvasElement)).toBeNull());
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** With Plants hidden, the same box takes the two benches and leaves the bush out. */
export const HiddenLayersInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await openedInThePlan(canvasElement);
    const layers = within(await openPanel(canvasElement, "Layers"));
    await userEvent.click(layers.getByRole("button", { name: "Plants" }));
    await take(canvasElement, "m", "Rectangle");
    await map.drag([BOX_FROM, BOX_TO]);
    await barReads(canvasElement, "2 items");
    await expect(await deleteAll(canvasElement, Object.values(BOX))).toEqual([
      BOX.benchWest,
      BOX.benchEast,
    ]);
    await expect(onMap(BOX.bush)).toBe(true);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * A drag that starts on the selection moves it (its see-through copy follows), with Rectangle still
 * in hand; with Shift or Alt held it draws a shape instead. Esc during a shape cancels it: nothing
 * more is selected and the shape goes. So does a right press.
 */
export const MoveAndCancelInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await openedInThePlan(canvasElement);
    await take(canvasElement, "m", "Rectangle");
    await map.drag([LOOP[0], LOOP[2]]);
    await barReads(canvasElement, "2 items");

    // Esc: the shape goes, the selection is as it was.
    await map.press(BOX_FROM);
    await map.to(BOX_TO);
    await waitFor(() => expect(map.box.dataset.shape).toBe("drawn"));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(map.box.dataset.shape).toBeUndefined());
    await map.letGo(BOX_TO);
    await barReads(canvasElement, "2 items");
    // A right press: the same.
    await map.press(BOX_FROM);
    await map.to(BOX_TO);
    await waitFor(() => expect(map.box.dataset.shape).toBe("drawn"));
    await map.rightPress(BOX_TO);
    await waitFor(() => expect(map.box.dataset.shape).toBeUndefined());
    await map.letGo(BOX_TO);
    await barReads(canvasElement, "2 items");

    // With Shift held, a drag that starts on the selection draws instead: the box adds the maple.
    await map.press({ x: 76.5, y: 66.5 }, { shiftKey: true });
    await map.to({ x: 78.5, y: 65.5 });
    await waitFor(() => expect(map.box.dataset.shape).toBe("drawn"));
    await expect(map.box.dataset.ghost).toBeUndefined();
    await map.letGo({ x: 78.5, y: 65.5 });
    await barReads(canvasElement, "3 items");
    await map.drag(
      [
        { x: 79.5, y: 64.2 },
        { x: 78.5, y: 65.5 },
      ],
      { altKey: true },
    );
    await barReads(canvasElement, "2 items");

    // A drag on the selected barrel moves both, two tiles south; no shape is drawn.
    const doc = () => opened.bridge!.doc() as Doc;
    const where = (id: string) => {
      const i = entityLayer<Entity & { mx: number; my: number }>(doc(), "items").items[id];
      return [i.mx, i.my];
    };
    const before = Object.values(LOOPED).map(where);
    const on = { x: 76.5, y: 66.5 };
    await map.press(on);
    await map.to({ x: 76.5, y: 67.5 });
    await map.to({ x: 76.5, y: 68.5 });
    await waitFor(() => expect(map.box.dataset.ghost).toBeDefined());
    await expect(map.box.dataset.shape).toBeUndefined();
    await map.letGo({ x: 76.5, y: 68.5 });
    await undoReads(canvasElement, "move 2 items");
    const after = Object.values(LOOPED).map(where);
    await expect(after).toEqual(before.map(([x, y]) => [x, y + 4]));
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * How often the page draws, in ms between frames: 0 for every frame the browser offers. The test
 * browser draws the island in 3D in software, about a second of the page's time per frame; while
 * the Iso check runs the page draws one frame every few seconds (as in
 * petit-planet-painting.stories.tsx).
 */
let frameEvery = 0;
{
  const raf = window.requestAnimationFrame.bind(window);
  const caf = window.cancelAnimationFrame.bind(window);
  const slowed = new Map<number, { timer: number; frame?: number }>();
  let last = 0;
  window.requestAnimationFrame = (run) => {
    if (frameEvery === 0) return raf(run);
    const id = --last;
    const wait: { timer: number; frame?: number } = {
      timer: window.setTimeout(() => {
        wait.frame = raf((now) => {
          slowed.delete(id);
          run(now);
        });
      }, frameEvery),
    };
    slowed.set(id, wait);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    const wait = slowed.get(id);
    if (!wait) return caf(id);
    slowed.delete(id);
    window.clearTimeout(wait.timer);
    if (wait.frame !== undefined) caf(wait.frame);
  };
}

/** A made-up mouse on the page, in page px. */
function mouseOn(box: HTMLElement) {
  const pointer = { pointerId: 7, pointerType: "mouse" };
  const at = (p: Point) => ({ ...pointer, clientX: p.x, clientY: p.y });
  return {
    hover: (p: Point) => fireEvent.pointerMove(box, at(p)),
    async press(p: Point) {
      await fireEvent.pointerMove(box, at(p));
      await fireEvent.pointerDown(box, { ...at(p), button: 0, buttons: 1 });
    },
    to: (p: Point) => fireEvent.pointerMove(box, { ...at(p), buttons: 1 }),
    letGo: (p: Point) => fireEvent.pointerUp(box, { ...at(p), button: 0, buttons: 0 }),
  };
}

/**
 * In Iso, which frames the whole island round the town square: with Rectangle, a drag west of the
 * square draws the box on the ground with its dashed blue edge, the cursor a crosshair, not the
 * closed hand of a view that slides; let go, the things it touched are selected, and the bar shows
 * over them. Last of the checks: once 3D has been shown, a story after it draws the
 * island in 3D (in software) before its first step can pick the Plan.
 */
export const InIso: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await openedInThePlan(canvasElement, 1);
    const rect = map.box.getBoundingClientRect();
    const at = (fx: number, fy: number) => ({
      x: rect.left + rect.width * fx,
      y: rect.top + rect.height * fy,
    });
    // West of the square: trees, a pond, a few houses.
    const [from, middle, to] = [at(0.36, 0.42), at(0.41, 0.5), at(0.46, 0.58)];
    const mouse = mouseOn(map.box);
    await take(canvasElement, "m", "Rectangle");
    await pickView(canvasElement, "Iso");
    frameEvery = 3_000;
    try {
      // Until 3D is built it shows no ground to draw on: a first box, cancelled with Esc, waits.
      await waitFor(
        async () => {
          await mouse.press(from);
          await mouse.to(to);
          const drawn = map.box.dataset.shape === "drawn";
          await userEvent.keyboard("{Escape}");
          await mouse.letGo(to);
          if (!drawn) throw new Error("no ground under the pointer in 3D yet");
        },
        { timeout: 90_000, interval: 1_000 },
      );
      await expect(barOf(canvasElement)).toBeNull();

      await mouse.press(from);
      await mouse.to(middle);
      await mouse.to(to);
      await waitFor(() => expect(map.box.dataset.shape).toBe("drawn"));
      // A shape is drawn, not the view slid: the cursor is no closed hand.
      await expect(map.box.style.cursor).toBe("crosshair");
      await waitFor(() => expect(bluePixels(map.box, from, to)).toBeGreaterThan(20), {
        timeout: 30_000,
        interval: 500,
      });
      await mouse.letGo(to);
      await waitFor(
        () => expect(barOf(canvasElement)).toHaveAccessibleName(/^\d+ items options$/),
        SLOW,
      );
      await waitFor(() => expect(map.box.dataset.shape).toBeUndefined());
    } finally {
      frameEvery = 0;
    }
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** For pictures: a Rectangle under way over the bush and the benches, in the Plan. */
export const RectangleDragInThePlan: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    const map = await openedInThePlan(canvasElement, 40);
    await take(canvasElement, "m", "Rectangle");
    await map.press(BOX_FROM);
    await map.to({ x: 73, y: 69.5 });
    await map.to(BOX_TO);
  },
};

/** For pictures: a Freehand loop under way round the barrel and the stool, in the Plan. */
export const FreehandDragInThePlan: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    const map = await openedInThePlan(canvasElement, 40);
    await take(canvasElement, "l", "Freehand");
    const loop = [
      { x: 75.6, y: 65.9 },
      { x: 76.4, y: 65.4 },
      { x: 77.4, y: 65.5 },
      { x: 77.9, y: 66.3 },
      { x: 77.7, y: 67.4 },
      { x: 76.8, y: 67.9 },
      { x: 75.9, y: 67.6 },
      { x: 75.6, y: 66.8 },
    ];
    await map.press(loop[0]);
    for (const p of loop.slice(1)) await map.to(p);
  },
};

/** For pictures: the planner in Iso with Rectangle in hand; a script drags the box itself. */
export const RectangleInIso: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    await openedInThePlan(canvasElement, 1);
    await take(canvasElement, "m", "Rectangle");
    await pickView(canvasElement, "Iso");
  },
};
