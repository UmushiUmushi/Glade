// Moving items with a drag on Petit Planet's real-size sample island, in the whole planner as the
// app opens it at /petit-planet/planner, with a real editor worker, in Items mode with the Pointer
// (docs/planner/behaviour.md, Moving things). With a mouse, a drag on an item selects it and moves
// it; a drag on a selected item moves all that is selected; any other drag slides the map. A
// see-through copy follows the pointer, snapped to half tiles, a normal item 1 × 1 tile; on a spot
// the rules refuse it is red. Let go on a free spot, the items move: one undo step that Undo names
// ("move 1 item"). Let go on a red spot, nothing moves: the problems chip says why, and the red
// copy waits until the next click or Esc puts it back (a drag on it takes it on). Esc or a right
// click mid-drag puts everything back; a press that moves under 4 px is a click. The checks run in
// the Plan, reading the copy off its own canvas, and once in Iso; the stories tagged "!test" are
// for pictures (a drag stopped half way).

import { bind, entityLayer, loadMap, type Doc } from "@glade/core";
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
import { glideLanded, pickView } from "./planner-steps";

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

function MovingPlanner(props: { onError: () => void }) {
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
  title: "Petit Planet/Moving",
  component: MovingPlanner,
  args: { onError: fn() },
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    opened.bridge = null;
  },
} satisfies Meta<typeof MovingPlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first picture takes a while in the test browser. */
const SLOW = { timeout: 30_000 };

/**
 * By the town square, in tiles: a wooden chair (1 × 1), a park bench (2 × 1), the maple north of
 * the chair, and empty ground. West of the chair the ground is free; the bench a tile west too.
 */
const CHAIR = { x: 78, y: 68, w: 1, h: 1 };
const BENCH = { x: 72, y: 71, w: 2, h: 1 };
const MAPLE = { x: 78, y: 65, w: 1, h: 1 };
const EMPTY = { x: 67, y: 66, w: 1, h: 1 };
type Spot = typeof CHAIR;
const middle = (s: Spot) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 });
/** A spot moved by (dx, dy) tiles. */
const by = (s: Spot, dx: number, dy: number): Spot => ({ ...s, x: s.x + dx, y: s.y + dy });

/** An item as the page's copy of the map holds it: its cell in half tiles. */
type Item = { id: string; type: string; mx: number; my: number; rot?: number };

/** The island's items, as the page's copy of the map holds them. */
function items(): Item[] {
  const doc = opened.bridge?.doc() as Doc | null | undefined;
  return doc ? Object.values(entityLayer<Item>(doc, "items").items) : [];
}

/** The item standing with its top-left corner on a spot, in tiles. */
const itemAt = (s: Spot) => items().find((i) => i.mx === s.x * 2 && i.my === s.y * 2);
/** Where an item stands, in tiles: its top-left corner. */
const whereIs = (id: string) => {
  const i = items().find((t) => t.id === id);
  return i ? { x: i.mx / 2, y: i.my / 2 } : null;
};

/** The next frames, drawn. */
async function frames(n = 3) {
  for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
}

/** A colour (#rrggbb) as numbers. */
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const WHITE = [255, 255, 255];
const SELECTED = rgb(DEFAULT_HIGHLIGHT_LOOK.selected);

