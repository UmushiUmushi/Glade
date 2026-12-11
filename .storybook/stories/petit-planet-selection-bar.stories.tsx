// The selection bar on Petit Planet's real-size sample island, in the whole planner as the app opens
// it at /petit-planet/planner, with a real editor worker (docs/planner/screen.md, Selection bar and
// actions menu). With items selected, a pill of round icon buttons floats 12 px above them, centred:
// Rotate left, Rotate right (cream) and Delete (the dark button, its bin in the danger colour).
// When the selection's top is outside the view, the bar stays inside, at the top edge under the top
// bar, clear of the tool rail, the options bar and the panels, so each of its buttons takes a click.
// Rotate turns each selected item 90° in place, Delete removes them, each one undo step that
// Undo names; R, Shift + R, Delete and Backspace do the same, never while typing in a field. A turn
// the rules refuse changes nothing, and the problems chip says why. The bar shows in Iso and on a
// phone too. The checks run in the Plan but for the one in Iso (the test browser draws 3D in
// software). The stories tagged "!test" are for pictures.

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
import { drawerPlace, glideLanded, pickView } from "./planner-steps";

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

function SelectionBarPlanner(props: { onError: () => void; layout: "desktop" | "phone" }) {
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
      layout={props.layout}
      openEditor={open}
    />
  );
}

const PHONE = {
  phone: { name: "Phone, 390 × 844", styles: { width: "390px", height: "844px" }, type: "mobile" },
} as const;

const meta = {
  title: "Petit Planet/Selection bar",
  component: SelectionBarPlanner,
  // The test browser is narrower than a desktop: force the desktop layout, as Settings can.
  args: { onError: fn(), layout: "desktop" },
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    opened.bridge = null;
  },
} satisfies Meta<typeof SelectionBarPlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first picture takes a while in the test browser. */
const SLOW = { timeout: 30_000 };

/**
 * By the town square, in tiles: a bench and a chair to select, and empty ground. The bench can't
 * turn (a maple stands where it would reach); the market stall (1 × 2, turned to the west, two
 * vases on it) and the wooden chair south of the bench can.
 */
const BENCH = { x: 72, y: 71, w: 2, h: 1 };
const CHAIR = { x: 78, y: 68, w: 1, h: 1 };
const EMPTY = { x: 67, y: 66, w: 1, h: 1 };
const STALL = { x: 75, y: 80, w: 1, h: 2 };
const SEAT = { x: 73, y: 73, w: 1, h: 1 };
/** The stall turned a quarter either way: 2 × 1 about the same middle (half a tile dropped). */
const STALL_ACROSS = { x: 74.5, y: 80.5, w: 2, h: 1 };
type Spot = typeof BENCH;
const middle = (s: Spot) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 });

/** An item as the page's copy of the map holds it: its cell in half tiles, and its turn. */
type Item = {
  id: string;
  type: string;
  mx: number;
  my: number;
  rot?: number;
};

/** The island's items, as the page's copy of the map holds them. */
function items(): Item[] {
  const doc = opened.bridge?.doc() as Doc | null | undefined;
  return doc ? Object.values(entityLayer<Item>(doc, "items").items) : [];
}

/** The item standing with its top-left corner on a spot, in tiles. */
const itemAt = (s: Spot) => items().find((i) => i.mx === s.x * 2 && i.my === s.y * 2);
/** An item by its id, or undefined once it is gone. */
const item = (id: string) => items().find((i) => i.id === id);

/** How many things stand on an item (a vase on the stall). */
function onTopOf(id: string): number {
  const doc = opened.bridge?.doc() as Doc | null | undefined;
  if (!doc?.layers.onSurfaces) return 0;
  return Object.values(entityLayer<Item & { on: string }>(doc, "onSurfaces").items).filter(
    (t) => t.on === id,
  ).length;
}

/** The next frames, drawn. */
async function frames(n = 3) {
  for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
}

/**
 * The map's box zoomed in on the town square (the Zoom in button, until a tile is `tilePx` or
 * more), and a made-up mouse (or finger) that aims at points of the island in tiles there. `slid`
 * moves the aim with the map after a drag; `onPage` says where a spot shows on the page.
 */
