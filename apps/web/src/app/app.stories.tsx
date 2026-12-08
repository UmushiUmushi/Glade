// The app with a fake API and a history in memory: the home page (the server answering, partly
// down, or out of reach), a game's planner opened from the home page in the game's own look, the
// game picker (neither lists the test game), the grid and area lines the Layers rows draw, and the
// pages for an unknown address, an unknown map and a game that isn't ready. The test game's own maps
// open in "Test game/Planner".

import { err, gladeError, ok } from "@glade/errors";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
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
      await canvas.findByRole("img", { name: "Petit Planet map, new and empty" }),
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
 * The Camera and Space, in the Plan: H picks the Camera and the map's cursor is an open hand; Esc
 * puts it down. Holding Space gives the Camera from any tool (shown with the "held" dot) and
 * letting go gives the tool back. Shift swaps nothing. In a field, Space and the keys type.
 */
export const CameraAndSpace: Story = {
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

    const map = await canvas.findByRole("img", { name: "Petit Planet map, new and empty" });
    const camera = canvas.getByRole("radio", { name: "Camera" });
    const pointer = canvas.getByRole("radio", { name: "Pointer" });
    await expect(pointer).toBeChecked();
    await expect(getComputedStyle(map).cursor).not.toBe("grab");
    // One keyboard for the whole story, so a key held in one step is let go in a later one.
    const user = userEvent.setup();
    await user.keyboard("h");
    await expect(camera).toBeChecked();
    await expect(camera).not.toHaveAttribute("data-held");
    await expect(getComputedStyle(map).cursor).toBe("grab");
    await user.keyboard("{Escape}");
    await expect(pointer).toBeChecked();

    // Space held: the Camera, with the held dot; let go: the Pointer again.
    await user.keyboard("[Space>]");
    await expect(camera).toBeChecked();
    await expect(camera).toHaveAttribute("data-held");
    await expect(getComputedStyle(map).cursor).toBe("grab");
    await user.keyboard("[/Space]");
    await expect(pointer).toBeChecked();
    await expect(camera).not.toHaveAttribute("data-held");
    await expect(getComputedStyle(map).cursor).not.toBe("grab");
    // The View control did not take that Space: its menu stays shut, and it is still the Plan.
    await expect(body.queryByRole("menu", { name: /Change view$/ })).toBeNull();
    await expect(shown).toHaveAccessibleName("View: Plan. Change view");

    // From a select tool the same: letting go gives the Lasso back.
    await user.keyboard("l[Space>]");
    await expect(camera).toBeChecked();
    await user.keyboard("[/Space]");
    await expect(canvas.getByRole("radio", { name: "Lasso" })).toBeChecked();
    // Esc puts it down: the Pointer is in hand, and the next Esc changes nothing.
    await user.keyboard("{Escape}");
    await expect(pointer).toBeChecked();
    await user.keyboard("{Escape}");
    await expect(pointer).toBeChecked();

    // Shift no longer swaps tools.
    await user.keyboard("{Shift>}");
    await expect(pointer).toBeChecked();
    await expect(camera).not.toBeChecked();
    await expect(getComputedStyle(map).cursor).not.toBe("grab");
    await user.keyboard("{/Shift}");

    // In a field, Space, H and N type.
    const field = canvasElement.ownerDocument.createElement("input");
    field.setAttribute("aria-label", "A field to type in");
    canvasElement.append(field);
    field.focus();
    await user.keyboard("[Space>]");
    await expect(pointer).toBeChecked();
    await user.keyboard("[/Space]hn");
    await expect(field.value).toBe(" hn");
    await expect(pointer).toBeChecked();
    field.remove();
  },
};

/**
 * Shows the plan (2D), with the keyboard back on the page: the test browser draws 3D in software,
 * which holds the page up for seconds at a time.
 */
async function showPlan(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const view = await canvas.findByRole(
    "button",
    { name: /^View: .*\. Change view$/ },
    { timeout: 30_000 },
  );
  await userEvent.click(view);
  const views = await within(canvasElement.ownerDocument.body).findByRole("menu", {
    name: /Change view$/,
  });
  await userEvent.click(within(views).getByRole("menuitemradio", { name: "Plan" }));
  const shown = await canvas.findByRole("button", { name: "View: Plan. Change view" });
  await waitFor(() => expect(shown).toHaveFocus());
  shown.blur();
}

