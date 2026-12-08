// The made-up test game (packages/games/_fixture) in the whole planner, as the app opens it: the
// app's own registry and routes, at /_fixture/planner (the board) and /_fixture/planner?map=sheet.
// It shows the panel, the rail, the map and the viewport controls. The board has the Plan and 3D,
// so its viewport menu has the View control (Plan, Iso, Walk) and Z switches between the Plan and
// 3D; the sheet has only a plan, so it has no View control and Z does nothing. Both have the zoom
// buttons, which stop where the wheel stops, and the compass, which follows a turn. Its look is
// fixed and its maps have no modes, so neither the panel nor the rail shows an Environment section,
// the map has no mode buttons and the toolbox's top line reads "Toolbox". Both draw their cells'
// lines, as the island draws its grids, and the Grid row's eye and the rail hide and show them.

import { App } from "@glade/web/src/app/app";
import { memoryHistory } from "@glade/web/src/app/routes";
import type { ApiClient } from "@glade/web/src/platform/api-client";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";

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
 * The panel shows the Tools and the test game's layers, and nothing it doesn't have: no
 * Environment, no modes.
 */
async function panelShowsOnlyTheGame(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const panel = within(canvas.getByRole("complementary", { name: "Planner controls" }));
  await expect(panel.getByRole("button", { name: "Game: Test game. Switch game" })).toBeVisible();
  const headings = panel.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
  await expect(headings).toEqual(["Tools", "Select", "Layers"]);
  const tools = within(panel.getByRole("radiogroup", { name: "Tools" }));
  await expect(tools.getAllByRole("radio").map((r) => r.getAttribute("aria-label"))).toEqual([
    "Camera",
    "Pointer",
  ]);
  const rows = within(panel.getByRole("toolbar", { name: "Layers" }));
  for (const name of ["Ground", "Things", "Grid"]) {
    await expect(rows.getByRole("button", { name })).toBeVisible();
  }
  await expect(panel.queryByRole("slider", { name: "Time of day" })).toBeNull();
  await expect(panel.queryByRole("checkbox", { name: "Snow" })).toBeNull();
  // No mode buttons, and a toolbox with no mode to name.
  await expect(canvas.queryByRole("button", { name: /mode$/ })).toBeNull();
  await expect(canvas.queryByRole("toolbar", { name: "Viewport mode" })).toBeNull();
  const card = within(canvas.getByRole("region", { name: "Toolbox" }));
  await expect(card.getByRole("heading", { level: 2 })).toHaveTextContent("Toolbox");
  await expect(card.queryAllByRole("button")).toEqual([]);
}

/**
 * Minimized, the rail shows the Tools button and the layers, and no time of day or snow; Expand
 * opens the panel again.
 */
async function railShowsOnlyTheGame(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await userEvent.click(canvas.getByRole("button", { name: "Minimize panel" }));
  const rail = within(
    await canvas.findByRole("navigation", { name: "Planner controls, minimized" }),
  );
  await expect(rail.getByRole("button", { name: "Game: Test game. Switch game" })).toBeVisible();
  await expect(
    rail.getByRole("button", { name: "Pointer: click to swap, or hold Space" }),
  ).toBeVisible();
  for (const name of ["Ground", "Things", "Always on: Grid"]) {
    await expect(rail.getByRole("button", { name })).toBeVisible();
  }
  await expect(rail.queryByRole("button", { name: /^Time of day/ })).toBeNull();
  await expect(rail.queryByRole("button", { name: "Snow" })).toBeNull();
  await userEvent.click(rail.getByRole("button", { name: "Expand panel" }));
  await expect(
    await canvas.findByRole("complementary", { name: "Planner controls" }),
  ).toBeVisible();
}

/** The controls over the map that every map has: undo, redo, Preview and Fit, FPS. */
async function viewportControls(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await expect(canvas.getByRole("button", { name: "Nothing to undo" })).toBeVisible();
  await expect(canvas.getByRole("button", { name: "Nothing to redo" })).toBeVisible();
  const menu = within(canvas.getByRole("toolbar", { name: "Viewport menu" }));
  await expect(menu.getByRole("button", { name: "Preview: hide the panels" })).toBeVisible();
  await expect(menu.getByRole("button", { name: "Fit: back to the default view" })).toBeVisible();
  await expect(await canvas.findByText(/^\d+ FPS$/, {}, SLOW)).toBeVisible();
  return menu;
}

/**
 * The board, at /_fixture/planner: the panel, the map and the viewport controls, with the View
 * control. It opens in Iso; the View control offers Plan, Iso and Walk, and Plan shows the plan
 * (2D). Then the rail.
 */