async function mapOn(canvasElement: HTMLElement, tilePx = 14, pointerType = "mouse") {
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
  const event = (tile: { x: number; y: number }, keys: { shiftKey?: boolean } = {}) => {
    const p = onPage(tile);
    const finger = pointerType === "touch" ? { width: 20, height: 20, pressure: 0.5 } : {};
    return {
      clientX: p.x,
      clientY: p.y,
      pointerId: 7,
      pointerType,
      isPrimary: true,
      ...finger,
      ...keys,
    };
  };
  return {
    box,
    rect,
    slid,
    onPage,
    /** A spot's box on the page: its top left and bottom right. */
    spotOnPage: (s: Spot) => ({ a: onPage(s), b: onPage({ x: s.x + s.w, y: s.y + s.h }) }),
    hover: (spot: Spot) => fireEvent.pointerMove(box, event(middle(spot))),
    /** A click on a spot's middle, with the keys held. */
    async click(spot: Spot, keys: { shiftKey?: boolean } = {}) {
      const at = event(middle(spot), keys);
      if (pointerType === "mouse") await fireEvent.pointerMove(box, at);
      await fireEvent.pointerDown(box, { ...at, button: 0, buttons: 1 });
      await fireEvent.pointerUp(box, { ...at, button: 0, buttons: 0 });
    },
    /** A left drag from a spot's middle, by (dx, dy) px: the map slides with it. */
    async drag(spot: Spot, dx: number, dy: number) {
      const from = event(middle(spot));
      const to = { ...from, clientX: from.clientX + dx, clientY: from.clientY + dy };
      await fireEvent.pointerDown(box, { ...from, button: 0, buttons: 1 });
      await fireEvent.pointerMove(box, { ...to, buttons: 1 });
      await fireEvent.pointerUp(box, { ...to, button: 0, buttons: 0 });
      slid.x += dx;
      slid.y += dy;
    },
  };
}

type MapOn = Awaited<ReturnType<typeof mapOn>>;

/** The planner in the Plan, zoomed in on the town square, the island arrived from the worker. */
async function opened2d(canvasElement: HTMLElement, tilePx?: number, pointerType?: string) {
  await pickView(canvasElement, "Plan");
  const map = await mapOn(canvasElement, tilePx, pointerType);
  await waitFor(() => expect(itemAt(BENCH)).toBeDefined(), SLOW);
  await frames();
  return map;
}

/** The selection bar, or null while none shows. */
const barOf = (canvasElement: HTMLElement) =>
  within(canvasElement).queryByRole("toolbar", { name: / options$/ });

/** The bar, once it shows. */
const shownBar = (canvasElement: HTMLElement) =>
  waitFor(() => {
    const bar = barOf(canvasElement);
    if (!bar) throw new Error("no selection bar");
    return bar;
  }, SLOW);

/** A button of the bar. */
const barButton = (bar: HTMLElement, name: string) => within(bar).getByRole("button", { name });

/** One interface pixel, in CSS px. */
const unitOf = (el: Element) => parseFloat(getComputedStyle(el).getPropertyValue("--u"));

