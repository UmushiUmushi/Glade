// CardChoice stories: three picture cards, one chosen. Play steps check the roles (radiogroup,
// radio), that a click and the arrow keys both move the choice, that the chosen card shows a tick,
// not only a colour, and that the cards sit side by side in equal widths.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { CardChoice, type CardOption } from "./card-choice";

type Sky = "day" | "dusk" | "night";

const swatch = (color: string) => (
  <span style={{ position: "absolute", inset: 0, background: color }} />
);

const SKIES: CardOption<Sky>[] = [
  { id: "day", label: "Day", picture: swatch("#b8d4ee") },
  { id: "dusk", label: "Dusk", picture: swatch("#e3a87a") },
  { id: "night", label: "Night", picture: swatch("#27324a") },
];

function SkyChoice(props: { onChange: (sky: Sky) => void }) {
  const [sky, setSky] = useState<Sky>("day");
  return (
    <div style={{ width: 480 }}>
      <CardChoice
        label="Sky"
        options={SKIES}
        value={sky}
        onChange={(next) => {
          setSky(next);
          props.onChange(next);
        }}
      />
    </div>
  );
}

const meta = {
  title: "Glade/Controls/Card choice",
  component: SkyChoice,
  args: { onChange: fn() },
} satisfies Meta<typeof SkyChoice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ChooseOne: Story = {
  play: async ({ args, canvasElement }) => {
    const group = within(within(canvasElement).getByRole("radiogroup", { name: "Sky" }));
    const [day, dusk, night] = ["Day", "Dusk", "Night"].map((name) =>
      group.getByRole("radio", { name }),
    );
    await expect(day).toBeChecked();
    await expect(day.closest("label")?.querySelector(".glade-card-choice-tick")).not.toBeNull();
    await expect(dusk.closest("label")?.querySelector(".glade-card-choice-tick")).toBeNull();

    // Side by side, the same width.
    const [a, b] = [day, dusk].map((r) =>
      (r.closest("label") as HTMLElement).getBoundingClientRect(),
    );
    await expect(b.left).toBeGreaterThan(a.right - 1);
    await expect(b.width).toBeCloseTo(a.width, 0);

    await userEvent.click(night);
    await expect(night).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith("night");
    await userEvent.keyboard("{ArrowLeft}");
    await expect(dusk).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith("dusk");
  },
};
