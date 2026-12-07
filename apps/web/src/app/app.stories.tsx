// The app with a fake API and a history in memory: the home page (the server answering, partly
// down, or out of reach), a game's planner opened from the home page in the game's own look, the
// game picker (neither lists the test game), and the pages for an unknown address, an unknown map
// and a game that isn't ready. The test game's own maps open in "Test game/Planner".

import { err, gladeError, ok } from "@glade/errors";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import type { ApiClient } from "../platform/api-client";
import { App } from "./app";
import { memoryHistory } from "./routes";

/** An API whose health check gives one fixed answer. */
function fakeApi(answer: Awaited<ReturnType<ApiClient["getJson"]>>): ApiClient {
  return { getJson: async () => answer as never };
}

/** One interface pixel where `el` is (the theme root's --u), in CSS pixels. */
const unit = (el: Element) => parseFloat(getComputedStyle(el).getPropertyValue("--u")) || 1;

const meta = {
  title: "Glade/Web app/App",
  component: App,
  args: {
    api: fakeApi(ok({ status: "ok", version: "0.1.0", checks: {} })),
    history: memoryHistory("/"),
    onError: fn(),
    // The test browser is narrower than a desktop: force the desktop layout, as Settings can.
    layout: "desktop",
  },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof App>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Home: Story = {
  args: { history: memoryHistory("/") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { name: "Glade" })).toBeVisible();
    await expect(await canvas.findByText("Server ok · version 0.1.0")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Petit Planet" })).toHaveAttribute(
      "href",
      "/petit-planet/planner",
    );
    await expect(canvas.getByText("Palworld")).toBeVisible();
    await expect(canvas.queryByRole("link", { name: /Palworld/ })).toBeNull();
    // The test game opens by its address only.
    await expect(canvas.queryByText(/Test game/)).toBeNull();
  },
};

export const ServerPartlyDown: Story = {
  args: {
    api: fakeApi(ok({ status: "down", version: "0.1.0", checks: { disk: "down" } })),
    history: memoryHistory("/"),
  },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText("The server is up, but not everything works."),
    ).toBeVisible();
  },
};

export const Offline: Story = {
  args: { api: fakeApi(err(gladeError("GLD-NET-001"))), history: memoryHistory("/") },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText("Can't reach Glade's server. Changes waiting."),
    ).toBeVisible();
  },
};

/** From the home page into a game's planner, which wears the game's look. */
export const OpenAPlanner: Story = {
  args: { history: memoryHistory("/") },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("link", { name: "Petit Planet" }));
    const pill = await canvas.findByRole("button", { name: "Game: Petit Planet. Switch game" });
    await expect(pill).toBeVisible();
    await expect(args.history.path()).toBe("/petit-planet/planner");
    await expect(
      canvas.getByRole("img", { name: "Petit Planet map, new and empty" }),
    ).toBeVisible();
    // The theme root nearest the page (Storybook's own toolbar theme sits further out).
    const root = pill.closest<HTMLElement>("[data-theme]");
    await expect(root?.dataset.theme).toBe("petit-planet");
  },
};

/** The game picker lists every game; the ones that aren't ready say "Soon". */
export const PickerListsGames: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole("button", { name: /Switch game/ }));
    const current = await body.findByRole("menuitemradio", { name: "Petit Planet" });
    await expect(current).toHaveAttribute("aria-checked", "true");
    // The menu opens inside the game's theme root, so it wears the game's look.
    const menuRoot = current.closest<HTMLElement>("[data-theme]");
    await expect(menuRoot?.dataset.theme).toBe("petit-planet");
    const later = body.getByRole("menuitemradio", { name: /^Palworld/ });
    await expect(later).toHaveAttribute("aria-disabled", "true");
    await expect(body.queryByRole("menuitemradio", { name: /Test game/ })).toBeNull();
    await userEvent.keyboard("{Escape}");
  },
};

/** The island's environment: the look's hours with the game's names, starting at midday. */
export const Environment: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { level: 2, name: "Environment" })).toBeVisible();
    const slider = canvas.getByRole("slider", { name: "Time of day" });
    await expect(slider).toHaveAttribute("aria-valuetext", "Day, 12:00 PM");
    slider.focus();
    await userEvent.keyboard("{PageUp}");
    await expect(slider).toHaveAttribute("aria-valuetext", "Dusk, 4:30 PM");
    await expect(canvas.getByRole("checkbox", { name: "Snow" })).toBeVisible();
  },
};