/** A theme colour (#rrggbb) as the browser computes it: "rgb(r, g, b)". */
function rgbOf(el: Element, token: string) {
  const hex = getComputedStyle(el).getPropertyValue(token).trim();
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

/** The box round the selection's blue outline on the page, the pointer moved off it first. */
async function outlineOf(map: MapOn) {
  await map.hover(EMPTY);
  await frames();
  const outline = outlineOnPage(map.box);
  if (!outline) throw new Error("no outline");
  return outline;
}

/**
 * Whether the bar sits as the design draws it over the selection as it shows (its outline): centred
 * on it, its bottom 12 px above it (give or take the outline's line).
 */
async function sitsOver(canvasElement: HTMLElement, map: MapOn) {
  const bar = barOf(canvasElement);
  if (!bar) throw new Error("no selection bar");
  const o = await outlineOf(map);
  const r = bar.getBoundingClientRect();
  await expect(Math.abs((r.left + r.right) / 2 - (o.x0 + o.x1) / 2)).toBeLessThan(2);
  await expect(Math.abs(o.y0 - r.bottom - 12 * unitOf(bar))).toBeLessThan(3);
}

/**
 * Nothing covers the bar: at the middle of each of its buttons, the page finds that button (a
 * click there presses it), not a card floating over the map.
 */
async function uncovered(bar: HTMLElement) {
  for (const button of within(bar).getAllByRole("button")) {
    const r = button.getBoundingClientRect();
    const hit = button.ownerDocument.elementFromPoint(
      (r.left + r.right) / 2,
      (r.top + r.bottom) / 2,
    );
    const found = hit?.closest("[aria-label]")?.getAttribute("aria-label") ?? hit?.tagName;
    await expect(found).toBe(button.getAttribute("aria-label"));
  }
}

/** The Undo button, named after the step it would take back. */
const undoButton = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("button", { name: /^(Undo:|Nothing to undo)/ });

/** Undo is named after `step`. */
const undoReads = (canvasElement: HTMLElement, step: string) =>
  waitFor(() => expect(undoButton(canvasElement)).toHaveAccessibleName(`Undo: ${step}`), SLOW);

/** Puts the keyboard on the page, off any control (as after a click on the map). */
const offControls = (canvasElement: HTMLElement) =>
  (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();

/** The bench, selected with a click; its id. */
async function selectBench(canvasElement: HTMLElement, map: MapOn) {
  const id = itemAt(BENCH)!.id;
  await map.click(BENCH);
  await shownBar(canvasElement);
  return id;
}

/**
 * With the bench selected, the bar floats above it: a pill of three round buttons, Rotate left,
 * Rotate right and Delete, named after what is selected, centred 12 px over it; the rotate buttons
 * cream, Delete dark with its bin in the danger colour. With the chair added it names both and
 * floats over the two. It hides with the Camera or a card in hand, in Preview and in a mode that
 * doesn't select items, and when the selection is cleared.
 */
export const OverTheSelection: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const map = await opened2d(canvasElement);
    await expect(barOf(canvasElement)).toBeNull();

    await map.click(BENCH);
    const bar = await shownBar(canvasElement);
    await expect(bar).toHaveAccessibleName("Park Bench options");
    const buttons = within(bar).getAllByRole("button");
    await expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Rotate left",
      "Rotate right",
      "Delete",
    ]);
    await sitsOver(canvasElement, map);

    // The look: a pill in the popups' colour; round 36 px buttons, cream but Delete.
    const u = unitOf(bar);
    const pill = getComputedStyle(bar);
    await expect(pill.backgroundColor).toBe(rgbOf(bar, "--pop"));
    await expect(parseFloat(pill.borderTopLeftRadius)).toBeGreaterThan(bar.offsetHeight / 2 - 1);
    for (const b of buttons) {
      await expect(Math.abs(b.getBoundingClientRect().width - 36 * u)).toBeLessThan(0.5);
      await expect(getComputedStyle(b).borderTopLeftRadius).not.toBe("0px");
    }
    await expect(getComputedStyle(buttons[0]).backgroundColor).toBe(rgbOf(bar, "--float"));
    await expect(getComputedStyle(buttons[1]).backgroundColor).toBe(rgbOf(bar, "--float"));
    await expect(getComputedStyle(buttons[2]).backgroundColor).toBe(rgbOf(bar, "--strong"));
    await expect(getComputedStyle(buttons[2]).color).toBe(rgbOf(bar, "--danger-on-strong"));

    // The chair added: the bar names both and floats over the two.
    await map.click(CHAIR, { shiftKey: true });
    await waitFor(() => expect(barOf(canvasElement)).toHaveAccessibleName("2 items options"));
    await waitFor(() => sitsOver(canvasElement, map));

    // The Camera in hand (H), a card in hand, Preview, Paths mode: no bar; back, it is there.
    offControls(canvasElement);
    await userEvent.keyboard("h");
    await waitFor(() => expect(barOf(canvasElement)).toBeNull());
    await userEvent.keyboard("v");
    await shownBar(canvasElement);
    await userEvent.click(
      within(drawerPlace(canvasElement)).getByRole("button", { name: /^Wooden Chair,/ }),
    );
    await waitFor(() => expect(barOf(canvasElement)).toBeNull());
    offControls(canvasElement);
    await userEvent.keyboard("{Escape}");
    await shownBar(canvasElement);
    await userEvent.keyboard("p");
    await waitFor(() => expect(barOf(canvasElement)).toBeNull());
    await userEvent.keyboard("{Escape}");
    await shownBar(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Paths mode" }));
    await waitFor(() => expect(barOf(canvasElement)).toBeNull());
    await userEvent.click(canvas.getByRole("button", { name: "Items mode" }));
    await shownBar(canvasElement);
    // Esc clears the selection: the bar goes.
    offControls(canvasElement);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(barOf(canvasElement)).toBeNull());
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * The map slid until the bench's top is above the view: the bar stays inside, at the top edge
 * under the top bar, still centred on the bench. Slid under the options bar, the bar keeps clear of
 * it, just under it; under the tool rail and under the panels, it keeps clear of them too. Wherever
 * it is, nothing covers it: at each button's middle the page finds that button. Slid until the
 * bench is past the left edge, the bar stays inside on the left. Slid back, it floats over the
 * bench again.
 */
