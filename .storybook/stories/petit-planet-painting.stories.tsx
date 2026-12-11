// Painting paths with Brush and Eraser on Petit Planet's real-size sample island, in the whole
// planner as the app opens it at /petit-planet/planner, with a real editor worker, in Paths mode
// (docs/planner/behaviour.md, Paint tools). With a paint tool in hand the tiles a press would
// change are outlined under the pointer: a square of the size in hand, which `[` and `]` change. A
// drag shows the stroke while it lasts; letting go paints it in the palette's picked type (Brush)
// or erases paths of any type (Eraser), one undo step that Undo names ("paint paths"). A click
// paints one spot. The view never moves. Tiles the rules refuse (the beach, the pond) stay as they
// were, and the problems chip says why. Esc or a right press during a stroke changes nothing;
// with Paths hidden nothing is painted and a note says so. The checks run in the Plan, reading the
// outline off its own canvas, and once in Iso; the stories tagged "!test" are for pictures.

import { bind, gridLayer, loadMap, type Doc } from "@glade/core";
import { petitPlanet } from "@glade/petit-planet-profile";
import { islandCatalog, islandItems, islandPaths, maps } from "@glade/petit-planet-profile/samples";
import {
  islandCategories,
  islandDrawerItems,
  islandPaletteLabel,
  islandPathSwatches,
} from "@glade/petit-planet-ui";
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

/** The sample island's path types, by the names its palette shows. */
const COBBLES = "island-cobble";
const DIRT = "island-dirt";
const NAMES: Record<string, string> = {
  [COBBLES]: "Cobbles",
  [DIRT]: "Dirt track",
  "island-garden": "Garden gravel",
};

/** The island bound to the sample island's catalog: its drawer and its palette of path types. */
const island = bind(petitPlanet.maps.planet, islandCatalog);
const withSamples = games.map((g) =>
  g.id === petitPlanet.id && g.planner
    ? {
        ...g,
        planner: {
          ...g.planner,
          map: island,
          drawer: { categories: islandCategories, items: islandDrawerItems(island, islandItems) },
          palette: {
            label: islandPaletteLabel,
            swatches: islandPathSwatches(
              island,
              islandPaths.map((entry) => ({ entry, meta: { name: NAMES[entry.type] } })),
            ),
          },
        },
      }
    : g,
);

/** The page's bridge to its editor worker, kept so a story can read the map. */
const opened: { bridge: EditorBridge | null } = { bridge: null };

function PaintingPlanner(props: { onError: () => void }) {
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
  title: "Petit Planet/Painting",
  component: PaintingPlanner,
  args: { onError: fn() },
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    opened.bridge = null;
  },
} satisfies Meta<typeof PaintingPlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first picture takes a while in the test browser. */
const SLOW = { timeout: 30_000 };

/** A box of tiles: its top-left tile and its size. */
type Spot = { x: number; y: number; w: number; h: number };
type Point = { x: number; y: number };

/**
 * On the lawn north-east of the town square, in tiles: no path, no plant. The stroke runs east
 * along a row from FROM to TO; at Size 3 it covers STROKE.
 */
const FROM = { x: 88.5, y: 66.5 };
const TO = { x: 95.5, y: 66.5 };
const STROKE: Spot = { x: 87, y: 65, w: 10, h: 3 };
/** Where a click paints, on the lawn west of the maple: at Size 3, CLICKED. */
const CLICK = { x: 74.5, y: 65.5 };
const CLICKED: Spot = { x: 73, y: 64, w: 3, h: 3 };
/** Where a drag of the Hand starts, to slide the map. */
const EMPTY = { x: 67.5, y: 66.5 };

/** The path type on each tile of a spot, row by row (null for none). */
function pathsIn(s: Spot): (string | null)[] {
  const doc = opened.bridge?.doc() as Doc | null | undefined;
  if (!doc) return [];
  const cells = gridLayer<string | null>(doc, "paths").cells;
  const out: (string | null)[] = [];
  for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) out.push(cells[y][x]);
  return out;
}