export const Board: Story = {
  args: { map: "board" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      await canvas.findByRole("img", { name: "Test game map, new and empty" }),
    ).toBeVisible();
    const menu = within(canvas.getByRole("toolbar", { name: "Viewport menu" }));
    await userEvent.click(menu.getByRole("button", { name: "View: Iso. Change view" }));
    const views = await body.findByRole("menu", { name: /Change view$/ }, SLOW);
    await expect(
      within(views)
        .getAllByRole("menuitemradio")
        .map((item) => item.textContent),
    ).toEqual(["Plan", "Iso", "Walk"]);
    await userEvent.click(within(views).getByRole("menuitemradio", { name: "Plan" }));
    await expect(
      await menu.findByRole("button", { name: "View: Plan. Change view" }, SLOW),
    ).toBeVisible();
    await expect(menu.queryByRole("button", { name: /^Showing (2D|3D)/ })).toBeNull();
    await viewportControls(canvasElement);
    await panelShowsOnlyTheGame(canvasElement);
    await railShowsOnlyTheGame(canvasElement);
  },
};

/**
 * The sheet, at /_fixture/planner?map=sheet, opens in the plan. Its viewport menu has no View
 * control, because the sheet has only a plan. The coordinates name the cell under the pointer.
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
    await expect(menu.queryByRole("button", { name: /^View:/ })).toBeNull();
    await expect(canvas.queryByRole("button", { name: /Change view$/ })).toBeNull();
    await expect(menu.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual([
      "Preview: hide the panels",
      "Zoom in",
      "Zoom out",
      "North up",
      "Turn left",
      "Turn right",
      "Fit: back to the default view",
      "Collapse viewport menu",
    ]);
    const box = map.getBoundingClientRect();
    await fireEvent.pointerMove(map, {
      clientX: box.left + box.width / 2 + 5,
      clientY: box.top + box.height / 2 + 5,
    });
    await expect(await canvas.findByText(/^Cell \d, \d$/)).toBeVisible();
    await panelShowsOnlyTheGame(canvasElement);
    await railShowsOnlyTheGame(canvasElement);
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
      await press(button, 40);
      const byButtons = await planPicture(map);
      await expect(byButtons).not.toBe(start);
      await wheel(notch, 3);
      await expect(await planPicture(map)).toBe(byButtons);
      // ...and at the wheel's limit, the buttons go no further.
      await userEvent.click(fit);
      await wheel(notch, 40);
      const byWheel = await planPicture(map);
      await press(button, 3);
      await expect(await planPicture(map)).toBe(byWheel);
    }
  },
};

/**
 * The board's compass shows where north is: Iso looks from the south-east, so north is 45° to the
 * right. Turn left swings it to 90°, a click on the needle turns north up, and Z goes to the Plan
 * (north up, the arrows greyed) and back to Iso.
 */
export const BoardCompassAndZ: Story = {
  name: "Board compass and Z",
  args: { map: "board" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const menu = within(canvas.getByRole("toolbar", { name: "Viewport menu" }));
    const north = menu.getByRole("button", { name: "North up" });
    const says = (words: string) =>
      waitFor(() => expect(north).toHaveAccessibleDescription(words), SLOW);
    await says("North is 45° to the right");
    await userEvent.click(menu.getByRole("button", { name: "Turn left" }));
    await says("North is 90° to the right");
    await userEvent.click(north);
    await says("North is up");
    await userEvent.keyboard("z");
    await expect(
      await menu.findByRole("button", { name: "View: Plan. Change view" }, SLOW),
    ).toBeVisible();
    await expect(menu.getByRole("button", { name: "Turn left" })).toBeDisabled();
    await userEvent.keyboard("z");
    await expect(
      await menu.findByRole("button", { name: "View: Iso. Change view" }, SLOW),
    ).toBeVisible();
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
 * the Grid row's eye, its "Always on" and the rail's icons.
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
  await userEvent.click(canvas.getByRole("button", { name: "Minimize panel" }));
  const rail = within(
    await canvas.findByRole("navigation", { name: "Planner controls, minimized" }),
  );
  await expect(await linesInked(map)).toBeGreaterThan(0);
  await userEvent.click(rail.getByRole("button", { name: "Grid" }));
  await expect(await linesInked(map)).toBe(0);
  await userEvent.click(rail.getByRole("button", { name: "Grid" }));
  await expect(await linesInked(map)).toBeGreaterThan(0);
  await userEvent.click(rail.getByRole("button", { name: "Always on: Grid" }));
  await expect(await linesInked(map)).toBe(0);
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
    const canvas = within(canvasElement);
    const menu = within(canvas.getByRole("toolbar", { name: "Viewport menu" }));
    await userEvent.click(await menu.findByRole("button", { name: "View: Iso. Change view" }));
    const views = await within(canvasElement.ownerDocument.body).findByRole(
      "menu",
      { name: /Change view$/ },
      SLOW,
    );
    await userEvent.click(within(views).getByRole("menuitemradio", { name: "Plan" }));
    await menu.findByRole("button", { name: "View: Plan. Change view" }, SLOW);
    await gridLinesToggle(canvasElement);
  },
};
