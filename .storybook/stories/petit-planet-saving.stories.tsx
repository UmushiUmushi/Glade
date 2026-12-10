// Saving on this device, in the whole planner as the app opens it at /petit-planet/planner, with
// the sample island catalog in place of the game's, a real editor worker and the test browser's own
// IndexedDB (a database of its own for each story). A chair placed shows the save status after the
// map's name reading "Saving…", then "Saved" ("Saved on this device just now"); a reload (the app
// started again, with nothing kept but what the browser stored) opens the island with the chair,
// Undo and Redo greyed. A browser that refuses to store shows "Not saved" in the alert colour,
// readable on the cream pill in light and dark, and the problems chip's "Couldn't save your
// changes"; a click tries again. On a phone the status sits under Undo and Redo. The checks run in
// the Plan: the test browser draws 3D in software.

import { bind, entityLayer, type Doc } from "@glade/core";
import { petitPlanet } from "@glade/petit-planet-profile";
import { islandCatalog, islandItems } from "@glade/petit-planet-profile/samples";
import { islandCategories, islandDrawerItems } from "@glade/petit-planet-ui";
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
import { memorySettings, type ThemeSetting } from "@glade/web/src/app/settings/settings";
import { browserMaps, memoryMaps, type MapStore } from "@glade/web/src/platform/map-store";
import { contrastRatio } from "@glade/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useMemo, useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import { drawerPlace, pickView } from "./planner-steps";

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

/**
 * What a story drives from outside the app: the page's bridge (to read the map), a reload, and
 * whether the browser refuses to store.
 */
const page: { bridge: EditorBridge | null; reload: () => void; refuse: boolean } = {
  bridge: null,
  reload: () => {},
  refuse: false,
};

/**
 * A browser that stores nothing while `page.refuse` is on, as one without IndexedDB answers: a
 * private window, a full disk.
 */
function refusing(): MapStore {
  const memory = memoryMaps();
  const none = browserMaps(undefined);
  return {
    read: memory.read,
    write: (key, text) => (page.refuse ? none.write(key, text) : memory.write(key, text)),
  };
}

interface PlannerProps {
  onError: () => void;
  layout: "desktop" | "phone";
  storage: "device" | "refusing";
  /** Light or dark, as Settings picks it. */
  theme: ThemeSetting;
}

/**
 * One visit to the planner: the app as main.tsx starts it, with a new history, editor worker and
 * store, so only what the browser stored carries over from the visit before.
 */
