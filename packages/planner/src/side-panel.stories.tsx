// The side panel with made-up layer rows, driven by the planner's reducer and its tool keys. Play
// steps check the Tools section above Select (the Camera, with the hand icon and H, and the
// Pointer, with V, and the hint "Hold Space for the Camera"), pick them by click, by key and by
// arrow keys, show the Camera held with its dot, go through the panel's groups by Tab, pick select
// tools by mouse and by arrow keys, switch the selection mode, tick the ruler, hide a row (the
// count follows), check the area row stays locked until "Always on: Area" is ticked, and minimize
// it.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@glade/ui";
import { useEffect, useReducer } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { keyAction } from "./keys";
import { SidePanel } from "./side-panel";
import { initialPlanner, plannerReducer, type LayerRow, type PlannerAction } from "./state";

const ROWS: LayerRow[] = [
  { id: "houses", label: "Houses", icon: "home", layers: ["things"] },
  { id: "notes", label: "Notes", icon: "pencil", layers: ["notes"] },
  { id: "grid", label: "Grid", icon: "grid", layers: [], host: "grid" },
  { id: "area", label: "Area", icon: "layers", layers: [], host: "area" },
];

function Panel(props: { onAction: (a: PlannerAction) => void; onClear: () => void }) {
  const [state, dispatch] = useReducer(plannerReducer, {}, initialPlanner);
  // The tool keys (H, V, L…), as the planner page hears them, and Space held for the Camera.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " && !e.repeat) {
        if (e.type === "keyup" || e.target === document.body) {
          dispatch({ type: "hold-hand", on: e.type === "keydown" });
        }
        return;
      }
      if (e.type !== "keydown" || e.target !== document.body) return;
      const action = keyAction({ key: e.key }, state, { modes: [], views: ["2d"] });
      if (action?.type === "tool") dispatch(action);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, [state]);
  return (
    <div
      style={{
        width: 336,
        height: 860,
        display: "flex",
        flexDirection: "column",
        background: "var(--paper)",
        border: "var(--border-card) solid var(--frame)",
        borderRadius: "var(--radius-card)",
      }}
    >
      <SidePanel
        state={state}
        dispatch={(a) => {
          props.onAction(a);
          dispatch(a);
        }}
        menu={<Button variant="strong">Menu</Button>}
        picker={<Button variant="strong">Game</Button>}
        layers={ROWS}
        onClearSelection={props.onClear}
      />
    </div>
  );
}

const meta = {
  title: "Glade/Planner/Side panel",
  component: Panel,
  args: { onAction: fn(), onClear: fn() },
} satisfies Meta<typeof Panel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The tooltip that shows for the focused control: its text and its key. */
async function tooltipOf(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body);
  const tip = await body.findByRole("tooltip");
  const key = tip.querySelector("kbd")?.textContent ?? "";
  return { text: (tip.textContent ?? "").slice(0, -key.length || undefined), key };
}

/**
 * Tools, above Select: the Camera (the hand icon, H) and the Pointer (V), and the hint "Hold Space
 * for the Camera". A click, a key or the arrows pick one; the one in hand is filled. Space held
 * gives the Camera with a small dot; let go, the Pointer is back.
 */
export const Tools: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const headings = canvas.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    await expect(headings).toEqual(["Tools", "Select", "Layers"]);
    const section = canvas.getByRole("region", { name: "Tools" });
    await expect(within(section).getByText("Hold Space for the Camera")).toBeVisible();
    const group = within(section).getByRole("radiogroup", { name: "Tools" });
    await expect(
      within(group)
        .getAllByRole("radio")
        .map((r) => r.getAttribute("aria-label")),
    ).toEqual(["Camera", "Pointer"]);
    const camera = within(group).getByRole("radio", { name: "Camera" });
    const pointer = within(group).getByRole("radio", { name: "Pointer" });
    // Above Select.
    const select = canvas.getByRole("region", { name: "Select" });
    await expect(section.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      select.getBoundingClientRect().top + 1,
    );
    // The Camera's icon is the hand (a game may draw its own).
    await expect(camera.querySelector("svg.lucide-hand")).not.toBeNull();

    // A new map: the Pointer in hand.
    await expect(pointer).toBeChecked();
    await expect(camera).not.toBeChecked();
    await userEvent.click(camera);
    await expect(camera).toBeChecked();
    await expect(pointer).not.toBeChecked();
    // By key, from the page.
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("v");
    await expect(pointer).toBeChecked();
    await userEvent.keyboard("h");
    await expect(camera).toBeChecked();
    await userEvent.keyboard("v");
    // Space held: the Camera, with its dot; let go: the Pointer again.
    const user = userEvent.setup();
    await user.keyboard("[Space>]");
    await expect(camera).toBeChecked();
    await expect(camera).toHaveAttribute("data-held");
    await user.keyboard("[/Space]");
    await expect(pointer).toBeChecked();
    await expect(camera).not.toHaveAttribute("data-held");
    // A select tool in hand: neither is filled.
    await userEvent.click(canvas.getByRole("radio", { name: "Lasso" }));
    await expect(camera).not.toBeChecked();
    await expect(pointer).not.toBeChecked();
  },
};

/**
 * The panel by keyboard: Tab enters each group of buttons once (Tools, the select tools, the ways
 * to combine), the arrows move inside it, Space picks; Tab goes on to Clear Selection. One Tab or
 * Shift+Tab leaves a group from any button in it, also one the arrows reached and Space didn't pick.
 */
