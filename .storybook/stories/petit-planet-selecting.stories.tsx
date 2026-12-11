// The Pointer selects items on Petit Planet's real-size sample island, in the whole planner as the
// app opens it, in Items mode: the thing under the mouse is outlined in yellow and named in a
// tooltip; a click selects it (a blue outline with a soft glow); Shift + click adds, Alt + click
// takes out, and so do the Add and Subtract buttons; a click on empty ground, Esc and Clear
// Selection clear it. A thing on a hidden layer is neither outlined nor selected. A drag on empty
// ground slides the map, and a card in hand still places. The checks run in the Plan, reading the
// outlines off their own canvas (the test browser draws 3D in software, which holds the page up;
// docs/planner/behaviour.md, The Pointer). "Selected in Iso" is for pictures.

import { bind, loadMap } from "@glade/core";
import { petitPlanet } from "@glade/petit-planet-profile";
import { islandCatalog, islandItems, maps } from "@glade/petit-planet-profile/samples";
import { islandCategories, islandDrawerItems } from "@glade/petit-planet-ui";
import { DEFAULT_HIGHLIGHT_LOOK, fitPlan, planToScreen, ZOOM_STEP } from "@glade/viewport";
import { App } from "@glade/web/src/app/app";
import { games } from "@glade/web/src/app/games";
import { memoryHistory } from "@glade/web/src/app/routes";
import type { ApiClient } from "@glade/web/src/platform/api-client";
import { browserEditor, type OpenEditor } from "@glade/web/src/platform/editor-bridge";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import { drawerPlace, glideLanded, openPanel, pickView } from "./planner-steps";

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

/** Real editor workers, each loaded with the real-size sample island. */
function sampleIsland(onError: () => void): OpenEditor {
  return () => {
    const bridge = browserEditor(window, onError);
    return {
      ...bridge,
      load: (_source, catalog) =>
        bridge.load({ kind: "doc", doc: loadMap(maps.island, petitPlanet) }, catalog),
    };
  };
}

function SelectingPlanner(props: { onError: () => void }) {
  const history = useMemo(() => memoryHistory("/petit-planet/planner"), []);
  const open = useMemo(() => sampleIsland(props.onError), [props.onError]);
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
  title: "Petit Planet/Selecting",
  component: SelectingPlanner,
  args: { onError: fn() },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof SelectingPlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first picture takes a while in the test browser. */
const SLOW = { timeout: 30_000 };

const bodyOf = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body);

/** By the town square, in tiles: two things to select, a tree, and empty ground. */
const CHAIR = { x: 78, y: 68, w: 1, h: 1, name: "Wooden Chair" };
const BENCH = { x: 72, y: 71, w: 2, h: 1, name: "Park Bench" };
const MAPLE = { x: 78, y: 65, w: 1, h: 1, name: "Maple" };
const EMPTY = { x: 67, y: 66, w: 1, h: 1, name: "" };
type Spot = typeof CHAIR;
const middle = (s: Spot) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 });

/** Picks a view, as a person would. */
const showView = (canvasElement: HTMLElement, name: "Plan" | "Iso") =>
  pickView(canvasElement, name);

/** The next frames, drawn. */
async function frames(n = 3) {
  for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
}

/** A colour as numbers. */
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const HOVER = rgb(DEFAULT_HIGHLIGHT_LOOK.hover);
const SELECTED = rgb(DEFAULT_HIGHLIGHT_LOOK.selected);

/**
 * The map's box zoomed in on the town square (the Zoom in button, until a tile is `tilePx` or more),
 * and a made-up mouse that aims at points of the island in tiles there, and reads the outlines
 * round a spot off their canvas. `slid` moves the aim with the map after a drag.
 */
