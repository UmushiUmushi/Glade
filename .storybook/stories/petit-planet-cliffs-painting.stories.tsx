// Brush and Eraser in Cliffs on Petit Planet's real-size sample island, in the whole planner as the
// app opens it at /petit-planet/planner, with a real editor worker (docs/planner/behaviour.md,
// One-layer tools). Before a press the blocks it would change are outlined: those of the square
// under the pointer at the level of the block under it, and a label by the pointer names the
// change ("Level 2 → 3"). A drag begun on level 2 raises only the level-2 blocks under it, by one
// level however often it passes; the Eraser lowers them; other levels stay. Letting go is one undo
// step that Undo names ("raise land", "lower land"); Esc or a right press cancels. Blocks the rules
// refuse stay, and the problems chip says why. The checks run in the Plan, reading the outline off
// its own canvas, and once in Iso; the stories tagged "!test" are for pictures.
//
// The spot, east of the town on the eastern hill's west slope (blocks; a block is a tile wide,
// centred on a tile corner, so block (x, y) is round the island's point (x, y) in tiles): along
// rows 99 to 101, blocks 110 to 113 are level 1, 114 to 121 level 2, 122 to 132 level 3.

import { bind, loadMap } from "@glade/core";
import { petitPlanet, terrainAt, terrainGrid, type MapDoc } from "@glade/petit-planet-profile";
import { islandCatalog, maps } from "@glade/petit-planet-profile/samples";
import { DEFAULT_HIGHLIGHT_LOOK, fitPlan, planToScreen, ZOOM_STEP } from "@glade/viewport";
import { App } from "@glade/web/src/app/app";
import { games } from "@glade/web/src/app/games";
import { memoryHistory } from "@glade/web/src/app/routes";
import type { ApiClient } from "@glade/web/src/platform/api-client";
import { browserEditor, type EditorBridge } from "@glade/web/src/platform/editor-bridge";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import { glideLanded, pickView } from "./planner-steps";

/** The planner never asks the server anything yet (only the home page does). */
const api: ApiClient = { getJson: () => new Promise(() => {}) };

/** The island bound to the sample island's catalog. */
const island = bind(petitPlanet.maps.planet, islandCatalog);
const withSamples = games.map((g) =>
  g.id === petitPlanet.id && g.planner ? { ...g, planner: { ...g.planner, map: island } } : g,
);

/** The page's bridge to its editor worker, kept so a story can read the map. */
const opened: { bridge: EditorBridge | null } = { bridge: null };

function CliffsPlanner(props: { onError: () => void }) {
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
      layout="desktop"
      openEditor={open}
    />
  );
}

const meta = {
  title: "Petit Planet/Cliffs painting",
  component: CliffsPlanner,
  args: { onError: fn() },
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    opened.bridge = null;
    frameEvery = 0;
  },
} satisfies Meta<typeof CliffsPlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

const SLOW = { timeout: 30_000 };

type Point = { x: number; y: number };
/** A box of blocks: its top-left block and its size. */
type Blocks = { x: number; y: number; w: number; h: number };

/** Where the map is slid to, and where a stroke begins: a level-2 block. */
const MIDDLE = { x: 118, y: 100 };
const ON_TWO = { x: 116, y: 100 };
/** Where a drag of the Hand starts, to slide the map: the lawn by the town. */
const EMPTY = { x: 67.5, y: 66.5 };

/** The levels of a box of blocks, row by row: "1 2 2 3"; a wet block is "~". */
function levelsIn(b: Blocks): string[] {
  const doc = opened.bridge?.doc() as MapDoc | null | undefined;
  if (!doc) return [];
  const out: string[] = [];
  for (let y = b.y; y < b.y + b.h; y++) {
    const row: string[] = [];
    for (let x = b.x; x < b.x + b.w; x++) {
      const c = terrainAt(doc, x, y);
      row.push(c?.water ? "~" : String(c?.h));
    }
    out.push(row.join(" "));
  }
  return out;
}

/** How many dry blocks of the island stand at each level, 0 to 8. */
function levelCounts(): number[] {
  const doc = opened.bridge?.doc() as MapDoc | null | undefined;
  const counts = Array(9).fill(0);
  if (!doc) return counts;
  for (const row of terrainGrid(doc)) for (const c of row) if (!c.water) counts[c.h]++;
  return counts;
}