export const InsideTheView: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const map = await opened2d(canvasElement);
    await selectBench(canvasElement, map);
    const top = canvas
      .getByRole("navigation", { name: "Planner controls" })
      .getBoundingClientRect();
    // The room the bar keeps to: the view less its edges, under the top bar.
    const room = canvasElement.querySelector(".glade-selection-bar-room")!.getBoundingClientRect();
    await expect(room.top).toBeGreaterThan(top.bottom);
    await expect(room.left).toBeGreaterThan(map.rect.left);
    const shown = () => barOf(canvasElement)!;
    const bar = () => shown().getBoundingClientRect();
    const u = unitOf(shown());
    const benchMiddle = () => {
      const bench = map.spotOnPage(BENCH);
      return (bench.a.x + bench.b.x) / 2;
    };
    const centred = () =>
      expect(Math.abs((bar().left + bar().right) / 2 - benchMiddle())).toBeLessThan(2);
    /** The bar and a card don't overlap. */
    const clearOf = (card: DOMRect) => {
      const b = bar();
      const apart = Math.max(
        card.left - b.right,
        b.left - card.right,
        card.top - b.bottom,
        b.top - card.bottom,
      );
      return expect(apart).toBeGreaterThanOrEqual(0);
    };
    /** The map slid sideways until the bench's middle is under a card's middle. */
    const slideUnder = (card: DOMRect) =>
      map.drag(EMPTY, (card.left + card.right) / 2 - benchMiddle(), 0);
    const options = canvas.getByRole("region", { name: "Tool options" }).getBoundingClientRect();
    const rail = canvas.getByRole("region", { name: "Tool rail" }).getBoundingClientRect();
    const panels = canvas.getByRole("complementary", { name: "Panels" });
    const panel = within(panels).getAllByRole("region")[0].getBoundingClientRect();
    // Nothing floats over the map above the bench where this story starts.
    await expect(benchMiddle()).toBeGreaterThan(options.right + 60 * u);

    // The bench's top 30 px under the top bar's bottom: no room above it, the bar is at the top.
    await map.drag(EMPTY, 0, top.bottom + 30 - map.spotOnPage(BENCH).a.y);
    await waitFor(() => expect(Math.abs(bar().top - room.top)).toBeLessThan(1));
    // Its top well above the view: the bar stays at the top edge, centred on the bench.
    await map.drag(EMPTY, 0, -200);
    await expect(map.spotOnPage(BENCH).a.y).toBeLessThan(map.rect.top);
    await waitFor(async () => {
      await expect(Math.abs(bar().top - room.top)).toBeLessThan(1);
      await centred();
    });
    await uncovered(shown());

    // Under the options bar: the bar is just under it, still centred on the bench, every button
    // in reach.
    await slideUnder(options);
    await waitFor(async () => {
      await expect(Math.abs(bar().top - (options.bottom + 12 * u))).toBeLessThan(1);
      await centred();
    });
    await uncovered(shown());
    // Under the tool rail and under the panels: clear of them too.
    await slideUnder(rail);
    await waitFor(() => clearOf(rail));
    await uncovered(shown());
    await slideUnder(panel);
    await waitFor(() => clearOf(panel));
    await uncovered(shown());

    // Back down, then past the left edge: the bar stays inside on the left.
    await map.drag(EMPTY, 0, 400);
    await map.drag(EMPTY, map.rect.left - map.spotOnPage(BENCH).b.x - 100, 0);
    await waitFor(() => expect(Math.abs(bar().left - room.left)).toBeLessThan(1));
    await uncovered(shown());
    // Slid back into the view: over the bench again.
    await map.drag(EMPTY, 300, 0);
    await waitFor(() => sitsOver(canvasElement, map));
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** The stall, selected with a click; its id and how it stood. */
async function selectStall(canvasElement: HTMLElement, map: MapOn) {
  const stall = itemAt(STALL)!;
  await map.click(STALL);
  await waitFor(() => expect(barOf(canvasElement)).toHaveAccessibleName("Market Stall options"));
  return stall;
}