/** The island's modes and the keys: 2 picks Paths, P opens Preview, Esc comes back. */
export const ModesAndPreview: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Items mode" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.keyboard("2");
    await expect(canvas.getByRole("button", { name: "Paths mode" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.keyboard("p");
    await expect(canvas.queryByRole("complementary", { name: "Planner controls" })).toBeNull();
    await expect(canvas.getByRole("button", { name: "Exit preview" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.getByRole("complementary", { name: "Planner controls" })).toBeVisible();
  },
};

/**
 * The Hand and Space, in the Plan: H picks the Hand and the map's cursor is an open hand; Esc puts
 * it down. Holding Space gives the Hand from any tool (shown with the "held" dot) and letting go
 * gives the tool back. Shift swaps nothing. In a field, Space and the keys type.
 */
export const HandAndSpace: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The plan: the test browser draws 3D in software, which holds the page up.
    const body = within(canvasElement.ownerDocument.body);
    const view = await canvas.findByRole(
      "button",
      { name: /^View: .*\. Change view$/ },
      { timeout: 30_000 },
    );
    await userEvent.click(view);
    const views = await body.findByRole("menu", { name: /Change view$/ });
    await userEvent.click(within(views).getByRole("menuitemradio", { name: "Plan" }));
    const shown = await canvas.findByRole("button", { name: "View: Plan. Change view" });
    // The menu gives the focus back to the View control. A real click leaves the keyboard on the
    // map, but these made-up ones leave the control showing its focus ring, as if reached by
    // keyboard, and such a control keeps Space. Put it back.
    await waitFor(() => expect(shown).toHaveFocus());
    shown.blur();

    const map = canvas.getByRole("img", { name: "Petit Planet map, new and empty" });
    const hand = canvas.getByRole("button", { name: "Hand: drag to slide the map" });
    const pointer = canvas.getByRole("button", { name: /^Pointer/ });
    await expect(pointer).toHaveAttribute("aria-pressed", "true");
    await expect(getComputedStyle(map).cursor).not.toBe("grab");
    // One keyboard for the whole story, so a key held in one step is let go in a later one.
    const user = userEvent.setup();
    await user.keyboard("h");
    await expect(hand).toHaveAttribute("aria-pressed", "true");
    await expect(hand).not.toHaveAttribute("data-held");
    await expect(getComputedStyle(map).cursor).toBe("grab");
    await user.keyboard("{Escape}");
    await expect(pointer).toHaveAttribute("aria-pressed", "true");

    // Space held: the Hand, with the held dot; let go: the Pointer again.
    await user.keyboard("[Space>]");
    await expect(hand).toHaveAttribute("aria-pressed", "true");
    await expect(hand).toHaveAttribute("data-held");
    await expect(getComputedStyle(map).cursor).toBe("grab");
    await user.keyboard("[/Space]");
    await expect(pointer).toHaveAttribute("aria-pressed", "true");
    await expect(hand).not.toHaveAttribute("data-held");
    await expect(getComputedStyle(map).cursor).not.toBe("grab");
    // The View control did not take that Space: its menu stays shut, and it is still the Plan.
    await expect(body.queryByRole("menu", { name: /Change view$/ })).toBeNull();
    await expect(shown).toHaveAccessibleName("View: Plan. Change view");

    // From a select tool the same: letting go gives the Lasso back.
    await user.keyboard("l[Space>]");
    await expect(hand).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("[/Space]");
    await expect(canvas.getByRole("radio", { name: "Lasso" })).toBeChecked();
    // Esc puts it down: the Pointer is in hand, and the next Esc changes nothing.
    await user.keyboard("{Escape}");
    await expect(pointer).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Escape}");
    await expect(pointer).toHaveAttribute("aria-pressed", "true");

    // Shift no longer swaps tools.
    await user.keyboard("{Shift>}");
    await expect(pointer).toHaveAttribute("aria-pressed", "true");
    await expect(hand).toHaveAttribute("aria-pressed", "false");
    await expect(getComputedStyle(map).cursor).not.toBe("grab");
    await user.keyboard("{/Shift}");

    // In a field, Space, H and N type.
    const field = canvasElement.ownerDocument.createElement("input");
    field.setAttribute("aria-label", "A field to type in");
    canvasElement.append(field);
    field.focus();
    await user.keyboard("[Space>]");
    await expect(pointer).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("[/Space]hn");
    await expect(field.value).toBe(" hn");
    await expect(pointer).toHaveAttribute("aria-pressed", "true");
    field.remove();
  },
};