/** Every tile of a spot holds `type` (null: no path). */
const allOf = (s: Spot, type: string | null) => pathsIn(s).map(() => type);

/** How many tiles of the island hold `type`. */
function countOf(type: string): number {
  const doc = opened.bridge?.doc() as Doc | null | undefined;
  if (!doc) return 0;
  return gridLayer<string | null>(doc, "paths")
    .cells.flat()
    .filter((c) => c === type).length;
}

/** The next frames, drawn. */
async function frames(n = 3) {
  for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
}

/** A colour (#rrggbb) as numbers. */
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const HOVER = rgb(DEFAULT_HIGHLIGHT_LOOK.hover);

/** The box round the outline's yellow on the marks canvas, on the page; null for none. */
function outlineOnPage(box: HTMLElement) {
  const c = box.querySelector<HTMLCanvasElement>('canvas[data-layer="marks"]')!;
  const r = c.getBoundingClientRect();
  const k = c.width / r.width;
  const data = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200 || ![0, 1, 2].every((j) => Math.abs(data[i + j] - HOVER[j]) < 40))
      continue;
    const p = i / 4;
    const [x, y] = [p % c.width, Math.floor(p / c.width)];
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  }
  if (x0 > x1) return null;
  return {
    x0: r.left + x0 / k,
    y0: r.top + y0 / k,
    x1: r.left + (x1 + 1) / k,
    y1: r.top + (y1 + 1) / k,
  };
}

/**
 * The map's box zoomed in on the town square (the Zoom in button, until a tile is `tilePx` or
 * more), and a made-up mouse that aims at points of the island in tiles there: it moves, presses,
 * drags and lets go, and reads the outline off the marks canvas.
 */
async function mapOn(canvasElement: HTMLElement, tilePx = 20) {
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
  const slid = { x: 0, y: 0 };
  /**
   * A point of the island, in tiles, on the page. The box is measured each time: the bars round
   * the map change with the mode and the tool, and the view keeps its middle in the box's middle.
   */
  const onPage = (tile: Point) => {
    const r = box.getBoundingClientRect();
    const p = planToScreen(cam, { w: r.width, h: r.height }, tile);
    return { x: r.left + p.x + slid.x, y: r.top + p.y + slid.y };
  };
  const event = (tile: Point) => {
    const p = onPage(tile);
    return { clientX: p.x, clientY: p.y, pointerId: 7, pointerType: "mouse" };
  };
  const map = {
    box,
    /** How many page px a tile is across. */
    px: cam.pxPerUnit,
    hover: (at: Point) => fireEvent.pointerMove(box, event(at)),
    /** Presses the left button on a point of the island (tiles). */
    async press(at: Point) {
      await fireEvent.pointerMove(box, event(at));
      await fireEvent.pointerDown(box, { ...event(at), button: 0, buttons: 1 });
    },
    /** Moves the pressed pointer to a point of the island (tiles). */
    to: (at: Point) => fireEvent.pointerMove(box, { ...event(at), buttons: 1 }),
    /** Lets go of the left button over a point of the island (tiles). */
    letGo: (at: Point) => fireEvent.pointerUp(box, { ...event(at), button: 0, buttons: 0 }),
    /** A drag in a straight line, a tile a step, let go at the end. */
    async drag(from: Point, to: Point) {
      await map.press(from);
      const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y)));
      for (let i = 1; i <= steps; i++)
        await map.to({
          x: from.x + ((to.x - from.x) * i) / steps,
          y: from.y + ((to.y - from.y) * i) / steps,
        });
      await map.letGo(to);
    },
    /** A right press and its release while the left button is held (a chord). */
    async rightClick(at: Point) {
      await fireEvent.pointerMove(box, { ...event(at), button: 2, buttons: 3 });
      await fireEvent.pointerMove(box, { ...event(at), button: 2, buttons: 1 });
    },
    /** A click on a point of the island (tiles). */
    async click(at: Point) {
      await map.press(at);
      await map.letGo(at);
    },
    /**
     * Slides the map with a drag of the Hand (in hand first), so the island's point `at` comes to
     * the middle of the map's box.
     */
    async slideTo(at: Point) {
      const r = box.getBoundingClientRect();
      const middle = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      const [a, b] = [onPage(EMPTY), onPage(at)];
      const [dx, dy] = [middle.x - b.x, middle.y - b.y];
      const steps = Math.ceil(Math.hypot(dx, dy) / 20);
      const there = (i: number) => ({
        ...event(EMPTY),
        clientX: a.x + (dx * i) / steps,
        clientY: a.y + (dy * i) / steps,
      });
      await map.press(EMPTY);
      for (let i = 1; i <= steps; i++)
        await fireEvent.pointerMove(box, { ...there(i), buttons: 1 });
      await fireEvent.pointerUp(box, { ...there(steps), button: 0, buttons: 0 });
      slid.x += dx;
      slid.y += dy;
    },
    /** The outline's box on the page, after the next frames; null for none. */
    async outline() {
      await frames();
      return outlineOnPage(box);
    },
    /** Whether the outline is round a spot and no more, give or take 3 px. */
    async outlines(s: Spot) {
      const o = await map.outline();
      if (!o) return false;
      const a = onPage(s);
      const b = onPage({ x: s.x + s.w, y: s.y + s.h });
      return [a.x - o.x0, a.y - o.y0, b.x - o.x1, b.y - o.y1].every((d) => Math.abs(d) <= 3);
    },
  };
  return map;
}

