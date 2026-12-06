// Segmented stories: a choice of one out of three, all in view. Play steps check the roles
// (radiogroup, radio), that a click and the arrow keys both move the choice, and that the chosen
// part shows a tick, not only a colour.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { Segmented } from "./segmented";

type Speed = "slow" | "normal" | "fast";

const SPEEDS: { id: Speed; label: string }[] = [
  { id: "slow", label: "Slow" },
  { id: "normal", label: "Normal" },
  { id: "fast", label: "Very fast" },
];

function SpeedChoice(props: { onChange: (speed: Speed) => void }) {
  const [speed, setSpeed] = useState<Speed>("normal");
  return (
    <Segmented
      label="Speed"
      options={SPEEDS}
      value={speed}
      onChange={(next) => {
        setSpeed(next);
        props.onChange(next);
      }}
    />
  );
}

const meta = {
  title: "Glade/Controls/Segmented",
  component: SpeedChoice,
  args: { onChange: fn() },
} satisfies Meta<typeof SpeedChoice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ChooseOne: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole("radiogroup", { name: "Speed" });
    const normal = within(group).getByRole("radio", { name: "Normal" });
    await expect(normal).toBeChecked();
    await expect(normal.closest("label")?.querySelector("svg")).not.toBeNull();

    await userEvent.click(within(group).getByRole("radio", { name: "Slow" }));
    await expect(args.onChange).toHaveBeenLastCalledWith("slow");
    await expect(normal.closest("label")?.querySelector("svg")).toBeNull();

    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await expect(within(group).getByRole("radio", { name: "Very fast" })).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith("fast");
  },
};
