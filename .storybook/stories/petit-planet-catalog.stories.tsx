// Petit Planet's base catalog in the whole planner, as the app opens it at /petit-planet/planner
// (its registry, its catalog and a real editor worker): the drawer reads "20 items", each card with
// its picture, its name, and its name and footprint on hover. Every card, clicked, places its item
// on the island with a click on the map, and Undo takes it back. The island opens on the
// showcase's ground (a stream and a raised bank: a new island is flat), so the bridge has a gap to
// span and the ramp a cliff to climb. The checks run in the Plan (the test browser draws 3D in
// software); "One of each in Iso" opens the showcase with every item on it, for pictures.

import { entityLayer, type Doc } from "@glade/core";
import { CROSSINGS, showcase, showcaseGround } from "@glade/petit-planet-catalog/showcase";
import { fitPlan, planToScreen } from "@glade/viewport";
import { App } from "@glade/web/src/app/app";
import { games } from "@glade/web/src/app/games";
import { memoryHistory } from "@glade/web/src/app/routes";
import type { ApiClient } from "@glade/web/src/platform/api-client";
import {
  browserEditor,
  type EditorBridge,
  type OpenEditor,
} from "@glade/web/src/platform/editor-bridge";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";

/** The planner never asks the server anything yet (only the home page does). */
const api: ApiClient = { getJson: () => new Promise(() => {}) };

const planner = games.find((g) => g.id === "petit-planet")?.planner;
const island = planner!.map;
const cards = planner!.drawer!.items;

/** The bridge the page opened last: its copy is the map the page draws. */
let lastBridge: EditorBridge | null = null;

/** Real editor workers, each loaded with the map `doc` makes in place of a new island. */
function editors(onError: () => void, doc: () => Doc): OpenEditor {
  return () => {
    const bridge = browserEditor(window, onError);
    lastBridge = bridge;
    return {
      ...bridge,
      load: (_source, catalog) => bridge.load({ kind: "doc", doc: doc() }, catalog),
    };
  };
}

function CatalogPlanner(props: { onError: () => void; filled?: boolean }) {
  const history = useMemo(() => memoryHistory("/petit-planet/planner"), []);
  const open = useMemo(
    () => editors(props.onError, () => (props.filled ? showcase() : showcaseGround())),
    [props.onError, props.filled],
  );
  return (
    <App
      api={api}
      history={history}
      games={games}
      onError={props.onError}
      // The test browser is narrower than a desktop: force the desktop layout, as Settings can.
      layout="desktop"
      openEditor={open}
    />
  );
}