/**
 * The map's box zoomed in on the town square (the Zoom in button, until a tile is `tilePx` or
 * more), and a made-up mouse that aims at points of the island in tiles there: it moves, presses,
 * drags and lets go, and reads the copy and the outlines round a spot off their canvases.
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
  /** A point of the island, in tiles, on the page. */
  const onPage = (tile: { x: number; y: number }) => {
    const p = planToScreen(cam, size, tile);
    return { x: rect.left + p.x + slid.x, y: rect.top + p.y + slid.y };
  };
  type Keys = { shiftKey?: boolean; altKey?: boolean };
  const event = (tile: { x: number; y: number }, keys: Keys = {}) => {
    const p = onPage(tile);
    return { clientX: p.x, clientY: p.y, pointerId: 7, pointerType: "mouse", ...keys };
  };
  const canvasOf = (layer: string) =>
    box.querySelector<HTMLCanvasElement>(`canvas[data-layer="${layer}"]`)!;

  /** How many pixels near a spot's edge (3 px in, 1 out) are of a colour, on a layer's canvas. */
  async function ring(layer: string, spot: Spot, colour: number[]): Promise<number> {
    await frames();
    const c = canvasOf(layer);
    const k = c.width / rect.width;
    const a = onPage(spot);
    const b = onPage({ x: spot.x + spot.w, y: spot.y + spot.h });
    const [x0, y0] = [(a.x - rect.left - 1) * k, (a.y - rect.top - 1) * k];
    const [x1, y1] = [(b.x - rect.left + 1) * k, (b.y - rect.top + 1) * k];
    const band = 4 * k;
    const [sx, sy] = [Math.floor(x0), Math.floor(y0)];
    const [w, h] = [Math.ceil(x1) - sx, Math.ceil(y1) - sy];
    const data = c.getContext("2d")!.getImageData(sx, sy, w, h).data;
    let n = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [x, y] = [sx + ((i / 4) % w), sy + Math.floor(i / 4 / w)];
      const inner = x > x0 + band && x < x1 - band && y > y0 + band && y < y1 - band;
      if (inner || data[i + 3] < 200) continue;
      if ([0, 1, 2].every((j) => Math.abs(data[i + j] - colour[j]) < 40)) n++;
    }
    return n;
  }

  return {
    box,
    slid,
    /** The copy's state: "ok", "bad", or null when none shows. */
    ghost: () => box.getAttribute("data-ghost"),
    hover: (spot: Spot) => fireEvent.pointerMove(box, event(middle(spot))),
    /** Presses the left button on a point of the island (tiles), with the keys held. */
    async press(at: { x: number; y: number }, keys: Keys = {}) {
      await fireEvent.pointerMove(box, event(at, keys));
      await fireEvent.pointerDown(box, { ...event(at, keys), button: 0, buttons: 1 });
    },
    /** Moves the pressed pointer to a point of the island (tiles). */
    to: (at: { x: number; y: number }) => fireEvent.pointerMove(box, { ...event(at), buttons: 1 }),
    /** Moves the pressed pointer by (dx, dy) px from a point of the island. */
    toPx: (at: { x: number; y: number }, dx: number, dy: number) => {
      const e = event(at);
      return fireEvent.pointerMove(box, {
        ...e,
        clientX: e.clientX + dx,
        clientY: e.clientY + dy,
        buttons: 1,
      });
    },
    /** Lets go of the left button over a point of the island (tiles). */
    letGo: (at: { x: number; y: number }) =>
      fireEvent.pointerUp(box, { ...event(at), button: 0, buttons: 0 }),
    /** A right press and its release while the left button is held (a chord). */
    async rightClick(at: { x: number; y: number }) {
      await fireEvent.pointerMove(box, { ...event(at), button: 2, buttons: 3 });
      await fireEvent.pointerMove(box, { ...event(at), button: 2, buttons: 1 });
    },
    /** A click on a spot's middle, with the keys held. */
    async click(spot: Spot, keys: Keys = {}) {
      const at = event(middle(spot), keys);
      await fireEvent.pointerMove(box, at);
      await fireEvent.pointerDown(box, { ...at, button: 0, buttons: 1 });
      await fireEvent.pointerUp(box, { ...at, button: 0, buttons: 0 });
    },
    /** Whether the copy shows on a spot: outlined in white, or in the danger colour. */
    copyOn: async (spot: Spot, bad = false) =>
      (await ring("hover", spot, bad ? danger() : WHITE)) > 20,
    /**
     * Whether the copy's outline (white, or the danger colour) is a spot's box and no more: the
     * box round all of its pixels is the spot's, give or take 3 px.
     */
    async copyIs(spot: Spot, bad = false) {
      await frames();
      const c = canvasOf("hover");
      const k = c.width / rect.width;
      const colour = bad ? danger() : WHITE;
      const data = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 200 || ![0, 1, 2].every((j) => Math.abs(data[i + j] - colour[j]) < 40))
          continue;
        const [x, y] = [(i / 4) % c.width, Math.floor(i / 4 / c.width)];
        [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      }
      const a = onPage(spot);
      const b = onPage({ x: spot.x + spot.w, y: spot.y + spot.h });
      const page = [
        rect.left + x0 / k,
        rect.top + y0 / k,
        rect.left + (x1 + 1) / k,
        rect.top + (y1 + 1) / k,
      ];
      return [a.x, a.y, b.x, b.y].every((v, i) => Math.abs(v - page[i]) <= 3);
    },
    /** Whether a spot is outlined in blue (selected). */
    selected: async (spot: Spot) => (await ring("marks", spot, SELECTED)) > 20,
  };

  function danger() {
    return rgb(getComputedStyle(box).getPropertyValue("--danger").trim());
  }
}