/** What a person reads and hears on the page: its text, and each control's name and tooltip. */
function wordsOn(root: HTMLElement): string {
  const named = [...root.querySelectorAll("[aria-label], [title], [aria-valuetext]")].map((el) =>
    ["aria-label", "title", "aria-valuetext"].map((a) => el.getAttribute(a) ?? "").join(" "),
  );
  return [root.innerText, ...named].join("\n");
}

/**
 * Where the island's controls are: the toolbox under the map, as wide as it; the mode buttons over
 * the map, at its top left, left of Undo; the side panel's Tools (the Camera and the Pointer, and
 * the hint) above Select.
 */
async function controlPlaces(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const card = canvas.getByRole("region", { name: "Toolbox" });
  const map = canvas.getByRole("region", { name: "Map viewport" });
  const panel = within(canvas.getByRole("complementary", { name: "Planner controls" }));
  const box = (el: Element) => el.getBoundingClientRect();
  await expect(box(card).top).toBeGreaterThan(box(map).bottom);
  await expect(box(card).width).toBeCloseTo(box(map).width, 0);
  const modes = within(map).getByRole("toolbar", { name: "Viewport mode" });
  const names = (el: HTMLElement, role: string) =>
    within(el)
      .getAllByRole(role)
      .map((b) => b.getAttribute("aria-label"));
  await expect(names(modes, "button")).toEqual([
    "Items mode",
    "Paths mode",
    "Cliffs mode",
    "Water mode",
  ]);
  const undo = within(map).getByRole("button", { name: "Nothing to undo" });
  await expect(box(modes).left - box(map).left).toBeLessThan(60 * unit(map));
  await expect(box(modes).top - box(map).top).toBeLessThan(60 * unit(map));
  await expect(box(modes).right).toBeLessThan(box(undo).left);
  const headings = panel.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
  await expect(headings).toEqual(["Tools", "Select", "Environment", "Layers"]);
  await expect(panel.getByText("Hold Space for the Camera")).toBeVisible();
  const tools = panel.getByRole("radiogroup", { name: "Tools" });
  await expect(names(tools, "radio")).toEqual(["Camera", "Pointer"]);
  const select = panel.getByRole("radiogroup", { name: "Selection tool" });
  await expect(box(tools).bottom).toBeLessThan(box(select).top);
  return { card, modes };
}

/**
 * The chosen mode shows: its button pressed, a filled pill with its name below, the others icons
 * only; its name on the toolbox's top line, which holds no buttons yet, or in Items the item
 * drawer. Nothing says "Hand".
 */
async function modeShows(canvasElement: HTMLElement, name: string) {
  const card = within(canvasElement).getByRole("region", { name: "Toolbox" });
  const modes = within(canvasElement).getByRole("toolbar", { name: "Viewport mode" });
  for (const button of within(modes).getAllByRole("button")) {
    const on = button.getAttribute("aria-label") === `${name} mode`;
    await expect(button).toHaveAttribute("aria-pressed", String(on));
    const base = button.querySelector(".glade-mode-base") as HTMLElement;
    await expect(getComputedStyle(base).backgroundColor !== "rgba(0, 0, 0, 0)").toBe(on);
    if (on) await expect(within(button).getByText(name)).toBeVisible();
    else await expect(button).toHaveTextContent("");
  }
  const title = within(card).getByRole("heading", { level: 2 });
  await expect(title).toHaveTextContent(name);
  if (name === "Items") {
    // Items holds the item drawer, with no items until the game's catalog arrives; the mode's
    // name is there for screen readers.
    await expect(within(card).getByRole("tablist", { name: "Catalog categories" })).toBeVisible();
    await expect(within(card).getByRole("status")).toHaveTextContent("0 items");
  } else {
    const below = title.getBoundingClientRect().top - card.getBoundingClientRect().top;
    await expect(below).toBeLessThan(40 * unit(card));
    await expect(within(card).queryAllByRole("button")).toEqual([]);
    await expect(within(card).queryAllByRole("radio")).toEqual([]);
  }
  await expect(wordsOn(canvasElement)).not.toMatch(/\bhand\b/i);
}