/** The rows 99 to 101 from block 110 to 125, as on the sample island before any stroke. */
const ROWS: Blocks = { x: 110, y: 99, w: 16, h: 3 };
const BEFORE = Array(3).fill("1 1 1 1 2 2 2 2 2 2 2 2 3 3 3 3");

async function frames(n = 3) {
  for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
}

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
 * The map's box zoomed in (the Zoom in button, until a tile is `tilePx` or more), and a made-up
 * mouse that aims at points of the island in tiles: it moves, presses, drags and lets go, and
 * reads the outline off the marks canvas.
 */
async function mapOn(canvasElement: HTMLElement, tilePx = 20) {
  const canvas = within(canvasElement);
  const box = await canvas.findByRole("img", { name: /^Petit Planet map/ }, SLOW);
  const rect = box.getBoundingClientRect();
  const fit = fitPlan(island.space.bounds, { w: rect.width, h: rect.height });
  let steps = 0;
  while (fit.pxPerUnit * ZOOM_STEP ** steps < tilePx) steps++;
  for (let i = 0; i < steps; i++)
    await userEvent.click(canvas.getByRole("button", { name: "Zoom in" }));
  await glideLanded();
  const cam = { ...fit, pxPerUnit: fit.pxPerUnit * ZOOM_STEP ** steps };
  const slid = { x: 0, y: 0 };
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
    onPage,
    hover: (at: Point) => fireEvent.pointerMove(box, event(at)),
    async press(at: Point) {
      await fireEvent.pointerMove(box, event(at));
      await fireEvent.pointerDown(box, { ...event(at), button: 0, buttons: 1 });
    },
    to: (at: Point) => fireEvent.pointerMove(box, { ...event(at), buttons: 1 }),
    letGo: (at: Point) => fireEvent.pointerUp(box, { ...event(at), button: 0, buttons: 0 }),
    /** A drag through points, a tile a step, let go at the last. */
    async drag(...points: Point[]) {
      await map.press(points[0]);
      for (let k = 1; k < points.length; k++) {
        const [from, to] = [points[k - 1], points[k]];
        const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y)));
        for (let i = 1; i <= steps; i++)
          await map.to({
            x: from.x + ((to.x - from.x) * i) / steps,
            y: from.y + ((to.y - from.y) * i) / steps,
          });
      }
      await map.letGo(points[points.length - 1]);
    },
    async rightClick(at: Point) {
      await fireEvent.pointerMove(box, { ...event(at), button: 2, buttons: 3 });
      await fireEvent.pointerMove(box, { ...event(at), button: 2, buttons: 1 });
    },
    async click(at: Point) {
      await map.press(at);
      await map.letGo(at);
    },
    /** Slides the map with a drag of the Hand, so the island's point `at` comes to the middle. */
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
    async outline() {
      await frames();
      return outlineOnPage(box);
    },
    /** Whether the outline is round a box of blocks and no more, give or take 3 px. */
    async outlines(b: Blocks) {
      const o = await map.outline();
      if (!o) return false;
      const a = onPage({ x: b.x - 0.5, y: b.y - 0.5 });
      const z = onPage({ x: b.x + b.w - 0.5, y: b.y + b.h - 0.5 });
      return [a.x - o.x0, a.y - o.y0, z.x - o.x1, z.y - o.y1].every((d) => Math.abs(d) <= 3);
    },
  };
  return map;
}

type Keys = ReturnType<typeof userEvent.setup>;