type MapOn = Awaited<ReturnType<typeof mapOn>>;

/** The story's keyboard: one for the whole story, so a key held is let go. */
type Keys = ReturnType<typeof userEvent.setup>;

/**
 * The planner in the Plan, zoomed in on the town square, the island arrived from the worker; in
 * Paths, with `tool` ("b" Brush, "x" Eraser) at `size`, and `type` picked in the palette.
 */
async function painting(
  canvasElement: HTMLElement,
  opts: { tool?: "b" | "x"; size?: number; type?: string; tilePx?: number } = {},
) {
  await pickView(canvasElement, "Plan");
  const map = await mapOn(canvasElement, opts.tilePx);
  await waitFor(() => expect(opened.bridge?.doc()).toBeTruthy(), SLOW);
  const keys = userEvent.setup();
  offControls(canvasElement);
  await keys.keyboard("2");
  if (opts.type) await pick(canvasElement, opts.type);
  offControls(canvasElement);
  await keys.keyboard(opts.tool ?? "b");
  await resize(canvasElement, keys, opts.size ?? 3);
  await frames();
  return { map, keys };
}

/** Picks a path type in the palette. */
async function pick(canvasElement: HTMLElement, type: string) {
  const group = within(canvasElement).getByRole("radiogroup", { name: islandPaletteLabel });
  await userEvent.click(within(group).getByRole("radio", { name: NAMES[type] }));
  await waitFor(() =>
    expect(within(group).getByRole("radio", { name: NAMES[type] })).toBeChecked(),
  );
}

/** The Size slider in the options bar. */
const sizeSlider = (canvasElement: HTMLElement) =>
  within(within(canvasElement).getByRole("region", { name: "Tool options" })).getByRole("slider", {
    name: "Size",
  });

/** Sets the size with `[` and `]`, as a person would. In user-event, "[[" is one "[". */
async function resize(canvasElement: HTMLElement, keys: Keys, size: number) {
  offControls(canvasElement);
  const now = Number((sizeSlider(canvasElement) as HTMLInputElement).value);
  if (size > now) await keys.keyboard("]".repeat(size - now));
  if (size < now) await keys.keyboard("[[".repeat(now - size));
  await waitFor(() => expect(sizeSlider(canvasElement)).toHaveValue(String(size)));
}

