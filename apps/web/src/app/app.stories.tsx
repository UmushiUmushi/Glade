// The app with a fake API and a history in memory: the home page (the server answering, partly
// down, or out of reach), a game's planner opened from the home page in the game's own look, the
// game picker (neither lists the test game), the Studio layout's places, panels, tools and keys,
// the grid and area lines the Layers rows draw, and the pages for an unknown address, an unknown
// map and a game that isn't ready. The test game's own maps
// open in "Test game/Planner".

import { err, gladeError, ok } from "@glade/errors";
import { FIT_GLIDE_MS } from "@glade/viewport";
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

/**
 * The island's environment: in Items its panel is folded to its line, which says the time; open,
 * the look's hours with the game's names, starting at midday, and Snow. The line follows.
 */
export const Environment: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await showPlan(canvasElement);
    const heading = canvas.getByRole("heading", { level: 2, name: /^Environment/ });
    const line = within(heading).getByRole("button");
    await expect(line).toHaveAttribute("aria-expanded", "false");
    await expect(line).toHaveTextContent("Environment Day");
    await userEvent.click(line);
    const slider = canvas.getByRole("slider", { name: "Time of day" });
    await expect(slider).toHaveAttribute("aria-valuetext", "Day, 12:00 PM");
    slider.focus();
    await userEvent.keyboard("{PageUp}");
    await expect(slider).toHaveAttribute("aria-valuetext", "Dusk, 4:30 PM");
    await userEvent.click(canvas.getByRole("checkbox", { name: "Snow" }));
    await expect(line).toHaveTextContent("Environment Dusk · Snow");
  },
};

/** The island's modes and the keys: 2 picks Paths, P opens Preview, Esc comes back. */
export const ModesAndPreview: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await showPlan(canvasElement);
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
    await expect(canvas.queryByRole("navigation", { name: "Planner controls" })).toBeNull();
    await expect(canvas.queryByRole("complementary", { name: "Panels" })).toBeNull();
    await expect(canvas.getByRole("button", { name: "Exit preview" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.getByRole("navigation", { name: "Planner controls" })).toBeVisible();
    await expect(canvas.getByRole("complementary", { name: "Panels" })).toBeVisible();
  },
};

/**
 * The Camera and Space, in the Plan: H takes the Camera, which the options bar names, and the
 * map's cursor is an open hand; the rail has no Camera, and neither of its tools is filled. Esc
 * puts it down. Holding Space gives the Camera from any tool and letting go gives the tool back.
 * Shift swaps nothing. In a field, Space and the keys type.
 */
export const CameraAndSpace: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await showPlan(canvasElement);
    const map = await canvas.findByRole("img", { name: "Petit Planet map, new and empty" });
    const rail = within(canvas.getByRole("region", { name: "Tool rail" }));
    const pointer = rail.getByRole("radio", { name: "Pointer" });
    const select = rail.getByRole("radio", { name: "Select" });
    await expect(canvas.queryByRole("radio", { name: "Camera" })).toBeNull();
    await expect(pointer).toBeChecked();
    await expect(toolName(canvasElement)).toBe("Pointer");
    await expect(getComputedStyle(map).cursor).not.toBe("grab");
    // One keyboard for the whole story, so a key held in one step is let go in a later one.
    const user = userEvent.setup();
    await user.keyboard("h");
    await expect(toolName(canvasElement)).toBe("Camera");
    await expect(pointer).not.toBeChecked();
    await expect(select).not.toBeChecked();
    await expect(getComputedStyle(map).cursor).toBe("grab");
    await user.keyboard("{Escape}");
    await expect(pointer).toBeChecked();

    // Space held: the Camera; let go: the Pointer again.
    await user.keyboard("[Space>]");
    await expect(toolName(canvasElement)).toBe("Camera");
    await expect(getComputedStyle(map).cursor).toBe("grab");
    await user.keyboard("[/Space]");
    await expect(pointer).toBeChecked();
    await expect(toolName(canvasElement)).toBe("Pointer");
    await expect(getComputedStyle(map).cursor).not.toBe("grab");
    // The View tabs did not take that Space: still the Plan.
    await expect(canvas.getByRole("radio", { name: "Plan" })).toBeChecked();

    // From a select tool the same: letting go gives Select back, with its Freehand shape.
    await user.keyboard("l[Space>]");
    await expect(toolName(canvasElement)).toBe("Camera");
    await user.keyboard("[/Space]");
    await expect(select).toBeChecked();
    await expect(canvas.getByRole("radio", { name: "Freehand" })).toBeChecked();
    // Esc puts it down: the Pointer is in hand, and the next Esc changes nothing.
    await user.keyboard("{Escape}");
    await expect(pointer).toBeChecked();
    await user.keyboard("{Escape}");
    await expect(pointer).toBeChecked();

    // Shift no longer swaps tools.
    await user.keyboard("{Shift>}");
    await expect(pointer).toBeChecked();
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

