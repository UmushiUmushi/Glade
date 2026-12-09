// Undo and Redo on Petit Planet's island, in the whole planner as the app opens it at
// /petit-planet/planner, with the sample island catalog in place of the game's and a real editor
// worker. Two chairs are placed, both undone and one redone: by the buttons over the map, and by
// the keys (Ctrl + Z, Ctrl + Y, Ctrl + Shift + Z), which a search field keeps for itself while
// typing. Undo is named after its step ("Undo: place 1 item") and greyed with nothing to undo; a
// new change empties Redo; Undo goes back to the mode the step was made in; a replaced worker
// greys both; in Iso the chair leaves the 3D scene and comes back; on a phone a finger's tap works
// both. The checks run in the Plan but for the one in Iso: the test browser draws 3D in software.

import { bind, entityLayer, type Doc } from "@glade/core";
import { petitPlanet } from "@glade/petit-planet-profile";
import { islandCatalog, islandItems } from "@glade/petit-planet-profile/samples";
import { islandCategories, islandDrawerItems } from "@glade/petit-planet-ui";
import { MapScene } from "@glade/three";
import { fitPlan, planToScreen } from "@glade/viewport";
import { App } from "@glade/web/src/app/app";
import { games } from "@glade/web/src/app/games";
import { memoryHistory } from "@glade/web/src/app/routes";
import type { ApiClient } from "@glade/web/src/platform/api-client";
import {
  browserEditor,
  spawnEditorWorker,
  type EditorBridge,
  type OpenEditor,
} from "@glade/web/src/platform/editor-bridge";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo } from "react";
import { InstancedMesh, type Object3D } from "three";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";

/** The planner never asks the server anything yet (only the home page does). */
const api: ApiClient = { getJson: () => new Promise(() => {}) };

/** The island, bound to the sample catalog, so the editor worker and the map know its items. */
const island = bind(petitPlanet.maps.planet, { entries: islandCatalog.entries });

/** The app's games, with Petit Planet's island and drawer on the sample catalog. */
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

/** The page's bridge and its workers, kept so a story can read the map and stop a worker. */
const opened: { bridge: EditorBridge | null; workers: Worker[] } = { bridge: null, workers: [] };

