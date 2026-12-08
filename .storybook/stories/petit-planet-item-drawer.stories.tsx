// Petit Planet's item drawer in the whole planner, as the app opens it at /petit-planet/planner,
// with the sample island catalog in place of the game's (which arrives with its catalog package):
// on a desktop and on a phone. The catalog also has the sample home's wall and ceiling items,
// wallpaper and flooring, which the island doesn't take: they get no card. The map is shown in the
// Plan first: the test browser draws 3D in software, which holds the page up.

import { bind } from "@glade/core";
import { petitPlanet } from "@glade/petit-planet-profile";
import { homeCatalog, islandCatalog, islandItems } from "@glade/petit-planet-profile/samples";
import { islandCategories, islandDrawerItems } from "@glade/petit-planet-ui";
import { App } from "@glade/web/src/app/app";
import { games } from "@glade/web/src/app/games";
import { memoryHistory } from "@glade/web/src/app/routes";
import type { ApiClient } from "@glade/web/src/platform/api-client";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

/** The planner never asks the server anything yet (only the home page does). */
const api: ApiClient = { getJson: () => new Promise(() => {}) };

/** The sample home's items the island doesn't take: on a wall, on a ceiling, wallpaper, flooring. */
const homeOnly = homeCatalog.entries
  .filter(
    (e) =>
      ["home-picture", "home-window", "home-ceiling-lamp"].includes(e.type) || e.kind !== "item",
  )
  .map((entry) => ({
    entry,
    meta: { name: `Home ${entry.type.slice(5)}`, category: "other", tags: [] },
  }));

/** The island, bound to the sample catalog: the island's items and the home's. */
const island = bind(petitPlanet.maps.planet, {
  entries: [...islandCatalog.entries, ...homeCatalog.entries],
});

/** The app's games, with Petit Planet's drawer showing the sample catalog. */
const withSamples = games.map((g) =>
  g.id === petitPlanet.id && g.planner
    ? {
        ...g,
        planner: {
          ...g.planner,
          drawer: {
            categories: islandCategories,
            items: islandDrawerItems(island, [...islandItems, ...homeOnly]),
          },
        },
      }
    : g,
);

const PHONE_VIEWPORTS = {
  phone: { name: "Phone, 390 × 844", styles: { width: "390px", height: "844px" }, type: "mobile" },
} as const;

function DrawerPlanner(props: { phone: boolean; onError: () => void }) {
  const history = useMemo(() => memoryHistory("/petit-planet/planner"), []);
  return (
    <App
      api={api}
      history={history}
      games={withSamples}
      onError={props.onError}
      // The test browser is narrower than a desktop: force the desktop layout, as Settings can.
      layout={props.phone ? "auto" : "desktop"}
    />
  );
}

const meta = {
  title: "Petit Planet/Item drawer",
  component: DrawerPlanner,
  args: { phone: false, onError: fn() },
  parameters: { layout: "fullscreen", viewport: { options: PHONE_VIEWPORTS } },
} satisfies Meta<typeof DrawerPlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first picture takes a while in the test browser. */
const SLOW = { timeout: 30_000 };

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

const toolboxOf = (canvasElement: HTMLElement) =>
  within(within(canvasElement).getByRole("region", { name: "Toolbox" }));

/** Every card's name, New Item first. */
const cardNames = (canvasElement: HTMLElement) =>
  [...toolboxOf(canvasElement).getByRole("toolbar").querySelectorAll("[data-card]")].map(
    (c) => c.querySelector(".glade-card-name")?.textContent,
  );

const COUNT = `${islandItems.length} items`;

/** On a desktop: the island's items, the game's tabs, Sort, the count and the pictures. */
export const Desktop: Story = {
  play: async ({ canvasElement }) => {
    await showPlan(canvasElement);
    const toolbox = toolboxOf(canvasElement);
    await expect(toolbox.getByRole("tablist", { name: "Catalog categories" })).toBeVisible();
    await expect(toolbox.getAllByRole("tab").map((t) => t.textContent)).toEqual([
      "All",
      ...islandCategories.map((c) => c.label),
    ]);
    await expect(toolbox.getByRole("status")).toHaveTextContent(COUNT);
    // A card for each island item; none for the home's.
    const names = cardNames(canvasElement);
    await expect(names).toHaveLength(islandItems.length + 1);
    await expect(names.some((n) => n?.startsWith("Home "))).toBe(false);
    // The pictures in view are drawn.
    const picture = () => canvasElement.querySelector(".glade-card canvas");
    await waitFor(() => expect(picture()).toHaveAttribute("data-drawn"));
    // `/` searches, typo and all.
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("/");
    await expect(toolbox.getByRole("searchbox", { name: "Search the catalog" })).toHaveFocus();
    await userEvent.keyboard("wooden chiar");
    await expect(cardNames(canvasElement)).toContain("Wooden Chair");
    await expect(toolbox.getByRole("status")).toHaveTextContent(/^\d+ items? match(es)?$/);
    await userEvent.keyboard("{Escape}{Escape}");
    await userEvent.click(toolbox.getByRole("tab", { name: "Plants" }));
    const plants = islandItems.filter((i) => i.meta.category === "plants").length;
    await expect(toolbox.getByRole("status")).toHaveTextContent(`${plants} items`);
    await userEvent.click(toolbox.getByRole("tab", { name: "All" }));
  },
};

/** On a phone: the sheet's top line has the count; the row has search, the tabs and Sort. */
export const Phone: Story = {
  args: { phone: true },
  parameters: { frame: false },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvasElement }) => {
    await showPlan(canvasElement);
    const toolbox = toolboxOf(canvasElement);
    const line = toolbox.getByRole("button", { name: `Items ${COUNT}` });
    await expect(line).toHaveAttribute("aria-expanded", "true");
    await expect(toolbox.queryByRole("status")).toBeNull();
    await expect(toolbox.getByRole("tab", { name: "All" })).toBeVisible();
    await waitFor(() =>
      expect(canvasElement.querySelector(".glade-card canvas")).toHaveAttribute("data-drawn"),
    );
    // The page fits the screen with the sheet open.
    const doc = canvasElement.ownerDocument;
    await expect(doc.documentElement.scrollHeight).toBeLessThanOrEqual(
      doc.defaultView?.innerHeight ?? 0,
    );
  },
};
