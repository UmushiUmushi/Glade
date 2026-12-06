// The made-up test game (packages/games/_fixture) in the whole planner, as the app shows any game:
// the panel, the rail, the map and the viewport controls. The board has 2D and 3D; the sheet has
// only a plan, so its viewport menu has no 2D / 3D button and no 3D view picker. Its look is fixed
// and its maps have no modes, so neither the panel nor the rail shows an Environment section or
// mode buttons. The app's own game list never holds the test game: the story hands the app a list
// of its own, built here the way app/games.ts builds a real game's entry.

import { bind } from "@glade/core";
import { fixture } from "@glade/fixture-profile";
import { cellCoords, cellLayers, cellModes, cellTimeStops, title } from "@glade/fixture-ui";
import { App } from "@glade/web/src/app/app";
import type { GladeGame } from "@glade/web/src/app/games";
import { memoryHistory } from "@glade/web/src/app/routes";
import type { ApiClient } from "@glade/web/src/platform/api-client";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo } from "react";
import { expect, fireEvent, fn, userEvent, within } from "storybook/test";

type MapId = keyof typeof fixture.maps;

/** The test game as the app's registry would list it, opening on one of its maps. */
function testGame(mapId: MapId): GladeGame {
  const map = bind(fixture.maps[mapId], { entries: [] });
  return {
    id: fixture.id,
    title,
    // Glade's own look and icons: the test game has none of its own.
    theme: null,
    planner: {
      map,
      newDoc: () => map.newDoc(mapId === "board" ? "Board" : "Sheet"),
      layers: cellLayers,
      timeStops: cellTimeStops,
      modes: cellModes,
      coords: cellCoords,
    },
  };
}

/** The planner never asks the server anything yet (only the home page does). */
const api: ApiClient = { getJson: () => new Promise(() => {}) };

function TestGamePlanner(props: { map: MapId; onError: () => void }) {
  const games = useMemo(() => [testGame(props.map)], [props.map]);
  const history = useMemo(() => memoryHistory(`/${fixture.id}/planner`), []);
  return (
    <App
      api={api}
      history={history}
      onError={props.onError}
      games={games}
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

/** The panel shows the test game's layers and nothing it doesn't have: no Environment, no modes. */
async function panelShowsOnlyTheGame(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const panel = within(canvas.getByRole("complementary", { name: "Planner controls" }));
  await expect(panel.getByRole("button", { name: "Game: Test game. Switch game" })).toBeVisible();
  const headings = panel.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
  await expect(headings).toEqual(["Tools", "Select", "Layers"]);
  const rows = within(panel.getByRole("toolbar", { name: "Layers" }));
  for (const name of ["Ground", "Things", "Grid"]) {
    await expect(rows.getByRole("button", { name })).toBeVisible();
  }
  await expect(panel.queryByRole("slider", { name: "Time of day" })).toBeNull();
  await expect(panel.queryByRole("checkbox", { name: "Snow" })).toBeNull();
  await expect(canvas.queryByRole("group", { name: "Viewport mode" })).toBeNull();
}

/** Minimized, the rail shows the layers and no time of day or snow; Expand opens the panel again. */
async function railShowsOnlyTheGame(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await userEvent.click(canvas.getByRole("button", { name: "Minimize panel" }));
  const rail = within(
    await canvas.findByRole("navigation", { name: "Planner controls, minimized" }),
  );
  await expect(rail.getByRole("button", { name: "Game: Test game. Switch game" })).toBeVisible();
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
 * The board: the panel, the map and the viewport controls, with a 2D / 3D switch. It opens in 3D
 * with the 3D view picker; the switch shows the plan (2D), which has no view picker. Then the rail.
 */
export const Board: Story = {
  args: { map: "board" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("img", { name: "Test game map, new and empty" })).toBeVisible();
    const to2d = await canvas.findByRole("button", { name: "Showing 3D. Switch to 2D" }, SLOW);
    await expect(canvas.getByRole("button", { name: "View: Iso. Change view" })).toBeVisible();
    await userEvent.click(to2d);
    await expect(
      await canvas.findByRole("button", { name: "Showing 2D. Switch to 3D" }),
    ).toBeVisible();
    await expect(canvas.queryByRole("button", { name: /Change view$/ })).toBeNull();
    await viewportControls(canvasElement);
    await panelShowsOnlyTheGame(canvasElement);
    await railShowsOnlyTheGame(canvasElement);
  },
};

/**
 * The sheet opens in 2D. Its viewport menu has no 2D / 3D button and no 3D view picker, because the
 * sheet has only a plan. The coordinates name the cell under the pointer.
 */
export const Sheet: Story = {
  args: { map: "sheet" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const map = canvas.getByRole("img", { name: "Test game map, new and empty" });
    await expect(map).toBeVisible();
    const layer = (name: string) =>
      map.querySelector<HTMLCanvasElement>(`canvas[data-layer="${name}"]`);
    const menu = await viewportControls(canvasElement);
    await expect(layer("plan")?.style.visibility).toBe("visible");
    await expect(layer("scene")?.style.visibility).toBe("hidden");
    await expect(menu.queryByRole("button", { name: /^Showing (2D|3D)/ })).toBeNull();
    await expect(menu.queryByRole("button", { name: /Change view$/ })).toBeNull();
    await expect(menu.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual([
      "Preview: hide the panels",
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