/** The name of the tool in hand, as the options bar starts with it. */
const toolName = (canvasElement: HTMLElement) =>
  canvasElement.querySelector(".glade-options-title")?.textContent;

/**
 * Shows the plan (2D), with the keyboard back on the page: the test browser draws 3D in software,
 * which holds the page up for seconds at a time.
 */
async function showPlan(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const plan = await canvas.findByRole("radio", { name: "Plan" }, { timeout: 30_000 });
  await userEvent.click(plan);
  await waitFor(() => expect(plan).toBeChecked());
  // A made-up click leaves the tab showing its focus ring, as if reached by keyboard, and such a
  // control keeps Space. Put it back.
  plan.blur();
}

/** What a person reads and hears on the page: its text, and each control's name and tooltip. */
function wordsOn(root: HTMLElement): string {
  const named = [...root.querySelectorAll("[aria-label], [title], [aria-valuetext]")].map((el) =>
    ["aria-label", "title", "aria-valuetext"].map((a) => el.getAttribute(a) ?? "").join(" "),
  );
  return [root.innerText, ...named].join("\n");
}

/** A panel by its heading: its region, its heading line's button, and whether it is open. */
function panel(canvasElement: HTMLElement, title: string) {
  const region = within(canvasElement).getByRole("region", { name: title });
  const head = within(within(region).getByRole("heading", { level: 2 })).getByRole("button");
  return { region, head, open: () => head.getAttribute("aria-expanded") === "true" };
}

/**
 * Where the island's controls are, as on the Studio canvas: the map fills the layout, edge to
 * edge; the top bar holds the modes, Undo, Redo and Preview; the rail holds Pointer and Select, and
 * no Camera; the options bar names the tool in hand; the panels are a column at the right.
 */
async function controlPlaces(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const map = canvas.getByRole("region", { name: "Map viewport" });
  const box = (el: Element) => el.getBoundingClientRect();
  const tray = box(map.parentElement as HTMLElement);
  await expect([box(map).left, box(map).top, box(map).right, box(map).bottom]).toEqual([
    tray.left,
    tray.top,
    tray.right,
    tray.bottom,
  ]);
  const top = canvas.getByRole("navigation", { name: "Planner controls" });
  await expect(box(top).height).toBeCloseTo(56 * unit(top), 0);
  const bar = within(top);
  const modes = bar.getByRole("toolbar", { name: "Viewport mode" });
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
  const undo = bar.getByRole("button", { name: "Nothing to undo" });
  const redo = bar.getByRole("button", { name: "Nothing to redo" });
  const preview = bar.getByRole("button", { name: "Preview: hide the controls" });
  await expect(box(modes).right).toBeLessThan(box(undo).left);
  await expect(box(undo).right).toBeLessThanOrEqual(box(redo).left);
  await expect(box(redo).right).toBeLessThan(box(preview).left);
  const rail = canvas.getByRole("region", { name: "Tool rail" });
  // The rail starts with the Pointer and Select; a mode with paint tools adds them after.
  await expect(names(rail, "radio").slice(0, 2)).toEqual(["Pointer", "Select"]);
  await expect(canvas.queryByRole("radio", { name: "Camera" })).toBeNull();
  await expect(toolName(canvasElement)).toBe("Pointer");
  const panels = canvas.getByRole("complementary", { name: "Panels" });
  await expect(box(panels).right).toBeCloseTo(tray.right, 0);
  return { modes };
}

/**
 * The chosen mode shows: its tab pressed and filled, every tab named. In Items the first panel is
 * the item drawer; the other modes have none yet. Nothing says "Hand".
 */
