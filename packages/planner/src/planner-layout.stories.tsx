// The planner's Studio layout with placeholder contents. Play steps check the named regions a
// screen reader finds, in the Tab key's order; that the map runs to every edge of the layout with
// the parts floating on it; the parts' sizes; and that Preview hides every part but the map.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { PlannerLayout } from "./planner-layout";

function Fill({ children }: { children: string }) {
  return (
    <div style={{ padding: 12, color: "var(--ink-muted)", fontFamily: "var(--font-ui)" }}>
      {children}
    </div>
  );
}

/** One interface pixel where `el` is (the theme root's --u), in CSS pixels. */
const unit = (el: Element) => parseFloat(getComputedStyle(el).getPropertyValue("--u")) || 1;

const meta = {
  title: "Glade/Planner/Layout",
  component: PlannerLayout,
  args: {
    bar: <Fill>Top bar</Fill>,
    rail: <Fill>·</Fill>,
    options: <Fill>Options</Fill>,
    viewport: <Fill>Map</Fill>,
    panels: (
      <div className="glade-fold" style={{ height: 200 }}>
        <Fill>Panel</Fill>
      </div>
    ),
  },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof PlannerLayout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Studio: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bar = canvas.getByRole("navigation", { name: "Planner controls" });
    const rail = canvas.getByRole("region", { name: "Tool rail" });
    const options = canvas.getByRole("region", { name: "Tool options" });
    const map = canvas.getByRole("region", { name: "Map viewport" });
    const panels = canvas.getByRole("complementary", { name: "Panels" });
    const u = unit(bar);

    // The map fills the layout, edge to edge; the parts float on it.
    const tray = map.parentElement as HTMLElement;
    const all = tray.getBoundingClientRect();
    const area = map.getBoundingClientRect();
    await expect([area.left, area.top, area.right, area.bottom]).toEqual([
      all.left,
      all.top,
      all.right,
      all.bottom,
    ]);
    for (const part of [bar, rail, options, panels]) {
      const box = part.getBoundingClientRect();
      await expect(box.left).toBeGreaterThanOrEqual(area.left);
      await expect(box.right).toBeLessThanOrEqual(area.right);
    }

    // The top bar along the top, the rail under it at the left, the options right of the rail.
    await expect(bar.getBoundingClientRect().height).toBeCloseTo(56 * u, 1);
    await expect(rail.getBoundingClientRect().width).toBeCloseTo(56 * u, 1);
    await expect(rail.getBoundingClientRect().top).toBeGreaterThan(
      bar.getBoundingClientRect().bottom,
    );
    await expect(options.getBoundingClientRect().left).toBeGreaterThan(
      rail.getBoundingClientRect().right,
    );
    await expect(panels.getBoundingClientRect().width).toBeCloseTo(384 * u, 1);
    await expect(panels.getBoundingClientRect().right).toBeCloseTo(all.right, 1);

    // Tab's order: the top bar, the rail, the options, the map, the panels.
    const order = [...tray.children].map((c) => c.getAttribute("aria-label"));
    await expect(order).toEqual([
      "Planner controls",
      "Tool rail",
      "Tool options",
      "Map viewport",
      "Panels",
    ]);
  },
};

export const Preview: Story = {
  args: { preview: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("region", { name: "Map viewport" })).toBeVisible();
    await expect(canvas.queryByRole("navigation", { name: "Planner controls" })).toBeNull();
    await expect(canvas.queryByRole("region", { name: "Tool rail" })).toBeNull();
    await expect(canvas.queryByRole("complementary", { name: "Panels" })).toBeNull();
    // Hidden, not gone: they come back as they were.
    await expect(canvas.getByText("Top bar", { selector: "div" })).not.toBeVisible();
  },
};
