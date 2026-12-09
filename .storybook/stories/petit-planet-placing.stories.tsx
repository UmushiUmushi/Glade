// Placing on Petit Planet's island, in the whole planner as the app opens it at /petit-planet/planner,
// with the sample island catalog in place of the game's base catalog (its own story: Base catalog). A
// click on a card takes it in hand; a see-through copy follows the pointer, snapped to half tiles;
// a click on free ground places one and the card stays in hand; on a chair or on the beach the copy
// is red and a click places nothing. A second click on the card, Esc or a right click puts it
// down. Settings → Debugging shows each placing's lines under one action id. The checks run in the
// Plan (the test browser draws 3D in software, which holds the page up); "In Iso" is for pictures.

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
import { useMemo } from "react";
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
          drawer: {
            categories: islandCategories,
            items: islandDrawerItems(island, islandItems),
          },
        },
      }
    : g,
);

function PlacingPlanner(props: { onError: () => void }) {
  const history = useMemo(() => memoryHistory("/petit-planet/planner"), []);
  return (
    <App
      api={api}
      history={history}
      games={withSamples}
      onError={props.onError}
      // The test browser is narrower than a desktop: force the desktop layout, as Settings can.
      layout="desktop"
    />
  );
}

const meta = {
  title: "Petit Planet/Placing",
  component: PlacingPlanner,
  args: { onError: fn() },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof PlacingPlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first picture takes a while in the test browser. */
const SLOW = { timeout: 30_000 };

const bodyOf = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body);

/** Picks a view from the View control, as a person would. */
async function showView(canvasElement: HTMLElement, name: "Plan" | "Iso") {
  const canvas = within(canvasElement);
  const view = await canvas.findByRole("button", { name: /^View: .*\. Change view$/ }, SLOW);
  if (view.getAttribute("aria-label") === `View: ${name}. Change view`) return;
  await userEvent.click(view);
  const menu = await bodyOf(canvasElement).findByRole("menu", { name: /Change view$/ });
  await userEvent.click(within(menu).getByRole("menuitemradio", { name }));
  await canvas.findByRole("button", { name: `View: ${name}. Change view` });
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
  const press = async (tile: { x: number; y: number }, button: number) => {
    await fireEvent.pointerDown(box, { ...at(tile), button, buttons: button === 2 ? 2 : 1 });
    await fireEvent.pointerUp(box, { ...at(tile), button, buttons: 0 });
  };
  return {
    box,
    /** The copy's state: "ok", "bad", or null when none shows. */
    ghost: () => box.getAttribute("data-ghost"),
    hover: (tile: { x: number; y: number }) => fireEvent.pointerMove(box, at(tile)),
    click: (tile: { x: number; y: number }) => press(tile, 0),
    rightClick: (tile: { x: number; y: number }) => press(tile, 2),
  };
}

/** Three chairs in a row on the grass, a tile apart, each in the middle of its tile. */
const CHAIRS = [
  { x: 40.5, y: 40.5 },
  { x: 42.5, y: 40.5 },
  { x: 44.5, y: 40.5 },
];
/** On the first chair, a little off its middle: the same half-tile spot. */
const ON_A_CHAIR = { x: 40.6, y: 40.4 };
/** On the beach, the ring round the land: off the land. */
const ON_THE_BEACH = { x: 8, y: 72 };

/** For pictures: three chairs by the town center, in the middle of the view in the Plan and Iso. */
const CHAIRS_IN_VIEW = [
  { x: 70.5, y: 66.5 },
  { x: 72.5, y: 66.5 },
  { x: 74.5, y: 66.5 },
];

/** Takes the chair's card and places three chairs, each where the copy was ok. */
async function placeThreeChairs(canvasElement: HTMLElement, spots = CHAIRS) {
  const mouse = await mouseOn(canvasElement);
  await userEvent.click(chairCard(canvasElement));
  for (const spot of spots) {
    await mouse.hover(spot);
    await waitFor(() => expect(mouse.ghost()).toBe("ok"), SLOW);
    await mouse.click(spot);
    // Placed: the spot under the pointer is taken now, so the copy turns red there.
    await waitFor(() => expect(mouse.ghost()).toBe("bad"), SLOW);
  }
  return mouse;
}