async function mapOn(canvasElement: HTMLElement, tilePx = 14) {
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
  const screen = (tile: { x: number; y: number }) => {
    const p = planToScreen(cam, size, tile);
    return { x: p.x + slid.x, y: p.y + slid.y };
  };
  const event = (
    tile: { x: number; y: number },
    keys: { shiftKey?: boolean; altKey?: boolean } = {},
  ) => {
    const p = screen(tile);
    return {
      clientX: rect.left + p.x,
      clientY: rect.top + p.y,
      pointerId: 7,
      pointerType: "mouse",
      ...keys,
    };
  };
  const marksCanvas = () => box.querySelector<HTMLCanvasElement>('canvas[data-layer="marks"]')!;

  /** How many pixels round a spot (6 px out from it) are in an outline's colour. */
  async function outlined(spot: Spot, colour: number[]): Promise<number> {
    await frames();
    const c = marksCanvas();
    const k = c.width / rect.width;
    const a = screen({ x: spot.x, y: spot.y });
    const b = screen({ x: spot.x + spot.w, y: spot.y + spot.h });
    const [x0, y0] = [Math.floor((a.x - 6) * k), Math.floor((a.y - 6) * k)];
    const [w, h] = [Math.ceil((b.x - a.x + 12) * k), Math.ceil((b.y - a.y + 12) * k)];
    const data = c.getContext("2d")!.getImageData(x0, y0, w, h).data;
    let n = 0;
    for (let i = 0; i < data.length; i += 4) {
      const near = [0, 1, 2].every((j) => Math.abs(data[i + j] - colour[j]) < 40);
      if (near && data[i + 3] > 200) n++;
    }
    return n;
  }

  return {
    box,
    slid,
    hover: (spot: Spot) => fireEvent.pointerMove(box, event(middle(spot))),
    /** A click on a spot's middle, with the keys held. */
    async click(spot: Spot, keys: { shiftKey?: boolean; altKey?: boolean } = {}) {
      const at = event(middle(spot), keys);
      await fireEvent.pointerMove(box, at);
      await fireEvent.pointerDown(box, { ...at, button: 0, buttons: 1 });
      await fireEvent.pointerUp(box, { ...at, button: 0, buttons: 0 });
    },
    /** A left drag from a spot's middle, by (dx, dy) px. */
    async drag(spot: Spot, dx: number, dy: number) {
      const from = event(middle(spot));
      const to = { ...from, clientX: from.clientX + dx, clientY: from.clientY + dy };
      await fireEvent.pointerDown(box, { ...from, button: 0, buttons: 1 });
      await fireEvent.pointerMove(box, { ...to, buttons: 1 });
      await fireEvent.pointerUp(box, { ...to, button: 0, buttons: 0 });
    },
    /** Whether a spot is outlined in yellow (hovered). */
    hovered: async (spot: Spot) => (await outlined(spot, HOVER)) > 10,
    /** Whether a spot is outlined in blue (selected). */
    selected: async (spot: Spot) => (await outlined(spot, SELECTED)) > 10,
    /** The tooltip's text, or null when none shows. */
    tip: () => canvas.queryByRole("tooltip")?.textContent ?? null,
  };
}

type MapOn = Awaited<ReturnType<typeof mapOn>>;

/** Which of the spots are selected, with the mouse resting on empty ground. */
async function selection(map: MapOn, spots: Spot[] = [CHAIR, BENCH, MAPLE]) {
  await map.hover(EMPTY);
  const out: string[] = [];
  for (const spot of spots) if (await map.selected(spot)) out.push(spot.name);
  return out;
}

/** The planner in the Plan, zoomed in on the town square, the map drawn. */
async function opened(canvasElement: HTMLElement, tilePx?: number) {
  await showView(canvasElement, "Plan");
  const map = await mapOn(canvasElement, tilePx);
  // The real-size island takes a moment to arrive from the editor worker and be drawn.
  await waitFor(async () => {
    await map.hover(CHAIR);
    await expect(map.tip()).toBe(CHAIR.name);
  }, SLOW);
  return map;
}

/** A button of the options bar. */
const optionsButton = (canvasElement: HTMLElement, name: string | RegExp) =>
  within(within(canvasElement).getByRole("region", { name: "Tool options" })).getByRole("button", {
    name,
  });

/** A row of the Layers panel, opened first. */
const layerRow = async (canvasElement: HTMLElement, name: string) =>
  within(await openPanel(canvasElement, "Layers")).getByRole("button", { name });

/**
 * Picks a selection mode, Set, Add or Subtract, in the options bar (they show with Select in
 * hand), then takes the Pointer again: its clicks combine as the mode says.
 */
async function selectMode(canvasElement: HTMLElement, name: string) {
  const canvas = within(canvasElement);
  await userEvent.click(canvas.getByRole("radio", { name: "Select" }));
  await userEvent.click(canvas.getByRole("radio", { name }));
  await userEvent.click(canvas.getByRole("radio", { name: "Pointer" }));
}