async function modeShows(canvasElement: HTMLElement, name: string) {
  const canvas = within(canvasElement);
  const modes = canvas.getByRole("toolbar", { name: "Viewport mode" });
  for (const button of within(modes).getAllByRole("button")) {
    const label = button.getAttribute("aria-label") ?? "";
    await expect(button).toHaveAttribute("aria-pressed", String(label === `${name} mode`));
    await expect(button).toHaveTextContent(label.replace(/ mode$/, ""));
  }
  if (name === "Items") {
    // The item drawer, with the game's base catalog; the count on its line.
    const items = panel(canvasElement, "Items");
    await expect(items.head).toHaveTextContent("Items 20 items");
    await expect(
      within(items.region).getByRole("tablist", { name: "Catalog categories" }),
    ).toBeVisible();
  } else {
    await expect(canvas.queryByRole("region", { name: "Items" })).toBeNull();
  }
  await expect(wordsOn(canvasElement)).not.toMatch(/\bhand\b/i);
}

/**
 * The island's controls where the Studio canvas has them, in Items and in Cliffs (controlPlaces).
 * The keys 1 to 4 and a click pick a mode (modeShows); a mode change leaves the Pointer in hand.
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
 * The rail and the options bar, in Items and in Cliffs: Select shows the four shapes and Set, Add,
 * Subtract; V gives the Pointer back, with Clear Selection and the Ruler. Nothing says "Hand".
 */
export const RailAndOptions: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await showPlan(canvasElement);
    const options = within(canvas.getByRole("region", { name: "Tool options" }));
    for (const key of ["1", "3"]) {
      (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
      await userEvent.keyboard(key);
      await userEvent.click(canvas.getByRole("radio", { name: "Select" }));
      await expect(toolName(canvasElement)).toBe("Select");
      const shapes = options.getByRole("radiogroup", { name: "Shape" });
      await expect(
        within(shapes)
          .getAllByRole("radio")
          .map((r) => r.getAttribute("aria-label")),
      ).toEqual(["Freehand", "Rectangle", "Circle", "Magic"]);
      await expect(
        within(options.getByRole("radiogroup", { name: "Selection mode" }))
          .getAllByRole("radio")
          .map((r) => r.getAttribute("aria-label")),
      ).toEqual([
        "Set: replace the selection",
        "Add to the selection",
        "Subtract from the selection",
      ]);
      (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
      await userEvent.keyboard("v");
      await expect(toolName(canvasElement)).toBe("Pointer");
      await expect(options.queryByRole("radiogroup", { name: "Shape" })).toBeNull();
      await expect(options.getByRole("button", { name: "Clear Selection" })).toBeVisible();
      await expect(options.getByRole("checkbox", { name: "Ruler" })).toBeVisible();
    }
    await expect(wordsOn(canvasElement)).not.toMatch(/\bhand\b/i);
  },
};

/** The rail's buttons by name, top to bottom, with "—" for a thin line between two of them. */
function railNames(canvasElement: HTMLElement): string[] {
  const rail = within(canvasElement).getByRole("region", { name: "Tool rail" });
  return [...rail.querySelectorAll(".glade-tool, .glade-tool-split")].map((el) =>
    el.classList.contains("glade-tool-split") ? "—" : (el.getAttribute("aria-label") ?? ""),
  );
}

/** The hint over the FPS pill, or null when there is none. */
const hintText = (canvasElement: HTMLElement) =>
  canvasElement.querySelector(".glade-hud-hint")?.textContent ?? null;