/**
 * Rotate right turns the stall a quarter clockwise in place (its middle stays), Rotate left the
 * other way, each one undo step that Undo names; with a chair added, one press turns both. Delete
 * removes them, and the vases on the stall with it, one step that Undo names, and the bar goes;
 * Undo brings them all back.
 */
export const RotateAndDelete: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await opened2d(canvasElement);
    const before = await selectStall(canvasElement, map);
    await expect(before).toMatchObject({ rot: 270, mx: 150, my: 160 });

    // Right: from the west to the north; the 1 × 2 stall becomes 2 × 1 about its middle.
    await userEvent.click(barButton(barOf(canvasElement)!, "Rotate right"));
    await waitFor(() => expect(item(before.id)).toMatchObject({ rot: 0 }), SLOW);
    await expect(itemAt(STALL_ACROSS)?.id).toBe(before.id);
    await undoReads(canvasElement, "rotate 1 item");
    // The bar follows: over the stall as it now shows, wider than tall. Each look waits for six
    // frames, which a busy machine draws slowly.
    await waitFor(async () => {
      const outline = await outlineOf(map);
      await expect(outline.x1 - outline.x0).toBeGreaterThan(outline.y1 - outline.y0);
      await sitsOver(canvasElement, map);
    }, SLOW);
    // Left, twice: back where it was, then a quarter the other way (to the south).
    await userEvent.click(barButton(barOf(canvasElement)!, "Rotate left"));
    await waitFor(() => expect(item(before.id)).toEqual(before), SLOW);
    await userEvent.click(barButton(barOf(canvasElement)!, "Rotate left"));
    await waitFor(() => expect(item(before.id)).toMatchObject({ rot: 180 }), SLOW);
    await expect(itemAt(STALL_ACROSS)?.id).toBe(before.id);
    await undoReads(canvasElement, "rotate 1 item");
    // Undo takes one turn back at a time.
    await userEvent.click(undoButton(canvasElement));
    await waitFor(() => expect(item(before.id)).toEqual(before), SLOW);

    // The chair added: one press turns both, one step.
    const seat = itemAt(SEAT)!;
    await map.click(SEAT, { shiftKey: true });
    await waitFor(() => expect(barOf(canvasElement)).toHaveAccessibleName("2 items options"));
    await userEvent.click(barButton(barOf(canvasElement)!, "Rotate right"));
    await waitFor(() => expect(item(seat.id)?.rot).toBe(((seat.rot ?? 0) + 90) % 360), SLOW);
    await expect(item(before.id)).toMatchObject({ rot: 0 });
    await undoReads(canvasElement, "rotate 2 items");

    // Delete: both gone, and the vases on the stall (as many as the sample island puts there);
    // one step; nothing is selected, so the bar goes.
    const count = items().length;
    const vases = onTopOf(before.id);
    await expect(vases).toBeGreaterThan(0);
    await userEvent.click(barButton(barOf(canvasElement)!, "Delete"));
    await waitFor(() => expect(items()).toHaveLength(count - 2), SLOW);
    await expect(item(before.id)).toBeUndefined();
    await expect(item(seat.id)).toBeUndefined();
    await expect(onTopOf(before.id)).toBe(0);
    await undoReads(canvasElement, "delete 2 items");
    await waitFor(() => expect(barOf(canvasElement)).toBeNull());
    // Undo brings them all back, as they were.
    await userEvent.click(undoButton(canvasElement));
    await waitFor(() => expect(items()).toHaveLength(count), SLOW);
    await expect(item(before.id)).toMatchObject({ rot: 0 });
    await expect(onTopOf(before.id)).toBe(vases);
    await undoReads(canvasElement, "rotate 2 items");
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * The keys: R turns the stall right, Shift + R left, Delete and Backspace delete it, each one undo
 * step. U shows the ruler (R no longer does). Typing in the drawer's search field, none of them
 * touches the map.
 */
