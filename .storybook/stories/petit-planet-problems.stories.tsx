// The problems chip on Petit Planet's island, in the whole planner as the app opens it at
// /petit-planet/planner, with the sample island catalog in place of the game's: a chair placed on
// a chair is refused, and the chip at the top right of the map says why ("Items overlap"),
// widened with the title; its tray explains it with a fix tip. The same rule again counts up; the
// beach adds its own message. F8 opens the tray at the newest message and Esc closes it before it
// puts the card down. The checks run in the Plan (the test browser draws 3D in software, which
// holds the page up); the stories tagged "!test" are for pictures, on a desktop and on a phone.

import { bind } from "@glade/core";
import { petitPlanet } from "@glade/petit-planet-profile";
import { islandCatalog, islandItems } from "@glade/petit-planet-profile/samples";
import { islandCategories, islandDrawerItems } from "@glade/petit-planet-ui";
import { fitPlan, planToScreen } from "@glade/viewport";
import { App } from "@glade/web/src/app/app";
import { games } from "@glade/web/src/app/games";
import { memoryHistory } from "@glade/web/src/app/routes";
import type { ApiClient } from "@glade/web/src/platform/api-client";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo, type ComponentProps } from "react";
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

/** The planner's layout, as Settings can force it. */
type LayoutSetting = NonNullable<ComponentProps<typeof App>["layout"]>;

function ProblemsPlanner(props: { onError: () => void; layout: LayoutSetting }) {
  const history = useMemo(() => memoryHistory("/petit-planet/planner"), []);
  return (
    <App
      api={api}
      history={history}
      games={withSamples}
      onError={props.onError}
      layout={props.layout}
    />
  );
}

const PHONE = {
  phone: { name: "Phone, 390 × 844", styles: { width: "390px", height: "844px" }, type: "mobile" },
} as const;

const meta = {
  title: "Petit Planet/Problems",
  component: ProblemsPlanner,
  // The test browser is narrower than a desktop: force the desktop layout, as Settings can.
  args: { onError: fn(), layout: "desktop" },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof ProblemsPlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first picture takes a while in the test browser. */
const SLOW = { timeout: 30_000 };

const bodyOf = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body);

/** Picks the Plan from the View control, as a person would. */
async function showPlan(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const view = await canvas.findByRole("button", { name: /^View: .*\. Change view$/ }, SLOW);
  if (view.getAttribute("aria-label") === "View: Plan. Change view") return;
  await userEvent.click(view);
  const menu = await bodyOf(canvasElement).findByRole("menu", { name: /Change view$/ });
  await userEvent.click(within(menu).getByRole("menuitemradio", { name: "Plan" }));
  await canvas.findByRole("button", { name: "View: Plan. Change view" });
}

/** Takes the chair's card from the drawer (the phone's sheet opens first). */
async function takeChair(canvasElement: HTMLElement) {
  const toolbox = within(canvasElement).getByRole("region", { name: "Toolbox" });
  let card = within(toolbox).queryByRole("button", { name: /^Wooden Chair,/ });
  if (!card) {
    await userEvent.click(within(toolbox).getByRole("button", { name: /items/i }));
    card = await within(toolbox).findByRole("button", { name: /^Wooden Chair,/ });
  }
  await userEvent.click(card);
}

/**
 * A made-up mouse over the map that aims at points of the island in tiles, in the Plan: fitted to
 * the box as it opens, then `zoom` steps of the Zoom in button (each 25 %, on the middle).
 */
async function mouseOn(canvasElement: HTMLElement, zoom = 0) {
  const box = await within(canvasElement).findByRole("img", { name: /^Petit Planet map/ }, SLOW);
  const rect = box.getBoundingClientRect();
  const size = { w: rect.width, h: rect.height };
  const fit = fitPlan(island.space.bounds, size);
  const cam = { ...fit, pxPerUnit: fit.pxPerUnit * 1.25 ** zoom };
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
    ghost: () => box.getAttribute("data-ghost"),
    hover: (tile: { x: number; y: number }) => fireEvent.pointerMove(box, at(tile)),
    click: async (tile: { x: number; y: number }) => {
      await fireEvent.pointerDown(box, { ...at(tile), button: 0, buttons: 1 });
      await fireEvent.pointerUp(box, { ...at(tile), button: 0, buttons: 0 });
    },
  };
}