/** The story's tools: the page's parts and one keyboard for the whole story. */
async function inPlan(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await showPlan(canvasElement);
  return {
    canvas,
    user: userEvent.setup(),
    blur: () => (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur(),
    options: within(canvas.getByRole("region", { name: "Tool options" })),
    radio: (name: string) => canvas.getByRole("radio", { name }),
  };
}

/**
 * Brush and Eraser on the rail in Paths (issue #102): a thin line, then Brush and Eraser; Items
 * and Water show neither (Cliffs has its own, CliffsBrushAndEraser). B takes Brush and X Eraser
 * only in a mode that has them. A second click on the tool in hand gives the Pointer back, and so
 * does leaving Paths for a mode without it, by a key or a mode button; Cliffs has Brush too, so
 * it stays in hand there.
 */
export const PathsBrushAndEraser: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const { canvas, user, blur, radio } = await inPlan(canvasElement);
    for (const key of ["1", "4"]) {
      await user.keyboard(key);
      await expect(railNames(canvasElement)).toEqual(["Pointer", "Select"]);
      await user.keyboard("bx");
      await expect(toolName(canvasElement)).toBe("Pointer");
    }
    await user.keyboard("2");
    await expect(railNames(canvasElement)).toEqual(["Pointer", "Select", "—", "Brush", "Eraser"]);
    await expect(radio("Pointer")).toBeChecked();
    await user.keyboard("b");
    await expect(radio("Brush")).toBeChecked();
    await expect(radio("Pointer")).not.toBeChecked();
    await user.keyboard("x");
    await expect(radio("Eraser")).toBeChecked();
    await expect(radio("Brush")).not.toBeChecked();

    // A second click on the tool in hand gives the Pointer back.
    await user.click(radio("Eraser"));
    await expect(radio("Pointer")).toBeChecked();
    await expect(radio("Eraser")).not.toBeChecked();
    await user.click(radio("Brush"));
    await expect(radio("Brush")).toBeChecked();
    await user.click(radio("Brush"));
    await expect(radio("Pointer")).toBeChecked();
    blur();

    // Leaving Paths gives the Pointer back, and coming back arms nothing.
    for (const key of ["1", "4"]) {
      await user.keyboard(`2b${key}`);
      await expect(toolName(canvasElement)).toBe("Pointer");
      await expect(railNames(canvasElement)).toEqual(["Pointer", "Select"]);
    }
    await user.keyboard("2b3");
    await expect(toolName(canvasElement)).toBe("Brush");
    await expect(railNames(canvasElement)).toEqual(["Pointer", "Select", "—", "Brush", "Eraser"]);
    await user.keyboard("v");
    await user.keyboard("2");
    await expect(radio("Pointer")).toBeChecked();
    await user.keyboard("x");
    const modes = within(canvas.getByRole("toolbar", { name: "Viewport mode" }));
    await user.click(modes.getByRole("button", { name: "Items mode" }));
    await expect(toolName(canvasElement)).toBe("Pointer");
  },
};

/**
 * The options bar and the hint with Brush and Eraser in Paths (issue #102): the bar reads "Brush"
 * or "Eraser", then Size, a slider from 1 to 5 that both share and `[` and `]` change; the hint
 * reads "Paint paths" or "Erase paths". The Pointer's bar and hint come back with the Pointer.
 */
export const PathsBrushOptions: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const { user, blur, options, radio } = await inPlan(canvasElement);
    const sized = () => options.getByRole("group", { name: "Brush size" });
    await user.keyboard("2b");
    await expect(toolName(canvasElement)).toBe("Brush");
    await expect(hintText(canvasElement)).toBe("Paint paths");
    const size = options.getByRole("slider", { name: "Size" });
    await expect(size).toHaveAttribute("min", "1");
    await expect(size).toHaveAttribute("max", "5");
    await expect(size).toHaveValue("2");
    await expect(sized()).toHaveTextContent("Size2");

    // ] and [ change it; X takes Eraser, which has the same size. In user-event, "[[" is one "[".
    await user.keyboard("]]");
    await expect(size).toHaveValue("4");
    await user.keyboard("x");
    await expect(toolName(canvasElement)).toBe("Eraser");
    await expect(hintText(canvasElement)).toBe("Erase paths");
    const eraserSize = options.getByRole("slider", { name: "Size" });
    await expect(eraserSize).toHaveValue("4");
    await user.keyboard("[[".repeat(5));
    await expect(eraserSize).toHaveValue("1");
    await expect(sized()).toHaveTextContent("Size1");
    await user.keyboard("]".repeat(7));
    await expect(eraserSize).toHaveValue("5");
    // The slider itself changes it too, for both.
    await fireEvent.change(eraserSize, { target: { value: "3" } });
    await expect(eraserSize).toHaveValue("3");
    blur();
    await user.keyboard("b");
    await expect(options.getByRole("slider", { name: "Size" })).toHaveValue("3");

    // With the Pointer back, its own bar and hint.
    await user.click(radio("Brush"));
    await expect(toolName(canvasElement)).toBe("Pointer");
    await expect(options.queryByRole("slider", { name: "Size" })).toBeNull();
    await expect(hintText(canvasElement)).toBe("Click to select. Drag a selected thing to move it");
  },
};