/** Lets go of the focus, so the page's keys hear the next key. */
const blur = (canvasElement: HTMLElement) =>
  (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();

/** Opens Settings → Debugging from the Menu, by keyboard. */
async function openDebugging(canvasElement: HTMLElement) {
  const button = await within(canvasElement).findByRole("button", { name: "Menu, not logged in" });
  button.focus();
  await userEvent.keyboard("{Enter}");
  const menu = await bodyOf(canvasElement).findByRole("dialog", { name: "Menu" });
  await waitFor(() => expect(within(menu).getByRole("button", { name: "Home" })).toHaveFocus());
  await userEvent.keyboard("{ArrowRight}{Enter}");
  const settings = within(await bodyOf(canvasElement).findByRole("dialog", { name: "Settings" }));
  await userEvent.click(settings.getByRole("tab", { name: "Debugging" }));
  return settings.getByRole("log", { name: "Logs" });
}

/** The log's rows: [action id, message] for each line that belongs to an action. */
const actionRows = (log: HTMLElement) =>
  [...log.querySelectorAll(".glade-settings-log-line")]
    .map((row) => [
      row.querySelector(".glade-settings-log-action")?.textContent ?? "",
      row.querySelector(".glade-settings-log-text")?.textContent ?? "",
    ])
    .filter(([action]) => action);

/**
 * Hover outlines the thing in yellow and names it; a click selects it in blue; Shift adds, Alt
 * takes out, and so do Add and Subtract; empty ground, Esc and Clear Selection clear it. Each
 * click is an action of four steps in Settings → Debugging: selecting changes no map.
 */
export const HoverAndClickInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await opened(canvasElement);

    // Hover: yellow round the chair, its name by the pointer; nothing selected yet.
    await expect(await map.hovered(CHAIR)).toBe(true);
    await expect(await map.selected(CHAIR)).toBe(false);
    await map.hover(BENCH);
    await waitFor(() => expect(map.tip()).toBe(BENCH.name));
    await expect(await map.hovered(BENCH)).toBe(true);
    await expect(await map.hovered(CHAIR)).toBe(false);
    await map.hover(EMPTY);
    await waitFor(() => expect(map.tip()).toBeNull());

    // A click selects; Shift + click adds; Alt + click takes out.
    await map.click(CHAIR);
    await waitFor(async () => expect(await selection(map)).toEqual([CHAIR.name]));
    await map.click(BENCH, { shiftKey: true });
    await waitFor(async () => expect(await selection(map)).toEqual([CHAIR.name, BENCH.name]));
    await map.click(CHAIR, { altKey: true });
    await waitFor(async () => expect(await selection(map)).toEqual([BENCH.name]));
    // A click alone selects the thing alone; a tree is selected as an item is.
    await map.click(MAPLE);
    await waitFor(async () => expect(await selection(map)).toEqual([MAPLE.name]));

    // The Add and Subtract buttons do what Shift and Alt do.
    await selectMode(canvasElement, "Add to the selection");
    await map.click(CHAIR);
    await waitFor(async () => expect(await selection(map)).toEqual([CHAIR.name, MAPLE.name]));
    await selectMode(canvasElement, "Subtract from the selection");
    await map.click(MAPLE);
    await waitFor(async () => expect(await selection(map)).toEqual([CHAIR.name]));
    await selectMode(canvasElement, "Set: replace the selection");

    // Empty ground, Esc and Clear Selection each clear it.
    await map.click(EMPTY);
    await waitFor(async () => expect(await selection(map)).toEqual([]));
    await map.click(BENCH);
    await waitFor(async () => expect(await selection(map)).toEqual([BENCH.name]));
    blur(canvasElement);
    await userEvent.keyboard("{Escape}");
    await waitFor(async () => expect(await selection(map)).toEqual([]));
    await map.click(BENCH);
    await waitFor(async () => expect(await selection(map)).toEqual([BENCH.name]));
    await userEvent.click(optionsButton(canvasElement, "Clear Selection"));
    await waitFor(async () => expect(await selection(map)).toEqual([]));

    // Each click is one action: Capture, Interpret, Plan, Present, and no map change.
    const log = await openDebugging(canvasElement);
    const rows = actionRows(log);
    const actions = [...new Set(rows.map(([action]) => action))];
    await expect(actions).toHaveLength(9);
    for (const action of actions) {
      const lines = rows.filter(([a]) => a === action).map(([, text]) => text);
      await expect(lines.map((t) => t.split(":")[0])).toEqual([
        "Capture",
        "Interpret",
        "Plan",
        "Present",
      ]);
      await expect(lines[1]).toBe("Interpret: pointer in hand, Select");
      await expect(lines[2]).toBe("Plan: no map change in items mode");
      await expect(lines[3]).toMatch(/^Present: selected, /);
    }
    await expect(rows.some(([, t]) => t.endsWith(", on a thing"))).toBe(true);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** Hide Furniture to click past the chair, Plants to click past the tree: hidden is not picked. */
export const HiddenLayersInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await opened(canvasElement);
    await map.click(CHAIR);
    await map.click(MAPLE, { shiftKey: true });
    await waitFor(async () => expect(await selection(map)).toEqual([CHAIR.name, MAPLE.name]));

    // Furniture hidden: the chair is not outlined, not hovered, not named, and not selected.
    await userEvent.click(await layerRow(canvasElement, "Furniture"));
    await waitFor(async () => expect(await selection(map)).toEqual([MAPLE.name]));
    await map.hover(CHAIR);
    await frames();
    await expect(map.tip()).toBeNull();
    await expect(await map.hovered(CHAIR)).toBe(false);
    await map.click(CHAIR, { shiftKey: true });
    await waitFor(async () => expect(await selection(map)).toEqual([MAPLE.name]));

    // Plants hidden too: the maple goes; a click where it stood selects nothing.
    await userEvent.click(await layerRow(canvasElement, "Plants"));
    await waitFor(async () => expect(await selection(map)).toEqual([]));
    await map.click(MAPLE);
    await map.hover(MAPLE);
    await frames();
    await expect(map.tip()).toBeNull();

    // Shown again, both can be selected as before.
    await userEvent.click(await layerRow(canvasElement, "Furniture"));
    await userEvent.click(await layerRow(canvasElement, "Plants"));
    await map.click(CHAIR);
    await map.click(MAPLE, { shiftKey: true });
    await waitFor(async () => expect(await selection(map)).toEqual([CHAIR.name, MAPLE.name]));
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** The chair's card in the drawer. */
const chairCard = (canvasElement: HTMLElement) =>
  within(drawerPlace(canvasElement)).getByRole("button", {
    name: /^Wooden Chair,/,
  });

/**
 * A drag on empty ground slides the map and keeps the selection (a drag on an item moves it:
 * petit-planet-moving.stories.tsx); a card in hand still places.
 */
export const DragAndPlaceInThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await opened(canvasElement);
    await map.click(BENCH);
    await waitFor(async () => expect(await selection(map)).toEqual([BENCH.name]));

    // A drag that starts on empty ground slides the map: the bench's outline goes with it.
    await map.drag(EMPTY, 60, 20);
    map.slid.x = 60;
    map.slid.y = 20;
    await waitFor(async () => expect(await selection(map)).toEqual([BENCH.name]));
    await map.hover(CHAIR);
    await waitFor(() => expect(map.tip()).toBe(CHAIR.name));

    // A card in hand places on empty ground, and the selection stays.
    await userEvent.click(chairCard(canvasElement));
    await map.hover(EMPTY);
    await waitFor(() => expect(map.box.getAttribute("data-ghost")).toBe("ok"), SLOW);
    await expect(map.tip()).toBeNull();
    await map.click(EMPTY);
    await waitFor(() => expect(map.box.getAttribute("data-ghost")).toBe("bad"), SLOW);
    await expect(await map.selected(BENCH)).toBe(true);

    // Esc puts the card down: the Pointer names the new chair.
    blur(canvasElement);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(map.box.getAttribute("data-ghost")).toBeNull());
    await map.hover(EMPTY);
    await waitFor(() => expect(map.tip()).toBe("Wooden Chair"));
    await expect(await selection(map, [BENCH])).toEqual([BENCH.name]);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * For pictures: the bench and the chair selected, the pointer on the maple (hovered and named),
 * in the Plan.
 */
export const SelectedInThePlan: Story = {
  tags: ["!test"],
  play: async ({ canvasElement }) => {
    const map = await opened(canvasElement, 32);
    await map.click(BENCH);
    await map.click(CHAIR, { shiftKey: true });
    await map.hover(MAPLE);
  },
};

/**
 * For pictures: the bench and the chair selected in the Plan, then the view turned to Iso. They
 * are by the town square, a little left of the middle: zoom in (+) a few times, and move the
 * pointer over a thing to see it outlined and named.
 */
export const SelectedInIso: Story = {
  tags: ["!test"],
  play: async ({ canvasElement }) => {
    const map = await opened(canvasElement, 32);
    await map.click(BENCH);
    await map.click(CHAIR, { shiftKey: true });
    await map.hover(EMPTY);
    await showView(canvasElement, "Iso");
  },
};
