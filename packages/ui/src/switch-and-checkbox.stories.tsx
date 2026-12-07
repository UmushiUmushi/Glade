// Switch and Checkbox stories. Play steps check the roles (switch, checkbox), that a click and the
// Space key both flip them, and that "on" shows a tick, not only a colour. A window's setting row
// is a bigger switch with a quiet line under its name, read out as its description.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import { Checkbox } from "./checkbox";
import { Switch } from "./switch";

function Controls() {
  const [snap, setSnap] = useState(false);
  const [snow, setSnow] = useState(true);
  const [ruler, setRuler] = useState(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", width: 260 }}>
      <Switch isSelected={snap} onChange={setSnap}>
        Snap to grid
      </Switch>
      <Checkbox isSelected={snow} onChange={setSnow} icon="snow">
        Snow
      </Checkbox>
      <Checkbox isSelected={ruler} onChange={setRuler}>
        Ruler
      </Checkbox>
    </div>
  );
}

const meta = {
  title: "Glade/Controls/Switch and Checkbox",
  component: Controls,
} satisfies Meta<typeof Controls>;

export default meta;
type Story = StoryObj<typeof meta>;

function SettingRow() {
  const [fps, setFps] = useState(true);
  return (
    <div style={{ display: "flex", flexDirection: "column", width: 420 }}>
      <Switch
        size="lg"
        isSelected={fps}
        onChange={setFps}
        note="The frame rate pill at the bottom of the map."
      >
        Show FPS counter
      </Switch>
    </div>
  );
}

/** A setting in a window: its name, its quiet line, and the 52 × 30 switch at the right. */
export const WithAQuietLine: Story = {
  render: () => <SettingRow />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const fps = canvas.getByRole("switch", { name: "Show FPS counter" });
    await expect(fps).toHaveAccessibleDescription("The frame rate pill at the bottom of the map.");
    await expect(canvas.getByText("The frame rate pill at the bottom of the map.")).toBeVisible();
    await expect(fps).toBeChecked();
    await userEvent.click(canvas.getByText("Show FPS counter"));
    await expect(fps).not.toBeChecked();
    const track = canvasElement.querySelector(".glade-switch-track") as HTMLElement;
    const u = parseFloat(getComputedStyle(track).width) / 52;
    await expect(parseFloat(getComputedStyle(track).height)).toBeCloseTo(30 * u, 1);
  },
};

export const Both: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const snapSwitch = canvas.getByRole("switch", { name: "Snap to grid" });
    await expect(snapSwitch).not.toBeChecked();
    await userEvent.click(snapSwitch);
    await expect(snapSwitch).toBeChecked();
    const ruler = canvas.getByRole("checkbox", { name: "Ruler" });
    ruler.focus();
    await userEvent.keyboard(" ");
    await expect(ruler).toBeChecked();
    const snow = canvas.getByRole("checkbox", { name: "Snow" });
    await expect(snow).toBeChecked();
    const tick = snow.closest("label")?.querySelector(".glade-checkbox-box svg");
    await expect(tick).not.toBeNull();
  },
};