/**
 * Brush and Eraser in Cliffs (issue #126): the rail shows a thin line under Select, then Brush (B)
 * and Eraser (X); the options bar reads "Brush" or "Eraser", then Size, which `[` and `]` change;
 * the hint reads "Raise land" or "Lower land". Leaving Cliffs gives the Pointer back.
 */
export const CliffsBrushAndEraser: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const { user, options, radio } = await inPlan(canvasElement);
    await user.keyboard("3");
    await expect(railNames(canvasElement)).toEqual(["Pointer", "Select", "—", "Brush", "Eraser"]);
    await expect(radio("Pointer")).toBeChecked();
    await user.keyboard("b");
    await expect(radio("Brush")).toBeChecked();
    await expect(toolName(canvasElement)).toBe("Brush");
    await expect(hintText(canvasElement)).toBe("Raise land");
    const size = options.getByRole("slider", { name: "Size" });
    await expect(size).toHaveValue("2");
    // ] and [ change it. In user-event, "[[" is one "[".
    await user.keyboard("]]");
    await expect(size).toHaveValue("4");
    await user.keyboard("x");
    await expect(radio("Eraser")).toBeChecked();
    await expect(toolName(canvasElement)).toBe("Eraser");
    await expect(hintText(canvasElement)).toBe("Lower land");
    await expect(options.getByRole("slider", { name: "Size" })).toHaveValue("4");
    await user.keyboard("[[[[");
    await expect(options.getByRole("slider", { name: "Size" })).toHaveValue("2");
    // Leaving Cliffs gives the Pointer back.
    await user.keyboard("1");
    await expect(toolName(canvasElement)).toBe("Pointer");
    await expect(railNames(canvasElement)).toEqual(["Pointer", "Select"]);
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
 * "Always on" hide them. "Always on: Area" ticked shows every area's faint line and their names
 * along the island's edges; its eye hides them; unticked, only the area under the pointer shows.
 * Zoomed in to a few areas across, only the grid shows.
 */
export const GridAndAreaLines: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await showPlan(canvasElement);
    // Near enough for the tiles' lines to show at full strength, once the zoom has glided there.
    const zoomIn = canvas.getByRole("button", { name: "Zoom in" });
    for (let i = 0; i < 4; i++) await userEvent.click(zoomIn);
    await new Promise((done) => setTimeout(done, FIT_GLIDE_MS + 150));
    // Layers starts folded in Items: open it.
    await userEvent.click(panel(canvasElement, "Layers").head);
    await gridFollowsTheMode(canvasElement);
    // Back out to the whole island: zoomed in to a few areas across, the areas' lines fade away.
    const zoomOut = canvas.getByRole("button", { name: "Zoom out" });
    for (let i = 0; i < 4; i++) await userEvent.click(zoomOut);
    await new Promise((done) => setTimeout(done, FIT_GLIDE_MS + 150));
    const tiles = await linesLayer(canvasElement);
    const areas = await areasShowAndHide(canvasElement, tiles.picture);
    await areaUnderThePointer(canvasElement, tiles, areas);
    // Close in again and only the grid shows, every area or not.
    await userEvent.click(canvas.getByRole("checkbox", { name: "Always on: Area" }));
    for (let i = 0; i < 8; i++) await userEvent.click(zoomIn);
    await new Promise((done) => setTimeout(done, FIT_GLIDE_MS + 150));
    const near = await linesLayer(canvasElement);
    await userEvent.click(canvas.getByRole("checkbox", { name: "Always on: Area" }));
    await expect((await linesLayer(canvasElement)).picture).toBe(near.picture);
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
  areas: { picture: string; inked: number },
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
  // Not every area: no names along the edges.
  await expect(one.picture).not.toBe(areas.picture);
  await fireEvent.pointerOut(map, { relatedTarget: canvasElement.ownerDocument.body });
  await expect((await linesLayer(canvasElement)).picture).toBe(tiles.picture);
}

/**
 * The panels fold to their heading line and open again. In Items the item drawer is open and Layers
 * and Environment are folded; Cliffs opens them. Layers folded in Items stays folded in Cliffs, and
 * in Paths; Environment, never touched, opens in Cliffs.
 */