type MapOn = Awaited<ReturnType<typeof mapOn>>;

/** The planner in the Plan, zoomed in on the town square, the island arrived from the worker. */
async function opened2d(canvasElement: HTMLElement, tilePx?: number) {
  await pickView(canvasElement, "Plan");
  const map = await mapOn(canvasElement, tilePx);
  await waitFor(() => expect(itemAt(CHAIR)).toBeDefined(), SLOW);
  await frames();
  return map;
}

/** Which of the spots are selected (outlined in blue), the pointer resting on empty ground. */
async function selection(map: MapOn, spots: Record<string, Spot>) {
  await map.hover(EMPTY);
  const out: string[] = [];
  for (const [name, spot] of Object.entries(spots)) if (await map.selected(spot)) out.push(name);
  return out;
}

/** The Undo button, named after the step it would take back. */
const undoButton = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("button", { name: /^(Undo:|Nothing to undo)/ });

/** Undo is named after `step` ("move 1 item"), or there is nothing to undo. */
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
 * The chip's title closes by itself after 4 s: its words then match its name again, for the page's
 * accessibility checks after the story.
 */
const chipClosed = (canvasElement: HTMLElement) =>
  waitFor(
    () => expect(canvasElement.querySelector(".glade-problems-chip[data-showing]")).toBeNull(),
    { timeout: 10_000 },
  );