/** A chair on the grass by the town centre, in the middle of its tile; then a spot on it. */
const CHAIR = { x: 70.5, y: 66.5 };
const ON_THE_CHAIR = { x: 70.6, y: 66.4 };
/** On the beach, the ring round the land. */
const ON_THE_BEACH = { x: 8, y: 72 };
/** On the town centre, next to the chair: in view when the map is zoomed in for pictures. */
const ON_THE_LANDMARK = { x: 78.5, y: 72.5 };

/**
 * Places a chair, then clicks on it `times` times: each a chair placed on a chair. For pictures,
 * the map zooms in `zoom` steps first, so the chair shows.
 */
async function chairOnChair(canvasElement: HTMLElement, times = 1, zoom = 0) {
  await showPlan(canvasElement);
  const zoomIn = within(canvasElement).getByRole("button", { name: "Zoom in" });
  for (let i = 0; i < zoom; i++) await userEvent.click(zoomIn);
  await takeChair(canvasElement);
  const mouse = await mouseOn(canvasElement, zoom);
  await mouse.hover(CHAIR);
  await waitFor(() => expect(mouse.ghost()).toBe("ok"), SLOW);
  await mouse.click(CHAIR);
  await waitFor(() => expect(mouse.ghost()).toBe("bad"), SLOW);
  await mouse.hover(ON_THE_CHAIR);
  for (let i = 1; i <= times; i++) {
    await mouse.click(ON_THE_CHAIR);
    await waitFor(() => expect(statusText(canvasElement)).toMatch(/^New: Items overlap/), SLOW);
    if (i > 1) {
      await waitFor(() => expect(statusText(canvasElement)).toContain(`${i} times`), SLOW);
    }
  }
  return mouse;
}

/** What screen readers last heard from the chip. */
const statusText = (canvasElement: HTMLElement) =>
  canvasElement.querySelector(".glade-problems [role=status]")?.textContent?.trim() ?? "";

const chipOf = (canvasElement: HTMLElement) =>
  within(canvasElement).findByRole("button", { name: /messages?\. (Show|Hide) details$/ }, SLOW);

const trayOf = (canvasElement: HTMLElement) =>
  within(canvasElement).findByRole("dialog", { name: "Problems" });

/**
 * A chair placed on a chair: the chip says "Items overlap", widened, and is read out; again, it
 * counts up; the beach adds "Item can't go here". The tray explains each with its fix tip; Esc
 * closes it before it puts the card down; F8 opens it at the newest; Dismiss and Dismiss all.
 */