const meta = {
  title: "Petit Planet/Base catalog",
  component: CatalogPlanner,
  args: { onError: fn() },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof CatalogPlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first picture takes a while in the test browser. */
const SLOW = { timeout: 30_000 };

/** Picks a view from the View control, as a person would. */
async function showView(canvasElement: HTMLElement, name: "Plan" | "Iso") {
  const canvas = within(canvasElement);
  const view = await canvas.findByRole("button", { name: /^View: .*\. Change view$/ }, SLOW);
  if (view.getAttribute("aria-label") === `View: ${name}. Change view`) return;
  await userEvent.click(view);
  const menu = await within(canvasElement.ownerDocument.body).findByRole("menu", {
    name: /Change view$/,
  });
  await userEvent.click(within(menu).getByRole("menuitemradio", { name }));
  await canvas.findByRole("button", { name: `View: ${name}. Change view` }, SLOW);
}

const toolbox = (canvasElement: HTMLElement) =>
  within(within(canvasElement).getByRole("region", { name: "Toolbox" }));

/** A card in the drawer, by its item's name. */
const card = (canvasElement: HTMLElement, name: string) =>
  toolbox(canvasElement).getByRole("button", { name: new RegExp(`^${name},`) });

/**
 * The map's box, and a made-up mouse over it that aims at points of the island in tiles: in the
 * Plan, fitted to the box as it opens.
 */
async function mouseOn(canvasElement: HTMLElement) {
  const box = await within(canvasElement).findByRole("img", { name: /^Petit Planet map/ }, SLOW);
  const rect = box.getBoundingClientRect();
  const size = { w: rect.width, h: rect.height };
  const cam = fitPlan(island.space.bounds, size);
  const at = (tile: { x: number; y: number }) => {
    const p = planToScreen(cam, size, tile);
    return {
      clientX: rect.left + p.x,
      clientY: rect.top + p.y,
      pointerId: 7,
      pointerType: "mouse",
    };
  };
  return {
    /** The see-through copy's state: "ok", "bad", or null when none shows. */
    ghost: () => box.getAttribute("data-ghost"),
    hover: (tile: { x: number; y: number }) => fireEvent.pointerMove(box, at(tile)),
    async click(tile: { x: number; y: number }) {
      await fireEvent.pointerDown(box, { ...at(tile), button: 0, buttons: 1 });
      await fireEvent.pointerUp(box, { ...at(tile), button: 0, buttons: 0 });
    },
  };
}

/** Every thing on the page's copy of the map, of every layer that holds placed things. */
function placed(): { id: string; type: string }[] {
  const doc = lastBridge?.doc() as Doc | null | undefined;
  if (!doc) return [];
  return Object.keys(island.objects ?? {}).flatMap((layer) =>
    Object.values(entityLayer<{ id: string; type: string }>(doc, layer).items),
  );
}

/**
 * Where the pointer goes for each item, in tiles: its footprint's middle. The bridge spans the
 * stream and the ramp climbs the bank (CROSSINGS, in half tiles); the rest go in rows on the flat
 * grass west of the bank.
 */
function spotFor(id: string, i: number): { x: number; y: number } {
  const footprint = island.catalog.entries.find((e) => e.type === id) as unknown as {
    footprint: { w: number; h: number };
  };
  const crossing = id.endsWith(":wooden-bridge")
    ? CROSSINGS.bridge
    : id.endsWith(":ramp")
      ? CROSSINGS.ramp
      : null;
  if (crossing) {
    return {
      x: (crossing.mx + footprint.footprint.w / 2) / 2,
      y: (crossing.my + footprint.footprint.h / 2) / 2,
    };
  }
  return { x: 24.5 + 4 * (i % 8), y: 30.5 + 5 * Math.floor(i / 8) };
}

/** The drawer reads "20 items"; each card has its picture and its name, and on hover its footprint. */
export const TwentyItems: Story = {
  play: async ({ canvasElement, args }) => {
    await showView(canvasElement, "Plan");
    const drawer = toolbox(canvasElement);
    await expect(drawer.getByRole("status")).toHaveTextContent("20 items");
    for (const item of cards) {
      const button = card(canvasElement, item.name);
      await expect(button).toHaveAccessibleName(`${item.name}, ${item.kind}`);
      await expect(button.querySelector("canvas.glade-card-picture")).not.toBeNull();
      await expect(within(button).getByText(item.name)).toBeInTheDocument();
    }
    await userEvent.hover(card(canvasElement, "Small House"));
    // The name shows after the tooltip's delay; a busy test browser can hold it past findBy's 1 s.
    await expect(
      await within(canvasElement.ownerDocument.body).findByText(
        "Small House · 4 × 3 tiles",
        undefined,
        SLOW,
      ),
    ).toBeVisible();
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * Each card in turn: a click takes it in hand, a click on the map places its item, and Undo takes
 * it off again; the bridge over the stream, the ramp up the bank.
 */
export const EachPlacesAndUndoes: Story = {
  play: async ({ canvasElement, args }) => {
    await showView(canvasElement, "Plan");
    const mouse = await mouseOn(canvasElement);
    await waitFor(() => expect(lastBridge?.doc()).toBeTruthy(), SLOW);
    const undo = () =>
      within(canvasElement).getByRole("button", { name: /^(Undo:|Nothing to undo)/ });
    for (const [i, item] of cards.entries()) {
      const button = card(canvasElement, item.name);
      button.scrollIntoView({ block: "nearest", inline: "nearest" });
      await userEvent.click(button);
      await expect(button).toHaveAttribute("aria-pressed", "true");
      const spot = spotFor(item.id, i);
      await mouse.hover(spot);
      await waitFor(() => expect(mouse.ghost(), item.name).toBe("ok"), SLOW);
      await mouse.click(spot);
      await waitFor(() => expect(placed().map((t) => t.type)).toEqual([item.id]), SLOW);
      await expect(undo()).toHaveAccessibleName("Undo: place 1 item");
      await userEvent.click(undo());
      await waitFor(() => expect(placed()).toEqual([]), SLOW);
    }
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** The showcase: one of each item on the island, in Iso. For pictures, not a test. */
export const OneOfEachInIso: Story = {
  args: { filled: true },
  tags: ["!test"],
  play: async ({ canvasElement }) => {
    await showView(canvasElement, "Iso");
  },
};
