// Tabs, Pill, Chip and Toast stories. Play steps pick tabs by mouse and arrow keys, toggle a chip,
// and press a toast's action. Tabs down the left (a window's sections) move with up and down. A row
// of tabs too long for its place scrolls with the wheel and fades at the edges that hide tabs; a row
// that fits takes the wheel and does nothing with it.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import { Chip, Pill } from "./pill";
import { Tab, TabList, TabPanel, Tabs } from "./tabs";
import { Toast } from "./toast";

const CATEGORIES = ["All", "Seats", "Tables", "Lights", "Storage", "Other"];

function Parts(props: { onUndo: () => void }) {
  const [wood, setWood] = useState(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 520 }}>
      <Tabs>
        <TabList aria-label="Categories">
          {CATEGORIES.map((c) => (
            <Tab key={c} id={c}>
              {c}
            </Tab>
          ))}
        </TabList>
        {CATEGORIES.map((c) => (
          <TabPanel key={c} id={c}>
            {c} items
          </TabPanel>
        ))}
      </Tabs>
      <div style={{ display: "flex", gap: 6 }}>
        <Pill>60 FPS</Pill>
        <Pill>x 32 · y 18</Pill>
      </div>
      <div style={{ display: "flex", gap: 4 }}>
        <Chip selected={wood} onSelectedChange={setWood}>
          Wood
        </Chip>
        <Chip selected={false} onSelectedChange={() => {}}>
          Stone
        </Chip>
      </div>
      <div>
        <Toast message="2 maps deleted" action={{ label: "Undo", onPress: props.onUndo }} />
      </div>
    </div>
  );
}

const meta = {
  title: "Glade/Controls/Tabs, Pills and Toast",
  component: Parts,
  args: { onUndo: fn() },
} satisfies Meta<typeof Parts>;

export default meta;
type Story = StoryObj<typeof meta>;

export const All: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const all = canvas.getByRole("tab", { name: "All" });
    await expect(all).toHaveAttribute("aria-selected", "true");
    await userEvent.click(canvas.getByRole("tab", { name: "Tables" }));
    await expect(canvas.getByRole("tabpanel")).toHaveTextContent("Tables items");
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("tab", { name: "Lights" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    const wood = canvas.getByRole("button", { name: "Wood" });
    await userEvent.click(wood);
    await expect(wood).toHaveAttribute("aria-pressed", "true");

    await expect(canvas.getByRole("status")).toHaveTextContent("2 maps deleted");
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await expect(args.onUndo).toHaveBeenCalled();
  },
};

const SECTIONS = [
  { id: "Sound", icon: "sun" },
  { id: "Controls", icon: "keyboard" },
  { id: "Language", icon: "globe" },
];

function SideTabs() {
  return (
    <div style={{ maxWidth: 520 }}>
      <Tabs orientation="vertical">
        <TabList aria-label="Sections">
          {SECTIONS.map((s) => (
            <Tab key={s.id} id={s.id} icon={s.icon}>
              {s.id}
            </Tab>
          ))}
        </TabList>
        {SECTIONS.map((s) => (
          <TabPanel key={s.id} id={s.id}>
            {s.id} options
          </TabPanel>
        ))}
      </Tabs>
    </div>
  );
}

/** Tabs in a column on the left, each with an icon before its name, the chosen view on their right. */
export const DownTheLeft: Story = {
  render: () => <SideTabs />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("tablist")).toHaveAttribute("aria-orientation", "vertical");
    const sound = canvas.getByRole("tab", { name: "Sound" });
    // The icon is decoration: the tab's name is its word alone.
    await expect(sound.querySelector("svg[aria-hidden='true']")).not.toBeNull();
    const controls = canvas.getByRole("tab", { name: "Controls" });
    // A column: each tab under the one before, the view to the right of them.
    await expect(controls.getBoundingClientRect().top).toBeGreaterThan(
      sound.getBoundingClientRect().bottom - 1,
    );
    await expect(canvas.getByRole("tabpanel").getBoundingClientRect().left).toBeGreaterThan(
      sound.getBoundingClientRect().right,
    );
    sound.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(controls).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByRole("tabpanel")).toHaveTextContent("Controls options");
  },
};

const MANY = [
  "All",
  "Seats and Sofas",
  "Tables",
  "Storage Chests",
  "Lights",
  "Rugs",
  "Kitchen Things",
  "Outdoors",
  "Hangings",
  "Other",
];

function RowOfTabs(props: { width: number; names: string[] }) {
  return (
    <div style={{ width: props.width }}>
      <Tabs>
        <TabList aria-label="Categories">
          {props.names.map((c) => (
            <Tab key={c} id={c}>
              {c}
            </Tab>
          ))}
        </TabList>
        {props.names.map((c) => (
          <TabPanel key={c} id={c}>
            {c} items
          </TabPanel>
        ))}
      </Tabs>
    </div>
  );
}

