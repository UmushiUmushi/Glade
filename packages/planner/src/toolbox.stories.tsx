// The toolbox card under the map, in the planner's layout with made-up modes, driven by the
// planner's reducer and keys. Play steps drag its top edge past both limits (140 interface pixels,
// half the window), resize it by keys and read what a screen reader hears, and go into Preview and
// back at the same height. Its top line names the mode, follows the mode keys and holds no
// buttons (the modes are over the map, the tools in the side panel); a map without modes reads
// "Toolbox".

import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useMemo, useReducer } from "react";
import { expect, fireEvent, userEvent, within } from "storybook/test";
import { keyAction } from "./keys";
import type { ModeDef } from "./mode-buttons";
import { PlannerLayout } from "./planner-layout";
import { initialPlanner, plannerReducer } from "./state";
import { Toolbox } from "./toolbox";
import { TOOLBOX_MIN_HEIGHT, toolboxMaxHeight } from "./toolbox-size";

const MODES: ModeDef[] = [
  { id: "build", label: "Build", icon: "home", tip: "Build mode: place things" },
  { id: "draw", label: "Draw", icon: "pencil", tip: "Draw mode: draw lines" },
  { id: "dig", label: "Dig", icon: "layers", tip: "Dig mode: shape the ground" },
];

function Planner(props: { withModes: boolean }) {
  const modes = useMemo(() => (props.withModes ? MODES : []), [props.withModes]);
  const [state, dispatch] = useReducer(plannerReducer, { mode: modes[0]?.id }, initialPlanner);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = keyAction({ key: e.key }, state, {
        modes: modes.map((m) => m.id),
        views: ["2d"],
      });
      if (!action) return;
      switch (action.type) {
        case "fit":
        case "north":
        case "search":
        case "problems":
        case "clear-selection":
        case "undo":
        case "redo":
          return;
        default:
          dispatch(action);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, modes]);
  return (
    <PlannerLayout
      panelState="rail"
      preview={state.preview}
      panel={<div />}
      viewport={<div style={{ padding: 18, color: "var(--ink-muted)" }}>Map</div>}
      toolbox={<Toolbox mode={modes.find((m) => m.id === state.mode)} />}
      toolboxHeight={state.toolboxHeight}
      onToolboxHeight={(height) => dispatch({ type: "toolbox-height", height })}
    />
  );
}

/** One interface pixel where `el` is (the theme root's --u), in CSS pixels. */
const unit = (el: Element) => parseFloat(getComputedStyle(el).getPropertyValue("--u")) || 1;

/** The card's height in interface pixels, as drawn. */
const drawnHeight = (card: Element) => card.getBoundingClientRect().height / unit(card);

/** Drag the handle's middle by `dy` CSS pixels (down is positive). */
async function dragBy(handle: HTMLElement, dy: number) {
  const box = handle.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const at = { pointerId: 1, button: 0, clientX: x, isPrimary: true };
  await fireEvent.pointerDown(handle, { ...at, clientY: y, buttons: 1 });
  await fireEvent.pointerMove(handle, { ...at, clientY: y + dy / 2, buttons: 1 });
  await fireEvent.pointerMove(handle, { ...at, clientY: y + dy, buttons: 1 });
  await fireEvent.pointerUp(handle, { ...at, clientY: y + dy, buttons: 0 });
}

const meta = {
  title: "Glade/Planner/Toolbox",
  component: Planner,
  args: { withModes: true },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Planner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Dragging the top edge: taller going up, shorter going down, never past either limit. */
export const DragLimits: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByRole("region", { name: "Toolbox" });
    const map = canvas.getByRole("region", { name: "Map viewport" });
    const handle = canvas.getByRole("separator", { name: "Toolbox height" });
    const max = toolboxMaxHeight(window.innerHeight, unit(card));
    await expect(drawnHeight(card)).toBeCloseTo(200, 0);

    // Up 80 interface pixels: the card grows by as much as the map shrinks.
    const mapBefore = map.getBoundingClientRect().height;
    await dragBy(handle, -80 * unit(card));
    await expect(handle).toHaveAttribute("aria-valuenow", "280");
    await expect(drawnHeight(card)).toBeCloseTo(280, 0);
    await expect(mapBefore - map.getBoundingClientRect().height).toBeCloseTo(80 * unit(card), 0);

    // Far down: it stops at 140.
    await dragBy(handle, 2000);
    await expect(handle).toHaveAttribute("aria-valuenow", String(TOOLBOX_MIN_HEIGHT));
    await expect(drawnHeight(card)).toBeCloseTo(TOOLBOX_MIN_HEIGHT, 0);

    // Far up: it stops at half the window.
    await dragBy(handle, -2000);
    await expect(handle).toHaveAttribute("aria-valuenow", String(max));
    await expect(card.getBoundingClientRect().height).toBeLessThanOrEqual(window.innerHeight / 2);
    await expect(card.getBoundingClientRect().height).toBeGreaterThan(window.innerHeight / 2 - 2);
  },
};