export const PanelsFold: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The panels don't need 3D, which the test browser draws slowly: the island's hills more so.
    await showPlan(canvasElement);
    const panels = canvas.getByRole("complementary", { name: "Panels" });
    const titles = within(panels)
      .getAllByRole("heading", { level: 2 })
      .map((h) => h.textContent);
    await expect(titles).toEqual(["Items 20 items", "Layers 5 of 6 visible", "Environment Day"]);
    const open = (title: string) => panel(canvasElement, title).open();
    await expect([open("Items"), open("Layers"), open("Environment")]).toEqual([
      true,
      false,
      false,
    ]);

    // Items folds to its line, and opens again.
    await userEvent.click(panel(canvasElement, "Items").head);
    await expect(open("Items")).toBe(false);
    await expect(canvas.queryByRole("tablist", { name: "Catalog categories" })).toBeNull();
    await userEvent.click(panel(canvasElement, "Items").head);
    await expect(open("Items")).toBe(true);

    // Layers opened, then folded in Items: still folded in Cliffs, which opens Environment.
    await userEvent.click(panel(canvasElement, "Layers").head);
    await expect(canvas.getByRole("toolbar", { name: "Layers" })).toBeVisible();
    await userEvent.click(panel(canvasElement, "Layers").head);
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("3");
    await expect(open("Layers")).toBe(false);
    await expect(open("Environment")).toBe(true);
    await userEvent.keyboard("2");
    await expect(open("Layers")).toBe(false);
  },
};

/** Preview hides the panels and keeps them as they were. */
export const PreviewKeepsThePanels: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await showPlan(canvasElement);
    await userEvent.click(panel(canvasElement, "Layers").head);
    await userEvent.click(panel(canvasElement, "Items").head);
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("p");
    await expect(canvas.queryByRole("complementary", { name: "Panels" })).toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect(panel(canvasElement, "Layers").open()).toBe(true);
    await expect(panel(canvasElement, "Items").open()).toBe(false);
  },
};

/** The palette's swatches: each one's box, its tile's box, its name and whether it is picked. */
function swatches(canvasElement: HTMLElement) {
  const group = within(canvasElement).getByRole("radiogroup", { name: "Path patterns" });
  return within(group)
    .getAllByRole("radio")
    .map((el) => {
      const radio = el as HTMLInputElement;
      const swatch = el.closest<HTMLElement>(".glade-swatch") as HTMLElement;
      const tile = swatch.querySelector(".glade-swatch-tile") as HTMLElement;
      const name = swatch.querySelector(".glade-swatch-name") as HTMLElement;
      return { radio, swatch, box: tile.getBoundingClientRect(), tile, name };
    });
}

/**
 * Paths mode's first panel is the palette of the base catalog's 8 path types, four to a row, each
 * a picture of the surface over its name on one line (cut with "…"). The first is picked, on the
 * selected colour; a click picks another, and so do the arrow keys once the palette has the
 * keyboard. The heading line says "Paths" and the picked name, open or folded, and the pick is
 * still there after a visit to Items and Cliffs.
 */