/**
 * The island's controls where the design has them, in Items and in Cliffs (controlPlaces). The
 * keys 1 to 4 and a click pick a mode (modeShows); a mode change leaves the Pointer in hand.
 */
export const ControlsWhereTheDesignHasThem: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    await showPlan(canvasElement);
    const { modes } = await controlPlaces(canvasElement);
    await modeShows(canvasElement, "Items");
    for (const [key, name] of [
      ["3", "Cliffs"],
      ["2", "Paths"],
      ["4", "Water"],
      ["1", "Items"],
    ]) {
      await userEvent.keyboard(key);
      await modeShows(canvasElement, name);
    }
    await userEvent.click(within(modes).getByRole("button", { name: "Cliffs mode" }));
    await modeShows(canvasElement, "Cliffs");
    await controlPlaces(canvasElement);
    await expect(within(canvasElement).getByRole("radio", { name: "Pointer" })).toBeChecked();
  },
};

/**
 * Minimized, the rail has one Tools button: the Pointer, then a click swaps it for the Camera and
 * the next one back; H, V and Space follow. In Items and in Cliffs. Nothing says "Hand".
 */
export const RailTools: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await showPlan(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Minimize panel" }));
    const rail = within(
      await canvas.findByRole("navigation", { name: "Planner controls, minimized" }),
    );
    const tools = () => rail.getByRole("button", { name: /^(Camera|Pointer): click to swap/ });
    await expect(rail.getAllByRole("button", { name: /^(Camera|Pointer)\b/ })).toHaveLength(1);
    await expect(tools()).toHaveAccessibleName("Pointer: click to swap, or hold Space");
    await expect(tools()).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(tools());
    await expect(tools()).toHaveAccessibleName("Camera: click to swap, or hold Space");
    await expect(tools()).toHaveAttribute("aria-pressed", "true");
    await expect(wordsOn(canvasElement)).not.toMatch(/\bhand\b/i);
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("3");
    await expect(canvas.getByRole("button", { name: "Cliffs mode" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(tools()).toHaveAccessibleName("Camera: click to swap, or hold Space");
    await userEvent.click(tools());
    await expect(tools()).toHaveAccessibleName("Pointer: click to swap, or hold Space");
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("h");
    await expect(tools()).toHaveAccessibleName("Camera: click to swap, or hold Space");
    await userEvent.keyboard("v");
    await expect(tools()).toHaveAccessibleName("Pointer: click to swap, or hold Space");
    await expect(wordsOn(canvasElement)).not.toMatch(/\bhand\b/i);
  },
};

/**
 * The layer over the map, as drawn once the next frames are: its picture, and how many of its
 * pixels are drawn on (the grid and area lines, and the hover marks).
 */
async function linesLayer(canvasElement: HTMLElement) {
  for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done));
  const layer = canvasElement.querySelector<HTMLCanvasElement>('canvas[data-layer="hover"]');
  if (!layer) throw new Error("the map has a layer over the plan");
  const { data } = layer.getContext("2d")?.getImageData(0, 0, layer.width, layer.height) ?? {
    data: [],
  };
  let inked = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 0) inked++;
  return { picture: layer.toDataURL(), inked };
}

/**
 * The Grid and Area rows draw on the island's plan. With Grid shown, the mode's grid: tiles in
 * Items and Paths, blocks in Cliffs and Water, so a mode change swaps them. Its eye and its
 * "Always on" hide them. "Always on: Area" ticked shows every area; its eye hides them; unticked,
 * only the area under the pointer shows. On the rail, the same icons do the same.
 */
export const GridAndAreaLines: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await showPlan(canvasElement);
    // Near enough for the tiles' lines to show at full strength.
    const zoomIn = canvas.getByRole("button", { name: "Zoom in" });
    for (let i = 0; i < 4; i++) await userEvent.click(zoomIn);
    const tiles = await gridFollowsTheMode(canvasElement);
    const areas = await areasShowAndHide(canvasElement, tiles.picture);
    await areaUnderThePointer(canvasElement, tiles, areas);
    await railShowsAndHidesLines(canvasElement);
  },
};