/**
 * The island's toolbox under the map: its top row holds the mode buttons, then the Pointer and the
 * Hand; it follows the mode keys, and a mode change leaves the Pointer in hand.
 */
export const ToolboxFollowsModes: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByRole("region", { name: "Toolbox" });
    const map = canvas.getByRole("region", { name: "Map viewport" });
    // Under the map, as wide as it.
    await expect(card.getBoundingClientRect().top).toBeGreaterThan(
      map.getBoundingClientRect().bottom,
    );
    await expect(card.getBoundingClientRect().width).toBeCloseTo(
      map.getBoundingClientRect().width,
      0,
    );
    const row = within(card).getByRole("toolbar", { name: "Modes and tools" });
    await expect(
      within(row)
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual([
      "Items mode",
      "Paths mode",
      "Cliffs mode",
      "Water mode",
      "Pointer: click to select, drag to move",
      "Hand: drag to slide the map",
    ]);
    // Nothing of the row is left over the map.
    await expect(within(map).queryByRole("button", { name: /mode$/ })).toBeNull();
    const pressed = (name: string | RegExp) =>
      within(row).getByRole("button", { name }).getAttribute("aria-pressed");
    await expect(pressed("Items mode")).toBe("true");
    await userEvent.keyboard("4");
    await expect(pressed("Water mode")).toBe("true");
    await expect(pressed("Items mode")).toBe("false");
    await expect(pressed(/^Pointer/)).toBe("true");
  },
};

/** Its top edge resizes it by keys, the map giving up the room; Preview keeps its height. */
export const ToolboxResizeAndPreview: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByRole("region", { name: "Toolbox" });
    const map = canvas.getByRole("region", { name: "Map viewport" });
    const handle = within(card).getByRole("separator", { name: "Toolbox height" });
    await expect(handle).toHaveAttribute("aria-valuetext", "200 pixels");
    const mapBefore = map.getBoundingClientRect().height;
    handle.focus();
    await userEvent.keyboard("{PageUp}{PageUp}");
    await expect(handle).toHaveAttribute("aria-valuetext", "300 pixels");
    await expect(card.getBoundingClientRect().height).toBeCloseTo(300 * unit(card), 0);
    await expect(mapBefore - map.getBoundingClientRect().height).toBeCloseTo(100 * unit(card), 0);

    await userEvent.keyboard("p");
    await expect(canvas.queryByRole("region", { name: "Toolbox" })).toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.getByRole("region", { name: "Toolbox" })).toBeVisible();
    await expect(card.getBoundingClientRect().height).toBeCloseTo(300 * unit(card), 0);
  },
};

/** On a tablet the toolbox sits under the map too. */
export const TabletToolbox: Story = {
  args: { history: memoryHistory("/petit-planet/planner"), layout: "tablet" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("region", { name: "Toolbox" })).toBeVisible();
    await expect(canvas.getByRole("separator", { name: "Toolbox height" })).toBeVisible();
  },
};

/** The side panel's Minimize shrinks it to the rail; the rail's Expand opens it again. */
export const MinimizeAndExpand: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { level: 2, name: "Layers" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Minimize panel" }));
    await expect(
      await canvas.findByRole("navigation", { name: "Planner controls, minimized" }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Expand panel" }));
    await expect(
      await canvas.findByRole("complementary", { name: "Planner controls" }),
    ).toBeVisible();
  },
};

/** On a tablet the side panel is the rail, 76 interface pixels wide. */
export const TabletRail: Story = {
  args: { history: memoryHistory("/petit-planet/planner"), layout: "tablet" },
  play: async ({ canvasElement }) => {
    const rail = await within(canvasElement).findByRole("navigation", {
      name: "Planner controls, minimized",
    });
    await expect(rail.getBoundingClientRect().width).toBeCloseTo(76 * unit(rail), 1);
  },
};

export const NotFound: Story = {
  args: { history: memoryHistory("/no/such/page") },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await userEvent.click(canvas.getByRole("link", { name: "Go to the home page" }));
    await expect(await canvas.findByRole("heading", { name: "Glade" })).toBeVisible();
    await expect(args.history.path()).toBe("/");
  },
};

/** A map the game doesn't have: /_fixture/planner?map=nope. */
export const UnknownMap: Story = {
  args: { history: memoryHistory("/_fixture/planner?map=nope") },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("heading", { name: "Page not found" }),
    ).toBeVisible();
  },
};

export const GameNotReady: Story = {
  args: { history: memoryHistory("/palworld/planner") },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("heading", { name: "Palworld isn't ready yet" }),
    ).toBeVisible();
  },
};
