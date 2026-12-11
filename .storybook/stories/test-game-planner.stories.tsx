// The made-up test game (packages/games/_fixture) in the whole planner, as the app opens it: the
// app's own registry and routes, at /_fixture/planner (the board) and /_fixture/planner?map=sheet.
// It shows the Studio layout: the top bar, the tool rail, the options bar, the panels, the map and
// the view controls. The board has the Plan and 3D, so its view bar has the View tabs (Plan, Iso,
// Walk) and Z switches between the Plan and 3D; the sheet has only a plan, so it has no View tabs
// and Z does nothing. Both have the zoom buttons, which stop where the wheel stops, and the north
// needle, which follows a turn. Its look is fixed and its maps have no modes, so there is no
// Environment panel, no mode tabs and no item drawer; Layers is open. Both draw their cells' lines,
// as the island draws its grids, and the Grid row's eye and its "Always on" hide and show them.

import { App } from "@glade/web/src/app/app";
import { memoryHistory } from "@glade/web/src/app/routes";
import type { ApiClient } from "@glade/web/src/platform/api-client";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import { glideLanded } from "./planner-steps";

/** Each of the test game's maps, and the address that opens it. */
const PATHS = {
  board: "/_fixture/planner",
  sheet: "/_fixture/planner?map=sheet",
} as const;

type MapId = keyof typeof PATHS;

/** The planner never asks the server anything yet (only the home page does). */
const api: ApiClient = { getJson: () => new Promise(() => {}) };

function TestGamePlanner(props: { map: MapId; onError: () => void }) {
  const history = useMemo(() => memoryHistory(PATHS[props.map]), [props.map]);
  return (
    <App
      api={api}
      history={history}
      onError={props.onError}
      // The test browser is narrower than a desktop: force the desktop layout, as Settings can.
      layout="desktop"
    />
  );
}

const meta = {
  title: "Test game/Planner",
  component: TestGamePlanner,
  args: { map: "board", onError: fn() },
  argTypes: { map: { control: "inline-radio", options: ["board", "sheet"] } },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof TestGamePlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first 3D picture is drawn in software in the test browser, which takes a while. */
const SLOW = { timeout: 30_000 };

/**
 * The Studio shows the test game's layers, and nothing it doesn't have: no Environment, no modes,
 * no item drawer. With no modes to say otherwise, Layers is open.
 */
async function studioShowsOnlyTheGame(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const bar = within(canvas.getByRole("navigation", { name: "Planner controls" }));
  await expect(bar.getByRole("button", { name: "Game: Test game. Switch game" })).toBeVisible();
  const rail = within(canvas.getByRole("region", { name: "Tool rail" }));
  await expect(rail.getAllByRole("radio").map((r) => r.getAttribute("aria-label"))).toEqual([
    "Pointer",
    "Select",
  ]);
  const panels = within(canvas.getByRole("complementary", { name: "Panels" }));
  const headings = panels.getAllByRole("heading", { level: 2 });
  await expect(headings).toHaveLength(1);
  await expect(headings[0]).toHaveTextContent(/^Layers/);
  await expect(within(headings[0]).getByRole("button")).toHaveAttribute("aria-expanded", "true");
  const rows = within(panels.getByRole("toolbar", { name: "Layers" }));
  for (const name of ["Ground", "Things", "Grid"]) {
    await expect(rows.getByRole("button", { name })).toBeVisible();
  }
  await expect(canvas.queryByRole("slider", { name: "Time of day" })).toBeNull();
  await expect(canvas.queryByRole("checkbox", { name: "Snow" })).toBeNull();
  // No mode tabs, and no toolbox.
  await expect(canvas.queryByRole("button", { name: /mode$/ })).toBeNull();
  await expect(canvas.queryByRole("toolbar", { name: "Viewport mode" })).toBeNull();
  await expect(canvas.queryByRole("region", { name: "Toolbox" })).toBeNull();
}

/** The controls every map has: undo, redo and Preview in the top bar; Fit; FPS. */
async function viewportControls(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await expect(canvas.getByRole("button", { name: "Nothing to undo" })).toBeVisible();
  await expect(canvas.getByRole("button", { name: "Nothing to redo" })).toBeVisible();
  await expect(canvas.getByRole("button", { name: "Preview: hide the controls" })).toBeVisible();
  const bar = within(canvas.getByRole("toolbar", { name: "View controls" }));
  await expect(bar.getByRole("button", { name: "Fit: back to the default view" })).toBeVisible();
  await expect(await canvas.findByText(/^\d+ FPS$/, {}, SLOW)).toBeVisible();
  return bar;
}

/** Picks a view from the View tabs, and waits until it shows. */
async function pickView(canvasElement: HTMLElement, name: string) {
  const tab = await within(canvasElement).findByRole("radio", { name }, SLOW);
  await userEvent.click(tab);
  await waitFor(() => expect(tab).toBeChecked(), SLOW);
  tab.blur();
}

/**
 * The board, at /_fixture/planner: the Studio, the map and the view controls, with the View tabs.
 * It opens in Iso; the View tabs are Plan, Iso and Walk, and Plan shows the plan (2D).
 */
export const Board: Story = {
  args: { map: "board" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole("img", { name: "Test game map, new and empty" }),
    ).toBeVisible();
    const views = canvas.getByRole("radiogroup", { name: "View" });
    await expect(
      within(views)
        .getAllByRole("radio")
        .map((r) => r.textContent),
    ).toEqual(["Plan", "Iso", "Walk"]);
    await expect(within(views).getByRole("radio", { name: "Iso" })).toBeChecked();
    await pickView(canvasElement, "Plan");
    await viewportControls(canvasElement);
    await studioShowsOnlyTheGame(canvasElement);
  },
};

