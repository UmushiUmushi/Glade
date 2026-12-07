// The toolbox card under the map, in the planner's layout with made-up modes, driven by the
// planner's reducer and keys. Play steps drag its top edge past both limits (140 interface pixels,
// half the window), resize it by keys and read what a screen reader hears, and go into Preview and
// back at the same height. The tool row on top: the modes, then the Pointer and the Hand, then
// room for the options; each mode by click and by key; a mode change that keeps the tool in hand;
// the row by keyboard (Tab in, the arrows along it, each button's name and key in its tooltip,
// Tab on to the options); and a map without modes.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useReducer } from "react";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";
import { keyAction } from "./keys";
import { PlannerLayout } from "./planner-layout";
import { initialPlanner, plannerReducer } from "./state";
import { Toolbox } from "./toolbox";
import type { ModeDef } from "./tool-row";
import { TOOLBOX_MIN_HEIGHT, toolboxMaxHeight } from "./toolbox-size";

const MODES: ModeDef[] = [
  { id: "build", label: "Build", icon: "home", tip: "Build mode: place things" },
  { id: "draw", label: "Draw", icon: "pencil", tip: "Draw mode: draw lines" },
  { id: "dig", label: "Dig", icon: "layers", tip: "Dig mode: shape the ground" },
];

/** A made-up option of the tool in hand, where Set, Add, Subtract or Size will be. */
function Options() {
  return (
    <button type="button" className="glade-story-option">
      Size 3
    </button>
  );
}

function Planner(props: { withModes: boolean; withOptions: boolean }) {
  const modes = props.withModes ? MODES : [];
  const [state, dispatch] = useReducer(plannerReducer, { mode: modes[0]?.id }, initialPlanner);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = keyAction({ key: e.key }, state, {
        modes: modes.map((m) => m.id),
        views: ["2d"],
      });
      if (!action || action.type === "fit" || action.type === "north") return;
      if (action.type !== "clear-selection") dispatch(action);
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
      toolbox={
        <Toolbox
          state={state}
          dispatch={dispatch}
          modes={modes}
          options={props.withOptions ? <Options /> : undefined}
        />
      }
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
  args: { withModes: true, withOptions: false },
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

/** The tool row's toolbar and the names of its buttons, in order. */
function row(canvasElement: HTMLElement) {
  const toolbox = within(canvasElement).getByRole("region", { name: "Toolbox" });
  const bar = within(toolbox).getByRole("toolbar", { name: "Modes and tools" });
  const buttons = () => within(bar).getAllByRole("button");
  return { toolbox, bar, buttons, names: () => buttons().map((b) => b.getAttribute("aria-label")) };
}

const pressed = (el: HTMLElement) => el.getAttribute("aria-pressed") === "true";

/**
 * The top row: the mode buttons first, then the Pointer and the Hand, in the toolbox and not over
 * the map. Each mode, by click and by its key: its button is pressed and shows its name, the
 * others are not, and the Pointer stays in hand through every change.
 */
export const RowInEachMode: Story = {
  play: async ({ canvasElement }) => {
    const { bar, names } = row(canvasElement);
    await expect(names()).toEqual([
      "Build mode",
      "Draw mode",
      "Dig mode",
      "Pointer: click to select, drag to move",
      "Hand: drag to slide the map",
    ]);
    const map = within(canvasElement).getByRole("region", { name: "Map viewport" });
    await expect(within(map).queryByRole("button", { name: /mode$/ })).toBeNull();
    // The row is the card's top row: nothing in the card sits above it.
    const card = within(canvasElement).getByRole("region", { name: "Toolbox" });
    await expect(bar.getBoundingClientRect().top - card.getBoundingClientRect().top).toBeLessThan(
      40 * unit(card),
    );

    const pointer = within(bar).getByRole("button", { name: /^Pointer/ });
    const check = async (on: ModeDef) => {
      for (const m of MODES) {
        const button = within(bar).getByRole("button", { name: `${m.label} mode` });
        await expect(pressed(button)).toBe(m.id === on.id);
        if (m.id === on.id) await expect(within(button).getByText(m.label)).toBeVisible();
        else await expect(within(button).queryByText(m.label)).toBeNull();
      }
      await expect(pointer).toHaveAttribute("aria-pressed", "true");
    };
    await check(MODES[0]);
    // By click.
    for (const m of [MODES[1], MODES[2], MODES[0]]) {
      await userEvent.click(within(bar).getByRole("button", { name: `${m.label} mode` }));
      await check(m);
    }
    // By key: 1, 2, 3.
    for (const [i, m] of [MODES[2], MODES[1], MODES[0]].map(
      (m) => [MODES.indexOf(m), m] as const,
    )) {
      await userEvent.keyboard(String(i + 1));
      await check(m);
    }
  },
};

/** A mode change never arms a tool: the Hand stays the Hand, the Pointer stays the Pointer. */
export const ModeChangeKeepsTheTool: Story = {
  play: async ({ canvasElement }) => {
    const { bar } = row(canvasElement);
    const pointer = within(bar).getByRole("button", { name: /^Pointer/ });
    const hand = within(bar).getByRole("button", { name: /^Hand/ });
    await userEvent.keyboard("h");
    await expect(hand).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard("2");
    await expect(hand).toHaveAttribute("aria-pressed", "true");
    await expect(pointer).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(within(bar).getByRole("button", { name: "Dig mode" }));
    await expect(hand).toHaveAttribute("aria-pressed", "true");
    // Clicking the tool in hand again keeps it in hand.
    await userEvent.click(hand);
    await expect(hand).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(pointer);
    await expect(pointer).toHaveAttribute("aria-pressed", "true");
    await expect(hand).toHaveAttribute("aria-pressed", "false");
    await userEvent.keyboard("1");
    await expect(pointer).toHaveAttribute("aria-pressed", "true");
    await expect(hand).toHaveAttribute("aria-pressed", "false");
  },
};

/** The tooltip that shows for the focused button: its text and its key. */
async function tooltipOf(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body);
  const tip = await body.findByRole("tooltip");
  const key = tip.querySelector("kbd")?.textContent ?? "";
  return { text: (tip.textContent ?? "").slice(0, -key.length || undefined), key };
}