/** Puts the keyboard on the page, off any control (as after a click on the map). */
const offControls = (canvasElement: HTMLElement) =>
  (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();

/** The selection bar, or null while none shows. */
const barOf = (canvasElement: HTMLElement) =>
  within(canvasElement).queryByRole("toolbar", { name: / options$/ });

/**
 * A drag on an item that is not selected selects it and moves it: the copy follows the pointer in
 * half-tile steps, keeping the spot it grabbed under the pointer, one tile across; letting go on a
 * free spot moves the chair there, one undo step that Undo names. The cursor is four arrows over
 * the chair and while it is dragged; the selection bar hides while it is dragged.
 */
export const DragAnItemInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await opened2d(canvasElement);
    const chair = itemAt(CHAIR)!.id;
    await expect(await selection(map, { CHAIR })).toEqual([]);
    await map.hover(CHAIR);
    await waitFor(() => expect(map.box.style.cursor).toBe("move"));

    // Pressed a little off the chair's middle: the copy keeps that spot under the pointer.
    const grab = { x: 78.6, y: 68.4 };
    await map.press(grab);
    await map.to({ x: 76.7, y: 68.4 });
    await waitFor(() => expect(map.ghost()).toBe("ok"), SLOW);
    await expect(await map.copyIs(by(CHAIR, -2, 0))).toBe(true);
    await expect(map.box.style.cursor).toBe("move");
    // Selected as the drag starts: its blue outline stays where it stands, and the bar hides.
    await expect(await map.selected(CHAIR)).toBe(true);
    await expect(barOf(canvasElement)).toBeNull();

    // Half a tile further: the copy steps half a tile, and no less.
    await map.to({ x: 76.25, y: 68.4 });
    await waitFor(async () => expect(await map.copyIs(by(CHAIR, -2.5, 0))).toBe(true), SLOW);
    // Less than a half tile further on: it stays.
    await map.to({ x: 76.2, y: 68.55 });
    await expect(await map.copyIs(by(CHAIR, -2.5, 0))).toBe(true);

    // Back to the free spot two tiles west, and let go there: the chair moves, one undo step.
    await map.to({ x: 76.6, y: 68.4 });
    await waitFor(() => expect(map.ghost()).toBe("ok"), SLOW);
    await map.letGo({ x: 76.6, y: 68.4 });
    await waitFor(() => expect(whereIs(chair)).toEqual({ x: 76, y: 68 }), SLOW);
    await waitFor(() => expect(map.ghost()).toBeNull());
    await undoReads(canvasElement, "move 1 item");
    await waitFor(async () =>
      expect(await selection(map, { MOVED: by(CHAIR, -2, 0) })).toEqual(["MOVED"]),
    );
    await waitFor(() => expect(barOf(canvasElement)).not.toBeNull(), SLOW);

    // Undo puts it back.
    await userEvent.click(undoButton(canvasElement));
    await waitFor(() => expect(whereIs(chair)).toEqual({ x: 78, y: 68 }), SLOW);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * A drag on a selected item moves all that is selected, by the same steps: the bench and the chair
 * a tile west, one undo step, "move 2 items". A drag on empty ground slides the map and moves
 * nothing; so does a drag with Alt on an item that is not selected.
 */
export const DragTheSelectionInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await opened2d(canvasElement);
    const [chair, bench] = [itemAt(CHAIR)!.id, itemAt(BENCH)!.id];
    await map.click(BENCH);
    await map.click(CHAIR, { shiftKey: true });
    await waitFor(async () =>
      expect(await selection(map, { CHAIR, BENCH })).toEqual(["CHAIR", "BENCH"]),
    );

    // A drag that starts on the bench moves both: a copy of each, a tile west.
    await map.press(middle(BENCH));
    await map.to({ x: 72, y: 71.5 });
    await waitFor(() => expect(map.ghost()).toBe("ok"), SLOW);
    await expect(await map.copyOn(by(BENCH, -1, 0))).toBe(true);
    await expect(await map.copyOn(by(CHAIR, -1, 0))).toBe(true);
    await map.letGo({ x: 72, y: 71.5 });
    await waitFor(() => expect(whereIs(bench)).toEqual({ x: 71, y: 71 }), SLOW);
    await expect(whereIs(chair)).toEqual({ x: 77, y: 68 });
    await undoReads(canvasElement, "move 2 items");
    await waitFor(async () =>
      expect(await selection(map, { CHAIR: by(CHAIR, -1, 0), BENCH: by(BENCH, -1, 0) })).toEqual([
        "CHAIR",
        "BENCH",
      ]),
    );

    // A drag on empty ground slides the map: nothing moves, nothing else is selected.
    const before = opened.bridge!.doc();
    await map.press(middle(EMPTY));
    await map.toPx(middle(EMPTY), 60, 20);
    await expect(map.ghost()).toBeNull();
    await expect(map.box.style.cursor).toBe("grabbing");
    await map.letGo(middle(EMPTY));
    map.slid.x += 60;
    map.slid.y += 20;
    await expect(opened.bridge!.doc()).toBe(before);
    await waitFor(async () =>
      expect(await selection(map, { CHAIR: by(CHAIR, -1, 0), BENCH: by(BENCH, -1, 0) })).toEqual([
        "CHAIR",
        "BENCH",
      ]),
    );

    // With Alt, a drag on the maple (not selected) slides the map too.
    await map.press(middle(MAPLE), { altKey: true });
    await map.toPx(middle(MAPLE), -60, -20);
    await expect(map.ghost()).toBeNull();
    await fireEvent.pointerUp(map.box, { pointerId: 7, button: 0, buttons: 0 });
    await expect(opened.bridge!.doc()).toBe(before);
    await undoReads(canvasElement, "move 2 items");
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * On a spot the rules refuse (the maple's) the copy is red. Let go there, nothing moves: no undo
 * step, the problems chip says why, and the red copy waits where it was let go; Esc puts the chair
 * back. Again: the next click puts it back and does nothing more. Again: a drag on empty ground
 * slides the map and leaves the red copy waiting; a drag on the red copy takes it on, to a free
 * spot, where it moves.
 */
export const RedOnATakenSpotInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await opened2d(canvasElement);
    const chair = itemAt(CHAIR)!.id;
    const onTheMaple = middle(MAPLE);

    // Onto the maple: red.
    await map.press(middle(CHAIR));
    await map.to(onTheMaple);
    await waitFor(() => expect(map.ghost()).toBe("bad"), SLOW);
    await expect(await map.copyIs(MAPLE, true)).toBe(true);

    // Let go there: nothing moves, the chip says why, and the red copy waits.
    await map.letGo(onTheMaple);
    await waitFor(() => expect(chipSaid(canvasElement)).toMatch(/^New: /), SLOW);
    await expect(whereIs(chair)).toEqual({ x: 78, y: 68 });
    await undoReads(canvasElement, null);
    await expect(map.ghost()).toBe("bad");
    await map.hover(EMPTY);
    await expect(await map.copyIs(MAPLE, true)).toBe(true);
    await expect(barOf(canvasElement)).toBeNull();
    // Esc puts it back; the chair stays selected.
    offControls(canvasElement);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(map.ghost()).toBeNull());
    await expect(await map.selected(CHAIR)).toBe(true);

    // Again, and the next click (on empty ground) puts it back, and clears nothing.
    await map.press(middle(CHAIR));
    await map.to(onTheMaple);
    await waitFor(() => expect(map.ghost()).toBe("bad"), SLOW);
    await map.letGo(onTheMaple);
    await waitFor(() => expect(chipSaid(canvasElement)).toContain("2 times"), SLOW);
    await map.click(EMPTY);
    await waitFor(() => expect(map.ghost()).toBeNull());
    await expect(await map.selected(CHAIR)).toBe(true);
    await expect(whereIs(chair)).toEqual({ x: 78, y: 68 });

    // Again. A drag on empty ground slides the map, and the red copy waits on.
    await map.press(middle(CHAIR));
    await map.to(onTheMaple);
    await waitFor(() => expect(map.ghost()).toBe("bad"), SLOW);
    await map.letGo(onTheMaple);
    await waitFor(() => expect(chipSaid(canvasElement)).toContain("3 times"), SLOW);
    await map.press(middle(EMPTY));
    await map.toPx(middle(EMPTY), 40, 0);
    await map.letGo(middle(EMPTY));
    map.slid.x += 40;
    await expect(map.ghost()).toBe("bad");
    await expect(await map.copyIs(MAPLE, true)).toBe(true);
    // A drag on the red copy takes it on, to the free spot two tiles west.
    await map.press(onTheMaple);
    await map.to({ x: 76.5, y: 68.5 });
    await waitFor(() => expect(map.ghost()).toBe("ok"), SLOW);
    await map.letGo({ x: 76.5, y: 68.5 });
    await waitFor(() => expect(whereIs(chair)).toEqual({ x: 76, y: 68 }), SLOW);
    await undoReads(canvasElement, "move 1 item");
    await chipClosed(canvasElement);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * Esc mid-drag puts everything back, the selection too: the chair was not selected before, and
 * is not now. A right click mid-drag does the same, and opens no menu. A press that moves 3 px is a
 * click: it selects the chair and moves nothing. Each drag let go is one action in Settings →
 * Debugging: Capture, Interpret, Plan, Check, Present.
 */
export const PutBackInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await opened2d(canvasElement);
    const chair = itemAt(CHAIR)!.id;
    const before = opened.bridge!.doc();

    // Esc: the copy goes, the chair stays, nothing is selected, as before the drag.
    await map.press(middle(CHAIR));
    await map.to({ x: 76.5, y: 68.5 });
    await waitFor(() => expect(map.ghost()).toBe("ok"), SLOW);
    offControls(canvasElement);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(map.ghost()).toBeNull());
    // Letting go after it moves nothing.
    await map.letGo({ x: 76.5, y: 68.5 });
    await frames();
    await expect(opened.bridge!.doc()).toBe(before);
    await expect(await selection(map, { CHAIR })).toEqual([]);

    // A right click: the same, and no menu opens.
    await map.click(BENCH);
    await map.press(middle(CHAIR));
    await map.to({ x: 76.5, y: 68.5 });
    await waitFor(() => expect(map.ghost()).toBe("ok"), SLOW);
    await map.rightClick({ x: 76.5, y: 68.5 });
    await waitFor(() => expect(map.ghost()).toBeNull());
    await map.letGo({ x: 76.5, y: 68.5 });
    await frames();
    await expect(opened.bridge!.doc()).toBe(before);
    await expect(within(canvasElement.ownerDocument.body).queryByRole("menu")).toBeNull();
    await expect(await selection(map, { CHAIR, BENCH })).toEqual(["BENCH"]);

    // Under 4 px: a click. The chair is selected, and nothing moves.
    await map.press(middle(CHAIR));
    await map.toPx(middle(CHAIR), 3, 0);
    await expect(map.ghost()).toBeNull();
    await map.letGo(middle(CHAIR));
    await waitFor(async () => expect(await selection(map, { CHAIR, BENCH })).toEqual(["CHAIR"]));
    await expect(opened.bridge!.doc()).toBe(before);
    await expect(whereIs(chair)).toEqual({ x: 78, y: 68 });
    await undoReads(canvasElement, null);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * How often the page draws, in ms between frames: 0 for every frame the browser offers. The test
 * browser draws the island in 3D in software, about a second of the page's time per frame; while
 * the Iso check runs the page draws one frame every few seconds (as in
 * petit-planet-selection-bar.stories.tsx).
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