/** The handle by keys, and what a screen reader hears: its name, its value and its limits. */
export const KeyboardResize: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByRole("region", { name: "Toolbox" });
    const handle = canvas.getByRole("separator", { name: "Toolbox height" });
    const max = toolboxMaxHeight(window.innerHeight, unit(card));
    await expect(handle).toHaveAttribute("aria-orientation", "horizontal");
    await expect(handle).toHaveAttribute("aria-valuemin", "140");
    await expect(handle).toHaveAttribute("aria-valuemax", String(max));
    await expect(handle).toHaveAttribute("aria-valuetext", "200 pixels");

    await userEvent.tab();
    await expect(handle).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    await expect(handle).toHaveAttribute("aria-valuetext", "210 pixels");
    await expect(drawnHeight(card)).toBeCloseTo(210, 0);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect(handle).toHaveAttribute("aria-valuenow", "190");
    await userEvent.keyboard("{PageUp}");
    await expect(handle).toHaveAttribute("aria-valuenow", "240");
    await userEvent.keyboard("{PageDown}");
    await expect(handle).toHaveAttribute("aria-valuenow", "190");
    await userEvent.keyboard("{Home}");
    await expect(handle).toHaveAttribute("aria-valuenow", "140");
    await userEvent.keyboard("{ArrowDown}");
    await expect(handle).toHaveAttribute("aria-valuenow", "140");
    await userEvent.keyboard("{End}");
    await expect(handle).toHaveAttribute("aria-valuenow", String(max));
    await userEvent.keyboard("{ArrowUp}");
    await expect(handle).toHaveAttribute("aria-valuenow", String(max));
    await expect(drawnHeight(card)).toBeCloseTo(max, 0);
  },
};

/** Preview hides the card; leaving it brings the card back at the height it had. */
export const PreviewKeepsHeight: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const handle = canvas.getByRole("separator", { name: "Toolbox height" });
    handle.focus();
    await userEvent.keyboard("{PageUp}{PageUp}");
    const card = canvas.getByRole("region", { name: "Toolbox" });
    await expect(drawnHeight(card)).toBeCloseTo(300, 0);
    await userEvent.keyboard("p");
    await expect(canvas.queryByRole("region", { name: "Toolbox" })).toBeNull();
    await expect(card).not.toBeVisible();
    await userEvent.keyboard("p");
    await expect(canvas.getByRole("region", { name: "Toolbox" })).toBeVisible();
    await expect(drawnHeight(card)).toBeCloseTo(300, 0);
  },
};

/**
 * The card's top line names the current mode and follows the mode keys. It holds no buttons: the
 * only control in the card is its height handle.
 */
export const FollowsTheMode: Story = {
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole("region", { name: "Toolbox" });
    const toolbox = within(card);
    const title = toolbox.getByRole("heading", { level: 2, name: "Build" });
    await expect(title).toBeVisible();
    // The top line: nothing in the card sits above the name.
    await expect(title.getBoundingClientRect().top - card.getBoundingClientRect().top).toBeLessThan(
      40 * unit(card),
    );
    await expect(toolbox.queryAllByRole("button")).toEqual([]);
    await expect(toolbox.queryByRole("toolbar")).toBeNull();
    await expect(toolbox.queryAllByRole("radio")).toEqual([]);
    await userEvent.keyboard("2");
    await expect(toolbox.getByRole("heading", { level: 2, name: "Draw" })).toBeVisible();
    await userEvent.keyboard("3");
    await expect(toolbox.getByRole("heading", { level: 2, name: "Dig" })).toBeVisible();
    await userEvent.keyboard("1");
    await expect(toolbox.getByRole("heading", { level: 2, name: "Build" })).toBeVisible();
    await expect(toolbox.queryAllByRole("button")).toEqual([]);
  },
};

/** A map without modes: the top line reads "Toolbox". */
export const NoModes: Story = {
  args: { withModes: false },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole("region", { name: "Toolbox" });
    await expect(within(card).getByRole("heading", { level: 2, name: "Toolbox" })).toBeVisible();
    await expect(within(card).queryAllByRole("button")).toEqual([]);
  },
};