function Visit(props: PlannerProps & { database: string }) {
  const history = useMemo(() => memoryHistory("/petit-planet/planner"), []);
  const maps = useMemo(
    () => (props.storage === "device" ? browserMaps(indexedDB, props.database) : refusing()),
    [props.storage, props.database],
  );
  const settings = useMemo(() => memorySettings({ theme: props.theme }), [props.theme]);
  const open = useMemo<OpenEditor>(
    () => () => {
      const bridge = browserEditor(window, props.onError, spawnEditorWorker);
      page.bridge = bridge;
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
      maps={maps}
      settings={settings}
    />
  );
}

/** The planner on a database of this story's own; `page.reload` starts a new visit. */
function SavingPlanner(props: PlannerProps) {
  const [round, setRound] = useState(0);
  const [database] = useState(() => `glade-maps-story-${Date.now()}-${Math.random()}`);
  useEffect(() => {
    page.reload = () => setRound((r) => r + 1);
  }, []);
  return <Visit key={round} {...props} database={database} />;
}

const PHONE = {
  phone: { name: "Phone, 390 × 844", styles: { width: "390px", height: "844px" }, type: "mobile" },
} as const;

const meta = {
  title: "Petit Planet/Saving",
  component: SavingPlanner,
  // The test browser is narrower than a desktop: force the desktop layout, as Settings can.
  args: { onError: fn(), layout: "desktop", storage: "device", theme: "system" },
  parameters: { layout: "fullscreen", viewport: { options: PHONE } },
  beforeEach: () => {
    page.bridge = null;
    page.refuse = false;
  },
} satisfies Meta<typeof SavingPlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first picture takes a while in the test browser; a save waits 1 s for quiet. */
const SLOW = { timeout: 30_000 };

/** A chair on the grass, in the middle of its tile. */
const SPOT = { x: 40.5, y: 40.5 };

/** The things on the island's items layer, as the page's copy of the map holds them. */
function placed(): { id: string; type: string; mx: number; my: number }[] {
  const doc = page.bridge?.doc() as Doc | null | undefined;
  if (!doc) return [];
  type Item = { id: string; type: string; mx: number; my: number };
  return Object.values(entityLayer<Item>(doc, "items").items);
}

/** The island in the Plan, as it opens: its box, once drawn. */
async function islandInPlan(canvasElement: HTMLElement) {
  await pickView(canvasElement, "Plan");
  return within(canvasElement).findByRole("img", { name: /^Petit Planet map/ }, SLOW);
}

/** Takes the chair's card and places one chair at the spot, with a made-up mouse in the Plan. */
async function placeChair(canvasElement: HTMLElement) {
  const box = await islandInPlan(canvasElement);
  const rect = box.getBoundingClientRect();
  const size = { w: rect.width, h: rect.height };
  const p = planToScreen(fitPlan(island.space.bounds, size), size, SPOT);
  const at = { clientX: rect.left + p.x, clientY: rect.top + p.y, pointerId: 7 };
  const mouse = { ...at, pointerType: "mouse" };
  await userEvent.click(
    within(drawerPlace(canvasElement)).getByRole("button", { name: /^Wooden Chair,/ }),
  );
  await fireEvent.pointerMove(box, mouse);
  await waitFor(() => expect(box.getAttribute("data-ghost")).toBe("ok"), SLOW);
  await fireEvent.pointerDown(box, { ...mouse, button: 0, buttons: 1 });
  await fireEvent.pointerUp(box, { ...mouse, button: 0, buttons: 0 });
  await waitFor(() => expect(placed()).toHaveLength(1), SLOW);
}

/** The save status, by what it reads. */
const pill = (canvasElement: HTMLElement, name: string) =>
  within(canvasElement).findByRole("button", { name }, SLOW);

/** A problem's colour on a float in the page's theme, as the browser computes it. */
function alertOnFloat(el: HTMLElement): string {
  const probe = el.ownerDocument.createElement("span");
  probe.style.color = "var(--alert-on-float)";
  el.appendChild(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
}

/** A colour the browser computed, `rgb(239, 233, 212)`, as `#efe9d4`. */
const hex = (rgb: string) =>
  `#${(rgb.match(/\d+/g) ?? [])
    .slice(0, 3)
    .map((n) => Number(n).toString(16).padStart(2, "0"))
    .join("")}`;

/** How far the pill's words stand out from the pill, as the browser draws them. */
function wordsContrast(el: HTMLElement): number | null {
  const style = getComputedStyle(el);
  return contrastRatio(hex(style.color), hex(style.backgroundColor));
}

/**
 * Place a chair: the save status after the map's name reads "Saving…", then "Saved" with its
 * detail line. Reload: the island opens with the chair where it was, and Undo and Redo greyed.
 */
export const KeptAfterReload: Story = {
  play: async ({ canvasElement, args }) => {
    await islandInPlan(canvasElement);
    const saved = await pill(canvasElement, "Saved");
    // After the map's name, in the top bar.
    const bar = within(canvasElement).getByRole("navigation", { name: "Planner controls" });
    const name = within(bar).getByText("Island");
    await expect(name.nextElementSibling).toBe(saved);
    await expect(saved).toHaveAccessibleDescription("Saved on this device just now");

    await placeChair(canvasElement);
    await pill(canvasElement, "Saving…");
    const again = await pill(canvasElement, "Saved");
    await expect(again).toHaveAccessibleDescription("Saved on this device just now");
    const chair = placed()[0];
    await expect(chair.type).toBe("island-wood-chair");

    page.reload();
    await waitFor(() => expect(placed()).toEqual([chair]), SLOW);
    await islandInPlan(canvasElement);
    await pill(canvasElement, "Saved");
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Nothing to undo" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Nothing to redo" })).toBeDisabled();
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/**
 * A browser that stores nothing: after a change the status reads "Not saved" in the alert colour,
 * readable on the cream pill (4.5 : 1), and the problems chip says "Couldn't save your changes". Once the browser stores again, a click
 * on the status saves: "Saved", and the message goes.
 */
export const NotSaved: Story = {
  args: { storage: "refusing" },
  play: async ({ canvasElement, args }) => {
    page.refuse = true;
    await placeChair(canvasElement);
    const failed = await pill(canvasElement, "Not saved");
    await expect(failed).toHaveAccessibleDescription("Couldn't save. Click to try again");
    await expect(getComputedStyle(failed).color).toBe(alertOnFloat(failed));
    await expect(wordsContrast(failed)).toBeGreaterThanOrEqual(4.5);
    const canvas = within(canvasElement);
    const chip = await canvas.findByRole("button", { name: /Couldn't save your changes/ }, SLOW);
    await expect(chip).toBeVisible();
    await expect(args.onError).toHaveBeenCalledWith(
      expect.objectContaining({ code: "GLD-STORE-001" }),
    );

    page.refuse = false;
    await userEvent.click(failed);
    await pill(canvasElement, "Saved");
    await waitFor(() => expect(canvas.queryByRole("button", { name: /message/ })).toBeNull());
  },
};

/**
 * The same in dark: the pill stays cream, so "Not saved" keeps the light alert colour and stays
 * readable on it.
 */
export const NotSavedDark: Story = { ...NotSaved, args: { ...NotSaved.args, theme: "dark" } };

/** On a phone the save status is a small chip under Undo and Redo, reading "Saved". */
export const OnAPhone: Story = {
  args: { layout: "phone" },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const saved = await pill(canvasElement, "Saved");
    await expect(saved).toHaveTextContent("Saved");
    const redo = canvas.getByRole("button", { name: "Nothing to redo" });
    const undo = canvas.getByRole("button", { name: "Nothing to undo" });
    const box = (el: HTMLElement) => el.getBoundingClientRect();
    await expect(box(undo).top).toBeLessThan(box(redo).top);
    await expect(box(redo).bottom).toBeLessThanOrEqual(box(saved).top);
    await expect(box(saved).width).toBe(box(saved).height);
  },
};