export const GroupsByKeyboard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const user = userEvent.setup();
    canvas.getByRole("button", { name: "Game" }).focus();
    await user.tab();
    await expect(canvas.getByRole("button", { name: "Minimize panel" })).toHaveFocus();
    // Tools: Tab enters at the Pointer, the one in hand. Each tooltip says what the tool does and
    // gives its key.
    await user.tab();
    const tools = canvas.getByRole("radiogroup", { name: "Tools" });
    await expect(canvas.getByRole("radio", { name: "Pointer" })).toHaveFocus();
    await waitFor(async () =>
      expect(await tooltipOf(canvasElement)).toEqual({
        text: "Pointer: click to select, drag to move",
        key: "V",
      }),
    );
    await user.keyboard("{ArrowLeft}");
    await expect(canvas.getByRole("radio", { name: "Camera" })).toHaveFocus();
    await waitFor(async () =>
      expect(await tooltipOf(canvasElement)).toEqual({
        text: "Camera: drag to slide the map",
        key: "H",
      }),
    );
    // One Tab leaves Tools from any button, also from one that is not picked: from the Camera
    // straight to the select tools, not back to the Pointer. Nothing is picked on the way.
    const selectTools = canvas.getByRole("radiogroup", { name: "Selection tool" });
    await user.tab();
    await expect(selectTools).toContainElement(document.activeElement as HTMLElement);
    await expect(canvas.getByRole("radio", { name: "Lasso" })).toHaveFocus();
    await expect(canvas.getByRole("radio", { name: "Pointer" })).toBeChecked();
    await expect(canvas.getByRole("radio", { name: "Camera" })).not.toBeChecked();
    // One Shift+Tab goes back to Tools, where the keyboard left it.
    await user.tab({ shift: true });
    await expect(canvas.getByRole("radio", { name: "Camera" })).toHaveFocus();
    await user.keyboard(" ");
    await expect(canvas.getByRole("radio", { name: "Camera" })).toBeChecked();
    await user.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("radio", { name: "Pointer" })).toHaveFocus();
    await expect(tools).toContainElement(document.activeElement as HTMLElement);
    // The next Tab leaves Tools for the select tools; the arrows move inside them.
    await user.tab();
    await expect(selectTools).toContainElement(document.activeElement as HTMLElement);
    await user.keyboard("{ArrowRight}");
    await expect(selectTools).toContainElement(document.activeElement as HTMLElement);
    await expect(canvas.getByRole("radio", { name: "Rectangle select" })).toHaveFocus();
    // Then the ways to combine: Tab enters at Set, the one picked.
    await user.tab();
    const modes = canvas.getByRole("radiogroup", { name: "Selection mode" });
    const set = canvas.getByRole("radio", { name: "Set: replace the selection" });
    const add = canvas.getByRole("radio", { name: "Add to the selection" });
    await expect(set).toHaveFocus();
    // One Shift+Tab leaves them from any button, also from one right of the picked one: from Add
    // straight back to the select tools, not to Set. Nothing is picked on the way.
    await user.keyboard("{ArrowRight}");
    await expect(add).toHaveFocus();
    await user.tab({ shift: true });
    await expect(selectTools).toContainElement(document.activeElement as HTMLElement);
    await expect(canvas.getByRole("radio", { name: "Rectangle select" })).toHaveFocus();
    await expect(set).toBeChecked();
    await expect(add).not.toBeChecked();
    // Tab comes back where the keyboard left the ways to combine; the next Tab goes on to Clear
    // Selection.
    await user.tab();
    await expect(add).toHaveFocus();
    await user.tab();
    await expect(canvas.getByRole("button", { name: "Clear Selection" })).toHaveFocus();
    // Shift+Tab goes back one group at a time.
    await user.tab({ shift: true });
    await expect(modes).toContainElement(document.activeElement as HTMLElement);
    await user.tab({ shift: true });
    await expect(selectTools).toContainElement(document.activeElement as HTMLElement);
    await user.tab({ shift: true });
    await expect(tools).toContainElement(document.activeElement as HTMLElement);
  },
};

/** Select tools by mouse and by arrow keys. */
export const Select: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("radio", { name: "Lasso" }));
    await expect(canvas.getByRole("radio", { name: "Lasso" })).toBeChecked();
    // Arrow keys move inside a toolbar; Space picks.
    await userEvent.keyboard("{ArrowRight} ");
    await expect(canvas.getByRole("radio", { name: "Rectangle select" })).toBeChecked();
  },
};

export const SelectModeAndRuler: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("radio", { name: "Add to the selection" }));
    await expect(canvas.getByRole("radio", { name: "Add to the selection" })).toBeChecked();
    await userEvent.click(canvas.getByRole("checkbox", { name: "Ruler" }));
    await expect(canvas.getByRole("checkbox", { name: "Ruler" })).toBeChecked();
    await userEvent.click(canvas.getByRole("button", { name: "Clear Selection" }));
    await expect(args.onClear).toHaveBeenCalledOnce();
  },
};

export const Layers: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("3 of 4 visible")).toBeVisible();
    const houses = canvas.getByRole("button", { name: "Houses" });
    await expect(houses).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(houses);
    await expect(houses).toHaveAttribute("aria-pressed", "false");
    await expect(canvas.getByText("2 of 4 visible")).toBeVisible();
    // The area row is locked until its "Always on" is ticked.
    const area = canvas.getByRole("button", { name: "Area (tick Always on to use)" });
    await expect(area).toBeDisabled();
    await userEvent.click(canvas.getByRole("checkbox", { name: "Always on: Area" }));
    await expect(canvas.getByRole("button", { name: "Area" })).toBeEnabled();
    await expect(canvas.getByText("3 of 4 visible")).toBeVisible();
  },
};

export const Minimize: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Minimize panel" }));
    await expect(args.onAction).toHaveBeenCalledWith({ type: "panel", panel: "rail" });
  },
};
