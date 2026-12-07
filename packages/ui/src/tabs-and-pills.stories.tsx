// Tabs, Pill, Chip and Toast stories. Play steps pick tabs by mouse and arrow keys, toggle a chip,
// and press a toast's action. Tabs down the left (a window's sections) move with up and down.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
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