/** The Grid row's lines: the mode's grid, swapped by a mode change; its eye and "Always on". */
async function gridFollowsTheMode(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const layers = within(canvas.getByRole("toolbar", { name: "Layers" }));
  const mode = async (key: string) => {
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard(key);
    return linesLayer(canvasElement);
  };
  const tiles = await mode("1");
  await expect(tiles.inked).toBeGreaterThan(0);
  await expect((await mode("2")).picture).toBe(tiles.picture);
  const blocks = await mode("3");
  await expect(blocks.inked).toBeGreaterThan(0);
  await expect(blocks.picture).not.toBe(tiles.picture);
  await expect((await mode("4")).picture).toBe(blocks.picture);
  await mode("1");
  await userEvent.click(layers.getByRole("button", { name: "Grid" }));
  await expect((await linesLayer(canvasElement)).inked).toBe(0);
  await userEvent.click(layers.getByRole("button", { name: "Grid" }));
  await expect((await linesLayer(canvasElement)).picture).toBe(tiles.picture);
  const always = canvas.getByRole("checkbox", { name: "Always on: Grid" });
  await userEvent.click(always);
  await expect(layers.getByRole("button", { name: "Grid (tick Always on to use)" })).toBeDisabled();
  await expect((await linesLayer(canvasElement)).inked).toBe(0);
  await userEvent.click(always);
  return tiles;
}

/** "Always on: Area" ticked shows every area, over the grid; the Area row's eye hides them. */
async function areasShowAndHide(canvasElement: HTMLElement, tiles: string) {
  const canvas = within(canvasElement);
  const layers = within(canvas.getByRole("toolbar", { name: "Layers" }));
  await userEvent.click(canvas.getByRole("checkbox", { name: "Always on: Area" }));
  const areas = await linesLayer(canvasElement);
  await userEvent.click(layers.getByRole("button", { name: "Area" }));
  await expect((await linesLayer(canvasElement)).picture).toBe(tiles);
  await userEvent.click(layers.getByRole("button", { name: "Area" }));
  await expect((await linesLayer(canvasElement)).picture).toBe(areas.picture);
  return areas;
}

/** Unticked, only the area under the pointer shows, and none once it leaves the map. */
async function areaUnderThePointer(
  canvasElement: HTMLElement,
  tiles: { picture: string; inked: number },
  areas: { inked: number },
) {
  const canvas = within(canvasElement);
  await expect(areas.inked).toBeGreaterThan(tiles.inked);
  await userEvent.click(canvas.getByRole("checkbox", { name: "Always on: Area" }));
  await expect((await linesLayer(canvasElement)).picture).toBe(tiles.picture);
  const map = canvas.getByRole("img", { name: /map/ });
  const box = map.getBoundingClientRect();
  await fireEvent.pointerMove(map, {
    clientX: box.left + box.width / 2,
    clientY: box.top + box.height / 2,
  });
  const one = await linesLayer(canvasElement);
  await expect(one.inked).toBeGreaterThan(tiles.inked);
  await expect(one.inked).toBeLessThan(areas.inked);
  await fireEvent.pointerOut(map, { relatedTarget: canvasElement.ownerDocument.body });
  await expect((await linesLayer(canvasElement)).picture).toBe(tiles.picture);
}

/** On the rail, the Grid and Area icons and their "Always on" do the same. */
async function railShowsAndHidesLines(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await userEvent.click(canvas.getByRole("button", { name: "Minimize panel" }));
  const rail = within(
    await canvas.findByRole("navigation", { name: "Planner controls, minimized" }),
  );
  // The map is wider now: its tiles' lines again, to compare with.
  const tiles = await linesLayer(canvasElement);
  await expect(tiles.inked).toBeGreaterThan(0);
  await userEvent.click(rail.getByRole("button", { name: "Grid" }));
  await expect((await linesLayer(canvasElement)).inked).toBe(0);
  await userEvent.click(rail.getByRole("button", { name: "Grid" }));
  await expect((await linesLayer(canvasElement)).picture).toBe(tiles.picture);
  await userEvent.click(rail.getByRole("button", { name: "Always on: Area" }));
  await expect((await linesLayer(canvasElement)).inked).toBeGreaterThan(tiles.inked);
  await userEvent.click(rail.getByRole("button", { name: "Area" }));
  await expect((await linesLayer(canvasElement)).picture).toBe(tiles.picture);
  await userEvent.click(rail.getByRole("button", { name: "Always on: Grid" }));
  await expect((await linesLayer(canvasElement)).inked).toBe(0);
}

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