export const ChairOnAChair: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await showPlan(canvasElement);
    await expect(canvas.queryByRole("button", { name: /details$/ })).toBeNull();

    const mouse = await chairOnChair(canvasElement);
    const chip = await chipOf(canvasElement);
    await waitFor(() =>
      expect(chip).toHaveAccessibleName("New: Items overlap. 1 message. Show details"),
    );
    await expect(chip).toHaveAttribute("data-showing");
    await expect(chip).toHaveTextContent("Items overlap1");
    await expect(statusText(canvasElement)).toBe("New: Items overlap. 1 message.");
    // At the top right of the map, left of the viewport menu.
    const menu = canvas.getByRole("toolbar", { name: "Viewport menu" });
    await expect(chip.getBoundingClientRect().right).toBeLessThan(
      menu.getBoundingClientRect().left,
    );

    // Again on the chair: the same message counts up.
    await mouse.click(ON_THE_CHAIR);
    await waitFor(() =>
      expect(statusText(canvasElement)).toBe("New: Items overlap, 2 times. 1 message."),
    );
    // On the beach: its own message, the newest.
    await mouse.hover(ON_THE_BEACH);
    await waitFor(() => expect(mouse.ghost()).toBe("bad"), SLOW);
    await mouse.click(ON_THE_BEACH);
    await waitFor(() =>
      expect(chip).toHaveAccessibleName("New: Item can't go here. 2 messages. Show details"),
    );

    // A click on the chip drops the tray down.
    await userEvent.click(chip);
    const tray = await trayOf(canvasElement);
    await expect(within(tray).getByRole("button", { name: "Dismiss all" })).toBeVisible();
    await expect(within(tray).getByRole("button", { name: "Close" })).toBeVisible();
    const [beach, overlap] = within(tray).getAllByRole("listitem");
    await expect(beach).toHaveAccessibleName("Item can't go here");
    await expect(overlap).toHaveAccessibleName("Items overlap, 2 times");
    await expect(overlap).toHaveTextContent("Items overlap×2");
    await userEvent.click(within(overlap).getByRole("button", { name: "Details" }));
    await expect(overlap).toHaveTextContent(
      "Two items can't share the same space. Move one of them.",
    );
    await expect(within(beach).getByRole("button", { name: "Dismiss" })).toBeVisible();

    // Esc closes the tray first; the card stays in hand until the next Esc.
    const card = within(canvas.getByRole("region", { name: "Toolbox" })).getByRole("button", {
      name: /^Wooden Chair,/,
    });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: "Problems" })).toBeNull());
    await expect(card).toHaveAttribute("aria-pressed", "true");

    // F8 opens it at the newest message.
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("{F8}");
    const again = await trayOf(canvasElement);
    await waitFor(() => expect(within(again).getAllByRole("listitem")[0]).toHaveFocus());

    // Dismiss takes the beach's message away; Dismiss all the rest, and the chip goes.
    await userEvent.click(
      within(within(again).getAllByRole("listitem")[0]).getByRole("button", { name: "Dismiss" }),
    );
    await waitFor(() => expect(within(again).getAllByRole("listitem")).toHaveLength(1));
    await expect(chip).toHaveTextContent("1");
    await userEvent.click(within(again).getByRole("button", { name: "Dismiss all" }));
    await waitFor(() => expect(canvas.queryByRole("button", { name: /details$/ })).toBeNull());
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** For pictures, the map zoomed in so the chair shows. */
const PICTURE_ZOOM = 5;

/** For pictures: a chair placed on a chair, the chip widened with "Items overlap". */
export const WideChip: Story = {
  tags: ["!test"],
  play: async ({ canvasElement }) => {
    await chairOnChair(canvasElement, 1, PICTURE_ZOOM);
    await chipOf(canvasElement);
  },
};

/** For pictures: three times on the chair and once on the town centre, the tray open, Details open. */
export const OpenTray: Story = {
  tags: ["!test"],
  play: async ({ canvasElement }) => {
    const mouse = await chairOnChair(canvasElement, 3, PICTURE_ZOOM);
    await mouse.hover(ON_THE_LANDMARK);
    await waitFor(() => expect(mouse.ghost()).toBe("bad"), SLOW);
    await mouse.click(ON_THE_LANDMARK);
    await waitFor(() => expect(statusText(canvasElement)).not.toMatch(/^New: Items overlap/));
    await mouse.hover(ON_THE_CHAIR);
    await userEvent.click(await chipOf(canvasElement));
    const tray = await trayOf(canvasElement);
    await userEvent.click(within(tray).getAllByRole("button", { name: "Details" })[1]);
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
  },
};

const ON_A_PHONE = {
  args: { layout: "auto" as const },
  parameters: { frame: false, viewport: { options: PHONE } },
  globals: { viewport: { value: "phone", isRotated: false } },
};

/** For pictures, on a phone: the chip widened with "Items overlap". */
export const WideChipOnAPhone: Story = { ...ON_A_PHONE, tags: ["!test"], play: WideChip.play };

/** For pictures, on a phone: the tray open. */
export const OpenTrayOnAPhone: Story = { ...ON_A_PHONE, tags: ["!test"], play: OpenTray.play };