/**
 * The sheet, at /_fixture/planner?map=sheet, opens in the plan. Its view bar has no View tabs,
 * because the sheet has only a plan. The coordinates name the cell under the pointer.
 */
export const Sheet: Story = {
  args: { map: "sheet" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const map = await canvas.findByRole("img", { name: "Test game map, new and empty" });
    await expect(map).toBeVisible();
    const layer = (name: string) =>
      map.querySelector<HTMLCanvasElement>(`canvas[data-layer="${name}"]`);
    const menu = await viewportControls(canvasElement);
    await expect(layer("plan")?.style.visibility).toBe("visible");
    await expect(layer("scene")?.style.visibility).toBe("hidden");
    await expect(menu.queryByRole("radiogroup", { name: "View" })).toBeNull();
    await expect(canvas.queryByRole("button", { name: /Change view$/ })).toBeNull();
    await expect(menu.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual([
      "Zoom out",
      "Zoom in",
      "Turn left",
      "North up",
      "Turn right",
      "Fit: back to the default view",
    ]);
    const box = map.getBoundingClientRect();
    await fireEvent.pointerMove(map, {
      clientX: box.left + box.width / 2 + 5,
      clientY: box.top + box.height / 2 + 5,
    });
    await expect(await canvas.findByText(/^Cell \d, \d$/)).toBeVisible();
    await studioShowsOnlyTheGame(canvasElement);
  },
};

/** The plan as drawn now, once the next frame has drawn it. */
async function planPicture(map: HTMLElement): Promise<string> {
  for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(done));
  return map.querySelector<HTMLCanvasElement>('canvas[data-layer="plan"]')?.toDataURL() ?? "";
}

/**
 * The sheet has only a plan: Z does nothing, the compass shows north up with its arrows greyed,
 * and the zoom buttons zoom, and stop where a mouse wheel stops, in and out: at the buttons'
 * limit the wheel goes no further, and at the wheel's limit the buttons go no further.
 */
export const SheetZoomButtons: Story = {
  name: "Sheet zoom buttons",
  args: { map: "sheet" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const map = await canvas.findByRole("img", { name: "Test game map, new and empty" });
    const menu = await viewportControls(canvasElement);
    await expect(menu.getByRole("button", { name: "North up" })).toHaveAccessibleDescription(
      "North is up",
    );
    await expect(menu.getByRole("button", { name: "Turn left" })).toBeDisabled();
    await expect(menu.getByRole("button", { name: "Turn right" })).toBeDisabled();
    await userEvent.keyboard("z");
    await expect(
      map.querySelector<HTMLElement>('canvas[data-layer="plan"]')?.style.visibility,
    ).toBe("visible");
    await expect(
      map.querySelector<HTMLElement>('canvas[data-layer="scene"]')?.style.visibility,
    ).toBe("hidden");

    const fit = menu.getByRole("button", { name: "Fit: back to the default view" });
    const start = await planPicture(map);
    await userEvent.click(menu.getByRole("button", { name: "Zoom in" }));
    await expect(await planPicture(map)).not.toBe(start);

    const box = map.getBoundingClientRect();
    const middle = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
    // One notch of a mouse wheel over the middle of the map, `times` times.
    const wheel = async (notch: number, times: number) => {
      for (let i = 0; i < times; i++)
        await fireEvent.wheel(map, { deltaY: notch, deltaMode: 1, ...middle });
    };
    const press = async (name: string, times: number) => {
      for (let i = 0; i < times; i++) await userEvent.click(menu.getByRole("button", { name }));
    };
    for (const [button, notch] of [
      ["Zoom in", -3],
      ["Zoom out", 3],
    ] as const) {
      // At the buttons' limit, the wheel goes no further...
      await userEvent.click(fit);
      await glideLanded();
      await press(button, 40);
      await glideLanded();
      const byButtons = await planPicture(map);
      await expect(byButtons).not.toBe(start);
      await wheel(notch, 3);
      await glideLanded();
      await expect(await planPicture(map)).toBe(byButtons);
      // ...and at the wheel's limit, the buttons go no further.
      await userEvent.click(fit);
      await glideLanded();
      await wheel(notch, 40);
      await glideLanded();
      const byWheel = await planPicture(map);
      await press(button, 3);
      await glideLanded();
      await expect(await planPicture(map)).toBe(byWheel);
    }
  },
};