export const PathsPalette: Story = {
  args: { history: memoryHistory("/petit-planet/planner") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await showPlan(canvasElement);
    await userEvent.keyboard("2");
    const panels = canvas.getByRole("complementary", { name: "Panels" });
    const titles = () =>
      within(panels)
        .getAllByRole("heading", { level: 2 })
        .map((h) => h.textContent);
    await expect(titles()).toEqual([
      "Paths Cream Stone",
      "Layers 5 of 6 visible",
      "Environment Day",
    ]);
    await expect(panel(canvasElement, "Paths").open()).toBe(true);

    // 8 swatches, four to a row, each a picture of its surface over its name.
    const all = swatches(canvasElement);
    await expect(all.map((s) => s.radio.getAttribute("aria-label"))).toEqual([
      "Cream Stone",
      "Red Brick",
      "Rose Tile",
      "Slate",
      "Mossy Stone",
      "Dirt Track",
      "Sandy Trail",
      "Dark Road",
    ]);
    const tops = all.map((s) => Math.round(s.box.top));
    await expect(new Set(tops.slice(0, 4)).size).toBe(1);
    await expect(new Set(tops.slice(4)).size).toBe(1);
    await expect(tops[4]).toBeGreaterThan(tops[0] + all[0].box.height);
    const lefts = all.map((s) => Math.round(s.box.left));
    await expect(lefts.slice(4)).toEqual(lefts.slice(0, 4));
    const u = unit(panels);
    for (const s of all) {
      await expect(s.box.width).toBeCloseTo(64 * u, 0);
      await expect(s.tile.querySelectorAll("svg rect, svg circle").length).toBeGreaterThan(1);
      // The name on one line, cut with "…" when it is too long; the whole name on hover.
      await expect(s.name.getBoundingClientRect().height).toBeLessThanOrEqual(17 * u);
      await expect(getComputedStyle(s.name).textOverflow).toBe("ellipsis");
      await expect(s.swatch.querySelector(".glade-swatch-body")?.getAttribute("title")).toBe(
        s.radio.getAttribute("aria-label"),
      );
    }
    await expect(all[0].name.scrollWidth).toBeGreaterThan(all[0].name.clientWidth);

    // One is always picked, on the selected colour.
    const selected = getComputedStyle(panels).getPropertyValue("--selected").trim();
    const picked = () => swatches(canvasElement).filter((s) => s.radio.checked);
    const fill = (el: HTMLElement) => getComputedStyle(el).backgroundColor;
    const probe = document.createElement("span");
    probe.style.background = selected;
    panels.append(probe);
    const selectedFill = fill(probe);
    probe.remove();
    await expect(picked().map((s) => s.radio.getAttribute("aria-label"))).toEqual(["Cream Stone"]);
    await expect(fill(all[0].swatch)).toBe(selectedFill);
    await expect(fill(all[1].swatch)).not.toBe(selectedFill);

    // A click picks another.
    await userEvent.click(all[1].swatch);
    await expect(picked().map((s) => s.radio.getAttribute("aria-label"))).toEqual(["Red Brick"]);
    await expect(fill(all[1].swatch)).toBe(selectedFill);
    await expect(fill(all[0].swatch)).not.toBe(selectedFill);
    await expect(titles()[0]).toBe("Paths Red Brick");

    // With the keyboard on the palette, the arrow keys pick.
    all[1].radio.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(picked().map((s) => s.radio.getAttribute("aria-label"))).toEqual(["Rose Tile"]);
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await expect(picked().map((s) => s.radio.getAttribute("aria-label"))).toEqual(["Mossy Stone"]);
    await userEvent.keyboard("{ArrowLeft}");
    await expect(picked().map((s) => s.radio.getAttribute("aria-label"))).toEqual(["Slate"]);
    await expect(titles()[0]).toBe("Paths Slate");
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();

    // Folded, the line still says the picked name.
    await userEvent.click(panel(canvasElement, "Paths").head);
    await expect(panel(canvasElement, "Paths").open()).toBe(false);
    await expect(canvas.queryByRole("radiogroup", { name: "Path patterns" })).toBeNull();
    await expect(titles()[0]).toBe("Paths Slate");
    await userEvent.click(panel(canvasElement, "Paths").head);
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();

    // A visit to Items and Cliffs keeps the pick.
    await userEvent.keyboard("1");
    await expect(titles()[0]).toBe("Items 20 items");
    await userEvent.keyboard("3");
    await expect(canvas.queryByRole("radiogroup", { name: "Path patterns" })).toBeNull();
    await userEvent.keyboard("2");
    await expect(titles()[0]).toBe("Paths Slate");
    await expect(picked().map((s) => s.radio.getAttribute("aria-label"))).toEqual(["Slate"]);
  },
};

/**
 * On a tablet or a small laptop, the same Studio layout: every panel starts folded, and only the
 * chosen mode shows its name (each keeps it for screen readers).
 */
export const Tablet: Story = {
  args: { history: memoryHistory("/petit-planet/planner"), layout: "tablet" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await showPlan(canvasElement);
    const names = () =>
      within(canvas.getByRole("toolbar", { name: "Viewport mode" }))
        .getAllByRole("button")
        .map((b) => b.textContent?.trim());
    await expect(names()).toEqual(["Items", "", "", ""]);
    for (const title of ["Items", "Layers", "Environment"]) {
      await expect(panel(canvasElement, title).open()).toBe(false);
    }
    await expect(canvas.getByRole("region", { name: "Tool rail" })).toBeVisible();
    await userEvent.keyboard("3");
    await expect(names()).toEqual(["", "", "Cliffs", ""]);
    await expect(panel(canvasElement, "Environment").open()).toBe(false);
    await expect(canvas.getByRole("button", { name: "Water mode" })).toBeVisible();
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