/** The Undo button, named after the step it would take back. */
const undoButton = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("button", { name: /^(Undo:|Nothing to undo)/ });

/** Undo is named after `step` ("paint paths"), or there is nothing to undo. */
const undoReads = (canvasElement: HTMLElement, step: string | null) =>
  waitFor(
    () =>
      expect(undoButton(canvasElement)).toHaveAccessibleName(
        step ? `Undo: ${step}` : "Nothing to undo",
      ),
    SLOW,
  );

/** What screen readers last heard from the problems chip. */
const chipSaid = (canvasElement: HTMLElement) =>
  canvasElement.querySelector(".glade-problems [role=status]")?.textContent?.trim() ?? "";

/**
 * The problems chip's messages, by rule and title, read in its tray; then Dismiss all takes them
 * away (the chip goes, and the page's accessibility checks after the story see no title showing).
 */
async function chipMessages(canvasElement: HTMLElement) {
  const chip = canvasElement.querySelector<HTMLElement>(".glade-problems-chip");
  if (!chip) return [];
  await userEvent.click(chip);
  const tray = await within(canvasElement).findByRole("dialog", { name: "Problems" });
  const out = [...tray.querySelectorAll<HTMLElement>(".glade-problems-message")].map((m) => ({
    rule: m.dataset.rule,
    title: m.querySelector(".glade-problems-name")?.firstChild?.textContent,
  }));
  await userEvent.click(within(tray).getByRole("button", { name: "Dismiss all" }));
  offControls(canvasElement);
  return out;
}