export const ByTheKeys: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const map = await opened2d(canvasElement);
    const { id } = await selectStall(canvasElement, map);
    const ruler = canvas.getByRole("checkbox", { name: "Ruler" });
    offControls(canvasElement);

    await userEvent.keyboard("r");
    await waitFor(() => expect(item(id)).toMatchObject({ rot: 0 }), SLOW);
    await undoReads(canvasElement, "rotate 1 item");
    await expect(ruler).not.toBeChecked();
    await userEvent.keyboard("{Shift>}R{/Shift}");
    await waitFor(() => expect(item(id)).toMatchObject({ rot: 270 }), SLOW);
    await userEvent.keyboard("{Shift>}R{/Shift}");
    await waitFor(() => expect(item(id)).toMatchObject({ rot: 180 }), SLOW);
    await userEvent.keyboard("u");
    await expect(ruler).toBeChecked();
    await userEvent.keyboard("u");
    await expect(ruler).not.toBeChecked();

    // Delete, then Undo; selected again, Backspace, then Undo.
    await userEvent.keyboard("{Delete}");
    await waitFor(() => expect(item(id)).toBeUndefined(), SLOW);
    await undoReads(canvasElement, "delete 1 item");
    await waitFor(() => expect(barOf(canvasElement)).toBeNull());
    await userEvent.keyboard("{Control>}z{/Control}");
    await waitFor(() => expect(item(id)).toBeDefined(), SLOW);
    await map.click(STALL_ACROSS);
    await shownBar(canvasElement);
    offControls(canvasElement);
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(item(id)).toBeUndefined(), SLOW);
    await userEvent.keyboard("{Control>}z{/Control}");
    await waitFor(() => expect(item(id)).toMatchObject({ rot: 180 }), SLOW);

    // Typing in a field: the keys are the field's.
    await map.click(STALL_ACROSS);
    await shownBar(canvasElement);
    offControls(canvasElement);
    await userEvent.keyboard("/");
    const field = canvas.getByRole("searchbox", { name: "Search the catalog" });
    await expect(field).toHaveFocus();
    await userEvent.keyboard("bar{Shift>}R{/Shift}r{Backspace}{Backspace}{Delete}");
    await new Promise((done) => setTimeout(done, 300));
    await expect(field).toHaveValue("bar");
    await expect(item(id)).toMatchObject({ rot: 180 });
    await expect(barOf(canvasElement)).not.toBeNull();
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** What screen readers last heard from the problems chip. */
const chipSaid = (canvasElement: HTMLElement) =>
  canvasElement.querySelector(".glade-problems [role=status]")?.textContent?.trim() ?? "";

/**
 * The bench by the square turned either way would reach under a maple: the rules refuse it. Nothing
 * changes (no undo step), and the problems chip says why; the key is refused the same way.
 */
export const ARefusedTurn: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await opened2d(canvasElement);
    const bench = itemAt(BENCH)!;
    await selectBench(canvasElement, map);
    await userEvent.click(barButton(barOf(canvasElement)!, "Rotate right"));
    await waitFor(
      () => expect(chipSaid(canvasElement)).toMatch(/^New: Plant overlaps something/),
      SLOW,
    );
    await expect(item(bench.id)).toEqual(bench);
    await expect(undoButton(canvasElement)).toHaveAccessibleName("Nothing to undo");
    // The key does the same: refused again, counted.
    offControls(canvasElement);
    await userEvent.keyboard("{Shift>}R{/Shift}");
    await waitFor(() => expect(chipSaid(canvasElement)).toContain("2 times"), SLOW);
    await expect(item(bench.id)).toEqual(bench);
    await expect(undoButton(canvasElement)).toHaveAccessibleName("Nothing to undo");
    await expect(barOf(canvasElement)).not.toBeNull();
    // The chip's title closes by itself (its words then match its name for the page's checks).
    await waitFor(
      () => expect(canvasElement.querySelector(".glade-problems-chip[data-showing]")).toBeNull(),
      { timeout: 10_000 },
    );
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * How often the page draws, in ms between frames: 0 for every frame the browser offers. The test
 * browser draws the island in 3D in software, about a second of the page's time per frame; while
 * the Iso check runs the page draws one frame every few seconds (as in
 * petit-planet-layers.stories.tsx).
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
  const blue = [1, 3, 5].map((i) => parseInt(DEFAULT_HIGHLIGHT_LOOK.selected.slice(i, i + 2), 16));
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200 || ![0, 1, 2].every((j) => Math.abs(data[i + j] - blue[j]) < 40))
      continue;
    const p = i / 4;
    const [x, y] = [p % c.width, Math.floor(p / c.width)];
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  }
  if (x0 > x1) return null;
  const r = c.getBoundingClientRect();
  return { x0: r.left + x0 / k, y0: r.top + y0 / k, x1: r.left + x1 / k, y1: r.top + y1 / k };
}