const offControls = (canvasElement: HTMLElement) =>
  (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();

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

/**
 * The planner in the Plan, zoomed in and slid to the spot, the island arrived from the worker; in
 * Cliffs, with `tool` ("b" Brush, "x" Eraser) at `size`.
 */
async function cliffs(
  canvasElement: HTMLElement,
  opts: { tool?: "b" | "x"; size?: number; tilePx?: number } = {},
) {
  await pickView(canvasElement, "Plan");
  const map = await mapOn(canvasElement, opts.tilePx);
  await waitFor(() => expect(opened.bridge?.doc()).toBeTruthy(), SLOW);
  const keys = userEvent.setup();
  offControls(canvasElement);
  await keys.keyboard("3h");
  await map.slideTo(MIDDLE);
  offControls(canvasElement);
  await keys.keyboard(opts.tool ?? "b");
  await resize(canvasElement, keys, opts.size ?? 3);
  await frames();
  return { map, keys };
}

/** The label by the pointer that names the change, or null for none. */
const labelText = (canvasElement: HTMLElement) =>
  within(canvasElement).queryByRole("tooltip")?.textContent ?? null;

const undoButton = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("button", { name: /^(Undo:|Nothing to undo)/ });

const undoReads = (canvasElement: HTMLElement, step: string | null) =>
  waitFor(
    () =>
      expect(undoButton(canvasElement)).toHaveAccessibleName(
        step ? `Undo: ${step}` : "Nothing to undo",
      ),
    SLOW,
  );

const chipSaid = (canvasElement: HTMLElement) =>
  canvasElement.querySelector(".glade-problems [role=status]")?.textContent?.trim() ?? "";

/** The problems chip's messages, by rule and title; then Dismiss all takes them away. */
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

const changed = (before: unknown) =>
  waitFor(() => expect(opened.bridge?.doc()).not.toBe(before), SLOW);

/**
 * Before a press: Brush at Size 3 on a level-2 block outlines the 3 × 3 blocks round it, all level
 * 2, and the label by the pointer reads "Level 2 → 3". Where the square reaches level 1 or level 3,
 * only its level-2 blocks are outlined; on a level-3 block, its level-3 blocks, "Level 3 → 4". The
 * Eraser names the change down, "Level 2 → 1". Hovering changes nothing.
 */
export const OutlineAndLabelInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const { map, keys } = await cliffs(canvasElement);
    const before = opened.bridge!.doc();
    await map.hover(ON_TWO);
    await waitFor(async () => expect(await map.outlines({ x: 115, y: 99, w: 3, h: 3 })).toBe(true));
    await waitFor(() => expect(labelText(canvasElement)).toBe("Level 2 → 3"));
    await expect(map.box.style.cursor).toBe("crosshair");

    // On the edge of level 1: only the level-2 blocks of the square.
    await map.hover({ x: 114, y: 100 });
    await waitFor(async () => expect(await map.outlines({ x: 114, y: 99, w: 2, h: 3 })).toBe(true));
    await expect(labelText(canvasElement)).toBe("Level 2 → 3");
    // On a level-3 block by level 2: its level-3 blocks.
    await map.hover({ x: 122, y: 100 });
    await waitFor(async () => expect(await map.outlines({ x: 122, y: 99, w: 2, h: 3 })).toBe(true));
    await waitFor(() => expect(labelText(canvasElement)).toBe("Level 3 → 4"));

    // The Eraser names the change down.
    offControls(canvasElement);
    await keys.keyboard("x");
    await map.hover(ON_TWO);
    await waitFor(() => expect(labelText(canvasElement)).toBe("Level 2 → 1"));
    await waitFor(async () => expect(await map.outlines({ x: 115, y: 99, w: 3, h: 3 })).toBe(true));
    await expect(opened.bridge!.doc()).toBe(before);

    // The Pointer back: no outline, no label.
    offControls(canvasElement);
    await keys.keyboard("v");
    await waitFor(async () => expect(await map.outline()).toBeNull());
    await expect(labelText(canvasElement)).toBeNull();
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * A drag with Brush begun on level 2, east over level 3 and back west over level 1: while it lasts
 * only its level-2 blocks are outlined and nothing changes; letting go raises them, each by one
 * level though the drag passed twice, and level 1 and level 3 stay. One undo step, "raise land",
 * which Undo takes back whole. The Eraser, the same way, lowers the level-2 blocks: "lower land".
 */
export const StrokeInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const { map, keys } = await cliffs(canvasElement);
    await expect(levelsIn(ROWS)).toEqual(BEFORE);
    await undoReads(canvasElement, null);

    // Under way: only the level-2 blocks it covered are marked, and nothing changes yet.
    await map.press(ON_TWO);
    for (const x of [118, 120, 122, 124, 122, 120, 118, 116, 114, 112, 111])
      await map.to({ x, y: 100 });
    await waitFor(async () => expect(await map.outlines({ x: 114, y: 99, w: 8, h: 3 })).toBe(true));
    await expect(labelText(canvasElement)).toBe("Level 2 → 3");
    await expect(levelsIn(ROWS)).toEqual(BEFORE);

    // Let go: level 2 is level 3, once; level 1 and level 3 stay.
    let before = opened.bridge!.doc();
    await map.letGo({ x: 111, y: 100 });
    await changed(before);
    await expect(levelsIn(ROWS)).toEqual(Array(3).fill("1 1 1 1 3 3 3 3 3 3 3 3 3 3 3 3"));
    await undoReads(canvasElement, "raise land");

    // Undo takes the stroke back whole.
    await userEvent.click(undoButton(canvasElement));
    await waitFor(() => expect(levelsIn(ROWS)).toEqual(BEFORE), SLOW);
    await undoReads(canvasElement, null);

    // The Eraser lowers level 2 the same way, east from block 116 (Size 3 reaches 115, not 114);
    // level 3 stays.
    offControls(canvasElement);
    await keys.keyboard("x");
    before = opened.bridge!.doc();
    await map.drag(ON_TWO, { x: 124, y: 100 });
    await changed(before);
    await expect(levelsIn(ROWS)).toEqual(Array(3).fill("1 1 1 1 2 1 1 1 1 1 1 1 3 3 3 3"));
    await undoReads(canvasElement, "lower land");
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * Esc during a stroke changes nothing, nor does a right press (no menu opens). Blocks the rules
 * refuse stay: a stroke begun on level 3 under the plants of the hillside raises the bare blocks
 * and leaves the ones whose plant would stand on a slope, and the problems chip says why ("Plant
 * needs flat ground").
 */
export const CancelledAndRefusedInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const { map } = await cliffs(canvasElement);
    const before = opened.bridge!.doc();

    // Esc: the stroke goes, and nothing changes.
    await map.press(ON_TWO);
    await map.to({ x: 119, y: 100 });
    await waitFor(async () => expect(await map.outlines({ x: 115, y: 99, w: 6, h: 3 })).toBe(true));
    offControls(canvasElement);
    await userEvent.keyboard("{Escape}");
    await waitFor(async () => expect(await map.outlines({ x: 118, y: 99, w: 3, h: 3 })).toBe(true));
    await map.letGo({ x: 119, y: 100 });
    await frames();
    await expect(opened.bridge!.doc()).toBe(before);

    // A right press: the same, and no menu opens.
    await map.press(ON_TWO);
    await map.to({ x: 119, y: 100 });
    await map.rightClick({ x: 119, y: 100 });
    await map.letGo({ x: 119, y: 100 });
    await frames();
    await expect(opened.bridge!.doc()).toBe(before);
    await expect(within(canvasElement.ownerDocument.body).queryByRole("menu")).toBeNull();
    await undoReads(canvasElement, null);

    // Begun on level 3: the bare blocks go up, the planted ones of row 99 stay, and the chip says why.
    await map.drag({ x: 123, y: 100 }, { x: 125, y: 100 });
    await changed(before);
    await expect(levelsIn({ x: 121, y: 99, w: 6, h: 3 })).toEqual([
      "2 4 3 3 3 3",
      "2 4 4 4 4 4",
      "2 4 4 4 4 4",
    ]);
    await undoReads(canvasElement, "raise land");
    await waitFor(() => expect(chipSaid(canvasElement)).toMatch(/^New: Plant needs flat ground/));
    await expect(await chipMessages(canvasElement)).toEqual([
      { rule: "L3", title: "Plant needs flat ground" },
    ]);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * How often the page draws, in ms between frames: 0 for every frame the browser offers. The test
 * browser draws the island in 3D in software, about a second of the page's time per frame; while
 * the Iso check runs the page draws one frame every few seconds (as in
 * petit-planet-painting.stories.tsx), so the pointer's events are heard between frames.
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

/** A turn of the page's event loop: React has drawn what the last event changed. */
const settled = () => new Promise((done) => setTimeout(done, 0));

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
 * In Iso, which frames the whole island: the label by the pointer names the level under it, and a
 * short drag with Brush begun there raises blocks of that level by one and no others: the island
 * has fewer blocks at that level and as many more one level up, and every other level keeps its
 * count. One undo step, "raise land". The island is built in 3D in software here, so the story
 * makes one change.
 */
export const InIso: Story = {
  play: async ({ canvasElement, args }) => {
    await pickView(canvasElement, "Plan");
    const box = await within(canvasElement).findByRole("img", { name: /^Petit Planet map/ }, SLOW);
    await waitFor(() => expect(opened.bridge?.doc()).toBeTruthy(), SLOW);
    const keys = userEvent.setup();
    offControls(canvasElement);
    await keys.keyboard("3b");
    await resize(canvasElement, keys, 1);
    await pickView(canvasElement, "Iso");
    const mouse = mouseOn(box);
    const r = box.getBoundingClientRect();
    const middle = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    // Slowed to the end, and past it: at full speed the 3D frames starve the clicks below and the
    // accessibility check after the play steps. The next story's beforeEach puts it back.
    frameEvery = 3_000;
    // Once the island is built in 3D, the pointer finds ground: the label names its level.
    await waitFor(
      async () => {
        await mouse.hover(middle);
        await settled();
        if (!labelText(canvasElement)) throw new Error("no ground under the pointer in 3D yet");
      },
      { timeout: 90_000, interval: 1_000 },
    );
    // North of the middle (the town square, whose ground is locked), a short drag to the east,
    // begun on the level the label names: refused, the chip says so, and the next try is
    // further north; let go where it may, the level's blocks under it are one level up.
    let raised = 0;
    for (let dy = 40; dy <= 240 && !raised; dy += 40) {
      const at = { x: middle.x, y: middle.y - dy };
      await mouse.hover(at);
      await settled();
      const named = /^Level (\d) → (\d)$/.exec(labelText(canvasElement) ?? "");
      if (!named) continue;
      const level = Number(named[1]);
      await expect(Number(named[2])).toBe(level + 1);
      const counts = levelCounts();
      const [before, said] = [opened.bridge!.doc(), chipSaid(canvasElement)];
      await mouse.press(at);
      await mouse.to({ x: at.x + 3, y: at.y });
      await mouse.letGo({ x: at.x + 6, y: at.y });
      await waitFor(
        () =>
          expect(opened.bridge!.doc() !== before || chipSaid(canvasElement) !== said).toBe(true),
        SLOW,
      );
      if (opened.bridge!.doc() === before) continue;
      // Only blocks of the stroke's level went up, each by one: every other level keeps its count.
      const after = levelCounts();
      raised = counts[level] - after[level];
      await expect(raised).toBeGreaterThan(0);
      await expect(after).toEqual(
        counts.map((n, i) => (i === level ? n - raised : i === level + 1 ? n + raised : n)),
      );
    }
    await expect(raised).toBeGreaterThan(0);
    await undoReads(canvasElement, "raise land");
    // Any refusal on the way said why; Dismiss all takes it away.
    for (const m of await chipMessages(canvasElement))
      await expect(["T4", "P2", "L3", "I2"]).toContain(m.rule);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** For pictures: Cliffs, Brush at Size 3 over level 2, the pointer resting. */
export const BeforeInThePlan: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    const { map } = await cliffs(canvasElement, { tilePx: 40 });
    await map.hover(ON_TWO);
  },
};

/** For pictures: the same after one stroke, east and back west, let go. */
export const AfterInThePlan: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    const { map } = await cliffs(canvasElement, { tilePx: 40 });
    const before = opened.bridge!.doc();
    await map.drag(ON_TWO, { x: 124, y: 100 }, { x: 111, y: 100 });
    await changed(before);
    await map.hover({ x: 116, y: 104 });
  },
};

/** For pictures: Cliffs in Iso, Brush at Size 3; a script hovers and paints there itself. */
export const InIsoForPictures: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    await pickView(canvasElement, "Plan");
    await waitFor(() => expect(opened.bridge?.doc()).toBeTruthy(), SLOW);
    const keys = userEvent.setup();
    offControls(canvasElement);
    await keys.keyboard("3b");
    await resize(canvasElement, keys, 3);
    await pickView(canvasElement, "Iso");
  },
};