/** A card's tile colour. */
const tileColour = (card: HTMLElement) =>
  getComputedStyle(card.querySelector(".glade-card-tile")!).backgroundColor;

/** The theme's "selected" colour, as the page paints it. */
function selectedColour(el: HTMLElement): string {
  const probe = el.ownerDocument.createElement("span");
  probe.style.background = "var(--selected)";
  el.appendChild(probe);
  const colour = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return colour;
}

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
 * In the Plan: the card in hand, the copy following the pointer snapped to half tiles, three
 * chairs, red on a chair and on the beach where a click places nothing, the three ways to put the
 * card down, and each placing's five steps under one action id in Settings → Debugging.
 */
export const InThePlan: Story = {
  play: async ({ canvasElement, args }) => {
    await showView(canvasElement, "Plan");
    const card = chairCard(canvasElement);
    await expect(card).toHaveAttribute("aria-pressed", "false");

    // A click on the card takes it in hand: it is highlighted, and the copy follows the pointer.
    const mouse = await placeThreeChairs(canvasElement);
    await expect(card).toHaveAttribute("aria-pressed", "true");
    await expect(tileColour(card)).toBe(selectedColour(card));
    await expect(mouse.box.style.cursor).toBe("none");

    // On a chair, and on the beach: red, and a click places nothing.
    for (const spot of [ON_A_CHAIR, ON_THE_BEACH]) {
      await mouse.hover(spot);
      await waitFor(() => expect(mouse.ghost()).toBe("bad"), SLOW);
      await mouse.click(spot);
    }
    // Back on free ground the copy is itself again, and the card is still in hand.
    await mouse.hover({ x: 50.5, y: 50.5 });
    await waitFor(() => expect(mouse.ghost()).toBe("ok"), SLOW);
    await expect(card).toHaveAttribute("aria-pressed", "true");

    // Esc puts it down; so does a second click on the card, and a right click on the map.
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("{Escape}");
    await expect(card).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => expect(mouse.ghost()).toBeNull());
    await userEvent.click(card);
    await expect(card).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(card);
    await expect(card).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(card);
    await mouse.hover({ x: 50.5, y: 50.5 });
    await waitFor(() => expect(mouse.ghost()).toBe("ok"), SLOW);
    await mouse.rightClick({ x: 50.5, y: 50.5 });
    await expect(card).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => expect(mouse.ghost()).toBeNull());

    // Settings → Debugging: each placing's lines under one action id, the five steps in order.
    const log = await openDebugging(canvasElement);
    const rows = actionRows(log);
    const actions = [...new Set(rows.map(([action]) => action))];
    await expect(actions).toHaveLength(5);
    const steps = (action: string) =>
      rows.filter(([a]) => a === action).map(([, text]) => text.split(":")[0]);
    for (const action of actions) {
      await expect(steps(action)).toEqual(["Capture", "Interpret", "Plan", "Check", "Present"]);
    }
    const checks = rows.filter(([, text]) => text.startsWith("Check:")).map(([, text]) => text);
    await expect(checks.filter((t) => t.startsWith("Check: done"))).toHaveLength(3);
    await expect(checks[3]).toMatch(/^Check: refused by rule .*I3/);
    await expect(checks[4]).toMatch(/^Check: refused by rule .*I1/);
    await expect(args.onError).not.toHaveBeenCalled();
  },
};

/** For pictures: three chairs placed in the Plan, the chair's card still in hand. */
export const ChairsInThePlan: Story = {
  tags: ["!test"],
  play: async ({ canvasElement }) => {
    await showView(canvasElement, "Plan");
    await placeThreeChairs(canvasElement, CHAIRS_IN_VIEW);
  },
};

/**
 * In Iso, for pictures: three chairs placed in the Plan, then the view turned to Iso with the
 * chair's card still in hand; move the pointer over the island to see the copy.
 */
export const InIso: Story = {
  tags: ["!test"],
  play: async ({ canvasElement }) => {
    await showView(canvasElement, "Plan");
    await placeThreeChairs(canvasElement, CHAIRS_IN_VIEW);
    await showView(canvasElement, "Iso");
  },
};