/** Puts the keyboard on the page, off any control (as after a click on the map). */
const offControls = (canvasElement: HTMLElement) =>
  (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();

/** A row of the Layers panel, opened first. */
const layerRow = async (canvasElement: HTMLElement, name: string) =>
  within(await openPanel(canvasElement, "Layers")).getByRole("button", { name });

/** Waits until the page's copy of the map is a new one, the worker's answer in. */
const changed = (before: unknown) =>
  waitFor(() => expect(opened.bridge?.doc()).not.toBe(before), SLOW);

/**
 * Brush at Size 3: the pointer over the lawn outlines 3 × 3 tiles round it, and the outline follows
 * the pointer; `]` makes it 4 × 4, `[` twice 2 × 2 (an even size centres on the nearest corner).
 * Hovering paints nothing. With the Pointer back, nothing is outlined.
 */
export const BrushOutlineInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const { map, keys } = await painting(canvasElement);
    const before = opened.bridge!.doc();
    await map.hover(FROM);
    await waitFor(async () => expect(await map.outlines({ x: 87, y: 65, w: 3, h: 3 })).toBe(true));
    await expect(map.box.style.cursor).toBe("crosshair");
    // It follows the pointer.
    await map.hover({ x: 90.5, y: 64.5 });
    await waitFor(async () => expect(await map.outlines({ x: 89, y: 63, w: 3, h: 3 })).toBe(true));
    await map.hover(FROM);

    // ] and [ resize it, under the pointer as it rests.
    await resize(canvasElement, keys, 4);
    await waitFor(async () => expect(await map.outlines({ x: 87, y: 65, w: 4, h: 4 })).toBe(true));
    await resize(canvasElement, keys, 2);
    await waitFor(async () => expect(await map.outlines({ x: 88, y: 66, w: 2, h: 2 })).toBe(true));
    await resize(canvasElement, keys, 1);
    await waitFor(async () => expect(await map.outlines({ x: 88, y: 66, w: 1, h: 1 })).toBe(true));
    await expect(opened.bridge!.doc()).toBe(before);

    // The Pointer back: no outline.
    offControls(canvasElement);
    await keys.keyboard("v");
    await waitFor(() =>
      expect(within(canvasElement).getByRole("radio", { name: "Pointer" })).toBeChecked(),
    );
    await waitFor(async () => expect(await map.outline()).toBeNull());
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * A drag with Brush shows the stroke while it lasts (outlined round all it covers, nothing painted
 * yet) and the view stays where it is; letting go paints it in the palette's picked type, one undo
 * step that Undo names, "paint paths". A click paints one spot. Undo takes each back whole.
 */
export const BrushStrokeInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const { map } = await painting(canvasElement, { type: DIRT });
    await expect(pathsIn(STROKE)).toEqual(allOf(STROKE, null));
    await undoReads(canvasElement, null);

    // The stroke under way: outlined, painted nothing, and the map stays put.
    await map.press(FROM);
    await map.to({ x: 90.5, y: 66.5 });
    await map.to({ x: 93.5, y: 66.5 });
    await map.to(TO);
    await waitFor(async () => expect(await map.outlines(STROKE)).toBe(true));
    await expect(map.box.style.cursor).toBe("crosshair");
    await expect(pathsIn(STROKE)).toEqual(allOf(STROKE, null));

    // Let go: painted Dirt track, one undo step.
    const before = opened.bridge!.doc();
    await map.letGo(TO);
    await changed(before);
    await expect(pathsIn(STROKE)).toEqual(allOf(STROKE, DIRT));
    await undoReads(canvasElement, "paint paths");
    // The view never moved: the outline is where the tiles are.
    await map.hover(FROM);
    await waitFor(async () => expect(await map.outlines({ x: 87, y: 65, w: 3, h: 3 })).toBe(true));

    // A click paints one spot, another step.
    await expect(pathsIn(CLICKED)).toEqual(allOf(CLICKED, null));
    const painted = opened.bridge!.doc();
    await map.click(CLICK);
    await changed(painted);
    await expect(pathsIn(CLICKED)).toEqual(allOf(CLICKED, DIRT));
    await expect(pathsIn({ ...CLICKED, x: CLICKED.x - 1, w: 1 })).toEqual([null, null, null]);
    await undoReads(canvasElement, "paint paths");

    // Undo takes back the click, then the whole stroke.
    await userEvent.click(undoButton(canvasElement));
    await waitFor(() => expect(pathsIn(CLICKED)).toEqual(allOf(CLICKED, null)), SLOW);
    await expect(pathsIn(STROKE)).toEqual(allOf(STROKE, DIRT));
    await userEvent.click(undoButton(canvasElement));
    await waitFor(() => expect(pathsIn(STROKE)).toEqual(allOf(STROKE, null)), SLOW);
    await undoReads(canvasElement, null);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * Eraser does the same and removes paths of any type: a stroke across the Dirt track just painted,
 * the lawn and the town square's cobbled ring leaves no path there, one undo step, "erase paths".
 */
export const EraserInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const { map, keys } = await painting(canvasElement, { type: DIRT });
    let before = opened.bridge!.doc();
    await map.drag(FROM, TO);
    await changed(before);
    await undoReads(canvasElement, "paint paths");

    // Down across the dirt (rows 65 to 67), the lawn (68) and the cobbles (69 and 70).
    const across: Spot = { x: 89, y: 65, w: 3, h: 6 };
    await expect(pathsIn({ ...across, y: 69, h: 2 })).toEqual(allOf({ ...across, h: 2 }, COBBLES));
    offControls(canvasElement);
    await keys.keyboard("x");
    await waitFor(() =>
      expect(within(canvasElement).getByRole("radio", { name: "Eraser" })).toBeChecked(),
    );
    await map.hover({ x: 90.5, y: 66.5 });
    await waitFor(async () => expect(await map.outlines({ x: 89, y: 65, w: 3, h: 3 })).toBe(true));
    await map.press({ x: 90.5, y: 66.5 });
    await map.to({ x: 90.5, y: 68 });
    await map.to({ x: 90.5, y: 69.5 });
    await waitFor(async () => expect(await map.outlines(across)).toBe(true));
    before = opened.bridge!.doc();
    await map.letGo({ x: 90.5, y: 69.5 });
    await changed(before);
    await expect(pathsIn(across)).toEqual(allOf(across, null));
    // The rest of the stroke is still Dirt track.
    await expect(pathsIn({ x: 87, y: 65, w: 2, h: 3 })).toEqual(allOf({ ...across, h: 2 }, DIRT));
    await undoReads(canvasElement, "erase paths");

    // Undo brings both types back.
    await userEvent.click(undoButton(canvasElement));
    await waitFor(() =>
      expect(pathsIn({ ...across, h: 3 })).toEqual(allOf(across, DIRT).slice(0, 9)),
    );
    await expect(pathsIn({ ...across, y: 69, h: 2 })).toEqual(allOf({ ...across, h: 2 }, COBBLES));
    await undoReads(canvasElement, "paint paths");
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * Tiles the rules refuse stay as they were, and the problems chip says why. North of the town, a
 * stroke from the lawn south into the pond paints the lawn and leaves the water and its sloping
 * shore; one north onto the beach leaves the sand and the slope above it. The chip lists "Path can't
 * go here" (the beach) and "Path needs flat ground" (the shore and the water).
 */
export const RefusedTilesInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const { map, keys } = await painting(canvasElement, { type: DIRT, tilePx: 12 });
    // The Hand slides the map up to the pond, then Brush again.
    offControls(canvasElement);
    await keys.keyboard("h");
    await map.slideTo({ x: 73.5, y: 21 });
    offControls(canvasElement);
    await keys.keyboard("b");
    await map.hover({ x: 73.5, y: 19.5 });
    await waitFor(async () => expect(await map.outlines({ x: 72, y: 18, w: 3, h: 3 })).toBe(true));

    // South into the pond: the lawn painted, rows 18 to 23 and a tile of 24; the shore and water not.
    let before = opened.bridge!.doc();
    await map.drag({ x: 73.5, y: 19.5 }, { x: 73.5, y: 27.5 });
    await changed(before);
    const lawn: Spot = { x: 72, y: 18, w: 3, h: 6 };
    await expect(pathsIn(lawn)).toEqual(allOf(lawn, DIRT));
    await expect(pathsIn({ x: 72, y: 24, w: 3, h: 1 })).toEqual([DIRT, null, null]);
    const pond: Spot = { x: 72, y: 25, w: 3, h: 4 };
    await expect(pathsIn(pond)).toEqual(allOf(pond, null));
    await waitFor(() => expect(chipSaid(canvasElement)).toMatch(/^New: Path needs flat ground/));
    await undoReads(canvasElement, "paint paths");

    // North onto the beach: the lawn's last row painted; the slope (16) and the sand (13 to 15) not.
    before = opened.bridge!.doc();
    await map.drag({ x: 73.5, y: 19.5 }, { x: 73.5, y: 14.5 });
    await changed(before);
    await expect(pathsIn({ x: 72, y: 17, w: 3, h: 1 })).toEqual(allOf(lawn, DIRT).slice(0, 3));
    const beach: Spot = { x: 72, y: 13, w: 3, h: 4 };
    await expect(pathsIn(beach)).toEqual(allOf(beach, null));
    await waitFor(() => expect(chipSaid(canvasElement)).toMatch(/^New: /));
    const said = await chipMessages(canvasElement);
    await expect(said).toEqual(
      expect.arrayContaining([
        { rule: "P1", title: "Path can't go here" },
        { rule: "P2", title: "Path needs flat ground" },
      ]),
    );
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * Esc during a stroke changes nothing, and nor does a right press (no menu opens); letting go after
 * paints nothing. With Paths hidden in Layers nothing is outlined, a drag or a click paints
 * nothing, the view stays put, and the problems chip says "Paths are hidden".
 */
export const CancelledAndHiddenInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const { map } = await painting(canvasElement);
    const before = opened.bridge!.doc();

    // Esc: the stroke goes, the outline is back under the pointer, and nothing is painted.
    await map.press(FROM);
    await map.to({ x: 92.5, y: 66.5 });
    await waitFor(async () => expect(await map.outlines({ ...STROKE, w: 7 })).toBe(true));
    offControls(canvasElement);
    await userEvent.keyboard("{Escape}");
    await waitFor(async () => expect(await map.outlines({ x: 91, y: 65, w: 3, h: 3 })).toBe(true));
    await map.letGo({ x: 92.5, y: 66.5 });
    await frames();
    await expect(opened.bridge!.doc()).toBe(before);
    await expect(pathsIn(STROKE)).toEqual(allOf(STROKE, null));

    // A right press: the same, and no menu opens.
    await map.press(FROM);
    await map.to(TO);
    await waitFor(async () => expect(await map.outlines(STROKE)).toBe(true));
    await map.rightClick(TO);
    await waitFor(async () => expect(await map.outlines({ x: 94, y: 65, w: 3, h: 3 })).toBe(true));
    await map.letGo(TO);
    await frames();
    await expect(opened.bridge!.doc()).toBe(before);
    await expect(within(canvasElement.ownerDocument.body).queryByRole("menu")).toBeNull();
    await undoReads(canvasElement, null);

    // Paths hidden: no outline, nothing painted, and a note says why.
    await userEvent.click(await layerRow(canvasElement, "Paths"));
    offControls(canvasElement);
    await map.hover(FROM);
    await waitFor(async () => expect(await map.outline()).toBeNull());
    await map.drag(FROM, TO);
    await waitFor(() => expect(chipSaid(canvasElement)).toMatch(/^New: Paths are hidden/));
    await map.click(CLICK);
    await frames();
    await expect(opened.bridge!.doc()).toBe(before);
    await expect(await map.outline()).toBeNull();
    await waitFor(() => expect(chipSaid(canvasElement)).toMatch(/^New: Paths are hidden, 2 times/));

    // Shown again: the outline is back where the tiles are (the drag moved no view).
    await userEvent.click(await layerRow(canvasElement, "Paths"));
    offControls(canvasElement);
    await map.hover(FROM);
    await waitFor(async () => expect(await map.outlines({ x: 87, y: 65, w: 3, h: 3 })).toBe(true));
    await expect(await chipMessages(canvasElement)).toEqual([
      { rule: "hidden:paths", title: "Paths are hidden" },
    ]);
    await undoReads(canvasElement, null);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * How often the page draws, in ms between frames: 0 for every frame the browser offers. The test
 * browser draws the island in 3D in software, about a second of the page's time per frame; while
 * the Iso check runs the page draws one frame every few seconds (as in
 * petit-planet-moving.stories.tsx).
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
 * The outline's box on the page in 3D, once a frame has drawn it. The pointer moves there again
 * while it waits: until the scene is built, the ground under it is not known.
 */
const outlineIn3d = (
  map: MapOn,
  hover: () => Promise<unknown>,
  ok: (o: NonNullable<ReturnType<typeof outlineOnPage>>) => boolean = () => true,
) =>
  waitFor(
    async () => {
      await hover();
      const o = outlineOnPage(map.box);
      if (!o || !ok(o)) throw new Error("no outline there in 3D yet");
      return o;
    },
    { timeout: 90_000, interval: 1_000 },
  );

/**
 * In Iso, which frames the whole island (its middle on the town square, where paths can't go):
 * Brush at Size 3 outlines the tiles under the pointer, and a drag to the east paints, one undo
 * step, "paint paths" (dragged on the square, it is refused and the chip says why: the story tries
 * again a few tiles further north, on the lawn). The same drag with Eraser takes away just what it
 * painted, "erase paths": the view stayed put. Each change builds the island in 3D again, in
 * software here, and each frame waits: the story keeps to two changes and one outline. Last of the
 * checks: once 3D has been shown, the page has three.js loaded, and a story after it draws the
 * island in 3D (in software) before its first step can pick the Plan.
 */
export const InIso: Story = {
  play: async ({ canvasElement, args }) => {
    const { map, keys } = await painting(canvasElement, { type: DIRT, tilePx: 1 });
    const rect = map.box.getBoundingClientRect();
    const middle = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    const mouse = mouseOn(map.box);
    await pickView(canvasElement, "Iso");
    frameEvery = 3_000;
    try {
      // The outline at the middle, which tells how big a tile is on screen.
      const mid = await outlineIn3d(map, () => mouse.hover(middle));
      const deep = (mid.y1 - mid.y0) / 3;
      const across = mid.x1 - mid.x0;
      await expect(across).toBeGreaterThan(deep);
      const dirt = countOf(DIRT);
      const strokeAt = async (at: Point) => {
        await mouse.press(at);
        await mouse.to({ x: at.x + across, y: at.y });
        await mouse.to({ x: at.x + 2 * across, y: at.y });
        await mouse.letGo({ x: at.x + 2 * across, y: at.y });
      };

      // North of the middle, a drag to the east: painted, or refused on the square.
      let lawn: Point | null = null;
      for (let k = 12; k <= 40 && !lawn; k += 4) {
        const at = { x: middle.x, y: middle.y - k * deep };
        const [before, said] = [opened.bridge!.doc(), chipSaid(canvasElement)];
        await strokeAt(at);
        await waitFor(
          () =>
            expect(opened.bridge!.doc() !== before || chipSaid(canvasElement) !== said).toBe(true),
          SLOW,
        );
        if (opened.bridge!.doc() !== before) lawn = at;
      }
      await expect(lawn).not.toBeNull();
      await expect(countOf(DIRT)).toBeGreaterThan(dirt + 9);
      await undoReads(canvasElement, "paint paths");

      // Eraser, the same drag: just what was painted goes.
      offControls(canvasElement);
      await keys.keyboard("x");
      await waitFor(() =>
        expect(within(canvasElement).getByRole("radio", { name: "Eraser" })).toBeChecked(),
      );
      const before = opened.bridge!.doc();
      await strokeAt(lawn!);
      await changed(before);
      await expect(countOf(DIRT)).toBe(dirt);
      await undoReads(canvasElement, "erase paths");
      // Any refusal on the way said why; Dismiss all takes it away.
      for (const m of await chipMessages(canvasElement))
        await expect(m).toEqual({ rule: "P1", title: "Path can't go here" });
    } finally {
      frameEvery = 0;
    }
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** For pictures: the planner in Paths, Brush at Size 3, the lawn of the stroke in the open. */
async function pictureInThePlan(canvasElement: HTMLElement) {
  const { map, keys } = await painting(canvasElement, { type: DIRT, tilePx: 40 });
  offControls(canvasElement);
  await keys.keyboard("h");
  await map.slideTo({ x: 91, y: 66 });
  offControls(canvasElement);
  await keys.keyboard("b");
  return map;
}

/** For pictures: Brush at Size 3 over the lawn in the Plan, the pointer resting. */
export const OutlineInThePlan: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    const map = await pictureInThePlan(canvasElement);
    await map.hover(FROM);
  },
};

/** For pictures: a Dirt track painted in the Plan, then a second stroke under way, north. */
export const StrokeInThePlan: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    const map = await pictureInThePlan(canvasElement);
    const before = opened.bridge!.doc();
    await map.drag(FROM, TO);
    await changed(before);
    await map.press(TO);
    await map.to({ x: 95.5, y: 65 });
    await map.to({ x: 95.5, y: 63 });
    await map.to({ x: 95.5, y: 61.5 });
  },
};

/**
 * For pictures: Brush at Size 3 in Iso, which frames the whole island round the town square. A
 * script zooms in, hovers the lawn north of the square and paints there itself
 * (docs/planner/img/painting-iso.jpg, painting-iso-stroke.jpg).
 */
export const BrushInIso: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    await painting(canvasElement, { type: DIRT });
    await pickView(canvasElement, "Iso");
  },
};
