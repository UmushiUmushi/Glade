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
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import { drawerPlace, pickView } from "./planner-steps";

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

/** Picks the Plan, as a person would. */
const showPlan = (canvasElement: HTMLElement) => pickView(canvasElement, "Plan");

const toolboxOf = (canvasElement: HTMLElement) => within(drawerPlace(canvasElement));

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

/** Whether `tab` lies wholly inside the row's box, so a person can see and click it. */
function inView(tab: Element, row: Element) {
  const t = tab.getBoundingClientRect();
  const r = row.getBoundingClientRect();
  return t.left >= r.left - 0.5 && t.right <= r.right + 0.5;
}

/**
 * The game's nine categories don't fit the Items panel: a mouse wheel over the tabs scrolls them
 * sideways to the last one, with a fade at the right while tabs lie past it and at the left once
 * scrolled. The wheel goes no further: the map under the panel doesn't zoom, the page doesn't scroll.
 */
export const DesktopTabsWheel: Story = {
  play: async ({ canvasElement, step }) => {
    await showPlan(canvasElement);
    const toolbox = toolboxOf(canvasElement);
    const row = toolbox.getByRole("tablist", { name: "Catalog categories" });
    const last = toolbox.getByRole("tab", { name: "Other" });
    const map = await within(canvasElement).findByRole("img", { name: /map/ });
    let onMap = 0;
    const count = () => onMap++;
    map.addEventListener("wheel", count);
    const doc = canvasElement.ownerDocument;
    const pageAt = doc.scrollingElement?.scrollTop ?? 0;

    await step("at the start the row fades at the right only", async () => {
      await waitFor(() => expect(row).toHaveAttribute("data-more-after"));
      await expect(row).not.toHaveAttribute("data-more-before");
      await expect(inView(last, row)).toBe(false);
    });

    await step("one notch of a mouse wheel scrolls the tabs; both edges fade", async () => {
      const notch = { deltaY: 3, deltaMode: 1 };
      const all = toolbox.getByRole("tab", { name: "All" });
      await expect(await fireEvent.wheel(all, notch)).toBe(false);
      await expect(row.scrollLeft).toBeGreaterThan(0);
      await expect(row).toHaveAttribute("data-more-before");
      await expect(row).toHaveAttribute("data-more-after");
      for (let i = 0; i < 40 && row.hasAttribute("data-more-after"); i++)
        await fireEvent.wheel(row, notch);
    });

    await step("the last category is reached: the right fade goes, the left stays", async () => {
      await expect(inView(last, row)).toBe(true);
      await expect(row).not.toHaveAttribute("data-more-after");
      await expect(row).toHaveAttribute("data-more-before");
      await userEvent.click(last);
      await expect(last).toHaveAttribute("aria-selected", "true");
    });

    await step("the map and the page never took the wheel", async () => {
      map.removeEventListener("wheel", count);
      await expect(onMap).toBe(0);
      await expect(doc.scrollingElement?.scrollTop ?? 0).toBe(pageAt);
    });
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