/** On a phone: a tap selects the stall, the bar floats over it, a tap on Rotate right turns it. */
export const OnAPhone: Story = {
  args: { layout: "phone" },
  parameters: { frame: false, viewport: { options: PHONE } },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvasElement, args }) => {
    const map = await opened2d(canvasElement, 20, "touch");
    const { id } = await selectStall(canvasElement, map);
    await sitsOver(canvasElement, map);
    await userEvent.click(barButton(barOf(canvasElement)!, "Rotate right"));
    await waitFor(() => expect(item(id)).toMatchObject({ rot: 0 }), SLOW);
    await userEvent.click(barButton(barOf(canvasElement)!, "Delete"));
    await waitFor(() => expect(item(id)).toBeUndefined(), SLOW);
    await waitFor(() => expect(barOf(canvasElement)).toBeNull());
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * In Iso: the stall selected in the Plan, then the view turned to Iso. The bar floats over the
 * stall as the 3D view shows it: centred on its outline, above it. Rotate right turns it there.
 * Last of the checks: once 3D has been shown, the page has three.js loaded, and a story after it
 * draws the island in 3D (in software) before its first step can pick the Plan.
 */
export const InIso: Story = {
  play: async ({ canvasElement, args }) => {
    const map = await opened2d(canvasElement, 32);
    const { id } = await selectStall(canvasElement, map);
    await map.hover(EMPTY);
    await pickView(canvasElement, "Iso");
    frameEvery = 3_000;
    try {
      await waitFor(
        async () => {
          const bar = barOf(canvasElement);
          const outline = outlineOnPage(map.box);
          if (!bar || !outline) throw new Error("the bench is not outlined in 3D yet");
          const r = bar.getBoundingClientRect();
          // The outline's line and glow reach a few px past the bench.
          await expect(
            Math.abs((r.left + r.right) / 2 - (outline.x0 + outline.x1) / 2),
          ).toBeLessThan(6);
          await expect(r.bottom).toBeLessThan(outline.y0 + 6);
          await expect(outline.y0 - r.bottom).toBeLessThan(12 * unitOf(bar) + 6);
        },
        { timeout: 90_000 },
      );
      await userEvent.click(barButton(barOf(canvasElement)!, "Rotate right"));
      await waitFor(() => expect(item(id)).toMatchObject({ rot: 0 }), SLOW);
      await undoReads(canvasElement, "rotate 1 item");
    } finally {
      frameEvery = 0;
    }
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** For pictures: the bench selected in the Plan, close up, the bar over it. */
export const PictureInThePlan: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    const map = await opened2d(canvasElement, 32);
    await selectBench(canvasElement, map);
    await map.hover(EMPTY);
  },
};

/**
 * For pictures: the bench selected, then the view turned to Iso; the bar over it there. Zoom in
 * once the 3D view shows (docs/planner/img/selection-bar-iso.jpg is 8 steps in).
 */
export const PictureInIso: Story = {
  tags: ["!test"],
  parameters: { frame: false },
  play: async ({ canvasElement }) => {
    const map = await opened2d(canvasElement, 32);
    await selectBench(canvasElement, map);
    await map.hover(EMPTY);
    await pickView(canvasElement, "Iso");
  },
};