function UndoPlanner(props: { onError: () => void; layout: "desktop" | "phone" }) {
  const history = useMemo(() => memoryHistory("/petit-planet/planner"), []);
  const open = useMemo<OpenEditor>(
    () => () => {
      const bridge = browserEditor(window, props.onError, () => {
        const worker = spawnEditorWorker() as Worker;
        opened.workers.push(worker);
        return worker;
      });
      opened.bridge = bridge;
      return bridge;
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
  title: "Petit Planet/Undo and redo",
  component: UndoPlanner,
  // The test browser is narrower than a desktop: force the desktop layout, as Settings can.
  args: { onError: fn(), layout: "desktop" },
  parameters: { layout: "fullscreen", viewport: { options: PHONE } },
  beforeEach: () => {
    opened.bridge = null;
    opened.workers = [];
    scenes.length = 0;
  },
} satisfies Meta<typeof UndoPlanner>;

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

/** The chair's card in the drawer. */
const chairCard = (canvasElement: HTMLElement) =>
  within(within(canvasElement).getByRole("region", { name: "Toolbox" })).getByRole("button", {
    name: /^Wooden Chair,/,
  });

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

/** Two chairs on the grass, a tile apart, each in the middle of its tile. */
const CHAIRS = [
  { x: 40.5, y: 40.5 },
  { x: 42.5, y: 40.5 },
];
/** A third spot, for a new change after an undo. */
const THIRD = { x: 44.5, y: 40.5 };

/** The things on the island's items layer, as the page's copy of the map holds them. */
function placed(): { id: string; type: string; mx: number; my: number }[] {
  const doc = opened.bridge?.doc() as Doc | null | undefined;
  if (!doc) return [];
  return Object.values(
    entityLayer<{ id: string; type: string; mx: number; my: number }>(doc, "items").items,
  );
}

/** Where each thing stands: its cell, in half tiles. */
const cells = () => placed().map((t) => [t.mx, t.my]);

/**
 * Takes the chair's card (if it isn't in hand) and places a chair at each spot. Returns the mouse,
 * and the cell of each chair it placed.
 */
async function placeChairs(canvasElement: HTMLElement, spots: { x: number; y: number }[]) {
  const mouse = await mouseOn(canvasElement);
  const card = chairCard(canvasElement);
  if (card.getAttribute("aria-pressed") !== "true") await userEvent.click(card);
  const at: number[][] = [];
  for (const spot of spots) {
    const before = cells();
    await mouse.hover(spot);
    await waitFor(() => expect(mouse.ghost()).toBe("ok"), SLOW);
    await mouse.click(spot);
    await waitFor(() => expect(placed()).toHaveLength(before.length + 1), SLOW);
    at.push(cells().find((c) => !before.some((b) => b[0] === c[0] && b[1] === c[1]))!);
  }
  return { mouse, at };
}

/** Undo and Redo over the map, found by their names whatever they say. */
function historyButtons(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  return {
    undo: () => canvas.getByRole("button", { name: /^(Undo:|Nothing to undo)/ }),
    redo: () => canvas.getByRole("button", { name: /^(Redo:|Nothing to redo)/ }),
  };
}

/** Undo and Redo read `undo` and `redo`: a step's name, or greyed with nothing to do. */
async function shows(canvasElement: HTMLElement, undo: string | null, redo: string | null) {
  const b = historyButtons(canvasElement);
  await waitFor(async () => {
    await expect(b.undo()).toHaveAccessibleName(undo ? `Undo: ${undo}` : "Nothing to undo");
    await expect(b.redo()).toHaveAccessibleName(redo ? `Redo: ${redo}` : "Nothing to redo");
  }, SLOW);
  await expect(b.undo()).toHaveProperty("disabled", undo === null);
  await expect(b.redo()).toHaveProperty("disabled", redo === null);
}

/** Puts the keyboard on the page, off any control (as after a click on the map). */
const offControls = (canvasElement: HTMLElement) =>
  (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();

/**
 * The buttons: greyed before anything is placed; after each placing Undo is lit and named after
 * its step. Undo twice takes both chairs off the map, and the spot is free again (the copy over it
 * is no longer red); Redo once brings the first back where it was. A new chair then empties Redo.
 */
export const ByTheButtons: Story = {
  play: async ({ canvasElement, args }) => {
    await showView(canvasElement, "Plan");
    await within(canvasElement).findByRole("img", { name: /^Petit Planet map/ }, SLOW);
    await shows(canvasElement, null, null);
    const b = historyButtons(canvasElement);

    const { mouse, at: one } = await placeChairs(canvasElement, [CHAIRS[0]]);
    await shows(canvasElement, "place 1 item", null);
    const { at: two } = await placeChairs(canvasElement, [CHAIRS[1]]);
    const [first, second] = [...one, ...two];
    await expect(cells()).toEqual([first, second]);
    // The second chair's spot is taken: the copy over it is red.
    await mouse.hover(CHAIRS[1]);
    await waitFor(() => expect(mouse.ghost()).toBe("bad"), SLOW);

    await userEvent.click(b.undo());
    await waitFor(() => expect(cells()).toEqual([first]), SLOW);
    await shows(canvasElement, "place 1 item", "place 1 item");
    // In the Plan the spot is free again.
    await waitFor(() => expect(mouse.ghost()).toBe("ok"), SLOW);

    await userEvent.click(b.undo());
    await waitFor(() => expect(placed()).toEqual([]), SLOW);
    await shows(canvasElement, null, "place 1 item");
    // A screen reader hears what was undone.
    await expect(within(canvasElement).getByText("Undid: place 1 item")).toHaveAttribute(
      "role",
      "status",
    );

    await userEvent.click(b.redo());
    await waitFor(() => expect(cells()).toEqual([first]), SLOW);
    await shows(canvasElement, "place 1 item", "place 1 item");
    // The second chair is still undone: its spot stays free.
    await mouse.hover(CHAIRS[1]);
    await waitFor(() => expect(mouse.ghost()).toBe("ok"), SLOW);

    // A new change empties Redo.
    const { at: third } = await placeChairs(canvasElement, [THIRD]);
    await shows(canvasElement, "place 1 item", null);
    await expect(cells()).toEqual([first, ...third]);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * The keys: Ctrl + Z twice takes both chairs off, Ctrl + Y brings one back; Ctrl + Z and
 * Ctrl + Shift + Z then undo and redo it again. In the drawer's search field the keys are the
 * field's: the map stays as it is.
 */
export const ByTheKeys: Story = {
  play: async ({ canvasElement, args }) => {
    await showView(canvasElement, "Plan");
    const { at } = await placeChairs(canvasElement, CHAIRS);
    const first = at[0];
    await shows(canvasElement, "place 1 item", null);
    offControls(canvasElement);

    await userEvent.keyboard("{Control>}z{/Control}");
    await waitFor(() => expect(cells()).toEqual([first]), SLOW);
    await userEvent.keyboard("{Control>}z{/Control}");
    await waitFor(() => expect(placed()).toEqual([]), SLOW);
    await shows(canvasElement, null, "place 1 item");
    await userEvent.keyboard("{Control>}y{/Control}");
    await waitFor(() => expect(cells()).toEqual([first]), SLOW);
    await shows(canvasElement, "place 1 item", "place 1 item");

    await userEvent.keyboard("{Control>}z{/Control}");
    await waitFor(() => expect(placed()).toEqual([]), SLOW);
    await userEvent.keyboard("{Control>}{Shift>}z{/Shift}{/Control}");
    await waitFor(() => expect(cells()).toEqual([first]), SLOW);

    // Typing in the search field: its keys are its own, the map keeps its chair.
    await userEvent.keyboard("/");
    const field = within(canvasElement).getByRole("searchbox", { name: "Search the catalog" });
    await expect(field).toHaveFocus();
    await userEvent.keyboard("chair{Control>}z{/Control}{Control>}y{/Control}");
    await new Promise((done) => setTimeout(done, 300));
    await expect(cells()).toEqual([first]);
    await shows(canvasElement, "place 1 item", "place 1 item");
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** A chair placed in Items, then Paths picked: Undo and Redo go back to Items. */
export const BackToItsMode: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await showView(canvasElement, "Plan");
    await placeChairs(canvasElement, [CHAIRS[0]]);
    const mode = (name: string) => canvas.getByRole("button", { name: `${name} mode` });
    await expect(mode("Items")).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(mode("Paths"));
    await expect(mode("Paths")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(historyButtons(canvasElement).undo());
    await waitFor(() => expect(placed()).toEqual([]), SLOW);
    await waitFor(() => expect(mode("Items")).toHaveAttribute("aria-pressed", "true"));

    await userEvent.click(mode("Cliffs"));
    offControls(canvasElement);
    await userEvent.keyboard("{Control>}y{/Control}");
    await waitFor(() => expect(placed()).toHaveLength(1), SLOW);
    await waitFor(() => expect(mode("Items")).toHaveAttribute("aria-pressed", "true"));
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * The editor worker fails and is replaced: its undo history is gone, so both buttons are greyed,
 * and the chairs stay on the map.
 */
export const AfterTheWorkerWasReplaced: Story = {
  play: async ({ canvasElement, args }) => {
    await showView(canvasElement, "Plan");
    const { at } = await placeChairs(canvasElement, CHAIRS);
    await userEvent.click(historyButtons(canvasElement).undo());
    await shows(canvasElement, "place 1 item", "place 1 item");

    // An uncaught error in the worker: the bridge replaces it at once.
    opened.workers[0].dispatchEvent(new ErrorEvent("error", { message: "made up" }));
    await waitFor(() => expect(opened.bridge?.restarts()).toBe(1));
    await shows(canvasElement, null, null);
    await expect(cells()).toEqual([at[0]]);
    await expect(args.onError).toHaveBeenCalledWith(
      expect.objectContaining({ code: "GLD-WORKER-002" }),
    );
    // The new worker places on: one step again.
    await placeChairs(canvasElement, [THIRD]);
    await shows(canvasElement, "place 1 item", null);
  },
};

/** Each 3D scene the page made, the last one last: the story hears of it when it gets layers. */
const scenes: MapScene[] = [];
const setLayers = MapScene.prototype.setLayers;
MapScene.prototype.setLayers = function (this: MapScene, layers: Record<string, boolean>) {
  if (!scenes.includes(this)) scenes.push(this);
  setLayers.call(this, layers);
};

/**
 * How often the page draws, in ms between frames: 0 for every frame the browser offers. The test
 * browser draws the island in 3D in software, about a second of the page's time per frame, so a
 * click waits several frames. The 3D checks read the scene, not its picture, so while they run the
 * page draws one frame every few seconds (as in petit-planet-layers.stories.tsx).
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

/** How many things the 3D scene shows on the items layer: each instance of each mesh. */
function itemsIn3d(): number {
  const scene = scenes.at(-1);
  if (!scene) throw new Error("the page has a 3D scene");
  const group = (scene.debug().layerGroups as Map<string, Object3D>).get("items");
  let n = 0;
  group?.traverse((o) => {
    if (o instanceof InstancedMesh) n += o.count;
    else if ((o as { isMesh?: boolean }).isMesh) n += 1;
  });
  return n;
}

/**
 * In Iso: two chairs placed (in the Plan), then the view turned to Iso. Undo by its button takes
 * the second chair out of the 3D scene, Ctrl + Z the first; Redo by its button brings one back.
 */
export const InIso: Story = {
  play: async ({ canvasElement, args }) => {
    await showView(canvasElement, "Plan");
    const { at } = await placeChairs(canvasElement, CHAIRS);
    // The card put down: no see-through copy over the map.
    offControls(canvasElement);
    await userEvent.keyboard("{Escape}");
    await showView(canvasElement, "Iso");
    frameEvery = 5_000;
    try {
      await waitFor(() => expect(itemsIn3d()).toBeGreaterThan(0), SLOW);
      const two = itemsIn3d();
      const b = historyButtons(canvasElement);
      await userEvent.click(b.undo());
      await waitFor(() => expect(itemsIn3d()).toBeLessThan(two), SLOW);
      const one = itemsIn3d();
      offControls(canvasElement);
      await userEvent.keyboard("{Control>}z{/Control}");
      await waitFor(() => expect(itemsIn3d()).toBeLessThan(one), SLOW);
      await expect(placed()).toEqual([]);
      await userEvent.click(b.redo());
      await waitFor(() => expect(itemsIn3d()).toBe(one), SLOW);
      await expect(cells()).toEqual([at[0]]);
    } finally {
      frameEvery = 0;
    }
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** A finger's tap on a control: down and up a moment later, then the click a phone sends. */
async function tap(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const at = {
    pointerId: 9,
    pointerType: "touch",
    isPrimary: true,
    // A real finger has a size and a pressure: React Aria takes one without for a screen reader.
    width: 20,
    height: 20,
    pressure: 0.5,
    button: 0,
    clientX: r.left + r.width / 2,
    clientY: r.top + r.height / 2,
  };
  await fireEvent.pointerDown(el, { ...at, buttons: 1 });
  await new Promise((done) => setTimeout(done, 60));
  await fireEvent.pointerUp(el, { ...at, buttons: 0 });
  await fireEvent.click(el, { clientX: at.clientX, clientY: at.clientY });
}

/** On a phone, upright: Undo and Redo under the viewport menu, each used by a finger's tap. */
export const OnAPhone: Story = {
  args: { layout: "phone" },
  parameters: { frame: false },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await showView(canvasElement, "Plan");
    // The phone's planner: the top bar in place of the side panel, 390 px wide.
    await expect(canvas.getByRole("navigation", { name: "Planner controls" })).toBeVisible();
    await expect(canvas.queryByRole("complementary")).toBeNull();
    await expect(canvasElement.ownerDocument.defaultView?.innerWidth).toBe(390);
    const { at } = await placeChairs(canvasElement, CHAIRS);
    const b = historyButtons(canvasElement);
    await shows(canvasElement, "place 1 item", null);
    // Under the viewport menu, on the right.
    const menu = canvas.getByRole("toolbar", { name: "Viewport menu" }).getBoundingClientRect();
    await expect(b.undo().getBoundingClientRect().top).toBeGreaterThanOrEqual(menu.bottom);
    await tap(b.undo());
    await waitFor(() => expect(cells()).toEqual([at[0]]), SLOW);
    await tap(b.undo());
    await waitFor(() => expect(placed()).toEqual([]), SLOW);
    await shows(canvasElement, null, "place 1 item");
    await tap(b.redo());
    await waitFor(() => expect(cells()).toEqual([at[0]]), SLOW);
    await shows(canvasElement, "place 1 item", "place 1 item");
    await expect(args.onError).not.toHaveBeenCalled();
  },
};
