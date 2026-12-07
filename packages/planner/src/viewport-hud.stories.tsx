// The controls over the map, on a plain backdrop, driven by the planner's reducer, with a made-up
// heading for the compass. Play steps check that no mode buttons sit over the map (they are in the
// toolbox's tool row), that undo and redo wait for history, pick Walk, Plan and Iso from the View
// control, fit, fold the menu to its tag and back, go into Preview and out; go down the viewport
// menu by keyboard, each control naming itself and its key; zoom, turn and turn north up; a map
// with one view has no View control and greyed turn arrows; and the save pill in its three states.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { useReducer, useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { initialPlanner, plannerReducer } from "./state";
import { SaveStatus, ViewportHud } from "./viewport-hud";

/** Where north is after a turn of `deg` (above 0: the view turns left, north swings right). */
const turned = (heading: number, deg: number) =>
  ((((heading + deg + 180) % 360) + 360) % 360) - 180;

function Hud(props: {
  onFit: () => void;
  onZoom: (direction: 1 | -1) => void;
  views: ("2d" | "3d")[];
}) {
  const [state, dispatch] = useReducer(
    plannerReducer,
    { mode: "build", view: props.views.includes("3d") ? "3d" : "2d" },
    initialPlanner,
  );
  // Iso looks from the south-east: north is up and to the right.
  const [heading, setHeading] = useState(45);
  return (
    <div
      style={{
        position: "relative",
        width: 900,
        height: 520,
        background: "#0c6d8f",
        borderRadius: "var(--radius-card)",
        overflow: "hidden",
      }}
    >
      <ViewportHud
        state={state}
        dispatch={dispatch}
        views={props.views}
        onFit={props.onFit}
        onZoom={props.onZoom}
        onTurn={(direction) => setHeading((h) => turned(h, direction * 45))}
        onNorthUp={() => setHeading(0)}
        heading={heading}
        fps={60}
        coords="Tile 3.5, 4"
      />
      <p style={{ position: "absolute", left: 16, bottom: 56, color: "white" }}>
        {`${state.view} ${state.camera}${state.preview ? " preview" : ""}`}
      </p>
    </div>
  );
}

const meta = {
  title: "Glade/Planner/Viewport controls",
  component: Hud,
  args: { onFit: fn(), onZoom: fn(), views: ["2d", "3d"] },
} satisfies Meta<typeof Hud>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Undo and redo wait for history; no mode buttons over the map (they are in the tool row). */
export const History: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: /mode$/ })).toBeNull();
    await expect(canvas.getByRole("button", { name: "Nothing to undo" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Nothing to redo" })).toBeDisabled();
    await expect(canvas.getByText("60 FPS")).toBeVisible();
    await expect(canvas.getByText("Tile 3.5, 4")).toBeVisible();
  },
};

export const ViewMenu: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const view = (name: string) =>
      canvas.getByRole("button", { name: `View: ${name}. Change view` });
    const pick = async (from: string, to: string) => {
      await userEvent.click(view(from));
      const menu = await body.findByRole("menu", { name: /Change view$/ });
      await expect(
        within(menu)
          .getAllByRole("menuitemradio")
          .map((item) => item.textContent),
      ).toEqual(["Plan", "Iso", "Walk"]);
      await userEvent.click(within(menu).getByRole("menuitemradio", { name: to }));
    };
    await pick("Iso", "Walk");
    await expect(canvas.getByText("3d walk")).toBeVisible();
    await pick("Walk", "Plan");
    await expect(canvas.getByText("2d walk")).toBeVisible();
    await pick("Plan", "Iso");
    await expect(canvas.getByText("3d iso")).toBeVisible();
    await expect(view("Iso")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: /^Fit/ }));
    await expect(args.onFit).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole("button", { name: "Collapse viewport menu" }));
    await expect(canvas.queryByRole("toolbar", { name: "Viewport menu" })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Show viewport menu" }));
    await expect(canvas.getByRole("toolbar", { name: "Viewport menu" })).toBeVisible();
  },
};

export const Preview: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /^Preview/ }));
    await expect(canvas.queryByRole("button", { name: "Nothing to undo" })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Exit preview" }));
    await expect(canvas.getByRole("button", { name: "Nothing to undo" })).toBeVisible();
  },
};