/** One notch of a mouse wheel towards the user, in lines (as Firefox sends it). */
const NOTCH_DOWN: WheelEventInit = { deltaY: 3, deltaMode: 1 };

/** Sends a wheel event to `el` and says whether the page may still act on it (not cancelled). */
const wheel = async (el: Element, init: WheelEventInit) => await fireEvent.wheel(el, init);

/** Whether `tab` lies wholly inside the row's box, so a person can see and click it. */
function inView(tab: Element, row: Element) {
  const t = tab.getBoundingClientRect();
  const r = row.getBoundingClientRect();
  return t.left >= r.left - 0.5 && t.right <= r.right + 0.5;
}

/**
 * A row of ten tabs in 360 px: the wheel scrolls it sideways until the last tab is in view. It fades
 * at the right while tabs lie past it, at the left once scrolled; a sideways swipe is left to the
 * browser.
 */
export const RowThatScrolls: Story = {
  render: () => <RowOfTabs width={360} names={MANY} />,
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const row = canvas.getByRole("tablist");
    const last = canvas.getByRole("tab", { name: "Other" });
    const mask = () => getComputedStyle(row).maskImage;

    await step("at the start: a fade at the right only", async () => {
      await expect(row.scrollLeft).toBe(0);
      await expect(row).toHaveAttribute("data-more-after");
      await expect(row).not.toHaveAttribute("data-more-before");
      await expect(mask()).toContain("gradient");
      await expect(inView(last, row)).toBe(false);
    });

    await step("one notch of the wheel scrolls the row, and the page doesn't take it", async () => {
      await expect(await wheel(row.firstElementChild ?? row, NOTCH_DOWN)).toBe(false);
      await expect(row.scrollLeft).toBe(48);
      await expect(row).toHaveAttribute("data-more-before");
      await expect(row).toHaveAttribute("data-more-after");
    });

    await step("more notches reach the last tab; the right fade goes", async () => {
      for (let i = 0; i < 40 && row.hasAttribute("data-more-after"); i++)
        await wheel(row, NOTCH_DOWN);
      await expect(inView(last, row)).toBe(true);
      await expect(row.scrollLeft).toBe(row.scrollWidth - row.clientWidth);
      await expect(row).toHaveAttribute("data-more-before");
      await expect(row).not.toHaveAttribute("data-more-after");
      await expect(mask()).toContain("gradient");
      await userEvent.click(last);
      await expect(canvas.getByRole("tabpanel")).toHaveTextContent("Other items");
    });

    await step("in pixels, and back to the start; the left fade goes", async () => {
      const end = row.scrollLeft;
      await wheel(row, { deltaY: -100, deltaMode: 0 });
      await expect(row.scrollLeft).toBe(end - 100);
      await wheel(row, { deltaY: -100_000, deltaMode: 0 });
      await expect(row.scrollLeft).toBe(0);
      await expect(row).not.toHaveAttribute("data-more-before");
      await expect(row).toHaveAttribute("data-more-after");
    });

    await step("a trackpad's sideways swipe is the browser's, as before", async () => {
      await expect(await wheel(row, { deltaX: 30, deltaY: 4 })).toBe(true);
      await expect(await wheel(row, { deltaX: -30 })).toBe(true);
      // A pinch zooms the page, as anywhere else.
      await expect(await wheel(row, { deltaY: 10, ctrlKey: true })).toBe(true);
      await expect(row.scrollLeft).toBe(0);
    });

    await step("a scroll by other means moves the fades too", async () => {
      row.scrollLeft = 30;
      await waitFor(() => expect(row.hasAttribute("data-more-before")).toBe(true));
      row.scrollLeft = 0;
      await waitFor(() => expect(row.hasAttribute("data-more-before")).toBe(false));
    });

    await step("the arrow keys bring the last tab into view, and the fades follow", async () => {
      await userEvent.click(canvas.getByRole("tab", { name: "All" }));
      await userEvent.keyboard("{End}");
      await expect(last).toHaveFocus();
      await waitFor(() => expect(inView(last, row)).toBe(true));
      await waitFor(() => expect(row.hasAttribute("data-more-before")).toBe(true));
    });
  },
};

/** A row whose tabs all fit: no fade, and the wheel over it does nothing (nor scrolls the page). */
export const RowThatFits: Story = {
  render: () => <RowOfTabs width={520} names={MANY.slice(0, 3)} />,
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByRole("tablist");
    await expect(row.scrollWidth).toBe(row.clientWidth);
    await expect(row).not.toHaveAttribute("data-more-after");
    await expect(row).not.toHaveAttribute("data-more-before");
    await expect(getComputedStyle(row).maskImage).toBe("none");
    await expect(await wheel(row, NOTCH_DOWN)).toBe(false);
    await expect(row.scrollLeft).toBe(0);
    await expect(row).not.toHaveAttribute("data-more-before");
  },
};