/**
 * By keyboard: Tab from the height handle enters the row; the arrows move along it, one button
 * at a time; each button's tooltip gives its name and its key; Enter and Space press. Tab moves on
 * to the options of the tool in hand, which sit after the tools on the same row.
 */
export const RowByKeyboard: Story = {
  args: { withOptions: true },
  play: async ({ canvasElement }) => {
    const { bar, buttons } = row(canvasElement);
    const handle = within(canvasElement).getByRole("separator", { name: "Toolbox height" });
    const user = userEvent.setup();
    await user.tab();
    await expect(handle).toHaveFocus();
    await user.tab();
    const all = buttons();
    await expect(all[0]).toHaveFocus();

    const expected = [
      { text: "Build mode: place things", key: "1" },
      { text: "Draw mode: draw lines", key: "2" },
      { text: "Dig mode: shape the ground", key: "3" },
      { text: "Pointer: click to select, drag to move", key: "V" },
      { text: "Hand: drag to slide the map. Hold Space for it from any tool", key: "H" },
    ];
    for (const [i, want] of expected.entries()) {
      if (i > 0) await user.keyboard("{ArrowRight}");
      await expect(all[i]).toHaveFocus();
      await expect(all[i]).toHaveAccessibleName();
      await waitFor(async () => expect(await tooltipOf(canvasElement)).toEqual(want));
    }
    // The end of the row: the arrow stays on the Hand; Space takes it.
    await user.keyboard("{ArrowRight}");
    await expect(all[4]).toHaveFocus();
    await user.keyboard(" ");
    await expect(all[4]).toHaveAttribute("aria-pressed", "true");
    // Back along the row to Draw; Enter picks it, and the Hand stays in hand.
    await user.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}");
    await expect(all[1]).toHaveFocus();
    await user.keyboard("{Enter}");
    await expect(all[1]).toHaveAttribute("aria-pressed", "true");
    await expect(all[4]).toHaveAttribute("aria-pressed", "true");

    // Tab leaves the toolbar for the options, which sit after the tools on the same row.
    await user.tab();
    const option = within(canvasElement).getByRole("button", { name: "Size 3" });
    await expect(option).toHaveFocus();
    const hand = all[4].getBoundingClientRect();
    const box = option.getBoundingClientRect();
    await expect(box.left).toBeGreaterThan(hand.right);
    await expect(box.top).toBeLessThan(hand.bottom);
    await expect(box.bottom).toBeGreaterThan(hand.top);
    // Shift+Tab comes back to the button last used in the toolbar.
    await user.tab({ shift: true });
    await expect(all[1]).toHaveFocus();
    await expect(bar).toContainElement(document.activeElement as HTMLElement);
  },
};

/** A map without modes: the row starts with the Pointer and the Hand. */
export const NoModes: Story = {
  args: { withModes: false },
  play: async ({ canvasElement }) => {
    const { names } = row(canvasElement);
    await expect(names()).toEqual([
      "Pointer: click to select, drag to move",
      "Hand: drag to slide the map",
    ]);
    await userEvent.keyboard("h");
    await expect(row(canvasElement).buttons()[1]).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard("v");
    await expect(row(canvasElement).buttons()[0]).toHaveAttribute("aria-pressed", "true");
  },
};