/** Tab to each control in the viewport menu in turn: what its tooltip says, name then key. */
async function tooltipsInOrder(canvasElement: HTMLElement, count: number) {
  const body = within(canvasElement.ownerDocument.body);
  const said: string[] = [];
  // Undo and redo wait for history, so nothing before the menu takes the focus: start from the
  // page, then go down the menu by keyboard.
  (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
  for (let i = 0; i < count; i++) {
    await userEvent.tab();
    const tip = await body.findByRole("tooltip");
    const key = tip.querySelector("kbd")?.textContent;
    said.push(key ? `${tip.textContent?.slice(0, -key.length)} [${key}]` : `${tip.textContent}`);
  }
  return said;
}

/**
 * The viewport menu by keyboard: Tab reaches every control, whose tooltip gives its name and its
 * key; Enter and Space use them.
 */
export const MenuByKeyboard: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(await tooltipsInOrder(canvasElement, 9)).toEqual([
      "Preview: hide the panels [P]",
      "Change view [Z]",
      "Zoom in [+]",
      "Zoom out [-]",
      "North up [N]",
      "Turn left [Q]",
      "Turn right [E]",
      "Fit: back to the default view [F]",
      "Collapse",
    ]);
    canvas.getByRole("button", { name: "Zoom in" }).focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{Enter}");
    canvas.getByRole("button", { name: "Zoom out" }).focus();
    await userEvent.keyboard(" ");
    await expect(args.onZoom.mock.calls).toEqual([[1], [1], [-1]]);
  },
};

/**
 * The compass shows where north is, and follows a turn: Iso starts with north 45° to the right,
 * Turn left swings it to 90°, Turn right three times to 45° on the left; a click on the needle turns north up.
 */
export const CompassAfterATurn: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const north = canvas.getByRole("button", { name: "North up" });
    const needle = () => north.querySelector("[data-heading]")?.getAttribute("data-heading");
    await expect(north).toHaveAccessibleDescription("North is 45° to the right");
    await expect(needle()).toBe("45");
    await userEvent.click(canvas.getByRole("button", { name: "Turn left" }));
    await expect(north).toHaveAccessibleDescription("North is 90° to the right");
    await expect(needle()).toBe("90");
    for (let i = 0; i < 3; i++)
      await userEvent.click(canvas.getByRole("button", { name: "Turn right" }));
    await expect(north).toHaveAccessibleDescription("North is 45° to the left");
    await userEvent.click(north);
    await expect(north).toHaveAccessibleDescription("North is up");
    await expect(needle()).toBe("0");
  },
};

/**
 * A map seen only in the plan has no View control: nothing to choose. It has the zoom buttons and
 * the compass, north up, with the turn arrows greyed: the plan stays north up.
 */
export const OneView: Story = {
  args: { views: ["2d"] },
  play: async ({ canvasElement, args }) => {
    const menu = within(within(canvasElement).getByRole("toolbar", { name: "Viewport menu" }));
    await expect(menu.queryByRole("button", { name: /^View:/ })).toBeNull();
    await expect(menu.getByRole("button", { name: /^Fit/ })).toBeVisible();
    await expect(menu.getByRole("button", { name: "North up" })).toHaveAccessibleDescription(
      "North is up",
    );
    await expect(menu.getByRole("button", { name: "Turn left" })).toBeDisabled();
    await expect(menu.getByRole("button", { name: "Turn right" })).toBeDisabled();
    await userEvent.click(menu.getByRole("button", { name: "Zoom out" }));
    await expect(args.onZoom).toHaveBeenCalledWith(-1);
  },
};

/** The save pill: Saved, Saving…, and Couldn't save, which tries again on a click. */
export const SavePill: StoryObj<typeof SaveStatus> = {
  render: (args) => (
    <div style={{ display: "flex", gap: 12 }}>
      <SaveStatus state="saved" where="on this device" onRetry={args.onRetry} />
      <SaveStatus state="saving" where="on this device" onRetry={args.onRetry} />
      <SaveStatus state="failed" where="on this device" onRetry={args.onRetry} />
    </div>
  ),
  args: { onRetry: fn() } as never,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: /^Saved\./ })).toBeVisible();
    await expect(canvas.getByRole("button", { name: /^Saving…/ })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: /^Couldn't save/ }));
    await expect((args as unknown as { onRetry: () => void }).onRetry).toHaveBeenCalledOnce();
  },
};