/** The box round the blue of the selection's outline on its canvas, on the page; null for none. */
function outlineOnPage(box: HTMLElement) {
  const c = box.querySelector<HTMLCanvasElement>('canvas[data-layer="marks"]')!;
  const k = c.width / c.getBoundingClientRect().width;
  const data = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200 || ![0, 1, 2].every((j) => Math.abs(data[i + j] - SELECTED[j]) < 40))
      continue;
    const p = i / 4;
    const [x, y] = [p % c.width, Math.floor(p / c.width)];
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  }
  if (x0 > x1) return null;
  const r = c.getBoundingClientRect();
  return { x0: r.left + x0 / k, y0: r.top + y0 / k, x1: r.left + x1 / k, y1: r.top + y1 / k };
}

/**
 * In Iso: the chair selected in the Plan, then the view turned to Iso. A drag on it shows its copy
 * (as the scene builds it), which follows the pointer: dragged east until the copy turns red (the
 * stall, a bench), let go there, nothing moves and the chip says why; dragged a little way west
 * and let go, the chair moves there, one undo step. Last of the checks: once 3D has been shown,
 * the page has three.js loaded, and a story after it draws the island in 3D (in software) before
 * its first step can pick the Plan.
 */
export const InIso: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await opened2d(canvasElement, 32);
    const chair = itemAt(CHAIR)!.id;
    await map.click(CHAIR);
    await map.hover(EMPTY);
    await pickView(canvasElement, "Iso");
    frameEvery = 3_000;
    try {
      const outline = await waitFor(
        () => {
          const o = outlineOnPage(map.box);
          if (!o) throw new Error("the chair is not outlined in 3D yet");
          return o;
        },
        { timeout: 90_000 },
      );
      const at = {
        clientX: (outline.x0 + outline.x1) / 2,
        clientY: (outline.y0 * 1 + outline.y1 * 2) / 3,
      };
      const pointer = { pointerId: 7, pointerType: "mouse" };
      const moveTo = (dx: number, dy: number, buttons = 1) =>
        fireEvent.pointerMove(map.box, {
          ...pointer,
          clientX: at.clientX + dx,
          clientY: at.clientY + dy,
          buttons,
        });
      const width = outline.x1 - outline.x0;

      const press = async (dx: number) => {
        await moveTo(dx, 0, 0);
        await fireEvent.pointerDown(map.box, {
          ...pointer,
          clientX: at.clientX + dx,
          clientY: at.clientY,
          button: 0,
          buttons: 1,
        });
      };
      const letGo = (dx: number) =>
        fireEvent.pointerUp(map.box, {
          ...pointer,
          clientX: at.clientX + dx,
          clientY: at.clientY,
          button: 0,
          buttons: 0,
        });

      // Dragged east a step at a time until the copy is red (the stall, a bench): it follows the
      // pointer, and let go there, nothing moves and the chip says why. Esc puts it back.
      const start = opened.bridge!.doc();
      await press(0);
      let dx = Math.max(width / 2, 6);
      await moveTo(dx, 0);
      await waitFor(() => expect(map.ghost()).not.toBeNull(), SLOW);
      while (map.ghost() !== "bad" && dx < 30 * width) {
        dx += width / 3;
        await moveTo(dx, 0);
        await new Promise((done) => setTimeout(done, 100));
      }
      await waitFor(() => expect(map.ghost()).toBe("bad"), SLOW);
      await letGo(dx);
      await waitFor(() => expect(chipSaid(canvasElement)).toMatch(/^New: /), SLOW);
      await expect(opened.bridge!.doc()).toBe(start);
      offControls(canvasElement);
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(map.ghost()).toBeNull());

      // A drag a little way west: the copy shows, and let go, the chair moves; one undo step.
      await press(0);
      await moveTo(-1.5 * width, 0);
      await waitFor(() => expect(map.ghost()).toBe("ok"), SLOW);
      await letGo(-1.5 * width);
      await waitFor(() => expect(whereIs(chair)).not.toEqual({ x: 78, y: 68 }), SLOW);
      const moved = whereIs(chair)!;
      await expect(moved.x).toBeLessThan(78);
      await undoReads(canvasElement, "move 1 item");
      await chipClosed(canvasElement);
    } finally {
      frameEvery = 0;
    }
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** For pictures: the chair dragged two tiles west in the Plan, the pointer still down. */
export const MidDragInThePlan: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    const map = await opened2d(canvasElement, 40);
    await map.press(middle(CHAIR));
    await map.to({ x: 76.5, y: 68.5 });
  },
};

/** For pictures: the chair dragged onto the maple in the Plan, red, the pointer still down. */
export const RedInThePlan: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    const map = await opened2d(canvasElement, 40);
    await map.press(middle(CHAIR));
    await map.to(middle(MAPLE));
  },
};

/**
 * For pictures: the chair selected in the Plan, then the view turned to Iso. A script drags it
 * there itself (docs/planner/img/moving-iso.jpg, moving-iso-red.jpg).
 */
export const SelectedInIso: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    const map = await opened2d(canvasElement, 32);
    await map.click(CHAIR);
    await map.hover(EMPTY);
    await pickView(canvasElement, "Iso");
  },
};