/**
 * The board's compass shows where north is: Iso opens north up, square to the screen. Turn left
 * swings north 45° to the right, a click on the needle turns north up again, and Z goes to the
 * Plan (north up, the arrows greyed) and back to Iso.
 */
export const BoardCompassAndZ: Story = {
  name: "Board compass and Z",
  args: { map: "board" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const menu = within(canvas.getByRole("toolbar", { name: "View controls" }));
    const north = menu.getByRole("button", { name: "North up" });
    const says = (words: string) =>
      waitFor(() => expect(north).toHaveAccessibleDescription(words), SLOW);
    await says("North is up");
    // North is up before the 3D view is there too, and a turn then does nothing: click until a
    // turn takes, looking a few drawn frames after each click.
    const turnLeft = menu.getByRole("button", { name: "Turn left" });
    await waitFor(async () => {
      await userEvent.click(turnLeft);
      for (let i = 0; i < 4; i++) await new Promise((done) => requestAnimationFrame(done));
      await expect(north).not.toHaveAccessibleDescription("North is up");
    }, SLOW);
    await says("North is 45° to the right");
    await userEvent.click(north);
    await says("North is up");
    north.blur();
    await userEvent.keyboard("z");
    await waitFor(() => expect(menu.getByRole("radio", { name: "Plan" })).toBeChecked(), SLOW);
    await expect(menu.getByRole("button", { name: "Turn left" })).toBeDisabled();
    await userEvent.keyboard("z");
    await waitFor(() => expect(menu.getByRole("radio", { name: "Iso" })).toBeChecked(), SLOW);
    await expect(menu.getByRole("button", { name: "Turn left" })).toBeEnabled();
  },
};

/** How many pixels of the layer over the map are drawn on, once the next frames are drawn. */
async function linesInked(map: HTMLElement): Promise<number> {
  for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done));
  const layer = map.querySelector<HTMLCanvasElement>('canvas[data-layer="hover"]');
  const data = layer?.getContext("2d")?.getImageData(0, 0, layer.width, layer.height).data ?? [];
  let inked = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 0) inked++;
  return inked;
}

/**
 * A map's cell lines, the map's one grid (it has no modes): shown at the start, hidden and shown by
 * the Grid row's eye and its "Always on".
 */
async function gridLinesToggle(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const map = await canvas.findByRole("img", { name: "Test game map, new and empty" });
  await waitFor(async () => expect(await linesInked(map)).toBeGreaterThan(0), SLOW);
  const layers = within(canvas.getByRole("toolbar", { name: "Layers" }));
  await userEvent.click(layers.getByRole("button", { name: "Grid" }));
  await expect(await linesInked(map)).toBe(0);
  await userEvent.click(layers.getByRole("button", { name: "Grid" }));
  await expect(await linesInked(map)).toBeGreaterThan(0);
  await userEvent.click(canvas.getByRole("checkbox", { name: "Always on: Grid" }));
  await expect(await linesInked(map)).toBe(0);
  await userEvent.click(canvas.getByRole("checkbox", { name: "Always on: Grid" }));
  await expect(await linesInked(map)).toBeGreaterThan(0);
}

/** The sheet's cell lines in its plan, and the controls that hide and show them. */
export const SheetGridLines: Story = {
  name: "Sheet grid lines",
  args: { map: "sheet" },
  play: async ({ canvasElement }) => gridLinesToggle(canvasElement),
};

/** The board's cell lines in its Plan, the same. */
export const BoardGridLines: Story = {
  name: "Board grid lines",
  args: { map: "board" },
  play: async ({ canvasElement }) => {
    await pickView(canvasElement, "Plan");
    await gridLinesToggle(canvasElement);
  },
};
