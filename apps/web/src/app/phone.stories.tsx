// The app on a phone: Petit Planet's planner at /petit-planet/planner, with the layout left to the
// screen's size (Auto), on a phone upright (390 × 844) and held sideways (844 × 390). Under 900 px
// wide or 500 px tall the planner takes the phone's layout: the top bar in place of the side
// panel, the toolbox a sheet over the map. The page fits the screen and never scrolls, with the
// sheet open or closed, and axe finds nothing (as in every story). The map is shown in the Plan
// first: the test browser draws 3D in software, which holds the page up.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import type { ApiClient } from "../platform/api-client";
import { App } from "./app";
import { memoryHistory } from "./routes";

/** The planner never asks the server anything yet (only the home page does). */
const api: ApiClient = { getJson: () => new Promise(() => {}) };

const PHONE_VIEWPORTS = {
  phone: { name: "Phone, 390 × 844", styles: { width: "390px", height: "844px" }, type: "mobile" },
  sideways: {
    name: "Phone sideways, 844 × 390",
    styles: { width: "844px", height: "390px" },
    type: "mobile",
  },
} as const;

const meta = {
  title: "Glade/Web app/On a phone",
  component: App,
  args: { api, history: memoryHistory("/petit-planet/planner"), onError: fn() },
  parameters: { frame: false, layout: "fullscreen", viewport: { options: PHONE_VIEWPORTS } },
  globals: { viewport: { value: "phone", isRotated: false } },
} satisfies Meta<typeof App>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first picture takes a while in the test browser. */
const SLOW = { timeout: 30_000 };

const box = (el: Element) => el.getBoundingClientRect();

/** Picks the Plan from the View control, as a person would. */
async function showPlan(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const view = await canvas.findByRole("button", { name: /^View: .*\. Change view$/ }, SLOW);
  if (view.getAttribute("aria-label") === "View: Plan. Change view") return;
  await userEvent.click(view);
  const menu = await within(canvasElement.ownerDocument.body).findByRole("menu", {
    name: /Change view$/,
  });
  await userEvent.click(within(menu).getByRole("menuitemradio", { name: "Plan" }));
  await canvas.findByRole("button", { name: "View: Plan. Change view" });
}

/** The page is exactly the screen: nothing to scroll, either way. */
async function pageDoesNotScroll(canvasElement: HTMLElement) {
  const doc = canvasElement.ownerDocument;
  const win = doc.defaultView as Window;
  await expect(doc.documentElement.scrollHeight).toBeLessThanOrEqual(win.innerHeight);
  await expect(doc.documentElement.scrollWidth).toBeLessThanOrEqual(win.innerWidth);
  win.scrollTo(40, 40);
  await expect([win.scrollX, win.scrollY]).toEqual([0, 0]);
}

/**
 * The phone's planner: the top bar (no side panel or rail), the map under it, the toolbox sheet
 * over the bottom of the map reading "Items" and the tool in hand, the mode buttons above it.
 * The page does not scroll with the sheet open, nor closed.
 */
async function phonePlanner(canvasElement: HTMLElement, size: [number, number]) {
  const canvas = within(canvasElement);
  const win = canvasElement.ownerDocument.defaultView as Window;
  await expect([win.innerWidth, win.innerHeight]).toEqual(size);
  await showPlan(canvasElement);
  await expect(await canvas.findByText(/^\d+ FPS$/, {}, SLOW)).toBeVisible();

  const bar = canvas.getByRole("navigation", { name: "Planner controls" });
  await expect(box(bar).top).toBe(0);
  await expect(canvas.queryByRole("complementary")).toBeNull();
  await expect(canvas.queryByRole("navigation", { name: /minimized/ })).toBeNull();
  await expect(
    within(bar).getByRole("button", { name: "Game: Petit Planet. Switch game" }),
  ).toBeVisible();
  await expect(within(bar).getByRole("button", { name: "Pointer: tap to swap" })).toBeVisible();

  const map = canvas.getByRole("region", { name: "Map viewport" });
  await expect(box(map).top).toBeCloseTo(box(bar).bottom, 0);
  await expect(box(map).bottom).toBeCloseTo(win.innerHeight, 0);
  const sheet = canvas.getByRole("region", { name: "Toolbox" });
  const line = within(sheet).getByRole("button", { name: "Items 20 items" });
  await expect(line).toHaveAttribute("aria-expanded", "true");
  const modes = canvas.getByRole("toolbar", { name: "Viewport mode" });
  await expect(box(modes).bottom).toBeLessThanOrEqual(box(sheet).top);
  await pageDoesNotScroll(canvasElement);

  // Closed: only its top line; the map has the rest of the screen.
  await userEvent.click(line);
  await expect(line).toHaveAttribute("aria-expanded", "false");
  await waitFor(() => expect(box(modes).bottom).toBeGreaterThan(win.innerHeight - 160));
  await expect(box(modes).bottom).toBeLessThanOrEqual(box(sheet).top);
  await pageDoesNotScroll(canvasElement);
}

/** Upright, 390 × 844: under 900 px wide. */
export const Upright: Story = {
  play: async ({ canvasElement }) => {
    await phonePlanner(canvasElement, [390, 844]);
  },
};

/** Sideways, 844 × 390: under 500 px tall. */
export const Sideways: Story = {
  globals: { viewport: { value: "sideways", isRotated: false } },
  play: async ({ canvasElement }) => {
    await phonePlanner(canvasElement, [844, 390]);
  },
};

/** The Menu opens under its button in the top bar, over the map. */
export const MenuUnderTheBar: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await showPlan(canvasElement);
    const bar = canvas.getByRole("navigation", { name: "Planner controls" });
    await userEvent.click(within(bar).getByRole("button", { name: "Menu, not logged in" }));
    const menu = await within(canvasElement.ownerDocument.body).findByRole("dialog", {
      name: "Menu",
    });
    await expect(box(menu).top).toBeGreaterThanOrEqual(box(bar).bottom - 8);
    await expect(within(menu).getByRole("button", { name: "Home" })).toBeVisible();
  },
};
